"""SwordIdle x xxidle.com Deep Replication Catalog (sw63).

Pure Python standard library only. Single source of truth for:
- 10-realm layer EXP & breakthrough pill efficacy table (REALM_BREAK_TABLE / REALM_EXP_TABLE)
- Complete item catalog (ores, woods, herbs, fish, monster mats, meats, foods, essences, sands, ingots, tools, talismans, pastes, pills)
- Gathering nodes (mining, logging, herbalism, fishing)
- Crafting recipes (smelting, alchemy, forging tools/gear/sands/pastes, talismans, LingShan cooking)
- Five-Element Flying Sword Meridians, 10 Root Combos, and 75 Flying Sword Spells
- Heart-Method AI presets (steady / balanced / frugal), 8-step novice guide (500 gold total),
  Qingyun Daily Commissions (青云剑令), Active Chests & Merit Shop
"""
from __future__ import annotations

XX_VERSION = "sw67"

# ---------------------------------------------------------------------------
# 1. Quality Tiers
# ---------------------------------------------------------------------------

QUALITIES: dict[str, dict] = {
    "inferior":  {"id": "inferior",  "name": "劣品", "pill_name": "劣丹", "mult": 0.5, "price_mult": 0.35, "color": "#8b8579", "rank": 0},
    "common":    {"id": "common",    "name": "凡品", "pill_name": "凡丹", "mult": 1.0, "price_mult": 1.00, "color": "#3d352e", "rank": 1},
    "uncommon":  {"id": "uncommon",  "name": "良品", "pill_name": "良丹", "mult": 1.2, "price_mult": 1.45, "color": "#2f7d4f", "rank": 2},
    "rare":      {"id": "rare",      "name": "珍品", "pill_name": "珍丹", "mult": 1.5, "price_mult": 2.30, "color": "#2d689c", "rank": 3},
    "epic":      {"id": "epic",      "name": "宝品", "pill_name": "宝丹", "mult": 2.0, "price_mult": 4.20, "color": "#7b3fa0", "rank": 4},
    "legendary": {"id": "legendary", "name": "仙品", "pill_name": "仙丹", "mult": 3.0, "price_mult": 8.50, "color": "#c97a16", "rank": 5},
    "heavenly":  {"id": "heavenly",  "name": "天地级", "pill_name": "神丹", "mult": 4.2, "price_mult": 16.0, "color": "#9b1b1b", "rank": 6},
}

# Simplified Base Material Grade Labels (Phase 2: clear separation from Treasure/Catalyst tiers)
BASE_MAT_GRADE_LABELS: dict[str, str] = {
    "inferior": "劣材",
    "common":   "凡材",
    "uncommon": "良材",
    "rare":     "良材+",
    "epic":     "精材",
    "legendary":"极精材",
}

# Spirit Catalyst Tiers for the Optional 「开炉灵引槽」
SPIRIT_CATALYSTS: dict[str, dict] = {
    "gem_qingtian":       {"tier": "rare",      "tier_label": "珍品灵引", "bump_chance": 0.72, "heavenly_chance": 0.0,  "desc": "72% 概率成品 +1 阶（最高冲仙品）"},
    "gem_agate":          {"tier": "rare",      "tier_label": "珍品灵引", "bump_chance": 0.78, "heavenly_chance": 0.0,  "desc": "78% 概率成品 +1 阶（最高冲仙品）"},
    "essence_refine_dew": {"tier": "rare",      "tier_label": "珍品灵引", "bump_chance": 0.75, "heavenly_chance": 0.0,  "desc": "75% 概率成品 +1 阶（最高冲仙品）"},
    "yao_bone_t4":        {"tier": "rare",      "tier_label": "珍品灵引", "bump_chance": 0.75, "heavenly_chance": 0.0,  "desc": "四阶妖骨：75% 概率成品 +1 阶"},
    "yao_blood_t4":       {"tier": "rare",      "tier_label": "珍品灵引", "bump_chance": 0.75, "heavenly_chance": 0.0,  "desc": "四阶妖血：75% 概率成品 +1 阶"},
    "yao_scale_t4":       {"tier": "rare",      "tier_label": "珍品灵引", "bump_chance": 0.78, "heavenly_chance": 0.0,  "desc": "四阶魔鳞：78% 概率成品 +1 阶"},
    "gem_pearl":          {"tier": "epic",      "tier_label": "宝品灵引", "bump_chance": 1.00, "heavenly_chance": 0.12, "legendary_heavenly_chance": 0.25, "desc": "凡→仙必+1阶（宝品12%共鸣天地）；仙品冲天地 25%（限1次，败则锁资格）"},
    "gem_star":           {"tier": "epic",      "tier_label": "宝品灵引", "bump_chance": 1.00, "heavenly_chance": 0.12, "legendary_heavenly_chance": 0.25, "desc": "凡→仙必+1阶（宝品12%共鸣天地）；仙品冲天地 25%（限1次，败则锁资格）"},
    "exotic_ice":         {"tier": "epic",      "tier_label": "宝品灵引", "bump_chance": 1.00, "heavenly_chance": 0.12, "legendary_heavenly_chance": 0.25, "desc": "凡→仙必+1阶（宝品12%共鸣天地）；仙品冲天地 25%（限1次，败则锁资格）"},
    "exotic_soil":        {"tier": "epic",      "tier_label": "宝品灵引", "bump_chance": 1.00, "heavenly_chance": 0.12, "legendary_heavenly_chance": 0.25, "desc": "凡→仙必+1阶（宝品12%共鸣天地）；仙品冲天地 25%（限1次，败则锁资格）"},
    "yao_heart_t5":       {"tier": "epic",      "tier_label": "宝品灵引", "bump_chance": 1.00, "heavenly_chance": 0.15, "legendary_heavenly_chance": 0.28, "desc": "五阶妖皇心：必+1阶；仙品冲天地 28%（限1次，败则锁资格）"},
    "yao_horn_t5":        {"tier": "epic",      "tier_label": "宝品灵引", "bump_chance": 1.00, "heavenly_chance": 0.15, "legendary_heavenly_chance": 0.30, "desc": "五阶真龙角：必+1阶；仙品冲天地 30%（限1次，败则锁资格）"},
    "yao_feather_t5":     {"tier": "epic",      "tier_label": "宝品灵引", "bump_chance": 1.00, "heavenly_chance": 0.15, "legendary_heavenly_chance": 0.28, "desc": "五阶凰羽：必+1阶；仙品冲天地 28%（限1次，败则锁资格）"},
    "core_taichu_marrow":      {"tier": "legendary", "tier_label": "仙品灵引", "bump_chance": 1.00, "heavenly_chance": 1.00, "desc": "配仙品原器/全仙底料 100% 必成【天地级】；宝品则保底仙品并 35% 冲天地！"},
    "core_chaos_star":         {"tier": "legendary", "tier_label": "仙品灵引", "bump_chance": 1.00, "heavenly_chance": 1.00, "desc": "配仙品原器/全仙底料 100% 必成【天地级】；宝品则保底仙品并 35% 冲天地！"},
    "core_thunder_crystal":    {"tier": "legendary", "tier_label": "仙品灵引", "bump_chance": 1.00, "heavenly_chance": 1.00, "desc": "配仙品原器/全仙底料 100% 必成【天地级】；宝品则保底仙品并 35% 冲天地！"},
    "universal_taixu_crystal": {"tier": "legendary", "tier_label": "仙品灵引", "bump_chance": 1.00, "heavenly_chance": 1.00, "desc": "万能仙材作灵引：配仙品原器/全仙底料 100% 必成【天地级】，其余保底仙品概率冲天地！"},
}

QUALITY_ORDER: list[str] = ["inferior", "common", "uncommon", "rare", "epic", "legendary"]

# ---------------------------------------------------------------------------
# 2. 10-Realm Breakthrough Table (Manual Layer Breakthrough + Major Tribulation)
# ---------------------------------------------------------------------------


def _curve(layers: int, start: int, end: int, step_round: int) -> list[int]:
    if layers <= 1:
        return [start]
    ratio = (float(end) / float(start)) ** (1.0 / float(layers - 1))
    out: list[int] = []
    for i in range(layers):
        val = start * (ratio ** i)
        rounded = int(round(val / float(step_round)) * step_round)
        if out and rounded <= out[-1]:
            rounded = out[-1] + step_round
        out.append(rounded)
    out[0] = start
    out[-1] = end
    return out


REALM_BREAK_TABLE: dict[int, dict] = {
    0: {
        "stage": 0,
        "name": "炼体境",
        "layers": 9,
        "exps": [150, 225, 300, 400, 550, 750, 1050, 1450, 1950],
        "efficacy": [1, 1, 1, 2, 2, 2, 3, 3, 0],  # 0 => major tribulation
        "break_pill": "pill_break_t0",
        "trib_pill": "pill_trib_t1",
        "stage_mult": 1.0,
        "base_mp": 50,
        "layer_mp": 5,
        "stack_pill_cap": 10,
    },
    1: {
        "stage": 1,
        "name": "炼气境",
        "layers": 9,
        "exps": [250, 375, 500, 750, 1125, 1625, 2250, 3000, 4000],
        "efficacy": [1, 1, 2, 2, 3, 3, 4, 4, 0],
        "break_pill": "pill_break_t1",
        "trib_pill": "pill_trib_t2",
        "stage_mult": 1.35,
        "base_mp": 90,
        "layer_mp": 8,
        "stack_pill_cap": 10,
    },
    2: {
        "stage": 2,
        "name": "筑基境",
        "layers": 9,
        "exps": [6120, 6620, 7200, 7800, 8450, 9180, 9950, 10780, 11680],
        "efficacy": [1, 1, 4, 1, 1, 5, 1, 1, 0],
        "break_pill": "pill_break_t2",
        "trib_pill": "pill_trib_t3",
        "stage_mult": 4.2,
        "base_mp": 180,
        "layer_mp": 14,
        "stack_pill_cap": 30,
    },
    3: {
        "stage": 3,
        "name": "金丹境",
        "layers": 12,
        "exps": _curve(12, 23250, 43000, 250),
        "efficacy": [1, 1, 2, 4, 1, 1, 2, 5, 1, 1, 3, 0],
        "break_pill": "pill_break_t3",
        "trib_pill": "pill_trib_t4",
        "stage_mult": 7.75,
        "base_mp": 220,
        "layer_mp": 14,
        "stack_pill_cap": 60,
    },
    4: {
        "stage": 4,
        "name": "元婴境",
        "layers": 15,
        "exps": _curve(15, 73750, 137000, 250),
        "efficacy": [1, 1, 2, 2, 4, 1, 1, 2, 2, 5, 1, 1, 2, 3, 0],
        "break_pill": "pill_break_t4",
        "trib_pill": "pill_trib_t5",
        "stage_mult": 17.1,
        "base_mp": 340,
        "layer_mp": 18,
        "stack_pill_cap": 90,
    },
    5: {
        "stage": 5,
        "name": "化神境",
        "layers": 18,
        "exps": _curve(18, 137500, 287500, 1000),
        "efficacy": [1, 1, 2, 2, 3, 4, 1, 1, 2, 2, 3, 5, 1, 1, 2, 2, 4, 0],
        "break_pill": "pill_break_t5",
        "trib_pill": "pill_trib_t6",
        "stage_mult": 24.0,
        "base_mp": 500,
        "layer_mp": 24,
        "stack_pill_cap": 90,
    },
    6: {
        "stage": 6,
        "name": "炼虚境",
        "layers": 18,
        "exps": _curve(18, 295000, 655000, 2500),
        "efficacy": [1, 1, 2, 2, 3, 4, 1, 1, 2, 2, 3, 5, 1, 1, 2, 2, 4, 0],
        "break_pill": "pill_break_t5",
        "trib_pill": "pill_trib_t6",
        "stage_mult": 37.9,
        "base_mp": 720,
        "layer_mp": 32,
        "stack_pill_cap": 90,
    },
    7: {
        "stage": 7,
        "name": "合体境",
        "layers": 18,
        "exps": _curve(18, 655000, 1437500, 5000),
        "efficacy": [1, 1, 2, 2, 3, 4, 1, 1, 2, 2, 3, 5, 1, 1, 2, 2, 4, 0],
        "break_pill": "pill_break_t6",
        "trib_pill": "pill_trib_t7",
        "stage_mult": 66.6,
        "base_mp": 1020,
        "layer_mp": 42,
        "stack_pill_cap": 90,
    },
    8: {
        "stage": 8,
        "name": "大乘境",
        "layers": 18,
        "exps": _curve(18, 1325000, 2812500, 10000),
        "efficacy": [1, 1, 2, 2, 3, 4, 1, 1, 2, 2, 3, 5, 1, 1, 2, 2, 4, 0],
        "break_pill": "pill_break_t6",
        "trib_pill": "pill_trib_t7",
        "stage_mult": 110.0,
        "base_mp": 1450,
        "layer_mp": 56,
        "stack_pill_cap": 90,
    },
    9: {
        "stage": 9,
        "name": "渡劫境",
        "layers": 9,
        "exps": _curve(9, 4062500, 8125000, 25000),
        "efficacy": [2, 2, 3, 3, 4, 4, 5, 6, 0],
        "break_pill": "pill_break_t6",
        "trib_pill": "pill_trib_t7",
        "stage_mult": 147.2,
        "base_mp": 2000,
        "layer_mp": 80,
        "stack_pill_cap": 90,
    },
}

# Alias matching blueprint name
REALM_EXP_TABLE = REALM_BREAK_TABLE


def get_layer_exp(stage: int, sub_layer: int) -> int:
    s = max(0, min(9, int(stage)))
    exps = REALM_BREAK_TABLE[s]["exps"]
    idx = max(0, min(len(exps) - 1, int(sub_layer) - 1))
    return int(exps[idx])


def get_layer_efficacy(stage: int, sub_layer: int) -> int:
    s = max(0, min(9, int(stage)))
    effs = REALM_BREAK_TABLE[s]["efficacy"]
    idx = max(0, min(len(effs) - 1, int(sub_layer) - 1))
    return int(effs[idx])


def get_remaining_realm_exp(stage: int, sub_layer: int) -> int:
    """Maximum overflow EXP retained within the current major realm."""
    s = max(0, min(9, int(stage)))
    exps = REALM_BREAK_TABLE[s]["exps"]
    idx = max(0, min(len(exps) - 1, int(sub_layer) - 1))
    return int(sum(exps[idx:]))


# ---------------------------------------------------------------------------
# 3. Full Item Catalog
# ---------------------------------------------------------------------------

def _item(
    iid: str,
    name: str,
    cat: str,
    tier: int,
    price: int,
    desc: str,
    **extra: object,
) -> tuple[str, dict]:
    d: dict = {
        "id": iid,
        "name": name,
        "cat": cat,
        "tier": tier,
        "price": price,
        "desc": desc,
    }
    d.update(extra)
    return iid, d


ITEMS: dict[str, dict] = dict([
    # Ores
    _item("copper_ore",        "赤铜矿",   "ore", 1,  4, "青云山脉常见的赤铜矿石，可熔炼青铜锭"),
    _item("tin_ore",           "白锡矿",   "ore", 1,  5, "润泽洁白的锡矿石，与赤铜合炼成青铜锭"),
    _item("iron_ore",          "精铁矿",   "ore", 2, 10, "质地坚韧的精铁矿，锻造铁器与飞剑之基"),
    _item("dark_iron_ore",     "玄铁矿石", "ore", 3, 22, "蕴含寒煞灵气的玄铁矿，铸造高阶剑器"),
    _item("spirit_silver_ore", "秘银矿",   "ore", 4, 42, "通体流转灵光的秘银矿石，筑基以上珍材"),
    _item("star_iron_ore",     "星辰铁",   "ore", 5, 78, "天外陨星所化奇铁，炼制仙品剑器的极品矿料"),
    _item("immortal_jade_ore", "仙髓玉矿", "ore", 5, 145, "元婴以上高境灵脉深处孕育的仙髓奇矿，炼器与仙阶丹炉珍材"),
    # Woods
    _item("pine_wood",          "灵松木", "wood", 1,  4, "林间轻灵松木，炼丹柴火与制符良材"),
    _item("birch_wood",         "灵桦木", "wood", 2, 10, "纹理细密的灵桦木，适合温火炼丹与工具柄"),
    _item("green_bamboo",       "青竹",   "wood", 3, 20, "幽篁灵竹，清气逼人，炼制高阶丹药与法器"),
    _item("ancient_sandalwood", "古檀木", "wood", 4, 40, "百年灵檀古木，异香凝神"),
    _item("thunder_wood",       "雷击木", "wood", 5, 75, "历经九霄天雷淬炼的奇木，蕴含辟邪雷意"),
    _item("void_spirit_wood",   "太虚神木", "wood", 5, 140, "吸纳太虚星辉的万年神木，化神以上炼丹神火主薪"),
    # Herbs
    _item("spirit_grass",      "灵草",   "herb", 1,  4, "天地灵气滋养的基础药草，炼制聚气丹与回春丹"),
    _item("cloud_flower",      "云花",   "herb", 2, 11, "生于云雾崖畔的素白灵花，炼气期主药"),
    _item("red_ganoderma",     "赤芝",   "herb", 3, 24, "赤红如霞的灵芝，炼制筑基丹药与回春大丹"),
    _item("nine_leaf_ginseng", "九叶参", "herb", 4, 48, "九叶舒展的千年灵参，金丹元婴期炼丹要药"),
    _item("heaven_lotus",      "天灵芝", "herb", 5, 90, "采日月精华而成的灵芝奇珍，可入结婴宝丹"),
    _item("dragon_marrow_herb","龙髓灵芝", "herb", 5, 155, "元婴境龙脉滋养千年的灵芝，炼制元婴/化神丹药的核心主药"),
    _item("phoenix_lotus",     "涅槃青莲", "herb", 5, 260, "化神以上秘境方生的绝世圣莲，炼虚/合体/飞升丹药主药"),
    # Fish (can substitute herbs for breakthrough pills & high-tier LingShan foods)
    _item("spirit_crucian", "灵鲫",     "fish", 1,  5, "墨溪浅滩的灵鱼，可替代灵草炼制晋阶丹与一阶灵膳"),
    _item("spirit_carp",    "灵鲤",     "fish", 2, 13, "鳞泛金纹的灵鲤，可入炼气/筑基晋阶丹与二阶灵膳"),
    _item("silver_trout",   "银鳟",     "fish", 3, 26, "寒潭深处的灵鱼，灵气充沛可替高阶药草与三阶灵膳"),
    _item("gold_carp",      "金鳞灵鱼", "fish", 4, 52, "星渊灵池所产金鳞灵鱼，百味堂高阶灵膳核心食材"),
    _item("taixu_fish",     "太虚龙鱼", "fish", 5, 96, "太虚仙瀑孕育的灵鱼珍品，烹制金丹顶级龙鱼宴"),
    # Special & Monster materials
    _item("cinnabar",    "朱砂",     "mat", 2, 18, "【非仅限购买】洞府·采矿 Lv.6「丹砂古矿」直接主产，且挖任意矿脉均有 12%~15% 概率伴生；用于画符、炼制破境丹、灵饰与提炼火晶"),
    _item("beast_bone",  "兽骨",     "mat", 1,  6, "低阶妖兽遗骨，可炼制淬火砂与锻造辅材"),
    _item("beast_hide",  "兽皮",     "mat", 1,  6, "韧性十足的妖兽皮，缝制道袍与护具"),
    _item("beast_meat",  "兽肉",     "mat", 1,  6, "炼体期妖兽鲜肉，剑厨烹制灵膳增幅剑艺修习"),
    _item("hard_bone",   "坚兽骨",   "mat", 2, 15, "炼气期妖兽硬骨，蕴含灵力"),
    _item("hard_hide",   "坚兽皮",   "mat", 2, 15, "坚韧厚实的妖兽皮甲材料"),
    _item("hard_meat",   "坚兽肉",   "mat", 2, 15, "炼气期妖兽精肉，可烹制二阶玄火灵肉炙"),
    _item("spirit_bone", "灵兽骨",   "mat", 3, 34, "筑基期灵兽骨骼，锻造高阶法器"),
    _item("spirit_hide", "灵兽皮",   "mat", 3, 34, "流转灵纹的灵兽皮"),
    _item("spirit_meat", "灵兽肉",   "mat", 3, 34, "筑基以上灵兽宝肉，灵气充沛"),
    # T4 / T5 Demon King & High-Tier Monster Materials (sw152/sw158: forgeable, catalyst, & directly usable!)
    _item("yao_bone_t4",  "玄煞妖骨", "mat", 4, 180, "四阶妖骨：可锻造「玄煞妖骨剑」、作开炉珍品灵引，或直接使用化为剑格丹髓+18与淬剑灵韵+120", temper_xp=120, core_essence_gain=18),
    _item("yao_blood_t4", "赤渊妖血", "mat", 4, 195, "四阶妖血：可炼制「赤渊妖血回春丹×3」、作开炉珍品灵引，或直接使用化为剑格丹髓+18与淬剑灵韵+120", temper_xp=120, core_essence_gain=18),
    _item("yao_scale_t4", "星渊魔鳞", "mat", 4, 210, "四阶魔鳞：可锻造「星渊魔鳞甲」、作开炉珍品灵引，或直接使用化为剑格丹髓+18与淬剑灵韵+120", temper_xp=120, core_essence_gain=18),
    _item("yao_heart_t5",   "太虚妖皇心", "mat", 5, 520, "五阶妖皇心：可锻造「太虚龙凰剑」、作开炉宝品灵引，或直接使用化为剑格丹髓+45与淬剑灵韵+280", temper_xp=280, core_essence_gain=45, rare_drop=True),
    _item("yao_horn_t5",    "鸿蒙真龙角", "mat", 5, 580, "五阶真龙角：可锻造「太虚龙凰剑」、作开炉宝品灵引，或直接使用化为剑格丹髓+45与淬剑灵韵+280", temper_xp=280, core_essence_gain=45, rare_drop=True),
    _item("yao_feather_t5", "焚天凰羽",   "mat", 5, 550, "五阶凰羽：可锻造「太虚龙凰剑」、作开炉宝品灵引，或直接使用化为剑格丹髓+45与淬剑灵韵+280", temper_xp=280, core_essence_gain=45, rare_drop=True),
    # Ultra-Rare Mythic Core Materials (极极极稀有核心材料 · 妖王攻坚/领主极低概率掉落)
    _item("core_taichu_marrow",   "太初剑髓", "exotic", 5, 2400, "【极稀世核心材料】鸿蒙初开所凝一缕太初剑髓，可在引仙剑「剑格」处淬炼升星任意内丹，或直接投剑淬锋（+460灵韵）", temper_xp=460, rare_drop=True),
    _item("core_chaos_star",      "混沌星核", "exotic", 5, 2800, "【极稀世核心材料】万妖陨落方有一线机缘诞生的混沌星核，蕴藏周天星轨之力，用于引仙剑格核心升星或大幅淬剑（+520灵韵）", temper_xp=520, rare_drop=True),
    _item("core_thunder_crystal", "天劫雷晶", "exotic", 5, 2600, "【极稀世核心材料】九霄神雷劈落妖王残骸结晶而成，引仙剑格淬丹必备至宝，亦可直接淬剑（+480灵韵）", temper_xp=480, rare_drop=True),
    _item("universal_taixu_crystal", "太虚混元晶", "exotic", 5, 3600, "【万能仙材 · 必为仙品】开炉可一键替代任意缺失基础材料并视作最高精材；亦可作为仙品灵引冲击天地级神兵或淬剑（+600灵韵）", temper_xp=600, rare_drop=True, universal_mat=True),
    _item("jade_shard",  "玉简残片", "mat", 2, 22, "记载古剑修心得的玉简碎片，可悟道或交易"),
    _item("essence_refine_dew", "凝品灵露", "mat", 3, 55, "洞府炼制与锻造时的稀有凝品露，使用可获高品灵韵"),
    # Five-Element Essences
    _item("ess_metal", "金精", "essence", 2, 16, "凝练锋锐金行之气的剑元", element="metal"),
    _item("ess_wood",  "木灵", "essence", 2, 16, "蕴含生机木行之气的剑元", element="wood"),
    _item("ess_water", "水魄", "essence", 2, 16, "澄澈寒冽水行之气的剑元", element="water"),
    _item("ess_fire",  "火晶", "essence", 2, 16, "炽烈焚焰火行之气的剑元", element="fire"),
    _item("ess_earth", "土髓", "essence", 2, 16, "厚重沉凝土行之气的剑元", element="earth"),
    # Enhancement Sands
    _item("sand_t1", "淬火砂", "sand", 1, 14, "强化一阶装备与本命飞剑的灵砂", enhance_tier=1),
    _item("sand_t2", "精钢砂", "sand", 2, 32, "强化二阶装备与高阶飞剑的精砂", enhance_tier=2),
    _item("sand_t3", "玄晶砂", "sand", 3, 68, "强化三阶以上装备的玄晶灵砂", enhance_tier=3),
    # Ingots
    _item("bronze_ingot",    "青铜锭", "ingot", 1, 16,  "赤铜与白锡熔铸而成，可锻造本命飞剑与一阶器具"),
    _item("iron_ingot",      "铁锭",   "ingot", 2, 36,  "百炼精铁锭，用于中阶锻剑与二阶器具"),
    _item("dark_iron_ingot", "玄铁锭", "ingot", 3, 76,  "玄铁熔铸而成的重锭，筑基期锻造三阶神兵必备"),
    _item("mithril_ingot",   "秘银锭", "ingot", 4, 155, "秘银矿与古檀炭火熔铸而成，金丹期锻造四阶太虚神兵与灵饰必备"),
    _item("star_ingot",      "星辰锭", "ingot", 5, 290, "星辰铁借雷击木淬炼而成的仙锭，高阶神兵与五阶工坊温养重料"),
    # 五艺采集工具（一阶~三阶洞府锻造 + 四阶~五阶高难稀世掉落；基础数值 × 品质倍率 0.85x~1.90x）
    _item("pick_bronze",   "青铜矿镐", "tool", 1, 30, "一阶锻造 · 基础采矿提速 +8%，高品产出 +1%（随品质最高 +15.2% / +1.9%）", tool_slot="mine", speed_bonus=0.08, quality_bonus=0.01),
    _item("pick_iron",     "精铁矿镐", "tool", 2, 75, "二阶锻造 · 基础采矿提速 +16%，高品产出 +3%（随品质最高 +30.4% / +5.7%）", tool_slot="mine", speed_bonus=0.16, quality_bonus=0.03),
    _item("pick_dark",     "玄铁矿镐", "tool", 3, 160,"三阶锻造 · 基础采矿提速 +26%，高品产出 +6%（随品质最高 +49.4% / +11.4%）", tool_slot="mine", speed_bonus=0.26, quality_bonus=0.06),
    _item("pick_star",     "星陨灵镐", "tool", 4, 680,"四阶稀世 · 基础采矿提速 +38%，高品产出 +10%（宝品 +60.8% / +16%，高难极稀掉落）", tool_slot="mine", speed_bonus=0.38, quality_bonus=0.10, rare_drop=True),
    _item("pick_immortal", "开天玄金镐","tool", 5, 1600,"五阶神造 · 基础采矿提速 +52%，高品产出 +15%（仙品 +98.8% / +28.5%，顶难极稀掉落）", tool_slot="mine", speed_bonus=0.52, quality_bonus=0.15, rare_drop=True),
    _item("axe_bronze",    "青铜灵斧", "tool", 1, 30, "一阶锻造 · 基础伐木提速 +8%，高品产出 +1%（随品质最高 +15.2% / +1.9%）", tool_slot="wood", speed_bonus=0.08, quality_bonus=0.01),
    _item("axe_iron",      "精铁灵斧", "tool", 2, 75, "二阶锻造 · 基础伐木提速 +16%，高品产出 +3%（随品质最高 +30.4% / +5.7%）", tool_slot="wood", speed_bonus=0.16, quality_bonus=0.03),
    _item("axe_dark",      "玄铁灵斧", "tool", 3, 160,"三阶锻造 · 基础伐木提速 +26%，高品产出 +6%（随品质最高 +49.4% / +11.4%）", tool_slot="wood", speed_bonus=0.26, quality_bonus=0.06),
    _item("axe_thunder",   "紫霄雷斧", "tool", 4, 680,"四阶稀世 · 基础伐木提速 +38%，高品产出 +10%（宝品 +60.8% / +16%，高难极稀掉落）", tool_slot="wood", speed_bonus=0.38, quality_bonus=0.10, rare_drop=True),
    _item("axe_immortal",  "斩仙扶桑斧","tool", 5, 1600,"五阶神造 · 基础伐木提速 +52%，高品产出 +15%（仙品 +98.8% / +28.5%，顶难极稀掉落）", tool_slot="wood", speed_bonus=0.52, quality_bonus=0.15, rare_drop=True),
    _item("sickle_bronze", "青铜药镰", "tool", 1, 30, "一阶锻造 · 基础采药提速 +8%，高品产出 +1%（随品质最高 +15.2% / +1.9%）", tool_slot="herb", speed_bonus=0.08, quality_bonus=0.01),
    _item("sickle_iron",   "精铁药镰", "tool", 2, 75, "二阶锻造 · 基础采药提速 +16%，高品产出 +3%（随品质最高 +30.4% / +5.7%）", tool_slot="herb", speed_bonus=0.16, quality_bonus=0.03),
    _item("sickle_dark",   "玄铁药镰", "tool", 3, 160,"三阶锻造 · 基础采药提速 +26%，高品产出 +6%（随品质最高 +49.4% / +11.4%）", tool_slot="herb", speed_bonus=0.26, quality_bonus=0.06),
    _item("sickle_jade",   "青莲玉镰", "tool", 4, 680,"四阶稀世 · 基础采药提速 +38%，高品产出 +10%（宝品 +60.8% / +16%，高难极稀掉落）", tool_slot="herb", speed_bonus=0.38, quality_bonus=0.10, rare_drop=True),
    _item("sickle_immortal","神农百草镰","tool", 5, 1600,"五阶神造 · 基础采药提速 +52%，高品产出 +15%（仙品 +98.8% / +28.5%，顶难极稀掉落）", tool_slot="herb", speed_bonus=0.52, quality_bonus=0.15, rare_drop=True),
    _item("rod_bronze",    "青铜灵竿", "tool", 1, 30, "一阶锻造 · 基础垂钓提速 +8%，高品产出 +1%（随品质最高 +15.2% / +1.9%）", tool_slot="fish", speed_bonus=0.08, quality_bonus=0.01),
    _item("rod_iron",      "精铁灵竿", "tool", 2, 75, "二阶锻造 · 基础垂钓提速 +16%，高品产出 +3%（随品质最高 +30.4% / +5.7%）", tool_slot="fish", speed_bonus=0.16, quality_bonus=0.03),
    _item("rod_dark",      "玄铁灵竿", "tool", 3, 160,"三阶锻造 · 基础垂钓提速 +26%，高品产出 +6%（随品质最高 +49.4% / +11.4%）", tool_slot="fish", speed_bonus=0.26, quality_bonus=0.06),
    _item("rod_abyss",     "寒渊龙竿", "tool", 4, 680,"四阶稀世 · 基础垂钓提速 +38%，高品产出 +10%（宝品 +60.8% / +16%，高难极稀掉落）", tool_slot="fish", speed_bonus=0.38, quality_bonus=0.10, rare_drop=True),
    _item("rod_immortal",  "太公垂星竿","tool", 5, 1600,"五阶神造 · 基础垂钓提速 +52%，高品产出 +15%（仙品 +98.8% / +28.5%，顶难极稀掉落）", tool_slot="fish", speed_bonus=0.52, quality_bonus=0.15, rare_drop=True),
    # Talismans
    _item("talisman_paper", "符纸",   "talisman", 1,  8, "【合成原料 · 不可直接使用】由「洞府→炼金→裁制符纸」以灵松木裁制；用于合成鉴宝符、护器符、天工幸运符、五行战符、寻龙罗盘及升阶炼金室"),
    _item("tal_appraise",   "鉴宝符", "talisman", 1, 28, "鉴定行囊或已穿戴装备，激发五行剑威/会心/气血/破甲稀有灵纹"),
    _item("tal_protect",    "护器符", "talisman", 2, 35, "装备强化 +5 以上失败时保底不掉级"),
    _item("tal_lucky",      "天工幸运符", "talisman", 2, 40, "装备强化时勾选使用，本次强化成功率 +12%"),
    _item("tal_furnace_guard", "护炉防爆符", "talisman", 4, 260, "【天炉冲天地级专用】勾选使用：若冲击天地级失败，完全抵消炉火反噬——不烙印「天命已定」（保留再次冲天地资格）、不掉品、不损耐久！（仙玉阁每周限购或剑冢妖王/通天塔/高阶密匣稀缺产出）", rare_drop=True),
    _item("tal_earth",      "厚土符", "talisman", 1, 22, "临时赋予护体厚土灵盾", element="earth"),
    _item("tal_wood",       "青木符", "talisman", 1, 22, "临时增强木系生机回春", element="wood"),
    _item("tal_metal",      "锐金符", "talisman", 1, 22, "临时增强金系飞剑锋芒", element="metal"),
    _item("tal_water",      "玄水符", "talisman", 1, 22, "临时增强水系灵力回复", element="water"),
    _item("tal_fire",       "烈火符", "talisman", 1, 22, "临时增强火系爆发伤害", element="fire"),
    # Repair Pastes
    _item("repair_paste_t1", "养器膏",     "repair", 1, 18, "修复装备耐久 +40", repair_val=40),
    _item("repair_paste_t2", "精炼养器膏", "repair", 2, 42, "修复装备耐久 +75", repair_val=75),
    _item("repair_paste_t3", "玄灵养器膏", "repair", 3, 85, "修复装备耐久 +100（满修）", repair_val=100),
    # Cultivation Pills (daily quota; cross-realm decay; sw220 crisp early-mid progression + T5~T7 endgame pills)
    _item("pill_cult_t1", "聚气丹",     "pill_cult", 1, 16,  "一阶·适配炼体境 | 服用修为 +30（耗每日额度 1 剂；超境服用药力衰减：跨1/2/3+境→50%/25%/10%）", exp_val=30),
    _item("pill_cult_t2", "养元丹",     "pill_cult", 2, 42,  "二阶·适配炼气境 | 服用修为 +110（耗每日额度 1 剂；超境服用药力衰减：跨1/2/3+境→50%/25%/10%）", exp_val=110),
    _item("pill_cult_t3", "凝元丹",     "pill_cult", 3, 110, "三阶·适配筑基境 | 服用修为 +280（耗每日额度 1 剂；超境服用药力衰减：跨1/2/3+境→50%/25%/10%）", exp_val=280),
    _item("pill_cult_t4", "养婴丹",     "pill_cult", 4, 280, "四阶·适配金丹境 | 服用修为 +480（耗每日额度 1 剂；超境服用药力衰减：跨1/2/3+境→50%/25%/10%）", exp_val=480),
    _item("pill_cult_t5", "化神归元丹", "pill_cult", 5, 620, "五阶·适配元婴境 | 服用修为 +820（耗每日额度 1 剂；高阶丹药难成，丹韵醇厚）", exp_val=820),
    _item("pill_cult_t6", "炼虚大道丹", "pill_cult", 6, 1380,"六阶·适配化神/炼虚境 | 服用修为 +1550（耗每日额度 1 剂；化神境以上珍稀修心丹）", exp_val=1550),
    _item("pill_cult_t7", "九转仙灵丹", "pill_cult", 7, 2900,"七阶·适配合体/大乘/渡劫境 | 服用修为 +2800（耗每日额度 1 剂；仙阶极品修心灵丹）", exp_val=2800),
    # Layer Breakthrough Pills (T0~T6 full 10-realm coverage)
    _item("pill_break_t0", "炼体晋阶丹", "pill_break", 1, 24,   "炼体境小层突破专用丹（凡丹=1效力，劣丹=0.5）", for_stage=0),
    _item("pill_break_t1", "炼气晋阶丹", "pill_break", 2, 52,   "炼气境小层突破专用丹（凡丹=1效力，劣丹=0.5）", for_stage=1),
    _item("pill_break_t2", "筑基晋阶丹", "pill_break", 3, 120,  "筑基境小层突破专用丹（凡丹=1效力，劣丹=0.5）", for_stage=2),
    _item("pill_break_t3", "金丹晋阶丹", "pill_break", 4, 260,  "金丹境小层突破专用丹（凡丹=1效力，劣丹=0.5）", for_stage=3),
    _item("pill_break_t4", "元婴晋阶丹", "pill_break", 5, 580,  "元婴境小层突破专用丹（需龙髓灵芝炼制）", for_stage=4),
    _item("pill_break_t5", "化神晋阶丹", "pill_break", 6, 1250, "化神/炼虚境小层突破专用丹（需涅槃青莲炼制）", for_stage=5),
    _item("pill_break_t6", "仙阶晋阶丹", "pill_break", 7, 2600, "合体/大乘/渡劫境小层突破专用丹", for_stage=7),
    # Major Tribulation Pills (T1~T7 full 10-realm coverage)
    _item("pill_trib_t1", "引气破境丹", "pill_trib", 1,  95,  "炼体九层渡「引气入剑劫」晋升炼气境必备破境丹", for_next_stage=1),
    _item("pill_trib_t2", "筑基丹",     "pill_trib", 2, 210,  "炼气九层渡「筑基化剑劫」晋升筑基境必备破境丹", for_next_stage=2),
    _item("pill_trib_t3", "金液还丹",   "pill_trib", 3, 480,  "筑基九层渡「九转剑丹劫」晋升金丹境必备破境丹", for_next_stage=3),
    _item("pill_trib_t4", "结婴丹",     "pill_trib", 4, 1080, "金丹圆满渡「剑婴出窍劫」晋升元婴境必备破境丹", for_next_stage=4),
    _item("pill_trib_t5", "化神破境丹", "pill_trib", 5, 2400, "元婴圆满渡「太虚化神劫」晋升化神境必备破境丹", for_next_stage=5),
    _item("pill_trib_t6", "炼虚破境丹", "pill_trib", 6, 5200, "化神/炼虚圆满渡天劫必备高阶破境丹", for_next_stage=6),
    _item("pill_trib_t7", "飞升渡劫丹", "pill_trib", 7, 11000,"合体/大乘/渡劫问鼎仙门必备绝世破境丹", for_next_stage=8),
    # Combat Recovery Pills (hybrid flat + % max HP/MP so high realms stay viable)
    _item("pill_hp_t1", "回春丹",     "pill_hp", 1, 14, "回复气血 +40 及 12% 最大气血", hp_val=40, hp_pct=0.12),
    _item("pill_mp_t1", "回灵丹",     "pill_mp", 1, 14, "回复剑意 +25 及 15% 最大剑意", mp_val=25, mp_pct=0.15),
    _item("pill_hp_t2", "赤芝回春丹", "pill_hp", 2, 58, "回复气血 +100 及 20% 最大气血", hp_val=100, hp_pct=0.20),
    _item("pill_mp_t2", "赤芝回灵丹", "pill_mp", 2, 58, "回复剑意 +55 及 25% 最大剑意", mp_val=55, mp_pct=0.25),
    _item("pill_hp_t3", "筑基回春丹", "pill_hp", 3, 110,"回复气血 +180 及 30% 最大气血", hp_val=180, hp_pct=0.30),
    _item("pill_mp_t3", "筑基回灵丹", "pill_mp", 3, 110,"回复剑意 +90 及 35% 最大剑意", mp_val=90, mp_pct=0.35),
    # LingShan Cooking Foods (高额回血 / 30分钟剑艺与修为增益)
    _item("food_hp_t1",     "清炖灵鲫羹", "food", 1, 22, "立即恢复 60 + 12% 最大气血", food_type="hp", hp_val=60, hp_pct=0.12),
    _item("food_combat_t1", "炙烤妖兽肉", "food", 1, 24, "30分钟内实战五行剑艺经验 +18%", food_type="combat_xp", buff_pct=18, duration_sec=1800),
    _item("food_qi_t1",     "青草养气汤", "food", 1, 24, "30分钟内行中修修为 +15%", food_type="cult_exp", buff_pct=15, duration_sec=1800),
    _item("food_hp_t2",     "云花灵鲤煲", "food", 2, 54, "立即恢复 150 + 22% 最大气血", food_type="hp", hp_val=150, hp_pct=0.22),
    _item("food_combat_t2", "玄火灵肉炙", "food", 2, 58, "30分钟内实战五行剑艺经验 +25%", food_type="combat_xp", buff_pct=25, duration_sec=1800),
    _item("food_hp_t3",     "银鳟玉芝羹", "food", 3, 118,"立即恢复 320 + 30% 最大气血", food_type="hp", hp_val=320, hp_pct=0.30),
    _item("food_qi_t3",     "灵兽参王汤", "food", 3, 125,"30分钟内行中修修为 +30%", food_type="cult_exp", buff_pct=30, duration_sec=1800),
    _item("food_combat_t4", "金鳞淬剑炙", "food", 4, 220,"30分钟内实战五行剑艺经验 +32%", food_type="combat_xp", buff_pct=32, duration_sec=1800),
    _item("food_hp_t4",     "太虚龙鱼宴", "food", 4, 245,"立即恢复 520 + 38% 最大气血", food_type="hp", hp_val=520, hp_pct=0.38),
    _item("food_qi_t4",     "九叶养神汤", "food", 4, 250,"30分钟内行中修修为 +38%", food_type="cult_exp", buff_pct=38, duration_sec=1800),
    # Junk / Dreg
    _item("pill_dreg", "丹渣", "junk", 1, 2, "炼丹残余药渣，可售给仙镇商号换取些许灵金"),
    # Treasure Hunting: Jewels, Ancient Chests, Rare Manuals & Exotics, Compass Tools
    _item("gem_qingtian",        "青田玉髓",     "treasure", 1, 88,  "堪舆掘得的温润玉髓，可高价售卖或投入本命锻剑淬锋（+35 淬剑经验）", temper_xp=35),
    _item("gem_agate",           "赤霞玛瑙",     "treasure", 2, 165, "霞光凝结的古矿玛瑙，可售卖或投入本命锻剑淬锋（+65 淬剑经验）", temper_xp=65),
    _item("gem_pearl",           "沧溟灵珠",     "treasure", 3, 310, "深渊沉沙孕育的明珠，可售卖或投入本命锻剑淬锋（+115 淬剑经验）", temper_xp=115),
    _item("gem_star",            "星陨晶核",     "treasure", 4, 560, "天外陨铁凝成的星核，可售卖或投入本命锻剑淬锋（+190 淬剑经验）", temper_xp=190),
    _item("chest_wood",          "蒙尘木匣",     "chest",    1, 60,  "古道荒冢掘出的封蜡木匣：可徒手开启，或耗 2 张鉴宝符启封必得良品以上奇珍", appraise_need=2, chest_tier=1),
    _item("chest_bronze",        "青铜古匣",     "chest",    2, 140, "铭刻饕餮纹的青铜古匣：可徒手开启，或耗 3 张鉴宝符启封必得珍品以上奇珍/残卷", appraise_need=3, chest_tier=2),
    _item("chest_jade",          "玄玉密匣",     "chest",    3, 280, "上古洞府封存的玄玉密匣：可徒手开启，或耗 5 张鉴宝符启封必得宝品~仙品奇珍与天材地宝", appraise_need=5, chest_tier=3),
    _item("manual_sword_scroll", "上古剑诀残卷", "manual",   2, 220, "前人剑修遗留的心得残卷，研读可大幅提升功法熟练度与修为悟性"),
    _item("exotic_ice",          "万年玄冰",     "exotic",   3, 380, "极北寒髓凝成的天材地宝，可投入本命锻剑大幅淬锋（+240 淬剑经验）或售出", temper_xp=240),
    _item("exotic_soil",         "九天息壤",     "exotic",   4, 520, "生生不息的先天灵土，可投入本命锻剑大幅淬锋（+320 淬剑经验）或售出", temper_xp=320),
    # Trial & Boss Spirit Gifts (方案A：直接入随身行囊，以温养引仙剑为主、辅以微量修为)
    _item("lotus_dew",           "青莲灵露",     "gift",     1, 45,  "无尽试炼与剑冢妖王所产清灵玉露，使用增加引仙剑淬剑灵韵 +60 与修为 +20", temper_xp=60, use_exp=20),
    _item("sword_tea",           "剑冢寒茶",     "gift",     2, 70,  "古剑冢寒泉所烹灵茶，使用增加引仙剑淬剑灵韵 +90 与修为 +35", temper_xp=90, use_exp=35),
    _item("crimson_fruit",       "千年朱果",     "gift",     2, 95,  "炽热千年灵果，使用增加引仙剑淬剑灵韵 +120 与修为 +55", temper_xp=120, use_exp=55),
    _item("star_jade",           "太虚星玉",     "gift",     3, 160, "太虚星辉凝成的稀世灵玉，使用增加引仙剑淬剑灵韵 +200 与修为 +85", temper_xp=200, use_exp=85),
    _item("compass_bronze",      "青铜寻龙罗盘", "tool",     1, 95,  "一阶锻造 · 基础寻宝提速 +8%，高品产出 +1%（随品质最高 +15.2% / +1.9%）", tool_slot="treasure", speed_bonus=0.08, quality_bonus=0.01),
    _item("compass_iron",        "精铁寻龙罗盘", "tool",     2, 360, "二阶锻造 · 基础寻宝提速 +16%，高品产出 +3%（随品质最高 +30.4% / +5.7%）", tool_slot="treasure", speed_bonus=0.16, quality_bonus=0.03),
    _item("compass_dark",        "玄铁寻龙罗盘", "tool",     3, 460, "三阶锻造 · 基础寻宝提速 +26%，高品产出 +6%（随品质最高 +49.4% / +11.4%）", tool_slot="treasure", speed_bonus=0.26, quality_bonus=0.06),
    _item("compass_taixu",       "太虚定龙盘",   "tool",     4, 980, "四阶稀世 · 基础寻宝提速 +38%，高品产出 +10%（宝品 +60.8% / +16%，高难极稀掉落）", tool_slot="treasure", speed_bonus=0.38, quality_bonus=0.10, rare_drop=True),
    _item("compass_immortal",    "混元周天罗盘", "tool",     5, 2100,"五阶神造 · 基础寻宝提速 +52%，高品产出 +15%（仙品 +98.8% / +28.5%，顶难极稀掉落）", tool_slot="treasure", speed_bonus=0.52, quality_bonus=0.15, rare_drop=True),
])

# Tool Quality Multipliers (器阶 × 品质双维层级)
TOOL_QUALITY_MULTS: dict[str, float] = {
    "inferior": 0.85,
    "common": 1.00,
    "uncommon": 1.15,
    "rare": 1.35,
    "epic": 1.60,
    "legendary": 1.90,
    "heavenly": 2.35,
}

# Rare non-craftable T4 / T5 tools dropped exclusively by Bosses, Coop Raids, Maiden Event & Jade Chests
RARE_TOOLS_T4: list[str] = [
    "pick_star", "axe_thunder", "sickle_jade", "rod_abyss", "compass_taixu",
]
RARE_TOOLS_T5: list[str] = [
    "pick_immortal", "axe_immortal", "sickle_immortal", "rod_immortal", "compass_immortal",
]

# T4 / T5 Monster Materials & Ultra-Rare Core Materials dropped in multi-wave Demon King battles (sw152)
BOSS_MATS_T4: list[str] = ["yao_bone_t4", "yao_blood_t4", "yao_scale_t4"]
BOSS_MATS_T5: list[str] = ["yao_heart_t5", "yao_horn_t5", "yao_feather_t5"]
ULTRA_RARE_CORE_MATS: list[str] = ["core_taichu_marrow", "core_chaos_star", "core_thunder_crystal"]

# ---------------------------------------------------------------------------
# 4. Gathering Nodes (mine / wood / herb / fish)
# ---------------------------------------------------------------------------

GATHER_NODES: list[dict] = [
    # Mining (12% cinnabar bonus + dedicated Cinnabar vein!)
    {"id": "copper_ore",        "skill": "mine", "name": "赤铜矿脉", "req_lv": 1,  "req_stage": 0, "cycle_sec": 3.0, "xp": 2,  "item_id": "copper_ore",        "bonus_item_id": "cinnabar", "bonus_chance": 0.12},
    {"id": "tin_ore",           "skill": "mine", "name": "白锡矿脉", "req_lv": 1,  "req_stage": 0, "cycle_sec": 3.0, "xp": 3,  "item_id": "tin_ore",           "bonus_item_id": "cinnabar", "bonus_chance": 0.12},
    {"id": "cinnabar_vein",     "skill": "mine", "name": "丹砂古矿", "req_lv": 6,  "req_stage": 0, "cycle_sec": 3.4, "xp": 4,  "item_id": "cinnabar",          "bonus_item_id": "copper_ore", "bonus_chance": 0.25},
    {"id": "iron_ore",          "skill": "mine", "name": "精铁矿脉", "req_lv": 15, "req_stage": 0, "cycle_sec": 3.6, "xp": 5,  "item_id": "iron_ore",          "bonus_item_id": "cinnabar", "bonus_chance": 0.12},
    {"id": "dark_iron_ore",     "skill": "mine", "name": "玄铁矿脉", "req_lv": 30, "req_stage": 1, "cycle_sec": 4.2, "xp": 9,  "item_id": "dark_iron_ore",     "bonus_item_id": "cinnabar", "bonus_chance": 0.12},
    {"id": "spirit_silver_ore", "skill": "mine", "name": "秘银矿脉", "req_lv": 45, "req_stage": 2, "cycle_sec": 4.8, "xp": 14, "item_id": "spirit_silver_ore", "bonus_item_id": "cinnabar", "bonus_chance": 0.14},
    {"id": "star_iron_ore",     "skill": "mine", "name": "星辰铁脉", "req_lv": 60, "req_stage": 3, "cycle_sec": 5.4, "xp": 20, "item_id": "star_iron_ore",     "bonus_item_id": "cinnabar", "bonus_chance": 0.15},
    # Logging
    {"id": "pine_wood",          "skill": "wood", "name": "灵松林",   "req_lv": 1,  "req_stage": 0, "cycle_sec": 3.0, "xp": 2,  "item_id": "pine_wood",          "bonus_item_id": None, "bonus_chance": 0.0},
    {"id": "birch_wood",         "skill": "wood", "name": "灵桦林",   "req_lv": 15, "req_stage": 0, "cycle_sec": 3.6, "xp": 5,  "item_id": "birch_wood",         "bonus_item_id": None, "bonus_chance": 0.0},
    {"id": "green_bamboo",       "skill": "wood", "name": "幽篁青竹", "req_lv": 30, "req_stage": 1, "cycle_sec": 4.2, "xp": 9,  "item_id": "green_bamboo",       "bonus_item_id": None, "bonus_chance": 0.0},
    {"id": "ancient_sandalwood", "skill": "wood", "name": "古檀秘林", "req_lv": 45, "req_stage": 2, "cycle_sec": 4.8, "xp": 14, "item_id": "ancient_sandalwood", "bonus_item_id": None, "bonus_chance": 0.0},
    {"id": "thunder_wood",       "skill": "wood", "name": "雷击枯林", "req_lv": 60, "req_stage": 3, "cycle_sec": 5.4, "xp": 20, "item_id": "thunder_wood",       "bonus_item_id": None, "bonus_chance": 0.0},
    # Herbalism
    {"id": "spirit_grass",      "skill": "herb", "name": "灵草坡",   "req_lv": 1,  "req_stage": 0, "cycle_sec": 3.0, "xp": 2,  "item_id": "spirit_grass",      "bonus_item_id": None, "bonus_chance": 0.0},
    {"id": "cloud_flower",      "skill": "herb", "name": "云花崖",   "req_lv": 15, "req_stage": 0, "cycle_sec": 3.6, "xp": 5,  "item_id": "cloud_flower",      "bonus_item_id": None, "bonus_chance": 0.0},
    {"id": "red_ganoderma",     "skill": "herb", "name": "赤芝谷",   "req_lv": 30, "req_stage": 1, "cycle_sec": 4.2, "xp": 9,  "item_id": "red_ganoderma",     "bonus_item_id": None, "bonus_chance": 0.0},
    {"id": "nine_leaf_ginseng", "skill": "herb", "name": "九叶参田", "req_lv": 45, "req_stage": 2, "cycle_sec": 6.4, "xp": 14, "item_id": "nine_leaf_ginseng", "bonus_item_id": None, "bonus_chance": 0.0},
    {"id": "heaven_lotus",      "skill": "herb", "name": "天灵芝圃", "req_lv": 60, "req_stage": 3, "cycle_sec": 7.6, "xp": 20, "item_id": "heaven_lotus",      "bonus_item_id": None, "bonus_chance": 0.0},
    {"id": "dragon_marrow_herb","skill": "herb", "name": "龙髓灵谷", "req_lv": 72, "req_stage": 4, "cycle_sec": 9.2, "xp": 28, "item_id": "dragon_marrow_herb","bonus_item_id": "heaven_lotus", "bonus_chance": 0.15},
    {"id": "phoenix_lotus",     "skill": "herb", "name": "青莲圣池", "req_lv": 86, "req_stage": 5, "cycle_sec": 11.0,"xp": 38, "item_id": "phoenix_lotus",     "bonus_item_id": "dragon_marrow_herb", "bonus_chance": 0.18},
    {"id": "void_spirit_wood",  "skill": "wood", "name": "太虚神林", "req_lv": 72, "req_stage": 4, "cycle_sec": 9.2, "xp": 28, "item_id": "void_spirit_wood",  "bonus_item_id": "thunder_wood", "bonus_chance": 0.15},
    {"id": "immortal_jade_ore", "skill": "mine", "name": "仙髓玉脉", "req_lv": 72, "req_stage": 4, "cycle_sec": 9.2, "xp": 28, "item_id": "immortal_jade_ore", "bonus_item_id": "star_iron_ore", "bonus_chance": 0.15},
    # Fishing (5 tiers from 炼体 to 金丹!)
    {"id": "spirit_crucian", "skill": "fish", "name": "墨溪浅滩", "req_lv": 1,  "req_stage": 0, "cycle_sec": 3.0, "xp": 2,  "item_id": "spirit_crucian", "bonus_item_id": None, "bonus_chance": 0.0},
    {"id": "spirit_carp",    "skill": "fish", "name": "云雾灵潭", "req_lv": 15, "req_stage": 0, "cycle_sec": 3.6, "xp": 6,  "item_id": "spirit_carp",    "bonus_item_id": None, "bonus_chance": 0.0},
    {"id": "silver_trout",   "skill": "fish", "name": "寒渊深水", "req_lv": 30, "req_stage": 1, "cycle_sec": 4.2, "xp": 11, "item_id": "silver_trout",   "bonus_item_id": None, "bonus_chance": 0.0},
    {"id": "gold_carp",      "skill": "fish", "name": "星渊灵池", "req_lv": 42, "req_stage": 2, "cycle_sec": 4.8, "xp": 16, "item_id": "gold_carp",      "bonus_item_id": None, "bonus_chance": 0.0},
    {"id": "taixu_fish",     "skill": "fish", "name": "太虚仙瀑", "req_lv": 56, "req_stage": 3, "cycle_sec": 5.4, "xp": 22, "item_id": "taixu_fish",     "bonus_item_id": None, "bonus_chance": 0.0},
    # Treasure Hunting (堪舆寻宝 · 3~5 分钟/次，高含金量奇珍/古匣/残卷)
    {"id": "treasure_t1", "skill": "treasure", "name": "古道荒冢", "req_lv": 1,  "req_stage": 0, "cycle_sec": 180.0, "xp": 45,  "item_id": "gem_qingtian", "bonus_item_id": None, "bonus_chance": 0.0, "treasure_tier": 1},
    {"id": "treasure_t2", "skill": "treasure", "name": "灵溪沉沙", "req_lv": 12, "req_stage": 1, "cycle_sec": 210.0, "xp": 85,  "item_id": "gem_agate",    "bonus_item_id": None, "bonus_chance": 0.0, "treasure_tier": 2},
    {"id": "treasure_t3", "skill": "treasure", "name": "剑冢外陵", "req_lv": 28, "req_stage": 2, "cycle_sec": 240.0, "xp": 145, "item_id": "gem_pearl",    "bonus_item_id": None, "bonus_chance": 0.0, "treasure_tier": 3},
    {"id": "treasure_t4", "skill": "treasure", "name": "太虚遗迹", "req_lv": 45, "req_stage": 3, "cycle_sec": 300.0, "xp": 230, "item_id": "gem_star",     "bonus_item_id": None, "bonus_chance": 0.0, "treasure_tier": 4},
]

GATHER_NODE_MAP: dict[str, dict] = {n["id"]: n for n in GATHER_NODES}

# ---------------------------------------------------------------------------
# 5. Crafting Recipes (Smelting, Alchemy, Forging Tools/Gear/Sands, Talismans)
# ---------------------------------------------------------------------------

def _recipe(
    rid: str,
    name: str,
    skill: str,
    station: str,
    req_lv: int,
    req_stage: int,
    cycle_sec: float,
    xp: int,
    ingredients: dict[str, int],
    output_id: str,
    output_qty: int = 1,
    success_rate: float = 1.0,
    inferior_ok: bool = False,
    alt_ingredients: list[dict[str, int]] | None = None,
    gear_spec: dict | None = None,
    desc: str = "",
) -> dict:
    return {
        "id": rid,
        "name": name,
        "skill": skill,
        "station": station,
        "req_lv": req_lv,
        "req_stage": req_stage,
        "cycle_sec": cycle_sec,
        "xp": xp,
        "ingredients": ingredients,
        "alt_ingredients": alt_ingredients or [],
        "output_id": output_id,
        "output_qty": output_qty,
        "success_rate": success_rate,
        "inferior_ok": inferior_ok,
        "gear_spec": gear_spec,
        "desc": desc,
    }


CRAFT_RECIPES: list[dict] = [
    # --- Smelting (熔炼：一~五阶灵锭 + 五行剑元) ---
    _recipe("smelt_bronze_ingot",    "熔炼青铜锭", "forge", "smelt", 1,  0, 3.6,  5, {"copper_ore": 1, "tin_ore": 1, "pine_wood": 1}, "bronze_ingot", desc="锻造本命剑与一阶器具基础矿锭"),
    _recipe("smelt_iron_ingot",      "熔炼铁锭",   "forge", "smelt", 12, 0, 4.4, 10, {"iron_ore": 2, "birch_wood": 1},                "iron_ingot",   desc="炼气期常用精铁矿锭"),
    _recipe("smelt_dark_iron_ingot", "熔炼玄铁锭", "forge", "smelt", 26, 1, 5.2, 18, {"dark_iron_ore": 2, "green_bamboo": 1},         "dark_iron_ingot", desc="筑基期锻造三阶神兵核心矿锭"),
    _recipe("smelt_mithril_ingot",   "熔炼秘银锭", "forge", "smelt", 40, 2, 6.0, 30, {"spirit_silver_ore": 2, "ancient_sandalwood": 1}, "mithril_ingot", desc="金丹期锻造四阶太虚神兵与灵饰核心灵锭"),
    _recipe("smelt_star_ingot",      "熔炼星辰锭", "forge", "smelt", 54, 3, 6.8, 46, {"star_iron_ore": 2, "thunder_wood": 1},         "star_ingot",   desc="星辰铁与雷击木熔铸五阶仙锭，工坊满阶与神兵重料"),
    _recipe("smelt_ess_metal", "提炼金精", "forge", "smelt", 5, 0, 4.0, 7, {"copper_ore": 2, "tin_ore": 1},          "ess_metal", desc="由赤铜白锡提炼金行剑元"),
    _recipe("smelt_ess_wood",  "提炼木灵", "forge", "smelt", 5, 0, 4.0, 7, {"pine_wood": 2, "spirit_grass": 1},      "ess_wood",  desc="由灵松灵草提炼木行剑元"),
    _recipe("smelt_ess_water", "提炼水魄", "forge", "smelt", 5, 0, 4.0, 7, {"spirit_crucian": 2, "spirit_grass": 1}, "ess_water", desc="由灵鱼草露提炼水行剑元"),
    _recipe("smelt_ess_fire",  "提炼火晶", "forge", "smelt", 5, 0, 4.0, 7, {"cinnabar": 1, "pine_wood": 2},          "ess_fire",  desc="由朱砂灵松提炼火行剑元"),
    _recipe("smelt_ess_earth", "提炼土髓", "forge", "smelt", 5, 0, 4.0, 7, {"copper_ore": 2, "beast_bone": 1},       "ess_earth", desc="由矿石兽骨提炼土行剑元"),

    # --- Alchemy (炼丹 · sw220 顺滑前中期修为曲线 + 丹霞宗成丹/双出联动) ---
    _recipe("alch_pill_cult_t1", "炼制聚气丹",     "alchemy", "alchemy", 1,  0, 12.0,  8, {"spirit_grass": 3, "pine_wood": 1},                       "pill_cult_t1", success_rate=0.62, inferior_ok=True, desc="一阶·适配炼体境 | 修为 +30（成丹不易，失败易出丹渣）"),
    _recipe("alch_pill_cult_t2", "炼制养元丹",     "alchemy", "alchemy", 14, 1, 15.0, 16, {"cloud_flower": 3, "birch_wood": 1},                      "pill_cult_t2", success_rate=0.58, inferior_ok=True, desc="二阶·适配炼气境 | 修为 +110（成丹不易，失败易出丹渣）"),
    _recipe("alch_pill_cult_t3", "炼制凝元丹",     "alchemy", "alchemy", 28, 2, 18.0, 26, {"red_ganoderma": 3, "green_bamboo": 2},                   "pill_cult_t3", success_rate=0.54, inferior_ok=True, desc="三阶·适配筑基境 | 修为 +280（成丹不易，失败易出丹渣）"),
    _recipe("alch_pill_cult_t4", "炼制养婴丹",     "alchemy", "alchemy", 42, 3, 22.0, 42, {"nine_leaf_ginseng": 3, "ancient_sandalwood": 2},         "pill_cult_t4", success_rate=0.50, inferior_ok=True, desc="四阶·适配金丹境 | 修为 +480（高阶丹药难成，提丹炉/用精材可增成丹率）"),
    _recipe("alch_pill_cult_t5", "炼制化神归元丹", "alchemy", "alchemy", 58, 4, 26.0, 62, {"dragon_marrow_herb": 3, "void_spirit_wood": 2, "cinnabar": 1}, "pill_cult_t5", success_rate=0.46, inferior_ok=True, desc="五阶·适配元婴境 | 修为 +820（元婴期核心修心灵丹）"),
    _recipe("alch_pill_cult_t6", "炼制炼虚大道丹", "alchemy", "alchemy", 74, 5, 32.0, 88, {"phoenix_lotus": 3, "void_spirit_wood": 2, "immortal_jade_ore": 1}, "pill_cult_t6", success_rate=0.44, inferior_ok=True, desc="六阶·适配化神/炼虚境 | 修为 +1550"),
    _recipe("alch_pill_cult_t7", "炼制九转仙灵丹", "alchemy", "alchemy", 88, 7, 38.0, 120,{"phoenix_lotus": 4, "dragon_marrow_herb": 3, "immortal_jade_ore": 2}, "pill_cult_t7", success_rate=0.42, inferior_ok=True, desc="七阶·适配合体/大乘/渡劫境 | 修为 +2800"),

    _recipe(
        "alch_pill_break_t0", "炼制炼体晋阶丹", "alchemy", "alchemy", 1, 0, 12.0, 10,
        {"spirit_grass": 3, "pine_wood": 1}, "pill_break_t0",
        success_rate=0.64, inferior_ok=True,
        alt_ingredients=[{"spirit_crucian": 3, "pine_wood": 1}],
        desc="炼体境手动突破小层必备（可用灵鲫替代灵草）",
    ),
    _recipe(
        "alch_pill_break_t1", "炼制炼气晋阶丹", "alchemy", "alchemy", 10, 1, 15.0, 16,
        {"spirit_grass": 3, "cloud_flower": 2}, "pill_break_t1",
        success_rate=0.60, inferior_ok=True,
        alt_ingredients=[{"spirit_crucian": 2, "spirit_carp": 2}],
        desc="炼气境手动突破小层必备（可用灵鱼替代灵草）",
    ),
    _recipe(
        "alch_pill_break_t2", "炼制筑基晋阶丹", "alchemy", "alchemy", 24, 2, 18.0, 26,
        {"cloud_flower": 3, "red_ganoderma": 2}, "pill_break_t2",
        success_rate=0.56, inferior_ok=True,
        alt_ingredients=[{"spirit_carp": 2, "silver_trout": 2}],
        desc="筑基境手动突破小层必备（可用灵鱼替代药草）",
    ),
    _recipe(
        "alch_pill_break_t3", "炼制金丹晋阶丹", "alchemy", "alchemy", 38, 3, 22.0, 40,
        {"red_ganoderma": 3, "nine_leaf_ginseng": 2}, "pill_break_t3",
        success_rate=0.52, inferior_ok=True,
        alt_ingredients=[{"silver_trout": 3, "gold_carp": 1}],
        desc="金丹境小层突破必备（可用高阶灵鱼替代药草）",
    ),
    _recipe(
        "alch_pill_break_t4", "炼制元婴晋阶丹", "alchemy", "alchemy", 56, 4, 26.0, 60,
        {"nine_leaf_ginseng": 3, "dragon_marrow_herb": 2, "cinnabar": 2}, "pill_break_t4",
        success_rate=0.48, inferior_ok=True,
        alt_ingredients=[{"gold_carp": 3, "taixu_fish": 2}],
        desc="元婴境小层突破必备（需龙髓灵芝或高阶灵鱼）",
    ),
    _recipe(
        "alch_pill_break_t5", "炼制化神晋阶丹", "alchemy", "alchemy", 72, 5, 32.0, 86,
        {"dragon_marrow_herb": 3, "phoenix_lotus": 2, "void_spirit_wood": 2}, "pill_break_t5",
        success_rate=0.45, inferior_ok=True,
        desc="化神/炼虚境小层突破必备",
    ),
    _recipe(
        "alch_pill_break_t6", "炼制仙阶晋阶丹", "alchemy", "alchemy", 86, 7, 38.0, 118,
        {"phoenix_lotus": 4, "immortal_jade_ore": 2, "void_spirit_wood": 2}, "pill_break_t6",
        success_rate=0.42, inferior_ok=True,
        desc="合体/大乘/渡劫境小层突破必备",
    ),

    _recipe("alch_pill_trib_t1", "炼指引气破境丹", "alchemy", "alchemy", 6,  0, 18.0, 20, {"spirit_grass": 4, "cinnabar": 1},                                    "pill_trib_t1", success_rate=0.58, inferior_ok=True, desc="炼体九层渡劫破入炼气境"),
    _recipe("alch_pill_trib_t2", "炼制筑基丹",     "alchemy", "alchemy", 20, 1, 22.0, 38, {"cloud_flower": 4, "red_ganoderma": 2, "cinnabar": 2},                "pill_trib_t2", success_rate=0.54, inferior_ok=True, desc="炼气九层渡劫破入筑基境"),
    _recipe("alch_pill_trib_t3", "炼制金液还丹",   "alchemy", "alchemy", 36, 2, 26.0, 62, {"red_ganoderma": 4, "nine_leaf_ginseng": 2, "cinnabar": 2},           "pill_trib_t3", success_rate=0.50, inferior_ok=True, desc="筑基九层渡劫凝结金丹"),
    _recipe("alch_pill_trib_t4", "炼制结婴丹",     "alchemy", "alchemy", 50, 3, 32.0, 95, {"nine_leaf_ginseng": 4, "heaven_lotus": 2, "cinnabar": 3},            "pill_trib_t4", success_rate=0.46, inferior_ok=True, desc="金丹圆满渡劫结成元婴"),
    _recipe("alch_pill_trib_t5", "炼制化神破境丹", "alchemy", "alchemy", 64, 4, 38.0, 135,{"dragon_marrow_herb": 4, "heaven_lotus": 3, "void_spirit_wood": 2, "cinnabar": 3}, "pill_trib_t5", success_rate=0.44, inferior_ok=True, desc="元婴圆满渡劫化神必备"),
    _recipe("alch_pill_trib_t6", "炼制炼虚破境丹", "alchemy", "alchemy", 78, 5, 44.0, 180,{"phoenix_lotus": 4, "dragon_marrow_herb": 3, "immortal_jade_ore": 2, "cinnabar": 4}, "pill_trib_t6", success_rate=0.42, inferior_ok=True, desc="化神/炼虚圆满渡劫必备"),
    _recipe("alch_pill_trib_t7", "炼制飞升渡劫丹", "alchemy", "alchemy", 90, 7, 50.0, 240,{"phoenix_lotus": 6, "immortal_jade_ore": 3, "void_spirit_wood": 3, "cinnabar": 5}, "pill_trib_t7", success_rate=0.40, inferior_ok=True, desc="合体/大乘/渡劫问鼎飞升必备"),

    _recipe("alch_pill_hp_t1", "炼制回春丹",     "alchemy", "alchemy", 1,  0, 7.5,  6, {"spirit_grass": 2},                      "pill_hp_t1", success_rate=0.76, inferior_ok=True, desc="战斗回复气血 +40"),
    _recipe("alch_pill_mp_t1", "炼制回灵丹",     "alchemy", "alchemy", 1,  0, 7.5,  6, {"spirit_grass": 1, "pine_wood": 1},      "pill_mp_t1", success_rate=0.76, inferior_ok=True, desc="战斗回复剑意 +30"),
    _recipe("alch_pill_hp_t2", "炼制赤芝回春丹", "alchemy", "alchemy", 16, 1, 9.5, 15, {"cloud_flower": 2, "red_ganoderma": 1},  "pill_hp_t2", success_rate=0.72, inferior_ok=True, desc="战斗回复气血 +100"),
    _recipe("alch_pill_mp_t2", "炼制赤芝回灵丹", "alchemy", "alchemy", 16, 1, 9.5, 15, {"cloud_flower": 1, "red_ganoderma": 1},  "pill_mp_t2", success_rate=0.72, inferior_ok=True, desc="战斗回复剑意 +55"),
    _recipe("alch_pill_hp_t3", "炼制筑基回春丹", "alchemy", "alchemy", 30, 2, 11.5,26, {"red_ganoderma": 2, "nine_leaf_ginseng": 1}, "pill_hp_t3", success_rate=0.68, inferior_ok=True, desc="战斗回复气血 +150"),
    _recipe("alch_pill_mp_t3", "炼制筑基回灵丹", "alchemy", "alchemy", 30, 2, 11.5,26, {"red_ganoderma": 2, "green_bamboo": 1},      "pill_mp_t3", success_rate=0.68, inferior_ok=True, desc="战斗回复剑意 +80"),
    _recipe("alch_yao_blood_hp", "炼制赤渊妖血回春丹", "alchemy", "alchemy", 26, 3, 12.0, 40, {"yao_blood_t4": 1, "red_ganoderma": 2, "cinnabar": 1}, "pill_hp_t3", output_qty=3, success_rate=0.74, inferior_ok=True, desc="以四阶赤渊妖血一次炼出高阶回春丹×3，四轮妖王攻坚续航必备"),

    # --- Forging Tools, Sands & Repair Paste (锻造器具) ---
    _recipe("forge_pick_bronze",   "锻造青铜矿镐", "forge", "forge", 1,  0, 4.2,  8, {"bronze_ingot": 1, "pine_wood": 1},    "pick_bronze",   desc="一阶采矿工具 · 提速 +8% / 高品 +1%（随品质倍增）"),
    _recipe("forge_axe_bronze",    "锻造青铜灵斧", "forge", "forge", 1,  0, 4.2,  8, {"bronze_ingot": 1, "pine_wood": 1},    "axe_bronze",    desc="一阶伐木工具 · 提速 +8% / 高品 +1%（随品质倍增）"),
    _recipe("forge_sickle_bronze", "锻造青铜药镰", "forge", "forge", 1,  0, 4.2,  8, {"bronze_ingot": 1, "pine_wood": 1},    "sickle_bronze", desc="一阶采药工具 · 提速 +8% / 高品 +1%（随品质倍增）"),
    _recipe("forge_rod_bronze",    "制作青铜灵竿", "forge", "forge", 1,  0, 4.2,  8, {"bronze_ingot": 1, "pine_wood": 2},    "rod_bronze",    desc="一阶垂钓工具 · 提速 +8% / 高品 +1%（随品质倍增）"),
    _recipe("forge_pick_iron",     "锻造精铁矿镐", "forge", "forge", 14, 1, 5.2, 16, {"iron_ingot": 2, "birch_wood": 1},     "pick_iron",     desc="二阶采矿工具 · 提速 +16% / 高品 +3%（随品质倍增）"),
    _recipe("forge_axe_iron",      "锻造精铁灵斧", "forge", "forge", 14, 1, 5.2, 16, {"iron_ingot": 2, "birch_wood": 1},     "axe_iron",      desc="二阶伐木工具 · 提速 +16% / 高品 +3%（随品质倍增）"),
    _recipe("forge_sickle_iron",   "锻造精铁药镰", "forge", "forge", 14, 1, 5.2, 16, {"iron_ingot": 2, "birch_wood": 1},     "sickle_iron",   desc="二阶采药工具 · 提速 +16% / 高品 +3%（随品质倍增）"),
    _recipe("forge_rod_iron",      "制作精铁灵竿", "forge", "forge", 14, 1, 5.2, 16, {"iron_ingot": 2, "birch_wood": 2},     "rod_iron",      desc="二阶垂钓工具 · 提速 +16% / 高品 +3%（随品质倍增）"),
    _recipe("forge_pick_dark",     "锻造玄铁矿镐", "forge", "forge", 28, 2, 6.2, 28, {"dark_iron_ingot": 2, "green_bamboo": 1}, "pick_dark",  desc="三阶采矿工具 · 提速 +26% / 高品 +6%（随品质倍增）"),
    _recipe("forge_axe_dark",      "锻造玄铁灵斧", "forge", "forge", 28, 2, 6.2, 28, {"dark_iron_ingot": 2, "green_bamboo": 1}, "axe_dark",   desc="三阶伐木工具 · 提速 +26% / 高品 +6%（随品质倍增）"),
    _recipe("forge_sickle_dark",   "锻造玄铁药镰", "forge", "forge", 28, 2, 6.2, 28, {"dark_iron_ingot": 2, "green_bamboo": 1}, "sickle_dark",desc="三阶采药工具 · 提速 +26% / 高品 +6%（随品质倍增）"),
    _recipe("forge_rod_dark",      "制作玄铁灵竿", "forge", "forge", 28, 2, 6.2, 28, {"dark_iron_ingot": 2, "green_bamboo": 2}, "rod_dark",   desc="三阶垂钓工具 · 提速 +26% / 高品 +6%（随品质倍增）"),
    _recipe("tal_compass_bronze",  "锻造青铜寻龙罗盘", "forge", "forge", 1,  0, 8.0,  18, {"bronze_ingot": 3, "pine_wood": 3, "cinnabar": 2, "talisman_paper": 3}, "compass_bronze", desc="一阶寻宝罗盘 · 提速 +8% / 高品 +1%（随品质倍增）"),
    _recipe("tal_compass_iron",    "锻造精铁寻龙罗盘", "forge", "forge", 15, 1, 10.0, 32, {"iron_ingot": 4, "birch_wood": 3, "cinnabar": 3, "jade_shard": 2, "tal_appraise": 2}, "compass_iron", desc="二阶寻宝罗盘 · 提速 +16% / 高品 +3%（随品质倍增）"),
    _recipe("tal_compass_dark",    "锻造玄铁寻龙罗盘", "forge", "forge", 30, 2, 12.0, 52, {"dark_iron_ingot": 4, "green_bamboo": 4, "cinnabar": 4, "jade_shard": 3, "tal_appraise": 4}, "compass_dark", desc="三阶寻宝罗盘 · 提速 +26% / 高品 +6%（随品质倍增）"),

    _recipe("forge_sand_t1", "研磨淬火砂", "forge", "forge", 1,  0, 3.6,  6, {"copper_ore": 2, "beast_bone": 1},      "sand_t1", output_qty=2, desc="一阶装备与飞剑强化砂"),
    _recipe("forge_sand_t2", "研磨精钢砂", "forge", "forge", 15, 1, 4.5, 14, {"iron_ore": 2, "hard_bone": 1},         "sand_t2", output_qty=2, desc="二阶装备强化砂"),
    _recipe("forge_sand_t3", "研磨玄晶砂", "forge", "forge", 28, 2, 5.4, 24, {"dark_iron_ore": 2, "spirit_bone": 1},  "sand_t3", output_qty=2, desc="三阶装备强化砂"),

    _recipe("forge_repair_t1", "调制养器膏",     "forge", "forge", 1,  0, 3.5,  6, {"copper_ore": 1, "spirit_grass": 1},        "repair_paste_t1", desc="恢复装备耐久 +40"),
    _recipe("forge_repair_t2", "调制精炼养器膏", "forge", "forge", 15, 1, 4.4, 14, {"iron_ore": 1, "cloud_flower": 1},          "repair_paste_t2", desc="恢复装备耐久 +75"),
    _recipe("forge_repair_t3", "调制玄灵养器膏", "forge", "forge", 28, 2, 5.4, 24, {"dark_iron_ore": 1, "red_ganoderma": 1},    "repair_paste_t3", desc="恢复装备耐久 +100"),

    # --- Forging Real Equipment directly into st["bag"] (完整一阶~四阶 6件套) ---
    # 一阶 · 青竹锻体套 (6/6)
    _recipe("gear_t1_weapon", "锻造青铜剑",   "forge", "forge", 1,  0, 4.8, 10, {"bronze_ingot": 2, "pine_wood": 1},     "gear_t1_weapon", gear_spec={"slot": "武器", "gear_tier": 1, "name": "青铜淬锋剑"}, desc="锻造一阶青竹套·武器入行囊"),
    _recipe("gear_t1_robe",   "缝制兽皮道袍", "forge", "forge", 1,  0, 4.8, 10, {"beast_hide": 2, "pine_wood": 1},       "gear_t1_robe",   gear_spec={"slot": "道袍", "gear_tier": 1, "name": "青竹兽皮袍"}, desc="锻造一阶青竹套·道袍入行囊"),
    _recipe("gear_t1_crown",  "锻造青铜剑冠", "forge", "forge", 3,  0, 4.8, 11, {"bronze_ingot": 1, "beast_bone": 1},    "gear_t1_crown",  gear_spec={"slot": "剑冠", "gear_tier": 1, "name": "青铜凝神冠"}, desc="锻造一阶青竹套·剑冠入行囊"),
    _recipe("gear_t1_bracer", "锻造青竹护腕", "forge", "forge", 3,  0, 4.8, 11, {"bronze_ingot": 1, "beast_hide": 2},    "gear_t1_bracer", gear_spec={"slot": "护腕", "gear_tier": 1, "name": "青竹灵纹腕"}, desc="锻造一阶青竹套·护腕入行囊"),
    _recipe("gear_t1_belt",   "缝制青竹束腰", "forge", "forge", 4,  0, 4.8, 11, {"beast_hide": 2, "beast_bone": 1},      "gear_t1_belt",   gear_spec={"slot": "腰带", "gear_tier": 1, "name": "青竹固元带"}, desc="锻造一阶青竹套·腰带入行囊"),
    _recipe("gear_t1_boots",  "缝制行云剑履", "forge", "forge", 4,  0, 4.8, 11, {"beast_hide": 2, "spirit_grass": 1},    "gear_t1_boots",  gear_spec={"slot": "剑履", "gear_tier": 1, "name": "青竹行云履"}, desc="锻造一阶青竹套·剑履入行囊"),

    # 二阶 · 寒潭砺锋套 (6/6)
    _recipe("gear_t2_weapon", "锻造寒铁灵剑", "forge", "forge", 14, 1, 5.8, 20, {"iron_ingot": 2, "hard_bone": 1},       "gear_t2_weapon", gear_spec={"slot": "武器", "gear_tier": 2, "name": "寒潭精铁剑"}, desc="锻造二阶寒潭套·武器入行囊"),
    _recipe("gear_t2_robe",   "缝制玄鳞道袍", "forge", "forge", 14, 1, 5.8, 20, {"hard_hide": 2, "iron_ingot": 1},       "gear_t2_robe",   gear_spec={"slot": "道袍", "gear_tier": 2, "name": "寒潭玄鳞袍"}, desc="锻造二阶寒潭套·道袍入行囊"),
    _recipe("gear_t2_crown",  "锻造寒潭冰冠", "forge", "forge", 15, 1, 5.8, 21, {"iron_ingot": 2, "hard_bone": 1},       "gear_t2_crown",  gear_spec={"slot": "剑冠", "gear_tier": 2, "name": "寒潭冰心冠"}, desc="锻造二阶寒潭套·剑冠入行囊"),
    _recipe("gear_t2_bracer", "锻造碧鳞护腕", "forge", "forge", 16, 1, 5.8, 22, {"iron_ingot": 2, "hard_hide": 1},       "gear_t2_bracer", gear_spec={"slot": "护腕", "gear_tier": 2, "name": "寒潭碧鳞腕"}, desc="锻造二阶寒潭套·护腕入行囊"),
    _recipe("gear_t2_belt",   "缝制玄鳞束带", "forge", "forge", 16, 1, 5.8, 22, {"hard_hide": 2, "hard_bone": 1},        "gear_t2_belt",   gear_spec={"slot": "腰带", "gear_tier": 2, "name": "寒潭玄鳞带"}, desc="锻造二阶寒潭套·腰带入行囊"),
    _recipe("gear_t2_boots",  "缝制踏霜剑履", "forge", "forge", 17, 1, 5.8, 22, {"hard_hide": 2, "birch_wood": 1},       "gear_t2_boots",  gear_spec={"slot": "剑履", "gear_tier": 2, "name": "寒潭踏霜履"}, desc="锻造二阶寒潭套·剑履入行囊"),

    # 三阶 · 古冢剑意套 (6/6)
    _recipe("gear_t3_weapon", "锻造玄铁断虹剑","forge", "forge", 28, 2, 6.8, 34, {"dark_iron_ingot": 2, "spirit_bone": 1},"gear_t3_weapon", gear_spec={"slot": "武器", "gear_tier": 3, "name": "玄铁断虹剑"}, desc="锻造三阶古冢套·武器入行囊"),
    _recipe("gear_t3_robe",   "缝制灵兽剑袍", "forge", "forge", 28, 2, 6.8, 34, {"spirit_hide": 2, "dark_iron_ingot": 1},"gear_t3_robe",   gear_spec={"slot": "道袍", "gear_tier": 3, "name": "古冢灵兽袍"}, desc="锻造三阶古冢套·道袍入行囊"),
    _recipe("gear_t3_crown",  "锻造古冢剑冠", "forge", "forge", 29, 2, 6.8, 35, {"dark_iron_ingot": 2, "spirit_bone": 2},"gear_t3_crown",  gear_spec={"slot": "剑冠", "gear_tier": 3, "name": "古冢剑意冠"}, desc="锻造三阶古冢套·剑冠入行囊"),
    _recipe("gear_t3_bracer", "锻造古冢玄腕", "forge", "forge", 30, 2, 6.8, 36, {"dark_iron_ingot": 2, "spirit_hide": 2},"gear_t3_bracer", gear_spec={"slot": "护腕", "gear_tier": 3, "name": "古冢玄铁腕"}, desc="锻造三阶古冢套·护腕入行囊"),
    _recipe("gear_t3_belt",   "缝制古冢镇带", "forge", "forge", 30, 2, 6.8, 36, {"spirit_hide": 2, "spirit_bone": 2},    "gear_t3_belt",   gear_spec={"slot": "腰带", "gear_tier": 3, "name": "古冢镇灵带"}, desc="锻造三阶古冢套·腰带入行囊"),
    _recipe("gear_t3_boots",  "缝制古冢御履", "forge", "forge", 31, 2, 6.8, 36, {"spirit_hide": 2, "green_bamboo": 2},   "gear_t3_boots",  gear_spec={"slot": "剑履", "gear_tier": 3, "name": "古冢御风履"}, desc="锻造三阶古冢套·剑履入行囊"),

    # 四阶 · 太虚镇灵套 (6/6 · 金丹期秘银神兵)
    _recipe("gear_t4_weapon", "锻造太虚镇灵剑","forge", "forge", 42, 3, 8.0, 52, {"mithril_ingot": 2, "spirit_bone": 2, "ess_metal": 1}, "gear_t4_weapon", gear_spec={"slot": "武器", "gear_tier": 4, "name": "太虚镇灵剑"}, desc="锻造四阶太虚套·武器入行囊"),
    _recipe("gear_t4_robe",   "缝制太虚星纹袍","forge", "forge", 42, 3, 8.0, 52, {"mithril_ingot": 1, "spirit_hide": 3, "ess_wood": 1},  "gear_t4_robe",   gear_spec={"slot": "道袍", "gear_tier": 4, "name": "太虚星纹袍"}, desc="锻造四阶太虚套·道袍入行囊"),
    _recipe("gear_t4_crown",  "锻造太虚玄天冠","forge", "forge", 43, 3, 8.0, 54, {"mithril_ingot": 2, "spirit_bone": 2, "jade_shard": 2},"gear_t4_crown",  gear_spec={"slot": "剑冠", "gear_tier": 4, "name": "太虚玄天冠"}, desc="锻造四阶太虚套·剑冠入行囊"),
    _recipe("gear_t4_bracer", "锻造太虚灵罡腕","forge", "forge", 44, 3, 8.0, 55, {"mithril_ingot": 2, "spirit_hide": 2, "ess_fire": 1},  "gear_t4_bracer", gear_spec={"slot": "护腕", "gear_tier": 4, "name": "太虚灵罡腕"}, desc="锻造四阶太虚套·护腕入行囊"),
    _recipe("gear_t4_belt",   "缝制太虚玉衡带","forge", "forge", 44, 3, 8.0, 55, {"spirit_hide": 3, "spirit_bone": 2, "ess_earth": 1},   "gear_t4_belt",   gear_spec={"slot": "腰带", "gear_tier": 4, "name": "太虚玉衡带"}, desc="锻造四阶太虚套·腰带入行囊"),
    _recipe("gear_t4_boots",  "缝制太虚步虚履","forge", "forge", 45, 3, 8.0, 56, {"spirit_hide": 3, "ancient_sandalwood": 2, "ess_water": 1}, "gear_t4_boots", gear_spec={"slot": "剑履", "gear_tier": 4, "name": "太虚步虚履"}, desc="锻造四阶太虚套·剑履入行囊"),
    # 妖王专属 T4/T5 神兵配方（sw158：让玄煞妖骨/星渊魔鳞/五阶妖皇心等直接可锻！）
    _recipe("gear_yao_bone_blade", "锻造玄煞妖骨剑", "forge", "forge", 28, 3, 7.6, 54, {"yao_bone_t4": 2, "dark_iron_ingot": 3, "jade_shard": 2}, "gear_yao_bone_blade", gear_spec={"slot": "武器", "gear_tier": 4, "name": "玄煞妖骨剑"}, desc="以四阶玄煞妖骨铸成四阶妖王神兵·武器入行囊"),
    _recipe("gear_yao_scale_armor", "锻造星渊魔鳞甲", "forge", "forge", 30, 3, 7.6, 56, {"yao_scale_t4": 2, "spirit_hide": 3, "mithril_ingot": 2}, "gear_yao_scale_armor", gear_spec={"slot": "道袍", "gear_tier": 4, "name": "星渊魔鳞甲"}, desc="以四阶星渊魔鳞铸成四阶妖王护甲·道袍入行囊"),
    _recipe("gear_taixu_dragon_blade", "锻造太虚龙凰剑", "forge", "forge", 42, 3, 9.2, 78, {"yao_heart_t5": 1, "yao_horn_t5": 1, "yao_feather_t5": 1, "mithril_ingot": 3}, "gear_taixu_dragon_blade", gear_spec={"slot": "武器", "gear_tier": 5, "name": "太虚龙凰剑"}, desc="融五阶妖皇心、真龙角与焚天凰羽铸就五阶绝世神兵入行囊"),

    # 五阶 · 赤霄套 (6/6 · 元婴期星辰神兵)
    _recipe("gear_t5_weapon", "锻造赤霄焚天剑", "forge", "forge", 56, 4, 9.4, 72, {"star_ingot": 2, "thunder_wood": 2, "ess_fire": 2},          "gear_t5_weapon", gear_spec={"slot": "武器", "gear_tier": 5, "name": "赤霄·焚天剑"}, desc="锻造五阶赤霄套·武器入行囊"),
    _recipe("gear_t5_robe",   "缝制赤霄朱焰袍", "forge", "forge", 56, 4, 9.4, 72, {"star_ingot": 1, "spirit_hide": 4, "thunder_wood": 2},     "gear_t5_robe",   gear_spec={"slot": "道袍", "gear_tier": 5, "name": "赤霄·朱焰袍"}, desc="锻造五阶赤霄套·道袍入行囊"),
    _recipe("gear_t5_crown",  "锻造赤霄炎阳冠", "forge", "forge", 58, 4, 9.6, 75, {"star_ingot": 2, "spirit_bone": 3, "jade_shard": 3},       "gear_t5_crown",  gear_spec={"slot": "剑冠", "gear_tier": 5, "name": "赤霄·炎阳冠"}, desc="锻造五阶赤霄套·剑冠入行囊"),
    _recipe("gear_t5_bracer", "锻造赤霄熔金腕", "forge", "forge", 58, 4, 9.6, 75, {"star_ingot": 2, "spirit_hide": 3, "ess_metal": 2},        "gear_t5_bracer", gear_spec={"slot": "护腕", "gear_tier": 5, "name": "赤霄·熔金腕"}, desc="锻造五阶赤霄套·护腕入行囊"),
    _recipe("gear_t5_belt",   "缝制赤霄赤龙带", "forge", "forge", 60, 4, 9.8, 78, {"star_ingot": 1, "spirit_bone": 3, "ess_earth": 2},        "gear_t5_belt",   gear_spec={"slot": "腰带", "gear_tier": 5, "name": "赤霄·赤龙带"}, desc="锻造五阶赤霄套·腰带入行囊"),
    _recipe("gear_t5_boots",  "缝制赤霄踏火履", "forge", "forge", 60, 4, 9.8, 78, {"star_ingot": 1, "thunder_wood": 3, "ess_wood": 2},        "gear_t5_boots",  gear_spec={"slot": "剑履", "gear_tier": 5, "name": "赤霄·踏火履"}, desc="锻造五阶赤霄套·剑履入行囊"),

    # 六阶 · 玄霜套 (6/6 · 化神/炼虚期仙髓重兵)
    _recipe("gear_t6_weapon", "锻造玄霜御极剑", "forge", "forge", 70, 5, 11.2, 98,  {"star_ingot": 3, "immortal_jade_ore": 2, "ess_water": 3},      "gear_t6_weapon", gear_spec={"slot": "武器", "gear_tier": 6, "name": "玄霜·御极剑"}, desc="锻造六阶玄霜套·武器入行囊"),
    _recipe("gear_t6_robe",   "缝制玄霜冰魄袍", "forge", "forge", 70, 5, 11.2, 98,  {"star_ingot": 2, "void_spirit_wood": 2, "immortal_jade_ore": 1},"gear_t6_robe",   gear_spec={"slot": "道袍", "gear_tier": 6, "name": "玄霜·冰魄袍"}, desc="锻造六阶玄霜套·道袍入行囊"),
    _recipe("gear_t6_crown",  "锻造玄霜雪魄冠", "forge", "forge", 72, 5, 11.4, 102, {"star_ingot": 2, "immortal_jade_ore": 2, "jade_shard": 4},     "gear_t6_crown",  gear_spec={"slot": "剑冠", "gear_tier": 6, "name": "玄霜·雪魄冠"}, desc="锻造六阶玄霜套·剑冠入行囊"),
    _recipe("gear_t6_bracer", "锻造玄霜玄冰腕", "forge", "forge", 72, 5, 11.4, 102, {"star_ingot": 2, "immortal_jade_ore": 2, "ess_metal": 3},      "gear_t6_bracer", gear_spec={"slot": "护腕", "gear_tier": 6, "name": "玄霜·玄冰腕"}, desc="锻造六阶玄霜套·护腕入行囊"),
    _recipe("gear_t6_belt",   "缝制玄霜寒玉带", "forge", "forge", 74, 5, 11.6, 106, {"star_ingot": 2, "void_spirit_wood": 2, "ess_earth": 3},       "gear_t6_belt",   gear_spec={"slot": "腰带", "gear_tier": 6, "name": "玄霜·寒玉带"}, desc="锻造六阶玄霜套·腰带入行囊"),
    _recipe("gear_t6_boots",  "缝制玄霜寒玉履", "forge", "forge", 74, 5, 11.6, 106, {"star_ingot": 2, "void_spirit_wood": 3, "ess_water": 2},       "gear_t6_boots",  gear_spec={"slot": "剑履", "gear_tier": 6, "name": "玄霜·寒玉履"}, desc="锻造六阶玄霜套·剑履入行囊"),

    # 七阶 · 青莲套 (6/6 · 合体/大乘/渡劫期大道仙兵)
    _recipe("gear_t7_weapon", "锻造青莲大道剑", "forge", "forge", 84, 7, 13.5, 135, {"star_ingot": 4, "immortal_jade_ore": 3, "void_spirit_wood": 2, "phoenix_lotus": 2}, "gear_t7_weapon", gear_spec={"slot": "武器", "gear_tier": 7, "name": "青莲·大道剑"}, desc="锻造七阶青莲套·武器入行囊"),
    _recipe("gear_t7_robe",   "缝制青莲大道袍", "forge", "forge", 84, 7, 13.5, 135, {"star_ingot": 3, "void_spirit_wood": 3, "phoenix_lotus": 2, "dragon_marrow_herb": 2},"gear_t7_robe",   gear_spec={"slot": "道袍", "gear_tier": 7, "name": "青莲·大道袍"}, desc="锻造七阶青莲套·道袍入行囊"),
    _recipe("gear_t7_crown",  "锻造青莲仙莲冠", "forge", "forge", 86, 7, 13.8, 140, {"star_ingot": 3, "immortal_jade_ore": 3, "phoenix_lotus": 2, "jade_shard": 5},       "gear_t7_crown",  gear_spec={"slot": "剑冠", "gear_tier": 7, "name": "青莲·仙莲冠"}, desc="锻造七阶青莲套·剑冠入行囊"),
    _recipe("gear_t7_bracer", "锻造青莲道韵腕", "forge", "forge", 86, 7, 13.8, 140, {"star_ingot": 3, "immortal_jade_ore": 3, "void_spirit_wood": 2, "ess_metal": 4},     "gear_t7_bracer", gear_spec={"slot": "护腕", "gear_tier": 7, "name": "青莲·道韵腕"}, desc="锻造七阶青莲套·护腕入行囊"),
    _recipe("gear_t7_belt",   "缝制青莲青霞带", "forge", "forge", 88, 7, 14.0, 145, {"star_ingot": 3, "void_spirit_wood": 3, "dragon_marrow_herb": 2, "ess_earth": 4},    "gear_t7_belt",   gear_spec={"slot": "腰带", "gear_tier": 7, "name": "青莲·青霞带"}, desc="锻造七阶青莲套·腰带入行囊"),
    _recipe("gear_t7_boots",  "缝制青莲步莲履", "forge", "forge", 88, 7, 14.0, 145, {"star_ingot": 3, "void_spirit_wood": 3, "phoenix_lotus": 2, "ess_wood": 4},          "gear_t7_boots",  gear_spec={"slot": "剑履", "gear_tier": 7, "name": "青莲·步莲履"}, desc="锻造七阶青莲套·剑履入行囊"),

    # --- Alchemy / Artificing (炼金：一~四阶完整灵饰 + 寻宝宝石镶嵌 + 灵符全线) ---
    _recipe("gear_t1_jade",   "炼金静心玉佩", "talisman", "talisman", 1,  0, 5.0, 12, {"bronze_ingot": 1, "jade_shard": 1},                    "gear_t1_jade",   gear_spec={"slot": "玉佩", "gear_tier": 1, "name": "青云灵纹佩"}, desc="炼金雕琢一阶玉佩灵饰入行囊"),
    _recipe("gear_t1_ring",   "炼金青铜玉戒", "talisman", "talisman", 3,  0, 5.0, 13, {"bronze_ingot": 1, "cinnabar": 1},                      "gear_t1_ring",   gear_spec={"slot": "玉戒", "gear_tier": 1, "name": "青竹淬锋戒"}, desc="炼金锻制一阶玉戒灵饰入行囊"),
    _recipe("gear_t1_neck",   "炼金灵纹项链", "talisman", "talisman", 5,  0, 5.4, 15, {"bronze_ingot": 1, "jade_shard": 1, "cinnabar": 1},     "gear_t1_neck",   gear_spec={"slot": "项链", "gear_tier": 1, "name": "青云灵纹链"}, desc="炼金熔铸一阶项链灵饰入行囊"),
    _recipe("gear_t2_jade",   "炼金寒渊玉佩", "talisman", "talisman", 12, 1, 5.8, 22, {"iron_ingot": 1, "jade_shard": 2},                      "gear_t2_jade",   gear_spec={"slot": "玉佩", "gear_tier": 2, "name": "寒潭淬灵佩"}, desc="炼金雕琢二阶玉佩灵饰入行囊"),
    _recipe("gear_t2_ring",   "炼金寒铁玉戒", "talisman", "talisman", 15, 1, 6.0, 24, {"iron_ingot": 1, "cinnabar": 2},                        "gear_t2_ring",   gear_spec={"slot": "玉戒", "gear_tier": 2, "name": "寒潭玄锋戒"}, desc="炼金锻制二阶玉戒灵饰入行囊"),
    _recipe("gear_t2_neck",   "炼金赤霞灵链", "talisman", "talisman", 18, 1, 6.2, 26, {"iron_ingot": 1, "gem_agate": 1, "jade_shard": 2},      "gear_t2_neck",   gear_spec={"slot": "项链", "gear_tier": 2, "name": "寒潭赤霞链"}, desc="嵌寻宝赤霞玛瑙炼制二阶项链灵饰"),
    _recipe("gear_t3_jade",   "炼金沧溟玉佩", "talisman", "talisman", 24, 2, 6.8, 36, {"dark_iron_ingot": 1, "gem_pearl": 1, "jade_shard": 2}, "gear_t3_jade",   gear_spec={"slot": "玉佩", "gear_tier": 3, "name": "古冢沧溟佩"}, desc="嵌寻宝沧溟灵珠炼制三阶玉佩灵饰"),
    _recipe("gear_t3_ring",   "炼金沧溟玉戒", "talisman", "talisman", 26, 2, 6.8, 36, {"dark_iron_ingot": 1, "gem_pearl": 1, "cinnabar": 2},   "gear_t3_ring",   gear_spec={"slot": "玉戒", "gear_tier": 3, "name": "古冢沧溟戒"}, desc="嵌寻宝沧溟灵珠炼制三阶玉戒灵饰"),
    _recipe("gear_t3_neck",   "炼金太虚灵链", "talisman", "talisman", 28, 2, 6.8, 38, {"dark_iron_ingot": 1, "jade_shard": 2, "cinnabar": 2},  "gear_t3_neck",   gear_spec={"slot": "项链", "gear_tier": 3, "name": "古冢太虚链"}, desc="炼金熔铸三阶项链灵饰入行囊"),
    _recipe("gear_t4_jade",   "炼金星陨玉佩", "talisman", "talisman", 40, 3, 7.8, 54, {"mithril_ingot": 2, "gem_star": 1, "jade_shard": 3},    "gear_t4_jade",   gear_spec={"slot": "玉佩", "gear_tier": 4, "name": "太虚星陨佩"}, desc="嵌寻宝星陨晶核炼制四阶玉佩灵饰"),
    _recipe("gear_t4_ring",   "炼金星陨玉戒", "talisman", "talisman", 42, 3, 7.8, 54, {"mithril_ingot": 2, "gem_star": 1, "cinnabar": 3},      "gear_t4_ring",   gear_spec={"slot": "玉戒", "gear_tier": 4, "name": "太虚星陨戒"}, desc="嵌寻宝星陨晶核炼制四阶玉戒灵饰"),
    _recipe("gear_t4_neck",   "炼金星陨灵链", "talisman", "talisman", 44, 3, 8.0, 56, {"mithril_ingot": 2, "gem_star": 1, "jade_shard": 3},    "gear_t4_neck",   gear_spec={"slot": "项链", "gear_tier": 4, "name": "太虚星陨链"}, desc="嵌寻宝星陨晶核炼制四阶项链灵饰"),
    # 五~七阶 · 赤霄/玄霜/青莲灵饰全线
    _recipe("gear_t5_jade",   "炼金赤霄赤玉佩", "talisman", "talisman", 56, 4, 9.2, 74, {"star_ingot": 2, "gem_star": 1, "thunder_wood": 2},            "gear_t5_jade",   gear_spec={"slot": "玉佩", "gear_tier": 5, "name": "赤霄·赤玉佩"}, desc="炼金雕琢五阶赤霄套·玉佩灵饰"),
    _recipe("gear_t5_ring",   "炼金赤霄焚天戒", "talisman", "talisman", 58, 4, 9.4, 76, {"star_ingot": 2, "gem_star": 1, "cinnabar": 4},                "gear_t5_ring",   gear_spec={"slot": "玉戒", "gear_tier": 5, "name": "赤霄·焚天戒"}, desc="炼金锻制五阶赤霄套·玉戒灵饰"),
    _recipe("gear_t5_neck",   "炼金赤霄赤阳链", "talisman", "talisman", 60, 4, 9.6, 78, {"star_ingot": 2, "gem_star": 1, "jade_shard": 4},              "gear_t5_neck",   gear_spec={"slot": "项链", "gear_tier": 5, "name": "赤霄·赤阳链"}, desc="炼金熔铸五阶赤霄套·项链灵饰"),
    _recipe("gear_t6_jade",   "炼金玄霜寒髓佩", "talisman", "talisman", 70, 5, 11.0, 100, {"star_ingot": 2, "immortal_jade_ore": 2, "gem_star": 1},     "gear_t6_jade",   gear_spec={"slot": "玉佩", "gear_tier": 6, "name": "玄霜·寒髓佩"}, desc="炼金雕琢六阶玄霜套·玉佩灵饰"),
    _recipe("gear_t6_ring",   "炼金玄霜霜华戒", "talisman", "talisman", 72, 5, 11.2, 104, {"star_ingot": 2, "immortal_jade_ore": 2, "cinnabar": 5},     "gear_t6_ring",   gear_spec={"slot": "玉戒", "gear_tier": 6, "name": "玄霜·霜华戒"}, desc="炼金锻制六阶玄霜套·玉戒灵饰"),
    _recipe("gear_t6_neck",   "炼金玄霜玄冰链", "talisman", "talisman", 74, 5, 11.4, 108, {"star_ingot": 2, "immortal_jade_ore": 2, "void_spirit_wood": 1},"gear_t6_neck", gear_spec={"slot": "项链", "gear_tier": 6, "name": "玄霜·玄冰链"}, desc="炼金熔铸六阶玄霜套·项链灵饰"),
    _recipe("gear_t7_jade",   "炼金青莲鸿蒙佩", "talisman", "talisman", 84, 7, 13.2, 138, {"star_ingot": 3, "immortal_jade_ore": 3, "phoenix_lotus": 2}, "gear_t7_jade",  gear_spec={"slot": "玉佩", "gear_tier": 7, "name": "青莲·鸿蒙佩"}, desc="炼金雕琢七阶青莲套·玉佩灵饰"),
    _recipe("gear_t7_ring",   "炼金青莲仙元戒", "talisman", "talisman", 86, 7, 13.5, 142, {"star_ingot": 3, "immortal_jade_ore": 3, "dragon_marrow_herb": 2},"gear_t7_ring",gear_spec={"slot": "玉戒", "gear_tier": 7, "name": "青莲·仙元戒"}, desc="炼金锻制七阶青莲套·玉戒灵饰"),
    _recipe("gear_t7_neck",   "炼金青莲青莲链", "talisman", "talisman", 88, 7, 13.8, 146, {"star_ingot": 3, "immortal_jade_ore": 3, "phoenix_lotus": 2, "gem_star": 2},"gear_t7_neck", gear_spec={"slot": "项链", "gear_tier": 7, "name": "青莲·青莲链"}, desc="炼金熔铸七阶青莲套·项链灵饰"),
    _recipe("tal_paper",    "裁制符纸",     "talisman", "talisman", 1,  0, 3.0,  4, {"pine_wood": 2},                                    "talisman_paper", output_qty=2, desc="以灵松木裁制空白符纸（合成原料，用于后续绘制鉴宝符、护器符、五行符与寻龙罗盘）"),
    _recipe("tal_appraise", "绘制鉴宝符",   "talisman", "talisman", 1,  0, 4.8, 12, {"talisman_paper": 2, "cinnabar": 1},                "tal_appraise",   desc="鉴定装备激发珍稀五行剑威/会心/气血/破甲灵纹"),
    _recipe("tal_protect",  "绘制护器符",   "talisman", "talisman", 4,  0, 4.8, 12, {"talisman_paper": 2, "cinnabar": 1},                "tal_protect",    desc="装备强化 +5 以上失败保底不降级"),
    _recipe("tal_lucky",    "绘制天工幸运符","talisman", "talisman", 12, 1, 5.4, 20, {"talisman_paper": 2, "cinnabar": 2, "jade_shard": 1},"tal_lucky",     desc="装备强化成功率 +12%，可自给自足"),
    _recipe("tal_thunder_lucky", "雷击紫霄幸运符", "talisman", "talisman", 48, 3, 6.2, 42, {"thunder_wood": 2, "cinnabar": 2, "ess_fire": 1}, "tal_lucky", output_qty=2, desc="以雷击木精绘天工幸运符×2，高阶强化利器"),
    _recipe("tal_metal",    "绘制锐金符",   "talisman", "talisman", 3,  0, 4.0,  8, {"talisman_paper": 1, "ess_metal": 1},               "tal_metal",      desc="增强金行飞剑威力"),
    _recipe("tal_wood",     "绘制青木符",   "talisman", "talisman", 3,  0, 4.0,  8, {"talisman_paper": 1, "ess_wood": 1},                "tal_wood",       desc="增强木行续航回春"),
    _recipe("tal_water",    "绘制玄水符",   "talisman", "talisman", 3,  0, 4.0,  8, {"talisman_paper": 1, "ess_water": 1},               "tal_water",      desc="增强水行灵力回复"),
    _recipe("tal_fire",     "绘制烈火符",   "talisman", "talisman", 3,  0, 4.0,  8, {"talisman_paper": 1, "ess_fire": 1},                "tal_fire",       desc="增强火行烈焰爆发"),
    _recipe("tal_earth",    "绘制厚土符",   "talisman", "talisman", 3,  0, 4.0,  8, {"talisman_paper": 1, "ess_earth": 1},               "tal_earth",      desc="增强土行护体灵盾"),

    # --- LingShan Cooking (剑厨灵膳 · 10道覆盖一阶~四阶) ---
    _recipe("cook_hp_t1",     "烹制清炖灵鲫羹", "cook", "cook", 1,  0,  6.0,  8, {"spirit_crucian": 1, "spirit_grass": 1, "pine_wood": 1},      "food_hp_t1",     desc="立即恢复 60 + 12% 气血"),
    _recipe("cook_combat_t1", "烹制炙烤妖兽肉", "cook", "cook", 1,  0,  8.0, 10, {"beast_meat": 2, "pine_wood": 1},                             "food_combat_t1", desc="30分钟内实战五行剑艺经验 +18%"),
    _recipe("cook_qi_t1",     "烹制青草养气汤", "cook", "cook", 1,  0,  8.0, 10, {"spirit_grass": 3, "pine_wood": 2},                           "food_qi_t1",     desc="30分钟内行中修修为 +15%"),
    _recipe("cook_hp_t2",     "烹制云花灵鲤煲", "cook", "cook", 15, 1, 10.0, 18, {"spirit_carp": 1, "cloud_flower": 1, "birch_wood": 1},        "food_hp_t2",     desc="立即恢复 150 + 22% 气血"),
    _recipe("cook_combat_t2", "烹制玄火灵肉炙", "cook", "cook", 15, 1, 12.0, 22, {"hard_meat": 2, "cloud_flower": 1, "birch_wood": 1},          "food_combat_t2", desc="30分钟内实战五行剑艺经验 +25%"),
    _recipe("cook_hp_t3",     "烹制银鳟玉芝羹", "cook", "cook", 28, 2, 12.0, 32, {"silver_trout": 2, "red_ganoderma": 1, "green_bamboo": 1},    "food_hp_t3",     desc="立即恢复 320 + 30% 气血"),
    _recipe("cook_qi_t3",     "烹制灵兽参王汤", "cook", "cook", 30, 2, 14.0, 38, {"spirit_meat": 2, "nine_leaf_ginseng": 1, "ancient_sandalwood": 1}, "food_qi_t3", desc="30分钟内行中修修为 +30%"),
    _recipe("cook_combat_t4", "烹制金鳞淬剑炙", "cook", "cook", 42, 3, 15.0, 50, {"gold_carp": 2, "nine_leaf_ginseng": 1, "ancient_sandalwood": 1},   "food_combat_t4", desc="30分钟内实战五行剑艺经验 +32%"),
    _recipe("cook_hp_t4",     "烹制太虚龙鱼宴", "cook", "cook", 48, 3, 16.0, 58, {"taixu_fish": 2, "heaven_lotus": 1, "thunder_wood": 1},       "food_hp_t4",     desc="立即恢复 520 + 38% 气血"),
    _recipe("cook_qi_t4",     "烹制九叶养神汤", "cook", "cook", 48, 3, 16.0, 60, {"gold_carp": 1, "heaven_lotus": 1, "spirit_meat": 2},         "food_qi_t4",     desc="30分钟内行中修修为 +38%"),
    # --- High-Tier Material Conversion (补齐秘银/星辰铁/雷击木高效转化) ---
    _recipe("smelt_silver_ingot", "秘银熔炼玄铁锭", "forge",    "forge",    40, 2, 5.0, 28, {"spirit_silver_ore": 2}, "dark_iron_ingot", output_qty=3, desc="以高阶秘银矿高效熔炼玄铁锭×3"),
    _recipe("forge_star_sand",    "星辰铁炼玄晶砂", "forge",    "forge",    50, 3, 5.5, 42, {"star_iron_ore": 2},     "sand_t3",         output_qty=3, desc="以星辰铁精炼玄晶砂×3，供高阶强化"),
    _recipe("tal_thunder_paper",  "雷击木裁紫霄符纸","talisman","talisman", 45, 3, 4.5, 34, {"thunder_wood": 1},      "talisman_paper",  output_qty=8, desc="以雷击木一次裁制高阶符纸×8"),
]

CRAFT_RECIPE_MAP: dict[str, dict] = {r["id"]: r for r in CRAFT_RECIPES}

# ---------------------------------------------------------------------------
# 6. Five-Element Flying Sword Meridians, Generation/Counter & 10 Root Combos
# ---------------------------------------------------------------------------

ELEMENTS: dict[str, dict] = {
    "metal": {"id": "metal", "name": "金", "title": "庚金剑脉", "color": "#c99a2e", "style": "破防暴击", "essence_id": "ess_metal"},
    "wood":  {"id": "wood",  "name": "木", "title": "青木剑脉", "color": "#2f7d4f", "style": "生机续航", "essence_id": "ess_wood"},
    "water": {"id": "water", "name": "水", "title": "玄水剑脉", "color": "#2d689c", "style": "寒滞控场", "essence_id": "ess_water"},
    "fire":  {"id": "fire",  "name": "火", "title": "离火剑脉", "color": "#c4452b", "style": "烈焰灼烧", "essence_id": "ess_fire"},
    "earth": {"id": "earth", "name": "土", "title": "厚土剑脉", "color": "#8b693c", "style": "护盾减伤", "essence_id": "ess_earth"},
}

ELEMENT_ORDER: list[str] = ["metal", "wood", "water", "fire", "earth"]

# Generation (相生): 金→水→木→火→土→金
ELEMENT_GEN: dict[str, str] = {
    "metal": "water",
    "water": "wood",
    "wood":  "fire",
    "fire":  "earth",
    "earth": "metal",
}

# Counter (相克): 金→木→土→水→火→金
ELEMENT_CTR: dict[str, str] = {
    "metal": "wood",
    "wood":  "earth",
    "earth": "water",
    "water": "fire",
    "fire":  "metal",
}

# 10 Double-Meridian Combo Passives (unlocks at 炼气 5层 or active preview before)
ROOT_COMBOS: dict[tuple[str, str], dict] = {
    # 5 Generating Pairs
    ("fire", "wood"):   {"id": "wood_fire",   "name": "借木生火", "relation": "generate", "desc": "木生火相生伤害 ×1.30，火系灼烧效果 +35%", "bonus": {"gen_mult": 1.30, "burn_pct": 35}},
    ("earth", "metal"): {"id": "earth_metal", "name": "厚土藏锋", "relation": "generate", "desc": "土生金相生伤害 ×1.30，护盾转化与破防 +30%", "bonus": {"gen_mult": 1.30, "shield_pct": 30}},
    ("metal", "water"): {"id": "metal_water", "name": "金寒水冷", "relation": "generate", "desc": "金生水相生伤害 ×1.30，寒滞减攻效果 +25%", "bonus": {"gen_mult": 1.30, "slow_pct": 25}},
    ("water", "wood"):  {"id": "water_wood",  "name": "润物生根", "relation": "generate", "desc": "水生木相生伤害 ×1.30，木系吸血回春 +35%", "bonus": {"gen_mult": 1.30, "heal_pct": 35}},
    ("earth", "fire"):  {"id": "fire_earth",  "name": "焚土成岩", "relation": "generate", "desc": "火生土相生伤害 ×1.30，护体承伤减免 +10%", "bonus": {"gen_mult": 1.30, "dr_pct": 10}},
    # 5 Countering Pairs
    ("metal", "wood"):  {"id": "metal_wood",  "name": "断木", "relation": "counter", "desc": "金克木相克伤害 ×1.36，暴击伤害 +18%", "bonus": {"ctr_mult": 1.36, "crit_dmg_pct": 18}},
    ("earth", "wood"):  {"id": "wood_earth",  "name": "盘根", "relation": "counter", "desc": "木克土相克伤害 ×1.36，普攻与剑诀吸血 +4%", "bonus": {"ctr_mult": 1.36, "lifesteal_pct": 4}},
    ("earth", "water"): {"id": "earth_water", "name": "筑堤", "relation": "counter", "desc": "土克水相克伤害 ×1.36，受击获得 12% 护盾", "bonus": {"ctr_mult": 1.36, "shield_on_hit": 12}},
    ("fire", "water"):  {"id": "water_fire",  "name": "灭焰", "relation": "counter", "desc": "水克火相克伤害 ×1.36，全部剑诀耗灵力 -12%", "bonus": {"ctr_mult": 1.36, "mp_save_pct": 12}},
    ("fire", "metal"):  {"id": "fire_metal",  "name": "熔金", "relation": "counter", "desc": "火克金相克伤害 ×1.36，无视目标护甲 +15%", "bonus": {"ctr_mult": 1.36, "armor_pen_pct": 15}},
}


def get_root_combo(el_a: str | None, el_b: str | None) -> dict | None:
    if not el_a or not el_b or el_a == el_b:
        return None
    pair = tuple(sorted((str(el_a), str(el_b))))
    return ROOT_COMBOS.get(pair)


def get_element_relation(prev_el: str | None, cur_el: str | None) -> str:
    """Return 'generate', 'counter', or 'none' for casting cur_el onto prev_el seal."""
    if not prev_el or not cur_el or prev_el == cur_el:
        return "none"
    if ELEMENT_GEN.get(prev_el) == cur_el:
        return "generate"
    if ELEMENT_CTR.get(cur_el) == prev_el or ELEMENT_CTR.get(prev_el) == cur_el:
        return "counter"
    return "none"


# Area beast guard element mapping for all 24 zones across 3 concentric rings (sw67)
AREA_ELEMENTS: dict[str, str] = {
    # Ring 1 (近城新手环 · 炼体境 S0)
    "0:稻草人":       "wood",
    "0:稻草人(精英)": "wood",
    "0:蛤蟆":         "water",
    "0:寒芦鹭":       "water",
    "0:多钩猫":       "earth",
    "0:钉耙猫(精英)": "fire",
    "0:毒蜘蛛":       "metal",
    # Ring 2 (中环历练 · 炼气/筑基/金丹 S1~S3)
    "1:黑风妖卒":     "water",
    "1:潭蛇精":       "water",
    "2:古冢剑骨":     "metal",
    "2:引魂灯":       "fire",
    "2:赤耳夜蝠":     "earth",
    "3:阴煞尸傀":     "earth",
    "3:铜甲兜虫":     "metal",
    "3:负印龟":       "earth",
    # Ring 3 (外环绝域 · 元婴~渡劫 S4~S9)
    "4:赤炎古魔":     "fire",
    "4:焦尾蝎":       "fire",
    "4:赤羽鸢":       "fire",
    "5:太虚石魔":     "metal",
    "5:望月枭":       "water",
    "6:鸿蒙妖龙":     "water",
    "7:九霄雷灵":     "wood",
    "8:太虚神傀":     "wood",
    "9:鸿蒙道影":     "wood",
}

BIOME_DEFAULT_ELEMENTS: dict[str, str] = {
    "bamboo":   "wood",
    "brook":    "water",
    "grove":    "wood",
    "foothill": "earth",
    "stream":   "water",
    "tomb":     "metal",
    "pillars":  "earth",
    "crimson":  "fire",
    "frost":    "water",
    "lotus":    "wood",
}


def area_beast_element(area_id: str, biome_id: str = "") -> str:
    """Resolve balanced guard element for any of the 24 areas (with biome fallback)."""
    if area_id in AREA_ELEMENTS:
        return AREA_ELEMENTS[area_id]
    if biome_id and biome_id in BIOME_DEFAULT_ELEMENTS:
        return BIOME_DEFAULT_ELEMENTS[biome_id]
    return "wood"

# ---------------------------------------------------------------------------
# 7. Flying Sword 5-Element Spell Roster (5 elements x 15 spells = 75)
# ---------------------------------------------------------------------------

def _sp(
    sid: str,
    el: str,
    layer: int,
    req_stage: int,
    name: str,
    cd: float,
    mp: int,
    mult: float,
    effect_type: str,
    effect_val: float,
    desc: str,
    passive: bool = False,
    cost_pts: int = 1,
) -> dict:
    return {
        "id": sid,
        "element": el,
        "layer": layer,
        "req_stage": req_stage,
        "name": name,
        "cd": cd,
        "mp": mp,
        "mult": mult,
        "effect_type": effect_type,
        "effect_val": effect_val,
        "passive": passive,
        "cost_pts": cost_pts,
        "desc": desc,
    }


SWORD_SPELLS: list[dict] = [
    # --- Metal (庚金) ---
    _sp("metal_basic",  "metal", 0, 0, "庚金剑气",   1.2,  0, 1.05, "armor_break", 0.08, "基础金系飞剑突刺，留「金印」并削弱护甲 8%", cost_pts=0),
    _sp("metal_l1_a",   "metal", 1, 0, "断金斩",     3.5,  8, 1.48, "armor_break", 0.16, "凝锐金剑意斩下，破甲 16%"),
    _sp("metal_l1_b",   "metal", 1, 0, "飞针剑雨",   4.0,  9, 1.38, "crit_up",     0.15, "分化三道金芒剑针，本击暴击率 +15%"),
    _sp("metal_l1_c", "metal", 1, 0, "雁翎齐飞", 4.6, 10, 1.43, "armor_break", 0.18, "九剑排雁阵，依次穿甲，破甲 18%"),
    _sp("metal_l2_a",   "metal", 2, 0, "裂空剑诀",   5.5, 14, 1.82, "armor_break", 0.22, "破空疾斩，对带有土印目标触发厚土生金重创"),
    _sp("metal_l2_b",   "metal", 2, 0, "金锋护身",   7.0, 12, 1.25, "shield",      0.16, "召金剑环身，造成伤害并获 16% 气血护盾"),
    _sp("metal_l2_c", "metal", 2, 0, "流光分影剑", 5, 12, 1.68, "crit_up", 0.16, "三剑分影交错穿心，本击暴击率提高 16%"),
    _sp("metal_l3_a",   "metal", 3, 1, "七杀庚金剑", 7.5, 18, 2.25, "crit_up",     0.22, "主脉三层：七道杀剑齐出，高暴击斩杀"),
    _sp("metal_l3_b",   "metal", 3, 1, "斩妖金锁",   8.0, 16, 1.95, "armor_break", 0.30, "主脉三层：金链锁妖，大幅削弱妖兽防御"),
    _sp("metal_l3_c", "metal", 3, 1, "天门落剑", 8.4, 20, 2.22, "crit_up", 0.21, "十八剑悬于天门，分三轮落下，本击暴击率提高 21%"),
    _sp("metal_l4_a",   "metal", 4, 2, "剑意通玄",   0.0,  0, 0.00, "passive_crit",0.10, "主脉四层被动：金系剑诀暴击率 +10%", passive=True),
    _sp("metal_l4_b",   "metal", 4, 2, "锐锋无匹",   0.0,  0, 0.00, "passive_dmg", 0.12, "主脉四层被动：金系剑诀伤害 +12%", passive=True),
    _sp("metal_l5_a",   "metal", 5, 2, "太白裂星剑",10.0, 26, 2.85, "armor_break", 0.35, "主脉五层：引太白星芒化剑，破甲斩灭"),
    _sp("metal_l5_b", "metal", 5, 2, "天罡列宿剑", 11, 27, 2.74, "crit_up", 0.27, "列宿结阵，七星贯敌，本击暴击率提高 27%"),
    _sp("metal_divine", "metal", 6, 3, "万剑诛仙阵",16.0, 38, 3.80, "crit_up",     0.35, "本命金剑神通：万道庚金神剑倾泻而下", cost_pts=2),

    # --- Wood (青木) ---
    _sp("wood_basic",   "wood",  0, 0, "青木灵剑",   1.2,  0, 1.00, "lifesteal",   0.10, "基础木系飞剑，留「木印」并汲取 10% 伤害为气血", cost_pts=0),
    _sp("wood_l1_a",    "wood",  1, 0, "青藤缠剑",   3.8,  8, 1.38, "lifesteal",   0.18, "青藤剑光缠绕妖物，吸血 18%"),
    _sp("wood_l1_b",    "wood",  1, 0, "回春剑露",   5.5, 10, 0.90, "heal",        0.16, "剑锋洒下生机剑露，回复 16% 最大气血"),
    _sp("wood_l1_c", "wood", 1, 0, "双燕回巢", 4.8, 9, 1.29, "lifesteal", 0.21, "六剑分路交剪，回身汲取本击伤害的 21% 为气血"),
    _sp("wood_l2_a",    "wood",  2, 0, "苍松落叶斩", 5.5, 13, 1.72, "lifesteal",   0.22, "连绵剑意如松针倾落，对水印目标触发双倍回春"),
    _sp("wood_l2_b",    "wood",  2, 0, "枯木逢春",   7.5, 14, 1.10, "heal",        0.24, "化剑意为生机，回复 24% 气血"),
    _sp("wood_l2_c", "wood", 2, 0, "碧叶归元", 6, 11, 1.33, "mp_restore", 16, "旋叶回剑，返还 16 点剑意"),
    _sp("wood_l3_a",    "wood",  3, 1, "青帝长生剑", 8.0, 18, 2.05, "lifesteal",   0.28, "主脉三层：长生剑意生生不息，攻守兼备"),
    _sp("wood_l3_b",    "wood",  3, 1, "万木森罗",   8.5, 17, 1.88, "poison_dot",  0.30, "主脉三层：森罗木毒剑气持续侵蚀妖躯"),
    _sp("wood_l3_c", "wood", 3, 1, "青莲轮剑", 9.2, 17, 1.64, "heal", 0.22, "十二剑绽作莲轮，合瓣回春，回复 22% 最大气血"),
    _sp("wood_l4_a",    "wood",  4, 2, "生机绵长",   0.0,  0, 0.00, "passive_heal",0.15, "主脉四层被动：木系回复与吸血效果 +15%", passive=True),
    _sp("wood_l4_b",    "wood",  4, 2, "灵木护心",   0.0,  0, 0.00, "passive_dr",  0.08, "主脉四层被动：受到妖兽攻击减伤 +8%", passive=True),
    _sp("wood_l5_a",    "wood",  5, 2, "建木通天剑",10.5, 25, 2.60, "lifesteal",   0.35, "主脉五层：上古建木剑影镇压，汲取海量气血"),
    _sp("wood_l5_b", "wood", 5, 2, "万花渡厄", 12, 26, 2.16, "heal", 0.29, "重瓣莲华盛放，回复 29% 最大气血"),
    _sp("wood_divine",  "wood",  6, 3, "青莲造化剑",16.0, 36, 3.45, "heal",        0.35, "本命木剑神通：青莲剑阵绽放，重创敌酋并回春 35%", cost_pts=2),

    # --- Water (玄水) ---
    _sp("water_basic",  "water", 0, 0, "玄水剑波",   1.2,  0, 1.02, "slow",        0.10, "基础水系飞剑，留「水印」并寒滞敌攻 10%", cost_pts=0),
    _sp("water_l1_a",   "water", 1, 0, "寒冰刺",     3.5,  8, 1.44, "slow",        0.18, "凝玄冰剑刺破敌，降低妖兽反击伤害 18%"),
    _sp("water_l1_b",   "water", 1, 0, "流云回澜",   5.0,  6, 1.22, "mp_restore", 14.0,  "以柔克刚借势回灵，恢复 14 点剑意"),
    _sp("water_l1_c", "water", 1, 0, "游龙引剑", 4.5, 8, 1.35, "mp_restore", 11, "十二剑衔尾游走，返还 11 点剑意"),
    _sp("water_l2_a",   "water", 2, 0, "玄霜漫天",   5.8, 13, 1.76, "slow",        0.24, "剑气化霜雪，对金印目标触发金生水双倍寒滞"),
    _sp("water_l2_b",   "water", 2, 0, "沧澜镜影",   7.0, 12, 1.35, "shield",      0.18, "玄水凝镜护体，造成伤害并获得 18% 护盾"),
    _sp("water_l2_c", "water", 2, 0, "月涌寒江", 6, 12, 1.58, "slow", 0.24, "冰轮斩落，削弱妖兽反击 24%"),
    _sp("water_l3_a",   "water", 3, 1, "北冥寒剑诀", 7.8, 17, 2.15, "slow",        0.30, "主脉三层：北冥玄寒剑意冻结妖兽攻势"),
    _sp("water_l3_b",   "water", 3, 1, "潮汐连剑",   7.2, 15, 1.98, "mp_restore", 20.0,  "主脉三层：潮汐连斩，击中返还 20 点剑意"),
    _sp("water_l3_c", "water", 3, 1, "双螭绞浪", 8.1, 18, 2.02, "slow", 0.34, "十六剑盘成双螭，削弱妖兽反击 34%"),
    _sp("water_l4_a",   "water", 4, 2, "水润剑心",   0.0,  0, 0.00, "passive_mp",  0.15, "主脉四层被动：水系剑诀消耗灵力 -15%", passive=True),
    _sp("water_l4_b",   "water", 4, 2, "玄冰领域",   0.0,  0, 0.00, "passive_dr",  0.08, "主脉四层被动：寒气护体减伤 +8%", passive=True),
    _sp("water_l5_a",   "water", 5, 2, "弱水倾天剑",10.0, 24, 2.72, "slow",        0.35, "主脉五层：弱水化剑河倾泻，重伤并深寒滞敌"),
    _sp("water_l5_b", "water", 5, 2, "镜海回天", 11, 24, 2.35, "shield", 0.31, "冰镜护身，获得 31% 最大气血护盾"),
    _sp("water_divine", "water", 6, 3, "沧溟灭世斩",16.0, 36, 3.65, "slow",        0.45, "本命水剑神通：沧溟冰海剑域降临", cost_pts=2),

    # --- Fire (离火) ---
    _sp("fire_basic",   "fire",  0, 0, "离火剑芒",   1.2,  0, 1.08, "burn",        0.15, "基础火系飞剑，留「火印」并附加 15% 灼烧", cost_pts=0),
    _sp("fire_l1_a",    "fire",  1, 0, "赤焰连斩",   3.5,  9, 1.54, "burn",        0.24, "烈焰缠剑疾斩，附加高额灼烧伤害"),
    _sp("fire_l1_b",    "fire",  1, 0, "炎爆剑轮",   4.5, 11, 1.66, "burn",        0.20, "火轮飞剑旋转炸裂，瞬间高爆发"),
    _sp("fire_l1_c", "fire", 1, 0, "流火逐星", 4.9, 10, 1.46, "burn", 0.26, "八剑弧射如流火，附加灼烧"),
    _sp("fire_l2_a",    "fire",  2, 0, "焚天剑意",   5.8, 15, 1.92, "burn",        0.32, "烈火燎原，对木印目标触发借木生火双倍灼烧"),
    _sp("fire_l2_b",    "fire",  2, 0, "朱雀羽剑",   6.5, 14, 1.80, "crit_up",     0.18, "化朱雀炎羽齐射，暴击率 +18%"),
    _sp("fire_l2_c", "fire", 2, 0, "焰蝶穿云", 5.6, 13, 1.76, "armor_break", 0.17, "炎翼穿甲，破甲 17%"),
    _sp("fire_l3_a",    "fire",  3, 1, "南明离火剑", 7.8, 20, 2.38, "burn",        0.40, "主脉三层：南明离火焚邪，极致火系伤害"),
    _sp("fire_l3_b",    "fire",  3, 1, "熔岩剑瀑",   8.2, 18, 2.18, "armor_break", 0.25, "主脉三层：熔火剑瀑融甲破防"),
    _sp("fire_l3_c", "fire", 3, 1, "赤鸾剑翼", 8.6, 20, 2.28, "crit_up", 0.2, "十四剑振翼齐射，本击暴击率提高 20%"),
    _sp("fire_l4_a",    "fire",  4, 2, "炽焰焚心",   0.0,  0, 0.00, "passive_dmg", 0.14, "主脉四层被动：火系剑诀伤害 +14%", passive=True),
    _sp("fire_l4_b",    "fire",  4, 2, "炎阳烈势",   0.0,  0, 0.00, "passive_crit",0.10, "主脉四层被动：火系剑诀暴击率 +10%", passive=True),
    _sp("fire_l5_a",    "fire",  5, 2, "大日焚穹剑",10.5, 28, 3.00, "burn",        0.50, "主脉五层：化大日金乌剑光焚尽妖邪"),
    _sp("fire_l5_b", "fire", 5, 2, "凤鸣九天", 11, 29, 2.88, "crit_up", 0.26, "凤凰展翼，炎羽飞射，本击暴击率提高 26%"),
    _sp("fire_divine",  "fire",  6, 3, "赤霄灭魔劫",16.0, 40, 4.05, "burn",        0.65, "本命火剑神通：引九天赤霄炎劫斩落", cost_pts=2),

    # --- Earth (厚土) ---
    _sp("earth_basic",  "earth", 0, 0, "厚土重剑",   1.2,  0, 1.02, "shield",      0.08, "基础土系重剑，留「土印」并获 8% 气血护盾", cost_pts=0),
    _sp("earth_l1_a",   "earth", 1, 0, "裂石斩",     3.6,  8, 1.44, "shield",      0.14, "重剑崩石，造成伤害并凝 14% 护盾"),
    _sp("earth_l1_b",   "earth", 1, 0, "玄岩剑壁",   5.5, 10, 1.05, "shield",      0.26, "御剑布玄岩盾壁，获得 26% 最大气血护盾"),
    _sp("earth_l1_c", "earth", 1, 0, "八方镇剑", 5.4, 10, 1.28, "shield", 0.2, "八剑破土合围，获得 20% 最大气血护盾"),
    _sp("earth_l2_a",   "earth", 2, 0, "山岳镇剑",   6.0, 14, 1.78, "shield",      0.22, "剑势如岳，对火印目标触发火生土双倍护盾"),
    _sp("earth_l2_b",   "earth", 2, 0, "地脉震荡",   6.5, 13, 1.65, "slow",        0.20, "剑插地脉震荡妖足，减攻 20%"),
    _sp("earth_l2_c", "earth", 2, 0, "悬岩坠星", 5.8, 12, 1.71, "armor_break", 0.19, "岩锥从天而降，破甲 19%"),
    _sp("earth_l3_a",   "earth", 3, 1, "昆仑镇岳剑", 8.0, 18, 2.18, "shield",      0.30, "主脉三层：昆仑山影化剑镇压，护盾厚重"),
    _sp("earth_l3_b",   "earth", 3, 1, "玄黄剑罡",   8.5, 16, 1.85, "shield",      0.35, "主脉三层：玄黄之气化罡护主"),
    _sp("earth_l3_c", "earth", 3, 1, "玄武剑垣", 9, 19, 1.82, "shield", 0.36, "十五剑结三重剑垣向前推进，获得 36% 最大气血护盾"),
    _sp("earth_l4_a",   "earth", 4, 2, "不动如山",   0.0,  0, 0.00, "passive_dr",  0.12, "主脉四层被动：常驻承伤减免 +12%", passive=True),
    _sp("earth_l4_b",   "earth", 4, 2, "厚德载剑",   0.0,  0, 0.00, "passive_shd", 0.20, "主脉四层被动：土系护盾量 +20%", passive=True),
    _sp("earth_l5_a",   "earth", 5, 2, "戊土崩天剑",10.5, 25, 2.68, "shield",      0.38, "主脉五层：戊土巨剑崩天裂地"),
    _sp("earth_l5_b", "earth", 5, 2, "地龙翻岳", 11, 26, 2.58, "slow", 0.33, "地脉逐段破土，削弱妖兽反击 33%"),
    _sp("earth_divine", "earth", 6, 3, "不周镇仙碑",16.0, 36, 3.55, "shield",      0.50, "本命土剑神通：化不周神山镇杀妖邪并得半血神盾", cost_pts=2),
]

SWORD_SPELL_MAP: dict[str, dict] = {s["id"]: s for s in SWORD_SPELLS}

# ---------------------------------------------------------------------------
# 8. Combat Heart-Method AI Presets
# ---------------------------------------------------------------------------

MIND_PRESETS: dict[str, dict] = {
    "steady": {
        "id": "steady",
        "name": "稳剑守元",
        "desc": "稳健保命：早吃药、早休整、高血线撤退",
        "hp_pill_pct": 50,
        "mp_pill_pct": 40,
        "rest_hp_pct": 75,
        "rest_target_pct": 95,
        "retreat_hp_pct": 30,
        "retreat_no_pill": True,
    },
    "balanced": {
        "id": "balanced",
        "name": "衡道均衡",
        "desc": "攻守平衡：兼顾效率与丹药消耗",
        "hp_pill_pct": 35,
        "mp_pill_pct": 30,
        "rest_hp_pct": 65,
        "rest_target_pct": 90,
        "retreat_hp_pct": 20,
        "retreat_no_pill": True,
    },
    "frugal": {
        "id": "frugal",
        "name": "省丹苦修",
        "desc": "节约丹药：压低服丹阈值，多靠吐纳与木剑续航",
        "hp_pill_pct": 22,
        "mp_pill_pct": 15,
        "rest_hp_pct": 55,
        "rest_target_pct": 88,
        "retreat_hp_pct": 15,
        "retreat_no_pill": True,
    },
}

MIND_STRATEGIES: dict[str, dict] = {
    "combo":   {"id": "combo",   "name": "相生连斩", "desc": "优先触发主辅五行相生/相克反应"},
    "primary": {"id": "primary", "name": "主脉专精", "desc": "优先释放主剑脉高倍率绝技"},
    "sustain": {"id": "sustain", "name": "护体续航", "desc": "优先护盾、回春与回灵剑诀"},
}

# ---------------------------------------------------------------------------
# 9. Novice 8-Step Onboarding Guide (500 Gold Total)
# ---------------------------------------------------------------------------

GUIDE8_STEPS: list[dict] = [
    {
        "id": "g1_intro",
        "no": 1,
        "title": "踏入剑途",
        "desc": "点击「开始入门」，了解单线程日程、行中修吐纳与服丹晋阶之道",
        "target": "ack",
        "target_tab": "cultivate",
        "reward_gold": 0,
        "goal": 1,
    },
    {
        "id": "g2_herb",
        "no": 2,
        "title": "洞府采药",
        "desc": "前往【洞府】采集「灵草 ×2」，为开炉炼丹备齐药材",
        "target": "dongfu_gather_herb",
        "target_tab": "dongfu",
        "reward_gold": 50,
        "goal": 2,
    },
    {
        "id": "g3_wood",
        "no": 3,
        "title": "采伐灵松木",
        "desc": "在【洞府】伐木采伐「灵松木 ×2」，用作丹炉灵火与锻造辅材",
        "target": "dongfu_gather_wood",
        "target_tab": "dongfu",
        "reward_gold": 50,
        "goal": 2,
    },
    {
        "id": "g4_deposit",
        "no": 4,
        "title": "查验洞府灵仓",
        "desc": "采集所得灵材已自动直入【洞府灵仓】，打开【行囊 → 洞府灵仓】可随时查验，炼丹锻器将自动取料",
        "target": "bag_wh",
        "target_tab": "bag",
        "reward_gold": 50,
        "goal": 1,
    },
    {
        "id": "g5_alchemy",
        "no": 5,
        "title": "开炉炼制聚气丹",
        "desc": "在【洞府】炼丹炉炼制「聚气丹 ×1」（劣丹亦算完成）",
        "target": "dongfu_craft_cult_pill",
        "target_tab": "dongfu",
        "reward_gold": 50,
        "goal": 1,
    },
    {
        "id": "g6_meditate",
        "no": 6,
        "title": "服丹吐纳修心",
        "desc": "服用 1 颗「聚气丹」并在【修行】开启「吐纳」日程积累修为与功法熟练",
        "target": "meditate_pill",
        "target_tab": "cultivate",
        "reward_gold": 80,
        "goal": 1,
    },
    {
        "id": "g7_meridian",
        "no": 7,
        "title": "觉醒本命剑脉",
        "desc": "前往【修行 → 本命飞剑】测定主/辅五行剑脉，解锁六槽飞剑法术",
        "target": "meridian_set",
        "target_tab": "cultivate",
        "reward_gold": 100,
        "goal": 1,
    },
    {
        "id": "g8_forge_hunt",
        "no": 8,
        "title": "锻剑试锋",
        "desc": "在洞府熔炼/锻造 1 次（或锻造本命飞剑），或前往【历练】出城斩妖 3 只",
        "target": "forge_or_hunt",
        "target_tab": "adventure_solo",
        "reward_gold": 120,
        "goal": 1,
    },
]

GUIDE8_MAP: dict[str, dict] = {s["id"]: s for s in GUIDE8_STEPS}

# Cultivation activity factors (行中修)
ACTIVITY_FACTORS: dict[str, float] = {
    "meditate": 1.0,
    "hunt":     0.8,
    "gather":   0.5,
    "craft":    0.4,
}

# Life skills display metadata
LIFE_SKILLS_META: dict[str, dict] = {
    "mine":     {"id": "mine",     "name": "采矿",     "has_tool": True},
    "wood":     {"id": "wood",     "name": "伐木",     "has_tool": True},
    "herb":     {"id": "herb",     "name": "采药",     "has_tool": True},
    "fish":     {"id": "fish",     "name": "垂钓",     "has_tool": True},
    "treasure": {"id": "treasure", "name": "堪舆寻宝", "has_tool": True},
    "alchemy":  {"id": "alchemy",  "name": "炼丹",     "has_tool": False},
    "forge":    {"id": "forge",    "name": "锻剑炼器", "has_tool": False},
    "talisman": {"id": "talisman", "name": "炼金",     "has_tool": False},
    "cook":     {"id": "cook",     "name": "剑厨灵膳", "has_tool": False},
}

# Sword Cultivator Wardrobe Catalog (default first outfit free; others require gold or xianyu)
WARDROBE_SKINS: list[dict] = [
    {"id": "bamboo", "name": "青篁客",   "note": "青竹垂纱 · 素衣墨摆", "cost_gold": 0,     "cost_xianyu": 0,   "default": True},
    {"id": "mist",   "name": "鹤归云",   "note": "霜发玉笠 · 流云长袖", "cost_gold": 28000, "cost_xianyu": 0,   "default": False},
    {"id": "lotus",  "name": "月下芙蕖", "note": "藕荷纱笠 · 花瓣长裙", "cost_gold": 58000, "cost_xianyu": 0,   "default": False},
    {"id": "sun",    "name": "曜金君",   "note": "金沿轻笠 · 重叠云肩", "cost_gold": 0,     "cost_xianyu": 180, "default": False},
    {"id": "ember",  "name": "丹枫影",   "note": "朱衣高束 · 燕尾短氅", "cost_gold": 0,     "cost_xianyu": 320, "default": False},
    {"id": "magpie", "name": "玄翎使", "note": "乌纱展翅 · 飞鱼窄袖", "cost_gold": 0, "cost_xianyu": 0, "default": True},
    {"id": "sirocco", "name": "朔风游侠", "note": "缠巾覆面 · 斜肩长围", "cost_gold": 0, "cost_xianyu": 0, "default": True},
    {"id": "jadepeak", "name": "玉虚真君", "note": "莲冠银簪 · 鹤羽宽袍", "cost_gold": 0, "cost_xianyu": 0, "default": True},
    {"id": "snowfall", "name": "雪岭侯", "note": "貂帽垂缨 · 雪裘披风", "cost_gold": 0, "cost_xianyu": 0, "default": True},
    {"id": "river", "name": "听潮客", "note": "平檐竹笠 · 半蓑长衫", "cost_gold": 0, "cost_xianyu": 0, "default": True},
    {"id": "phoenix", "name": "丹凤仪", "note": "凤冠流苏 · 重羽霞帔", "cost_gold": 0, "cost_xianyu": 0, "default": True},
    {"id": "crescent", "name": "月照纱", "note": "弯月银冠 · 星纱长帔", "cost_gold": 0, "cost_xianyu": 0, "default": True},
    {"id": "butterfly", "name": "蝶梦引", "note": "蝶翅双髻 · 燕尾花裙", "cost_gold": 0, "cost_xianyu": 0, "default": True},
    {"id": "camellia", "name": "绯花令", "note": "山茶斜笠 · 叠瓣绣裙", "cost_gold": 0, "cost_xianyu": 0, "default": True},
    {"id": "sandstar", "name": "飞天谣", "note": "珠链额饰 · 双环舞帛", "cost_gold": 0, "cost_xianyu": 0, "default": True},
]
WARDROBE_SKIN_MAP: dict[str, dict] = {s["id"]: s for s in WARDROBE_SKINS}
WARDROBE_DEFAULTS = [s["id"] for s in WARDROBE_SKINS if s["default"]]

# ---------------------------------------------------------------------------
# 10. Qingyun Daily Commissions (青云剑令), Active Chests & Unified Trading Market (sw156)
# ---------------------------------------------------------------------------

DAILY_COMMISSIONS: list[dict] = [
    {
        "id": "c_gather",
        "title": "洞府采掘",
        "desc": "洞府采掘任意灵材 6 次",
        "counter": "gather",
        "target": 6,
        "activity": 30,
        "gold": 120,
    },
    {
        "id": "c_craft",
        "title": "丹器烹膳",
        "desc": "洞府炼丹/锻剑/烹膳 2 次",
        "counter": "craft",
        "target": 2,
        "activity": 30,
        "gold": 160,
    },
    {
        "id": "c_hunt",
        "title": "出城斩妖",
        "desc": "出城斩妖 10 只",
        "counter": "hunt",
        "target": 10,
        "activity": 30,
        "gold": 200,
    },
    {
        "id": "c_meditate",
        "title": "服丹修心",
        "desc": "服用任意丹药或灵膳 1 次",
        "counter": "meditate",
        "target": 1,
        "activity": 20,
        "gold": 90,
    },
]

DAILY_COMMISSION_MAP: dict[str, dict] = {c["id"]: c for c in DAILY_COMMISSIONS}

DAILY_CHESTS: list[dict] = [
    {
        "at": 30,
        "label": "30 活跃剑匣",
        "gold": 180,
        "xianyu": 0,
        "items": [{"item_id": "sand_t1", "qty": 2}],
        "reward_text": "灵金+180 · 淬火砂×2",
    },
    {
        "at": 60,
        "label": "60 活跃剑匣",
        "gold": 320,
        "xianyu": 5,
        "items": [{"item_id": "tal_appraise", "qty": 1}, {"item_id": "pill_cult_t1", "qty": 2}],
        "reward_text": "灵金+320 · 仙玉+5 · 鉴宝符×1 · 聚气丹×2",
    },
    {
        "at": 90,
        "label": "90 活跃剑匣",
        "gold": 520,
        "xianyu": 10,
        "items": [{"item_id": "tal_protect", "qty": 1}, {"item_id": "__stage_break_pill__", "qty": 2}],
        "reward_text": "灵金+520 · 仙玉+10 · 护器符×1 · 当前境晋阶丹×2",
    },
]

DAILY_CHEST_MAP: dict[int, dict] = {int(c["at"]): c for c in DAILY_CHESTS}

# 青云交易行 · 坊市统一货架（灵金购入常规灵材、丹符、强化砂与灵仓扩容券；购价严格高于售价，零刷金套利）
TOWN_MARKET_GOODS: list[dict] = [
    {"id": "mk_spirit_grass",  "item_id": "spirit_grass",  "name": "灵草",       "price": 18,   "cat": "灵材", "group": "mat",     "glyph": "草", "desc": "炼制聚气丹的基础灵草，急缺时可在交易行速购"},
    {"id": "mk_pine_wood",     "item_id": "pine_wood",     "name": "灵松木",     "price": 18,   "cat": "灵材", "group": "mat",     "glyph": "木", "desc": "锻造采集工具与起火炼炉常用良木"},
    {"id": "mk_copper_ore",    "item_id": "copper_ore",    "name": "赤铜矿",     "price": 22,   "cat": "矿石", "group": "mat",     "glyph": "铜", "desc": "熔炼青铜锭的基础原矿"},
    {"id": "mk_iron_ore",      "item_id": "iron_ore",      "name": "精铁矿",     "price": 46,   "cat": "矿石", "group": "mat",     "glyph": "铁", "desc": "炼气与筑基期锻剑炼甲所需精铁"},
    {"id": "mk_bronze_ingot",  "item_id": "bronze_ingot",  "name": "青铜锭",     "price": 68,   "cat": "锻材", "group": "mat",     "glyph": "锭", "desc": "已熔炼成形的青铜锭，可直接锻器或淬炼飞剑"},
    {"id": "mk_spirit_crucian","item_id": "spirit_crucian","name": "灵鲫",       "price": 24,   "cat": "灵膳", "group": "talisman","glyph": "鱼", "desc": "可入剑厨烹制灵膳，亦可替代灵草炼丹"},
    {"id": "mk_cinnabar",      "item_id": "cinnabar",      "name": "朱砂",       "price": 48,   "cat": "符材", "group": "talisman","glyph": "砂", "desc": "画符与破境丹常用灵材；也可在「洞府→采矿」挖丹砂古矿免费获取"},
    {"id": "mk_tal_appraise",  "item_id": "tal_appraise",  "name": "鉴宝符",     "price": 85,   "cat": "符箓", "group": "talisman","glyph": "鉴", "desc": "鉴定法宝激发额外五行剑威或会心破甲灵纹"},
    {"id": "mk_tal_protect",   "item_id": "tal_protect",   "name": "护器符",     "price": 135,  "cat": "符箓", "group": "talisman","glyph": "护", "desc": "强化 +5 以上失败时保底不掉级"},
    {"id": "mk_stage_sand",    "item_id": "__stage_sand__","name": "本境强化砂", "price": 55,   "cat": "强化", "group": "upgrade", "glyph": "淬", "desc": "按当前境界自动发放淬火砂 / 精钢砂 / 玄晶砂，用于装备强化"},
    {"id": "mk_wh_expand",     "item_id": "",              "name": "灵仓扩容券", "price": 1800, "cat": "扩容", "group": "upgrade", "glyph": "仓", "wh_expand": 10, "max_extra": 100, "single_buy": True, "desc": "永久扩充洞府灵仓上限 +10 格（最高灵金扩容 +100 格）"},
]
TOWN_MARKET_MAP: dict[str, dict] = {m["id"]: m for m in TOWN_MARKET_GOODS}

# ==========================================================================
# 太极八卦剑盘（sw161 · 扩容多环同心天赋盘 · 55 节点）：
# - 核心点位 (node_tier="core")：带流派/剑诀/共斗机制效果（太极 -> 两仪 -> 四象 -> 先天八卦 -> 十二重卦）
# - 基础卦点 (node_tier="minor")：纯基础属性强化（16 枚环线脉窍珠点 + 12 枚外圈地支消息卦，多级深点）
# - 节奏设计：炼体~炼虚专修单仪卦点（元婴可开同仪副四象），至【合体境 (Stage 7)】开启太极鱼眼阴阳合并！
# ==========================================================================
BAGUA_NODES: list[dict] = [
    # Ring 0 · 圆心 · 无极太极（核心）
    {
        "id": "taiji_core", "ring": 0, "angle": 0, "max_lv": 1, "req_stage": 0,
        "node_tier": "core", "polarity": "neutral", "parents": [], "parent_mode": "any",
        "glyph": "☯", "name": "无极太极 · 本命剑胚", "short": "太极",
        "color": "#8a611c", "element_map": None,
        "poem": "「道生一，一生二，二生四，四生八，八卦定吉凶，吉凶生大业。」",
        "desc": "本命飞剑之源。每突破 1 小层累进获 +1 悟道卦点；炼体至炼虚深耕单仪，合体境启太极鱼眼阴阳合并。",
        "soul_hint": "万剑归宗之基",
        "role_tag": "",
        "coop_desc": "万脉归元，团队全能基石",
        "coop_stats": {},
        "stats": {"atk_pct": 4, "hp_pct": 4},
    },
    # Ring 1 · 第一环 · 两仪（核心 · 黑白抉择；合体境开启太极鱼眼阴阳合并）
    {
        "id": "yang_white", "ring": 1, "angle": -90, "max_lv": 1, "req_stage": 0,
        "node_tier": "core", "polarity": "yang", "parents": ["taiji_core"], "parent_mode": "any",
        "glyph": "阳", "name": "阳仪 · 炽白破军", "short": "炽白·阳",
        "color": "#c9922b", "element_map": "fire",
        "poem": "「乾阳炽白，剑锋所指，一念破万法。」",
        "desc": "【核心定道】主爆发、暴击与高频瞬杀。选定阳仪后深修阳脉卦点，至【合体境】开启太极鱼眼方可阴阳合并。",
        "soul_hint": "飞剑显宣白金锋剑韵",
        "role_tag": "",
        "coop_desc": "阳仪剑意，偏重破甲爆发与连斩输出",
        "coop_stats": {},
        "stats": {"crit_pct": 6, "crit_dmg_pct": 20, "atk_pct": 6},
    },
    {
        "id": "yin_black", "ring": 1, "angle": 90, "max_lv": 1, "req_stage": 0,
        "node_tier": "core", "polarity": "yin", "parents": ["taiji_core"], "parent_mode": "any",
        "glyph": "阴", "name": "阴仪 · 玄黑玄机", "short": "玄黑·阴",
        "color": "#255d4f", "element_map": "water",
        "poem": "「坤阴玄墨，藏锋于渊，绵延不绝。」",
        "desc": "【核心定道】主持续法阵、剑诀续航与护盾。选定阴仪后深修阴脉卦点，至【合体境】开启太极鱼眼方可阴阳合并。",
        "soul_hint": "飞剑显浓墨青幽剑韵",
        "role_tag": "",
        "coop_desc": "阴仪玄机，偏重阵法增益、治疗与护盾",
        "coop_stats": {},
        "stats": {"spell_pct": 14, "hp_pct": 12, "def_pct": 8},
    },
    # Ring 2 · 第二环 · 四象（核心 · 四大剑修流派；元婴境可兼修同仪副四象，合体境可跨阴阳）
    {
        "id": "xiang_taiyang", "ring": 2, "angle": -135, "max_lv": 1, "req_stage": 0,
        "node_tier": "core", "polarity": "yang", "parents": ["yang_white"], "parent_mode": "any",
        "glyph": "破穹", "name": "太阳 · 破穹剑", "short": "破穹剑",
        "color": "#b53c28", "element_map": "fire",
        "poem": "「重剑破穹，蓄势斩岳，一击定乾坤。」",
        "desc": "【核心流派】大幅强化暴击倍率与对妖王破甲斩杀，外接 ☰乾 与 ☲离 两脉及对应基础脉窍。",
        "soul_hint": "核心爆发剑修 · 乾/离双脉",
        "role_tag": "爆发",
        "coop_desc": "共斗主攻：对妖王破甲 +8%，低血斩杀 +18%",
        "coop_stats": {"break_armor_pct": 8, "execute_pct": 18},
        "stats": {"atk_pct": 10, "crit_dmg_pct": 24},
    },
    {
        "id": "xiang_shaoyang", "ring": 2, "angle": -45, "max_lv": 1, "req_stage": 0,
        "node_tier": "core", "polarity": "yang", "parents": ["yang_white"], "parent_mode": "any",
        "glyph": "疾风", "name": "少阳 · 疾风剑", "short": "疾风剑",
        "color": "#c88a28", "element_map": "metal",
        "poem": "「剑影流光，疾电连斩，瞬息万剑齐发。」",
        "desc": "【核心流派】大幅提升暴击率与群攻清场效率，外接 ☳震 与 ☱兑 两脉及对应基础脉窍。",
        "soul_hint": "高速连斩剑修 · 震/兑双脉",
        "role_tag": "群攻",
        "coop_desc": "共斗清场：剑雨横扫，额外波及 3 只妖潮小怪",
        "coop_stats": {"aoe_cleave": 3},
        "stats": {"atk_pct": 9, "crit_pct": 8, "spell_pct": 8},
    },
    {
        "id": "xiang_shaoyin", "ring": 2, "angle": 45, "max_lv": 1, "req_stage": 0,
        "node_tier": "core", "polarity": "yin", "parents": ["yin_black"], "parent_mode": "any",
        "glyph": "灵韵", "name": "少阴 · 灵韵剑", "short": "灵韵剑",
        "color": "#2f6e82", "element_map": "water",
        "poem": "「以阵御剑，风随水涌，卦印生生不息。」",
        "desc": "【核心流派】精通法阵叠伤、冰风控场与团队增益，外接 ☴巽 与 ☵坎 两脉及对应基础脉窍。",
        "soul_hint": "法阵印记剑修 · 巽/坎双脉",
        "role_tag": "增益",
        "coop_desc": "共斗灵辅：结阵增幅全队剑攻 +8%、治疗 +8%",
        "coop_stats": {"team_atk_pct": 8, "team_heal_pct": 8},
        "stats": {"spell_pct": 18, "cult_pct": 8},
    },
    {
        "id": "xiang_taiyin", "ring": 2, "angle": 135, "max_lv": 1, "req_stage": 0,
        "node_tier": "core", "polarity": "yin", "parents": ["yin_black"], "parent_mode": "any",
        "glyph": "玄岳", "name": "太阴 · 玄岳剑", "short": "玄岳剑",
        "color": "#3c6e4e", "element_map": "earth",
        "poem": "「不动如山，厚德载剑，以守代攻镇妖邪。」",
        "desc": "【核心流派】强化剑罡护盾、气血回复与稳健渡劫，外接 ☶艮 与 ☷坤 两脉及对应基础脉窍。",
        "soul_hint": "护盾反震剑修 · 艮/坤双脉",
        "role_tag": "护盾",
        "coop_desc": "共斗铁壁：嘲讽稳仇 +60，全队剑罡护盾 +10%",
        "coop_stats": {"team_shield_pct": 10, "taunt_power": 60},
        "stats": {"hp_pct": 18, "def_pct": 18},
    },
    # Ring 3 · 第三环 · 先天八卦八脉（核心 · Lv.1~6 · 觉醒对应剑诀与共斗机制）
    {
        "id": "gua_qian", "ring": 3, "angle": -157.5, "max_lv": 6, "req_stage": 0,
        "node_tier": "core", "polarity": "yang", "parents": ["xiang_taiyang"], "parent_mode": "any",
        "glyph": "☰", "name": "乾 · 天行剑脉", "short": "☰ 乾",
        "color": "#b88a2e", "element_map": "metal",
        "poem": "「天行健，君子以自强不息。」",
        "desc": "【核心卦位】刚健破防，解锁庚金天行剑诀与共斗破甲斩杀特效，每级剑攻 +5%、暴击 +1.5%。",
        "soul_hint": "后期统御全洞府剑魂提速",
        "role_tag": "爆发",
        "coop_desc": "共斗破罡：每级破甲 +5%、低血斩杀 +10%",
        "coop_stats": {"break_armor_pct": 5, "execute_pct": 10},
        "stats": {"atk_pct": 5, "crit_pct": 1.5},
    },
    {
        "id": "gua_li", "ring": 3, "angle": -112.5, "max_lv": 6, "req_stage": 0,
        "node_tier": "core", "polarity": "yang", "parents": ["xiang_taiyang"], "parent_mode": "any",
        "glyph": "☲", "name": "离 · 焚心剑脉", "short": "☲ 离",
        "color": "#b83b28", "element_map": "fire",
        "poem": "「明两作离，大人以继明照于四方。」",
        "desc": "【核心卦位】炽焰焚心，解锁离火焚天剑诀与共斗焚甲溅射特效，每级剑威 +6%、暴伤 +6%。",
        "soul_hint": "呼应离火剑魂 · 司炼丹/灵膳",
        "role_tag": "爆发",
        "coop_desc": "共斗焚甲：每级破甲 +4%、炽焰横扫 +1 目标",
        "coop_stats": {"break_armor_pct": 4, "aoe_cleave": 1},
        "stats": {"spell_pct": 6, "crit_dmg_pct": 6},
    },
    {
        "id": "gua_zhen", "ring": 3, "angle": -67.5, "max_lv": 6, "req_stage": 0,
        "node_tier": "core", "polarity": "yang", "parents": ["xiang_shaoyang"], "parent_mode": "any",
        "glyph": "☳", "name": "震 · 惊蛰剑脉", "short": "☳ 震",
        "color": "#964694", "element_map": "fire",
        "poem": "「洊雷震，君子以恐惧修省。」",
        "desc": "【核心卦位】引雷疾斩，唤醒九霄雷鸣剑诀与共斗雷潮群攻特效，每级剑攻 +4.5%、暴击 +2%。",
        "soul_hint": "呼应庚金/雷剑魂 · 司锻器",
        "role_tag": "群攻",
        "coop_desc": "共斗雷潮：每级群攻横扫 +2 目标、全队急速 +5%",
        "coop_stats": {"aoe_cleave": 2, "team_haste_pct": 5},
        "stats": {"atk_pct": 4.5, "crit_pct": 2},
    },
    {
        "id": "gua_dui", "ring": 3, "angle": -22.5, "max_lv": 6, "req_stage": 0,
        "node_tier": "core", "polarity": "yang", "parents": ["xiang_shaoyang"], "parent_mode": "any",
        "glyph": "☱", "name": "兑 · 灵锋剑脉", "short": "☱ 兑",
        "color": "#c99638", "element_map": "metal",
        "poem": "「丽泽兑，君子以朋友讲习。」",
        "desc": "【核心卦位】锋锐灵动，精进连击剑意回流与共斗泽锋横扫，每级剑威 +5.5%、暴伤 +5.5%。",
        "soul_hint": "呼应庚金剑魂 · 司朱砂制符",
        "role_tag": "群攻",
        "coop_desc": "共斗泽锋：每级群攻横扫 +2 目标、破甲 +3.5%",
        "coop_stats": {"aoe_cleave": 2, "break_armor_pct": 3.5},
        "stats": {"spell_pct": 5.5, "crit_dmg_pct": 5.5},
    },
    {
        "id": "gua_xun", "ring": 3, "angle": 22.5, "max_lv": 6, "req_stage": 0,
        "node_tier": "core", "polarity": "yin", "parents": ["xiang_shaoyin"], "parent_mode": "any",
        "glyph": "☴", "name": "巽 · 御风剑脉", "short": "☴ 巽",
        "color": "#2f7a58", "element_map": "wood",
        "poem": "「随风巽，君子以申命行事。」",
        "desc": "【核心卦位】风刃穿云，解锁青木御风剑诀与全队剑攻急速光环，每级剑威 +6%、吐纳 +3%。",
        "soul_hint": "呼应青木剑魂 · 司采药/伐木",
        "role_tag": "增益",
        "coop_desc": "共斗御风：每级全队剑攻 +8%、全队急速 +8%",
        "coop_stats": {"team_atk_pct": 8, "team_haste_pct": 8},
        "stats": {"spell_pct": 6, "cult_pct": 3},
    },
    {
        "id": "gua_kan", "ring": 3, "angle": 67.5, "max_lv": 6, "req_stage": 0,
        "node_tier": "core", "polarity": "yin", "parents": ["xiang_shaoyin"], "parent_mode": "any",
        "glyph": "☵", "name": "坎 · 寒渊剑脉", "short": "☵ 坎",
        "color": "#2b688a", "element_map": "water",
        "poem": "「水洊至，习坎；君子以常德行。」",
        "desc": "【核心卦位】寒渊镜影，解锁玄水冰缓剑诀与全队甘霖净毒特效，每级剑威 +6.5%、防御 +4%。",
        "soul_hint": "呼应葵水剑魂 · 司碧溪垂钓",
        "role_tag": "治疗",
        "coop_desc": "共斗甘霖：每级全队治疗与净毒效能 +14%",
        "coop_stats": {"team_heal_pct": 14},
        "stats": {"spell_pct": 6.5, "def_pct": 4},
    },
    {
        "id": "gua_gen", "ring": 3, "angle": 112.5, "max_lv": 6, "req_stage": 0,
        "node_tier": "core", "polarity": "yin", "parents": ["xiang_taiyin"], "parent_mode": "any",
        "glyph": "☶", "name": "艮 · 镇岳剑脉", "short": "☶ 艮",
        "color": "#7c6038", "element_map": "earth",
        "poem": "「兼山艮，君子以思不出其位。」",
        "desc": "【核心卦位】玄岩镇岳，解锁厚土护盾反震剑诀与嘲讽稳仇，每级防御 +6.5%、气血 +5%。",
        "soul_hint": "呼应厚土剑魂 · 司玄岩采矿",
        "role_tag": "护盾",
        "coop_desc": "共斗镇岳：每级全队剑盾 +10%、嘲讽稳仇 +45",
        "coop_stats": {"team_shield_pct": 10, "taunt_power": 45},
        "stats": {"def_pct": 6.5, "hp_pct": 5},
    },
    {
        "id": "gua_kun", "ring": 3, "angle": 157.5, "max_lv": 6, "req_stage": 0,
        "node_tier": "core", "polarity": "yin", "parents": ["xiang_taiyin"], "parent_mode": "any",
        "glyph": "☷", "name": "坤 · 载物剑脉", "short": "☷ 坤",
        "color": "#4b7548", "element_map": "wood",
        "poem": "「地势坤，君子以厚德载物。」",
        "desc": "【核心卦位】生生不息，解锁青莲造化剑诀与护盾回春，每级气血 +6.5%、掉率 +3.5%。",
        "soul_hint": "呼应厚土/青木剑魂 · 司灵仓丰收",
        "role_tag": "护盾",
        "coop_desc": "共斗载物：每级全队剑盾 +8%、全队回春 +5%",
        "coop_stats": {"team_shield_pct": 8, "team_heal_pct": 5},
        "stats": {"hp_pct": 6.5, "drop_pct": 3.5},
    },
    # Ring 4 · 第四环 · 十二重卦核心基石（同仪筑基/金丹开启；跨阴阳四至尊至【合体境】开启）
    {
        "id": "hex_dayou", "ring": 4, "angle": -135, "max_lv": 3, "req_stage": 2,
        "node_tier": "core", "polarity": "yang", "parents": ["gua_qian", "gua_li"], "parent_mode": "all",
        "glyph": "大有", "name": "䷍ 火天大有", "short": "火天大有",
        "color": "#c84b28", "element_map": None,
        "poem": "「火在天上，大有。」",
        "desc": "【核心重卦 · 乾+离】暴击附带焚天剑火，每级剑攻 +8%、暴伤 +15%（可升 3 重）。",
        "soul_hint": "太阳破穹终极重卦",
        "role_tag": "爆发",
        "coop_desc": "共斗极爆：每级团队破甲 +6%、斩杀伤害 +11%",
        "coop_stats": {"break_armor_pct": 6, "execute_pct": 11},
        "stats": {"atk_pct": 8, "crit_dmg_pct": 15},
    },
    {
        "id": "hex_pure_qian", "ring": 4, "angle": -165, "max_lv": 3, "req_stage": 3,
        "node_tier": "core", "polarity": "yang", "parents": ["gua_qian"], "parent_mode": "all",
        "glyph": "乾天", "name": "䷀ 乾为天", "short": "乾为天",
        "color": "#d49a2a", "element_map": None,
        "poem": "「飞龙在天，利见大人。」",
        "desc": "【核心纯卦 · 金丹启】孤锋破万法，每级剑攻 +11%、暴击 +4%（可升 3 重）。",
        "soul_hint": "极致纯阳剑尊",
        "role_tag": "爆发",
        "coop_desc": "共斗剑尊：每级团队破甲 +7%、斩杀伤害 +12%",
        "coop_stats": {"break_armor_pct": 7, "execute_pct": 12},
        "stats": {"atk_pct": 11, "crit_pct": 4},
    },
    {
        "id": "hex_guimei", "ring": 4, "angle": -45, "max_lv": 3, "req_stage": 2,
        "node_tier": "core", "polarity": "yang", "parents": ["gua_zhen", "gua_dui"], "parent_mode": "all",
        "glyph": "归妹", "name": "䷵ 雷泽归妹", "short": "雷泽归妹",
        "color": "#b86b2c", "element_map": None,
        "poem": "「泽上有雷，剑电交驰。」",
        "desc": "【核心重卦 · 震+兑】连斩叠势电闪雷鸣，每级暴击 +5%、剑威 +10%（可升 3 重）。",
        "soul_hint": "少阳疾风终极重卦",
        "role_tag": "群攻",
        "coop_desc": "共斗雷泽：每级群攻横扫 +2 目标、全队急速 +5%",
        "coop_stats": {"aoe_cleave": 2, "team_haste_pct": 5},
        "stats": {"crit_pct": 5, "spell_pct": 10},
    },
    {
        "id": "hex_pure_li", "ring": 4, "angle": -95, "max_lv": 3, "req_stage": 3,
        "node_tier": "core", "polarity": "yang", "parents": ["gua_li"], "parent_mode": "all",
        "glyph": "离火", "name": "䷝ 离为火", "short": "离为火",
        "color": "#c93822", "element_map": None,
        "poem": "「重明以丽乎正，乃化成天下。」",
        "desc": "【核心纯卦 · 金丹启】剑火燎原，每级剑威 +12%、暴伤 +11%（可升 3 重）。",
        "soul_hint": "离火焚天极境",
        "role_tag": "群攻",
        "coop_desc": "共斗燎原：每级群攻横扫 +2 目标、全队急速 +4%",
        "coop_stats": {"aoe_cleave": 2, "team_haste_pct": 4},
        "stats": {"spell_pct": 12, "crit_dmg_pct": 11},
    },
    {
        "id": "hex_huan", "ring": 4, "angle": 45, "max_lv": 3, "req_stage": 2,
        "node_tier": "core", "polarity": "yin", "parents": ["gua_xun", "gua_kan"], "parent_mode": "all",
        "glyph": "风水", "name": "䷺ 风水涣", "short": "风水涣",
        "color": "#267a7e", "element_map": None,
        "poem": "「风行水上，涣；先王以享于帝立庙。」",
        "desc": "【核心重卦 · 巽+坎】剑阵广域扩散，每级剑威 +11%、吐纳 +6%（可升 3 重）。",
        "soul_hint": "少阴灵韵终极重卦",
        "role_tag": "增益",
        "coop_desc": "共斗大阵：每级全队剑攻 +6%、全队急速 +5%",
        "coop_stats": {"team_atk_pct": 6, "team_haste_pct": 5},
        "stats": {"spell_pct": 11, "cult_pct": 6},
    },
    {
        "id": "hex_qian", "ring": 4, "angle": 135, "max_lv": 3, "req_stage": 2,
        "node_tier": "core", "polarity": "yin", "parents": ["gua_gen", "gua_kun"], "parent_mode": "all",
        "glyph": "地山", "name": "䷎ 地山谦", "short": "地山谦",
        "color": "#4b724c", "element_map": None,
        "poem": "「地中有山，谦；君子以裒多益寡。」",
        "desc": "【核心重卦 · 艮+坤】稳立迎敌泰山不移，每级气血 +11%、防御 +11%（可升 3 重）。",
        "soul_hint": "太阴玄岳终极重卦",
        "role_tag": "护盾",
        "coop_desc": "共斗谦守：每级全队剑盾 +7%、嘲讽稳仇 +25",
        "coop_stats": {"team_shield_pct": 7, "taunt_power": 25},
        "stats": {"hp_pct": 11, "def_pct": 11},
    },
    {
        "id": "hex_pure_kan", "ring": 4, "angle": 85, "max_lv": 3, "req_stage": 3,
        "node_tier": "core", "polarity": "yin", "parents": ["gua_kan"], "parent_mode": "all",
        "glyph": "坎水", "name": "䷜ 坎为水", "short": "坎为水",
        "color": "#275d85", "element_map": None,
        "poem": "「水流而不盈，行险而不失其信。」",
        "desc": "【核心纯卦 · 金丹启】剑意如渊，每级剑威 +11%、防御 +8%（可升 3 重）。",
        "soul_hint": "寒渊水法极境",
        "role_tag": "治疗",
        "coop_desc": "共斗玄渊：每级全队治疗与净化效能 +9%",
        "coop_stats": {"team_heal_pct": 9},
        "stats": {"spell_pct": 11, "def_pct": 8},
    },
    {
        "id": "hex_pure_kun", "ring": 4, "angle": 165, "max_lv": 3, "req_stage": 3,
        "node_tier": "core", "polarity": "yin", "parents": ["gua_kun"], "parent_mode": "all",
        "glyph": "坤地", "name": "䷁ 坤为地", "short": "坤为地",
        "color": "#3d6b44", "element_map": None,
        "poem": "「至哉坤元，万物资生。」",
        "desc": "【核心纯卦 · 金丹启】生机浩瀚，每级气血 +13%、掉率 +7%（可升 3 重）。",
        "soul_hint": "厚德载物极境",
        "role_tag": "护盾",
        "coop_desc": "共斗坤元：每级全队剑盾 +7%、嘲讽稳仇 +25",
        "coop_stats": {"team_shield_pct": 7, "taunt_power": 25},
        "stats": {"hp_pct": 13, "drop_pct": 7},
    },
    # 跨阴阳四大至尊重卦（合体境 Stage 7 开启太极鱼眼阴阳合并后方可参悟）
    {
        "id": "hex_jiji", "ring": 4, "angle": -15, "max_lv": 3, "req_stage": 7,
        "node_tier": "core", "polarity": "cross", "parents": ["gua_kan", "gua_li"], "parent_mode": "all",
        "glyph": "既济", "name": "䷾ 水火既济", "short": "水火既济",
        "color": "#9e3026", "element_map": None,
        "poem": "「水在火上，既济；阴阳合德，冰火双爆。」",
        "desc": "【合体阴阳合璧 · 坎+离】冰火剑印相激爆发，每级剑攻 +10%、剑威 +14%、暴伤 +14%。",
        "soul_hint": "合体太极鱼眼 · 至尊合卦",
        "role_tag": "合璧",
        "coop_desc": "阴阳合璧：每级破甲 +6%、斩杀 +12%，兼济全队治疗 +9%",
        "coop_stats": {"break_armor_pct": 6, "execute_pct": 12, "team_heal_pct": 9},
        "stats": {"atk_pct": 10, "spell_pct": 14, "crit_dmg_pct": 14},
    },
    {
        "id": "hex_yi", "ring": 4, "angle": 12, "max_lv": 3, "req_stage": 7,
        "node_tier": "core", "polarity": "cross", "parents": ["gua_xun", "gua_zhen"], "parent_mode": "all",
        "glyph": "风雷", "name": "䷩ 风雷益", "short": "风雷益",
        "color": "#7b4896", "element_map": None,
        "poem": "「风雷益，君子以见善则迁。」",
        "desc": "【合体阴阳合璧 · 巽+震】风助雷势唤九天狂雷，每级剑攻 +9%、暴击 +5%、吐纳 +8%。",
        "soul_hint": "合体太极鱼眼 · 至尊合卦",
        "role_tag": "合璧",
        "coop_desc": "阴阳合璧：每级群攻横扫 +2 目标，全队剑攻 +6%、急速 +7%",
        "coop_stats": {"aoe_cleave": 2, "team_atk_pct": 6, "team_haste_pct": 7},
        "stats": {"atk_pct": 9, "crit_pct": 5, "cult_pct": 8},
    },
    {
        "id": "hex_tai", "ring": 4, "angle": 180, "max_lv": 3, "req_stage": 7,
        "node_tier": "core", "polarity": "cross", "parents": ["gua_qian", "gua_kun"], "parent_mode": "all",
        "glyph": "地天", "name": "䷊ 地天泰", "short": "地天泰",
        "color": "#c89632", "element_map": None,
        "poem": "「天地交而万物通也，上下交而其志同也。」",
        "desc": "【合体阴阳合璧 · 乾+坤】阴阳合璧万物通泰，每级全攻/血/防 +10%、掉率与吐纳 +7%。",
        "soul_hint": "合体太极鱼眼 · 至尊合卦",
        "role_tag": "合璧",
        "coop_desc": "阴阳合璧：每级全队剑盾 +8%、嘲讽 +25，兼启全队剑攻 +6%",
        "coop_stats": {"team_shield_pct": 8, "taunt_power": 25, "team_atk_pct": 6},
        "stats": {"atk_pct": 10, "hp_pct": 10, "def_pct": 10, "cult_pct": 7, "drop_pct": 7},
    },
    {
        "id": "hex_xian", "ring": 4, "angle": -118, "max_lv": 3, "req_stage": 7,
        "node_tier": "core", "polarity": "cross", "parents": ["gua_dui", "gua_gen"], "parent_mode": "all",
        "glyph": "泽山", "name": "䷞ 泽山咸", "short": "泽山咸",
        "color": "#4a7882", "element_map": None,
        "poem": "「山上有泽，咸；刚柔相感。」",
        "desc": "【合体阴阳合璧 · 兑+艮】刚柔并济攻守兼备，每级防御 +11%、暴击 +4.5%、剑威 +11%。",
        "soul_hint": "合体太极鱼眼 · 至尊合卦",
        "role_tag": "合璧",
        "coop_desc": "阴阳合璧：每级全队剑盾 +7%、嘲讽 +25，兼附团队破甲 +7%",
        "coop_stats": {"team_shield_pct": 7, "taunt_power": 25, "break_armor_pct": 7},
        "stats": {"def_pct": 11, "crit_pct": 4.5, "spell_pct": 11},
    },
    # Ring 5 · 环线基础脉窍（16 枚基础卦点：内环 8 窍 r=104 + 外环 8 窍 r=153，纯基础伤害/属性强化）
    # —— 内环 8 基础窍（点亮对应四象即可逐级深点，Lv.1~6）——
    {
        "id": "minor_in_qian", "ring": 5, "sub_ring": "inner", "angle": -157.5, "max_lv": 6, "req_stage": 0,
        "node_tier": "minor", "polarity": "yang", "parents": ["xiang_taiyang"], "parent_mode": "any",
        "glyph": "锋", "name": "乾锋基础窍", "short": "乾锋窍",
        "color": "#a87c28", "element_map": None,
        "desc": "基础卦点：纯强化本命剑锋，每级剑攻 +3%。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"atk_pct": 3},
    },
    {
        "id": "minor_in_li", "ring": 5, "sub_ring": "inner", "angle": -112.5, "max_lv": 6, "req_stage": 0,
        "node_tier": "minor", "polarity": "yang", "parents": ["xiang_taiyang"], "parent_mode": "any",
        "glyph": "炎", "name": "离炎基础窍", "short": "离炎窍",
        "color": "#a83828", "element_map": None,
        "desc": "基础卦点：纯强化剑诀火候，每级剑威 +3.5%。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"spell_pct": 3.5},
    },
    {
        "id": "minor_in_zhen", "ring": 5, "sub_ring": "inner", "angle": -67.5, "max_lv": 6, "req_stage": 0,
        "node_tier": "minor", "polarity": "yang", "parents": ["xiang_shaoyang"], "parent_mode": "any",
        "glyph": "雷", "name": "震雷基础窍", "short": "震雷窍",
        "color": "#874285", "element_map": None,
        "desc": "基础卦点：纯强化疾斩伤害与暴击，每级剑攻 +2.5%、暴击 +0.8%。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"atk_pct": 2.5, "crit_pct": 0.8},
    },
    {
        "id": "minor_in_dui", "ring": 5, "sub_ring": "inner", "angle": -22.5, "max_lv": 6, "req_stage": 0,
        "node_tier": "minor", "polarity": "yang", "parents": ["xiang_shaoyang"], "parent_mode": "any",
        "glyph": "锐", "name": "兑锐基础窍", "short": "兑锐窍",
        "color": "#b88930", "element_map": None,
        "desc": "基础卦点：纯强化暴击爆发伤害，每级爆伤 +4%、剑攻 +1.5%。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"crit_dmg_pct": 4, "atk_pct": 1.5},
    },
    {
        "id": "minor_in_xun", "ring": 5, "sub_ring": "inner", "angle": 22.5, "max_lv": 6, "req_stage": 0,
        "node_tier": "minor", "polarity": "yin", "parents": ["xiang_shaoyin"], "parent_mode": "any",
        "glyph": "风", "name": "巽灵基础窍", "short": "巽灵窍",
        "color": "#2c7050", "element_map": None,
        "desc": "基础卦点：纯强化剑威与吐纳灵韵，每级剑威 +3%、吐纳 +1.5%。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"spell_pct": 3, "cult_pct": 1.5},
    },
    {
        "id": "minor_in_kan", "ring": 5, "sub_ring": "inner", "angle": 67.5, "max_lv": 6, "req_stage": 0,
        "node_tier": "minor", "polarity": "yin", "parents": ["xiang_shaoyin"], "parent_mode": "any",
        "glyph": "水", "name": "坎渊基础窍", "short": "坎渊窍",
        "color": "#286080", "element_map": None,
        "desc": "基础卦点：纯强化水脉剑威与气血，每级剑威 +3.5%、气血 +2%。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"spell_pct": 3.5, "hp_pct": 2},
    },
    {
        "id": "minor_in_gen", "ring": 5, "sub_ring": "inner", "angle": 112.5, "max_lv": 6, "req_stage": 0,
        "node_tier": "minor", "polarity": "yin", "parents": ["xiang_taiyin"], "parent_mode": "any",
        "glyph": "岩", "name": "艮岳基础窍", "short": "艮岳窍",
        "color": "#725834", "element_map": None,
        "desc": "基础卦点：纯强化体魄防身，每级防御 +3.5%、气血 +2.5%。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"def_pct": 3.5, "hp_pct": 2.5},
    },
    {
        "id": "minor_in_kun", "ring": 5, "sub_ring": "inner", "angle": 157.5, "max_lv": 6, "req_stage": 0,
        "node_tier": "minor", "polarity": "yin", "parents": ["xiang_taiyin"], "parent_mode": "any",
        "glyph": "厚", "name": "坤厚基础窍", "short": "坤厚窍",
        "color": "#456c42", "element_map": None,
        "desc": "基础卦点：纯强化气血根基，每级气血 +4%、防御 +2%。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"hp_pct": 4, "def_pct": 2},
    },
    # —— 外环 8 基础窍（炼气境启 · 前置为对应八卦主脉，Lv.1~8）——
    {
        "id": "minor_out_qian", "ring": 5, "sub_ring": "outer", "angle": -157.5, "max_lv": 8, "req_stage": 1,
        "node_tier": "minor", "polarity": "yang", "parents": ["gua_qian"], "parent_mode": "any",
        "glyph": "破", "name": "天行增伤窍", "short": "天行窍",
        "color": "#b88a2e", "element_map": None,
        "desc": "基础卦点（炼气启）：纯粹剑锋增伤，每级剑攻 +3.5%、爆伤 +3%。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"atk_pct": 3.5, "crit_dmg_pct": 3},
    },
    {
        "id": "minor_out_li", "ring": 5, "sub_ring": "outer", "angle": -112.5, "max_lv": 8, "req_stage": 1,
        "node_tier": "minor", "polarity": "yang", "parents": ["gua_li"], "parent_mode": "any",
        "glyph": "灼", "name": "焚心增伤窍", "short": "焚心窍",
        "color": "#b83b28", "element_map": None,
        "desc": "基础卦点（炼气启）：纯粹炽炎增伤，每级剑威 +4%、剑攻 +2%。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"spell_pct": 4, "atk_pct": 2},
    },
    {
        "id": "minor_out_zhen", "ring": 5, "sub_ring": "outer", "angle": -67.5, "max_lv": 8, "req_stage": 1,
        "node_tier": "minor", "polarity": "yang", "parents": ["gua_zhen"], "parent_mode": "any",
        "glyph": "鸣", "name": "惊雷增伤窍", "short": "惊雷窍",
        "color": "#964694", "element_map": None,
        "desc": "基础卦点（炼气启）：纯粹雷霆增伤，每级剑攻 +3%、暴击 +1%。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"atk_pct": 3, "crit_pct": 1},
    },
    {
        "id": "minor_out_dui", "ring": 5, "sub_ring": "outer", "angle": -22.5, "max_lv": 8, "req_stage": 1,
        "node_tier": "minor", "polarity": "yang", "parents": ["gua_dui"], "parent_mode": "any",
        "glyph": "斩", "name": "灵泽增伤窍", "short": "灵泽窍",
        "color": "#c99638", "element_map": None,
        "desc": "基础卦点（炼气启）：纯粹灵锋增伤，每级爆伤 +4.5%、剑威 +2.5%。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"crit_dmg_pct": 4.5, "spell_pct": 2.5},
    },
    {
        "id": "minor_out_xun", "ring": 5, "sub_ring": "outer", "angle": 22.5, "max_lv": 8, "req_stage": 1,
        "node_tier": "minor", "polarity": "yin", "parents": ["gua_xun"], "parent_mode": "any",
        "glyph": "息", "name": "御风聚灵窍", "short": "御风窍",
        "color": "#2f7a58", "element_map": None,
        "desc": "基础卦点（炼气启）：纯粹剑威与全玩法修为，每级剑威 +3.5%、修为 +2%。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"spell_pct": 3.5, "cult_pct": 2},
    },
    {
        "id": "minor_out_kan", "ring": 5, "sub_ring": "outer", "angle": 67.5, "max_lv": 8, "req_stage": 1,
        "node_tier": "minor", "polarity": "yin", "parents": ["gua_kan"], "parent_mode": "any",
        "glyph": "凝", "name": "寒渊凝神窍", "short": "寒渊窍",
        "color": "#2b688a", "element_map": None,
        "desc": "基础卦点（炼气启）：纯粹剑威与护体，每级剑威 +4%、防御 +2.5%。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"spell_pct": 4, "def_pct": 2.5},
    },
    {
        "id": "minor_out_gen", "ring": 5, "sub_ring": "outer", "angle": 112.5, "max_lv": 8, "req_stage": 1,
        "node_tier": "minor", "polarity": "yin", "parents": ["gua_gen"], "parent_mode": "any",
        "glyph": "固", "name": "镇岳固本窍", "short": "镇岳窍",
        "color": "#7c6038", "element_map": None,
        "desc": "基础卦点（炼气启）：纯粹护体固元，每级防御 +4%、气血 +3%。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"def_pct": 4, "hp_pct": 3},
    },
    {
        "id": "minor_out_kun", "ring": 5, "sub_ring": "outer", "angle": 157.5, "max_lv": 8, "req_stage": 1,
        "node_tier": "minor", "polarity": "yin", "parents": ["gua_kun"], "parent_mode": "any",
        "glyph": "生", "name": "载物生机窍", "short": "载物窍",
        "color": "#4b7548", "element_map": None,
        "desc": "基础卦点（炼气启）：纯粹气血与灵材掉率，每级气血 +4.5%、掉率 +1.5%。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"hp_pct": 4.5, "drop_pct": 1.5},
    },
    # Ring 6 · 外圈十二地支消息卦（12 枚高阶基础卦点 · 绑定外圈月相环，炼气~金丹起全面开放深耕）
    {
        "id": "branch_zi", "ring": 6, "branch_idx": 0, "angle": -180, "max_lv": 8, "req_stage": 1,
        "node_tier": "minor", "polarity": "yang", "parents": ["gua_qian", "gua_li"], "parent_mode": "any",
        "glyph": "子", "name": "子月 · 地雷复（基础）", "short": "子·复",
        "color": "#9b7228", "element_map": None,
        "desc": "外圈基础卦点（炼气启）：一阳初生，纯增剑攻 +3.5%/级。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"atk_pct": 3.5},
    },
    {
        "id": "branch_chou", "ring": 6, "branch_idx": 1, "angle": -150, "max_lv": 8, "req_stage": 1,
        "node_tier": "minor", "polarity": "yang", "parents": ["gua_qian", "gua_li"], "parent_mode": "any",
        "glyph": "丑", "name": "丑月 · 地泽临（基础）", "short": "丑·临",
        "color": "#a87026", "element_map": None,
        "desc": "外圈基础卦点（炼气启）：二阳渐长，纯增爆伤 +4.5%/级、剑攻 +2%/级。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"crit_dmg_pct": 4.5, "atk_pct": 2},
    },
    {
        "id": "branch_yin", "ring": 6, "branch_idx": 2, "angle": -120, "max_lv": 8, "req_stage": 2,
        "node_tier": "minor", "polarity": "yang", "parents": ["gua_qian", "gua_li", "gua_zhen"], "parent_mode": "any",
        "glyph": "寅", "name": "寅月 · 地天泰（基础）", "short": "寅·泰",
        "color": "#b55d26", "element_map": None,
        "desc": "外圈基础卦点（筑基启）：三阳开泰，纯增剑攻 +3.5%/级、剑威 +3.5%/级。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"atk_pct": 3.5, "spell_pct": 3.5},
    },
    {
        "id": "branch_mao", "ring": 6, "branch_idx": 3, "angle": -90, "max_lv": 8, "req_stage": 2,
        "node_tier": "minor", "polarity": "yang", "parents": ["gua_li", "gua_zhen", "gua_dui"], "parent_mode": "any",
        "glyph": "卯", "name": "卯月 · 雷天大壮（基础）", "short": "卯·壮",
        "color": "#b84b26", "element_map": None,
        "desc": "外圈基础卦点（筑基启）：四阳刚盛，纯增暴击 +1.2%/级、剑攻 +3%/级。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"crit_pct": 1.2, "atk_pct": 3},
    },
    {
        "id": "branch_chen", "ring": 6, "branch_idx": 4, "angle": -60, "max_lv": 8, "req_stage": 3,
        "node_tier": "minor", "polarity": "yang", "parents": ["gua_zhen", "gua_dui"], "parent_mode": "any",
        "glyph": "辰", "name": "辰月 · 泽天夬（基础）", "short": "辰·夬",
        "color": "#c06224", "element_map": None,
        "desc": "外圈基础卦点（金丹启）：五阳决断，纯增剑威 +4.5%/级、爆伤 +4.5%/级。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"spell_pct": 4.5, "crit_dmg_pct": 4.5},
    },
    {
        "id": "branch_si", "ring": 6, "branch_idx": 5, "angle": -30, "max_lv": 8, "req_stage": 3,
        "node_tier": "minor", "polarity": "yang", "parents": ["gua_qian", "gua_dui"], "parent_mode": "any",
        "glyph": "巳", "name": "巳月 · 纯阳乾（基础）", "short": "巳·乾",
        "color": "#c98524", "element_map": None,
        "desc": "外圈基础卦点（金丹启）：六阳圆满，纯增剑攻 +4.5%/级、暴击 +1.2%/级。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"atk_pct": 4.5, "crit_pct": 1.2},
    },
    {
        "id": "branch_wu", "ring": 6, "branch_idx": 6, "angle": 0, "max_lv": 8, "req_stage": 1,
        "node_tier": "minor", "polarity": "yin", "parents": ["gua_xun", "gua_kan"], "parent_mode": "any",
        "glyph": "午", "name": "午月 · 天风姤（基础）", "short": "午·姤",
        "color": "#2a6e66", "element_map": None,
        "desc": "外圈基础卦点（炼气启）：一阴初生，纯增剑威 +3.5%/级、修为 +1.8%/级。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"spell_pct": 3.5, "cult_pct": 1.8},
    },
    {
        "id": "branch_wei", "ring": 6, "branch_idx": 7, "angle": 30, "max_lv": 8, "req_stage": 1,
        "node_tier": "minor", "polarity": "yin", "parents": ["gua_xun", "gua_kan"], "parent_mode": "any",
        "glyph": "未", "name": "未月 · 天山遁（基础）", "short": "未·遁",
        "color": "#286578", "element_map": None,
        "desc": "外圈基础卦点（炼气启）：二阴藏锋，纯增防御 +3.5%/级、剑威 +3%/级。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"def_pct": 3.5, "spell_pct": 3},
    },
    {
        "id": "branch_shen", "ring": 6, "branch_idx": 8, "angle": 60, "max_lv": 8, "req_stage": 2,
        "node_tier": "minor", "polarity": "yin", "parents": ["gua_xun", "gua_kan", "gua_gen"], "parent_mode": "any",
        "glyph": "申", "name": "申月 · 天地否（基础）", "short": "申·否",
        "color": "#2b5e7c", "element_map": None,
        "desc": "外圈基础卦点（筑基启）：三阴凝厚，纯增气血 +4%/级、剑威 +3.5%/级。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"hp_pct": 4, "spell_pct": 3.5},
    },
    {
        "id": "branch_you", "ring": 6, "branch_idx": 9, "angle": 90, "max_lv": 8, "req_stage": 2,
        "node_tier": "minor", "polarity": "yin", "parents": ["gua_kan", "gua_gen", "gua_kun"], "parent_mode": "any",
        "glyph": "酉", "name": "酉月 · 风地观（基础）", "short": "酉·观",
        "color": "#3d6658", "element_map": None,
        "desc": "外圈基础卦点（筑基启）：四阴观道，纯增防御 +4%/级、修为 +2%/级。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"def_pct": 4, "cult_pct": 2},
    },
    {
        "id": "branch_xu", "ring": 6, "branch_idx": 10, "angle": 120, "max_lv": 8, "req_stage": 3,
        "node_tier": "minor", "polarity": "yin", "parents": ["gua_gen", "gua_kun"], "parent_mode": "any",
        "glyph": "戌", "name": "戌月 · 山地剥（基础）", "short": "戌·剥",
        "color": "#4f6b48", "element_map": None,
        "desc": "外圈基础卦点（金丹启）：五阴沉潜，纯增气血 +4.5%/级、防御 +4%/级。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"hp_pct": 4.5, "def_pct": 4},
    },
    {
        "id": "branch_hai", "ring": 6, "branch_idx": 11, "angle": 150, "max_lv": 8, "req_stage": 3,
        "node_tier": "minor", "polarity": "yin", "parents": ["gua_gen", "gua_kun"], "parent_mode": "any",
        "glyph": "亥", "name": "亥月 · 纯阴坤（基础）", "short": "亥·坤",
        "color": "#355c42", "element_map": None,
        "desc": "外圈基础卦点（金丹启）：六阴归藏，纯增气血 +5%/级、剑威 +4.5%/级。",
        "role_tag": "", "coop_desc": "", "coop_stats": {}, "stats": {"hp_pct": 5, "spell_pct": 4.5},
    },
]
BAGUA_NODE_MAP: dict[str, dict] = {n["id"]: n for n in BAGUA_NODES}

# ---------------------------------------------------------------------------
# 11. Bagua 5-Role Coop Raids (五人八卦共斗秘境)
# ---------------------------------------------------------------------------

COOP_ROLES_META: dict[str, dict] = {
    "burst":    {"id": "burst",    "name": "破穹爆发", "short": "爆发", "desc": "破罡印破甲与低血斩杀，克制狂暴倒计时"},
    "aoe":      {"id": "aoe",      "name": "疾风群攻", "short": "群攻", "desc": "剑雨横扫妖潮小怪，破除妖王护阵减伤并回流剑意"},
    "buffer":   {"id": "buffer",   "name": "灵韵增益", "short": "增益", "desc": "御风结阵提升全队剑攻与急速，放大五人输出"},
    "healer":   {"id": "healer",   "name": "寒渊治疗", "short": "治疗", "desc": "甘霖回春并净化毒雾瘴气，稳住全队血线"},
    "tank":     {"id": "tank",     "name": "玄岳护盾", "short": "护盾", "desc": "嘲讽承伤与全队剑罡护盾，化解妖王点名重击"},
    "balanced": {"id": "balanced", "name": "太极均衡", "short": "均衡", "desc": "尚未专精单一八卦定位，攻守兼备"},
}

COOP_RAIDS: list[dict] = [
    {
        "id": "raid_bamboo_demon",
        "name": "青竹妖王阵",
        "req_stage": 1,
        "req_sub": 5,
        "req_realm": "炼气五层",
        "boss_name": "蚀骨竹妖王",
        "boss_img": "./assets/boss-ink/boss_bamboo_demon.png",
        "boss_theme": "bamboo",
        "duration_sec": 195,
        "boss_hp": 135000,
        "boss_atk": 260,
        "reward_desc": "灵金+900 · 蒙尘木匣×1 · 五行剑元×2",
        "mechanics": [
            "点名重击(需坦盾)",
            "毒雾瘴气(需奶净化)",
            "竹魅妖潮(需群攻)",
            "玄罡护盾与狂暴(需爆+拐)",
        ],
        "rewards": {
            "gold": 900,
            "chest_id": "chest_wood",
            "ess_qty": 2,
        },
    },
    {
        "id": "raid_blood_abyss",
        "name": "血煞幽渊阵",
        "req_stage": 2,
        "req_realm": "筑基境",
        "boss_name": "幽渊血煞龙",
        "boss_img": "./assets/boss-ink/boss_blood_abyss.png",
        "boss_theme": "abyss",
        "duration_sec": 210,
        "boss_hp": 420000,
        "boss_atk": 680,
        "reward_desc": "灵金+2,400 · 青铜古匣×1 · 五行剑元×4 · 极稀四阶工具",
        "mechanics": [
            "龙息碎甲(需坦盾)",
            "血煞蚀心(需奶净化)",
            "血傀大潮(需群攻)",
            "血盾狂暴(需爆+拐)",
        ],
        "rewards": {
            "gold": 2400,
            "chest_id": "chest_bronze",
            "ess_qty": 4,
        },
    },
    {
        "id": "raid_taixu_titan",
        "name": "太虚剑尊残影",
        "req_stage": 3,
        "req_realm": "金丹境",
        "boss_name": "太虚古剑尊",
        "boss_img": "./assets/boss-ink/boss_taixu_titan.png",
        "boss_theme": "taixu",
        "duration_sec": 225,
        "boss_hp": 1350000,
        "boss_atk": 1850,
        "reward_desc": "灵金+6,000 · 玄玉密匣×1 · 五行剑元×6 · 极稀四/五阶工具",
        "mechanics": [
            "天剑点杀(需坦盾)",
            "剑煞侵体(需奶净化)",
            "剑傀齐鸣(需群攻)",
            "太虚诛仙阵(需爆+拐)",
        ],
        "rewards": {
            "gold": 6000,
            "chest_id": "chest_jade",
            "ess_qty": 6,
        },
    },
    {
        "id": "raid_chixiao_phoenix",
        "name": "赤霄焚天凰巢",
        "req_stage": 4,
        "req_realm": "元婴境",
        "boss_name": "赤霄涅槃凰",
        "boss_img": "./assets/boss-ink/boss_taixu_titan.png",
        "boss_theme": "chixiao",
        "duration_sec": 240,
        "boss_hp": 4200000,
        "boss_atk": 4200,
        "reward_desc": "灵金+14,000 · 玄玉密匣×1 · 五行剑元×10 · 极稀五阶工具/护炉防爆符",
        "mechanics": [
            "焚天羽雨(需坦盾)",
            "涅槃炎毒(需奶净化)",
            "火凰分影(需群攻)",
            "赤霄炽盾(需爆+拐)",
        ],
        "rewards": {
            "gold": 14000,
            "chest_id": "chest_jade",
            "ess_qty": 10,
        },
    },
    {
        "id": "raid_xuanshuang_dragon",
        "name": "玄霜冰渊龙宫",
        "req_stage": 5,
        "req_realm": "化神境",
        "boss_name": "玄霜太古冰龙",
        "boss_img": "./assets/boss-ink/boss_blood_abyss.png",
        "boss_theme": "xuanshuang",
        "duration_sec": 255,
        "boss_hp": 11500000,
        "boss_atk": 9800,
        "reward_desc": "灵金+28,000 · 玄玉密匣×2 · 五行剑元×14 · 极稀五阶工具/防爆符",
        "mechanics": [
            "冰渊龙威(需坦盾)",
            "极寒冻煞(需奶净化)",
            "霜傀冰潮(需群攻)",
            "玄霜龙罡(需爆+拐)",
        ],
        "rewards": {
            "gold": 28000,
            "chest_id": "chest_jade",
            "ess_qty": 14,
            "chest_qty": 2,
        },
    },
    {
        "id": "raid_qinglian_emperor",
        "name": "青莲鸿蒙剑域",
        "req_stage": 7,
        "req_realm": "合体境",
        "boss_name": "青莲道果古尊",
        "boss_img": "./assets/boss-ink/boss_taixu_titan.png",
        "boss_theme": "qinglian",
        "duration_sec": 270,
        "boss_hp": 32000000,
        "boss_atk": 24000,
        "reward_desc": "灵金+60,000 · 玄玉密匣×2 · 五行剑元×20 · 太虚混元晶/防爆符",
        "mechanics": [
            "鸿蒙斩仙剑(需坦盾)",
            "道劫心魔(需奶净化)",
            "青莲剑阵(需群攻)",
            "太初道盾(需爆+拐)",
        ],
        "rewards": {
            "gold": 60000,
            "chest_id": "chest_jade",
            "ess_qty": 20,
            "chest_qty": 2,
        },
    },
]
COOP_RAID_MAP: dict[str, dict] = {r["id"]: r for r in COOP_RAIDS}

# 四大制造工坊器物（非锻造获得，而是消耗灵材与灵金温养成长：Lv.0 -> Lv.10，跨越一阶~五阶）
WORKSHOP_MAX_LV = 10
WORKSHOP_SPECS: dict[str, dict] = {
    "alchemy": {
        "id": "alchemy",
        "base_name": "炼丹炉",
        "station": "alchemy",
        "tier_names": ["青铜丹炉", "青铜丹炉", "赤焰精铁炉", "玄晶聚灵炉", "紫霄九转炉", "太上八卦仙炉"],
        "speed_per_lv": 0.03,
        "qual_per_lv": 0.015,
        "success_per_lv": 0.01,
        "desc": "温养丹炉火候，永久提升炼丹速度、成丹率与高品灵丹产出。",
        "tiers_mats": [
            # lv 0->2 (一阶)
            {"bronze_ingot": 2, "spirit_grass": 4, "cinnabar": 1},
            # lv 2->4 (二阶)
            {"iron_ingot": 3, "cloud_flower": 5, "cinnabar": 2},
            # lv 4->6 (三阶)
            {"dark_iron_ingot": 4, "red_ganoderma": 6, "jade_shard": 3},
            # lv 6->8 (四阶)
            {"mithril_ingot": 4, "nine_leaf_ginseng": 6, "gem_pearl": 1, "ess_fire": 4},
            # lv 8->10 (五阶)
            {"star_ingot": 5, "heaven_lotus": 5, "gem_star": 2, "ess_fire": 6},
        ],
    },
    "forge": {
        "id": "forge",
        "base_name": "锻造台",
        "station": "forge",
        "tier_names": ["青铜锻台", "青铜锻台", "百炼精铁台", "玄铁淬火台", "星陨神锻台", "乾坤造化神台"],
        "speed_per_lv": 0.03,
        "qual_per_lv": 0.015,
        "success_per_lv": 0.0,
        "desc": "淬炼锻台灵纹，永久提升熔炼与锻造速度及高品装备/工具产出。",
        "tiers_mats": [
            {"bronze_ingot": 3, "pine_wood": 3, "beast_bone": 2},
            {"iron_ingot": 4, "birch_wood": 4, "hard_bone": 3},
            {"dark_iron_ingot": 5, "green_bamboo": 5, "spirit_bone": 4},
            {"mithril_ingot": 5, "green_bamboo": 6, "gem_pearl": 1, "ess_metal": 4},
            {"star_ingot": 6, "ancient_sandalwood": 5, "gem_star": 2, "ess_metal": 6},
        ],
    },
    "talisman": {
        "id": "talisman",
        "base_name": "炼金室",
        "station": "talisman",
        "tier_names": ["青木炼金室", "青木炼金室", "朱砂篆纹室", "玄玉灵符室", "紫微演法室", "天机万象秘室"],
        "speed_per_lv": 0.03,
        "qual_per_lv": 0.015,
        "success_per_lv": 0.0,
        "desc": "布设炼金法阵，永久提升画符与灵饰炼制速度及高品产出。",
        "tiers_mats": [
            {"pine_wood": 4, "cinnabar": 2, "talisman_paper": 3},
            {"birch_wood": 5, "cinnabar": 3, "jade_shard": 2},
            {"green_bamboo": 6, "cinnabar": 4, "jade_shard": 4},
            {"green_bamboo": 7, "gem_pearl": 1, "ess_earth": 4, "jade_shard": 5},
            {"thunder_wood": 6, "gem_star": 2, "ess_earth": 6, "ess_water": 5},
        ],
    },
    "cook": {
        "id": "cook",
        "base_name": "百味堂",
        "station": "cook",
        "tier_names": ["青竹百味堂", "青竹百味堂", "灵泉烹膳堂", "玉液珍馐堂", "琼浆仙膳堂", "玉京百味琼堂"],
        "speed_per_lv": 0.03,
        "qual_per_lv": 0.015,
        "success_per_lv": 0.0,
        "desc": "扩建灵膳灶火，永久提升灵膳烹制速度与高品灵膳产出。",
        "tiers_mats": [
            {"pine_wood": 3, "spirit_crucian": 3, "beast_meat": 2},
            {"birch_wood": 4, "spirit_carp": 4, "hard_meat": 3},
            {"green_bamboo": 5, "silver_trout": 4, "spirit_meat": 4},
            {"gold_carp": 5, "ancient_sandalwood": 5, "gem_pearl": 1, "ess_water": 4},
            {"taixu_fish": 5, "heaven_lotus": 4, "gem_star": 2, "ess_water": 6},
        ],
    },
}


def workshop_upgrade_cost(workshop_id: str, cur_lv: int) -> tuple[int, dict[str, int]]:
    """Return (gold_cost, materials_dict) to nurture workshop from cur_lv -> cur_lv + 1."""
    spec = WORKSHOP_SPECS[workshop_id]
    lv = max(0, min(WORKSHOP_MAX_LV - 1, int(cur_lv)))
    tier_idx = min(4, lv // 2)
    base_mats = spec["tiers_mats"][tier_idx]
    step_mult = 1.0 if (lv % 2 == 0) else 1.5
    mats = {iid: max(1, int(round(qty * step_mult))) for iid, qty in base_mats.items()}
    gold_table = (80, 180, 360, 680, 1200, 2100, 3600, 5800, 8800, 13000)
    return int(gold_table[lv]), mats


def workshop_tier_info(workshop_id: str, lv: int) -> tuple[int, str, str]:
    """Return (tier_num 0..5, tier_label, display_name) for workshop level 0..10."""
    spec = WORKSHOP_SPECS[workshop_id]
    v = max(0, min(WORKSHOP_MAX_LV, int(lv)))
    if v <= 0:
        return 0, "初建", f"简陋{spec['base_name']}"
    tier = min(5, (v + 1) // 2)
    tier_cn = ("", "一阶", "二阶", "三阶", "四阶", "五阶")[tier]
    return tier, tier_cn, spec["tier_names"][tier]

OFFLINE_MODES: dict[str, dict] = {
    "wander":   {"id": "wander",   "name": "离线游历采掘", "desc": "按当前日程推进，空闲时自动游历采掘灵草与灵金"},
    "rest":     {"id": "rest",     "name": "静候休整",     "desc": "离线静候休整，自动回满气血与剑意，不消耗材料"},
}

# ---------------------------------------------------------------------------
# 11. Zhujii Core Quest: Natal Sword Soul Awakening (筑基核心任务 · 引仙剑魂凝形)
#     Only ONE unique Sword Soul; unlocked via 3 heavy material-submission & sword-tempering stages at Stage >= 2
# ---------------------------------------------------------------------------
SWORD_SOUL_QUEST_STAGES: list[dict] = [
    {
        "stage": 1,
        "title": "一重 · 聚灵铸胚",
        "desc": "以大量精铁灵木温养引仙剑胚，初聚剑魂灵息",
        "req_forge_lv": 1,
        "cost_gold": 1500,
        "materials": {"iron_ingot": 20, "birch_wood": 30, "green_bamboo": 20},
        "reward_temper_xp": 240,
        "reward_spirit": 180,
    },
    {
        "stage": 2,
        "title": "二重 · 五行注魂",
        "desc": "汇集五行剑元与朱砂玉简，刻画引仙剑魂灵纹",
        "req_forge_lv": 2,
        "cost_gold": 2800,
        "materials": {
            "ess_metal": 8, "ess_wood": 8, "ess_water": 8, "ess_fire": 8, "ess_earth": 8,
            "cinnabar": 20, "jade_shard": 15, "tal_appraise": 6,
        },
        "reward_temper_xp": 480,
        "reward_spirit": 360,
    },
    {
        "stage": 3,
        "title": "三重 · 剑魂开灵",
        "desc": "熔铸玄铁灵骨并使引仙剑达 +3，正式唤醒唯一本命剑魂代劳百艺",
        "req_forge_lv": 3,
        "cost_gold": 4500,
        "materials": {"dark_iron_ingot": 12, "spirit_bone": 12, "red_ganoderma": 15},
        "reward_temper_xp": 800,
        "reward_spirit": 600,
    },
]


def skill_xp_need(lv: int) -> int:
    return int(round(100 * (1.12 ** max(0, int(lv) - 1))))


def sword_forge_ingot_for_lv(forge_lv: int) -> tuple[str, int, int]:
    """Return (ingot_id, ingot_qty, gold_cost) for forging natal sword via xx_sword_forge_xx."""
    lv = max(0, int(forge_lv))
    if lv < 5:
        return ("bronze_ingot", 1 + (lv // 2), 60 + lv * 35)
    if lv < 12:
        return ("iron_ingot", 1 + ((lv - 5) // 2), 180 + (lv - 5) * 65)
    return ("dark_iron_ingot", 1 + ((lv - 12) // 2), 450 + (lv - 12) * 120)


# ---------------------------------------------------------------------------
# 12. Xianyu Currency (仙玉), Recharge Packs, Mall Scarce Items & Redeem Codes
# ---------------------------------------------------------------------------

XIANYU_RECHARGE_PACKS: list[dict] = [
    {"id": "pack_6",   "rmb": 6,   "xianyu": 60,   "bonus_xianyu": 60,   "first_double": True, "label": "初阶仙玉匣 · ¥6"},
    {"id": "pack_30",  "rmb": 30,  "xianyu": 300,  "bonus_xianyu": 300,  "first_double": True, "label": "青云仙玉匣 · ¥30"},
    {"id": "pack_98",  "rmb": 98,  "xianyu": 980,  "bonus_xianyu": 980,  "first_double": True, "label": "太虚仙玉匣 · ¥98"},
    {"id": "pack_328", "rmb": 328, "xianyu": 3280, "bonus_xianyu": 3280, "first_double": True, "label": "混元仙玉匣 · ¥328"},
]
XIANYU_RECHARGE_PACK_MAP: dict[str, dict] = {p["id"]: p for p in XIANYU_RECHARGE_PACKS}

XIANYU_MALL_ITEMS: list[dict] = [
    {
        "id": "monthly_card",
        "name": "青云仙籍月卡",
        "cost": 300,
        "category": "privilege",
        "limit_type": "none",
        "limit": 0,
        "tag": "推荐",
        "desc": "30天特权：离线挂机上限24h、排程+6、每日领30仙玉、服丹上限+1",
    },
    {
        "id": "wh_expand_20",
        "name": "灵仓扩充符+20格",
        "cost": 120,
        "category": "expand",
        "limit_type": "account",
        "limit": 10,
        "tag": "刚需",
        "desc": "永久扩充洞府灵仓容量 +20 格",
    },
    {
        "id": "bag_expand_12",
        "name": "乾坤行囊袋+12格",
        "cost": 150,
        "category": "expand",
        "limit_type": "account",
        "limit": 4,
        "tag": "刚需",
        "desc": "永久扩充随身行囊容量 +12 格",
    },
    {
        "id": "tal_protect_pack",
        "name": "仙品护器符×3",
        "cost": 90,
        "category": "enhance",
        "limit_type": "weekly",
        "limit": 10,
        "tag": "周限10",
        "desc": "装备+5及以上强化失败保底不掉级",
    },
    {
        "id": "tal_lucky_pack",
        "name": "天工幸运符×3",
        "cost": 100,
        "category": "enhance",
        "limit_type": "weekly",
        "limit": 10,
        "tag": "周限10",
        "desc": "装备强化时勾选使用，单次成功率 +12%",
    },
    {
        "id": "tal_furnace_guard_pack",
        "name": "护炉防爆符×1",
        "cost": 260,
        "category": "craft",
        "limit_type": "weekly",
        "limit": 3,
        "tag": "周限3",
        "desc": "仙品冲【天地级】失败时免除反噬：不锁「天命已定」、不掉品、不损耐久（亦可通过妖王/通天塔稀缺掉落）",
    },
    {
        "id": "refine_dew_pack",
        "name": "凝品灵露×3",
        "cost": 120,
        "category": "craft",
        "limit_type": "weekly",
        "limit": 10,
        "tag": "周限10",
        "desc": "珍稀炼造凝品露，赠予淬火灵砂×10",
    },
    {
        "id": "bagua_reset_pill",
        "name": "易脉洗髓丹",
        "cost": 280,
        "category": "rare",
        "limit_type": "account",
        "limit": 2,
        "tag": "限购2",
        "desc": "重置黑白两仪与八卦剑盘加点，退还全部悟道点",
    },
    {
        "id": "rename_scroll",
        "name": "易名青玉帖",
        "cost": 100,
        "category": "rare",
        "limit_type": "none",
        "limit": 0,
        "tag": "外观",
        "desc": "获得 1 张免费改名凭证（附赠 500 灵金）",
    },
]
XIANYU_MALL_ITEM_MAP: dict[str, dict] = {it["id"]: it for it in XIANYU_MALL_ITEMS}

REDEEM_CODES: dict[str, int] = {
    "MOYU666": 200,
    "XIANYU888": 500,
    "VIP2026": 1000,
}
