"""SwordIdle x xxidle.com Core Backend Engine (sw62).

Pure Python standard library only. Loads sibling modules via importlib.util.
Implements:
- Single-thread schedule (meditate / hunt / gather / craft) with shelving & 6-slot queue + loop
- Unified cultivation EXP/hr formula (1.0 / 0.8 / 0.5 / 0.4) with meditate-only art proficiency & epiphany
- Manual small-layer breakthrough via breakthrough pills (preserving major-realm overflow EXP)
- 28-slot inventory + 100-slot warehouse with auto-overflow, combined crafting pull, 95% NPC sell & locks
- 5-Element Natal Flying Sword meridians, 6-8 spell slots, 1.0s GCD, 6s Element Seal (generate/counter),
  10 root combo passives, proportional combat elemental XP & skill points, and Zhujii+ refinement
- Heart-Method combat AI (steady/balanced/frugal, dan poison decay/half/block, rest & safe retreat)
- 8-step novice guide (500 gold total) & 24h equivalent offline settlement
"""
from __future__ import annotations

import importlib.util
import math
import random
import secrets
import time
from pathlib import Path

_CAT_PATH = Path(__file__).resolve().with_name("xx_catalog.py")
_CAT_SPEC = importlib.util.spec_from_file_location("swordidle_xx_catalog", _CAT_PATH)
assert _CAT_SPEC is not None and _CAT_SPEC.loader is not None
CAT = importlib.util.module_from_spec(_CAT_SPEC)
_CAT_SPEC.loader.exec_module(CAT)

_BC_PATH = Path(__file__).resolve().with_name("balance_config.py")
_BC_SPEC = importlib.util.spec_from_file_location("swordidle_xx_balance_config", _BC_PATH)
assert _BC_SPEC is not None and _BC_SPEC.loader is not None
BC = importlib.util.module_from_spec(_BC_SPEC)
_BC_SPEC.loader.exec_module(BC)

INVENTORY_MAX_SLOTS = 28
WAREHOUSE_MAX_SLOTS = 100
QUEUE_MAX_LEN = 6
NPC_SELL_RATE = 0.95
OFFLINE_CAP_SEC = 24.0 * 3600.0


# ---------------------------------------------------------------------------
# 1. Item Key & Storage Helpers (28-slot Inventory + 100-slot Warehouse)
# ---------------------------------------------------------------------------

def _ikey(item_id: str, quality: str = "common") -> str:
    q = quality if quality in CAT.QUALITIES else "common"
    return f"{item_id}:{q}"


def _parse_ikey(key: str) -> tuple[str, str]:
    if ":" in key:
        iid, q = key.rsplit(":", 1)
        return iid, (q if q in CAT.QUALITIES else "common")
    return key, "common"


def _stack_cap_for(item_id: str, stage: int) -> int:
    spec = CAT.ITEMS.get(item_id)
    if not spec:
        return 99
    cat = spec.get("cat", "")
    if cat.startswith("pill_") or cat in ("talisman", "sand") or item_id == "jade_shard":
        s = max(0, min(9, int(stage)))
        return int(CAT.REALM_BREAK_TABLE[s]["stack_pill_cap"])
    if cat == "tool":
        return 1
    return 99


def inv_used_slots(xx: dict, stage: int) -> int:
    inv = xx.get("inventory") or {}
    used = 0
    for key, qty in inv.items():
        q = int(qty)
        if q <= 0:
            continue
        iid, _ = _parse_ikey(key)
        cap = max(1, _stack_cap_for(iid, stage))
        used += int(math.ceil(q / float(cap)))
    return used


def wh_used_slots(xx: dict) -> int:
    wh = xx.get("warehouse") or {}
    return sum(1 for v in wh.values() if int(v) > 0)


def add_item(
    xx: dict,
    stage: int,
    item_id: str,
    qty: int = 1,
    quality: str = "common",
    prefer_warehouse: bool = False,
) -> dict:
    """Add item to inventory (auto-overflow to warehouse when 28 slots full)."""
    qty = max(0, int(qty))
    if qty <= 0 or item_id not in CAT.ITEMS:
        return {"to_inv": 0, "to_wh": 0, "overflowed": False}
    key = _ikey(item_id, quality)
    inv = xx.setdefault("inventory", {})
    wh = xx.setdefault("warehouse", {})

    if prefer_warehouse:
        if key in wh or wh_used_slots(xx) < WAREHOUSE_MAX_SLOTS:
            wh[key] = int(wh.get(key, 0)) + qty
            return {"to_inv": 0, "to_wh": qty, "overflowed": False}
        return {"to_inv": 0, "to_wh": 0, "overflowed": True}

    cap = max(1, _stack_cap_for(item_id, stage))
    cur_inv_qty = int(inv.get(key, 0))
    cur_slots = inv_used_slots(xx, stage)
    cur_key_slots = int(math.ceil(cur_inv_qty / float(cap))) if cur_inv_qty > 0 else 0
    new_key_slots = int(math.ceil((cur_inv_qty + qty) / float(cap)))
    need_extra = new_key_slots - cur_key_slots

    if cur_slots + need_extra <= INVENTORY_MAX_SLOTS:
        inv[key] = cur_inv_qty + qty
        return {"to_inv": qty, "to_wh": 0, "overflowed": False}

    # Fit whatever fits in remaining inventory slots, overflow rest to warehouse
    free_slots = max(0, INVENTORY_MAX_SLOTS - cur_slots)
    cur_rem_in_stack = (cur_key_slots * cap) - cur_inv_qty
    can_inv = min(qty, cur_rem_in_stack + free_slots * cap)
    to_wh = qty - can_inv
    if can_inv > 0:
        inv[key] = cur_inv_qty + can_inv
    placed_wh = 0
    if to_wh > 0 and (key in wh or wh_used_slots(xx) < WAREHOUSE_MAX_SLOTS):
        wh[key] = int(wh.get(key, 0)) + to_wh
        placed_wh = to_wh
    return {"to_inv": can_inv, "to_wh": placed_wh, "overflowed": to_wh > 0}


def count_item(
    xx: dict,
    item_id: str,
    quality: str | None = None,
    include_warehouse: bool = True,
) -> int:
    total = 0
    buckets = [xx.get("inventory") or {}]
    if include_warehouse:
        buckets.append(xx.get("warehouse") or {})
    for b in buckets:
        if quality is not None:
            total += max(0, int(b.get(_ikey(item_id, quality), 0)))
        else:
            prefix = f"{item_id}:"
            for k, v in b.items():
                if k.startswith(prefix) and int(v) > 0:
                    total += int(v)
    return total


def consume_item(
    xx: dict,
    item_id: str,
    qty: int = 1,
    quality: str | None = None,
    include_warehouse: bool = True,
) -> list[tuple[str, int]]:
    """Consume qty of item_id from inventory first then warehouse; returns list of (quality, taken)."""
    need = max(0, int(qty))
    if need <= 0:
        return []
    if count_item(xx, item_id, quality=quality, include_warehouse=include_warehouse) < need:
        return []
    taken: list[tuple[str, int]] = []
    quals = [quality] if quality is not None else list(CAT.QUALITY_ORDER)
    buckets = [xx.setdefault("inventory", {})]
    if include_warehouse:
        buckets.append(xx.setdefault("warehouse", {}))
    for q in quals:
        if need <= 0:
            break
        key = _ikey(item_id, q)
        for b in buckets:
            if need <= 0:
                break
            have = max(0, int(b.get(key, 0)))
            if have <= 0:
                continue
            take = min(have, need)
            rem = have - take
            if rem <= 0:
                b.pop(key, None)
            else:
                b[key] = rem
            need -= take
            taken.append((q, take))
    return taken


def _roll_gather_quality(skill_lv: int) -> str:
    lv = max(1, int(skill_lv))
    r = random.random()
    p_leg = min(0.03, 0.002 + lv * 0.0002)
    p_epic = min(0.08, 0.014 + lv * 0.0006)
    p_rare = min(0.18, 0.055 + lv * 0.0014)
    p_unc = min(0.32, 0.150 + lv * 0.0022)
    if r < p_leg:
        return "legendary"
    if r < p_leg + p_epic:
        return "epic"
    if r < p_leg + p_epic + p_rare:
        return "rare"
    if r < p_leg + p_epic + p_rare + p_unc:
        return "uncommon"
    return "common"


def _roll_craft_quality(skill_lv: int, req_lv: int) -> str:
    diff = max(0, int(skill_lv) - int(req_lv))
    r = random.random()
    p_leg = min(0.035, 0.002 + diff * 0.0004)
    p_epic = min(0.10, 0.015 + diff * 0.0012)
    p_rare = min(0.22, 0.060 + diff * 0.0025)
    p_unc = min(0.35, 0.160 + diff * 0.0035)
    if r < p_leg:
        return "legendary"
    if r < p_leg + p_epic:
        return "epic"
    if r < p_leg + p_epic + p_rare:
        return "rare"
    if r < p_leg + p_epic + p_rare + p_unc:
        return "uncommon"
    return "common"


# ---------------------------------------------------------------------------
# 2. State Initialization & Safe Migration
# ---------------------------------------------------------------------------

def max_mp_for(stage: int, sub_layer: int) -> int:
    s = max(0, min(9, int(stage)))
    tbl = CAT.REALM_BREAK_TABLE[s]
    sub = max(1, min(int(tbl["layers"]), int(sub_layer)))
    return int(tbl["base_mp"] + (sub - 1) * tbl["layer_mp"])


def max_spell_slots_for(stage: int, sub_layer: int) -> int:
    s = int(stage)
    sub = int(sub_layer)
    if s >= 3:
        return 8
    if s >= 2 and sub >= 4:
        return 7
    return 6


def _default_xx_state(st: dict, now: float | None = None) -> dict:
    ts = time.time() if now is None else float(now)
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    sub = max(1, int(st.get("sub_layer", 1)))
    m_mp = max_mp_for(r_stage, sub)
    bal = CAT.MIND_PRESETS["balanced"]

    el_levels: dict[str, dict] = {}
    for el in CAT.ELEMENT_ORDER:
        el_levels[el] = {
            "lv": 1,
            "xp": 0,
            "pts": 1,
            "refine": {"power": 0, "save": 0, "guard": 0},
        }

    life_skills = {
        sk: {"lv": 1, "xp": 0}
        for sk in CAT.LIFE_SKILLS_META
    }

    # Starter supplies: recovery pills + 1 breakthrough pill; 0 spirit_grass & 0 pine_wood for Guide8 steps 2-3
    starter_inv = {
        _ikey("pill_hp_t1", "common"): 3,
        _ikey("pill_mp_t1", "common"): 2,
        _ikey("pill_break_t0", "common"): 1,
    }

    return {
        "version": CAT.XX_VERSION,
        "schedule": {
            "mode": "meditate",
            "target_id": "",
            "label": "吐纳打坐",
            "progress": 0.0,
            "cycle_sec": 3.0,
            "remaining_count": 0,
            "loop": False,
            "shelved": None,
            "queue": [],
        },
        "cult": {
            "art_name": "青云吐纳诀",
            "art_tier": "黄阶",
            "art_tier_mult": 1.0,
            "art_lv": 1,
            "art_xp": 0.0,
            "exp_acc": 0.0,
            "epiphany_timer": 0.0,
            "daily_day": time.strftime("%Y-%m-%d"),
            "cult_pill_quota": 50.0,
            "cult_pill_used_today": 0.0,
            "cult_pill_max": 150.0,
            "cap_notified_layer": "",
        },
        "life_skills": life_skills,
        "tools": {"mine": None, "wood": None, "herb": None, "fish": None},
        "inventory": starter_inv,
        "warehouse": {},
        "locks": {"warehouse": [], "bag": []},
        "sword_elements": {
            "chosen": False,
            "primary": None,
            "secondary": None,
            "resets_used": 0,
            "levels": el_levels,
            "active_slots": ["metal_basic", None, None, None, None, None],
            "unlocked_spells": {
                "metal_basic": 1,
                "wood_basic": 1,
                "water_basic": 1,
                "fire_basic": 1,
                "earth_basic": 1,
            },
            "cooldowns": {},
            "gcd_until": 0.0,
            "last_seal": {"element": None, "expires_at": 0.0},
            "last_reaction": "",
            "mob_debuff": {"armor_break": 0.0, "slow": 0.0, "burn_dmg": 0.0},
            "dmg_share_acc": {},
        },
        "combat": {
            "mp": m_mp,
            "dan_poison": 0.0,
            "resting_in_hunt": False,
            "mind": {
                "preset": "balanced",
                "strategy": "combo",
                "hp_pill_pct": int(bal["hp_pill_pct"]),
                "mp_pill_pct": int(bal["mp_pill_pct"]),
                "rest_hp_pct": int(bal["rest_hp_pct"]),
                "rest_target_pct": int(bal["rest_target_pct"]),
                "retreat_hp_pct": int(bal["retreat_hp_pct"]),
                "hp_pill_id": "pill_hp_t1",
                "mp_pill_id": "pill_mp_t1",
                "retreat_no_pill": True,
            },
            "talisman_buff": None,
        },
        "guide8": {
            "dismissed": False,
            "ack": False,
            "claimed": [],
            "counters": {
                "herb_gathered": 0,
                "wood_gathered": 0,
                "deposited": 0,
                "crafted_cult_pill": 0,
                "consumed_cult_pill": 0,
                "meditated": 0,
                "forged_once": 0,
            },
        },
        "offline_last_report": None,
        "last_xx_tick": ts,
    }


def ensure_xx_state(st: dict, now: float | None = None) -> dict:
    """Initialize or safely migrate st['xx'] without breaking legacy saves."""
    ts = time.time() if now is None else float(now)
    xx = st.get("xx")
    if not isinstance(xx, dict):
        xx = _default_xx_state(st, now=ts)
        # Existing progressed save gets gentle migration grace (no forced tutorial)
        if int(st.get("realm_stage", 0)) >= 1 or int(st.get("kills", 0)) >= 10:
            xx["guide8"]["ack"] = True
        st["xx"] = xx
        return xx

    base = _default_xx_state(st, now=ts)
    for k, v in base.items():
        if k not in xx or not isinstance(xx[k], type(v)):
            if v is not None:
                xx[k] = v
            else:
                xx.setdefault(k, v)
    # Deep ensure nested dicts
    for nest in ("schedule", "cult", "tools", "locks", "sword_elements", "combat", "guide8"):
        sub_b = base[nest]
        sub_x = xx.setdefault(nest, {})
        for nk, nv in sub_b.items():
            if nk not in sub_x:
                sub_x[nk] = nv
    for sk, sv in base["life_skills"].items():
        xx["life_skills"].setdefault(sk, dict(sv))
    for el, ev in base["sword_elements"]["levels"].items():
        lv_rec = xx["sword_elements"]["levels"].setdefault(el, dict(ev))
        lv_rec.setdefault("lv", 1)
        lv_rec.setdefault("xp", 0)
        lv_rec.setdefault("pts", 1)
        ref = lv_rec.setdefault("refine", {})
        ref.setdefault("power", 0)
        ref.setdefault("save", 0)
        ref.setdefault("guard", 0)
    for ck, cv in base["guide8"]["counters"].items():
        xx["guide8"]["counters"].setdefault(ck, cv)
    for mk, mv in base["combat"]["mind"].items():
        xx["combat"]["mind"].setdefault(mk, mv)
    # Ensure active_slots length matches current realm unlock
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    sub_l = max(1, int(st.get("sub_layer", 1)))
    want_slots = max_spell_slots_for(r_stage, sub_l)
    slots = list(xx["sword_elements"].get("active_slots") or [])
    while len(slots) < want_slots:
        slots.append(None)
    xx["sword_elements"]["active_slots"] = slots[:want_slots]
    xx["version"] = CAT.XX_VERSION
    return xx


# ---------------------------------------------------------------------------
# 3. Unified Cultivation Formula (行中修) & Daily Quota Refill
# ---------------------------------------------------------------------------

def _refill_daily_quota(xx: dict) -> None:
    cult = xx["cult"]
    today = time.strftime("%Y-%m-%d")
    prev = str(cult.get("daily_day") or "")
    if prev != today:
        try:
            # Compute days elapsed safely via struct_time
            t_prev = time.mktime(time.strptime(prev, "%Y-%m-%d")) if prev else time.time() - 86400
            t_now = time.mktime(time.strptime(today, "%Y-%m-%d"))
            days = max(1, min(3, int(round((t_now - t_prev) / 86400.0))))
        except Exception:
            days = 1
        max_q = float(cult.get("cult_pill_max", 150.0))
        cult["cult_pill_quota"] = min(max_q, float(cult.get("cult_pill_quota", 50.0)) + 50.0 * days)
        cult["cult_pill_used_today"] = 0.0
        cult["daily_day"] = today


def calc_cult_exp_per_hr(st: dict, mode: str | None = None) -> tuple[float, float]:
    """Return (exp_per_hr, activity_factor) using exact blueprint formula:
    12 * stage_mult * spirit_loc_mult * art_tier_mult * meridian_mult * (1 + art_prof_bonus) * activity_factor
    """
    xx = ensure_xx_state(st)
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    stage_mult = float(CAT.REALM_BREAK_TABLE[r_stage]["stage_mult"])

    # Spirit location multiplier (dongfu level / spirit veins)
    df = st.get("dongfu") or {}
    df_lv = max(1, int(df.get("level", 1)))
    spirit_loc_mult = 1.0 + min(0.50, (df_lv - 1) * 0.05)

    # Cultivation art tier & proficiency bonus
    cult = xx["cult"]
    art_tier_mult = max(1.0, float(cult.get("art_tier_mult", 1.0)))
    art_lv = max(1, int(cult.get("art_lv", 1)))
    art_prof_bonus = min(0.80, (art_lv - 1) * 0.04)

    # Meridian resonance multiplier (primary 1.25x * secondary 1.10x + forge resonance)
    se = xx["sword_elements"]
    meridian_mult = 1.0
    if se.get("primary"):
        meridian_mult *= 1.25
    if se.get("secondary"):
        meridian_mult *= 1.10
    forge_lv = max(0, int((st.get("flying_sword") or {}).get("forge_lv", 0)))
    meridian_mult *= (1.0 + min(0.40, forge_lv * 0.015))

    cur_mode = str(mode or xx["schedule"].get("mode") or "meditate")
    act_factor = float(CAT.ACTIVITY_FACTORS.get(cur_mode, 1.0))

    exp_hr = 12.0 * stage_mult * spirit_loc_mult * art_tier_mult * meridian_mult * (1.0 + art_prof_bonus) * act_factor
    return round(exp_hr, 2), act_factor


def _grant_xx_exp(engine: object, st: dict, amount: float) -> int:
    """Grant EXP without auto-jumping sub-layers; preserve overflow up to current major realm."""
    xx = ensure_xx_state(st)
    cult = xx["cult"]
    cult["exp_acc"] = float(cult.get("exp_acc", 0.0)) + max(0.0, float(amount))
    whole = int(cult["exp_acc"])
    if whole <= 0:
        return 0
    cult["exp_acc"] -= whole
    return _add_raw_exp_with_manual_cap(engine, st, whole)


def _add_raw_exp_with_manual_cap(engine: object, st: dict, amount: int) -> int:
    gain = max(0, int(amount))
    if gain <= 0:
        return 0
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    max_l = int(CAT.REALM_BREAK_TABLE[r_stage]["layers"])
    sub = max(1, min(max_l, int(st.get("sub_layer", 1))))
    rem_cap = CAT.get_remaining_realm_exp(r_stage, sub)
    layer_need = CAT.get_layer_exp(r_stage, sub)

    prev = int(st.get("exp", 0))
    nxt = min(rem_cap, prev + gain)
    st["exp"] = nxt
    st["level"] = BC.cumulative_level(r_stage, sub)

    xx = ensure_xx_state(st)
    layer_tag = f"{r_stage}:{sub}"
    if prev < layer_need <= nxt and xx["cult"].get("cap_notified_layer") != layer_tag:
        xx["cult"]["cap_notified_layer"] = layer_tag
        if sub < max_l:
            pill_id = CAT.REALM_BREAK_TABLE[r_stage]["break_pill"]
            pill_name = CAT.ITEMS[pill_id]["name"]
            engine._log(f"✨ 当前层修为已圆满！请在【修行】服用「{pill_name}」手动晋阶（溢出修为已自动保留）")
        else:
            engine._log("⚡ 当前大境已圆满！请备妥破境丹前往升仙台渡劫破境！")
    return nxt - prev


# ---------------------------------------------------------------------------
# 4. Schedule Helpers (Label, Cycle Speed, Queue Pop & Shelf)
# ---------------------------------------------------------------------------

def _schedule_label(mode: str, target_id: str) -> str:
    if mode == "meditate":
        return "吐纳打坐"
    if mode == "gather":
        node = CAT.GATHER_NODE_MAP.get(target_id)
        if node:
            sk_name = CAT.LIFE_SKILLS_META[node["skill"]]["name"]
            it_name = CAT.ITEMS[node["item_id"]]["name"]
            return f"{sk_name}·{it_name}"
        return "采集"
    if mode == "craft":
        rec = CAT.CRAFT_RECIPE_MAP.get(target_id)
        if rec:
            st_map = {"smelt": "熔炼", "alchemy": "炼丹", "forge": "锻造", "talisman": "制符"}
            st_lbl = st_map.get(rec["station"], "加工")
            return f"{st_lbl}·{rec['name'].replace('炼制', '').replace('熔炼', '').replace('锻造', '')}"
        return "加工"
    if mode == "hunt":
        area = BC.AREAS.get(target_id)
        if area:
            return f"狩猎·{area['map']}"
        return "历练狩猎"
    return "吐纳打坐"


def calc_gather_cycle_sec(xx: dict, node: dict) -> float:
    sk = node["skill"]
    lv = int((xx["life_skills"].get(sk) or {}).get("lv", 1))
    req_lv = int(node.get("req_lv", 1))
    tool_id = (xx.get("tools") or {}).get(sk)
    tool_bonus = float((CAT.ITEMS.get(tool_id) or {}).get("speed_bonus", 0.0)) if tool_id else 0.0
    speed_mult = 1.0 + 0.005 * max(0, lv - req_lv) + tool_bonus
    return round(max(0.8, float(node["cycle_sec"]) / speed_mult), 2)


def calc_craft_cycle_sec(xx: dict, recipe: dict) -> float:
    sk = recipe["skill"]
    lv = int((xx["life_skills"].get(sk) or {}).get("lv", 1))
    req_lv = int(recipe.get("req_lv", 1))
    speed_mult = 1.0 + 0.005 * max(0, lv - req_lv)
    return round(max(1.0, float(recipe["cycle_sec"]) / speed_mult), 2)


def _award_life_xp(xx: dict, skill: str, xp: int, engine: object | None = None) -> bool:
    rec = xx["life_skills"].setdefault(skill, {"lv": 1, "xp": 0})
    rec["xp"] = int(rec.get("xp", 0)) + max(1, int(xp))
    leveled = False
    while rec["xp"] >= CAT.skill_xp_need(int(rec["lv"])):
        rec["xp"] -= CAT.skill_xp_need(int(rec["lv"]))
        rec["lv"] = int(rec["lv"]) + 1
        leveled = True
    if leveled and engine is not None:
        sk_name = CAT.LIFE_SKILLS_META.get(skill, {}).get("name", skill)
        engine._log(f"📈 百艺精进：「{sk_name}」提升至 Lv.{rec['lv']}！")
    return leveled


def _find_matching_ingredients(xx: dict, recipe: dict) -> dict[str, int] | None:
    """Return usable ingredient dict (primary or alt_ingredients) across inventory + warehouse."""
    candidates = [recipe["ingredients"]] + list(recipe.get("alt_ingredients") or [])
    for cand in candidates:
        ok = True
        for iid, req_qty in cand.items():
            if count_item(xx, iid, include_warehouse=True) < int(req_qty):
                ok = False
                break
        if ok:
            return cand
    return None


def _sync_legacy_mode_flags(st: dict, mode: str, target_id: str) -> None:
    if mode == "hunt":
        if target_id and target_id in BC.AREAS:
            st["area"] = target_id
            st["mob_hp"] = int(BC.AREAS[target_id]["hp"])
        st["hunting"] = True
        st["meditating"] = False
        st["resting"] = False
    else:
        st["hunting"] = False
        st["meditating"] = (mode == "meditate")


def _advance_queue_or_meditate(engine: object, st: dict, xx: dict, reason: str = "") -> None:
    sched = xx["schedule"]
    if bool(sched.get("loop")) and sched.get("mode") != "meditate":
        sched["queue"].append({
            "mode": sched["mode"],
            "target_id": sched["target_id"],
            "count": int(sched.get("orig_count", sched.get("remaining_count", 0))),
            "loop": True,
            "label": sched.get("label") or _schedule_label(sched["mode"], sched["target_id"]),
        })
    queue = sched.setdefault("queue", [])
    if queue:
        nxt = queue.pop(0)
        m = str(nxt.get("mode") or "meditate")
        tid = str(nxt.get("target_id") or "")
        cnt = max(0, int(nxt.get("count", 0)))
        lp = bool(nxt.get("loop", False))
        sched["mode"] = m
        sched["target_id"] = tid
        sched["label"] = _schedule_label(m, tid)
        sched["progress"] = 0.0
        sched["remaining_count"] = cnt
        sched["orig_count"] = cnt
        sched["loop"] = lp
        if m == "gather" and tid in CAT.GATHER_NODE_MAP:
            sched["cycle_sec"] = calc_gather_cycle_sec(xx, CAT.GATHER_NODE_MAP[tid])
        elif m == "craft" and tid in CAT.CRAFT_RECIPE_MAP:
            sched["cycle_sec"] = calc_craft_cycle_sec(xx, CAT.CRAFT_RECIPE_MAP[tid])
        else:
            sched["cycle_sec"] = 3.0
        _sync_legacy_mode_flags(st, m, tid)
        engine._log(f"📋 日程队列自动切换至「{sched['label']}」")
        return

    sched["mode"] = "meditate"
    sched["target_id"] = ""
    sched["label"] = "吐纳打坐"
    sched["progress"] = 0.0
    sched["cycle_sec"] = 3.0
    sched["remaining_count"] = 0
    sched["orig_count"] = 0
    sched["loop"] = False
    _sync_legacy_mode_flags(st, "meditate", "")
    if reason:
        engine._log(reason)


# ---------------------------------------------------------------------------
# 5. Crafted Real Equipment Factory (directly into st["bag"])
# ---------------------------------------------------------------------------

def _craft_real_equipment(engine: object, st: dict, recipe: dict, quality: str) -> dict:
    gs = recipe["gear_spec"]
    slot = str(gs["slot"])
    gt_num = max(1, min(7, int(gs.get("gear_tier", 1))))
    gt = BC.GEAR_TIERS.get(gt_num, BC.GEAR_TIERS[1])
    es = BC.EQUIP_SETS[str(gt["set_id"])]
    q_rank = int(CAT.QUALITIES.get(quality, CAT.QUALITIES["common"])["rank"])
    # Map quality rank (0..5) to tier index (0..5)
    tier = max(0, min(5, q_rank - 1 if q_rank >= 1 else 0))
    tier_names = ["凡品", "灵品", "玄品", "地品", "天品", "仙品"]
    tier_label = tier_names[tier]
    p_mult = float(gt["power_mult"])
    q_mult = float(CAT.QUALITIES.get(quality, CAT.QUALITIES["common"])["mult"])

    atk_w = 1.35 if slot in ("武器", "玉戒") else (0.65 if slot in ("道袍", "护腕", "腰带") else 1.0)
    hp_w = 1.45 if slot in ("道袍", "护腕", "腰带") else (0.65 if slot in ("武器", "玉戒") else 1.0)
    def_w = 1.35 if slot in ("道袍", "护腕", "腰带") else (0.95 if slot in ("剑冠", "玉佩", "剑履") else 0.65)

    atk = max(1, int(round((3.6 + tier * 1.1) * p_mult * q_mult * atk_w)))
    hp = max(6, int(round((14.0 + tier * 4.2) * p_mult * q_mult * hp_w)))
    defense = max(1, int(round((1.9 + tier * 0.65) * p_mult * q_mult * def_w)))
    score = max(1, int(round(atk * 4.5 + defense * 3.0 + hp * 0.5 + tier * 9.0 * p_mult)))

    item = {
        "id": f"craft-{secrets.token_hex(5)}",
        "name": str(gs["name"]),
        "slot": slot,
        "gear_tier": gt_num,
        "gear_tier_code": str(gt["code"]),
        "gear_era_name": str(gt["era_name"]),
        "set_id": str(es["id"]),
        "set_name": str(es["name"]),
        "tier": tier_label,
        "aff_tier": tier,
        "quality": quality,
        "enhance_lv": 0,
        "durability": 100,
        "max_durability": 100,
        "atk": atk,
        "dc": atk,
        "def": defense,
        "ac": defense,
        "hp": hp,
        "score": score,
        "melt_spirit": max(10, int(round(14 * p_mult * (1 + tier * 0.35)))),
        "melt_gold": max(12, int(round(16 * p_mult * (1 + tier * 0.35)))),
        "count": 1,
        "crafted": True,
    }
    bag = st.setdefault("bag", [])
    if len(bag) < 36:
        bag.append(item)
    return item


# ---------------------------------------------------------------------------
# 6. Five-Element Flying Sword Combat & Heart-Method AI
# ---------------------------------------------------------------------------

def _dan_poison_state(poison: float) -> str:
    if poison >= 100.0:
        return "丹毒闭脉"
    if poison >= 60.0:
        return "药效减半"
    if poison >= 25.0:
        return "微有积滞"
    return "清澄"


def _consume_combat_pill(
    engine: object,
    st: dict,
    xx: dict,
    stats: dict,
    kind: str,
    preferred_id: str,
) -> bool:
    """Auto-consume HP or MP pill respecting dan_poison (>=100 block, >=60 half)."""
    comb = xx["combat"]
    poison = float(comb.get("dan_poison", 0.0))
    if poison >= 100.0:
        return False
    pill_list = (
        ["pill_hp_t1", "pill_hp_t2", "pill_hp_t3"]
        if kind == "hp"
        else ["pill_mp_t1", "pill_mp_t2", "pill_mp_t3"]
    )
    order = ([preferred_id] if preferred_id in pill_list else []) + [p for p in pill_list if p != preferred_id]
    for pid in order:
        if count_item(xx, pid, include_warehouse=True) <= 0:
            continue
        taken = consume_item(xx, pid, qty=1, include_warehouse=True)
        if not taken:
            continue
        q_used = taken[0][0]
        q_mult = float(CAT.QUALITIES.get(q_used, CAT.QUALITIES["common"])["mult"])
        poison_mult = 0.5 if poison >= 60.0 else 1.0
        spec = CAT.ITEMS[pid]
        comb["dan_poison"] = min(120.0, poison + float(spec.get("poison", 12)))
        if kind == "hp":
            max_hp = max(1, int(stats["max_hp"]))
            heal = max(1, int(round(float(spec.get("hp_val", 40)) * q_mult * poison_mult)))
            st["hp"] = min(max_hp, int(st.get("hp", max_hp)) + heal)
            engine._log(f"💊 心法自动服「{spec['name']}」气血 +{heal}（丹毒 {int(comb['dan_poison'])}）")
        else:
            r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
            sub_l = max(1, int(st.get("sub_layer", 1)))
            m_mp = max_mp_for(r_stage, sub_l)
            rec = max(1, int(round(float(spec.get("mp_val", 30)) * q_mult * poison_mult)))
            comb["mp"] = min(m_mp, int(comb.get("mp", m_mp)) + rec)
            engine._log(f"💊 心法自动服「{spec['name']}」剑意 +{rec}（丹毒 {int(comb['dan_poison'])}）")
        return True
    return False


def _select_ready_spell(xx: dict, st: dict, stats: dict, now: float) -> dict:
    se = xx["sword_elements"]
    comb = xx["combat"]
    mind = comb["mind"]
    strategy = str(mind.get("strategy") or "combo")
    primary = se.get("primary")
    cur_mp = int(comb.get("mp", 0))
    cds = se.setdefault("cooldowns", {})
    unlocked = se.get("unlocked_spells") or {}

    max_hp = max(1, int(stats["max_hp"]))
    hp_pct = (int(st.get("hp", max_hp)) * 100.0) / max_hp
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    m_mp = max(1, max_mp_for(r_stage, int(st.get("sub_layer", 1))))
    mp_pct = (cur_mp * 100.0) / m_mp

    seal = se.get("last_seal") or {}
    seal_el = seal.get("element") if float(seal.get("expires_at", 0.0)) > now else None

    ready: list[tuple[float, dict]] = []
    fallback: dict | None = None
    for sid in se.get("active_slots") or []:
        if not sid or sid not in CAT.SWORD_SPELL_MAP:
            continue
        sp = CAT.SWORD_SPELL_MAP[sid]
        if sp.get("passive"):
            continue
        if int(unlocked.get(sid, 0)) <= 0 and sp.get("layer", 0) > 0:
            continue
        if sp.get("layer", 0) == 0 and fallback is None:
            fallback = sp
        if float(cds.get(sid, 0.0)) > now:
            continue
        mp_cost = _spell_mp_cost(xx, sp)
        if cur_mp < mp_cost:
            continue
        score = float(sp["mult"]) * 10.0 + float(sp["layer"]) * 2.0
        if strategy == "combo" and seal_el:
            rel = CAT.get_element_relation(seal_el, sp["element"])
            if rel == "generate":
                score += 40.0
            elif rel == "counter":
                score += 32.0
        elif strategy == "primary" and primary and sp["element"] == primary:
            score += 25.0
        elif strategy == "sustain":
            if hp_pct < 75.0 and sp["effect_type"] in ("heal", "shield", "lifesteal"):
                score += 45.0
            if mp_pct < 40.0 and sp["effect_type"] == "mp_restore":
                score += 45.0
        ready.append((score, sp))

    if ready:
        ready.sort(key=lambda x: x[0], reverse=True)
        return ready[0][1]
    if fallback is not None:
        return fallback
    p_el = primary if primary in CAT.ELEMENTS else "metal"
    return CAT.SWORD_SPELL_MAP[f"{p_el}_basic"]


def _spell_mp_cost(xx: dict, sp: dict) -> int:
    base_mp = int(sp.get("mp", 0))
    if base_mp <= 0:
        return 0
    se = xx["sword_elements"]
    el = sp["element"]
    mult = 1.0
    if se.get("primary") == el:
        mult -= 0.20
    elif se.get("secondary") == el:
        mult -= 0.10
    save_pts = int(((se["levels"].get(el) or {}).get("refine") or {}).get("save", 0))
    mult -= min(0.25, save_pts * 0.03)
    if el == "water" and int((se.get("unlocked_spells") or {}).get("water_l4_a", 0)) > 0:
        mult -= 0.15
    combo = CAT.get_root_combo(se.get("primary"), se.get("secondary"))
    if combo and combo["id"] == "water_fire":
        mult -= 0.12
    return max(1, int(round(base_mp * max(0.35, mult))))


def _award_element_xp(xx: dict, el: str, xp: int, engine: object | None = None) -> None:
    if el not in CAT.ELEMENTS or xp <= 0:
        return
    rec = xx["sword_elements"]["levels"][el]
    rec["xp"] = int(rec.get("xp", 0)) + int(xp)
    while rec["xp"] >= CAT.skill_xp_need(int(rec["lv"])):
        rec["xp"] -= CAT.skill_xp_need(int(rec["lv"]))
        rec["lv"] = int(rec["lv"]) + 1
        if rec["lv"] % 3 == 0:
            rec["pts"] = int(rec.get("pts", 0)) + 1
            if engine is not None:
                el_nm = CAT.ELEMENTS[el]["name"]
                engine._log(f"✨ {el_nm}系剑艺升至 Lv.{rec['lv']}，领悟 {el_nm}系剑道点 +1！")


def _drop_monster_mats(xx: dict, st: dict, area_id: str, beast_el: str, elite: bool) -> list[str]:
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    drops: list[str] = []
    if r_stage == 0:
        bone, hide = "beast_bone", "beast_hide"
    elif r_stage == 1:
        bone, hide = "hard_bone", "hard_hide"
    else:
        bone, hide = "spirit_bone", "spirit_hide"

    bonus = 0.15 if elite else 0.0
    if random.random() < 0.45 + bonus:
        add_item(xx, r_stage, bone, 1, "common")
        drops.append(CAT.ITEMS[bone]["name"])
    if random.random() < 0.45 + bonus:
        add_item(xx, r_stage, hide, 1, "common")
        drops.append(CAT.ITEMS[hide]["name"])
    ess_id = CAT.ELEMENTS.get(beast_el, CAT.ELEMENTS["wood"])["essence_id"]
    if random.random() < 0.22 + bonus:
        add_item(xx, r_stage, ess_id, 1, "common")
        drops.append(CAT.ITEMS[ess_id]["name"])
    if random.random() < 0.08 + bonus * 0.5:
        add_item(xx, r_stage, "jade_shard", 1, "common")
        drops.append(CAT.ITEMS["jade_shard"]["name"])
    return drops


def _execute_hunt_step(engine: object, st: dict, xx: dict, stats: dict, dt: float, now: float) -> None:
    """Real-time Flying Sword spell rotation + Five-Element Seal + Heart-Method AI."""
    sched = xx["schedule"]
    comb = xx["combat"]
    mind = comb["mind"]
    se = xx["sword_elements"]
    area_id = str(sched.get("target_id") or st.get("area") or "0:稻草人")
    if area_id not in BC.AREAS:
        area_id = "0:稻草人"
    area = BC.AREAS[area_id]
    st["area"] = area_id
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    sub_l = max(1, int(st.get("sub_layer", 1)))
    max_hp = max(1, int(stats["max_hp"]))
    m_mp = max(1, max_mp_for(r_stage, sub_l))

    cur_hp = max(1, min(max_hp, int(st.get("hp", max_hp))))
    cur_mp = max(0, min(m_mp, int(comb.get("mp", m_mp))))
    st["hp"] = cur_hp
    comb["mp"] = cur_mp

    # 1) Resting between mobs
    if comb.get("resting_in_hunt"):
        cur_hp = min(max_hp, cur_hp + max(1, int(round(max_hp * 0.10 * dt))))
        cur_mp = min(m_mp, cur_mp + max(1, int(round(m_mp * 0.08 * dt))))
        st["hp"] = cur_hp
        comb["mp"] = cur_mp
        if (cur_hp * 100.0 / max_hp) >= float(mind.get("rest_target_pct", 90)):
            comb["resting_in_hunt"] = False
            engine._log("🌿 调息完毕，继续御剑狩猎！")
        return

    # 2) Heart-Method auto pills & retreat check
    hp_pct = (cur_hp * 100.0) / max_hp
    mp_pct = (cur_mp * 100.0) / m_mp

    if hp_pct <= float(mind.get("hp_pill_pct", 35)):
        _consume_combat_pill(engine, st, xx, stats, "hp", str(mind.get("hp_pill_id") or "pill_hp_t1"))
        cur_hp = int(st["hp"])
        hp_pct = (cur_hp * 100.0) / max_hp

    if mp_pct <= float(mind.get("mp_pill_pct", 30)):
        _consume_combat_pill(engine, st, xx, stats, "mp", str(mind.get("mp_pill_id") or "pill_mp_t1"))
        cur_mp = int(comb["mp"])

    no_hp_pills = sum(count_item(xx, p, include_warehouse=True) for p in ("pill_hp_t1", "pill_hp_t2", "pill_hp_t3")) <= 0
    if hp_pct <= float(mind.get("retreat_hp_pct", 20)) or (
        bool(mind.get("retreat_no_pill", True)) and hp_pct <= float(mind.get("hp_pill_pct", 35)) and no_hp_pills
    ):
        _advance_queue_or_meditate(engine, st, xx, reason="🏃 气血触及心法撤退线/丹药耗尽，自动撤回吐纳调息！")
        return

    if int(st.get("mob_hp", area["hp"])) >= int(area["hp"]) and hp_pct <= float(mind.get("rest_hp_pct", 65)):
        comb["resting_in_hunt"] = True
        engine._log("🧘 战间气血偏低，按心法暂停原地调息...")
        return

    # 3) Cast Flying Sword Spells (1.0s GCD, up to 6 casts per tick)
    gcd_until = float(se.get("gcd_until", 0.0))
    if now < gcd_until:
        return
    casts = max(1, min(6, int(max(1.0, dt) // 1.0)))
    beast_el = CAT.AREA_ELEMENTS.get(area_id, "wood")
    primary = se.get("primary")
    secondary = se.get("secondary")
    combo = CAT.get_root_combo(primary, secondary)
    combo_active = combo is not None and (r_stage >= 1 and (r_stage >= 2 or sub_l >= 5) or True)
    # Note: 10 combo passives fully empower primary/secondary resonance

    for _ in range(casts):
        sp = _select_ready_spell(xx, st, stats, now)
        el = sp["element"]
        mp_cost = _spell_mp_cost(xx, sp)
        if int(comb.get("mp", 0)) < mp_cost:
            sp = CAT.SWORD_SPELL_MAP[f"{(primary or 'metal')}_basic"]
            el = sp["element"]
            mp_cost = 0
        comb["mp"] = max(0, int(comb.get("mp", 0)) - mp_cost)
        se.setdefault("cooldowns", {})[sp["id"]] = now + float(sp["cd"])
        se["gcd_until"] = now + 1.0

        # Base damage
        raw_atk = random.uniform(float(stats["dc_min"]), float(stats["dc_max"]))
        rank = max(1, int((se.get("unlocked_spells") or {}).get(sp["id"], 1)))
        el_rec = se["levels"][el]
        el_lv = int(el_rec.get("lv", 1))
        pow_pts = int((el_rec.get("refine") or {}).get("power", 0))

        dmg_mult = float(sp["mult"]) * (1.0 + 0.08 * (rank - 1))
        dmg_mult *= (1.0 + 0.005 * el_lv + 0.03 * pow_pts)
        if el == primary:
            dmg_mult *= 1.20
        elif el == secondary:
            dmg_mult *= 1.10

        # L4 passives
        unl = se.get("unlocked_spells") or {}
        if el == "metal" and int(unl.get("metal_l4_b", 0)) > 0:
            dmg_mult *= 1.12
        if el == "fire" and int(unl.get("fire_l4_a", 0)) > 0:
            dmg_mult *= 1.14

        # Five-Element Seal (6s) reaction
        seal = se.get("last_seal") or {}
        seal_el = seal.get("element") if float(seal.get("expires_at", 0.0)) > now else None
        effect_mult = 1.0
        reaction_txt = ""
        if seal_el and seal_el != el:
            rel = CAT.get_element_relation(seal_el, el)
            is_dual = bool(primary and secondary and {seal_el, el} == {primary, secondary})
            if rel == "generate":
                g_mult = 1.30 if is_dual else 1.25
                dmg_mult *= g_mult
                effect_mult = 2.0
                c_tag = f"·{combo['name']}" if (is_dual and combo) else ""
                reaction_txt = f"相生{c_tag}({CAT.ELEMENTS[seal_el]['name']}→{CAT.ELEMENTS[el]['name']} ×{g_mult:.2f})"
            elif rel == "counter":
                c_mult = 1.36 if is_dual else 1.30
                dmg_mult *= c_mult
                c_tag = f"·{combo['name']}" if (is_dual and combo) else ""
                reaction_txt = f"相克{c_tag}({CAT.ELEMENTS[el]['name']}克{CAT.ELEMENTS[seal_el]['name']} ×{c_mult:.2f})"
        se["last_seal"] = {"element": el, "expires_at": now + 6.0}
        if reaction_txt:
            se["last_reaction"] = reaction_txt

        # Beast guard element counter
        if CAT.ELEMENT_CTR.get(el) == beast_el:
            dmg_mult *= 1.25
        elif CAT.ELEMENT_CTR.get(beast_el) == el:
            dmg_mult *= 0.85

        # Armor break bonus on mob
        debuff = se.setdefault("mob_debuff", {"armor_break": 0.0, "slow": 0.0, "burn_dmg": 0.0})
        if float(debuff.get("armor_break", 0.0)) > 0:
            dmg_mult *= (1.0 + min(0.45, float(debuff["armor_break"])))

        # Crit roll
        crit_rate = float(stats.get("crit_rate", 10.0))
        if sp["effect_type"] == "crit_up":
            crit_rate += float(sp["effect_val"]) * 100.0 * effect_mult
        if el == "metal" and int(unl.get("metal_l4_a", 0)) > 0:
            crit_rate += 10.0
        if el == "fire" and int(unl.get("fire_l4_b", 0)) > 0:
            crit_rate += 10.0
        crit_dmg_pct = float(stats.get("crit_dmg", 150.0))
        if combo_active and combo and combo["id"] == "metal_wood":
            crit_dmg_pct += 18.0
        is_crit = random.random() * 100.0 < min(85.0, crit_rate)
        if is_crit:
            dmg_mult *= (crit_dmg_pct / 100.0)

        final_dmg = max(1, int(round(raw_atk * dmg_mult)))

        # Apply spell effects (amplified 2x on相生!)
        eff_t = sp["effect_type"]
        eff_v = float(sp["effect_val"]) * effect_mult
        if eff_t == "armor_break":
            debuff["armor_break"] = min(0.45, max(float(debuff.get("armor_break", 0.0)), eff_v))
        elif eff_t == "slow":
            debuff["slow"] = min(0.55, max(float(debuff.get("slow", 0.0)), eff_v))
        elif eff_t == "burn":
            burn_bonus = 1.35 if (combo_active and combo and combo["id"] == "wood_fire") else 1.0
            burn_hit = max(1, int(round(final_dmg * eff_v * burn_bonus * 0.4)))
            final_dmg += burn_hit
        elif eff_t == "lifesteal":
            ls_bonus = 1.35 if (combo_active and combo and combo["id"] == "water_wood") else 1.0
            heal_v = max(1, int(round(final_dmg * eff_v * ls_bonus)))
            st["hp"] = min(max_hp, int(st["hp"]) + heal_v)
        elif eff_t == "heal":
            h_bonus = 1.15 if int(unl.get("wood_l4_a", 0)) > 0 else 1.0
            heal_v = max(1, int(round(max_hp * eff_v * h_bonus)))
            st["hp"] = min(max_hp, int(st["hp"]) + heal_v)
            if sp["id"] == "wood_l2_b":
                comb["dan_poison"] = max(0.0, float(comb.get("dan_poison", 0.0)) - 5.0)
        elif eff_t == "shield":
            sh_bonus = 1.20 if int(unl.get("earth_l4_b", 0)) > 0 else 1.0
            if combo_active and combo and combo["id"] == "earth_metal":
                sh_bonus *= 1.30
            sh_v = max(1, int(round(max_hp * eff_v * sh_bonus)))
            st["shield"] = min(max_hp, int(st.get("shield", 0)) + sh_v)
        elif eff_t == "mp_restore":
            comb["mp"] = min(m_mp, int(comb.get("mp", 0)) + int(round(eff_v)))

        # Track elemental damage share for XP split
        share = se.setdefault("dmg_share_acc", {})
        share[el] = float(share.get(el, 0.0)) + float(final_dmg)

        # Apply damage to mob
        st["mob_hp"] = int(st.get("mob_hp", area["hp"])) - final_dmg
        if st["mob_hp"] <= 0:
            st["kills"] = int(st.get("kills", 0)) + 1
            st["gold"] = int(st.get("gold", 0)) + max(1, int(area["gold"]))
            st["flying_sword"]["spirit"] = int(st["flying_sword"].get("spirit", 0)) + 6 + (4 if area["elite"] else 0)
            engine._grant_sword_art_xp(4 + (3 if area["elite"] else 0))
            engine._add_spirit_sense(3 if area["elite"] else 2)
            engine._unlock_codex("codex_mobs", area_id)
            engine._sync_spirit_tier()
            engine._try_paced_idle_drop(elite=bool(area["elite"]))

            # Split elemental combat XP proportionally
            total_el_xp = 12 + r_stage * 8 + (6 if area["elite"] else 0)
            tot_dmg = sum(float(v) for v in share.values())
            if tot_dmg > 0:
                for s_el, s_d in list(share.items()):
                    xp_part = max(1, int(round(total_el_xp * (float(s_d) / tot_dmg))))
                    _award_element_xp(xx, s_el, xp_part, engine=engine)
            else:
                _award_element_xp(xx, el, total_el_xp, engine=engine)
            se["dmg_share_acc"] = {}
            se["mob_debuff"] = {"armor_break": 0.0, "slow": 0.0, "burn_dmg": 0.0}
            _drop_monster_mats(xx, st, area_id, beast_el, bool(area["elite"]))

            st["mob_hp"] = int(area["hp"])
            if int(sched.get("remaining_count", 0)) > 0:
                sched["remaining_count"] = int(sched["remaining_count"]) - 1
                if sched["remaining_count"] <= 0:
                    _advance_queue_or_meditate(engine, st, xx, reason="✅ 狩猎目标已完成，转回吐纳打坐。")
                    return
            break

        # Surviving mob retaliates with 50/(50+DEF) + guard element mitigation
        mob_atk = float(area.get("atk", 5))
        def_val = float(stats.get("ac_max", 4))
        k_def = max(50.0, float(BC.STAGE_ANCHORS[r_stage]["base_def"]) * 3.5)
        mit = k_def / (k_def + def_val)
        # Guard element interaction (player primary meridian)
        g_mult = 1.0
        if primary:
            if CAT.ELEMENT_CTR.get(beast_el) == primary:
                g_mult = 1.15
            elif CAT.ELEMENT_CTR.get(primary) == beast_el:
                g_mult = 0.85
            elif primary == beast_el or CAT.ELEMENT_GEN.get(beast_el) == primary:
                g_mult = 0.90
        slow_red = max(0.45, 1.0 - float(debuff.get("slow", 0.0)))
        guard_pts = int(((se["levels"].get(primary or "metal") or {}).get("refine") or {}).get("guard", 0))
        dr_mult = max(0.35, 1.0 - guard_pts * 0.02 - (0.12 if int(unl.get("earth_l4_a", 0)) > 0 else 0.0))
        if combo_active and combo and combo["id"] == "fire_earth":
            dr_mult *= 0.90

        inc = max(1, int(round(mob_atk * mit * g_mult * slow_red * dr_mult * random.uniform(0.90, 1.10))))
        if combo_active and combo and combo["id"] == "earth_water":
            st["shield"] = min(max_hp, int(st.get("shield", 0)) + max(1, int(round(inc * 0.12))))
        sh = int(st.get("shield", 0))
        if sh >= inc:
            st["shield"] = sh - inc
        else:
            st["shield"] = 0
            st["hp"] = max(1, int(st["hp"]) - (inc - sh))

        # Re-check Heart-Method after retaliation
        hp_pct_after = (int(st["hp"]) * 100.0) / max_hp
        if hp_pct_after <= float(mind.get("hp_pill_pct", 35)):
            _consume_combat_pill(engine, st, xx, stats, "hp", str(mind.get("hp_pill_id") or "pill_hp_t1"))
            hp_pct_after = (int(st["hp"]) * 100.0) / max_hp
        if hp_pct_after <= float(mind.get("retreat_hp_pct", 20)):
            _advance_queue_or_meditate(engine, st, xx, reason="🏃 受创触及撤退线，已御剑安全撤离并转入吐纳！")
            return


# ---------------------------------------------------------------------------
# 7. Main Tick (tick_xx)
# ---------------------------------------------------------------------------

def tick_xx(engine: object, st: dict, dt: float, now: float) -> bool:
    """Advance xxidle single-thread schedule, 行中修 EXP, dan_poison, MP/HP regen.
    Returns True if tick_xx handled active wild hunting this tick.
    """
    xx = ensure_xx_state(st, now=now)
    _refill_daily_quota(xx)

    dt_eff = max(0.0, min(300.0, float(dt)))
    xx["last_xx_tick"] = now
    if dt_eff <= 0.0:
        return False

    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    sub_l = max(1, int(st.get("sub_layer", 1)))
    stats = engine._stats()
    max_hp = max(1, int(stats["max_hp"]))
    m_mp = max(1, max_mp_for(r_stage, sub_l))

    comb = xx["combat"]
    sched = xx["schedule"]
    mode = str(sched.get("mode") or "meditate")

    # 1) Dan poison decay (-1/sec)
    if float(comb.get("dan_poison", 0.0)) > 0.0:
        comb["dan_poison"] = max(0.0, float(comb["dan_poison"]) - dt_eff)

    # 2) MP & HP regeneration (town 100s full, wild 500s full)
    in_wild = (mode == "hunt") and not bool(comb.get("resting_in_hunt", False))
    mp_rate = (m_mp / 500.0) if in_wild else (m_mp / 100.0)
    comb["mp"] = min(m_mp, float(comb.get("mp", m_mp)) + mp_rate * dt_eff)
    if not in_wild and not st.get("boss_battle") and not st.get("endless_active") and dt_eff >= 0.25:
        cur_hp = int(st.get("hp", max_hp))
        if cur_hp < max_hp:
            regen_hp = int(round(max_hp * 0.08 * dt_eff))
            if regen_hp > 0:
                st["hp"] = min(max_hp, cur_hp + regen_hp)

    # 3) Unified 行中修 cultivation EXP
    exp_hr, _ = calc_cult_exp_per_hr(st, mode=mode)
    _grant_xx_exp(engine, st, (exp_hr / 3600.0) * dt_eff)

    # 4) Execute active single-thread mode
    if mode == "meditate":
        cult = xx["cult"]
        # Art proficiency ONLY grows during meditate
        cult["art_xp"] = float(cult.get("art_xp", 0.0)) + 2.0 * dt_eff
        while cult["art_xp"] >= 100.0 * (1.15 ** (int(cult["art_lv"]) - 1)):
            cult["art_xp"] -= 100.0 * (1.15 ** (int(cult["art_lv"]) - 1))
            cult["art_lv"] = int(cult["art_lv"]) + 1
            engine._log(f"📖 吐纳有得：《{cult['art_name']}》熟练升至 Lv.{cult['art_lv']}！")
        # Hourly 1% epiphany chance (+20% layer EXP)
        cult["epiphany_timer"] = float(cult.get("epiphany_timer", 0.0)) + dt_eff
        if cult["epiphany_timer"] >= 60.0:
            mins = int(cult["epiphany_timer"] // 60.0)
            cult["epiphany_timer"] -= mins * 60.0
            for _ in range(min(mins, 60)):
                if random.random() < (0.01 / 60.0):
                    bonus = max(5, int(round(CAT.get_layer_exp(r_stage, sub_l) * 0.20)))
                    _add_raw_exp_with_manual_cap(engine, st, bonus)
                    engine._log(f"💡 吐纳顿悟！豁然开朗，修为激增 +{bonus}！")
        sched["progress"] = (float(sched.get("progress", 0.0)) + dt_eff) % max(1.0, float(sched.get("cycle_sec", 3.0)))
        return False

    if mode == "gather":
        tid = str(sched.get("target_id") or "")
        node = CAT.GATHER_NODE_MAP.get(tid)
        if not node:
            _advance_queue_or_meditate(engine, st, xx)
            return False
        cyc = calc_gather_cycle_sec(xx, node)
        sched["cycle_sec"] = cyc
        prog = float(sched.get("progress", 0.0)) + dt_eff
        completed = int(prog // cyc)
        rem_prog = prog - completed * cyc
        if completed > 0:
            max_cycles = min(completed, 120)
            rem_cnt = int(sched.get("remaining_count", 0))
            if rem_cnt > 0:
                max_cycles = min(max_cycles, rem_cnt)
            sk = node["skill"]
            overflow_logged = False
            for _ in range(max_cycles):
                sk_lv = int((xx["life_skills"].get(sk) or {}).get("lv", 1))
                qual = _roll_gather_quality(sk_lv)
                res = add_item(xx, r_stage, node["item_id"], 1, qual)
                if res["overflowed"] and not overflow_logged:
                    overflow_logged = True
                    engine._log("📦 行囊已满，采集所得已自动转存至【洞府灵仓】！")
                b_id = node.get("bonus_item_id")
                if b_id and random.random() < float(node.get("bonus_chance", 0.0)):
                    add_item(xx, r_stage, b_id, 1, "common")
                    engine._log(f"✨ 采矿奇遇！额外掘得「{CAT.ITEMS[b_id]['name']}×1」！")
                _award_life_xp(xx, sk, int(node["xp"]), engine=engine)
                # Guide8 counters
                if node["item_id"] == "spirit_grass":
                    xx["guide8"]["counters"]["herb_gathered"] += 1
                elif node["item_id"] == "pine_wood":
                    xx["guide8"]["counters"]["wood_gathered"] += 1
            if rem_cnt > 0:
                sched["remaining_count"] = max(0, rem_cnt - max_cycles)
                if sched["remaining_count"] <= 0:
                    sched["progress"] = 0.0
                    _advance_queue_or_meditate(engine, st, xx, reason=f"✅ 「{sched['label']}」采集完毕，已转回吐纳。")
                    return False
        sched["progress"] = rem_prog
        return False

    if mode == "craft":
        tid = str(sched.get("target_id") or "")
        recipe = CAT.CRAFT_RECIPE_MAP.get(tid)
        if not recipe:
            _advance_queue_or_meditate(engine, st, xx)
            return False
        if _find_matching_ingredients(xx, recipe) is None:
            _advance_queue_or_meditate(engine, st, xx, reason=f"⚠️ 「{recipe['name']}」材料不足，已切回吐纳打坐。")
            return False
        cyc = calc_craft_cycle_sec(xx, recipe)
        sched["cycle_sec"] = cyc
        prog = float(sched.get("progress", 0.0)) + dt_eff
        completed = int(prog // cyc)
        rem_prog = prog - completed * cyc
        if completed > 0:
            max_cycles = min(completed, 80)
            rem_cnt = int(sched.get("remaining_count", 0))
            if rem_cnt > 0:
                max_cycles = min(max_cycles, rem_cnt)
            sk = recipe["skill"]
            done_cnt = 0
            for _ in range(max_cycles):
                ing = _find_matching_ingredients(xx, recipe)
                if ing is None:
                    _advance_queue_or_meditate(engine, st, xx, reason=f"⚠️ 「{recipe['name']}」材料耗尽，已切回吐纳打坐。")
                    return False
                for iid, r_qty in ing.items():
                    consume_item(xx, iid, int(r_qty), include_warehouse=True)
                sk_lv = int((xx["life_skills"].get(sk) or {}).get("lv", 1))
                _award_life_xp(xx, sk, int(recipe["xp"]), engine=engine)
                done_cnt += 1

                if recipe.get("gear_spec"):
                    qual = _roll_craft_quality(sk_lv, int(recipe["req_lv"]))
                    gear = _craft_real_equipment(engine, st, recipe, qual)
                    xx["guide8"]["counters"]["forged_once"] += 1
                    engine._log(f"⚒️ 锻造成功：获得【{gear['tier']}】{gear['name']}（攻+{gear['atk']} 防+{gear['def']} 血+{gear['hp']}）")
                elif recipe["station"] == "alchemy":
                    s_rate = min(0.98, float(recipe["success_rate"]) + 0.005 * max(0, sk_lv - int(recipe["req_lv"])))
                    if random.random() < s_rate:
                        qual = _roll_craft_quality(sk_lv, int(recipe["req_lv"]))
                    else:
                        qual = "inferior" if recipe.get("inferior_ok") else "common"
                    add_item(xx, r_stage, recipe["output_id"], int(recipe["output_qty"]), qual)
                    if recipe["output_id"] == "pill_cult_t1":
                        xx["guide8"]["counters"]["crafted_cult_pill"] += 1
                else:
                    qual = _roll_craft_quality(sk_lv, int(recipe["req_lv"]))
                    add_item(xx, r_stage, recipe["output_id"], int(recipe["output_qty"]), qual)
                    if sk == "forge":
                        xx["guide8"]["counters"]["forged_once"] += 1

            if rem_cnt > 0:
                sched["remaining_count"] = max(0, rem_cnt - done_cnt)
                if sched["remaining_count"] <= 0:
                    sched["progress"] = 0.0
                    _advance_queue_or_meditate(engine, st, xx, reason=f"✅ 「{recipe['name']}」加工完成，已切回吐纳。")
                    return False
        sched["progress"] = rem_prog
        return False

    if mode == "hunt":
        if st.get("boss_battle") or st.get("endless_active"):
            return False
        _execute_hunt_step(engine, st, xx, stats, dt_eff, now)
        return True

    return False


# ---------------------------------------------------------------------------
# 8. Hunt Preview & 24h Equivalent Offline Settlement
# ---------------------------------------------------------------------------

def compute_hunt_preview(engine: object, st: dict, area_id: str) -> dict:
    xx = ensure_xx_state(st)
    area = BC.AREAS.get(area_id) or BC.AREAS["0:稻草人"]
    stats = engine._stats()
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    se = xx["sword_elements"]
    primary = se.get("primary")
    beast_el = CAT.AREA_ELEMENTS.get(area_id, "wood")

    avg_atk = (float(stats["dc_min"]) + float(stats["dc_max"])) * 0.5
    el_mult = 1.25 if (primary and CAT.ELEMENT_CTR.get(primary) == beast_el) else (
        0.85 if (primary and CAT.ELEMENT_CTR.get(beast_el) == primary) else 1.0
    )
    mer_mult = 1.20 if primary else 1.0
    eff_dps = max(1.0, avg_atk * 1.35 * el_mult * mer_mult)
    hits_to_kill = max(1.0, math.ceil(float(area["hp"]) / eff_dps))
    sec_per_kill = max(2.2, hits_to_kill * 1.15 + 1.0)
    kills_per_hr = round(3600.0 / sec_per_kill, 1)

    exp_per_hr, _ = calc_cult_exp_per_hr(st, mode="hunt")
    gold_per_hr = int(round(kills_per_hr * float(area["gold"])))

    # Incoming DPS vs HP pill sustainability
    k_def = max(50.0, float(BC.STAGE_ANCHORS[r_stage]["base_def"]) * 3.5)
    mit = k_def / (k_def + float(stats["ac_max"]))
    g_mult = 1.15 if (primary and CAT.ELEMENT_CTR.get(beast_el) == primary) else (
        0.85 if (primary and CAT.ELEMENT_CTR.get(primary) == beast_el) else 1.0
    )
    dmg_per_hit = max(1.0, float(area.get("atk", 5)) * mit * g_mult)
    hits_taken_per_kill = max(0.0, hits_to_kill - 1.0)
    dmg_per_hr = dmg_per_kill = dmg_per_hit * hits_taken_per_kill
    dmg_per_hr = dmg_per_kill * kills_per_hr

    # Passive sustain (between-mob regen / wood lifesteal)
    sustain_per_hr = float(stats["max_hp"]) * 0.6
    net_dmg_hr = max(0.0, dmg_per_hr - sustain_per_hr)
    hp_pill_id = str(xx["combat"]["mind"].get("hp_pill_id") or "pill_hp_t1")
    pill_heal = float((CAT.ITEMS.get(hp_pill_id) or CAT.ITEMS["pill_hp_t1"]).get("hp_val", 40))
    pills_per_hr = round(net_dmg_hr / max(10.0, pill_heal), 1)
    owned_hp_pills = sum(count_item(xx, p, include_warehouse=True) for p in ("pill_hp_t1", "pill_hp_t2", "pill_hp_t3"))
    if pills_per_hr <= 0.1:
        pill_runout_min = 9999
    else:
        pill_runout_min = int(round((owned_hp_pills / pills_per_hr) * 60.0))

    max_hp = max(1.0, float(stats["max_hp"]))
    if dmg_per_kill < max_hp * 0.18:
        risk_level = "安稳"
    elif dmg_per_kill < max_hp * 0.45:
        risk_level = "可控"
    else:
        risk_level = "凶险"

    return {
        "area_id": area_id,
        "beast_element": beast_el,
        "beast_element_name": CAT.ELEMENTS[beast_el]["name"],
        "kills_per_hr": kills_per_hr,
        "exp_per_hr": exp_per_hr,
        "gold_per_hr": gold_per_hr,
        "pills_per_hr": pills_per_hr,
        "pill_runout_min": pill_runout_min,
        "risk_level": risk_level,
    }


def settle_offline_xx(engine: object, st: dict, offline_sec: float, now: float | None = None) -> dict:
    """24h 100% equivalent offline simulation for current schedule + queue / wandering."""
    ts = time.time() if now is None else float(now)
    xx = ensure_xx_state(st, now=ts)
    _refill_daily_quota(xx)

    elapsed = max(0.0, min(OFFLINE_CAP_SEC, float(offline_sec)))
    if elapsed < 60.0:
        return {"elapsed_sec": int(elapsed), "minutes": 0, "exp": 0, "gold": 0, "kills": 0, "items": {}, "summary": "离线不足 1 分钟"}

    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    sched = xx["schedule"]
    start_mode = str(sched.get("mode") or "meditate")
    rem_sec = elapsed
    tot_exp = 0
    tot_gold = 0
    tot_kills = 0
    items_gained: dict[str, int] = {}
    skills_xp: dict[str, int] = {}

    # Simulate up to 8 schedule segments (current + queue transitions)
    for _ in range(8):
        if rem_sec <= 1.0:
            break
        mode = str(sched.get("mode") or "meditate")
        tid = str(sched.get("target_id") or "")
        exp_hr, _ = calc_cult_exp_per_hr(st, mode=mode)

        if mode == "gather" and tid in CAT.GATHER_NODE_MAP:
            node = CAT.GATHER_NODE_MAP[tid]
            cyc = calc_gather_cycle_sec(xx, node)
            possible = int(rem_sec // cyc)
            rc = int(sched.get("remaining_count", 0))
            do_n = min(possible, rc) if rc > 0 else possible
            used_sec = do_n * cyc
            if do_n > 0:
                sk = node["skill"]
                sk_lv = int((xx["life_skills"].get(sk) or {}).get("lv", 1))
                # Batch quality distribution for speed
                add_item(xx, r_stage, node["item_id"], do_n, "common", prefer_warehouse=True)
                items_gained[node["item_id"]] = items_gained.get(node["item_id"], 0) + do_n
                if node.get("bonus_item_id"):
                    b_cnt = int(round(do_n * float(node.get("bonus_chance", 0.0))))
                    if b_cnt > 0:
                        add_item(xx, r_stage, node["bonus_item_id"], b_cnt, "common", prefer_warehouse=True)
                        items_gained[node["bonus_item_id"]] = items_gained.get(node["bonus_item_id"], 0) + b_cnt
                xp_g = do_n * int(node["xp"])
                _award_life_xp(xx, sk, xp_g)
                skills_xp[sk] = skills_xp.get(sk, 0) + xp_g
                if node["item_id"] == "spirit_grass":
                    xx["guide8"]["counters"]["herb_gathered"] += do_n
                elif node["item_id"] == "pine_wood":
                    xx["guide8"]["counters"]["wood_gathered"] += do_n
                tot_exp += _grant_xx_exp(engine, st, (exp_hr / 3600.0) * used_sec)
                rem_sec -= used_sec
            if rc > 0:
                sched["remaining_count"] = max(0, rc - do_n)
                if sched["remaining_count"] <= 0:
                    _advance_queue_or_meditate(engine, st, xx)
                    continue
            break

        if mode == "craft" and tid in CAT.CRAFT_RECIPE_MAP:
            recipe = CAT.CRAFT_RECIPE_MAP[tid]
            cyc = calc_craft_cycle_sec(xx, recipe)
            possible = int(rem_sec // cyc)
            rc = int(sched.get("remaining_count", 0))
            max_n = min(possible, rc) if rc > 0 else possible
            done_n = 0
            sk = recipe["skill"]
            for _ in range(min(max_n, 2000)):
                ing = _find_matching_ingredients(xx, recipe)
                if ing is None:
                    break
                for iid, iq in ing.items():
                    consume_item(xx, iid, int(iq), include_warehouse=True)
                done_n += 1
                if recipe.get("gear_spec"):
                    _craft_real_equipment(engine, st, recipe, "common")
                    xx["guide8"]["counters"]["forged_once"] += 1
                else:
                    add_item(xx, r_stage, recipe["output_id"], int(recipe["output_qty"]), "common", prefer_warehouse=True)
                    items_gained[recipe["output_id"]] = items_gained.get(recipe["output_id"], 0) + int(recipe["output_qty"])
                    if recipe["output_id"] == "pill_cult_t1":
                        xx["guide8"]["counters"]["crafted_cult_pill"] += 1
                    if sk == "forge":
                        xx["guide8"]["counters"]["forged_once"] += 1
            used_sec = done_n * cyc
            if done_n > 0:
                xp_g = done_n * int(recipe["xp"])
                _award_life_xp(xx, sk, xp_g)
                skills_xp[sk] = skills_xp.get(sk, 0) + xp_g
                tot_exp += _grant_xx_exp(engine, st, (exp_hr / 3600.0) * used_sec)
                rem_sec -= used_sec
            if rc > 0:
                sched["remaining_count"] = max(0, rc - done_n)
            if done_n < max_n or (rc > 0 and sched["remaining_count"] <= 0):
                _advance_queue_or_meditate(engine, st, xx)
                continue
            break

        if mode == "hunt":
            area_id = tid if tid in BC.AREAS else str(st.get("area") or "0:稻草人")
            prev = compute_hunt_preview(engine, st, area_id)
            runout_sec = float(prev["pill_runout_min"]) * 60.0
            mind = xx["combat"]["mind"]
            hunt_sec = min(rem_sec, runout_sec) if bool(mind.get("retreat_no_pill", True)) else rem_sec
            if hunt_sec > 0:
                hrs = hunt_sec / 3600.0
                kills = max(0, int(round(prev["kills_per_hr"] * hrs)))
                gold_g = int(round(prev["gold_per_hr"] * hrs))
                pills_used = int(round(prev["pills_per_hr"] * hrs))
                if pills_used > 0:
                    consume_item(xx, str(mind.get("hp_pill_id") or "pill_hp_t1"), pills_used, include_warehouse=True)
                st["kills"] = int(st.get("kills", 0)) + kills
                st["gold"] = int(st.get("gold", 0)) + gold_g
                tot_kills += kills
                tot_gold += gold_g
                tot_exp += _grant_xx_exp(engine, st, (exp_hr / 3600.0) * hunt_sec)
                # Elemental XP & monster mats
                p_el = xx["sword_elements"].get("primary") or "metal"
                _award_element_xp(xx, p_el, kills * (10 + r_stage * 6))
                if kills > 0:
                    bone = "beast_bone" if r_stage == 0 else ("hard_bone" if r_stage == 1 else "spirit_bone")
                    b_qty = max(1, int(round(kills * 0.40)))
                    add_item(xx, r_stage, bone, b_qty, "common", prefer_warehouse=True)
                    items_gained[bone] = items_gained.get(bone, 0) + b_qty
                rem_sec -= hunt_sec
            if rem_sec > 60.0:
                _advance_queue_or_meditate(engine, st, xx)
                continue
            break

        # Meditate (or offline wandering bonus if idle)
        tot_exp += _grant_xx_exp(engine, st, (exp_hr / 3600.0) * rem_sec)
        cult = xx["cult"]
        cult["art_xp"] = float(cult.get("art_xp", 0.0)) + 2.0 * rem_sec
        while cult["art_xp"] >= 100.0 * (1.15 ** (int(cult["art_lv"]) - 1)):
            cult["art_xp"] -= 100.0 * (1.15 ** (int(cult["art_lv"]) - 1))
            cult["art_lv"] = int(cult["art_lv"]) + 1
        # Offline wandering bonus when meditating >= 10 min
        if rem_sec >= 600.0:
            wander_batches = int(rem_sec // 1200.0)
            if wander_batches > 0:
                w_gold = wander_batches * (8 + r_stage * 10)
                st["gold"] = int(st.get("gold", 0)) + w_gold
                tot_gold += w_gold
                add_item(xx, r_stage, "spirit_grass", wander_batches, "common", prefer_warehouse=True)
                items_gained["spirit_grass"] = items_gained.get("spirit_grass", 0) + wander_batches
        rem_sec = 0.0
        break

    xx["combat"]["dan_poison"] = max(0.0, float(xx["combat"].get("dan_poison", 0.0)) - elapsed)
    mins = int(elapsed // 60)
    report = {
        "elapsed_sec": int(elapsed),
        "minutes": mins,
        "mode": start_mode,
        "exp": int(tot_exp),
        "gold": int(tot_gold),
        "kills": int(tot_kills),
        "items": [
            {"item_id": iid, "name": CAT.ITEMS[iid]["name"], "qty": q}
            for iid, q in items_gained.items()
            if iid in CAT.ITEMS and q > 0
        ],
        "skills_xp": skills_xp,
        "summary": f"离线 {mins} 分钟（{_schedule_label(start_mode, str(sched.get('target_id') or ''))}）：修为 +{tot_exp} · 灵金 +{tot_gold}" + (f" · 斩妖 {tot_kills}" if tot_kills else ""),
        "settled_at": ts,
    }
    xx["offline_last_report"] = report
    st["last_offline_claim_ts"] = ts
    engine._log("🌙 " + report["summary"])
    return report


# ---------------------------------------------------------------------------
# 9. Guide8 Progress Evaluator
# ---------------------------------------------------------------------------

def evaluate_guide8(st: dict, xx: dict) -> dict:
    g = xx["guide8"]
    cnt = g["counters"]
    claimed_set = set(str(x) for x in (g.get("claimed") or []))
    se = xx["sword_elements"]
    kills = int(st.get("kills", 0))
    forge_lv = int((st.get("flying_sword") or {}).get("forge_lv", 0))

    steps_out: list[dict] = []
    earned = 0
    total_rew = 0
    for spec in CAT.GUIDE8_STEPS:
        sid = spec["id"]
        rew = int(spec["reward_gold"])
        total_rew += rew
        claimed = sid in claimed_set
        if claimed:
            earned += rew

        if sid == "g1_intro":
            cur, goal = (1 if g.get("ack") else 0), 1
        elif sid == "g2_herb":
            cur, goal = min(2, int(cnt.get("herb_gathered", 0))), 2
        elif sid == "g3_wood":
            cur, goal = min(2, int(cnt.get("wood_gathered", 0))), 2
        elif sid == "g4_deposit":
            cur, goal = (1 if int(cnt.get("deposited", 0)) >= 1 else 0), 1
        elif sid == "g5_alchemy":
            cur, goal = (1 if int(cnt.get("crafted_cult_pill", 0)) >= 1 else 0), 1
        elif sid == "g6_meditate":
            pill_ok = int(cnt.get("consumed_cult_pill", 0)) >= 1
            med_ok = int(cnt.get("meditated", 0)) >= 1 or xx["schedule"].get("mode") == "meditate"
            cur, goal = (1 if (pill_ok and med_ok) else 0), 1
        elif sid == "g7_meridian":
            cur, goal = (1 if (se.get("chosen") and se.get("primary") and se.get("secondary")) else 0), 1
        else:  # g8_forge_hunt
            done8 = int(cnt.get("forged_once", 0)) >= 1 or forge_lv >= 1 or kills >= 3
            cur, goal = (1 if done8 else 0), 1

        done = cur >= goal or claimed
        steps_out.append({
            "id": sid,
            "no": int(spec["no"]),
            "title": spec["title"],
            "desc": spec["desc"],
            "target": spec["target"],
            "target_tab": spec["target_tab"],
            "done": done,
            "claimed": claimed,
            "can_claim": done and not claimed,
            "reward_gold": rew,
            "reward_text": f"灵金+{rew}" if rew > 0 else "开启剑途",
            "progress_text": f"{min(cur, goal)}/{goal}",
        })

    completed_count = sum(1 for s in steps_out if s["done"])
    all_claimed = all(s["claimed"] for s in steps_out)
    cur_step = next((s for s in steps_out if not s["claimed"]), steps_out[-1])
    active = (not bool(g.get("dismissed", False))) and (not all_claimed)

    return {
        "active": active,
        "dismissed": bool(g.get("dismissed", False)),
        "completed_count": completed_count,
        "total": len(steps_out),
        "total_reward": total_rew,
        "earned_reward": earned,
        "all_claimed": all_claimed,
        "current_step": cur_step,
        "steps": steps_out,
    }


# ---------------------------------------------------------------------------
# 10. All 24 xx_* Action Handlers
# ---------------------------------------------------------------------------

def handle_xx_action(engine: object, act: str, body: dict) -> tuple[bool, str, dict]:
    """Handle all xx_* actions. Returns (handled, issue_msg, extra_dict)."""
    if not act.startswith("xx_"):
        return False, "", {}

    st = engine.state
    now = time.time()
    xx = ensure_xx_state(st, now=now)
    _refill_daily_quota(xx)
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    sub_l = max(1, int(st.get("sub_layer", 1)))
    extra: dict = {}

    # 1. xx_schedule_set
    if act == "xx_schedule_set":
        mode = str(body.get("mode") or "meditate").strip()
        if mode not in ("meditate", "hunt", "gather", "craft"):
            raise ValueError("不支持的日程活动类型")
        target_id = str(body.get("target_id") or "").strip()
        count = max(0, int(body.get("count", 0) or 0))
        loop = bool(body.get("loop", False))
        as_queue = bool(body.get("queue", False))

        cycle_sec = 3.0
        if mode == "gather":
            node = CAT.GATHER_NODE_MAP.get(target_id)
            if not node:
                raise ValueError("未找到对应的采集节点")
            sk_lv = int((xx["life_skills"].get(node["skill"]) or {}).get("lv", 1))
            if r_stage < int(node["req_stage"]):
                raise ValueError(f"境界不足，采集「{node['name']}」需先突破至更高境界")
            if sk_lv < int(node["req_lv"]):
                raise ValueError(f"技能等级不足（需 Lv.{node['req_lv']}，当前 Lv.{sk_lv}）")
            cycle_sec = calc_gather_cycle_sec(xx, node)
        elif mode == "craft":
            rec = CAT.CRAFT_RECIPE_MAP.get(target_id)
            if not rec:
                raise ValueError("未找到对应的加工配方")
            sk_lv = int((xx["life_skills"].get(rec["skill"]) or {}).get("lv", 1))
            if r_stage < int(rec["req_stage"]):
                raise ValueError(f"境界不足，无法加工「{rec['name']}」")
            if sk_lv < int(rec["req_lv"]):
                raise ValueError(f"技能等级不足（需 Lv.{rec['req_lv']}，当前 Lv.{sk_lv}）")
            if not as_queue and _find_matching_ingredients(xx, rec) is None:
                raise ValueError(f"材料不足，无法开始「{rec['name']}」")
            cycle_sec = calc_craft_cycle_sec(xx, rec)
        elif mode == "hunt":
            if not target_id:
                target_id = str(st.get("area") or "0:稻草人")
            area = BC.AREAS.get(target_id)
            if not area:
                raise ValueError("未找到对应的狩猎区域")
            if r_stage < int(area["req_stage"]) or (r_stage == int(area["req_stage"]) and sub_l < int(area["req_sub_layer"])):
                raise ValueError(f"境界/层数不足，无法前往「{area['map']}」")

        label = _schedule_label(mode, target_id)
        sched = xx["schedule"]

        if as_queue:
            q = sched.setdefault("queue", [])
            if len(q) >= QUEUE_MAX_LEN:
                raise ValueError(f"日程队列已满（最多 {QUEUE_MAX_LEN} 项）")
            q.append({"mode": mode, "target_id": target_id, "count": count, "loop": loop, "label": label})
            return True, f"已将「{label}」加入日程队列（第 {len(q)} 位）", extra

        # Shelve current non-meditate work if switching
        cur_m = str(sched.get("mode") or "meditate")
        cur_t = str(sched.get("target_id") or "")
        if cur_m != "meditate" and (cur_m != mode or cur_t != target_id):
            sched["shelved"] = {
                "mode": cur_m,
                "target_id": cur_t,
                "label": str(sched.get("label") or _schedule_label(cur_m, cur_t)),
                "progress": float(sched.get("progress", 0.0)),
                "cycle_sec": float(sched.get("cycle_sec", 3.0)),
                "remaining_count": int(sched.get("remaining_count", 0)),
                "orig_count": int(sched.get("orig_count", sched.get("remaining_count", 0))),
                "loop": bool(sched.get("loop", False)),
            }

        sched["mode"] = mode
        sched["target_id"] = target_id
        sched["label"] = label
        sched["progress"] = 0.0
        sched["cycle_sec"] = cycle_sec
        sched["remaining_count"] = count
        sched["orig_count"] = count
        sched["loop"] = loop
        xx["combat"]["resting_in_hunt"] = False
        _sync_legacy_mode_flags(st, mode, target_id)
        if mode == "meditate":
            xx["guide8"]["counters"]["meditated"] += 1
        engine._log(f"🗓️ 日程切换：「{label}」" + (f"（目标 {count} 次）" if count > 0 else "（持续进行）"))
        return True, f"已开始「{label}」", extra

    # 2. xx_schedule_resume
    if act == "xx_schedule_resume":
        sched = xx["schedule"]
        sh = sched.get("shelved")
        if not isinstance(sh, dict):
            raise ValueError("当前没有被搁置的任务可恢复")
        cur_m = str(sched.get("mode") or "meditate")
        cur_t = str(sched.get("target_id") or "")
        new_shelf = None
        if cur_m != "meditate":
            new_shelf = {
                "mode": cur_m,
                "target_id": cur_t,
                "label": str(sched.get("label") or _schedule_label(cur_m, cur_t)),
                "progress": float(sched.get("progress", 0.0)),
                "cycle_sec": float(sched.get("cycle_sec", 3.0)),
                "remaining_count": int(sched.get("remaining_count", 0)),
                "orig_count": int(sched.get("orig_count", 0)),
                "loop": bool(sched.get("loop", False)),
            }
        sched["mode"] = str(sh["mode"])
        sched["target_id"] = str(sh.get("target_id") or "")
        sched["label"] = str(sh.get("label") or _schedule_label(sched["mode"], sched["target_id"]))
        sched["progress"] = float(sh.get("progress", 0.0))
        sched["cycle_sec"] = float(sh.get("cycle_sec", 3.0))
        sched["remaining_count"] = int(sh.get("remaining_count", 0))
        sched["orig_count"] = int(sh.get("orig_count", 0))
        sched["loop"] = bool(sh.get("loop", False))
        sched["shelved"] = new_shelf
        _sync_legacy_mode_flags(st, sched["mode"], sched["target_id"])
        return True, f"已恢复搁置日程：「{sched['label']}」", extra

    # 3. xx_schedule_stop
    if act == "xx_schedule_stop":
        sched = xx["schedule"]
        cur_m = str(sched.get("mode") or "meditate")
        if cur_m != "meditate":
            sched["shelved"] = {
                "mode": cur_m,
                "target_id": str(sched.get("target_id") or ""),
                "label": str(sched.get("label") or _schedule_label(cur_m, str(sched.get("target_id") or ""))),
                "progress": float(sched.get("progress", 0.0)),
                "cycle_sec": float(sched.get("cycle_sec", 3.0)),
                "remaining_count": int(sched.get("remaining_count", 0)),
                "orig_count": int(sched.get("orig_count", 0)),
                "loop": bool(sched.get("loop", False)),
            }
        sched["mode"] = "meditate"
        sched["target_id"] = ""
        sched["label"] = "吐纳打坐"
        sched["progress"] = 0.0
        sched["cycle_sec"] = 3.0
        sched["remaining_count"] = 0
        sched["loop"] = False
        _sync_legacy_mode_flags(st, "meditate", "")
        xx["guide8"]["counters"]["meditated"] += 1
        return True, "已暂停当前工作并切回【吐纳打坐】（原任务进度已自动搁置保留）", extra

    # 4. xx_schedule_queue_del
    if act == "xx_schedule_queue_del":
        idx = int(body.get("index", -1))
        q = xx["schedule"].setdefault("queue", [])
        if idx < 0 or idx >= len(q):
            raise ValueError("队列索引无效")
        removed = q.pop(idx)
        return True, f"已从日程队列移除「{removed.get('label', '任务')}」", extra

    # 5. xx_guide8_ack
    if act == "xx_guide8_ack":
        xx["guide8"]["ack"] = True
        if "g1_intro" not in xx["guide8"]["claimed"]:
            xx["guide8"]["claimed"].append("g1_intro")
        return True, "已踏入剑途！请按八步指引开启洞府采药与吐纳修行。", extra

    # 6. xx_guide8_claim
    if act == "xx_guide8_claim":
        step_id = str(body.get("step_id") or "").strip()
        g_view = evaluate_guide8(st, xx)
        step = next((s for s in g_view["steps"] if s["id"] == step_id), None)
        if not step:
            raise ValueError("未找到对应的入门步骤")
        if step["claimed"]:
            return True, f"「{step['title']}」赏赐已领取", extra
        if not step["done"]:
            raise ValueError(f"「{step['title']}」尚未完成（当前 {step['progress_text']}）")
        xx["guide8"]["claimed"].append(step_id)
        rew = int(step["reward_gold"])
        if rew > 0:
            st["gold"] = int(st.get("gold", 0)) + rew
        engine._log(f"🎁 完成新手八步「{step['title']}」" + (f"，获赏灵金 +{rew}！" if rew > 0 else "！"))
        extra["claimed_step"] = step_id
        extra["reward_gold"] = rew
        return True, f"已领取「{step['title']}」赏赐" + (f"：灵金 +{rew}" if rew > 0 else ""), extra

    # 7. xx_guide8_skip
    if act == "xx_guide8_skip":
        dismissed = bool(body.get("dismissed", True))
        xx["guide8"]["dismissed"] = dismissed
        return True, ("已隐藏八步新手引导（可在设置中重新开启）" if dismissed else "已重新开启八步新手引导"), extra

    # 8. xx_bag_deposit_all
    if act == "xx_bag_deposit_all":
        inv = xx.setdefault("inventory", {})
        wh = xx.setdefault("warehouse", {})
        moved_types = 0
        moved_qty = 0
        for key, qty in list(inv.items()):
            q = int(qty)
            if q <= 0:
                inv.pop(key, None)
                continue
            if key in wh or wh_used_slots(xx) < WAREHOUSE_MAX_SLOTS:
                wh[key] = int(wh.get(key, 0)) + q
                inv.pop(key, None)
                moved_types += 1
                moved_qty += q
        xx["guide8"]["counters"]["deposited"] += 1
        return True, f"已将行囊 {moved_qty} 件物品（{moved_types} 类）存入【洞府灵仓】", extra

    # 9. xx_bag_withdraw
    if act == "xx_bag_withdraw":
        iid = str(body.get("item_id") or "").strip()
        qual = str(body.get("quality") or "common").strip()
        qty = max(1, int(body.get("qty", 1) or 1))
        key = _ikey(iid, qual)
        wh = xx.setdefault("warehouse", {})
        have = int(wh.get(key, 0))
        if have <= 0:
            raise ValueError("灵仓中未找到该物品")
        take = min(have, qty)
        res = add_item(xx, r_stage, iid, take, qual, prefer_warehouse=False)
        taken_inv = int(res["to_inv"])
        if taken_inv <= 0:
            raise ValueError("行囊 28 格已满，请先腾出空位")
        rem = have - taken_inv
        if rem <= 0:
            wh.pop(key, None)
        else:
            wh[key] = rem
        nm = (CAT.ITEMS.get(iid) or {}).get("name", iid)
        return True, f"已从灵仓取出「{nm}×{taken_inv}」至行囊", extra

    # 10. xx_bag_use
    if act == "xx_bag_use":
        iid = str(body.get("item_id") or "").strip()
        qual = str(body.get("quality") or "").strip() or None
        qty = max(1, int(body.get("qty", 1) or 1))
        spec = CAT.ITEMS.get(iid)
        if not spec:
            raise ValueError("未知物品")
        cat = spec["cat"]
        if count_item(xx, iid, quality=qual, include_warehouse=True) < qty:
            raise ValueError(f"「{spec['name']}」数量不足")

        if cat == "pill_cult":
            cult = xx["cult"]
            q_avail = float(cult.get("cult_pill_quota", 50.0))
            taken = consume_item(xx, iid, qty=qty, quality=qual, include_warehouse=True)
            total_gain = 0
            total_quota = 0.0
            for q_used, q_cnt in taken:
                unit_q = 0.5 if q_used == "inferior" else 1.0
                if q_avail < unit_q:
                    # Refund unconsumed
                    add_item(xx, r_stage, iid, q_cnt, q_used)
                    if total_gain == 0:
                        raise ValueError("今日修为丹额度已耗尽（每日补给 50 剂，上限 150 剂）")
                    break
                actual_cnt = min(q_cnt, int(q_avail // unit_q))
                if actual_cnt < q_cnt:
                    add_item(xx, r_stage, iid, q_cnt - actual_cnt, q_used)
                cost_q = actual_cnt * unit_q
                q_avail -= cost_q
                total_quota += cost_q
                base_exp = float(spec.get("exp_val", 10))
                if q_used == "inferior":
                    for _ in range(actual_cnt):
                        r = random.random()
                        mult = 0.1 if r < 0.40 else (0.4 if r < 0.75 else (0.8 if r < 0.90 else 1.5))
                        total_gain += max(1, int(round(base_exp * mult)))
                else:
                    q_m = float(CAT.QUALITIES[q_used]["mult"])
                    total_gain += max(1, int(round(base_exp * q_m * actual_cnt)))
            cult["cult_pill_quota"] = round(max(0.0, q_avail), 2)
            cult["cult_pill_used_today"] = round(float(cult.get("cult_pill_used_today", 0.0)) + total_quota, 2)
            gained = _add_raw_exp_with_manual_cap(engine, st, total_gain)
            xx["guide8"]["counters"]["consumed_cult_pill"] += qty
            extra["exp_gain"] = gained
            return True, f"服用「{spec['name']}×{qty}」，修为 +{gained}（余每日额度 {cult['cult_pill_quota']:.1f}）", extra

        if cat in ("pill_hp", "pill_mp"):
            comb = xx["combat"]
            poison = float(comb.get("dan_poison", 0.0))
            if poison >= 100.0:
                raise ValueError("丹毒已满 100（丹毒闭脉），请稍候衰减后再服恢复丹药！")
            taken = consume_item(xx, iid, qty=1, quality=qual, include_warehouse=True)
            q_used = taken[0][0]
            q_m = float(CAT.QUALITIES[q_used]["mult"])
            p_m = 0.5 if poison >= 60.0 else 1.0
            comb["dan_poison"] = min(120.0, poison + float(spec.get("poison", 12)))
            if cat == "pill_hp":
                max_hp = max(1, int(engine._stats()["max_hp"]))
                val = max(1, int(round(float(spec["hp_val"]) * q_m * p_m)))
                st["hp"] = min(max_hp, int(st.get("hp", max_hp)) + val)
                return True, f"服用「{spec['name']}」，气血 +{val}（丹毒 {int(comb['dan_poison'])}）", extra
            m_mp = max_mp_for(r_stage, sub_l)
            val = max(1, int(round(float(spec["mp_val"]) * q_m * p_m)))
            comb["mp"] = min(m_mp, int(comb.get("mp", m_mp)) + val)
            return True, f"服用「{spec['name']}」，剑意 +{val}（丹毒 {int(comb['dan_poison'])}）", extra

        if cat == "talisman" and spec.get("element"):
            consume_item(xx, iid, qty=1, quality=qual, include_warehouse=True)
            xx["combat"]["talisman_buff"] = {"id": iid, "name": spec["name"], "element": spec["element"], "expires_at": now + 300.0}
            return True, f"激活「{spec['name']}」，五行剑意加持持续 5 分钟！", extra

        raise ValueError(f"「{spec['name']}」无法直接服用")

    # 11. xx_bag_sell
    if act == "xx_bag_sell":
        source = str(body.get("source") or "warehouse").strip()
        bucket = xx["inventory"] if source == "inventory" else xx["warehouse"]
        locks = set(xx["locks"].get("warehouse", [])) if source == "warehouse" else set()
        batch_low = bool(body.get("batch_low", False))
        gold_earned = 0
        sold_cnt = 0

        if batch_low:
            for key, qty in list(bucket.items()):
                q = int(qty)
                if q <= 0 or key in locks:
                    continue
                iid, qual = _parse_ikey(key)
                spec = CAT.ITEMS.get(iid)
                if not spec:
                    continue
                if qual == "inferior" or spec["cat"] == "junk":
                    unit_p = max(1, int(round(spec["price"] * CAT.QUALITIES[qual]["price_mult"] * NPC_SELL_RATE)))
                    gold_earned += unit_p * q
                    sold_cnt += q
                    bucket.pop(key, None)
            st["gold"] = int(st.get("gold", 0)) + gold_earned
            extra["gold_earned"] = gold_earned
            return True, f"批量出售劣品与丹渣 {sold_cnt} 件，获得灵金 +{gold_earned}", extra

        iid = str(body.get("item_id") or "").strip()
        qual = str(body.get("quality") or "common").strip()
        qty = max(1, int(body.get("qty", 1) or 1))
        key = _ikey(iid, qual)
        if key in locks:
            raise ValueError("该物品已锁定，请先解锁后再出售")
        have = int(bucket.get(key, 0))
        if have <= 0:
            raise ValueError("未找到可出售的物品")
        sell_n = min(have, qty)
        spec = CAT.ITEMS.get(iid)
        unit_p = max(1, int(round((spec["price"] if spec else 2) * CAT.QUALITIES.get(qual, CAT.QUALITIES["common"])["price_mult"] * NPC_SELL_RATE)))
        gold_earned = unit_p * sell_n
        rem = have - sell_n
        if rem <= 0:
            bucket.pop(key, None)
        else:
            bucket[key] = rem
        st["gold"] = int(st.get("gold", 0)) + gold_earned
        extra["gold_earned"] = gold_earned
        return True, f"出售「{(spec or {}).get('name', iid)}×{sell_n}」给仙镇商号（95%收购），灵金 +{gold_earned}", extra

    # 12. xx_bag_lock
    if act == "xx_bag_lock":
        source = str(body.get("source") or "warehouse").strip()
        key = str(body.get("key") or "").strip()
        if not key:
            raise ValueError("缺少物品键值")
        l_key = "warehouse" if source == "warehouse" else "bag"
        arr = xx["locks"].setdefault(l_key, [])
        if key in arr:
            arr.remove(key)
            return True, "已解锁该物品", extra
        arr.append(key)
        return True, "已锁定该物品（防止批量出售误卖）", extra

    # 13. xx_equip_tool
    if act == "xx_equip_tool":
        iid = str(body.get("item_id") or "").strip()
        spec = CAT.ITEMS.get(iid)
        if not spec or spec.get("cat") != "tool":
            raise ValueError("无效的采集工具")
        slot = str(body.get("tool_slot") or spec["tool_slot"])
        if slot != spec["tool_slot"]:
            raise ValueError("工具槽位不匹配")
        if count_item(xx, iid, include_warehouse=True) <= 0:
            raise ValueError(f"未拥有「{spec['name']}」")
        consume_item(xx, iid, qty=1, include_warehouse=True)
        old = xx["tools"].get(slot)
        if old and old in CAT.ITEMS:
            add_item(xx, r_stage, old, 1, "common", prefer_warehouse=True)
        xx["tools"][slot] = iid
        return True, f"已装备「{spec['name']}」（采集提速 +{int(spec['speed_bonus']*100)}%）", extra

    # 14. xx_gear_enhance
    if act == "xx_gear_enhance":
        target = str(body.get("slot_or_id") or "").strip()
        use_protect = bool(body.get("use_protect", False))
        item = (st.get("worn") or {}).get(target)
        if item is None:
            item = next((x for x in (st.get("bag") or []) if str(x.get("id")) == target), None)
        if not isinstance(item, dict):
            raise ValueError("未找到要强化的装备")
        cur_lv = int(item.get("enhance_lv", 0))
        if cur_lv >= 15:
            raise ValueError("该装备已强化至最高 +15")
        gt = int(item.get("gear_tier", 1))
        sand_id = "sand_t1" if gt <= 1 else ("sand_t2" if gt == 2 else "sand_t3")
        sand_need = 1 + (cur_lv // 3)
        gold_need = 30 + cur_lv * 25
        if count_item(xx, sand_id, include_warehouse=True) < sand_need:
            raise ValueError(f"强化砂不足（需 {CAT.ITEMS[sand_id]['name']}×{sand_need}）")
        if int(st.get("gold", 0)) < gold_need:
            raise ValueError(f"灵金不足（需 {gold_need} 灵金）")
        if use_protect and cur_lv >= 4:
            if count_item(xx, "tal_protect", include_warehouse=True) < 1:
                raise ValueError("未持有「护器符」")
            consume_item(xx, "tal_protect", qty=1, include_warehouse=True)

        consume_item(xx, sand_id, qty=sand_need, include_warehouse=True)
        st["gold"] = int(st.get("gold", 0)) - gold_need
        rate = 1.0 if cur_lv < 4 else max(0.35, 0.90 - (cur_lv - 3) * 0.08)
        if random.random() <= rate:
            item["enhance_lv"] = cur_lv + 1
            item["atk"] = int(round(int(item.get("atk", 1)) * 1.08)) + 1
            item["dc"] = item["atk"]
            item["def"] = int(round(int(item.get("def", 1)) * 1.08)) + 1
            item["ac"] = item["def"]
            item["hp"] = int(round(int(item.get("hp", 5)) * 1.08)) + 2
            item["score"] = int(item.get("score", 10)) + 12
            return True, f"✨ 强化成功！「{item['name']}」升至 +{item['enhance_lv']}！", extra
        if cur_lv >= 4 and not use_protect:
            item["enhance_lv"] = max(4, cur_lv - 1)
            return True, f"💨 强化失败，装备回落至 +{item['enhance_lv']}（使用护器符可保底不掉级）", extra
        return True, f"🛡️ 强化失败，护器符生效！装备稳固维持 +{cur_lv}", extra

    # 15. xx_gear_repair
    if act == "xx_gear_repair":
        target = str(body.get("slot_or_id") or "").strip()
        item = (st.get("worn") or {}).get(target)
        if item is None:
            item = next((x for x in (st.get("bag") or []) if str(x.get("id")) == target), None)
        if not isinstance(item, dict):
            raise ValueError("未找到要维修的装备")
        max_dur = int(item.get("max_durability", 100))
        cur_dur = int(item.get("durability", max_dur))
        if cur_dur >= max_dur:
            return True, f"「{item['name']}」耐久完好无需维修", extra
        for pid in ("repair_paste_t1", "repair_paste_t2", "repair_paste_t3"):
            if count_item(xx, pid, include_warehouse=True) > 0:
                consume_item(xx, pid, qty=1, include_warehouse=True)
                val = int(CAT.ITEMS[pid]["repair_val"])
                item["durability"] = min(max_dur, cur_dur + val)
                return True, f"使用「{CAT.ITEMS[pid]['name']}」修复「{item['name']}」耐久至 {item['durability']}/{max_dur}", extra
        gold_cost = max(10, (max_dur - cur_dur) // 2)
        if int(st.get("gold", 0)) < gold_cost:
            raise ValueError(f"缺少养器膏且灵金不足（需 {gold_cost} 灵金）")
        st["gold"] = int(st.get("gold", 0)) - gold_cost
        item["durability"] = max_dur
        return True, f"花费 {gold_cost} 灵金将「{item['name']}」耐久修至满值", extra

    # 16. xx_gear_decompose
    if act == "xx_gear_decompose":
        iid = str(body.get("item_id") or "").strip()
        bag = st.setdefault("bag", [])
        idx = next((i for i, x in enumerate(bag) if str(x.get("id")) == iid), -1)
        if idx < 0:
            raise ValueError("行囊中未找到该装备")
        item = bag.pop(idx)
        gt = int(item.get("gear_tier", 1))
        sand_id = "sand_t1" if gt <= 1 else ("sand_t2" if gt == 2 else "sand_t3")
        ingot_id = "bronze_ingot" if gt <= 1 else ("iron_ingot" if gt == 2 else "dark_iron_ingot")
        gold_g = max(10, int(item.get("melt_gold", 15)))
        add_item(xx, r_stage, sand_id, 1, "common")
        add_item(xx, r_stage, ingot_id, 1, "common")
        st["gold"] = int(st.get("gold", 0)) + gold_g
        return True, f"分解「{item['name']}」获得 {CAT.ITEMS[sand_id]['name']}×1、{CAT.ITEMS[ingot_id]['name']}×1、灵金+{gold_g}", extra

    # 17. xx_meridian_set
    if act == "xx_meridian_set":
        primary = str(body.get("primary") or "").strip()
        secondary = str(body.get("secondary") or "").strip()
        if primary not in CAT.ELEMENTS or secondary not in CAT.ELEMENTS:
            raise ValueError("请选择有效的金/木/水/火/土五行剑脉")
        if primary == secondary:
            raise ValueError("主剑脉与辅剑脉不能相同")
        se = xx["sword_elements"]
        if se.get("chosen"):
            if r_stage < 2 and int(se.get("resets_used", 0)) >= 1:
                cost = 150
                if int(st.get("gold", 0)) < cost:
                    raise ValueError(f"筑基前已使用过免费重设，再次重设需 {cost} 灵金")
                st["gold"] = int(st.get("gold", 0)) - cost
            elif r_stage >= 2:
                cost = 300
                if int(st.get("gold", 0)) < cost:
                    raise ValueError(f"重设剑脉需 {cost} 灵金")
                st["gold"] = int(st.get("gold", 0)) - cost
            se["resets_used"] = int(se.get("resets_used", 0)) + 1
        se["chosen"] = True
        se["primary"] = primary
        se["secondary"] = secondary
        # Auto-equip primary & secondary basics into slots 0 & 1
        slots = se["active_slots"]
        slots[0] = f"{primary}_basic"
        if len(slots) > 1:
            slots[1] = f"{secondary}_basic"
        combo = CAT.get_root_combo(primary, secondary)
        c_nm = f" · 合击「{combo['name']}」" if combo else ""
        engine._log(f"⚔️ 觉醒本命剑脉：主【{CAT.ELEMENTS[primary]['title']}】+ 辅【{CAT.ELEMENTS[secondary]['title']}】{c_nm}")
        return True, f"已测定本命剑脉：主「{CAT.ELEMENTS[primary]['name']}」辅「{CAT.ELEMENTS[secondary]['name']}」{c_nm}", extra

    # 18. xx_spell_unlock
    if act == "xx_spell_unlock":
        sid = str(body.get("spell_id") or "").strip()
        sp = CAT.SWORD_SPELL_MAP.get(sid)
        if not sp:
            raise ValueError("未知飞剑剑诀")
        se = xx["sword_elements"]
        if not se.get("chosen"):
            raise ValueError("请先测定本命主/辅五行剑脉")
        el = sp["element"]
        layer = int(sp["layer"])
        if el != se.get("primary") and el != se.get("secondary"):
            raise ValueError("仅可研习主剑脉或辅剑脉所属剑诀")
        if el == se.get("secondary") and layer > 2:
            raise ValueError("辅剑脉最多研习前 2 层剑诀，高阶剑诀需主剑脉方可修习")
        if r_stage < int(sp["req_stage"]):
            raise ValueError(f"境界不足，需晋升至【{BC.REALMS[sp['req_stage']]['name']}】方可研习")

        unl = se.setdefault("unlocked_spells", {})
        cur_rank = int(unl.get(sid, 0))
        if cur_rank >= 5:
            raise ValueError(f"「{sp['name']}」已达最高 5 阶圆满")
        cost_pts = int(sp.get("cost_pts", 1)) if cur_rank == 0 else 1
        el_rec = se["levels"][el]
        if int(el_rec.get("pts", 0)) < cost_pts:
            raise ValueError(f"{CAT.ELEMENTS[el]['name']}系剑道点不足（需 {cost_pts} 点，实战升 3 级剑艺获 1 点）")
        el_rec["pts"] = int(el_rec["pts"]) - cost_pts
        unl[sid] = cur_rank + 1
        # Auto-place newly unlocked active spell into first empty slot
        if cur_rank == 0 and not sp.get("passive"):
            slots = se["active_slots"]
            if sid not in slots:
                for i, cur in enumerate(slots):
                    if cur is None:
                        slots[i] = sid
                        break
        verb = "领悟" if cur_rank == 0 else f"升阶至 {cur_rank + 1} 阶"
        return True, f"✨ 成功{verb}剑诀「{sp['name']}」！", extra

    # 19. xx_spell_equip
    if act == "xx_spell_equip":
        slot_idx = int(body.get("slot_idx", 0))
        sid = body.get("spell_id")
        se = xx["sword_elements"]
        slots = se["active_slots"]
        if slot_idx < 0 or slot_idx >= len(slots):
            raise ValueError(f"剑诀槽位超出范围（0..{len(slots)-1}）")
        if not sid:
            slots[slot_idx] = None
            return True, f"已清空第 {slot_idx + 1} 号剑诀槽", extra
        sid = str(sid).strip()
        sp = CAT.SWORD_SPELL_MAP.get(sid)
        if not sp or sp.get("passive"):
            raise ValueError("被动剑诀自动生效，无需装配至主动槽位")
        if int((se.get("unlocked_spells") or {}).get(sid, 0)) <= 0 and sp["layer"] > 0:
            raise ValueError(f"尚未领悟「{sp['name']}」")
        # Remove duplicates
        for i, cur in enumerate(slots):
            if cur == sid:
                slots[i] = None
        slots[slot_idx] = sid
        return True, f"已将「{sp['name']}」装配至第 {slot_idx + 1} 号剑诀槽", extra

    # 20. xx_spell_auto_setup
    if act == "xx_spell_auto_setup":
        se = xx["sword_elements"]
        if not se.get("chosen"):
            raise ValueError("请先测定本命五行剑脉")
        primary = se["primary"]
        secondary = se["secondary"]
        unl = se.get("unlocked_spells") or {}
        avail = [
            sp for sp in CAT.SWORD_SPELLS
            if not sp["passive"]
            and sp["element"] in (primary, secondary)
            and (sp["layer"] == 0 or int(unl.get(sp["id"], 0)) > 0)
        ]
        # Interleave primary & secondary to maximize reaction triggers
        p_list = sorted([s for s in avail if s["element"] == primary], key=lambda x: (-x["layer"], -x["mult"]))
        s_list = sorted([s for s in avail if s["element"] == secondary], key=lambda x: (-x["layer"], -x["mult"]))
        picked: list[str] = []
        while (p_list or s_list) and len(picked) < len(se["active_slots"]):
            if p_list:
                picked.append(p_list.pop(0)["id"])
            if s_list and len(picked) < len(se["active_slots"]):
                picked.append(s_list.pop(0)["id"])
        while len(picked) < len(se["active_slots"]):
            picked.append(None)  # type: ignore[arg-type]
        se["active_slots"] = picked
        return True, "已按主辅相生/相克最优轮转自动装配飞剑法术栏！", extra

    # 21. xx_spell_refine
    if act == "xx_spell_refine":
        if r_stage < 2:
            raise ValueError("「飞剑精研（威·省·御）」需突破至【筑基境】后开启")
        el = str(body.get("element") or "").strip()
        stat = str(body.get("stat") or "").strip()
        if el not in CAT.ELEMENTS or stat not in ("power", "save", "guard"):
            raise ValueError("无效的五行精研参数")
        rec = xx["sword_elements"]["levels"][el]
        if int(rec.get("pts", 0)) < 1:
            raise ValueError(f"{CAT.ELEMENTS[el]['name']}系剑道点不足")
        rec["pts"] = int(rec["pts"]) - 1
        rec["refine"][stat] = int(rec["refine"].get(stat, 0)) + 1
        s_lbl = {"power": "威（伤害+3%）", "save": "省（耗意-3%）", "guard": "御（减伤+2%）"}[stat]
        return True, f"✨ {CAT.ELEMENTS[el]['name']}系飞剑精研「{s_lbl}」提升至 Lv.{rec['refine'][stat]}！", extra

    # 22. xx_mind_set
    if act == "xx_mind_set":
        mind = xx["combat"]["mind"]
        preset = str(body.get("preset") or "").strip()
        if preset in CAT.MIND_PRESETS:
            p = CAT.MIND_PRESETS[preset]
            mind["preset"] = preset
            mind["hp_pill_pct"] = int(p["hp_pill_pct"])
            mind["mp_pill_pct"] = int(p["mp_pill_pct"])
            mind["rest_hp_pct"] = int(p["rest_hp_pct"])
            mind["rest_target_pct"] = int(p["rest_target_pct"])
            mind["retreat_hp_pct"] = int(p["retreat_hp_pct"])
            mind["retreat_no_pill"] = bool(p["retreat_no_pill"])
        strat = str(body.get("strategy") or "").strip()
        if strat in CAT.MIND_STRATEGIES:
            mind["strategy"] = strat
        for k in ("hp_pill_pct", "mp_pill_pct", "rest_hp_pct", "rest_target_pct", "retreat_hp_pct"):
            if k in body and body[k] is not None:
                mind[k] = max(5, min(98, int(body[k])))
        if "hp_pill_id" in body and str(body["hp_pill_id"]) in CAT.ITEMS:
            mind["hp_pill_id"] = str(body["hp_pill_id"])
        if "mp_pill_id" in body and str(body["mp_pill_id"]) in CAT.ITEMS:
            mind["mp_pill_id"] = str(body["mp_pill_id"])
        if "retreat_no_pill" in body and body["retreat_no_pill"] is not None:
            mind["retreat_no_pill"] = bool(body["retreat_no_pill"])
        p_nm = (CAT.MIND_PRESETS.get(mind["preset"]) or {}).get("name", mind["preset"])
        return True, f"已更新战斗心法配置（预设：{p_nm}）", extra

    # 23. xx_break_layer
    if act == "xx_break_layer":
        tbl = CAT.REALM_BREAK_TABLE[r_stage]
        max_l = int(tbl["layers"])
        if sub_l >= max_l:
            raise ValueError("当前已至本大境圆满层，请备妥破境丹点击「渡劫破境」晋升大境界！")
        need_exp = CAT.get_layer_exp(r_stage, sub_l)
        cur_exp = int(st.get("exp", 0))
        if cur_exp < need_exp:
            raise ValueError(f"修为尚未圆满（{cur_exp}/{need_exp}），请继续吐纳或服用聚气丹")

        pill_id = str(tbl["break_pill"])
        pill_name = CAT.ITEMS[pill_id]["name"]
        need_eff = float(CAT.get_layer_efficacy(r_stage, sub_l))
        pref_q = str(body.get("pill_quality") or "").strip() or None

        # Gather owned breakthrough pills by quality
        avail_list: list[tuple[str, int, float]] = []
        q_order = ([pref_q] if (pref_q and pref_q in CAT.QUALITIES) else []) + [
            q for q in CAT.QUALITY_ORDER if q != pref_q
        ]
        total_eff = 0.0
        for q in q_order:
            c = count_item(xx, pill_id, quality=q, include_warehouse=True)
            if c > 0:
                eff = float(CAT.QUALITIES[q]["mult"])
                avail_list.append((q, c, eff))
                total_eff += c * eff

        if total_eff + 1e-6 < need_eff:
            raise ValueError(f"「{pill_name}」效力不足（需 {need_eff:.1f} 效力，当前持有 {total_eff:.1f} 效力，请先去洞府炼丹）")

        # Consume minimum pills to reach need_eff
        acc_eff = 0.0
        used_desc: list[str] = []
        for q, c, eff in avail_list:
            if acc_eff + 1e-6 >= need_eff:
                break
            need_cnt = min(c, int(math.ceil((need_eff - acc_eff - 1e-6) / eff)))
            if need_cnt > 0:
                consume_item(xx, pill_id, qty=need_cnt, quality=q, include_warehouse=True)
                acc_eff += need_cnt * eff
                used_desc.append(f"{CAT.QUALITIES[q]['pill_name']}×{need_cnt}")

        # Advance layer while preserving overflow EXP!
        st["exp"] = max(0, cur_exp - need_exp)
        st["sub_layer"] = sub_l + 1
        st["level"] = BC.cumulative_level(r_stage, st["sub_layer"])
        st["lingfu"] = int(st.get("lingfu", 0)) + 3
        xx["cult"]["cap_notified_layer"] = ""
        # Restore HP & MP on breakthrough
        new_stats = engine._stats()
        st["hp"] = int(new_stats["max_hp"])
        xx["combat"]["mp"] = max_mp_for(r_stage, st["sub_layer"])

        r_name = engine._realm_display_name()
        engine._log(f"✨ 服「{pill_name}（{'+'.join(used_desc)}）」破境成功！晋升至【{r_name}】，灵元 +3（保留溢出修为 {st['exp']}）")
        extra["new_sub_layer"] = st["sub_layer"]
        extra["overflow_exp"] = st["exp"]
        return True, f"破境成功！晋升至【{r_name}】", extra

    # 24. xx_sword_forge_xx
    if act == "xx_sword_forge_xx":
        fs = st["flying_sword"]
        lv = int(fs.get("forge_lv", 0))
        ingot_id, ingot_qty, gold_cost = CAT.sword_forge_ingot_for_lv(lv)
        if count_item(xx, ingot_id, include_warehouse=True) < ingot_qty:
            raise ValueError(f"矿锭不足（需 {CAT.ITEMS[ingot_id]['name']}×{ingot_qty}）")
        if int(st.get("gold", 0)) < gold_cost:
            raise ValueError(f"灵金不足（需 {gold_cost} 灵金）")
        consume_item(xx, ingot_id, qty=ingot_qty, include_warehouse=True)
        st["gold"] = int(st.get("gold", 0)) - gold_cost
        fs["forge_lv"] = lv + 1
        fs["spirit"] = int(fs.get("spirit", 0)) + 32 + r_stage * 18
        engine._grant_sword_art_xp(30 + r_stage * 12)
        engine._add_spirit_sense(12)
        engine._sync_spirit_tier()
        xx["guide8"]["counters"]["forged_once"] += 1
        _award_life_xp(xx, "forge", 15, engine=engine)
        engine._log(f"🔥 以「{CAT.ITEMS[ingot_id]['name']}×{ingot_qty}」锻造本命飞剑升至 +{fs['forge_lv']}！剑脉共鸣大增！")
        return True, f"本命飞剑锻造成功！升至 +{fs['forge_lv']}", extra

    return False, "", {}


# ---------------------------------------------------------------------------
# 11. Snapshot Builder (world["xx"] + guide/unlocks compatibility)
# ---------------------------------------------------------------------------

def _serialize_storage(bucket: dict, locked_set: set[str]) -> list[dict]:
    out: list[dict] = []
    for key, qty in bucket.items():
        q = int(qty)
        if q <= 0:
            continue
        iid, qual = _parse_ikey(key)
        spec = CAT.ITEMS.get(iid)
        if not spec:
            continue
        q_spec = CAT.QUALITIES.get(qual, CAT.QUALITIES["common"])
        is_pill = spec["cat"].startswith("pill_")
        q_name = q_spec["pill_name"] if is_pill else q_spec["name"]
        sell_p = max(1, int(round(spec["price"] * q_spec["price_mult"] * NPC_SELL_RATE)))
        out.append({
            "key": key,
            "item_id": iid,
            "name": spec["name"],
            "cat": spec["cat"],
            "tier": int(spec["tier"]),
            "quality": qual,
            "quality_name": q_name,
            "quality_color": q_spec["color"],
            "qty": q,
            "price": int(spec["price"]),
            "sell_price": sell_p,
            "desc": spec["desc"],
            "locked": key in locked_set,
            "usable": spec["cat"] in ("pill_cult", "pill_hp", "pill_mp") or (spec["cat"] == "talisman" and bool(spec.get("element"))),
            "is_tool": spec["cat"] == "tool",
            "tool_slot": spec.get("tool_slot"),
        })
    out.sort(key=lambda x: (x["cat"], x["tier"], -CAT.QUALITIES[x["quality"]]["rank"], x["item_id"]))
    return out


def build_xx_snapshot(engine: object, st: dict, stats: dict, now: float) -> dict:
    xx = ensure_xx_state(st, now=now)
    _refill_daily_quota(xx)
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    tbl = CAT.REALM_BREAK_TABLE[r_stage]
    max_l = int(tbl["layers"])
    sub_l = max(1, min(max_l, int(st.get("sub_layer", 1))))

    sched = xx["schedule"]
    mode = str(sched.get("mode") or "meditate")
    cyc = max(0.5, float(sched.get("cycle_sec", 3.0)))
    prog_pct = int(max(0, min(100, round((float(sched.get("progress", 0.0)) / cyc) * 100.0))))
    exp_hr, act_factor = calc_cult_exp_per_hr(st, mode=mode)

    # Breakthrough snapshot
    max_exp = CAT.get_layer_exp(r_stage, sub_l)
    cur_exp = int(st.get("exp", 0))
    is_major = sub_l >= max_l
    need_pill_id = str(tbl["trib_pill"] if is_major else tbl["break_pill"])
    need_pill_name = CAT.ITEMS[need_pill_id]["name"]
    need_eff = 1.0 if is_major else float(CAT.get_layer_efficacy(r_stage, sub_l))
    owned_eff = 0.0
    pill_breakdown: list[dict] = []
    for q in CAT.QUALITY_ORDER:
        c = count_item(xx, need_pill_id, quality=q, include_warehouse=True)
        if c > 0:
            eff_q = float(CAT.QUALITIES[q]["mult"])
            owned_eff += c * eff_q
            pill_breakdown.append({
                "quality": q,
                "quality_name": CAT.QUALITIES[q]["pill_name"],
                "qty": c,
                "unit_efficacy": eff_q,
            })

    cult = xx["cult"]
    art_lv = int(cult.get("art_lv", 1))
    art_next = 100.0 * (1.15 ** (art_lv - 1))
    art_pct = int(max(0, min(100, round((float(cult.get("art_xp", 0.0)) / art_next) * 100.0))))

    # Sword Elements snapshot
    se = xx["sword_elements"]
    primary = se.get("primary")
    secondary = se.get("secondary")
    combo = CAT.get_root_combo(primary, secondary)
    rel_pair = combo["relation"] if combo else "none"
    res_pct = (25 if primary else 0) + (10 if secondary else 0) + min(40, int(int((st.get("flying_sword") or {}).get("forge_lv", 0)) * 1.5))

    levels_view: dict[str, dict] = {}
    for el in CAT.ELEMENT_ORDER:
        rec = se["levels"][el]
        lv = int(rec["lv"])
        levels_view[el] = {
            "id": el,
            "name": CAT.ELEMENTS[el]["name"],
            "title": CAT.ELEMENTS[el]["title"],
            "color": CAT.ELEMENTS[el]["color"],
            "lv": lv,
            "xp": int(rec["xp"]),
            "next_xp": CAT.skill_xp_need(lv),
            "pts": int(rec["pts"]),
            "dmg_pct": round(lv * 0.5, 1),
            "refine": dict(rec["refine"]),
        }

    unl = se.get("unlocked_spells") or {}
    spells_cat: list[dict] = []
    for sp in CAT.SWORD_SPELLS:
        el = sp["element"]
        # Only expose spells relevant to chosen meridians (or primary/secondary) so UI stays uncluttered!
        if se.get("chosen") and el not in (primary, secondary):
            continue
        if el == secondary and sp["layer"] > 2:
            continue
        rank = int(unl.get(sp["id"], 0))
        can_learn = (
            bool(se.get("chosen"))
            and r_stage >= int(sp["req_stage"])
            and rank < 5
            and int(se["levels"][el]["pts"]) >= (int(sp["cost_pts"]) if rank == 0 else 1)
        )
        spells_cat.append({
            **sp,
            "rank": rank,
            "unlocked": rank > 0 or sp["layer"] == 0,
            "equipped": sp["id"] in (se.get("active_slots") or []),
            "can_learn": can_learn,
            "mp_actual": _spell_mp_cost(xx, sp),
        })

    seal = se.get("last_seal") or {}
    seal_ttl = max(0.0, round(float(seal.get("expires_at", 0.0)) - now, 1))

    # Combat & area previews (only unlocked areas to avoid clutter)
    area_previews: dict[str, dict] = {}
    for aid, a in BC.AREAS.items():
        req_s = int(a.get("req_stage", 0))
        req_sub = int(a.get("req_sub_layer", 1))
        if r_stage > req_s or (r_stage == req_s and sub_l >= req_sub):
            area_previews[aid] = compute_hunt_preview(engine, st, aid)

    comb = xx["combat"]
    m_mp = max_mp_for(r_stage, sub_l)
    cur_mp = int(max(0, min(m_mp, round(float(comb.get("mp", m_mp))))))
    poison = round(float(comb.get("dan_poison", 0.0)), 1)

    # Life skills view
    life_view: dict[str, dict] = {}
    for sk, meta in CAT.LIFE_SKILLS_META.items():
        rec = xx["life_skills"][sk]
        lv = int(rec["lv"])
        t_id = xx["tools"].get(sk) if meta["has_tool"] else None
        t_bonus = float((CAT.ITEMS.get(t_id) or {}).get("speed_bonus", 0.0)) if t_id else 0.0
        life_view[sk] = {
            "id": sk,
            "name": meta["name"],
            "lv": lv,
            "xp": int(rec["xp"]),
            "next_xp": CAT.skill_xp_need(lv),
            "speed_bonus_pct": int(round((max(0, lv - 1) * 0.005 + t_bonus) * 100)),
            "tool": t_id,
            "tool_name": (CAT.ITEMS.get(t_id) or {}).get("name") if t_id else None,
        }

    # Gather nodes (filtered to current + next realm so no bloat)
    gather_view: list[dict] = []
    for n in CAT.GATHER_NODES:
        if int(n["req_stage"]) > r_stage + 1:
            continue
        sk_lv = int(xx["life_skills"][n["skill"]]["lv"])
        gather_view.append({
            **n,
            "item_name": CAT.ITEMS[n["item_id"]]["name"],
            "eff_cycle_sec": calc_gather_cycle_sec(xx, n),
            "unlocked": r_stage >= int(n["req_stage"]) and sk_lv >= int(n["req_lv"]),
        })

    # Craft recipes (filtered to current + next realm)
    craft_view: list[dict] = []
    for r in CAT.CRAFT_RECIPES:
        if int(r["req_stage"]) > r_stage + 1:
            continue
        sk_lv = int(xx["life_skills"][r["skill"]]["lv"])
        ing_info = [
            {
                "item_id": iid,
                "name": CAT.ITEMS[iid]["name"],
                "need": int(iq),
                "owned": count_item(xx, iid, include_warehouse=True),
            }
            for iid, iq in r["ingredients"].items()
        ]
        s_rate = min(0.98, float(r["success_rate"]) + 0.005 * max(0, sk_lv - int(r["req_lv"]))) if r["station"] == "alchemy" else 1.0
        craft_view.append({
            "id": r["id"],
            "name": r["name"],
            "skill": r["skill"],
            "station": r["station"],
            "req_lv": int(r["req_lv"]),
            "req_stage": int(r["req_stage"]),
            "eff_cycle_sec": calc_craft_cycle_sec(xx, r),
            "xp": int(r["xp"]),
            "output_id": r["output_id"],
            "output_qty": int(r["output_qty"]),
            "is_gear": bool(r.get("gear_spec")),
            "ingredients": ing_info,
            "has_alt": bool(r.get("alt_ingredients")),
            "success_rate_pct": int(round(s_rate * 100)),
            "unlocked": r_stage >= int(r["req_stage"]) and sk_lv >= int(r["req_lv"]),
            "can_craft": _find_matching_ingredients(xx, r) is not None,
            "desc": r["desc"],
        })

    # Inventory & Warehouse views
    inv_items = _serialize_storage(xx["inventory"], set())
    wh_items = _serialize_storage(xx["warehouse"], set(xx["locks"].get("warehouse") or []))

    # Sword forge xx view
    f_lv = int((st.get("flying_sword") or {}).get("forge_lv", 0))
    f_ingot, f_iq, f_gold = CAT.sword_forge_ingot_for_lv(f_lv)
    owned_ingot = count_item(xx, f_ingot, include_warehouse=True)

    guide8_view = evaluate_guide8(st, xx)

    return {
        "version": CAT.XX_VERSION,
        "schedule": {
            "mode": mode,
            "label": str(sched.get("label") or _schedule_label(mode, str(sched.get("target_id") or ""))),
            "target_id": str(sched.get("target_id") or ""),
            "progress_pct": prog_pct,
            "cycle_sec": cyc,
            "remaining_count": int(sched.get("remaining_count", 0)),
            "loop": bool(sched.get("loop", False)),
            "exp_per_hr": exp_hr,
            "activity_factor": act_factor,
            "shelved": dict(sched["shelved"]) if isinstance(sched.get("shelved"), dict) else None,
            "queue": [dict(x) for x in (sched.get("queue") or [])],
        },
        "guide8": guide8_view,
        "breakthrough": {
            "stage": r_stage,
            "sub_layer": sub_l,
            "max_layer": max_l,
            "realm_name": engine._realm_display_name(),
            "exp": cur_exp,
            "max_exp": max_exp,
            "exp_ready": cur_exp >= max_exp,
            "is_major_bottleneck": is_major,
            "need_pill_id": need_pill_id,
            "need_pill_name": need_pill_name,
            "need_efficacy": need_eff,
            "owned_efficacy": round(owned_eff, 2),
            "pill_breakdown": pill_breakdown,
            "can_break_layer": (not is_major) and (cur_exp >= max_exp) and (owned_eff + 1e-6 >= need_eff),
            "can_tribulation": is_major and (cur_exp >= max_exp),
            "daily_cult_pill_used": round(float(cult.get("cult_pill_used_today", 0.0)), 1),
            "daily_cult_pill_quota": round(float(cult.get("cult_pill_quota", 50.0)), 1),
            "daily_cult_pill_max": round(float(cult.get("cult_pill_max", 150.0)), 1),
            "cult_art_name": str(cult.get("art_name", "青云吐纳诀")),
            "cult_art_tier": str(cult.get("art_tier", "黄阶")),
            "cult_art_lv": art_lv,
            "cult_art_pct": art_pct,
        },
        "sword_elements": {
            "chosen": bool(se.get("chosen", False)),
            "primary": primary,
            "secondary": secondary,
            "relation": rel_pair,
            "combo_passive": combo,
            "resonance_pct": res_pct,
            "elements_meta": CAT.ELEMENTS,
            "levels": levels_view,
            "active_slots": list(se.get("active_slots") or []),
            "max_slots": max_spell_slots_for(r_stage, sub_l),
            "unlocked_spells": dict(unl),
            "spells_catalog": spells_cat,
            "last_seal": {"element": seal.get("element") if seal_ttl > 0 else None, "ttl": seal_ttl},
            "last_reaction": str(se.get("last_reaction") or ""),
        },
        "combat": {
            "hp": int(st.get("hp", stats["max_hp"])),
            "max_hp": int(stats["max_hp"]),
            "mp": cur_mp,
            "max_mp": m_mp,
            "dan_poison": poison,
            "dan_poison_state": _dan_poison_state(poison),
            "resting_in_hunt": bool(comb.get("resting_in_hunt", False)),
            "mind": dict(comb["mind"]),
            "presets": CAT.MIND_PRESETS,
            "strategies": CAT.MIND_STRATEGIES,
            "area_previews": area_previews,
        },
        "life_skills": life_view,
        "gather_nodes": gather_view,
        "craft_recipes": craft_view,
        "inventory": {
            "used": inv_used_slots(xx, r_stage),
            "max": INVENTORY_MAX_SLOTS,
            "items": inv_items,
        },
        "warehouse": {
            "used": wh_used_slots(xx),
            "max": WAREHOUSE_MAX_SLOTS,
            "items": wh_items,
        },
        "sword_forge": {
            "lv": f_lv,
            "need_ingot_id": f_ingot,
            "need_ingot_name": CAT.ITEMS[f_ingot]["name"],
            "need_ingot_qty": f_iq,
            "owned_ingot_qty": owned_ingot,
            "need_gold": f_gold,
            "can_forge": owned_ingot >= f_iq and int(st.get("gold", 0)) >= f_gold,
        },
        "offline_report": xx.get("offline_last_report"),
    }


def project_guide_for_legacy(xx_snap: dict, legacy_guide: dict) -> dict:
    """When guide8 is active, project its 8 steps into world['guide'] for seamless UI compatibility."""
    g8 = xx_snap.get("guide8") or {}
    if not g8.get("active"):
        return legacy_guide
    steps = []
    for s in g8.get("steps") or []:
        steps.append({
            "id": s["id"],
            "route": f"第{s['no']}步",
            "title": f"{s['no']}. {s['title']}",
            "desc": s["desc"],
            "target": s["target_tab"],
            "done": s["done"],
            "claimed": s["claimed"],
            "can_claim": s["can_claim"],
            "reward_gold": s["reward_gold"],
            "reward_text": s["reward_text"],
            "progress_text": s["progress_text"],
        })
    active_idx = next((i for i, s in enumerate(steps) if not s["claimed"]), len(steps))
    return {
        "title": "新手问道 · 八步入门",
        "dismissed": bool(g8.get("dismissed", False)),
        "completed_count": int(g8.get("completed_count", 0)),
        "total_steps": len(steps),
        "active_step": active_idx,
        "claimable_count": sum(1 for s in steps if s["can_claim"]),
        "claimed_ids": [s["id"] for s in steps if s["claimed"]],
        "steps": steps,
    }
