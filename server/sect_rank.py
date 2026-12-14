"""
SwordIdle (一剑问道) — xxidle-style Sect (宗门) & Global Leaderboard (全服排行榜) System (sw159).

Stdlib-only module providing:
  1. Persistent shared Server Sects (`data/sects.json`):
     - 6 iconic pre-seeded Xianxia Sects + Player-created Sects (5,000 灵金建宗)
     - Sect Ranks: 外门弟子 -> 内门弟子 -> 真传弟子 -> 护法长老 -> 太上长老 / 宗主
     - Donations (灵金 / 富余灵材) -> Sect EXP + Personal Contribution (宗门贡献)
     - 4 Shared Sect Halls (Lv.1..10): 聚灵大殿 / 藏剑阁 / 百艺堂 / 宗门宝库
     - 4 Permanent Personal Sect Techniques (Lv.0..10): 青云引气诀 / 斩妖剑心诀 / 玄罡护体诀 / 天工巧手诀
     - Daily Sect Salary (每日俸禄: 灵金 + 宗门贡献)
     - Real stat/cultivation/life-skill bonuses wired into engine stats & xx_engine!
  2. Global 5-Board Leaderboard (8s TTL cache across live sessions & saved accounts):
     - 境界榜 (realm) · 战力榜 (power) · 神兵榜 (divine) · 百艺榜 (life) · 宗门榜 (sect)
"""
from __future__ import annotations

import importlib.util
import json
import random
import secrets
import threading
import time
from pathlib import Path
from typing import Any

_JH_BOTS_MOD: Any = None


def _get_jh_bots() -> Any:
    global _JH_BOTS_MOD
    if _JH_BOTS_MOD is None:
        try:
            spec = importlib.util.spec_from_file_location(
                "swordidle_jianghu_bots_sr",
                Path(__file__).resolve().with_name("jianghu_bots.py"),
            )
            if spec and spec.loader:
                mod = importlib.util.module_from_spec(spec)
                spec.loader.exec_module(mod)
                _JH_BOTS_MOD = mod
        except Exception:
            _JH_BOTS_MOD = False
    return _JH_BOTS_MOD or None

ROOT = Path(__file__).resolve().parents[1]
SECTS_FILE = ROOT / "data" / "sects.json"
_SECT_LOCK = threading.Lock()
_LB_LOCK = threading.Lock()
_LB_CACHE: dict[str, Any] = {"ts": 0.0, "data": None}
_LB_TTL_SEC = 8.0

SECT_CREATE_GOLD_COST = 5000
SECT_HALL_MAX_LV = 10
SECT_TECH_MAX_LV = 10
SECT_MAX_MEMBERS = 60

SECT_HALL_SPECS: list[dict[str, Any]] = [
    {
        "id": "spirit_hall",
        "name": "聚灵大殿",
        "glyph": "聚",
        "tone": "jade",
        "per_lv_pct": 3.0,
        "stat_key": "cult_exp_pct",
        "desc": "汇聚山海灵脉，全宗修炼速率 +3%/级",
    },
    {
        "id": "sword_hall",
        "name": "藏剑阁",
        "glyph": "剑",
        "tone": "red",
        "per_lv_pct": 2.5,
        "stat_key": "combat_pct",
        "desc": "供奉古剑剑意，全宗攻击与气血 +2.5%/级",
    },
    {
        "id": "craft_hall",
        "name": "百艺堂",
        "glyph": "艺",
        "tone": "gold",
        "per_lv_pct": 3.0,
        "stat_key": "life_speed_pct",
        "desc": "切磋百艺匠心，全宗采掘/炼丹/锻器提速 +3%/级",
    },
    {
        "id": "vault_hall",
        "name": "宗门宝库",
        "glyph": "库",
        "tone": "ink",
        "per_lv_pct": 12.0,
        "stat_key": "salary_pct",
        "desc": "充盈宗门底蕴，每日俸禄额外 +12%/级",
    },
]
SECT_HALL_MAP: dict[str, dict[str, Any]] = {h["id"]: h for h in SECT_HALL_SPECS}

SECT_TECH_SPECS: list[dict[str, Any]] = [
    {
        "id": "tech_cult",
        "name": "青云引气诀",
        "glyph": "气",
        "tone": "jade",
        "per_lv_pct": 2.0,
        "base_cost": 60,
        "step_cost": 45,
        "desc": "永久提升全玩法（斩妖/采炼/挂机）修为速率 +2%/级（退宗保留）",
    },
    {
        "id": "tech_atk",
        "name": "斩妖剑心诀",
        "glyph": "锋",
        "tone": "red",
        "per_lv_pct": 2.0,
        "base_cost": 60,
        "step_cost": 45,
        "desc": "永久提升全局剑道攻击 +2%/级（退宗保留）",
    },
    {
        "id": "tech_def",
        "name": "玄罡护体诀",
        "glyph": "罡",
        "tone": "ink",
        "per_lv_pct": 2.5,
        "base_cost": 55,
        "step_cost": 40,
        "desc": "永久提升气血与护体防御 +2.5%/级（退宗保留）",
    },
    {
        "id": "tech_life",
        "name": "天工巧手诀",
        "glyph": "工",
        "tone": "gold",
        "per_lv_pct": 2.5,
        "base_cost": 55,
        "step_cost": 40,
        "desc": "永久提升洞府生活技能效率 +2.5%/级（退宗保留）",
    },
]
SECT_TECH_MAP: dict[str, dict[str, Any]] = {t["id"]: t for t in SECT_TECH_SPECS}

SECT_RANK_TITLES: list[tuple[int, str, int, int]] = [
    # (min_total_contrib, title_cn, salary_gold, salary_contrib)
    (0,    "外门弟子", 240,  25),
    (200,  "内门弟子", 420,  40),
    (800,  "真传弟子", 680,  60),
    (2500, "护法长老", 1050, 85),
    (8000, "太上长老", 1600, 120),
]

DEFAULT_SECTS: list[dict[str, Any]] = [
    {
        "id": "sect_qingyun",
        "name": "青云剑宗",
        "tag": "剑道正统",
        "glyph": "青",
        "tone": "jade",
        "motto": "青云直上九万里，一剑斩尽山海妖",
        "founder_id": "npc_qingyun",
        "founder_name": "青云剑尊",
        "is_preset": True,
        "exp": 420,
        "halls": {"spirit_hall": 2, "sword_hall": 2, "craft_hall": 1, "vault_hall": 1},
        "members": {},
    },
    {
        "id": "sect_taixu",
        "name": "太虚星宫",
        "tag": "星辰剑意",
        "glyph": "虚",
        "tone": "red",
        "motto": "引星河入剑魄，观太虚悟大道",
        "founder_id": "npc_taixu",
        "founder_name": "星渊宫主",
        "is_preset": True,
        "exp": 380,
        "halls": {"spirit_hall": 1, "sword_hall": 2, "craft_hall": 1, "vault_hall": 2},
        "members": {},
    },
    {
        "id": "sect_danxia",
        "name": "丹霞药谷",
        "tag": "百草丹道",
        "glyph": "丹",
        "tone": "gold",
        "motto": "采尽灵山九叶草，炼就金液长生丹",
        "founder_id": "npc_danxia",
        "founder_name": "丹霞药圣",
        "is_preset": True,
        "exp": 360,
        "halls": {"spirit_hall": 2, "sword_hall": 1, "craft_hall": 2, "vault_hall": 1},
        "members": {},
    },
    {
        "id": "sect_tiangong",
        "name": "天工铸剑阁",
        "tag": "神兵器宗",
        "glyph": "铸",
        "tone": "gold",
        "motto": "千锤百炼出天地，法号铭刻神兵榜",
        "founder_id": "npc_tiangong",
        "founder_name": "玄火大匠",
        "is_preset": True,
        "exp": 340,
        "halls": {"spirit_hall": 1, "sword_hall": 1, "craft_hall": 2, "vault_hall": 2},
        "members": {},
    },
    {
        "id": "sect_hanyuan",
        "name": "寒渊剑派",
        "tag": "玄冰守心",
        "glyph": "寒",
        "tone": "ink",
        "motto": "静水寒潭藏剑骨，万劫不破护道心",
        "founder_id": "npc_hanyuan",
        "founder_name": "寒渊真人",
        "is_preset": True,
        "exp": 310,
        "halls": {"spirit_hall": 2, "sword_hall": 2, "craft_hall": 1, "vault_hall": 1},
        "members": {},
    },
    {
        "id": "sect_xiaoyao",
        "name": "逍遥散仙盟",
        "tag": "佛系慢修",
        "glyph": "遥",
        "tone": "jade",
        "motto": "无打卡无内卷，挂机垂钓自成仙",
        "founder_id": "npc_xiaoyao",
        "founder_name": "墨鱼散仙",
        "is_preset": True,
        "exp": 320,
        "halls": {"spirit_hall": 2, "sword_hall": 1, "craft_hall": 2, "vault_hall": 1},
        "members": {},
    },
]


def _default_sects_db() -> dict[str, Any]:
    return {
        "sects": {s["id"]: {**s, "halls": dict(s["halls"]), "members": dict(s["members"])} for s in DEFAULT_SECTS},
    }


def _load_sects_unlocked() -> dict[str, Any]:
    db: dict[str, Any] = _default_sects_db()
    if SECTS_FILE.exists():
        try:
            raw = json.loads(SECTS_FILE.read_text(encoding="utf-8"))
            if isinstance(raw, dict) and isinstance(raw.get("sects"), dict):
                merged = dict(db["sects"])
                for sid, sdata in raw["sects"].items():
                    if isinstance(sdata, dict) and sdata.get("id") and sdata.get("name"):
                        sdata.setdefault("halls", {"spirit_hall": 1, "sword_hall": 1, "craft_hall": 1, "vault_hall": 1})
                        sdata.setdefault("members", {})
                        sdata.setdefault("exp", 0)
                        merged[sid] = sdata
                db["sects"] = merged
        except Exception:
            pass
    return db


def _save_sects_unlocked(db: dict[str, Any]) -> None:
    SECTS_FILE.parent.mkdir(parents=True, exist_ok=True)
    tmp = SECTS_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(db, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(SECTS_FILE)


def invalidate_lb_cache() -> None:
    with _LB_LOCK:
        _LB_CACHE["ts"] = 0.0


def ensure_player_sect(st: dict) -> dict[str, Any]:
    sec = st.get("sect")
    if not isinstance(sec, dict):
        sec = {}
        st["sect"] = sec
    sec["sect_id"] = str(sec.get("sect_id") or "")
    sec["contrib"] = max(0, int(sec.get("contrib", 0) or 0))
    sec["total_contrib"] = max(0, int(sec.get("total_contrib", 0) or 0))
    sec["salary_day"] = str(sec.get("salary_day") or "")
    sec["donate_day"] = str(sec.get("donate_day") or "")
    sec["donate_count_today"] = max(0, int(sec.get("donate_count_today", 0) or 0))
    sec["donate_gold_sm_day"] = str(sec.get("donate_gold_sm_day") or "")
    sec["donate_gold_lg_day"] = str(sec.get("donate_gold_lg_day") or "")
    sec["collect_reroll_day"] = str(sec.get("collect_reroll_day") or "")
    sec["collect_reroll_used"] = max(0, int(sec.get("collect_reroll_used", 0) or 0))
    if not isinstance(sec.get("collect_order"), dict):
        sec["collect_order"] = {}
    techs = sec.get("techs")
    if not isinstance(techs, dict):
        techs = {}
        sec["techs"] = techs
    for t in SECT_TECH_SPECS:
        techs[t["id"]] = max(0, min(SECT_TECH_MAX_LV, int(techs.get(t["id"], 0) or 0)))
    return sec


SECT_COLLECT_REROLL_MAX = 5
SECT_COLLECT_ELIGIBLE_CATS = {"herb", "wood", "ore", "fish", "mat", "ingot", "essence", "sand"}
SECT_COLLECT_CAT_LABELS = {
    "herb": "灵草",
    "wood": "灵木",
    "ore": "原矿",
    "fish": "灵鱼",
    "mat": "妖材",
    "ingot": "矿锭",
    "essence": "灵精",
    "sand": "灵砂",
}
SECT_COLLECT_QUAL_MULTS = {
    "inferior": 0.70,
    "common": 1.00,
    "uncommon": 1.35,
    "rare": 1.85,
    "epic": 2.60,
    "legendary": 4.00,
}


def _collect_pool_for_stage(st: dict, xx_cat: Any) -> list[tuple[str, dict]]:
    r_stage = max(0, int(st.get("realm_stage", 0) or 0))
    max_tier = min(5, max(2, r_stage + 2))
    out: list[tuple[str, dict]] = []
    for iid, spec in (getattr(xx_cat, "ITEMS", {}) or {}).items():
        if not isinstance(spec, dict):
            continue
        if spec.get("rare_drop"):
            continue
        cat = str(spec.get("cat") or "")
        if cat not in SECT_COLLECT_ELIGIBLE_CATS:
            continue
        t = max(1, min(5, int(spec.get("tier", 1) or 1)))
        if t <= max_tier:
            out.append((iid, spec))
    return out


def _collect_order_qty(spec: dict) -> int:
    t = max(1, min(5, int(spec.get("tier", 1) or 1)))
    cat = str(spec.get("cat") or "mat")
    base_qty = {1: 6, 2: 5, 3: 4, 4: 3, 5: 2}.get(t, 4)
    if cat in ("ingot", "essence", "sand"):
        return max(1, base_qty // 2)
    return base_qty


def _collect_order_reward(spec: dict, quality: str) -> tuple[int, int]:
    t = max(1, min(5, int(spec.get("tier", 1) or 1)))
    cat = str(spec.get("cat") or "mat")
    q_mult = float(SECT_COLLECT_QUAL_MULTS.get(str(quality or "common"), 1.0))
    cat_mult = 1.35 if cat in ("ingot", "essence", "sand") else 1.0
    base = (45.0 + t * 25.0) * cat_mult
    contrib = max(30, int(round(base * q_mult)))
    return contrib, contrib


def _roll_sect_collect_order(
    st: dict,
    sec: dict,
    xx_eng: Any,
    xx_cat: Any,
    exclude_id: str = "",
) -> dict[str, Any]:
    pool = _collect_pool_for_stage(st, xx_cat)
    if not pool:
        order = {"item_id": "spirit_grass", "qty": 5, "seq": int((sec.get("collect_order") or {}).get("seq", 0)) + 1}
        sec["collect_order"] = order
        return order
    cands = [(iid, sp) for iid, sp in pool if iid != exclude_id] or pool
    chosen_pair = None
    if xx_eng is not None and random.random() < 0.35:
        try:
            xx = xx_eng.ensure_xx_state(st)
            owned_cands = [
                (iid, sp) for iid, sp in cands
                if xx_eng.count_item(xx, iid, include_warehouse=True, respect_locks=True) > 0
            ]
            if owned_cands:
                chosen_pair = random.choice(owned_cands)
        except Exception:
            chosen_pair = None
    if chosen_pair is None:
        chosen_pair = random.choice(cands)
    iid, sp = chosen_pair
    prev_seq = int((sec.get("collect_order") or {}).get("seq", 0) or 0)
    order = {
        "item_id": iid,
        "qty": _collect_order_qty(sp),
        "seq": prev_seq + 1,
    }
    sec["collect_order"] = order
    return order


def _ensure_collect_order(st: dict, sec: dict, xx_eng: Any, xx_cat: Any) -> dict[str, Any]:
    cur = sec.get("collect_order")
    items_map = getattr(xx_cat, "ITEMS", {}) if xx_cat is not None else {}
    if isinstance(cur, dict) and cur.get("item_id") in items_map and int(cur.get("qty", 0) or 0) > 0:
        return cur
    return _roll_sect_collect_order(st, sec, xx_eng, xx_cat)


def _build_collect_order_view(st: dict, sec: dict, xx_eng: Any, xx_cat: Any, today: str) -> dict[str, Any] | None:
    if xx_eng is None or xx_cat is None:
        return None
    if sec["collect_reroll_day"] != today:
        sec["collect_reroll_day"] = today
        sec["collect_reroll_used"] = 0
    order = _ensure_collect_order(st, sec, xx_eng, xx_cat)
    iid = str(order["item_id"])
    qty = max(1, int(order["qty"]))
    spec = xx_cat.ITEMS.get(iid) or {}
    cat = str(spec.get("cat") or "mat")
    tier = max(1, min(5, int(spec.get("tier", 1) or 1)))
    xx = xx_eng.ensure_xx_state(st)
    quals_view = []
    total_owned = 0
    for qk in ("inferior", "common", "uncommon", "rare", "epic", "legendary"):
        owned_q = int(xx_eng.count_item(xx, iid, quality=qk, include_warehouse=True, respect_locks=True))
        total_owned += owned_q
        c_gain, e_gain = _collect_order_reward(spec, qk)
        q_meta = xx_cat.QUALITIES.get(qk) or {}
        quals_view.append({
            "quality": qk,
            "quality_name": str(q_meta.get("name") or qk),
            "color": str(q_meta.get("color") or "#555"),
            "owned": owned_q,
            "can_submit": owned_q >= qty,
            "contrib": c_gain,
            "sect_exp": e_gain,
        })
    base_c, base_e = _collect_order_reward(spec, "common")
    return {
        "seq": int(order.get("seq", 1)),
        "item_id": iid,
        "item_name": str(spec.get("name") or iid),
        "cat": cat,
        "cat_label": SECT_COLLECT_CAT_LABELS.get(cat, "灵材"),
        "tier": tier,
        "qty": qty,
        "total_owned": total_owned,
        "base_contrib": base_c,
        "base_exp": base_e,
        "can_submit_any": total_owned >= qty,
        "qualities": quals_view,
        "reroll_left": max(0, SECT_COLLECT_REROLL_MAX - int(sec["collect_reroll_used"])),
        "reroll_max": SECT_COLLECT_REROLL_MAX,
    }


def hall_upgrade_exp_cost(cur_lv: int) -> int:
    lv = max(1, int(cur_lv))
    return int(round(300 * (1.55 ** (lv - 1))))


def tech_upgrade_cost(tech_id: str, cur_lv: int) -> int:
    spec = SECT_TECH_MAP.get(tech_id) or SECT_TECH_SPECS[0]
    return int(spec["base_cost"]) + max(0, int(cur_lv)) * int(spec["step_cost"])


def sect_level_from_halls(halls: dict[str, int]) -> int:
    tot = sum(max(1, int(halls.get(h["id"], 1))) for h in SECT_HALL_SPECS)
    return max(1, 1 + (tot - 4) // 2)


def player_sect_rank(total_contrib: int, is_founder: bool = False) -> tuple[str, int, int]:
    title, s_gold, s_contrib = SECT_RANK_TITLES[0][1], SECT_RANK_TITLES[0][2], SECT_RANK_TITLES[0][3]
    for req_c, t_nm, sg, sc in SECT_RANK_TITLES:
        if total_contrib >= req_c:
            title, s_gold, s_contrib = t_nm, sg, sc
    if is_founder:
        return "宗主", max(s_gold, 1200), max(s_contrib, 100)
    return title, s_gold, s_contrib


def get_sect_bonuses(st: dict) -> dict[str, float]:
    """Compute real passive bonuses from current Sect Halls + permanent personal Sect Techniques."""
    sec = ensure_player_sect(st)
    techs = sec["techs"]
    atk_pct = techs.get("tech_atk", 0) * 2.0
    hp_pct = techs.get("tech_def", 0) * 2.5
    def_pct = techs.get("tech_def", 0) * 2.5
    cult_exp_pct = techs.get("tech_cult", 0) * 2.0
    life_speed_pct = techs.get("tech_life", 0) * 2.5

    sid = sec["sect_id"]
    if sid:
        with _SECT_LOCK:
            db = _load_sects_unlocked()
            sdata = db["sects"].get(sid)
        if sdata:
            halls = sdata.get("halls") or {}
            cult_exp_pct += max(0, int(halls.get("spirit_hall", 1))) * 3.0
            combat_h = max(0, int(halls.get("sword_hall", 1))) * 2.5
            atk_pct += combat_h
            hp_pct += combat_h
            life_speed_pct += max(0, int(halls.get("craft_hall", 1))) * 3.0

    return {
        "atk_pct": round(atk_pct, 2),
        "hp_pct": round(hp_pct, 2),
        "def_pct": round(def_pct, 2),
        "cult_exp_pct": round(cult_exp_pct, 2),
        "life_speed_pct": round(life_speed_pct, 2),
    }


def _sync_member_record(sdata: dict, account_id: str, st: dict, power: int, realm_name: str, total_contrib: int) -> None:
    members = sdata.setdefault("members", {})
    is_f = str(sdata.get("founder_id") or "") == str(account_id)
    rank_title, _, _ = player_sect_rank(total_contrib, is_founder=is_f)
    members[str(account_id)] = {
        "account_id": str(account_id),
        "name": str(st.get("name") or account_id),
        "realm_name": realm_name,
        "realm_stage": int(st.get("realm_stage", 0)),
        "sub_layer": int(st.get("sub_layer", 1)),
        "power": int(power),
        "total_contrib": int(total_contrib),
        "rank": rank_title,
        "seen_ts": round(time.time(), 1),
    }


def build_sect_snapshot(
    st: dict,
    account_id: str,
    power: int,
    realm_name: str,
    xx_eng: Any = None,
    xx_cat: Any = None,
) -> dict[str, Any]:
    sec = ensure_player_sect(st)
    today = time.strftime("%Y-%m-%d")
    if sec["donate_day"] != today:
        sec["donate_day"] = today
        sec["donate_count_today"] = 0
    if sec["collect_reroll_day"] != today:
        sec["collect_reroll_day"] = today
        sec["collect_reroll_used"] = 0

    with _SECT_LOCK:
        db = _load_sects_unlocked()
        sid = sec["sect_id"]
        cur_sect = db["sects"].get(sid) if sid else None
        if sid and not cur_sect:
            sec["sect_id"] = ""
            sid = ""

        if cur_sect is not None:
            _sync_member_record(cur_sect, account_id, st, power, realm_name, sec["total_contrib"])

        all_sects_view: list[dict[str, Any]] = []
        for s_id, s in db["sects"].items():
            halls = s.get("halls") or {}
            m_dict = s.get("members") or {}
            mem_list = list(m_dict.values())
            tot_pwr = sum(int(m.get("power", 0)) for m in mem_list)
            s_lv = sect_level_from_halls(halls)
            all_sects_view.append({
                "id": s_id,
                "name": str(s.get("name") or s_id),
                "tag": str(s.get("tag") or "修仙宗门"),
                "glyph": str(s.get("glyph") or str(s.get("name") or "宗")[:1]),
                "tone": str(s.get("tone") or "jade"),
                "motto": str(s.get("motto") or ""),
                "founder_name": str(s.get("founder_name") or "创派祖师"),
                "level": s_lv,
                "exp": int(s.get("exp", 0)),
                "member_count": len(mem_list),
                "max_members": SECT_MAX_MEMBERS,
                "total_power": tot_pwr,
                "is_mine": s_id == sid,
            })
        all_sects_view.sort(key=lambda x: (-x["level"], -x["total_power"], -x["member_count"], x["id"]))

        my_sect_view = None
        if cur_sect is not None:
            halls = cur_sect.get("halls") or {}
            is_founder = str(cur_sect.get("founder_id") or "") == str(account_id)
            rank_title, sal_gold, sal_contrib = player_sect_rank(sec["total_contrib"], is_founder=is_founder)
            vault_lv = max(1, int(halls.get("vault_hall", 1)))
            sal_mult = 1.0 + (vault_lv - 1) * 0.12
            sal_gold = int(round(sal_gold * sal_mult))
            sal_contrib = int(round(sal_contrib * sal_mult))
            halls_view = []
            for h in SECT_HALL_SPECS:
                hlv = max(1, min(SECT_HALL_MAX_LV, int(halls.get(h["id"], 1))))
                cost_exp = hall_upgrade_exp_cost(hlv) if hlv < SECT_HALL_MAX_LV else 0
                halls_view.append({
                    **h,
                    "lv": hlv,
                    "max_lv": SECT_HALL_MAX_LV,
                    "bonus_pct": round(hlv * float(h["per_lv_pct"]), 1),
                    "upgrade_exp": cost_exp,
                    "can_upgrade": hlv < SECT_HALL_MAX_LV and int(cur_sect.get("exp", 0)) >= cost_exp,
                })
            mem_sorted = sorted(
                (cur_sect.get("members") or {}).values(),
                key=lambda m: (0 if m.get("rank") == "宗主" else 1, -int(m.get("total_contrib", 0)), -int(m.get("power", 0))),
            )
            my_sect_view = {
                "id": cur_sect["id"],
                "name": str(cur_sect["name"]),
                "tag": str(cur_sect.get("tag") or "仙门"),
                "glyph": str(cur_sect.get("glyph") or str(cur_sect["name"])[:1]),
                "tone": str(cur_sect.get("tone") or "jade"),
                "motto": str(cur_sect.get("motto") or ""),
                "founder_name": str(cur_sect.get("founder_name") or "祖师"),
                "is_founder": is_founder,
                "level": sect_level_from_halls(halls),
                "exp": int(cur_sect.get("exp", 0)),
                "member_count": len(mem_sorted),
                "max_members": SECT_MAX_MEMBERS,
                "my_rank": rank_title,
                "salary_gold": sal_gold,
                "salary_contrib": sal_contrib,
                "salary_claimed": sec["salary_day"] == today,
                "halls": halls_view,
                "members": mem_sorted[:24],
            }

    techs_view = []
    for t in SECT_TECH_SPECS:
        tlv = max(0, min(SECT_TECH_MAX_LV, int(sec["techs"].get(t["id"], 0))))
        c_need = tech_upgrade_cost(t["id"], tlv) if tlv < SECT_TECH_MAX_LV else 0
        techs_view.append({
            **t,
            "lv": tlv,
            "max_lv": SECT_TECH_MAX_LV,
            "bonus_pct": round(tlv * float(t["per_lv_pct"]), 1),
            "cost_contrib": c_need,
            "can_learn": tlv < SECT_TECH_MAX_LV and sec["contrib"] >= c_need,
        })

    return {
        "joined": my_sect_view is not None,
        "sect_id": sec["sect_id"],
        "contrib": sec["contrib"],
        "total_contrib": sec["total_contrib"],
        "donate_count_today": sec["donate_count_today"],
        "donate_gold_sm_done": sec["donate_gold_sm_day"] == today,
        "donate_gold_lg_done": sec["donate_gold_lg_day"] == today,
        "collect_order": _build_collect_order_view(st, sec, xx_eng, xx_cat, today),
        "create_gold_cost": SECT_CREATE_GOLD_COST,
        "bonuses": get_sect_bonuses(st),
        "my_sect": my_sect_view,
        "techs": techs_view,
        "sects_catalog": all_sects_view,
    }


def handle_sect_action(
    act: str,
    body: dict,
    st: dict,
    account_id: str,
    power: int,
    realm_name: str,
    xx_eng: Any,
    xx_cat: Any,
) -> tuple[bool, str, dict[str, Any]]:
    sec = ensure_player_sect(st)
    today = time.strftime("%Y-%m-%d")
    if sec["donate_day"] != today:
        sec["donate_day"] = today
        sec["donate_count_today"] = 0
    extra: dict[str, Any] = {}

    if act == "sect_join":
        target_id = str(body.get("sect_id") or "").strip()
        if not target_id:
            raise ValueError("请选择要拜入的宗门")
        if sec["sect_id"] == target_id:
            return True, "你已身在此宗门之中", extra
        with _SECT_LOCK:
            db = _load_sects_unlocked()
            target = db["sects"].get(target_id)
            if not target:
                raise ValueError("未找到对应的宗门")
            if len(target.get("members") or {}) >= SECT_MAX_MEMBERS:
                raise ValueError(f"「{target['name']}」弟子已满（{SECT_MAX_MEMBERS}人）")
            if sec["sect_id"] and sec["sect_id"] in db["sects"]:
                db["sects"][sec["sect_id"]].get("members", {}).pop(str(account_id), None)
            sec["sect_id"] = target_id
            _sync_member_record(target, account_id, st, power, realm_name, sec["total_contrib"])
            _save_sects_unlocked(db)
            s_name = str(target["name"])
        invalidate_lb_cache()
        return True, f"🏛️ 拜入「{s_name}」成功！即刻享有全宗灵殿加持！", extra

    if act == "sect_create":
        raw_name = str(body.get("name") or "").strip()
        raw_motto = str(body.get("motto") or "").strip() or "剑心通明，共证长生大道"
        if len(raw_name) < 2 or len(raw_name) > 8:
            raise ValueError("宗门名号须为 2~8 个字")
        if int(st.get("gold", 0)) < SECT_CREATE_GOLD_COST:
            raise ValueError(f"灵金不足（开宗立派需 {SECT_CREATE_GOLD_COST:,} 灵金）")
        with _SECT_LOCK:
            db = _load_sects_unlocked()
            for s in db["sects"].values():
                if str(s.get("name") or "").strip() == raw_name:
                    raise ValueError(f"宗门名号「{raw_name}」已为其他宗主所立，请另择仙号")
            if sec["sect_id"] and sec["sect_id"] in db["sects"]:
                db["sects"][sec["sect_id"]].get("members", {}).pop(str(account_id), None)
            st["gold"] = int(st.get("gold", 0)) - SECT_CREATE_GOLD_COST
            new_id = f"sect_p_{secrets.token_hex(4)}"
            new_sect = {
                "id": new_id,
                "name": raw_name,
                "tag": "自创仙宗",
                "glyph": raw_name[:1],
                "tone": "red",
                "motto": raw_motto[:32],
                "founder_id": str(account_id),
                "founder_name": str(st.get("name") or account_id),
                "is_preset": False,
                "exp": 200,
                "halls": {"spirit_hall": 1, "sword_hall": 1, "craft_hall": 1, "vault_hall": 1},
                "members": {},
            }
            sec["sect_id"] = new_id
            sec["contrib"] += 120
            sec["total_contrib"] += 120
            _sync_member_record(new_sect, account_id, st, power, realm_name, sec["total_contrib"])
            db["sects"][new_id] = new_sect
            _save_sects_unlocked(db)
        invalidate_lb_cache()
        return True, f"🏯 开宗立派成功！「{raw_name}」已传遍山海，你尊为开派宗主（赠贡献+120）！", extra

    if act == "sect_leave":
        sid = sec["sect_id"]
        if not sid:
            raise ValueError("当前尚未加入任何宗门")
        with _SECT_LOCK:
            db = _load_sects_unlocked()
            sdata = db["sects"].get(sid)
            s_name = str(sdata["name"]) if sdata else "原宗门"
            if sdata:
                sdata.get("members", {}).pop(str(account_id), None)
                if not sdata.get("is_preset") and len(sdata.get("members") or {}) == 0:
                    db["sects"].pop(sid, None)
            sec["sect_id"] = ""
            _save_sects_unlocked(db)
        invalidate_lb_cache()
        return True, f"已辞别「{s_name}」（已研习的个人宗门心法永久保留）", extra

    if act == "sect_collect_reroll":
        sid = sec["sect_id"]
        if not sid:
            raise ValueError("请先拜入或创建宗门后再刷新征集令")
        if sec["collect_reroll_day"] != today:
            sec["collect_reroll_day"] = today
            sec["collect_reroll_used"] = 0
        if int(sec["collect_reroll_used"]) >= SECT_COLLECT_REROLL_MAX:
            raise ValueError(f"今日免费换一批次数已用尽（每日 {SECT_COLLECT_REROLL_MAX} 次，提交任意征集令后也会自动刷新）")
        prev_id = str((sec.get("collect_order") or {}).get("item_id") or "")
        new_ord = _roll_sect_collect_order(st, sec, xx_eng, xx_cat, exclude_id=prev_id)
        sec["collect_reroll_used"] = int(sec["collect_reroll_used"]) + 1
        nm = str((xx_cat.ITEMS.get(new_ord["item_id"]) or {}).get("name") or new_ord["item_id"])
        left = max(0, SECT_COLLECT_REROLL_MAX - int(sec["collect_reroll_used"]))
        return True, f"📜 宗门征集令已刷新：现征集「{nm}」×{new_ord['qty']}（今日还可换 {left} 次）", extra

    if act == "sect_donate":
        sid = sec["sect_id"]
        if not sid:
            raise ValueError("请先拜入或创建宗门后再行捐献")
        kind = str(body.get("kind") or "gold_sm").strip()
        refreshed_note = ""
        if kind == "gold_lg":
            if sec["donate_gold_lg_day"] == today:
                raise ValueError("今日【2,000 灵金】大额捐献已完成（每日限 1 次，明日重置）")
            cost_g, gain_exp, gain_c = 2000, 220, 220
            if int(st.get("gold", 0)) < cost_g:
                raise ValueError(f"灵金不足（大额捐献需 {cost_g:,} 灵金）")
            st["gold"] = int(st.get("gold", 0)) - cost_g
            sec["donate_gold_lg_day"] = today
            desc_cost = f"{cost_g:,} 灵金"
        elif kind == "mats":
            xx = xx_eng.ensure_xx_state(st)
            order = _ensure_collect_order(st, sec, xx_eng, xx_cat)
            chosen = str(order["item_id"])
            req_qty = max(1, int(order["qty"]))
            spec = xx_cat.ITEMS.get(chosen) or {}
            item_name = str(spec.get("name") or chosen)
            req_qual = str(body.get("quality") or "").strip().lower()
            if req_qual and req_qual != "auto":
                if req_qual not in SECT_COLLECT_QUAL_MULTS:
                    raise ValueError("无效的材料品质选择")
                have_q = int(xx_eng.count_item(xx, chosen, quality=req_qual, include_warehouse=True, respect_locks=True))
                if have_q < req_qty:
                    q_nm = str((xx_cat.QUALITIES.get(req_qual) or {}).get("name") or req_qual)
                    raise ValueError(f"「{q_nm}·{item_name}」数量不足（需 {req_qty}，当前未锁定仅 {have_q}）")
                xx_eng.consume_item(xx, chosen, req_qty, quality=req_qual, include_warehouse=True, respect_locks=True)
                gain_exp, gain_c = _collect_order_reward(spec, req_qual)
                q_nm = str((xx_cat.QUALITIES.get(req_qual) or {}).get("name") or req_qual)
                desc_cost = f"【{q_nm}】「{item_name}」×{req_qty}"
            else:
                have_tot = int(xx_eng.count_item(xx, chosen, include_warehouse=True, respect_locks=True))
                if have_tot < req_qty:
                    raise ValueError(f"当前征集「{item_name}」×{req_qty} 不足（行囊/灵仓未锁定仅 {have_tot}）")
                # Consume from lowest quality first and compute weighted quality reward!
                taken = xx_eng.consume_item(xx, chosen, req_qty, include_warehouse=True, respect_locks=True)
                tot_c = 0.0
                used_labels = []
                for t_q, t_cnt in taken:
                    c_u, _ = _collect_order_reward(spec, t_q)
                    tot_c += (c_u * int(t_cnt)) / float(req_qty)
                    q_nm = str((xx_cat.QUALITIES.get(t_q) or {}).get("name") or t_q)
                    used_labels.append(f"{q_nm}×{t_cnt}")
                gain_c = max(30, int(round(tot_c)))
                gain_exp = gain_c
                desc_cost = f"「{item_name}」({ '/'.join(used_labels) })"
            # Immediately refresh to a brand-new collection item after submission!
            next_ord = _roll_sect_collect_order(st, sec, xx_eng, xx_cat, exclude_id=chosen)
            next_nm = str((xx_cat.ITEMS.get(next_ord["item_id"]) or {}).get("name") or next_ord["item_id"])
            refreshed_note = f" · 新征集：「{next_nm}」×{next_ord['qty']}"
        else:
            if sec["donate_gold_sm_day"] == today:
                raise ValueError("今日【500 灵金】捐献已完成（每日限 1 次，明日重置）")
            cost_g, gain_exp, gain_c = 500, 50, 50
            if int(st.get("gold", 0)) < cost_g:
                raise ValueError(f"灵金不足（捐献需 {cost_g:,} 灵金）")
            st["gold"] = int(st.get("gold", 0)) - cost_g
            sec["donate_gold_sm_day"] = today
            desc_cost = f"{cost_g:,} 灵金"

        with _SECT_LOCK:
            db = _load_sects_unlocked()
            sdata = db["sects"].get(sid)
            if not sdata:
                raise ValueError("所属宗门不存在，请重新加入")
            sdata["exp"] = int(sdata.get("exp", 0)) + gain_exp
            sec["contrib"] += gain_c
            sec["total_contrib"] += gain_c
            sec["donate_count_today"] += 1
            _sync_member_record(sdata, account_id, st, power, realm_name, sec["total_contrib"])
            _save_sects_unlocked(db)
        invalidate_lb_cache()
        return True, f"🙏 捐献 {desc_cost} 成功：宗门底蕴 +{gain_exp} · 个人贡献 +{gain_c}{refreshed_note}！", extra

    if act == "sect_salary_claim":
        sid = sec["sect_id"]
        if not sid:
            raise ValueError("请先拜入宗门再领取每日俸禄")
        if sec["salary_day"] == today:
            return True, "今日宗门俸禄已领取，明日再来即可", extra
        with _SECT_LOCK:
            db = _load_sects_unlocked()
            sdata = db["sects"].get(sid)
            if not sdata:
                raise ValueError("所属宗门不存在")
            is_f = str(sdata.get("founder_id") or "") == str(account_id)
            rank_title, sal_gold, sal_contrib = player_sect_rank(sec["total_contrib"], is_founder=is_f)
            vault_lv = max(1, int((sdata.get("halls") or {}).get("vault_hall", 1)))
            sal_mult = 1.0 + (vault_lv - 1) * 0.12
            sal_gold = int(round(sal_gold * sal_mult))
            sal_contrib = int(round(sal_contrib * sal_mult))
            st["gold"] = int(st.get("gold", 0)) + sal_gold
            sec["contrib"] += sal_contrib
            sec["total_contrib"] += sal_contrib
            sec["salary_day"] = today
            _sync_member_record(sdata, account_id, st, power, realm_name, sec["total_contrib"])
            _save_sects_unlocked(db)
        return True, f"🎁 领取【{rank_title}】每日俸禄：灵金 +{sal_gold:,} · 宗门贡献 +{sal_contrib}！", extra

    if act == "sect_upgrade_hall":
        sid = sec["sect_id"]
        if not sid:
            raise ValueError("请先拜入宗门")
        hall_id = str(body.get("hall_id") or "").strip()
        hspec = SECT_HALL_MAP.get(hall_id)
        if not hspec:
            raise ValueError("未知的宗门灵殿")
        with _SECT_LOCK:
            db = _load_sects_unlocked()
            sdata = db["sects"].get(sid)
            if not sdata:
                raise ValueError("所属宗门不存在")
            halls = sdata.setdefault("halls", {"spirit_hall": 1, "sword_hall": 1, "craft_hall": 1, "vault_hall": 1})
            cur_lv = max(1, int(halls.get(hall_id, 1)))
            if cur_lv >= SECT_HALL_MAX_LV:
                raise ValueError(f"「{hspec['name']}」已升至满级 Lv.{SECT_HALL_MAX_LV}")
            need_exp = hall_upgrade_exp_cost(cur_lv)
            cur_exp = int(sdata.get("exp", 0))
            if cur_exp < need_exp:
                raise ValueError(f"宗门底蕴不足（升至 Lv.{cur_lv + 1} 需 {need_exp:,}，当前 {cur_exp:,}）")
            sdata["exp"] = cur_exp - need_exp
            halls[hall_id] = cur_lv + 1
            _save_sects_unlocked(db)
        invalidate_lb_cache()
        return True, f"🏛️ 全宗合力修缮「{hspec['name']}」升至 Lv.{cur_lv + 1}，全宗加持大幅提升！", extra

    if act == "sect_learn_tech":
        tech_id = str(body.get("tech_id") or "").strip()
        tspec = SECT_TECH_MAP.get(tech_id)
        if not tspec:
            raise ValueError("未知的宗门秘传心法")
        cur_lv = max(0, int(sec["techs"].get(tech_id, 0)))
        if cur_lv >= SECT_TECH_MAX_LV:
            raise ValueError(f"「{tspec['name']}」已臻大圆满 Lv.{SECT_TECH_MAX_LV}")
        need_c = tech_upgrade_cost(tech_id, cur_lv)
        if sec["contrib"] < need_c:
            raise ValueError(f"宗门贡献不足（研习需 {need_c} 贡献，当前 {sec['contrib']}）")
        sec["contrib"] -= need_c
        sec["techs"][tech_id] = cur_lv + 1
        return True, f"📖 研习「{tspec['name']}」突破至 Lv.{cur_lv + 1}（永久生效，退宗保留）！", extra

    return False, "", extra


# ---------------------------------------------------------------------------
# Global 5-Board Leaderboard (境界 / 战力 / 神兵 / 百艺 / 宗门)
# ---------------------------------------------------------------------------
_LIFE_SKILL_NAMES: dict[str, str] = {
    "mine": "采矿", "wood": "伐木", "herb": "采药", "fish": "垂钓", "treasure": "寻宝",
    "alchemy": "炼丹", "forge": "锻器", "cook": "灵膳", "talisman": "炼金",
}


def build_global_leaderboards(
    self_engine: Any,
    peer_sources: list[tuple[str, Path, Any]],
    realms: list[dict[str, Any]],
    bc_mod: Any,
    dc_mod: Any,
) -> dict[str, Any]:
    now = time.time()
    self_aid = str(self_engine.account_id)
    with _LB_LOCK:
        cached = _LB_CACHE.get("data")
        cached_ts = float(_LB_CACHE.get("ts", 0.0))

    if cached is not None and (now - cached_ts) < _LB_TTL_SEC:
        boards = cached
    else:
        with _SECT_LOCK:
            sects_db = _load_sects_unlocked()["sects"]
        sect_name_by_id = {sid: str(s.get("name") or sid) for sid, s in sects_db.items()}

        # Collect all accounts (self + peers)
        records: dict[str, dict[str, Any]] = {}

        def _extract(aid: str, st: dict, live_eng: Any | None) -> None:
            if not isinstance(st, dict):
                return
            r_stage = max(0, min(len(realms) - 1, int(st.get("realm_stage", 0) or 0)))
            sub_l = max(1, int(st.get("sub_layer", 1) or 1))
            realm_nm = f"{realms[r_stage]['name']}·{bc_mod.layer_cn(sub_l)}层"
            exp_v = int(st.get("exp", 0) or 0)
            if live_eng is not None:
                try:
                    power_v = int(live_eng._stats().get("power", 0))
                except Exception:
                    power_v = int(st.get("last_power", 0) or 0)
            else:
                # Approximate power cleanly from saved stats/gear if offline
                base_hp, base_atk, base_def = bc_mod.base_stats(r_stage, sub_l)
                worn = st.get("worn") or {}
                g_atk = sum(int(it.get("atk", 0) or 0) for it in worn.values() if isinstance(it, dict))
                g_def = sum(int(it.get("def", 0) or 0) for it in worn.values() if isinstance(it, dict))
                g_hp = sum(int(it.get("hp", 0) or 0) for it in worn.values() if isinstance(it, dict))
                f_lv = int((st.get("flying_sword") or {}).get("forge_lv", 0) or 0)
                power_v = max(
                    int(st.get("last_power", 0) or 0),
                    int((base_atk + g_atk + f_lv * 4) * 5 + (base_def + g_def) * 4 + (base_hp + g_hp) * 0.5),
                )

            xx = st.get("xx") if isinstance(st.get("xx"), dict) else {}
            ls = xx.get("life_skills") if isinstance(xx.get("life_skills"), dict) else {}
            life_tot = 0
            best_sk_id, best_sk_lv = "mine", 1
            for sk_id in _LIFE_SKILL_NAMES:
                lv = max(1, int((ls.get(sk_id) or {}).get("lv", 1) or 1))
                life_tot += lv
                if lv > best_sk_lv:
                    best_sk_id, best_sk_lv = sk_id, lv

            sec_id = str((st.get("sect") or {}).get("sect_id") or "")
            sec_nm = sect_name_by_id.get(sec_id, "散修")
            f_lv = int((st.get("flying_sword") or {}).get("forge_lv", 0) or 0)
            records[aid] = {
                "account_id": aid,
                "name": str(st.get("name") or aid),
                "realm_stage": r_stage,
                "sub_layer": sub_l,
                "exp": exp_v,
                "realm_name": realm_nm,
                "power": power_v,
                "forge_lv": f_lv,
                "sect_id": sec_id,
                "sect_name": sec_nm,
                "life_total": life_tot,
                "best_skill": f"{_LIFE_SKILL_NAMES.get(best_sk_id, '百艺')} Lv.{best_sk_lv}",
                "online": live_eng is not None,
            }

        _extract(self_aid, self_engine.state, self_engine)
        for aid, path, live_eng in peer_sources:
            if aid in records:
                continue
            if live_eng is not None:
                _extract(aid, live_eng.state, live_eng)
            elif path is not None and path.exists():
                try:
                    raw = json.loads(path.read_text(encoding="utf-8"))
                    _extract(aid, raw, None)
                except Exception:
                    continue

        jh_bots = _get_jh_bots()
        if jh_bots is not None:
            for row in jh_bots.leaderboard_bot_rows(now):
                bid = str(row.get("account_id") or "")
                if bid and bid not in records:
                    records[bid] = row

        all_rows = list(records.values())
        realm_sorted = sorted(all_rows, key=lambda r: (-r["realm_stage"], -r["sub_layer"], -r["exp"], -r["power"]))
        power_sorted = sorted(all_rows, key=lambda r: (-r["power"], -r["realm_stage"], -r["sub_layer"]))
        life_sorted = sorted(all_rows, key=lambda r: (-r["life_total"], -r["realm_stage"], -r["power"]))

        # Sect leaderboard combining real member powers from scanned accounts
        sect_power_map: dict[str, int] = {}
        sect_cnt_map: dict[str, int] = {}
        for r in all_rows:
            if r["sect_id"]:
                sect_power_map[r["sect_id"]] = sect_power_map.get(r["sect_id"], 0) + r["power"]
                sect_cnt_map[r["sect_id"]] = sect_cnt_map.get(r["sect_id"], 0) + 1

        sect_rows: list[dict[str, Any]] = []
        for sid, s in sects_db.items():
            halls = s.get("halls") or {}
            s_lv = sect_level_from_halls(halls)
            m_cnt = max(len(s.get("members") or {}), sect_cnt_map.get(sid, 0))
            t_pwr = max(
                sum(int(m.get("power", 0)) for m in (s.get("members") or {}).values()),
                sect_power_map.get(sid, 0),
            )
            sect_rows.append({
                "id": sid,
                "name": str(s.get("name") or sid),
                "tag": str(s.get("tag") or "仙宗"),
                "glyph": str(s.get("glyph") or str(s.get("name") or "宗")[:1]),
                "tone": str(s.get("tone") or "jade"),
                "founder_name": str(s.get("founder_name") or "祖师"),
                "level": s_lv,
                "exp": int(s.get("exp", 0)),
                "member_count": m_cnt,
                "total_power": t_pwr,
            })
        sect_rows.sort(key=lambda x: (-x["level"], -x["total_power"], -x["member_count"], x["id"]))

        divine_rows = dc_mod.get_divine_hall_view(30) if dc_mod else []
        if jh_bots is not None:
            divine_rows = jh_bots.seed_divine_hall_defaults(divine_rows)

        boards = {
            "realm": realm_sorted,
            "power": power_sorted,
            "life": life_sorted,
            "sect": sect_rows,
            "divine": divine_rows,
            "updated_at": time.strftime("%H:%M:%S"),
            "total_players": len(all_rows),
        }
        with _LB_LOCK:
            _LB_CACHE["ts"] = now
            _LB_CACHE["data"] = boards

    my_sect_id = str((self_engine.state.get("sect") or {}).get("sect_id") or "")

    def _pack(rows: list[dict], key_field: str, my_val: str) -> dict[str, Any]:
        my_rank = 0
        for idx, r in enumerate(rows, 1):
            if str(r.get(key_field) or "") == my_val and my_val:
                my_rank = idx
                break
        return {
            "rows": [
                {**r, "rank": idx, "is_self": bool(my_val and str(r.get(key_field) or "") == my_val)}
                for idx, r in enumerate(rows[:30], 1)
            ],
            "my_rank": my_rank,
            "total": len(rows),
        }

    return {
        "updated_at": boards["updated_at"],
        "total_players": boards["total_players"],
        "realm": _pack(boards["realm"], "account_id", self_aid),
        "power": _pack(boards["power"], "account_id", self_aid),
        "life": _pack(boards["life"], "account_id", self_aid),
        "sect": _pack(boards["sect"], "id", my_sect_id),
        "divine": {
            "rows": [{**r, "rank": idx} for idx, r in enumerate(boards["divine"][:30], 1)],
            "my_rank": 0,
            "total": len(boards["divine"]),
        },
    }
