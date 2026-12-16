"""SwordIdle x xxidle.com Core Backend Engine (sw63).

Pure Python standard library only. Loads sibling modules via importlib.util.
Implements:
- Single-thread schedule (meditate / hunt / gather / craft) with shelving & 6-slot queue + loop
- Unified cultivation EXP/hr formula (1.0 / 0.8 / 0.5 / 0.4) with meditate-only art proficiency, epiphany & food buffs
- Manual small-layer breakthrough via breakthrough pills (preserving major-realm overflow EXP)
- 28-slot inventory + expandable 100..200-slot warehouse with auto-overflow, combined crafting pull, 95% NPC sell & locks
- 5-Element Natal Flying Sword meridians, 6-8 spell slots, 1.0s GCD, 6s Element Seal (generate/counter),
  10 root combo passives, server-authoritative single-target cast (`xx_cast_spell`), proportional combat elemental XP & skill points, and Zhujii+ refinement
- Heart-Method combat AI (steady/balanced/frugal, dan poison decay/half/block, rest & safe retreat)
- LingShan cooking (0 dan_poison foods + 30min buffs), Talisman appraisal, Qingyun Daily Commissions + Chests + Merit Shop
- Codex tracking with permanent mastery bonuses & 24h equivalent offline settlement (wander/meditate/rest)
"""
from __future__ import annotations

import hashlib
import importlib.util
import math
import os
import random
import secrets
import threading
import time
import types
from datetime import date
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

_DC_PATH = Path(__file__).resolve().with_name("divine_craft.py")
_DC_SPEC = importlib.util.spec_from_file_location("swordidle_divine_craft", _DC_PATH)
assert _DC_SPEC is not None and _DC_SPEC.loader is not None
_DC = importlib.util.module_from_spec(_DC_SPEC)
_DC_SPEC.loader.exec_module(_DC)

_SR_PATH = Path(__file__).resolve().with_name("sect_rank.py")
_SR_SPEC = importlib.util.spec_from_file_location("swordidle_sect_rank", _SR_PATH)
assert _SR_SPEC is not None and _SR_SPEC.loader is not None
_SR = importlib.util.module_from_spec(_SR_SPEC)
_SR_SPEC.loader.exec_module(_SR)

_SS_PATH = Path(__file__).resolve().with_name("smart_scheduler.py")
_SS_SPEC = importlib.util.spec_from_file_location("swordidle_smart_scheduler", _SS_PATH)
assert _SS_SPEC is not None and _SS_SPEC.loader is not None
_SS = importlib.util.module_from_spec(_SS_SPEC)
_SS_SPEC.loader.exec_module(_SS)


def _ss_facade() -> types.SimpleNamespace:
    return types.SimpleNamespace(
        count_item=count_item,
        _find_matching_ingredients=_find_matching_ingredients,
        calc_gather_cycle_sec=calc_gather_cycle_sec,
        calc_craft_cycle_sec=calc_craft_cycle_sec,
        _schedule_label=_schedule_label,
        queue_max_len=queue_max_len,
        calc_cult_exp_per_hr=calc_cult_exp_per_hr,
    )

INVENTORY_MAX_SLOTS = 28
WAREHOUSE_MAX_SLOTS = 100
QUEUE_MAX_LEN = 12
NPC_SELL_RATE = 0.35
TREASURE_NPC_SELL_RATE = 0.85


def _npc_sell_rate_for(spec: dict | None) -> float:
    if spec and spec.get("cat") in ("treasure", "chest", "manual", "exotic"):
        return TREASURE_NPC_SELL_RATE
    return NPC_SELL_RATE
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


def inventory_max_slots(xx: dict) -> int:
    extra = max(0, min(48, int(xx.get("bag_extra_slots", 0))))
    return INVENTORY_MAX_SLOTS + extra


def warehouse_max_slots(xx: dict) -> int:
    comm = xx.get("commissions") or {}
    comm_extra = max(0, min(100, int(comm.get("wh_extra_slots", 0))))
    mall_extra = max(0, min(200, int(xx.get("wh_extra_slots", 0))))
    return WAREHOUSE_MAX_SLOTS + comm_extra + mall_extra


def _is_monthly_card_active(xx: dict, now: float | None = None) -> bool:
    ts = time.time() if now is None else float(now)
    return float(xx.get("monthly_card_until", 0.0)) > ts


def queue_max_len(xx: dict, now: float | None = None) -> int:
    return QUEUE_MAX_LEN + (6 if _is_monthly_card_active(xx, now=now) else 0)


def _refresh_mall_week(xx: dict) -> str:
    wk = time.strftime("%Y-W%W")
    if str(xx.get("mall_week_key") or "") != wk:
        xx["mall_week_key"] = wk
        xx["mall_bought_week"] = {}
    if not isinstance(xx.get("mall_bought_week"), dict):
        xx["mall_bought_week"] = {}
    return wk


def _find_gear_item(st: dict, ref: str) -> dict | None:
    key = str(ref or "").strip()
    if not key:
        return None
    worn = st.get("worn") or {}
    if key in worn and isinstance(worn[key], dict):
        return worn[key]
    for it in worn.values():
        if isinstance(it, dict) and str(it.get("id")) == key:
            return it
    for it in (st.get("bag") or []):
        if isinstance(it, dict) and str(it.get("id")) == key:
            return it
    return None


def _ensure_gear_base_stats(item: dict) -> None:
    cur_lv = max(0, int(item.get("enhance_lv", 0)))
    gt = max(1, int(item.get("gear_tier", 1)))
    if "base_atk" not in item:
        f_prev = 1.08 ** cur_lv
        item["base_atk"] = max(1, int(round(max(1, int(item.get("atk", 1)) - cur_lv) / f_prev)))
        item["base_def"] = max(1, int(round(max(1, int(item.get("def", item.get("ac", 1))) - cur_lv) / f_prev)))
        item["base_hp"] = max(5, int(round(max(5, int(item.get("hp", 5)) - cur_lv * 2) / f_prev)))
        item["base_score"] = max(1, int(item.get("score", 10)) - cur_lv * (10 + gt * 4))


def _sync_gear_enh_stats(item: dict) -> None:
    _ensure_gear_base_stats(item)
    gt = max(1, int(item.get("gear_tier", 1)))
    lv_n = max(0, int(item.get("enhance_lv", 0)))
    f_n = 1.08 ** lv_n
    item["atk"] = max(1, int(round(int(item["base_atk"]) * f_n)) + lv_n)
    item["dc"] = item["atk"]
    item["def"] = max(1, int(round(int(item["base_def"]) * f_n)) + lv_n)
    item["ac"] = item["def"]
    item["hp"] = max(5, int(round(int(item["base_hp"]) * f_n)) + lv_n * 2)
    item["score"] = max(1, int(item["base_score"]) + lv_n * (10 + gt * 4))


def calc_cult_art_xp_need(art_lv: int) -> float:
    """Steeper proficiency XP curve so early levels grow steadily while mid/late levels value scrolls & gold enlightenment."""
    lv = max(1, int(art_lv or 1))
    return round(180.0 * (1.24 ** (lv - 1)), 2)


def calc_cult_art_max_lv(realm_stage: int) -> int:
    return 20 + max(0, min(9, int(realm_stage or 0))) * 10


def _award_cult_art_xp(xx: dict, r_stage: int, xp_gain: float, engine: object | None = None) -> int:
    """Award passive/manual proficiency XP to 《青云吐纳诀》 strictly respecting current realm cap."""
    cult = xx["cult"]
    max_lv = calc_cult_art_max_lv(r_stage)
    cur_lv = max(1, int(cult.get("art_lv", 1)))
    if cur_lv >= max_lv:
        cult["art_xp"] = 0.0
        return 0
    cult["art_xp"] = float(cult.get("art_xp", 0.0)) + max(0.0, float(xp_gain))
    lv_ups = 0
    while int(cult["art_lv"]) < max_lv:
        need = calc_cult_art_xp_need(int(cult["art_lv"]))
        if cult["art_xp"] < need:
            break
        cult["art_xp"] -= need
        cult["art_lv"] = int(cult["art_lv"]) + 1
        lv_ups += 1
        if engine is not None:
            engine._log(f"📖 修行有得：《{cult.get('art_name', '青云吐纳诀')}》熟练升至 Lv.{cult['art_lv']}！")
    if int(cult["art_lv"]) >= max_lv:
        cult["art_xp"] = 0.0
    return lv_ups


def calc_cult_art_bonus_pct(art_lv: int) -> int:
    """Option B segmented 《青云吐纳诀》 bonus: Lv.1->0%, Lv.2..21 +4%/lv (+80%), Lv.22+ +2%/lv (uncapped)."""
    lv = max(1, int(art_lv or 1))
    if lv <= 21:
        return (lv - 1) * 4
    return 80 + (lv - 21) * 2


def calc_cult_art_gold_cost(art_lv: int) -> int:
    """High-sink polynomial gold curve replacing broken 1.35^lv exponential overflow.
    Lv.1=120, Lv.10~1.7万, Lv.20~13.5万, Lv.30~61万, Lv.43~214万, Lv.50~356万, Lv.70~1089万."""
    lv = max(1, int(art_lv or 1))
    if lv <= 1:
        return 120
    return int(round(120.0 * (lv ** 2.15) * (1.0 + max(0, lv - 15) * 0.16)))


_FURNACE_EXCLUDED_OUT_CATS = {
    "ingot", "essence", "sand", "repair", "talisman",
    "mat", "ore", "herb", "wood", "fish", "junk",
}

_TIER_LABEL_TO_QUAL = {
    "劣品": "inferior",
    "凡品": "common",
    "良品": "uncommon",
    "灵品": "uncommon",
    "珍品": "rare",
    "玄品": "rare",
    "宝品": "epic",
    "地品": "epic",
    "天品": "legendary",
    "仙品": "legendary",
    "神品": "heavenly",
    "天地级": "heavenly",
}

_QUAL_TO_GEAR_TIER = {
    "inferior": (0, "凡品", 0.92),
    "common": (0, "凡品", 1.06),
    "uncommon": (1, "灵品", 1.2932),
    "rare": (2, "珍品", 1.5264),
    "epic": (3, "宝品", 1.8600),
    "legendary": (4, "仙品", 2.2260),
    "heavenly": (5, "天地级", 2.9440),
}

_TOOL_SLOT_CN = {
    "mine": "采矿",
    "wood": "伐木",
    "herb": "采药",
    "fish": "垂钓",
    "treasure": "寻宝",
}


def _is_furnace_finished_recipe(recipe: dict | None) -> bool:
    """Only finished products (gear, tools, pills, food) belong in 开炉精铸; raw/intermediate materials do not."""
    if not recipe:
        return False
    if recipe.get("gear_spec"):
        return True
    out_id = str(recipe.get("output_id") or "")
    out_spec = CAT.ITEMS.get(out_id) or {}
    return str(out_spec.get("cat") or "") not in _FURNACE_EXCLUDED_OUT_CATS


def _infer_gear_quality(item: dict) -> str:
    q = str(item.get("quality") or "").strip().lower()
    if q in _DC.QUALITY_LADDER:
        return q
    t_lbl = str(item.get("tier") or "").strip()
    if t_lbl in _TIER_LABEL_TO_QUAL:
        return _TIER_LABEL_TO_QUAL[t_lbl]
    aff = int(item.get("aff_tier", 0) or 0)
    return {0: "common", 1: "uncommon", 2: "rare", 3: "epic", 4: "legendary", 5: "heavenly", 6: "heavenly"}.get(aff, "common")


def _reforge_gold_cost(is_tool: bool, tier_num: int, cur_idx: int) -> int:
    t = max(1, min(7, int(tier_num or 1)))
    if is_tool:
        return int(t * 1200 + (cur_idx + 1) * 700)
    return int(t * 800 + (cur_idx + 1) * 600)


def _apply_catalyst_to_owned_quality(cur_q: str, catalyst_id: str, heavenly_locked: bool = False, use_guard: bool = False) -> tuple[bool, str, str, dict]:
    """Resolve quality upgrade for an existing owned gear/tool using a Spirit Catalyst (sw195 Scheme B + sw196 护炉防爆符).

    Returns (changed_or_ok, new_q, note, flags) where flags contains:
      - lock_heavenly: True when a 仙品->天地级 attempt fails without 护炉防爆符 (permanent 「天命已定」)
      - downgraded: True when炉火反噬 drops 仙品 -> 宝品 (30% on failed Heavenly gamble without 护炉防爆符)
      - crack_durability: True when炉火反噬 sets gear durability to 0 (repairable, never destroys gear/enhance)
      - consumed_guard: True when 护炉防爆符 was actually needed and consumed (only on 仙品 + 宝品灵引 gamble!)
    """
    cspec = CAT.SPIRIT_CATALYSTS.get(catalyst_id)
    if not cspec:
        raise ValueError("所选物品并非有效的开炉灵引")
    ladder = _DC.QUALITY_LADDER
    cur_idx = ladder.index(cur_q) if cur_q in ladder else 1
    if cur_idx >= len(ladder) - 1:
        raise ValueError("该器物已达绝世【天地级】，无可再冲阶")
    if cur_idx >= 5 and heavenly_locked:
        raise ValueError("该器物已历天炉「天命已定」，终生无法再冲击【天地级】；请另备新仙品胚子（原强化可无损传承）！")
    c_tier = str(cspec["tier"])
    flags = {"lock_heavenly": False, "downgraded": False, "crack_durability": False, "consumed_guard": False}

    if c_tier == "rare":
        if cur_idx >= 5:
            raise ValueError("珍品灵引最高冲至【仙品】；仙品冲【天地级】请投入宝品灵引或仙品灵引")
        chance = float(cspec.get("bump_chance", 0.75))
        if random.random() < chance:
            new_q = ladder[min(5, cur_idx + 1)]
            return True, new_q, "珍品灵引融汇器身，品阶跃升一重！", flags
        return False, cur_q, "珍品灵引火候稍欠，原器物安然无损（未掉阶、保留强化）。", flags

    if c_tier == "epic":
        if cur_idx < 5:
            new_idx = min(5, cur_idx + 1)
            # Only unlocked epic items can trigger 天地共鸣 (12%~15%); locked items still reliably repair back to 仙品
            if cur_idx == 4 and (not heavenly_locked) and random.random() < float(cspec.get("heavenly_chance", 0.12)):
                return True, "heavenly", "✨ 宝品灵引激发【天地共鸣】，宝品器物直破极限晋升【天地级】！", flags
            note = (
                "宝品灵引定鼎炉火，器物已稳升【仙品】（天命已定烙印仍在，不可再冲天地级）。"
                if (new_idx >= 5 and heavenly_locked)
                else "宝品灵引定鼎炉火，器物品阶必定跃升一重！"
            )
            return True, ladder[new_idx], note, flags
        # Already 仙品 (unlocked): Heavenly gamble (25%~30%) — Scheme B backlash, or negated by 护炉防爆符!
        heav_p = float(cspec.get("legendary_heavenly_chance", 0.25))
        if use_guard:
            flags["consumed_guard"] = True
        if random.random() < heav_p:
            guard_tail = "（护炉防爆符护阵功成！）" if use_guard else ""
            return True, "heavenly", f"✨ 宝品灵引引动九霄雷火，仙品器物破境晋升绝世【天地级】！{guard_tail}", flags
        if use_guard:
            return False, cur_q, "🛡️ 护炉防爆符显威！完全抵消炉火反噬：原【仙品】完好无损、耐久不损，且完整保留冲击天地级资格！", flags
        flags["lock_heavenly"] = True
        flags["crack_durability"] = True
        if random.random() < 0.30:
            flags["downgraded"] = True
            return False, "epic", "⚡ 炉火反噬！冲击天地级失败：器身烙印【天命已定】（不可再冲天地）、耐久归零且器韵跌落回【宝品】（保留原强化）！", flags
        return False, cur_q, "⚡ 炉火反噬！冲击天地级失败：器身烙印【天命已定】（不可再冲天地）且耐久归零，万幸保住【仙品】与全部强化！", flags

    if c_tier == "legendary":
        if cur_idx >= 5:
            return True, "heavenly", "🌟 仙品原器配仙品灵引，100% 冲破极限晋升绝世【天地级】！", flags
        if cur_idx == 4:
            if (not heavenly_locked) and random.random() < 0.35:
                return True, "heavenly", "🌟 仙品灵引引动天地共鸣，宝品器物越阶直破绝世【天地级】！", flags
            note = (
                "🌟 仙品灵引淬炼器魂，器物已稳升【仙品】（天命已定烙印仍在，不可再冲天地级）。"
                if heavenly_locked
                else "🌟 仙品灵引淬炼器魂，器物稳升【仙品】！（仙品原器再投仙品灵引可 100% 必成天地级）"
            )
            return True, "legendary", note, flags
        return True, "legendary", "🌟 仙品灵引淬炼器魂，品阶直跃【仙品】！（仙品原器再投仙品灵引可 100% 必成天地级）", flags

    return False, cur_q, "灵引火候未足。", flags


def _build_furnace_owned_targets(st: dict, xx: dict) -> list[dict]:
    """Collect all upgradable (< heavenly) owned equipment (worn + bag) & gathering tools (equipped + stored)."""
    ladder = _DC.QUALITY_LADDER
    out: list[dict] = []

    def _next_q_name(cur_q: str) -> str:
        idx = ladder.index(cur_q) if cur_q in ladder else 1
        nxt = ladder[min(len(ladder) - 1, idx + 1)]
        return str((CAT.QUALITIES.get(nxt) or {}).get("name") or nxt)

    # 1. Worn equipment
    for slot_k, g in (st.get("worn") or {}).items():
        if not isinstance(g, dict) or not g.get("id"):
            continue
        cq = _infer_gear_quality(g)
        h_locked = bool(g.get("heavenly_locked"))
        if cq == "heavenly" or (cq == "legendary" and h_locked):
            continue
        gt = max(1, int(g.get("gear_tier", 1) or 1))
        idx = ladder.index(cq) if cq in ladder else 1
        enh = max(0, int(g.get("enhance_lv", 0) or 0))
        q_nm = str((CAT.QUALITIES.get(cq) or {}).get("name") or g.get("tier") or "凡品")
        out.append({
            "key": f"gear:{g['id']}",
            "target_type": "gear",
            "target_id": str(g["id"]),
            "name": str(g.get("name") or slot_k),
            "slot_label": str(g.get("slot") or slot_k),
            "location_label": "已穿戴",
            "is_worn": True,
            "is_tool": False,
            "tier_num": gt,
            "tier_label": str(g.get("gear_tier_code") or f"{gt}阶"),
            "quality": cq,
            "quality_name": q_nm,
            "quality_rank": idx,
            "heavenly_locked": h_locked,
            "next_quality_name": _next_q_name(cq),
            "enhance_lv": enh,
            "gold_cost": _reforge_gold_cost(False, gt, idx),
            "stat_summary": f"攻+{int(g.get('atk', 0))} 防+{int(g.get('def', g.get('ac', 0)))} 血+{int(g.get('hp', 0))}",
        })

    # 2. Bag equipment
    for g in (st.get("bag") or []):
        if not isinstance(g, dict) or not g.get("id"):
            continue
        cq = _infer_gear_quality(g)
        h_locked = bool(g.get("heavenly_locked"))
        if cq == "heavenly" or (cq == "legendary" and h_locked):
            continue
        gt = max(1, int(g.get("gear_tier", 1) or 1))
        idx = ladder.index(cq) if cq in ladder else 1
        enh = max(0, int(g.get("enhance_lv", 0) or 0))
        q_nm = str((CAT.QUALITIES.get(cq) or {}).get("name") or g.get("tier") or "凡品")
        out.append({
            "key": f"gear:{g['id']}",
            "target_type": "gear",
            "target_id": str(g["id"]),
            "name": str(g.get("name") or "装备"),
            "slot_label": str(g.get("slot") or "装备"),
            "location_label": "行囊",
            "is_worn": False,
            "is_tool": False,
            "tier_num": gt,
            "tier_label": str(g.get("gear_tier_code") or f"{gt}阶"),
            "quality": cq,
            "quality_name": q_nm,
            "quality_rank": idx,
            "heavenly_locked": h_locked,
            "next_quality_name": _next_q_name(cq),
            "enhance_lv": enh,
            "gold_cost": _reforge_gold_cost(False, gt, idx),
            "stat_summary": f"攻+{int(g.get('atk', 0))} 防+{int(g.get('def', g.get('ac', 0)))} 血+{int(g.get('hp', 0))}",
        })

    # 3. Equipped gathering/treasure tools
    tools_d = xx.get("tools") or {}
    tquals_d = xx.get("tools_qual") or {}
    tlock_d = xx.get("tools_heavenly_locked") or {}
    for t_slot, t_iid in tools_d.items():
        if not t_iid or t_iid not in CAT.ITEMS:
            continue
        cq = str(tquals_d.get(t_slot) or "common")
        h_locked = bool(tlock_d.get(t_slot))
        if cq == "heavenly" or (cq == "legendary" and h_locked):
            continue
        spec = CAT.ITEMS[t_iid]
        t_tier = max(1, min(5, int(spec.get("tier", 1) or 1)))
        idx = ladder.index(cq) if cq in ladder else 1
        q_nm = str((CAT.QUALITIES.get(cq) or {}).get("name") or "凡品")
        spd, qb, _ = _equipped_tool_bonuses(xx, t_slot)
        out.append({
            "key": f"tool_equipped:{t_slot}",
            "target_type": "tool_equipped",
            "target_id": str(t_slot),
            "item_id": str(t_iid),
            "name": str(spec["name"]),
            "slot_label": f"{_TOOL_SLOT_CN.get(t_slot, t_slot)}工具",
            "location_label": "已装备",
            "is_worn": True,
            "is_tool": True,
            "tier_num": t_tier,
            "tier_label": ("", "一阶", "二阶", "三阶", "四阶", "五阶")[t_tier],
            "quality": cq,
            "quality_name": q_nm,
            "quality_rank": idx,
            "heavenly_locked": h_locked,
            "next_quality_name": _next_q_name(cq),
            "enhance_lv": 0,
            "gold_cost": _reforge_gold_cost(True, t_tier, idx),
            "stat_summary": f"提速+{round(spd * 100, 1)}% · 高品+{round(qb * 100, 1)}%",
        })

    # 4. Stored tools in inventory / warehouse (deduped by iid@qual)
    seen_tools: set[str] = set()
    tlock_stock = xx.get("tools_locked_stock") or {}
    for loc_key, loc_lbl in (("inventory", "行囊工具"), ("warehouse", "灵仓工具")):
        bag_d = xx.get(loc_key) or {}
        for k, qty in bag_d.items():
            if int(qty or 0) <= 0:
                continue
            iid, cq = _parse_ikey(k)
            if cq == "heavenly":
                continue
            spec = CAT.ITEMS.get(iid)
            if not spec or spec.get("cat") != "tool":
                continue
            tk = f"{iid}@{cq}"
            if tk in seen_tools:
                continue
            seen_tools.add(tk)
            total_owned = count_item(xx, iid, quality=cq, include_warehouse=True)
            locked_cnt = max(0, int(tlock_stock.get(tk, 0) or 0))
            all_locked = (locked_cnt >= total_owned)
            if cq == "legendary" and all_locked:
                continue
            t_tier = max(1, min(5, int(spec.get("tier", 1) or 1)))
            idx = ladder.index(cq) if cq in ladder else 1
            q_nm = str((CAT.QUALITIES.get(cq) or {}).get("name") or "凡品")
            q_m = float(CAT.TOOL_QUALITY_MULTS.get(cq, 1.0))
            spd = round(float(spec.get("speed_bonus", 0.0)) * q_m * 100.0, 1)
            qb = round(float(spec.get("quality_bonus", 0.0)) * q_m * 100.0, 1)
            t_slot = str(spec.get("tool_slot") or "mine")
            out.append({
                "key": f"tool_stored:{tk}",
                "target_type": "tool_stored",
                "target_id": tk,
                "item_id": str(iid),
                "name": str(spec["name"]),
                "slot_label": f"{_TOOL_SLOT_CN.get(t_slot, t_slot)}工具",
                "location_label": loc_lbl,
                "is_worn": False,
                "is_tool": True,
                "tier_num": t_tier,
                "tier_label": ("", "一阶", "二阶", "三阶", "四阶", "五阶")[t_tier],
                "quality": cq,
                "quality_name": q_nm,
                "quality_rank": idx,
                "heavenly_locked": all_locked,
                "next_quality_name": _next_q_name(cq),
                "enhance_lv": 0,
                "gold_cost": _reforge_gold_cost(True, t_tier, idx),
                "stat_summary": f"提速+{spd}% · 高品+{qb}%",
            })

    out.sort(key=lambda x: (0 if x["is_worn"] else 1, -x["tier_num"], -x["quality_rank"], -x["enhance_lv"], x["name"]))
    return out


def enhance_cost_preview(
    cur_lv: int,
    gear_tier: int = 1,
    blessing: int = 0,
    use_lucky: bool = False,
) -> dict:
    lv = max(0, min(15, int(cur_lv)))
    gt = max(1, int(gear_tier))
    sand_id = "sand_t1" if gt <= 1 else ("sand_t2" if gt == 2 else "sand_t3")
    sand_need = 1 + (lv // 3)
    gold_need = int(round(120 * (1.58 ** lv) * (1.0 + (gt - 1) * 0.65)))
    if lv < 3:
        base_rate = 1.0
    elif lv == 3:
        base_rate = 0.90
    elif lv == 4:
        base_rate = 0.75
    elif lv == 5:
        base_rate = 0.65
    elif lv == 6:
        base_rate = 0.55
    elif lv == 7:
        base_rate = 0.50
    else:
        base_rate = max(0.30, round(0.45 - (lv - 8) * 0.03, 4))
    bl = max(0, min(100, int(blessing)))
    if bl >= 100:
        rate = 1.0
    else:
        rate = min(1.0, base_rate + (0.12 if use_lucky else 0.0))
    return {
        "cur_lv": lv,
        "next_lv": min(15, lv + 1),
        "gear_tier": gt,
        "sand_id": sand_id,
        "sand_name": CAT.ITEMS[sand_id]["name"],
        "sand_need": sand_need,
        "gold_need": gold_need,
        "base_rate": round(base_rate, 4),
        "rate": round(rate, 4),
        "rate_pct": int(round(rate * 100)),
        "blessing": bl,
        "guaranteed": bl >= 100,
        "can_downgrade": lv >= 4,
    }


def compute_enhance_resonance(st: dict) -> dict:
    worn = {k: v for k, v in (st.get("worn") or {}).items() if isinstance(v, dict)}
    worn_count = len(worn)
    min_lv = min((int(it.get("enhance_lv", 0)) for it in worn.values()), default=0) if worn_count >= 6 else 0
    if min_lv >= 10:
        tier, all_stat_pct, boss_dmg_pct = 10, 35, 15
    elif min_lv >= 8:
        tier, all_stat_pct, boss_dmg_pct = 8, 22, 8
    elif min_lv >= 5:
        tier, all_stat_pct, boss_dmg_pct = 5, 12, 0
    elif min_lv >= 3:
        tier, all_stat_pct, boss_dmg_pct = 3, 5, 0
    else:
        tier, all_stat_pct, boss_dmg_pct = 0, 0, 0
    next_tier = next((t for t in (3, 5, 8, 10) if t > tier), None)
    return {
        "worn_count": worn_count,
        "req_slots": 6,
        "min_lv": min_lv,
        "tier": tier,
        "active_tier": tier,
        "all_stat_pct": all_stat_pct,
        "boss_dmg_pct": boss_dmg_pct,
        "next_tier": next_tier,
        "tiers": [
            {"lv": 3,  "all_stat_pct": 5,  "boss_dmg_pct": 0,  "active": tier >= 3},
            {"lv": 5,  "all_stat_pct": 12, "boss_dmg_pct": 0,  "active": tier >= 5},
            {"lv": 8,  "all_stat_pct": 22, "boss_dmg_pct": 8,  "active": tier >= 8},
            {"lv": 10, "all_stat_pct": 35, "boss_dmg_pct": 15, "active": tier >= 10},
        ],
    }


def _record_codex_item(xx: dict, item_id: str) -> None:
    if item_id not in CAT.ITEMS:
        return
    codex = xx.setdefault("codex", {"items": [], "mobs": [], "spells": []})
    items = codex.setdefault("items", [])
    if item_id not in items:
        items.append(item_id)


def _record_codex_mob(xx: dict, area_id: str) -> None:
    if not area_id:
        return
    codex = xx.setdefault("codex", {"items": [], "mobs": [], "spells": []})
    mobs = codex.setdefault("mobs", [])
    if area_id not in mobs:
        mobs.append(area_id)


def _record_codex_spell(xx: dict, spell_id: str) -> None:
    if spell_id not in CAT.SWORD_SPELL_MAP:
        return
    codex = xx.setdefault("codex", {"items": [], "mobs": [], "spells": []})
    spells = codex.setdefault("spells", [])
    if spell_id not in spells:
        spells.append(spell_id)


def calc_codex_bonuses(xx: dict) -> dict[str, float]:
    codex = xx.get("codex") or {}
    items = codex.get("items") or []
    mobs = codex.get("mobs") or []
    mat_cats = {"ore", "wood", "herb", "fish", "mat", "essence"}
    collected_mats = 0
    collected_pills_foods = 0
    for iid in items:
        spec = CAT.ITEMS.get(iid)
        if not spec:
            continue
        c = str(spec.get("cat", ""))
        if c in mat_cats:
            collected_mats += 1
        elif c.startswith("pill_") or c == "food":
            collected_pills_foods += 1
    gather_speed_pct = round(min(15.0, collected_mats * 0.5), 1)
    alchemy_bonus_pct = round(min(8.0, collected_pills_foods * 0.5), 1)
    mob_dmg_pct = round(min(15.0, len(mobs) * 1.0), 1)
    return {
        "gather_speed_pct": gather_speed_pct,
        "alchemy_bonus_pct": alchemy_bonus_pct,
        "mob_dmg_pct": mob_dmg_pct,
    }


def _refresh_daily_commissions(xx: dict) -> dict:
    today = date.today().isoformat()
    comm = xx.setdefault("commissions", {
        "day": today,
        "progress": {"gather": 0, "craft": 0, "hunt": 0, "meditate": 0},
        "claimed": [],
        "chests_claimed": [],
        "activity": 0,
        "merit": 0,
        "wh_extra_slots": 0,
    })
    if str(comm.get("day") or "") != today:
        comm["day"] = today
        comm["progress"] = {"gather": 0, "craft": 0, "hunt": 0, "meditate": 0}
        comm["claimed"] = []
        comm["chests_claimed"] = []
        comm["activity"] = 0
    prog = comm.setdefault("progress", {})
    for k in ("gather", "craft", "hunt", "meditate"):
        prog.setdefault(k, 0)
    comm.setdefault("claimed", [])
    comm.setdefault("chests_claimed", [])
    comm.setdefault("activity", 0)
    comm.setdefault("merit", 0)
    comm.setdefault("wh_extra_slots", 0)
    return comm


def _inc_commission(xx: dict, kind: str, amount: int = 1) -> None:
    if amount <= 0 or kind not in ("gather", "craft", "hunt", "meditate"):
        return
    comm = _refresh_daily_commissions(xx)
    comm["progress"][kind] = int(comm["progress"].get(kind, 0)) + int(amount)


_WAREHOUSE_DIRECT_CATS = frozenset({
    "herb", "wood", "ore", "fish", "mat", "ingot", "essence", "sand",
    "exotic", "treasure", "repair", "junk",
})


def add_item(
    xx: dict,
    stage: int,
    item_id: str,
    qty: int = 1,
    quality: str = "common",
    prefer_warehouse: bool | None = None,
    allow_warehouse_overflow: bool = True,
) -> dict:
    """Add item to warehouse (auto-direct for gathered/crafting materials) or inventory."""
    qty = max(0, int(qty))
    if qty <= 0 or item_id not in CAT.ITEMS:
        return {"to_inv": 0, "to_wh": 0, "overflowed": False}
    _record_codex_item(xx, item_id)
    key = _ikey(item_id, quality)
    inv = xx.setdefault("inventory", {})
    wh = xx.setdefault("warehouse", {})
    wh_cap = warehouse_max_slots(xx)

    if prefer_warehouse is None:
        item_cat = str((CAT.ITEMS.get(item_id) or {}).get("cat") or "")
        prefer_warehouse = item_cat in _WAREHOUSE_DIRECT_CATS

    if prefer_warehouse:
        if key in wh or wh_used_slots(xx) < wh_cap:
            wh[key] = int(wh.get(key, 0)) + qty
            return {"to_inv": 0, "to_wh": qty, "overflowed": False}
        # Warehouse full: gracefully fall back to inventory instead of losing items
        cap_fb = max(1, _stack_cap_for(item_id, stage))
        cur_inv_fb = int(inv.get(key, 0))
        cur_slots_fb = inv_used_slots(xx, stage)
        cur_ks = int(math.ceil(cur_inv_fb / float(cap_fb))) if cur_inv_fb > 0 else 0
        new_ks = int(math.ceil((cur_inv_fb + qty) / float(cap_fb)))
        if cur_slots_fb + (new_ks - cur_ks) <= inventory_max_slots(xx):
            inv[key] = cur_inv_fb + qty
            return {"to_inv": qty, "to_wh": 0, "overflowed": True}
        return {"to_inv": 0, "to_wh": 0, "overflowed": True}

    cap = max(1, _stack_cap_for(item_id, stage))
    cur_inv_qty = int(inv.get(key, 0))
    cur_slots = inv_used_slots(xx, stage)
    cur_key_slots = int(math.ceil(cur_inv_qty / float(cap))) if cur_inv_qty > 0 else 0
    new_key_slots = int(math.ceil((cur_inv_qty + qty) / float(cap)))
    need_extra = new_key_slots - cur_key_slots

    inv_cap = inventory_max_slots(xx)
    if cur_slots + need_extra <= inv_cap:
        inv[key] = cur_inv_qty + qty
        return {"to_inv": qty, "to_wh": 0, "overflowed": False}

    # Fit whatever fits in remaining inventory slots, overflow rest to warehouse
    free_slots = max(0, inv_cap - cur_slots)
    cur_rem_in_stack = (cur_key_slots * cap) - cur_inv_qty
    can_inv = min(qty, cur_rem_in_stack + free_slots * cap)
    to_wh = qty - can_inv
    if can_inv > 0:
        inv[key] = cur_inv_qty + can_inv
    placed_wh = 0
    if allow_warehouse_overflow and to_wh > 0 and (key in wh or wh_used_slots(xx) < wh_cap):
        wh[key] = int(wh.get(key, 0)) + to_wh
        placed_wh = to_wh
    return {"to_inv": can_inv, "to_wh": placed_wh, "overflowed": to_wh > 0}


def _locked_item_keys(xx: dict) -> set[str]:
    locks = xx.get("locks") or {}
    return set(locks.get("warehouse") or []) | set(locks.get("inventory") or [])


def count_item(
    xx: dict,
    item_id: str,
    quality: str | None = None,
    include_warehouse: bool = True,
    respect_locks: bool = False,
) -> int:
    total = 0
    skip_locked = respect_locks and not bool(xx.get("allow_consume_locked", False))
    locked_keys = _locked_item_keys(xx) if skip_locked else set()
    buckets = [xx.get("inventory") or {}]
    if include_warehouse:
        buckets.append(xx.get("warehouse") or {})
    for b in buckets:
        if quality is not None:
            k = _ikey(item_id, quality)
            if skip_locked and k in locked_keys:
                continue
            total += max(0, int(b.get(k, 0)))
        else:
            prefix = f"{item_id}:"
            for k, v in list(b.items()):
                if k.startswith(prefix) and int(v) > 0:
                    if skip_locked and k in locked_keys:
                        continue
                    total += int(v)
    return total


def consume_item(
    xx: dict,
    item_id: str,
    qty: int = 1,
    quality: str | None = None,
    include_warehouse: bool = True,
    respect_locks: bool = False,
) -> list[tuple[str, int]]:
    """Consume qty of item_id from inventory first then warehouse; returns list of (quality, taken)."""
    need = max(0, int(qty))
    if need <= 0:
        return []
    if count_item(xx, item_id, quality=quality, include_warehouse=include_warehouse, respect_locks=respect_locks) < need:
        return []
    skip_locked = respect_locks and not bool(xx.get("allow_consume_locked", False))
    locked_keys = _locked_item_keys(xx) if skip_locked else set()
    taken: list[tuple[str, int]] = []
    quals = [quality] if quality is not None else list(CAT.QUALITY_ORDER)
    buckets = [xx.setdefault("inventory", {})]
    if include_warehouse:
        buckets.append(xx.setdefault("warehouse", {}))
    for q in quals:
        if need <= 0:
            break
        key = _ikey(item_id, q)
        if skip_locked and key in locked_keys:
            continue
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


def _equipped_tool_bonuses(xx: dict, skill: str) -> tuple[float, float, str]:
    """Return (eff_speed_bonus, eff_quality_bonus, quality_key) for equipped tool = base * quality_mult."""
    tool_id = (xx.get("tools") or {}).get(skill)
    if not tool_id:
        return 0.0, 0.0, "common"
    spec = CAT.ITEMS.get(tool_id) or {}
    q = str((xx.get("tools_qual") or {}).get(skill) or "common")
    if q not in CAT.TOOL_QUALITY_MULTS:
        q = "common"
    q_mult = float(CAT.TOOL_QUALITY_MULTS[q])
    eff_spd = round(max(0.0, float(spec.get("speed_bonus", 0.0))) * q_mult, 4)
    base_qb = max(0.0, float(spec.get("quality_bonus", 0.0)))
    eff_qb = round(base_qb * q_mult, 4)
    return eff_spd, eff_qb, q


def _equipped_tool_qual_bonus(xx: dict, skill: str) -> float:
    """Return equipped tool's effective high-quality drop bonus for the given life skill."""
    return _equipped_tool_bonuses(xx, skill)[1]


def _resolve_treasure_drop(engine: object, st: dict, xx: dict, node: dict, r_stage: int, sk_lv: int, log_it: bool = True) -> dict:
    """Resolve one 3~5 min Treasure Hunt drop across 4 non-inflationary tiers."""
    tier = max(1, min(4, int(node.get("treasure_tier", 1))))
    q_bonus = _equipped_tool_qual_bonus(xx, "treasure")
    roll = random.random()
    qty = 1
    if roll < 0.45:
        # 45%: Tier-matched Jewel
        gem_by_tier = {1: "gem_qingtian", 2: "gem_agate", 3: "gem_pearl", 4: "gem_star"}
        iid = gem_by_tier.get(tier, "gem_qingtian")
        qual = _roll_gather_quality(sk_lv + tier * 5, tool_qual_bonus=q_bonus)
    elif roll < 0.70:
        # 25%: Ancient Chest (opened free or with 2/3/5 Appraise Talismans)
        chest_by_tier = {1: "chest_wood", 2: "chest_bronze", 3: "chest_jade", 4: "chest_jade"}
        iid = chest_by_tier.get(tier, "chest_wood")
        qual = "common"
    elif roll < 0.85:
        # 15%: Rare Manual or Exotic Heaven-Earth Treasure
        pool = ["manual_sword_scroll"]
        if tier >= 2:
            pool.append("exotic_ice")
        if tier >= 3:
            pool.append("exotic_soil")
        iid = random.choice(pool)
        qual = _roll_gather_quality(sk_lv + tier * 6, tool_qual_bonus=q_bonus)
    else:
        # 15%: Gentle System Supply Supplement (never eclipses primary skills)
        sup_pool = [
            ("cinnabar", 2, "common"),
            ("jade_shard", 2, "common"),
            ("sand_t1", 2, "common"),
            ("ess_metal", 1, "common"),
            ("ess_wood", 1, "common"),
            ("ess_water", 1, "common"),
            ("ess_fire", 1, "common"),
            ("ess_earth", 1, "common"),
            ("pill_hp_t1", 1, "common"),
            ("pill_mp_t1", 1, "common"),
        ]
        iid, qty, qual = random.choice(sup_pool)

    res = add_item(xx, r_stage, iid, qty, qual, prefer_warehouse=True)
    item_nm = str((CAT.ITEMS.get(iid) or {}).get("name") or iid)
    q_nm = str((CAT.QUALITIES.get(qual) or {}).get("name") or "")
    if log_it:
        q_tag = f"（{q_nm}）" if q_nm and iid not in ("chest_wood", "chest_bronze", "chest_jade") else ""
        engine._log(f"🧭 堪舆有获：在「{node['name']}」掘得「{item_nm}{q_tag}×{qty}」！")
    return res


def _roll_gather_quality(skill_lv: int, tool_qual_bonus: float = 0.0) -> str:
    lv = max(1, int(skill_lv))
    tb = max(0.0, float(tool_qual_bonus))
    r = random.random()
    p_leg = min(0.12, 0.002 + lv * 0.0002 + tb * 0.20)
    p_epic = min(0.24, 0.014 + lv * 0.0006 + tb * 0.45)
    p_rare = min(0.32, 0.055 + lv * 0.0014 + tb * 0.35)
    p_unc = min(0.36, 0.150 + lv * 0.0022 + tb * 0.20)
    if r < p_leg:
        return "legendary"
    if r < p_leg + p_epic:
        return "epic"
    if r < p_leg + p_epic + p_rare:
        return "rare"
    if r < p_leg + p_epic + p_rare + p_unc:
        return "uncommon"
    return "common"


def _workshop_bonuses(xx: dict, station: str) -> tuple[float, float, float, int]:
    """Return (speed_bonus, qual_bonus, success_bonus, lv) for the station's nurtured workshop artifact."""
    wid = "forge" if station == "smelt" else str(station or "")
    spec = CAT.WORKSHOP_SPECS.get(wid)
    if not spec:
        return 0.0, 0.0, 0.0, 0
    ws = xx.get("workshops") or {}
    lv = max(0, min(CAT.WORKSHOP_MAX_LV, int(ws.get(wid, 0))))
    if lv <= 0:
        return 0.0, 0.0, 0.0, 0
    return (
        round(lv * float(spec["speed_per_lv"]), 4),
        round(lv * float(spec["qual_per_lv"]), 4),
        round(lv * float(spec.get("success_per_lv", 0.0)), 4),
        lv,
    )


def _roll_craft_quality(skill_lv: int, req_lv: int, avg_mat_rank: float = 1.0, workshop_qual_bonus: float = 0.0) -> str:
    """Roll crafted output quality (sw184 tightened: 珍/宝/仙品 genuinely rare and valuable!)."""
    diff = max(0, int(skill_lv) - int(req_lv))
    rank = max(1.0, min(5.0, float(avg_mat_rank)))
    qb = max(0.0, min(0.25, float(workshop_qual_bonus)))
    r = random.random()
    if rank >= 4.5:
        p_leg = min(0.46, 0.24 + diff * 0.004 + qb * 0.30)
        p_epic = min(0.84 - p_leg, 0.38)
        p_rare = max(0.0, 1.0 - p_leg - p_epic)
        p_unc = 0.0
    elif rank >= 3.5:
        p_leg = min(0.18, 0.07 + diff * 0.0025 + qb * 0.20)
        p_epic = min(0.42, 0.28 + diff * 0.0025 + qb * 0.20)
        p_rare = 0.32
        p_unc = 0.14
    elif rank >= 2.5:
        p_leg = min(0.08, 0.02 + diff * 0.0012 + qb * 0.12)
        p_epic = min(0.20, 0.10 + diff * 0.0020 + qb * 0.22)
        p_rare = 0.34
        p_unc = 0.28
    elif rank >= 1.5:
        p_leg = min(0.035, 0.005 + diff * 0.0006 + qb * 0.08)
        p_epic = min(0.10, 0.035 + diff * 0.0012 + qb * 0.16)
        p_rare = 0.18 + qb * 0.24
        p_unc = 0.34
    else:
        p_leg = min(0.018, 0.001 + diff * 0.0002 + qb * 0.05)
        p_epic = min(0.055, 0.006 + diff * 0.0006 + qb * 0.14)
        p_rare = min(0.16, 0.028 + diff * 0.0014 + qb * 0.26)
        p_unc = min(0.28, 0.110 + diff * 0.0022)
    if r < p_leg:
        return "legendary"
    if r < p_leg + p_epic:
        return "epic"
    if r < p_leg + p_epic + p_rare:
        return "rare"
    if r < p_leg + p_epic + p_rare + p_unc:
        return "uncommon"
    return "common"


def calc_alchemy_success_rate(
    recipe: dict,
    sk_lv: int,
    avg_mat_rank: float = 1.0,
    codex_alch_bonus: float = 0.0,
    ws_sr: float = 0.0,
) -> float:
    """Real alchemy成丹率 (sw184 capped at 84% max; base 40%~76% depending on pill tier)."""
    base_sr = float(recipe.get("success_rate", 0.58))
    diff = max(0, int(sk_lv) - int(recipe.get("req_lv", 1)))
    mat_bonus = max(0.0, float(avg_mat_rank) - 1.0)
    return min(0.84, max(0.25, base_sr + 0.004 * diff + float(codex_alch_bonus) + float(ws_sr) + 0.03 * mat_bonus))


def _resolve_alchemy_output(
    recipe: dict,
    sk_lv: int,
    avg_mat_rank: float,
    codex_alch_bonus: float,
    ws_sr: float,
    ws_qb: float,
    sect_alch_rate: float = 0.0,
    sect_alch_double: float = 0.0,
) -> tuple[str, int, str, bool]:
    """Return (out_item_id, out_qty, out_quality, succeeded).
    On failure: 70% 炸炉成丹渣 (pill_dreg), 30% 勉强凝成劣丹 (inferior if inferior_ok else pill_dreg).
    Supports Sect Danxia bonus alchemy success rate and double-yield proc!
    """
    eff_sr = min(0.96, calc_alchemy_success_rate(recipe, sk_lv, avg_mat_rank, codex_alch_bonus, ws_sr) + max(0.0, float(sect_alch_rate)))
    if random.random() < eff_sr:
        qual = _roll_craft_quality(sk_lv, int(recipe["req_lv"]), avg_mat_rank=avg_mat_rank, workshop_qual_bonus=ws_qb)
        qty_out = int(recipe["output_qty"])
        if sect_alch_double > 0.0 and random.random() < min(0.45, float(sect_alch_double)):
            qty_out *= 2
        return str(recipe["output_id"]), qty_out, qual, True
    if recipe.get("inferior_ok") and random.random() < 0.30:
        return str(recipe["output_id"]), int(recipe["output_qty"]), "inferior", False
    return "pill_dreg", 1, "common", False


CRAFT_QUALITY_PREFS = ("low", "high", "common", "uncommon", "rare", "epic", "legendary")


def _normalize_craft_pref(pref: str | None) -> str:
    p = str(pref or "low").strip().lower()
    return p if p in CRAFT_QUALITY_PREFS else "low"


def _effective_item_craft_pref(xx: dict, item_id: str, global_pref: str | None = None) -> str:
    per_item = (xx.get("craft_item_qual_prefs") or {}).get(item_id)
    if per_item and str(per_item).strip().lower() in CRAFT_QUALITY_PREFS:
        return str(per_item).strip().lower()
    return _normalize_craft_pref(global_pref if global_pref is not None else xx.get("craft_quality_pref"))


def _consume_item_by_pref(
    xx: dict,
    item_id: str,
    qty: int,
    pref: str | None = None,
    strict: bool = False,
) -> list[tuple[str, int]]:
    """Consume qty of item_id respecting per-item quality pref, global pref, and lock protection."""
    need_req = max(0, int(qty))
    p = _effective_item_craft_pref(xx, item_id, pref)
    if p in CAT.QUALITIES:
        taken_q = consume_item(xx, item_id, qty=need_req, quality=p, include_warehouse=True, respect_locks=True)
        if strict and sum(int(c) for _, c in taken_q) < need_req:
            nm = (CAT.ITEMS.get(item_id) or {}).get("name", item_id)
            raise ValueError(f"「{nm}」未锁定库存不足（当前品质筛选：{CAT.QUALITIES[p]['name']}）")
        return taken_q
    if p == "low":
        taken_l = consume_item(xx, item_id, qty=need_req, quality=None, include_warehouse=True, respect_locks=True)
        if strict and sum(int(c) for _, c in taken_l) < need_req:
            nm = (CAT.ITEMS.get(item_id) or {}).get("name", item_id)
            raise ValueError(f"「{nm}」未锁定库存不足")
        return taken_l
    # p == "high": highest quality first (legendary -> epic -> rare -> uncommon -> common -> inferior)
    need = need_req
    if need <= 0:
        return []
    if count_item(xx, item_id, include_warehouse=True, respect_locks=True) < need:
        if strict:
            nm = (CAT.ITEMS.get(item_id) or {}).get("name", item_id)
            raise ValueError(f"「{nm}」未锁定库存不足")
        return []
    skip_locked = not bool(xx.get("allow_consume_locked", False))
    locked_keys = _locked_item_keys(xx) if skip_locked else set()
    taken: list[tuple[str, int]] = []
    buckets = [xx.setdefault("inventory", {}), xx.setdefault("warehouse", {})]
    for q in reversed(CAT.QUALITY_ORDER):
        if need <= 0:
            break
        key = _ikey(item_id, q)
        if skip_locked and key in locked_keys:
            continue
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


# ---------------------------------------------------------------------------
# Combat AI Presets & 「守护城镇天女 · 兽潮来袭」 Shared Event Manager
# ---------------------------------------------------------------------------

COMBAT_AI_VALID_HP_PCT = (0, 50, 65, 80)
COMBAT_AI_VALID_MP_PCT = (0, 30, 50)
COMBAT_AI_VALID_SPELL_MODES = ("auto", "elite_only", "manual")
COMBAT_AI_PRESETS: dict[str, dict] = {
    "balanced": {
        "name": "稳健均衡",
        "hp_pct": 65,
        "mp_pct": 30,
        "dan_poison_guard": True,
        "spell_mode": "auto",
        "auto_ult": True,
    },
    "aggressive": {
        "name": "狂剑全开",
        "hp_pct": 80,
        "mp_pct": 50,
        "dan_poison_guard": False,
        "spell_mode": "auto",
        "auto_ult": True,
    },
    "frugal": {
        "name": "节俭省丹",
        "hp_pct": 50,
        "mp_pct": 0,
        "dan_poison_guard": True,
        "spell_mode": "elite_only",
        "auto_ult": False,
    },
}

MAIDEN_GATES: list[dict[str, str]] = [
    {"id": "east", "name": "东·青龙门"},
    {"id": "south", "name": "南·朱雀门"},
    {"id": "west", "name": "西·白虎门"},
    {"id": "north", "name": "北·玄武门"},
]
MAIDEN_GATE_MAP: dict[str, str] = {g["id"]: g["name"] for g in MAIDEN_GATES}
MAIDEN_BOT_NAMES: list[str] = [
    "青云剑客", "白鹤散人", "墨渊道长", "流霜仙子", "赤霄真人",
    "玄冥剑尊", "紫霞仙姑", "沧海散修", "孤鸿剑主", "碧落道人",
    "灵犀剑女", "寒江钓叟", "焚天炎君", "玉虚子", "星河剑圣",
    "清风道童", "幽兰剑姬", "铁剑书生", "雷音尊者", "明月仙子",
    "苍松老祖", "无涯剑客", "红莲道姑", "凌霄剑君", "霜华散人",
    "玄武护法",
]
MAIDEN_RARE_WAVE_DROPS: list[tuple[str, str]] = [
    ("exotic_ice", "万年玄冰"),
    ("exotic_soil", "九天息壤"),
    ("manual_sword_scroll", "上古剑诀残卷"),
    ("gem_qingtian", "青田玉髓"),
    ("gem_agate", "赤霞玛瑙"),
]
MAIDEN_BOSS_ROLL_DROPS: list[tuple[str, str]] = [
    ("exotic_ice", "万年玄冰"),
    ("exotic_soil", "九天息壤"),
    ("chest_jade", "玄玉密匣"),
]
MAIDEN_ESSENCES: list[str] = ["ess_metal", "ess_wood", "ess_water", "ess_fire", "ess_earth"]
MAIDEN_CHEST_MAX_PER_PLAYER = 3
MAIDEN_GROUND_CHEST_COUNT = 12
MAIDEN_EVENT_DURATION_SEC = 600.0
MAIDEN_BOSS_FINAL_SEC = 180.0
MAIDEN_REWARD_HOLD_SEC = 120.0
MAIDEN_BOSS_MAX_HP = 120000


class _MaidenEventManager:
    """Thread-safe shared manager for 「守护城镇天女 · 兽潮来袭」 (12:00 & 20:00, 10 min + Drill)."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self.session_id: str = ""
        self.title: str = "守护城镇天女 · 兽潮来袭"
        self.phase: str = "idle"  # idle | wave | boss | reward
        self.is_drill: bool = False
        self.started_at: float = 0.0
        self.ends_at: float = 0.0
        self.reward_ends_at: float = 0.0
        self.last_bot_sim_at: float = 0.0
        self.bots: list[dict] = []
        self.players: dict[str, dict] = {}
        self.boss_name: str = "蚀天妖尊"
        self.boss_gate: str | None = None
        self.boss_hp: int = MAIDEN_BOSS_MAX_HP
        self.boss_max_hp: int = MAIDEN_BOSS_MAX_HP
        self.boss_defeated: bool = False
        self.roll_winners: list[dict] = []
        self.ground_chests: list[dict] = []

    def _scheduled_window_for(self, now: float) -> tuple[str, str, float, float] | None:
        lt = time.localtime(now)
        day_str = time.strftime("%Y-%m-%d", lt)
        sec_of_day = lt.tm_hour * 3600 + lt.tm_min * 60 + lt.tm_sec
        # 12:00:00 - 12:10:00 (43200..43800)
        if 43200 <= sec_of_day < 43800:
            start = now - (sec_of_day - 43200)
            return f"{day_str}-noon", "午时兽潮 · 守护城镇天女", start, start + MAIDEN_EVENT_DURATION_SEC
        # 20:00:00 - 20:10:00 (72000..72600)
        if 72000 <= sec_of_day < 72600:
            start = now - (sec_of_day - 72000)
            return f"{day_str}-eve", "戌时兽潮 · 守护城镇天女", start, start + MAIDEN_EVENT_DURATION_SEC
        return None

    def _next_window_label(self, now: float) -> str:
        if self.phase in ("wave", "boss"):
            return "演武兽潮进行中" if self.is_drill else "兽潮来袭进行中"
        if self.phase == "reward":
            return "凯旋论功 · 拾取广场宝箱"
        lt = time.localtime(now)
        if lt.tm_hour < 12:
            return "今日 12:00 午时兽潮"
        if lt.tm_hour < 20:
            return "今日 20:00 戌时兽潮"
        return "明日 12:00 午时兽潮"

    def _init_session_locked(
        self,
        session_id: str,
        title: str,
        started_at: float,
        ends_at: float,
        is_drill: bool,
        now: float,
    ) -> None:
        self.session_id = session_id
        self.title = title
        self.is_drill = is_drill
        self.started_at = started_at
        self.ends_at = ends_at
        self.reward_ends_at = 0.0
        self.last_bot_sim_at = now
        self.phase = "wave"
        self.players = {}
        self.boss_gate = None
        self.boss_hp = MAIDEN_BOSS_MAX_HP
        self.boss_max_hp = MAIDEN_BOSS_MAX_HP
        self.boss_defeated = False
        self.roll_winners = []
        self.ground_chests = []

        # Spawn 18..26 named cultivator bots distributed across the 4 gates
        bot_count = random.randint(18, 26)
        chosen = random.sample(MAIDEN_BOT_NAMES, k=min(bot_count, len(MAIDEN_BOT_NAMES)))
        gate_ids = [g["id"] for g in MAIDEN_GATES]
        self.bots = []
        for idx, nm in enumerate(chosen):
            self.bots.append({
                "id": f"bot_{idx}",
                "name": nm,
                "gate": gate_ids[idx % len(gate_ids)],
                "dps": random.uniform(18.0, 48.0),
                "dmg": 0,
            })

    def _spawn_boss_locked(self, now: float, gate: str | None = None) -> None:
        if self.phase != "wave":
            return
        self.phase = "boss"
        self.boss_gate = gate if gate in MAIDEN_GATE_MAP else random.choice(list(MAIDEN_GATE_MAP.keys()))
        self.boss_hp = self.boss_max_hp
        self.boss_defeated = False
        self.last_bot_sim_at = now
        # Rally ~40% of bots toward the boss gate so gate defender counts shift dynamically
        for b in self.bots:
            if random.random() < 0.40:
                b["gate"] = self.boss_gate

    def _compute_leaderboard_locked(self, self_pid: str | None = None) -> list[dict]:
        entries: list[dict] = []
        for pid, p in self.players.items():
            d = int(p.get("dmg", 0))
            if d > 0:
                entries.append({
                    "id": pid,
                    "name": str(p.get("name") or "剑修"),
                    "dmg": d,
                    "is_self": (pid == self_pid),
                    "is_bot": False,
                })
        for b in self.bots:
            d = int(b.get("dmg", 0))
            if d > 0:
                entries.append({
                    "id": b["id"],
                    "name": b["name"],
                    "dmg": d,
                    "is_self": False,
                    "is_bot": True,
                })
        entries.sort(key=lambda x: x["dmg"], reverse=True)
        top10 = entries[:10]
        total_top = sum(x["dmg"] for x in top10)
        for e in top10:
            e["share_pct"] = round((e["dmg"] * 100.0 / total_top), 2) if total_top > 0 else 0.0
        return top10

    def _settle_boss_locked(self, now: float) -> None:
        if self.phase == "reward":
            return
        self.boss_defeated = self.boss_hp <= 0
        self.phase = "reward"
        self.reward_ends_at = max(self.ends_at, now + MAIDEN_REWARD_HOLD_SEC)
        self.ground_chests = [
            {"idx": i, "picked": False, "picker": None}
            for i in range(MAIDEN_GROUND_CHEST_COUNT)
        ]
        self.roll_winners = []
        top10 = self._compute_leaderboard_locked()
        total_top = sum(x["dmg"] for x in top10)
        if top10 and total_top > 0:
            weights = [max(1.0, float(x["dmg"])) for x in top10]
            roll_pool = list(MAIDEN_BOSS_ROLL_DROPS)
            # 15% 稀有触发：世界Boss额外投放 1 件稀世高阶生活工具（85% 天品 T4 / 15% 仙品 T5）入前十加权 Roll 池
            if random.random() < 0.15:
                rare_tid = random.choice(CAT.RARE_TOOLS_T5 if random.random() < 0.15 else CAT.RARE_TOOLS_T4)
                roll_pool.append((rare_tid, CAT.ITEMS[rare_tid]["name"]))
            for item_id, item_name in roll_pool:
                winner = random.choices(top10, weights=weights, k=1)[0]
                self.roll_winners.append({
                    "item_id": item_id,
                    "item_name": item_name,
                    "winner_id": winner["id"],
                    "winner_name": winner["name"],
                    "is_bot": bool(winner["is_bot"]),
                    "share_pct": winner["share_pct"],
                })

    def _sync_locked(self, now: float) -> None:
        # 1) Check scheduled 12:00 / 20:00 window if currently idle
        win = self._scheduled_window_for(now)
        if win is not None:
            sid, title, start, end = win
            if self.phase == "idle" or (not self.is_drill and self.session_id != sid):
                self._init_session_locked(sid, title, start, end, is_drill=False, now=now)

        # 2) Expire finished reward phase
        if self.phase == "reward":
            if now >= self.reward_ends_at:
                self.phase = "idle"
                self.is_drill = False
                self.boss_gate = None
            return

        if self.phase == "idle":
            return

        # 3) Check transition from wave -> boss in final 3 minutes
        rem = self.ends_at - now
        if self.phase == "wave" and rem <= MAIDEN_BOSS_FINAL_SEC:
            self._spawn_boss_locked(now)

        # 4) Simulate periodic bot damage during boss phase
        if self.phase == "boss":
            dt_bot = min(15.0, max(0.0, now - self.last_bot_sim_at))
            if dt_bot >= 1.0:
                self.last_bot_sim_at = now
                for b in self.bots:
                    if self.boss_hp <= 0:
                        break
                    mult = 1.25 if b["gate"] == self.boss_gate else 0.55
                    bdmg = max(5, int(round(b["dps"] * mult * dt_bot * random.uniform(0.85, 1.15))))
                    dealt = min(self.boss_hp, bdmg)
                    if dealt > 0:
                        b["dmg"] = int(b.get("dmg", 0)) + dealt
                        self.boss_hp = max(0, self.boss_hp - dealt)
            if self.boss_hp <= 0 or now >= self.ends_at:
                self._settle_boss_locked(now)
        elif now >= self.ends_at:
            self._spawn_boss_locked(now)
            self._settle_boss_locked(now)

    def is_player_defending(self, session_id: str, gate: str | None, now: float) -> bool:
        if not session_id or gate not in MAIDEN_GATE_MAP:
            return False
        with self._lock:
            self._sync_locked(now)
            return self.phase in ("wave", "boss") and self.session_id == session_id

    def start_drill(self, player_id: str, player_name: str, gate: str | None, now: float, force: bool = False) -> dict:
        with self._lock:
            self._sync_locked(now)
            if self.phase in ("idle", "reward") or force:
                sid = f"drill-{int(now)}-{secrets.token_hex(2)}"
                self._init_session_locked(
                    sid,
                    "演武兽潮 · 守护城镇天女",
                    now,
                    now + MAIDEN_EVENT_DURATION_SEC,
                    is_drill=True,
                    now=now,
                )
            g = gate if gate in MAIDEN_GATE_MAP else "east"
            p = self.players.setdefault(player_id, {
                "name": player_name,
                "gate": g,
                "dmg": 0,
                "contribution": 0,
                "base_claimed": False,
                "roll_delivered": False,
                "chests_picked": 0,
            })
            p["name"] = player_name
            p["gate"] = g
            return {"session_id": self.session_id, "title": self.title, "gate": g, "phase": self.phase}

    def join_gate(self, player_id: str, player_name: str, gate: str, now: float) -> dict:
        if gate not in MAIDEN_GATE_MAP:
            raise ValueError("无效城门方向，请选择东/南/西/北四门之一")
        with self._lock:
            self._sync_locked(now)
            if self.phase not in ("wave", "boss"):
                raise ValueError("当前暂无兽潮来袭，可点击「开启演武兽潮」立即体验！")
            p = self.players.setdefault(player_id, {
                "name": player_name,
                "gate": gate,
                "dmg": 0,
                "contribution": 0,
                "base_claimed": False,
                "roll_delivered": False,
                "chests_picked": 0,
            })
            p["name"] = player_name
            p["gate"] = gate
            return {"session_id": self.session_id, "gate": gate, "gate_name": MAIDEN_GATE_MAP[gate], "phase": self.phase}

    def summon_boss(self, now: float, gate: str | None = None) -> dict:
        with self._lock:
            self._sync_locked(now)
            if self.phase == "idle":
                raise ValueError("当前未开启兽潮，请先开启演武兽潮或等待午时/戌时兽潮")
            if self.phase == "reward":
                raise ValueError("本次兽潮妖尊已伏诛，请拾取广场黄金宝箱")
            if self.phase == "wave":
                self._spawn_boss_locked(now, gate=gate)
            return {
                "session_id": self.session_id,
                "boss_name": self.boss_name,
                "boss_gate": self.boss_gate,
                "boss_gate_name": MAIDEN_GATE_MAP.get(self.boss_gate or "east", "东·青龙门"),
                "boss_hp": self.boss_hp,
                "boss_max_hp": self.boss_max_hp,
            }

    def player_strike(self, player_id: str, player_name: str, base_dmg: int, now: float) -> dict:
        with self._lock:
            self._sync_locked(now)
            if self.phase not in ("wave", "boss"):
                raise ValueError("当前不在兽潮激战阶段")
            default_gate = self.boss_gate if (self.phase == "boss" and self.boss_gate) else "east"
            p = self.players.setdefault(player_id, {
                "name": player_name,
                "gate": default_gate,
                "dmg": 0,
                "contribution": 0,
                "base_claimed": False,
                "roll_delivered": False,
                "chests_picked": 0,
            })
            p["name"] = player_name
            if p.get("gate") not in MAIDEN_GATE_MAP:
                p["gate"] = default_gate

            dmg = max(120, int(base_dmg))
            boss_killed_now = False
            if self.phase == "boss":
                if p["gate"] == self.boss_gate:
                    dmg = int(round(dmg * 1.25))
                dealt = min(self.boss_hp, dmg)
                self.boss_hp = max(0, self.boss_hp - dealt)
                p["dmg"] = int(p.get("dmg", 0)) + dealt
                p["contribution"] = int(p.get("contribution", 0)) + max(10, dealt // 10)
                if self.boss_hp <= 0:
                    self._settle_boss_locked(now)
                    boss_killed_now = True
            else:
                p["contribution"] = int(p.get("contribution", 0)) + max(15, dmg // 8)
                dealt = dmg

            return {
                "session_id": self.session_id,
                "phase": self.phase,
                "gate": p["gate"],
                "dmg": dealt,
                "total_dmg": int(p.get("dmg", 0)),
                "contribution": int(p.get("contribution", 0)),
                "boss_killed_now": boss_killed_now,
                "boss_hp": self.boss_hp,
                "boss_max_hp": self.boss_max_hp,
            }

    def pop_pending_settlement(self, player_id: str, now: float) -> dict | None:
        """If event is in reward phase, return one-time base reward & roll items for this player."""
        with self._lock:
            self._sync_locked(now)
            if self.phase != "reward":
                return None
            p = self.players.get(player_id)
            if not p:
                return None
            out: dict = {"session_id": self.session_id, "grant_base": False, "roll_items": []}
            if int(p.get("dmg", 0)) > 0 and not p.get("base_claimed"):
                p["base_claimed"] = True
                out["grant_base"] = True
            if not p.get("roll_delivered"):
                p["roll_delivered"] = True
                for rw in self.roll_winners:
                    if rw.get("winner_id") == player_id:
                        out["roll_items"].append((rw["item_id"], rw["item_name"]))
            if not out["grant_base"] and not out["roll_items"]:
                return None
            return out

    def pickup_chest(self, player_id: str, player_name: str, chest_idx: int | None, now: float) -> dict:
        with self._lock:
            self._sync_locked(now)
            if self.phase != "reward":
                raise ValueError("当前尚未进入战后宝箱拾取阶段")
            p = self.players.setdefault(player_id, {
                "name": player_name,
                "gate": None,
                "dmg": 0,
                "contribution": 0,
                "base_claimed": False,
                "roll_delivered": False,
                "chests_picked": 0,
            })
            if int(p.get("chests_picked", 0)) >= MAIDEN_CHEST_MAX_PER_PLAYER:
                raise ValueError(f"本次兽潮每人限拾 {MAIDEN_CHEST_MAX_PER_PLAYER} 个广场黄金宝箱，您已达上限！")

            target = None
            if chest_idx is not None:
                if chest_idx < 0 or chest_idx >= len(self.ground_chests):
                    raise ValueError("无效宝箱编号")
                if self.ground_chests[chest_idx]["picked"]:
                    raise ValueError("该黄金宝箱已被道友捷足先登，请另选一个！")
                target = self.ground_chests[chest_idx]
            else:
                target = next((c for c in self.ground_chests if not c["picked"]), None)
                if target is None:
                    raise ValueError("广场黄金宝箱已全部被拾取完毕！")

            target["picked"] = True
            target["picker"] = player_name
            p["chests_picked"] = int(p.get("chests_picked", 0)) + 1
            avail = sum(1 for c in self.ground_chests if not c["picked"])
            return {
                "session_id": self.session_id,
                "chest_idx": target["idx"],
                "chests_picked": int(p["chests_picked"]),
                "chests_available": avail,
            }

    def snapshot_for(self, player_id: str, xx: dict, now: float) -> dict:
        with self._lock:
            self._sync_locked(now)
            p = self.players.get(player_id)
            player_gate = p.get("gate") if p else None
            # Count defenders per gate
            gate_counts = {g["id"]: 0 for g in MAIDEN_GATES}
            if self.phase != "idle":
                for b in self.bots:
                    if b["gate"] in gate_counts:
                        gate_counts[b["gate"]] += 1
                for pl in self.players.values():
                    pg = pl.get("gate")
                    if pg in gate_counts:
                        gate_counts[pg] += 1

            gates_view = [
                {
                    "id": g["id"],
                    "name": g["name"],
                    "defenders": gate_counts[g["id"]],
                    "is_boss_gate": (self.phase in ("boss", "reward") and self.boss_gate == g["id"]),
                    "is_player_gate": (player_gate == g["id"]),
                }
                for g in MAIDEN_GATES
            ]

            if self.phase in ("wave", "boss"):
                rem_sec = max(0, int(round(self.ends_at - now)))
            elif self.phase == "reward":
                rem_sec = max(0, int(round(self.reward_ends_at - now)))
            else:
                rem_sec = 0

            lb_raw = self._compute_leaderboard_locked(self_pid=player_id) if self.phase in ("boss", "reward") else []
            leaderboard = [
                {
                    "name": e["name"],
                    "dmg": e["dmg"],
                    "share_pct": e["share_pct"],
                    "is_self": e["is_self"],
                    "is_bot": e["is_bot"],
                }
                for e in lb_raw
            ]
            roll_view = [
                {
                    "item_id": r["item_id"],
                    "item_name": r["item_name"],
                    "winner_name": r["winner_name"],
                    "is_self": (r.get("winner_id") == player_id),
                    "is_bot": r["is_bot"],
                    "share_pct": r["share_pct"],
                }
                for r in self.roll_winners
            ]

            m_st = xx.get("maiden") or {}
            last_drops = list(m_st.get("last_drops") or []) if m_st.get("session_id") == self.session_id else []
            double_exp = self.phase in ("wave", "boss") and (player_gate in MAIDEN_GATE_MAP)
            # 3-day rolling drill charge pool preview
            d_max = 3
            d_chg = int(m_st.get("drill_charges", d_max))
            d_ts = float(m_st.get("drill_last_regen", 0.0) or 0.0)
            if d_ts > 0.0 and d_chg < d_max:
                d_chg = min(d_max, d_chg + int(max(0.0, now - d_ts) // 86400.0))

            return {
                "active": self.phase != "idle",
                "phase": self.phase,
                "session_id": self.session_id,
                "title": self.title,
                "remaining_sec": rem_sec,
                "next_window_label": self._next_window_label(now),
                "gates": gates_view,
                "player_gate": player_gate,
                "double_exp_active": double_exp,
                "drill_charges": max(0, min(d_max, d_chg)),
                "drill_charges_max": d_max,
                "boss": {
                    "name": self.boss_name,
                    "gate": self.boss_gate,
                    "gate_name": MAIDEN_GATE_MAP.get(self.boss_gate, "") if self.boss_gate else "",
                    "hp": self.boss_hp if self.phase in ("boss", "reward") else self.boss_max_hp,
                    "max_hp": self.boss_max_hp,
                    "defeated": self.boss_defeated,
                },
                "leaderboard": leaderboard,
                "roll_winners": roll_view,
                "base_claimed": bool(p.get("base_claimed", False)) if p else False,
                "chests_available": sum(1 for c in self.ground_chests if not c["picked"]) if self.phase == "reward" else 0,
                "chests_picked": int(p.get("chests_picked", 0)) if p else 0,
                "chests_max": MAIDEN_CHEST_MAX_PER_PLAYER,
                "ground_chests": [dict(c) for c in self.ground_chests] if self.phase == "reward" else [],
                "last_drops": last_drops[-10:],
            }


_MAIDEN_MGR = _MaidenEventManager()


def _maiden_player_id(engine: object, st: dict) -> str:
    return str(getattr(engine, "account_id", "") or st.get("account_id") or st.get("name") or "player")


def _is_player_defending_maiden(st: dict, now: float | None = None) -> bool:
    xx = st.get("xx")
    if not isinstance(xx, dict):
        return False
    m = xx.get("maiden")
    if not isinstance(m, dict):
        return False
    ts = time.time() if now is None else float(now)
    return _MAIDEN_MGR.is_player_defending(str(m.get("session_id") or ""), m.get("gate"), ts)


def _record_maiden_drop(xx: dict, session_id: str, label: str) -> None:
    m = xx.setdefault("maiden", {"session_id": "", "gate": None, "last_auto_tick": 0.0, "last_drops": []})
    if m.get("session_id") != session_id:
        m["session_id"] = session_id
        m["last_drops"] = []
    drops = m.setdefault("last_drops", [])
    drops.append(label)
    if len(drops) > 12:
        del drops[:-12]


def _deliver_maiden_settlement(engine: object, st: dict, xx: dict, now: float) -> None:
    pid = _maiden_player_id(engine, st)
    pending = _MAIDEN_MGR.pop_pending_settlement(pid, now)
    if not pending:
        return
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    sid = pending["session_id"]
    if pending["grant_base"]:
        st["gold"] = int(st.get("gold", 0)) + 2000
        add_item(xx, r_stage, "chest_wood", 1, quality="common")
        ess_picks = random.choices(MAIDEN_ESSENCES, k=2)
        ess_names = []
        for eid in ess_picks:
            add_item(xx, r_stage, eid, 1, quality="common")
            ess_names.append(CAT.ITEMS[eid]["name"])
        _record_maiden_drop(xx, sid, f"保底赏赐：灵金+2000、蒙尘木匣×1、{'、'.join(ess_names)}")
        engine._log(f"🏆 守护城镇天女保底赏赐到账：灵金+2000、蒙尘木匣×1、{'、'.join(ess_names)}！")
    for iid, nm in pending["roll_items"]:
        it_spec = CAT.ITEMS.get(iid) or {}
        if it_spec.get("cat") == "tool" and int(it_spec.get("tier", 1)) >= 5:
            q_drop = "legendary"
        elif it_spec.get("cat") == "tool" and int(it_spec.get("tier", 1)) >= 4:
            q_drop = "epic"
        else:
            q_drop = "rare"
        add_item(xx, r_stage, iid, 1, quality=q_drop)
        _record_maiden_drop(xx, sid, f"前十Roll中大奖：{nm}×1")
        engine._log(f"🎉 天降鸿运！你在【蚀天妖尊】前十伤害Roll点中斩获珍宝「{nm}」×1！")


def _execute_maiden_strike_core(engine: object, st: dict, xx: dict, stats: dict, now: float, log_it: bool = True) -> dict:
    pid = _maiden_player_id(engine, st)
    pname = str(st.get("name") or "剑修")
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    avg_atk = (float(stats.get("dc_min", 10)) + float(stats.get("dc_max", 14))) * 0.5
    base_dmg = max(120, int(round(avg_atk * (4.5 + r_stage * 1.6) * random.uniform(0.90, 1.15))))
    res = _MAIDEN_MGR.player_strike(pid, pname, base_dmg, now)
    m = xx.setdefault("maiden", {"session_id": "", "gate": None, "last_auto_tick": 0.0, "last_drops": []})
    if m.get("session_id") != res["session_id"]:
        m["session_id"] = res["session_id"]
        m["last_drops"] = []
    m["gate"] = res["gate"]

    # Small gold per wave/strike
    gold_gain = random.randint(25, 60) + r_stage * 15
    st["gold"] = int(st.get("gold", 0)) + gold_gain
    res["gold_gain"] = gold_gain
    res["rare_drop"] = None

    # ~12% chance per wave/strike for rare 天材地宝
    if random.random() < 0.12:
        iid, nm = random.choice(MAIDEN_RARE_WAVE_DROPS)
        add_item(xx, r_stage, iid, 1, quality="rare")
        res["rare_drop"] = {"item_id": iid, "name": nm}
        _record_maiden_drop(xx, res["session_id"], f"天材地宝：{nm}×1")
        if log_it:
            engine._log(f"✨ 击退兽潮奇遇！获得天材地宝「{nm}」×1！")

    if res.get("boss_killed_now"):
        _deliver_maiden_settlement(engine, st, xx, now)
        if log_it:
            engine._log("⚔️ 蚀天妖尊已伏诛！广场散落 12 个黄金宝箱，快去拾取（限 3 个）！")
    return res


def _maiden_auto_tick_and_settle(engine: object, st: dict, xx: dict, stats: dict, now: float) -> None:
    _deliver_maiden_settlement(engine, st, xx, now)
    if not _is_player_defending_maiden(st, now):
        return
    m = xx.setdefault("maiden", {"session_id": "", "gate": None, "last_auto_tick": 0.0, "last_drops": []})
    if now - float(m.get("last_auto_tick", 0.0)) >= 5.0:
        m["last_auto_tick"] = now
        try:
            _execute_maiden_strike_core(engine, st, xx, stats, now, log_it=True)
        except ValueError:
            pass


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
            "label": "静室吐纳",
            "progress": 0.0,
            "cycle_sec": 3.0,
            "remaining_count": 0,
            "remaining_sec": 0.0,
            "orig_duration_sec": 0.0,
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
            "cult_pill_quota": 15.0,
            "cult_pill_used_today": 0.0,
            "cult_pill_max": 45.0,
            "cap_notified_layer": "",
        },
        "food_buffs": {
            "combat_xp_pct": 0,
            "combat_xp_until": 0.0,
            "cult_exp_pct": 0,
            "cult_exp_until": 0.0,
        },
        "commissions": {
            "day": date.today().isoformat(),
            "progress": {"gather": 0, "craft": 0, "hunt": 0, "meditate": 0},
            "claimed": [],
            "chests_claimed": [],
            "activity": 0,
            "merit": 0,
            "wh_extra_slots": 0,
        },
        "codex": {
            "items": ["pill_hp_t1", "pill_mp_t1", "pill_break_t0"],
            "mobs": [],
            "spells": [],
        },
        "offline_mode": "wander",
        "craft_quality_pref": "low",
        "craft_item_qual_prefs": {},
        "allow_consume_locked": False,
        "soul_worker": {
            "mode": "idle",
            "target_id": "",
            "label": "归鞘静候",
            "progress": 0.0,
            "cycle_sec": 6.0,
            "total_done": 0,
            "quest_stage": 0,  # 0..3; 3 => 唯一本命剑魂正式觉醒
        },
        "spell_cooldowns": {},
        "gcd_until": 0.0,
        "life_skills": life_skills,
        "tools": {"mine": None, "wood": None, "herb": None, "fish": None, "treasure": None},
        "tools_qual": {"mine": "common", "wood": "common", "herb": "common", "fish": "common", "treasure": "common"},
        "wardrobe": {"owned": list(CAT.WARDROBE_DEFAULTS), "equipped": "bamboo", "dyes": {}},
        "inventory": starter_inv,
        "warehouse": {},
        "locks": {"warehouse": [], "bag": []},
        "sword_elements": {
            "chosen": False,
            "primary": None,
            "secondary": None,
            "resets_used": 0,
            "levels": el_levels,
            "active_slots": [None, None, None, None, None, None],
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
        "bagua": {
            "nodes": {"taiji_core": 1},
            "polarity": None,
            "xiang": None,
        },
        "coop_raids": {
            "daily_day": "",
            "daily_used": 0,
            "daily_max": 3,
            "squad_roles": ["tank", "healer", "buffer", "aoe"],
            "last_report": None,
            "clears": {},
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
            "ai": {
                "hp_pct": 65,
                "mp_pct": 30,
                "dan_poison_guard": True,
                "spell_mode": "auto",
                "auto_ult": True,
                "preset": "balanced",
            },
            "talisman_buff": None,
        },
        "maiden": {
            "session_id": "",
            "gate": None,
            "last_auto_tick": 0.0,
            "last_drops": [],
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
        "workshops": {"alchemy": 0, "forge": 0, "talisman": 0, "cook": 0},
        "xianyu": 0,
        "monthly_card_until": 0.0,
        "monthly_claim_day": "",
        "mall_bought_account": {},
        "mall_bought_week": {},
        "mall_week_key": time.strftime("%Y-W%W"),
        "recharge_first_used": [],
        "redeemed_codes": [],
        "wh_extra_slots": 0,
        "bag_extra_slots": 0,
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
        for mob_id in (st.get("codex_mobs") or []):
            _record_codex_mob(xx, str(mob_id))
        xx["spell_cooldowns"] = xx["sword_elements"]["cooldowns"]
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
    for nest in ("schedule", "cult", "food_buffs", "commissions", "codex", "tools", "tools_qual", "workshops", "wardrobe", "locks", "sword_elements", "bagua", "coop_raids", "soul_worker", "combat", "maiden", "guide8"):
        sub_b = base[nest]
        sub_x = xx.setdefault(nest, {})
        for nk, nv in sub_b.items():
            if nk not in sub_x:
                sub_x[nk] = nv
    _refresh_daily_coop_raids(xx)
    bg_nodes = xx["bagua"].setdefault("nodes", {})
    if not isinstance(bg_nodes, dict):
        bg_nodes = {}
        xx["bagua"]["nodes"] = bg_nodes
    if int(bg_nodes.get("taiji_core", 0)) < 1:
        bg_nodes["taiji_core"] = 1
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
    ai_cfg = xx["combat"].setdefault("ai", {})
    if not isinstance(ai_cfg, dict):
        ai_cfg = {}
        xx["combat"]["ai"] = ai_cfg
    for ak, av in base["combat"]["ai"].items():
        ai_cfg.setdefault(ak, av)
    if int(ai_cfg.get("hp_pct", 65)) not in COMBAT_AI_VALID_HP_PCT:
        ai_cfg["hp_pct"] = 65
    if int(ai_cfg.get("mp_pct", 30)) not in COMBAT_AI_VALID_MP_PCT:
        ai_cfg["mp_pct"] = 30
    ai_cfg["dan_poison_guard"] = bool(ai_cfg.get("dan_poison_guard", True))
    if str(ai_cfg.get("spell_mode") or "auto") not in COMBAT_AI_VALID_SPELL_MODES:
        ai_cfg["spell_mode"] = "auto"
    ai_cfg["auto_ult"] = bool(ai_cfg.get("auto_ult", True))
    if str(ai_cfg.get("preset") or "balanced") not in COMBAT_AI_PRESETS:
        ai_cfg["preset"] = "balanced"
    # Commissions day refresh & offline_mode validation
    comm = _refresh_daily_commissions(xx)
    _refresh_mall_week(xx)
    xx["xianyu"] = max(0, int(xx.get("xianyu", 0)))
    # sw156: One-time migration of legacy lingfu (灵元/灵符) & merit (剑功) into strict 2-currency (灵金 + 仙玉)
    legacy_lf = max(0, int(st.get("lingfu", 0) or 0))
    if legacy_lf > 0:
        st["gold"] = int(st.get("gold", 0)) + legacy_lf * 25
        xx["xianyu"] = int(xx.get("xianyu", 0)) + max(1, legacy_lf // 5)
        st["lingfu"] = 0
    legacy_merit = max(0, int(comm.get("merit", 0) or 0))
    if legacy_merit > 0:
        st["gold"] = int(st.get("gold", 0)) + legacy_merit * 25
        comm["merit"] = 0
    xx["monthly_card_until"] = max(0.0, float(xx.get("monthly_card_until", 0.0)))
    xx["monthly_claim_day"] = str(xx.get("monthly_claim_day") or "")
    if not isinstance(xx.get("mall_bought_account"), dict):
        xx["mall_bought_account"] = {}
    if not isinstance(xx.get("recharge_first_used"), list):
        xx["recharge_first_used"] = []
    if not isinstance(xx.get("redeemed_codes"), list):
        xx["redeemed_codes"] = []
    xx["wh_extra_slots"] = max(0, int(xx.get("wh_extra_slots", 0)))
    xx["bag_extra_slots"] = max(0, int(xx.get("bag_extra_slots", 0)))
    if str(xx.get("offline_mode") or "") not in ("wander", "meditate", "rest"):
        xx["offline_mode"] = "wander"
    xx["craft_quality_pref"] = _normalize_craft_pref(xx.get("craft_quality_pref"))
    if not isinstance(xx.get("craft_item_qual_prefs"), dict):
        xx["craft_item_qual_prefs"] = {}
    xx["allow_consume_locked"] = bool(xx.get("allow_consume_locked", False))
    # Keep top-level spell_cooldowns / gcd_until synced with sword_elements
    se_cds = xx["sword_elements"].setdefault("cooldowns", {})
    top_cds = xx.get("spell_cooldowns")
    if isinstance(top_cds, dict) and top_cds is not se_cds:
        for k, v in top_cds.items():
            if float(v) > float(se_cds.get(k, 0.0)):
                se_cds[k] = float(v)
    xx["spell_cooldowns"] = se_cds
    gcd_val = max(float(xx["sword_elements"].get("gcd_until", 0.0)), float(xx.get("gcd_until", 0.0)))
    xx["sword_elements"]["gcd_until"] = gcd_val
    xx["gcd_until"] = gcd_val
    # Hydrate codex from existing inventory, warehouse, unlocked spells & legacy codex_mobs
    for b in (xx.get("inventory") or {}, xx.get("warehouse") or {}):
        for k, q in b.items():
            if int(q) > 0:
                iid, _ = _parse_ikey(k)
                _record_codex_item(xx, iid)
    if xx["sword_elements"].get("chosen"):
        for sid, rk in (xx["sword_elements"].get("unlocked_spells") or {}).items():
            if int(rk) > 0:
                sp_el = (CAT.SWORD_SPELL_MAP.get(str(sid)) or {}).get("element")
                if sp_el in (xx["sword_elements"].get("primary"), xx["sword_elements"].get("secondary")):
                    _record_codex_spell(xx, str(sid))
    for mob_id in (st.get("codex_mobs") or []):
        _record_codex_mob(xx, str(mob_id))
    # Ensure active_slots length matches current realm unlock; keep empty until meridians are awakened
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    sub_l = max(1, int(st.get("sub_layer", 1)))
    want_slots = max_spell_slots_for(r_stage, sub_l)
    if not xx["sword_elements"].get("chosen"):
        xx["sword_elements"]["active_slots"] = [None] * want_slots
    else:
        slots = list(xx["sword_elements"].get("active_slots") or [])
        while len(slots) < want_slots:
            slots.append(None)
        xx["sword_elements"]["active_slots"] = slots[:want_slots]
    xx["version"] = CAT.XX_VERSION
    return xx


# ---------------------------------------------------------------------------
# 3. Unified Cultivation Formula (行中修) & Daily Quota Refill
# ---------------------------------------------------------------------------

def _refill_daily_quota(xx: dict, realm_stage: int = 0) -> None:
    cult = xx["cult"]
    r_stg = max(0, min(9, int(realm_stage)))
    # sw220: daily cultivation pill quota (15/day at 炼体 -> 24/day at 金丹 -> 42/day at 渡劫; +15/day with active Monthly Card; 3-day cap)
    mc_bonus = 15.0 if _is_monthly_card_active(xx) else 0.0
    daily_add = 15.0 + r_stg * 3.0 + mc_bonus
    max_q = daily_add * 3.0
    cult["cult_pill_max"] = max_q
    today = time.strftime("%Y-%m-%d")
    prev = str(cult.get("daily_day") or "")
    if prev != today:
        try:
            t_prev = time.mktime(time.strptime(prev, "%Y-%m-%d")) if prev else time.time() - 86400
            t_now = time.mktime(time.strptime(today, "%Y-%m-%d"))
            days = max(1, min(3, int(round((t_now - t_prev) / 86400.0))))
        except Exception:
            days = 1
        cult["cult_pill_quota"] = min(max_q, float(cult.get("cult_pill_quota", daily_add)) + daily_add * days)
        cult["cult_pill_used_today"] = 0.0
        cult["daily_day"] = today
    else:
        cult["cult_pill_quota"] = min(max_q, max(0.0, float(cult.get("cult_pill_quota", daily_add))))


def calc_area_hunt_exp_mult(st: dict, area_id: str, now: float | None = None) -> float:
    """Compute realistic per-area hunt EXP/hr multiplier:
    - Stage/sub-layer difficulty factor
    - Elite zone bonus (+15%)
    - Element counter affinity (+8% if player counters beast, -6% if countered)
    - Deterministic area 灵脉 variance (0.93..1.12) + live ±4% 灵脉潮汐 wave
    """
    area = BC.AREAS.get(area_id) or BC.AREAS["0:稻草人"]
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    area_stage = int(area.get("req_stage", 0))
    area_sub = max(1, int(area.get("req_sub_layer", 1)))

    stage_diff_mult = 1.0 + max(-0.12, min(0.35, (area_stage - r_stage) * 0.14 + (area_sub - 1) * 0.025))
    elite_mult = 1.15 if bool(area.get("elite", False)) else 1.0

    xx = ensure_xx_state(st)
    primary = xx["sword_elements"].get("primary")
    beast_el = area_beast_element(area_id)
    if primary and CAT.ELEMENT_CTR.get(primary) == beast_el:
        el_aff_mult = 1.08
    elif primary and CAT.ELEMENT_CTR.get(beast_el) == primary:
        el_aff_mult = 0.94
    else:
        el_aff_mult = 1.0

    h_val = int.from_bytes(hashlib.md5(str(area_id).encode("utf-8")).digest()[:4], "big")
    vein_base = 0.93 + ((h_val % 10000) / 10000.0) * 0.19
    hash_seed = (h_val % 6283) / 1000.0
    ts = time.time() if now is None else float(now)
    tide_wave = 1.0 + math.sin(ts / 180.0 + hash_seed) * 0.04

    return stage_diff_mult * elite_mult * el_aff_mult * vein_base * tide_wave


def calc_cult_exp_per_hr(
    st: dict,
    mode: str | None = None,
    area_id: str | None = None,
    now: float | None = None,
) -> tuple[float, float]:
    """Return (exp_per_hr, activity_factor) using exact blueprint formula:
    12 * stage_mult * spirit_loc_mult * art_tier_mult * meridian_mult * (1 + art_prof_bonus) * activity_factor
    When mode=='hunt' and area_id is given, applies per-area 灵脉/精英/五行/境界 difficulty variance.
    During active 「守护城镇天女」 defense, multiplies cultivation EXP by 2.0x.
    """
    xx = ensure_xx_state(st)
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    stage_mult = float(CAT.REALM_BREAK_TABLE[r_stage]["stage_mult"])

    # Spirit location multiplier (dongfu level / spirit veins)
    df = st.get("dongfu") or {}
    df_lv = max(1, int(df.get("level", 1)))
    spirit_loc_mult = 1.0 + min(0.50, (df_lv - 1) * 0.05)

    # Cultivation art tier & proficiency bonus (clamped to current realm max_art_lv so old glitches can't bypass cap)
    cult = xx["cult"]
    art_tier_mult = max(1.0, float(cult.get("art_tier_mult", 1.0)))
    art_lv_raw = max(1, int(cult.get("art_lv", 1)))
    art_lv_eff = min(art_lv_raw, calc_cult_art_max_lv(r_stage))
    art_prof_bonus = calc_cult_art_bonus_pct(art_lv_eff) / 100.0

    # Meridian resonance multiplier (primary 1.25x * secondary 1.10x; forge_lv now amplifies Bagua wheel uniformly)
    se = xx["sword_elements"]
    meridian_mult = 1.0
    if se.get("primary"):
        meridian_mult *= 1.25
    if se.get("secondary"):
        meridian_mult *= 1.10

    cur_mode = str(mode or xx["schedule"].get("mode") or "meditate")
    act_factor = float(CAT.ACTIVITY_FACTORS.get(cur_mode, 1.0))

    # Active LingShan food cultivation buff (青草养气汤等) & Bagua cult_pct bonus
    ts = time.time() if now is None else float(now)
    fb = xx.get("food_buffs") or {}
    food_cult_mult = 1.0
    if float(fb.get("cult_exp_until", 0.0)) > ts and int(fb.get("cult_exp_pct", 0)) > 0:
        food_cult_mult += int(fb["cult_exp_pct"]) / 100.0
    bg_bon = _calc_bagua_bonuses(xx, forge_lv=int((st.get("flying_sword") or {}).get("forge_lv", 0)))
    bagua_cult_mult = 1.0 + (float(bg_bon.get("cult_pct", 0.0)) / 100.0)
    sect_bon = _SR.get_sect_bonuses(st)
    sect_cult_mult = 1.0 + (float(sect_bon.get("cult_exp_pct", 0.0)) / 100.0)
    xx["_sect_life_speed_pct"] = float(sect_bon.get("life_speed_pct", 0.0))
    xx["_sect_alch_rate_pct"] = float(sect_bon.get("alch_rate_pct", 0.0))
    xx["_sect_alch_double_pct"] = float(sect_bon.get("alch_double_pct", 0.0))
    panel_exp_eff = min(70.0, max(0.0, float(xx.get("_panel_exp_bonus_pct", 0.0)) * 0.50))
    panel_exp_mult = 1.0 + (panel_exp_eff / 100.0)

    exp_hr = 36.0 * stage_mult * spirit_loc_mult * art_tier_mult * meridian_mult * (1.0 + art_prof_bonus) * act_factor * food_cult_mult * bagua_cult_mult * sect_cult_mult * panel_exp_mult
    if cur_mode == "hunt" and area_id:
        exp_hr *= calc_area_hunt_exp_mult(st, area_id, now=ts)
    if _is_player_defending_maiden(st, now=ts):
        exp_hr *= 2.0
    return round(exp_hr, 2), act_factor


def consume_online_combat_exp(
    st: dict,
    area_id: str,
    kills_count: int = 1,
    bonus_mult: float = 1.0,
    now: float | None = None,
) -> int:
    """Unified slow-burn online combat EXP (sw184): replaces broken 100x legacy area['exp']*kills.
    Anchored directly to calc_cult_exp_per_hr(st, mode='hunt') * 1.35 via a 30s rolling token bucket,
    so active online combat is ~1.35x~1.55x passive hunting (rewarding but never 100x faster!).
    """
    xx = ensure_xx_state(st)
    cult = xx["cult"]
    ts = time.time() if now is None else float(now)
    hunt_hr, _ = calc_cult_exp_per_hr(st, mode="hunt", area_id=area_id, now=ts)
    rate_per_sec = max(0.01, (hunt_hr * 1.35) / 3600.0)
    last_ts = float(cult.get("combat_exp_ts", 0.0) or 0.0)
    if last_ts <= 0.0 or ts < last_ts:
        dt = 6.0
    else:
        dt = min(30.0, ts - last_ts)
    cult["combat_exp_ts"] = ts
    cap = rate_per_sec * 30.0
    bucket = min(cap, max(0.0, float(cult.get("combat_exp_bucket", rate_per_sec * 6.0) or 0.0)) + dt * rate_per_sec)
    k = max(1, min(6, int(kills_count or 1)))
    b_m = max(0.6, min(1.35, float(bonus_mult or 1.0)))
    want = min(bucket, rate_per_sec * (5.5 * k) * b_m)
    bucket = max(0.0, bucket - want)
    cult["combat_exp_bucket"] = round(bucket, 4)
    cult["combat_exp_frac"] = float(cult.get("combat_exp_frac", 0.0) or 0.0) + want
    whole = int(cult["combat_exp_frac"])
    if whole <= 0:
        return 0
    cult["combat_exp_frac"] -= whole
    return whole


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


def calc_cult_pill_realm_decay(pill_tier: int, r_stage: int) -> tuple[float, int, str]:
    """Return (decay_mult, over_stages, fit_realm_name) when high-realm cultivators consume lower-tier EXP pills.
    Supports full T1~T7 pills across all 10 realms (sw184).
    Cross-realm penalty: +1 realm -> 50%, +2 realms -> 25%, >=+3 realms -> 10%.
    """
    t = max(1, min(7, int(pill_tier)))
    fit_stage_map = {1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 6, 7: 9}
    fit_name_map = {1: "炼体境", 2: "炼气境", 3: "筑基境", 4: "金丹境", 5: "元婴境", 6: "化神/炼虚境", 7: "合体以上"}
    fit_stage = fit_stage_map[t]
    fit_name = fit_name_map[t]
    over = max(0, int(r_stage) - fit_stage)
    if over <= 0:
        return 1.0, 0, fit_name
    if over == 1:
        return 0.50, 1, fit_name
    if over == 2:
        return 0.25, 2, fit_name
    return 0.10, over, fit_name


def calc_overflow_exp_rate(cur_exp: float, layer_need: int) -> float:
    """Return current EXP acquisition multiplier based on overflow ratio vs layer_need:
    <150% -> 1.00 | 150%~300% -> 0.50 | 300%~1000% -> 0.20 | >=1000% -> 0.10.
    """
    need = max(1.0, float(layer_need))
    ratio = float(cur_exp) / need
    if ratio < 1.5:
        return 1.0
    if ratio < 3.0:
        return 0.50
    if ratio < 10.0:
        return 0.20
    return 0.10


def apply_overflow_exp_gain(prev_exp: int, raw_gain: float, layer_need: int, frac_acc: float = 0.0) -> tuple[int, float]:
    """Piecewise-exact EXP gain with soft-cap overflow decay (100% -> 50% -> 20% -> 10%, no hard wall)."""
    rem = max(0.0, float(raw_gain))
    if rem <= 0.0:
        return int(prev_exp), float(frac_acc)
    need = max(1.0, float(layer_need))
    cur = float(max(0, int(prev_exp))) + max(0.0, float(frac_acc))
    for cap_mult, rate in ((1.5, 1.0), (3.0, 0.50), (10.0, 0.20)):
        if rem <= 1e-9:
            break
        cap_v = cap_mult * need
        if cur < cap_v:
            room = cap_v - cur
            raw_needed = room / rate
            use_raw = min(rem, raw_needed)
            cur += use_raw * rate
            rem -= use_raw
    if rem > 1e-9:
        cur += rem * 0.10
    nxt_int = int(cur)
    nxt_frac = cur - nxt_int
    return nxt_int, nxt_frac


def _add_raw_exp_with_manual_cap(engine: object, st: dict, amount: int) -> int:
    gain = max(0, int(amount))
    if gain <= 0:
        return 0
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    max_l = int(CAT.REALM_BREAK_TABLE[r_stage]["layers"])
    sub = max(1, min(max_l, int(st.get("sub_layer", 1))))
    layer_need = CAT.get_layer_exp(r_stage, sub)

    xx = ensure_xx_state(st)
    prev = int(st.get("exp", 0))
    frac = float(xx["cult"].get("overflow_frac", 0.0))
    nxt, new_frac = apply_overflow_exp_gain(prev, float(gain), layer_need, frac_acc=frac)
    st["exp"] = nxt
    xx["cult"]["overflow_frac"] = round(new_frac, 6)
    st["level"] = BC.cumulative_level(r_stage, sub)

    layer_tag = f"{r_stage}:{sub}"
    if prev < layer_need <= nxt and xx["cult"].get("cap_notified_layer") != layer_tag:
        xx["cult"]["cap_notified_layer"] = layer_tag
        if sub < max_l:
            pill_id = CAT.REALM_BREAK_TABLE[r_stage]["break_pill"]
            pill_name = CAT.ITEMS[pill_id]["name"]
            engine._log(f"✨ 当前层修为已圆满！请在【修行】服用「{pill_name}」手动晋阶（150%内正常获取，超出后修为将逐级衰减）")
        else:
            engine._log("⚡ 当前大境已圆满！请备妥破境丹前往升仙台渡劫破境（150%内正常获取，超出后修为将逐级衰减）")
    return nxt - prev


# ---------------------------------------------------------------------------
# 4. Schedule Helpers (Label, Cycle Speed, Queue Pop & Shelf)
# ---------------------------------------------------------------------------

def _schedule_label(mode: str, target_id: str) -> str:
    if mode == "meditate":
        return "闲游待命"
    if mode == "gather":
        node = CAT.GATHER_NODE_MAP.get(target_id)
        if node:
            it_name = CAT.ITEMS[node["item_id"]]["name"]
            return f"洞府采掘·{it_name}"
        return "洞府采掘"
    if mode == "craft":
        rec = CAT.CRAFT_RECIPE_MAP.get(target_id)
        if rec:
            st_map = {
                "smelt": "剑炉锻器",
                "alchemy": "丹炉炼药",
                "forge": "剑炉锻器",
                "talisman": "符案画符",
                "cook": "剑厨灵膳",
            }
            st_lbl = st_map.get(rec["station"], "剑炉锻器")
            short_nm = (
                rec["name"]
                .replace("炼制", "")
                .replace("熔炼", "")
                .replace("锻造", "")
                .replace("烹制", "")
            )
            return f"{st_lbl}·{short_nm}"
        return "剑炉锻器"
    if mode == "hunt":
        area = BC.AREAS.get(target_id)
        if area:
            return f"出城斩妖·{area['map']}"
        return "出城斩妖"
    return "静室吐纳"


def calc_gather_cycle_sec(xx: dict, node: dict) -> float:
    sk = node["skill"]
    lv = int((xx["life_skills"].get(sk) or {}).get("lv", 1))
    req_lv = int(node.get("req_lv", 1))
    tool_bonus, _, _ = _equipped_tool_bonuses(xx, sk)
    codex_bonus = calc_codex_bonuses(xx)["gather_speed_pct"] / 100.0
    sect_spd = max(0.0, float(xx.get("_sect_life_speed_pct", 0.0))) / 100.0
    speed_mult = 1.0 + 0.004 * max(0, lv - req_lv) + tool_bonus + codex_bonus + sect_spd
    return round(max(2.6, float(node["cycle_sec"]) / speed_mult), 2)


def calc_craft_cycle_sec(xx: dict, recipe: dict) -> float:
    sk = recipe["skill"]
    lv = int((xx["life_skills"].get(sk) or {}).get("lv", 1))
    req_lv = int(recipe.get("req_lv", 1))
    ws_spd, _, _, _ = _workshop_bonuses(xx, str(recipe.get("station") or sk))
    sect_spd = max(0.0, float(xx.get("_sect_life_speed_pct", 0.0))) / 100.0
    speed_mult = 1.0 + 0.004 * max(0, lv - req_lv) + ws_spd + sect_spd
    return round(max(3.5, float(recipe["cycle_sec"]) / speed_mult), 2)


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


def _find_matching_ingredients(xx: dict, recipe: dict, pref: str | None = None) -> dict[str, int] | None:
    """Return usable ingredient dict across inventory + warehouse respecting per-item quality pref & lock protection."""
    candidates = [recipe["ingredients"]] + list(recipe.get("alt_ingredients") or [])
    for cand in candidates:
        ok = True
        for iid, req_qty in cand.items():
            eff_p = _effective_item_craft_pref(xx, iid, pref)
            exact_q = eff_p if eff_p in CAT.QUALITIES else None
            if count_item(xx, iid, quality=exact_q, include_warehouse=True, respect_locks=True) < int(req_qty):
                ok = False
                break
        if ok:
            return cand
    return None


def _sync_legacy_mode_flags(st: dict, mode: str, target_id: str, clear_special: bool = True) -> None:
    if mode == "hunt":
        if target_id and target_id in BC.AREAS:
            area_spec = BC.AREAS[target_id]
            st["area"] = target_id
            st["mob_hp"] = int(area_spec["hp"])
            st["world_map"] = str(
                area_spec.get("world_map")
                or ("fishing_village" if int(area_spec.get("req_stage", 0)) <= 1 else "qingyun_world")
            )
        st["hunting"] = True
        st["meditating"] = False
        st["resting"] = False
    else:
        st["hunting"] = False
        st["meditating"] = (mode == "meditate")
        # 严格战线隔离：仅在玩家主动切换至静修/采掘/炼制时清理残留的妖王或通天塔实例，后台队列自动流转严禁强踢实战！
        if clear_special:
            if st.get("boss_battle"):
                st["boss_battle"] = None
            if st.get("endless_active"):
                st["endless_active"] = None


def _parse_duration_sec(body: dict) -> float:
    raw_hr = body.get("duration_hours")
    if raw_hr is not None and str(raw_hr).strip() != "":
        try:
            hr = float(raw_hr)
        except (TypeError, ValueError):
            hr = 0.0
        if hr > 0:
            return round(max(60.0, min(24.0 * 3600.0, hr * 3600.0)), 1)
    raw_sec = body.get("duration_sec")
    if raw_sec is not None and str(raw_sec).strip() != "":
        try:
            sec = float(raw_sec)
        except (TypeError, ValueError):
            sec = 0.0
        if sec > 0:
            return round(max(60.0, min(24.0 * 3600.0, sec)), 1)
    return 0.0


def _retreat_hunt_for_recovery(engine: object, st: dict, xx: dict, reason: str = "") -> None:
    """Save current hunt schedule into retreat_resume and return to town for healing; auto-resumes when HP/MP full (sw228)."""
    sched = xx["schedule"]
    if str(sched.get("mode") or "") == "hunt":
        prev_tid = str(sched.get("target_id") or st.get("area") or "0:稻草人")
        prev_lbl = str(sched.get("label") or _schedule_label("hunt", prev_tid))
        sched["retreat_resume"] = {
            "mode": "hunt",
            "target_id": prev_tid,
            "label": prev_lbl,
            "remaining_count": int(sched.get("remaining_count", 0)),
            "orig_count": int(sched.get("orig_count", 0)),
            "remaining_sec": float(sched.get("remaining_sec", 0.0) or 0.0),
            "orig_duration_sec": float(sched.get("orig_duration_sec", 0.0) or 0.0),
            "loop": bool(sched.get("loop", False)),
            "saved_at": time.time(),
        }
        sched["mode"] = "meditate"
        sched["target_id"] = ""
        sched["label"] = f"回城疗伤·待续「{prev_lbl}」"
        sched["progress"] = 0.0
        sched["cycle_sec"] = 3.0
        sched["remaining_count"] = 0
        sched["orig_count"] = 0
        sched["remaining_sec"] = 0.0
        sched["orig_duration_sec"] = 0.0
        sched["loop"] = False
        xx["combat"]["resting_in_hunt"] = False
        _sync_legacy_mode_flags(st, "meditate", "", clear_special=False)
        tail = f"（气血灵力回满后将自动出城继续【{prev_lbl}】历练）"
        engine._log((reason + tail) if reason else f"🏃 气血告急回城疗伤{tail}")
        return
    _advance_queue_or_meditate(engine, st, xx, reason=reason)


def _advance_queue_or_meditate(engine: object, st: dict, xx: dict, reason: str = "") -> None:
    sched = xx["schedule"]
    if bool(sched.get("loop")) and sched.get("mode") != "meditate":
        sched["queue"].append({
            "mode": sched["mode"],
            "target_id": sched["target_id"],
            "count": int(sched.get("orig_count", sched.get("remaining_count", 0))),
            "duration_sec": float(sched.get("orig_duration_sec", 0.0) or 0.0),
            "loop": True,
            "label": sched.get("label") or _schedule_label(sched["mode"], sched["target_id"]),
        })
    queue = sched.setdefault("queue", [])
    if queue:
        nxt = queue.pop(0)
        m = str(nxt.get("mode") or "meditate")
        tid = str(nxt.get("target_id") or "")
        dur_sec = max(0.0, float(nxt.get("duration_sec", 0.0) or 0.0))
        cnt = 0 if dur_sec > 0 else max(0, int(nxt.get("count", 0)))
        lp = bool(nxt.get("loop", False))
        sched["mode"] = m
        sched["target_id"] = tid
        sched["label"] = _schedule_label(m, tid)
        sched["progress"] = 0.0
        sched["remaining_count"] = cnt
        sched["orig_count"] = cnt
        sched["remaining_sec"] = dur_sec
        sched["orig_duration_sec"] = dur_sec
        sched["loop"] = lp
        if m == "gather" and tid in CAT.GATHER_NODE_MAP:
            sched["cycle_sec"] = calc_gather_cycle_sec(xx, CAT.GATHER_NODE_MAP[tid])
        elif m == "craft" and tid in CAT.CRAFT_RECIPE_MAP:
            sched["cycle_sec"] = calc_craft_cycle_sec(xx, CAT.CRAFT_RECIPE_MAP[tid])
        else:
            sched["cycle_sec"] = 3.0
        _sync_legacy_mode_flags(st, m, tid, clear_special=False)
        engine._log(f"📋 日程队列自动切换至「{sched['label']}」")
        return

    sched["mode"] = "meditate"
    sched["target_id"] = ""
    sched["label"] = "静室吐纳"
    sched["progress"] = 0.0
    sched["cycle_sec"] = 3.0
    sched["remaining_count"] = 0
    sched["orig_count"] = 0
    sched["remaining_sec"] = 0.0
    sched["orig_duration_sec"] = 0.0
    sched["loop"] = False
    _sync_legacy_mode_flags(st, "meditate", "", clear_special=False)
    if reason:
        engine._log(reason)


def _tick_schedule_duration(engine: object, st: dict, xx: dict, dt_eff: float) -> bool:
    sched = xx["schedule"]
    rem_sec = float(sched.get("remaining_sec", 0.0) or 0.0)
    if rem_sec <= 0.0:
        return False
    rem_sec = max(0.0, rem_sec - max(0.0, float(dt_eff)))
    sched["remaining_sec"] = rem_sec
    if rem_sec <= 0.0:
        lbl = str(sched.get("label") or "当前日程")
        sched["progress"] = 0.0
        _advance_queue_or_meditate(engine, st, xx, reason=f"⏳ 「{lbl}」已达预定定时，已自动切换下一项日程。")
        return True
    return False


# ---------------------------------------------------------------------------
# 5. Crafted Real Equipment Factory (directly into st["bag"])
# ---------------------------------------------------------------------------

def _gear_preview_for_recipe(recipe: dict) -> dict | None:
    """Compute exact preview stats across qualities (凡/灵/天/仙/天地级) for gear crafting UI."""
    gs = recipe.get("gear_spec")
    if not isinstance(gs, dict):
        return None
    slot = str(gs["slot"])
    gt_num = max(1, min(7, int(gs.get("gear_tier", 1))))
    gt = BC.GEAR_TIERS.get(gt_num, BC.GEAR_TIERS[1])
    es = BC.EQUIP_SETS[str(gt["set_id"])]
    p_mult = float(gt["power_mult"])
    atk_w = 1.35 if slot in ("武器", "玉戒") else (0.65 if slot in ("道袍", "护腕", "腰带") else 1.0)
    hp_w = 1.45 if slot in ("道袍", "护腕", "腰带") else (0.65 if slot in ("武器", "玉戒") else 1.0)
    def_w = 1.35 if slot in ("道袍", "护腕", "腰带") else (0.95 if slot in ("剑冠", "玉佩", "剑履") else 0.65)
    tier_defs = [
        ("common", "凡品", 0),
        ("uncommon", "灵品", 1),
        ("rare", "玄品", 2),
        ("epic", "天品", 4),
        ("legendary", "仙品", 5),
        ("heavenly", "天地级", 6),
    ]
    tiers_out: list[dict] = []
    for q_key, t_lbl, t_idx in tier_defs:
        t_scale = ((1.0 + 6 * 0.26) * 1.15) if q_key == "heavenly" else ((1.0 + t_idx * 0.22) * 1.06)
        atk = max(1, int(round(3.8 * t_scale * p_mult * atk_w)))
        hp = max(6, int(round(16.0 * t_scale * p_mult * hp_w)))
        defense = max(1, int(round(2.1 * t_scale * p_mult * def_w)))
        tiers_out.append({"quality": q_key, "label": t_lbl, "atk": atk, "def": defense, "hp": hp})
    b2_raw = es.get("bonus_2")
    b4_raw = es.get("bonus_4")
    b2 = f"2件：{b2_raw.get('desc', '')}" if isinstance(b2_raw, dict) and b2_raw.get("desc") else (str(b2_raw) if isinstance(b2_raw, str) and b2_raw else "")
    b4 = f"4件：{b4_raw.get('desc', '')}" if isinstance(b4_raw, dict) and b4_raw.get("desc") else (str(b4_raw) if isinstance(b4_raw, str) and b4_raw else "")
    return {
        "name": str(gs["name"]),
        "slot": slot,
        "gear_tier": gt_num,
        "tier_code": str(gt.get("code") or f"{gt_num}阶"),
        "era_name": str(gt.get("era_name") or ""),
        "set_name": str(es.get("name") or ""),
        "set_bonus": " · ".join([x for x in (b2, b4) if x]),
        "tiers": tiers_out,
    }


def _craft_real_equipment(engine: object, st: dict, recipe: dict, quality: str) -> dict:
    gs = recipe["gear_spec"]
    slot = str(gs["slot"])
    gt_num = max(1, min(7, int(gs.get("gear_tier", 1))))
    gt = BC.GEAR_TIERS.get(gt_num, BC.GEAR_TIERS[1])
    es = BC.EQUIP_SETS[str(gt["set_id"])]
    q_rank = int(CAT.QUALITIES.get(quality, CAT.QUALITIES["common"])["rank"])
    # Map quality rank (0..6) cleanly onto unified 0..5: 凡品/灵品/珍品/宝品/仙品/天地级
    tier_map = {0: 0, 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5}
    tier = tier_map.get(q_rank, max(0, min(5, q_rank)))
    tier_names = ["凡品", "灵品", "珍品", "宝品", "仙品", "天地级"]
    tier_label = tier_names[min(5, tier)]
    p_mult = float(gt["power_mult"])
    # Match unified quality scale; 天地级 (tier 5) breaks above 仙品!
    tier_scale = _QUAL_TO_GEAR_TIER.get(quality, (0, "凡品", 1.06))[2]

    atk_w = 1.35 if slot in ("武器", "玉戒") else (0.65 if slot in ("道袍", "护腕", "腰带") else 1.0)
    hp_w = 1.45 if slot in ("道袍", "护腕", "腰带") else (0.65 if slot in ("武器", "玉戒") else 1.0)
    def_w = 1.35 if slot in ("道袍", "护腕", "腰带") else (0.95 if slot in ("剑冠", "玉佩", "剑履") else 0.65)

    atk = max(1, int(round(3.8 * tier_scale * p_mult * atk_w)))
    hp = max(6, int(round(16.0 * tier_scale * p_mult * hp_w)))
    defense = max(1, int(round(2.1 * tier_scale * p_mult * def_w)))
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
        "melt_spirit": max(8, int(round(10 * p_mult * (1 + tier * 0.25)))),
        "melt_gold": max(2, int(round(3 * gt_num + tier * 2))),
        "count": 1,
        "crafted": True,
    }
    if hasattr(engine, "_ensure_item_affixes"):
        try:
            engine._ensure_item_affixes(item)
        except Exception:
            pass
    # Phase 1B: Engrave maker's 法号 on 仙品 & 天地级 and register into 山海神兵榜!
    if quality in ("legendary", "heavenly"):
        maker_name = str((st.get("self") or {}).get("name") or st.get("name") or "无名剑修")
        acc_id = str(getattr(engine, "account_id", "") or st.get("account_id") or "")
        _DC.register_divine_item(item, maker_name, acc_id)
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
    """Auto-consume HP or MP pill (dan_poison removed)."""
    comb = xx["combat"]
    comb["dan_poison"] = 0.0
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
        spec = CAT.ITEMS[pid]
        if kind == "hp":
            max_hp = max(1, int(stats["max_hp"]))
            base_heal = float(spec.get("hp_val", 40)) + max_hp * float(spec.get("hp_pct", 0.0))
            heal = max(1, int(round(base_heal * q_mult)))
            st["hp"] = min(max_hp, int(st.get("hp", max_hp)) + heal)
            engine._log(f"💊 心法自动服「{spec['name']}」气血 +{heal}")
        else:
            r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
            sub_l = max(1, int(st.get("sub_layer", 1)))
            m_mp = max_mp_for(r_stage, sub_l)
            base_rec = float(spec.get("mp_val", 25)) + m_mp * float(spec.get("mp_pct", 0.0))
            rec = max(1, int(round(base_rec * q_mult)))
            comb["mp"] = min(m_mp, int(comb.get("mp", m_mp)) + rec)
            engine._log(f"💊 心法自动服「{spec['name']}」剑意 +{rec}")
        return True
    return False


def _select_ready_spell(xx: dict, st: dict, stats: dict, now: float, area: dict | None = None) -> dict:
    se = xx["sword_elements"]
    comb = xx["combat"]
    mind = comb["mind"]
    ai_cfg = comb.get("ai") or {}
    spell_mode = str(ai_cfg.get("spell_mode") or "auto")
    auto_ult = bool(ai_cfg.get("auto_ult", True))
    is_elite_or_boss = bool(st.get("boss_battle")) or bool(st.get("endless_active")) or bool((area or {}).get("elite", False))
    allow_active_spells = (spell_mode == "auto") or (spell_mode == "elite_only" and is_elite_or_boss)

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
        if sp.get("layer", 0) > 0 and not allow_active_spells:
            continue
        if not auto_ult and (int(sp.get("layer", 0)) >= 4 or bool(sp.get("is_ult"))):
            continue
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


_SPELL_UPGRADE_GOLD_TABLE: dict[int, tuple[int, ...]] = {
    1: (600, 1800, 4500, 10000),
    2: (1800, 5000, 12000, 28000),
    3: (5000, 14000, 35000, 80000),
    4: (10000, 28000, 70000, 160000),
    5: (24000, 68000, 160000, 360000),
    6: (50000, 140000, 320000, 720000),
}


def _spell_upgrade_gold_cost(sp: dict, cur_rank: int) -> int:
    layer = int(sp.get("layer", 0))
    if layer <= 0:
        return 0
    eff_rank = max(1, int(cur_rank))
    if eff_rank >= 5:
        return 0
    row = _SPELL_UPGRADE_GOLD_TABLE.get(layer) or _SPELL_UPGRADE_GOLD_TABLE[6]
    idx = max(0, min(len(row) - 1, eff_rank - 1))
    return int(row[idx])


def _sync_realm_unlocked_spells(xx: dict, r_stage: int) -> dict[str, int]:
    """方案A(sw234): 取消多余五行剑道点，达对应境界后自动解锁主/辅脉剑诀至 1 阶。"""
    se = xx["sword_elements"]
    unl = se.setdefault("unlocked_spells", {})
    if not se.get("chosen"):
        return unl
    primary = se.get("primary")
    secondary = se.get("secondary")
    for sp in CAT.SWORD_SPELLS:
        el = sp["element"]
        layer = int(sp["layer"])
        if el != primary and el != secondary:
            continue
        if el == secondary and layer > 2:
            continue
        if r_stage >= int(sp["req_stage"]):
            sid = sp["id"]
            if int(unl.get(sid, 0)) < 1:
                unl[sid] = 1
                _record_codex_spell(xx, sid)
    return unl


def _award_element_xp(xx: dict, el: str, xp: int, engine: object | None = None) -> int:
    if el not in CAT.ELEMENTS or xp <= 0:
        return 0
    # Active LingShan food combat XP buff (炙烤妖兽肉 / 玄火灵肉炙)
    fb = xx.get("food_buffs") or {}
    gain = int(xp)
    if float(fb.get("combat_xp_until", 0.0)) > time.time() and int(fb.get("combat_xp_pct", 0)) > 0:
        gain = max(1, int(round(gain * (1.0 + int(fb["combat_xp_pct"]) / 100.0))))
    rec = xx["sword_elements"]["levels"][el]
    rec["xp"] = int(rec.get("xp", 0)) + gain
    while rec["xp"] >= CAT.skill_xp_need(int(rec["lv"])):
        rec["xp"] -= CAT.skill_xp_need(int(rec["lv"]))
        rec["lv"] = int(rec["lv"]) + 1
        if engine is not None and rec["lv"] % 5 == 0:
            el_nm = CAT.ELEMENTS[el]["name"]
            engine._log(f"✨ {el_nm}系剑艺精进至 Lv.{rec['lv']}（该系威能加成 +{rec['lv'] * 0.5:.1f}%）！")
    return gain


def area_beast_element(area_id: str) -> str:
    """Resolve balanced guard element for any area across all 24 zones & 3 rings."""
    area = BC.AREAS.get(area_id) or {}
    return CAT.area_beast_element(area_id, str(area.get("biome_id") or ""))


def _drop_monster_mats(xx: dict, st: dict, area_id: str, beast_el: str, elite: bool) -> list[str]:
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    area_stage = int((BC.AREAS.get(area_id) or {}).get("req_stage", r_stage))
    drops: list[str] = []
    if area_stage <= 0:
        bone, hide, meat = "beast_bone", "beast_hide", "beast_meat"
    elif area_stage == 1:
        bone, hide, meat = "hard_bone", "hard_hide", "hard_meat"
    else:
        bone, hide, meat = "spirit_bone", "spirit_hide", "spirit_meat"

    def _mob_drop_qual() -> str:
        r = random.random()
        if elite and r < 0.08:
            return "rare"
        if r < (0.28 if elite else 0.12) + area_stage * 0.04:
            return "uncommon"
        return "common"

    bonus = 0.15 if elite else 0.0
    # Scaled proportionally for 3.6-4.5x sturdy mob HP so hourly material yield stays unchanged!
    if random.random() < min(0.98, 0.85 + bonus):
        qty_b = 2 if (elite or random.random() < 0.45) else 1
        add_item(xx, r_stage, bone, qty_b, _mob_drop_qual())
        drops.append(f"{CAT.ITEMS[bone]['name']}×{qty_b}" if qty_b > 1 else CAT.ITEMS[bone]["name"])
    if random.random() < min(0.98, 0.85 + bonus):
        qty_h = 2 if (elite or random.random() < 0.45) else 1
        add_item(xx, r_stage, hide, qty_h, _mob_drop_qual())
        drops.append(f"{CAT.ITEMS[hide]['name']}×{qty_h}" if qty_h > 1 else CAT.ITEMS[hide]["name"])
    # Meat drops for LingShan cooking (scaled to preserve hourly yield)
    if random.random() < min(0.92, 0.55 + (0.20 if elite else 0.0)):
        add_item(xx, r_stage, meat, 1, _mob_drop_qual())
        drops.append(CAT.ITEMS[meat]["name"])
    ess_id = CAT.ELEMENTS.get(beast_el, CAT.ELEMENTS["wood"])["essence_id"]
    if random.random() < min(0.95, 0.62 + bonus):
        add_item(xx, r_stage, ess_id, 1, "common")
        drops.append(CAT.ITEMS[ess_id]["name"])
    if random.random() < min(0.65, 0.25 + bonus):
        add_item(xx, r_stage, "jade_shard", 1, "common")
        drops.append(CAT.ITEMS["jade_shard"]["name"])
    # 以战养战：仅低概率掉落最基础的凡品止血散/回气散维持续航，绝不掉高品/破境/增伤丹药，保护炼丹与灵草生态 (sw86)
    if random.random() < (0.45 if elite else 0.16):
        add_item(xx, r_stage, "pill_hp_t1", 1, "common")
        drops.append("凡品止血散")
    if random.random() < (0.35 if elite else 0.12):
        add_item(xx, r_stage, "pill_mp_t1", 1, "common")
        drops.append("凡品回气散")
    return drops


def _worn_appraise_bonuses(st: dict, el: str) -> dict[str, float]:
    el_dmg_pct = 0.0
    crit_pct = 0.0
    armor_pen_pct = 0.0
    for item in (st.get("worn") or {}).values():
        if not isinstance(item, dict) or not item.get("appraised"):
            continue
        aff = item.get("appraise_affix")
        if not isinstance(aff, dict):
            continue
        kind = str(aff.get("kind") or "")
        val = float(aff.get("value", 0.0))
        if kind == "element_dmg" and aff.get("element") == el:
            el_dmg_pct += val
        elif kind == "crit_rate":
            crit_pct += val
        elif kind == "armor_pen":
            armor_pen_pct += val
    return {"el_dmg_pct": el_dmg_pct, "crit_pct": crit_pct, "armor_pen_pct": armor_pen_pct}


def _resolve_single_spell_cast(
    engine: object,
    st: dict,
    xx: dict,
    stats: dict,
    sp: dict,
    area_id: str,
    area: dict,
    now: float,
    is_basic: bool = False,
    award_per_cast_xp: bool = False,
) -> dict:
    """Resolve one Flying Sword spell cast with 6s Seal, reactions, 10 combos, codex & appraised gear."""
    se = xx["sword_elements"]
    comb = xx["combat"]
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    sub_l = max(1, int(st.get("sub_layer", 1)))
    max_hp = max(1, int(stats["max_hp"]))
    m_mp = max(1, max_mp_for(r_stage, sub_l))
    beast_el = area_beast_element(area_id)
    primary = se.get("primary")
    secondary = se.get("secondary")
    combo = CAT.get_root_combo(primary, secondary)
    combo_active = combo is not None

    el = sp["element"]
    mp_cost = 0 if is_basic else _spell_mp_cost(xx, sp)
    cur_mp = int(round(float(comb.get("mp", m_mp))))
    if cur_mp < mp_cost:
        sp = CAT.SWORD_SPELL_MAP[f"{(primary or 'metal')}_basic"]
        el = sp["element"]
        mp_cost = 0
        is_basic = True
    comb["mp"] = max(0, cur_mp - mp_cost)

    cds = se.setdefault("cooldowns", {})
    cd_sec = 0.0 if (is_basic and sp.get("layer", 0) == 0) else float(sp["cd"])
    if cd_sec > 0.0:
        cds[sp["id"]] = now + cd_sec
    xx["spell_cooldowns"] = cds
    se["gcd_until"] = now + 1.0
    xx["gcd_until"] = now + 1.0

    # Base damage
    raw_atk = random.uniform(float(stats["dc_min"]), float(stats["dc_max"]))
    rank = max(1, int((se.get("unlocked_spells") or {}).get(sp["id"], 1)))
    el_rec = se["levels"][el]
    el_lv = int(el_rec.get("lv", 1))
    pow_pts = int((el_rec.get("refine") or {}).get("power", 0))

    dmg_mult = float(sp["mult"]) * (1.0 + 0.08 * (rank - 1))
    dmg_mult *= max(1.0, float(stats.get("sword_art_mult", 1.0)))
    dmg_mult *= (1.0 + 0.005 * el_lv + 0.03 * pow_pts)
    if el == primary:
        dmg_mult *= 1.20
    elif el == secondary:
        dmg_mult *= 1.10

    # Permanent Codex mob damage mastery & worn appraised gear resonance
    codex_mob_pct = calc_codex_bonuses(xx)["mob_dmg_pct"]
    if codex_mob_pct > 0:
        dmg_mult *= (1.0 + codex_mob_pct / 100.0)
    appr = _worn_appraise_bonuses(st, el)
    if appr["el_dmg_pct"] > 0:
        dmg_mult *= (1.0 + appr["el_dmg_pct"] / 100.0)
    if appr["armor_pen_pct"] > 0:
        dmg_mult *= (1.0 + appr["armor_pen_pct"] * 0.006)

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

    # Crit roll & Bagua spell bonus (atk/crit/crit_dmg are already unified inside engine._stats() to avoid double-counting)
    bg_bon = _calc_bagua_bonuses(xx, forge_lv=int((st.get("flying_sword") or {}).get("forge_lv", 0)))
    dmg_mult *= (1.0 + float(bg_bon.get("spell_pct", 0.0)) / 100.0)
    crit_rate = float(stats.get("crit_rate", 10.0)) + appr["crit_pct"]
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

    # Apply spell effects (amplified 2x on 相生)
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
        et_h = st.get("endless_active")
        miasma_m = 0.70 if (isinstance(et_h, dict) and et_h.get("mode") == "tower" and "miasma" in (et_h.get("affixes") or [])) else 1.0
        heal_v = max(1, int(round(final_dmg * eff_v * ls_bonus * miasma_m)))
        st["hp"] = min(max_hp, int(st.get("hp", max_hp)) + heal_v)
    elif eff_t == "heal":
        h_bonus = 1.15 if int(unl.get("wood_l4_a", 0)) > 0 else 1.0
        et_h = st.get("endless_active")
        miasma_m = 0.70 if (isinstance(et_h, dict) and et_h.get("mode") == "tower" and "miasma" in (et_h.get("affixes") or [])) else 1.0
        heal_v = max(1, int(round(max_hp * eff_v * h_bonus * miasma_m)))
        st["hp"] = min(max_hp, int(st.get("hp", max_hp)) + heal_v)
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

    if award_per_cast_xp:
        cast_xp = max(2, int(round((3 + r_stage * 2) * (1.25 if reaction_txt else 1.0))))
        _award_element_xp(xx, el, cast_xp, engine=engine)

    # Apply damage to active boss_battle, active Demon Tower, or wild mob
    killed = False
    drops: list[str] = []
    trial_outcome_res = None
    in_tower_cast = isinstance(st.get("endless_active"), dict) and st["endless_active"].get("mode") == "tower"
    if (st.get("boss_battle") or in_tower_cast) and award_per_cast_xp:
        st["sword_intent_charge"] = min(100, int(st.get("sword_intent_charge", 0)) + (8 if is_basic else 12))
        bres = engine._deal_damage(final_dmg, is_ult=False, cast_element=el)
        killed = bool(bres.get("killed"))
        if bres.get("trial_outcome"):
            trial_outcome_res = bres["trial_outcome"]
    else:
        st["mob_hp"] = int(st.get("mob_hp", area["hp"])) - final_dmg
        if st["mob_hp"] <= 0:
            killed = True
            st["kills"] = int(st.get("kills", 0)) + 1
            # Gentle live gear durability decay (-1 on 1 random worn piece every 20 kills)
            if st["kills"] % 20 == 0:
                worn_items = [it for it in (st.get("worn") or {}).values() if isinstance(it, dict)]
                if worn_items:
                    w_it = random.choice(worn_items)
                    cur_d = int(w_it.get("durability", w_it.get("max_durability", 100)))
                    if cur_d > 0:
                        new_d = max(0, cur_d - 1)
                        w_it["durability"] = new_d
                        if new_d == 20:
                            engine._log(f"⚠️ 「{w_it.get('name', '装备')}」耐久已降至 20，请及时以养器膏或灵金修复。")
                        elif new_d == 0:
                            engine._log(f"💢 「{w_it.get('name', '装备')}」耐久归零（属性暂时折半），修复后立即恢复！")
            st["gold"] = int(st.get("gold", 0)) + max(1, int(area["gold"]))
            st["flying_sword"]["spirit"] = int(st["flying_sword"].get("spirit", 0)) + (36 if area["elite"] else 20)
            engine._grant_sword_art_xp(26 if area["elite"] else 14)
            engine._add_spirit_sense(11 if area["elite"] else 7)
            engine._unlock_codex("codex_mobs", area_id)
            _record_codex_mob(xx, area_id)
            _inc_commission(xx, "hunt", 1)
            engine._sync_spirit_tier()
            engine._try_paced_idle_drop(elite=bool(area["elite"]))

            # Split elemental combat XP proportionally (scaled for sturdy mob HP so hourly XP stays invariant)
            total_el_xp = (36 + r_stage * 24) + (20 if area["elite"] else 0)
            tot_dmg = sum(float(v) for v in share.values())
            if tot_dmg > 0:
                for s_el, s_d in list(share.items()):
                    xp_part = max(1, int(round(total_el_xp * (float(s_d) / tot_dmg))))
                    _award_element_xp(xx, s_el, xp_part, engine=engine)
            else:
                _award_element_xp(xx, el, total_el_xp, engine=engine)
            se["dmg_share_acc"] = {}
            se["mob_debuff"] = {"armor_break": 0.0, "slow": 0.0, "burn_dmg": 0.0}
            drops = _drop_monster_mats(xx, st, area_id, beast_el, bool(area["elite"]))
            st["mob_hp"] = int(area["hp"])

    return {
        "spell_id": sp["id"],
        "spell_name": sp["name"],
        "element": el,
        "dmg": final_dmg,
        "crit": is_crit,
        "is_basic": bool(is_basic or sp.get("layer", 0) == 0),
        "reaction": reaction_txt,
        "seal_element": el,
        "seal_ttl": 6.0,
        "mp_cost": mp_cost,
        "mp": int(round(float(comb.get("mp", 0)))),
        "max_mp": m_mp,
        "hp": int(st.get("hp", max_hp)),
        "max_hp": max_hp,
        "killed": killed,
        "cd_sec": cd_sec,
        "drops": drops,
        "mob_hp": int(st.get("mob_hp", area["hp"])),
        "mob_max_hp": int(area["hp"]),
        "trial_outcome": trial_outcome_res,
    }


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
            engine._log("🌿 调息完毕，继续御剑斩妖！")
        return

    # 2) Heart-Method & Combat AI auto pills & retreat check
    ai_cfg = comb.get("ai") or {}
    ai_hp_pct = int(ai_cfg.get("hp_pct", 65))
    ai_mp_pct = int(ai_cfg.get("mp_pct", 30))

    hp_pct = (cur_hp * 100.0) / max_hp
    mp_pct = (cur_mp * 100.0) / m_mp

    if ai_hp_pct > 0 and hp_pct <= float(ai_hp_pct):
        _consume_combat_pill(engine, st, xx, stats, "hp", str(mind.get("hp_pill_id") or "pill_hp_t1"))
        cur_hp = int(st["hp"])
        hp_pct = (cur_hp * 100.0) / max_hp

    if ai_mp_pct > 0 and mp_pct <= float(ai_mp_pct):
        _consume_combat_pill(engine, st, xx, stats, "mp", str(mind.get("mp_pill_id") or "pill_mp_t1"))
        cur_mp = int(comb["mp"])

    no_hp_pills = sum(count_item(xx, p, include_warehouse=True) for p in ("pill_hp_t1", "pill_hp_t2", "pill_hp_t3")) <= 0
    if hp_pct <= float(mind.get("retreat_hp_pct", 20)) or (
        bool(mind.get("retreat_no_pill", True)) and hp_pct <= float(mind.get("hp_pill_pct", 35)) and no_hp_pills
    ):
        _retreat_hunt_for_recovery(engine, st, xx, reason="🏃 气血触及心法撤退线/丹药耗尽，自动安全撤回主城休整！")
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
    beast_el = area_beast_element(area_id)
    primary = se.get("primary")
    secondary = se.get("secondary")
    combo = CAT.get_root_combo(primary, secondary)
    combo_active = combo is not None
    unl = se.get("unlocked_spells") or {}

    for _ in range(casts):
        sp = _select_ready_spell(xx, st, stats, now, area=area)
        res = _resolve_single_spell_cast(engine, st, xx, stats, sp, area_id, area, now, is_basic=(sp.get("layer", 0) == 0))
        if res["killed"]:
            if int(sched.get("remaining_count", 0)) > 0:
                sched["remaining_count"] = int(sched["remaining_count"]) - 1
                if sched["remaining_count"] <= 0:
                    _advance_queue_or_meditate(engine, st, xx, reason="✅ 斩妖目标已完成，转回静室吐纳。")
                    return
            break

        # Surviving mob retaliates with 50/(50+DEF) + guard element mitigation
        debuff = se.setdefault("mob_debuff", {"armor_break": 0.0, "slow": 0.0, "burn_dmg": 0.0})
        mob_atk = float(area.get("atk", 5))
        def_val = float(stats.get("ac_max", 4))
        k_def = max(50.0, float(BC.STAGE_ANCHORS[r_stage]["base_def"]) * 3.5)
        mit = k_def / (k_def + def_val)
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

        raw_inc = mob_atk * mit * g_mult * slow_red * dr_mult * random.uniform(0.90, 1.10)
        if area_id == "0:稻草人":
            raw_inc *= 0.52
        if raw_inc < 1.0:
            inc = 1 if random.random() < raw_inc else 0
        else:
            inc = max(1, int(round(raw_inc)))
        if inc > 0 and combo_active and combo and combo["id"] == "earth_water":
            st["shield"] = min(max_hp, int(st.get("shield", 0)) + max(1, int(round(inc * 0.12))))
        sh = int(st.get("shield", 0))
        if inc <= 0:
            pass
        elif sh >= inc:
            st["shield"] = sh - inc
        else:
            st["shield"] = 0
            st["hp"] = max(1, int(st["hp"]) - (inc - sh))

        # Re-check Heart-Method & Combat AI after retaliation
        hp_pct_after = (int(st["hp"]) * 100.0) / max_hp
        if ai_hp_pct > 0 and hp_pct_after <= float(ai_hp_pct):
            _consume_combat_pill(engine, st, xx, stats, "hp", str(mind.get("hp_pill_id") or "pill_hp_t1"))
            hp_pct_after = (int(st["hp"]) * 100.0) / max_hp
        if hp_pct_after <= float(mind.get("retreat_hp_pct", 20)):
            _retreat_hunt_for_recovery(engine, st, xx, reason="🏃 受创触及撤退线，已御剑安全撤回主城休整！")
            return


# ---------------------------------------------------------------------------
# 7. Main Tick (tick_xx)
# ---------------------------------------------------------------------------

def tick_xx(engine: object, st: dict, dt: float, now: float) -> bool:
    """Advance xxidle single-thread schedule, 行中修 EXP, dan_poison, MP/HP regen.
    Returns True if tick_xx handled active wild hunting this tick.
    """
    xx = ensure_xx_state(st, now=now)
    _refill_daily_quota(xx, int(st.get("realm_stage", 0)))
    _refresh_daily_commissions(xx)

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

    # 2B) sw228: 死亡/重伤回城疗伤状态回满后，自动出城继续原历练任务
    rr = sched.get("retreat_resume")
    if (
        mode == "meditate"
        and isinstance(rr, dict)
        and rr.get("mode") == "hunt"
        and not st.get("boss_battle")
        and not st.get("endless_active")
        and int(st.get("hp", 0)) >= max_hp
        and float(comb.get("mp", m_mp)) >= m_mp * 0.90
    ):
        r_tid = str(rr.get("target_id") or st.get("area") or "0:稻草人")
        r_lbl = str(rr.get("label") or _schedule_label("hunt", r_tid))
        sched["mode"] = "hunt"
        sched["target_id"] = r_tid
        sched["label"] = r_lbl
        sched["progress"] = 0.0
        sched["cycle_sec"] = 3.0
        sched["remaining_count"] = int(rr.get("remaining_count", 0))
        sched["orig_count"] = int(rr.get("orig_count", 0))
        sched["remaining_sec"] = float(rr.get("remaining_sec", 0.0) or 0.0)
        sched["orig_duration_sec"] = float(rr.get("orig_duration_sec", 0.0) or 0.0)
        sched["loop"] = bool(rr.get("loop", False))
        sched["retreat_resume"] = None
        comb["resting_in_hunt"] = False
        st["resting"] = False
        _sync_legacy_mode_flags(st, "hunt", r_tid, clear_special=False)
        mode = "hunt"
        engine._log(f"✨ 回城调息状态已回满，自动御剑出城继续【{r_lbl}】历练！")

    # 3) Unified 行中修 cultivation EXP (with area-specific hunt multiplier & 2.0x Maiden defense bonus)
    hunt_area_id = str(sched.get("target_id") or st.get("area") or "0:稻草人") if mode == "hunt" else None
    exp_hr, _ = calc_cult_exp_per_hr(st, mode=mode, area_id=hunt_area_id, now=now)
    _grant_xx_exp(engine, st, (exp_hr / 3600.0) * dt_eff)

    # 3A) 「守护城镇天女 · 兽潮来袭」 auto-defense tick & post-battle settlement
    _maiden_auto_tick_and_settle(engine, st, xx, stats, now)

    # 3B) Parallel Sword Soul life-skill worker (unlocks at 筑基境 realm_stage >= 2 after completing 3-stage 剑魂凝形 quest)
    sw = xx.get("soul_worker") or {}
    sw_mode = str(sw.get("mode") or "idle")
    sw_awakened = (r_stage >= 2) and (int(sw.get("quest_stage", 0)) >= len(CAT.SWORD_SOUL_QUEST_STAGES))
    sw_eff = _sword_soul_eff(int((st.get("flying_sword") or {}).get("forge_lv", 0)))
    if sw_awakened and sw_mode in ("gather", "craft"):
        sw_tid = str(sw.get("target_id") or "")
        if sw_mode == "gather":
            sw_node = CAT.GATHER_NODE_MAP.get(sw_tid)
            if sw_node and r_stage >= int(sw_node["req_stage"]):
                sw_cyc = max(4.5, calc_gather_cycle_sec(xx, sw_node) / sw_eff)
                sw["cycle_sec"] = sw_cyc
                sw_prog = float(sw.get("progress", 0.0)) + dt_eff
                sw_done = min(40, int(sw_prog // sw_cyc))
                sw["progress"] = sw_prog - int(sw_prog // sw_cyc) * sw_cyc
                if sw_done > 0:
                    sk = sw_node["skill"]
                    sk_lv = int((xx["life_skills"].get(sk) or {}).get("lv", 1))
                    sw_tb = _equipped_tool_qual_bonus(xx, sk)
                    for _ in range(sw_done):
                        if sk == "treasure":
                            _resolve_treasure_drop(engine, st, xx, sw_node, r_stage, sk_lv, log_it=True)
                        else:
                            q = _roll_gather_quality(sk_lv, tool_qual_bonus=sw_tb)
                            add_item(xx, r_stage, sw_node["item_id"], 1, q, prefer_warehouse=True)
                            b_id = sw_node.get("bonus_item_id")
                            if b_id and random.random() < float(sw_node.get("bonus_chance", 0.0)):
                                add_item(xx, r_stage, b_id, 1, "common", prefer_warehouse=True)
                        _award_life_xp(xx, sk, int(sw_node["xp"]), engine=engine)
                    _inc_commission(xx, "gather", sw_done)
                    sw["total_done"] = int(sw.get("total_done", 0)) + sw_done
            else:
                sw["mode"] = "idle"
                sw["target_id"] = ""
                sw["label"] = "归鞘静候"
                sw["progress"] = 0.0
        elif sw_mode == "craft":
            sw_rec = CAT.CRAFT_RECIPE_MAP.get(sw_tid)
            sw_pref = _normalize_craft_pref(xx.get("craft_quality_pref"))
            if sw_rec and _find_matching_ingredients(xx, sw_rec, pref=sw_pref) is not None:
                sw_cyc = max(5.0, calc_craft_cycle_sec(xx, sw_rec) / sw_eff)
                sw["cycle_sec"] = sw_cyc
                sw_prog = float(sw.get("progress", 0.0)) + dt_eff
                sw_done_raw = min(40, int(sw_prog // sw_cyc))
                sw["progress"] = sw_prog - int(sw_prog // sw_cyc) * sw_cyc
                if sw_done_raw > 0:
                    sk = sw_rec["skill"]
                    codex_alch_b = calc_codex_bonuses(xx)["alchemy_bonus_pct"] / 100.0
                    actual_done = 0
                    for _ in range(sw_done_raw):
                        ing = _find_matching_ingredients(xx, sw_rec, pref=sw_pref)
                        if ing is None:
                            sw["mode"] = "idle"
                            sw["target_id"] = ""
                            sw["label"] = "归鞘静候"
                            sw["progress"] = 0.0
                            engine._log(f"🗡️ 剑魂代劳「{sw_rec['name']}」材料耗尽，已归鞘静候。")
                            break
                        tot_rk = 0.0
                        tot_q = 0
                        for iid, r_qty in ing.items():
                            for t_q, t_c in _consume_item_by_pref(xx, iid, int(r_qty), sw_pref):
                                tot_rk += float(CAT.QUALITIES.get(t_q, CAT.QUALITIES["common"]).get("rank", 1)) * int(t_c)
                                tot_q += int(t_c)
                        avg_rk = (tot_rk / tot_q) if tot_q > 0 else 1.0
                        sk_lv = int((xx["life_skills"].get(sk) or {}).get("lv", 1))
                        _award_life_xp(xx, sk, int(sw_rec["xp"]), engine=engine)
                        actual_done += 1
                        _, sw_ws_qb, sw_ws_sr, _ = _workshop_bonuses(xx, str(sw_rec.get("station") or sk))
                        if sw_rec.get("gear_spec"):
                            qual = _roll_craft_quality(sk_lv, int(sw_rec["req_lv"]), avg_mat_rank=avg_rk, workshop_qual_bonus=sw_ws_qb)
                            _craft_real_equipment(engine, st, sw_rec, qual)
                        elif sw_rec["station"] == "alchemy":
                            out_id, out_q_cnt, qual, _ = _resolve_alchemy_output(
                                sw_rec, sk_lv, avg_rk, codex_alch_b, sw_ws_sr, sw_ws_qb,
                                sect_alch_rate=float(xx.get("_sect_alch_rate_pct", 0.0)) / 100.0,
                                sect_alch_double=float(xx.get("_sect_alch_double_pct", 0.0)) / 100.0,
                            )
                            add_item(xx, r_stage, out_id, out_q_cnt, qual, prefer_warehouse=True)
                        else:
                            qual = _roll_craft_quality(sk_lv, int(sw_rec["req_lv"]), avg_mat_rank=avg_rk, workshop_qual_bonus=sw_ws_qb)
                            add_item(xx, r_stage, sw_rec["output_id"], int(sw_rec["output_qty"]), qual)
                    if actual_done > 0:
                        _inc_commission(xx, "craft", actual_done)
                        sw["total_done"] = int(sw.get("total_done", 0)) + actual_done
            else:
                sw["mode"] = "idle"
                sw["target_id"] = ""
                sw["label"] = "归鞘静候"
                sw["progress"] = 0.0

    # 4) Passive art proficiency & epiphany grow slowly (sw184: 25x slower + strictly capped by realm max_art_lv!)
    cult = xx["cult"]
    _award_cult_art_xp(xx, r_stage, 0.08 * dt_eff, engine=engine)
    cult["epiphany_timer"] = float(cult.get("epiphany_timer", 0.0)) + dt_eff
    if cult["epiphany_timer"] >= 60.0:
        mins = int(cult["epiphany_timer"] // 60.0)
        cult["epiphany_timer"] -= mins * 60.0
        for _ in range(min(mins, 60)):
            if random.random() < (0.01 / 60.0):
                bonus = max(5, int(round(CAT.get_layer_exp(r_stage, sub_l) * 0.20)))
                _add_raw_exp_with_manual_cap(engine, st, bonus)
                engine._log(f"💡 剑心顿悟！豁然开朗，修为激增 +{bonus}！")

    if mode == "meditate":
        cyc_m = max(1.0, float(sched.get("cycle_sec", 3.0)))
        prog_m = float(sched.get("progress", 0.0)) + dt_eff
        sched["progress"] = prog_m % cyc_m
        _tick_schedule_duration(engine, st, xx, dt_eff)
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
            tb = _equipped_tool_qual_bonus(xx, sk)
            overflow_logged = False
            for _ in range(max_cycles):
                sk_lv = int((xx["life_skills"].get(sk) or {}).get("lv", 1))
                if sk == "treasure":
                    res = _resolve_treasure_drop(engine, st, xx, node, r_stage, sk_lv, log_it=True)
                else:
                    qual = _roll_gather_quality(sk_lv, tool_qual_bonus=tb)
                    res = add_item(xx, r_stage, node["item_id"], 1, qual, prefer_warehouse=True)
                if res["overflowed"] and not overflow_logged:
                    overflow_logged = True
                    engine._log("📦 洞府灵仓已满，部分采集所得已暂存至行囊！")
                b_id = node.get("bonus_item_id")
                if b_id and random.random() < float(node.get("bonus_chance", 0.0)):
                    add_item(xx, r_stage, b_id, 1, "common", prefer_warehouse=True)
                    engine._log(f"✨ 采矿奇遇！额外掘得「{CAT.ITEMS[b_id]['name']}×1」！")
                _award_life_xp(xx, sk, int(node["xp"]), engine=engine)
                # Guide8 counters
                if node["item_id"] == "spirit_grass":
                    xx["guide8"]["counters"]["herb_gathered"] += 1
                elif node["item_id"] == "pine_wood":
                    xx["guide8"]["counters"]["wood_gathered"] += 1
            _inc_commission(xx, "gather", max_cycles)
            if rem_cnt > 0:
                sched["remaining_count"] = max(0, rem_cnt - max_cycles)
                if sched["remaining_count"] <= 0:
                    sched["progress"] = 0.0
                    _advance_queue_or_meditate(engine, st, xx, reason=f"✅ 「{sched['label']}」采掘完毕，已转回静室吐纳。")
                    return False
        sched["progress"] = rem_prog
        _tick_schedule_duration(engine, st, xx, dt_eff)
        return False

    if mode == "craft":
        tid = str(sched.get("target_id") or "")
        recipe = CAT.CRAFT_RECIPE_MAP.get(tid)
        if not recipe:
            _advance_queue_or_meditate(engine, st, xx)
            return False
        if _find_matching_ingredients(xx, recipe) is None:
            _advance_queue_or_meditate(engine, st, xx, reason=f"⚠️ 「{recipe['name']}」材料不足，已切回静室吐纳。")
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
            codex_alch_bonus = calc_codex_bonuses(xx)["alchemy_bonus_pct"] / 100.0
            for _ in range(max_cycles):
                pref = _normalize_craft_pref(xx.get("craft_quality_pref"))
                ing = _find_matching_ingredients(xx, recipe, pref=pref)
                if ing is None:
                    if done_cnt > 0:
                        _inc_commission(xx, "craft", done_cnt)
                    _advance_queue_or_meditate(engine, st, xx, reason=f"⚠️ 「{recipe['name']}」指定品质材料耗尽，已切回静室吐纳。")
                    return False
                tot_rank = 0.0
                tot_mat_qty = 0
                for iid, r_qty in ing.items():
                    taken = _consume_item_by_pref(xx, iid, int(r_qty), pref)
                    for t_q, t_c in taken:
                        tot_rank += float(CAT.QUALITIES.get(t_q, CAT.QUALITIES["common"]).get("rank", 1)) * int(t_c)
                        tot_mat_qty += int(t_c)
                avg_mat_rank = (tot_rank / tot_mat_qty) if tot_mat_qty > 0 else 1.0
                mat_bonus = max(0.0, avg_mat_rank - 1.0)
                sk_lv = int((xx["life_skills"].get(sk) or {}).get("lv", 1))
                _award_life_xp(xx, sk, int(recipe["xp"]), engine=engine)
                done_cnt += 1

                _, ws_qb, ws_sr, _ = _workshop_bonuses(xx, str(recipe.get("station") or sk))
                if recipe.get("gear_spec"):
                    qual = _roll_craft_quality(sk_lv, int(recipe["req_lv"]), avg_mat_rank=avg_mat_rank, workshop_qual_bonus=ws_qb)
                    gear = _craft_real_equipment(engine, st, recipe, qual)
                    xx["guide8"]["counters"]["forged_once"] += 1
                    engine._log(f"⚒️ 锻造成功：获得【{gear['tier']}】{gear['name']}（攻+{gear['atk']} 防+{gear['def']} 血+{gear['hp']}）")
                elif recipe["station"] == "alchemy":
                    out_id, out_q_cnt, qual, alch_ok = _resolve_alchemy_output(
                        recipe, sk_lv, avg_mat_rank, codex_alch_bonus, ws_sr, ws_qb,
                        sect_alch_rate=float(xx.get("_sect_alch_rate_pct", 0.0)) / 100.0,
                        sect_alch_double=float(xx.get("_sect_alch_double_pct", 0.0)) / 100.0,
                    )
                    add_item(xx, r_stage, out_id, out_q_cnt, qual)
                    if recipe.get("output_id") == "pill_cult_t1" and (out_id == "pill_cult_t1" or (alch_ok and out_id == "inferior_pill")):
                        xx["guide8"]["counters"]["crafted_cult_pill"] += 1
                else:
                    qual = _roll_craft_quality(sk_lv, int(recipe["req_lv"]), avg_mat_rank=avg_mat_rank)
                    add_item(xx, r_stage, recipe["output_id"], int(recipe["output_qty"]), qual)
                    if sk == "forge":
                        xx["guide8"]["counters"]["forged_once"] += 1

            if done_cnt > 0:
                _inc_commission(xx, "craft", done_cnt)
            if rem_cnt > 0:
                sched["remaining_count"] = max(0, rem_cnt - done_cnt)
                if sched["remaining_count"] <= 0:
                    sched["progress"] = 0.0
                    _advance_queue_or_meditate(engine, st, xx, reason=f"✅ 「{recipe['name']}」加工完成，已切回静室吐纳。")
                    return False
        sched["progress"] = rem_prog
        _tick_schedule_duration(engine, st, xx, dt_eff)
        return False

    if mode == "hunt":
        if st.get("boss_battle") or st.get("endless_active"):
            return False
        _execute_hunt_step(engine, st, xx, stats, dt_eff, now)
        _tick_schedule_duration(engine, st, xx, dt_eff)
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
    beast_el = area_beast_element(area_id)

    avg_atk = (float(stats["dc_min"]) + float(stats["dc_max"])) * 0.5
    el_mult = 1.25 if (primary and CAT.ELEMENT_CTR.get(primary) == beast_el) else (
        0.85 if (primary and CAT.ELEMENT_CTR.get(beast_el) == primary) else 1.0
    )
    mer_mult = 1.20 if primary else 1.0
    eff_dps = max(1.0, avg_atk * 1.35 * el_mult * mer_mult)
    hits_to_kill = max(1.0, math.ceil(float(area["hp"]) / eff_dps))
    sec_per_kill = max(2.2, hits_to_kill * 1.15 + 1.0)
    kills_per_hr = round(3600.0 / sec_per_kill, 1)

    exp_per_hr, _ = calc_cult_exp_per_hr(st, mode="hunt", area_id=area_id)
    gold_per_hr = int(round(kills_per_hr * float(area["gold"])))

    # Incoming DPS vs HP pill sustainability
    k_def = max(50.0, float(BC.STAGE_ANCHORS[r_stage]["base_def"]) * 3.5)
    mit = k_def / (k_def + float(stats["ac_max"]))
    g_mult = 1.15 if (primary and CAT.ELEMENT_CTR.get(beast_el) == primary) else (
        0.85 if (primary and CAT.ELEMENT_CTR.get(primary) == beast_el) else 1.0
    )
    raw_hit = float(area.get("atk", 5)) * mit * g_mult
    if area_id == "0:稻草人":
        raw_hit *= 0.52
    dmg_per_hit = max(0.35, raw_hit)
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
    dmg_per_sec = dmg_per_hr / 3600.0
    if dmg_per_sec < max_hp * 0.015:
        risk_level = "安稳"
    elif dmg_per_sec < max_hp * 0.045:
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
    """24h 100% equivalent offline simulation respecting offline_mode (wander / meditate / rest)."""
    ts = time.time() if now is None else float(now)
    xx = ensure_xx_state(st, now=ts)
    _refill_daily_quota(xx, int(st.get("realm_stage", 0)))
    _refresh_daily_commissions(xx)

    elapsed = max(0.0, min(OFFLINE_CAP_SEC, float(offline_sec)))
    if elapsed < 60.0:
        return {"elapsed_sec": int(elapsed), "minutes": 0, "exp": 0, "gold": 0, "kills": 0, "items": [], "summary": "离线不足 1 分钟"}

    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    sub_l = max(1, int(st.get("sub_layer", 1)))
    off_mode = str(xx.get("offline_mode") or "wander")
    sched = xx["schedule"]
    start_mode = str(sched.get("mode") or "meditate")
    mins = int(elapsed // 60)

    # Mode 1: rest (静候不做事) — only decay dan_poison and recover HP/MP
    if off_mode == "rest":
        xx["combat"]["dan_poison"] = max(0.0, float(xx["combat"].get("dan_poison", 0.0)) - elapsed)
        stats = engine._stats()
        st["hp"] = int(stats["max_hp"])
        xx["combat"]["mp"] = max_mp_for(r_stage, sub_l)
        report = {
            "elapsed_sec": int(elapsed),
            "minutes": mins,
            "mode": "rest",
            "offline_mode": "rest",
            "exp": 0,
            "gold": 0,
            "kills": 0,
            "items": [],
            "skills_xp": {},
            "summary": f"离线 {mins} 分钟（静候不做事）：丹毒已散、气血剑意悉数回满",
            "settled_at": ts,
        }
        xx["offline_last_report"] = report
        st["last_offline_claim_ts"] = ts
        engine._log("🌙 " + report["summary"])
        return report

    # Mode 2: meditate (闭关吐纳修心) — dedicated closed-door meditation (+10% EXP & art proficiency)
    if off_mode == "meditate":
        exp_hr, _ = calc_cult_exp_per_hr(st, mode="meditate")
        tot_exp = _grant_xx_exp(engine, st, (exp_hr * 1.10 / 3600.0) * elapsed)
        cult = xx["cult"]
        _award_cult_art_xp(xx, r_stage, 0.08 * elapsed, engine=None)
        _inc_commission(xx, "meditate", 1)
        xx["combat"]["dan_poison"] = max(0.0, float(xx["combat"].get("dan_poison", 0.0)) - elapsed)
        report = {
            "elapsed_sec": int(elapsed),
            "minutes": mins,
            "mode": "meditate",
            "offline_mode": "meditate",
            "exp": int(tot_exp),
            "gold": 0,
            "kills": 0,
            "items": [],
            "skills_xp": {},
            "summary": f"离线 {mins} 分钟（闭关吐纳修心 +10%）：修为 +{tot_exp} · 功法熟练 Lv.{cult['art_lv']}",
            "settled_at": ts,
        }
        xx["offline_last_report"] = report
        st["last_offline_claim_ts"] = ts
        engine._log("🌙 " + report["summary"])
        return report

    # Mode 3: wander (离线游历采掘) — schedule + queue + wandering gather bonus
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
                if sk == "treasure":
                    for _ in range(min(do_n, 240)):
                        _resolve_treasure_drop(engine, st, xx, node, r_stage, sk_lv, log_it=False)
                    items_gained[node["item_id"]] = items_gained.get(node["item_id"], 0) + do_n
                else:
                    # Sampled quality distribution matching online gather
                    off_tb = _equipped_tool_qual_bonus(xx, sk)
                    sample_n = min(do_n, 200)
                    q_counts: dict[str, int] = {}
                    for _ in range(sample_n):
                        q_r = _roll_gather_quality(sk_lv, tool_qual_bonus=off_tb)
                        q_counts[q_r] = q_counts.get(q_r, 0) + 1
                    scale = do_n / float(sample_n)
                    rem_alloc = do_n
                    for idx_q, (q_k, q_v) in enumerate(q_counts.items()):
                        cnt_q = rem_alloc if idx_q == len(q_counts) - 1 else max(1, int(round(q_v * scale)))
                        cnt_q = min(rem_alloc, cnt_q)
                        if cnt_q > 0:
                            add_item(xx, r_stage, node["item_id"], cnt_q, q_k, prefer_warehouse=True)
                            rem_alloc -= cnt_q
                    items_gained[node["item_id"]] = items_gained.get(node["item_id"], 0) + do_n
                if node.get("bonus_item_id"):
                    b_cnt = int(round(do_n * float(node.get("bonus_chance", 0.0))))
                    if b_cnt > 0:
                        add_item(xx, r_stage, node["bonus_item_id"], b_cnt, "common", prefer_warehouse=True)
                        items_gained[node["bonus_item_id"]] = items_gained.get(node["bonus_item_id"], 0) + b_cnt
                xp_g = do_n * int(node["xp"])
                _award_life_xp(xx, sk, xp_g)
                skills_xp[sk] = skills_xp.get(sk, 0) + xp_g
                _inc_commission(xx, "gather", do_n)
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
            sk_lv = int((xx["life_skills"].get(sk) or {}).get("lv", 1))
            craft_pref = _normalize_craft_pref(xx.get("craft_quality_pref"))
            for _ in range(min(max_n, 2000)):
                ing = _find_matching_ingredients(xx, recipe, pref=craft_pref)
                if ing is None:
                    break
                consumed_ranks: list[int] = []
                for iid, iq in ing.items():
                    taken = _consume_item_by_pref(xx, iid, int(iq), craft_pref)
                    for q_u, q_c in taken:
                        rk = int(CAT.QUALITIES.get(q_u, CAT.QUALITIES["common"])["rank"])
                        consumed_ranks.extend([rk] * q_c)
                avg_rk = (sum(consumed_ranks) / len(consumed_ranks)) if consumed_ranks else 1.0
                done_n += 1
                _, off_ws_qb, off_ws_sr, _ = _workshop_bonuses(xx, str(recipe.get("station") or sk))
                if recipe.get("gear_spec"):
                    out_q = _roll_craft_quality(sk_lv, int(recipe["req_lv"]), avg_mat_rank=avg_rk, workshop_qual_bonus=off_ws_qb)
                    _craft_real_equipment(engine, st, recipe, out_q)
                    xx["guide8"]["counters"]["forged_once"] += 1
                elif recipe["station"] == "alchemy":
                    off_codex_alch = calc_codex_bonuses(xx)["alchemy_bonus_pct"] / 100.0
                    out_id, out_q_cnt, out_q, alch_ok = _resolve_alchemy_output(
                        recipe, sk_lv, avg_rk, off_codex_alch, off_ws_sr, off_ws_qb,
                        sect_alch_rate=float(xx.get("_sect_alch_rate_pct", 0.0)) / 100.0,
                        sect_alch_double=float(xx.get("_sect_alch_double_pct", 0.0)) / 100.0,
                    )
                    add_item(xx, r_stage, out_id, out_q_cnt, out_q, prefer_warehouse=True)
                    items_gained[out_id] = items_gained.get(out_id, 0) + out_q_cnt
                    if alch_ok and out_id == "pill_cult_t1":
                        xx["guide8"]["counters"]["crafted_cult_pill"] += 1
                else:
                    out_q = _roll_craft_quality(sk_lv, int(recipe["req_lv"]), avg_mat_rank=avg_rk, workshop_qual_bonus=off_ws_qb)
                    add_item(xx, r_stage, recipe["output_id"], int(recipe["output_qty"]), out_q, prefer_warehouse=True)
                    items_gained[recipe["output_id"]] = items_gained.get(recipe["output_id"], 0) + int(recipe["output_qty"])
                    if sk == "forge":
                        xx["guide8"]["counters"]["forged_once"] += 1
            used_sec = done_n * cyc
            if done_n > 0:
                xp_g = done_n * int(recipe["xp"])
                _award_life_xp(xx, sk, xp_g)
                skills_xp[sk] = skills_xp.get(sk, 0) + xp_g
                _inc_commission(xx, "craft", done_n)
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
                # Elemental XP, codex, commission & monster mats + meat
                p_el = xx["sword_elements"].get("primary") or "metal"
                _award_element_xp(xx, p_el, kills * (10 + r_stage * 6))
                if kills > 0:
                    _record_codex_mob(xx, area_id)
                    _inc_commission(xx, "hunt", kills)
                    bone = "beast_bone" if r_stage == 0 else ("hard_bone" if r_stage == 1 else "spirit_bone")
                    meat = "beast_meat" if r_stage == 0 else ("hard_meat" if r_stage == 1 else "spirit_meat")
                    b_qty = max(1, int(round(kills * 0.40)))
                    add_item(xx, r_stage, bone, b_qty, "common", prefer_warehouse=True)
                    items_gained[bone] = items_gained.get(bone, 0) + b_qty
                    m_qty = int(round(kills / 6.0))
                    if m_qty > 0:
                        add_item(xx, r_stage, meat, m_qty, "common", prefer_warehouse=True)
                        items_gained[meat] = items_gained.get(meat, 0) + m_qty
                rem_sec -= hunt_sec
            if rem_sec > 60.0:
                _advance_queue_or_meditate(engine, st, xx)
                continue
            break

        # Meditate + offline wandering bonus if idle
        tot_exp += _grant_xx_exp(engine, st, (exp_hr / 3600.0) * rem_sec)
        cult = xx["cult"]
        _award_cult_art_xp(xx, r_stage, 0.08 * rem_sec, engine=None)
        _inc_commission(xx, "meditate", 1)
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

    # Parallel Sword Soul offline gathering (inherits equipped tool speed & high-quality drop bonus!)
    sw_off = xx.get("soul_worker") or {}
    sw_off_awakened = (r_stage >= 2) and (int(sw_off.get("quest_stage", 0)) >= len(CAT.SWORD_SOUL_QUEST_STAGES))
    if sw_off_awakened and str(sw_off.get("mode") or "idle") == "gather":
        sw_node = CAT.GATHER_NODE_MAP.get(str(sw_off.get("target_id") or ""))
        if sw_node and r_stage >= int(sw_node["req_stage"]):
            sw_eff_off = _sword_soul_eff(int((st.get("flying_sword") or {}).get("forge_lv", 0)))
            sw_cyc_off = max(1.0, calc_gather_cycle_sec(xx, sw_node) / sw_eff_off)
            sw_runs = min(2000, int(elapsed // sw_cyc_off))
            if sw_runs > 0:
                sw_sk = sw_node["skill"]
                sw_sk_lv = int((xx["life_skills"].get(sw_sk) or {}).get("lv", 1))
                sw_tb_off = _equipped_tool_qual_bonus(xx, sw_sk)
                for _ in range(sw_runs):
                    if sw_sk == "treasure":
                        res_t = _resolve_treasure_drop(engine, st, xx, sw_node, r_stage, sw_sk_lv, log_it=False)
                        tiid = str(res_t.get("item_id") or "")
                        tqty = int(res_t.get("qty", 1))
                        if tiid:
                            items_gained[tiid] = items_gained.get(tiid, 0) + tqty
                    else:
                        q_roll = _roll_gather_quality(sw_sk_lv, tool_qual_bonus=sw_tb_off)
                        add_item(xx, r_stage, sw_node["item_id"], 1, q_roll, prefer_warehouse=True)
                        items_gained[sw_node["item_id"]] = items_gained.get(sw_node["item_id"], 0) + 1
                _award_life_xp(xx, sw_sk, int(sw_node["xp"]) * sw_runs, engine=engine)
                skills_xp[sw_sk] = skills_xp.get(sw_sk, 0) + int(sw_node["xp"]) * sw_runs
                _inc_commission(xx, "gather", sw_runs)
                sw_off["total_done"] = int(sw_off.get("total_done", 0)) + sw_runs

    xx["combat"]["dan_poison"] = max(0.0, float(xx["combat"].get("dan_poison", 0.0)) - elapsed)
    report = {
        "elapsed_sec": int(elapsed),
        "minutes": mins,
        "mode": start_mode,
        "offline_mode": off_mode,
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
            wh_ready = (
                int(cnt.get("deposited", 0)) >= 1
                or wh_used_slots(xx) >= 2
                or (int(cnt.get("herb_gathered", 0)) >= 1 and int(cnt.get("wood_gathered", 0)) >= 1 and wh_used_slots(xx) >= 1)
            )
            cur, goal = (1 if wh_ready else 0), 1
        elif sid == "g5_alchemy":
            cur, goal = (1 if int(cnt.get("crafted_cult_pill", 0)) >= 1 else 0), 1
        elif sid == "g6_meditate":
            pill_ok = int(cnt.get("consumed_cult_pill", 0)) >= 1
            med_ok = int(cnt.get("meditated", 0)) >= 1 or xx["schedule"].get("mode") == "meditate"
            cur, goal = (1 if (pill_ok and med_ok) else 0), 1
        elif sid == "g7_meridian":
            bg_pol = (xx.get("bagua") or {}).get("polarity")
            mer_done = bool(bg_pol) or bool(se.get("chosen") and se.get("primary") and se.get("secondary"))
            cur, goal = (1 if mer_done else 0), 1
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
    _refill_daily_quota(xx, int(st.get("realm_stage", 0)))
    _refresh_daily_commissions(xx)
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    sub_l = max(1, int(st.get("sub_layer", 1)))
    extra: dict = {}

    # 1. xx_schedule_set
    if act == "xx_schedule_set":
        mode = str(body.get("mode") or "meditate").strip()
        if mode not in ("meditate", "hunt", "gather", "craft"):
            raise ValueError("不支持的日程活动类型")
        target_id = str(body.get("target_id") or "").strip()
        duration_sec = _parse_duration_sec(body)
        count = 0 if duration_sec > 0 else max(0, int(body.get("count", 0) or 0))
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
            if body.get("mat_quality") is not None:
                xx["craft_quality_pref"] = _normalize_craft_pref(body.get("mat_quality"))
            rec = CAT.CRAFT_RECIPE_MAP.get(target_id)
            if not rec:
                raise ValueError("未找到对应的加工配方")
            sk_lv = int((xx["life_skills"].get(rec["skill"]) or {}).get("lv", 1))
            if r_stage < int(rec["req_stage"]):
                raise ValueError(f"境界不足，无法加工「{rec['name']}」")
            if sk_lv < int(rec["req_lv"]):
                raise ValueError(f"技能等级不足（需 Lv.{rec['req_lv']}，当前 Lv.{sk_lv}）")
            if not as_queue and _find_matching_ingredients(xx, rec) is None:
                raise ValueError(f"所选品质材料不足，无法开始「{rec['name']}」")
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
            q_max = queue_max_len(xx, now=now)
            if len(q) >= q_max:
                raise ValueError(f"日程队列已满（最多 {q_max} 项）")
            q.append({
                "mode": mode,
                "target_id": target_id,
                "count": count,
                "duration_sec": duration_sec,
                "loop": loop,
                "label": label,
            })
            tag = f"{duration_sec / 3600.0:.1f}小时".replace(".0小时", "小时") if duration_sec > 0 else (f"×{count}次" if count > 0 else "持续")
            return True, f"已将「{label}（{tag}）」加入排程（第 {len(q)} 位）", extra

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
                "remaining_sec": float(sched.get("remaining_sec", 0.0) or 0.0),
                "orig_duration_sec": float(sched.get("orig_duration_sec", 0.0) or 0.0),
                "loop": bool(sched.get("loop", False)),
            }

        sched["mode"] = mode
        sched["target_id"] = target_id
        sched["label"] = label
        sched["progress"] = 0.0
        sched["cycle_sec"] = cycle_sec
        sched["remaining_count"] = count
        sched["orig_count"] = count
        sched["remaining_sec"] = duration_sec
        sched["orig_duration_sec"] = duration_sec
        sched["loop"] = loop
        sched["retreat_resume"] = None
        xx["combat"]["resting_in_hunt"] = False
        _sync_legacy_mode_flags(st, mode, target_id)
        if mode == "meditate":
            xx["guide8"]["counters"]["meditated"] += 1
            _inc_commission(xx, "meditate", 1)
        dur_tag = (
            f"（定时 {duration_sec / 3600.0:.1f} 小时）".replace(".0 小时", " 小时")
            if duration_sec > 0
            else (f"（目标 {count} 次）" if count > 0 else "（持续进行）")
        )
        engine._log(f"🗓️ 日程切换：「{label}」{dur_tag}")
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
        sched["remaining_sec"] = float(sh.get("remaining_sec", 0.0) or 0.0)
        sched["orig_duration_sec"] = float(sh.get("orig_duration_sec", 0.0) or 0.0)
        sched["loop"] = bool(sh.get("loop", False))
        sched["shelved"] = new_shelf
        sched["retreat_resume"] = None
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
        sched["label"] = "静室吐纳"
        sched["progress"] = 0.0
        sched["cycle_sec"] = 3.0
        sched["remaining_count"] = 0
        sched["remaining_sec"] = 0.0
        sched["orig_duration_sec"] = 0.0
        sched["loop"] = False
        sched["retreat_resume"] = None
        _sync_legacy_mode_flags(st, "meditate", "", clear_special=False)
        xx["guide8"]["counters"]["meditated"] += 1
        _inc_commission(xx, "meditate", 1)
        return True, "已暂停当前工作并切回【静室吐纳】（原任务进度已自动搁置保留）", extra

    # 4. xx_schedule_queue_del
    if act == "xx_schedule_queue_del":
        idx = int(body.get("index", -1))
        q = xx["schedule"].setdefault("queue", [])
        if idx < 0 or idx >= len(q):
            raise ValueError("队列索引无效")
        removed = q.pop(idx)
        return True, f"已从日程队列移除「{removed.get('label', '任务')}」", extra

    # 4b. xx_schedule_queue_reorder (drag-and-drop / up-down sort)
    if act == "xx_schedule_queue_reorder":
        q = xx["schedule"].setdefault("queue", [])
        from_idx = int(body.get("from_index", -1))
        to_idx = int(body.get("to_index", -1))
        if from_idx < 0 or from_idx >= len(q) or to_idx < 0 or to_idx >= len(q):
            raise ValueError("队列排序索引无效")
        if from_idx != to_idx:
            item = q.pop(from_idx)
            q.insert(to_idx, item)
        return True, "已调整排程顺序", extra

    # 4c. xx_schedule_queue_update (edit count or duration_hours in place)
    if act == "xx_schedule_queue_update":
        q = xx["schedule"].setdefault("queue", [])
        idx = int(body.get("index", -1))
        if idx < 0 or idx >= len(q):
            raise ValueError("队列索引无效")
        item = q[idx]
        dur_sec = _parse_duration_sec(body)
        if dur_sec > 0:
            item["duration_sec"] = dur_sec
            item["count"] = 0
        elif body.get("count") is not None:
            item["duration_sec"] = 0.0
            item["count"] = max(0, int(body.get("count", 0) or 0))
        if body.get("loop") is not None:
            item["loop"] = bool(body.get("loop"))
        return True, f"已更新「{item.get('label', '排程')}」目标设定", extra

    # 4d. xx_schedule_queue_clear
    if act == "xx_schedule_queue_clear":
        xx["schedule"]["queue"] = []
        return True, "已清空待办排程队列", extra

    # 4d2. xx_schedule_auto_preview (智能作息排期实时预演，只读不改状态)
    if act == "xx_schedule_auto_preview":
        goal = str(body.get("goal") or "smart").strip().lower()
        hours = body.get("hours", 8)
        tail_continue = bool(body.get("tail_continue", False))
        plan = _SS.build_smart_schedule(
            engine,
            st,
            xx,
            _ss_facade(),
            CAT,
            BC,
            goal=goal,
            hours=hours,
            tail_continue=tail_continue,
            now=now,
        )
        extra["auto_schedule_plan"] = plan
        return True, "", extra

    # 4d3. xx_schedule_auto_apply (一键应用智能作息排期到日程)
    if act == "xx_schedule_auto_apply":
        goal = str(body.get("goal") or "smart").strip().lower()
        hours = body.get("hours", 8)
        tail_continue = bool(body.get("tail_continue", False))
        apply_mode = str(body.get("apply_mode") or "replace_start").strip().lower()
        if apply_mode not in ("replace_start", "replace_queue", "append_queue"):
            apply_mode = "replace_start"

        plan = _SS.build_smart_schedule(
            engine,
            st,
            xx,
            _ss_facade(),
            CAT,
            BC,
            goal=goal,
            hours=hours,
            tail_continue=tail_continue,
            now=now,
        )
        steps = list(plan.get("steps") or [])
        if not steps:
            raise ValueError("未能生成有效排程，请先解锁至少一项采集或斩妖区域")

        sched = xx["schedule"]
        q_max = queue_max_len(xx, now=now)

        def _to_queue_entry(s: dict) -> dict:
            return {
                "mode": str(s["mode"]),
                "target_id": str(s.get("target_id") or ""),
                "count": int(s.get("count", 0) or 0),
                "duration_sec": float(s.get("duration_sec", 0.0) or 0.0),
                "loop": False,
                "label": str(s.get("label") or _schedule_label(str(s["mode"]), str(s.get("target_id") or ""))),
            }

        if apply_mode == "replace_start":
            first = steps[0]
            rest = steps[1 : 1 + q_max]
            cur_m = str(sched.get("mode") or "meditate")
            cur_t = str(sched.get("target_id") or "")
            if cur_m != "meditate" and (cur_m != first["mode"] or cur_t != str(first.get("target_id") or "")):
                sched["shelved"] = {
                    "mode": cur_m,
                    "target_id": cur_t,
                    "label": str(sched.get("label") or _schedule_label(cur_m, cur_t)),
                    "progress": float(sched.get("progress", 0.0)),
                    "cycle_sec": float(sched.get("cycle_sec", 3.0)),
                    "remaining_count": int(sched.get("remaining_count", 0)),
                    "orig_count": int(sched.get("orig_count", sched.get("remaining_count", 0))),
                    "remaining_sec": float(sched.get("remaining_sec", 0.0) or 0.0),
                    "orig_duration_sec": float(sched.get("orig_duration_sec", 0.0) or 0.0),
                    "loop": bool(sched.get("loop", False)),
                }
            f_mode = str(first["mode"])
            f_tid = str(first.get("target_id") or "")
            f_dur = float(first.get("duration_sec", 0.0) or 0.0)
            f_cnt = int(first.get("count", 0) or 0)
            f_cyc = 3.0
            if f_mode == "gather" and f_tid in CAT.GATHER_NODE_MAP:
                f_cyc = calc_gather_cycle_sec(xx, CAT.GATHER_NODE_MAP[f_tid])
            elif f_mode == "craft" and f_tid in CAT.CRAFT_RECIPE_MAP:
                f_cyc = calc_craft_cycle_sec(xx, CAT.CRAFT_RECIPE_MAP[f_tid])
            sched["mode"] = f_mode
            sched["target_id"] = f_tid
            sched["label"] = str(first.get("label") or _schedule_label(f_mode, f_tid))
            sched["progress"] = 0.0
            sched["cycle_sec"] = f_cyc
            sched["remaining_count"] = f_cnt
            sched["orig_count"] = f_cnt
            sched["remaining_sec"] = f_dur
            sched["orig_duration_sec"] = f_dur
            sched["loop"] = False
            sched["queue"] = [_to_queue_entry(s) for s in rest]
            xx["combat"]["resting_in_hunt"] = False
            _sync_legacy_mode_flags(st, f_mode, f_tid)
            msg = f"✨ 已启动智能作息「{first['label']}」，并排入后续 {len(rest)} 段作息（共 {plan['total_text']}）！"
        elif apply_mode == "replace_queue":
            sched["queue"] = [_to_queue_entry(s) for s in steps[:q_max]]
            msg = f"✨ 已更新智能待办队列（{len(sched['queue'])} 段 · 共 {plan['total_text']}），当前任务不受打断！"
        else:
            q = sched.setdefault("queue", [])
            free_slots = max(0, q_max - len(q))
            if free_slots <= 0:
                raise ValueError(f"日程队列已满（最多 {q_max} 项），请先清空或选覆盖排期")
            added = steps[:free_slots]
            for s in added:
                q.append(_to_queue_entry(s))
            msg = f"✨ 已向队尾追加 {len(added)} 段智能作息（当前队列 {len(q)}/{q_max}）！"

        engine._log(f"🗓️ {msg}")
        extra["auto_schedule_plan"] = plan
        return True, msg, extra

    # 4e. xx_wardrobe_buy & xx_wardrobe_equip
    if act == "xx_wardrobe_buy":
        sid = str(body.get("skin_id") or "").strip()
        spec = CAT.WARDROBE_SKIN_MAP.get(sid)
        if not spec:
            raise ValueError("未知华服款式")
        wd = xx.setdefault("wardrobe", {"owned": ["bamboo"], "equipped": "bamboo"})
        owned = list(dict.fromkeys(CAT.WARDROBE_DEFAULTS + (wd.get("owned") or [])))
        if sid in owned:
            wd["equipped"] = sid
            return True, f"已拥有「{spec['name']}」，已为你换上", extra
        cost_g = int(spec.get("cost_gold", 0))
        cost_xy = int(spec.get("cost_xianyu", 0))
        if cost_g > 0:
            if int(st.get("gold", 0)) < cost_g:
                raise ValueError(f"灵金不足（购置「{spec['name']}」需 {cost_g:,} 灵金）")
            st["gold"] = int(st.get("gold", 0)) - cost_g
        if cost_xy > 0:
            if int(xx.get("xianyu", 0)) < cost_xy:
                raise ValueError(f"仙玉不足（购置「{spec['name']}」需 {cost_xy:,} 仙玉）")
            xx["xianyu"] = int(xx.get("xianyu", 0)) - cost_xy
        owned.append(sid)
        wd["owned"] = owned
        wd["equipped"] = sid
        cost_str = f"{cost_xy:,} 仙玉" if cost_xy > 0 else f"{cost_g:,} 灵金"
        engine._log(f"👘 购置华服「{spec['name']}」（耗 {cost_str}），已自动穿戴！")
        return True, f"已购置并换上「{spec['name']}」！", extra

    if act == "xx_wardrobe_equip":
        sid = str(body.get("skin_id") or "").strip()
        spec = CAT.WARDROBE_SKIN_MAP.get(sid)
        if not spec:
            raise ValueError("未知华服款式")
        wd = xx.setdefault("wardrobe", {"owned": ["bamboo"], "equipped": "bamboo"})
        owned = list(dict.fromkeys(CAT.WARDROBE_DEFAULTS + (wd.get("owned") or [])))
        if sid not in owned:
            raise ValueError(f"尚未购置「{spec['name']}」，请先解锁后再穿戴")
        if "dyes" in body:
            # 主衣、镶边、披帛、金饰、头饰，各自使用本套的五档染色。
            dyes = body["dyes"]
            if not isinstance(dyes, list) or len(dyes) != 5 or any(type(i) is not int or not 0 <= i < 5 for i in dyes):
                raise ValueError("无效的衣橱配色")
            wd.setdefault("dyes", {})[sid] = list(dyes)
        wd["owned"] = owned
        wd["equipped"] = sid
        return True, f"已换上华服「{spec['name']}」", extra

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
        wh_cap = warehouse_max_slots(xx)
        moved_types = 0
        moved_qty = 0
        for key, qty in list(inv.items()):
            q = int(qty)
            if q <= 0:
                inv.pop(key, None)
                continue
            if key in wh or wh_used_slots(xx) < wh_cap:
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
        res = add_item(xx, r_stage, iid, take, qual, prefer_warehouse=False, allow_warehouse_overflow=False)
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
            min_unit_q = 0.5 if qual == "inferior" else 1.0
            if q_avail + 1e-6 < min_unit_q:
                raise ValueError("今日修为丹额度已满，本次未消耗丹药（明日自动补给 50 剂）")
            max_edible = max(1, int((q_avail + 1e-6) // min_unit_q))
            qty = min(qty, max_edible)
            taken = consume_item(xx, iid, qty=qty, quality=qual, include_warehouse=True)
            if not taken:
                raise ValueError(f"「{spec['name']}」数量不足")
            total_gain = 0
            total_quota = 0.0
            consumed_actual = 0
            for q_used, q_cnt in taken:
                unit_q = 0.5 if q_used == "inferior" else 1.0
                if q_avail + 1e-6 < unit_q:
                    add_item(xx, r_stage, iid, q_cnt, q_used)
                    continue
                actual_cnt = min(q_cnt, int((q_avail + 1e-6) // unit_q))
                if actual_cnt < q_cnt:
                    add_item(xx, r_stage, iid, q_cnt - actual_cnt, q_used)
                if actual_cnt <= 0:
                    continue
                consumed_actual += actual_cnt
                cost_q = actual_cnt * unit_q
                q_avail = max(0.0, q_avail - cost_q)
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
            if consumed_actual <= 0:
                raise ValueError("今日修为丹额度已满，本次未消耗丹药")
            cult["cult_pill_quota"] = round(max(0.0, q_avail), 2)
            cult["cult_pill_used_today"] = round(float(cult.get("cult_pill_used_today", 0.0)) + total_quota, 2)
            realm_mult, over_stages, fit_realm = calc_cult_pill_realm_decay(int(spec.get("tier", 1)), r_stage)
            eff_total_gain = max(1, int(round(total_gain * realm_mult)))
            max_l_now = int(CAT.REALM_BREAK_TABLE[max(0, min(9, r_stage))]["layers"])
            sub_now = max(1, min(max_l_now, int(st.get("sub_layer", 1))))
            layer_need_now = CAT.get_layer_exp(r_stage, sub_now)
            ov_rate_before = calc_overflow_exp_rate(float(st.get("exp", 0)), layer_need_now)
            ov_pct_before = int(round(ov_rate_before * 100))
            gained = _add_raw_exp_with_manual_cap(engine, st, eff_total_gain)
            xx["guide8"]["counters"]["consumed_cult_pill"] += consumed_actual
            _inc_commission(xx, "meditate", 1)
            extra["exp_gain"] = gained
            extra["realm_decay_pct"] = int(round(realm_mult * 100))
            extra["overflow_rate_pct"] = ov_pct_before
            reasons: list[str] = []
            if over_stages > 0:
                reasons.append(f"高于{fit_realm} {over_stages} 境，药力衰减至 {int(round(realm_mult * 100))}%")
            if ov_pct_before < 100:
                reasons.append(f"修为溢出未突破，吸收衰减至 {ov_pct_before}%（建议先突破）")
            reason_txt = f"{'；'.join(reasons)}；" if reasons else ""
            return True, f"服用「{spec['name']}×{consumed_actual}」，修为 +{gained}（{reason_txt}余每日额度 {cult['cult_pill_quota']:.1f}）", extra

        if cat == "chest":
            use_tal = bool(body.get("use_talisman", False))
            need_tal = max(1, int(spec.get("appraise_need", 2)))
            c_tier = max(1, min(3, int(spec.get("chest_tier", 1))))
            if use_tal:
                if count_item(xx, "tal_appraise", include_warehouse=True) < need_tal:
                    raise ValueError(f"鉴宝符不足（启封「{spec['name']}」需 {need_tal} 张鉴宝符）")
                consume_item(xx, "tal_appraise", qty=need_tal, include_warehouse=True)
            consume_item(xx, iid, qty=1, quality=qual, include_warehouse=True)
            # Roll reward based on tier & whether appraise talismans were used
            if use_tal:
                # 玄玉密匣以 5 张鉴宝符启封时，有 0.8% 极稀概率开出天品 T4 稀世工具，6% 稀缺概率开出护炉防爆符
                if c_tier >= 3 and random.random() < 0.008:
                    rew_id = random.choice(CAT.RARE_TOOLS_T4)
                    rew_q = "epic"
                    rew_qty = 1
                elif c_tier >= 3 and random.random() < 0.06:
                    rew_id = "tal_furnace_guard"
                    rew_q = "epic"
                    rew_qty = 1
                else:
                    q_pool = (
                        ["uncommon", "uncommon", "rare", "epic"] if c_tier == 1
                        else (["rare", "rare", "epic", "epic", "legendary"] if c_tier == 2
                              else ["epic", "epic", "legendary", "legendary"])
                    )
                    rew_q = random.choice(q_pool)
                    r_pool = (
                        ["gem_qingtian", "gem_agate", "manual_sword_scroll"] if c_tier == 1
                        else (["gem_agate", "gem_pearl", "manual_sword_scroll", "exotic_ice"] if c_tier == 2
                              else (["gem_pearl", "gem_star", "manual_sword_scroll", "exotic_ice", "exotic_soil"] if r_stage >= 3
                                    else ["gem_pearl", "gem_agate", "manual_sword_scroll", "exotic_ice"]))
                    )
                    rew_id = random.choice(r_pool)
                    rew_qty = 1
            else:
                rew_q = random.choice(["common", "common", "uncommon"])
                r_pool = (
                    [("gem_qingtian", 1), ("cinnabar", 2), ("jade_shard", 2)] if c_tier == 1
                    else ([("gem_agate", 1), ("jade_shard", 3), ("cinnabar", 3)] if c_tier == 2
                          else [("gem_pearl", 1), ("manual_sword_scroll", 1), ("jade_shard", 4)])
                )
                rew_id, rew_qty = random.choice(r_pool)
            add_item(xx, r_stage, rew_id, rew_qty, rew_q)
            rew_nm = str((CAT.ITEMS.get(rew_id) or {}).get("name") or rew_id)
            q_nm = str((CAT.QUALITIES.get(rew_q) or {}).get("name") or "")
            mode_txt = f"以 {need_tal} 张鉴宝符启封" if use_tal else "徒手开启"
            engine._log(f"🎁 {mode_txt}「{spec['name']}」，获珍宝「{rew_nm}（{q_nm}）×{rew_qty}」！")
            return True, f"{mode_txt}「{spec['name']}」→ 获「{rew_nm}（{q_nm}）×{rew_qty}」", extra

        if cat == "manual":
            taken = consume_item(xx, iid, qty=1, quality=qual, include_warehouse=True)
            q_used = taken[0][0]
            q_m = float(CAT.QUALITIES[q_used]["mult"])
            cult = xx["cult"]
            art_gain = int(round(120.0 * q_m))
            lv_ups = _award_cult_art_xp(xx, r_stage, art_gain, engine=None)
            layer_bonus = max(15, int(round(CAT.get_layer_exp(r_stage, sub_l) * min(0.05, 0.018 * q_m))))
            exp_gained = _add_raw_exp_with_manual_cap(engine, st, layer_bonus)
            lv_txt = f"，功法精进 +{lv_ups} 级" if lv_ups > 0 else ""
            engine._log(f"📜 研读「{spec['name']}」，功法熟练 +{art_gain}，修为 +{exp_gained}{lv_txt}！")
            return True, f"研读「{spec['name']}」：功法熟练 +{art_gain}，修为 +{exp_gained}{lv_txt}", extra

        if cat in ("treasure", "exotic", "gift") or (cat == "mat" and int(spec.get("core_essence_gain", 0)) > 0):
            taken = consume_item(xx, iid, qty=1, quality=qual, include_warehouse=True)
            q_used = taken[0][0]
            q_m = float(CAT.QUALITIES[q_used]["mult"])
            base_txp = max(20, int(spec.get("temper_xp", 35)))
            gain_txp = max(15, int(round(base_txp * q_m)))
            fs = st.setdefault("flying_sword", {})
            cur_lv = max(0, int(fs.get("forge_lv", 0)))
            cur_exp = max(0, int(fs.get("temper_exp", 0))) + gain_txp
            leveled = 0
            while True:
                need = _sword_temper_need(cur_lv)
                if cur_exp >= need:
                    cur_exp -= need
                    cur_lv += 1
                    leveled += 1
                else:
                    break
            fs["forge_lv"] = cur_lv
            fs["temper_exp"] = cur_exp
            exp_tail = ""
            base_ce = int(spec.get("core_essence_gain", 0))
            if base_ce > 0:
                ce_gain = max(1, int(round(base_ce * max(1.0, q_m * 0.85))))
                st["core_essence"] = max(0, int(st.get("core_essence", 0))) + ce_gain
                exp_tail += f" · 剑格丹髓 +{ce_gain}"
            base_uexp = int(spec.get("use_exp", 0))
            if base_uexp > 0:
                exp_g = _add_raw_exp_with_manual_cap(engine, st, int(round(base_uexp * q_m)))
                exp_tail += f" · 修为 +{exp_g}"
            lv_txt = f"，本命飞剑晋升至 +{cur_lv}！" if leveled > 0 else f"（当前淬剑进度 {cur_exp}/{_sword_temper_need(cur_lv)}）"
            engine._log(f"🔥 使用「{spec['name']}」温养引仙剑，淬剑灵韵 +{gain_txp}{exp_tail}{lv_txt}")
            return True, f"使用「{spec['name']}」：淬剑灵韵 +{gain_txp}{exp_tail}{lv_txt}", extra

        if cat == "food":
            f_type = str(spec.get("food_type") or "")
            et_tw_f = st.get("endless_active") if isinstance(st.get("endless_active"), dict) and st["endless_active"].get("mode") == "tower" else None
            if f_type == "hp" and et_tw_f and int(et_tw_f.get("pill_limit", 0)) > 0 and int(et_tw_f.get("pills_used", 0)) >= int(et_tw_f["pill_limit"]):
                raise ValueError(f"本层受【断药禁制】限制，已达回血丹膳服用上限（{et_tw_f['pill_limit']} 份）！")
            taken = consume_item(xx, iid, qty=1, quality=qual, include_warehouse=True)
            q_used = taken[0][0]
            q_m = float(CAT.QUALITIES[q_used]["mult"])
            if f_type == "hp":
                max_hp = max(1, int(engine._stats()["max_hp"]))
                base_heal = float(spec.get("hp_val", 60)) + max_hp * float(spec.get("hp_pct", 0.0))
                miasma_m = 0.70 if (et_tw_f and "miasma" in (et_tw_f.get("affixes") or [])) else 1.0
                val = max(1, int(round(base_heal * q_m * miasma_m)))
                st["hp"] = min(max_hp, int(st.get("hp", max_hp)) + val)
                if et_tw_f and int(et_tw_f.get("pill_limit", 0)) > 0:
                    et_tw_f["pills_used"] = int(et_tw_f.get("pills_used", 0)) + 1
                _inc_commission(xx, "meditate", 1)
                extra["hp_healed"] = val
                return True, f"享用灵膳「{spec['name']}」，气血 +{val}", extra
            fb = xx.setdefault("food_buffs", {
                "combat_xp_pct": 0, "combat_xp_until": 0.0,
                "cult_exp_pct": 0, "cult_exp_until": 0.0,
            })
            dur_mult_map = {"inferior": 0.67, "common": 1.0, "uncommon": 1.17, "rare": 1.34, "epic": 1.67, "legendary": 2.0}
            dur = float(spec.get("duration_sec", 1800.0)) * float(dur_mult_map.get(q_used, 1.0))
            dur_min = max(10, int(round(dur / 60.0)))
            base_pct = float(spec.get("buff_pct", 15))
            eff_pct = int(round(base_pct * (1.0 if q_m <= 1.0 else min(1.35, 1.0 + (q_m - 1.0) * 0.25))))
            if f_type == "combat_xp":
                fb["combat_xp_pct"] = eff_pct
                fb["combat_xp_until"] = now + dur
                extra["food_buff"] = {"type": "combat_xp", "pct": eff_pct, "minutes": dur_min}
                return True, f"享用灵膳「{spec['name']}」，{dur_min}分钟内实战五行剑艺经验 +{eff_pct}%！", extra
            if f_type == "cult_exp":
                fb["cult_exp_pct"] = eff_pct
                fb["cult_exp_until"] = now + dur
                extra["food_buff"] = {"type": "cult_exp", "pct": eff_pct, "minutes": dur_min}
                return True, f"享用灵膳「{spec['name']}」，{dur_min}分钟内吐纳与行中修修为 +{eff_pct}%！", extra
            raise ValueError(f"「{spec['name']}」效果未定义")

        if cat in ("pill_hp", "pill_mp"):
            et_tw_p = st.get("endless_active") if isinstance(st.get("endless_active"), dict) and st["endless_active"].get("mode") == "tower" else None
            if cat == "pill_hp" and et_tw_p and int(et_tw_p.get("pill_limit", 0)) > 0 and int(et_tw_p.get("pills_used", 0)) >= int(et_tw_p["pill_limit"]):
                raise ValueError(f"本层受【断药禁制】限制，最多服用 {et_tw_p['pill_limit']} 颗回血丹（已用尽）！")
            comb = xx["combat"]
            comb["dan_poison"] = 0.0
            taken = consume_item(xx, iid, qty=1, quality=qual, include_warehouse=True)
            q_used = taken[0][0]
            q_m = float(CAT.QUALITIES[q_used]["mult"])
            _inc_commission(xx, "meditate", 1)
            if cat == "pill_hp":
                max_hp = max(1, int(engine._stats()["max_hp"]))
                base_h = float(spec["hp_val"]) + max_hp * float(spec.get("hp_pct", 0.0))
                miasma_m = 0.70 if (et_tw_p and "miasma" in (et_tw_p.get("affixes") or [])) else 1.0
                val = max(1, int(round(base_h * q_m * miasma_m)))
                st["hp"] = min(max_hp, int(st.get("hp", max_hp)) + val)
                if et_tw_p and int(et_tw_p.get("pill_limit", 0)) > 0:
                    et_tw_p["pills_used"] = int(et_tw_p.get("pills_used", 0)) + 1
                return True, f"服用「{spec['name']}」，气血 +{val}", extra
            m_mp = max_mp_for(r_stage, sub_l)
            base_m = float(spec["mp_val"]) + m_mp * float(spec.get("mp_pct", 0.0))
            val = max(1, int(round(base_m * q_m)))
            comb["mp"] = min(m_mp, int(comb.get("mp", m_mp)) + val)
            return True, f"服用「{spec['name']}」，剑意 +{val}", extra

        if cat == "talisman" and spec.get("element"):
            taken = consume_item(xx, iid, qty=1, quality=qual, include_warehouse=True)
            q_used = taken[0][0]
            q_m = float(CAT.QUALITIES.get(q_used, CAT.QUALITIES["common"])["mult"])
            bonus_pct = max(8, int(round(12.0 * q_m)))
            xx["combat"]["talisman_buff"] = {
                "id": iid,
                "name": spec["name"],
                "element": spec["element"],
                "bonus_pct": bonus_pct,
                "expires_at": now + 300.0,
            }
            return True, f"激活「{spec['name']}」，五行灵威 +{bonus_pct}% 持续 5 分钟！", extra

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
                    q_pm = float(CAT.QUALITIES.get(qual, CAT.QUALITIES["common"])["price_mult"])
                    unit_p = max(1, int(round(spec["price"] * q_pm * _npc_sell_rate_for(spec))))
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
        unit_p = max(1, int(round((spec["price"] if spec else 2) * CAT.QUALITIES.get(qual, CAT.QUALITIES["common"])["price_mult"] * _npc_sell_rate_for(spec))))
        gold_earned = unit_p * sell_n
        rem = have - sell_n
        if rem <= 0:
            bucket.pop(key, None)
        else:
            bucket[key] = rem
        st["gold"] = int(st.get("gold", 0)) + gold_earned
        extra["gold_earned"] = gold_earned
        rate_pct = int(round(_npc_sell_rate_for(spec) * 100))
        return True, f"出售「{(spec or {}).get('name', iid)}×{sell_n}」给仙镇商号（{rate_pct}%收购），灵金 +{gold_earned}", extra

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
        req_qual = str(body.get("quality") or "").strip()
        spec = CAT.ITEMS.get(iid)
        if not spec or spec.get("cat") != "tool":
            raise ValueError("无效的采集工具")
        slot = str(body.get("tool_slot") or spec["tool_slot"])
        if slot != spec["tool_slot"]:
            raise ValueError("工具槽位不匹配")
        if req_qual and req_qual in CAT.QUALITIES:
            if count_item(xx, iid, quality=req_qual, include_warehouse=True) <= 0:
                raise ValueError(f"未拥有「{CAT.QUALITIES[req_qual]['name']}·{spec['name']}」")
            taken = consume_item(xx, iid, qty=1, quality=req_qual, include_warehouse=True)
        else:
            if count_item(xx, iid, include_warehouse=True) <= 0:
                raise ValueError(f"未拥有「{spec['name']}」")
            # Default to equipping the highest quality copy owned
            best_q = None
            for qk in ("heavenly", "legendary", "epic", "rare", "uncommon", "common", "inferior"):
                if count_item(xx, iid, quality=qk, include_warehouse=True) > 0:
                    best_q = qk
                    break
            taken = consume_item(xx, iid, qty=1, quality=best_q, include_warehouse=True)
        used_q = taken[0][0] if taken else (req_qual or "common")
        tq_map = xx.setdefault("tools_qual", {"mine": "common", "wood": "common", "herb": "common", "fish": "common", "treasure": "common"})
        tlock_map = xx.setdefault("tools_heavenly_locked", {})
        tlock_stock = xx.setdefault("tools_locked_stock", {})
        old = xx["tools"].get(slot)
        old_q = str(tq_map.get(slot) or "common")
        old_was_locked = bool(tlock_map.get(slot))
        if old and old in CAT.ITEMS:
            add_item(xx, r_stage, old, 1, old_q, prefer_warehouse=True)
            if old_was_locked:
                ok_tk = f"{old}@{old_q}"
                tlock_stock[ok_tk] = int(tlock_stock.get(ok_tk, 0) or 0) + 1
        new_tk = f"{iid}@{used_q}"
        rem_owned_after = count_item(xx, iid, quality=used_q, include_warehouse=True)
        locked_in_stock = max(0, int(tlock_stock.get(new_tk, 0) or 0))
        if locked_in_stock > rem_owned_after:
            tlock_stock[new_tk] = max(0, locked_in_stock - 1)
            tlock_map[slot] = True
        else:
            tlock_map[slot] = False
        xx["tools"][slot] = iid
        tq_map[slot] = used_q
        eff_spd, eff_qb, _ = _equipped_tool_bonuses(xx, slot)
        q_nm = (CAT.QUALITIES.get(used_q) or {}).get("name", "凡品")
        qb_txt = f"，高品率 +{round(eff_qb * 100, 1)}%" if eff_qb > 0 else ""
        return True, f"已装备「{q_nm}·{spec['name']}」（采集提速 +{round(eff_spd * 100, 1)}%{qb_txt}）", extra

    # 14. xx_gear_enhance (High-Gold-Sink + Blessing Pity + Lucky Charm)
    if act == "xx_gear_enhance":
        target = str(body.get("slot_or_id") or "").strip()
        use_protect = bool(body.get("use_protect", False))
        use_lucky = bool(body.get("use_lucky", False))
        item = _find_gear_item(st, target)
        if not isinstance(item, dict):
            raise ValueError("未找到要强化的装备")
        cur_lv = int(item.get("enhance_lv", 0))
        if cur_lv >= 15:
            raise ValueError("该装备已强化至最高 +15")
        gt = max(1, int(item.get("gear_tier", 1)))
        _ensure_gear_base_stats(item)

        blessing = max(0, int(item.get("enhance_blessing", 0)))
        prev = enhance_cost_preview(cur_lv, gt, blessing=blessing, use_lucky=use_lucky)
        sand_id = prev["sand_id"]
        sand_need = int(prev["sand_need"])
        gold_need = int(prev["gold_need"])

        if count_item(xx, sand_id, include_warehouse=True) < sand_need:
            raise ValueError(f"强化砂不足（需 {CAT.ITEMS[sand_id]['name']}×{sand_need}）")
        if int(st.get("gold", 0)) < gold_need:
            raise ValueError(f"灵金不足（需 {gold_need} 灵金）")
        if use_protect and cur_lv >= 4:
            if count_item(xx, "tal_protect", include_warehouse=True) < 1:
                raise ValueError("未持有「护器符」")
        if use_lucky:
            if count_item(xx, "tal_lucky", include_warehouse=True) < 1:
                raise ValueError("未持有「天工幸运符」")

        if use_protect and cur_lv >= 4:
            consume_item(xx, "tal_protect", qty=1, include_warehouse=True)
        if use_lucky:
            consume_item(xx, "tal_lucky", qty=1, include_warehouse=True)
        consume_item(xx, sand_id, qty=sand_need, include_warehouse=True)
        st["gold"] = int(st.get("gold", 0)) - gold_need

        rate = float(prev["rate"])
        pity_triggered = blessing >= 100
        if pity_triggered or random.random() <= rate:
            item["enhance_lv"] = cur_lv + 1
            item["enhance_blessing"] = 0
            _sync_gear_enh_stats(item)
            extra["enhance_result"] = {
                "success": True,
                "downgraded": False,
                "enhance_lv": item["enhance_lv"],
                "blessing": 0,
                "rate_pct": prev["rate_pct"],
                "gold_cost": gold_need,
                "pity_triggered": pity_triggered,
            }
            pity_tag = "（满祝福必成！）" if pity_triggered else ""
            return True, f"✨ 强化成功{pity_tag}！「{item['name']}」升至 +{item['enhance_lv']}！", extra

        new_blessing = min(100, blessing + 20)
        item["enhance_blessing"] = new_blessing
        if cur_lv >= 4 and not use_protect:
            item["enhance_lv"] = max(4, cur_lv - 1)
            _sync_gear_enh_stats(item)
            extra["enhance_result"] = {
                "success": False,
                "downgraded": True,
                "enhance_lv": item["enhance_lv"],
                "blessing": new_blessing,
                "rate_pct": prev["rate_pct"],
                "gold_cost": gold_need,
                "pity_triggered": False,
            }
            return True, f"💨 强化失败，装备回落至 +{item['enhance_lv']}（祝福值 {new_blessing}/100，使用护器符可保底不掉级）", extra
        extra["enhance_result"] = {
            "success": False,
            "downgraded": False,
            "enhance_lv": cur_lv,
            "blessing": new_blessing,
            "rate_pct": prev["rate_pct"],
            "gold_cost": gold_need,
            "pity_triggered": False,
        }
        if cur_lv < 4:
            return True, f"💨 强化未成，+3 阶内安全无损维持 +{cur_lv}（祝福值 {new_blessing}/100）", extra
        return True, f"🛡️ 强化失败，护器符生效！装备稳固维持 +{cur_lv}（祝福值 {new_blessing}/100）", extra

    # 14b. xx_gear_transfer (Transfer enhancement level between gear items)
    if act == "xx_gear_transfer":
        from_ref = str(body.get("from_id") or "").strip()
        to_ref = str(body.get("to_id") or "").strip()
        from_item = _find_gear_item(st, from_ref)
        to_item = _find_gear_item(st, to_ref)
        if not isinstance(from_item, dict) or not isinstance(to_item, dict):
            raise ValueError("未找到要转移强化的源装备或目标装备")
        if from_item is to_item:
            raise ValueError("源装备与目标装备不可为同一件")
        from_lv = int(from_item.get("enhance_lv", 0))
        if from_lv <= 0:
            raise ValueError("源装备当前强化等级为 +0，无法转移")
        from_gt = max(1, int(from_item.get("gear_tier", 1)))
        to_gt = max(1, int(to_item.get("gear_tier", 1)))
        new_lv = from_lv if to_gt <= from_gt else max(1, from_lv - 1)
        to_cur_lv = int(to_item.get("enhance_lv", 0))
        if new_lv <= to_cur_lv:
            raise ValueError(f"目标装备强化等级（+{to_cur_lv}）不低于转移后等级（+{new_lv}），无需转移")
        cost_gold = 80 * from_lv
        if int(st.get("gold", 0)) < cost_gold:
            raise ValueError(f"灵金不足（强化转移需 {cost_gold} 灵金）")
        st["gold"] = int(st.get("gold", 0)) - cost_gold
        _ensure_gear_base_stats(from_item)
        _ensure_gear_base_stats(to_item)
        from_item["enhance_lv"] = 0
        from_item["enhance_blessing"] = 0
        _sync_gear_enh_stats(from_item)
        to_item["enhance_lv"] = new_lv
        to_item["enhance_blessing"] = 0
        _sync_gear_enh_stats(to_item)
        extra["transfer_result"] = {
            "from_id": from_item.get("id"),
            "to_id": to_item.get("id"),
            "from_lv": from_lv,
            "new_lv": new_lv,
            "cost_gold": cost_gold,
        }
        engine._log(f"🔄 强化转移：「{from_item['name']}」(+{from_lv} → +0) 灵纹渡入「{to_item['name']}」(+{new_lv})，耗 {cost_gold} 灵金。")
        return True, f"🔄 强化转移成功！「{to_item['name']}」已继承强化 +{new_lv}（消耗 {cost_gold} 灵金）", extra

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
        gt = max(1, int(item.get("gear_tier", 1)))
        slot_nm = str(item.get("slot") or "")
        aff_t = max(0, int(item.get("aff_tier", 0)))
        sand_id = "sand_t1" if gt <= 1 else ("sand_t2" if gt == 2 else "sand_t3")
        # Return slot-appropriate base material so hide/cloth robes can never print metal ingots!
        if slot_nm in ("道袍", "剑履", "腰带"):
            mat_id = "beast_hide" if gt <= 1 else ("hard_hide" if gt == 2 else "spirit_hide")
        elif slot_nm == "玉佩":
            mat_id = "jade_shard"
        else:
            mat_id = "bronze_ingot" if gt <= 1 else ("iron_ingot" if gt == 2 else "dark_iron_ingot")
        gold_cap = 4 * gt + aff_t * 3
        gold_g = max(2, min(int(item.get("melt_gold", gold_cap)), gold_cap))
        add_item(xx, r_stage, sand_id, 1, "common")
        add_item(xx, r_stage, mat_id, 1, "common")
        st["gold"] = int(st.get("gold", 0)) + gold_g
        return True, f"分解「{item['name']}」获得 {CAT.ITEMS[sand_id]['name']}×1、{CAT.ITEMS[mat_id]['name']}×1、灵金+{gold_g}", extra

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
        # Auto-equip primary & secondary basics into slots 0 & 1 and record in codex
        slots = se["active_slots"]
        slots[0] = f"{primary}_basic"
        _record_codex_spell(xx, f"{primary}_basic")
        if len(slots) > 1:
            slots[1] = f"{secondary}_basic"
            _record_codex_spell(xx, f"{secondary}_basic")
        _sync_realm_unlocked_spells(xx, r_stage)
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
        if layer <= 0:
            raise ValueError("基础剑诀无需升阶")
        if r_stage < int(sp["req_stage"]):
            raise ValueError(f"境界不足，需晋升至【{BC.REALMS[sp['req_stage']]['name']}】方可解锁")

        unl = _sync_realm_unlocked_spells(xx, r_stage)
        cur_rank = max(1, int(unl.get(sid, 1)))
        if cur_rank >= 5:
            raise ValueError(f"「{sp['name']}」已达最高 5 阶圆满")
        cost_gold = _spell_upgrade_gold_cost(sp, cur_rank)
        cur_gold = int(st.get("gold", 0))
        if cur_gold < cost_gold:
            raise ValueError(f"灵金不足：升至 {cur_rank + 1} 阶需 {cost_gold:,} 灵金（当前 {cur_gold:,}）")
        st["gold"] = cur_gold - cost_gold
        unl[sid] = cur_rank + 1
        _record_codex_spell(xx, sid)
        return True, f"✨ 「{sp['name']}」升阶至 {cur_rank + 1} 阶（消耗 {cost_gold:,} 灵金，剑诀威能 +8%）！", extra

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
        unl = _sync_realm_unlocked_spells(xx, r_stage)
        if int(unl.get(sid, 0)) <= 0 and sp["layer"] > 0:
            req_nm = BC.REALMS[int(sp["req_stage"])]["name"]
            raise ValueError(f"「{sp['name']}」需晋升至【{req_nm}】方可解锁装配")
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
        unl = _sync_realm_unlocked_spells(xx, r_stage)
        avail = [
            sp for sp in CAT.SWORD_SPELLS
            if not sp["passive"]
            and sp["element"] in (primary, secondary)
            and (sp["element"] != secondary or int(sp["layer"]) <= 2)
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
        next_lv = int(rec["refine"].get(stat, 0)) + 1
        cost_gold = 4000 * next_lv
        cur_gold = int(st.get("gold", 0))
        if cur_gold < cost_gold:
            raise ValueError(f"灵金不足：精研至 Lv.{next_lv} 需 {cost_gold:,} 灵金")
        st["gold"] = cur_gold - cost_gold
        rec["refine"][stat] = next_lv
        s_lbl = {"power": "威（伤害+3%）", "save": "省（耗意-3%）", "guard": "御（减伤+2%）"}[stat]
        return True, f"✨ {CAT.ELEMENTS[el]['name']}系飞剑精研「{s_lbl}」提升至 Lv.{rec['refine'][stat]}（消耗 {cost_gold:,} 灵金）！", extra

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
        break_gold = 60 + r_stage * 40
        st["gold"] = int(st.get("gold", 0)) + break_gold
        xx["cult"]["cap_notified_layer"] = ""
        # Restore HP & MP on breakthrough
        new_stats = engine._stats()
        st["hp"] = int(new_stats["max_hp"])
        xx["combat"]["mp"] = max_mp_for(r_stage, st["sub_layer"])

        r_name = engine._realm_display_name()
        engine._log(f"✨ 服「{pill_name}（{'+'.join(used_desc)}）」破境成功！晋升至【{r_name}】，赏灵金 +{break_gold}（保留溢出修为 {st['exp']}）")
        extra["new_sub_layer"] = st["sub_layer"]
        extra["overflow_exp"] = st["exp"]
        return True, f"破境成功！晋升至【{r_name}】", extra

    # 24. xx_sword_forge_xx — Unified Natal Sword tempering (kept compatible with ingot feeding)
    if act == "xx_sword_forge_xx":
        fs = st["flying_sword"]
        lv = max(0, int(fs.get("forge_lv", 0)))
        ingot_id, _, _ = CAT.sword_forge_ingot_for_lv(lv)
        ingot_qty = 1
        gold_cost = 25 + 18 * lv
        pref = _normalize_craft_pref(xx.get("craft_quality_pref"))
        eff_pref = _effective_item_craft_pref(xx, ingot_id, pref)
        exact_q = eff_pref if eff_pref in CAT.QUALITIES else None
        if count_item(xx, ingot_id, quality=exact_q, include_warehouse=True, respect_locks=True) < ingot_qty:
            raise ValueError(f"未锁定矿锭不足（需 {CAT.ITEMS[ingot_id]['name']}×{ingot_qty}）")
        if int(st.get("gold", 0)) < gold_cost:
            raise ValueError(f"灵金不足（需 {gold_cost} 灵金）")
        taken = _consume_item_by_pref(xx, ingot_id, ingot_qty, pref, strict=True)
        used_q = taken[0][0] if taken else "common"
        q_name = str(CAT.QUALITIES.get(used_q, CAT.QUALITIES["common"]).get("name", "凡品"))
        u_tp, u_sp = _DC.compute_mat_temper_unit(CAT.ITEMS[ingot_id], used_q)
        gain_exp = max(12, u_tp)
        st["gold"] = int(st.get("gold", 0)) - gold_cost

        cur_exp = max(0, int(fs.get("temper_exp", 0))) + gain_exp
        leveled = 0
        while cur_exp >= _sword_temper_need(lv):
            cur_exp -= _sword_temper_need(lv)
            lv += 1
            leveled += 1
        fs["forge_lv"] = lv
        fs["temper_exp"] = cur_exp
        fs["spirit"] = int(fs.get("spirit", 0)) + max(16, u_sp) + r_stage * 8
        st["core_essence"] = int(st.get("core_essence", 0)) + max(1, int(CAT.ITEMS[ingot_id].get("tier", 1)))
        engine._grant_sword_art_xp(20 + gain_exp // 2 + r_stage * 8)
        engine._add_spirit_sense(8 + (12 if leveled else 0))
        engine._sync_spirit_tier()
        xx["guide8"]["counters"]["forged_once"] += 1
        _inc_commission(xx, "craft", 1)
        _award_life_xp(xx, "forge", 12 + gain_exp // 4, engine=engine)
        if leveled > 0:
            r_title = _sword_rank_title(lv)
            engine._log(f"🔥 投入【{q_name}】{CAT.ITEMS[ingot_id]['name']}（+{gain_exp}灵韵），本命飞剑铸阶突破至 +{lv}（{r_title}）！八卦剑盘全属性增幅至 ×{_sword_bagua_amp(lv):.2f}！")
            return True, f"本命飞剑铸阶突破！升至 +{lv}（八卦盘 ×{_sword_bagua_amp(lv):.2f}）", extra
        need_now = _sword_temper_need(lv)
        engine._log(f"⚒️ 投入【{q_name}】{CAT.ITEMS[ingot_id]['name']}，本命剑胚灵韵 +{gain_exp}（{cur_exp}/{need_now}）")
        return True, f"铸剑灵韵 +{gain_exp}（{cur_exp}/{need_now}）", extra

    # 24b. xx_sword_feed_mat — Unified All-Basic-Materials Sword Furnace (ingot / ore / wood / herb / fish / mat / junk)
    if act == "xx_sword_feed_mat":
        item_id = str(body.get("item_id") or "").strip()
        spec = CAT.ITEMS.get(item_id)
        if not _DC.is_sword_feedable_spec(item_id, spec):
            raise ValueError("该物品不可投入铸剑熔炉（珍稀妖材、朱砂、符纸与灵露受保护）")
        pref = _normalize_craft_pref(xx.get("craft_quality_pref"))
        exact_q = pref if pref in CAT.QUALITIES else None
        avail = count_item(xx, item_id, quality=exact_q, include_warehouse=True, respect_locks=True)
        if avail <= 0:
            raise ValueError(f"当前品质筛选下暂无可投入的「{spec['name']}」")
        raw_qty = body.get("qty", 1)
        if str(raw_qty).lower() == "all":
            qty = min(avail, 500_000)
        else:
            qty = max(1, min(avail, min(500_000, int(raw_qty or 1))))
        taken = _consume_item_by_pref(xx, item_id, qty, pref)
        if not taken:
            raise ValueError(f"「{spec['name']}」库存不足或已锁定")
        used_qty = sum(int(c) for _, c in taken)
        tier = max(1, min(5, int(spec.get("tier", 1))))
        temper_gain = 0
        spirit_gain = 0
        for uq, ucnt in taken:
            u_tp, u_sp = _DC.compute_mat_temper_unit(spec, uq)
            temper_gain += u_tp * int(ucnt)
            spirit_gain += u_sp * int(ucnt)
        if spec.get("cat") == "ingot":
            essence_gain = max(1, used_qty * tier)
        else:
            essence_gain = max(1, (used_qty * tier) // 3)

        fs = st["flying_sword"]
        lv = max(0, int(fs.get("forge_lv", 0)))
        cur_exp = max(0, int(fs.get("temper_exp", 0))) + temper_gain
        leveled = 0
        while cur_exp >= _sword_temper_need(lv):
            cur_exp -= _sword_temper_need(lv)
            lv += 1
            leveled += 1
        fs["forge_lv"] = lv
        fs["temper_exp"] = cur_exp
        fs["spirit"] = int(fs.get("spirit", 0)) + spirit_gain
        st["core_essence"] = int(st.get("core_essence", 0)) + essence_gain
        engine._grant_sword_art_xp(min(2400, 10 + temper_gain // 4))
        engine._add_spirit_sense(min(240, 3 + leveled * 12 + used_qty // 8))
        engine._sync_spirit_tier()
        xx["guide8"]["counters"]["forged_once"] += 1
        _inc_commission(xx, "craft", 1)
        _award_life_xp(xx, "forge", min(1600, 6 + temper_gain // 5), engine=engine)
        need_now = _sword_temper_need(lv)
        extra["feed_result"] = {
            "item_id": item_id,
            "qty": used_qty,
            "temper_gain": temper_gain,
            "essence_gain": essence_gain,
            "spirit_gain": spirit_gain,
            "leveled": leveled,
            "forge_lv": lv,
        }
        if leveled > 0:
            r_title = _sword_rank_title(lv)
            msg = f"🔥 熔入「{spec['name']}×{used_qty}」（灵韵+{temper_gain} · 丹髓+{essence_gain}），本命飞剑突破至 +{lv}（{r_title}）！"
            engine._log(msg)
            return True, msg, extra
        msg = f"⚒️ 熔入「{spec['name']}×{used_qty}」→ 铸剑灵韵 +{temper_gain}（{cur_exp}/{need_now}）· 丹髓 +{essence_gain}"
        engine._log(msg)
        return True, msg, extra

    # 24c. xx_cult_art_upgrade — Active enlightenment/upgrade for 青云吐纳诀 on the Gongfa page
    if act == "xx_cult_art_upgrade":
        cult = xx["cult"]
        art_lv = max(1, int(cult.get("art_lv", 1)))
        max_art_lv = 20 + r_stage * 10
        if art_lv >= max_art_lv:
            raise ValueError(f"当前境界《{cult.get('art_name', '青云吐纳诀')}》已修至上限 Lv.{max_art_lv}，突破大境后可继续精进")
        use_manual = bool(body.get("use_manual", False))
        art_name = str(cult.get("art_name", "青云吐纳诀"))
        if use_manual:
            need_scrolls = max(1, 1 + (art_lv // 5) * 2)
            half_gold = calc_cult_art_gold_cost(art_lv) // 2
            if count_item(xx, "manual_sword_scroll", include_warehouse=True, respect_locks=True) < need_scrolls:
                raise ValueError(f"行囊/灵仓中「上古剑诀残卷」不足（升至 Lv.{art_lv + 1} 需 {need_scrolls} 卷）")
            if int(st.get("gold", 0)) < half_gold:
                raise ValueError(f"灵金不足（研读残卷辅修仍需 {half_gold:,} 灵金，即常规参悟的 50%）")
            taken_sc = consume_item(xx, "manual_sword_scroll", qty=need_scrolls, include_warehouse=True, respect_locks=True)
            if sum(int(c) for _, c in taken_sc) < need_scrolls:
                raise ValueError("「上古剑诀残卷」未锁定库存不足")
            st["gold"] = int(st.get("gold", 0)) - half_gold
            cult["art_lv"] = art_lv + 1
            cult["art_xp"] = 0.0
            new_bonus = calc_cult_art_bonus_pct(art_lv + 1)
            msg = f"📖 研读「上古剑诀残卷」×{need_scrolls}（辅耗 {half_gold:,} 灵金），《{art_name}》顿悟突破至 Lv.{art_lv + 1}（全玩法修为 +{new_bonus}%）！"
            engine._log(msg)
            return True, msg, extra
        gold_cost = calc_cult_art_gold_cost(art_lv)
        if int(st.get("gold", 0)) < gold_cost:
            raise ValueError(f"灵金不足（参悟升至 Lv.{art_lv + 1} 需 {gold_cost:,} 灵金）")
        st["gold"] = int(st.get("gold", 0)) - gold_cost
        cult["art_lv"] = art_lv + 1
        cult["art_xp"] = 0.0
        new_bonus = calc_cult_art_bonus_pct(art_lv + 1)
        msg = f"✨ 凝神参悟《{art_name}》，功法晋升至 Lv.{art_lv + 1}（全玩法修为 +{new_bonus}%）！"
        engine._log(msg)
        return True, msg, extra

    # 25. xx_cast_spell — Server-authoritative single-target spell cast for click-to-lock & hotbar 1~6
    if act == "xx_cast_spell":
        cur_sched_m = str((xx.get("schedule") or {}).get("mode") or "meditate")
        if cur_sched_m in ("gather", "craft") and not st.get("boss_battle") and not st.get("endless_active"):
            cur_lbl = str((xx.get("schedule") or {}).get("label") or "洞府采炼")
            raise ValueError(f"主身正在「{cur_lbl}」中，不可同时施法刷怪（请先停止当前采炼，或交由剑魂代劳）")
        se = xx["sword_elements"]
        if now < float(se.get("gcd_until", 0.0)) - 0.15:
            raise ValueError("飞剑调息中，请稍候再施法")
        comb = xx["combat"]
        stats = engine._stats()
        area_id = str(st.get("area") or "0:稻草人")
        if area_id not in BC.AREAS:
            area_id = "0:稻草人"
        area = BC.AREAS[area_id]
        target_name = str(body.get("target_name") or area.get("name") or "").strip()
        primary = se.get("primary") or "metal"
        cds = se.setdefault("cooldowns", {})
        unl = se.get("unlocked_spells") or {}
        cur_mp = int(round(float(comb.get("mp", max_mp_for(r_stage, sub_l)))))

        req_sid = str(body.get("spell_id") or "").strip()
        req_slot = body.get("slot_idx")
        chosen_sp: dict | None = None
        is_basic = False

        if req_sid:
            sp_cand = CAT.SWORD_SPELL_MAP.get(req_sid)
            if not sp_cand or sp_cand.get("passive"):
                raise ValueError("无效的主动飞剑剑诀")
            if sp_cand["layer"] > 0 and int(unl.get(req_sid, 0)) <= 0:
                raise ValueError(f"尚未领悟剑诀「{sp_cand['name']}」")
            chosen_sp = sp_cand
        elif req_slot is not None:
            s_idx = int(req_slot)
            slots = se.get("active_slots") or []
            if 0 <= s_idx < len(slots) and slots[s_idx] in CAT.SWORD_SPELL_MAP:
                sp_cand = CAT.SWORD_SPELL_MAP[slots[s_idx]]
                if not sp_cand.get("passive") and (sp_cand["layer"] == 0 or int(unl.get(sp_cand["id"], 0)) > 0):
                    chosen_sp = sp_cand

        if chosen_sp is None:
            # Auto-select next ready affordable spell according to mind.strategy
            chosen_sp = _select_ready_spell(xx, st, stats, now)

        # Enforce cooldown & MP cost: fall back cleanly to 0-MP basic sword strike so continuous casting never stalls!
        cd_rem = max(0.0, float(cds.get(chosen_sp["id"], 0.0)) - now)
        need_mp = _spell_mp_cost(xx, chosen_sp)
        if (chosen_sp["layer"] > 0 and cd_rem > 0.0) or cur_mp < need_mp:
            chosen_sp = CAT.SWORD_SPELL_MAP[f"{primary}_basic"]
            is_basic = True
        elif chosen_sp["layer"] == 0:
            is_basic = True

        res = _resolve_single_spell_cast(
            engine, st, xx, stats, chosen_sp, area_id, area, now,
            is_basic=is_basic, award_per_cast_xp=True,
        )
        res["target_name"] = target_name or str(area.get("name") or "")
        extra["cast_result"] = res
        if res.get("trial_outcome"):
            extra["trial_outcome"] = res["trial_outcome"]
        react_str = f" · {res['reaction']}" if res["reaction"] else ""
        crit_str = " 暴击！" if res["crit"] else ""
        kill_str = "（斩杀！）" if res["killed"] else ""
        return True, f"御剑施放「{res['spell_name']}」造成 {res['dmg']} 伤害{crit_str}{react_str}{kill_str}", extra

    # 26. xx_commission_claim — Claim daily Qingyun commission or active chest (30 / 60 / 90)
    if act == "xx_commission_claim":
        comm = _refresh_daily_commissions(xx)
        cid = str(body.get("commission_id") or "").strip()
        chest_at_raw = body.get("chest_at")

        if cid:
            spec = CAT.DAILY_COMMISSION_MAP.get(cid)
            if not spec:
                raise ValueError("未找到对应的青云剑令委托")
            if cid in comm["claimed"]:
                return True, f"「{spec['title']}」剑令赏赐今日已领取", extra
            cur_v = int(comm["progress"].get(spec["counter"], 0))
            if cur_v < int(spec["target"]):
                raise ValueError(f"「{spec['title']}」尚未达成（{cur_v}/{spec['target']}）")
            comm["claimed"].append(cid)
            comm["activity"] = int(comm.get("activity", 0)) + int(spec["activity"])
            comm_gold = int(round(int(spec["gold"]) * (1.0 + r_stage * 0.85)))
            st["gold"] = int(st.get("gold", 0)) + comm_gold
            extra["commission_reward"] = {
                "id": cid, "activity": int(spec["activity"]),
                "gold": comm_gold,
            }
            engine._log(f"📜 完成青云剑令「{spec['title']}」：活跃 +{spec['activity']} · 灵金 +{comm_gold}")
            return True, f"已领取「{spec['title']}」：活跃 +{spec['activity']} · 灵金 +{comm_gold}", extra

        if chest_at_raw is not None:
            chest_at = int(chest_at_raw)
            chest = CAT.DAILY_CHEST_MAP.get(chest_at)
            if not chest:
                raise ValueError("无效的活跃剑匣档位（30 / 60 / 90）")
            if chest_at in comm["chests_claimed"]:
                return True, f"{chest['label']}今日已领取", extra
            if int(comm.get("activity", 0)) < chest_at:
                raise ValueError(f"活跃度不足（需 {chest_at}，当前 {int(comm.get('activity', 0))}）")
            comm["chests_claimed"].append(chest_at)
            chest_gold = int(round(int(chest["gold"]) * (1.0 + r_stage * 0.85)))
            chest_xy = int(chest.get("xianyu", 0))
            st["gold"] = int(st.get("gold", 0)) + chest_gold
            if chest_xy > 0:
                xx["xianyu"] = int(xx.get("xianyu", 0)) + chest_xy
            # sw232: 日常活跃宝箱增加基于当前修为阶段的少量修为奖励（30/60/90 对应约 12/20/32 分钟吐纳修为）
            med_hr, _ = calc_cult_exp_per_hr(st, mode="meditate")
            exp_hr_frac = 0.20 if chest_at <= 30 else (0.34 if chest_at <= 60 else 0.54)
            chest_exp_raw = max(10, int(round(med_hr * exp_hr_frac)))
            chest_exp_gained = _grant_xx_exp(engine, st, float(chest_exp_raw))
            granted_items: list[dict] = []
            for it in chest["items"]:
                raw_iid = str(it["item_id"])
                resolved_iid = str(CAT.REALM_BREAK_TABLE[r_stage]["break_pill"]) if raw_iid == "__stage_break_pill__" else raw_iid
                q_n = int(it["qty"])
                add_item(xx, r_stage, resolved_iid, q_n, "common")
                granted_items.append({"item_id": resolved_iid, "name": CAT.ITEMS[resolved_iid]["name"], "qty": q_n})
            extra["chest_reward"] = {
                "at": chest_at,
                "gold": chest_gold,
                "xianyu": chest_xy,
                "exp": chest_exp_gained,
                "items": granted_items,
            }
            it_str = " · ".join(f"{x['name']}×{x['qty']}" for x in granted_items)
            xy_str = f" · 仙玉 +{chest_xy}" if chest_xy > 0 else ""
            exp_str = f" · 修为 +{chest_exp_gained}" if chest_exp_gained > 0 else ""
            engine._log(f"🎁 开启「{chest['label']}」：灵金 +{chest_gold}{exp_str}{xy_str} · {it_str}")
            return True, f"已开启「{chest['label']}」：灵金 +{chest_gold}{exp_str}{xy_str} · {it_str}", extra

        raise ValueError("请指定 commission_id 或 chest_at")

    # 27B. xx_market_buy — Buy materials/consumables/warehouse expansion from 青云交易行 with 灵金
    if act == "xx_market_buy":
        good_id = str(body.get("good_id") or "").strip()
        qty = max(1, min(50, int(body.get("qty", 1) or 1)))
        spec = CAT.TOWN_MARKET_MAP.get(good_id)
        if not spec:
            raise ValueError("未找到对应的青云交易行货品")
        if spec.get("wh_expand"):
            qty = 1
            comm = _refresh_daily_commissions(xx)
            max_ex = int(spec.get("max_extra", 100))
            cur_ex = int(comm.get("wh_extra_slots", 0))
            if cur_ex >= max_ex:
                raise ValueError(f"洞府灵仓灵金扩容已达上限（+{max_ex} 格）")
            total_cost = int(spec["price"])
            cur_gold = int(st.get("gold", 0))
            if cur_gold < total_cost:
                raise ValueError(f"灵金不足（需 {total_cost:,} 灵金，当前 {cur_gold:,} 灵金）")
            add_ex = min(int(spec["wh_expand"]), max_ex - cur_ex)
            st["gold"] = cur_gold - total_cost
            comm["wh_extra_slots"] = cur_ex + add_ex
            new_cap = warehouse_max_slots(xx)
            extra["warehouse_max"] = new_cap
            extra["bought"] = {"good_id": good_id, "qty": 1, "cost": total_cost, "wh_expand": add_ex}
            engine._log(f"🏪 于青云交易行花费 {total_cost:,} 灵金购入「灵仓扩容券」，洞府灵仓上限提升至 {new_cap} 格！")
            return True, f"洞府灵仓扩容 +{add_ex} 格！当前上限 {new_cap} 格", extra
        total_cost = int(spec["price"]) * qty
        cur_gold = int(st.get("gold", 0))
        if cur_gold < total_cost:
            raise ValueError(f"灵金不足（需 {total_cost:,} 灵金，当前 {cur_gold:,} 灵金）")
        raw_iid = str(spec["item_id"])
        resolved_iid = ("sand_t1" if r_stage <= 0 else ("sand_t2" if r_stage == 1 else "sand_t3")) if raw_iid == "__stage_sand__" else raw_iid
        st["gold"] = cur_gold - total_cost
        add_item(xx, r_stage, resolved_iid, qty, "common")
        disp_name = CAT.ITEMS.get(resolved_iid, {}).get("name") or spec["name"]
        extra["bought"] = {"good_id": good_id, "item_id": resolved_iid, "qty": qty, "cost": total_cost}
        engine._log(f"🏪 于青云交易行花费 {total_cost:,} 灵金购入「{disp_name}」×{qty}")
        return True, f"购入「{disp_name}」×{qty} 成功（消耗 {total_cost:,} 灵金）", extra

    # 28. xx_item_appraise — Consume 1 tal_appraise (鉴宝符) to add prized resonance affix to gear
    if act == "xx_item_appraise":
        target = str(body.get("slot_or_id") or "").strip()
        item = (st.get("worn") or {}).get(target)
        if item is None:
            item = next((x for x in (st.get("bag") or []) if str(x.get("id")) == target), None)
        if not isinstance(item, dict):
            raise ValueError("未找到要鉴定的装备")
        if bool(item.get("appraised")):
            raise ValueError(f"「{item.get('name', '装备')}」已完成鉴宝，灵纹已显现")
        if count_item(xx, "tal_appraise", include_warehouse=True) < 1:
            raise ValueError("缺少「鉴宝符」（可在洞府制符或青云剑令获取）")
        consume_item(xx, "tal_appraise", qty=1, include_warehouse=True)

        # Roll a prized elemental resonance or combat affix
        se = xx["sword_elements"]
        pool: list[tuple[str, str | None]] = [
            ("element_dmg", "metal"),
            ("element_dmg", "wood"),
            ("element_dmg", "water"),
            ("element_dmg", "fire"),
            ("element_dmg", "earth"),
            ("crit_rate", None),
            ("hp_pct", None),
            ("armor_pen", None),
        ]
        # Slight affinity bias toward player's chosen primary meridian if any
        if se.get("primary") in CAT.ELEMENTS:
            pool.append(("element_dmg", se["primary"]))
        kind, el_key = random.choice(pool)
        if kind == "element_dmg" and el_key is not None:
            val = random.randint(6, 12)
            label = f"{CAT.ELEMENTS[el_key]['name']}系剑威 +{val}%"
        elif kind == "crit_rate":
            val = random.randint(3, 6)
            label = f"鉴宝会心 +{val}%"
        elif kind == "hp_pct":
            val = random.randint(6, 12)
            label = f"鉴宝气血 +{val}%"
        else:
            val = random.randint(6, 12)
            label = f"鉴宝破甲 +{val}%"

        affix_obj = {"kind": kind, "element": el_key, "value": val, "label": label}
        item["appraised"] = True
        item["appraise_affix"] = affix_obj
        gt_app = max(1, int(item.get("gear_tier", 1)))
        item["score"] = int(item.get("score", 10)) + val * (4 + gt_app * 2)
        alist = item.get("affix_list")
        if isinstance(alist, list):
            alist.append({"key": "appraise", "label": "鉴宝灵纹", "value": label, "tone": "gold"})
        extra["appraise_affix"] = affix_obj
        extra["appraised_item"] = item
        engine._log(f"🔍 鉴宝符生效！「{item['name']}」显现稀有灵纹：【{label}】！")
        return True, f"鉴宝成功！「{item['name']}」激发灵纹【{label}】", extra

    # 29. xx_offline_mode_set — Configure offline behavior (wander / meditate / rest)
    if act == "xx_offline_mode_set":
        off_mode = str(body.get("mode") or "").strip()
        if off_mode not in CAT.OFFLINE_MODES:
            raise ValueError("无效的离线模式（仅支持 wander / meditate / rest）")
        xx["offline_mode"] = off_mode
        meta = CAT.OFFLINE_MODES[off_mode]
        return True, f"已将离线策略设为「{meta['name']}」", extra

    if act == "xx_catalyst_craft":
        # Phase 2A: Instant Masterwork Craft with optional 「开炉灵引槽」 & 万能仙材「太虚混元晶」
        rec_id = str(body.get("recipe_id") or "")
        cat_id = str(body.get("catalyst_id") or "")
        use_uni = bool(body.get("use_universal", False))
        recipe = CAT.CRAFT_RECIPE_MAP.get(rec_id)
        if not recipe:
            raise ValueError("未找到对应祭炼配方")
        if not _is_furnace_finished_recipe(recipe):
            raise ValueError("祭炼精铸仅限成品（装备/工具/丹药/灵膳），矿锭、金精等基础材料请在洞府常规炼制")
        sk = str(recipe["skill"])
        sk_lv = int((xx["life_skills"].get(sk) or {}).get("lv", 1))
        if sk_lv < int(recipe["req_lv"]):
            raise ValueError(f"生活技能等级不足（需 Lv.{recipe['req_lv']}，当前 Lv.{sk_lv}）")
        if r_stage < int(recipe.get("req_stage", 0)):
            req_r = CAT.REALM_BREAK_TABLE.get(int(recipe.get("req_stage", 0)), {}).get("name", "更高境界")
            raise ValueError(f"境界不足（该配方需突破至【{req_r}】方可祭炼）")
        if cat_id:
            if cat_id not in CAT.SPIRIT_CATALYSTS:
                raise ValueError("所选物品并非有效的祭炼灵引")
            if count_item(xx, cat_id, include_warehouse=True, respect_locks=True) < 1:
                raise ValueError(f"缺少未锁定的祭炼灵引「{CAT.ITEMS[cat_id]['name']}」")

        pref = _normalize_craft_pref(xx.get("craft_quality_pref") or "high")
        req_ing = dict(recipe.get("ingredients") or {})
        uni_owned = count_item(xx, "universal_taixu_crystal", include_warehouse=True, respect_locks=True)
        # Reserve 1 universal crystal if it's ALSO chosen as catalyst!
        uni_avail = max(0, uni_owned - (1 if cat_id == "universal_taixu_crystal" else 0))
        uni_need = 0
        consume_plan: list[tuple[str, int]] = []
        for iid, r_qty in req_ing.items():
            item_pref = _effective_item_craft_pref(xx, iid, pref)
            exact_q = item_pref if item_pref in CAT.QUALITIES else None
            have = count_item(xx, iid, quality=exact_q, include_warehouse=True, respect_locks=True)
            if have >= int(r_qty):
                consume_plan.append((iid, int(r_qty)))
            elif use_uni and uni_avail > uni_need:
                # 1 万能仙材「太虚混元晶」can substitute 1 missing material requirement (and counts as rank 5 精材!)
                uni_need += 1
            else:
                m_name = CAT.ITEMS.get(iid, {}).get("name", iid)
                raise ValueError(f"未锁定材料不足：缺「{m_name}」×{int(r_qty) - have}" + ("（可勾选万能仙材替代）" if uni_avail > uni_need else ""))

        tot_rank = 0.0
        tot_qty = 0
        for iid, r_qty in consume_plan:
            taken = _consume_item_by_pref(xx, iid, r_qty, pref, strict=True)
            for t_q, t_c in taken:
                tot_rank += float(CAT.QUALITIES.get(t_q, CAT.QUALITIES["common"]).get("rank", 1)) * int(t_c)
                tot_qty += int(t_c)
        if uni_need > 0:
            taken_u = consume_item(xx, "universal_taixu_crystal", qty=uni_need, include_warehouse=True, respect_locks=True)
            if sum(int(c) for _, c in taken_u) < uni_need:
                raise ValueError("「太虚混元晶」未锁定库存不足")
            tot_rank += 5.0 * uni_need
            tot_qty += uni_need
        if cat_id:
            taken_c = consume_item(xx, cat_id, qty=1, include_warehouse=True, respect_locks=True)
            if not taken_c:
                raise ValueError(f"所选灵引「{CAT.ITEMS[cat_id]['name']}」已锁定或不足")

        avg_rank = (tot_rank / tot_qty) if tot_qty > 0 else 1.0
        _award_life_xp(xx, sk, int(recipe["xp"]) * 2, engine=engine)
        _, ws_qb, _, _ = _workshop_bonuses(xx, str(recipe.get("station") or sk))
        base_q = _roll_craft_quality(sk_lv, int(recipe["req_lv"]), avg_mat_rank=avg_rank, workshop_qual_bonus=ws_qb)
        final_q, cat_note = _DC.apply_catalyst_to_quality(base_q, avg_rank, cat_id, CAT)
        uni_note = f"（以「太虚混元晶」×{uni_need}替代缺材）" if uni_need > 0 else ""

        if recipe.get("gear_spec"):
            gear = _craft_real_equipment(engine, st, recipe, final_q)
            xx["guide8"]["counters"]["forged_once"] += 1
            maker_tag = f" · 铭刻法号「{gear['crafted_by']}」" if gear.get("crafted_by") else ""
            msg = f"🔥 灵引祭炼成器！获【{gear['tier']}】「{gear['name']}」（攻+{gear['atk']} 防+{gear['def']} 血+{gear['hp']}）{maker_tag}{uni_note} {cat_note}".strip()
            engine._log(msg)
            return True, msg, {"crafted_gear": gear, "quality": final_q}
        else:
            out_q = "legendary" if final_q == "heavenly" else final_q
            add_item(xx, r_stage, recipe["output_id"], int(recipe["output_qty"]), out_q)
            out_name = CAT.ITEMS.get(recipe["output_id"], {}).get("name", recipe["name"])
            q_lbl = CAT.QUALITIES.get(out_q, {}).get("name", "凡品")
            msg = f"🔥 灵引祭炼成功！炼得【{q_lbl}】「{out_name}」×{int(recipe['output_qty'])}{uni_note} {cat_note}".strip()
            engine._log(msg)
            return True, msg, {"output_id": recipe["output_id"], "quality": out_q}

    if act == "xx_furnace_reforge_owned":
        # Reforge an already-owned equipment (worn or bag, preserving enhance_lv!) or gathering tool (T1~T5) with a Spirit Catalyst!
        target_type = str(body.get("target_type") or "").strip()
        target_id = str(body.get("target_id") or "").strip()
        raw_key = str(body.get("target_key") or "").strip()
        if raw_key and ":" in raw_key and (not target_type or not target_id):
            target_type, target_id = raw_key.split(":", 1)
        cat_id = str(body.get("catalyst_id") or "").strip()
        use_guard = bool(body.get("use_guard", False))
        if not cat_id or cat_id not in CAT.SPIRIT_CATALYSTS:
            raise ValueError("已有器物冲阶必须投入 1 枚祭炼灵引（珍品/宝品/仙品灵引）")
        if count_item(xx, cat_id, include_warehouse=True, respect_locks=True) < 1:
            raise ValueError(f"缺少未锁定的灵引「{CAT.ITEMS[cat_id]['name']}」")
        need_guard = bool(use_guard and str(CAT.SPIRIT_CATALYSTS[cat_id].get("tier") or "") == "epic")

        ladder = _DC.QUALITY_LADDER
        maker_name = str((st.get("self") or {}).get("name") or st.get("name") or "无名剑修")
        acc_id = str(getattr(engine, "account_id", "") or st.get("account_id") or "")

        if target_type == "gear":
            gear = _find_gear_item(st, target_id)
            if not gear:
                raise ValueError("未找到要冲阶的装备（请确认装备在穿戴栏或行囊中）")
            old_q = _infer_gear_quality(gear)
            if old_q == "heavenly":
                raise ValueError("该装备已达绝世【天地级】，无可再冲阶")
            gt = max(1, int(gear.get("gear_tier", 1) or 1))
            old_idx = ladder.index(old_q) if old_q in ladder else 1
            gold_fee = _reforge_gold_cost(False, gt, old_idx)
            if int(st.get("gold", 0)) < gold_fee:
                raise ValueError(f"灵金不足（冲阶祭炼费需 {gold_fee:,} 灵金）")
            apply_guard = bool(need_guard and old_q == "legendary")
            if apply_guard and count_item(xx, "tal_furnace_guard", include_warehouse=True, respect_locks=True) < 1:
                raise ValueError("未锁定的护炉防爆符不足（可于仙玉阁每周限购或挑战剑冢妖王/通天塔稀缺获取）")

            ok_up, new_q, cat_note, rflags = _apply_catalyst_to_owned_quality(old_q, cat_id, heavenly_locked=bool(gear.get("heavenly_locked")), use_guard=apply_guard)
            taken_rc = consume_item(xx, cat_id, qty=1, include_warehouse=True, respect_locks=True)
            if not taken_rc:
                raise ValueError(f"灵引「{CAT.ITEMS[cat_id]['name']}」已锁定或库存不足")
            if rflags.get("consumed_guard"):
                taken_rg = consume_item(xx, "tal_furnace_guard", qty=1, include_warehouse=True, respect_locks=True)
                if not taken_rg:
                    add_item(xx, r_stage, cat_id, 1, "common")
                    raise ValueError("护炉防爆符已锁定或库存不足")
            st["gold"] = int(st.get("gold", 0)) - gold_fee
            enh_lv = max(0, int(gear.get("enhance_lv", 0) or 0))
            enh_tag = f"（保留 +{enh_lv} 强化）" if enh_lv > 0 else ""

            if rflags.get("lock_heavenly"):
                gear["heavenly_locked"] = True
            if rflags.get("crack_durability"):
                gear["durability"] = 0

            if not ok_up:
                if rflags.get("downgraded") and new_q != old_q:
                    _ensure_gear_base_stats(gear)
                    _, _, old_scale = _QUAL_TO_GEAR_TIER.get(old_q, (4, "仙品", 2.226))
                    new_aff, new_tier_lbl, new_scale = _QUAL_TO_GEAR_TIER.get(new_q, (3, "宝品", 1.860))
                    ratio = new_scale / max(0.5, old_scale)
                    gear["base_atk"] = max(1, int(round(int(gear["base_atk"]) * ratio)))
                    gear["base_def"] = max(1, int(round(int(gear["base_def"]) * ratio)))
                    gear["base_hp"] = max(6, int(round(int(gear["base_hp"]) * ratio)))
                    gear["base_score"] = max(1, int(round(int(gear["base_score"]) * ratio)))
                    gear["quality"] = new_q
                    gear["tier"] = new_tier_lbl
                    gear["aff_tier"] = new_aff
                    gear["aff_tier_name"] = new_tier_lbl
                    _sync_gear_enh_stats(gear)
                    gear.pop("affixes", None)
                    gear.pop("affix_list", None)
                    if hasattr(engine, "_ensure_item_affixes"):
                        try:
                            engine._ensure_item_affixes(gear)
                        except Exception:
                            pass
                msg = f"🔥 器物冲阶未成：「{gear['name']}」{enh_tag} · {cat_note}"
                engine._log(msg)
                return True, msg, {
                    "success": False,
                    "quality": new_q,
                    "heavenly_locked": bool(gear.get("heavenly_locked")),
                    "downgraded": bool(rflags.get("downgraded")),
                    "durability_cracked": bool(rflags.get("crack_durability")),
                    "gear": gear,
                }

            _ensure_gear_base_stats(gear)
            _, _, old_scale = _QUAL_TO_GEAR_TIER.get(old_q, (0, "凡品", 1.06))
            new_aff, new_tier_lbl, new_scale = _QUAL_TO_GEAR_TIER.get(new_q, (4, "仙品", 2.226))
            ratio = new_scale / max(0.5, old_scale)
            gear["base_atk"] = max(int(gear["base_atk"]) + 1, int(round(int(gear["base_atk"]) * ratio)))
            gear["base_def"] = max(int(gear["base_def"]) + 1, int(round(int(gear["base_def"]) * ratio)))
            gear["base_hp"] = max(int(gear["base_hp"]) + 4, int(round(int(gear["base_hp"]) * ratio)))
            gear["base_score"] = max(int(gear["base_score"]) + 10, int(round(int(gear["base_score"]) * ratio)))
            gear["quality"] = new_q
            gear["tier"] = new_tier_lbl
            gear["aff_tier"] = new_aff
            gear["aff_tier_name"] = new_tier_lbl
            _sync_gear_enh_stats(gear)
            # Re-roll secondary affixes cleanly for the newly attained quality tier (count + roll range!)
            gear.pop("affixes", None)
            gear.pop("affix_list", None)
            if hasattr(engine, "_ensure_item_affixes"):
                try:
                    engine._ensure_item_affixes(gear)
                except Exception:
                    pass
            if new_q in ("legendary", "heavenly"):
                _DC.register_divine_item(gear, maker_name, acc_id)
            maker_tag = f" · 铭刻法号「{gear['crafted_by']}」" if gear.get("crafted_by") else ""
            msg = (
                f"🔥 器物冲阶大成！「{gear['name']}」跃升【{new_tier_lbl}】"
                f"（攻+{gear['atk']} 防+{gear['def']} 血+{gear['hp']}）{enh_tag}{maker_tag} · {cat_note}"
            )
            engine._log(msg)
            return True, msg, {"success": True, "quality": new_q, "gear": gear}

        if target_type == "tool_equipped":
            t_slot = target_id
            t_iid = (xx.get("tools") or {}).get(t_slot)
            if not t_iid or t_iid not in CAT.ITEMS:
                raise ValueError("该采集槽位尚未装备工具")
            spec = CAT.ITEMS[t_iid]
            tq_map = xx.setdefault("tools_qual", {"mine": "common", "wood": "common", "herb": "common", "fish": "common", "treasure": "common"})
            old_q = str(tq_map.get(t_slot) or "common")
            if old_q == "heavenly":
                raise ValueError("该采集工具已达绝世【天地级】，无可再冲阶")
            t_tier = max(1, min(5, int(spec.get("tier", 1) or 1)))
            old_idx = ladder.index(old_q) if old_q in ladder else 1
            gold_fee = _reforge_gold_cost(True, t_tier, old_idx)
            if int(st.get("gold", 0)) < gold_fee:
                raise ValueError(f"灵金不足（工具冲阶需 {gold_fee:,} 灵金）")

            tlock_map = xx.setdefault("tools_heavenly_locked", {})
            apply_guard = bool(need_guard and old_q == "legendary")
            if apply_guard and count_item(xx, "tal_furnace_guard", include_warehouse=True) < 1:
                raise ValueError("护炉防爆符不足（可于仙玉阁每周限购或挑战剑冢妖王/通天塔稀缺获取）")
            ok_up, new_q, cat_note, rflags = _apply_catalyst_to_owned_quality(old_q, cat_id, heavenly_locked=bool(tlock_map.get(t_slot)), use_guard=apply_guard)
            consume_item(xx, cat_id, qty=1, include_warehouse=True)
            if rflags.get("consumed_guard"):
                consume_item(xx, "tal_furnace_guard", qty=1, include_warehouse=True)
            st["gold"] = int(st.get("gold", 0)) - gold_fee
            if rflags.get("lock_heavenly"):
                tlock_map[t_slot] = True
            if not ok_up:
                if rflags.get("downgraded") and new_q != old_q:
                    tq_map[t_slot] = new_q
                msg = f"🔥 工具冲阶未成：「{spec['name']}」· {cat_note}"
                engine._log(msg)
                return True, msg, {
                    "success": False,
                    "quality": new_q,
                    "heavenly_locked": bool(tlock_map.get(t_slot)),
                    "downgraded": bool(rflags.get("downgraded")),
                    "item_id": t_iid,
                }

            tq_map[t_slot] = new_q
            spd, qb, _ = _equipped_tool_bonuses(xx, t_slot)
            q_lbl = str((CAT.QUALITIES.get(new_q) or {}).get("name") or new_q)
            if new_q == "heavenly":
                _DC.register_divine_item(
                    {
                        "id": f"tool-{t_iid}-{secrets.token_hex(3)}",
                        "name": f"{spec['name']}",
                        "unique_name": f"天地·{spec['name']}",
                        "slot": "器工具",
                        "tier": "天地级",
                        "quality": "heavenly",
                        "score": t_tier * 1200 + 800,
                        "atk": int(round(spd * 100)),
                        "def": int(round(qb * 100)),
                        "hp": 0,
                    },
                    maker_name,
                    acc_id,
                )
            msg = f"🔥 工具冲阶大成！「{spec['name']}」晋升【{q_lbl}】（提速 +{round(spd * 100, 1)}% · 高品 +{round(qb * 100, 1)}%）· {cat_note}"
            engine._log(msg)
            return True, msg, {"success": True, "quality": new_q, "item_id": t_iid}

        if target_type == "tool_stored":
            if "@" not in target_id:
                raise ValueError("无效的库存工具标识")
            t_iid, old_q = target_id.split("@", 1)
            spec = CAT.ITEMS.get(t_iid)
            if not spec or spec.get("cat") != "tool":
                raise ValueError("所选物品并非采集工具")
            if old_q == "heavenly":
                raise ValueError("该采集工具已达绝世【天地级】，无可再冲阶")
            if count_item(xx, t_iid, quality=old_q, include_warehouse=True) < 1:
                raise ValueError(f"未在行囊/灵仓中找到该品质的「{spec['name']}」")
            t_tier = max(1, min(5, int(spec.get("tier", 1) or 1)))
            old_idx = ladder.index(old_q) if old_q in ladder else 1
            gold_fee = _reforge_gold_cost(True, t_tier, old_idx)
            if int(st.get("gold", 0)) < gold_fee:
                raise ValueError(f"灵金不足（工具冲阶需 {gold_fee:,} 灵金）")

            tlock_stock = xx.setdefault("tools_locked_stock", {})
            tk_cur = f"{t_iid}@{old_q}"
            owned_cnt_now = count_item(xx, t_iid, quality=old_q, include_warehouse=True)
            locked_cnt_now = max(0, int(tlock_stock.get(tk_cur, 0) or 0))
            use_locked_copy = (locked_cnt_now >= owned_cnt_now)
            apply_guard = bool(need_guard and old_q == "legendary")
            if apply_guard and count_item(xx, "tal_furnace_guard", include_warehouse=True) < 1:
                raise ValueError("护炉防爆符不足（可于仙玉阁每周限购或挑战剑冢妖王/通天塔稀缺获取）")
            ok_up, new_q, cat_note, rflags = _apply_catalyst_to_owned_quality(old_q, cat_id, heavenly_locked=use_locked_copy, use_guard=apply_guard)
            consume_item(xx, cat_id, qty=1, include_warehouse=True)
            if rflags.get("consumed_guard"):
                consume_item(xx, "tal_furnace_guard", qty=1, include_warehouse=True)
            st["gold"] = int(st.get("gold", 0)) - gold_fee
            if not ok_up:
                if rflags.get("downgraded") and new_q != old_q:
                    consume_item(xx, t_iid, qty=1, quality=old_q, include_warehouse=True)
                    add_item(xx, r_stage, t_iid, 1, new_q, prefer_warehouse=True)
                    if use_locked_copy and locked_cnt_now > 0:
                        tlock_stock[tk_cur] = locked_cnt_now - 1
                    if rflags.get("lock_heavenly") or use_locked_copy:
                        tk_new = f"{t_iid}@{new_q}"
                        tlock_stock[tk_new] = int(tlock_stock.get(tk_new, 0) or 0) + 1
                elif rflags.get("lock_heavenly"):
                    tlock_stock[tk_cur] = min(owned_cnt_now, locked_cnt_now + 1)
                msg = f"🔥 工具冲阶未成：「{spec['name']}」· {cat_note}"
                engine._log(msg)
                return True, msg, {
                    "success": False,
                    "quality": new_q,
                    "heavenly_locked": bool(rflags.get("lock_heavenly") or use_locked_copy),
                    "downgraded": bool(rflags.get("downgraded")),
                    "item_id": t_iid,
                }

            consume_item(xx, t_iid, qty=1, quality=old_q, include_warehouse=True)
            add_item(xx, r_stage, t_iid, 1, new_q, prefer_warehouse=True)
            if use_locked_copy and locked_cnt_now > 0:
                tlock_stock[tk_cur] = locked_cnt_now - 1
                if new_q != "heavenly":
                    tk_new = f"{t_iid}@{new_q}"
                    tlock_stock[tk_new] = int(tlock_stock.get(tk_new, 0) or 0) + 1
            q_m = float(CAT.TOOL_QUALITY_MULTS.get(new_q, 1.0))
            spd = round(float(spec.get("speed_bonus", 0.0)) * q_m * 100.0, 1)
            qb = round(float(spec.get("quality_bonus", 0.0)) * q_m * 100.0, 1)
            q_lbl = str((CAT.QUALITIES.get(new_q) or {}).get("name") or new_q)
            if new_q == "heavenly":
                _DC.register_divine_item(
                    {
                        "id": f"tool-{t_iid}-{secrets.token_hex(3)}",
                        "name": f"{spec['name']}",
                        "unique_name": f"天地·{spec['name']}",
                        "slot": "器工具",
                        "tier": "天地级",
                        "quality": "heavenly",
                        "score": t_tier * 1200 + 800,
                        "atk": int(round(spd)),
                        "def": int(round(qb)),
                        "hp": 0,
                    },
                    maker_name,
                    acc_id,
                )
            msg = f"🔥 工具冲阶大成！「{spec['name']}」晋升【{q_lbl}】（提速 +{spd}% · 高品 +{qb}%）· {cat_note}"
            engine._log(msg)
            return True, msg, {"success": True, "quality": new_q, "item_id": t_iid}

        raise ValueError("请选择有效的已有装备或采集工具")

    if act == "xx_craft_locked_pref_set":
        allow = bool(body.get("allow", False))
        xx["allow_consume_locked"] = allow
        extra["allow_consume_locked"] = allow
        return True, ("已允许采炼消耗锁定材料" if allow else "已开启锁定材料保护（采炼不消耗锁定物品）"), extra

    if act == "xx_craft_item_qual_set":
        iid = str(body.get("item_id") or "").strip()
        if iid not in CAT.ITEMS:
            raise ValueError("未知材料")
        raw_p = str(body.get("pref") or "").strip().lower()
        need_min = max(1, int(body.get("need", 1) or 1))
        prefs = xx.setdefault("craft_item_qual_prefs", {})
        if raw_p in ("", "auto", "global"):
            prefs.pop(iid, None)
            return True, f"「{CAT.ITEMS[iid]['name']}」已恢复跟随全局投料品质", extra
        if raw_p not in CRAFT_QUALITY_PREFS:
            raise ValueError("不支持的品质选项")
        if raw_p in CAT.QUALITIES:
            avail = count_item(xx, iid, quality=raw_p, include_warehouse=True, respect_locks=True)
            if avail < need_min:
                q_nm = CAT.QUALITIES[raw_p]["name"]
                raise ValueError(f"「{CAT.ITEMS[iid]['name']}（{q_nm}）」可用数量不足（需 {need_min}，现有 {avail}），选择未生效")
        prefs[iid] = raw_p
        lbl = CAT.QUALITIES[raw_p]["name"] if raw_p in CAT.QUALITIES else ("优先高品" if raw_p == "high" else "优先低品")
        return True, f"「{CAT.ITEMS[iid]['name']}」已指定投料：{lbl}", extra

    # 29B. xx_craft_quality_set — Select crafting input material quality preference (low / high / exact quality)
    if act == "xx_craft_quality_set":
        pref = _normalize_craft_pref(body.get("pref") or body.get("quality"))
        xx["craft_quality_pref"] = pref
        # Clear per-item overrides so clicking global low/common immediately applies to all materials
        xx["craft_item_qual_prefs"] = {}
        PREF_LABELS = {
            "low": "优先低品（省高材）",
            "high": "优先高品（冲仙品）",
            "common": "指定 · 凡品",
            "uncommon": "指定 · 良品",
            "rare": "指定 · 珍品",
            "epic": "指定 · 宝品",
            "legendary": "指定 · 仙品",
        }
        extra["craft_quality_pref"] = pref
        return True, f"已将投料品质设为「{PREF_LABELS.get(pref, pref)}」", extra

    # 29B. xx_workshop_upgrade — Nurture & grow the 4 crafting workshop artifacts (炼丹炉/锻造台/炼金室/百味堂)
    if act == "xx_workshop_upgrade":
        wid = str(body.get("workshop_id") or "").strip()
        spec = CAT.WORKSHOP_SPECS.get(wid)
        if not spec:
            raise ValueError("未知的制造工坊器物")
        ws = xx.setdefault("workshops", {"alchemy": 0, "forge": 0, "talisman": 0, "cook": 0})
        cur_lv = max(0, min(CAT.WORKSHOP_MAX_LV, int(ws.get(wid, 0))))
        if cur_lv >= CAT.WORKSHOP_MAX_LV:
            raise ValueError(f"「{spec['base_name']}」已温养至五阶满级（Lv.{CAT.WORKSHOP_MAX_LV}）！")
        gold_need, mats_need = CAT.workshop_upgrade_cost(wid, cur_lv)
        if int(st.get("gold", 0)) < gold_need:
            raise ValueError(f"灵金不足（温养「{spec['base_name']}」需 {gold_need:,d} 灵金）")
        for mid, mqty in mats_need.items():
            have = count_item(xx, mid, include_warehouse=True)
            if have < mqty:
                mnm = (CAT.ITEMS.get(mid) or {}).get("name", mid)
                raise ValueError(f"灵材「{mnm}」不足（需 {mqty}，当前可用 {have}）")
        st["gold"] = int(st.get("gold", 0)) - gold_need
        for mid, mqty in mats_need.items():
            consume_item(xx, mid, qty=mqty, include_warehouse=True)
        nxt_lv = cur_lv + 1
        ws[wid] = nxt_lv
        tier_num, tier_cn, disp_nm = CAT.workshop_tier_info(wid, nxt_lv)
        spd_p = round(nxt_lv * float(spec["speed_per_lv"]) * 100.0, 1)
        qual_p = round(nxt_lv * float(spec["qual_per_lv"]) * 100.0, 1)
        sr_p = round(nxt_lv * float(spec.get("success_per_lv", 0.0)) * 100.0, 1)
        sr_txt = f" · 成丹+{sr_p:g}%" if sr_p > 0 else ""
        msg = f"🔥 温养升阶！{spec['base_name']}晋升【{tier_cn}·{disp_nm} Lv.{nxt_lv}】（提速+{spd_p:g}% · 高品+{qual_p:g}%{sr_txt}）"
        engine._log(msg)
        extra["workshop_id"] = wid
        extra["new_lv"] = nxt_lv
        return True, msg, extra

    # 29C. xx_soul_worker_set — Assign the unique awakened Sword Soul (筑基境 + 完成剑魂凝形任务) to parallel gather/craft
    if act == "xx_soul_worker_set":
        sw_mode = str(body.get("mode") or "idle").strip()
        sw_tid = str(body.get("target_id") or "").strip()
        sw = xx.setdefault("soul_worker", {"mode": "idle", "target_id": "", "label": "归鞘静候", "progress": 0.0, "cycle_sec": 6.0, "total_done": 0, "quest_stage": 0})
        q_stg = int(sw.get("quest_stage", 0))
        if sw_mode != "idle":
            if r_stage < 2:
                raise ValueError("突破至【筑基境】后开启「引仙剑魂凝形」核心任务，完成后方可唤醒唯一本命剑魂")
            if q_stg < len(CAT.SWORD_SOUL_QUEST_STAGES):
                raise ValueError(f"请先完成筑基核心任务「引仙剑魂凝形」（当前进度 {q_stg}/{len(CAT.SWORD_SOUL_QUEST_STAGES)}）以唤醒唯一本命剑魂")
        if sw_mode == "idle":
            sw["mode"] = "idle"
            sw["target_id"] = ""
            sw["label"] = "归鞘静候"
            sw["progress"] = 0.0
            return True, "已召回剑魂归鞘静候", extra
        if sw_mode == "gather":
            node = CAT.GATHER_NODE_MAP.get(sw_tid)
            if not node:
                raise ValueError("未找到对应的采集节点")
            sk_lv = int((xx["life_skills"].get(node["skill"]) or {}).get("lv", 1))
            if r_stage < int(node["req_stage"]) or sk_lv < int(node["req_lv"]):
                raise ValueError(f"境界或技艺等级不足，尚不可遣魂采集「{node['name']}」")
            sw["mode"] = "gather"
            sw["target_id"] = sw_tid
            sw["label"] = f"采·{CAT.ITEMS[node['item_id']]['name']}"
            sw["progress"] = 0.0
            sw_eff_now = _sword_soul_eff(int((st.get("flying_sword") or {}).get("forge_lv", 0)))
            sw["cycle_sec"] = max(1.0, calc_gather_cycle_sec(xx, node) / sw_eff_now)
            t_spd, t_qb, t_q = _equipped_tool_bonuses(xx, node["skill"])
            t_id_sw = (xx.get("tools") or {}).get(node["skill"])
            t_note = f"（已享工具提速+{round(t_spd * 100, 1):g}% / 高品+{round(t_qb * 100, 1):g}%）" if t_id_sw else ""
            engine._log(f"🗡️ 已遣「一缕剑魂」代劳采集【{CAT.ITEMS[node['item_id']]['name']}】{t_note}，本体可安心御剑斩妖！")
            return True, f"已遣剑魂代劳采集「{CAT.ITEMS[node['item_id']]['name']}」{t_note}", extra
        if sw_mode == "craft":
            rec = CAT.CRAFT_RECIPE_MAP.get(sw_tid)
            if not rec:
                raise ValueError("未找到对应的加工配方")
            sk_lv = int((xx["life_skills"].get(rec["skill"]) or {}).get("lv", 1))
            if r_stage < int(rec["req_stage"]) or sk_lv < int(rec["req_lv"]):
                raise ValueError(f"境界或技艺等级不足，尚不可遣魂加工「{rec['name']}」")
            if _find_matching_ingredients(xx, rec) is None:
                raise ValueError(f"所选品质材料不足，无法遣魂「{rec['name']}」")
            sw["mode"] = "craft"
            sw["target_id"] = sw_tid
            sw["label"] = f"工·{rec['name']}"
            sw["progress"] = 0.0
            sw_eff_now = _sword_soul_eff(int((st.get("flying_sword") or {}).get("forge_lv", 0)))
            sw["cycle_sec"] = max(1.0, calc_craft_cycle_sec(xx, rec) / sw_eff_now)
            engine._log(f"🗡️ 已遣「一缕剑魂」代劳【{rec['name']}】，本体可安心御剑斩妖！")
            return True, f"已遣剑魂代劳「{rec['name']}」", extra
        raise ValueError("不支持的剑魂代劳模式")

    # 29D. xx_soul_quest_submit — Zhujii Core Quest: submit heavy materials & temper Natal Sword (引仙剑) to awaken the unique Sword Soul
    if act == "xx_soul_quest_submit":
        if r_stage < 2:
            raise ValueError("突破至【筑基境】方可开启「引仙剑魂凝形」核心任务")
        sw = xx.setdefault("soul_worker", {"mode": "idle", "target_id": "", "label": "归鞘静候", "progress": 0.0, "cycle_sec": 6.0, "total_done": 0, "quest_stage": 0})
        cur_stg = max(0, int(sw.get("quest_stage", 0)))
        if cur_stg >= len(CAT.SWORD_SOUL_QUEST_STAGES):
            return True, "唯一本命剑魂已正式觉醒，可随时遣魂代劳洞府百艺！", extra
        spec = CAT.SWORD_SOUL_QUEST_STAGES[cur_stg]
        fs = st.setdefault("flying_sword", {})
        cur_flv = max(0, int(fs.get("forge_lv", 0)))
        req_flv = int(spec.get("req_forge_lv", 0))
        if cur_flv < req_flv:
            raise ValueError(f"引仙剑铸阶不足（需引仙剑达 +{req_flv}，当前 +{cur_flv}）")
        cost_gold = int(spec.get("cost_gold", 0))
        if int(st.get("gold", 0)) < cost_gold:
            raise ValueError(f"灵金不足（需 {cost_gold} 灵金）")
        mats: dict[str, int] = dict(spec.get("materials") or {})
        for mid, mqty in mats.items():
            have = count_item(xx, mid, include_warehouse=True)
            if have < int(mqty):
                m_nm = (CAT.ITEMS.get(mid) or {}).get("name", mid)
                raise ValueError(f"材料不足：需「{m_nm}×{mqty}」（当前持有 {have}）")
        # Consume gold + materials
        st["gold"] = int(st.get("gold", 0)) - cost_gold
        for mid, mqty in mats.items():
            consume_item(xx, mid, qty=int(mqty), include_warehouse=True)
        # Advance stage & fuse reward directly into Natal Sword (引仙剑) tempering!
        next_stg = cur_stg + 1
        sw["quest_stage"] = next_stg
        txp = int(spec.get("reward_temper_xp", 200))
        sp_gain = int(spec.get("reward_spirit", 150))
        cur_exp = max(0, int(fs.get("temper_exp", 0))) + txp
        lv = cur_flv
        leveled = 0
        while cur_exp >= _sword_temper_need(lv):
            cur_exp -= _sword_temper_need(lv)
            lv += 1
            leveled += 1
        fs["forge_lv"] = lv
        fs["temper_exp"] = cur_exp
        fs["spirit"] = int(fs.get("spirit", 0)) + sp_gain
        engine._sync_spirit_tier()
        extra["soul_quest_stage"] = next_stg
        extra["awakened"] = next_stg >= len(CAT.SWORD_SOUL_QUEST_STAGES)
        lv_note = f"，引仙剑借势突破至 +{lv}" if leveled > 0 else ""
        if next_stg >= len(CAT.SWORD_SOUL_QUEST_STAGES):
            engine._log(f"✨ 筑基核心大业告成！【{spec['title']}】圆满，唯一本命剑魂自引仙剑中正式觉醒（引仙剑灵韵+{txp}{lv_note}）！")
            return True, f"✨ 「{spec['title']}」完成！唯一本命剑魂正式觉醒（引仙剑灵韵 +{txp}{lv_note}）！", extra
        engine._log(f"🔥 完成筑基剑魂任务【{spec['title']}】（{next_stg}/{len(CAT.SWORD_SOUL_QUEST_STAGES)}），引仙剑灵韵 +{txp}、剑灵 +{sp_gain}{lv_note}！")
        return True, f"完成「{spec['title']}」（{next_stg}/{len(CAT.SWORD_SOUL_QUEST_STAGES)}）：引仙剑灵韵 +{txp}{lv_note}", extra

    # 30. xx_bagua_unlock — Light or upgrade a node on the concentric Taiji-Bagua Talent Wheel (sw72)
    if act == "xx_bagua_unlock":
        node_id = str(body.get("node_id") or "").strip()
        spec = CAT.BAGUA_NODE_MAP.get(node_id)
        if not spec:
            raise ValueError("未找到对应的太极八卦命盘节点")
        view = _compute_bagua_view(st, xx)
        n_state = next((x for x in view["nodes"] if x["id"] == node_id), None)
        if not n_state:
            raise ValueError("命盘节点状态异常")
        if not n_state["can_unlock"]:
            raise ValueError(n_state.get("lock_reason") or "当前尚不可参悟此节点")

        bg = xx["bagua"]
        nodes_map = bg.setdefault("nodes", {"taiji_core": 1})
        new_lv = int(nodes_map.get(node_id, 0)) + 1
        nodes_map[node_id] = new_lv

        # Record committed polarity (Ring 1) & core Xiang class (Ring 2)
        ring = int(spec["ring"])
        if ring == 1 and not bg.get("polarity"):
            bg["polarity"] = spec["polarity"]
        elif ring == 2 and not bg.get("xiang"):
            bg["xiang"] = node_id

        # Auto-awaken matching flying-sword element & equip basic spell into bottom skill bar
        el_map = spec.get("element_map")
        if el_map in CAT.ELEMENTS:
            se = xx["sword_elements"]
            se["chosen"] = True
            if not se.get("primary"):
                se["primary"] = el_map
            elif not se.get("secondary") and se["primary"] != el_map:
                se["secondary"] = el_map
            # Equip basic spell if not already in active_slots
            basic_sid = f"{el_map}_basic"
            se.setdefault("unlocked_spells", {})[basic_sid] = max(1, int(se.get("unlocked_spells", {}).get(basic_sid, 0)))
            _record_codex_spell(xx, basic_sid)
            slots = list(se.get("active_slots") or [])
            want_slots = max_spell_slots_for(r_stage, sub_l)
            while len(slots) < want_slots:
                slots.append(None)
            if basic_sid not in slots:
                for idx in range(len(slots)):
                    if slots[idx] is None:
                        slots[idx] = basic_sid
                        break
            se["active_slots"] = slots[:want_slots]
            # If Ring 1 chosen (yang/yin), auto-awaken starter element so bottom hotbar immediately lights up
        elif ring == 1:
            se = xx["sword_elements"]
            if not se.get("chosen"):
                starter_el = "fire" if spec["polarity"] == "yang" else "water"
                se["chosen"] = True
                se["primary"] = starter_el
                basic_sid = f"{starter_el}_basic"
                se.setdefault("unlocked_spells", {})[basic_sid] = 1
                _record_codex_spell(xx, basic_sid)
                slots = list(se.get("active_slots") or [])
                want_slots = max_spell_slots_for(r_stage, sub_l)
                while len(slots) < want_slots:
                    slots.append(None)
                if basic_sid not in slots:
                    slots[0] = basic_sid
                se["active_slots"] = slots[:want_slots]

        extra["bagua_node"] = {"id": node_id, "name": spec["name"], "lv": new_lv, "max_lv": int(spec["max_lv"])}
        lv_txt = f" Lv.{new_lv}/{spec['max_lv']}" if int(spec["max_lv"]) > 1 else ""
        engine._log(f"☯ 参悟太极八卦盘：点亮「{spec['name']}」{lv_txt}！")
        return True, f"已点亮「{spec['name']}」{lv_txt}！", extra

    # 30b. xx_bagua_reset — Weekly 1x FREE Bagua talent reset + affordable Gold reset thereafter
    if act == "xx_bagua_reset":
        view = _compute_bagua_view(st, xx)
        spent = int(view.get("points_spent", 0))
        if spent <= 0:
            raise ValueError("当前尚未点亮额外八卦卦点，无需重洗")
        bg = xx.setdefault("bagua", {"nodes": {"taiji_core": 1}, "polarity": None, "xiang": None})
        week_key = date.today().strftime("%Y-W%W")
        free_avail = (str(bg.get("free_reset_week") or "") != week_key)
        cost_txt = "本周免费 1 次"
        if free_avail:
            bg["free_reset_week"] = week_key
        else:
            gold_cost = max(2000, 1500 + spent * 250)
            if int(st.get("gold", 0)) < gold_cost:
                raise ValueError(f"灵金不足（本周免费洗点已用，常规重洗需 {gold_cost:,} 灵金）")
            st["gold"] = int(st.get("gold", 0)) - gold_cost
            cost_txt = f"消耗 {gold_cost:,} 灵金"
        bg["side"] = ""
        bg["polarity"] = None
        bg["xiang"] = None
        bg["nodes"] = {"taiji_core": 1}
        extra["bagua_reset"] = {"refunded": spent, "used_free": free_avail}
        engine._log(f"☯ 太极八卦重洗完成（{cost_txt}），已全额返还 {spent} 点悟道点！")
        return True, f"☯ 八卦盘已重洗（{cost_txt}），退还 {spent} 点悟道点！", extra

    # 36. xx_raid_set_squad (set 4 AI teammate Bagua roles for 5-player coop raids)
    if act == "xx_raid_set_squad":
        roles = body.get("roles")
        if not isinstance(roles, list) or len(roles) != 4:
            raise ValueError("五人共斗剑阵需配置 4 名道友定位")
        cleaned: list[str] = []
        for r in roles:
            rs = str(r or "").strip()
            if rs not in _VALID_COOP_ROLES:
                raise ValueError(f"无效的八卦团队定位：{rs}")
            cleaned.append(rs)
        cr = _refresh_daily_coop_raids(xx)
        cr["squad_roles"] = cleaned
        role_names = "、".join(CAT.COOP_ROLES_META[r]["short"] for r in cleaned)
        extra["squad_roles"] = list(cleaned)
        engine._log(f"⚔ 调整五人共斗剑阵：道友定位【{role_names}】")
        return True, f"已更新共斗道友定位：{role_names}", extra

    # 37. xx_raid_challenge (run 10-round 5-member tactical Bagua coop raid)
    if act == "xx_raid_challenge":
        raid_id = str(body.get("raid_id") or "").strip()
        raid = CAT.COOP_RAID_MAP.get(raid_id)
        if not raid:
            raise ValueError("未找到对应的五人共斗秘境")
        req_s = int(raid["req_stage"])
        req_sub = int(raid.get("req_sub", 1))
        if r_stage < req_s or (r_stage == req_s and sub_l < req_sub):
            raise ValueError(f"境界不足，挑战「{raid['name']}」需达到「{raid['req_realm']}」")
        cr = _refresh_daily_coop_raids(xx)
        if int(cr["daily_used"]) >= int(cr["daily_max"]):
            raise ValueError(f"共斗胜场池已用尽（{cr['daily_used']}/{cr['daily_max']}，3日滚动池每日+3）")

        report = _simulate_coop_raid(engine, st, xx, raid)
        if report["victory"]:
            cr["daily_used"] = int(cr["daily_used"]) + 1
            cr["charges"] = max(0, int(cr["daily_max"]) - int(cr["daily_used"]))
            cr["clears"][raid_id] = int(cr["clears"].get(raid_id, 0)) + 1

            rw = raid["rewards"]
            gold_gain = int(rw["gold"])
            st["gold"] = int(st.get("gold", 0)) + gold_gain

            items_out: list[dict] = []
            chest_id = str(rw["chest_id"])
            chest_qty = max(1, int(rw.get("chest_qty", 1)))
            add_item(xx, r_stage, chest_id, chest_qty, quality="common")
            items_out.append({
                "item_id": chest_id,
                "name": CAT.ITEMS[chest_id]["name"],
                "qty": chest_qty,
                "quality": "common",
            })

            ess_pool = ("ess_metal", "ess_wood", "ess_water", "ess_fire", "ess_earth")
            ess_counts: dict[str, int] = {}
            for _ in range(max(1, int(rw.get("ess_qty", 2)))):
                eid = random.choice(ess_pool)
                ess_counts[eid] = ess_counts.get(eid, 0) + 1
            for eid, eqty in ess_counts.items():
                add_item(xx, r_stage, eid, eqty, quality="common")
                items_out.append({
                    "item_id": eid,
                    "name": CAT.ITEMS[eid]["name"],
                    "qty": eqty,
                    "quality": "common",
                })

            if random.random() < 0.25:
                add_item(xx, r_stage, "manual_sword_scroll", 1, quality="rare")
                items_out.append({
                    "item_id": "manual_sword_scroll",
                    "name": CAT.ITEMS["manual_sword_scroll"]["name"],
                    "qty": 1,
                    "quality": "rare",
                })

            # 高阶协作秘境专属稀世工具与护炉防爆符掉落（二重血渊 -> 六重青莲递增）
            raid_tool_id = None
            raid_tool_qual = "epic"
            if raid_id == "raid_qinglian_emperor":
                rt_r = random.random()
                if rt_r < 0.035:
                    raid_tool_id = random.choice(CAT.RARE_TOOLS_T5)
                    raid_tool_qual = "legendary"
                elif rt_r < 0.12:
                    raid_tool_id = random.choice(CAT.RARE_TOOLS_T4)
                    raid_tool_qual = "epic"
                if random.random() < 0.22:
                    add_item(xx, r_stage, "tal_furnace_guard", 1, quality="epic", prefer_warehouse=True)
                    items_out.append({"item_id": "tal_furnace_guard", "name": "护炉防爆符", "qty": 1, "quality": "epic"})
                if random.random() < 0.08:
                    add_item(xx, r_stage, "universal_taixu_crystal", 1, quality="legendary", prefer_warehouse=True)
                    items_out.append({"item_id": "universal_taixu_crystal", "name": "太虚混元晶", "qty": 1, "quality": "legendary"})
            elif raid_id == "raid_xuanshuang_dragon":
                rt_r = random.random()
                if rt_r < 0.020:
                    raid_tool_id = random.choice(CAT.RARE_TOOLS_T5)
                    raid_tool_qual = "legendary"
                elif rt_r < 0.085:
                    raid_tool_id = random.choice(CAT.RARE_TOOLS_T4)
                    raid_tool_qual = "epic"
                if random.random() < 0.14:
                    add_item(xx, r_stage, "tal_furnace_guard", 1, quality="epic", prefer_warehouse=True)
                    items_out.append({"item_id": "tal_furnace_guard", "name": "护炉防爆符", "qty": 1, "quality": "epic"})
            elif raid_id == "raid_chixiao_phoenix":
                rt_r = random.random()
                if rt_r < 0.012:
                    raid_tool_id = random.choice(CAT.RARE_TOOLS_T5)
                    raid_tool_qual = "legendary"
                elif rt_r < 0.055:
                    raid_tool_id = random.choice(CAT.RARE_TOOLS_T4)
                    raid_tool_qual = "epic"
                if random.random() < 0.08:
                    add_item(xx, r_stage, "tal_furnace_guard", 1, quality="epic", prefer_warehouse=True)
                    items_out.append({"item_id": "tal_furnace_guard", "name": "护炉防爆符", "qty": 1, "quality": "epic"})
            elif raid_id == "raid_taixu_titan":
                rt_r = random.random()
                if rt_r < 0.008:
                    raid_tool_id = random.choice(CAT.RARE_TOOLS_T5)
                    raid_tool_qual = "legendary"
                elif rt_r < 0.038:
                    raid_tool_id = random.choice(CAT.RARE_TOOLS_T4)
                    raid_tool_qual = "epic"
            elif raid_id == "raid_blood_abyss":
                if random.random() < 0.020:
                    raid_tool_id = random.choice(CAT.RARE_TOOLS_T4)
                    raid_tool_qual = "epic"
            if raid_tool_id:
                add_item(xx, r_stage, raid_tool_id, 1, quality=raid_tool_qual)
                items_out.append({
                    "item_id": raid_tool_id,
                    "name": CAT.ITEMS[raid_tool_id]["name"],
                    "qty": 1,
                    "quality": raid_tool_qual,
                })
                engine._log(f"✨ 秘境奇缘！斩杀「{raid['boss_name']}」喜获稀世法器「{CAT.ITEMS[raid_tool_id]['name']}」×1！")

            report["rewards"] = {"gold": gold_gain, "items": items_out}
            cr["last_report"] = report
            extra["raid_report"] = report
            engine._log(f"🏆 五人共斗凯旋！{report['rounds']}回合斩杀「{raid['boss_name']}」，获灵金+{gold_gain}、{CAT.ITEMS[chest_id]['name']}×1！")
            return True, f"共斗大捷！{report['rounds']}回合击败「{raid['boss_name']}」，获得灵金+{gold_gain}与秘境奇珍！", extra

        cr["last_report"] = report
        extra["raid_report"] = report
        miss_txt = "、".join(CAT.COOP_ROLES_META[r]["short"] for r in report["missing_roles"]) if report["missing_roles"] else "战力"
        engine._log(f"⚔ 共斗「{raid['name']}」暂未能破阵（不消耗今日胜场次数），建议补齐【{miss_txt}】后重试！")
        return True, f"未能攻破「{raid['name']}」（不扣除胜场次数），建议调整阵容补齐【{miss_txt}】再战！", extra

    # 34. xx_combat_ai_set
    if act == "xx_combat_ai_set":
        ai_cfg = xx["combat"]["ai"]
        preset = str(body.get("preset") or "").strip()
        if preset:
            if preset not in COMBAT_AI_PRESETS:
                raise ValueError(f"无效战斗AI预设：{preset}（可选 balanced / aggressive / frugal）")
            p = COMBAT_AI_PRESETS[preset]
            ai_cfg["preset"] = preset
            ai_cfg["hp_pct"] = int(p["hp_pct"])
            ai_cfg["mp_pct"] = int(p["mp_pct"])
            ai_cfg["dan_poison_guard"] = bool(p["dan_poison_guard"])
            ai_cfg["spell_mode"] = str(p["spell_mode"])
            ai_cfg["auto_ult"] = bool(p["auto_ult"])

        if "hp_pct" in body and body["hp_pct"] is not None:
            v_hp = int(body["hp_pct"])
            if v_hp not in COMBAT_AI_VALID_HP_PCT:
                raise ValueError(f"气血自动吃丹阈值仅支持 {COMBAT_AI_VALID_HP_PCT}")
            ai_cfg["hp_pct"] = v_hp

        if "mp_pct" in body and body["mp_pct"] is not None:
            v_mp = int(body["mp_pct"])
            if v_mp not in COMBAT_AI_VALID_MP_PCT:
                raise ValueError(f"剑意自动吃丹阈值仅支持 {COMBAT_AI_VALID_MP_PCT}")
            ai_cfg["mp_pct"] = v_mp

        if "dan_poison_guard" in body and body["dan_poison_guard"] is not None:
            ai_cfg["dan_poison_guard"] = bool(body["dan_poison_guard"])

        if "spell_mode" in body and body["spell_mode"] is not None:
            sm = str(body["spell_mode"]).strip()
            if sm not in COMBAT_AI_VALID_SPELL_MODES:
                raise ValueError(f"无效飞剑施法模式：{sm}（可选 auto / elite_only / manual）")
            ai_cfg["spell_mode"] = sm

        if "auto_ult" in body and body["auto_ult"] is not None:
            ai_cfg["auto_ult"] = bool(body["auto_ult"])

        extra["combat_ai"] = dict(ai_cfg)
        p_nm = (COMBAT_AI_PRESETS.get(ai_cfg["preset"]) or {}).get("name", ai_cfg["preset"])
        return True, f"已更新战斗AI策略（{p_nm} · 气血{ai_cfg['hp_pct']}% · 剑意{ai_cfg['mp_pct']}% · 施法:{ai_cfg['spell_mode']}）", extra

    # 35. xx_maiden_start_drill
    if act == "xx_maiden_start_drill":
        pid = _maiden_player_id(engine, st)
        pname = str(st.get("name") or "剑修")
        gate = str(body.get("gate") or "east").strip()
        if gate not in MAIDEN_GATE_MAP:
            gate = "east"
        # Ignore client force=True unless explicit admin env is set (prevents infinite session reset)
        force = bool(body.get("force", False)) and (os.environ.get("SWORDIDLE_ADMIN_FORCE") == "1")
        m = xx.setdefault("maiden", {"session_id": "", "gate": None, "last_auto_tick": 0.0, "last_drops": []})
        # 3-day rolling drill charge pool (max 3, +1 per 24h)
        d_max = 3
        d_chg = int(m.get("drill_charges", d_max))
        d_ts = float(m.get("drill_last_regen", 0.0) or 0.0)
        if d_ts <= 0.0:
            d_ts = now
            m["drill_last_regen"] = d_ts
        elif d_chg < d_max:
            regen_cnt = int(max(0.0, now - d_ts) // 86400.0)
            if regen_cnt > 0:
                d_chg = min(d_max, d_chg + regen_cnt)
                d_ts = now if d_chg >= d_max else (d_ts + regen_cnt * 86400.0)
                m["drill_last_regen"] = d_ts
        m["drill_charges"] = max(0, min(d_max, d_chg))

        needs_new = (_MAIDEN_MGR.phase in ("idle", "reward")) or force
        if needs_new and not force:
            if int(m["drill_charges"]) <= 0:
                rem_h = max(1, int(math.ceil(max(0.0, (float(m["drill_last_regen"]) + 86400.0) - now) / 3600.0)))
                raise ValueError(f"演武兽潮令已耗尽（3日滚动池上限 3 枚，约 {rem_h} 小时后恢复 1 枚，或等待午时/戌时全服兽潮）")
            if int(m["drill_charges"]) >= d_max:
                m["drill_last_regen"] = now
            m["drill_charges"] = int(m["drill_charges"]) - 1

        res = _MAIDEN_MGR.start_drill(pid, pname, gate, now, force=force)
        m["session_id"] = res["session_id"]
        m["gate"] = res["gate"]
        m["last_auto_tick"] = now
        m["last_drops"] = []
        extra["maiden_event"] = _MAIDEN_MGR.snapshot_for(pid, xx, now)
        engine._log(f"🔔 演武兽潮已开启！您已率剑镇守【{MAIDEN_GATE_MAP[res['gate']]}】，修为收益 2.0×（余令 {m['drill_charges']}/{d_max}）！")
        return True, f"演武兽潮开启！已驻守【{MAIDEN_GATE_MAP[res['gate']]}】（守护期间修为 2.0× · 演武令余 {m['drill_charges']}/{d_max}）", extra

    # 36. xx_maiden_join_gate
    if act == "xx_maiden_join_gate":
        pid = _maiden_player_id(engine, st)
        pname = str(st.get("name") or "剑修")
        gate = str(body.get("gate") or "").strip()
        res = _MAIDEN_MGR.join_gate(pid, pname, gate, now)
        m = xx.setdefault("maiden", {"session_id": "", "gate": None, "last_auto_tick": 0.0, "last_drops": []})
        if m.get("session_id") != res["session_id"]:
            m["session_id"] = res["session_id"]
            m["last_drops"] = []
        m["gate"] = res["gate"]
        extra["maiden_event"] = _MAIDEN_MGR.snapshot_for(pid, xx, now)
        engine._log(f"🏯 您已御剑驰援【{res['gate_name']}】，守护城镇天女期间修为 2.0×！")
        return True, f"已驰援镇守【{res['gate_name']}】（2.0× 修为增益生效中）", extra

    # 37. xx_maiden_summon_boss
    if act == "xx_maiden_summon_boss":
        pid = _maiden_player_id(engine, st)
        req_gate = str(body.get("gate") or "").strip() or None
        res = _MAIDEN_MGR.summon_boss(now, gate=req_gate)
        extra["maiden_event"] = _MAIDEN_MGR.snapshot_for(pid, xx, now)
        engine._log(f"👹 妖云蔽日！世界首领【{res['boss_name']}】降临【{res['boss_gate_name']}】！")
        return True, f"世界首领「{res['boss_name']}」已降临【{res['boss_gate_name']}】，速去合击！", extra

    # 38. xx_maiden_strike
    if act == "xx_maiden_strike":
        m_cd = xx.setdefault("maiden", {"session_id": "", "gate": None, "last_auto_tick": 0.0, "last_drops": []})
        last_ms = float(m_cd.get("last_manual_strike_ts", 0.0) or 0.0)
        if (now - last_ms) < 0.95:
            raise ValueError("御剑蓄势中，请稍候再击退兽潮（约 1 秒冷却）")
        m_cd["last_manual_strike_ts"] = now
        stats = engine._stats()
        res = _execute_maiden_strike_core(engine, st, xx, stats, now, log_it=True)
        pid = _maiden_player_id(engine, st)
        extra["maiden_strike"] = res
        extra["maiden_event"] = _MAIDEN_MGR.snapshot_for(pid, xx, now)
        drop_txt = f" · 奇遇获「{res['rare_drop']['name']}」×1！" if res.get("rare_drop") else ""
        if res["phase"] == "boss" or res.get("boss_killed_now"):
            return True, f"御剑重创蚀天妖尊 -{res['dmg']}（累计 {res['total_dmg']}）· 灵金+{res['gold_gain']}{drop_txt}", extra
        return True, f"击退一波兽潮（伤害 {res['dmg']}）· 灵金+{res['gold_gain']}{drop_txt}", extra

    # 39. xx_maiden_pickup_chest
    if act == "xx_maiden_pickup_chest":
        pid = _maiden_player_id(engine, st)
        pname = str(st.get("name") or "剑修")
        raw_idx = body.get("chest_idx")
        c_idx = int(raw_idx) if raw_idx is not None and str(raw_idx).strip() != "" else None
        res = _MAIDEN_MGR.pickup_chest(pid, pname, c_idx, now)

        gold_gain = random.randint(350, 650) + r_stage * 120
        st["gold"] = int(st.get("gold", 0)) + gold_gain
        if random.random() < 0.20:
            loot_id = random.choice(["chest_bronze", "gem_qingtian", "gem_agate"])
            loot_q = "rare"
        else:
            loot_id = random.choice(["chest_wood"] + MAIDEN_ESSENCES)
            loot_q = "common"
        add_item(xx, r_stage, loot_id, 1, quality=loot_q)
        loot_name = CAT.ITEMS[loot_id]["name"]
        _record_maiden_drop(xx, res["session_id"], f"黄金宝箱#{res['chest_idx'] + 1}：灵金+{gold_gain}、{loot_name}×1")
        extra["chest_reward"] = {
            "chest_idx": res["chest_idx"],
            "gold": gold_gain,
            "item_id": loot_id,
            "item_name": loot_name,
            "chests_picked": res["chests_picked"],
            "chests_max": MAIDEN_CHEST_MAX_PER_PLAYER,
        }
        extra["maiden_event"] = _MAIDEN_MGR.snapshot_for(pid, xx, now)
        engine._log(f"🎁 拾取广场黄金宝箱（{res['chests_picked']}/{MAIDEN_CHEST_MAX_PER_PLAYER}）：灵金+{gold_gain}、「{loot_name}」×1！")
        return True, f"拾取黄金宝箱（{res['chests_picked']}/{MAIDEN_CHEST_MAX_PER_PLAYER}）：灵金+{gold_gain}、「{loot_name}」×1！", extra

    # 39B. xx_maiden_claim_base — Claim post-defense base rewards & roll prizes cleanly
    if act == "xx_maiden_claim_base":
        pid = _maiden_player_id(engine, st)
        settle = _MAIDEN_MGR.pop_pending_settlement(pid, now)
        if not settle:
            snap_m = _MAIDEN_MGR.snapshot_for(pid, xx, now)
            extra["maiden_event"] = snap_m
            if snap_m.get("base_claimed"):
                return True, "本次守城基础赏赐已领取过。", extra
            raise ValueError("尚未进入守城结算阶段，或本次兽潮尚未造成有效守城输出")
        parts: list[str] = []
        if settle.get("grant_base"):
            b_gold = 600 + r_stage * 220
            st["gold"] = int(st.get("gold", 0)) + b_gold
            ess_id = random.choice(MAIDEN_ESSENCES)
            add_item(xx, r_stage, ess_id, 2, quality="rare")
            ess_nm = CAT.ITEMS[ess_id]["name"]
            parts.append(f"灵金+{b_gold:,}")
            parts.append(f"{ess_nm}×2")
            _record_maiden_drop(xx, settle["session_id"], f"基础守城赏：灵金+{b_gold}、{ess_nm}×2")
        for r_iid, r_nm in (settle.get("roll_items") or []):
            if r_iid in CAT.ITEMS:
                add_item(xx, r_stage, r_iid, 1, quality="epic")
                parts.append(f"Roll大奖「{r_nm}」×1")
                _record_maiden_drop(xx, settle["session_id"], f"Roll大奖：{r_nm}×1")
        extra["maiden_event"] = _MAIDEN_MGR.snapshot_for(pid, xx, now)
        msg = "🏆 已领取守城基础赏赐：" + (" · ".join(parts) if parts else "守城功勋已入账")
        engine._log(msg)
        return True, msg, extra

    # 36. xx_recharge_sim — Simulated Xianyu recharge (DEV/TEST ONLY; disabled in production unless SWORDIDLE_ALLOW_SIM_RECHARGE=1)
    if act == "xx_recharge_sim":
        if os.environ.get("SWORDIDLE_ALLOW_SIM_RECHARGE") != "1" and os.environ.get("SWORDIDLE_LOCAL_DEV") != "1":
            raise ValueError("正式服已关闭模拟充值入口，请通过仙玉礼码、日常剑令、通天塔或护道获取仙玉")
        pack_id = str(body.get("pack_id") or "").strip()
        pack = CAT.XIANYU_RECHARGE_PACK_MAP.get(pack_id)
        if not pack:
            raise ValueError("无效的仙玉匣档位")
        first_used = xx.setdefault("recharge_first_used", [])
        is_first = pack_id not in first_used
        base_xy = int(pack["xianyu"])
        bonus_xy = int(pack.get("bonus_xianyu", 0)) if (is_first and pack.get("first_double", True)) else 0
        total_xy = base_xy + bonus_xy
        xx["xianyu"] = int(xx.get("xianyu", 0)) + total_xy
        if is_first:
            first_used.append(pack_id)
        extra["recharge"] = {
            "pack_id": pack_id,
            "xianyu": base_xy,
            "bonus_xianyu": bonus_xy,
            "total": total_xy,
            "first_double": is_first,
            "balance": xx["xianyu"],
        }
        dbl_txt = f"（含首充双倍 +{bonus_xy}）" if bonus_xy > 0 else ""
        engine._log(f"💎 开启「{pack['label']}」获得 {total_xy} 仙玉{dbl_txt}，当前仙玉：{xx['xianyu']}")
        return True, f"💎 充值成功！获得 {total_xy} 仙玉{dbl_txt}", extra

    # 37. xx_redeem_code — Case-insensitive once-per-account Xianyu redeem code
    if act == "xx_redeem_code":
        raw_code = str(body.get("code") or "").strip().upper()
        if not raw_code:
            raise ValueError("请输入仙玉兑换码")
        if raw_code not in CAT.REDEEM_CODES:
            raise ValueError("兑换码无效或已过期")
        redeemed = xx.setdefault("redeemed_codes", [])
        if raw_code in redeemed:
            raise ValueError("该兑换码已领取过，不可重复兑换")
        gain = int(CAT.REDEEM_CODES[raw_code])
        xx["xianyu"] = int(xx.get("xianyu", 0)) + gain
        redeemed.append(raw_code)
        extra["redeem"] = {"code": raw_code, "xianyu": gain, "balance": xx["xianyu"]}
        engine._log(f"🎁 兑换仙玉礼码「{raw_code}」成功，获得 {gain} 仙玉（当前 {xx['xianyu']} 仙玉）")
        return True, f"🎁 兑换成功！获得 {gain} 仙玉", extra

    # 38. xx_mall_buy — Purchase scarce items / monthly card / expansions with Xianyu
    if act == "xx_mall_buy":
        item_id = str(body.get("item_id") or "").strip()
        m_item = CAT.XIANYU_MALL_ITEM_MAP.get(item_id)
        if not m_item:
            raise ValueError("未找到该仙玉阁商品")
        _refresh_mall_week(xx)
        limit_type = str(m_item.get("limit_type") or "none")
        limit = int(m_item.get("limit", 0))
        if limit_type == "account" and limit > 0:
            bought = int((xx.get("mall_bought_account") or {}).get(item_id, 0))
            if bought >= limit:
                raise ValueError(f"「{m_item['name']}」已达账号限购上限（{bought}/{limit}）")
        elif limit_type == "weekly" and limit > 0:
            bought = int((xx.get("mall_bought_week") or {}).get(item_id, 0))
            if bought >= limit:
                raise ValueError(f"「{m_item['name']}」已达本周限购上限（{bought}/{limit}）")
        cost = int(m_item["cost"])
        cur_xy = int(xx.get("xianyu", 0))
        if cur_xy < cost:
            raise ValueError(f"仙玉不足（需 {cost} 仙玉，当前 {cur_xy} 仙玉）")
        xx["xianyu"] = cur_xy - cost
        if limit_type == "account":
            acc_map = xx.setdefault("mall_bought_account", {})
            acc_map[item_id] = int(acc_map.get(item_id, 0)) + 1
        elif limit_type == "weekly":
            wk_map = xx.setdefault("mall_bought_week", {})
            wk_map[item_id] = int(wk_map.get(item_id, 0)) + 1

        effect_msg = ""
        if item_id == "monthly_card":
            until = max(now, float(xx.get("monthly_card_until", 0.0))) + 30.0 * 86400.0
            xx["monthly_card_until"] = until
            effect_msg = "青云仙籍月卡已生效/续期 30 天（排程+6、每日领30仙玉）"
        elif item_id == "wh_expand_20":
            xx["wh_extra_slots"] = int(xx.get("wh_extra_slots", 0)) + 20
            effect_msg = f"洞府灵仓永久扩充 +20 格（当前上限 {warehouse_max_slots(xx)} 格）"
        elif item_id == "bag_expand_12":
            xx["bag_extra_slots"] = int(xx.get("bag_extra_slots", 0)) + 12
            effect_msg = f"随身行囊永久扩充 +12 格（当前上限 {inventory_max_slots(xx)} 格）"
        elif item_id == "tal_protect_pack":
            add_item(xx, r_stage, "tal_protect", 3, "common")
            effect_msg = "获得 护器符×3"
        elif item_id == "tal_lucky_pack":
            add_item(xx, r_stage, "tal_lucky", 3, "common")
            effect_msg = "获得 天工幸运符×3"
        elif item_id == "tal_furnace_guard_pack":
            add_item(xx, r_stage, "tal_furnace_guard", 1, "epic", prefer_warehouse=True)
            effect_msg = "获得【宝品】护炉防爆符×1（天炉冲天地失败免反噬、不锁资格）"
        elif item_id == "refine_dew_pack":
            add_item(xx, r_stage, "essence_refine_dew", 3, "rare")
            add_item(xx, r_stage, "sand_t1", 10, "common")
            effect_msg = "获得 凝品灵露×3、淬火砂×10"
        elif item_id == "bagua_reset_pill":
            bg = xx.setdefault("bagua", {})
            bg["side"] = ""
            bg["polarity"] = None
            bg["xiang"] = None
            bg["nodes"] = {}
            effect_msg = "黑白两仪与八卦剑盘已重置，全部悟道点已退还"
        elif item_id == "rename_scroll":
            st["gold"] = int(st.get("gold", 0)) + 500
            st["free_rename_tokens"] = int(st.get("free_rename_tokens", 0)) + 1
            effect_msg = "获得免费改名凭证×1、附赠灵金 +500"
        extra["mall_buy"] = {"item_id": item_id, "cost": cost, "balance": xx["xianyu"]}
        engine._log(f"🛍️ 仙玉阁购得「{m_item['name']}」（-{cost}仙玉）：{effect_msg}")
        return True, f"购得「{m_item['name']}」：{effect_msg}", extra

    # 39. xx_monthly_claim — Claim daily 30 Xianyu with 3-day rolling stockpile (anti-FOMO: up to 3 days = 90 Xianyu!)
    if act == "xx_monthly_claim":
        if not _is_monthly_card_active(xx, now=now):
            raise ValueError("尚未激活「青云仙籍月卡」或月卡已到期")
        today = date.today().isoformat()
        prev_day = str(xx.get("monthly_claim_day") or "")
        if prev_day == today:
            raise ValueError("今日月卡仙玉已领取，明日再来（最长可囤积 3 日）")
        days_acc = 1
        if prev_day:
            try:
                d_prev = date.fromisoformat(prev_day)
                d_now = date.fromisoformat(today)
                days_acc = max(1, min(3, (d_now - d_prev).days))
            except Exception:
                days_acc = 1
        gain_xy = 30 * days_acc
        xx["monthly_claim_day"] = today
        xx["xianyu"] = int(xx.get("xianyu", 0)) + gain_xy
        extra["monthly_claim"] = {"xianyu": gain_xy, "days": days_acc, "day": today, "balance": xx["xianyu"]}
        day_txt = f"（补领 {days_acc} 日囤积）" if days_acc > 1 else ""
        engine._log(f"📅 领取青云仙籍月卡仙玉 +{gain_xy}{day_txt}（当前 {xx['xianyu']} 仙玉）")
        return True, f"📅 领取成功！月卡仙玉 +{gain_xy}{day_txt}（结余 {xx['xianyu']}）", extra

    return False, "", {}


# ---------------------------------------------------------------------------
# 11. Snapshot Builder (world["xx"] + guide/unlocks compatibility)
# ---------------------------------------------------------------------------

def _dynamic_item_desc(spec: dict, iid: str, qual: str, r_stage: int = 0) -> str:
    """Compute quality-accurate item description so inferior/common/uncommon/rare/epic/legendary show real different effects."""
    cat = str(spec.get("cat") or "")
    q_spec = CAT.QUALITIES.get(qual, CAT.QUALITIES["common"])
    q_m = float(q_spec["mult"])

    if cat == "pill_cult":
        base_exp = float(spec.get("exp_val", 10))
        t_int = max(1, min(7, int(spec.get("tier", 1))))
        tier_cn = ("一阶", "二阶", "三阶", "四阶", "五阶", "六阶", "七阶")[t_int - 1]
        realm_mult, over_stages, fit_realm = calc_cult_pill_realm_decay(t_int, r_stage)
        decay_pct = int(round(realm_mult * 100))
        if qual == "inferior":
            lo = max(1, int(round(base_exp * 0.1 * realm_mult)))
            hi = max(1, int(round(base_exp * 1.5 * realm_mult)))
            if over_stages > 0:
                return f"{tier_cn}·适配{fit_realm} | 劣丹且跨{over_stages}境药力衰减至{decay_pct}%：修为 +{lo}~{hi}（耗0.5剂）"
            return f"{tier_cn}·适配{fit_realm} | 劣丹波动：修为 +{lo}~{hi}（耗0.5剂；高于{fit_realm}服用药力衰减）"
        raw_val = max(1, int(round(base_exp * q_m)))
        eff_val = max(1, int(round(raw_val * realm_mult)))
        if over_stages > 0:
            return f"{tier_cn}·适配{fit_realm} | 跨{over_stages}境药力衰减至{decay_pct}%：修为 +{eff_val:,d}（原 +{raw_val:,d}，耗1剂）"
        return f"{tier_cn}·适配{fit_realm} | 服用修为 +{raw_val:,d}（耗1剂；高于{fit_realm}服用将产生药力衰减）"

    if cat == "pill_hp":
        hp_v = max(1, int(round(float(spec.get("hp_val", 40)) * q_m)))
        hp_p = round(float(spec.get("hp_pct", 0.0)) * q_m * 100.0, 1)
        pct_txt = f" 及 {hp_p:g}% 最大气血" if hp_p > 0 else ""
        return f"回复气血 +{hp_v}{pct_txt}"

    if cat == "pill_mp":
        mp_v = max(1, int(round(float(spec.get("mp_val", 25)) * q_m)))
        mp_p = round(float(spec.get("mp_pct", 0.0)) * q_m * 100.0, 1)
        pct_txt = f" 及 {mp_p:g}% 最大剑意" if mp_p > 0 else ""
        return f"回复剑意 +{mp_v}{pct_txt}"

    if cat == "pill_break":
        if qual == "inferior":
            return "劣丹效力 0.5（需 2 颗抵 1 颗凡丹，小层突破专用）"
        return str(spec["desc"])

    if cat == "food":
        f_type = str(spec.get("food_type") or "")
        if f_type == "hp":
            hp_v = max(1, int(round(float(spec.get("hp_val", 60)) * q_m)))
            hp_p = round(float(spec.get("hp_pct", 0.0)) * q_m * 100.0, 1)
            pct_txt = f" + {hp_p:g}% 最大气血" if hp_p > 0 else ""
            return f"立即恢复 {hp_v}{pct_txt} 气血"
        base_pct = float(spec.get("buff_pct", 15))
        eff_pct = int(round(base_pct * (1.0 if q_m <= 1.0 else min(1.35, 1.0 + (q_m - 1.0) * 0.25))))
        if f_type == "combat_xp":
            return f"30分钟内实战五行剑艺经验 +{eff_pct}%"
        if f_type == "cult_exp":
            return f"30分钟内行中修修为 +{eff_pct}%"

    if cat == "tool":
        tm = float(CAT.TOOL_QUALITY_MULTS.get(qual, 1.0))
        eff_spd = round(max(0.0, float(spec.get("speed_bonus", 0.0))) * tm * 100.0, 1)
        base_qb = max(0.0, float(spec.get("quality_bonus", 0.0)))
        eff_qb = round(base_qb * tm * 100.0, 1)
        tier_num = max(1, min(5, int(spec.get("tier", 1))))
        tier_cn = ("一阶", "二阶", "三阶", "四阶", "五阶")[tier_num - 1]
        q_nm = (CAT.QUALITIES.get(qual) or CAT.QUALITIES["common"]).get("name", "凡品")
        slot_cn = {"mine": "采矿", "wood": "伐木", "herb": "采药", "fish": "垂钓", "treasure": "堪舆寻宝"}.get(str(spec.get("tool_slot") or ""), "采集")
        return f"{tier_cn}·{q_nm} | 装备后{slot_cn}提速 +{eff_spd:g}%，高品产出 +{eff_qb:g}%"

    if cat == "talisman" and spec.get("element"):
        bonus_pct = max(8, int(round(12.0 * q_m)))
        return f"激活五行灵威 +{bonus_pct}%，持续 5 分钟"

    if cat == "mat" and int(spec.get("core_essence_gain", 0)) > 0:
        ce_g = max(1, int(round(int(spec["core_essence_gain"]) * max(1.0, q_m * 0.85))))
        txp_g = max(15, int(round(int(spec.get("temper_xp", 100)) * q_m)))
        return f"直接使用：剑格丹髓 +{ce_g} · 淬剑灵韵 +{txp_g}（亦可锻造妖兵或作祭炼灵引）"

    if cat in ("treasure", "exotic") and spec.get("temper_xp"):
        txp = max(15, int(round(float(spec["temper_xp"]) * q_m)))
        return f"可高价售卖或投入本命锻剑淬锋（+{txp} 淬剑灵韵）"

    if cat == "manual":
        art_gain = int(round(85.0 * q_m))
        pct = round(min(10.0, 3.5 * q_m), 1)
        return f"研读获功法熟练 +{art_gain}，并领悟本层 {pct:g}% 修为"

    if cat == "ingot":
        tier_m = 1.0 if iid == "bronze_ingot" else (2.2 if iid == "iron_ingot" else 4.5)
        txp = max(6, int(round(int(SWORD_TEMPER_EXP_BY_QUAL.get(qual, 10)) * tier_m)))
        return f"{spec['desc']}（本品淬剑 +{txp} 灵韵）"

    return str(spec["desc"])


def _serialize_storage(bucket: dict, locked_set: set[str], r_stage: int = 0) -> list[dict]:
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
        sell_p = max(1, int(round(spec["price"] * q_spec["price_mult"] * _npc_sell_rate_for(spec))))
        t_int = int(spec["tier"])
        tier_lbl = ("", "一阶", "二阶", "三阶", "四阶", "五阶", "六阶", "七阶")[min(7, max(0, t_int))]
        realm_decay_pct = 100
        fit_realm_name = ""
        if spec["cat"] == "pill_cult":
            rm, _, fn = calc_cult_pill_realm_decay(t_int, r_stage)
            realm_decay_pct = int(round(rm * 100))
            fit_realm_name = fn
        out.append({
            "key": key,
            "item_id": iid,
            "name": spec["name"],
            "cat": spec["cat"],
            "tier": t_int,
            "tier_label": tier_lbl,
            "realm_decay_pct": realm_decay_pct,
            "fit_realm": fit_realm_name,
            "quality": qual,
            "quality_name": q_name,
            "quality_color": q_spec["color"],
            "qty": q,
            "price": int(spec["price"]),
            "sell_price": sell_p,
            "desc": _dynamic_item_desc(spec, iid, qual, r_stage=r_stage),
            "locked": key in locked_set,
            "usable": spec["cat"] in ("pill_cult", "pill_hp", "pill_mp", "food", "chest", "manual", "treasure", "exotic", "gift") or (spec["cat"] == "talisman" and bool(spec.get("element"))) or (spec["cat"] == "mat" and int(spec.get("core_essence_gain", 0)) > 0),
            "appraise_need": int(spec.get("appraise_need", 0)),
            "is_tool": spec["cat"] == "tool",
            "tool_slot": spec.get("tool_slot"),
        })
    out.sort(key=lambda x: (x["cat"], x["tier"], -CAT.QUALITIES[x["quality"]]["rank"], x["item_id"]))
    return out


SWORD_TEMPER_EXP_BY_QUAL: dict[str, int] = {
    "inferior": 6,
    "common": 10,
    "uncommon": 16,
    "rare": 26,
    "epic": 44,
    "legendary": 80,
}


def _sword_temper_need(lv: int) -> int:
    # sw228: 平滑合理的本命剑万材熔炉养成曲线（告别 1.42^lv 后期指数爆炸，令投入基础材物有所值）
    n = max(0, int(lv))
    if n <= 10:
        return int(280 + n * 220 + n * n * 55)
    return int(round(7980.0 * (1.16 ** (n - 10))))


def _sword_rank_title(lv: int) -> str:
    n = max(0, int(lv))
    if n >= 20:
        return "仙阶道剑"
    if n >= 15:
        return "宝阶玄剑"
    if n >= 10:
        return "珍阶宝剑"
    if n >= 5:
        return "良阶灵剑"
    return "凡阶剑胚"


def _sword_bagua_amp(lv: int) -> float:
    return min(2.0, round(1.0 + max(0, int(lv)) * 0.025, 3))


def _sword_soul_eff(lv: int) -> float:
    return min(1.50, round(0.75 + max(0, int(lv)) * 0.03, 2))


def _calc_bagua_bonuses(xx: dict, forge_lv: int = 0) -> dict[str, float]:
    """Sum all passive stat bonuses from unlocked Taiji-Bagua nodes, amplified by Natal Sword forge_lv (+5%/lv)."""
    bg = xx.get("bagua") or {}
    nodes = bg.get("nodes") or {"taiji_core": 1}
    amp = _sword_bagua_amp(forge_lv)
    totals: dict[str, float] = {
        "atk_pct": 0.0,
        "hp_pct": 0.0,
        "def_pct": 0.0,
        "crit_pct": 0.0,
        "crit_dmg_pct": 0.0,
        "spell_pct": 0.0,
        "cult_pct": 0.0,
        "drop_pct": 0.0,
    }
    for nid, lv_raw in nodes.items():
        lv = max(0, int(lv_raw or 0))
        if lv <= 0:
            continue
        spec = CAT.BAGUA_NODE_MAP.get(nid)
        if not spec:
            continue
        for k, v in (spec.get("stats") or {}).items():
            if k in totals:
                totals[k] = round(totals[k] + float(v) * lv * amp, 2)
    return totals


_VALID_COOP_ROLES: tuple[str, ...] = ("burst", "aoe", "buffer", "healer", "tank")
_AI_SWORDMATE_NAMES: dict[str, str] = {
    "burst": "破穹·赤霄",
    "aoe": "疾风·雷鸣",
    "buffer": "灵韵·风眠",
    "healer": "寒渊·清澜",
    "tank": "玄岳·石坚",
}


def _refresh_daily_coop_raids(xx: dict) -> dict:
    """3-day rolling stockpile for 5-player Coop Raids (+3/day, cap 9; keeps daily_used/daily_max compatible)."""
    today = date.today().isoformat()
    pool_max = 9
    cr = xx.setdefault("coop_raids", {
        "daily_day": today,
        "daily_used": pool_max - 3,
        "daily_max": pool_max,
        "charges": 3,
        "squad_roles": ["tank", "healer", "buffer", "aoe"],
        "last_report": None,
        "clears": {},
    })
    if "charges" not in cr:
        old_left = max(0, int(cr.get("daily_max", 3)) - int(cr.get("daily_used", 0)))
        cr["charges"] = min(pool_max, max(3, old_left))
    prev_day = str(cr.get("daily_day") or "")
    if prev_day != today:
        days = 1
        if prev_day:
            try:
                days = max(1, min(3, (date.fromisoformat(today) - date.fromisoformat(prev_day)).days))
            except Exception:
                days = 1
        cr["charges"] = min(pool_max, max(0, int(cr.get("charges", 0))) + 3 * days)
        cr["daily_day"] = today
    cr["charges"] = max(0, min(pool_max, int(cr.get("charges", 3))))
    cr["daily_max"] = pool_max
    cr["daily_used"] = max(0, pool_max - cr["charges"])
    roles = cr.get("squad_roles")
    if not isinstance(roles, list) or len(roles) != 4 or any(r not in _VALID_COOP_ROLES for r in roles):
        cr["squad_roles"] = ["tank", "healer", "buffer", "aoe"]
    if not isinstance(cr.get("clears"), dict):
        cr["clears"] = {}
    return cr


def _calc_bagua_coop_profile(st: dict, xx: dict) -> dict:
    """Aggregate coop_stats from unlocked Bagua nodes (amplified by 1 + forge_lv * 0.05) and determine primary role."""
    bg = xx.get("bagua") or {}
    nodes = bg.get("nodes") or {"taiji_core": 1}
    forge_lv = max(0, int((st.get("flying_sword") or {}).get("forge_lv", 0)))
    amp = _sword_bagua_amp(forge_lv)
    metrics: dict[str, float] = {
        "break_armor_pct": 0.0,
        "execute_pct": 0.0,
        "aoe_cleave": 0.0,
        "team_atk_pct": 0.0,
        "team_haste_pct": 0.0,
        "team_heal_pct": 0.0,
        "team_shield_pct": 0.0,
        "taunt_power": 0.0,
    }
    for nid, lv_raw in nodes.items():
        lv = max(0, int(lv_raw or 0))
        if lv <= 0:
            continue
        spec = CAT.BAGUA_NODE_MAP.get(nid)
        if not spec:
            continue
        for k, v in (spec.get("coop_stats") or {}).items():
            if k in metrics:
                metrics[k] = round(metrics[k] + float(v) * lv * amp, 2)

    scores = {
        "burst": metrics["break_armor_pct"] * 2.0 + metrics["execute_pct"] * 1.2,
        "aoe": metrics["aoe_cleave"] * 12.0 + metrics["team_haste_pct"] * 0.4,
        "buffer": metrics["team_atk_pct"] * 2.5 + metrics["team_haste_pct"] * 1.8,
        "healer": metrics["team_heal_pct"] * 2.2,
        "tank": metrics["team_shield_pct"] * 2.2 + metrics["taunt_power"] * 0.4,
    }
    best_role, best_score = max(scores.items(), key=lambda kv: kv[1])
    primary_role = best_role if best_score > 0.0 else "balanced"
    meta = CAT.COOP_ROLES_META.get(primary_role, CAT.COOP_ROLES_META["balanced"])
    return {
        "primary_role": primary_role,
        "role_name": meta["name"],
        "role_short": meta["short"],
        "role_desc": meta["desc"],
        "metrics": metrics,
    }


def _simulate_coop_raid(engine: object, st: dict, xx: dict, raid: dict) -> dict:
    """Run a 10-round 5-member tactical Bagua coop raid simulation."""
    stats = engine._stats()
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    coop_profile = _calc_bagua_coop_profile(st, xx)
    cr = _refresh_daily_coop_raids(xx)
    squad_roles = list(cr["squad_roles"])

    dc_avg = max(10.0, (float(stats.get("dc_min", 15)) + float(stats.get("dc_max", 20))) * 0.5)
    crit_rate = max(0.05, min(0.85, float(stats.get("crit_rate", 10.0)) / 100.0))
    crit_dmg_mult = max(1.3, float(stats.get("crit_dmg", 150.0)) / 100.0)
    mit_pct = max(0.0, min(0.65, float(stats.get("mitigation_pct", 20.0)) / 100.0))
    player_max_hp = max(120.0, float(stats.get("max_hp", 200)))

    # Five-member sword array scaling so each round represents a full tactical volley
    stage_idx = max(0, r_stage - 1)
    array_atk_scale = 18.0 * (2.6 ** stage_idx)
    array_hp_scale = 3.2 * (1.8 ** stage_idx)

    player_base_atk = dc_avg * array_atk_scale
    player_raid_hp = player_max_hp * array_hp_scale
    p_role = str(coop_profile["primary_role"])
    p_metrics = coop_profile["metrics"]

    # Build 5-member roster: player + 4 AI swordmates (~82% power)
    members: list[dict] = [
        {
            "is_player": True,
            "name": str(st.get("name") or "本尊剑修"),
            "role": p_role,
            "role_name": CAT.COOP_ROLES_META[p_role]["name"],
            "hp": player_raid_hp,
            "max_hp": player_raid_hp,
            "shield_hp": 0.0,
            "atk": player_base_atk,
            "mit": mit_pct,
            "metrics": dict(p_metrics),
            "poison": 0,
            "dmg": 0.0,
            "heal": 0.0,
            "shield": 0.0,
            "buff_contrib": 0.0,
        }
    ]

    # Pull up to 4 real sect-mate snapshots when in a Sect (+8% camaraderie synergy over AI swordmates!)
    real_sect_allies: list[dict] = []
    try:
        my_aid_r = str(getattr(engine, "account_id", "") or st.get("account_id") or "")
        my_sec = _SR.ensure_player_sect(st)
        my_sid = str(my_sec.get("sect_id") or "")
        if my_sid:
            with _SR._SECT_LOCK:
                s_db = _SR._load_sects_unlocked()
                s_obj = (s_db.get("sects") or {}).get(my_sid)
            if isinstance(s_obj, dict):
                mems = [
                    m for mid, m in (s_obj.get("members") or {}).items()
                    if mid != my_aid_r and isinstance(m, dict) and str(m.get("name") or "").strip()
                ]
                mems.sort(key=lambda x: int(x.get("power", 0) or 0), reverse=True)
                real_sect_allies = mems[:4]
    except Exception:
        real_sect_allies = []

    role_count: dict[str, int] = {}
    for idx_m, ai_role in enumerate(squad_roles):
        role_count[ai_role] = role_count.get(ai_role, 0) + 1
        suffix = f"·{role_count[ai_role]}" if role_count[ai_role] > 1 else ""
        sect_ally = real_sect_allies[idx_m] if idx_m < len(real_sect_allies) else None
        ally_name = f"同宗·{str(sect_ally['name'])[:8]}" if sect_ally else f"{_AI_SWORDMATE_NAMES[ai_role]}{suffix}"
        power_scale = 0.90 if sect_ally else 0.82
        ai_metrics = {
            "break_armor_pct": 14.0 if ai_role == "burst" else 0.0,
            "execute_pct": 24.0 if ai_role == "burst" else 0.0,
            "aoe_cleave": 4.0 if ai_role == "aoe" else 0.0,
            "team_atk_pct": 16.0 if ai_role == "buffer" else 0.0,
            "team_haste_pct": 14.0 if ai_role == "buffer" else 0.0,
            "team_heal_pct": 20.0 if ai_role == "healer" else 0.0,
            "team_shield_pct": 18.0 if ai_role == "tank" else 0.0,
            "taunt_power": 80.0 if ai_role == "tank" else 0.0,
        }
        ai_hp_mult = 1.25 if ai_role == "tank" else power_scale
        ai_hp = player_raid_hp * ai_hp_mult
        members.append({
            "is_player": False,
            "is_sect_ally": bool(sect_ally),
            "name": ally_name,
            "role": ai_role,
            "role_name": CAT.COOP_ROLES_META[ai_role]["name"],
            "hp": ai_hp,
            "max_hp": ai_hp,
            "shield_hp": 0.0,
            "atk": player_base_atk * power_scale,
            "mit": min(0.72, mit_pct + (0.14 if ai_role == "tank" else 0.0)),
            "metrics": ai_metrics,
            "poison": 0,
            "dmg": 0.0,
            "heal": 0.0,
            "shield": 0.0,
            "buff_contrib": 0.0,
        })

    # Role coverage across the 5 members
    all_roles = {m["role"] for m in members}
    role_coverage = {
        "tank": "tank" in all_roles,
        "healer": "healer" in all_roles,
        "buffer": "buffer" in all_roles,
        "aoe": "aoe" in all_roles,
        "burst": "burst" in all_roles,
    }
    missing_roles = [r for r in ("tank", "healer", "buffer", "aoe", "burst") if not role_coverage[r]]

    boss_hp_max = float(raid["boss_hp"])
    boss_hp = boss_hp_max
    boss_atk = float(raid["boss_atk"])
    adds_alive = 0
    highlights: list[str] = []
    role_dmg_mult = {
        "burst": 1.35,
        "aoe": 1.05,
        "buffer": 0.78,
        "healer": 0.62,
        "tank": 0.68,
        "balanced": 1.00,
    }

    def _apply_damage_to_member(m: dict, raw_dmg: float) -> float:
        dmg_after_mit = max(1.0, raw_dmg * (1.0 - float(m["mit"])))
        if m["shield_hp"] > 0.0:
            absorbed = min(m["shield_hp"], dmg_after_mit)
            m["shield_hp"] -= absorbed
            dmg_after_mit -= absorbed
        if dmg_after_mit > 0.0:
            m["hp"] = max(0.0, m["hp"] - dmg_after_mit)
        return dmg_after_mit

    rounds_fought = 0
    for rd in range(1, 11):
        alive = [m for m in members if m["hp"] > 0.0]
        if not alive or boss_hp <= 0.0:
            break
        rounds_fought = rd

        # 1. Buffer phase: amplify team ATK & Haste
        buffers = [m for m in alive if m["role"] == "buffer"]
        team_atk_bonus = 0.0
        team_haste_bonus = 0.0
        for bf in buffers:
            atk_p = max(12.0, float(bf["metrics"].get("team_atk_pct", 0.0)))
            haste_p = max(10.0, float(bf["metrics"].get("team_haste_pct", 0.0)))
            team_atk_bonus += atk_p
            team_haste_bonus += haste_p
        team_atk_bonus = min(55.0, team_atk_bonus)
        team_haste_bonus = min(45.0, team_haste_bonus)
        buff_mult = (1.0 + team_atk_bonus / 100.0) * (1.0 + team_haste_bonus / 100.0)

        # 2. Tank shield phase: refresh team shield before boss mechanics
        tanks = [m for m in alive if m["role"] == "tank"]
        if tanks:
            for tk in tanks:
                sh_pct = max(12.0, float(tk["metrics"].get("team_shield_pct", 0.0)))
                per_member_shield = tk["max_hp"] * min(0.32, sh_pct / 100.0)
                for mate in alive:
                    mate["shield_hp"] = max(mate["shield_hp"], per_member_shield)
                    tk["shield"] += per_member_shield

        # 3. Boss mechanics by round
        # Round 4 / 7: Summon Adds (妖潮小怪)
        if rd in (4, 7):
            adds_alive = 3
            aoes = [m for m in alive if m["role"] == "aoe"]
            if aoes:
                adds_alive = 0
                aoe_lead = aoes[0]
                aoe_lead["dmg"] += aoe_lead["atk"] * 0.65
                highlights.append(f"第{rd}回合：{raid['boss_name']}召出妖潮小怪，{aoe_lead['name']}【疾风群攻】瞬清妖潮并回流全队剑意！")
            else:
                highlights.append(f"第{rd}回合：{raid['boss_name']}召出妖潮小怪（缺少群攻），Boss获得45%减伤且妖潮围攻全队！")

        # Round 2 / 5 / 8: Heavy Snipe (点名重击)
        if rd in (2, 5, 8):
            if tanks:
                tk = tanks[0]
                snipe_raw = boss_atk * 1.45
                _apply_damage_to_member(tk, snipe_raw)
                highlights.append(f"第{rd}回合：{raid['boss_name']}施放【点名重击】，{tk['name']}开启玄岳嘲讽与剑罡护盾稳稳吃下！")
            else:
                dps_pool = [m for m in alive if m["role"] in ("burst", "aoe", "buffer", "balanced")] or alive
                target = random.choice(dps_pool)
                snipe_raw = boss_atk * 2.2
                taken = _apply_damage_to_member(target, snipe_raw)
                ko_txt = "（重伤倒地！）" if target["hp"] <= 0.0 else ""
                highlights.append(f"第{rd}回合：{raid['boss_name']}【点名重击】无人嘲讽，重创{target['name']}造成{int(round(taken))}点伤害{ko_txt}")

        # Round 3 / 6 / 9: Poison Mist (毒雾瘴气)
        if rd in (3, 6, 9):
            healers = [m for m in alive if m["role"] == "healer"]
            if healers:
                hl = healers[0]
                heal_pct = max(16.0, float(hl["metrics"].get("team_heal_pct", 0.0)))
                for mate in alive:
                    mate["poison"] = 0
                    h_amt = mate["max_hp"] * min(0.36, (14.0 + heal_pct * 0.6) / 100.0)
                    actual_h = min(mate["max_hp"] - mate["hp"], h_amt)
                    mate["hp"] = min(mate["max_hp"], mate["hp"] + h_amt)
                    hl["heal"] += max(actual_h, h_amt * 0.35)
                highlights.append(f"第{rd}回合：{raid['boss_name']}散布【毒雾瘴气】，{hl['name']}施展寒渊甘霖瞬间净化全队并回春！")
            else:
                for mate in alive:
                    mate["poison"] = min(3, int(mate["poison"]) + 1)
                highlights.append(f"第{rd}回合：{raid['boss_name']}散布【毒雾瘴气】（缺少治疗），全队深陷剧毒持续掉血！")

        # Ongoing Boss basic cleave & poison DoT & adds chip damage
        alive = [m for m in members if m["hp"] > 0.0]
        if not alive:
            break
        for mate in alive:
            # Boss normal attack hits tank harder or random splash
            if tanks and mate is tanks[0]:
                _apply_damage_to_member(mate, boss_atk * 0.85)
            else:
                _apply_damage_to_member(mate, boss_atk * (0.28 if tanks else 0.55))
            if mate["poison"] > 0:
                _apply_damage_to_member(mate, boss_atk * 0.65 * mate["poison"])
            if adds_alive > 0:
                _apply_damage_to_member(mate, boss_atk * 0.50)

        # Healer steady round sustain
        alive = [m for m in members if m["hp"] > 0.0]
        if not alive:
            break
        for hl in [m for m in alive if m["role"] == "healer"]:
            heal_pct = max(14.0, float(hl["metrics"].get("team_heal_pct", 0.0)))
            for mate in alive:
                if mate["hp"] < mate["max_hp"]:
                    h_amt = mate["max_hp"] * min(0.24, (10.0 + heal_pct * 0.4) / 100.0)
                    actual_h = min(mate["max_hp"] - mate["hp"], h_amt)
                    mate["hp"] = min(mate["max_hp"], mate["hp"] + h_amt)
                    hl["heal"] += actual_h

        # 4. Team Offense phase
        alive = [m for m in members if m["hp"] > 0.0]
        if not alive:
            break
        bursts = [m for m in alive if m["role"] == "burst"]
        armor_break_pct = 0.0
        for br in bursts:
            armor_break_pct += max(10.0, float(br["metrics"].get("break_armor_pct", 0.0)))
        armor_break_pct = min(40.0, armor_break_pct)
        armor_mult = 1.0 + armor_break_pct / 100.0
        adds_dr = 0.55 if adds_alive > 0 else 1.0
        sword_intent_bonus = 1.10 if (rd in (4, 7) and any(m["role"] == "aoe" for m in alive)) else 1.0
        is_execute_phase = (boss_hp / boss_hp_max) <= 0.35

        if rd == 1 and bursts:
            highlights.append(f"第1回合：{bursts[0]['name']}挂上【破罡印】（全队增伤+{int(round(armor_break_pct))}%），五人剑阵齐鸣！")

        round_total_buff_extra = 0.0
        for m in alive:
            base_hit = m["atk"] * role_dmg_mult.get(m["role"], 1.0)
            # Crit expectation with slight variance
            is_crit = random.random() < (crit_rate + (0.12 if m["role"] == "burst" else 0.0))
            c_mult = crit_dmg_mult if is_crit else 1.0
            exec_mult = 1.0
            if is_execute_phase and m["role"] == "burst":
                exec_pct = max(18.0, float(m["metrics"].get("execute_pct", 0.0)))
                exec_mult = 1.0 + min(0.65, exec_pct / 100.0)
            raw_unbuffed = base_hit * c_mult * armor_mult * adds_dr * sword_intent_bonus * exec_mult * random.uniform(0.94, 1.06)
            final_dmg = raw_unbuffed * buff_mult
            round_total_buff_extra += max(0.0, final_dmg - raw_unbuffed)
            m["dmg"] += final_dmg
            boss_hp -= final_dmg

        if buffers and round_total_buff_extra > 0.0:
            per_buf = round_total_buff_extra / len(buffers)
            for bf in buffers:
                bf["buff_contrib"] += per_buf

        if is_execute_phase and bursts and boss_hp <= 0.0:
            highlights.append(f"第{rd}回合：{bursts[0]['name']}触发低血斩杀，一剑破穹终结{raid['boss_name']}！")
        elif adds_alive > 0:
            adds_alive = max(0, adds_alive - 1)

    victory = boss_hp <= 0.0
    if not victory:
        if not any(m["hp"] > 0.0 for m in members):
            highlights.append(f"第{rounds_fought}回合：全队力竭落败，建议补齐缺失定位后重整剑阵！")
        else:
            highlights.append(f"第10回合：{raid['boss_name']}触发狂暴倒计时（剩余气血 {int(round(max(0.0, boss_hp)))}），输出不足！")

    members_out = [
        {
            "is_player": bool(m.get("is_player", False)),
            "name": m["name"],
            "role": m["role"],
            "role_name": m["role_name"],
            "max_hp": int(round(m["max_hp"])),
            "hp_left": int(round(m["hp"])),
            "dmg": int(round(m["dmg"])),
            "heal": int(round(m["heal"])),
            "shield": int(round(m["shield"])),
            "buff_contrib": int(round(m["buff_contrib"])),
            "alive": m["hp"] > 0.0,
        }
        for m in members
    ]

    # Build 3+ minute (185~225s) 3-phase real-time tactical battle script for PC & Mobile 2.5D arena
    dur_sec = max(185, int(raid.get("duration_sec", 195)))
    covered_cnt = sum(1 for v in role_coverage.values() if v)
    cohesion_score = min(100, 42 + covered_cnt * 11 + (8 if victory else 0))
    cohesion_grade = "S" if cohesion_score >= 90 else ("A" if cohesion_score >= 76 else ("B" if cohesion_score >= 60 else "C"))

    def _actor_name(role_k: str, fallback: str) -> str:
        for mm in members:
            if mm["role"] == role_k:
                return str(mm["name"])
        return fallback

    tk_nm = _actor_name("tank", "无坦盾")
    hl_nm = _actor_name("healer", "无治疗")
    bf_nm = _actor_name("buffer", "无增益")
    aoe_nm = _actor_name("aoe", "无群攻")
    br_nm = _actor_name("burst", "本尊剑修")
    boss_nm = str(raid["boss_name"])

    timeline: list[dict] = [
        {"t": 4, "type": "buff_link", "ok": role_coverage["buffer"], "actor": bf_nm, "title": "八卦灵脉连携",
         "text": f"{bf_nm}展开【灵韵八卦阵】，五道灵脉串联全队（攻速+18%·剑威+24%）！" if role_coverage["buffer"] else "队伍缺少增益位，灵脉连携偏弱，全队各自迎敌！"},
        {"t": 18, "type": "snipe", "ok": role_coverage["tank"], "actor": tk_nm, "title": "点名重击",
         "text": f"{boss_nm}蓄力【点名重击】！{tk_nm}踏步嘲讽，玄岳重盾稳稳吃下！" if role_coverage["tank"] else f"{boss_nm}【点名重击】无人嘲讽，剑阵后排受创！"},
        {"t": 34, "type": "poison", "ok": role_coverage["healer"], "actor": hl_nm, "title": "毒雾瘴气",
         "text": f"{boss_nm}喷吐【毒雾瘴气】，{hl_nm}施展寒渊甘霖瞬净全队剧毒并群疗！" if role_coverage["healer"] else f"{boss_nm}散布【毒雾瘴气】（缺治疗），全队持续扣血！"},
        {"t": 50, "type": "adds", "ok": role_coverage["aoe"], "actor": aoe_nm, "title": "妖潮涌动",
         "text": f"{boss_nm}召出 3 只妖潮小怪！{aoe_nm}【疾风群攻】剑雨横扫瞬清小怪！" if role_coverage["aoe"] else f"{boss_nm}召出妖潮小怪（缺群攻），Boss 获得减伤护体！"},
        {"t": 68, "type": "phase2", "ok": True, "actor": boss_nm, "title": "二阶段 · 真身觉醒",
         "text": f"⚠ {boss_nm}气血跌破 65%！妖气冲天进入【二阶段 · 真身狂态】，全队剑阵戒备！"},
        {"t": 84, "type": "shield", "ok": role_coverage["burst"], "actor": br_nm, "title": "玄罡护盾",
         "text": f"{boss_nm}凝结【玄罡护盾】！{br_nm}挂上破罡印，率全队集火轰碎妖盾！" if role_coverage["burst"] else f"{boss_nm}凝结【玄罡护盾】（缺爆发），破盾缓慢！"},
        {"t": 102, "type": "snipe", "ok": role_coverage["tank"], "actor": tk_nm, "title": "破甲重斩",
         "text": f"{boss_nm}发动【破甲重斩】！{tk_nm}开启不动如山护盾护住全队！" if role_coverage["tank"] else f"{boss_nm}【破甲重斩】撕裂阵型，全队气血骤降！"},
        {"t": 118, "type": "poison", "ok": role_coverage["healer"], "actor": hl_nm, "title": "煞气侵体",
         "text": f"{boss_nm}引爆【煞气侵体】，{hl_nm}青莲甘霖连环回春稳住血线！" if role_coverage["healer"] else f"{boss_nm}引爆【煞气侵体】（缺治疗），血线告急！"},
        {"t": 135, "type": "adds", "ok": role_coverage["aoe"], "actor": aoe_nm, "title": "二波妖潮",
         "text": f"{boss_nm}再召精锐妖潮！{aoe_nm}御风万剑清场并回流全队剑意！" if role_coverage["aoe"] else f"二波妖潮围攻剑阵，全队承受额外伤害！"},
        {"t": 152, "type": "phase3", "ok": True, "actor": boss_nm, "title": "三阶段 · 决死狂暴",
         "text": f"🔥 {boss_nm}气血跌破 30%！进入【三阶段 · 决死狂暴】，全队开启五人八卦合击！"},
        {"t": 168, "type": "combo_ult", "ok": True, "actor": br_nm, "title": "五人八卦合击",
         "text": f"⚔ 五人八卦剑阵共鸣 100%！{bf_nm}增幅、{tk_nm}护盾、{hl_nm}回春、{aoe_nm}清障、{br_nm}一剑破穹！"},
        {"t": dur_sec - 12, "type": "snipe", "ok": role_coverage["tank"], "actor": tk_nm, "title": "终末一击",
         "text": f"{boss_nm}垂死反扑！{tk_nm}死守阵眼，为全队争得致命斩杀窗口！" if role_coverage["tank"] else f"{boss_nm}垂死反扑重创阵型，全队拼死一搏！"},
    ]

    return {
        "raid_id": raid["id"],
        "raid_name": raid["name"],
        "boss_name": raid["boss_name"],
        "boss_img": str(raid.get("boss_img") or ""),
        "boss_theme": str(raid.get("boss_theme") or "bamboo"),
        "duration_sec": dur_sec,
        "cohesion_score": cohesion_score,
        "cohesion_grade": cohesion_grade,
        "victory": victory,
        "rounds": rounds_fought,
        "boss_hp_left": max(0, int(round(boss_hp))),
        "boss_hp_max": int(round(boss_hp_max)),
        "role_coverage": role_coverage,
        "missing_roles": missing_roles,
        "members": members_out,
        "highlights": highlights[:8],
        "timeline": timeline,
        "rewards": {"gold": 0, "items": []},
    }


def _compute_bagua_view(st: dict, xx: dict) -> dict:
    """Compute concentric 5-ring Taiji-Bagua Talent Wheel state for snapshot & unlock validation."""
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    sub_l = max(1, int(st.get("sub_layer", 1)))
    bg = xx.setdefault("bagua", {"nodes": {"taiji_core": 1}, "polarity": None, "xiang": None})
    nodes_map = bg.setdefault("nodes", {"taiji_core": 1})
    if int(nodes_map.get("taiji_core", 0)) < 1:
        nodes_map["taiji_core"] = 1

    cum_layers = sum(int(CAT.REALM_BREAK_TABLE[s]["layers"]) for s in range(r_stage)) + max(0, sub_l - 1)
    # sw168: Tighter, more meaningful Bagua point pacing (e.g. JinDan L6 ~21 pts instead of 33)
    points_total = 2 + (cum_layers // 2) + r_stage
    points_spent = sum(max(0, int(lv or 0)) for nid, lv in nodes_map.items() if nid != "taiji_core")
    points_avail = max(0, points_total - points_spent)
    polarity = bg.get("polarity")  # None | "yang" | "yin"
    xiang = bg.get("xiang")        # None | "xiang_taiyang" | ...
    sibling_xiang_unlocked = r_stage >= 2  # 筑基境即可兼修同仪另一四象，金丹境同仪全脉皆可广点
    cross_unlocked = r_stage >= 7          # 合体境解锁太极鱼眼 · 阴阳合并

    realm_names = {int(k): str(v.get("name", f"第{k}境")) for k, v in CAT.REALM_BREAK_TABLE.items()}
    nodes_view: list[dict] = []
    active_hexagrams: list[str] = []

    for spec in CAT.BAGUA_NODES:
        nid = spec["id"]
        ring = int(spec["ring"])
        lv = max(0, int(nodes_map.get(nid, 0)))
        max_lv = int(spec["max_lv"])
        req_stage = int(spec["req_stage"])
        n_pol = spec["polarity"]
        parents = list(spec.get("parents") or [])
        pmode = str(spec.get("parent_mode") or "any")

        if ring == 4 and lv > 0:
            active_hexagrams.append(spec["name"])

        can_unlock = True
        lock_reason = ""

        if lv >= max_lv:
            can_unlock = False
            lock_reason = "已参悟圆满"
        elif r_stage < req_stage:
            can_unlock = False
            req_r_name = realm_names.get(req_stage, f"第{req_stage}境")
            lock_reason = f"需达到「{req_r_name}」方可参悟"
        elif ring == 1 and polarity and n_pol != polarity and not cross_unlocked:
            can_unlock = False
            lock_reason = "两仪已定，须至「合体境」借太极鱼眼阴阳合并"
        elif ring == 2:
            if xiang and xiang != nid:
                if n_pol == polarity and not sibling_xiang_unlocked:
                    can_unlock = False
                    lock_reason = "主四象已定，须至「筑基境」方可兼修同仪副四象"
                elif n_pol != polarity and not cross_unlocked:
                    can_unlock = False
                    lock_reason = "对立两仪流派须至「合体境」方可阴阳合并"
            elif polarity and n_pol != polarity and not cross_unlocked:
                can_unlock = False
                lock_reason = "须至「合体境」方可阴阳合并参悟对立流派"
        elif ring in (3, 4, 5, 6):
            if n_pol in ("both", "cross") and not cross_unlocked:
                can_unlock = False
                lock_reason = "阴阳合璧至尊重卦须至「合体境」解锁太极鱼眼"
            elif polarity and n_pol in ("yang", "yin") and n_pol != polarity and not cross_unlocked:
                can_unlock = False
                lock_reason = "须至「合体境」方可阴阳合并参悟对立卦脉"

        if can_unlock and parents:
            if pmode == "all":
                missing = [CAT.BAGUA_NODE_MAP[p]["short"] for p in parents if int(nodes_map.get(p, 0)) <= 0 and p in CAT.BAGUA_NODE_MAP]
                if missing:
                    can_unlock = False
                    lock_reason = f"需先点亮前置：{' + '.join(missing)}"
            else:
                if not any(int(nodes_map.get(p, 0)) > 0 for p in parents):
                    p_names = [CAT.BAGUA_NODE_MAP[p]["short"] for p in parents if p in CAT.BAGUA_NODE_MAP]
                    can_unlock = False
                    lock_reason = f"需先点亮前置：{' 或 '.join(p_names)}"

        if can_unlock and points_avail <= 0:
            can_unlock = False
            lock_reason = "卦点不足（突破境界小层可累进获卦点）"

        nodes_view.append({
            **spec,
            "node_tier": str(spec.get("node_tier") or "core"),
            "role_tag": str(spec.get("role_tag") or ""),
            "coop_desc": str(spec.get("coop_desc") or ""),
            "lv": lv,
            "unlocked": lv > 0,
            "maxed": lv >= max_lv,
            "can_unlock": can_unlock,
            "lock_reason": lock_reason,
            "req_realm_name": realm_names.get(req_stage, ""),
        })

    pol_label = "炽白 · 阳仪（爆发）" if polarity == "yang" else ("玄黑 · 阴仪（持续）" if polarity == "yin" else "未定两仪")
    xiang_spec = CAT.BAGUA_NODE_MAP.get(str(xiang or ""))
    xiang_label = xiang_spec["name"] if xiang_spec else "未定四象流派"

    week_key_bg = date.today().strftime("%Y-W%W")
    free_reset_avail = (str(bg.get("free_reset_week") or "") != week_key_bg)
    reset_gold_cost = 0 if free_reset_avail else max(2000, 1500 + points_spent * 250)
    f_lv_bg = max(0, int((st.get("flying_sword") or {}).get("forge_lv", 0)))
    forge_amp_pct_val = round((_sword_bagua_amp(f_lv_bg) - 1.0) * 100.0, 1)

    return {
        "points_total": points_total,
        "points_spent": points_spent,
        "points_avail": points_avail,
        "polarity": polarity,
        "polarity_label": pol_label,
        "xiang": xiang,
        "xiang_label": xiang_label,
        "sibling_xiang_unlocked": sibling_xiang_unlocked,
        "cross_unlocked": cross_unlocked,
        "cross_unlock_realm": "合体境",
        "active_hexagrams": active_hexagrams,
        "bonuses": _calc_bagua_bonuses(xx, forge_lv=f_lv_bg),
        "forge_amp_pct": forge_amp_pct_val,
        "free_reset_avail": free_reset_avail,
        "reset_gold_cost": reset_gold_cost,
        "coop_profile": _calc_bagua_coop_profile(st, xx),
        "nodes": nodes_view,
    }


def build_xx_snapshot(engine: object, st: dict, stats: dict, now: float) -> dict:
    xx = ensure_xx_state(st, now=now)
    _refill_daily_quota(xx, int(st.get("realm_stage", 0)))
    _refresh_daily_commissions(xx)
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    tbl = CAT.REALM_BREAK_TABLE[r_stage]
    max_l = int(tbl["layers"])
    sub_l = max(1, min(max_l, int(st.get("sub_layer", 1))))

    sched = xx["schedule"]
    mode = str(sched.get("mode") or "meditate")
    cyc = max(0.5, float(sched.get("cycle_sec", 3.0)))
    prog_pct = int(max(0, min(100, round((float(sched.get("progress", 0.0)) / cyc) * 100.0))))
    hunt_area_id = str(sched.get("target_id") or st.get("area") or "0:稻草人") if mode == "hunt" else None
    exp_hr, act_factor = calc_cult_exp_per_hr(st, mode=mode, area_id=hunt_area_id, now=now)
    _deliver_maiden_settlement(engine, st, xx, now)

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
    art_lv = max(1, int(cult.get("art_lv", 1)))
    art_max_lv = calc_cult_art_max_lv(r_stage)
    art_lv_eff = min(art_lv, art_max_lv)
    art_next = calc_cult_art_xp_need(art_lv)
    art_xp_now = float(cult.get("art_xp", 0.0))
    art_pct = int(max(0, min(100, round((art_xp_now / max(1.0, art_next)) * 100.0)))) if art_lv < art_max_lv else 100
    art_up_gold = calc_cult_art_gold_cost(art_lv)
    art_manuals = count_item(xx, "manual_sword_scroll", include_warehouse=True, respect_locks=True)
    art_bonus_pct = calc_cult_art_bonus_pct(art_lv_eff)
    art_can_up = art_lv < art_max_lv and (int(st.get("gold", 0)) >= art_up_gold or art_manuals > 0)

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

    unl = _sync_realm_unlocked_spells(xx, r_stage)
    cur_gold = int(st.get("gold", 0))
    spells_cat: list[dict] = []
    for sp in CAT.SWORD_SPELLS:
        el = sp["element"]
        # Only expose spells relevant to chosen meridians (or primary/secondary) so UI stays uncluttered!
        if se.get("chosen") and el not in (primary, secondary):
            continue
        if el == secondary and sp["layer"] > 2:
            continue
        req_st = int(sp["req_stage"])
        unlocked = bool(sp["layer"] == 0 or (se.get("chosen") and r_stage >= req_st))
        raw_rank = int(unl.get(sp["id"], 0))
        eff_rank = (max(1, raw_rank) if unlocked else 0) if sp["layer"] > 0 else 1
        upgrade_gold = _spell_upgrade_gold_cost(sp, eff_rank) if (unlocked and sp["layer"] > 0 and eff_rank < 5) else 0
        can_learn = bool(unlocked and sp["layer"] > 0 and eff_rank < 5 and cur_gold >= upgrade_gold)
        req_realm_name = BC.REALMS[req_st]["name"] if 0 <= req_st < len(BC.REALMS) else "更高境界"
        spells_cat.append({
            **sp,
            "rank": eff_rank,
            "unlocked": unlocked,
            "equipped": sp["id"] in (se.get("active_slots") or []),
            "can_learn": can_learn,
            "upgrade_gold": upgrade_gold,
            "req_realm_name": req_realm_name,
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
        t_bonus, t_qbonus, t_qual = _equipped_tool_bonuses(xx, sk) if t_id else (0.0, 0.0, "common")
        t_qname = (CAT.QUALITIES.get(t_qual) or {}).get("name", "凡品") if t_id else None
        t_spec = (CAT.ITEMS.get(t_id) or {}) if t_id else {}
        t_base_nm = t_spec.get("name") if t_id else None
        t_tier = max(1, min(5, int(t_spec.get("tier", 1)))) if t_id else 0
        t_tier_lbl = ("", "一阶", "二阶", "三阶", "四阶", "五阶")[t_tier]
        life_view[sk] = {
            "id": sk,
            "name": meta["name"],
            "lv": lv,
            "xp": int(rec["xp"]),
            "next_xp": CAT.skill_xp_need(lv),
            "speed_bonus_pct": round((max(0, lv - 1) * 0.005 + t_bonus) * 100, 1),
            "tool": t_id,
            "tool_tier": t_tier,
            "tool_tier_label": t_tier_lbl,
            "tool_qual": t_qual if t_id else None,
            "tool_qual_name": t_qname,
            "tool_speed_pct": round(t_bonus * 100, 1),
            "tool_qual_bonus_pct": round(t_qbonus * 100, 1),
            "tool_name": f"{t_qname}·{t_base_nm}" if (t_id and t_base_nm) else None,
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
    codex_bon = calc_codex_bonuses(xx)
    craft_pref = _normalize_craft_pref(xx.get("craft_quality_pref"))
    exact_q_pref = craft_pref if craft_pref in CAT.QUALITIES else None
    craft_view: list[dict] = []
    for r in CAT.CRAFT_RECIPES:
        if int(r["req_stage"]) > r_stage + 1:
            continue
        sk_lv = int(xx["life_skills"][r["skill"]]["lv"])
        ing_info = []
        for iid, iq in r["ingredients"].items():
            eff_p = _effective_item_craft_pref(xx, iid, craft_pref)
            exact_q_i = eff_p if eff_p in CAT.QUALITIES else None
            by_q = {
                q: count_item(xx, iid, quality=q, include_warehouse=True, respect_locks=True)
                for q in ("common", "uncommon", "rare", "epic", "legendary")
            }
            by_q_nonzero = {q: c for q, c in by_q.items() if c > 0}
            ing_info.append({
                "item_id": iid,
                "name": CAT.ITEMS[iid]["name"],
                "need": int(iq),
                "owned": count_item(xx, iid, quality=exact_q_i, include_warehouse=True, respect_locks=True),
                "owned_total": count_item(xx, iid, include_warehouse=True, respect_locks=True),
                "selected_qual": eff_p,
                "has_override": iid in (xx.get("craft_item_qual_prefs") or {}),
                "by_quality": by_q_nonzero,
            })
        _, _, _ws_sr_v, _ = _workshop_bonuses(xx, str(r.get("station") or r["skill"]))
        s_rate = calc_alchemy_success_rate(r, sk_lv, 1.0, codex_bon["alchemy_bonus_pct"] / 100.0, _ws_sr_v) if r["station"] == "alchemy" else 1.0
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
            "furnace_eligible": _is_furnace_finished_recipe(r),
            "gear_preview": _gear_preview_for_recipe(r),
            "ingredients": ing_info,
            "has_alt": bool(r.get("alt_ingredients")),
            "success_rate_pct": int(round(s_rate * 100)),
            "unlocked": r_stage >= int(r["req_stage"]) and sk_lv >= int(r["req_lv"]),
            "can_craft": _find_matching_ingredients(xx, r, pref=craft_pref) is not None,
            "desc": r["desc"],
        })

    # Inventory & Warehouse views
    inv_items = _serialize_storage(xx["inventory"], set(), r_stage=r_stage)
    wh_items = _serialize_storage(xx["warehouse"], set(xx["locks"].get("warehouse") or []), r_stage=r_stage)

    # Sword forge xx view (unified all-basic-materials furnace + raised progression difficulty)
    f_lv = max(0, int((st.get("flying_sword") or {}).get("forge_lv", 0)))
    f_temper_exp = max(0, int((st.get("flying_sword") or {}).get("temper_exp", 0)))
    f_temper_need = _sword_temper_need(f_lv)
    f_ingot, _, _ = CAT.sword_forge_ingot_for_lv(f_lv)
    f_iq = 1
    f_gold = 25 + 18 * f_lv
    owned_ingot = count_item(xx, f_ingot, quality=exact_q_pref, include_warehouse=True)
    _cat_rank = {"ingot": 0, "ore": 1, "wood": 2, "herb": 3, "fish": 4, "mat": 5, "junk": 6}
    feedable_mats_view: list[dict] = []
    for iid, ispec in CAT.ITEMS.items():
        if not _DC.is_sword_feedable_spec(iid, ispec):
            continue
        q_avail = count_item(xx, iid, quality=exact_q_pref, include_warehouse=True, respect_locks=True)
        if q_avail <= 0:
            continue
        sample_q = exact_q_pref if exact_q_pref else ("legendary" if craft_pref == "high" else "common")
        # Use actual lowest/highest owned quality for accurate unit temper preview
        for _cand_q in (reversed(CAT.QUALITY_ORDER) if craft_pref == "high" else CAT.QUALITY_ORDER):
            if exact_q_pref and _cand_q != exact_q_pref:
                continue
            if count_item(xx, iid, quality=_cand_q, include_warehouse=True, respect_locks=True) > 0:
                sample_q = _cand_q
                break
        u_tp, u_sp = _DC.compute_mat_temper_unit(ispec, sample_q)
        cat_k = str(ispec.get("cat") or "mat")
        feedable_mats_view.append({
            "item_id": iid,
            "name": str(ispec["name"]),
            "cat": cat_k,
            "cat_label": _DC.SWORD_FEED_CAT_LABELS.get(cat_k, "基础材"),
            "tier": int(ispec.get("tier", 1)),
            "qty": int(q_avail),
            "unit_temper": int(u_tp),
            "unit_spirit": int(u_sp),
            "sample_qual": sample_q,
            "sample_qual_name": str((CAT.QUALITIES.get(sample_q) or {}).get("name", "凡品")),
        })
    feedable_mats_view.sort(key=lambda m: (_cat_rank.get(m["cat"], 9), -m["tier"], -m["qty"], m["item_id"]))

    guide8_view = evaluate_guide8(st, xx)

    # Active LingShan food buffs snapshot
    fb = xx.get("food_buffs") or {}
    c_xp_rem = max(0.0, float(fb.get("combat_xp_until", 0.0)) - now)
    q_exp_rem = max(0.0, float(fb.get("cult_exp_until", 0.0)) - now)
    food_buffs_view = {
        "combat_xp_pct": int(fb.get("combat_xp_pct", 0)) if c_xp_rem > 0 else 0,
        "combat_xp_rem_min": round(c_xp_rem / 60.0, 1) if c_xp_rem > 0 else 0.0,
        "combat_xp_rem_sec": int(round(c_xp_rem)) if c_xp_rem > 0 else 0,
        "cult_exp_pct": int(fb.get("cult_exp_pct", 0)) if q_exp_rem > 0 else 0,
        "cult_exp_rem_min": round(q_exp_rem / 60.0, 1) if q_exp_rem > 0 else 0.0,
        "cult_exp_rem_sec": int(round(q_exp_rem)) if q_exp_rem > 0 else 0,
    }

    # Qingyun Daily Commissions + Chests + Merit Shop snapshot
    comm = _refresh_daily_commissions(xx)
    comm_items_view: list[dict] = []
    for c in CAT.DAILY_COMMISSIONS:
        cur_p = int(comm["progress"].get(c["counter"], 0))
        tgt = int(c["target"])
        is_done = cur_p >= tgt
        is_claimed = c["id"] in comm["claimed"]
        comm_items_view.append({
            "id": c["id"],
            "title": c["title"],
            "desc": c["desc"],
            "counter": c["counter"],
            "current": min(tgt, cur_p),
            "target": tgt,
            "done": is_done,
            "claimed": is_claimed,
            "can_claim": is_done and not is_claimed,
            "activity": int(c["activity"]),
            "gold": int(round(int(c["gold"]) * (1.0 + r_stage * 0.85))),
        })
    chests_view: list[dict] = []
    _med_hr_ch, _ = calc_cult_exp_per_hr(st, mode="meditate")
    for ch in CAT.DAILY_CHESTS:
        at_v = int(ch["at"])
        is_unl = int(comm.get("activity", 0)) >= at_v
        is_clm = at_v in comm["chests_claimed"]
        ch_exp_frac = 0.20 if at_v <= 30 else (0.34 if at_v <= 60 else 0.54)
        ch_exp = max(10, int(round(_med_hr_ch * ch_exp_frac)))
        chests_view.append({
            "at": at_v,
            "label": ch["label"],
            "reward_text": f"{ch['reward_text']} · 修为+{ch_exp}",
            "gold": int(round(int(ch["gold"]) * (1.0 + r_stage * 0.85))),
            "exp": ch_exp,
            "xianyu": int(ch.get("xianyu", 0)),
            "unlocked": is_unl,
            "claimed": is_clm,
            "can_claim": is_unl and not is_clm,
        })
    commissions_view = {
        "day": str(comm["day"]),
        "activity": int(comm.get("activity", 0)),
        "max_activity": 90,
        "wh_extra_slots": int(comm.get("wh_extra_slots", 0)),
        "items": comm_items_view,
        "chests": chests_view,
    }

    # Codex mastery snapshot (include authoritative Chinese display names so UI never leaks raw English IDs)
    codex_raw = xx.get("codex") or {"items": [], "mobs": [], "spells": []}
    codex_items_list = list(codex_raw.get("items") or [])
    codex_mobs_list = list(codex_raw.get("mobs") or [])
    codex_spells_list = list(codex_raw.get("spells") or [])
    codex_item_names = {
        iid: str((CAT.ITEMS.get(iid) or {}).get("name") or iid)
        for iid in codex_items_list
    }
    codex_spell_names = {
        sid: str((CAT.SWORD_SPELL_MAP.get(sid) or {}).get("name") or sid)
        for sid in codex_spells_list
    }
    _tomb_boss_names = {
        str(b.get("id")): str(b.get("name") or b.get("id"))
        for b in (getattr(BC, "SWORD_TOMB_BOSSES", None) or [])
        if b.get("id")
    }
    _realm_boss_names = {
        str(r.get("id")): str(r.get("boss_name") or r.get("name") or r.get("id"))
        for r in (getattr(BC, "SPIRIT_REALMS", None) or [])
        if r.get("id")
    }
    codex_mob_names = {
        mid: str(
            (BC.AREAS.get(mid) or {}).get("mob_name")
            or (BC.AREAS.get(mid) or {}).get("name")
            or _tomb_boss_names.get(mid)
            or _realm_boss_names.get(mid)
            or str(mid).split(":", 1)[-1]
        )
        for mid in codex_mobs_list
    }
    codex_view = {
        "items": codex_items_list,
        "mobs": codex_mobs_list,
        "spells": codex_spells_list,
        "item_names": codex_item_names,
        "mob_names": codex_mob_names,
        "spell_names": codex_spell_names,
        "counts": {
            "items": len(codex_items_list),
            "items_total": len(CAT.ITEMS),
            "mobs": len(codex_mobs_list),
            "mobs_total": len(BC.AREAS),
            "spells": len(codex_spells_list),
            "spells_total": len(CAT.SWORD_SPELLS),
        },
        "bonuses": dict(codex_bon),
        "gather_speed_pct": codex_bon["gather_speed_pct"],
        "alchemy_bonus_pct": codex_bon["alchemy_bonus_pct"],
        "mob_dmg_pct": codex_bon["mob_dmg_pct"],
    }

    # Direct combat hotbar projection (6..8 slots; empty until meridians are chosen)
    cds = se.get("cooldowns") or {}
    spell_bar_view: list[dict] = []
    se_chosen = bool(se.get("chosen", False))
    for s_idx, sid in enumerate(se.get("active_slots") or []):
        sp = CAT.SWORD_SPELL_MAP.get(sid) if (se_chosen and sid) else None
        if sp:
            cd_rem = max(0.0, round(float(cds.get(sid, 0.0)) - now, 2))
            mp_c = _spell_mp_cost(xx, sp)
            is_unl = (int(sp["layer"]) == 0) or (int(unl.get(sid, 0)) > 0)
            spell_bar_view.append({
                "slot_idx": s_idx,
                "spell_id": sid,
                "name": sp["name"],
                "element": sp["element"],
                "color": CAT.ELEMENTS[sp["element"]]["color"],
                "mp": mp_c,
                "cd": float(sp["cd"]),
                "cd_rem": cd_rem,
                "ready": bool(is_unl and cd_rem <= 0.0 and cur_mp >= mp_c),
                "unlocked": is_unl,
            })
        else:
            spell_bar_view.append({
                "slot_idx": s_idx,
                "spell_id": None,
                "name": "",
                "element": None,
                "color": "#6b665d",
                "mp": 0,
                "cd": 0.0,
                "cd_rem": 0.0,
                "ready": False,
                "unlocked": False,
            })

    # Progressive combat skill unlocks tied directly to realm ascension & meridian awakening
    q_unlocked = bool(r_stage >= 1 or sub_l >= 6)
    e_unlocked = bool(r_stage >= 1)
    slot7_unlocked = bool(r_stage >= 3 or (r_stage == 2 and sub_l >= 4))
    slot8_unlocked = bool(r_stage >= 3)
    skill_unlocks_view = {
        "basic_slash": True,
        "element_spells": se_chosen,
        "spirit_skill_q": q_unlocked,
        "ult_wanjian_e": e_unlocked,
        "slot_7": slot7_unlocked,
        "slot_8": slot8_unlocked,
        "hints": {
            "element_spells": "在【修行 → 本命剑脉】测定主/辅五行剑脉，习得飞剑五行法术！",
            "spirit_skill_q": "突破至【炼体六层】即可领悟剑气绝技 (Q)！",
            "ult_wanjian_e": "渡劫晋入【炼气境】即可领悟终极奥义【万剑归宗】(E)！",
        },
    }
    skill_milestones_view = [
        {"id": "basic", "req": "炼体一层", "name": "淬锋剑斩", "key": "␣", "glyph": "斩", "tone": "ink", "desc": "基础御剑挥斩，积蓄剑意并触发连斩。", "unlocked": True},
        {"id": "elements", "req": "测定剑脉", "name": "五行剑诀", "key": "剑脉", "glyph": "脉", "tone": "gold", "desc": "在太极八卦定主/辅灵脉，习得五行相生相克法术。", "unlocked": se_chosen},
        {"id": "spirit_q", "req": "炼体六层", "name": "剑气绝技", "key": "Q", "glyph": "绝", "tone": "jade", "desc": "释放流派专属剑气绝技，附带破甲/回春/定身特效。", "unlocked": q_unlocked},
        {"id": "ult_e", "req": "炼气一层", "name": "万剑归宗", "key": "E", "glyph": "万", "tone": "red", "desc": "剑意满格后召唤漫天飞剑齐发，清场妖潮或重创妖王。", "unlocked": e_unlocked},
        {"id": "slot7", "req": "筑基四层", "name": "七槽·精研", "key": "7槽", "glyph": "七", "tone": "jade", "desc": "解锁第七法术槽位，容纳更多高阶五行连携剑诀。", "unlocked": slot7_unlocked},
        {"id": "slot8", "req": "金丹一层", "name": "八槽·绝学", "key": "8槽", "glyph": "八", "tone": "gold", "desc": "解锁第八法术槽位，圆满全套金丹御剑法阵。", "unlocked": slot8_unlocked},
    ]

    # Xianyu, Monthly Card, Mall & Enhancement Resonance / Preview snapshots
    _refresh_mall_week(xx)
    cur_xy = int(xx.get("xianyu", 0))
    mc_until = float(xx.get("monthly_card_until", 0.0))
    mc_active = mc_until > now
    mc_rem_sec = max(0, int(round(mc_until - now))) if mc_active else 0
    mc_rem_days = int(math.ceil(mc_rem_sec / 86400.0)) if mc_active else 0
    today_str = date.today().isoformat()
    mc_claimed_today = str(xx.get("monthly_claim_day") or "") == today_str
    monthly_card_view = {
        "active": mc_active,
        "until": mc_until,
        "expires_at": mc_until,
        "remaining_sec": mc_rem_sec,
        "remaining_days": mc_rem_days,
        "days_left": mc_rem_days,
        "claimed_today": mc_claimed_today,
        "daily_claimed": mc_claimed_today,
        "can_claim": mc_active and not mc_claimed_today,
        "daily_xianyu": 30,
    }
    bought_acc = xx.get("mall_bought_account") or {}
    bought_wk = xx.get("mall_bought_week") or {}
    first_used = set(xx.get("recharge_first_used") or [])
    mall_items_view: list[dict] = []
    for m_it in CAT.XIANYU_MALL_ITEMS:
        mid = m_it["id"]
        lt = str(m_it.get("limit_type") or "none")
        lim = int(m_it.get("limit", 0))
        bought = int(bought_acc.get(mid, 0)) if lt == "account" else (int(bought_wk.get(mid, 0)) if lt == "weekly" else 0)
        rem_lim = max(0, lim - bought) if (lt in ("account", "weekly") and lim > 0) else None
        sold_out = rem_lim is not None and rem_lim <= 0
        cost_val = int(m_it["cost"])
        mall_items_view.append({
            **m_it,
            "cost_xianyu": cost_val,
            "bought": bought,
            "remaining": rem_lim,
            "sold_out": sold_out,
            "can_buy": (not sold_out) and (cur_xy >= cost_val),
        })
    recharge_packs_view = [
        {
            **pk,
            "first_available": pk["id"] not in first_used,
            "first_double": pk["id"] not in first_used,
            "effective_xianyu": int(pk["xianyu"]) + (int(pk.get("bonus_xianyu", 0)) if pk["id"] not in first_used else 0),
        }
        for pk in CAT.XIANYU_RECHARGE_PACKS
    ]
    mall_view = {
        "week_key": str(xx.get("mall_week_key") or ""),
        "items": mall_items_view,
        "recharge_packs": recharge_packs_view,
        "redeemed_codes": list(xx.get("redeemed_codes") or []),
    }
    enhance_resonance_view = compute_enhance_resonance(st)
    enhance_preview_map: dict[str, dict] = {}
    for slot_k, g_it in (st.get("worn") or {}).items():
        if isinstance(g_it, dict):
            pv = enhance_cost_preview(
                int(g_it.get("enhance_lv", 0)),
                int(g_it.get("gear_tier", 1)),
                int(g_it.get("enhance_blessing", 0)),
            )
            enhance_preview_map[slot_k] = pv
            if g_it.get("id"):
                enhance_preview_map[str(g_it["id"])] = pv
    for g_it in (st.get("bag") or []):
        if isinstance(g_it, dict) and g_it.get("id"):
            enhance_preview_map[str(g_it["id"])] = enhance_cost_preview(
                int(g_it.get("enhance_lv", 0)),
                int(g_it.get("gear_tier", 1)),
                int(g_it.get("enhance_blessing", 0)),
            )

    return {
        "version": CAT.XX_VERSION,
        "xianyu": cur_xy,
        "monthly_card": monthly_card_view,
        "mall": mall_view,
        "enhance_resonance": enhance_resonance_view,
        "enhance_cost_preview": enhance_preview_map,
        "schedule": {
            "mode": mode,
            "label": str(sched.get("label") or _schedule_label(mode, str(sched.get("target_id") or ""))),
            "target_id": str(sched.get("target_id") or ""),
            "progress_pct": prog_pct,
            "cycle_sec": cyc,
            "remaining_count": int(sched.get("remaining_count", 0)),
            "remaining_sec": round(float(sched.get("remaining_sec", 0.0) or 0.0), 1),
            "orig_duration_sec": round(float(sched.get("orig_duration_sec", 0.0) or 0.0), 1),
            "queue_max": queue_max_len(xx, now=now),
            "loop": bool(sched.get("loop", False)),
            "exp_per_hr": exp_hr,
            "activity_factor": act_factor,
            "shelved": dict(sched["shelved"]) if isinstance(sched.get("shelved"), dict) else None,
            "retreat_resume": dict(sched["retreat_resume"]) if isinstance(sched.get("retreat_resume"), dict) else None,
            "queue": [dict(x) for x in (sched.get("queue") or [])],
            "auto_hint": _SS.quick_auto_hint(engine, st, xx, _ss_facade(), CAT, BC),
        },
        "guide8": guide8_view,
        "food_buffs": food_buffs_view,
        "commissions": commissions_view,
        "codex": codex_view,
        "offline_mode": str(xx.get("offline_mode") or "wander"),
        "offline_modes_meta": CAT.OFFLINE_MODES,
        "wardrobe": {
            "owned": list(dict.fromkeys(CAT.WARDROBE_DEFAULTS + ((xx.get("wardrobe") or {}).get("owned") or []))),
            "dyes": dict((xx.get("wardrobe") or {}).get("dyes") or {}),
            "equipped": str((xx.get("wardrobe") or {}).get("equipped") or "bamboo"),
            "catalog": [dict(s) for s in CAT.WARDROBE_SKINS],
        },
        "spell_bar": spell_bar_view,
        "skill_unlocks": skill_unlocks_view,
        "breakthrough": {
            "stage": r_stage,
            "sub_layer": sub_l,
            "max_layer": max_l,
            "realm_name": engine._realm_display_name(),
            "exp": cur_exp,
            "max_exp": max_exp,
            "overflow_rate_pct": int(round(calc_overflow_exp_rate(cur_exp, max_exp) * 100)),
            "exp_ready": cur_exp >= max_exp,
            "is_major_bottleneck": is_major,
            "need_pill_id": need_pill_id,
            "need_pill_name": need_pill_name,
            "need_efficacy": need_eff,
            "owned_efficacy": round(owned_eff, 2),
            "pill_breakdown": pill_breakdown,
            "can_break_layer": (not is_major) and (cur_exp >= max_exp) and (owned_eff + 1e-6 >= need_eff),
            "can_tribulation": is_major and (cur_exp >= max_exp) and (owned_eff + 1e-6 >= need_eff),
            "daily_cult_pill_used": round(float(cult.get("cult_pill_used_today", 0.0)), 1),
            "daily_cult_pill_quota": round(float(cult.get("cult_pill_quota", 50.0)), 1),
            "skill_milestones": skill_milestones_view,
            "daily_cult_pill_max": round(float(cult.get("cult_pill_max", 150.0)), 1),
            "cult_art_name": str(cult.get("art_name", "青云吐纳诀")),
            "cult_art_tier": str(cult.get("art_tier", "黄阶")),
            "cult_art_lv": art_lv,
            "cult_art_max_lv": art_max_lv,
            "cult_art_xp": int(round(art_xp_now)),
            "cult_art_next": int(round(art_next)),
            "cult_art_pct": art_pct,
            "cult_art_bonus_pct": art_bonus_pct,
            "cult_art_up_gold": art_up_gold,
            "cult_art_manuals": art_manuals,
            "cult_art_can_up": art_can_up,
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
        "bagua": _compute_bagua_view(st, xx),
        "coop_raids": (lambda _cr: {
            "daily_day": str(_cr["daily_day"]),
            "daily_used": int(_cr["daily_used"]),
            "daily_max": int(_cr["daily_max"]),
            "daily_left": max(0, int(_cr["daily_max"]) - int(_cr["daily_used"])),
            "squad_roles": list(_cr["squad_roles"]),
            "roles_meta": CAT.COOP_ROLES_META,
            "clears": dict(_cr["clears"]),
            "last_report": _cr.get("last_report"),
            "raids": [
                {
                    **r,
                    "unlocked": (r_stage > int(r["req_stage"])) or (r_stage == int(r["req_stage"]) and sub_l >= int(r.get("req_sub", 1))),
                    "clears": int((_cr.get("clears") or {}).get(r["id"], 0)),
                }
                for r in CAT.COOP_RAIDS
            ],
        })(_refresh_daily_coop_raids(xx)),
        "combat": {
            "hp": int(st.get("hp", stats["max_hp"])),
            "max_hp": int(stats["max_hp"]),
            "mp": cur_mp,
            "max_mp": m_mp,
            "dan_poison": poison,
            "dan_poison_state": _dan_poison_state(poison),
            "resting_in_hunt": bool(comb.get("resting_in_hunt", False)),
            "mind": dict(comb["mind"]),
            "ai": dict(comb["ai"]),
            "presets": CAT.MIND_PRESETS,
            "strategies": CAT.MIND_STRATEGIES,
            "area_previews": area_previews,
        },
        "combat_ai": dict(comb["ai"]),
        "maiden_event": _MAIDEN_MGR.snapshot_for(_maiden_player_id(engine, st), xx, now),
        "life_skills": life_view,
        "gather_nodes": gather_view,
        "craft_quality_pref": craft_pref,
        "craft_item_qual_prefs": dict(xx.get("craft_item_qual_prefs") or {}),
        "allow_consume_locked": bool(xx.get("allow_consume_locked", False)),
        "workshops": (lambda: (
            (lambda ws_d, cur_gold, allow_lk: {
                wid: (lambda lv: (
                    (lambda t_num, t_cn, disp_nm, is_max: (
                        (lambda n_gold, n_mats: {
                            "id": wid,
                            "base_name": sp["base_name"],
                            "display_name": disp_nm,
                            "desc": sp["desc"],
                            "lv": lv,
                            "max_lv": CAT.WORKSHOP_MAX_LV,
                            "tier": t_num,
                            "tier_label": t_cn,
                            "speed_pct": round(lv * float(sp["speed_per_lv"]) * 100.0, 1),
                            "qual_pct": round(lv * float(sp["qual_per_lv"]) * 100.0, 1),
                            "success_pct": round(lv * float(sp.get("success_per_lv", 0.0)) * 100.0, 1),
                            "is_max": is_max,
                            "next_gold": n_gold,
                            "next_materials": [
                                {
                                    "item_id": mid,
                                    "name": (CAT.ITEMS.get(mid) or {}).get("name", mid),
                                    "need": int(mqty),
                                    "have": count_item(xx, mid, include_warehouse=True),
                                    "ok": count_item(xx, mid, include_warehouse=True) >= int(mqty),
                                }
                                for mid, mqty in n_mats.items()
                            ],
                            "can_upgrade": (
                                (not is_max)
                                and cur_gold >= n_gold
                                and all(count_item(xx, mid, include_warehouse=True) >= int(mqty) for mid, mqty in n_mats.items())
                            ),
                        })(*(CAT.workshop_upgrade_cost(wid, lv) if not is_max else (0, {})))
                    ))(*CAT.workshop_tier_info(wid, lv), lv >= CAT.WORKSHOP_MAX_LV)
                ))(max(0, min(CAT.WORKSHOP_MAX_LV, int(ws_d.get(wid, 0)))))
                for wid, sp in CAT.WORKSHOP_SPECS.items()
            })(xx.get("workshops") or {}, int(st.get("gold", 0)), bool(xx.get("allow_consume_locked", False)))
        ))(),
        "craft_recipes": craft_view,
        "soul_worker": (lambda: (
            (lambda sw_d, q_stg, tot_stg: {
                "unlocked": (r_stage >= 2) and (q_stg >= tot_stg),
                "realm_unlocked": r_stage >= 2,
                "awakened": (r_stage >= 2) and (q_stg >= tot_stg),
                "quest_stage": q_stg,
                "quest_total": tot_stg,
                "unlock_hint": "突破至【筑基境】开启「引仙剑魂凝形」核心任务，提交灵材温养引仙剑后唤醒唯一本命剑魂",
                "current_quest": (
                    {
                        "stage": CAT.SWORD_SOUL_QUEST_STAGES[q_stg]["stage"],
                        "title": CAT.SWORD_SOUL_QUEST_STAGES[q_stg]["title"],
                        "desc": CAT.SWORD_SOUL_QUEST_STAGES[q_stg]["desc"],
                        "req_forge_lv": int(CAT.SWORD_SOUL_QUEST_STAGES[q_stg]["req_forge_lv"]),
                        "cur_forge_lv": f_lv,
                        "cost_gold": int(CAT.SWORD_SOUL_QUEST_STAGES[q_stg]["cost_gold"]),
                        "cur_gold": int(st.get("gold", 0)),
                        "reward_temper_xp": int(CAT.SWORD_SOUL_QUEST_STAGES[q_stg]["reward_temper_xp"]),
                        "materials": [
                            {
                                "item_id": mid,
                                "name": (CAT.ITEMS.get(mid) or {}).get("name", mid),
                                "need": int(mqty),
                                "have": count_item(xx, mid, include_warehouse=True),
                            }
                            for mid, mqty in CAT.SWORD_SOUL_QUEST_STAGES[q_stg]["materials"].items()
                        ],
                        "can_submit": (
                            r_stage >= 2
                            and f_lv >= int(CAT.SWORD_SOUL_QUEST_STAGES[q_stg]["req_forge_lv"])
                            and int(st.get("gold", 0)) >= int(CAT.SWORD_SOUL_QUEST_STAGES[q_stg]["cost_gold"])
                            and all(count_item(xx, mid, include_warehouse=True) >= int(mqty) for mid, mqty in CAT.SWORD_SOUL_QUEST_STAGES[q_stg]["materials"].items())
                        ),
                    }
                    if q_stg < tot_stg
                    else None
                ),
                "mode": str(sw_d.get("mode") or "idle"),
                "target_id": str(sw_d.get("target_id") or ""),
                "label": str(sw_d.get("label") or "归鞘静候"),
                "progress_pct": int(max(0, min(100, round(
                    (float(sw_d.get("progress", 0.0)) / max(1.0, float(sw_d.get("cycle_sec", 6.0)))) * 100.0
                )))) if str(sw_d.get("mode") or "idle") != "idle" else 0,
                "efficiency_pct": int(round(_sword_soul_eff(f_lv) * 100)),
                "cycle_sec": round(float(sw_d.get("cycle_sec", 6.0)), 2),
                "tool_name": (
                    life_view[CAT.GATHER_NODE_MAP[str(sw_d.get("target_id") or "")]["skill"]].get("tool_name")
                    if str(sw_d.get("mode") or "") == "gather" and str(sw_d.get("target_id") or "") in CAT.GATHER_NODE_MAP
                    else None
                ),
                "tool_tier_label": (
                    life_view[CAT.GATHER_NODE_MAP[str(sw_d.get("target_id") or "")]["skill"]].get("tool_tier_label", "")
                    if str(sw_d.get("mode") or "") == "gather" and str(sw_d.get("target_id") or "") in CAT.GATHER_NODE_MAP
                    else ""
                ),
                "tool_speed_pct": (
                    life_view[CAT.GATHER_NODE_MAP[str(sw_d.get("target_id") or "")]["skill"]].get("tool_speed_pct", 0)
                    if str(sw_d.get("mode") or "") == "gather" and str(sw_d.get("target_id") or "") in CAT.GATHER_NODE_MAP
                    else 0
                ),
                "tool_qual_bonus_pct": (
                    life_view[CAT.GATHER_NODE_MAP[str(sw_d.get("target_id") or "")]["skill"]].get("tool_qual_bonus_pct", 0)
                    if str(sw_d.get("mode") or "") == "gather" and str(sw_d.get("target_id") or "") in CAT.GATHER_NODE_MAP
                    else 0
                ),
                "total_done": int(sw_d.get("total_done", 0)),
            })(
                (xx.get("soul_worker") or {}),
                max(0, int((xx.get("soul_worker") or {}).get("quest_stage", 0))),
                len(CAT.SWORD_SOUL_QUEST_STAGES),
            )
        ))(),
        "inventory": {
            "used": inv_used_slots(xx, r_stage),
            "max": inventory_max_slots(xx),
            "items": inv_items,
        },
        "warehouse": {
            "used": wh_used_slots(xx),
            "max": warehouse_max_slots(xx),
            "items": wh_items,
        },
        "sword_forge": {
            "lv": f_lv,
            "rank_title": _sword_rank_title(f_lv),
            "temper_exp": f_temper_exp,
            "temper_need": f_temper_need,
            "temper_pct": int(max(0, min(100, round((f_temper_exp / max(1, f_temper_need)) * 100.0)))),
            "bagua_amp_pct": round((_sword_bagua_amp(f_lv) - 1.0) * 100.0, 1),
            "soul_eff_pct": int(round(_sword_soul_eff(f_lv) * 100)),
            "need_ingot_id": f_ingot,
            "need_ingot_name": CAT.ITEMS[f_ingot]["name"],
            "need_ingot_qty": f_iq,
            "owned_ingot_qty": owned_ingot,
            "need_gold": f_gold,
            "can_forge": owned_ingot >= f_iq and int(st.get("gold", 0)) >= f_gold,
            "exp_by_qual": dict(SWORD_TEMPER_EXP_BY_QUAL),
            "feedable_mats": feedable_mats_view,
        },
        "market_goods": [
            (lambda g: (
                {
                    **g,
                    "resolved_item_id": "",
                    "display_name": g["name"],
                    "owned": int(comm.get("wh_extra_slots", 0)),
                    "max_extra": int(g.get("max_extra", 100)),
                    "can_buy": (
                        int(st.get("gold", 0)) >= int(g["price"])
                        and int(comm.get("wh_extra_slots", 0)) < int(g.get("max_extra", 100))
                    ),
                }
                if g.get("wh_expand") else
                (lambda rid: {
                    **g,
                    "resolved_item_id": rid,
                    "display_name": (CAT.ITEMS.get(rid) or {}).get("name") or g["name"],
                    "owned": count_item(xx, rid, include_warehouse=True),
                    "can_buy": int(st.get("gold", 0)) >= int(g["price"]),
                })(
                    ("sand_t1" if r_stage <= 0 else ("sand_t2" if r_stage == 1 else "sand_t3"))
                    if g["item_id"] == "__stage_sand__" else str(g["item_id"])
                )
            ))(g)
            for g in CAT.TOWN_MARKET_GOODS
        ],
        "divine_hall": _DC.get_divine_hall_view(16),
        "catalysts_owned": [
            {
                "id": cid,
                "name": CAT.ITEMS[cid]["name"],
                "tier": cspec["tier"],
                "tier_label": cspec["tier_label"],
                "desc": cspec["desc"],
                "heavenly_chance_pct": int(round(float(cspec.get("heavenly_chance", 0.0)) * 100)),
                "legendary_heavenly_chance_pct": int(round(float(cspec.get("legendary_heavenly_chance", 1.0 if cspec["tier"] == "legendary" else 0.25)) * 100)),
                "qty": count_item(xx, cid, include_warehouse=True),
            }
            for cid, cspec in CAT.SPIRIT_CATALYSTS.items()
            if cid in CAT.ITEMS and count_item(xx, cid, include_warehouse=True) > 0
        ],
        "furnace_owned_targets": _build_furnace_owned_targets(st, xx),
        "furnace_guard_qty": count_item(xx, "tal_furnace_guard", include_warehouse=True),
        "universal_crystal_qty": count_item(xx, "universal_taixu_crystal", include_warehouse=True),
        "mat_recycle_preview": _DC.preview_mat_recycle(xx, CAT),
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
