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
SECT_SCHOOL_MAX_LV = 10
SECT_SCHOOL_SWITCH_EXP = 500
SECT_MAX_MEMBERS = 60
SECT_VICE_MAX = 2
SECT_ELDER_MAX = 4

REALM_STAGE_NAMES: list[str] = [
    "炼体境", "炼气境", "筑基境", "金丹境", "元婴境",
    "化神境", "炼虚境", "合体境", "大乘境", "渡劫境",
]

SECT_ROLE_WEIGHT: dict[str, int] = {
    "master": 4,
    "vice": 3,
    "elder": 2,
    "member": 1,
}

# 6 大镇宗主修功法（系统宗门各有独门传承，自创宗门创派时任选其一，换宗自动切换生效流派）
SECT_SCHOOLS: list[dict[str, Any]] = [
    {
        "id": "qingyun_sword",
        "name": "青云御剑诀",
        "glyph": "青",
        "tone": "jade",
        "tag": "剑道均衡",
        "base_cost": 80,
        "step_cost": 55,
        "per_lv": {"atk_pct": 3.5, "cult_exp_pct": 2.0},
        "summary": "攻 +3.5%/级 · 修炼 +2.0%/级",
        "desc": "正统剑宗镇派绝学，兼顾凌厉剑威与灵气吐纳，进退自如（仅在主修此功法的宗门生效）。",
    },
    {
        "id": "taixu_star",
        "name": "太虚星陨剑典",
        "glyph": "星",
        "tone": "red",
        "tag": "极诣爆发",
        "base_cost": 80,
        "step_cost": 55,
        "per_lv": {"atk_pct": 4.8, "hp_pct": 1.5},
        "summary": "攻 +4.8%/级 · 血 +1.5%/级",
        "desc": "引九天星河入剑魄，极致强化攻伐爆发，专克妖王与无尽高塔（仅在主修此功法的宗门生效）。",
    },
    {
        "id": "danxia_alchemy",
        "name": "丹霞九转真经",
        "glyph": "丹",
        "tone": "gold",
        "tag": "丹道长生",
        "base_cost": 80,
        "step_cost": 55,
        "per_lv": {"cult_exp_pct": 3.2, "life_speed_pct": 3.5, "alch_rate_pct": 1.5, "alch_double_pct": 1.2},
        "summary": "修炼 +3.2%/级 · 百艺 +3.5%/级 · 炼丹成率 +1.5%/双出 +1.2%/级",
        "desc": "以百草丹火温养气海，加快修为与采炼效率，并独享炼丹成丹率与一炉双丹加成（仅在主修此功法的宗门生效）。",
    },
    {
        "id": "tiangong_forge",
        "name": "天工玄火铸典",
        "glyph": "铸",
        "tone": "gold",
        "tag": "器道神匠",
        "base_cost": 80,
        "step_cost": 55,
        "per_lv": {"life_speed_pct": 4.8, "atk_pct": 2.0},
        "summary": "百艺 +4.8%/级 · 攻 +2.0%/级",
        "desc": "融玄火百炼之法于剑锋，极致提速洞府采掘锻器并增幅剑威（仅在主修此功法的宗门生效）。",
    },
    {
        "id": "hanyuan_guard",
        "name": "寒渊玄冰护道诀",
        "glyph": "寒",
        "tone": "ink",
        "tag": "铁壁御守",
        "base_cost": 80,
        "step_cost": 55,
        "per_lv": {"hp_pct": 4.5, "def_pct": 4.5, "dr_pct": 1.2},
        "summary": "血 +4.5%/级 · 防 +4.5%/级 · 减伤 +1.2%/级",
        "desc": "玄冰真气护体凝罡，极大提升气血上限、护体防御与全局承伤减免，稳扛群妖与秘境（仅在主修此功法的宗门生效）。",
    },
    {
        "id": "xiaoyao_idle",
        "name": "逍遥太初养生诀",
        "glyph": "遥",
        "tone": "jade",
        "tag": "挂机通修",
        "base_cost": 80,
        "step_cost": 55,
        "per_lv": {"cult_exp_pct": 3.5, "life_speed_pct": 2.5, "hp_pct": 1.5},
        "summary": "修炼 +3.5%/级 · 百艺 +2.5%/级 · 血 +1.5%/级",
        "desc": "不拘一格的散仙养生大道，修为、百艺与气血全面成长（仅在主修此功法的宗门生效）。",
    },
]
SECT_SCHOOL_MAP: dict[str, dict[str, Any]] = {s["id"]: s for s in SECT_SCHOOLS}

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
    # (min_sect_contrib, title_cn, salary_gold, salary_contrib)
    (0,    "外门弟子", 240,  25),
    (200,  "内门弟子", 420,  40),
    (800,  "真传弟子", 680,  60),
    (2500, "核心弟子", 920,  75),
    (8000, "荣誉供奉", 1250, 95),
]

DEFAULT_SECTS: list[dict[str, Any]] = [
    {
        "id": "sect_qingyun",
        "name": "青云剑宗",
        "tag": "剑道正统",
        "glyph": "青",
        "tone": "jade",
        "school_id": "qingyun_sword",
        "motto": "青云直上九万里，一剑斩尽山海妖",
        "founder_id": "npc_qingyun",
        "founder_name": "青云剑尊",
        "is_preset": True,
        "min_realm_stage": 0,
        "min_power": 0,
        "require_approval": False,
        "exp": 420,
        "halls": {"spirit_hall": 2, "sword_hall": 2, "craft_hall": 1, "vault_hall": 1},
        "members": {},
        "applications": {},
        "kicked_ids": [],
    },
    {
        "id": "sect_taixu",
        "name": "太虚星宫",
        "tag": "星辰剑意",
        "glyph": "虚",
        "tone": "red",
        "school_id": "taixu_star",
        "motto": "引星河入剑魄，观太虚悟大道",
        "founder_id": "npc_taixu",
        "founder_name": "星渊宫主",
        "is_preset": True,
        "min_realm_stage": 0,
        "min_power": 0,
        "require_approval": False,
        "exp": 380,
        "halls": {"spirit_hall": 1, "sword_hall": 2, "craft_hall": 1, "vault_hall": 2},
        "members": {},
        "applications": {},
        "kicked_ids": [],
    },
    {
        "id": "sect_danxia",
        "name": "丹霞药谷",
        "tag": "百草丹道",
        "glyph": "丹",
        "tone": "gold",
        "school_id": "danxia_alchemy",
        "motto": "采尽灵山九叶草，炼就金液长生丹",
        "founder_id": "npc_danxia",
        "founder_name": "丹霞药圣",
        "is_preset": True,
        "min_realm_stage": 0,
        "min_power": 0,
        "require_approval": False,
        "exp": 360,
        "halls": {"spirit_hall": 2, "sword_hall": 1, "craft_hall": 2, "vault_hall": 1},
        "members": {},
        "applications": {},
        "kicked_ids": [],
    },
    {
        "id": "sect_tiangong",
        "name": "天工铸剑阁",
        "tag": "神兵器宗",
        "glyph": "铸",
        "tone": "gold",
        "school_id": "tiangong_forge",
        "motto": "千锤百炼出天地，法号铭刻神兵榜",
        "founder_id": "npc_tiangong",
        "founder_name": "玄火大匠",
        "is_preset": True,
        "min_realm_stage": 0,
        "min_power": 0,
        "require_approval": False,
        "exp": 340,
        "halls": {"spirit_hall": 1, "sword_hall": 1, "craft_hall": 2, "vault_hall": 2},
        "members": {},
        "applications": {},
        "kicked_ids": [],
    },
    {
        "id": "sect_hanyuan",
        "name": "寒渊剑派",
        "tag": "玄冰守心",
        "glyph": "寒",
        "tone": "ink",
        "school_id": "hanyuan_guard",
        "motto": "静水寒潭藏剑骨，万劫不破护道心",
        "founder_id": "npc_hanyuan",
        "founder_name": "寒渊真人",
        "is_preset": True,
        "min_realm_stage": 0,
        "min_power": 0,
        "require_approval": False,
        "exp": 310,
        "halls": {"spirit_hall": 2, "sword_hall": 2, "craft_hall": 1, "vault_hall": 1},
        "members": {},
        "applications": {},
        "kicked_ids": [],
    },
    {
        "id": "sect_xiaoyao",
        "name": "逍遥散仙盟",
        "tag": "佛系慢修",
        "glyph": "遥",
        "tone": "jade",
        "school_id": "xiaoyao_idle",
        "motto": "无打卡无内卷，挂机垂钓自成仙",
        "founder_id": "npc_xiaoyao",
        "founder_name": "墨鱼散仙",
        "is_preset": True,
        "min_realm_stage": 0,
        "min_power": 0,
        "require_approval": False,
        "exp": 320,
        "halls": {"spirit_hall": 2, "sword_hall": 1, "craft_hall": 2, "vault_hall": 1},
        "members": {},
        "applications": {},
        "kicked_ids": [],
    },
]
_PRESET_SCHOOL_BY_ID: dict[str, str] = {s["id"]: s["school_id"] for s in DEFAULT_SECTS}


def _normalize_sect_record(sdata: dict[str, Any]) -> dict[str, Any]:
    sid = str(sdata.get("id") or "")
    sdata.setdefault("halls", {"spirit_hall": 1, "sword_hall": 1, "craft_hall": 1, "vault_hall": 1})
    if not isinstance(sdata.get("members"), dict):
        sdata["members"] = {}
    if not isinstance(sdata.get("applications"), dict):
        sdata["applications"] = {}
    if not isinstance(sdata.get("kicked_ids"), list):
        sdata["kicked_ids"] = []
    sdata.setdefault("exp", 0)
    sc_id = str(sdata.get("school_id") or "")
    if sc_id not in SECT_SCHOOL_MAP:
        sc_id = _PRESET_SCHOOL_BY_ID.get(sid, "qingyun_sword")
    sdata["school_id"] = sc_id
    sdata["min_realm_stage"] = max(0, min(len(REALM_STAGE_NAMES) - 1, int(sdata.get("min_realm_stage", 0) or 0)))
    sdata["min_power"] = max(0, int(sdata.get("min_power", 0) or 0))
    sdata["require_approval"] = bool(sdata.get("require_approval", False))
    return sdata


def _default_sects_db() -> dict[str, Any]:
    return {
        "sects": {
            s["id"]: {
                **s,
                "halls": dict(s["halls"]),
                "members": dict(s["members"]),
                "applications": {},
                "kicked_ids": [],
            }
            for s in DEFAULT_SECTS
        },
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
                        merged[sid] = _normalize_sect_record(sdata)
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
    # sw219: 宗门征集令 3 日护肝池（每日恢复 5 次，上限囤积 15 次，防止垃圾材 1 小时刷满全宗）
    now_ts = time.time()
    last_cc_ts = float(sec.get("collect_charge_ts", 0.0) or 0.0)
    if last_cc_ts <= 0.0:
        sec["collect_charges"] = int(sec.get("collect_charges", 10) or 10)
        sec["collect_charge_ts"] = now_ts
    else:
        add_days = int((now_ts - last_cc_ts) // 86400.0)
        if add_days > 0:
            sec["collect_charges"] = min(15, max(0, int(sec.get("collect_charges", 0) or 0)) + add_days * 5)
            sec["collect_charge_ts"] = last_cc_ts + add_days * 86400.0
    sec["collect_charges"] = max(0, min(15, int(sec.get("collect_charges", 10) or 0)))
    if not isinstance(sec.get("collect_order"), dict):
        sec["collect_order"] = {}
    techs = sec.get("techs")
    if not isinstance(techs, dict):
        techs = {}
        sec["techs"] = techs
    for t in SECT_TECH_SPECS:
        techs[t["id"]] = max(0, min(SECT_TECH_MAX_LV, int(techs.get(t["id"], 0) or 0)))
    school_techs = sec.get("school_techs")
    if not isinstance(school_techs, dict):
        school_techs = {}
        sec["school_techs"] = school_techs
    for sc in SECT_SCHOOLS:
        school_techs[sc["id"]] = max(0, min(SECT_SCHOOL_MAX_LV, int(school_techs.get(sc["id"], 0) or 0)))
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
        "charges_left": int(sec.get("collect_charges", 0)),
        "charges_max": 15,
    }


def hall_upgrade_exp_cost(cur_lv: int) -> int:
    lv = max(1, int(cur_lv))
    return int(round(300 * (1.55 ** (lv - 1))))


def tech_upgrade_cost(tech_id: str, cur_lv: int) -> int:
    spec = SECT_TECH_MAP.get(tech_id) or SECT_TECH_SPECS[0]
    return int(spec["base_cost"]) + max(0, int(cur_lv)) * int(spec["step_cost"])


def school_upgrade_cost(school_id: str, cur_lv: int) -> int:
    spec = SECT_SCHOOL_MAP.get(school_id) or SECT_SCHOOLS[0]
    return int(spec["base_cost"]) + max(0, int(cur_lv)) * int(spec["step_cost"])


def _school_bonus_text(spec: dict[str, Any], lv: int) -> str:
    lv_i = max(0, int(lv))
    if lv_i <= 0:
        return "尚未研习（" + str(spec.get("summary") or "") + "）"
    lbl_map = {
        "atk_pct": "攻",
        "hp_pct": "血",
        "def_pct": "防",
        "cult_exp_pct": "修炼",
        "life_speed_pct": "百艺",
    }
    parts = []
    for k, v in (spec.get("per_lv") or {}).items():
        val = round(float(v) * lv_i, 1)
        if val > 0:
            parts.append(f"{lbl_map.get(k, k)} +{val}%")
    return " · ".join(parts) if parts else str(spec.get("summary") or "")


def _resolve_member_role(sdata: dict, account_id: str) -> str:
    aid = str(account_id)
    if str(sdata.get("founder_id") or "") == aid:
        return "master"
    rec = (sdata.get("members") or {}).get(aid) or {}
    r = str(rec.get("role") or "member")
    return r if r in ("vice", "elder", "member") else "member"


def sect_level_from_halls(halls: dict[str, int]) -> int:
    tot = sum(max(1, int(halls.get(h["id"], 1))) for h in SECT_HALL_SPECS)
    return max(1, 1 + (tot - 4) // 2)


def player_sect_rank(total_contrib: int, role: str = "member", is_founder: bool = False) -> tuple[str, int, int]:
    title, s_gold, s_contrib = SECT_RANK_TITLES[0][1], SECT_RANK_TITLES[0][2], SECT_RANK_TITLES[0][3]
    for req_c, t_nm, sg, sc in SECT_RANK_TITLES:
        if total_contrib >= req_c:
            title, s_gold, s_contrib = t_nm, sg, sc
    eff_role = "master" if is_founder else str(role or "member")
    if eff_role == "master":
        return "宗主", max(s_gold, 1300), max(s_contrib, 105)
    if eff_role == "vice":
        return "副宗主", max(s_gold, 1050), max(s_contrib, 88)
    if eff_role == "elder":
        return "护法长老", max(s_gold, 820), max(s_contrib, 72)
    return title, s_gold, s_contrib


def get_sect_bonuses(st: dict) -> dict[str, float]:
    """Compute real passive bonuses from current Sect Halls + active Sect School + permanent personal Sect Techniques."""
    sec = ensure_player_sect(st)
    techs = sec["techs"]
    atk_pct = techs.get("tech_atk", 0) * 2.0
    hp_pct = techs.get("tech_def", 0) * 2.5
    def_pct = techs.get("tech_def", 0) * 2.5
    cult_exp_pct = techs.get("tech_cult", 0) * 2.0
    life_speed_pct = techs.get("tech_life", 0) * 2.5
    dr_pct = 0.0
    alch_rate_pct = 0.0
    alch_double_pct = 0.0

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

            # 仅激活当前所在宗门的「镇宗主修功法」（换宗自动切换，杜绝全宗叠加白嫖）
            sc_id = str(sdata.get("school_id") or "")
            sc_spec = SECT_SCHOOL_MAP.get(sc_id)
            if sc_spec:
                sc_lv = max(0, min(SECT_SCHOOL_MAX_LV, int((sec.get("school_techs") or {}).get(sc_id, 0) or 0)))
                if sc_lv > 0:
                    plv = sc_spec.get("per_lv") or {}
                    atk_pct += float(plv.get("atk_pct", 0.0)) * sc_lv
                    hp_pct += float(plv.get("hp_pct", 0.0)) * sc_lv
                    def_pct += float(plv.get("def_pct", 0.0)) * sc_lv
                    cult_exp_pct += float(plv.get("cult_exp_pct", 0.0)) * sc_lv
                    life_speed_pct += float(plv.get("life_speed_pct", 0.0)) * sc_lv
                    dr_pct += float(plv.get("dr_pct", 0.0)) * sc_lv
                    alch_rate_pct += float(plv.get("alch_rate_pct", 0.0)) * sc_lv
                    alch_double_pct += float(plv.get("alch_double_pct", 0.0)) * sc_lv

    return {
        "atk_pct": round(atk_pct, 2),
        "hp_pct": round(hp_pct, 2),
        "def_pct": round(def_pct, 2),
        "cult_exp_pct": round(cult_exp_pct, 2),
        "life_speed_pct": round(life_speed_pct, 2),
        "dr_pct": round(dr_pct, 2),
        "alch_rate_pct": round(alch_rate_pct, 2),
        "alch_double_pct": round(alch_double_pct, 2),
    }


SECT_WEEKLY_BOSSES: list[dict[str, Any]] = [
    {"id": "wb_star_devourer", "name": "噬星魔尊", "title": "秘境裂隙 · 太古魔首", "element": "fire"},
    {"id": "wb_blood_emperor", "name": "血煞古皇", "title": "秘境裂隙 · 血渊妖帝", "element": "metal"},
    {"id": "wb_frost_dragon",  "name": "玄冰劫龙", "title": "秘境裂隙 · 寒渊真龙", "element": "water"},
    {"id": "wb_eclipse_sovereign", "name": "蚀日妖帝", "title": "秘境裂隙 · 焚世大妖", "element": "earth"},
]
SECT_WEEKLY_MILESTONES: tuple[dict[str, Any], ...] = (
    {"pct": 25,  "gold": 1200, "contrib": 80,  "xianyu": 10, "item_id": "tal_appraise",     "item_qty": 2},
    {"pct": 50,  "gold": 2400, "contrib": 140, "xianyu": 15, "item_id": "tal_protect",      "item_qty": 2},
    {"pct": 75,  "gold": 3800, "contrib": 200, "xianyu": 25, "item_id": "tal_lucky",        "item_qty": 2},
    {"pct": 100, "gold": 6500, "contrib": 320, "xianyu": 40, "item_id": "tal_furnace_guard","item_qty": 1},
)


def _current_iso_week() -> str:
    return time.strftime("%Y-W%W")


def _ensure_weekly_boss_unlocked(sdata: dict[str, Any]) -> dict[str, Any]:
    wk = _current_iso_week()
    wb = sdata.get("weekly_boss")
    sect_lv = sect_level_from_halls(sdata.get("halls") or {})
    if not isinstance(wb, dict) or str(wb.get("week") or "") != wk:
        wk_num = int(time.strftime("%W")) % len(SECT_WEEKLY_BOSSES)
        spec = SECT_WEEKLY_BOSSES[wk_num]
        max_hp = max(300_000, 500_000 * max(1, sect_lv))
        wb = {
            "week": wk,
            "boss_id": spec["id"],
            "name": spec["name"],
            "title": spec["title"],
            "element": spec["element"],
            "max_hp": max_hp,
            "hp": max_hp,
            "damage_by_aid": {},
            "claimed_milestones": {},
        }
        sdata["weekly_boss"] = wb
    wb.setdefault("damage_by_aid", {})
    wb.setdefault("claimed_milestones", {})
    return wb


def _sync_weekly_boss_charges(sec: dict[str, Any], today: str) -> int:
    """3-day rolling pool for Sect Weekly Boss attacks (+2/day, cap 6)."""
    pool_max = 6
    if "wb_charges" not in sec:
        sec["wb_charges"] = 2
        sec["wb_day"] = today
    prev = str(sec.get("wb_day") or "")
    if prev != today:
        days = 1
        if prev:
            try:
                t_prev = time.mktime(time.strptime(prev, "%Y-%m-%d"))
                t_now = time.mktime(time.strptime(today, "%Y-%m-%d"))
                days = max(1, min(3, int(round((t_now - t_prev) / 86400.0))))
            except Exception:
                days = 1
        sec["wb_charges"] = min(pool_max, max(0, int(sec.get("wb_charges", 0))) + 2 * days)
        sec["wb_day"] = today
    sec["wb_charges"] = max(0, min(pool_max, int(sec.get("wb_charges", 2))))
    return sec["wb_charges"]


def _build_weekly_boss_view(sdata: dict[str, Any], sec: dict[str, Any], aid: str, today: str) -> dict[str, Any]:
    wb = _ensure_weekly_boss_unlocked(sdata)
    chg = _sync_weekly_boss_charges(sec, today)
    max_hp = max(1, int(wb.get("max_hp", 500_000)))
    cur_hp = max(0, int(wb.get("hp", max_hp)))
    depleted_pct = round(((max_hp - cur_hp) / float(max_hp)) * 100.0, 1)
    dmg_map = wb.get("damage_by_aid") or {}
    my_dmg = int(dmg_map.get(aid, 0) or 0)
    claimed_my = set(int(x) for x in ((wb.get("claimed_milestones") or {}).get(aid) or []))
    mem_names = {mid: str((m or {}).get("name") or mid) for mid, m in (sdata.get("members") or {}).items()}
    top_dmg = sorted(
        [{"account_id": k, "name": mem_names.get(k, k), "damage": int(v)} for k, v in dmg_map.items() if int(v) > 0],
        key=lambda x: -x["damage"],
    )[:10]
    milestones = [
        {
            **m,
            "reached": depleted_pct >= int(m["pct"]),
            "claimed": int(m["pct"]) in claimed_my,
            "can_claim": depleted_pct >= int(m["pct"]) and (int(m["pct"]) not in claimed_my) and my_dmg > 0,
        }
        for m in SECT_WEEKLY_MILESTONES
    ]
    return {
        "week": wb["week"],
        "boss_id": wb["boss_id"],
        "name": wb["name"],
        "title": wb["title"],
        "element": wb["element"],
        "hp": cur_hp,
        "max_hp": max_hp,
        "depleted_pct": depleted_pct,
        "defeated": cur_hp <= 0,
        "my_damage": my_dmg,
        "charges_left": chg,
        "charges_max": 6,
        "milestones": milestones,
        "top_damage": top_dmg,
    }


def _pending_salary_days(sec: dict[str, Any], today: str) -> int:
    prev = str(sec.get("salary_day") or "")
    if prev == today:
        return 0
    if not prev:
        return 1
    try:
        t_prev = time.mktime(time.strptime(prev, "%Y-%m-%d"))
        t_now = time.mktime(time.strptime(today, "%Y-%m-%d"))
        return max(1, min(3, int(round((t_now - t_prev) / 86400.0))))
    except Exception:
        return 1


def _sync_member_record(
    sdata: dict,
    account_id: str,
    st: dict,
    power: int,
    realm_name: str,
    total_contrib: int,
    force_role: str | None = None,
) -> None:
    members = sdata.setdefault("members", {})
    aid = str(account_id)
    prev = members.get(aid) or {}
    role = force_role if force_role in ("master", "vice", "elder", "member") else _resolve_member_role(sdata, aid)
    if str(sdata.get("founder_id") or "") == aid:
        role = "master"
        sdata["founder_name"] = str(st.get("name") or aid)
    rank_title, _, _ = player_sect_rank(total_contrib, role=role, is_founder=(role == "master"))
    members[aid] = {
        "account_id": aid,
        "name": str(st.get("name") or aid),
        "realm_name": realm_name,
        "realm_stage": int(st.get("realm_stage", 0)),
        "sub_layer": int(st.get("sub_layer", 1)),
        "power": int(power),
        "total_contrib": int(total_contrib),
        "role": role,
        "rank": rank_title,
        "joined_ts": prev.get("joined_ts") or round(time.time(), 1),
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

    aid = str(account_id)
    my_realm_stage = max(0, int(st.get("realm_stage", 0) or 0))
    db_dirty = False

    with _SECT_LOCK:
        db = _load_sects_unlocked()
        sid = sec["sect_id"]
        cur_sect = db["sects"].get(sid) if sid else None

        # 离线被逐出检测：若曾被本宗逐出且已不在名册中，自动重置为散修并清零本宗贡献
        if cur_sect is not None and aid in (cur_sect.get("kicked_ids") or []) and aid not in (cur_sect.get("members") or {}):
            sec["sect_id"] = ""
            sec["contrib"] = 0
            sec["total_contrib"] = 0
            cur_sect["kicked_ids"] = [x for x in cur_sect.get("kicked_ids", []) if str(x) != aid]
            sid = ""
            cur_sect = None
            db_dirty = True

        if sid and not cur_sect:
            sec["sect_id"] = ""
            sec["contrib"] = 0
            sec["total_contrib"] = 0
            sid = ""

        # 离线审批通过检测：若当前为散修，但在某宗门名册中已被宗主/副宗主接纳，自动归位
        if not sid:
            for cand_id, cand in db["sects"].items():
                if aid in (cand.get("members") or {}):
                    sec["sect_id"] = cand_id
                    sec["contrib"] = 0
                    sec["total_contrib"] = 0
                    sid = cand_id
                    cur_sect = cand
                    break

        if cur_sect is not None:
            _sync_member_record(cur_sect, aid, st, power, realm_name, sec["total_contrib"])

        if db_dirty:
            _save_sects_unlocked(db)

        all_sects_view: list[dict[str, Any]] = []
        for s_id, s in db["sects"].items():
            halls = s.get("halls") or {}
            m_dict = s.get("members") or {}
            mem_list = list(m_dict.values())
            tot_pwr = sum(int(m.get("power", 0)) for m in mem_list)
            s_lv = sect_level_from_halls(halls)
            sc_id = str(s.get("school_id") or "qingyun_sword")
            sc_spec = SECT_SCHOOL_MAP.get(sc_id) or SECT_SCHOOLS[0]
            min_rs = max(0, min(len(REALM_STAGE_NAMES) - 1, int(s.get("min_realm_stage", 0) or 0)))
            min_pw = max(0, int(s.get("min_power", 0) or 0))
            req_app = bool(s.get("require_approval", False))
            my_applied = aid in (s.get("applications") or {})
            req_fail = ""
            if my_realm_stage < min_rs:
                req_fail = f"需达到 {REALM_STAGE_NAMES[min_rs]}"
            elif int(power) < min_pw:
                req_fail = f"需战力 ≥ {min_pw:,}"
            halls_summary = [
                {
                    "id": h["id"],
                    "name": h["name"],
                    "lv": max(1, min(SECT_HALL_MAX_LV, int(halls.get(h["id"], 1)))),
                    "bonus_pct": round(max(1, int(halls.get(h["id"], 1))) * float(h["per_lv_pct"]), 1),
                }
                for h in SECT_HALL_SPECS
            ]
            all_sects_view.append({
                "id": s_id,
                "name": str(s.get("name") or s_id),
                "tag": str(s.get("tag") or "修仙宗门"),
                "glyph": str(s.get("glyph") or str(s.get("name") or "宗")[:1]),
                "tone": str(s.get("tone") or "jade"),
                "motto": str(s.get("motto") or ""),
                "founder_name": str(s.get("founder_name") or "创派祖师"),
                "is_preset": bool(s.get("is_preset", False)),
                "level": s_lv,
                "exp": int(s.get("exp", 0)),
                "member_count": len(mem_list),
                "max_members": SECT_MAX_MEMBERS,
                "total_power": tot_pwr,
                "is_mine": s_id == sid,
                "school_id": sc_spec["id"],
                "school": {
                    "id": sc_spec["id"],
                    "name": sc_spec["name"],
                    "glyph": sc_spec["glyph"],
                    "tone": sc_spec["tone"],
                    "tag": sc_spec["tag"],
                    "summary": sc_spec["summary"],
                    "desc": sc_spec["desc"],
                },
                "halls_summary": halls_summary,
                "min_realm_stage": min_rs,
                "min_realm_name": "不限境界" if min_rs <= 0 else REALM_STAGE_NAMES[min_rs],
                "min_power": min_pw,
                "require_approval": req_app,
                "my_applied": my_applied,
                "meets_req": not bool(req_fail),
                "req_fail_reason": req_fail,
            })
        all_sects_view.sort(key=lambda x: (-x["level"], -x["total_power"], -x["member_count"], x["id"]))

        my_sect_view = None
        if cur_sect is not None:
            halls = cur_sect.get("halls") or {}
            my_role = _resolve_member_role(cur_sect, aid)
            is_founder = my_role == "master"
            can_manage = my_role in ("master", "vice")
            rank_title, sal_gold, sal_contrib = player_sect_rank(sec["total_contrib"], role=my_role, is_founder=is_founder)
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
            mem_raw = []
            for m in (cur_sect.get("members") or {}).values():
                m_aid = str(m.get("account_id") or "")
                m_role = _resolve_member_role(cur_sect, m_aid)
                mem_raw.append({
                    **m,
                    "role": m_role,
                    "is_self": m_aid == aid,
                })
            mem_sorted = sorted(
                mem_raw,
                key=lambda m: (-SECT_ROLE_WEIGHT.get(m.get("role", "member"), 1), -int(m.get("total_contrib", 0)), -int(m.get("power", 0))),
            )
            apps_sorted = sorted(
                (cur_sect.get("applications") or {}).values(),
                key=lambda a: -float(a.get("applied_ts", 0)),
            ) if can_manage else []
            sc_id = str(cur_sect.get("school_id") or "qingyun_sword")
            sc_spec = SECT_SCHOOL_MAP.get(sc_id) or SECT_SCHOOLS[0]
            sc_lv = max(0, min(SECT_SCHOOL_MAX_LV, int((sec.get("school_techs") or {}).get(sc_id, 0) or 0)))
            sc_cost = school_upgrade_cost(sc_id, sc_lv) if sc_lv < SECT_SCHOOL_MAX_LV else 0
            min_rs = max(0, min(len(REALM_STAGE_NAMES) - 1, int(cur_sect.get("min_realm_stage", 0) or 0)))
            my_sect_view = {
                "id": cur_sect["id"],
                "name": str(cur_sect["name"]),
                "tag": str(cur_sect.get("tag") or "仙门"),
                "glyph": str(cur_sect.get("glyph") or str(cur_sect["name"])[:1]),
                "tone": str(cur_sect.get("tone") or "jade"),
                "motto": str(cur_sect.get("motto") or ""),
                "founder_id": str(cur_sect.get("founder_id") or ""),
                "founder_name": str(cur_sect.get("founder_name") or "祖师"),
                "is_preset": bool(cur_sect.get("is_preset", False)),
                "is_founder": is_founder,
                "is_master": is_founder,
                "my_role": my_role,
                "can_manage": can_manage,
                "level": sect_level_from_halls(halls),
                "exp": int(cur_sect.get("exp", 0)),
                "member_count": len(mem_sorted),
                "max_members": SECT_MAX_MEMBERS,
                "my_rank": rank_title,
                "salary_gold": sal_gold,
                "salary_contrib": sal_contrib,
                "salary_pending_days": _pending_salary_days(sec, today),
                "salary_claimed": sec["salary_day"] == today,
                "weekly_boss": _build_weekly_boss_view(cur_sect, sec, aid, today),
                "min_realm_stage": min_rs,
                "min_realm_name": "不限境界" if min_rs <= 0 else REALM_STAGE_NAMES[min_rs],
                "min_power": max(0, int(cur_sect.get("min_power", 0) or 0)),
                "require_approval": bool(cur_sect.get("require_approval", False)),
                "school_switch_exp": SECT_SCHOOL_SWITCH_EXP,
                "school": {
                    "id": sc_spec["id"],
                    "name": sc_spec["name"],
                    "glyph": sc_spec["glyph"],
                    "tone": sc_spec["tone"],
                    "tag": sc_spec["tag"],
                    "summary": sc_spec["summary"],
                    "desc": sc_spec["desc"],
                    "lv": sc_lv,
                    "max_lv": SECT_SCHOOL_MAX_LV,
                    "active_bonus_text": _school_bonus_text(sc_spec, sc_lv),
                    "cost_contrib": sc_cost,
                    "can_learn": sc_lv < SECT_SCHOOL_MAX_LV and sec["contrib"] >= sc_cost,
                },
                "applications": apps_sorted[:20],
                "halls": halls_view,
                "members": mem_sorted[:30],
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
        "schools_catalog": [
            {
                "id": sc["id"],
                "name": sc["name"],
                "glyph": sc["glyph"],
                "tone": sc["tone"],
                "tag": sc["tag"],
                "summary": sc["summary"],
                "desc": sc["desc"],
                "learned_lv": max(0, int((sec.get("school_techs") or {}).get(sc["id"], 0) or 0)),
            }
            for sc in SECT_SCHOOLS
        ],
        "realm_options": [{"stage": i, "name": ("不限境界" if i == 0 else nm)} for i, nm in enumerate(REALM_STAGE_NAMES)],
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

    aid = str(account_id)
    my_realm_stage = max(0, int(st.get("realm_stage", 0) or 0))

    def _leave_old_sect_unlocked(db: dict[str, Any], old_sid: str) -> str:
        if not old_sid or old_sid not in db["sects"]:
            return ""
        old_s = db["sects"][old_sid]
        old_name = str(old_s.get("name") or "原宗门")
        old_members = old_s.get("members") or {}
        is_m = str(old_s.get("founder_id") or "") == aid
        other_cnt = sum(1 for k in old_members.keys() if str(k) != aid)
        if is_m and not old_s.get("is_preset") and other_cnt > 0:
            raise ValueError(f"你身为「{old_name}」宗主且门下尚有 {other_cnt} 名同门，请先在同门录中【禅让宗主】后再退宗/改投他门！")
        old_members.pop(aid, None)
        if is_m and not old_s.get("is_preset"):
            if len(old_members) == 0:
                db["sects"].pop(old_sid, None)
            else:
                old_s["founder_id"] = ""
        elif is_m:
            old_s["founder_id"] = ""
        return old_name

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
            min_rs = max(0, int(target.get("min_realm_stage", 0) or 0))
            min_pw = max(0, int(target.get("min_power", 0) or 0))
            if my_realm_stage < min_rs:
                req_nm = REALM_STAGE_NAMES[min(len(REALM_STAGE_NAMES) - 1, min_rs)]
                raise ValueError(f"未达「{target['name']}」入宗门槛：境界须达 {req_nm}")
            if int(power) < min_pw:
                raise ValueError(f"未达「{target['name']}」入宗门槛：战力须达 {min_pw:,}")

            if bool(target.get("require_approval", False)):
                if sec["sect_id"]:
                    raise ValueError("「" + str(target["name"]) + "」需宗主审批入宗，请先退出现有宗门后再递交拜山帖")
                apps = target.setdefault("applications", {})
                apps[aid] = {
                    "account_id": aid,
                    "name": str(st.get("name") or aid),
                    "realm_name": realm_name,
                    "realm_stage": my_realm_stage,
                    "power": int(power),
                    "applied_ts": round(time.time(), 1),
                }
                _save_sects_unlocked(db)
                return True, f"📜 已向「{target['name']}」递交拜山帖，请静候宗主/副宗主审批！", extra

            old_nm = ""
            if sec["sect_id"] and sec["sect_id"] in db["sects"]:
                old_nm = _leave_old_sect_unlocked(db, sec["sect_id"])
            # 切换宗门：本宗贡献与职务清零（避免带着旧宗门贡献跑去新宗门秒变太上长老！）
            sec["sect_id"] = target_id
            sec["contrib"] = 0
            sec["total_contrib"] = 0
            target.get("applications", {}).pop(aid, None)
            if aid in (target.get("kicked_ids") or []):
                target["kicked_ids"] = [x for x in target["kicked_ids"] if str(x) != aid]
            # 清除发往其他宗门的残留申请
            for other in db["sects"].values():
                if isinstance(other.get("applications"), dict):
                    other["applications"].pop(aid, None)
            _sync_member_record(target, aid, st, power, realm_name, 0, force_role="member")
            _save_sects_unlocked(db)
            s_name = str(target["name"])
            sc_spec = SECT_SCHOOL_MAP.get(str(target.get("school_id") or "")) or SECT_SCHOOLS[0]
        invalidate_lb_cache()
        switch_note = f"（已辞别「{old_nm}」，本宗贡献与职务从外门弟子重新起算）" if old_nm else ""
        return True, f"🏛️ 拜入「{s_name}」成功！已切入本宗镇宗主修【{sc_spec['name']}】{switch_note}！", extra

    if act == "sect_cancel_apply":
        target_id = str(body.get("sect_id") or "").strip()
        with _SECT_LOCK:
            db = _load_sects_unlocked()
            target = db["sects"].get(target_id)
            if not target or aid not in (target.get("applications") or {}):
                return True, "当前无发往该宗门的待审拜山帖", extra
            target["applications"].pop(aid, None)
            _save_sects_unlocked(db)
            s_name = str(target["name"])
        return True, f"已撤回发往「{s_name}」的拜山帖", extra

    if act == "sect_create":
        raw_name = str(body.get("name") or "").strip()
        raw_motto = str(body.get("motto") or "").strip() or "剑心通明，共证长生大道"
        school_id = str(body.get("school_id") or "qingyun_sword").strip()
        if school_id not in SECT_SCHOOL_MAP:
            school_id = "qingyun_sword"
        sc_spec = SECT_SCHOOL_MAP[school_id]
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
                _leave_old_sect_unlocked(db, sec["sect_id"])
            st["gold"] = int(st.get("gold", 0)) - SECT_CREATE_GOLD_COST
            new_id = f"sect_p_{secrets.token_hex(4)}"
            new_sect = {
                "id": new_id,
                "name": raw_name,
                "tag": sc_spec["tag"],
                "glyph": raw_name[:1],
                "tone": sc_spec["tone"],
                "school_id": school_id,
                "motto": raw_motto[:32],
                "founder_id": aid,
                "founder_name": str(st.get("name") or aid),
                "is_preset": False,
                "min_realm_stage": 0,
                "min_power": 0,
                "require_approval": False,
                "exp": 200,
                "halls": {"spirit_hall": 1, "sword_hall": 1, "craft_hall": 1, "vault_hall": 1},
                "members": {},
                "applications": {},
                "kicked_ids": [],
            }
            for other in db["sects"].values():
                if isinstance(other.get("applications"), dict):
                    other["applications"].pop(aid, None)
            sec["sect_id"] = new_id
            sec["contrib"] = 120
            sec["total_contrib"] = 120
            _sync_member_record(new_sect, aid, st, power, realm_name, 120, force_role="master")
            db["sects"][new_id] = new_sect
            _save_sects_unlocked(db)
        invalidate_lb_cache()
        return True, f"🏯 开宗立派成功！「{raw_name}」已定镇宗主修【{sc_spec['name']}】，你尊为开派宗主（赠本宗贡献+120）！", extra

    if act == "sect_leave":
        sid = sec["sect_id"]
        if not sid:
            raise ValueError("当前尚未加入任何宗门")
        with _SECT_LOCK:
            db = _load_sects_unlocked()
            sdata = db["sects"].get(sid)
            s_name = str(sdata["name"]) if sdata else "原宗门"
            dissolved = False
            if sdata:
                members = sdata.get("members") or {}
                is_m = str(sdata.get("founder_id") or "") == aid
                other_cnt = sum(1 for k in members.keys() if str(k) != aid)
                if is_m and not sdata.get("is_preset") and other_cnt > 0:
                    raise ValueError(f"你身为「{s_name}」宗主且门下尚有 {other_cnt} 名同门，请先【禅让宗主】给他人后再退宗归隐！")
                members.pop(aid, None)
                if is_m and not sdata.get("is_preset") and len(members) == 0:
                    db["sects"].pop(sid, None)
                    dissolved = True
                elif is_m:
                    sdata["founder_id"] = ""
            sec["sect_id"] = ""
            sec["contrib"] = 0
            sec["total_contrib"] = 0
            _save_sects_unlocked(db)
        invalidate_lb_cache()
        if dissolved:
            return True, f"门下已无余众，「{s_name}」已封山解散，你归隐山林重回散修之身（个人基础心法永久保留）", extra
        return True, f"已辞别「{s_name}」归隐山林（本宗贡献与职务已清零，个人基础心法永久保留）", extra

    if act == "sect_update_settings":
        sid = sec["sect_id"]
        if not sid:
            raise ValueError("请先加入宗门")
        with _SECT_LOCK:
            db = _load_sects_unlocked()
            sdata = db["sects"].get(sid)
            if not sdata:
                raise ValueError("所属宗门不存在")
            if _resolve_member_role(sdata, aid) != "master":
                raise ValueError("仅宗主可修改宗门门槛、审批方式与镇宗主修功法")
            if "min_realm_stage" in body:
                sdata["min_realm_stage"] = max(0, min(len(REALM_STAGE_NAMES) - 1, int(body.get("min_realm_stage") or 0)))
            if "min_power" in body:
                sdata["min_power"] = max(0, int(body.get("min_power") or 0))
            if "require_approval" in body:
                sdata["require_approval"] = bool(body.get("require_approval"))
            if "motto" in body and str(body.get("motto") or "").strip():
                sdata["motto"] = str(body.get("motto")).strip()[:32]
            school_note = ""
            req_school = str(body.get("school_id") or "").strip()
            if req_school and req_school in SECT_SCHOOL_MAP and req_school != str(sdata.get("school_id") or ""):
                cur_exp = int(sdata.get("exp", 0))
                if cur_exp < SECT_SCHOOL_SWITCH_EXP:
                    raise ValueError(f"改换镇宗主修功法需消耗 {SECT_SCHOOL_SWITCH_EXP} 宗门底蕴（当前 {cur_exp}）")
                sdata["exp"] = cur_exp - SECT_SCHOOL_SWITCH_EXP
                sdata["school_id"] = req_school
                sc_sp = SECT_SCHOOL_MAP[req_school]
                sdata["tag"] = sc_sp["tag"]
                school_note = f" · 镇宗主修已改定为【{sc_sp['name']}】"
            _save_sects_unlocked(db)
            rs_nm = "不限境界" if sdata["min_realm_stage"] <= 0 else REALM_STAGE_NAMES[sdata["min_realm_stage"]]
            ap_nm = "需宗主审批" if sdata["require_approval"] else "自由加入"
        return True, f"🏛️ 宗门规制已更新：门槛 {rs_nm}/战力≥{sdata['min_power']:,} · {ap_nm}{school_note}", extra

    if act == "sect_review_app":
        sid = sec["sect_id"]
        target_id = str(body.get("target_id") or "").strip()
        approve = bool(body.get("approve", False))
        if not sid or not target_id:
            raise ValueError("参数缺失")
        with _SECT_LOCK:
            db = _load_sects_unlocked()
            sdata = db["sects"].get(sid)
            if not sdata:
                raise ValueError("所属宗门不存在")
            if _resolve_member_role(sdata, aid) not in ("master", "vice"):
                raise ValueError("仅宗主或副宗主可审批拜山帖")
            apps = sdata.setdefault("applications", {})
            app_rec = apps.pop(target_id, None)
            if not app_rec:
                raise ValueError("该拜山帖已失效或已处理")
            t_name = str(app_rec.get("name") or target_id)
            if not approve:
                _save_sects_unlocked(db)
                return True, f"已婉拒「{t_name}」的拜山帖", extra
            if len(sdata.get("members") or {}) >= SECT_MAX_MEMBERS:
                raise ValueError(f"本宗弟子已满（{SECT_MAX_MEMBERS}人），无法继续接纳")
            for o_sid, o_s in db["sects"].items():
                if o_sid != sid and target_id in (o_s.get("members") or {}):
                    _save_sects_unlocked(db)
                    raise ValueError(f"「{t_name}」已拜入其他宗门，申请自动失效")
            for o_s in db["sects"].values():
                if isinstance(o_s.get("applications"), dict):
                    o_s["applications"].pop(target_id, None)
            if target_id in (sdata.get("kicked_ids") or []):
                sdata["kicked_ids"] = [x for x in sdata["kicked_ids"] if str(x) != target_id]
            sdata.setdefault("members", {})[target_id] = {
                "account_id": target_id,
                "name": t_name,
                "realm_name": str(app_rec.get("realm_name") or "炼体境"),
                "realm_stage": int(app_rec.get("realm_stage", 0) or 0),
                "sub_layer": 1,
                "power": int(app_rec.get("power", 0) or 0),
                "total_contrib": 0,
                "role": "member",
                "rank": "外门弟子",
                "joined_ts": round(time.time(), 1),
                "seen_ts": round(time.time(), 1),
            }
            _save_sects_unlocked(db)
        invalidate_lb_cache()
        return True, f"🎉 已准允「{t_name}」拜入本宗（外门弟子）！", extra

    if act == "sect_set_role":
        sid = sec["sect_id"]
        target_id = str(body.get("target_id") or "").strip()
        new_role = str(body.get("role") or "member").strip()
        if new_role not in ("vice", "elder", "member"):
            raise ValueError("仅可任免为副宗主、护法长老或普通弟子")
        if not sid or not target_id or target_id == aid:
            raise ValueError("请选择本宗其他同门进行任免")
        with _SECT_LOCK:
            db = _load_sects_unlocked()
            sdata = db["sects"].get(sid)
            if not sdata:
                raise ValueError("所属宗门不存在")
            if _resolve_member_role(sdata, aid) != "master":
                raise ValueError("仅宗主拥有宗门职务任免权")
            members = sdata.get("members") or {}
            t_rec = members.get(target_id)
            if not t_rec:
                raise ValueError("未在本宗名册中找到该同门")
            if new_role == "vice":
                v_cnt = sum(1 for k, m in members.items() if k != target_id and _resolve_member_role(sdata, k) == "vice")
                if v_cnt >= SECT_VICE_MAX:
                    raise ValueError(f"副宗主至多设立 {SECT_VICE_MAX} 位，请先调整现有副宗主职务")
            elif new_role == "elder":
                e_cnt = sum(1 for k, m in members.items() if k != target_id and _resolve_member_role(sdata, k) == "elder")
                if e_cnt >= SECT_ELDER_MAX:
                    raise ValueError(f"护法长老至多设立 {SECT_ELDER_MAX} 位，请先调整现有长老职务")
            t_rec["role"] = new_role
            new_title, _, _ = player_sect_rank(int(t_rec.get("total_contrib", 0) or 0), role=new_role)
            t_rec["rank"] = new_title
            t_name = str(t_rec.get("name") or target_id)
            _save_sects_unlocked(db)
        return True, f"📜 已将「{t_name}」任免为【{new_title}】！", extra

    if act == "sect_kick":
        sid = sec["sect_id"]
        target_id = str(body.get("target_id") or "").strip()
        if not sid or not target_id or target_id == aid:
            raise ValueError("请选择要逐出宗门的同门")
        with _SECT_LOCK:
            db = _load_sects_unlocked()
            sdata = db["sects"].get(sid)
            if not sdata:
                raise ValueError("所属宗门不存在")
            my_r = _resolve_member_role(sdata, aid)
            if my_r not in ("master", "vice"):
                raise ValueError("仅宗主或副宗主可逐出弟子")
            members = sdata.get("members") or {}
            t_rec = members.get(target_id)
            if not t_rec:
                raise ValueError("未在本宗名册中找到该同门")
            t_r = _resolve_member_role(sdata, target_id)
            if SECT_ROLE_WEIGHT.get(my_r, 1) <= SECT_ROLE_WEIGHT.get(t_r, 1):
                raise ValueError("无法逐出职务不低于自己的同门")
            members.pop(target_id, None)
            kicked = list(sdata.get("kicked_ids") or [])
            if target_id not in kicked:
                kicked.append(target_id)
            sdata["kicked_ids"] = kicked[-100:]
            t_name = str(t_rec.get("name") or target_id)
            _save_sects_unlocked(db)
        invalidate_lb_cache()
        return True, f"已将「{t_name}」逐出宗门名册", extra

    if act == "sect_transfer_master":
        sid = sec["sect_id"]
        target_id = str(body.get("target_id") or "").strip()
        if not sid or not target_id or target_id == aid:
            raise ValueError("请选择本宗一名同门作为继任宗主")
        with _SECT_LOCK:
            db = _load_sects_unlocked()
            sdata = db["sects"].get(sid)
            if not sdata:
                raise ValueError("所属宗门不存在")
            if _resolve_member_role(sdata, aid) != "master":
                raise ValueError("仅现任宗主可执行宗主禅让")
            members = sdata.get("members") or {}
            t_rec = members.get(target_id)
            if not t_rec:
                raise ValueError("未在本宗名册中找到继任同门")
            t_name = str(t_rec.get("name") or target_id)
            sdata["founder_id"] = target_id
            sdata["founder_name"] = t_name
            t_rec["role"] = "master"
            t_rec["rank"] = "宗主"
            if aid in members:
                members[aid]["role"] = "elder"
                members[aid]["rank"] = "护法长老"
            _save_sects_unlocked(db)
        invalidate_lb_cache()
        return True, f"👑 禅让大典礼成！已将宗主之位传予「{t_name}」，你卸任转尊为【护法长老】！", extra

    if act == "sect_learn_school":
        sid = sec["sect_id"]
        if not sid:
            raise ValueError("请先拜入或创建宗门，方可研习镇宗主修功法")
        with _SECT_LOCK:
            db = _load_sects_unlocked()
            sdata = db["sects"].get(sid)
            if not sdata:
                raise ValueError("所属宗门不存在")
            sc_id = str(sdata.get("school_id") or "qingyun_sword")
        sc_spec = SECT_SCHOOL_MAP.get(sc_id) or SECT_SCHOOLS[0]
        cur_lv = max(0, int((sec.get("school_techs") or {}).get(sc_id, 0) or 0))
        if cur_lv >= SECT_SCHOOL_MAX_LV:
            raise ValueError(f"本宗镇宗主修「{sc_spec['name']}」已臻大圆满 Lv.{SECT_SCHOOL_MAX_LV}")
        need_c = school_upgrade_cost(sc_id, cur_lv)
        if sec["contrib"] < need_c:
            raise ValueError(f"本宗贡献不足（研习需 {need_c} 贡献，当前 {sec['contrib']}）")
        sec["contrib"] -= need_c
        sec["school_techs"][sc_id] = cur_lv + 1
        return True, f"📜 研习本宗镇宗功法「{sc_spec['name']}」突破至 Lv.{cur_lv + 1}（{_school_bonus_text(sc_spec, cur_lv + 1)}）！", extra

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
        # sw219: 先加锁校验宗门存在且本人仍在名册中（防资产蒸发、防被踢成员借捐献复活入宗）
        with _SECT_LOCK:
            db = _load_sects_unlocked()
            sdata = db["sects"].get(sid)
            if not sdata or aid not in (sdata.get("members") or {}):
                sec["sect_id"] = ""
                sec["contrib"] = 0
                sec["total_contrib"] = 0
                raise ValueError("你已不在此宗门名册中（可能已退宗或被请离），请重新择宗")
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
                if int(sec.get("collect_charges", 0)) <= 0:
                    raise ValueError("宗门征集令额度暂空（0/15，每日自动回充 5 次，支持囤积 3 日）")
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
                sec["collect_charges"] = max(0, int(sec.get("collect_charges", 1)) - 1)
                next_ord = _roll_sect_collect_order(st, sec, xx_eng, xx_cat, exclude_id=chosen)
                next_nm = str((xx_cat.ITEMS.get(next_ord["item_id"]) or {}).get("name") or next_ord["item_id"])
                refreshed_note = f"（余 {sec['collect_charges']}/15 次）· 新征集：「{next_nm}」×{next_ord['qty']}"
            else:
                if sec["donate_gold_sm_day"] == today:
                    raise ValueError("今日【500 灵金】捐献已完成（每日限 1 次，明日重置）")
                cost_g, gain_exp, gain_c = 500, 50, 50
                if int(st.get("gold", 0)) < cost_g:
                    raise ValueError(f"灵金不足（捐献需 {cost_g:,} 灵金）")
                st["gold"] = int(st.get("gold", 0)) - cost_g
                sec["donate_gold_sm_day"] = today
                desc_cost = f"{cost_g:,} 灵金"

            sdata["exp"] = int(sdata.get("exp", 0)) + gain_exp
            sec["contrib"] += gain_c
            sec["total_contrib"] += gain_c
            sec["donate_count_today"] += 1
            _sync_member_record(sdata, aid, st, power, realm_name, sec["total_contrib"])
            _save_sects_unlocked(db)
        invalidate_lb_cache()
        return True, f"🙏 捐献 {desc_cost} 成功：宗门底蕴 +{gain_exp} · 个人贡献 +{gain_c}{refreshed_note}！", extra

    if act == "sect_salary_claim":
        sid = sec["sect_id"]
        if not sid:
            raise ValueError("请先拜入宗门再领取每日俸禄")
        pend_days = _pending_salary_days(sec, today)
        if pend_days <= 0:
            return True, "今日宗门俸禄已领取，明日再来即可（最长可囤积 3 日）", extra
        with _SECT_LOCK:
            db = _load_sects_unlocked()
            sdata = db["sects"].get(sid)
            if not sdata or aid not in (sdata.get("members") or {}):
                sec["sect_id"] = ""
                sec["contrib"] = 0
                sec["total_contrib"] = 0
                raise ValueError("你已不在此宗门名册中，无法领取俸禄")
            my_r = _resolve_member_role(sdata, aid)
            rank_title, sal_gold, sal_contrib = player_sect_rank(sec["total_contrib"], role=my_r, is_founder=(my_r == "master"))
            vault_lv = max(1, int((sdata.get("halls") or {}).get("vault_hall", 1)))
            sal_mult = 1.0 + (vault_lv - 1) * 0.12
            sal_gold = int(round(sal_gold * sal_mult)) * pend_days
            sal_contrib = int(round(sal_contrib * sal_mult)) * pend_days
            st["gold"] = int(st.get("gold", 0)) + sal_gold
            sec["contrib"] += sal_contrib
            sec["total_contrib"] += sal_contrib
            sec["salary_day"] = today
            _sync_member_record(sdata, aid, st, power, realm_name, sec["total_contrib"])
            _save_sects_unlocked(db)
        day_tag = f"（含 {pend_days} 日囤积）" if pend_days > 1 else ""
        return True, f"🎁 领取【{rank_title}】宗门俸禄{day_tag}：灵金 +{sal_gold:,} · 宗门贡献 +{sal_contrib}！", extra

    if act == "sect_boss_attack":
        sid = sec["sect_id"]
        if not sid:
            raise ValueError("请先拜入宗门再参与周常「镇压秘境妖尊」")
        chg = _sync_weekly_boss_charges(sec, today)
        if chg <= 0:
            raise ValueError("本周镇妖令已用尽（3日滚动池上限 6 枚，每日恢复 2 枚）")
        with _SECT_LOCK:
            db = _load_sects_unlocked()
            sdata = db["sects"].get(sid)
            if not sdata or aid not in (sdata.get("members") or {}):
                raise ValueError("你已不在此宗门名册中")
            wb = _ensure_weekly_boss_unlocked(sdata)
            if int(wb.get("hp", 0)) <= 0:
                raise ValueError(f"本周秘境妖尊「{wb['name']}」已被全宗合力镇压，可直接领取里程碑宝箱！")
            r_stg_b = max(0, min(9, int(st.get("realm_stage", 0) or 0)))
            base_dmg = max(12_000, int(round(max(200, power) * (18.0 + r_stg_b * 4.5))))
            is_crit = random.random() < 0.25
            dealt = int(round(base_dmg * random.uniform(0.92, 1.12) * (1.6 if is_crit else 1.0)))
            actual_dealt = min(int(wb["hp"]), dealt)
            wb["hp"] = max(0, int(wb["hp"]) - actual_dealt)
            dmap = wb.setdefault("damage_by_aid", {})
            dmap[aid] = int(dmap.get(aid, 0) or 0) + dealt
            sec["wb_charges"] = max(0, chg - 1)
            g_rew = 450 + r_stg_b * 180
            c_rew = 45 + r_stg_b * 6
            st["gold"] = int(st.get("gold", 0)) + g_rew
            sec["contrib"] += c_rew
            sec["total_contrib"] += c_rew
            sdata["exp"] = int(sdata.get("exp", 0)) + 40
            _sync_member_record(sdata, aid, st, power, realm_name, sec["total_contrib"])
            _save_sects_unlocked(db)
            wb_view = _build_weekly_boss_view(sdata, sec, aid, today)
        extra["weekly_boss"] = wb_view
        crit_s = "（暴击！）" if is_crit else ""
        kill_s = " 全宗合击斩杀妖尊，所有里程碑宝箱已解锁！" if wb_view["defeated"] else ""
        return True, f"⚔️ 合击秘境妖尊「{wb_view['name']}」造成 {dealt:,} 伤害{crit_s}！获灵金 +{g_rew:,} · 贡献 +{c_rew}（余令 {sec['wb_charges']}/6）。{kill_s}", extra

    if act == "sect_boss_claim":
        sid = sec["sect_id"]
        if not sid:
            raise ValueError("请先拜入宗门")
        pct = int(body.get("pct") or 0)
        ms = next((m for m in SECT_WEEKLY_MILESTONES if int(m["pct"]) == pct), None)
        if not ms:
            raise ValueError("无效的妖尊里程碑档位（可选 25/50/75/100）")
        with _SECT_LOCK:
            db = _load_sects_unlocked()
            sdata = db["sects"].get(sid)
            if not sdata or aid not in (sdata.get("members") or {}):
                raise ValueError("你已不在此宗门名册中")
            wb = _ensure_weekly_boss_unlocked(sdata)
            max_hp = max(1, int(wb.get("max_hp", 500_000)))
            cur_hp = max(0, int(wb.get("hp", max_hp)))
            dep_pct = ((max_hp - cur_hp) / float(max_hp)) * 100.0
            if dep_pct < pct:
                raise ValueError(f"全宗镇压进度尚为 {dep_pct:.1f}%，未达 {pct}% 里程碑")
            if int((wb.get("damage_by_aid") or {}).get(aid, 0) or 0) <= 0:
                raise ValueError("请先出战镇压一次秘境妖尊后再领取全宗里程碑宝箱")
            cm = wb.setdefault("claimed_milestones", {})
            my_c = [int(x) for x in (cm.get(aid) or [])]
            if pct in my_c:
                raise ValueError(f"{pct}% 里程碑宝箱本周已领取过")
            my_c.append(pct)
            cm[aid] = my_c
            st["gold"] = int(st.get("gold", 0)) + int(ms["gold"])
            sec["contrib"] += int(ms["contrib"])
            sec["total_contrib"] += int(ms["contrib"])
            if xx_eng is not None and xx_cat is not None:
                xx_st_b = xx_eng.ensure_xx_state(st)
                xx_st_b["xianyu"] = int(xx_st_b.get("xianyu", 0)) + int(ms["xianyu"])
                r_stg_c = max(0, min(9, int(st.get("realm_stage", 0) or 0)))
                it_id = str(ms["item_id"])
                it_q = "epic" if it_id == "tal_furnace_guard" else "common"
                xx_eng.add_item(xx_st_b, r_stg_c, it_id, int(ms["item_qty"]), quality=it_q, prefer_warehouse=True)
                it_nm = (xx_cat.ITEMS.get(it_id) or {}).get("name", it_id)
            else:
                it_nm = str(ms["item_id"])
            _sync_member_record(sdata, aid, st, power, realm_name, sec["total_contrib"])
            _save_sects_unlocked(db)
            wb_view = _build_weekly_boss_view(sdata, sec, aid, today)
        extra["weekly_boss"] = wb_view
        return True, f"🏆 领取秘境妖尊 {pct}% 里程碑宝箱：灵金 +{ms['gold']:,} · 贡献 +{ms['contrib']} · 仙玉 +{ms['xianyu']} · 「{it_nm}」×{ms['item_qty']}！", extra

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
                base_hp, base_atk, base_def = bc_mod.stage_base_stats(r_stage, sub_l)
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
