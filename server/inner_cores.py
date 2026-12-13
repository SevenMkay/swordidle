"""
SwordIdle (一剑问道) — Multi-Wave Demon King Gauntlet & Sword Guard Inner Core System (sw152).

Stdlib-only module providing:
  1. 4-Wave Demon King Battle Definitions (小怪先驱 -> 精英妖将 -> 殿前领主 -> 妖王本尊及护法)
  2. Monster Inner Core (内丹) Catalog across 6 rarity tiers (凡/灵/玄/地/天/仙)
     - Wild monsters drop monster-themed Inner Cores (basic -> epic)
     - Lieutenants / Elites drop special 地品 Inner Cores with combat passives
     - Each Sword Tomb Demon King drops its unique 天品 Boss Inner Core with signature gameplay effects
     - Ultra-rare 仙品 Mythic Core「太初混沌神丹」drops at ultra-rare rates from Demon King final wave
  3. Sword Guard Socket (引仙剑 · 剑格) stat & combat effect calculation + star-up refinement (+0★ ~ +5★)
"""
from __future__ import annotations

import random
import secrets
from typing import Any

# ---------------------------------------------------------------------------
# 1. Rarity Metadata (6 tiers: 凡品 -> 仙品)
# ---------------------------------------------------------------------------
CORE_RARITIES: dict[int, dict[str, Any]] = {
    1: {"id": "common",    "label": "凡品", "color": "#6b655a", "mult": 1.00, "salvage_spirit": 18,  "salvage_essence": 2},
    2: {"id": "uncommon",  "label": "灵品", "color": "#2b6b5c", "mult": 1.38, "salvage_spirit": 42,  "salvage_essence": 5},
    3: {"id": "rare",      "label": "玄品", "color": "#2e5c8a", "mult": 1.85, "salvage_spirit": 95,  "salvage_essence": 12},
    4: {"id": "epic",      "label": "地品", "color": "#7b3fa0", "mult": 2.45, "salvage_spirit": 210, "salvage_essence": 28},
    5: {"id": "legendary", "label": "天品", "color": "#b87618", "mult": 3.30, "salvage_spirit": 480, "salvage_essence": 65},
    6: {"id": "mythic",    "label": "仙品", "color": "#b82e24", "mult": 4.40, "salvage_spirit": 1200,"salvage_essence": 160},
}

CORE_BAG_MAX = 36
CORE_MAX_STAR = 5

# ---------------------------------------------------------------------------
# 2. Multi-Wave Demon King Gauntlet Definitions (4 Waves per Boss)
# ---------------------------------------------------------------------------
BOSS_WAVE_THEMES: dict[str, list[dict[str, Any]]] = {
    "tomb_1": [
        {"wave": 1, "role": "minion",     "role_label": "第一轮 · 妖兵先驱", "name": "枯槐藤傀群",     "hp_ratio": 0.24, "atk_mult": 0.65, "rew_ratio": 0.16, "bonus_sec": 22},
        {"wave": 2, "role": "elite",      "role_label": "第二轮 · 精英妖将", "name": "百年古槐树魅",   "hp_ratio": 0.36, "atk_mult": 0.88, "rew_ratio": 0.22, "bonus_sec": 25},
        {"wave": 3, "role": "lord",       "role_label": "第三轮 · 殿前领主", "name": "残剑林木煞领主", "hp_ratio": 0.54, "atk_mult": 1.12, "rew_ratio": 0.30, "bonus_sec": 30},
        {"wave": 4, "role": "king_guard", "role_label": "第四轮 · 妖王及护法", "name": "千年枯槐妖王 · 护法压阵", "hp_ratio": 1.00, "atk_mult": 1.32, "rew_ratio": 1.00, "bonus_sec": 0},
    ],
    "tomb_2": [
        {"wave": 1, "role": "minion",     "role_label": "第一轮 · 妖兵先驱", "name": "白骨剑卒群",     "hp_ratio": 0.24, "atk_mult": 0.68, "rew_ratio": 0.16, "bonus_sec": 22},
        {"wave": 2, "role": "elite",      "role_label": "第二轮 · 精英妖将", "name": "幽冥白骨剑将",   "hp_ratio": 0.38, "atk_mult": 0.90, "rew_ratio": 0.22, "bonus_sec": 25},
        {"wave": 3, "role": "lord",       "role_label": "第三轮 · 殿前领主", "name": "九幽斩魂领主",   "hp_ratio": 0.56, "atk_mult": 1.15, "rew_ratio": 0.30, "bonus_sec": 30},
        {"wave": 4, "role": "king_guard", "role_label": "第四轮 · 妖王及护法", "name": "幽冥剑骨王 · 双煞护法", "hp_ratio": 1.00, "atk_mult": 1.35, "rew_ratio": 1.00, "bonus_sec": 0},
    ],
    "tomb_3": [
        {"wave": 1, "role": "minion",     "role_label": "第一轮 · 妖兵先驱", "name": "寒渊霜妖群",     "hp_ratio": 0.25, "atk_mult": 0.70, "rew_ratio": 0.16, "bonus_sec": 24},
        {"wave": 2, "role": "elite",      "role_label": "第二轮 · 精英妖将", "name": "霜牙玄冰妖将",   "hp_ratio": 0.40, "atk_mult": 0.94, "rew_ratio": 0.22, "bonus_sec": 26},
        {"wave": 3, "role": "lord",       "role_label": "第三轮 · 殿前领主", "name": "冰狱裂甲领主",   "hp_ratio": 0.58, "atk_mult": 1.18, "rew_ratio": 0.30, "bonus_sec": 32},
        {"wave": 4, "role": "king_guard", "role_label": "第四轮 · 妖王及护法", "name": "霜甲玄猿王 · 寒煞护法", "hp_ratio": 1.00, "atk_mult": 1.38, "rew_ratio": 1.00, "bonus_sec": 0},
    ],
    "tomb_4": [
        {"wave": 1, "role": "minion",     "role_label": "第一轮 · 妖兵先驱", "name": "赤炎魔卒群",     "hp_ratio": 0.25, "atk_mult": 0.72, "rew_ratio": 0.16, "bonus_sec": 25},
        {"wave": 2, "role": "elite",      "role_label": "第二轮 · 精英妖将", "name": "业火炎狱妖将",   "hp_ratio": 0.40, "atk_mult": 0.96, "rew_ratio": 0.22, "bonus_sec": 28},
        {"wave": 3, "role": "lord",       "role_label": "第三轮 · 殿前领主", "name": "赤谷焚天领主",   "hp_ratio": 0.60, "atk_mult": 1.22, "rew_ratio": 0.30, "bonus_sec": 35},
        {"wave": 4, "role": "king_guard", "role_label": "第四轮 · 妖王及护法", "name": "赤炎古魔尊 · 焚天护法", "hp_ratio": 1.00, "atk_mult": 1.42, "rew_ratio": 1.00, "bonus_sec": 0},
    ],
    "tomb_5": [
        {"wave": 1, "role": "minion",     "role_label": "第一轮 · 妖兵先驱", "name": "太虚墨蛟卫群",   "hp_ratio": 0.26, "atk_mult": 0.75, "rew_ratio": 0.16, "bonus_sec": 26},
        {"wave": 2, "role": "elite",      "role_label": "第二轮 · 精英妖将", "name": "鸿蒙玄鳞妖将",   "hp_ratio": 0.42, "atk_mult": 1.00, "rew_ratio": 0.22, "bonus_sec": 30},
        {"wave": 3, "role": "lord",       "role_label": "第三轮 · 殿前领主", "name": "太虚镇渊领主",   "hp_ratio": 0.62, "atk_mult": 1.25, "rew_ratio": 0.30, "bonus_sec": 38},
        {"wave": 4, "role": "king_guard", "role_label": "第四轮 · 妖王及护法", "name": "太虚玄墨蛟龙 · 龙卫护法", "hp_ratio": 1.00, "atk_mult": 1.46, "rew_ratio": 1.00, "bonus_sec": 0},
    ],
}


def get_boss_waves(boss_id: str, boss_name: str = "剑冢妖王") -> list[dict[str, Any]]:
    waves = BOSS_WAVE_THEMES.get(boss_id)
    if waves:
        return [dict(w) for w in waves]
    return [
        {"wave": 1, "role": "minion",     "role_label": "第一轮 · 妖兵先驱", "name": f"{boss_name}前锋群",   "hp_ratio": 0.24, "atk_mult": 0.65, "rew_ratio": 0.16, "bonus_sec": 22},
        {"wave": 2, "role": "elite",      "role_label": "第二轮 · 精英妖将", "name": f"{boss_name}精英将",   "hp_ratio": 0.36, "atk_mult": 0.88, "rew_ratio": 0.22, "bonus_sec": 25},
        {"wave": 3, "role": "lord",       "role_label": "第三轮 · 殿前领主", "name": f"{boss_name}殿前领主", "hp_ratio": 0.54, "atk_mult": 1.12, "rew_ratio": 0.30, "bonus_sec": 30},
        {"wave": 4, "role": "king_guard", "role_label": "第四轮 · 妖王及护法", "name": f"{boss_name} · 护法压阵", "hp_ratio": 1.00, "atk_mult": 1.32, "rew_ratio": 1.00, "bonus_sec": 0},
    ]


# ---------------------------------------------------------------------------
# 3. Monster Inner Core (内丹) Templates & Special Effects
# ---------------------------------------------------------------------------
WILD_CORE_THEMES: list[dict[str, Any]] = [
    {"key": "wood",    "keywords": ("枯木", "槐", "木", "青竹", "稻草"), "name": "青木灵丹", "flavor": "草木妖精凝聚的温润青丹，偏重气血生机", "stat_bias": "hp"},
    {"key": "water",   "keywords": ("蟾", "溪", "潭", "寒", "冰", "霜"), "name": "寒渊水丹", "flavor": "水泽寒妖所凝清冽内丹，偏重护体与剑意", "stat_bias": "def"},
    {"key": "shadow",  "keywords": ("狸", "影", "魅", "蛛", "风"),       "name": "幽影煞丹", "flavor": "山林迅捷妖兽所结灵丹，偏重会心与剑速", "stat_bias": "crit"},
    {"key": "blade",   "keywords": ("剑", "骨", "冢", "尸", "傀"),       "name": "古剑煞丹", "flavor": "浸染古剑冢锋芒的妖丹，偏重锋锐攻伐",   "stat_bias": "atk"},
    {"key": "fire",    "keywords": ("赤", "炎", "火", "魔", "焚"),       "name": "赤煞火丹", "flavor": "炽热火行妖魔凝结的烈丹，偏重爆发剑伤", "stat_bias": "atk"},
    {"key": "void",    "keywords": ("太虚", "鸿蒙", "龙", "石", "星"),   "name": "太虚星丹", "flavor": "星渊古兽所蕴玄奥内丹，攻防兼修",       "stat_bias": "all"},
]

SPECIAL_EPIC_CORES: list[dict[str, Any]] = [
    {
        "tpl_id": "core_blood_leech",
        "name": "血煞噬魂丹",
        "rarity": 4,
        "source": "妖将/领主特殊内丹",
        "effect_id": "blood_siphon",
        "effect_name": "嗜血续航",
        "effect_desc": "每次挥剑吸血 +2.0%，回血丹药疗效 +15%",
        "bonuses": {"atk_pct": 8.0, "hp_pct": 10.0, "lifesteal_pct": 2.0, "pill_heal_pct": 15.0},
    },
    {
        "tpl_id": "core_swift_echo",
        "name": "疾风剑影丹",
        "rarity": 4,
        "source": "妖将/领主特殊内丹",
        "effect_id": "swift_echo",
        "effect_name": "连影追击",
        "effect_desc": "攻速 +12%，挥剑有 18% 概率触发剑气追击（+60% 额外剑伤）",
        "bonuses": {"atk_pct": 9.0, "atk_speed": 12.0, "crit_pct": 4.0, "echo_chance": 0.18, "echo_mult": 0.60},
    },
    {
        "tpl_id": "core_armor_break",
        "name": "碎星破甲丹",
        "rarity": 4,
        "source": "妖将/领主特殊内丹",
        "effect_id": "boss_breaker",
        "effect_name": "裂甲穿心",
        "effect_desc": "暴击率 +8%，对剑冢妖王及领主额外增伤 +16%",
        "bonuses": {"atk_pct": 10.0, "crit_pct": 8.0, "boss_dmg_pct": 16.0},
    },
]

BOSS_KING_CORES: dict[str, dict[str, Any]] = {
    "tomb_1": {
        "tpl_id": "core_king_huai",
        "name": "枯槐万木王丹",
        "rarity": 5,
        "source": "千年枯槐妖王 · 本源王丹",
        "effect_id": "evergreen_vitality",
        "effect_name": "生生不息",
        "effect_desc": "每击回复 2.8% 最大气血，且所有回血丹药疗效 +30%（多轮攻坚续航神丹）",
        "bonuses": {"atk_pct": 12.0, "hp_pct": 18.0, "def_pct": 10.0, "hit_heal_pct": 2.8, "pill_heal_pct": 30.0},
    },
    "tomb_2": {
        "tpl_id": "core_king_bone",
        "name": "幽冥剑骨王丹",
        "rarity": 5,
        "source": "幽冥剑骨王 · 本源王丹",
        "effect_id": "bone_executioner",
        "effect_name": "剑骨噬甲",
        "effect_desc": "暴击 +12%、暴伤 +25%，对妖王与精英额外增伤 +24%",
        "bonuses": {"atk_pct": 15.0, "crit_pct": 12.0, "crit_dmg_pct": 25.0, "boss_dmg_pct": 24.0},
    },
    "tomb_3": {
        "tpl_id": "core_king_ape",
        "name": "霜甲玄猿王丹",
        "rarity": 5,
        "source": "霜甲玄猿王 · 本源王丹",
        "effect_id": "frost_aegis",
        "effect_name": "玄冰护罡",
        "effect_desc": "防御 +22%、全局减伤 +12%，受击自动恢复 6% 剑意并反震寒霜",
        "bonuses": {"atk_pct": 12.0, "hp_pct": 16.0, "def_pct": 22.0, "dr_pct": 12.0, "thorns_intent": 6},
    },
    "tomb_4": {
        "tpl_id": "core_king_cinder",
        "name": "赤炎焚天王丹",
        "rarity": 5,
        "source": "赤炎古魔尊 · 本源王丹",
        "effect_id": "cinder_nova",
        "effect_name": "业火焚霄",
        "effect_desc": "绝技与万剑归宗伤害 +35%，挥剑 25% 概率引爆业火追加 +55% 剑伤",
        "bonuses": {"atk_pct": 18.0, "crit_pct": 8.0, "skill_dmg_pct": 35.0, "echo_chance": 0.25, "echo_mult": 0.55},
    },
    "tomb_5": {
        "tpl_id": "core_king_jiao",
        "name": "太虚蛟龙王丹",
        "rarity": 5,
        "source": "太虚玄墨蛟龙 · 本源王丹",
        "effect_id": "dragon_dominion",
        "effect_name": "龙威破界",
        "effect_desc": "攻血防全属性 +16%，剑意充能 +35%，稀世材料与内丹掉率 +25%",
        "bonuses": {"atk_pct": 16.0, "hp_pct": 16.0, "def_pct": 16.0, "intent_gain_pct": 35.0, "rare_drop_pct": 25.0, "exp_pct": 15.0},
    },
}

MYTHIC_CORE_TPL: dict[str, Any] = {
    "tpl_id": "core_mythic_taichu",
    "name": "太初混沌神丹",
    "rarity": 6,
    "source": "鸿蒙剑冢 · 极稀仙品神丹",
    "effect_id": "taichu_domain",
    "effect_name": "太初剑域",
    "effect_desc": "全属性 +24% · 吸血 3.5% · 对妖王与绝技增伤 +32% · 丹药疗效 +25% · 稀材与内丹掉率 +35%",
    "bonuses": {
        "atk_pct": 24.0,
        "hp_pct": 24.0,
        "def_pct": 20.0,
        "crit_pct": 10.0,
        "lifesteal_pct": 3.5,
        "boss_dmg_pct": 32.0,
        "skill_dmg_pct": 32.0,
        "pill_heal_pct": 25.0,
        "rare_drop_pct": 35.0,
        "exp_pct": 20.0,
    },
}


def _pick_wild_theme(mob_name: str) -> dict[str, Any]:
    s = str(mob_name or "")
    for th in WILD_CORE_THEMES:
        if any(k in s for k in th["keywords"]):
            return th
    return WILD_CORE_THEMES[0]


def spawn_wild_inner_core(mob_name: str, realm_stage: int, rarity: int) -> dict[str, Any]:
    r = max(1, min(4, int(rarity)))
    if r == 4:
        tpl = random.choice(SPECIAL_EPIC_CORES)
        return _materialize_special_core(tpl, realm_stage)

    th = _pick_wild_theme(mob_name)
    rm = CORE_RARITIES[r]
    st_scale = 1.0 + max(0, int(realm_stage)) * 0.28
    mult = float(rm["mult"]) * st_scale
    flat_atk = max(2, int(round(3.5 * mult)))
    flat_hp = max(15, int(round(24.0 * mult)))
    flat_def = max(1, int(round(2.2 * mult)))

    bonuses: dict[str, Any] = {
        "flat_atk": flat_atk,
        "flat_hp": flat_hp,
        "flat_def": flat_def,
        "atk_pct": round(1.8 * rm["mult"], 1),
        "hp_pct": round(2.2 * rm["mult"], 1),
    }
    bias = th["stat_bias"]
    if bias == "hp":
        bonuses["hp_pct"] = round(bonuses["hp_pct"] + 2.5 * r, 1)
        bonuses["flat_hp"] = int(round(flat_hp * 1.35))
    elif bias == "def":
        bonuses["def_pct"] = round(3.0 * r, 1)
        bonuses["flat_def"] = int(round(flat_def * 1.45))
    elif bias == "crit":
        bonuses["crit_pct"] = round(1.5 * r, 1)
        bonuses["atk_speed"] = round(2.0 * r, 1)
    elif bias == "atk":
        bonuses["atk_pct"] = round(bonuses["atk_pct"] + 2.2 * r, 1)
        bonuses["flat_atk"] = int(round(flat_atk * 1.30))
    else:
        bonuses["exp_pct"] = round(2.5 * r, 1)
        bonuses["crit_pct"] = round(1.2 * r, 1)

    prefix = "" if r == 1 else ("凝灵" if r == 2 else "精纯")
    return {
        "id": f"core_{secrets.token_hex(4)}",
        "tpl_id": f"wild_{th['key']}_r{r}",
        "name": f"{prefix}{th['name']}",
        "rarity": r,
        "rarity_label": rm["label"],
        "color": rm["color"],
        "star": 0,
        "source": f"{mob_name}掉落",
        "effect_id": "",
        "effect_name": "",
        "effect_desc": th["flavor"],
        "bonuses": bonuses,
    }


def _materialize_special_core(tpl: dict[str, Any], realm_stage: int) -> dict[str, Any]:
    r = int(tpl["rarity"])
    rm = CORE_RARITIES.get(r, CORE_RARITIES[4])
    st_scale = 1.0 + max(0, int(realm_stage)) * 0.32
    mult = float(rm["mult"]) * st_scale
    bonuses = dict(tpl.get("bonuses") or {})
    bonuses["flat_atk"] = max(8, int(round(5.5 * mult)))
    bonuses["flat_hp"] = max(60, int(round(38.0 * mult)))
    bonuses["flat_def"] = max(5, int(round(3.5 * mult)))
    return {
        "id": f"core_{secrets.token_hex(4)}",
        "tpl_id": str(tpl["tpl_id"]),
        "name": str(tpl["name"]),
        "rarity": r,
        "rarity_label": rm["label"],
        "color": rm["color"],
        "star": 0,
        "source": str(tpl.get("source") or "秘境奇珍"),
        "effect_id": str(tpl.get("effect_id") or ""),
        "effect_name": str(tpl.get("effect_name") or ""),
        "effect_desc": str(tpl.get("effect_desc") or ""),
        "bonuses": bonuses,
    }


def spawn_boss_inner_core(boss_id: str, realm_stage: int, mythic: bool = False) -> dict[str, Any]:
    if mythic:
        return _materialize_special_core(MYTHIC_CORE_TPL, max(realm_stage, 4))
    tpl = BOSS_KING_CORES.get(boss_id) or BOSS_KING_CORES["tomb_1"]
    return _materialize_special_core(tpl, realm_stage)


def compute_core_effective_bonuses(core: dict[str, Any] | None) -> dict[str, Any]:
    """Compute effective stat & gameplay-effect totals from the socketed Sword Guard Core (scaled by star 0..5)."""
    out: dict[str, Any] = {
        "flat_atk": 0,
        "flat_hp": 0,
        "flat_def": 0,
        "atk_pct": 0.0,
        "hp_pct": 0.0,
        "def_pct": 0.0,
        "crit_pct": 0.0,
        "crit_dmg_pct": 0.0,
        "atk_speed": 0.0,
        "lifesteal_pct": 0.0,
        "hit_heal_pct": 0.0,
        "pill_heal_pct": 0.0,
        "boss_dmg_pct": 0.0,
        "skill_dmg_pct": 0.0,
        "dr_pct": 0.0,
        "thorns_intent": 0,
        "echo_chance": 0.0,
        "echo_mult": 0.0,
        "intent_gain_pct": 0.0,
        "rare_drop_pct": 0.0,
        "exp_pct": 0.0,
        "effect_id": "",
        "effect_name": "",
        "effect_desc": "",
    }
    if not isinstance(core, dict):
        return out
    star = max(0, min(CORE_MAX_STAR, int(core.get("star", 0))))
    star_mult = 1.0 + star * 0.20
    raw = core.get("bonuses") or {}
    for k in ("flat_atk", "flat_hp", "flat_def", "thorns_intent"):
        if k in raw:
            out[k] = int(round(float(raw[k]) * star_mult))
    for k in (
        "atk_pct", "hp_pct", "def_pct", "crit_pct", "crit_dmg_pct", "atk_speed",
        "lifesteal_pct", "hit_heal_pct", "pill_heal_pct", "boss_dmg_pct",
        "skill_dmg_pct", "dr_pct", "intent_gain_pct", "rare_drop_pct", "exp_pct",
    ):
        if k in raw:
            out[k] = round(float(raw[k]) * star_mult, 2)
    if "echo_chance" in raw:
        out["echo_chance"] = min(0.55, round(float(raw["echo_chance"]) * (1.0 + star * 0.12), 3))
    if "echo_mult" in raw:
        out["echo_mult"] = round(float(raw["echo_mult"]) * (1.0 + star * 0.12), 2)
    out["effect_id"] = str(core.get("effect_id") or "")
    out["effect_name"] = str(core.get("effect_name") or "")
    out["effect_desc"] = str(core.get("effect_desc") or "")
    return out


def core_stat_summary(core: dict[str, Any] | None) -> str:
    if not isinstance(core, dict):
        return "空剑格 · 待镶嵌妖兽/妖王内丹"
    eff = compute_core_effective_bonuses(core)
    parts: list[str] = []
    if eff["flat_atk"] or eff["atk_pct"]:
        parts.append(f"攻+{eff['flat_atk']}" + (f"/{eff['atk_pct']:.0f}%" if eff["atk_pct"] else ""))
    if eff["flat_hp"] or eff["hp_pct"]:
        parts.append(f"血+{eff['flat_hp']}" + (f"/{eff['hp_pct']:.0f}%" if eff["hp_pct"] else ""))
    if eff["flat_def"] or eff["def_pct"]:
        parts.append(f"防+{eff['flat_def']}" + (f"/{eff['def_pct']:.0f}%" if eff["def_pct"] else ""))
    if eff["crit_pct"]:
        parts.append(f"暴+{eff['crit_pct']:.0f}%")
    if eff["boss_dmg_pct"]:
        parts.append(f"妖王伤+{eff['boss_dmg_pct']:.0f}%")
    if eff["pill_heal_pct"]:
        parts.append(f"丹疗+{eff['pill_heal_pct']:.0f}%")
    if eff["lifesteal_pct"]:
        parts.append(f"吸血+{eff['lifesteal_pct']:.1f}%")
    if eff["rare_drop_pct"]:
        parts.append(f"稀掉+{eff['rare_drop_pct']:.0f}%")
    return " · ".join(parts[:5]) if parts else "灵蕴内丹"


def core_upgrade_cost(core: dict[str, Any]) -> dict[str, Any]:
    star = max(0, min(CORE_MAX_STAR, int(core.get("star", 0))))
    r = max(1, min(6, int(core.get("rarity", 1))))
    if star >= CORE_MAX_STAR:
        return {"maxed": True, "essence": 0, "gold": 0, "rare_mat_optional": False}
    essence = int(round((12 + star * 14) * (0.7 + r * 0.35)))
    gold = int(round((180 + star * 260) * r))
    return {
        "maxed": False,
        "next_star": star + 1,
        "essence": essence,
        "gold": gold,
        "rare_mat_required": bool(star >= 3),  # +4★ / +5★ requires 1 ultra-rare core material!
    }


def core_sort_key(c: dict[str, Any]) -> tuple:
    return (-int(c.get("rarity", 1)), -int(c.get("star", 0)), -int((c.get("bonuses") or {}).get("flat_atk", 0)), str(c.get("id", "")))
