"""
SwordIdle (一剑问道) — Phases 1, 2 & 3 Endgame Craft, Recycle, Roam Gather & Energy Pool (sw154).

Stdlib-only module providing:
  - Phase 1A: 引仙剑「万材归炉」surplus low-tier material recycling -> 丹髓 + 剑灵 + 铸剑灵韵
  - Phase 1B: 天地级（神品）铭刻法号 + 唯一命名 + 全服「山海神兵榜」(`data/divine_hall.json`)
  - Phase 2A: 「开炉灵引槽」(珍品/宝品/仙品灵引) + 万能仙材「太虚混元晶」替代任意缺失材料
  - Phase 2B: 高阶/满级生活技能「山海游历采集」（宝品起步 + 福缘保底 + 极稀单材/万能仙材）
  - Phase 3 : 轻度防逼肝 3日累积剑冢战令池 (9枚, 8h/枚) + 山海精力值 (0锁挂机, 仅限主动爆发) + 精力丹
"""
from __future__ import annotations

import json
import random
import secrets
import threading
import time
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
DIVINE_HALL_FILE = ROOT / "data" / "divine_hall.json"
_HALL_LOCK = threading.Lock()

# ---------------------------------------------------------------------------
# Phase 1A · 万材归炉 (Surplus Low-Tier Material Recycling into 引仙剑)
# ---------------------------------------------------------------------------
RECYCLE_ELIGIBLE_CATS = {"ore", "wood", "herb", "fish", "mat", "junk"}
RECYCLE_PROTECTED_IDS = {
    "cinnabar", "talisman_paper", "jade_shard", "essence_refine_dew",
    "yao_bone_t4", "yao_blood_t4", "yao_scale_t4",
    "yao_heart_t5", "yao_horn_t5", "yao_feather_t5",
}


def preview_mat_recycle(xx: dict, catalog: Any) -> dict[str, Any]:
    """Compute preview counts & yields for recycling surplus T1 / T2 materials into 引仙剑."""
    raw_inv = xx.get("inventory") or {}
    inv_items = raw_inv.get("items") if isinstance(raw_inv.get("items"), dict) else raw_inv
    t1_cnt = t1_es = t1_sp = t1_tp = 0
    t2_cnt = t2_es = t2_sp = t2_tp = 0
    for key, qty in inv_items.items():
        if not isinstance(qty, (int, float)):
            continue
        q_num = int(qty or 0)
        if q_num <= 0:
            continue
        iid = str(key).split(":", 1)[0].split("@", 1)[0]
        if iid in RECYCLE_PROTECTED_IDS:
            continue
        spec = catalog.ITEMS.get(iid)
        if not spec or spec.get("rare_drop") or spec.get("cat") not in RECYCLE_ELIGIBLE_CATS:
            continue
        t = int(spec.get("tier", 1))
        if t == 1:
            t1_cnt += q_num
            t1_es += max(1, q_num // 3)
            t1_sp += q_num * 3
            t1_tp += q_num * 2
        elif t == 2:
            t2_cnt += q_num
            t2_es += max(1, q_num // 2)
            t2_sp += q_num * 7
            t2_tp += q_num * 4
    return {
        "t1_count": t1_cnt, "t1_essence": t1_es, "t1_spirit": t1_sp, "t1_temper": t1_tp,
        "t2_count": t2_cnt, "t2_essence": t2_es, "t2_spirit": t2_sp, "t2_temper": t2_tp,
    }


def execute_mat_recycle(st: dict, xx: dict, catalog: Any, max_tier: int = 1) -> dict[str, Any]:
    """Melt all eligible surplus materials with tier <= max_tier into 丹髓, 剑灵 & 铸剑灵韵."""
    max_t = max(1, min(2, int(max_tier)))
    raw_inv = xx.get("inventory") or {}
    inv_items = raw_inv.get("items") if isinstance(raw_inv.get("items"), dict) else raw_inv
    to_remove: list[tuple[str, int, int]] = []
    for key, qty in list(inv_items.items()):
        if not isinstance(qty, (int, float)):
            continue
        q_num = int(qty or 0)
        if q_num <= 0:
            continue
        iid = str(key).split(":", 1)[0].split("@", 1)[0]
        if iid in RECYCLE_PROTECTED_IDS:
            continue
        spec = catalog.ITEMS.get(iid)
        if not spec or spec.get("rare_drop") or spec.get("cat") not in RECYCLE_ELIGIBLE_CATS:
            continue
        t = int(spec.get("tier", 1))
        if t <= max_t:
            to_remove.append((key, q_num, t))

    if not to_remove:
        raise ValueError(f"随身行囊中暂无可归炉的 {max_t} 阶及以下闲置基础材料")

    total_qty = 0
    essence_gain = 0
    spirit_gain = 0
    temper_gain = 0
    for key, q_num, t in to_remove:
        inv_items.pop(key, None)
        total_qty += q_num
        if t == 1:
            essence_gain += max(1, q_num // 3)
            spirit_gain += q_num * 3
            temper_gain += q_num * 2
        else:
            essence_gain += max(1, q_num // 2)
            spirit_gain += q_num * 7
            temper_gain += q_num * 4

    st["core_essence"] = int(st.get("core_essence", 0)) + essence_gain
    fs = st.setdefault("flying_sword", {})
    fs["spirit"] = int(fs.get("spirit", 0)) + spirit_gain
    sf = xx.setdefault("sword_forge", {})
    sf["temper_exp"] = int(sf.get("temper_exp", 0)) + temper_gain
    return {
        "melted_qty": total_qty,
        "essence_gain": essence_gain,
        "spirit_gain": spirit_gain,
        "temper_gain": temper_gain,
    }


# ---------------------------------------------------------------------------
# Phase 1B · 全服「山海神兵榜」 & 天地级神兵唯一命名
# ---------------------------------------------------------------------------
HEAVENLY_PREFIXES = ("太初", "鸿蒙", "九霄", "混元", "紫微", "苍穹", "玄黄", "星河", "万古", "青莲")
HEAVENLY_SUFFIXES = ("问道", "破虚", "诛仙", "镇渊", "惊鸿", "斩月", "御龙", "凌霄", "化龙", "无极")


def _load_hall_unlocked() -> list[dict[str, Any]]:
    try:
        if DIVINE_HALL_FILE.exists():
            raw = json.loads(DIVINE_HALL_FILE.read_text(encoding="utf-8"))
            if isinstance(raw, list):
                return raw
    except Exception:
        pass
    return []


def _save_hall_unlocked(entries: list[dict[str, Any]]) -> None:
    try:
        DIVINE_HALL_FILE.parent.mkdir(parents=True, exist_ok=True)
        tmp = DIVINE_HALL_FILE.with_suffix(".tmp")
        tmp.write_text(json.dumps(entries[:120], ensure_ascii=False, indent=2), encoding="utf-8")
        tmp.replace(DIVINE_HALL_FILE)
    except Exception:
        pass


def generate_unique_heavenly_name(base_name: str) -> str:
    with _HALL_LOCK:
        used = {str(e.get("unique_name") or "") for e in _load_hall_unlocked()}
    for _ in range(30):
        cand = f"{random.choice(HEAVENLY_PREFIXES)}·{random.choice(HEAVENLY_SUFFIXES)}{base_name[-1:] if base_name else '兵'}"
        if cand not in used:
            return cand
    return f"{random.choice(HEAVENLY_PREFIXES)}·{base_name}#{secrets.token_hex(2).upper()}"


def register_divine_item(item: dict[str, Any], maker_name: str, account_id: str) -> dict[str, Any]:
    """Engrave maker's 法号 and register legendary/heavenly crafted gear into 山海神兵榜."""
    maker = str(maker_name or "无名剑修").strip() or "无名剑修"
    item["crafted_by"] = maker
    item["crafted_at"] = int(time.time())
    is_heavenly = str(item.get("quality") or "") == "heavenly"
    if is_heavenly and not item.get("unique_name"):
        item["unique_name"] = generate_unique_heavenly_name(str(item.get("name") or "神兵"))
        item["name"] = item["unique_name"]
    entry = {
        "item_id": str(item.get("id") or ""),
        "unique_name": str(item.get("unique_name") or item.get("name") or ""),
        "slot": str(item.get("slot") or "武器"),
        "tier": str(item.get("tier") or ("天地级" if is_heavenly else "仙品")),
        "quality": str(item.get("quality") or "legendary"),
        "score": int(item.get("score", 0)),
        "atk": int(item.get("atk", 0)),
        "def": int(item.get("def", 0)),
        "hp": int(item.get("hp", 0)),
        "crafted_by": maker,
        "account_id": str(account_id or ""),
        "created_at": int(time.time()),
    }
    with _HALL_LOCK:
        hall = _load_hall_unlocked()
        hall = [e for e in hall if str(e.get("item_id")) != entry["item_id"]]
        hall.append(entry)
        hall.sort(key=lambda x: (-int(x.get("quality") == "heavenly"), -int(x.get("score", 0)), -int(x.get("created_at", 0))))
        _save_hall_unlocked(hall)
    return entry


def rename_divine_item(st: dict, item_id: str, new_name: str, account_id: str) -> str:
    clean = str(new_name or "").strip()
    if not clean or len(clean) < 2 or len(clean) > 12:
        raise ValueError("天地级神兵名号需为 2~12 个字符")
    target_item = None
    for it in (st.get("bag") or []):
        if isinstance(it, dict) and str(it.get("id")) == item_id:
            target_item = it
            break
    if not target_item:
        for it in (st.get("worn") or {}).values():
            if isinstance(it, dict) and str(it.get("id")) == item_id:
                target_item = it
                break
    if not target_item:
        raise ValueError("未找到该件神兵装备")
    if str(target_item.get("quality") or "") != "heavenly":
        raise ValueError("唯有【天地级】神兵可镌刻全服唯一名号")
    with _HALL_LOCK:
        hall = _load_hall_unlocked()
        for e in hall:
            if str(e.get("unique_name")) == clean and str(e.get("item_id")) != item_id:
                raise ValueError(f"神兵名号「{clean}」已被同道先行镌刻，请另起威名！")
        target_item["unique_name"] = clean
        target_item["name"] = clean
        updated = False
        for e in hall:
            if str(e.get("item_id")) == item_id:
                e["unique_name"] = clean
                updated = True
                break
        if not updated:
            hall.append({
                "item_id": item_id,
                "unique_name": clean,
                "slot": str(target_item.get("slot") or "武器"),
                "tier": "天地级",
                "quality": "heavenly",
                "score": int(target_item.get("score", 0)),
                "atk": int(target_item.get("atk", 0)),
                "def": int(target_item.get("def", 0)),
                "hp": int(target_item.get("hp", 0)),
                "crafted_by": str(target_item.get("crafted_by") or (st.get("self") or {}).get("name") or "无名剑修"),
                "account_id": str(account_id or ""),
                "created_at": int(time.time()),
            })
        hall.sort(key=lambda x: (-int(x.get("quality") == "heavenly"), -int(x.get("score", 0))))
        _save_hall_unlocked(hall)
    return clean


def get_divine_hall_view(limit: int = 16) -> list[dict[str, Any]]:
    with _HALL_LOCK:
        hall = _load_hall_unlocked()
    return hall[:limit]


# ---------------------------------------------------------------------------
# Phase 2A · 开炉灵引槽质量升阶计算
# ---------------------------------------------------------------------------
QUALITY_LADDER = ["inferior", "common", "uncommon", "rare", "epic", "legendary", "heavenly"]


def apply_catalyst_to_quality(base_qual: str, avg_mat_rank: float, catalyst_id: str, catalog: Any) -> tuple[str, str]:
    """Upgrade crafted quality based on optional Spirit Catalyst (珍品/宝品/仙品灵引)."""
    if not catalyst_id:
        return base_qual, ""
    cspec = catalog.SPIRIT_CATALYSTS.get(catalyst_id)
    if not cspec:
        return base_qual, ""
    tier = str(cspec["tier"])
    idx = QUALITY_LADDER.index(base_qual) if base_qual in QUALITY_LADDER else 1

    if tier == "rare":
        if random.random() < float(cspec.get("bump_chance", 0.75)):
            idx = min(5, idx + 1)  # up to legendary
            return QUALITY_LADDER[idx], "珍品灵引生效，成器跃升一阶！"
        return QUALITY_LADDER[idx], "珍品灵引化入炉火，稳固器韵。"

    if tier == "epic":
        idx = min(5, idx + 1)  # guaranteed +1 up to legendary
        if random.random() < float(cspec.get("heavenly_chance", 0.18)):
            return "heavenly", "✨ 宝品灵引触发【天地共鸣】，冲破仙品桎梏铸成【天地级】神兵！"
        return QUALITY_LADDER[idx], "宝品灵引生效，成品必定跃升一阶！"

    if tier == "legendary":
        # If base materials are 精材 (avg_mat_rank >= 3.0) -> 100% Heavenly!
        if avg_mat_rank >= 3.0:
            return "heavenly", "🌟 仙品灵引合精材底料，100% 冲破极限铸成【天地级】绝世神兵！"
        if random.random() < 0.45:
            return "heavenly", "🌟 仙品灵引强引天雷，铸成【天地级】神兵！"
        return "legendary", "仙品灵引定鼎炉火，必成【仙品】！（改用精材底料可 100% 冲天地级）"

    return QUALITY_LADDER[idx], ""


# ---------------------------------------------------------------------------
# Phase 2B · 高阶/满级生活技能「山海游历采集」 (宝品起步 + 福缘保底 + 极稀单材)
# ---------------------------------------------------------------------------
ROAM_UNLOCK_LV = 25
ROAM_ENERGY_COST = 20
ROAM_PITY_MAX = 10


def perform_roam_gather(st: dict, xx: dict, xx_eng: Any, catalog: Any, skill_id: str) -> dict[str, Any]:
    """Perform a high-tier roaming expedition for a mastered gathering skill (Lv.25+, costs 20 精力)."""
    valid_skills = {"mine", "wood", "herb", "fish", "treasure"}
    if skill_id not in valid_skills:
        raise ValueError("仅支持采矿、伐木、采药、垂钓、寻宝五艺开启山海游历采集")
    sk_obj = (xx.get("life_skills") or {}).get(skill_id) or {}
    sk_lv = int(sk_obj.get("lv", 1))
    if sk_lv < ROAM_UNLOCK_LV:
        raise ValueError(f"该生活技能达到 Lv.{ROAM_UNLOCK_LV} 方可解锁「山海游历采集」（当前 Lv.{sk_lv}）")

    en = ensure_energy_state(st)
    if en["energy"] < ROAM_ENERGY_COST:
        raise ValueError(f"山海精力不足（需 {ROAM_ENERGY_COST}，当前 {int(en['energy'])}，可服用精力丹或吐纳恢复）")
    en["energy"] = max(0.0, float(en["energy"]) - ROAM_ENERGY_COST)

    pity_map = xx.setdefault("roam_pity", {})
    pity = int(pity_map.get(skill_id, 0))
    is_pity = pity >= ROAM_PITY_MAX - 1
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))

    # Always grant generous skill XP even on soft-miss!
    xp_gain = 36 + sk_lv * 2
    xx_eng._award_life_xp(xx, skill_id, xp_gain, engine=None)

    # Gather full item pool for this skill
    pool: list[str] = []
    for n in catalog.GATHER_NODES:
        if n.get("skill") == skill_id:
            if n.get("output_id"):
                pool.append(str(n["output_id"]))
            for drop_id, _ in (n.get("drops") or []):
                pool.append(str(drop_id))
    pool = list(dict.fromkeys(pool)) or ["spirit_grass"]

    roll = random.random()
    # Soft-miss (~44% when not on pity): grants XP + minor gold + +1 福缘保底 (never empty frustration!)
    if not is_pity and roll < 0.44:
        pity_map[skill_id] = pity + 1
        gold_consolation = 25 + sk_lv * 2
        st["gold"] = int(st.get("gold", 0)) + gold_consolation
        return {
            "hit": False,
            "xp_gain": xp_gain,
            "gold_gain": gold_consolation,
            "pity": pity_map[skill_id],
            "pity_max": ROAM_PITY_MAX,
            "drops": [],
            "message": f"山海游历感悟天机：未遇奇珍，但技艺精进（经验+{xp_gain} · 灵金+{gold_consolation} · 福缘 {pity_map[skill_id]}/{ROAM_PITY_MAX}）",
        }

    # Hit! Reset pity if pity triggered, otherwise keep rising slowly until ultra hit
    drops: list[dict[str, Any]] = []
    picked_id = random.choice(pool)
    qual = "legendary" if (is_pity or random.random() < 0.24) else "epic"
    xx_eng.add_item(xx, r_stage, picked_id, 1, quality=qual)
    p_spec = catalog.ITEMS.get(picked_id, {"name": picked_id})
    drops.append({"id": picked_id, "name": p_spec["name"], "quality": qual, "qty": 1})

    # Rare chase: 万能仙材「太虚混元晶」or 极稀仙品灵引!
    rare_hit = False
    ultra_p = 0.30 if is_pity else 0.065
    if random.random() < ultra_p:
        rare_hit = True
        pity_map[skill_id] = 0
        if random.random() < 0.42:
            uid = "universal_taixu_crystal"
        else:
            uid = random.choice(catalog.ULTRA_RARE_CORE_MATS)
        xx_eng.add_item(xx, r_stage, uid, 1, quality="legendary")
        u_spec = catalog.ITEMS[uid]
        drops.append({"id": uid, "name": u_spec["name"], "quality": "legendary", "qty": 1, "ultra": True})
    else:
        pity_map[skill_id] = 0 if is_pity else min(ROAM_PITY_MAX - 1, pity + 1)

    drop_txt = "、".join(f"【{catalog.QUALITIES.get(d['quality'], {}).get('name', '宝品')}】{d['name']}×{d['qty']}" for d in drops)
    return {
        "hit": True,
        "rare_hit": rare_hit,
        "xp_gain": xp_gain,
        "gold_gain": 0,
        "pity": pity_map[skill_id],
        "pity_max": ROAM_PITY_MAX,
        "drops": drops,
        "message": f"✨ 山海游历大捷！寻得 {drop_txt}（技艺经验+{xp_gain} · 福缘 {pity_map[skill_id]}/{ROAM_PITY_MAX}）",
    }


# ---------------------------------------------------------------------------
# Phase 3 · 轻度防逼肝：山海精力池 & 3 日累积剑冢战令池
# ---------------------------------------------------------------------------
TOMB_TOKEN_MAX = 9          # 3 days * 3 clears/day
TOMB_TOKEN_REGEN_SEC = 28800.0  # 8 hours per token
TOMB_ENERGY_EXTRA_COST = 35
ENERGY_BASE_MAX = 100
ENERGY_REGEN_PER_HR = 6.0


def ensure_energy_state(st: dict, now: float | None = None) -> dict[str, Any]:
    ts = time.time() if now is None else float(now)
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    max_en = ENERGY_BASE_MAX + r_stage * 15
    en = st.get("energy_pool")
    if not isinstance(en, dict):
        en = {
            "energy": float(max_en),
            "max_energy": max_en,
            "last_ts": ts,
            "pill_day": time.strftime("%Y-%m-%d", time.localtime(ts)),
            "pill_used_today": 0,
        }
        st["energy_pool"] = en
    en["max_energy"] = max_en
    dt = max(0.0, min(86400.0 * 3, ts - float(en.get("last_ts", ts))))
    if dt > 1.0:
        med_mult = 1.25 if bool(st.get("meditating")) else 1.0
        gain = (dt / 3600.0) * ENERGY_REGEN_PER_HR * med_mult
        en["energy"] = min(float(max_en), float(en.get("energy", max_en)) + gain)
        en["last_ts"] = ts
    today = time.strftime("%Y-%m-%d", time.localtime(ts))
    if str(en.get("pill_day") or "") != today:
        en["pill_day"] = today
        en["pill_used_today"] = 0
    en["pill_daily_max"] = 4 + r_stage
    return en


def ensure_tomb_tokens(st: dict, now: float | None = None) -> dict[str, Any]:
    """3-day accumulating Sword Tomb reward token pool (max 9, +1 every 8h; never expires at midnight!)."""
    ts = time.time() if now is None else float(now)
    pool = st.get("tomb_token_pool")
    if not isinstance(pool, dict):
        # Migrate smoothly from legacy daily used count
        used_today = int(st.get("tomb_reward_used", 0)) if str(st.get("tomb_reward_day") or "") == time.strftime("%Y-%m-%d", time.localtime(ts)) else 0
        pool = {
            "tokens": max(0, TOMB_TOKEN_MAX - used_today),
            "max_tokens": TOMB_TOKEN_MAX,
            "last_ts": ts,
        }
        st["tomb_token_pool"] = pool
    pool["max_tokens"] = TOMB_TOKEN_MAX
    cur = max(0, min(TOMB_TOKEN_MAX, int(pool.get("tokens", TOMB_TOKEN_MAX))))
    last_ts = float(pool.get("last_ts", ts))
    if cur < TOMB_TOKEN_MAX:
        elapsed = max(0.0, ts - last_ts)
        gained = int(elapsed // TOMB_TOKEN_REGEN_SEC)
        if gained > 0:
            cur = min(TOMB_TOKEN_MAX, cur + gained)
            last_ts = ts if cur >= TOMB_TOKEN_MAX else (last_ts + gained * TOMB_TOKEN_REGEN_SEC)
    else:
        last_ts = ts
    pool["tokens"] = cur
    pool["last_ts"] = last_ts
    next_sec = 0 if cur >= TOMB_TOKEN_MAX else max(1, int(round(TOMB_TOKEN_REGEN_SEC - max(0.0, ts - last_ts))))
    pool["next_regen_sec"] = next_sec
    return pool
