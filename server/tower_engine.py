"""
SwordIdle (墨鱼修仙) — 镇魔通天塔（无尽试炼百层爬塔引擎 · sw187）
--------------------------------------------------------------------
核心机制：
  1. 1F ~ 100F 高难逐层攻坚（常规层 / 每5层精英劫难层 / 每10层镇塔尊者层）
  2. 12 大真实实战机制词缀（金钟护罡 / 嗜血狂噬 / 荆棘反震 / 蚀骨瘴毒 / 五行轮转 /
     双生共命 / 灵傀护阵 / 天雷蓄力 / 浊灵封意 / 残血狂暴 / 断药禁制 / 天道压制）
  3. 逐层首通必得奖励（每层都有灵金/丹髓/材料/仙玉，每5层内丹，每10层永久碑文+珍材灵引）
  4. 扫荡令蓄能池：每 12 小时自动回复 1 枚，上限 6 枚；一键打包扫荡 1F ~ 最高已通层数
"""
from __future__ import annotations

import importlib.util
import math
import random
import time
from pathlib import Path
from typing import Any


def _load_sibling(mod_name: str, filename: str) -> Any:
    import sys
    for key in (f"swordidle_{mod_name}", f"server.{mod_name}", mod_name):
        if key in sys.modules:
            return sys.modules[key]
    p = Path(__file__).resolve().with_name(filename)
    spec = importlib.util.spec_from_file_location(f"swordidle_{mod_name}", p)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    sys.modules[f"swordidle_{mod_name}"] = mod
    spec.loader.exec_module(mod)
    return mod


_BC = _load_sibling("balance_config", "balance_config.py")
_IC = _load_sibling("inner_cores", "inner_cores.py")
_XX_CAT = _load_sibling("xx_catalog", "xx_catalog.py")
_XX_ENG = _load_sibling("xx_engine", "xx_engine.py")

TOWER_MAX_FLOOR = 100
SWEEP_RECHARGE_SEC = 12 * 3600  # 每 12 小时回 1 枚扫荡令
SWEEP_MAX_TOKENS = 6            # 上限囤 6 枚（3 天不溢出）

ELEMENTS_SEQ: list[tuple[str, str]] = [
    ("wood", "木"),
    ("metal", "金"),
    ("earth", "土"),
    ("fire", "火"),
    ("water", "水"),
]
ELEMENT_CN = dict(ELEMENTS_SEQ)
# 五行克制：key 克 value（攻方属性克守方属性 -> +35% 伤害）
ELEMENT_COUNTERS = {
    "metal": "wood",
    "wood": "earth",
    "earth": "water",
    "water": "fire",
    "fire": "metal",
}

# 12 大高难楼层机制库
AFFIX_DEFS: dict[str, dict[str, str]] = {
    "shield_bell": {
        "id": "shield_bell",
        "name": "金钟护罡",
        "short": "金钟盾",
        "tag": "护盾",
        "desc": "入场自带 25% 气血护盾，盾在时减伤 55%；触发【破势虚弱】瞬间碎盾。",
    },
    "lifesteal_bite": {
        "id": "lifesteal_bite",
        "name": "嗜血狂噬",
        "short": "嗜血",
        "tag": "回血",
        "desc": "每 12 秒吸取气血并自愈 6% 最大血量（破势虚弱期间暂停）。",
    },
    "thorns": {
        "id": "thorns",
        "name": "荆棘反震",
        "short": "反震",
        "tag": "反伤",
        "desc": "反弹单次所受伤害的 14%，考验护盾、减伤与回血续航，纯脆皮极易反死。",
    },
    "miasma": {
        "id": "miasma",
        "name": "蚀骨瘴毒",
        "short": "瘴毒",
        "tag": "减疗",
        "desc": "反击附带蚀骨毒伤，并使战斗内回血疗效降低 30%。",
    },
    "element_shift": {
        "id": "element_shift",
        "name": "五行轮转",
        "short": "五行抗",
        "tag": "抗性",
        "desc": "每 15 秒切换五行灵抗（抗同系 -45%，克制系 +35%）。",
    },
    "twin_link": {
        "id": "twin_link",
        "name": "双生共命",
        "short": "双生",
        "tag": "精英",
        "desc": "双守卫血脉相连，每 14 秒互愈 8% 气血，须打满【破势】斩断连携。",
    },
    "guard_summon": {
        "id": "guard_summon",
        "name": "灵傀护阵",
        "short": "护法阵",
        "tag": "转阶段",
        "desc": "血量降至 70% 时唤出 3 尊护阵灵傀，未清完前尊者减伤 75%（大招可一次清场）。",
    },
    "thunder_charge": {
        "id": "thunder_charge",
        "name": "天雷蓄力",
        "short": "天雷",
        "tag": "点名",
        "desc": "每 18 秒蓄力 6 秒天雷灭杀，须在倒计时内打满【破势】打断或顶满护盾硬抗！",
    },
    "intent_seal": {
        "id": "intent_seal",
        "name": "浊灵封意",
        "short": "封意",
        "tag": "控能",
        "desc": "压制 40% 剑意与灵力积攒，逼迫留大招在破势虚弱窗口精准爆发。",
    },
    "enrage_35": {
        "id": "enrage_35",
        "name": "残血狂暴",
        "short": "狂暴",
        "tag": "斩杀",
        "desc": "血量低于 35% 后攻势暴涨 +50%，须留爆发速杀或开盾稳血。",
    },
    "pill_ban": {
        "id": "pill_ban",
        "name": "断药禁制",
        "short": "限3丹",
        "tag": "炼狱",
        "desc": "单层最多服用 3 颗回血丹，彻底杜绝堆药磨血，强检防御与玄岳护盾。",
    },
    "heaven_suppress": {
        "id": "heaven_suppress",
        "name": "天道压制",
        "short": "天压",
        "tag": "终极",
        "desc": "每 10 秒叠加一层天威（敌攻+10% · 己伤-5%），60 秒后天劫降临强制镇杀。",
    },
}

_NORMAL_NAMES = [
    "残剑古傀", "玄铁妖卒", "寒雾鬼将", "赤煞剑侍", "墨岩力士",
    "蚀魂幽豹", "青冥蛇卫", "碎星骨魔", "炎瞳刀傀", "沧渊水煞",
]
_ELITE_NAMES = [
    "双生玄煞·黑白剑卫", "劫火冰霜·双子护法", "阴阳蚀骨·孪生妖将",
    "雷霆镇岳·双尊战傀", "太虚双影·镜魂剑魔",
]
_BOSS_NAMES = [
    ("枯荣木尊", "old_huai"),
    ("庚金白骨王", "bone_regent"),
    ("玄岳镇海猿", "rime_ape"),
    ("焚天赤焰魔", "cinder_lord"),
    ("沉渊太虚蛟", "ink_jiao"),
    ("九泽三首龙", "nine_marsh"),
    ("凛天碎星虎", "west_tiger"),
    ("赤霄涅槃凰", "dawn_feng"),
    ("鸿蒙万剑尊", "storm_long"),
    ("无极天道傀", "jade_qilin"),
]


def floor_stage_and_realm(floor: int) -> tuple[int, str]:
    """Map tower floor (1..100) to recommended cultivation stage (2..9) and realm label."""
    f = max(1, min(TOWER_MAX_FLOOR, int(floor)))
    if f <= 10:
        stg = 2
        sub = min(10, f)
    elif f <= 25:
        stg = 3
        sub = min(10, 1 + ((f - 11) * 9) // 14)
    elif f <= 45:
        stg = 4
        sub = min(10, 1 + ((f - 26) * 9) // 19)
    elif f <= 60:
        stg = 5
        sub = min(10, 1 + ((f - 46) * 9) // 14)
    elif f <= 72:
        stg = 6
        sub = min(10, 1 + ((f - 61) * 9) // 11)
    elif f <= 84:
        stg = 7
        sub = min(10, 1 + ((f - 73) * 9) // 11)
    elif f <= 94:
        stg = 8
        sub = min(10, 1 + ((f - 85) * 9) // 9)
    else:
        stg = 9
        sub = min(10, 1 + ((f - 95) * 9) // 5)
    r_name = _BC.REALMS[min(len(_BC.REALMS) - 1, stg)]["name"]
    return stg, f"{r_name}·{_BC.layer_cn(max(1, sub))}层"


def floor_affixes(floor: int, floor_type: str) -> list[str]:
    """Deterministic, escalating mechanic combinations so high floors demand real counterplay."""
    f = max(1, int(floor))
    out: list[str] = []
    if floor_type == "boss":
        # Every 10F Boss: always has thunder_charge + enrage_35, and 20F+ adds guard_summon, 50F+ pill_ban, 70F+ heaven_suppress
        out.append("thunder_charge")
        if f >= 20:
            out.append("guard_summon")
        out.append("enrage_35")
        if f >= 30:
            rot = ["shield_bell", "element_shift", "thorns", "miasma", "lifesteal_bite"]
            out.append(rot[(f // 10) % len(rot)])
        if f >= 50:
            out.append("pill_ban")
        if f >= 70:
            out.append("heaven_suppress")
        return list(dict.fromkeys(out))

    if floor_type == "elite":
        # Every 5F Elite: twin_link + escalating hard affix
        out.append("twin_link")
        pool_e = ["shield_bell", "thorns", "miasma", "element_shift", "lifesteal_bite", "intent_seal"]
        out.append(pool_e[(f // 5) % len(pool_e)])
        if f >= 35:
            out.append("enrage_35")
        if f >= 55:
            out.append("pill_ban")
        if f >= 75:
            out.append("heaven_suppress")
        return list(dict.fromkeys(out))

    # Normal floors: 1-4F pure stat check, 6-14F 1 affix, 16-49F 2 affixes, 51F+ 2-3 affixes
    if f <= 4:
        return []
    pool_1 = ["shield_bell", "lifesteal_bite", "thorns", "miasma", "element_shift", "intent_seal"]
    out.append(pool_1[f % len(pool_1)])
    if f >= 16:
        pool_2 = ["thorns", "miasma", "shield_bell", "enrage_35", "element_shift", "lifesteal_bite", "intent_seal"]
        pick2 = pool_2[(f * 3 + 1) % len(pool_2)]
        if pick2 not in out:
            out.append(pick2)
    if f >= 51:
        out.append("pill_ban" if f % 2 == 1 else "enrage_35")
    if f >= 71:
        out.append("heaven_suppress")
    return list(dict.fromkeys(out))


def get_floor_spec(floor: int) -> dict[str, Any]:
    """Build complete specification & hard stat curve for Tower floor 1..100."""
    f = max(1, min(TOWER_MAX_FLOOR, int(floor)))
    if f % 10 == 0:
        ftype = "boss"
        ft_label = "镇塔尊者"
    elif f % 5 == 0:
        ftype = "elite"
        ft_label = "精英劫难"
    else:
        ftype = "normal"
        ft_label = "试炼守卫"

    stg, r_label = floor_stage_and_realm(f)
    el_id, el_cn = ELEMENTS_SEQ[(f - 1) % len(ELEMENTS_SEQ)]

    # Hard scaling curve: smooth exponential-polynomial aligned to high-difficulty Stage 2..9 checks
    # 1F ~ 1,500 HP / 16 ATK; 10F Boss ~ 11,000 HP / 52 ATK; 25F ~ 60k HP; 50F Boss ~ 520k HP; 100F Boss ~ 14M HP
    base_hp = 1350.0 * (1.095 ** (f - 1)) * (1.0 + 0.012 * f)
    base_atk = 15.0 * (1.052 ** (f - 1)) * (1.0 + 0.006 * f)

    hp_mult = 2.40 if ftype == "boss" else (1.55 if ftype == "elite" else 1.0)
    atk_mult = 1.42 if ftype == "boss" else (1.24 if ftype == "elite" else 1.0)
    hp = max(800, int(round(base_hp * hp_mult)))
    atk = max(12, int(round(base_atk * atk_mult)))
    time_limit = 115 if ftype == "boss" else (90 if ftype == "elite" else 75)

    if ftype == "boss":
        b_idx = ((f // 10) - 1) % len(_BOSS_NAMES)
        g_name, species = _BOSS_NAMES[b_idx]
        g_name = f"镇塔尊者·{g_name}"
    elif ftype == "elite":
        g_name = _ELITE_NAMES[((f // 5) - 1) % len(_ELITE_NAMES)]
        species = "bone_regent" if f % 2 == 0 else "rime_ape"
    else:
        g_name = _NORMAL_NAMES[(f - 1) % len(_NORMAL_NAMES)]
        species = "old_huai" if f % 3 == 0 else ("cinder_lord" if f % 3 == 1 else "ink_jiao")

    affixes = floor_affixes(f, ftype)
    affix_views = [AFFIX_DEFS[a] for a in affixes if a in AFFIX_DEFS]
    rew_preview = preview_first_clear_reward(f, ftype)

    return {
        "floor": f,
        "floor_type": ftype,
        "type_label": ft_label,
        "name": g_name,
        "title": f"通天塔 · 第{f}层 · {ft_label}",
        "species": species,
        "element": el_id,
        "element_name": el_cn,
        "realm_stage": stg,
        "realm_name": r_label,
        "hp": hp,
        "atk": atk,
        "time_limit": time_limit,
        "affixes": affixes,
        "affix_views": affix_views,
        "reward_preview": rew_preview,
        "stele_milestone": (f % 10 == 0),
    }


def preview_first_clear_reward(floor: int, floor_type: str | None = None) -> dict[str, Any]:
    """Deterministic per-floor first-clear reward blueprint (every floor has tangible rewards!)."""
    f = max(1, min(TOWER_MAX_FLOOR, int(floor)))
    ft = floor_type or ("boss" if f % 10 == 0 else ("elite" if f % 5 == 0 else "normal"))

    gold = int(round((180 + f * 75 + (f ** 1.62) * 14) * (2.6 if ft == "boss" else (1.6 if ft == "elite" else 1.0))))
    dan_sui = int(round((10 + f * 3.2) * (2.4 if ft == "boss" else (1.55 if ft == "elite" else 1.0))))
    xianyu = (18 + (f // 10) * 10) if ft == "boss" else ((6 + (f // 5) * 2) if ft == "elite" else (2 + f // 15))
    spirit = int(round((35 + f * 12) * (2.2 if ft == "boss" else (1.45 if ft == "elite" else 1.0))))

    # Tier-matched practical material per floor
    if f <= 10:
        mat_id, mat_qty, mat_q = ("dark_iron_ingot" if f % 2 == 0 else "jade_shard"), (3 if ft != "normal" else 2), "rare"
    elif f <= 25:
        mat_id, mat_qty, mat_q = ("spirit_bone" if f % 2 == 0 else "dark_iron_ingot"), (4 if ft != "normal" else 2), "rare"
    elif f <= 45:
        t4_list = list(_XX_CAT.BOSS_MATS_T4)
        mat_id, mat_qty, mat_q = t4_list[f % len(t4_list)], (2 if ft == "boss" else 1), "rare"
    else:
        t5_list = list(_XX_CAT.BOSS_MATS_T5)
        mat_id, mat_qty, mat_q = t5_list[f % len(t5_list)], (2 if ft == "boss" else 1), "epic"

    mat_name = (_XX_CAT.ITEMS.get(mat_id) or {}).get("name", mat_id)
    highlights: list[str] = [f"灵金 {gold:,}", f"丹髓 +{dan_sui}", f"仙玉 +{xianyu}", f"{mat_name}×{mat_qty}"]

    core_rarity = 0
    catalyst_id = ""
    ultra_crystal = False
    if ft == "elite":
        core_rarity = 2 if f <= 15 else (3 if f <= 35 else (4 if f <= 65 else 5))
        r_lbl = {2: "灵品", 3: "玄品", 4: "地品", 5: "天品"}[core_rarity]
        highlights.append(f"{r_lbl}内丹×1")
    elif ft == "boss":
        core_rarity = 3 if f <= 20 else (4 if f <= 50 else 5)
        r_lbl = {3: "玄品", 4: "地品", 5: "天品"}[core_rarity]
        highlights.append(f"{r_lbl}内丹×1")
        # Spirit catalyst reward on Boss floors
        cat_keys = list(_XX_CAT.SPIRIT_CATALYSTS.keys())
        if cat_keys:
            if f <= 30:
                c_pool = [k for k in cat_keys if _XX_CAT.SPIRIT_CATALYSTS[k].get("tier") == "rare"] or cat_keys
            elif f <= 60:
                c_pool = [k for k in cat_keys if _XX_CAT.SPIRIT_CATALYSTS[k].get("tier") == "epic"] or cat_keys
            else:
                c_pool = [k for k in cat_keys if _XX_CAT.SPIRIT_CATALYSTS[k].get("tier") == "legendary"] or cat_keys
            catalyst_id = c_pool[(f // 10) % len(c_pool)]
            highlights.append(f"灵引·{_XX_CAT.ITEMS[catalyst_id]['name']}×1")
        if f in (50, 60, 80, 100):
            ultra_crystal = True
            highlights.append("太虚混元晶×1")
        furnace_guard = bool(f in (20, 40, 60, 80, 100))
        if furnace_guard:
            highlights.append("护炉防爆符×1")
        highlights.append("永久碑文 全攻/血 +1.5%")

    return {
        "gold": gold,
        "dan_sui": dan_sui,
        "xianyu": xianyu,
        "spirit": spirit,
        "mat_id": mat_id,
        "mat_name": mat_name,
        "mat_qty": mat_qty,
        "mat_quality": mat_q,
        "core_rarity": core_rarity,
        "catalyst_id": catalyst_id,
        "ultra_crystal": ultra_crystal,
        "furnace_guard": bool(ft == "boss" and f in (20, 40, 60, 80, 100)),
        "highlights": highlights,
    }


def ensure_tower_state(st: dict, now: float | None = None) -> dict:
    """Initialize & recharge the Tower state + 12h accumulating Sweep Token pool (max 6)."""
    now_t = float(now if now is not None else time.time())
    tw = st.get("tower")
    if not isinstance(tw, dict):
        legacy_best = int(st.get("endless_best", 0))
        tw = {
            "max_floor": 0,
            "claimed_floors": [],
            "sweep_tokens": 3,  # 起步赠 3 枚扫荡令（12h回1枚，上限6枚）
            "sweep_last_ts": now_t,
            "total_clears": 0,
            "total_sweeps": 0,
            "legacy_best_kills": legacy_best,
            "last_sweep_report": None,
        }
        st["tower"] = tw

    tw.setdefault("max_floor", 0)
    tw.setdefault("claimed_floors", [])
    tw.setdefault("total_clears", 0)
    tw.setdefault("total_sweeps", 0)
    tw.setdefault("legacy_best_kills", int(st.get("endless_best", 0)))
    tw.setdefault("last_sweep_report", None)

    cur_tok = max(0, min(SWEEP_MAX_TOKENS, int(tw.get("sweep_tokens", 3))))
    last_ts = float(tw.get("sweep_last_ts") or now_t)
    if cur_tok >= SWEEP_MAX_TOKENS:
        tw["sweep_tokens"] = SWEEP_MAX_TOKENS
        tw["sweep_last_ts"] = now_t
    else:
        elapsed = max(0.0, now_t - last_ts)
        gained = int(elapsed // SWEEP_RECHARGE_SEC)
        if gained > 0:
            new_tok = min(SWEEP_MAX_TOKENS, cur_tok + gained)
            tw["sweep_tokens"] = new_tok
            tw["sweep_last_ts"] = now_t if new_tok >= SWEEP_MAX_TOKENS else (last_ts + gained * SWEEP_RECHARGE_SEC)
        else:
            tw["sweep_tokens"] = cur_tok
            tw["sweep_last_ts"] = last_ts
    return tw


def calc_stele_bonus(st: dict) -> dict[str, float]:
    """Permanent Stele Bonus from clearing every 10th Tower Boss floor (+1.5% ATK/HP & +1% Stagger per 10F)."""
    tw = st.get("tower") or {}
    max_f = max(0, int(tw.get("max_floor", 0)))
    boss_tiers = max_f // 10
    return {
        "tiers": boss_tiers,
        "atk_pct": round(boss_tiers * 1.5, 1),
        "hp_pct": round(boss_tiers * 1.5, 1),
        "stagger_pct": round(boss_tiers * 1.0, 1),
    }


def create_tower_battle(floor: int, now: float | None = None) -> dict[str, Any]:
    """Instantiate a live Tower Floor battle object stored in st['endless_active']."""
    now_t = float(now if now is not None else time.time())
    spec = get_floor_spec(floor)
    affs = set(spec["affixes"])
    max_hp = int(spec["hp"])
    init_shield = int(round(max_hp * 0.25)) if "shield_bell" in affs else 0
    return {
        "mode": "tower",
        "floor": spec["floor"],
        "floor_type": spec["floor_type"],
        "type_label": spec["type_label"],
        "name": spec["name"],
        "title": spec["title"],
        "species": spec["species"],
        "element": spec["element"],
        "element_name": spec["element_name"],
        "realm_stage": spec["realm_stage"],
        "realm_name": spec["realm_name"],
        "hp": max_hp,
        "max_hp": max_hp,
        "shield": init_shield,
        "max_shield": init_shield,
        "atk": int(spec["atk"]),
        "affixes": list(spec["affixes"]),
        "started_at": now_t,
        "expires_at": now_t + int(spec["time_limit"]),
        "time_limit": int(spec["time_limit"]),
        "stagger": 0.0,
        "stagger_max": 100.0,
        "stagger_broken_until": 0.0,
        "break_count": 0,
        "guards_summoned": False,
        "guards_left": 0,
        "guards_hp_hits": 0,
        "thunder_next_at": now_t + 16.0 if "thunder_charge" in affs else 0.0,
        "thunder_charge_until": 0.0,
        "lifesteal_next_at": now_t + 12.0 if "lifesteal_bite" in affs else 0.0,
        "twin_next_at": now_t + 14.0 if "twin_link" in affs else 0.0,
        "shift_next_at": now_t + 15.0 if "element_shift" in affs else 0.0,
        "shift_el": spec["element"],
        "suppress_stacks": 0,
        "suppress_next_at": now_t + 10.0 if "heaven_suppress" in affs else 0.0,
        "pills_used": 0,
        "pill_limit": 3 if "pill_ban" in affs else 0,
        "hits_landed": 0,
        "kills": 0,
    }


def build_active_tower_view(et: dict, hp_pill_stock: int, now: float | None = None) -> dict[str, Any]:
    """Snapshot view of the active Tower combat for PC/Mobile HUD (#boss-banner)."""
    now_t = float(now if now is not None else time.time())
    rem = max(0.0, float(et.get("expires_at", now_t)) - now_t)
    stag_max = max(1.0, float(et.get("stagger_max", 100.0)))
    broken_until = float(et.get("stagger_broken_until", 0.0))
    stag_broken = now_t < broken_until
    stag_rem = round(max(0.0, broken_until - now_t), 1)
    stag_pct = 100 if stag_broken else max(0, min(100, int(round((float(et.get("stagger", 0.0)) / stag_max) * 100.0))))

    hp = max(0, int(et.get("hp", 1)))
    max_hp = max(1, int(et.get("max_hp", 1)))
    affixes = list(et.get("affixes") or [])
    affix_views = [AFFIX_DEFS[a] for a in affixes if a in AFFIX_DEFS]

    # Live mechanic alert tags for HUD
    alerts: list[dict[str, str]] = []
    sh = int(et.get("shield", 0))
    if sh > 0:
        alerts.append({"kind": "warn", "text": f"金钟护盾 {sh:,} (-55%伤 · 破势可碎)"})
    gl = int(et.get("guards_left", 0))
    if gl > 0:
        alerts.append({"kind": "danger", "text": f"灵傀护阵 剩{gl}尊 (-75%伤 · 速清/大招)"})
    tc_until = float(et.get("thunder_charge_until", 0.0))
    if tc_until > now_t:
        alerts.append({"kind": "danger", "text": f"天雷蓄力 {tc_until - now_t:.1f}s! 速破势打断"})
    if "element_shift" in affixes:
        s_el = str(et.get("shift_el") or et.get("element") or "water")
        alerts.append({"kind": "info", "text": f"五行灵抗：抗【{ELEMENT_CN.get(s_el, s_el)}】"})
    if "enrage_35" in affixes and (hp * 100 <= max_hp * 35):
        alerts.append({"kind": "danger", "text": "残血狂暴 (敌攻+50%)"})
    if "miasma" in affixes:
        alerts.append({"kind": "warn", "text": "蚀骨瘴毒 (-30%回血)"})
    if int(et.get("pill_limit", 0)) > 0:
        p_left = max(0, int(et["pill_limit"]) - int(et.get("pills_used", 0)))
        alerts.append({"kind": "warn", "text": f"断药禁制 余{p_left}/{et['pill_limit']}丹"})
    sup_s = int(et.get("suppress_stacks", 0))
    if sup_s > 0:
        alerts.append({"kind": "danger", "text": f"天道压制 ×{sup_s}层"})

    return {
        "mode": "tower",
        "floor": int(et.get("floor", 1)),
        "floor_type": str(et.get("floor_type", "normal")),
        "type_label": str(et.get("type_label", "试炼守卫")),
        "name": str(et.get("name", "镇塔守卫")),
        "title": str(et.get("title", "")),
        "species": str(et.get("species", "old_huai")),
        "element": str(et.get("shift_el") or et.get("element") or "wood"),
        "element_name": ELEMENT_CN.get(str(et.get("shift_el") or et.get("element") or "wood"), "木"),
        "realm_stage": int(et.get("realm_stage", 2)),
        "realm_name": str(et.get("realm_name", "筑基境")),
        "hp": hp,
        "max_hp": max_hp,
        "shield": sh,
        "max_shield": int(et.get("max_shield", 0)),
        "phase_markers": [35, 70],
        "stagger_pct": stag_pct,
        "stagger_broken": stag_broken,
        "stagger_broken_rem": stag_rem,
        "break_count": int(et.get("break_count", 0)),
        "affixes": affixes,
        "affix_views": affix_views,
        "alerts": alerts,
        "guards_left": gl,
        "thunder_charging": tc_until > now_t,
        "thunder_rem": round(max(0.0, tc_until - now_t), 1),
        "hp_pill_stock": int(hp_pill_stock),
        "pills_used": int(et.get("pills_used", 0)),
        "pill_limit": int(et.get("pill_limit", 0)),
        "remain_sec": round(rem, 1),
        "time_limit": int(et.get("time_limit", 75)),
        "kills": int(et.get("kills", 0)),
    }


def grant_floor_first_clear(engine: Any, floor: int) -> dict[str, Any]:
    """Grant guaranteed first-clear rewards for clearing a Tower floor."""
    st = engine.state
    tw = ensure_tower_state(st)
    f = max(1, min(TOWER_MAX_FLOOR, int(floor)))
    spec = get_floor_spec(f)
    rew = spec["reward_preview"]
    claimed = set(int(x) for x in (tw.get("claimed_floors") or []))
    first_clear = f not in claimed

    xx_st = _XX_ENG.ensure_xx_state(st)
    r_stg = max(0, min(9, int(st.get("realm_stage", 0))))

    if f > int(tw.get("max_floor", 0)):
        tw["max_floor"] = f
    tw["total_clears"] = int(tw.get("total_clears", 0)) + 1

    # Small controlled EXP (anchored to slow-burn hourly curve — ~10min on normal, ~25min on Boss)
    base_hr, _ = _XX_ENG.calc_cult_exp_per_hr(st, mode="hunt", area_id=str(st.get("area") or "0:稻草人"))
    exp_mult = 0.42 if spec["floor_type"] == "boss" else (0.24 if spec["floor_type"] == "elite" else 0.14)
    exp_gain = engine._grant_exp(max(12, int(round(base_hr * (exp_mult if first_clear else 0.04)))))

    items_gained: list[str] = []
    if first_clear:
        claimed.add(f)
        tw["claimed_floors"] = sorted(claimed)
        gold_gain = int(rew["gold"])
        dan_sui_gain = int(rew["dan_sui"])
        xianyu_gain = int(rew["xianyu"])
        spirit_gain = int(rew["spirit"])

        st["gold"] = int(st.get("gold", 0)) + gold_gain
        engine._grant_xianyu(xianyu_gain)
        st["flying_sword"]["spirit"] = int(st["flying_sword"].get("spirit", 0)) + spirit_gain
        st["flying_sword"]["core_essence"] = int(st["flying_sword"].get("core_essence", 0)) + dan_sui_gain
        engine._sync_spirit_tier()

        _XX_ENG.add_item(xx_st, r_stg, rew["mat_id"], int(rew["mat_qty"]), quality=rew["mat_quality"])
        items_gained.append(f"{rew['mat_name']}×{rew['mat_qty']}")

        if int(rew.get("core_rarity", 0)) > 0:
            core = engine._add_inner_core(_IC.spawn_wild_inner_core(spec["name"], spec["realm_stage"], int(rew["core_rarity"])))
            items_gained.append(f"{core['rarity_label']}内丹·{core['name']}")

        if rew.get("catalyst_id"):
            cid = str(rew["catalyst_id"])
            c_tier = str((_XX_CAT.SPIRIT_CATALYSTS.get(cid) or {}).get("tier") or "rare")
            _XX_ENG.add_item(xx_st, r_stg, cid, 1, quality=c_tier)
            items_gained.append(f"灵引·{_XX_CAT.ITEMS[cid]['name']}×1")

        if rew.get("ultra_crystal"):
            _XX_ENG.add_item(xx_st, r_stg, "universal_taixu_crystal", 1, quality="legendary")
            items_gained.append("【仙品】太虚混元晶×1")
        if rew.get("furnace_guard"):
            _XX_ENG.add_item(xx_st, r_stg, "tal_furnace_guard", 1, quality="epic", prefer_warehouse=True)
            items_gained.append("【宝品】护炉防爆符×1")
    else:
        # Repeat manual clear (minimal training reward; real repeat farming uses Sweep Tokens!)
        gold_gain = max(20, int(round(int(rew["gold"]) * 0.12)))
        dan_sui_gain = max(2, int(round(int(rew["dan_sui"]) * 0.15)))
        xianyu_gain = 0
        spirit_gain = max(5, int(round(int(rew["spirit"]) * 0.15)))
        st["gold"] = int(st.get("gold", 0)) + gold_gain
        st["flying_sword"]["spirit"] = int(st["flying_sword"].get("spirit", 0)) + spirit_gain
        st["flying_sword"]["core_essence"] = int(st["flying_sword"].get("core_essence", 0)) + dan_sui_gain
        engine._sync_spirit_tier()

    stele = calc_stele_bonus(st)
    return {
        "victory": True,
        "mode": "tower",
        "floor": f,
        "floor_type": spec["floor_type"],
        "type_label": spec["type_label"],
        "guardian_name": spec["name"],
        "first_clear": first_clear,
        "max_floor": int(tw["max_floor"]),
        "next_floor": min(TOWER_MAX_FLOOR, int(tw["max_floor"]) + 1),
        "gold": gold_gain,
        "dan_sui": dan_sui_gain,
        "xianyu": xianyu_gain,
        "spirit": spirit_gain,
        "exp": exp_gain,
        "items": items_gained,
        "stele_bonus": stele,
        "stele_unlocked": bool(first_clear and f % 10 == 0),
    }


def execute_tower_sweep(engine: Any, now: float | None = None) -> dict[str, Any]:
    """Consume 1 Sweep Token (12h recharge, max 6) to sweep 1F -> max_floor in one click."""
    now_t = float(now if now is not None else time.time())
    st = engine.state
    tw = ensure_tower_state(st, now_t)
    max_f = int(tw.get("max_floor", 0))
    if max_f < 1:
        raise ValueError("尚未通关镇魔通天塔第 1 层，请先挑战通过第 1 层后开启扫荡！")
    tokens = int(tw.get("sweep_tokens", 0))
    if tokens < 1:
        next_sec = max(1, int(round(SWEEP_RECHARGE_SEC - (now_t - float(tw.get("sweep_last_ts", now_t))))))
        hrs, rem_m = divmod(next_sec // 60, 60)
        raise ValueError(f"通天扫荡令已耗尽（每 12 小时自动回复 1 枚，下枚还需 {hrs}时{rem_m}分）")

    # Deduct 1 token; if we were at cap, start the 12h recharge clock now
    if tokens >= SWEEP_MAX_TOKENS:
        tw["sweep_last_ts"] = now_t
    tw["sweep_tokens"] = tokens - 1
    tw["total_sweeps"] = int(tw.get("total_sweeps", 0)) + 1

    xx_st = _XX_ENG.ensure_xx_state(st)
    r_stg = max(0, min(9, int(st.get("realm_stage", 0))))

    # Aggregate 1F -> max_f haul (balanced to reward pushing higher without breaking slow-burn EXP!)
    gold_total = 0
    dan_sui_total = 0
    spirit_total = 0
    for f in range(1, max_f + 1):
        gold_total += int(round(36 + f * 18 + (f ** 1.35) * 2.2))
        dan_sui_total += int(round(2.0 + f * 0.65))
        spirit_total += int(round(8 + f * 2.4))

    # Controlled EXP: capped at ~15~40 minutes of slow-burn hunt EXP so sweep never inflates realms
    base_hr, _ = _XX_ENG.calc_cult_exp_per_hr(st, mode="hunt", area_id=str(st.get("area") or "0:稻草人"))
    exp_ratio = min(0.65, 0.15 + max_f * 0.006)
    exp_gain = engine._grant_exp(max(10, int(round(base_hr * exp_ratio))))

    st["gold"] = int(st.get("gold", 0)) + gold_total
    st["flying_sword"]["spirit"] = int(st["flying_sword"].get("spirit", 0)) + spirit_total
    st["flying_sword"]["core_essence"] = int(st["flying_sword"].get("core_essence", 0)) + dan_sui_total
    engine._sync_spirit_tier()

    mats_gained: list[str] = []
    # Tier-matched crafting mats scaled by max_f
    if max_f >= 1:
        base_mid = "dark_iron_ingot" if max_f >= 10 else "iron_ingot"
        base_qty = max(2, min(18, 1 + max_f // 3))
        _XX_ENG.add_item(xx_st, r_stg, base_mid, base_qty, quality="uncommon" if max_f < 12 else "rare")
        mats_gained.append(f"{_XX_CAT.ITEMS[base_mid]['name']}×{base_qty}")

    if max_f >= 15:
        j_qty = max(1, min(12, max_f // 6))
        _XX_ENG.add_item(xx_st, r_stg, "jade_shard", j_qty, quality="rare")
        mats_gained.append(f"{_XX_CAT.ITEMS['jade_shard']['name']}×{j_qty}")

    if max_f >= 25:
        t4_id = random.choice(_XX_CAT.BOSS_MATS_T4)
        t4_qty = 1 + (1 if max_f >= 45 else 0) + (1 if max_f >= 75 else 0)
        _XX_ENG.add_item(xx_st, r_stg, t4_id, t4_qty, quality="rare")
        mats_gained.append(f"{_XX_CAT.ITEMS[t4_id]['name']}×{t4_qty}")

    if max_f >= 45 and random.random() < min(0.85, 0.25 + (max_f - 45) * 0.015):
        t5_id = random.choice(_XX_CAT.BOSS_MATS_T5)
        _XX_ENG.add_item(xx_st, r_stg, t5_id, 1, quality="epic")
        mats_gained.append(f"【五阶】{_XX_CAT.ITEMS[t5_id]['name']}×1")

    # Inner Core bonus drop from sweeping 10F+
    if max_f >= 10:
        c_rar = 2 if max_f < 25 else (3 if max_f < 50 else 4)
        core = engine._add_inner_core(_IC.spawn_wild_inner_core(f"通天塔{max_f}层扫荡", min(9, 2 + max_f // 15), c_rar))
        mats_gained.append(f"{core['rarity_label']}内丹·{core['name']}")

    # High-floor catalyst roll (30F+)
    if max_f >= 30 and random.random() < min(0.55, 0.15 + (max_f - 30) * 0.007):
        cat_keys = [k for k, v in _XX_CAT.SPIRIT_CATALYSTS.items() if v.get("tier") in ("rare", "epic")] or list(_XX_CAT.SPIRIT_CATALYSTS.keys())
        cid = random.choice(cat_keys)
        c_tier = str(_XX_CAT.SPIRIT_CATALYSTS[cid].get("tier") or "rare")
        _XX_ENG.add_item(xx_st, r_stg, cid, 1, quality=c_tier)
        mats_gained.append(f"灵引·{_XX_CAT.ITEMS[cid]['name']}×1")

    # Rare 护炉防爆符 drop on 30F+ sweep (18%)
    if max_f >= 30 and random.random() < 0.18:
        _XX_ENG.add_item(xx_st, r_stg, "tal_furnace_guard", 1, quality="epic", prefer_warehouse=True)
        mats_gained.append("【极稀】护炉防爆符×1")

    report = {
        "from_floor": 1,
        "to_floor": max_f,
        "gold": gold_total,
        "dan_sui": dan_sui_total,
        "spirit": spirit_total,
        "exp": exp_gain,
        "items": mats_gained,
        "tokens_left": int(tw["sweep_tokens"]),
        "tokens_max": SWEEP_MAX_TOKENS,
        "at": now_t,
    }
    tw["last_sweep_report"] = report
    return report


def build_tower_info(engine: Any, now: float | None = None) -> dict[str, Any]:
    """Build complete `world.endless_trial` snapshot payload for PC & Mobile."""
    now_t = float(now if now is not None else time.time())
    st = engine.state
    tw = ensure_tower_state(st, now_t)
    max_f = int(tw.get("max_floor", 0))
    next_f = min(TOWER_MAX_FLOOR, max_f + 1)
    next_spec = get_floor_spec(next_f)
    stele = calc_stele_bonus(st)

    tokens = int(tw.get("sweep_tokens", 0))
    if tokens >= SWEEP_MAX_TOKENS:
        next_tok_sec = 0
    else:
        next_tok_sec = max(1, int(round(SWEEP_RECHARGE_SEC - max(0.0, now_t - float(tw.get("sweep_last_ts", now_t))))))

    et = st.get("endless_active")
    active_view = None
    if isinstance(et, dict) and et.get("mode") == "tower":
        active_view = build_active_tower_view(et, engine._count_recovery_hp_pills(st), now_t)

    # Preview upcoming 5 milestone floors (every 5F/10F)
    claimed = set(int(x) for x in (tw.get("claimed_floors") or []))
    milestones = []
    start_m = max(5, ((max_f // 5) * 5))
    for mf in range(start_m, min(TOWER_MAX_FLOOR + 1, start_m + 30), 5):
        ms = get_floor_spec(mf)
        milestones.append({
            "floor": mf,
            "type_label": ms["type_label"],
            "name": ms["name"],
            "realm_name": ms["realm_name"],
            "cleared": mf in claimed,
            "highlights": ms["reward_preview"]["highlights"][:4],
        })

    return {
        "mode": "tower",
        "max_floor": max_f,
        "tower_cap": TOWER_MAX_FLOOR,
        "next_floor": next_f,
        "next_spec": next_spec,
        "stele_bonus": stele,
        "bonus_pct": stele["atk_pct"],  # backward-compat alias
        "best_kills": max_f,            # backward-compat alias
        "legacy_best_kills": int(tw.get("legacy_best_kills", 0)),
        "runs": int(tw.get("total_clears", 0)),
        "sweep_tokens": tokens,
        "sweep_max_tokens": SWEEP_MAX_TOKENS,
        "sweep_recharge_sec": SWEEP_RECHARGE_SEC,
        "sweep_next_sec": next_tok_sec,
        "can_sweep": max_f >= 1 and tokens >= 1,
        "last_sweep_report": tw.get("last_sweep_report"),
        "milestones": milestones[:6],
        "active": active_view,
        "last_outcome": st.get("last_trial_outcome"),
    }
