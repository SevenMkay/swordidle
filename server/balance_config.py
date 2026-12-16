"""Single Source of Truth for SwordIdle v2 (sw60) slow-burn balance & progression.

Pure Python standard library only.
Design principles:
- 10 Major Realms: 炼体 (0) + xxidle-aligned 炼气/筑基/金丹/元婴/化神/炼虚/合体/大乘/渡劫 (1..9)
- Compact, readable small-number stats (炼体1层 ~80 HP / 8 ATK -> 元婴15层 ~2,600 HP / 260 ATK)
- Every gameplay system (wild mobs, tomb bosses, spirit realms, endless trial, offline idle,
  tasks, forging, feeding, pills) is anchored to the stage's base EXP/hr and Gold/hr.
- Natal Flying Sword (本命飞剑) is the core "Five Elements & Spells" combat engine:
  forging, bonding, and combat grow Sword Art Mastery (飞剑功法), unlocking 5 martial tiers
  and empowering the 6 Flying Sword Daos (六大飞剑道统) unlocked at 炼气境 (Stage 1).
"""

from __future__ import annotations

import importlib.util
import math
from pathlib import Path

_XX_CAT_PATH = Path(__file__).resolve().with_name("xx_catalog.py")
_XX_CAT_SPEC = importlib.util.spec_from_file_location("swordidle_bc_xx_catalog", _XX_CAT_PATH)
assert _XX_CAT_SPEC is not None and _XX_CAT_SPEC.loader is not None
_XX_CAT = importlib.util.module_from_spec(_XX_CAT_SPEC)
_XX_CAT_SPEC.loader.exec_module(_XX_CAT)

BALANCE_VERSION = "sw60"

# ---------------------------------------------------------------------------
# 1. Core Realms (0: 炼体 + 1..9: xxidle-aligned realms)
# ---------------------------------------------------------------------------

CN_NUMS = [
    "一", "二", "三", "四", "五", "六", "七", "八", "九", "十",
    "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八",
]


def _make_layer_exps(layers: int, total_exp: int, ratio: float) -> list[int]:
    """Generate smooth monotonically increasing layer EXP thresholds summing close to total_exp."""
    weights = [ratio ** i for i in range(layers)]
    w_sum = sum(weights)
    raw = [total_exp * (w / w_sum) for w in weights]
    out: list[int] = []
    for v in raw:
        if v < 200:
            rounded = max(10, int(round(v / 10.0) * 10))
        elif v < 2000:
            rounded = int(round(v / 50.0) * 50)
        elif v < 20000:
            rounded = int(round(v / 100.0) * 100)
        elif v < 200000:
            rounded = int(round(v / 500.0) * 500)
        else:
            rounded = int(round(v / 1000.0) * 1000)
        if out and rounded < out[-1]:
            rounded = out[-1]
        out.append(rounded)
    return out


# Single source of truth: delegate layer EXP thresholds directly to xx_catalog.REALM_BREAK_TABLE
STAGE_LAYER_EXPS: dict[int, list[int]] = {
    int(stage): list(spec["exps"])
    for stage, spec in _XX_CAT.REALM_BREAK_TABLE.items()
}

# Single Source of Truth rate anchors per stage (sw184 unified slow-burn baseline matching xx_engine!)
# Meditation (吐纳) = 1.15x exp_per_hr; Offline (up to 24h) = 0.85x hunting rate.
STAGE_ANCHORS: dict[int, dict] = {
    0: {"exp_per_hr": 32,        "gold_per_hr": 180,     "base_hp": 80,    "base_atk": 8,    "base_def": 4,    "l_hp": 6,    "l_atk": 0.6,  "l_def": 0.3,  "kpm": 2.1},
    1: {"exp_per_hr": 48,        "gold_per_hr": 420,     "base_hp": 135,   "base_atk": 13,   "base_def": 7,    "l_hp": 9,    "l_atk": 0.9,  "l_def": 0.5,  "kpm": 2.1},
    2: {"exp_per_hr": 150,       "gold_per_hr": 1_100,   "base_hp": 220,   "base_atk": 22,   "base_def": 11,   "l_hp": 14,   "l_atk": 1.4,  "l_def": 0.7,  "kpm": 2.0},
    3: {"exp_per_hr": 290,       "gold_per_hr": 2_400,   "base_hp": 350,   "base_atk": 35,   "base_def": 18,   "l_hp": 18,   "l_atk": 1.8,  "l_def": 0.9,  "kpm": 1.95},
    4: {"exp_per_hr": 640,       "gold_per_hr": 5_000,   "base_hp": 560,   "base_atk": 56,   "base_def": 28,   "l_hp": 24,   "l_atk": 2.4,  "l_def": 1.2,  "kpm": 1.9},
    5: {"exp_per_hr": 920,       "gold_per_hr": 10_000,  "base_hp": 880,   "base_atk": 88,   "base_def": 44,   "l_hp": 32,   "l_atk": 3.2,  "l_def": 1.6,  "kpm": 1.85},
    6: {"exp_per_hr": 1_450,     "gold_per_hr": 19_000,  "base_hp": 1_360, "base_atk": 136,  "base_def": 68,   "l_hp": 46,   "l_atk": 4.6,  "l_def": 2.3,  "kpm": 1.8},
    7: {"exp_per_hr": 2_550,     "gold_per_hr": 35_000,  "base_hp": 2_080, "base_atk": 208,  "base_def": 104,  "l_hp": 68,   "l_atk": 6.8,  "l_def": 3.4,  "kpm": 1.75},
    8: {"exp_per_hr": 4_200,     "gold_per_hr": 62_000,  "base_hp": 3_150, "base_atk": 315,  "base_def": 158,  "l_hp": 100,  "l_atk": 10.0, "l_def": 5.0,  "kpm": 1.7},
    9: {"exp_per_hr": 5_800,     "gold_per_hr": 108_000, "base_hp": 4_750, "base_atk": 475,  "base_def": 238,  "l_hp": 220,  "l_atk": 22.0, "l_def": 11.0, "kpm": 1.65},
}

# Pacing constants (sturdy grounded combat: ~1.7-2.2 kills/min, ~22-35s per monster; per-sec EXP/Gold invariant)
MOB_BASE_INTERVAL = 2.0
MOB_ENGAGE_SEC = 3.2
MIN_SEC_PER_KILL = 16.0
MAX_KILLS_PER_MIN = 3.75
OFFLINE_MIN_SEC = 300.0
OFFLINE_MAX_SEC = 24.0 * 3600.0
OFFLINE_EFFICIENCY = 0.85
MEDITATE_EXP_MULT = 1.15
REST_ENTER_HP_RATIO = 0.16
REST_EXIT_HP_RATIO = 0.85
REST_REGEN_PCT_PER_SEC = 10.0

SCHOOL_UNLOCK_STAGE = 1  # 炼气境即开六大飞剑道统功法!
INCARNATE_UNLOCK_STAGE = 2  # 筑基境人剑合一 + 剑灵化形出世!

REALMS: list[dict] = [
    {
        "stage": 0,
        "name": "炼体境",
        "layers": 9,
        "trib_name": "古冢得胚",
        "bolts": 0,
        "req_sub_layer": 1,
        "req_power": 0,
        "req_tomb": 0,
        "req_sense": 0,
        "bonus_atk": 0,
        "bonus_hp": 0,
        "reward_spirit": 0,
        "reward_lingfu": 0,
        "is_body_temper": True,
        "desc": "古剑冢得蒙尘剑胚，以凡胎淬体养剑，修习《凡胎淬剑诀》，层层夯实根基。",
    },
    {
        "stage": 1,
        "name": "炼气境",
        "layers": 9,
        "trib_name": "引气入剑劫",
        "bolts": 3,
        "req_sub_layer": 9,
        "req_power": 280,
        "req_tomb": 0,
        "req_sense": 0,
        "bonus_atk": 5,
        "bonus_hp": 50,
        "reward_spirit": 90,
        "reward_lingfu": 15,
        "is_body_temper": False,
        "desc": "脱胎炼体引天地灵气入剑！正式择定「六大飞剑道统功法」，开启五人协作秘境与山海灵境。",
    },
    {
        "stage": 2,
        "name": "筑基境",
        "layers": 9,
        "trib_name": "筑基化剑劫",
        "is_sword_incarnation": True,
        "bolts": 5,
        "req_sub_layer": 9,
        "req_power": 900,
        "req_tomb": 0,
        "req_sense": 120,
        "bonus_atk": 9,
        "bonus_hp": 85,
        "reward_spirit": 180,
        "reward_lingfu": 25,
        "is_body_temper": False,
        "desc": "飞剑功法圆满，剑灵正式化形出世！肉身化剑光步入「人剑合一」，洞府全开。",
    },
    {
        "stage": 3,
        "name": "金丹境",
        "layers": 12,
        "trib_name": "九转剑丹劫",
        "bolts": 6,
        "req_sub_layer": 9,
        "req_power": 4_500,
        "req_tomb": 1,
        "req_sense": 0,
        "bonus_atk": 14,
        "bonus_hp": 135,
        "reward_spirit": 320,
        "reward_lingfu": 38,
        "is_body_temper": False,
        "desc": "剑意凝成九转无垢剑丹，御剑千里，开山裂海。",
    },
    {
        "stage": 4,
        "name": "元婴境",
        "layers": 15,
        "trib_name": "剑婴出窍劫",
        "bolts": 7,
        "req_sub_layer": 12,
        "req_power": 16_000,
        "req_tomb": 2,
        "req_sense": 0,
        "bonus_atk": 22,
        "bonus_hp": 210,
        "reward_spirit": 520,
        "reward_lingfu": 55,
        "is_body_temper": False,
        "desc": "碎丹成婴，本命飞剑与剑婴神念合一，神通威能倍增。",
    },
    {
        "stage": 5,
        "name": "化神境",
        "layers": 18,
        "trib_name": "太虚化神劫",
        "bolts": 8,
        "req_sub_layer": 15,
        "req_power": 38_000,
        "req_tomb": 4,
        "req_sense": 0,
        "bonus_atk": 34,
        "bonus_hp": 330,
        "reward_spirit": 850,
        "reward_lingfu": 80,
        "is_body_temper": False,
        "desc": "元神合于天地剑道，青莲秘境洞开，剑意贯通山海。",
    },
    {
        "stage": 6,
        "name": "炼虚境",
        "layers": 18,
        "trib_name": "太虚破界劫",
        "bolts": 9,
        "req_sub_layer": 18,
        "req_power": 78_000,
        "req_tomb": 5,
        "req_sense": 0,
        "bonus_atk": 50,
        "bonus_hp": 500,
        "reward_spirit": 1_300,
        "reward_lingfu": 110,
        "is_body_temper": False,
        "desc": "炼假成真，剑光破开虚空星海，举手投足皆带法则之力。",
    },
    {
        "stage": 7,
        "name": "合体境",
        "layers": 18,
        "trib_name": "剑体合一劫",
        "bolts": 9,
        "req_sub_layer": 18,
        "req_power": 145_000,
        "req_tomb": 5,
        "req_sense": 0,
        "bonus_atk": 75,
        "bonus_hp": 750,
        "reward_spirit": 2_000,
        "reward_lingfu": 150,
        "is_body_temper": False,
        "desc": "元神肉身与本命飞剑彻底合体，引九霄雷池淬炼仙剑。",
    },
    {
        "stage": 8,
        "name": "大乘境",
        "layers": 18,
        "trib_name": "大乘问鼎劫",
        "bolts": 9,
        "req_sub_layer": 18,
        "req_power": 260_000,
        "req_tomb": 5,
        "req_sense": 0,
        "bonus_atk": 110,
        "bonus_hp": 1_100,
        "reward_spirit": 3_000,
        "reward_lingfu": 200,
        "is_body_temper": False,
        "desc": "剑道大成，执掌鸿蒙剑墟法则，只待最后渡劫成仙。",
    },
    {
        "stage": 9,
        "name": "渡劫境",
        "layers": 9,
        "trib_name": "万劫成仙劫",
        "bolts": 9,
        "req_sub_layer": 18,
        "req_power": 450_000,
        "req_tomb": 5,
        "req_sense": 0,
        "bonus_atk": 165,
        "bonus_hp": 1_650,
        "reward_spirit": 4_500,
        "reward_lingfu": 280,
        "is_body_temper": False,
        "desc": "直面九霄仙劫，一剑开天门，成就万古无上剑仙。",
    },
]

NEXT_REALM_UNLOCK_NOTES: dict[int, str] = {
    1: "引气入剑 · 开启六大飞剑道统功法、五人协作秘境与山海灵境",
    2: "人剑合一 · 唤醒剑灵化形、洞府藏经阁与无尽试炼",
    3: "九转剑丹 · 开启剑冢妖王限时挑战、三阶古冢/四阶太虚装与高阶剑诀",
    4: "剑婴出窍 · 开启赤谷/玄霜高阶灵境与神通突破",
    5: "化神归真 · 青莲秘境与五重妖王绝巅挑战",
    6: "炼虚破界 · 踏入太虚星海，领悟虚空剑道",
    7: "剑体合一 · 九霄雷池淬剑，剑威震古烁今",
    8: "大乘问鼎 · 鸿蒙剑墟登峰，万剑朝宗",
    9: "万劫成仙 · 一剑开天门，圆满飞升大道",
}
MAX_REALM_UNLOCK_NOTE = "剑仙大圆满 · 傲视山海九域"

NEXT_REALM_GAIN_PCT: dict[int, tuple[int, int]] = {
    1: (48, 42),
    2: (52, 46),
    3: (48, 44),
    4: (46, 42),
    5: (48, 44),
    6: (46, 42),
    7: (45, 42),
    8: (45, 42),
    9: (50, 48),
}


def realm_layers(stage: int) -> int:
    s = max(0, min(len(REALMS) - 1, int(stage)))
    return int(REALMS[s].get("layers", 9))


def layer_cn(layer: int) -> str:
    idx = max(1, min(len(CN_NUMS), int(layer))) - 1
    return CN_NUMS[idx]


def max_exp_for(stage: int, sub_layer: int) -> int:
    s = max(0, min(len(REALMS) - 1, int(stage)))
    exps = STAGE_LAYER_EXPS[s]
    idx = max(0, min(len(exps) - 1, int(sub_layer) - 1))
    return int(exps[idx])


def cumulative_level(stage: int, sub_layer: int) -> int:
    s = max(0, min(len(REALMS) - 1, int(stage)))
    total = sum(realm_layers(i) for i in range(s))
    return total + max(1, min(realm_layers(s), int(sub_layer)))


def stage_base_stats(stage: int, sub_layer: int) -> tuple[int, int, int]:
    """Return (base_hp, base_atk, base_def) for (stage, sub_layer) in compact xxidle scale."""
    s = max(0, min(len(REALMS) - 1, int(stage)))
    sub = max(1, min(realm_layers(s), int(sub_layer)))
    anc = STAGE_ANCHORS[s]
    hp = int(round(anc["base_hp"] + (sub - 1) * anc["l_hp"]))
    atk = int(round(anc["base_atk"] + (sub - 1) * anc["l_atk"]))
    defense = int(round(anc["base_def"] + (sub - 1) * anc["l_def"]))
    return hp, atk, defense


def defense_mitigation(defense: float, stage: int = 0) -> float:
    """xxidle-style defense mitigation: K / (K + DEF). Early realms K=50."""
    s = max(0, min(len(REALMS) - 1, int(stage)))
    k = max(50.0, float(STAGE_ANCHORS[s]["base_def"]) * 3.5)
    d = max(0.0, float(defense))
    return k / (k + d)


def sword_art_tier_info(art_lv: int) -> dict:
    """5-tier Sword Art Mastery progression (replaces xxidle's Five-Element skill tiers)."""
    lv = max(1, int(art_lv))
    tiers = [
        (1,  "凡品剑诀", "凡品", 1.00, 0.0, "初窥剑理，普攻稳健蓄意"),
        (10, "灵品剑诀", "灵品", 1.12, 0.8, "飞剑引灵，绝技冷却 -0.8s，剑气破防 +8%"),
        (20, "玄品剑诀", "玄品", 1.26, 1.5, "剑意流转，绝技冷却 -1.5s，五行剑鸣增伤 +12%"),
        (35, "地品剑诀", "地品", 1.44, 2.2, "人剑共鸣，绝技冷却 -2.2s，普攻附带回气与会心"),
        (50, "天品剑诀", "天品", 1.65, 3.0, "剑道大成，绝技冷却 -3.0s，万剑终结技威力跃升"),
    ]
    cur = tiers[0]
    nxt = None
    for idx, t in enumerate(tiers):
        if lv >= t[0]:
            cur = t
            nxt = tiers[idx + 1] if idx + 1 < len(tiers) else None
    return {
        "level": lv,
        "tier_name": cur[1],
        "tier_short": cur[2],
        "skill_mult": round(cur[3] + (lv - cur[0]) * 0.012, 3),
        "cd_red_sec": cur[4],
        "desc": cur[5],
        "next_lv": nxt[0] if nxt else None,
        "next_tier_name": nxt[1] if nxt else "剑诀大圆满",
    }


def sword_art_xp_need(art_lv: int) -> int:
    lv = max(1, int(art_lv))
    return int(round(80 * (1.14 ** (lv - 1))))


# ---------------------------------------------------------------------------
# 2. Gear Tiers, Regional Sets & Cultivation Chapters
# ---------------------------------------------------------------------------

GEAR_TIERS: dict[int, dict] = {
    1: {"tier": 1, "code": "一阶", "era_name": "凡铁炼体装", "min_stage": 0, "max_stage": 0, "min_q": 0, "max_q": 1, "power_mult": 1.00, "set_id": "bamboo_body",     "biome_id": "bamboo",  "biome_name": "幽篁竹海"},
    2: {"tier": 2, "code": "二阶", "era_name": "寒潭炼气装", "min_stage": 1, "max_stage": 1, "min_q": 0, "max_q": 2, "power_mult": 1.50, "set_id": "creek_edge",      "biome_id": "stream",  "biome_name": "墨溪寒潭"},
    3: {"tier": 3, "code": "三阶", "era_name": "古冢筑基装", "min_stage": 2, "max_stage": 2, "min_q": 1, "max_q": 3, "power_mult": 2.25, "set_id": "tomb_intent",     "biome_id": "tomb",    "biome_name": "古剑冢"},
    4: {"tier": 4, "code": "四阶", "era_name": "太虚金丹装", "min_stage": 3, "max_stage": 3, "min_q": 1, "max_q": 3, "power_mult": 3.35, "set_id": "void_array",      "biome_id": "pillars", "biome_name": "太虚石阵"},
    5: {"tier": 5, "code": "五阶", "era_name": "赤炎元婴装", "min_stage": 4, "max_stage": 4, "min_q": 2, "max_q": 4, "power_mult": 5.00, "set_id": "crimson_burn",    "biome_id": "crimson", "biome_name": "落霞赤谷"},
    6: {"tier": 6, "code": "六阶", "era_name": "玄霜化神装", "min_stage": 5, "max_stage": 6, "min_q": 2, "max_q": 4, "power_mult": 7.60, "set_id": "frost_sovereign", "biome_id": "frost",   "biome_name": "玄霜雪峰"},
    7: {"tier": 7, "code": "七阶", "era_name": "青莲仙道装", "min_stage": 7, "max_stage": 9, "min_q": 3, "max_q": 5, "power_mult": 12.5, "set_id": "lotus_dao",       "biome_id": "lotus",   "biome_name": "青莲秘境"},
}

EQUIP_SETS: dict[str, dict] = {
    "bamboo_body": {
        "id": "bamboo_body", "name": "青竹锻体套", "seal": "竹", "gear_tier": 1,
        "biome_id": "bamboo", "biome_name": "幽篁竹海", "color": "#2d6e58",
        "bonus_2": {"hp_pct": 12, "desc": "气血 +12%"},
        "bonus_4": {"lifesteal_pct": 4, "desc": "出剑吸血 +4%"},
        "bonus_6": {"atk_pct": 12, "hp_pct": 14, "desc": "攻击 +12% · 气血 +14%"},
    },
    "creek_edge": {
        "id": "creek_edge", "name": "寒潭砺锋套", "seal": "潭", "gear_tier": 2,
        "biome_id": "stream", "biome_name": "墨溪寒潭", "color": "#2f6587",
        "bonus_2": {"crit_pct": 6, "desc": "暴击率 +6%"},
        "bonus_4": {"skill_cd_red": 1.2, "desc": "飞剑绝技冷却 -1.2秒"},
        "bonus_6": {"crit_dmg_pct": 22, "atk_pct": 10, "desc": "暴击伤害 +22% · 攻击 +10%"},
    },
    "tomb_intent": {
        "id": "tomb_intent", "name": "古冢剑意套", "seal": "冢", "gear_tier": 3,
        "biome_id": "tomb", "biome_name": "古剑冢", "color": "#a83226",
        "bonus_2": {"intent_gain_pct": 20, "desc": "剑意蓄积 +20%"},
        "bonus_4": {"basic_dmg_pct": 22, "desc": "飞剑普攻伤害 +22%"},
        "bonus_6": {"atk_pct": 16, "crit_pct": 8, "desc": "攻击 +16% · 暴击率 +8%"},
    },
    "void_array": {
        "id": "void_array", "name": "太虚镇灵套", "seal": "虚", "gear_tier": 4,
        "biome_id": "pillars", "biome_name": "太虚石阵", "color": "#6b3b94",
        "bonus_2": {"skill_dmg_pct": 20, "desc": "飞剑绝技伤害 +20%"},
        "bonus_4": {"skill_shield_pct": 12, "atk_pct": 8, "desc": "攻击 +8% · 绝技护盾 +12%"},
        "bonus_6": {"atk_pct": 18, "boss_dmg_pct": 16, "desc": "攻击 +18% · 对妖王伤害 +16%"},
    },
    "crimson_burn": {
        "id": "crimson_burn", "name": "赤霄焚天套", "seal": "赤", "gear_tier": 5,
        "biome_id": "crimson", "biome_name": "落霞赤谷", "color": "#b5442b",
        "bonus_2": {"crit_dmg_pct": 25, "desc": "暴击伤害 +25%"},
        "bonus_4": {"ult_dmg_pct": 28, "desc": "万剑归宗伤害 +28%"},
        "bonus_6": {"atk_pct": 20, "crit_dmg_pct": 30, "desc": "攻击 +20% · 暴击伤害 +30%"},
    },
    "frost_sovereign": {
        "id": "frost_sovereign", "name": "玄霜御极套", "seal": "霜", "gear_tier": 6,
        "biome_id": "frost", "biome_name": "玄霜雪峰", "color": "#476b8c",
        "bonus_2": {"hp_pct": 16, "dr_pct": 8, "desc": "气血 +16% · 减伤 +8%"},
        "bonus_4": {"boss_dmg_pct": 20, "desc": "对妖王伤害 +20%"},
        "bonus_6": {"atk_pct": 22, "hp_pct": 22, "dr_pct": 10, "desc": "攻血 +22% · 减伤 +10%"},
    },
    "lotus_dao": {
        "id": "lotus_dao", "name": "青莲大道套", "seal": "莲", "gear_tier": 7,
        "biome_id": "lotus", "biome_name": "青莲秘境", "color": "#2b6b5c",
        "bonus_2": {"atk_pct": 15, "hp_pct": 15, "desc": "全攻血 +15%"},
        "bonus_4": {"ult_reset_skill": True, "ult_heal_pct": 18, "desc": "释放万剑重置绝技冷却并回春 18%"},
        "bonus_6": {"atk_pct": 26, "boss_dmg_pct": 24, "crit_dmg_pct": 35, "desc": "攻击 +26% · 妖王伤 +24% · 爆伤 +35%"},
    },
}

CULTIVATION_CHAPTERS: list[dict] = [
    {
        "chapter_no": 1,
        "name": "第一篇 · 炼体引气",
        "stages": [0, 1],
        "realm_range": "炼体 → 炼气",
        "theme": "淬体养剑 · 引气择定飞剑道统",
        "target_set_id": "bamboo_body",
        "target_set_by_stage": {0: "bamboo_body", 1: "creek_edge"},
    },
    {
        "chapter_no": 2,
        "name": "第二篇 · 筑基金丹",
        "stages": [2, 3],
        "realm_range": "筑基 → 金丹",
        "theme": "人剑合一 · 剑灵出世凝丹",
        "target_set_id": "tomb_intent",
        "target_set_by_stage": {2: "tomb_intent", 3: "void_array"},
    },
    {
        "chapter_no": 3,
        "name": "第三篇 · 元婴化神",
        "stages": [4, 5],
        "realm_range": "元婴 → 化神",
        "theme": "剑婴神通 · 纵横赤谷雪峰",
        "target_set_id": "crimson_burn",
        "target_set_by_stage": {4: "crimson_burn", 5: "frost_sovereign"},
    },
    {
        "chapter_no": 4,
        "name": "第四篇 · 炼虚渡劫",
        "stages": [6, 7, 8, 9],
        "realm_range": "炼虚 → 渡劫",
        "theme": "青莲仙器 · 万劫归宗成仙",
        "target_set_id": "lotus_dao",
        "target_set_by_stage": {6: "frost_sovereign", 7: "lotus_dao", 8: "lotus_dao", 9: "lotus_dao"},
    },
]

NEXT_UNLOCK_ROADMAP: dict[int, dict] = {
    0: {"stage": 1, "realm_name": "炼气境", "title": "开启飞剑六道功法 · 剑冢 · 工坊", "desc": "突破至炼气境择定六大飞剑道统，开启剑冢妖王与炼器工坊"},
    1: {"stage": 2, "realm_name": "筑基境", "title": "人剑合一 · 剑灵化形 · 藏经阁", "desc": "突破至筑基境唤醒剑灵羁绊、藏经阁悟道、山海灵境与同门剑阵"},
    2: {"stage": 3, "realm_name": "金丹境", "title": "凝结剑丹 · 四阶太虚套装", "desc": "突破至金丹境开启太虚灵境与高阶玄品/地品剑诀"},
    3: {"stage": 4, "realm_name": "元婴境", "title": "剑婴出窍 · 赤谷元婴神通", "desc": "突破至元婴境征战落霞赤谷，铸就赤霄焚天套装"},
    4: {"stage": 5, "realm_name": "化神境", "title": "化神归真 · 青莲大道终试", "desc": "突破至化神境挑战五重妖帝与玄霜雪峰"},
}
ALL_UNLOCKED_ROADMAP: dict = {
    "stage": 9,
    "realm_name": "渡劫境",
    "title": "全系统已开启 · 冲刺渡劫成仙",
    "desc": "全部核心系统已开放，精进飞剑功法与高阶仙装问鼎渡劫飞升",
}


# ---------------------------------------------------------------------------
# 3. World Maps, Anchored Areas, Tomb Bosses, Spirit Realms & Forging Formulas
# ---------------------------------------------------------------------------

WORLD_MAPS: list[dict] = [
    {
        "id": "fishing_village",
        "name": "墨溪渔村",
        "subtitle": "凡尘初境 · 炼体与炼气",
        "req_stage": 0,
        "stage_range": [0, 1],
        "hub_name": "墨溪渔村",
        "resource_summary": "初阶灵草 / 灵松桦木 / 赤铜精铁 / 墨溪灵鱼",
        "desc": "东海之滨的宁静渔村，村外环绕炼体与炼气两阶段历练地，适合凡胎初修与积攒初阶灵材。",
    },
    {
        "id": "qingyun_world",
        "name": "青云仙镇",
        "subtitle": "山海大世界 · 筑基及以上",
        "req_stage": 2,
        "stage_range": [2, 9],
        "hub_name": "青云仙镇",
        "resource_summary": "高阶赤芝九叶参 / 古檀雷击木 / 玄铁星辰铁 / 寒渊秘境",
        "desc": "突破筑基境后可经村口渡口飞升入驻，坐拥太极八卦主城与筑基至仙道诸大秘境妖王。",
    },
]
WORLD_MAP_MAP: dict[str, dict] = {m["id"]: m for m in WORLD_MAPS}


def _area_entry(
    key: str,
    name: str,
    map_name: str,
    lv_label: str,
    mob_realm: str,
    stage: int,
    req_sub: int,
    tier_mult: float,
    elite: bool,
    gear_tier: int,
    set_id: str,
    set_name: str,
    biome_id: str,
    species: str,
    ring: int,
) -> tuple[str, dict]:
    """Compute area mob HP/ATK/EXP/Gold directly from STAGE_ANCHORS (Single Source of Truth)."""
    anc = STAGE_ANCHORS[stage]
    kpm = anc["kpm"]
    # Sturdy combat feel (3.6x normal HP / 4.5x elite HP) for rich multi-rotation exchanges,
    # with proportional per-kill EXP/Gold scaling so per-second EXP & Gold stay strictly invariant!
    stage_scale = 1.0 + stage * 0.12
    hp_base = anc["base_atk"] * (60.5 if elite else 32.5) * tier_mult * stage_scale
    atk_base = anc["base_atk"] * (0.29 if elite else 0.20) * tier_mult * stage_scale
    # sw167: Ease the first solo hunt spot (0:稻草人) and early Ring-1 rookie mobs so new players can solo comfortably
    if key == "0:稻草人":
        hp_base *= 0.72
        atk_base *= 0.45
    elif key == "0:蛤蟆":
        atk_base *= 0.65
    elif stage == 0 and not elite:
        atk_base *= 0.78
    # Strictly monotonic gentle per-kill EXP & Gold curve scaled proportionally (3.6x normal / 4.5x elite)
    _stage_exp_gold = {
        0: (1.5, 2.2),
        1: (4.2, 5.2),
        2: (8.5, 9.5),
        3: (16.0, 16.5),
        4: (30.0, 28.0),
        5: (54.0, 48.0),
        6: (95.0, 80.0),
        7: (160.0, 132.0),
        8: (265.0, 215.0),
        9: (420.0, 340.0),
    }
    b_exp, b_gold = _stage_exp_gold.get(int(stage), (1.5, 2.2))
    dur_reward_mult = 4.5 if elite else 3.6
    el_m = 1.28 if elite else 1.0
    exp_val = max(4, int(round(b_exp * tier_mult * el_m * dur_reward_mult)))
    gold_val = max(4, int(round(b_gold * tier_mult * el_m * dur_reward_mult)))
    return key, {
        "name": name,
        "map": map_name,
        "lv": lv_label,
        "mob_realm": mob_realm,
        "mob_realm_stage": stage,
        "hp": max(110, int(round(hp_base))),
        "atk": max(1, int(round(atk_base))),
        "exp": exp_val,
        "gold": gold_val,
        "elite": elite,
        "req_stage": stage,
        "req_sub_layer": req_sub,
        "gear_tier": gear_tier,
        "set_id": set_id,
        "set_name": set_name,
        "biome_id": biome_id,
        "species": species,
        "ring": ring,
        "world_map": "fishing_village" if int(stage) <= 1 else "qingyun_world",
    }


# Retain legacy area keys so all 3D biome regexes, saves, and frontends match seamlessly,
# while integrating all 20 InkExpansion beasts across 3 concentric difficulty rings (sw67)!
AREAS: dict[str, dict] = dict([
    # Ring 1 (近城新手环 · 炼体境 S0, 4 concentric beginner biomes around town)
    _area_entry("0:稻草人",       "苔角灵鹿",       "幽篁竹海", "炼体初阶", "炼体境·一层", 0,  1, 0.78, False, 1, "bamboo_body",     "青竹锻体套", "bamboo",   "moss_stag",     1),
    _area_entry("0:蛤蟆",         "洄波锦鲤",       "碧溪浅滩", "炼体二层", "炼体境·二层", 0,  2, 0.88, False, 1, "bamboo_body",     "青竹锻体套", "brook",    "brocade_koi",   1),
    _area_entry("0:稻草人(精英)", "翠刃螳(精英)",   "幽篁竹海", "炼体三层", "炼体境·三层", 0,  3, 0.95, True,  1, "bamboo_body",     "青竹锻体套", "bamboo",   "jade_mantis",   1),
    _area_entry("0:寒芦鹭",       "寒芦鹭",         "碧溪浅滩", "炼体四层", "炼体境·四层", 0,  4, 1.02, False, 1, "bamboo_body",     "青竹锻体套", "brook",    "reed_heron",    1),
    _area_entry("0:多钩猫",       "茶山獾",         "百草灵坡", "炼体五层", "炼体境·五层", 0,  5, 1.12, False, 1, "bamboo_body",     "青竹锻体套", "grove",    "tea_badger",    1),
    _area_entry("0:钉耙猫(精英)", "赤狐妖(精英)",   "百草灵坡", "炼体七层", "炼体境·七层", 0,  7, 1.26, True,  1, "bamboo_body",     "青竹锻体套", "grove",    "flame_fox",     1),
    _area_entry("0:毒蜘蛛",       "蚀骨玄蛛",       "青石古道", "炼体圆满", "炼体境·八层", 0,  8, 1.36, False, 1, "bamboo_body",     "青竹锻体套", "foothill", "spider_demon",  1),
    # Ring 2 (中环历练 · 炼气/筑基/金丹 S1~S3)
    _area_entry("1:黑风妖卒",     "青岩河将",       "墨溪寒潭", "炼气初阶", "炼气境·二层", 1,  1, 1.00, False, 2, "creek_edge",      "寒潭砺锋套", "stream",   "river_crab",    2),
    _area_entry("1:潭蛇精",       "寒潭玄蛇(精英)", "墨溪寒潭", "炼气中阶", "炼气境·五层", 1,  5, 1.18, True,  2, "creek_edge",      "寒潭砺锋套", "stream",   "serpent_demon", 2),
    _area_entry("2:古冢剑骨",     "衔骨鸦",         "古剑冢",   "筑基初阶", "筑基境·二层", 2,  1, 1.00, False, 3, "tomb_intent",     "古冢剑意套", "tomb",     "grave_raven",   2),
    _area_entry("2:引魂灯",       "引魂灯",         "古剑冢",   "筑基中阶", "筑基境·四层", 2,  4, 1.10, False, 3, "tomb_intent",     "古冢剑意套", "tomb",     "soul_lamp",     2),
    _area_entry("2:赤耳夜蝠",     "赤耳夜蝠(精英)", "古剑冢",   "筑基高阶", "筑基境·七层", 2,  7, 1.22, True,  3, "tomb_intent",     "古冢剑意套", "tomb",     "cave_bat",      2),
    _area_entry("3:阴煞尸傀",     "盘角岩羊",       "太虚石阵", "金丹初阶", "金丹境·二层", 3,  1, 1.00, False, 4, "void_array",      "太虚镇灵套", "pillars",  "stone_ram",     2),
    _area_entry("3:铜甲兜虫",     "铜甲兜虫",       "太虚石阵", "金丹中阶", "金丹境·五层", 3,  5, 1.10, False, 4, "void_array",      "太虚镇灵套", "pillars",  "bronze_beetle", 2),
    _area_entry("3:负印龟",       "负印龟(精英)",   "太虚石阵", "金丹高阶", "金丹境·九层", 3,  9, 1.22, True,  4, "void_array",      "太虚镇灵套", "pillars",  "seal_turtle",   2),
    # Ring 3 (外环绝域 · 元婴~渡劫 S4~S9)
    _area_entry("4:赤炎古魔",     "火纹蜥",         "落霞赤谷", "元婴初阶", "元婴境·二层", 4,  1, 1.00, False, 5, "crimson_burn",    "赤霄焚天套", "crimson",  "ember_newt",    3),
    _area_entry("4:焦尾蝎",       "焦尾蝎",         "落霞赤谷", "元婴中阶", "元婴境·六层", 4,  6, 1.10, False, 5, "crimson_burn",    "赤霄焚天套", "crimson",  "ash_scorpion",  3),
    _area_entry("4:赤羽鸢",       "赤羽鸢(精英)",   "落霞赤谷", "元婴高阶", "元婴境·十层", 4, 10, 1.22, True,  5, "crimson_burn",    "赤霄焚天套", "crimson",  "sun_kite",      3),
    _area_entry("5:太虚石魔",     "踏雪狼",         "玄霜雪峰", "化神初阶", "化神境·三层", 5,  1, 1.00, False, 6, "frost_sovereign", "玄霜御极套", "frost",    "snow_wolf",     3),
    _area_entry("5:望月枭",       "望月枭(精英)",   "玄霜雪峰", "化神高阶", "化神境·九层", 5,  9, 1.18, True,  6, "frost_sovereign", "玄霜御极套", "frost",    "moon_owl",      3),
    _area_entry("6:鸿蒙妖龙",     "霜耳玉兔(精英)", "玄霜雪峰", "炼虚境",   "炼虚境·六层", 6,  1, 1.08, True,  6, "frost_sovereign", "玄霜御极套", "frost",    "ice_hare",      3),
    _area_entry("7:九霄雷灵",     "碧翅莲蝶",       "青莲秘境", "合体境",   "合体境·六层", 7,  1, 1.00, False, 7, "lotus_dao",       "青莲大道套", "lotus",    "lotus_moth",    3),
    _area_entry("8:太虚神傀",     "莲蓬童子",       "青莲秘境", "大乘境",   "大乘境·六层", 8,  1, 1.00, False, 7, "lotus_dao",       "青莲大道套", "lotus",    "pod_imp",       3),
    _area_entry("9:鸿蒙道影",     "妖莲魔将(绝巅)", "青莲秘境", "渡劫境",   "渡劫境·五层", 9,  1, 1.12, True,  7, "lotus_dao",       "青莲大道套", "lotus",    "lotus_demon",   3),
])


def _boss_entry(
    layer: int,
    boss_id: str,
    name: str,
    title: str,
    stage: int,
    form_stage: int,
    desc: str,
    time_limit: int,
    guaranteed_tier: int,
    species_p1: str,
    species_p2: str,
    true_form_name: str,
) -> dict:
    anc = STAGE_ANCHORS[stage]
    r_name = f"{REALMS[stage]['name']}·圆满"
    # Anchored HP: tough 90-150s boss fight (~3x tankier + ~1.75x harder hitting, no 30s melt!)
    stage_scale = 1.0 + stage * 0.14
    hp = int(round(anc["base_atk"] * 520.0 * stage_scale))
    atk = max(12, int(round(anc["base_atk"] * 1.15 * stage_scale)))
    time_limit = max(240, int(time_limit))
    # Anchored rewards: align Boss EXP to >= 22% of a layer in REALM_BREAK_TABLE (fixes S3-S5 divergence)
    try:
        from . import xx_catalog as _xxc
        layer_exp_ref = _xxc.get_layer_exp(stage, 1)
    except Exception:
        layer_exp_ref = int(anc["exp_per_hr"] * 2.0)
    exp_rew = max(40, int(round(anc["exp_per_hr"] * (25.0 / 60.0))), int(round(layer_exp_ref * 0.22)))
    gold_rew = max(40, int(round(anc["gold_per_hr"] * (35.0 / 60.0))))
    spirit_rew = int(90 + stage * 85)
    lingfu_rew = int(15 + stage * 12)
    req_lv = cumulative_level(stage, 1)
    rec_power = int(round(REALMS[min(len(REALMS) - 1, stage + 1)]["req_power"] * 0.85))
    return {
        "layer": layer,
        "id": boss_id,
        "name": name,
        "title": title,
        "realm_stage": stage,
        "boss_form_stage": form_stage,  # 2..6 preserved for 3D InkExpansion.form()
        "species_p1": species_p1,
        "species_p2": species_p2,
        "true_form_name": true_form_name,
        "realm_name": r_name,
        "desc": desc,
        "hp": hp,
        "atk": atk,
        "time_limit": time_limit,
        "req_lv": req_lv,
        "rec_power": rec_power,
        "guaranteed_tier": guaranteed_tier,
        "rewards": {"gold": gold_rew, "spirit": spirit_rew, "lingfu": lingfu_rew, "exp": exp_rew},
    }


SWORD_TOMB_BOSSES: list[dict] = [
    _boss_entry(
        1, "tomb_1", "千年枯槐妖王", "剑冢外围 · 一重妖王", 1, 2,
        "扎根残剑坡千年的古槐精魅，半血以下显露上古「苍木麒麟」真身。", 90, 2,
        "old_huai", "jade_qilin", "苍木麒麟",
    ),
    _boss_entry(
        2, "tomb_2", "幽冥剑骨王", "残剑深谷 · 二重妖王", 2, 3,
        "陨落剑修执念所化白骨妖王，半血以下化作「九泽三首蛇」真身。", 100, 2,
        "bone_regent", "nine_marsh", "九泽三首蛇",
    ),
    _boss_entry(
        3, "tomb_3", "霜甲玄猿王", "寒渊剑冢 · 三重妖王", 3, 4,
        "身披玄冰重甲的上古巨猿，半血以下觉醒「凛天白虎」真身。", 110, 3,
        "rime_ape", "west_tiger", "凛天白虎",
    ),
    _boss_entry(
        4, "tomb_4", "赤炎古魔尊", "赤谷剑墟 · 四重妖王", 4, 5,
        "执掌焚天业火的赤谷古魔尊，半血以下浴火重生为「焚天丹凰」真身。", 120, 3,
        "cinder_lord", "dawn_feng", "焚天丹凰",
    ),
    _boss_entry(
        5, "tomb_5", "太虚玄墨蛟龙", "鸿蒙剑渊 · 五重妖王", 5, 6,
        "盘踞鸿蒙剑墟的太虚玄墨蛟龙，半血以下蜕鳞化作「应天金鳞龙」真身。", 135, 4,
        "ink_jiao", "storm_long", "应天金鳞龙",
    ),
]


def _spirit_realm_entry(
    rid: str,
    name: str,
    stage: int,
    boss_name: str,
    desc: str,
    cooldown_sec: int,
    scroll_pool: list[str],
    herb_drops: dict[str, int],
    craft_drops: dict[str, int],
    drop_preview: str,
    rare_gear_chance: float,
    min_gear_tier: int,
) -> dict:
    anc = STAGE_ANCHORS[stage]
    rec_power = int(round(REALMS[min(len(REALMS) - 1, stage + 1)]["req_power"] * 0.78))
    min_power = int(round(rec_power * 0.45))
    exp_rew = max(60, int(round(anc["exp_per_hr"] * (28.0 / 60.0))))
    gold_rew = max(60, int(round(anc["gold_per_hr"] * (38.0 / 60.0))))
    spirit_rew = int(110 + stage * 90)
    return {
        "id": rid,
        "name": name,
        "rec_realm": REALMS[stage]["name"],
        "rec_power": rec_power,
        "min_power": min_power,
        "boss_name": boss_name,
        "boss_realm_stage": stage,
        "boss_realm_name": f"{REALMS[stage]['name']}·五层",
        "desc": desc,
        "cooldown_sec": cooldown_sec,
        "scroll_pool": scroll_pool,
        "herb_drops": herb_drops,
        "craft_drops": craft_drops,
        "drop_preview": drop_preview,
        "rare_gear_chance": rare_gear_chance,
        "min_gear_tier": min_gear_tier,
        "rewards": {"gold": gold_rew, "spirit": spirit_rew, "exp": exp_rew},
    }


SPIRIT_REALMS: list[dict] = [
    _spirit_realm_entry(
        "bamboo_realm", "青竹灵境", 1, "青竹剑灵傀",
        "青竹深谷中的上古阵眼秘境，镇守两仪微尘阵、三才剑阵残图与碧叶青莲。",
        45, ["liangyi", "sancai"], {"qinglian": 3, "lingcao": 4}, {"xuantie": 1},
        "两仪微尘阵图 / 三才剑阵图 / 碧叶青莲", 0.45, 2,
    ),
    _spirit_realm_entry(
        "frost_realm", "寒渊灵境", 2, "玄霜阵魔",
        "玄冰深渊下的古剑阵遗迹，产出四象护天阵、五行聚灵阵图录与寒髓冰花。",
        60, ["sixiang", "wuxing"], {"xuanbing": 3, "lingzhi": 3}, {"ward_talisman": 1, "recast_stone": 1},
        "四象护天阵图 / 五行聚灵阵图 / 寒髓冰花", 0.55, 3,
    ),
    _spirit_realm_entry(
        "taixu_realm", "太虚灵境", 3, "太虚阵尊",
        "九霄太虚裂隙中的绝世阵殿，镇压北斗七星阵图、重铸石与稀缺传世装。",
        90, ["beidou"], {"xuanbing": 4, "lingzhi": 4, "chiyan": 4}, {"recast_stone": 2, "array_jade": 1},
        "北斗七星阵图 / 装备重铸石 / 稀缺传世装", 0.65, 4,
    ),
]


def calc_forge_cost(forge_lv: int) -> int:
    """Anchored compact gold cost: grows cleanly with forge level without hyperinflation."""
    lv = max(0, int(forge_lv))
    return int(round(45 * (1.16 ** min(lv, 60)) + lv * 22))


def calc_forge_base_atk(forge_lv: int, realm_stage: int) -> float:
    """Flying sword base ATK scales with BOTH forge level AND current realm anchor so forging never falls off."""
    lv = max(0, int(forge_lv))
    s = max(0, min(len(REALMS) - 1, int(realm_stage)))
    anc_atk = float(STAGE_ANCHORS[s]["base_atk"])
    # Each forge level adds ~3.2% of stage base ATK (diminishing softly beyond +15 per stage)
    per_lv = max(1.2, anc_atk * 0.032)
    return round(lv * per_lv, 1)


def calc_temper_cost(temper_hits: int, realm_stage: int) -> int:
    """Tempering (千锤锻打) has real gold cost & per-realm cap to prevent free spam."""
    s = max(0, min(len(REALMS) - 1, int(realm_stage)))
    hits = max(0, int(temper_hits))
    base = max(15, int(round(STAGE_ANCHORS[s]["gold_per_hr"] * 0.06)))
    return int(round(base * (1.0 + hits * 0.04)))


def max_temper_hits_for_stage(realm_stage: int) -> int:
    s = max(0, min(len(REALMS) - 1, int(realm_stage)))
    return min(100, (s + 1) * 10)


def calc_feed_cost(realm_stage: int, tier: int) -> int:
    s = max(0, min(len(REALMS) - 1, int(realm_stage)))
    t = max(1, int(tier))
    return max(40, int(round(STAGE_ANCHORS[s]["gold_per_hr"] * 0.25 * (1.0 + (t - 1) * 0.25))))


def calc_feed_spirit(realm_stage: int, tier: int) -> int:
    s = max(0, min(len(REALMS) - 1, int(realm_stage)))
    t = max(1, int(tier))
    return int(45 + s * 35 + (t - 1) * 25)


def calc_refine_cost(realm_stage: int) -> int:
    s = max(0, min(len(REALMS) - 1, int(realm_stage)))
    return max(35, int(round(STAGE_ANCHORS[s]["gold_per_hr"] * 0.20)))


def calc_forge_rewards(realm_stage: int) -> dict:
    s = max(0, min(len(REALMS) - 1, int(realm_stage)))
    scale = 1.0 + s * 0.35
    return {
        "normal": {"spirit": int(round(28 * scale)), "lingfu": 0, "art_xp": int(round(25 * scale))},
        "great": {"spirit": int(round(45 * scale)), "lingfu": 2 + s, "art_xp": int(round(42 * scale))},
        "perfect": {"spirit": int(round(68 * scale)), "lingfu": 6 + s * 2, "art_xp": int(round(65 * scale))},
    }


def calc_endless_rewards(stage: int, kills: int) -> dict:
    s = max(0, min(len(REALMS) - 1, int(stage)))
    k = max(0, int(kills))
    anc = STAGE_ANCHORS[s]
    # 20 kills in 30s ~= 8 minutes of hunting EXP + 10 minutes of Gold
    exp_per_kill = (anc["exp_per_hr"] / 60.0) * 0.40
    gold_per_kill = (anc["gold_per_hr"] / 60.0) * 0.50
    return {
        "exp": max(0, int(round(k * exp_per_kill))),
        "gold": max(0, int(round(k * gold_per_kill))),
        "spirit": k * (6 + s * 4),
    }


def calc_offline_rewards_base(stage: int, elapsed_sec: float, area_exp_ratio: float = 1.0) -> dict:
    """24h equivalent slow-burn offline rewards anchored at 85% online rate."""
    s = max(0, min(len(REALMS) - 1, int(stage)))
    elapsed = max(OFFLINE_MIN_SEC, min(OFFLINE_MAX_SEC, float(elapsed_sec)))
    hours = elapsed / 3600.0
    anc = STAGE_ANCHORS[s]
    ratio = max(0.75, min(1.35, float(area_exp_ratio)))
    return {
        "elapsed_sec": int(elapsed),
        "minutes": int(elapsed // 60),
        "exp": max(1, int(round(anc["exp_per_hr"] * hours * OFFLINE_EFFICIENCY * ratio))),
        "gold": max(1, int(round(anc["gold_per_hr"] * hours * OFFLINE_EFFICIENCY * ratio))),
        "spirit": max(1, int(round((28 + s * 18) * hours * OFFLINE_EFFICIENCY))),
        "art_xp": max(1, int(round((35 + s * 22) * hours * OFFLINE_EFFICIENCY))),
    }


# ---------------------------------------------------------------------------
# 4. Chronological Stage Tasks (zero prerequisite deadlocks!)
# ---------------------------------------------------------------------------

STAGE_TASKS: list[dict] = [
    {
        "id": "task_1", "title": "初试剑锋",
        "desc": "挥剑斩杀 3 只山海妖物，开启慢热修仙问道之旅",
        "metric": "kills", "target": 3,
        "reward": {"gold": 45, "spirit": 30, "lingfu": 5},
    },
    {
        "id": "task_2", "title": "淬炼本命剑",
        "desc": "前往「修行」将本命飞剑铸剑升阶至 +1，精进飞剑功法",
        "metric": "forge_lv", "target": 1,
        "reward": {"gold": 65, "spirit": 45, "lingfu": 8},
    },
    {
        "id": "task_3", "title": "洞府起炉",
        "desc": "前往「洞府」开启种药或炼丹持续队列，备齐续航丹药",
        "metric": "dongfu_started", "target": 1,
        "reward": {"gold": 90, "spirit": 60, "lingfu": 10},
    },
    {
        "id": "task_4", "title": "引气破炼气",
        "desc": "炼体九层圆满后登升仙台，渡「引气入剑劫」晋入炼气境并择定飞剑道统",
        "metric": "realm_stage", "target": 1,
        "reward": {"gold": 180, "spirit": 100, "lingfu": 15},
    },
    {
        "id": "task_5", "title": "万剑初鸣",
        "desc": "蓄满剑意并累计释放 2 次「万剑归宗」流派终结技",
        "metric": "ult_casts", "target": 2,
        "reward": {"gold": 220, "spirit": 120, "lingfu": 18},
    },
    {
        "id": "task_6", "title": "人剑合一 · 问道筑基",
        "desc": "炼气九层圆满并渡「筑基化剑劫」晋入筑基境，唤醒剑灵化形",
        "metric": "realm_stage", "target": 2,
        "reward": {"gold": 580, "spirit": 260, "lingfu": 30},
    },
    {
        "id": "task_7", "title": "九转结金丹",
        "desc": "筑基圆满渡「九转剑丹劫」晋入「金丹境」，开启剑冢妖王试炼",
        "metric": "realm_stage", "target": 3,
        "reward": {"gold": 1_200, "spirit": 460, "lingfu": 45},
    },
    {
        "id": "task_8", "title": "剑冢首战",
        "desc": "前往「历练」剑冢秘境，斩杀一重妖王「千年枯槐妖王」",
        "metric": "tomb_cleared", "target": 1,
        "reward": {"gold": 1_500, "spirit": 520, "lingfu": 50},
    },
    {
        "id": "task_9", "title": "镇压残剑古冢",
        "desc": "挑战并斩杀剑冢二重妖王「幽冥剑骨王」",
        "metric": "tomb_cleared", "target": 2,
        "reward": {"gold": 2_200, "spirit": 720, "lingfu": 60},
    },
    {
        "id": "task_10", "title": "寒渊斩猿王",
        "desc": "挑战并斩杀剑冢三重妖王「霜甲玄猿王」",
        "metric": "tomb_cleared", "target": 3,
        "reward": {"gold": 3_200, "spirit": 900, "lingfu": 75},
    },
]
