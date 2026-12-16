"""
SwordIdle (一剑问道) — Endgame Craft, Recycle, Divine Hall & 3-Day Tomb Tokens (sw155).

Stdlib-only module providing:
  - Phase 1A: 引仙剑「万材归炉」surplus low-tier material recycling -> 丹髓 + 剑灵 + 铸剑灵韵
  - Phase 1B: 天地级（神品）铭刻法号 + 唯一命名 + 全服「山海神兵榜」(`data/divine_hall.json`)
  - Phase 2 : 「开炉灵引槽」(珍品/宝品/仙品灵引) + 万能仙材「太虚混元晶」替代任意缺失材料
  - Phase 3 : 轻度防逼肝 3日累积剑冢战令池 (9枚, 8h/枚，3日不打不亏)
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
SWORD_FEED_ELIGIBLE_CATS = {"ingot", "ore", "wood", "herb", "fish", "mat", "junk"}
SWORD_FEED_CAT_LABELS = {
    "ingot": "矿锭",
    "ore": "原矿",
    "wood": "灵木",
    "herb": "灵草",
    "fish": "灵鱼",
    "mat": "妖材",
    "junk": "丹渣",
}
RECYCLE_PROTECTED_IDS = {
    "cinnabar", "talisman_paper", "jade_shard", "essence_refine_dew",
    "yao_bone_t4", "yao_blood_t4", "yao_scale_t4",
    "yao_heart_t5", "yao_horn_t5", "yao_feather_t5",
}
_QUAL_TEMPER_MULT = {
    "inferior": 0.7,
    "common": 1.0,
    "uncommon": 1.5,
    "rare": 2.4,
    "epic": 3.9,
    "legendary": 6.8,
}
_TIER_TEMPER_MULT = {1: 1.0, 2: 1.85, 3: 3.3, 4: 5.8, 5: 9.5}


def compute_mat_temper_unit(spec: dict[str, Any], quality: str = "common") -> tuple[int, int]:
    """Return (temper_exp, spirit_gain) per unit of a basic material fed into 引仙剑 (sw228 rebalanced)."""
    cat = str(spec.get("cat") or "mat")
    tier = max(1, min(5, int(spec.get("tier", 1))))
    q_mult = float(_QUAL_TEMPER_MULT.get(str(quality or "common"), 1.0))
    t_mult = float(_TIER_TEMPER_MULT.get(tier, 1.0))
    if cat == "ingot":
        base_tp, base_sp = 38.0, 24.0
    elif cat == "junk":
        base_tp, base_sp = 6.0, 4.0
    else:
        base_tp, base_sp = 12.0, 8.0
    tp = max(4, int(round(base_tp * t_mult * q_mult)))
    sp = max(3, int(round(base_sp * t_mult * q_mult)))
    return tp, sp


def is_sword_feedable_spec(iid: str, spec: dict[str, Any] | None) -> bool:
    if not spec or iid in RECYCLE_PROTECTED_IDS or spec.get("rare_drop"):
        return False
    return str(spec.get("cat") or "") in SWORD_FEED_ELIGIBLE_CATS


def _split_storage_key(key: str) -> tuple[str, str]:
    s = str(key)
    if "@" in s:
        iid, q = s.split("@", 1)
        return iid, q or "common"
    if ":" in s:
        iid, q = s.split(":", 1)
        return iid, q or "common"
    return s, "common"


def _recycle_storage_buckets(xx: dict) -> tuple[list[tuple[str, dict]], set[str]]:
    """Return [(bucket_name, dict), ...] covering warehouse + inventory & combined locked key set (sw219)."""
    locks = xx.get("locks") or {}
    locked_keys = set(locks.get("warehouse") or []) | set(locks.get("inventory") or [])
    buckets: list[tuple[str, dict]] = []
    raw_wh = xx.get("warehouse")
    if isinstance(raw_wh, dict):
        wh_items = raw_wh.get("items") if isinstance(raw_wh.get("items"), dict) else raw_wh
        buckets.append(("warehouse", wh_items))
    raw_inv = xx.get("inventory")
    if isinstance(raw_inv, dict):
        inv_items = raw_inv.get("items") if isinstance(raw_inv.get("items"), dict) else raw_inv
        buckets.append(("inventory", inv_items))
    return buckets, locked_keys


def preview_mat_recycle(xx: dict, catalog: Any) -> dict[str, Any]:
    """Compute preview counts & yields for batch-melting surplus basic materials (warehouse + inventory) into 引仙剑."""
    buckets, locked_keys = _recycle_storage_buckets(xx)
    t1_cnt = t1_es = t1_sp = t1_tp = 0
    t2_cnt = t2_es = t2_sp = t2_tp = 0
    all_cnt = all_es = all_sp = all_tp = 0
    for _, b_items in buckets:
        for key, qty in list(b_items.items()):
            if not isinstance(qty, (int, float)):
                continue
            if key in locked_keys:
                continue
            q_num = int(qty or 0)
            if q_num <= 0:
                continue
            iid, qual = _split_storage_key(key)
            if iid in RECYCLE_PROTECTED_IDS:
                continue
            spec = catalog.ITEMS.get(iid)
            if not spec or spec.get("rare_drop") or spec.get("cat") not in RECYCLE_ELIGIBLE_CATS:
                continue
            t = max(1, min(5, int(spec.get("tier", 1))))
            u_tp, u_sp = compute_mat_temper_unit(spec, qual)
            es = max(1, (q_num * t) // 3)
            sp = q_num * u_sp
            tp = q_num * u_tp
            all_cnt += q_num
            all_es += es
            all_sp += sp
            all_tp += tp
            if t == 1:
                t1_cnt += q_num
                t1_es += es
                t1_sp += sp
                t1_tp += tp
            elif t == 2:
                t2_cnt += q_num
                t2_es += es
                t2_sp += sp
                t2_tp += tp
    return {
        "t1_count": t1_cnt, "t1_essence": t1_es, "t1_spirit": t1_sp, "t1_temper": t1_tp,
        "t2_count": t2_cnt, "t2_essence": t2_es, "t2_spirit": t2_sp, "t2_temper": t2_tp,
        "all_count": all_cnt, "all_essence": all_es, "all_spirit": all_sp, "all_temper": all_tp,
    }


def execute_mat_recycle(
    st: dict,
    xx: dict,
    catalog: Any,
    max_tier: int = 1,
    temper_need_fn: Any = None,
) -> dict[str, Any]:
    """Melt all eligible unlocked surplus basic materials (warehouse + inventory) with tier <= max_tier into 引仙剑."""
    max_t = max(1, min(5, int(max_tier)))
    buckets, locked_keys = _recycle_storage_buckets(xx)
    to_remove: list[tuple[dict, str, int, int, dict[str, Any], str]] = []
    for _, b_items in buckets:
        for key, qty in list(b_items.items()):
            if not isinstance(qty, (int, float)):
                continue
            if key in locked_keys:
                continue
            q_num = int(qty or 0)
            if q_num <= 0:
                continue
            iid, qual = _split_storage_key(key)
            if iid in RECYCLE_PROTECTED_IDS:
                continue
            spec = catalog.ITEMS.get(iid)
            if not spec or spec.get("rare_drop") or spec.get("cat") not in RECYCLE_ELIGIBLE_CATS:
                continue
            t = max(1, min(5, int(spec.get("tier", 1))))
            if t <= max_t:
                to_remove.append((b_items, key, q_num, t, spec, qual))

    if not to_remove:
        lbl = "闲置基础材料" if max_t >= 5 else f"{max_t} 阶及以下闲置基础材料"
        raise ValueError(f"洞府灵仓与行囊中暂无未锁定的{lbl}")

    total_qty = 0
    essence_gain = 0
    spirit_gain = 0
    temper_gain = 0
    for b_items, key, q_num, t, spec, qual in to_remove:
        b_items.pop(key, None)
        total_qty += q_num
        u_tp, u_sp = compute_mat_temper_unit(spec, qual)
        essence_gain += max(1, (q_num * t) // 3)
        spirit_gain += q_num * u_sp
        temper_gain += q_num * u_tp

    st["core_essence"] = int(st.get("core_essence", 0)) + essence_gain
    fs = st.setdefault("flying_sword", {})
    fs["spirit"] = int(fs.get("spirit", 0)) + spirit_gain
    lv = max(0, int(fs.get("forge_lv", 0)))
    cur_exp = max(0, int(fs.get("temper_exp", 0))) + temper_gain
    def _default_temper_need(x: int) -> int:
        n = max(0, int(x))
        if n <= 10:
            return int(280 + n * 220 + n * n * 55)
        return int(round(7980.0 * (1.16 ** (n - 10))))

    need_fn = temper_need_fn or _default_temper_need
    leveled = 0
    while cur_exp >= int(need_fn(lv)):
        cur_exp -= int(need_fn(lv))
        lv += 1
        leveled += 1
    fs["forge_lv"] = lv
    fs["temper_exp"] = cur_exp
    return {
        "melted_qty": total_qty,
        "essence_gain": essence_gain,
        "spirit_gain": spirit_gain,
        "temper_gain": temper_gain,
        "leveled": leveled,
        "forge_lv": lv,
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
    if len(hall) < 3:
        try:
            import importlib.util
            spec = importlib.util.spec_from_file_location(
                "swordidle_jianghu_bots_dc",
                Path(__file__).resolve().with_name("jianghu_bots.py"),
            )
            if spec and spec.loader:
                mod = importlib.util.module_from_spec(spec)
                spec.loader.exec_module(mod)
                hall = mod.seed_divine_hall_defaults(hall)
        except Exception:
            pass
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
        # Only 仙品 base craft or 仙品 average materials (>= 4.5, e.g. 太虚混元晶/仙材) guarantees 100% Heavenly!
        if base_qual == "legendary" or avg_mat_rank >= 4.5:
            return "heavenly", "🌟 仙品底胚合仙品灵引，100% 冲破极限铸成【天地级】绝世神兵！"
        chance = 0.55 if avg_mat_rank >= 3.5 else 0.35
        if random.random() < chance:
            return "heavenly", "🌟 仙品灵引强引天雷，破格铸成【天地级】神兵！"
        return "legendary", "仙品灵引定鼎炉火，稳成【仙品】！（需仙品底料/仙品原器配合仙品灵引方可 100% 必成天地级）"

    return QUALITY_LADDER[idx], ""


# ---------------------------------------------------------------------------
# Phase 3 · 轻度防逼肝：3 日累积剑冢战令池（每 8 小时恢复 1 枚，最多囤 9 枚，零打卡压力）
# ---------------------------------------------------------------------------
TOMB_TOKEN_MAX = 9          # 3 days * 3 clears/day
TOMB_TOKEN_REGEN_SEC = 28800.0  # 8 hours per token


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
