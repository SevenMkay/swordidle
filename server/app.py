#!/usr/bin/env python3
"""
SwordIdle · 一剑问道 — 轻量独立服务端（零第三方依赖，纯 Python 标准库）
支持：
  - 寻道大千式掉落装备二选一（pending_loot：换上此宝 / 融剑化灵）
  - 剑灵五阶化形养成（spirit_morph / sword_forge / sword_commune / sword_feed / sword_refine）
  - 剑冢秘境五重妖王限时挑战（boss_challenge / boss_retreat）
  - 万剑归宗真实伤害爆发（sword_ult）
  - 真实修仙境界渡劫与护体金丹（ascension_start）
  - 十环大道阶段任务链（stage_task_claim）
  - 独立模式（本地 JSON 存档 data/save.json）或代理模式（SWORDIDLE_UPSTREAM）
"""
from __future__ import annotations

import atexit
import copy
import gzip
import hashlib
import importlib.util
import json
import math
import mimetypes
import os
import random
import re
import secrets
import threading
import time
import urllib.error
import urllib.request
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

_BC_PATH = Path(__file__).resolve().with_name("balance_config.py")
_BC_SPEC = importlib.util.spec_from_file_location("swordidle_balance_config", _BC_PATH)
assert _BC_SPEC is not None and _BC_SPEC.loader is not None
_BC = importlib.util.module_from_spec(_BC_SPEC)
_BC_SPEC.loader.exec_module(_BC)

_XX_CAT_PATH = Path(__file__).resolve().with_name("xx_catalog.py")
_XX_CAT_SPEC = importlib.util.spec_from_file_location("swordidle_xx_catalog", _XX_CAT_PATH)
assert _XX_CAT_SPEC is not None and _XX_CAT_SPEC.loader is not None
_XX_CAT = importlib.util.module_from_spec(_XX_CAT_SPEC)
_XX_CAT_SPEC.loader.exec_module(_XX_CAT)

_XX_ENG_PATH = Path(__file__).resolve().with_name("xx_engine.py")
_XX_ENG_SPEC = importlib.util.spec_from_file_location("swordidle_xx_engine", _XX_ENG_PATH)
assert _XX_ENG_SPEC is not None and _XX_ENG_SPEC.loader is not None
_XX_ENG = importlib.util.module_from_spec(_XX_ENG_SPEC)
_XX_ENG_SPEC.loader.exec_module(_XX_ENG)

_IC_SPEC = importlib.util.spec_from_file_location(
    "swordidle_inner_cores",
    Path(__file__).resolve().parent / "inner_cores.py",
)
assert _IC_SPEC is not None and _IC_SPEC.loader is not None
_IC = importlib.util.module_from_spec(_IC_SPEC)
_IC_SPEC.loader.exec_module(_IC)

_DC = _XX_ENG._DC
_SR = _XX_ENG._SR

_JH_BOTS_SPEC = importlib.util.spec_from_file_location(
    "swordidle_jianghu_bots",
    Path(__file__).resolve().parent / "jianghu_bots.py",
)
assert _JH_BOTS_SPEC is not None and _JH_BOTS_SPEC.loader is not None
_JH_BOTS = importlib.util.module_from_spec(_JH_BOTS_SPEC)
_JH_BOTS_SPEC.loader.exec_module(_JH_BOTS)

_TW_SPEC = importlib.util.spec_from_file_location(
    "swordidle_tower_engine",
    Path(__file__).resolve().parent / "tower_engine.py",
)
assert _TW_SPEC is not None and _TW_SPEC.loader is not None
_TW = importlib.util.module_from_spec(_TW_SPEC)
_TW_SPEC.loader.exec_module(_TW)

BALANCE_VERSION = _BC.BALANCE_VERSION
CN_NUMS = _BC.CN_NUMS
STAGE_ANCHORS = _BC.STAGE_ANCHORS
STAGE_LAYER_EXPS = _BC.STAGE_LAYER_EXPS
MOB_BASE_INTERVAL = _BC.MOB_BASE_INTERVAL
MOB_ENGAGE_SEC = _BC.MOB_ENGAGE_SEC
MIN_SEC_PER_KILL = _BC.MIN_SEC_PER_KILL
MAX_KILLS_PER_MIN = _BC.MAX_KILLS_PER_MIN
OFFLINE_MIN_SEC = _BC.OFFLINE_MIN_SEC
OFFLINE_MAX_SEC = _BC.OFFLINE_MAX_SEC
OFFLINE_EFFICIENCY = _BC.OFFLINE_EFFICIENCY
MEDITATE_EXP_MULT = _BC.MEDITATE_EXP_MULT
REST_ENTER_HP_RATIO = _BC.REST_ENTER_HP_RATIO
REST_EXIT_HP_RATIO = _BC.REST_EXIT_HP_RATIO
REST_REGEN_PCT_PER_SEC = _BC.REST_REGEN_PCT_PER_SEC
SCHOOL_UNLOCK_STAGE = _BC.SCHOOL_UNLOCK_STAGE
INCARNATE_UNLOCK_STAGE = _BC.INCARNATE_UNLOCK_STAGE
REALMS = _BC.REALMS
GEAR_TIERS = _BC.GEAR_TIERS
EQUIP_SETS = _BC.EQUIP_SETS
CULTIVATION_CHAPTERS = _BC.CULTIVATION_CHAPTERS
NEXT_UNLOCK_ROADMAP = _BC.NEXT_UNLOCK_ROADMAP
ALL_UNLOCKED_ROADMAP = _BC.ALL_UNLOCKED_ROADMAP
AREAS = _BC.AREAS
WORLD_MAPS = _BC.WORLD_MAPS
WORLD_MAP_MAP = _BC.WORLD_MAP_MAP
NEXT_REALM_UNLOCK_NOTES = _BC.NEXT_REALM_UNLOCK_NOTES
MAX_REALM_UNLOCK_NOTE = _BC.MAX_REALM_UNLOCK_NOTE
NEXT_REALM_GAIN_PCT = _BC.NEXT_REALM_GAIN_PCT
SWORD_TOMB_BOSSES = _BC.SWORD_TOMB_BOSSES
STAGE_TASKS = _BC.STAGE_TASKS
SPIRIT_REALMS = _BC.SPIRIT_REALMS
SPIRIT_REALM_MAP = {r["id"]: r for r in SPIRIT_REALMS}

ROOT = Path(__file__).resolve().parents[1]
FRONTEND = ROOT / "frontend"
DATA_DIR = ROOT / "data"
SAVE_FILE = DATA_DIR / "save.json"
SAVES_DIR = DATA_DIR / "saves"
ACCOUNTS_REGISTRY_FILE = DATA_DIR / "accounts_registry.json"
_ACCOUNTS_LOCK = threading.Lock()
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
UPSTREAM = os.environ.get("SWORDIDLE_UPSTREAM", "").rstrip("/")
PORT = int(os.environ.get("PORT", "8766"))
MULTI_SESSION = os.environ.get("SWORDIDLE_MULTI_SESSION", "0") == "1"
SID_COOKIE_NAME = "swordidle_sid"
SID_LOGGED_OUT = "__logged_out__"

BAG_MAX = 36
SAVE_THROTTLE_SEC = 1.5
HIGH_FREQ_ACTIONS = frozenset({"wave_sweep", "zone_hunt", "zone_target", "world_move", "slash", "xx_cast_spell"})
PEER_TTL_SEC = 30.0

_STATIC_CACHE: dict[str, tuple[float, bytes, bytes | None, str]] = {}
_STATIC_CACHE_LOCK = threading.Lock()
_LIVE_PEERS_LOCK = threading.Lock()
_LIVE_PEERS: dict[str, dict] = {}
_SQUAD_ROOMS_LOCK = threading.Lock()
_SQUAD_ROOMS: dict[str, dict] = {}
SQUAD_ROOM_TTL_SEC = 1800.0
SQUAD_MAX_MEMBERS = 5
_WORLD_CHAT_LOCK = threading.Lock()
_WORLD_CHAT_LOG: list[dict] = []
_WORLD_EMOTE_MAP: dict[str, str] = {
    "bow": "拱手作揖：道友有礼了！",
    "greet": "道友大安，同游山海！",
    "duel": "剑心微动，可愿切磋一二？",
    "tea": "仙镇烹茶，邀诸位道友共饮！",
}


def _is_compressible_mime(mime: str) -> bool:
    return (
        mime.startswith("text/")
        or mime in ("application/javascript", "text/javascript", "application/json", "image/svg+xml")
    )


def _get_static_cached(target: Path) -> tuple[bytes, bytes | None, str]:
    key = str(target)
    mtime = target.stat().st_mtime
    cached = _STATIC_CACHE.get(key)
    if cached is not None and cached[0] == mtime:
        return cached[1], cached[2], cached[3]
    raw = target.read_bytes()
    mime, _ = mimetypes.guess_type(key)
    if not mime:
        ext = target.suffix.lower()
        if ext == ".js":
            mime = "application/javascript"
        elif ext == ".css":
            mime = "text/css"
        elif ext == ".svg":
            mime = "image/svg+xml"
        elif ext == ".json":
            mime = "application/json"
        else:
            mime = "application/octet-stream"
    gz: bytes | None = None
    if _is_compressible_mime(mime) and len(raw) > 512:
        gz = gzip.compress(raw, compresslevel=6)
    with _STATIC_CACHE_LOCK:
        _STATIC_CACHE[key] = (mtime, raw, gz, mime)
    return raw, gz, mime

# GEAR_TIERS, EQUIP_SETS, CULTIVATION_CHAPTERS, NEXT_UNLOCK_ROADMAP, ALL_UNLOCKED_ROADMAP
# are loaded from server/balance_config.py (Single Source of Truth).

SLOT_ROLE_DEFAULT = {"role": "灵效", "atk_w": 1.00, "hp_w": 1.00, "affix_w": 1.00}
SLOT_ROLE_MAP = {
    "武器": {"role": "主攻", "atk_w": 1.35, "hp_w": 0.65, "affix_w": 1.00},
    "玉戒": {"role": "主攻", "atk_w": 1.35, "hp_w": 0.65, "affix_w": 1.00},
    "道袍": {"role": "主防", "atk_w": 0.65, "hp_w": 1.45, "affix_w": 1.00},
    "护腕": {"role": "主防", "atk_w": 0.65, "hp_w": 1.45, "affix_w": 1.00},
    "腰带": {"role": "主防", "atk_w": 0.65, "hp_w": 1.45, "affix_w": 1.00},
    "剑冠": {"role": "灵效", "atk_w": 1.00, "hp_w": 1.00, "affix_w": 1.18},
    "玉佩": {"role": "灵效", "atk_w": 1.00, "hp_w": 1.00, "affix_w": 1.18},
    "项链": {"role": "灵效", "atk_w": 1.00, "hp_w": 1.00, "affix_w": 1.18},
    "剑履": {"role": "灵效", "atk_w": 1.00, "hp_w": 1.00, "affix_w": 1.18},
}

GEAR_ERA_NAMES = {
    1: {
        "武器": "青竹·木剑",
        "道袍": "青竹·素麻袍",
        "剑冠": "青竹·布剑冠",
        "玉佩": "青竹·静心佩",
        "护腕": "青竹·缠丝腕",
        "玉戒": "青竹·铁纹戒",
        "腰带": "青竹·麻绳带",
        "剑履": "青竹·草行履",
    },
    2: {
        "武器": "寒潭·青霜剑",
        "道袍": "寒潭·玄甲",
        "剑冠": "寒潭·流云冠",
        "玉佩": "寒潭·淬灵佩",
        "护腕": "寒潭·碧鳞腕",
        "玉戒": "寒潭·砺锋戒",
        "腰带": "寒潭·玄丝带",
        "剑履": "寒潭·踏波履",
    },
    3: {
        "武器": "古冢·断虹剑",
        "道袍": "古冢·剑骨袍",
        "剑冠": "古冢·残碑冠",
        "玉佩": "古冢·剑意佩",
        "护腕": "古冢·镇魂腕",
        "玉戒": "古冢·古锋戒",
        "腰带": "古冢·锁魂带",
        "剑履": "古冢·掠影履",
    },
    4: {
        "武器": "太虚·镇灵剑",
        "道袍": "太虚·星阵袍",
        "剑冠": "太虚·玄星冠",
        "玉佩": "太虚·星玉佩",
        "护腕": "太虚·八卦腕",
        "玉戒": "太虚·虚空戒",
        "腰带": "太虚·云篆带",
        "剑履": "太虚·御风履",
    },
    5: {
        "武器": "赤霄·焚天剑",
        "道袍": "赤霄·朱焰袍",
        "剑冠": "赤霄·炎阳冠",
        "玉佩": "赤霄·赤玉佩",
        "护腕": "赤霄·熔金腕",
        "玉戒": "赤霄·焚天戒",
        "腰带": "赤霄·赤龙带",
        "剑履": "赤霄·踏火履",
    },
    6: {
        "武器": "玄霜·御极剑",
        "道袍": "玄霜·冰魄袍",
        "剑冠": "玄霜·雪魄冠",
        "玉佩": "玄霜·寒髓佩",
        "护腕": "玄霜·玄冰腕",
        "玉戒": "玄霜·霜华戒",
        "腰带": "玄霜·寒玉带",
        "剑履": "玄霜·寒玉履",
    },
    7: {
        "武器": "青莲·大道剑",
        "道袍": "青莲·大道袍",
        "剑冠": "青莲·仙莲冠",
        "玉佩": "青莲·鸿蒙佩",
        "护腕": "青莲·道韵腕",
        "玉戒": "青莲·仙元戒",
        "腰带": "青莲·青霞带",
        "剑履": "青莲·步莲履",
    },
}


def _gear_tier_for_stage(stage: int) -> dict:
    s = max(0, min(9, int(stage)))
    for gt in GEAR_TIERS.values():
        if int(gt["min_stage"]) <= s <= int(gt["max_stage"]):
            return gt
    return GEAR_TIERS[1]


INTRO_STORY_TITLE = "初临青云 · 问道序章"
# AREAS, MOB_BASE_INTERVAL, NEXT_REALM_*, SWORD_TOMB_BOSSES, REALMS loaded from balance_config.py

CUSTOM_SWORD_CATALOG = {
    "blade_styles": [
        {"id": "qingfeng", "name": "青锋直剑", "desc": "修长笔直，锋芒如秋水寒霜"},
        {"id": "zhongjian", "name": "玄铁重剑", "desc": "阔背沉锋，大巧不工势如崩岳"},
        {"id": "wanren", "name": "流云弯刃", "desc": "弧刃掠影，疾风连斩飘逸无双"},
        {"id": "longyuan", "name": "龙渊古剑", "desc": "七星龙纹，古朴厚重自带龙威"},
        {"id": "taixu", "name": "太虚分影", "desc": "双锋镂空，剑气分影流转太虚"},
    ],
    "guard_styles": [
        {"id": "cloud", "name": "祥云纹格", "desc": "云卷云舒，守中带柔"},
        {"id": "lotus", "name": "青莲瓣格", "desc": "青莲吐萼，剑心澄明"},
        {"id": "bagua", "name": "太极八卦", "desc": "阴阳流转，镇邪聚灵"},
        {"id": "wing", "name": "玄鹤展翼", "desc": "双翼凌风，轻灵迅捷"},
        {"id": "ring", "name": "古铜环格", "desc": "古朴环格，厚重稳固"},
    ],
    "pommel_styles": [
        {"id": "tassel", "name": "朱墨长穗", "desc": "长穗随风，写意剑客风骨"},
        {"id": "ring", "name": "太古剑环", "desc": "古环铿锵，御剑回旋更稳"},
        {"id": "jade", "name": "白玉剑首", "desc": "温润古玉，涵养剑灵神识"},
        {"id": "bead", "name": "玄铁重坠", "desc": "沉铁配重，劈斩收势如雷"},
    ],
    "ink_finishes": [
        {"id": "songyan", "name": "松烟古墨", "color": "#232320", "accent": "#7c786e", "desc": "千年松烟墨色，沉稳内敛"},
        {"id": "qingcui", "name": "竹青冷霜", "color": "#255d4f", "accent": "#6aa895", "desc": "山海竹青淬寒，澄澈如霜"},
        {"id": "zhusha", "name": "朱砂赤焰", "color": "#9e3026", "accent": "#d97a66", "desc": "朱砂赤金淬火，杀伐炽烈"},
        {"id": "gilt", "name": "鎏金玄铁", "color": "#8a611c", "accent": "#d4af5a", "desc": "玄铁错金纹路，古韵尊贵"},
        {"id": "xuanbing", "name": "玄冰寒玉", "color": "#2f5b82", "accent": "#7ab3d4", "desc": "寒渊玄冰凝玉，清冷孤绝"},
    ],
}
CUSTOM_SWORD_BLADE_IDS = frozenset(x["id"] for x in CUSTOM_SWORD_CATALOG["blade_styles"])
CUSTOM_SWORD_GUARD_IDS = frozenset(x["id"] for x in CUSTOM_SWORD_CATALOG["guard_styles"])
CUSTOM_SWORD_POMMEL_IDS = frozenset(x["id"] for x in CUSTOM_SWORD_CATALOG["pommel_styles"])
CUSTOM_SWORD_FINISH_IDS = frozenset(x["id"] for x in CUSTOM_SWORD_CATALOG["ink_finishes"])

# STAGE_TASKS loaded from server/balance_config.py (chronological, deadlock-free)

LOOT_TABLE = [
    ("武器", ["青竹剑", "青霜古剑", "玄铁灵剑", "赤霄宝剑", "太虚仙剑"]),
    ("道袍", ["素麻道袍", "云纹道袍", "青莲法衣", "玄霄仙袍", "鸿蒙道衣"]),
    ("剑冠", ["青布剑冠", "竹纹道冠", "青莲玉冠", "紫霄星冠", "鸿蒙道冠"]),
    ("玉佩", ["静心玉佩", "聚灵古佩", "青莲剑佩", "赤霄仙佩", "混沌道佩"]),
    ("护腕", ["青玉护腕", "玄铁剑腕", "灵犀护腕", "太虚玉镯", "紫霄神腕"]),
    ("玉戒", ["灵纹玉戒", "青霜剑戒", "赤炎宝戒", "太虚道戒", "鸿蒙剑戒"]),
    ("腰带", ["素麻剑带", "青霜玉带", "灵犀锦带", "赤霄金带", "太虚仙带"]),
    ("剑履", ["草鞋剑履", "青云行履", "踏雪灵履", "御风仙履", "鸿蒙神履"]),
]

AFFIX_POOL = [
    ("暴击", "%", 2, 6),
    ("破甲", "", 4, 18),
    ("剑意", "%", 3, 9),
    ("气血", "", 35, 160),
    ("吸血", "%", 1, 4),
    ("修为", "%", 3, 10),
]

# Unified 6-tier Xianxia equipment quality names (100% aligned with xx_catalog & Furnace: 凡/灵/珍/宝/仙/天地级)
XIANXIA_TIER_NAMES = ["凡品", "灵品", "珍品", "宝品", "仙品", "天地级"]
TIER_NAMES = list(XIANXIA_TIER_NAMES)
XIANXIA_TIER_INDEX = {nm: i for i, nm in enumerate(XIANXIA_TIER_NAMES)}
QUALITY_TO_TIER_IDX = {
    "inferior": 0, "common": 0,
    "uncommon": 1,
    "rare": 2,
    "epic": 3,
    "legendary": 4,
    "heavenly": 5,
}
TIER_IDX_TO_QUALITY = ("common", "uncommon", "rare", "epic", "legendary", "heavenly")
LEGACY_TIER_TO_XIANXIA = {
    "普通": 0, "劣品": 0, "凡品": 0,
    "精良": 1, "良品": 1, "灵品": 1,
    "稀有": 2, "玄品": 2, "珍品": 2,
    "绝世": 3, "地品": 3, "宝品": 3,
    "传说": 4, "天品": 4, "仙品": 4,
    "神品": 5, "天地级": 5,
}
SECONDARY_AFFIX_SPECS = {
    "crit_rate": {"label": "暴击率", "min": 1.0, "max": 8.0,  "tone": "red"},
    "crit_dmg":  {"label": "爆伤",   "min": 5.0, "max": 28.0, "tone": "red"},
    "atk_speed": {"label": "攻速",   "min": 2.0, "max": 12.0, "tone": "jade"},
    "lifesteal": {"label": "吸血",   "min": 0.8, "max": 5.0,  "tone": "jade"},
    "exp_bonus": {"label": "悟道修为", "min": 1.5, "max": 10.0, "tone": "jade"},
}
SECONDARY_AFFIX_ORDER = ("crit_rate", "crit_dmg", "atk_speed", "lifesteal", "exp_bonus")
SLOT_AFFIX_PRIORITY = {
    "武器": ("crit_rate", "crit_dmg", "atk_speed", "lifesteal", "exp_bonus"),
    "玉戒": ("crit_dmg", "crit_rate", "lifesteal", "atk_speed", "exp_bonus"),
    "护腕": ("atk_speed", "crit_rate", "lifesteal", "crit_dmg", "exp_bonus"),
    "玉佩": ("exp_bonus", "crit_rate", "lifesteal", "crit_dmg", "atk_speed"),
    "项链": ("exp_bonus", "crit_rate", "lifesteal", "crit_dmg", "atk_speed"),
    "道袍": ("lifesteal", "exp_bonus", "crit_dmg", "atk_speed", "crit_rate"),
    "剑冠": ("crit_rate", "exp_bonus", "crit_dmg", "atk_speed", "lifesteal"),
    "腰带": ("lifesteal", "atk_speed", "exp_bonus", "crit_rate", "crit_dmg"),
    "剑履": ("atk_speed", "exp_bonus", "crit_rate", "lifesteal", "crit_dmg"),
}
COOP_AI_PEERS = [
    {
        "id": "npc_qinglian",
        "name": "青莲剑子",
        "realm_offset": 0,
        "sword_shape": "lotus",
        "color": "#2b6b5c",
        "orbit_r": 7.5,
        "speed": 0.42,
        "phase": 0.4,
        "role": "aoe",
        "role_label": "群剑",
        "skill_name": "青莲剑雨",
        "learned_formations": ["liangyi", "sancai"],
    },
    {
        "id": "npc_chixiao",
        "name": "赤霄散人",
        "realm_offset": 1,
        "sword_shape": "heavy",
        "color": "#a93629",
        "orbit_r": 9.2,
        "speed": 0.36,
        "phase": 2.0,
        "role": "burst",
        "role_label": "爆发",
        "skill_name": "赤霄烈斩",
        "learned_formations": ["liangyi", "sancai"],
    },
    {
        "id": "npc_taixu",
        "name": "太虚道姑",
        "realm_offset": 1,
        "sword_shape": "bagua",
        "color": "#2f5b82",
        "orbit_r": 10.6,
        "speed": 0.31,
        "phase": 3.7,
        "role": "healer",
        "role_label": "治疗",
        "skill_name": "青莲回春",
        "learned_formations": ["liangyi", "sancai", "sixiang", "wuxing"],
    },
    {
        "id": "npc_xuanmo",
        "name": "玄墨剑客",
        "realm_offset": 0,
        "sword_shape": "thunder",
        "color": "#6b3b94",
        "orbit_r": 8.4,
        "speed": 0.48,
        "phase": 5.1,
        "role": "tank",
        "role_label": "护盾",
        "skill_name": "玄墨护盾",
        "learned_formations": ["liangyi", "sancai", "sixiang"],
    },
]


def _fmt_affix_pct(val: float) -> str:
    if abs(val - round(val)) < 1e-6:
        return f"+{int(round(val))}%"
    return f"+{val:.1f}%"


def _ensure_item_affixes(item: dict, fallback_stage: int = 0) -> dict:
    """Ensure both new drops and legacy save items have deterministic structured affixes, affix_list, gear_tier & regional set."""
    if not isinstance(item, dict):
        return item

    # Determine canonical tier index (0..5: 凡品/灵品/珍品/宝品/仙品/天地级), prioritizing canonical `quality`
    raw_qual = str(item.get("quality") or "").strip().lower()
    if raw_qual in QUALITY_TO_TIER_IDX:
        tier_idx = QUALITY_TO_TIER_IDX[raw_qual]
    else:
        raw_tier = item.get("tier")
        if isinstance(raw_tier, str) and raw_tier in LEGACY_TIER_TO_XIANXIA:
            tier_idx = LEGACY_TIER_TO_XIANXIA[raw_tier]
        else:
            raw_name = str(item.get("aff_tier_name") or "")
            if raw_name in LEGACY_TIER_TO_XIANXIA and "aff_tier" not in item:
                tier_idx = LEGACY_TIER_TO_XIANXIA[raw_name]
            else:
                tier_idx = max(0, min(5, int(item.get("aff_tier", 0))))

    # Self-heal legacy 5-affix dropped 天品(aff_tier=4) gears accidentally mapped to 宝品(3) during sw194
    if tier_idx == 3 and not item.get("crafted") and not item.get("heavenly_locked"):
        _ex_list = item.get("affix_list") or []
        _sec_n = sum(1 for a in _ex_list if isinstance(a, dict) and a.get("key") not in ("atk", "def", "hp", "dc", "ac", "appraise"))
        if _sec_n >= 5:
            tier_idx = 4
            raw_qual = "legendary"

    tier_label = XIANXIA_TIER_NAMES[tier_idx]
    item["quality"] = raw_qual if raw_qual in QUALITY_TO_TIER_IDX else TIER_IDX_TO_QUALITY[tier_idx]
    item["tier"] = tier_label
    item["aff_tier"] = tier_idx
    item["aff_tier_name"] = tier_label

    atk_val = max(0, int(item.get("atk", item.get("dc", 0))))
    hp_val = max(0, int(item.get("hp", 0)))
    def_val = max(0, int(item.get("def", item.get("ac", 0))))
    if def_val <= 0 and (atk_val > 0 or hp_val > 0):
        slot_tmp = str(item.get("slot") or "武器")
        role_tmp = SLOT_ROLE_MAP.get(slot_tmp, SLOT_ROLE_DEFAULT)["role"]
        def_val = max(1, int(round((hp_val * 0.14 + atk_val * 0.20) * (1.35 if role_tmp == "主防" else 0.70))))
    item["atk"] = atk_val
    item["dc"] = atk_val
    item["hp"] = hp_val
    item["def"] = def_val
    item["ac"] = def_val

    slot = str(item.get("slot") or "武器")
    role_spec = SLOT_ROLE_MAP.get(slot, SLOT_ROLE_DEFAULT)
    item["slot_role"] = str(item.get("slot_role") or role_spec["role"])

    # Hydrate 7-tier realm-bound gear_tier & regional set metadata for both new & legacy items
    raw_gt = item.get("gear_tier")
    gt_num: int | None = None
    if isinstance(raw_gt, int) and not isinstance(raw_gt, bool) and raw_gt in GEAR_TIERS:
        gt_num = raw_gt
    else:
        raw_set = str(item.get("set_id") or "")
        if raw_set in EQUIP_SETS:
            gt_num = int(EQUIP_SETS[raw_set]["gear_tier"])
        else:
            item_name_s = str(item.get("name") or "")
            if "青莲" in item_name_s:
                gt_num = 7
            elif "玄霜" in item_name_s:
                gt_num = 6
            elif "赤霄" in item_name_s or "赤炎" in item_name_s:
                gt_num = 5
            elif "太虚" in item_name_s:
                gt_num = 4
            elif "古冢" in item_name_s:
                gt_num = 3
            elif "寒潭" in item_name_s:
                gt_num = 2
            elif "青竹" in item_name_s or "素麻" in item_name_s or "青云" in item_name_s:
                gt_num = 1
            elif int(fallback_stage) > 0:
                gt_num = int(_gear_tier_for_stage(int(fallback_stage))["tier"])
            else:
                gt_num = (1, 1, 2, 3, 5, 7)[min(5, max(0, tier_idx))]
    gt = GEAR_TIERS[gt_num]
    set_id = str(item.get("set_id") or gt["set_id"])
    if set_id not in EQUIP_SETS:
        set_id = str(gt["set_id"])
    es = EQUIP_SETS[set_id]
    item["gear_tier"] = int(gt["tier"])
    item["gear_tier_code"] = str(gt["code"])
    item["gear_era_name"] = str(gt["era_name"])
    item["set_id"] = str(es["id"])
    item["set_name"] = str(es["name"])
    item["set_seal"] = str(es["seal"])
    item["set_color"] = str(es["color"])

    existing_aff = item.get("affixes")
    existing_list = item.get("affix_list")
    required_keys = ("atk", "hp", "crit_rate", "crit_dmg", "atk_speed", "lifesteal", "exp_bonus")
    if (
        isinstance(existing_aff, dict)
        and all(k in existing_aff for k in required_keys)
        and isinstance(existing_list, list)
        and len(existing_list) > 0
    ):
        existing_aff["atk"] = atk_val
        existing_aff["hp"] = hp_val
        return item

    item_id = str(item.get("id") or item.get("name") or "artifact")
    item_name = str(item.get("name") or "")
    seed = f"{item_id}|{slot}|{tier_idx}|{item_name}".encode("utf-8")
    digest = hashlib.sha256(seed).digest()

    # Roll 1..5 secondary affixes scaling cleanly with tier (凡品->1, 良品->2, 珍品->3, 宝品->4, 仙品/神品->5)
    sec_count = min(5, max(1, tier_idx + 1))
    prio = list(SLOT_AFFIX_PRIORITY.get(slot, SECONDARY_AFFIX_ORDER))
    # Keep first preferred slot affix for identity, deterministically order the remaining
    first_key = prio[0]
    rest_keys = prio[1:]
    rest_keys.sort(key=lambda k: digest[(SECONDARY_AFFIX_ORDER.index(k) * 3 + 1) % len(digest)])
    chosen_keys = [first_key] + rest_keys[: max(0, sec_count - 1)]

    affixes: dict[str, int | float] = {
        "atk": atk_val,
        "hp": hp_val,
        "crit_rate": 0.0,
        "crit_dmg": 0.0,
        "atk_speed": 0.0,
        "lifesteal": 0.0,
        "exp_bonus": 0.0,
    }
    affix_w = float(role_spec.get("affix_w", 1.0))
    frac_lo = tier_idx / 6.0
    frac_hi = (tier_idx + 1) / 6.0
    for idx, k in enumerate(chosen_keys):
        spec = SECONDARY_AFFIX_SPECS[k]
        u = digest[(idx * 5 + 7) % len(digest)] / 255.0
        frac = frac_lo + u * (frac_hi - frac_lo)
        val = round((spec["min"] + frac * (spec["max"] - spec["min"])) * affix_w, 1)
        val = max(spec["min"], min(spec["max"], val))
        affixes[k] = val

    affix_list: list[dict] = []
    if atk_val > 0:
        affix_list.append({"key": "atk", "label": "攻击", "value": f"+{atk_val:,}", "tone": "gold"})
    if def_val > 0:
        affix_list.append({"key": "def", "label": "防御", "value": f"+{def_val:,}", "tone": "blue"})
    if hp_val > 0:
        affix_list.append({"key": "hp", "label": "气血", "value": f"+{hp_val:,}", "tone": "jade"})
    for k in SECONDARY_AFFIX_ORDER:
        val = float(affixes[k])
        if val > 0.0:
            spec = SECONDARY_AFFIX_SPECS[k]
            affix_list.append({
                "key": k,
                "label": spec["label"],
                "value": _fmt_affix_pct(val),
                "tone": spec["tone"],
            })

    item["affixes"] = affixes
    item["affix_list"] = affix_list
    parts = [f"{a['label']}{a['value']}" for a in affix_list if a["key"] not in ("atk", "hp", "def")]
    item["aff_summary"] = " · ".join(parts) if parts else f"基础灵器 +{atk_val}"
    return item
SPIRIT_TIERS = [
    {"tier": 1, "id": "embryo", "name": "蒙尘剑胚", "need_spirit": 0},
    {"tier": 2, "id": "lotus", "name": "青莲剑灵", "need_spirit": 180},
    {"tier": 3, "id": "crimson", "name": "赤霄剑魂", "need_spirit": 650},
    {"tier": 4, "id": "void", "name": "太虚剑仙", "need_spirit": 1800},
    {"tier": 5, "id": "primordial", "name": "鸿蒙剑祖", "need_spirit": 5000},
]

SPIRIT_GIFTS = {
    "lotus_dew": {
        "id": "lotus_dew",
        "name": "青莲灵露",
        "desc": "+18好感 · +50剑灵",
        "cost_type": "gold",
        "cost": 120,
        "aff": 18,
        "spirit": 50,
        "sense": 0,
        "quote": "清露润剑心，主人对我真好！",
    },
    "crimson_fruit": {
        "id": "crimson_fruit",
        "name": "千年朱果",
        "desc": "+35好感 · +110剑灵",
        "cost_type": "gold",
        "cost": 260,
        "aff": 35,
        "spirit": 110,
        "sense": 0,
        "quote": "好暖的灵力！剑意都在沸腾呢！",
    },
    "sword_tea": {
        "id": "sword_tea",
        "name": "剑冢寒茶",
        "desc": "+25好感 · +80剑灵 · +25灵识",
        "cost_type": "gold",
        "cost": 180,
        "aff": 25,
        "spirit": 80,
        "sense": 25,
        "quote": "茶香澄澈，古剑冢的记忆似乎清晰了些…",
    },
    "star_jade": {
        "id": "star_jade",
        "name": "太虚星玉",
        "desc": "+65好感 · +200剑灵",
        "cost_type": "gold",
        "cost": 680,
        "aff": 65,
        "spirit": 200,
        "sense": 30,
        "quote": "星辉流转！我愿永生随主人斩尽天地妖邪！",
    },
}

SPIRIT_STORIES = [
    {
        "id": "ch_1",
        "need_aff": 0,
        "title": "第一章 · 剑冢初鸣",
        "text": "千年前一场仙魔大战崩碎了九霄剑阵，这柄无名古剑坠入青竹山深处的残碑之下。直到主人以凡胎之躯强行拔剑，沉眠的剑胚才第一次听见了心跳。",
        "reward": {"gold": 380, "spirit": 60, "xianyu": 5},
        "reward_text": "灵金+380 · 剑灵+60 · 仙玉+5",
    },
    {
        "id": "ch_2",
        "need_aff": 40,
        "title": "第二章 · 断碑旧主",
        "text": "残碑上未刻完的半句铭文，其实是上一任剑主留下的遗愿——『莫令此剑再孤独于荒冢』。如今剑锋重燃，旧主若在天有灵，也当含笑。",
        "reward": {"gold": 680, "spirit": 120, "xianyu": 8},
        "reward_text": "灵金+680 · 剑灵+120 · 仙玉+8",
    },
    {
        "id": "ch_3",
        "need_aff": 120,
        "title": "第三章 · 青莲之约",
        "text": "剑灵曾在梦中见过一片无边青莲海。她低声问你：『若有一日我们登临化神绝巅，主人可愿带我回青莲海看一场不落的水墨雪？』",
        "reward": {"gold": 1150, "spirit": 200, "xianyu": 12},
        "reward_text": "灵金+1150 · 剑灵+200 · 仙玉+12",
    },
    {
        "id": "ch_4",
        "need_aff": 260,
        "title": "第四章 · 剑墟星陨",
        "text": "原来剑冢五重妖王并非山野精怪，而是镇守古剑墟封印的远古妖煞。每一次斩妖封碑，都是在帮剑灵找回散落山海的星辰碎片。",
        "reward": {"gold": 1950, "spirit": 320, "xianyu": 18},
        "reward_text": "灵金+1950 · 剑灵+320 · 仙玉+18",
    },
    {
        "id": "ch_5",
        "need_aff": 480,
        "title": "第五章 · 一剑开天",
        "text": "人剑合一，万古同辉。剑灵微笑着将掌心贴上你的剑脊：『从此山河为纸，剑气为墨，无论前路是九霄天劫还是太古妖帝，我都与主人共赴！』",
        "reward": {"gold": 3600, "spirit": 520, "xianyu": 30},
        "reward_text": "灵金+3600 · 剑灵+520 · 仙玉+30",
    },
]

SPIRIT_ACTIVE_SKILLS = {
    "embryo": {
        "name": "古胚震岳",
        "mult": 2.2,
        "freeze_sec": 0.0,
        "desc": "古剑胚迸发厚重剑威，震退妖潮并造成 2.2x 伤害",
    },
    "lotus": {
        "name": "青莲净世",
        "mult": 2.8,
        "freeze_sec": 1.5,
        "desc": "绽放青莲剑海造成 2.8x 伤害，为全队刷新护盾回灵",
    },
    "crimson": {
        "name": "赤霄焚天雨",
        "mult": 3.6,
        "freeze_sec": 0.0,
        "desc": "焚天赤焰剑雨倾泻全场，对妖潮与妖王造成 3.6x 烈焰爆发",
    },
    "void": {
        "name": "太虚停时界",
        "mult": 4.2,
        "freeze_sec": 4.5,
        "desc": "冻结全场妖潮 4.5 秒并斩出 4.2x 太虚空间裂刃",
    },
    "primordial": {
        "name": "鸿蒙开天剑",
        "mult": 5.2,
        "freeze_sec": 2.5,
        "desc": "一剑斩裂宣纸苍穹，清屏妖潮并对妖王造成 5.2x 毁天巨伤",
    },
}

SPIRIT_SKILL_COOLDOWN = 10.0

ELIXIR_GOLD_COST = 360

# SCHOOL_UNLOCK_STAGE (= 1, 炼气境) loaded from server/balance_config.py

DEFAULT_BODY_SCHOOL = {
    "id": "body_temper",
    "school_name": "凡胎淬剑诀",
    "name": "凡胎淬剑诀",
    "school_tag": "凡胎养锋 · 飞剑启蒙",
    "element_name": "无相·凡铁",
    "role": "炼体",
    "archetype": "body",
    "archetype_name": "炼体",
    "color": "#3a3733",
    "vfx_style": "ink_steel",
    "sword_shape": "classic",
    "sword_title": "古剑胚",
    "desc": "炼体境根基剑诀：以凡躯淬炼本命剑胚，晋入炼气境后即可正式择定六大飞剑道统功法。",
    "atk_pct": 0,
    "hp_pct": 0,
    "team_dmg_pct": 0,
    "team_dr_pct": 0,
    "team_heal_pct": 0,
    "team_ctrl": False,
    "skill_name": "古胚震岳",
    "skills": {
        "basic": {
            "id": "body_basic",
            "name": "淬锋剑斩",
            "tag": "基础",
            "effect": "steady",
            "mult": 1.0,
            "desc": "凝力挥剑直斩妖邪，稳步积蓄剑意",
        },
        "skill": {
            "id": "body_skill",
            "name": "古胚震岳",
            "tag": "震退",
            "effect": "knockback",
            "mult": 2.4,
            "cd_sec": 10.0,
            "freeze_sec": 0.5,
            "shield_pct": 0.0,
            "heal_pct": 0.0,
            "armor_break_pct": 0.0,
            "cleared": 4,
            "desc": "剑胚震荡山岳气机，震退周围妖潮造成 2.4x 伤害",
        },
        "ult": {
            "id": "body_ult",
            "name": "万剑归宗",
            "tag": "剑雨",
            "effect": "rain",
            "mult": 4.8,
            "freeze_sec": 0.0,
            "shield_pct": 0.0,
            "heal_pct": 0.0,
            "cleared": 7,
            "desc": "聚满剑意唤出古剑虚影齐落，重创妖邪",
        },
    },
}

CLASS_SPECS = {
    "war_dps": {
        "id": "war_dps", "archetype": "warrior", "archetype_name": "剑战",
        "role": "输出", "name": "破军重剑", "school_name": "破军重剑流",
        "school_tag": "重锋破甲 · 斩杀爆发", "vfx_style": "heavy_crimson",
        "sword_shape": "heavy", "sword_title": "巨阙重锋", "color": "#a93629",
        "desc": "玄铁巨剑重劈破甲，暴击伤害飙升，斩杀妖王核心输出。",
        "atk_pct": 22, "hp_pct": 10, "team_dmg_pct": 8, "team_dr_pct": 0, "team_heal_pct": 0, "team_ctrl": False,
        "skill_name": "裂地重斩",
        "skills": {
            "basic": {
                "id": "war_dps_basic",
                "name": "裂岳重劈",
                "tag": "破甲",
                "effect": "armor_break",
                "mult": 1.18,
                "desc": "玄铁巨锋沉劈破甲，对妖王与精英额外 +18% 压血",
            },
            "skill": {
                "id": "war_dps_skill",
                "name": "裂地重斩",
                "tag": "破甲爆发",
                "effect": "armor_break",
                "mult": 3.6,
                "cd_sec": 10.0,
                "freeze_sec": 0.0,
                "armor_break_pct": 35,
                "shield_pct": 0.0,
                "heal_pct": 0.0,
                "cleared": 5,
                "desc": "巨剑劈地裂石，造成 3.6x 高额爆发，对妖王/护盾额外 +35% 破甲伤害",
            },
            "ult": {
                "id": "war_dps_ult",
                "name": "破军陨星剑",
                "tag": "陨星斩杀",
                "effect": "execute",
                "mult": 6.4,
                "freeze_sec": 0.8,
                "shield_pct": 0.0,
                "heal_pct": 0.0,
                "cleared": 7,
                "desc": "唤数柄玄铁巨阙如陨星砸落，6.4x 毁灭斩杀，低血妖王再增 30% 暴伤",
            },
        },
    },
    "war_tank": {
        "id": "war_tank", "archetype": "warrior", "archetype_name": "剑战",
        "role": "坦克", "name": "玄盾镇岳", "school_name": "玄盾镇岳流",
        "school_tag": "金身护盾 · 稳阵御敌", "vfx_style": "shield_gold",
        "sword_shape": "shield", "sword_title": "镇岳盾剑", "color": "#8a5a18",
        "desc": "双翼巨盾护剑顶住妖潮妖王，全队承伤 -30% 并稳固阵线。",
        "atk_pct": 6, "hp_pct": 38, "team_dmg_pct": 5, "team_dr_pct": 30, "team_heal_pct": 0, "team_ctrl": False,
        "skill_name": "玄盾金钟",
        "skills": {
            "basic": {
                "id": "war_tank_basic",
                "name": "镇岳盾击",
                "tag": "固盾",
                "effect": "guard_shield",
                "mult": 0.96,
                "desc": "剑盾合击稳守阵脚，每次出剑回复 3% 气血护体",
            },
            "skill": {
                "id": "war_tank_skill",
                "name": "玄盾金钟",
                "tag": "护盾减伤",
                "effect": "shield_dome",
                "mult": 2.5,
                "cd_sec": 10.0,
                "freeze_sec": 1.2,
                "shield_pct": 30,
                "heal_pct": 12,
                "armor_break_pct": 0,
                "cleared": 5,
                "desc": "祭出金墨八卦玄盾，立刻回复 12% 气血并加持 30% 护盾震退妖群",
            },
            "ult": {
                "id": "war_tank_ult",
                "name": "镇岳剑壁",
                "tag": "剑壁回春",
                "effect": "fortress_wall",
                "mult": 4.8,
                "freeze_sec": 1.5,
                "shield_pct": 45,
                "heal_pct": 25,
                "cleared": 8,
                "desc": "八方重剑环身化壁震碎妖潮，同时大额回复 25% 气血并固守金钟",
            },
        },
    },
    "mage_dps": {
        "id": "mage_dps", "archetype": "mage", "archetype_name": "剑法",
        "role": "输出", "name": "天雷御剑", "school_name": "紫霄天雷流",
        "school_tag": "连锁雷弧 · 极速清屏", "vfx_style": "thunder_violet",
        "sword_shape": "thunder", "sword_title": "紫霄灵剑", "color": "#6b3b94",
        "desc": "双刃雷纹浮空法剑，紫电连锁弹射妖群，割草清屏之王。",
        "atk_pct": 20, "hp_pct": 6, "team_dmg_pct": 10, "team_dr_pct": 0, "team_heal_pct": 0, "team_ctrl": False,
        "skill_name": "紫霄雷链",
        "skills": {
            "basic": {
                "id": "mage_dps_basic",
                "name": "奔雷剑弧",
                "tag": "弹射",
                "effect": "chain_lightning",
                "mult": 1.12,
                "desc": "疾速紫电剑气弹射妖群，额外多积 2 点剑意",
            },
            "skill": {
                "id": "mage_dps_skill",
                "name": "紫霄雷链",
                "tag": "连锁清场",
                "effect": "chain_bolt",
                "mult": 3.3,
                "cd_sec": 9.0,
                "freeze_sec": 0.6,
                "shield_pct": 0.0,
                "heal_pct": 0.0,
                "armor_break_pct": 0,
                "cleared": 8,
                "desc": "九霄紫雷于妖群间连续弹射，瞬间清扫 8 只妖邪并疾速蓄意 +18%",
            },
            "ult": {
                "id": "mage_dps_ult",
                "name": "九霄天雷阵",
                "tag": "全屏雷劫",
                "effect": "thunder_storm",
                "mult": 5.8,
                "freeze_sec": 1.5,
                "shield_pct": 0.0,
                "heal_pct": 0.0,
                "cleared": 12,
                "desc": "万道紫电灵剑自雷云倾泻，超大范围麻痹清屏 12 只妖物",
            },
        },
    },
    "mage_ctrl": {
        "id": "mage_ctrl", "archetype": "mage", "archetype_name": "剑法",
        "role": "增益控制", "name": "太虚阵剑", "school_name": "太虚星阵流",
        "school_tag": "停时定身 · 控杀一体", "vfx_style": "star_indigo",
        "sword_shape": "bagua", "sword_title": "八卦星剑", "color": "#2f5b82",
        "desc": "镂空星纹古剑展开太虚八卦阵，定身冻结妖潮，全队攻伤 +20%。",
        "atk_pct": 10, "hp_pct": 12, "team_dmg_pct": 20, "team_dr_pct": 8, "team_heal_pct": 0, "team_ctrl": True,
        "skill_name": "太虚定身阵",
        "skills": {
            "basic": {
                "id": "mage_ctrl_basic",
                "name": "星轨穿刺",
                "tag": "穿透缓速",
                "effect": "star_pierce",
                "mult": 1.06,
                "desc": "穿透直线的星辰剑芒，额外提高 10% 暴击率并迟缓妖物",
            },
            "skill": {
                "id": "mage_ctrl_skill",
                "name": "太虚定身阵",
                "tag": "定身控场",
                "effect": "time_freeze",
                "mult": 3.0,
                "cd_sec": 10.0,
                "freeze_sec": 4.0,
                "shield_pct": 0.0,
                "heal_pct": 0.0,
                "armor_break_pct": 18,
                "cleared": 6,
                "desc": "展开星辰八卦阵冻结妖潮 4 秒并施加破防印记，造成 3.0x 伤害",
            },
            "ult": {
                "id": "mage_ctrl_ult",
                "name": "斗转星移剑",
                "tag": "星阵会心",
                "effect": "star_converge",
                "mult": 5.6,
                "freeze_sec": 3.5,
                "shield_pct": 0.0,
                "heal_pct": 0.0,
                "cleared": 9,
                "desc": "星辰剑阵锁定全场停时 3.5 秒并齐射穿心，必触发会心暴击",
            },
        },
    },
    "priest_dps": {
        "id": "priest_dps", "archetype": "priest", "archetype_name": "剑牧",
        "role": "输出", "name": "诛邪符剑", "school_name": "赤霄诛邪流",
        "school_tag": "朱砂业火 · 灼烧破魔", "vfx_style": "talisman_flame",
        "sword_shape": "talisman", "sword_title": "朱砂道符剑", "color": "#c04028",
        "desc": "桃木玉脊悬朱砂镇魔符，灼烧妖邪并挂破魔易伤，全队伤 +18%。",
        "atk_pct": 16, "hp_pct": 14, "team_dmg_pct": 18, "team_dr_pct": 0, "team_heal_pct": 6, "team_ctrl": False,
        "skill_name": "镇魔破甲符",
        "skills": {
            "basic": {
                "id": "priest_dps_basic",
                "name": "焚邪符剑",
                "tag": "灼烧",
                "effect": "burn_talisman",
                "mult": 1.15,
                "desc": "朱砂镇魔符火附刃，附加持续业火灼烧与破魔易伤",
            },
            "skill": {
                "id": "priest_dps_skill",
                "name": "镇魔破甲符",
                "tag": "引爆破魔",
                "effect": "talisman_detonate",
                "mult": 3.5,
                "cd_sec": 10.0,
                "freeze_sec": 0.5,
                "shield_pct": 0.0,
                "heal_pct": 5,
                "armor_break_pct": 28,
                "cleared": 6,
                "desc": "祭出巨大朱砂镇魔符引爆业火，造成 3.5x 破魔爆发并略回气血",
            },
            "ult": {
                "id": "priest_dps_ult",
                "name": "赤霄焚天剑雨",
                "tag": "业火真伤",
                "effect": "flame_rain",
                "mult": 6.0,
                "freeze_sec": 0.8,
                "shield_pct": 0.0,
                "heal_pct": 8,
                "cleared": 10,
                "desc": "烈焰符剑如赤雨倾天，6.0x 焚天业火横扫妖潮与妖王",
            },
        },
    },
    "priest_heal": {
        "id": "priest_heal", "archetype": "priest", "archetype_name": "剑牧",
        "role": "增益治疗", "name": "青莲济世", "school_name": "青莲济世流",
        "school_tag": "灵泉回春 · 剑莲续航", "vfx_style": "lotus_jade",
        "sword_shape": "lotus", "sword_title": "青莲玉剑", "color": "#2b6b5c",
        "desc": "白玉莲瓣玉剑洒下青莲灵泉，群疗护盾不断，全队暴击与生存大增。",
        "atk_pct": 8, "hp_pct": 24, "team_dmg_pct": 12, "team_dr_pct": 15, "team_heal_pct": 28, "team_ctrl": False,
        "skill_name": "青莲灵泉",
        "skills": {
            "basic": {
                "id": "priest_heal_basic",
                "name": "青莲剑波",
                "tag": "吸血",
                "effect": "lifesteal",
                "mult": 1.02,
                "desc": "温润青莲剑气斩妖，每次命中吸取 4% 气血润泽自身",
            },
            "skill": {
                "id": "priest_heal_skill",
                "name": "青莲灵泉",
                "tag": "大额回春",
                "effect": "lotus_heal",
                "mult": 2.7,
                "cd_sec": 9.5,
                "freeze_sec": 1.5,
                "shield_pct": 15,
                "heal_pct": 32,
                "armor_break_pct": 0,
                "cleared": 5,
                "desc": "绽放青莲灵泉大阵，瞬间回复 32% 气血、赋予 15% 护盾并清扫妖潮",
            },
            "ult": {
                "id": "priest_heal_ult",
                "name": "净世青莲剑海",
                "tag": "莲海续航",
                "effect": "lotus_sea",
                "mult": 5.0,
                "freeze_sec": 2.0,
                "shield_pct": 25,
                "heal_pct": 45,
                "cleared": 9,
                "desc": "漫天青莲花瓣与玉剑扫荡妖邪，同时回复 45% 气血并护体净厄",
            },
        },
    },
}

ALLY_ROSTER = [
    {"id": "ally_tank", "name": "铁岳剑尊", "spec_id": "war_tank", "bio": "玄盾护阵，寸步不退的老牌盾剑客", "learned_formations": ["liangyi", "sancai", "sixiang"]},
    {"id": "ally_wdps", "name": "断浪剑豪", "spec_id": "war_dps", "bio": "一剑破山河的重剑狂客", "learned_formations": ["liangyi", "sancai", "wuxing"]},
    {"id": "ally_mdps", "name": "紫电仙子", "spec_id": "mage_dps", "bio": "引九霄雷链清扫妖潮的法剑天才", "learned_formations": ["liangyi", "sancai", "wuxing", "beidou"]},
    {"id": "ally_mctrl", "name": "玄机阵师", "spec_id": "mage_ctrl", "bio": "布太虚八卦阵定身控场、加持全队", "learned_formations": ["liangyi", "sancai", "sixiang", "wuxing", "beidou"]},
    {"id": "ally_pdps", "name": "赤符散人", "spec_id": "priest_dps", "bio": "贴镇魔破甲符专克精英与剑冢妖王", "learned_formations": ["liangyi", "sancai", "sixiang"]},
    {"id": "ally_pheal", "name": "素心剑姑", "spec_id": "priest_heal", "bio": "青莲灵泉润泽全队，稳守长线挂机", "learned_formations": ["liangyi", "sancai", "sixiang", "wuxing", "beidou"]},
]

ADVENTURE_REGEN_SEC = 3600.0
ADVENTURE_CHARGE_CAP = 6

ADVENTURE_POOL = [
    {
        "id": "adv_stele", "title": "古剑残碑", "tag": "剑意悟道",
        "desc": "青竹林深处立着一座劈痕纵横的古剑碑，碑文在宣纸晨雾中隐隐发光。",
        "choices": [
            {"label": "⚔️ 以杀证道（领悟剑意）", "hint": "大涨修为与剑灵", "effect": {"exp_mult": 2.4, "spirit": 120}},
            {"label": "☯️ 清心观碑（滋养灵识）", "hint": "灵识与灵金大增", "effect": {"sense": 55, "gold": 280, "spirit": 70}},
        ],
    },
    {
        "id": "adv_peddler", "title": "神秘剑贩的残剑盲盒", "tag": "鉴宝赌运",
        "desc": "路畔一名蓑衣老者摊开油布，上面摆着几截蒙尘残剑：『小友，120灵金挑一截，是废铁还是绝世法宝全凭造化！』",
        "choices": [
            {"label": "🎲 120金开残剑盲盒", "hint": "必出精良~绝世法宝!", "effect": {"gold_cost": 120, "loot_tier": 2, "spirit": 90}},
            {"label": "🙏 拱手作揖谢绝", "hint": "老者赞你心性稳健赠灵金", "effect": {"gold": 360}},
        ],
    },
    {
        "id": "adv_spring", "title": "竹海灵泉洗剑", "tag": "福地机缘",
        "desc": "一汪碧玉清泉从青石缝中涌出，泉面飘着点点金翠灵雾，本命剑发出渴望的轻鸣。",
        "choices": [
            {"label": "🗡️ 将本命剑浸入灵泉", "hint": "剑灵修为与灵识暴涨", "effect": {"spirit": 180, "sense": 45}},
            {"label": "🍵 掬一捧灵泉饮下", "hint": "修为与灵金丰厚增长", "effect": {"exp_mult": 2.8, "gold": 260}},
        ],
    },
    {
        "id": "adv_rogue", "title": "走火入魔的古剑修", "tag": "险中求宝",
        "desc": "荒坡上遇到一名双目赤红的散修挥剑乱斩，腰间悬着一只灵气四溢的储物剑囊。",
        "choices": [
            {"label": "⚔️ 拔剑切磋点醒对方", "hint": "获赠稀有以上法宝", "effect": {"loot_tier": 2, "exp_mult": 1.8}},
            {"label": "❀ 以青莲剑意安抚心神", "hint": "获大量灵识与灵金", "effect": {"sense": 60, "gold": 320, "spirit": 85}},
        ],
    },
    {
        "id": "adv_cliff", "title": "剑冢悬崖古藤", "tag": "灵药采摘",
        "desc": "绝壁古藤上结着一颗火红千年朱果，旁侧石叶上凝着三滴剔透青莲露。",
        "choices": [
            {"label": "🔥 凌空摘取千年朱果", "hint": "巨量修为与灵金", "effect": {"exp_mult": 3.0, "gold": 320}},
            {"label": "💧 稳妥采集青莲灵露", "hint": "剑灵暴涨且赠灵金", "effect": {"spirit": 165, "gold": 280}},
        ],
    },
    {
        "id": "adv_smith", "title": "醉酒老铁匠", "tag": "稀世神匠", "rare": True, "weight": 0.18,
        "desc": "古炉旁一位赤膊老匠正抱着酒葫芦酣睡，瞥见你的本命剑眼睛一亮：『好胚子！借老夫敲一锤？』",
        "choices": [
            {"label": "🔨 请老匠挥锤淬剑", "hint": "本命剑铸阶灵韵 +10% 进度", "effect": {"free_forge": 1, "spirit": 120}},
            {"label": "📜 虚心讨教淬火秘诀", "hint": "剑灵+170 · 灵金+280", "effect": {"spirit": 170, "gold": 280}},
        ],
    },
    {
        "id": "adv_pool", "title": "墨溪寒潭剑影", "tag": "水墨秘景",
        "desc": "寒潭水面竟倒映出九柄古剑凌空盘旋的奇景，隐隐暗合上古万剑归宗阵势。",
        "choices": [
            {"label": "🌊 潜入潭底取剑灵珠", "hint": "必得稀有法宝与剑灵", "effect": {"loot_tier": 2, "spirit": 110}},
            {"label": "🧘 岸边临摹剑影阵势", "hint": "大涨修为与运剑时长", "effect": {"exp_mult": 2.6, "wield_add": 35, "sense": 40}},
        ],
    },
    {
        "id": "adv_lair", "title": "山魈盗宝巢穴", "tag": "除妖夺宝",
        "desc": "循着妖气摸到一处隐秘石洞，几只赤爪山魈正围着一堆亮闪闪的灵金与玉佩打盹。",
        "choices": [
            {"label": "⚡ 一剑端窝尽收囊中", "hint": "巨额灵金 + 随机法宝", "effect": {"gold": 520, "loot_tier": 1}},
            {"label": "✨ 只取洞中聚灵玉髓", "hint": "仙玉 +2 · 剑灵 +120", "effect": {"xianyu": 2, "spirit": 120}},
        ],
    },
    {
        "id": "adv_array", "title": "残破剑阵遗址", "tag": "剑阵传承",
        "desc": "山巅巨石间残留着一座五人合击的古代剑阵，阵眼犹有余温流转。",
        "choices": [
            {"label": "🤝 携五人小队演练阵纹", "hint": "在队道友同步升层 + 修为!", "effect": {"party_boost": 1, "exp_mult": 2.2, "gold": 220}},
            {"label": "💥 强破阵眼夺取古宝", "hint": "必出绝世/稀有法宝!", "effect": {"loot_tier": 3, "gold": 240}},
        ],
    },
    {
        "id": "adv_alchemist", "title": "云游丹师赠丹", "tag": "仙丹结缘",
        "desc": "青衫丹师路过见你剑气澄澈，微笑递出两个玉瓶：『有缘相逢，择一瓶助你破境吧。』",
        "choices": [
            {"label": "💊 收下护体玉髓囊", "hint": "灵金 +420 · 仙玉 +2", "effect": {"gold": 420, "xianyu": 2, "spirit": 60}},
            {"label": "✨ 收下聚灵悟道丹", "hint": "丰厚修为 + 灵识大涨", "effect": {"exp_mult": 3.2, "sense": 50}},
        ],
    },
    {
        "id": "adv_crane", "title": "白鹤衔书", "tag": "天降仙缘",
        "desc": "一只墨羽白鹤盘旋落于肩头，喙中衔着一卷泛黄的《山海剑录》残页。",
        "choices": [
            {"label": "📖 拆阅上古剑录残页", "hint": "运剑时长+45s · 修为大涨", "effect": {"wield_add": 45, "exp_mult": 2.5, "spirit": 100}},
            {"label": "🌾 赠灵金答谢仙鹤", "hint": "白鹤回赠高阶灵宝!", "effect": {"loot_tier": 2, "gold": 240}},
        ],
    },
    {
        "id": "adv_echo", "title": "幽谷剑鸣共鸣", "tag": "剑心相印",
        "desc": "空山幽谷中忽闻万剑齐鸣，你手中的本命剑剧烈震颤，似在呼应千年前的旧友。",
        "choices": [
            {"label": "🗡️ 拔剑长啸回应剑鸣", "hint": "剑灵修为 +210", "effect": {"spirit": 210, "wield_add": 25}},
            {"label": "🔮 闭目静听温养灵识", "hint": "灵识 +70 · 灵金 +260", "effect": {"sense": 70, "gold": 260}},
        ],
    },
    {
        "id": "adv_bell", "title": "古刹残钟", "tag": "古迹寻幽",
        "desc": "半塌的青砖古刹里悬着一口青铜大钟，钟壁刻满密密麻麻的降魔剑咒。",
        "choices": [
            {"label": "🔔 以剑鞘撞钟三响", "hint": "震落大量灵金 +680", "effect": {"gold": 680}},
            {"label": "✍️ 拓印钟壁降魔剑咒", "hint": "丰厚修为与剑灵+130", "effect": {"exp_mult": 2.4, "spirit": 130}},
        ],
    },
    {
        "id": "adv_spar", "title": "同门剑阵切磋", "tag": "小队历练",
        "desc": "行至青云驿站，几名侠气剑修邀你的剑阵小队摆开战法牧阵势切磋三招。",
        "choices": [
            {"label": "🤝 五人剑阵迎战切磋", "hint": "全队道友齐升层 + 灵金+320", "effect": {"party_boost": 1, "gold": 320, "spirit": 110}},
            {"label": "⚔️ 孤身一剑独斗群雄", "hint": "剑道修为暴涨 + 运剑+35s", "effect": {"exp_mult": 2.8, "wield_add": 35}},
        ],
    },
    {
        "id": "adv_meteor", "title": "天外陨铁坠落", "tag": "稀世神材",
        "desc": "一道流火划破宣纸夜空坠入山谷，滚烫的星辰陨铁正散发着令人心悸的锋锐之气。",
        "choices": [
            {"label": "🔥 趁热将陨铁融入本命剑", "hint": "剑灵 +240 · 灵识 +50", "effect": {"spirit": 240, "sense": 50}},
            {"label": "💰 收入剑匣转售仙坊", "hint": "直接暴富 灵金 +920 · 仙玉 +2", "effect": {"gold": 920, "xianyu": 2}},
        ],
    },
]

ENDLESS_TRIAL_SEC = 30.0
MAX_OFFLINE_BONUS_PCT = 78

_AFFIX_RE = re.compile(r"(暴击|破甲|剑意|气血|吸血|修为)\+(\d+)%?")
_RUNE_DMG_RE = re.compile(r"挥剑伤害\s*\+(\d+)%")
_RUNE_CRIT_RE = re.compile(r"暴击几率\s*\+(\d+)%")
_RUNE_SPD_RE = re.compile(r"御剑攻速\s*\+(\d+)%")
_RUNE_EXP_RE = re.compile(r"斩妖修为\s*\+(\d+)%")


def _calc_forge_cost(forge_lv: int) -> int:
    return _BC.calc_forge_cost(forge_lv)


def _calc_forge_rewards(realm_stage: int) -> dict:
    return _BC.calc_forge_rewards(realm_stage)


def _calc_feed_cost(realm_stage: int, tier: int) -> int:
    return _BC.calc_feed_cost(realm_stage, tier)


def _calc_feed_spirit(realm_stage: int, tier: int) -> int:
    return _BC.calc_feed_spirit(realm_stage, tier)


CODEX_MILESTONES = [
    {"id": "cx_5",  "need": 5,  "reward": {"gold": 240,  "spirit": 80,  "xianyu": 5},  "reward_text": "灵金+240 · 剑魂+80 · 仙玉+5"},
    {"id": "cx_12", "need": 12, "reward": {"gold": 680,  "spirit": 180, "xianyu": 10}, "reward_text": "灵金+680 · 剑魂+180 · 仙玉+10"},
    {"id": "cx_20", "need": 20, "reward": {"gold": 1500, "spirit": 360, "xianyu": 18}, "reward_text": "灵金+1500 · 剑魂+360 · 仙玉+18"},
    {"id": "cx_30", "need": 30, "reward": {"gold": 3200, "spirit": 700, "xianyu": 30}, "reward_text": "灵金+3200 · 剑魂+700 · 仙玉+30"},
]

DONGFU_MAX_SOULS = 4
DONGFU_MAX_SLOTS = 6
DONGFU_MAX_PLOTS = 9
DONGFU_MAX_ARRAY_LV = 15
DONGFU_MAX_FARM_LV = 12
DONGFU_MAX_ALCH_LV = 12
DONGFU_SCOUT_COOLDOWN = 15.0
DONGFU_MAX_TICK_SEC = 24.0 * 3600.0

DONGFU_SOUL_NAMES = ["青霜分魂", "赤霄分魂", "太虚分魂", "鸿蒙分魂"]
# Unified: souls directly accelerate the 4 dongfu_life queues!
DONGFU_SOUL_ROLES = {
    "herbs": "仙田",
    "alchemy": "炼丹",
    "craft": "工坊",
    "scripture": "藏经",
    "farm": "仙田",
    "array": "藏经",
}
DONGFU_SOUL_ROLE_CANON = {
    "herbs": "herbs",
    "farm": "herbs",
    "alchemy": "alchemy",
    "craft": "craft",
    "scripture": "scripture",
    "array": "scripture",
}

DONGFU_HERB_CATALOG = [
    {"id": "qingling", "name": "青灵草",   "req_farm_lv": 1, "yield_mult": 1.00, "grow_sec": 35, "bonus_tag": "基础灵草", "tone": "jade"},
    {"id": "zhusha",   "name": "朱砂灵果", "req_farm_lv": 1, "yield_mult": 1.20, "grow_sec": 45, "bonus_tag": "+灵金",    "tone": "red"},
    {"id": "lingzhi",  "name": "紫霄灵芝", "req_farm_lv": 2, "yield_mult": 1.38, "grow_sec": 55, "bonus_tag": "+修为",    "tone": "blue"},
    {"id": "binglian", "name": "玄冰玉莲", "req_farm_lv": 3, "yield_mult": 1.55, "grow_sec": 65, "bonus_tag": "+剑灵",    "tone": "blue"},
    {"id": "jianlan",  "name": "九叶剑兰", "req_farm_lv": 4, "yield_mult": 1.75, "grow_sec": 50, "bonus_tag": "速生丰产", "tone": "jade"},
    {"id": "hongmeng", "name": "鸿蒙仙芽", "req_farm_lv": 6, "yield_mult": 2.10, "grow_sec": 75, "bonus_tag": "全资源+",  "tone": "gold"},
]
DONGFU_HERB_MAP = {h["id"]: h for h in DONGFU_HERB_CATALOG}
DONGFU_CROP_NAMES = [h["name"] for h in DONGFU_HERB_CATALOG]
DONGFU_PLOT_UNLOCK_COSTS = [0, 0, 0, 240, 480, 880, 1500, 2600, 4200]

DONGFU_PILL_CATALOG = [
    {
        "id": "peiyuan",
        "name": "培元丹",
        "desc": "服用立得修为并永久增攻+12、气血+90",
        "herb_cost": 15,
        "gold_cost": 120,
    },
    {
        "id": "juling",
        "name": "聚灵丹",
        "desc": "服用立得剑灵与灵金",
        "herb_cost": 12,
        "gold_cost": 100,
    },
    {
        "id": "jindan",
        "name": "护体金丹",
        "desc": "服用后下次渡劫成率直达100%（同步境界护体金丹）",
        "herb_cost": 25,
        "gold_cost": 220,
    },
]
DONGFU_PILL_MAP = {p["id"]: p for p in DONGFU_PILL_CATALOG}

DONGFU_ARRAY_CATALOG = [
    {
        "id": "juling",
        "name": "聚灵阵",
        "tag": "修为",
        "desc": "聚天地灵气，提升挂机修为与洞府灵脉产出",
        "build_gold": 180,
        "build_spirit": 15,
    },
    {
        "id": "shengjin",
        "name": "生金阵",
        "tag": "灵金",
        "desc": "引地脉灵金，持续生金并提升斩妖灵金掉落",
        "build_gold": 180,
        "build_spirit": 15,
    },
    {
        "id": "lingtian",
        "name": "滋木灵田阵",
        "tag": "仙田",
        "desc": "滋养洞府灵田，大幅提升仙草生长与收获量",
        "build_gold": 220,
        "build_spirit": 18,
    },
    {
        "id": "danhuo",
        "name": "三昧丹火阵",
        "tag": "炼药",
        "desc": "温养丹炉真火，加快剑灵炼药成丹效率",
        "build_gold": 240,
        "build_spirit": 20,
    },
    {
        "id": "jianyi",
        "name": "剑意共鸣阵",
        "tag": "战力",
        "desc": "温养本命剑意，直接提升主角全局攻击与气血",
        "build_gold": 300,
        "build_spirit": 25,
    },
]
DONGFU_ARRAY_MAP = {a["id"]: a for a in DONGFU_ARRAY_CATALOG}

DONGFU_WINGS_DEFAULT = [
    {
        "id": "library",
        "name": "藏经阁",
        "progress_pct": 38,
        "status": "探索中",
        "preview": "剑灵抄录太古剑诀，永久提升绝技威力与悟道效率",
    },
    {
        "id": "spring",
        "name": "灵泉池",
        "progress_pct": 16,
        "status": "迷雾封锁",
        "preview": "引山海灵脉洗髓伐毛，大幅拔高气血上限与渡劫抗性",
    },
    {
        "id": "forge",
        "name": "炼器坊",
        "progress_pct": 5,
        "status": "待寻踪迹",
        "preview": "剑灵执掌天火熔炉，自主重铸法宝词条与升品",
    },
    {
        "id": "beast",
        "name": "灵兽园",
        "progress_pct": 12,
        "status": "待启兽栏",
        "preview": "剑灵驯养青鸾灵狐，御敌拾宝与移速加持",
    },
]

# ---------------------------------------------------------------------------
# sw41 Pillar 1: Tiered Slow Equipment Drop Pacing
# ---------------------------------------------------------------------------
LOOT_REGULAR_MIN_SEC = 180.0
LOOT_REGULAR_MAX_SEC = 360.0
LOOT_RARE_MIN_SEC = 1800.0
LOOT_RARE_MAX_SEC = 3600.0
LOOT_REGULAR_INTERVAL_LABEL = "3–6分钟/件"
LOOT_RARE_INTERVAL_LABEL = "30–60分钟/件"

# ---------------------------------------------------------------------------
# sw41 Pillar 2: Combat-Only Pills + Auto-Use Strategy (NO permanent stats)
# ---------------------------------------------------------------------------
COMBAT_PILL_CATALOG = [
    {
        "id": "hp_small",
        "name": "止血散",
        "type": "hp",
        "restore_pct": 35,
        "desc": "战中即刻回复 35% 最大气血",
        "herbs": {"lingcao": 2},
        "craft_sec": 45,
    },
    {
        "id": "hp_mid",
        "name": "回春丹",
        "type": "hp",
        "restore_pct": 65,
        "desc": "战中即刻回复 65% 最大气血",
        "herbs": {"qinglian": 2, "lingzhi": 1},
        "craft_sec": 75,
    },
    {
        "id": "mp_spirit",
        "name": "聚气散",
        "type": "mp",
        "restore_pct": 50,
        "desc": "战中即刻回复 50% 灵力与剑意充能",
        "herbs": {"ninglu": 2},
        "craft_sec": 55,
    },
    {
        "id": "buff_atk",
        "name": "破甲丹",
        "type": "buff",
        "stat": "atk_pct",
        "val": 15,
        "duration_sec": 900,
        "desc": "15 分钟内攻击 +15%（限时增益）",
        "herbs": {"chiyan": 2, "lingcao": 2},
        "craft_sec": 90,
    },
    {
        "id": "buff_def",
        "name": "金刚丹",
        "type": "buff",
        "stat": "hp_pct",
        "val": 18,
        "duration_sec": 900,
        "desc": "15 分钟内最大气血 +18%（限时增益）",
        "herbs": {"lingzhi": 2, "xuanbing": 1},
        "craft_sec": 90,
    },
    {
        "id": "buff_exp",
        "name": "聚灵丹",
        "type": "buff",
        "stat": "exp_pct",
        "val": 20,
        "duration_sec": 1200,
        "desc": "20 分钟内斩妖与吐纳修为 +20%（限时增益）",
        "herbs": {"qinglian": 2, "ninglu": 2},
        "craft_sec": 105,
    },
    {
        "id": "break_pill",
        "name": "聚气晋阶丹",
        "type": "cultivation",
        "restore_pct": 25,
        "desc": "服用立得 15 分钟等价修为并助益小层突破（每日限服 10 枚）",
        "herbs": {"lingcao": 3, "ninglu": 2},
        "craft_sec": 120,
    },
    {
        "id": "jindan",
        "name": "护体金丹",
        "type": "tribulation",
        "restore_pct": 100,
        "desc": "服用后护持下次大境渡劫，渡劫成功率直达 100%",
        "herbs": {"qinglian": 3, "lingzhi": 2, "xuanbing": 1},
        "craft_sec": 240,
    },
]
COMBAT_PILL_MAP = {p["id"]: p for p in COMBAT_PILL_CATALOG}
COMBAT_PILL_BUFF_IDS = ("buff_atk", "buff_def", "buff_exp")

# ---------------------------------------------------------------------------
# sw41 Pillar 3: Boss-Dropped Squad Formation Scrolls
# ---------------------------------------------------------------------------
SQUAD_FORMATION_CATALOG = [
    {
        "id": "liangyi",
        "name": "两仪微尘阵",
        "req_members": 2,
        "bonuses": {"atk_pct": 10},
        "bonus_text": "全队攻击 +10%",
        "aura_style": "liangyi",
        "aura_color": "#2b4c45",
        "drop_source": "剑冢1重 / 青竹灵境",
    },
    {
        "id": "sancai",
        "name": "三才剑阵",
        "req_members": 3,
        "bonuses": {"atk_pct": 16, "crit_pct": 5},
        "bonus_text": "全队攻击 +16% · 暴击 +5%",
        "aura_style": "sancai",
        "aura_color": "#3d5266",
        "drop_source": "剑冢2重 / 青竹灵境",
    },
    {
        "id": "sixiang",
        "name": "四象护天阵",
        "req_members": 4,
        "bonuses": {"hp_pct": 22, "dmg_reduce_pct": 12},
        "bonus_text": "全队气血 +22% · 减伤 +12%",
        "aura_style": "sixiang",
        "aura_color": "#4a4236",
        "drop_source": "剑冢3重 / 寒渊灵境",
    },
    {
        "id": "wuxing",
        "name": "五行聚灵阵",
        "req_members": 4,
        "bonuses": {"exp_pct": 22, "atk_pct": 14},
        "bonus_text": "全队修为 +22% · 攻击 +14%",
        "aura_style": "wuxing",
        "aura_color": "#2d5948",
        "drop_source": "剑冢4重 / 寒渊灵境",
    },
    {
        "id": "beidou",
        "name": "北斗七星阵",
        "req_members": 5,
        "bonuses": {"atk_pct": 25, "hp_pct": 20, "exp_pct": 18},
        "bonus_text": "全队攻击 +25% · 气血 +20% · 修为 +18%",
        "aura_style": "beidou",
        "aura_color": "#7a3222",
        "drop_source": "剑冢5重 / 太虚灵境",
    },
]
SQUAD_FORMATION_MAP = {f["id"]: f for f in SQUAD_FORMATION_CATALOG}
TOMB_LAYER_SCROLL_MAP = {
    1: "liangyi",
    2: "sancai",
    3: "sixiang",
    4: "wuxing",
    5: "beidou",
}

# ---------------------------------------------------------------------------
# sw41 Pillar 4: Dongfu 4-Pillar Continuous Production Queues
# ---------------------------------------------------------------------------
LIFE_HERB_CATALOG = [
    {"id": "lingcao",  "name": "灵叶草",   "cycle_sec": 45,  "yield_qty": 2, "desc": "青云山麓常见灵草，止血散与破甲丹主材"},
    {"id": "qinglian", "name": "碧叶青莲", "cycle_sec": 65,  "yield_qty": 2, "desc": "灵泉畔生长的青莲，回春丹与聚灵丹主材"},
    {"id": "ninglu",   "name": "凝露草",   "cycle_sec": 55,  "yield_qty": 2, "desc": "晨露凝华灵草，聚气散与聚灵丹主材"},
    {"id": "chiyan",   "name": "赤炎花",   "cycle_sec": 85,  "yield_qty": 2, "desc": "火脉灵花，破甲丹核心烈性灵材"},
    {"id": "lingzhi",  "name": "紫霄灵芝", "cycle_sec": 110, "yield_qty": 1, "desc": "百年灵芝，回春丹与金刚丹珍稀主药"},
    {"id": "xuanbing", "name": "寒髓冰花", "cycle_sec": 150, "yield_qty": 1, "desc": "寒渊绝壁冰花，金刚丹极寒灵材"},
]
LIFE_HERB_MAP = {h["id"]: h for h in LIFE_HERB_CATALOG}

CRAFT_CATALOG = [
    {
        "id": "xuantie",
        "name": "淬剑玄铁",
        "cycle_sec": 60,
        "desc": "千锤百炼的玄铁精胚，使用可免费淬炼锻锋 +3 锤并增剑灵",
        "use_desc": "免费锻锋 +3 锤 · 剑灵 +45",
    },
    {
        "id": "recast_stone",
        "name": "装备重铸石",
        "cycle_sec": 120,
        "desc": "蕴含先天器纹的重铸灵石，可化为丰厚灵金与剑灵修为",
        "use_desc": "灵金 +420 起 · 剑灵 +120 起",
    },
    {
        "id": "ward_talisman",
        "name": "护身灵符",
        "cycle_sec": 90,
        "desc": "道门护法灵符，使用获灵金并护持下次破境渡劫",
        "use_desc": "灵金 +360 · 激活护体渡劫符",
    },
    {
        "id": "array_jade",
        "name": "阵盘灵玉",
        "cycle_sec": 150,
        "desc": "雕琢剑阵阵眼的上品灵玉，使用大涨剑灵与灵识",
        "use_desc": "剑灵 +160 起 · 灵识 +45",
    },
]
CRAFT_MAP = {c["id"]: c for c in CRAFT_CATALOG}

SCRIPTURE_CATALOG = [
    {
        "id": "basic_sword",
        "name": "基础剑理",
        "title": "《基础剑理》",
        "stat": "atk_pct",
        "per_lv": 2.0,
        "max_lv": 10,
        "base_cycle_sec": 900,
        "desc": "每级永久提升全局攻击 +2%",
    },
    {
        "id": "slayer_art",
        "name": "斩妖诀",
        "title": "《斩妖诀》",
        "stat": "atk_pct",
        "per_lv": 3.0,
        "max_lv": 10,
        "base_cycle_sec": 1500,
        "desc": "每级永久提升全局攻击 +3%",
    },
    {
        "id": "turtle_breath",
        "name": "龟息长生功",
        "title": "《龟息长生功》",
        "stat": "hp_pct",
        "per_lv": 4.0,
        "max_lv": 10,
        "base_cycle_sec": 1200,
        "desc": "每级永久提升最大气血 +4%",
    },
    {
        "id": "spirit_gather",
        "name": "聚灵心法",
        "title": "《聚灵心法》",
        "stat": "exp_pct",
        "per_lv": 3.0,
        "max_lv": 10,
        "base_cycle_sec": 1500,
        "desc": "每级永久提升斩妖与历练修为 +3%",
    },
    {
        "id": "armor_break",
        "name": "破甲剑经",
        "title": "《破甲剑经》",
        "stat": "crit_pct",
        "per_lv": 1.5,
        "max_lv": 10,
        "base_cycle_sec": 1800,
        "desc": "每级永久提升暴击率 +1.5%",
    },
    {
        "id": "herb_manual",
        "name": "百草丹经",
        "title": "《百草丹经》",
        "stat": "life_speed_pct",
        "per_lv": 5.0,
        "max_lv": 10,
        "base_cycle_sec": 2400,
        "desc": "每级永久提升洞府种药/炼丹/制作/研读速度 +5%",
    },
]
SCRIPTURE_MAP = {s["id"]: s for s in SCRIPTURE_CATALOG}

# ---------------------------------------------------------------------------
# sw41 Pillar 5: Scheme A —「山海灵境」Secret Realm Dungeons
# ---------------------------------------------------------------------------
# SPIRIT_REALMS and SPIRIT_REALM_MAP loaded from server/balance_config.py (Single Source of Truth)


_GUARDIAN_FILE_LOCK = threading.Lock()


class SwordWorldEngine:
    def __init__(
        self,
        account_id: str = "default",
        save_path: Path | None = None,
        display_name: str = "",
        fresh: bool = False,
    ) -> None:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()
        self._save_lock = threading.Lock()
        self._state_rev: int = 0
        self._last_save_ts: float = 0.0
        self._dirty: bool = False
        self.account_id: str = account_id or "default"
        self.save_path: Path = save_path or (SAVE_FILE if self.account_id == "default" else SAVES_DIR / f"{self.account_id}.json")
        self.logged_out: bool = False
        if fresh:
            st = self._default_state()
            clean_name = display_name.strip()[:12]
            if clean_name:
                st["name"] = clean_name
            st["sword_drawn"] = False
            self.state = st
            self._save(st, force=True)
        else:
            self.state = self._load()

    def _default_state(self) -> dict:
        st = {
            "save_version": BALANCE_VERSION,
            "epoch": secrets.token_hex(12),
            "name": f"剑修{random.randint(1000, 9999)}",
            "level": 1,
            "exp": 0,
            "hp": 115,
            "gold": 120,
            "lingfu": 0,
            "area": "0:稻草人",
            "world_map": "fishing_village",
            "hunting": False,
            "resting": False,
            "meditating": False,
            "kills": 0,
            "ult_casts": 0,
            "last_ult_ts": 0.0,
            "last_commune_ts": 0.0,
            "mob_hp": AREAS["0:稻草人"]["hp"],
            "next_mob_ts": 0.0,
            "last_tick": time.time(),
            "intro_story_seen": False,
            "auto_equip": "off",
            "realm_stage": 0,
            "sub_layer": 1,
            "wield_seconds": 0.0,
            "spirit_sense": 0,
            "trib_pity": 0,
            "guardian": {
                "listed": False,
                "success_count": 0,
                "fail_count": 0,
                "total_gold": 0,
                "total_xianyu": 0,
                "title": "",
                "reports": [],
                "unread_count": 0,
            },
            "class_spec": None,
            "pending_talent_choice": False,
            "shield": 0,
            "sword_intent_charge": 0,
            "party_allies": [],
            "last_offline_claim_ts": time.time(),
            "sword_drawn": False,
            "adventure_charges": 1,
            "adventure_daily_day": time.strftime("%Y-%m-%d"),
            "adventure_daily_earned": 0,
            "adventure_daily_done": 0,
            "adventure_next_at": time.time() + ADVENTURE_REGEN_SEC,
            "active_adventure": None,
            "adventures_done": 0,
            "forge_crits": 0,
            "combat_form_pref": "auto",
            "wave_no": 1,
            "wave_slain": 0,
            "max_combo": 0,
            "last_sweep_ts": 0.0,
            "tomb_cleared": 0,
            "tomb_kills": {},
            "boss_battle": None,
            "last_boss_outcome": None,
            "task_idx": 0,
            "spirit_affinity": 0,
            "spirit_gifts_inv": {"lotus_dew": 2, "crimson_fruit": 1, "sword_tea": 1, "star_jade": 0},
            "spirit_stories_claimed": [],
            "last_spirit_skill_ts": 0.0,
            "endless_best": 0,
            "endless_runs": 0,
            "endless_active": None,
            "last_trial_outcome": None,
            "codex_mobs": [],
            "codex_swords": [],
            "codex_adventures": [],
            "codex_milestones_claimed": [],
            "worn": {
                "武器": _ensure_item_affixes({"id": "init-1", "name": "青竹·木剑", "slot": "武器", "aff_tier": 0, "score": 16, "atk": 4, "def": 1, "hp": 8}),
                "道袍": _ensure_item_affixes({"id": "init-2", "name": "青竹·素麻袍", "slot": "道袍", "aff_tier": 0, "score": 14, "atk": 1, "def": 3, "hp": 18}),
            },
            "bag": [
                _ensure_item_affixes({
                    "id": "starter-jade-1",
                    "name": "青竹·静心佩",
                    "slot": "玉佩",
                    "tier": "灵品",
                    "aff_tier": 1,
                    "score": 26,
                    "atk": 3,
                    "dc": 3,
                    "def": 2,
                    "hp": 14,
                    "melt_spirit": 18,
                    "melt_gold": 15,
                    "count": 1,
                }),
            ],
            "junk_vault": self._default_junk_vault(),
            "guide_dismissed": False,
            "guide_bag_done": False,
            "guide_dongfu_done": False,
            "guide_claimed": [],
            "squad_idle": self._default_squad_idle(),
            "pending_loot": [],
            "flying_sword": {
                "name": "引仙剑",
                "unlocked": True,
                "tier": 1,
                "spirit_form": "embryo",
                "unlocked_forms": ["embryo"],
                "forge_lv": 0,
                "sword_art_lv": 1,
                "sword_art_xp": 0,
                "spirit": 40,
                "bond": 10,
                "wisdom": 10,
                "morph": "qing",
                "intent": "slay",
                "recycle_to_sword": False,
                "custom_sword": self._default_custom_sword(),
                "runes": [
                    {"slot_name": "剑锋韵", "unlocked": True, "name": "青莲初绽", "desc": "挥剑伤害 +8%"},
                    {"slot_name": "剑脊韵", "unlocked": False, "name": "尚未蕴养", "unlock_hint": "铸剑 +5 开启"},
                    {"slot_name": "剑心韵", "unlocked": False, "name": "尚未蕴养", "unlock_hint": "铸剑 +10 开启"},
                ],
            },
            "events": ["欢迎踏入一剑问道！稳步吐纳或出剑斩妖，温养本命飞剑功法，慢热修成大道。"],
            "dongfu_jindan_buff": False,
            "dongfu": self._default_dongfu(),
            "loot_next_regular_ts": time.time() + random.uniform(LOOT_REGULAR_MIN_SEC, LOOT_REGULAR_MAX_SEC),
            "loot_next_rare_ts": time.time() + random.uniform(LOOT_RARE_MIN_SEC, LOOT_RARE_MAX_SEC),
            "loot_starter_dropped": False,
            "hide_junk_drops": True,
            "recent_drops": [],
            "pending_boss_chests": [],
            "combat_pill_bag": {
                "hp_small": 4, "hp_mid": 1, "mp_spirit": 2,
                "buff_atk": 1, "buff_def": 1, "buff_exp": 1,
                "break_pill": 2, "jindan": 0,
            },
            "daily_break_pills": {"day": time.strftime("%Y-%m-%d"), "used": 0},
            "pill_strategy": {
                "auto_hp_enabled": True,
                "hp_threshold_pct": 45,
                "hp_pill_id": "hp_small",
                "auto_mp_enabled": False,
                "mp_threshold_pct": 30,
                "mp_pill_id": "mp_spirit",
                "auto_buff_atk": False,
                "auto_buff_def": False,
                "auto_buff_exp": False,
            },
            "active_pill_buffs": {"buff_atk": 0.0, "buff_def": 0.0, "buff_exp": 0.0},
            "formation_scrolls": {fid: 0 for fid in SQUAD_FORMATION_MAP},
            "learned_formations": [],
            "selected_formation_id": "",
            "dongfu_life": self._default_life_queues(),
            "spirit_realm_state": {
                "clears": {r["id"]: 0 for r in SPIRIT_REALMS},
                "last_run_at": {r["id"]: 0.0 for r in SPIRIT_REALMS},
            },
        }
        _XX_ENG.ensure_xx_state(st)
        return st

    def _load(self) -> dict:
        if self.save_path.exists():
            try:
                st = json.loads(self.save_path.read_text(encoding="utf-8"))
                bag = st.setdefault("bag", [])
                legacy_pending = st.setdefault("pending_loot", [])
                if legacy_pending:
                    existing_ids = {x.get("id") for x in bag if isinstance(x, dict)}
                    for item in legacy_pending:
                        if isinstance(item, dict) and item.get("id") not in existing_ids:
                            bag.append(item)
                            existing_ids.add(item.get("id"))
                    st["pending_loot"] = []
                st.setdefault("ult_casts", 0)
                st.setdefault("last_ult_ts", 0.0)
                st.setdefault("last_commune_ts", 0.0)
                st.setdefault("resting", False)
                st.setdefault("meditating", False)
                st.setdefault("realm_stage", 0)
                r_st = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
                # Migrate legacy sw1..sw56 save scales smoothly into sw60 compact slow-burn scale
                if st.get("save_version") != BALANCE_VERSION:
                    # Remap legacy 4 body-temper stages (0..3) -> 0 (炼体), 4(炼气)->1, 5(筑基)->2, 6(凝丹)->3, 7(元婴)->4, 8(化神)->5, 9(合道)->6
                    legacy_map = {0: 0, 1: 0, 2: 0, 3: 0, 4: 1, 5: 2, 6: 3, 7: 4, 8: 5, 9: 6}
                    r_st = legacy_map.get(r_st, 0)
                    st["realm_stage"] = r_st
                    max_l = _BC.realm_layers(r_st)
                    st["sub_layer"] = max(1, min(max_l, int(st.get("sub_layer", 1))))
                    st["level"] = _BC.cumulative_level(r_st, st["sub_layer"])
                    st["exp"] = min(int(st.get("exp", 0)), _XX_CAT.get_layer_exp(r_st, st["sub_layer"]))
                    anc = STAGE_ANCHORS[r_st]
                    st["gold"] = min(int(st.get("gold", 0)), int(anc["gold_per_hr"] * 8))
                    fs_m = st.setdefault("flying_sword", {})
                    fs_m["spirit"] = min(int(fs_m.get("spirit", 0)), 8000)
                    fs_m["forge_lv"] = min(int(fs_m.get("forge_lv", 0)), (r_st + 1) * 10)
                    fs_m.setdefault("sword_art_lv", max(1, r_st * 6 + 1))
                    fs_m.setdefault("sword_art_xp", 0)
                    # Re-scale worn & bag item stats to compact sw60 values
                    gt_cur = _gear_tier_for_stage(r_st)
                    for bucket in (list((st.get("worn") or {}).values()), list(st.get("bag") or [])):
                        for it in bucket:
                            if not isinstance(it, dict):
                                continue
                            it_gt = GEAR_TIERS.get(min(gt_cur["tier"], int(it.get("gear_tier", 1))), GEAR_TIERS[1])
                            pm = float(it_gt["power_mult"])
                            q = max(0, min(5, int(it.get("aff_tier", 0))))
                            role_s = SLOT_ROLE_MAP.get(str(it.get("slot") or "武器"), SLOT_ROLE_DEFAULT)
                            it["atk"] = max(1, int(round((3.0 + q * 1.1) * pm * float(role_s["atk_w"]))))
                            it["dc"] = it["atk"]
                            it["hp"] = max(4, int(round((12.0 + q * 4.0) * pm * float(role_s["hp_w"]))))
                            it["def"] = max(1, int(round((1.6 + q * 0.6) * pm * (1.35 if role_s["role"] == "主防" else 0.75))))
                            it["ac"] = it["def"]
                            it["score"] = max(1, int(round(it["atk"] * 4.5 + it["def"] * 3.0 + it["hp"] * 0.5 + q * 8.0 * pm)))
                            it.pop("affixes", None)
                            it.pop("affix_list", None)
                            it.pop("aff_summary", None)
                    # Clamp current area to unlocked stage
                    cur_a = AREAS.get(str(st.get("area") or "0:稻草人"))
                    if not cur_a or int(cur_a.get("req_stage", 0)) > r_st:
                        st["area"] = "0:稻草人"
                    st["mob_hp"] = AREAS[st["area"]]["hp"]
                    st["boss_battle"] = None
                    st["save_version"] = BALANCE_VERSION
                max_l = _BC.realm_layers(r_st)
                st["sub_layer"] = max(1, min(max_l, int(st.get("sub_layer", 1))))
                st["level"] = _BC.cumulative_level(r_st, st["sub_layer"])
                if not st.get("world_map") or str(st.get("world_map")) not in WORLD_MAP_MAP:
                    st["world_map"] = "qingyun_world" if r_st >= 2 else "fishing_village"
                st.setdefault("wield_seconds", 120.0 if r_st >= 1 else 0.0)
                st.setdefault("spirit_sense", 120 if r_st >= INCARNATE_UNLOCK_STAGE else 0)
                st.setdefault("daily_break_pills", {"day": time.strftime("%Y-%m-%d"), "used": 0})
                st.setdefault("trib_pity", 0)
                self._ensure_guardian(st)
                st.setdefault("class_spec", None)
                st.setdefault("pending_talent_choice", False)
                if st.get("class_spec") or int(st.get("realm_stage", 0)) < SCHOOL_UNLOCK_STAGE:
                    st["pending_talent_choice"] = False
                st.setdefault("shield", 0)
                st.setdefault("sword_intent_charge", 0)
                st.setdefault("party_allies", [])
                st.setdefault("last_offline_claim_ts", time.time())
                st.setdefault("sword_drawn", True)
                st.setdefault("adventure_charges", 1)
                st.setdefault("adventure_daily_day", time.strftime("%Y-%m-%d"))
                st.setdefault("adventure_daily_earned", 0)
                st.setdefault("adventure_daily_done", 0)
                st.setdefault("adventure_next_at", time.time() + ADVENTURE_REGEN_SEC)
                st.setdefault("active_adventure", None)
                st.setdefault("adventures_done", 0)
                st.setdefault("forge_crits", 0)
                st.setdefault("combat_form_pref", "auto")
                st.setdefault("wave_no", 1)
                st.setdefault("wave_slain", 0)
                st.setdefault("max_combo", 0)
                st.setdefault("last_sweep_ts", 0.0)
                st.setdefault("tomb_cleared", 0)
                st.setdefault("tomb_kills", {})
                st.setdefault("boss_battle", None)
                st.setdefault("last_boss_outcome", None)
                st.setdefault("task_idx", 0)
                st.setdefault("spirit_affinity", 0)
                inv = st.setdefault("spirit_gifts_inv", {"lotus_dew": 2, "crimson_fruit": 1, "sword_tea": 1, "star_jade": 0})
                for gid in SPIRIT_GIFTS:
                    inv.setdefault(gid, 0)
                if not st.get("spirit_gifts_migrated_v1"):
                    xx_mig = _XX_ENG.ensure_xx_state(st)
                    r_mig = max(0, min(9, int(st.get("realm_stage", 0))))
                    for gid in ("lotus_dew", "crimson_fruit", "sword_tea", "star_jade"):
                        gcnt = int(inv.get(gid, 0))
                        if gcnt > 0 and gid in _XX_CAT.ITEMS:
                            _XX_ENG.add_item(xx_mig, r_mig, gid, gcnt, quality="rare", prefer_warehouse=False)
                            inv[gid] = 0
                    st["spirit_gifts_migrated_v1"] = True
                st.setdefault("spirit_stories_claimed", [])
                st.setdefault("last_spirit_skill_ts", 0.0)
                st.setdefault("endless_best", 0)
                st.setdefault("endless_runs", 0)
                st.setdefault("endless_active", None)
                st.setdefault("last_trial_outcome", None)
                cm = st.setdefault("codex_mobs", [])
                cur_area = st.get("area")
                if cur_area and cur_area in AREAS and cur_area not in cm:
                    cm.append(cur_area)
                boss_ids = {b["id"] for b in SWORD_TOMB_BOSSES}
                for bk in (st.get("tomb_kills") or {}).keys():
                    if bk in boss_ids and bk not in cm:
                        cm.append(bk)
                if int(st.get("kills", 0)) > 0 and "0:稻草人" not in cm:
                    cm.append("0:稻草人")
                cs = st.setdefault("codex_swords", [])
                c_spec = st.get("class_spec")
                if c_spec and c_spec in CLASS_SPECS and c_spec not in cs:
                    cs.append(c_spec)
                for a in st.get("party_allies") or []:
                    sid = a.get("spec_id")
                    if sid and sid in CLASS_SPECS and sid not in cs:
                        cs.append(sid)
                ca = st.setdefault("codex_adventures", [])
                adv_done = int(st.get("adventures_done", 0))
                if adv_done > 0 and not ca:
                    for adv_spec in ADVENTURE_POOL[:min(len(ADVENTURE_POOL), adv_done)]:
                        if adv_spec["id"] not in ca:
                            ca.append(adv_spec["id"])
                st.setdefault("codex_milestones_claimed", [])
                fs = st.setdefault("flying_sword", {})
                fs.setdefault("sword_art_lv", max(1, r_st * 6 + 1))
                fs.setdefault("sword_art_xp", 0)
                fs.setdefault("spirit_form", SPIRIT_TIERS[min(4, max(0, int(fs.get("tier", 1)) - 1))]["id"])
                fs.setdefault("unlocked_forms", [SPIRIT_TIERS[i]["id"] for i in range(min(5, max(1, int(fs.get("tier", 1)))))])
                self._ensure_custom_sword(fs)
                self._ensure_dongfu(st)
                self._ensure_junk_vault(st)
                st.setdefault("guide_dismissed", False)
                st.setdefault("guide_bag_done", False)
                st.setdefault("guide_dongfu_done", False)
                if not isinstance(st.get("guide_claimed"), list):
                    st["guide_claimed"] = []
                if "intro_story_seen" not in st:
                    st["intro_story_seen"] = bool(
                        int(st.get("realm_stage", 0)) >= 1
                        or max(int(st.get("kills", 0)), int(st.get("total_kills", 0))) > 0
                        or int((st.get("flying_sword") or {}).get("forge_lv", 0)) >= 1
                    )
                else:
                    st["intro_story_seen"] = bool(st.get("intro_story_seen", False))
                st.setdefault("next_mob_ts", 0.0)
                self._ensure_squad_idle(st)
                self._ensure_loot_pacing(st)
                self._ensure_recent_drops(st)
                self._ensure_pending_boss_chests(st)
                self._ensure_combat_pills(st)
                self._ensure_formations(st)
                self._ensure_life_queues(st)
                self._ensure_spirit_realms(st)
                self._tick_life_queues(st=st)
                for _item in (st.get("worn") or {}).values():
                    if isinstance(_item, dict):
                        _ensure_item_affixes(_item, fallback_stage=r_st)
                for _item in (st.get("bag") or []):
                    if isinstance(_item, dict):
                        _ensure_item_affixes(_item, fallback_stage=r_st)
                had_xx = isinstance(st.get("xx"), dict)
                _XX_ENG.ensure_xx_state(st)
                if had_xx:
                    last_xx = float((st.get("xx") or {}).get("last_xx_tick", time.time()))
                    gap = time.time() - last_xx
                    if gap >= 300.0:
                        self.state = st
                        _XX_ENG.settle_offline_xx(self, st, gap, now=time.time())
                return st
            except Exception:
                pass
        st = self._default_state()
        self._save(st, force=True)
        return st

    def _write_save_atomic(self, data: dict, payload_text: str | None = None) -> None:
        target = self.save_path
        target.parent.mkdir(parents=True, exist_ok=True)
        tmp = target.with_suffix(".json.tmp")
        payload = payload_text if payload_text is not None else json.dumps(data, ensure_ascii=False, indent=2)
        tmp.write_text(payload, encoding="utf-8")
        for attempt in range(5):
            try:
                os.replace(tmp, target)
                return
            except PermissionError:
                if attempt == 4:
                    raise
                time.sleep(0.02 * (attempt + 1))

    def _save(self, st: dict | None = None, force: bool = False) -> None:
        data = st if st is not None else self.state
        now = time.time()
        with self._lock:
            self._dirty = True
            if not force and (now - self._last_save_ts) < SAVE_THROTTLE_SEC:
                return
            payload_text = json.dumps(data, ensure_ascii=False, indent=2)
        with self._save_lock:
            self._write_save_atomic(data, payload_text=payload_text)
            self._last_save_ts = now
            self._dirty = False

    def flush_save(self) -> None:
        payload_text = None
        with self._lock:
            if self._dirty and hasattr(self, "state"):
                try:
                    payload_text = json.dumps(self.state, ensure_ascii=False, indent=2)
                except Exception:
                    payload_text = None
        if payload_text is None:
            return
        with self._save_lock:
            if self._dirty and hasattr(self, "state"):
                try:
                    self._write_save_atomic(self.state, payload_text=payload_text)
                    self._last_save_ts = time.time()
                    self._dirty = False
                except Exception:
                    pass

    @staticmethod
    def _default_custom_sword() -> dict:
        return {
            "blade_style": "qingfeng",
            "guard_style": "cloud",
            "pommel_style": "tassel",
            "ink_finish": "songyan",
            "blade_len": 1.0,
            "blade_width": 1.0,
            "curve": 0.0,
            "custom_name": "",
            "temper_hits": 0,
        }

    @staticmethod
    def _sanitize_sword_name(raw: object) -> str:
        s = str(raw or "")
        s = re.sub(r"[<>&\"'`\\/]+", "", s)
        s = re.sub(r"[\x00-\x1f\x7f]+", "", s)
        s = re.sub(r"\s+", " ", s).strip()
        return s[:8]

    @staticmethod
    def _clamp_float(val: object, lo: float, hi: float, default: float) -> float:
        if isinstance(val, bool):
            return default
        try:
            f = float(val)
            if not math.isfinite(f):
                return default
        except (TypeError, ValueError):
            return default
        return round(max(lo, min(hi, f)), 2)

    def _ensure_custom_sword(self, fs: dict | None = None) -> dict:
        target_fs = fs if fs is not None else self.state["flying_sword"]
        cs = target_fs.get("custom_sword")
        if not isinstance(cs, dict):
            cs = self._default_custom_sword()
            target_fs["custom_sword"] = cs
        if cs.get("blade_style") not in CUSTOM_SWORD_BLADE_IDS:
            cs["blade_style"] = "qingfeng"
        if cs.get("guard_style") not in CUSTOM_SWORD_GUARD_IDS:
            cs["guard_style"] = "cloud"
        if cs.get("pommel_style") not in CUSTOM_SWORD_POMMEL_IDS:
            cs["pommel_style"] = "tassel"
        if cs.get("ink_finish") not in CUSTOM_SWORD_FINISH_IDS:
            cs["ink_finish"] = "songyan"
        cs["blade_len"] = self._clamp_float(cs.get("blade_len", 1.0), 0.78, 1.28, 1.0)
        cs["blade_width"] = self._clamp_float(cs.get("blade_width", 1.0), 0.72, 1.35, 1.0)
        cs["curve"] = self._clamp_float(cs.get("curve", 0.0), -0.35, 0.35, 0.0)
        cs["custom_name"] = self._sanitize_sword_name(cs.get("custom_name", ""))
        try:
            hits = int(cs.get("temper_hits", 0))
        except (TypeError, ValueError):
            hits = 0
        cs["temper_hits"] = max(0, hits)
        if cs["custom_name"]:
            target_fs["name"] = cs["custom_name"]
        elif not target_fs.get("name"):
            target_fs["name"] = "引仙剑"
        return cs

    def _max_exp(self, lv: int | None = None) -> int:
        r_stage = max(0, min(len(REALMS) - 1, int(self.state.get("realm_stage", 0))))
        sub = max(1, min(_BC.realm_layers(r_stage), int(self.state.get("sub_layer", 1))))
        return _XX_CAT.get_layer_exp(r_stage, sub)

    def _realm_spec(self, stage: int | None = None) -> dict:
        idx = int(self.state.get("realm_stage", 0)) if stage is None else int(stage)
        idx = max(0, min(len(REALMS) - 1, idx))
        return REALMS[idx]

    def _realm_display_name(self, st: dict | None = None) -> str:
        src = st if st is not None else self.state
        r_stage = max(0, min(len(REALMS) - 1, int(src.get("realm_stage", 0))))
        spec = REALMS[r_stage]
        sub = max(1, min(_BC.realm_layers(r_stage), int(src.get("sub_layer", 1))))
        return f"{spec['name']}·{_BC.layer_cn(sub)}层"

    @staticmethod
    def _sanitize_account_id(raw_id: str) -> str:
        s = str(raw_id or "").strip()
        if not s:
            return ""
        if s == "default":
            return "default"
        if re.fullmatch(r"[A-Za-z0-9_-]{1,48}", s):
            return s
        ascii_part = re.sub(r"[^A-Za-z0-9_-]+", "_", s).strip("_-")[:24]
        digest = hashlib.sha1(s.encode("utf-8")).hexdigest()[:8]
        return f"acc_{ascii_part}_{digest}" if ascii_part else f"acc_{digest}"

    @staticmethod
    def _slug_from_name(display_name: str) -> str:
        clean = str(display_name or "").strip()[:12]
        if not clean:
            return ""
        ascii_norm = re.sub(r"\s+", "_", clean.lower())
        if re.fullmatch(r"[a-z0-9_-]{1,24}", ascii_norm) and ascii_norm != "default":
            return ascii_norm
        ascii_part = re.sub(r"[^a-z0-9]+", "", clean.lower())[:12]
        digest = hashlib.sha1(clean.encode("utf-8")).hexdigest()[:8]
        return f"u_{ascii_part}_{digest}" if ascii_part else f"u_{digest}"

    def _account_summary(self, acc_id: str, data: dict) -> dict:
        return {
            "id": acc_id,
            "name": str(data.get("name") or acc_id),
            "realm": self._realm_display_name(data),
            "level": int(data.get("level", 1)),
            "active": acc_id == self.account_id,
        }

    def list_accounts(self) -> list[dict]:
        accounts: list[dict] = []
        seen: set[str] = set()
        if SAVE_FILE.exists() or self.account_id == "default":
            data = None
            if self.account_id == "default" and hasattr(self, "state") and isinstance(self.state, dict):
                data = self.state
            elif SAVE_FILE.exists():
                try:
                    loaded = json.loads(SAVE_FILE.read_text(encoding="utf-8"))
                    if isinstance(loaded, dict):
                        data = loaded
                except Exception:
                    data = None
            if data is not None:
                accounts.append(self._account_summary("default", data))
                seen.add("default")

        if SAVES_DIR.is_dir():
            for p in sorted(SAVES_DIR.glob("*.json")):
                acc_id = p.stem
                if not acc_id or acc_id in seen:
                    continue
                data = None
                if acc_id == self.account_id and hasattr(self, "state") and isinstance(self.state, dict):
                    data = self.state
                else:
                    try:
                        loaded = json.loads(p.read_text(encoding="utf-8"))
                        if isinstance(loaded, dict):
                            data = loaded
                    except Exception:
                        data = None
                if data is not None:
                    accounts.append(self._account_summary(acc_id, data))
                    seen.add(acc_id)
        return accounts

    def switch_account(self, account_id: str = "", display_name: str = "", fresh: bool = False) -> dict:
        with self._lock:
            return self._switch_account_unlocked(account_id=account_id, display_name=display_name, fresh=fresh)

    def _switch_account_unlocked(self, account_id: str = "", display_name: str = "", fresh: bool = False) -> dict:
        if hasattr(self, "state") and isinstance(self.state, dict):
            self._save(force=True)

        raw_acc = str(account_id or "").strip()
        clean_name = re.sub(r"\s+", " ", str(display_name or "")).strip()[:12]

        if raw_acc == "default" or (not raw_acc and not clean_name and not fresh):
            self.account_id = "default"
            self.save_path = SAVE_FILE
            if fresh:
                st = self._default_state()
                st["sword_drawn"] = False
                if clean_name:
                    st["name"] = clean_name
                self.state = st
                self._save(force=True)
            else:
                self.state = self._load()
            self.logged_out = False
            return self.snapshot()

        if raw_acc:
            acc_id = self._sanitize_account_id(raw_acc)
            if acc_id == "default":
                self.account_id = "default"
                self.save_path = SAVE_FILE
                if fresh:
                    st = self._default_state()
                    st["sword_drawn"] = False
                    if clean_name:
                        st["name"] = clean_name
                    self.state = st
                    self._save(force=True)
                else:
                    self.state = self._load()
                self.logged_out = False
                return self.snapshot()
            SAVES_DIR.mkdir(parents=True, exist_ok=True)
            target_path = SAVES_DIR / f"{acc_id}.json"
            self.account_id = acc_id
            self.save_path = target_path
            if fresh or not target_path.exists():
                st = self._default_state()
                st["sword_drawn"] = False
                if clean_name:
                    st["name"] = clean_name
                self.state = st
                self._save(force=True)
            else:
                self.state = self._load()
            self.logged_out = False
            return self.snapshot()

        SAVES_DIR.mkdir(parents=True, exist_ok=True)
        if clean_name:
            acc_id = self._slug_from_name(clean_name)
            target_path = SAVES_DIR / f"{acc_id}.json"
            self.account_id = acc_id
            self.save_path = target_path
            if not fresh and target_path.exists():
                self.state = self._load()
            else:
                st = self._default_state()
                st["name"] = clean_name
                st["sword_drawn"] = False
                self.state = st
                self._save(force=True)
            self.logged_out = False
            return self.snapshot()

        # fresh=True with no account_id and no display_name: generate unique guest_<hex4>
        acc_id = f"guest_{secrets.token_hex(2)}"
        while (SAVES_DIR / f"{acc_id}.json").exists():
            acc_id = f"guest_{secrets.token_hex(2)}"
        self.account_id = acc_id
        self.save_path = SAVES_DIR / f"{acc_id}.json"
        st = self._default_state()
        st["sword_drawn"] = False
        self.state = st
        self._save(force=True)
        self.logged_out = False
        return self.snapshot()

    def logout(self) -> dict:
        with self._lock:
            if hasattr(self, "state") and isinstance(self.state, dict):
                self._save(force=True)
            self.logged_out = True
            return {
                "ok": True,
                "authenticated": False,
                "accounts": (
                    self.list_accounts()
                    if (not MULTI_SESSION or os.environ.get("SWORDIDLE_LOCAL_DEV") == "1")
                    else []
                ),
            }

    def _evolution_info(self) -> dict:
        st = self.state
        fs = st["flying_sword"]
        r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
        max_l = _BC.realm_layers(r_stage)
        sub = max(1, min(max_l, int(st.get("sub_layer", 1))))
        wield_sec = int(float(st.get("wield_seconds", 0.0)))
        sense_now = int(st.get("spirit_sense", 0))
        sense_target = 120
        realm_nm = REALMS[r_stage]["name"]
        art_lv = max(1, int(fs.get("sword_art_lv", 1)))
        art_info = _BC.sword_art_tier_info(art_lv)

        if r_stage == 0:
            stage_key = "mortal_embryo"
            stage_label = "炼体 · 人 + 剑胚"
            stage_desc = f"炼体{_BC.layer_cn(sub)}层：凡躯淬剑胚，修习《凡胎淬剑诀》({art_info['tier_short']} Lv.{art_lv})，圆满渡劫破炼气！"
        elif r_stage == 1:
            stage_key = "mortal_sense"
            stage_label = "炼气 · 灵剑蕴识"
            stage_desc = f"炼气{_BC.layer_cn(sub)}层：已择本命飞剑道统（{art_info['tier_name']} Lv.{art_lv}），蕴养剑识（{min(sense_now, sense_target)}/{sense_target}）以待筑基化形！"
        else:
            stage_key = "sword_unity"
            stage_label = f"{realm_nm} · 人剑合一"
            stage_desc = f"{realm_nm}{_BC.layer_cn(sub)}层：剑灵出世，人剑合一！本命飞剑功法达「{art_info['tier_name']} Lv.{art_lv}」。"

        assist_lv = sub if r_stage == 0 else 9
        assist_interval_ms = max(1500, 3600 - (assist_lv - 1) * 240)
        assist_power_pct = 60 + assist_lv * 10

        sk_arc = (r_stage >= 1) or (sub >= 4) or (art_lv >= 3)
        sk_dragon = (r_stage >= 1) or (sub >= 7) or (art_lv >= 6)
        sk_wheel = (r_stage >= 2) or (r_stage == 1 and (sub >= 5 or art_lv >= 10))
        skills = [
            {
                "id": "arc",
                "name": "青霜弧斩",
                "unlocked": sk_arc,
                "desc": "扩大横扫水墨剑气范围，强化飞剑普攻挥斩",
                "unlock_hint": "炼体四层或飞剑功法 Lv.3 解锁",
            },
            {
                "id": "dragon",
                "name": "游龙穿刺",
                "unlocked": sk_dragon,
                "desc": "飞剑化作游龙剑影穿刺强敌，附加破防剑意",
                "unlock_hint": "炼体七层 / 炼气境 或 功法 Lv.6 领悟",
            },
            {
                "id": "wheel",
                "name": "回旋剑轮",
                "unlocked": sk_wheel,
                "desc": "生出护体剑轮环绕御敌，兼顾输出与守御",
                "unlock_hint": "炼气五层 / 筑基境 或 灵品剑诀 Lv.10 领悟",
            },
        ]

        return {
            "stage_key": stage_key,
            "stage_label": stage_label,
            "stage_desc": stage_desc,
            "realm_stage": r_stage,
            "sub_layer": sub,
            "max_layer": max_l,
            "wield_seconds": wield_sec,
            "is_body_temper": bool(REALMS[r_stage].get("is_body_temper", False)),
            "sword_art": art_info,
            "embryo_assist": {
                "active": True,
                "lv": assist_lv,
                "interval_ms": assist_interval_ms,
                "power_pct": assist_power_pct,
            },
            "skills": skills,
            "unlocked_skill_ids": [s["id"] for s in skills if s["unlocked"]],
            "spirit_sense": {
                "active": r_stage >= 1,
                "current": min(sense_now, sense_target) if r_stage < INCARNATE_UNLOCK_STAGE else sense_target,
                "raw": sense_now,
                "target": sense_target,
                "ready": sense_now >= sense_target or r_stage >= INCARNATE_UNLOCK_STAGE,
                "awakened": r_stage >= INCARNATE_UNLOCK_STAGE,
            },
        }

    def _grant_sword_art_xp(self, amount: int) -> int:
        fs = self.state["flying_sword"]
        gain = max(0, int(amount))
        if gain <= 0:
            return 0
        art_lv = max(1, int(fs.get("sword_art_lv", 1)))
        art_xp = max(0, int(fs.get("sword_art_xp", 0))) + gain
        prev_tier = _BC.sword_art_tier_info(art_lv)["tier_name"]
        while art_lv < 60:
            need = _BC.sword_art_xp_need(art_lv)
            if art_xp < need:
                break
            art_xp -= need
            art_lv += 1
        fs["sword_art_lv"] = art_lv
        fs["sword_art_xp"] = art_xp
        new_tier = _BC.sword_art_tier_info(art_lv)["tier_name"]
        if new_tier != prev_tier:
            self._log(f"⚔️ 本命飞剑功法蜕变！晋阶「{new_tier}」Lv.{art_lv}，剑诀威能与冷却全面跃升！")
        return gain

    def _class_spec(self) -> dict | None:
        cid = self.state.get("class_spec")
        return CLASS_SPECS.get(str(cid)) if cid else None

    def _active_school(self) -> dict:
        spec = self._class_spec()
        return spec if spec else DEFAULT_BODY_SCHOOL

    def _heal_player_hp(self, stats: dict, heal_pct: float = 0.0, shield_pct: float = 0.0) -> tuple[int, int]:
        st = self.state
        max_hp = max(1, int(stats["max_hp"]))
        raw_hp = st.get("hp")
        cur_hp = max_hp if raw_hp is None else max(1, min(max_hp, int(raw_hp)))
        heal_amt = max(0, int(round(max_hp * (float(heal_pct) / 100.0)))) if heal_pct > 0 else 0
        et_h = st.get("endless_active")
        if heal_amt > 0 and isinstance(et_h, dict) and et_h.get("mode") == "tower" and "miasma" in (et_h.get("affixes") or []):
            heal_amt = max(1, int(round(heal_amt * 0.70)))
        if heal_amt > 0:
            cur_hp = min(max_hp, cur_hp + heal_amt)
        st["hp"] = cur_hp
        shield_amt = max(0, int(round(max_hp * (float(shield_pct) / 100.0)))) if shield_pct > 0 else 0
        if shield_amt > 0:
            st["shield"] = min(max_hp, max(int(st.get("shield", 0)), shield_amt))
        return heal_amt, shield_amt

    def _roll_basic_slash(self, stats: dict, is_boss_or_elite: bool = False) -> dict:
        st = self.state
        school = self._active_school()
        basic = school["skills"]["basic"]
        sid = school["id"]
        set_totals = self._active_set_bonuses()["totals"]

        base_hit = random.randint(stats["dc_min"], stats["dc_max"])
        art_mult = float(stats.get("sword_art_mult", 1.0))
        dmg_mult = float(basic.get("mult", 1.0)) * art_mult * (1.0 + float(set_totals["basic_dmg_pct"]) / 100.0)

        crit_chance = float(stats["crit_rate"]) / 100.0
        if sid == "mage_ctrl":
            crit_chance = min(0.95, crit_chance + 0.08)
        crit_hit = random.random() < crit_chance
        crit_mult = max(1.5, float(stats["crit_dmg"]) / 100.0) if crit_hit else 1.0

        if sid == "war_dps" and is_boss_or_elite:
            dmg_mult *= 1.18
        elif sid == "priest_dps":
            dmg_mult *= 1.15

        dmg = max(1, int(round(base_hit * dmg_mult * crit_mult)))

        # Real lifesteal from gear + sets + tank/healer school
        ls_pct = float(stats.get("lifesteal", 0.0))
        heal_pct = 0.0
        shield_pct = 0.0
        if sid == "war_tank":
            heal_pct += 2.5
            shield_pct += 3.0
        elif sid == "priest_heal":
            heal_pct += 4.0
        heal_amt, shield_amt = self._heal_player_hp(stats, heal_pct=heal_pct, shield_pct=shield_pct) if (heal_pct > 0 or shield_pct > 0) else (0, 0)
        if ls_pct > 0.0:
            ls_heal = max(1, int(round(dmg * (ls_pct / 100.0))))
            max_hp = max(1, int(stats["max_hp"]))
            cur_hp = max_hp if st.get("hp") is None else max(1, min(max_hp, int(st["hp"])))
            st["hp"] = min(max_hp, cur_hp + ls_heal)
            heal_amt += ls_heal

        base_intent = 8 if sid == "mage_dps" else 6
        intent_gain = max(1, int(round(base_intent * (1.0 + float(set_totals["intent_gain_pct"]) / 100.0))))
        st["sword_intent_charge"] = min(100, int(st.get("sword_intent_charge", 0)) + intent_gain)

        return {
            "dmg": dmg,
            "crit": crit_hit,
            "school_id": sid,
            "vfx_style": school["vfx_style"],
            "basic_name": basic["name"],
            "basic_tag": basic["tag"],
            "heal_amt": heal_amt,
            "shield_amt": shield_amt,
            "intent_gain": intent_gain,
        }

    def _ally_power(self, ally: dict) -> int:
        rs = max(0, min(len(REALMS) - 1, int(ally.get("realm_stage", 0))))
        sub = max(1, min(_BC.realm_layers(rs), int(ally.get("sub_layer", 1))))
        hp, atk, df = _BC.stage_base_stats(rs, sub)
        base_p = int(atk * 11 + df * 5 + hp * 0.5)
        spec = CLASS_SPECS.get(ally.get("spec_id", ""), {})
        return max(100, int(base_p * (1.0 + (spec.get("atk_pct", 10) + spec.get("hp_pct", 10)) / 260.0)))

    def _party_synergy(self) -> dict:
        st = self.state
        allies = list(st.get("party_allies") or [])[:4]
        p_spec = self._class_spec()
        specs = ([p_spec] if p_spec else []) + [CLASS_SPECS[a["spec_id"]] for a in allies if a.get("spec_id") in CLASS_SPECS]
        archetypes = {s["archetype"] for s in specs}
        has_war = "warrior" in archetypes
        has_mage = "mage" in archetypes
        has_priest = "priest" in archetypes
        trinity = has_war and has_mage and has_priest

        has_tank = any(s["id"] == "war_tank" for s in specs)
        has_ctrl = any(s["id"] == "mage_ctrl" for s in specs)
        has_heal = any(s["id"] == "priest_heal" for s in specs)
        has_debuff = any(s["id"] == "priest_dps" for s in specs)

        team_atk_pct = min(35, int(round(sum(int(s.get("team_dmg_pct", 0)) for s in specs) * 0.5)) + (12 if trinity else 0))
        team_dr_pct = min(30, int(round(sum(int(s.get("team_dr_pct", 0)) for s in specs) * 0.6)))
        team_heal_pct = min(30, int(round(sum(int(s.get("team_heal_pct", 0)) for s in specs) * 0.6)))
        offline_bonus_pct = min(35, len(allies) * 5 + (12 if trinity else 0))

        tags = []
        if trinity:
            tags.append("⚔️ 三才剑阵 (攻守疗齐备 · 攻+25% · 离线+30%)")
        if has_tank:
            tags.append("🛡️ 玄盾护阵 (全队承伤-30%)")
        if has_ctrl:
            tags.append("☯️ 太虚定身阵 (妖潮定身 · 攻+20%)")
        if has_heal:
            tags.append("❀ 青莲灵泉 (持续群疗护盾)")
        if has_debuff:
            tags.append("🔥 镇魔破甲符 (妖王易伤+18%)")

        return {
            "count": 1 + len(allies),
            "max": 5,
            "trinity": trinity,
            "has_warrior": has_war,
            "has_mage": has_mage,
            "has_priest": has_priest,
            "has_tank": has_tank,
            "has_ctrl": has_ctrl,
            "has_heal": has_heal,
            "has_debuff": has_debuff,
            "team_atk_pct": team_atk_pct,
            "team_dr_pct": team_dr_pct,
            "team_heal_pct": team_heal_pct,
            "offline_bonus_pct": offline_bonus_pct,
            "max_offline_bonus_pct": MAX_OFFLINE_BONUS_PCT,
            "tags": tags,
        }

    def _party_info(self, stats: dict) -> dict:
        st = self.state
        syn = self._party_synergy()
        cn = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"]
        allies_out = []
        recruited_ids = set()
        squad_power = int(stats["power"])
        for a in list(st.get("party_allies") or [])[:4]:
            recruited_ids.add(a["id"])
            sp = CLASS_SPECS.get(a.get("spec_id", "war_tank"), CLASS_SPECS["war_tank"])
            rs = max(0, min(len(REALMS) - 1, int(a.get("realm_stage", 0))))
            sub = max(1, min(_BC.realm_layers(rs), int(a.get("sub_layer", 1))))
            ap = self._ally_power(a)
            squad_power += ap
            allies_out.append({
                "id": a["id"],
                "name": a["name"],
                "spec_id": sp["id"],
                "spec_name": sp["name"],
                "archetype": sp["archetype"],
                "archetype_name": sp["archetype_name"],
                "role": sp["role"],
                "sword_shape": sp["sword_shape"],
                "sword_title": sp["sword_title"],
                "color": sp["color"],
                "skill_name": sp["skill_name"],
                "realm_stage": rs,
                "sub_layer": sub,
                "realm_name": f"{REALMS[rs]['name']}·{_BC.layer_cn(sub)}层",
                "power": ap,
            })

        roster_out = []
        for r in ALLY_ROSTER:
            sp = CLASS_SPECS[r["spec_id"]]
            roster_out.append({
                "id": r["id"],
                "name": r["name"],
                "bio": r["bio"],
                "spec_id": sp["id"],
                "spec_name": sp["name"],
                "archetype": sp["archetype"],
                "archetype_name": sp["archetype_name"],
                "role": sp["role"],
                "sword_shape": sp["sword_shape"],
                "sword_title": sp["sword_title"],
                "color": sp["color"],
                "skill_name": sp["skill_name"],
                "recruited": r["id"] in recruited_ids,
            })

        return {
            **syn,
            "squad_power": squad_power,
            "allies": allies_out,
            "roster": roster_out,
        }

    def _affinity_stats(self) -> tuple[int, int, int]:
        aff = max(0, int(self.state.get("spirit_affinity", 0)))
        aff_lv = min(20, 1 + (aff // 40))
        aff_atk_pct = min(25, (aff_lv - 1) * 1 + (aff_lv // 3))
        return aff, aff_lv, aff_atk_pct

    def _spirit_bond_info(self) -> dict:
        st = self.state
        fs = st["flying_sword"]
        affinity, aff_lv, atk_bonus_pct = self._affinity_stats()
        next_affinity = aff_lv * 40 if aff_lv < 20 else max(affinity, 760)
        inv = st.setdefault("spirit_gifts_inv", {"lotus_dew": 2, "crimson_fruit": 1, "sword_tea": 1, "star_jade": 0})
        for gid in SPIRIT_GIFTS:
            inv.setdefault(gid, 0)
        gifts_out = [
            {
                **g,
                "count": int(inv.get(g["id"], 0)),
            }
            for g in SPIRIT_GIFTS.values()
        ]
        claimed_set = set(st.get("spirit_stories_claimed") or [])
        stories_out = [
            {
                **s,
                "unlocked": affinity >= int(s["need_aff"]),
                "claimed": s["id"] in claimed_set,
            }
            for s in SPIRIT_STORIES
        ]
        form = str(fs.get("spirit_form") or "embryo")
        if form not in SPIRIT_ACTIVE_SKILLS:
            form = "embryo"
        school = self._active_school()
        sk = school["skills"]["skill"]
        set_totals = self._active_set_bonuses()["totals"]
        art_info = _BC.sword_art_tier_info(int(fs.get("sword_art_lv", 1)))
        cd_sec = max(
            2.5,
            round(float(sk.get("cd_sec", SPIRIT_SKILL_COOLDOWN)) - float(set_totals["skill_cd_red"]) - float(art_info["cd_red_sec"]), 2),
        )
        now = time.time()
        elapsed = now - float(st.get("last_spirit_skill_ts", 0.0))
        raw_rem = max(0.0, cd_sec - elapsed)
        ready = raw_rem <= 0.0
        ready_in = 0.0 if ready else max(0.1, round(raw_rem, 1))
        return {
            "affinity": affinity,
            "affinity_lv": aff_lv,
            "next_affinity": next_affinity,
            "atk_bonus_pct": atk_bonus_pct,
            "inventory": {gid: int(inv.get(gid, 0)) for gid in SPIRIT_GIFTS},
            "gifts": gifts_out,
            "stories": stories_out,
            "active_skill": {
                "form": form,
                "school_id": school["id"],
                "vfx_style": school["vfx_style"],
                "id": sk["id"],
                "name": sk["name"],
                "tag": sk["tag"],
                "effect": sk["effect"],
                "desc": sk["desc"],
                "mult": sk["mult"],
                "freeze_sec": float(sk.get("freeze_sec", 0.0)),
                "heal_pct": float(sk.get("heal_pct", 0.0)),
                "shield_pct": float(sk.get("shield_pct", 0.0)),
                "armor_break_pct": float(sk.get("armor_break_pct", 0.0)),
                "cleared": int(sk.get("cleared", 5)),
                "cooldown_sec": cd_sec,
                "ready_in": ready_in,
                "ready": ready,
            },
        }

    def _unlock_codex(self, bucket: str, entry_id: str) -> bool:
        if not entry_id:
            return False
        lst = self.state.setdefault(bucket, [])
        if entry_id not in lst:
            lst.append(entry_id)
            return True
        return False

    def _endless_trial_info(self) -> dict:
        return _TW.build_tower_info(self)

    def _codex_info(self) -> dict:
        st = self.state
        unlocked_mobs = set(st.get("codex_mobs") or [])
        unlocked_swords = set(st.get("codex_swords") or [])
        unlocked_advs = set(st.get("codex_adventures") or [])
        claimed_set = set(st.get("codex_milestones_claimed") or [])

        mobs = []
        for area_id, a in AREAS.items():
            mobs.append({
                "id": area_id,
                "name": a["name"],
                "mob_realm": str(a.get("mob_realm", a.get("lv", ""))),
                "mob_realm_stage": int(a.get("mob_realm_stage", a.get("req_stage", 0))),
                "realm_name": str(a.get("mob_realm", a.get("lv", ""))),
                "realm_stage": int(a.get("mob_realm_stage", a.get("req_stage", 0))),
                "sub": f"{a['map']} · {a.get('mob_realm', a.get('lv', ''))}" + (" · 精英" if a["elite"] else ""),
                "map": a["map"],
                "biome_id": str(a.get("biome_id", "bamboo")),
                "species": str(a.get("species", "moss_stag")),
                "ring": int(a.get("ring", 1)),
                "elite": bool(a["elite"]),
                "boss": False,
                "unlocked": area_id in unlocked_mobs,
            })
        for b in SWORD_TOMB_BOSSES:
            mobs.append({
                "id": b["id"],
                "name": b["name"],
                "realm_name": str(b.get("realm_name", "")),
                "realm_stage": int(b.get("realm_stage", 2)),
                "sub": f"{b['title']} · {b.get('realm_name', '')}",
                "title": b["title"],
                "desc": b["desc"],
                "layer": int(b["layer"]),
                "species_p1": str(b.get("species_p1", "old_huai")),
                "species_p2": str(b.get("species_p2", "jade_qilin")),
                "true_form_name": str(b.get("true_form_name", b["name"])),
                "elite": False,
                "boss": True,
                "unlocked": b["id"] in unlocked_mobs,
            })

        swords = []
        for sp in CLASS_SPECS.values():
            swords.append({
                "id": sp["id"],
                "name": sp["sword_title"],
                "spec_name": sp["name"],
                "sub": f"{sp['archetype_name']} · {sp['role']} · {sp['name']}",
                "archetype": sp["archetype"],
                "archetype_name": sp["archetype_name"],
                "role": sp["role"],
                "sword_shape": sp["sword_shape"],
                "sword_title": sp["sword_title"],
                "color": sp["color"],
                "desc": sp["desc"],
                "unlocked": sp["id"] in unlocked_swords,
            })

        adventures = []
        for adv in ADVENTURE_POOL:
            adventures.append({
                "id": adv["id"],
                "name": adv["title"],
                "title": adv["title"],
                "tag": adv["tag"],
                "sub": adv["tag"],
                "desc": adv["desc"],
                "unlocked": adv["id"] in unlocked_advs,
            })

        unlocked_count = (
            sum(1 for x in mobs if x["unlocked"])
            + sum(1 for x in swords if x["unlocked"])
            + sum(1 for x in adventures if x["unlocked"])
        )
        total_count = len(mobs) + len(swords) + len(adventures)
        bonus_pct = min(40, unlocked_count)

        milestones = [
            {
                **m,
                "unlocked": unlocked_count >= int(m["need"]),
                "claimed": m["id"] in claimed_set,
            }
            for m in CODEX_MILESTONES
        ]

        return {
            "unlocked_count": unlocked_count,
            "total_count": total_count,
            "bonus_pct": bonus_pct,
            "mobs": mobs,
            "swords": swords,
            "adventures": adventures,
            "milestones": milestones,
        }

    def _finish_endless_trial(self, reason: str = "timeout") -> dict | None:
        st = self.state
        et = st.get("endless_active")
        if not et:
            return st.get("last_trial_outcome")
        st["endless_active"] = None
        tw = _TW.ensure_tower_state(st)
        floor = int(et.get("floor", max(1, int(tw.get("max_floor", 0)) + 1)))
        g_name = str(et.get("name") or "镇塔守卫")
        rem_hp = max(1, int(et.get("hp", 1)))
        max_hp = max(1, int(et.get("max_hp", 1)))
        reason_lbl = {
            "timeout": "时限已至",
            "retreat": "主动撤出",
            "hp_low": "气血告急",
            "heaven_annihilate": "天道压制天劫镇杀",
        }.get(reason, "挑战中止")
        outcome = {
            "id": secrets.token_hex(4),
            "mode": "tower",
            "victory": False,
            "reason": reason,
            "reason_label": reason_lbl,
            "floor": floor,
            "guardian_name": g_name,
            "remain_hp": rem_hp,
            "max_hp": max_hp,
            "max_floor": int(tw.get("max_floor", 0)),
            "gold": 0,
            "dan_sui": 0,
            "xianyu": 0,
            "spirit": 0,
            "exp": 0,
            "items": [],
            "at": time.time(),
        }
        st["last_trial_outcome"] = outcome
        self._log(f"🗼 通天塔第 {floor} 层「{g_name}」挑战止步（{reason_lbl}，余血 {rem_hp:,}/{max_hp:,}），整备构筑后再登塔！")
        return outcome

    @staticmethod
    def _default_junk_vault() -> dict:
        return {
            "count": 0,
            "gold_value": 0,
            "spirit_value": 0,
            "by_tier": {},
            "auto_sort": True,
        }

    def _ensure_junk_vault(self, st: dict | None = None) -> dict:
        target = st if st is not None else self.state
        jv = target.get("junk_vault")
        if not isinstance(jv, dict):
            jv = self._default_junk_vault()
            target["junk_vault"] = jv
        jv["count"] = max(0, int(jv.get("count", 0)))
        jv["gold_value"] = max(0, int(jv.get("gold_value", 0)))
        jv["spirit_value"] = max(0, int(jv.get("spirit_value", 0)))
        if not isinstance(jv.get("by_tier"), dict):
            jv["by_tier"] = {}
        else:
            jv["by_tier"] = {
                str(k): max(0, int(v))
                for k, v in jv["by_tier"].items()
                if int(v or 0) > 0
            }
        jv["auto_sort"] = bool(jv.get("auto_sort", True))
        return jv

    def _junk_summary(self) -> dict:
        jv = self._ensure_junk_vault(self.state)
        return {
            "count": int(jv["count"]),
            "gold_value": int(jv["gold_value"]),
            "spirit_value": int(jv["spirit_value"]),
            "by_tier": dict(jv["by_tier"]),
            "auto_sort": bool(jv["auto_sort"]),
        }

    def _route_to_junk_vault(self, item: dict) -> dict:
        _ensure_item_affixes(item, fallback_stage=int(self.state.get("realm_stage", 0)))
        jv = self._ensure_junk_vault(self.state)
        jv["count"] += 1
        jv["gold_value"] += max(1, int(item.get("melt_gold", 25)))
        jv["spirit_value"] += max(1, int(item.get("melt_spirit", 24)))
        tier_label = str(item.get("tier") or "凡品")
        jv["by_tier"][tier_label] = int(jv["by_tier"].get(tier_label, 0)) + 1
        return jv

    def _default_room_code(self) -> str:
        digest = hashlib.sha256(str(getattr(self, "account_id", "default")).encode("utf-8")).hexdigest()[:4].upper()
        return f"青云-{digest}"

    def _default_squad_idle(self, area: str = "0:稻草人") -> dict:
        return {
            "mode": "solo",
            "room_code": self._default_room_code(),
            "target_area": area if area in AREAS else "0:稻草人",
            "rallied_once": False,
            "synergy_exp_pct": 20,
            "drop_scale": 0.65,
        }

    def _ensure_squad_idle(self, st: dict | None = None) -> dict:
        target = st if st is not None else self.state
        cur_area = str(target.get("area") or "0:稻草人")
        if cur_area not in AREAS:
            cur_area = "0:稻草人"
        sq = target.get("squad_idle")
        if not isinstance(sq, dict):
            sq = self._default_squad_idle(cur_area)
            target["squad_idle"] = sq
        sq["mode"] = "squad" if sq.get("mode") == "squad" else "solo"
        raw_rc = str(sq.get("room_code") or "").strip()[:12]
        sq["room_code"] = raw_rc if raw_rc else self._default_room_code()
        t_area = str(sq.get("target_area") or "").strip()
        sq["target_area"] = t_area if t_area in AREAS else cur_area
        sq["rallied_once"] = bool(sq.get("rallied_once", False))
        sq["synergy_exp_pct"] = max(0, int(sq.get("synergy_exp_pct", 20)))
        try:
            ds = float(sq.get("drop_scale", 0.65))
            if not math.isfinite(ds) or ds <= 0.0 or ds > 1.0:
                ds = 0.65
        except (TypeError, ValueError):
            ds = 0.65
        sq["drop_scale"] = round(ds, 2)
        return sq

    @staticmethod
    def _prune_squad_rooms_unlocked(now_ts: float) -> None:
        dead_rooms = []
        for rc, room in _SQUAD_ROOMS.items():
            mems = room.get("members") or {}
            expired_ids = [
                aid for aid, m in mems.items()
                if (now_ts - float(m.get("updated_at", 0.0))) > SQUAD_ROOM_TTL_SEC
            ]
            for aid in expired_ids:
                mems.pop(aid, None)
            if not mems:
                dead_rooms.append(rc)
            elif room.get("leader_id") not in mems:
                new_lid = next(iter(mems.keys()))
                room["leader_id"] = new_lid
                room["leader_name"] = str(mems[new_lid].get("name") or "队长")
        for rc in dead_rooms:
            _SQUAD_ROOMS.pop(rc, None)
        _JH_BOTS.ensure_jianghu_squad_rooms(_SQUAD_ROOMS, now_ts)

    def _leave_all_squad_rooms_unlocked(self, keep_code: str = "") -> None:
        aid = str(self.account_id)
        dead = []
        for rc, room in _SQUAD_ROOMS.items():
            if keep_code and rc == keep_code:
                continue
            mems = room.get("members") or {}
            if aid in mems:
                mems.pop(aid, None)
                if not mems:
                    dead.append(rc)
                elif room.get("leader_id") == aid:
                    new_lid = next(iter(mems.keys()))
                    room["leader_id"] = new_lid
                    room["leader_name"] = str(mems[new_lid].get("name") or "队长")
        for rc in dead:
            _SQUAD_ROOMS.pop(rc, None)

    def _build_self_squad_member_rec(self, now_ts: float) -> dict:
        st = self.state
        r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
        sub_l = max(1, min(_BC.realm_layers(r_stage), int(st.get("sub_layer", 1))))
        _, learned, _ = self._ensure_formations(st)
        c_spec = self._class_spec()
        _, role_lbl, _ = self._live_peer_role(c_spec)
        return {
            "account_id": str(self.account_id),
            "name": str(st.get("name") or self.account_id),
            "realm": f"{REALMS[r_stage]['name']}·{_BC.layer_cn(sub_l)}层",
            "realm_stage": r_stage,
            "power": int(st.get("last_power", 0) or 0),
            "role_label": role_lbl,
            "learned_formations": list(learned),
            "updated_at": now_ts,
        }

    def _sync_squad_room(self, force_remove: bool = False) -> None:
        st = self.state
        sq = self._ensure_squad_idle(st)
        now_ts = time.time()
        aid = str(self.account_id)
        with _SQUAD_ROOMS_LOCK:
            self._prune_squad_rooms_unlocked(now_ts)
            if force_remove or sq.get("mode") != "squad":
                self._leave_all_squad_rooms_unlocked()
                return
            rc = str(sq.get("room_code") or self._default_room_code())
            self._leave_all_squad_rooms_unlocked(keep_code=rc)
            room = _SQUAD_ROOMS.get(rc)
            rec = self._build_self_squad_member_rec(now_ts)
            if room is None:
                _SQUAD_ROOMS[rc] = {
                    "room_code": rc,
                    "leader_id": aid,
                    "leader_name": rec["name"],
                    "target_area": str(sq.get("target_area") or st.get("area") or "0:稻草人"),
                    "updated_at": now_ts,
                    "members": {aid: rec},
                }
            else:
                mems = room.setdefault("members", {})
                if aid not in mems and len(mems) >= SQUAD_MAX_MEMBERS:
                    # Room full: fall back to own room
                    own_rc = self._default_room_code()
                    sq["room_code"] = own_rc
                    _SQUAD_ROOMS[own_rc] = {
                        "room_code": own_rc,
                        "leader_id": aid,
                        "leader_name": rec["name"],
                        "target_area": str(sq.get("target_area") or st.get("area") or "0:稻草人"),
                        "updated_at": now_ts,
                        "members": {aid: rec},
                    }
                    return
                mems[aid] = rec
                room["updated_at"] = now_ts
                if room.get("leader_id") == aid:
                    room["leader_name"] = rec["name"]
                    room["target_area"] = str(sq.get("target_area") or st.get("area") or room.get("target_area") or "0:稻草人")

    def _real_squad_members(self) -> list[dict]:
        st = self.state
        sq = self._ensure_squad_idle(st)
        if sq.get("mode") != "squad":
            return []
        self._sync_squad_room()
        rc = str(sq.get("room_code") or "")
        aid = str(self.account_id)
        now_ts = time.time()
        with _SQUAD_ROOMS_LOCK:
            room = _SQUAD_ROOMS.get(rc)
            if not room:
                return []
            lid = str(room.get("leader_id") or "")
            out = []
            for mid, m in (room.get("members") or {}).items():
                out.append({
                    "account_id": str(mid),
                    "name": str(m.get("name") or "道友"),
                    "realm": str(m.get("realm") or "炼体·一层"),
                    "realm_stage": int(m.get("realm_stage", 0)),
                    "power": int(m.get("power", 0)),
                    "role_label": str(m.get("role_label") or "剑修"),
                    "learned_formations": list(m.get("learned_formations") or []),
                    "is_leader": str(mid) == lid,
                    "is_self": str(mid) == aid,
                    "online": (now_ts - float(m.get("updated_at", 0.0))) <= 90.0,
                })
        out.sort(key=lambda x: (0 if x["is_leader"] else 1, 0 if x["is_self"] else 1, -x["power"]))
        return out[:SQUAD_MAX_MEMBERS]

    def _real_squad_exp_pct(self, st: dict | None = None) -> int:
        target = st if st is not None else self.state
        sq = self._ensure_squad_idle(target)
        if sq.get("mode") != "squad":
            return 0
        mems = self._real_squad_members() if target is self.state else []
        cnt = len(mems)
        if cnt < 2:
            return 0
        bonus_table = {2: 10, 3: 15, 4: 20, 5: 25}
        return bonus_table.get(min(5, cnt), 25)

    def _squad_idle_info(self, unlocks: dict | None = None) -> dict:
        sq = self._ensure_squad_idle(self.state)
        squad_active = bool(sq.get("mode") == "squad")
        now_ts = time.time()
        if squad_active:
            self._sync_squad_room()
        members = self._real_squad_members() if squad_active else []
        member_count = len(members) if squad_active else 1
        real_exp_pct = self._real_squad_exp_pct()
        cur_rc = str(sq["room_code"])
        is_leader = True
        open_rooms: list[dict] = []
        with _SQUAD_ROOMS_LOCK:
            self._prune_squad_rooms_unlocked(now_ts)
            cur_room = _SQUAD_ROOMS.get(cur_rc)
            if cur_room:
                is_leader = str(cur_room.get("leader_id") or "") == str(self.account_id)
            for rc, room in _SQUAD_ROOMS.items():
                m_dict = room.get("members") or {}
                if not m_dict:
                    continue
                t_area = str(room.get("target_area") or "0:稻草人")
                a_spec = AREAS.get(t_area, AREAS["0:稻草人"])
                open_rooms.append({
                    "room_code": rc,
                    "leader_name": str(room.get("leader_name") or "队长"),
                    "target_area": t_area,
                    "area_name": f"{a_spec.get('map', '')}·{a_spec.get('name', '')}".strip("·"),
                    "member_count": len(m_dict),
                    "max_members": SQUAD_MAX_MEMBERS,
                    "is_mine": squad_active and rc == cur_rc,
                })
        open_rooms.sort(key=lambda r: (0 if r["is_mine"] else 1, -r["member_count"], r["room_code"]))
        return {
            "mode": sq["mode"],
            "squad_active": squad_active,
            "room_code": cur_rc,
            "target_area": sq["target_area"] or self.state.get("area", "0:稻草人"),
            "rallied_once": bool(sq.get("rallied_once", False)),
            "system_assist_allowed": False,
            "member_count": member_count,
            "max_members": SQUAD_MAX_MEMBERS,
            "is_leader": is_leader,
            "members": members,
            "open_rooms": open_rooms[:8],
            "synergy_exp_pct": real_exp_pct,
            "drop_scale": float(sq.get("drop_scale", 0.65)),
        }

    @staticmethod
    def _live_peer_role(c_spec: dict | None) -> tuple[str, str, str]:
        if not isinstance(c_spec, dict):
            return ("aoe", "群剑", "青莲剑诀")
        sid = str(c_spec.get("id") or "")
        skill = str(c_spec.get("skill_name") or "青莲剑诀")
        if sid == "war_tank":
            return ("tank", "护盾", skill)
        if sid == "priest_heal":
            return ("healer", "治疗", skill)
        if sid in ("war_dps", "priest_dps"):
            return ("burst", "爆发", skill)
        return ("aoe", "群剑", skill)

    def _feature_unlocks(self, st: dict | None = None, df: dict | None = None) -> dict:
        target = st if st is not None else self.state
        r_stage = max(0, min(len(REALMS) - 1, int(target.get("realm_stage", 0))))
        sub_layer = max(1, int(target.get("sub_layer", 1)))
        kills = max(int(target.get("kills", 0)), int((target.get("zone") or {}).get("kills", 0)))
        forge_lv = int((target.get("flying_sword") or {}).get("forge_lv", 0))
        bag_done = bool(target.get("guide_bag_done", False)) or len(target.get("worn") or {}) >= 3
        tomb_cleared = max(int(target.get("tomb_cleared", 0)), int((target.get("sword_tomb") or {}).get("cleared", 0)))
        dongfu_done = bool(target.get("guide_dongfu_done", False))
        rallied_once = bool((target.get("squad_idle") or {}).get("rallied_once", False))
        party_cnt = len(target.get("party_allies") or []) + 1
        has_school = bool(target.get("class_spec"))

        # Progressive Disclosure aligned with Guide8 (xxidle Minute-0 onboarding):
        # 1) Start (炼体1层): 修行(本命飞剑/吐纳/剑脉) + 洞府(采药/伐木/采矿/炼丹/锻造) + 行囊(行囊+灵仓) + 历练 + 设置 ALL unlocked!
        # 2) 炼气境 (Stage 1): 解锁【六大飞剑道统功法】+【山海灵境】+【协作秘境】+【剑冢妖王(分重按境解锁)】
        # 3) 筑基境 (Stage 2): 解锁【剑灵化形/羁绊/人剑合一】+【藏经阁/分魂】+【同门组队】+【无尽试炼】
        cultivate = True
        sword_forge = True
        dongfu = True
        dongfu_farm = True
        dongfu_alchemy = True
        dongfu_craft = True
        sword_tomb = bool(r_stage >= 1 or tomb_cleared >= 1)
        spirit_realms = bool(r_stage >= 1)
        sword_school = bool(r_stage >= SCHOOL_UNLOCK_STAGE or has_school)
        dongfu_library = bool(r_stage >= INCARNATE_UNLOCK_STAGE)
        squad = True
        spirit_bond = bool(r_stage >= INCARNATE_UNLOCK_STAGE)
        advanced = bool(r_stage >= INCARNATE_UNLOCK_STAGE)
        all_unlocked = bool(
            cultivate
            and sword_tomb
            and dongfu
            and dongfu_farm
            and dongfu_alchemy
            and dongfu_craft
            and dongfu_library
            and spirit_realms
            and sword_school
            and squad
            and spirit_bond
            and advanced
        )

        return {
            "adventure_solo": True,
            "bag": True,
            "settings": True,
            "sword_forge": sword_forge,
            "cultivate": cultivate,
            "sword_tomb": sword_tomb,
            "dongfu": dongfu,
            "dongfu_farm": dongfu_farm,
            "dongfu_alchemy": dongfu_alchemy,
            "dongfu_craft": dongfu_craft,
            "dongfu_library": dongfu_library,
            "spirit_realms": spirit_realms,
            "sword_school": sword_school,
            "squad": squad,
            "spirit_bond": spirit_bond,
            "advanced": advanced,
            "all_unlocked": all_unlocked,
            "hints": {
                "cultivate": "先在【历练】斩妖 3 只或穿戴首件法器，即可开启【修行】本命飞剑！",
                "sword_forge": "斩妖 3 只或穿戴法器后开启【本命淬剑】",
                "dongfu": "将本命飞剑淬炼至 +1（或炼体四层），即可开辟【洞府】种药炼丹！",
                "dongfu_farm": "淬剑 +1 或炼体四层解锁【仙田种药】",
                "dongfu_alchemy": "淬剑 +1 或炼体四层解锁【丹房炼丹】",
                "sword_tomb": "突破至【炼气境】解锁【剑冢妖王】分重限时挑战",
                "dongfu_craft": "突破至【炼气境】解锁【炼器工坊】灵材锻造",
                "spirit_realms": "突破至【炼气境】解锁【山海灵境】秘境副本",
                "sword_school": "突破至【炼气境】解锁【六大飞剑道统功法】",
                "dongfu_library": "突破至【筑基境】解锁【藏经阁】与【剑灵分魂】",
                "squad": "突破至【筑基境】解锁【同门剑阵】共战妖潮",
                "spirit_bond": "突破至【筑基境】解锁【剑灵化形】与人剑合一",
                "advanced": "突破至【筑基境】解锁【无尽试炼】与全部高阶系统",
            },
            "short_tags": {
                "cultivate": "3斩启",
                "dongfu": "淬剑启",
                "dongfu_farm": "淬剑启",
                "dongfu_alchemy": "淬剑启",
                "sword_tomb": "金丹启",
                "dongfu_craft": "炼气启",
                "spirit_realms": "炼气启",
                "sword_school": "炼气启",
                "dongfu_library": "筑基启",
                "squad": "筑基启",
                "spirit_bond": "筑基启",
                "advanced": "筑基启",
            },
        }

    def _unlocks_info(self, st: dict, df: dict) -> dict:
        return self._feature_unlocks(st, df)

    def _guide_info(self) -> dict:
        st = self.state
        fs = st["flying_sword"]
        worn = st.get("worn") or {}
        df = self._ensure_dongfu(st)
        sq = self._ensure_squad_idle(st)
        claimed_raw = st.get("guide_claimed")
        if not isinstance(claimed_raw, list):
            claimed_raw = []
            st["guide_claimed"] = claimed_raw
        claimed_set = {str(x) for x in claimed_raw}

        kills = max(int(st.get("kills", 0)), int((st.get("zone") or {}).get("kills", 0)))
        forge_lv = int(fs.get("forge_lv", 0))
        r_stage = int(st.get("realm_stage", 0))
        bag_done = (
            bool(st.get("guide_bag_done", False))
            or len(worn) >= 3
            or any(
                isinstance(it, dict) and not str(it.get("id", "")).startswith("init-")
                for it in worn.values()
            )
        )
        dl = self._ensure_life_queues(st)
        dongfu_done = (
            bool(st.get("guide_dongfu_done", False))
            or bool(dl["herbs_queue"].get("running"))
            or bool(dl["alchemy_queue"].get("running"))
            or int(dl["herbs_queue"].get("total_produced", 0)) > 0
            or int(dl["alchemy_queue"].get("total_produced", 0)) > 0
        )
        tomb_done = int(st.get("tomb_cleared", 0)) >= 1
        school_done = bool(st.get("class_spec")) or r_stage >= 1

        raw_steps = [
            {
                "id": "g1_solo",
                "route": "历练启程",
                "title": "① 择地出城 · 斩妖掉装",
                "desc": "打开【历练】出城斩妖 3 只，感受真实承伤与自动回血续航",
                "target": "adventure_solo",
                "done": kills >= 3,
                "reward_gold": 45,
            },
            {
                "id": "g2_bag",
                "route": "法器武装",
                "title": "② 整理行囊 · 穿戴法器",
                "desc": "打开【行囊】穿戴青竹法器，提升攻防气血与词条",
                "target": "bag",
                "done": bag_done,
                "reward_gold": 65,
            },
            {
                "id": "g3_forge",
                "route": "飞剑淬炼",
                "title": "③ 本命淬剑 · 精进功法",
                "desc": "打开【修行】淬炼本命飞剑至 +1，积累飞剑功法熟练度",
                "target": "cultivate",
                "done": forge_lv >= 1,
                "reward_gold": 90,
            },
            {
                "id": "g4_dongfu",
                "route": "洞府炼丹",
                "title": "④ 洞府种药 · 起炉炼丹",
                "desc": "前往【洞府】开启种药或炼丹持续队列，自给止血散与晋阶丹",
                "target": "dongfu",
                "done": dongfu_done,
                "reward_gold": 120,
            },
            {
                "id": "g5_squad",
                "route": "引气择道",
                "title": "⑤ 渡劫炼气 · 择飞剑道统",
                "desc": "炼体九层圆满后渡劫晋入【炼气境】，择定六大飞剑功法流派",
                "target": "ascend",
                "done": school_done,
                "reward_gold": 220,
            },
            {
                "id": "g6_ascend",
                "route": "剑冢镇妖",
                "title": "⑥ 勇闯剑冢 · 筑基人剑合一",
                "desc": "在【历练】斩杀剑冢一重妖王，迈向筑基境唤醒剑灵化形",
                "target": "adventure_solo",
                "done": tomb_done or r_stage >= 2,
                "reward_gold": 360,
            },
        ]
        steps = []
        for s in raw_steps:
            sid = s["id"]
            claimed = sid in claimed_set
            done = bool(s["done"])
            rew_gold = int(s["reward_gold"])
            steps.append({
                **s,
                "reward_text": f"灵金+{rew_gold}",
                "claimed": claimed,
                "can_claim": done and not claimed,
            })

        completed_count = sum(1 for s in steps if s["done"])
        claimable_count = sum(1 for s in steps if s["can_claim"])
        active_step = next((i for i, s in enumerate(steps) if not s["done"]), len(steps))
        return {
            "title": "新手问道六步",
            "dismissed": bool(st.get("guide_dismissed", False)),
            "completed_count": completed_count,
            "total_steps": len(steps),
            "active_step": active_step,
            "claimable_count": claimable_count,
            "claimed_ids": [s["id"] for s in steps if s["claimed"]],
            "steps": steps,
        }

    def _filter_world_chat_unlocked(self, sect_id: str, player_name: str, limit: int = 48) -> list[dict]:
        """Return chat messages visible to this player across nearby/world/sect/whisper channels."""
        out: list[dict] = []
        aid = str(self.account_id)
        sid = str(sect_id or "")
        pnm = str(player_name or "")
        for m in _WORLD_CHAT_LOG:
            ch = str(m.get("channel") or "nearby")
            if ch in ("nearby", "world"):
                out.append(m)
            elif ch == "sect":
                if sid and str(m.get("sect_id") or "") == sid:
                    out.append(m)
            elif ch == "whisper":
                if (
                    str(m.get("sender_id") or "") == aid
                    or str(m.get("target_id") or "") == aid
                    or (pnm and str(m.get("target_name") or "") == pnm)
                ):
                    out.append(m)
        return out[-limit:]

    def _build_peers(self, now: float | None = None) -> list[dict]:
        st = self.state
        # 剑冢妖王战为纯单人首领挑战，组队猎妖队友与同城道友均不参战、不进入妖王结界
        if st.get("boss_battle"):
            return []
        now_ts = time.time() if now is None else float(now)
        cur_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
        cn = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"]

        my_world_map = str(st.get("world_map") or ("fishing_village" if cur_stage <= 1 else "qingyun_world"))
        live_peers: list[dict] = []
        with _LIVE_PEERS_LOCK:
            expired = [pid for pid, rec in _LIVE_PEERS.items() if (now_ts - float(rec.get("updated_at", 0.0))) > PEER_TTL_SEC]
            for pid in expired:
                _LIVE_PEERS.pop(pid, None)
            for pid, rec in _LIVE_PEERS.items():
                if pid == self.account_id:
                    continue
                rec_map = str(rec.get("world_map") or "")
                if rec_map and rec_map != my_world_map:
                    continue
                live_peers.append({
                    "id": str(rec.get("id") or pid),
                    "name": str(rec.get("name") or "道友"),
                    "realm": str(rec.get("realm") or "淬皮境·一层"),
                    "realm_stage": int(rec.get("realm_stage", 0)),
                    "sword_shape": str(rec.get("sword_shape") or "lotus"),
                    "is_yujian": bool(rec.get("is_yujian", False)),
                    "wardrobe_skin": str(rec.get("wardrobe_skin") or "bamboo"),
                    "wardrobe_dyes": list(rec.get("wardrobe_dyes") or [0, 0, 0, 0, 0])[:5],
                    "world_map": rec_map or my_world_map,
                    "x": float(rec.get("x", 0.0)),
                    "z": float(rec.get("z", 0.0)),
                    "facing": float(rec.get("facing", 0.0)),
                    "slashing": bool(rec.get("slashing", False)),
                    "color": str(rec.get("color") or "#2b6b5c"),
                    "role": str(rec.get("role") or "aoe"),
                    "role_label": str(rec.get("role_label") or "群剑"),
                    "skill_name": str(rec.get("skill_name") or "青莲剑诀"),
                    "learned_formations": list(rec.get("learned_formations") or ["liangyi", "sancai"]),
                    "say_text": str(rec.get("say_text") or "") if (now_ts - float(rec.get("say_at", 0.0))) <= 7.5 else "",
                    "say_at": float(rec.get("say_at", 0.0)),
                    "is_live": True,
                })
                if len(live_peers) >= 16:
                    break

        # Real-player-only peer list in wild hunting / open world:
        # System AI allies are strictly reserved for 协作秘境 (coop_raid), never auto-filled in wild squads.
        peers = list(live_peers)
        seen_ids = {str(p.get("id") or "") for p in peers}
        sq = self._ensure_squad_idle(st)
        if sq.get("mode") == "squad":
            room_mems = self._real_squad_members()
            for idx, m in enumerate(room_mems):
                if m.get("is_self") or m["account_id"] in seen_ids:
                    continue
                if len(peers) >= 16:
                    break
                ang = now_ts * (0.32 + idx * 0.05) + idx * 1.6
                rad = 7.4 + idx * 1.0
                peers.append({
                    "id": str(m["account_id"]),
                    "name": str(m["name"]),
                    "realm": str(m["realm"]),
                    "realm_stage": int(m.get("realm_stage", 0)),
                    "sword_shape": "lotus",
                    "is_yujian": int(m.get("realm_stage", 0)) >= INCARNATE_UNLOCK_STAGE,
                    "wardrobe_skin": str(m.get("wardrobe_skin") or "bamboo"),
                    "wardrobe_dyes": list(m.get("wardrobe_dyes") or [0, 0, 0, 0, 0])[:5],
                    "world_map": my_world_map,
                    "x": round(math.cos(ang) * rad, 2),
                    "z": round(math.sin(ang * 0.85) * (rad * 0.78), 2),
                    "facing": round(math.atan2(-math.sin(ang), math.cos(ang * 0.85)), 3),
                    "slashing": (int(now_ts * 2.0 + idx * 1.7) % 5) == 0,
                    "color": "#2b6b5c",
                    "role": "aoe",
                    "role_label": str(m.get("role_label") or "同道"),
                    "skill_name": "青莲剑诀",
                    "learned_formations": list(m.get("learned_formations") or []),
                    "is_live": True,
                })
                seen_ids.add(str(m["account_id"]))
        return peers

    def _parse_worn_affixes(self, worn: dict) -> dict:
        """Single structured affix reader — no split regex parsing."""
        crit_pct = 0.0
        crit_dmg = 0.0
        atk_speed = 0.0
        lifesteal_pct = 0.0
        exp_pct = 0.0
        for item in (worn or {}).values():
            if not isinstance(item, dict):
                continue
            _ensure_item_affixes(item)
            aff = item.get("affixes") or {}
            crit_pct += float(aff.get("crit_rate", 0.0))
            crit_dmg += float(aff.get("crit_dmg", 0.0))
            atk_speed += float(aff.get("atk_speed", 0.0))
            lifesteal_pct += float(aff.get("lifesteal", 0.0))
            exp_pct += float(aff.get("exp_bonus", 0.0))
        return {
            "crit_pct": round(min(45.0, crit_pct), 1),
            "crit_dmg": round(min(140.0, crit_dmg), 1),
            "atk_speed": round(min(60.0, atk_speed), 1),
            "armor_pen": 0,
            "jianyi_pct": 0,
            "affix_hp": 0,
            "lifesteal_pct": round(min(22.0, lifesteal_pct), 1),
            "exp_pct": round(min(45.0, exp_pct), 1),
        }

    def _parse_sword_runes(self, fs: dict) -> dict:
        atk_pct = 0
        crit_pct = 0
        speed_pct = 0
        exp_pct = 0
        for r in (fs.get("runes") or []):
            if not isinstance(r, dict) or not r.get("unlocked"):
                continue
            desc = str(r.get("desc") or "")
            for m in _RUNE_DMG_RE.findall(desc):
                atk_pct += int(m)
            for m in _RUNE_CRIT_RE.findall(desc):
                crit_pct += int(m)
            for m in _RUNE_SPD_RE.findall(desc):
                speed_pct += int(m)
            for m in _RUNE_EXP_RE.findall(desc):
                exp_pct += int(m)
        return {
            "atk_pct": min(54, atk_pct),
            "crit_pct": min(24, crit_pct),
            "speed_pct": min(45, speed_pct),
            "exp_pct": min(48, exp_pct),
        }

    def _default_dongfu(self) -> dict:
        now = time.time()
        return {
            "name": "青云剑府",
            "level": 1,
            "herbs": 60,
            "pills": {"peiyuan": 1, "juling": 1, "jindan": 0},
            "perm_atk": 0,
            "perm_hp": 0,
            "jindan_buff": False,
            "souls": [
                {"id": "soul_1", "name": DONGFU_SOUL_NAMES[0], "role": "farm", "level": 1, "efficiency": 1.0},
                {"id": "soul_2", "name": DONGFU_SOUL_NAMES[1], "role": "alchemy", "level": 1, "efficiency": 1.0},
            ],
            "arrays": [
                {"array_id": "juling", "level": 1},
                {"array_id": "shengjin", "level": 1},
                None,
                None,
                None,
                None,
            ],
            "farm": {
                "level": 1,
                "plots": 3,
                "plot_grid": [
                    {
                        "idx": i,
                        "unlocked": i < 3,
                        "crop_id": "zhusha" if i == 2 else "qingling",
                        "planted_at": now - (20.0 if i < 3 else 0.0),
                    }
                    for i in range(DONGFU_MAX_PLOTS)
                ],
            },
            "alchemy": {"level": 1, "active_recipe": "peiyuan", "auto_progress": 0.0},
            "pending": {
                "herbs": 12.0,
                "gold": 180.0,
                "exp": 120.0,
                "spirit": 12.0,
                "pills": {"peiyuan": 0, "juling": 0, "jindan": 0},
            },
            "exploration": {
                "wings": [dict(w) for w in DONGFU_WINGS_DEFAULT],
                "last_scout_at": 0.0,
                "total_scouts": 0,
            },
            "last_tick_at": now,
        }

    def _ensure_dongfu(self, st: dict | None = None) -> dict:
        target = st if st is not None else self.state
        df = target.get("dongfu")
        if not isinstance(df, dict):
            df = self._default_dongfu()
            target["dongfu"] = df
        df.setdefault("name", "青云剑府")
        df["level"] = max(1, int(df.get("level", 1)))
        df["herbs"] = max(0, int(df.get("herbs", 60)))
        df["perm_atk"] = max(0, int(df.get("perm_atk", 0)))
        df["perm_hp"] = max(0, int(df.get("perm_hp", 0)))

        pills = df.get("pills")
        if not isinstance(pills, dict):
            pills = {"peiyuan": 1, "juling": 1, "jindan": 0}
            df["pills"] = pills
        for pid in DONGFU_PILL_MAP:
            pills[pid] = max(0, int(pills.get(pid, 0)))

        jindan_buff = bool(target.get("dongfu_jindan_buff", df.get("jindan_buff", False)))
        target["dongfu_jindan_buff"] = jindan_buff
        df["jindan_buff"] = jindan_buff

        souls = df.get("souls")
        if not isinstance(souls, list) or not souls:
            souls = [
                {"id": "soul_1", "name": DONGFU_SOUL_NAMES[0], "role": "farm", "level": 1, "efficiency": 1.0},
                {"id": "soul_2", "name": DONGFU_SOUL_NAMES[1], "role": "alchemy", "level": 1, "efficiency": 1.0},
            ]
            df["souls"] = souls
        for idx, s in enumerate(souls):
            if not isinstance(s, dict):
                souls[idx] = {
                    "id": f"soul_{idx + 1}",
                    "name": DONGFU_SOUL_NAMES[min(idx, len(DONGFU_SOUL_NAMES) - 1)],
                    "role": "farm" if idx == 0 else ("alchemy" if idx == 1 else "array"),
                    "level": 1,
                    "efficiency": 1.0,
                }
            else:
                s.setdefault("id", f"soul_{idx + 1}")
                s.setdefault("name", DONGFU_SOUL_NAMES[min(idx, len(DONGFU_SOUL_NAMES) - 1)])
                if s.get("role") not in DONGFU_SOUL_ROLES:
                    s["role"] = "farm"
                s["level"] = max(1, int(s.get("level", 1)))
                s["efficiency"] = round(max(0.5, float(s.get("efficiency", 1.0))), 2)
        if len(souls) > DONGFU_MAX_SOULS:
            del souls[DONGFU_MAX_SOULS:]

        arrays = df.get("arrays")
        if not isinstance(arrays, list):
            arrays = [
                {"array_id": "juling", "level": 1},
                {"array_id": "shengjin", "level": 1},
                None,
                None,
                None,
                None,
            ]
            df["arrays"] = arrays
        while len(arrays) < DONGFU_MAX_SLOTS:
            arrays.append(None)
        if len(arrays) > DONGFU_MAX_SLOTS:
            del arrays[DONGFU_MAX_SLOTS:]
        for idx, slot_val in enumerate(arrays):
            if slot_val is None:
                continue
            if not isinstance(slot_val, dict) or slot_val.get("array_id") not in DONGFU_ARRAY_MAP:
                arrays[idx] = None
            else:
                slot_val["level"] = max(1, min(DONGFU_MAX_ARRAY_LV, int(slot_val.get("level", 1))))

        farm = df.get("farm")
        if not isinstance(farm, dict):
            farm = {"level": 1, "plots": 3}
            df["farm"] = farm
        farm["level"] = max(1, min(DONGFU_MAX_FARM_LV, int(farm.get("level", 1))))
        legacy_plots = max(1, min(DONGFU_MAX_PLOTS, int(farm.get("plots", 3))))
        raw_grid = farm.get("plot_grid")
        now_ts = time.time()
        plot_grid: list[dict] = []
        if isinstance(raw_grid, list) and raw_grid:
            for i in range(DONGFU_MAX_PLOTS):
                entry = raw_grid[i] if i < len(raw_grid) and isinstance(raw_grid[i], dict) else None
                unlocked = bool(entry.get("unlocked", i < legacy_plots)) if entry is not None else (i < legacy_plots)
                default_crop = "zhusha" if (i == 2 and unlocked) else "qingling"
                crop_id = str(entry.get("crop_id") or default_crop) if entry is not None else default_crop
                if crop_id not in DONGFU_HERB_MAP:
                    crop_id = "qingling"
                if entry is not None and isinstance(entry.get("planted_at"), (int, float)):
                    planted_at = float(entry["planted_at"])
                else:
                    planted_at = now_ts - (20.0 if unlocked else 0.0)
                plot_grid.append({
                    "idx": i,
                    "unlocked": unlocked,
                    "crop_id": crop_id,
                    "planted_at": planted_at,
                })
        else:
            for i in range(DONGFU_MAX_PLOTS):
                unlocked = i < legacy_plots
                default_crop = "zhusha" if (i == 2 and unlocked) else "qingling"
                plot_grid.append({
                    "idx": i,
                    "unlocked": unlocked,
                    "crop_id": default_crop,
                    "planted_at": now_ts - (20.0 if unlocked else 0.0),
                })
        if not any(p["unlocked"] for p in plot_grid):
            plot_grid[0]["unlocked"] = True
            plot_grid[0]["planted_at"] = now_ts - 20.0
        farm["plot_grid"] = plot_grid
        farm["plots"] = sum(1 for p in plot_grid if p["unlocked"])

        alchemy = df.get("alchemy")
        if not isinstance(alchemy, dict):
            alchemy = {"level": 1, "active_recipe": "peiyuan", "auto_progress": 0.0}
            df["alchemy"] = alchemy
        alchemy["level"] = max(1, min(DONGFU_MAX_ALCH_LV, int(alchemy.get("level", 1))))
        if alchemy.get("active_recipe") not in DONGFU_PILL_MAP:
            alchemy["active_recipe"] = "peiyuan"
        alchemy["auto_progress"] = max(0.0, min(99.99, float(alchemy.get("auto_progress", 0.0))))

        pending = df.get("pending")
        if not isinstance(pending, dict):
            pending = {
                "herbs": 12.0,
                "gold": 180.0,
                "exp": 120.0,
                "spirit": 12.0,
                "pills": {"peiyuan": 0, "juling": 0, "jindan": 0},
            }
            df["pending"] = pending
        for k in ("herbs", "gold", "exp", "spirit"):
            pending[k] = max(0.0, float(pending.get(k, 0.0)))
        ppills = pending.get("pills")
        if not isinstance(ppills, dict):
            ppills = {"peiyuan": 0, "juling": 0, "jindan": 0}
            pending["pills"] = ppills
        for pid in DONGFU_PILL_MAP:
            ppills[pid] = max(0, int(ppills.get(pid, 0)))

        exp_d = df.get("exploration")
        if not isinstance(exp_d, dict):
            exp_d = {
                "wings": [dict(w) for w in DONGFU_WINGS_DEFAULT],
                "last_scout_at": 0.0,
                "total_scouts": 0,
            }
            df["exploration"] = exp_d
        raw_wings = exp_d.get("wings")
        existing_by_id: dict[str, dict] = {}
        if isinstance(raw_wings, list):
            for w in raw_wings:
                if isinstance(w, dict) and w.get("id"):
                    existing_by_id[str(w["id"])] = w
        hydrated_wings: list[dict] = []
        for idx, default_w in enumerate(DONGFU_WINGS_DEFAULT):
            wid = default_w["id"]
            src_w = existing_by_id.get(wid)
            if (
                src_w is None
                and isinstance(raw_wings, list)
                and idx < len(raw_wings)
                and isinstance(raw_wings[idx], dict)
                and not raw_wings[idx].get("id")
            ):
                src_w = raw_wings[idx]
            w = dict(src_w) if src_w is not None else dict(default_w)
            w["id"] = wid
            w.setdefault("name", default_w["name"])
            w["progress_pct"] = max(0, min(99, int(w.get("progress_pct", default_w["progress_pct"]))))
            w.setdefault("status", default_w["status"])
            w.setdefault("preview", default_w["preview"])
            hydrated_wings.append(w)
        exp_d["wings"] = hydrated_wings
        exp_d["last_scout_at"] = max(0.0, float(exp_d.get("last_scout_at", 0.0)))
        exp_d["total_scouts"] = max(0, int(exp_d.get("total_scouts", 0)))

        if "last_tick_at" not in df or not isinstance(df.get("last_tick_at"), (int, float)):
            df["last_tick_at"] = time.time()

        # 洞府等阶随仙田、丹炉、分魂修筑水到渠成
        derived_lv = 1 + ((farm["level"] - 1) + (alchemy["level"] - 1) + max(0, len(souls) - 2)) // 2
        if derived_lv > df["level"]:
            df["level"] = derived_lv
        return df

    @staticmethod
    def _dongfu_unlocked_slots(st: dict, df: dict) -> int:
        r_stage = max(0, int(st.get("realm_stage", 0)))
        farm_lv = int((df.get("farm") or {}).get("level", 1))
        df_lv = int(df.get("level", 1))
        slots = 4
        if r_stage >= 2 or farm_lv >= 2:
            slots = 5
        if r_stage >= 4 or df_lv >= 3:
            slots = 6
        return min(DONGFU_MAX_SLOTS, slots)

    @staticmethod
    def _dongfu_split_cost(count: int) -> tuple[int, int]:
        # (spirit_cost, gold_cost)
        table = {
            2: (60, 400),
            3: (140, 900),
            4: (300, 2000),
        }
        if count in table:
            return table[count]
        k = max(0, count - 2)
        return int(60 * (2.2 ** k)), int(400 * (2.2 ** k))

    @staticmethod
    def _dongfu_array_upgrade_cost(array_id: str, level: int) -> tuple[int, int]:
        spec = DONGFU_ARRAY_MAP.get(array_id, DONGFU_ARRAY_CATALOG[0])
        lv = max(1, int(level))
        gold = int(round((spec["build_gold"] + 80) * (1.45 ** (lv - 1))))
        spirit = int(round((spec["build_spirit"] + 5) * (1.40 ** (lv - 1))))
        return gold, spirit

    @staticmethod
    def _dongfu_farm_upgrade_cost(level: int) -> tuple[int, int]:
        lv = max(1, int(level))
        return int(round(320 * (1.55 ** (lv - 1)))), int(round(20 * (1.45 ** (lv - 1))))

    @staticmethod
    def _dongfu_alchemy_upgrade_cost(level: int) -> tuple[int, int]:
        lv = max(1, int(level))
        return int(round(360 * (1.55 ** (lv - 1)))), int(round(25 * (1.45 ** (lv - 1))))

    def _dongfu_bonuses(self, df: dict, st: dict | None = None) -> dict:
        target = st if st is not None else self.state
        r_stage = max(0, min(len(REALMS) - 1, int(target.get("realm_stage", 0))))
        unlocked = self._dongfu_unlocked_slots(target, df)
        num_array_souls = sum(1 for s in df.get("souls") or [] if s.get("role") == "array")
        array_soul_mult = round(1.0 + 0.25 * num_array_souls, 2)

        raw_exp = 0.0
        raw_gold = 0.0
        raw_farm = 0.0
        raw_alch = 0.0
        raw_combat = 0.0
        exp_per_min = 0.0
        spirit_per_min = 0.0
        gold_per_min = 0.0
        realm_prod_scale = 1.0 + r_stage * 0.5
        spirit_prod_scale = 1.0 + r_stage * 0.25

        arrays = df.get("arrays") or []
        for idx in range(min(unlocked, len(arrays))):
            slot_val = arrays[idx]
            if not slot_val:
                continue
            aid = slot_val.get("array_id")
            lv = max(1, int(slot_val.get("level", 1)))
            if aid == "juling":
                raw_exp += 8.0 * lv
                exp_per_min += 45.0 * lv * realm_prod_scale * array_soul_mult
                spirit_per_min += 4.5 * lv * spirit_prod_scale * array_soul_mult
            elif aid == "shengjin":
                raw_gold += 10.0 * lv
                gold_per_min += 60.0 * lv * realm_prod_scale * array_soul_mult
            elif aid == "lingtian":
                raw_farm += 30.0 * lv
            elif aid == "danhuo":
                raw_alch += 25.0 * lv
            elif aid == "jianyi":
                raw_combat += 4.0 * lv

        return {
            "exp_pct": min(120, int(round(raw_exp * array_soul_mult))),
            "gold_pct": min(150, int(round(raw_gold * array_soul_mult))),
            "farm_pct": int(round(raw_farm * array_soul_mult)),
            "alchemy_pct": int(round(raw_alch * array_soul_mult)),
            "combat_pct": min(60, int(round(raw_combat * array_soul_mult))),
            "array_soul_mult": array_soul_mult,
            "exp_per_min": exp_per_min,
            "spirit_per_min": spirit_per_min,
            "gold_per_min": gold_per_min,
        }

    def _dongfu_rates(self, df: dict, bonuses: dict) -> tuple[float, float, int, int]:
        farm = df["farm"]
        alchemy = df["alchemy"]
        souls = df.get("souls") or []
        farm_souls = sum(1 for s in souls if s.get("role") == "farm")
        alch_souls = sum(1 for s in souls if s.get("role") == "alchemy")

        farm_soul_mult = 0.35 if farm_souls == 0 else (1.0 + 0.45 * (farm_souls - 1))
        herbs_per_min = (
            (int(farm["plots"]) * 3.5 + int(farm["level"]) * 3.5)
            * farm_soul_mult
            * (1.0 + bonuses["farm_pct"] / 100.0)
        )

        if alch_souls <= 0:
            pills_per_hour = 0.0
        else:
            recipe_id = str(alchemy.get("active_recipe") or "peiyuan")
            recipe_factor = {"peiyuan": 1.0, "juling": 1.15, "jindan": 0.65}.get(recipe_id, 1.0)
            alch_soul_mult = 1.0 + 0.55 * (alch_souls - 1)
            pills_per_hour = round(
                (2.4 + int(alchemy["level"]) * 0.8)
                * alch_soul_mult
                * (1.0 + bonuses["alchemy_pct"] / 100.0)
                * recipe_factor,
                1,
            )
        return herbs_per_min, pills_per_hour, farm_souls, alch_souls

    def _dongfu_eval_plots(self, df: dict, bonuses: dict, now_ts: float) -> tuple[list[dict], float]:
        farm = df["farm"]
        farm_lv = max(1, int(farm.get("level", 1)))
        souls = df.get("souls") or []
        farm_souls = sum(1 for s in souls if s.get("role") == "farm")
        farm_soul_speed = 0.65 if farm_souls == 0 else (1.0 + 0.30 * (farm_souls - 1))
        lv_speed = 1.0 + 0.12 * (farm_lv - 1)
        array_speed = 1.0 + float(bonuses.get("farm_pct", 0)) / 100.0
        speed_mult = lv_speed * array_speed * farm_soul_speed

        plot_grid = farm.get("plot_grid") or []
        out: list[dict] = []
        for i in range(DONGFU_MAX_PLOTS):
            raw = (
                plot_grid[i]
                if i < len(plot_grid) and isinstance(plot_grid[i], dict)
                else {
                    "idx": i,
                    "unlocked": i < int(farm.get("plots", 3)),
                    "crop_id": "qingling",
                    "planted_at": now_ts,
                }
            )
            unlocked = bool(raw.get("unlocked", False))
            crop_id = str(raw.get("crop_id") or "qingling")
            if crop_id not in DONGFU_HERB_MAP:
                crop_id = "qingling"
            spec = DONGFU_HERB_MAP[crop_id]
            planted_at = float(raw.get("planted_at", now_ts))
            grow_sec = float(spec["grow_sec"])
            eff_grow_sec = max(8.0, grow_sec / max(0.25, speed_mult))
            if unlocked:
                elapsed = max(0.0, now_ts - planted_at)
                progress_pct = max(0, min(100, int((elapsed / eff_grow_sec) * 100.0)))
                ready = progress_pct >= 100
                remain_sec = 0 if ready else max(1, int(math.ceil(eff_grow_sec - elapsed)))
            else:
                progress_pct = 0
                ready = False
                remain_sec = 0
            out.append({
                "idx": i,
                "unlocked": unlocked,
                "crop_id": crop_id,
                "crop_name": spec["name"],
                "tone": spec["tone"],
                "yield_mult": float(spec["yield_mult"]),
                "grow_sec": int(spec["grow_sec"]),
                "eff_grow_sec": round(eff_grow_sec, 1),
                "remain_sec": remain_sec,
                "bonus_tag": spec["bonus_tag"],
                "planted_at": round(planted_at, 2),
                "progress_pct": progress_pct,
                "ready": ready,
                "unlock_cost_gold": int(DONGFU_PLOT_UNLOCK_COSTS[i]),
            })
        return out, speed_mult

    def _dongfu_soul_pillar_counts(self, st: dict | None = None) -> dict[str, int]:
        target = st if st is not None else self.state
        df = self._ensure_dongfu(target)
        counts = {"herbs": 0, "alchemy": 0, "craft": 0, "scripture": 0}
        for s in (df.get("souls") or []):
            role = DONGFU_SOUL_ROLE_CANON.get(str(s.get("role") or "herbs"), "herbs")
            counts[role] = counts.get(role, 0) + 1
        return counts

    def _tick_dongfu(self, st: dict | None = None, now: float | None = None) -> dict:
        """Legacy dongfu tick retired in sw60: souls now directly accelerate dongfu_life 4 pillars."""
        target = st if st is not None else self.state
        df = self._ensure_dongfu(target)
        now_ts = time.time() if now is None else float(now)
        df["last_tick_at"] = now_ts
        return df

    def _dongfu_info(self, now: float | None = None) -> dict:
        st = self.state
        now_ts = time.time() if now is None else float(now)
        df = self._tick_dongfu(st, now=now_ts)
        fs = st["flying_sword"]
        bonuses = self._dongfu_bonuses(df, st)
        herbs_per_min, pills_per_hour, farm_souls, alch_souls = self._dongfu_rates(df, bonuses)
        unlocked = self._dongfu_unlocked_slots(st, df)
        r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
        realm_prod_scale = 1.0 + r_stage * 0.5
        array_soul_mult = bonuses["array_soul_mult"]

        pending = df["pending"]
        p_herbs = int(pending["herbs"])
        p_gold = int(pending["gold"])
        p_exp = int(pending["exp"])
        p_spirit = int(pending["spirit"])
        p_pills = sum(int(v) for v in (pending.get("pills") or {}).values())
        total_pending_items = sum(1 for v in (p_herbs, p_gold, p_exp, p_spirit, p_pills) if v > 0)

        souls = df["souls"]
        soul_cnt = len(souls)
        next_sp, next_gd = self._dongfu_split_cost(soul_cnt)
        can_split = (
            soul_cnt < DONGFU_MAX_SOULS
            and int(fs.get("spirit", 0)) >= next_sp
            and int(st.get("gold", 0)) >= next_gd
        )
        souls_list = [
            {
                "id": s["id"],
                "name": s["name"],
                "role": s["role"],
                "role_name": DONGFU_SOUL_ROLES.get(s["role"], "仙田"),
                "level": int(s.get("level", 1)),
                "efficiency": round(float(s.get("efficiency", 1.0)), 2),
            }
            for s in souls
        ]

        slots_out = []
        raw_arrays = df["arrays"]
        for i in range(unlocked):
            entry = raw_arrays[i] if i < len(raw_arrays) else None
            if not entry:
                slots_out.append({"slot": i, "array_id": None})
            else:
                aid = entry["array_id"]
                lv = int(entry["level"])
                spec = DONGFU_ARRAY_MAP[aid]
                ug, us = self._dongfu_array_upgrade_cost(aid, lv)
                if aid == "juling":
                    epm = int(round(45.0 * lv * realm_prod_scale * array_soul_mult))
                    eff_txt = f"修为产出 +{int(round(8 * lv * array_soul_mult))}% · {epm}修为/分"
                elif aid == "shengjin":
                    gpm = int(round(60.0 * lv * realm_prod_scale * array_soul_mult))
                    eff_txt = f"灵金产出 +{int(round(10 * lv * array_soul_mult))}% · {gpm}金/分"
                elif aid == "lingtian":
                    eff_txt = f"仙田产量 +{int(round(30 * lv * array_soul_mult))}%"
                elif aid == "danhuo":
                    eff_txt = f"炼药效率 +{int(round(25 * lv * array_soul_mult))}%"
                else:
                    eff_txt = f"全局攻血 +{int(round(4 * lv * array_soul_mult))}%"
                slots_out.append({
                    "slot": i,
                    "array_id": aid,
                    "name": spec["name"],
                    "level": lv,
                    "effect_text": eff_txt,
                    "upgrade_gold": ug,
                    "upgrade_spirit": us,
                })

        farm = df["farm"]
        farm_lv = int(farm["level"])
        farm_ug, farm_uh = self._dongfu_farm_upgrade_cost(farm_lv)
        plot_grid_out, plot_speed_mult = self._dongfu_eval_plots(df, bonuses, now_ts)
        unlocked_plots = sum(1 for p in plot_grid_out if p["unlocked"])
        ready_plots = sum(1 for p in plot_grid_out if p["ready"])
        farm["plots"] = unlocked_plots
        crops_out = [
            {
                "plot": p["idx"],
                "name": p["crop_name"],
                "ready_pct": p["progress_pct"],
            }
            for p in plot_grid_out
            if p["unlocked"]
        ]
        herb_catalog_out = [
            {
                **h,
                "unlocked": farm_lv >= int(h["req_farm_lv"]),
            }
            for h in DONGFU_HERB_CATALOG
        ]

        alchemy = df["alchemy"]
        alch_ug, alch_uh = self._dongfu_alchemy_upgrade_cost(alchemy["level"])

        exp_d = df["exploration"]
        rem_cd = max(0.0, DONGFU_SCOUT_COOLDOWN - (now_ts - float(exp_d.get("last_scout_at", 0.0))))
        scout_cd_sec = int(rem_cd) if rem_cd <= 0.0 else max(1, int(round(rem_cd)))

        return {
            "name": str(df.get("name") or "青云剑府"),
            "level": int(df["level"]),
            "herbs": int(df["herbs"]),
            "pending_herbs": p_herbs,
            "pending_gold": p_gold,
            "pending_exp": p_exp,
            "pending_spirit": p_spirit,
            "pending_pills": p_pills,
            "total_pending_items": total_pending_items,
            "perm_atk": int(df.get("perm_atk", 0)),
            "perm_hp": int(df.get("perm_hp", 0)),
            "jindan_buff": bool(st.get("dongfu_jindan_buff", False)),
            "pills": {pid: int(df["pills"].get(pid, 0)) for pid in DONGFU_PILL_MAP},
            "pill_catalog": [dict(p) for p in DONGFU_PILL_CATALOG],
            "souls": {
                "count": soul_cnt,
                "max": DONGFU_MAX_SOULS,
                "next_cost_spirit": next_sp,
                "next_cost_gold": next_gd,
                "can_split": can_split,
                "list": souls_list,
            },
            "arrays": {
                "max_slots": DONGFU_MAX_SLOTS,
                "unlocked_slots": unlocked,
                "slots": slots_out,
                "catalog": [dict(a) for a in DONGFU_ARRAY_CATALOG],
                "bonuses": {
                    "exp_pct": bonuses["exp_pct"],
                    "gold_pct": bonuses["gold_pct"],
                    "farm_pct": bonuses["farm_pct"],
                    "alchemy_pct": bonuses["alchemy_pct"],
                    "combat_pct": bonuses["combat_pct"],
                    "array_soul_mult": bonuses["array_soul_mult"],
                },
            },
            "farm": {
                "level": farm_lv,
                "plots": unlocked_plots,
                "unlocked_plots": unlocked_plots,
                "max_plots": DONGFU_MAX_PLOTS,
                "ready_plots": ready_plots,
                "speed_mult": round(plot_speed_mult, 2),
                "herbs_per_min": int(round(herbs_per_min)),
                "assigned_souls": farm_souls,
                "upgrade_gold": farm_ug,
                "upgrade_herbs": farm_uh,
                "crops": crops_out,
                "plot_grid": plot_grid_out,
                "herb_catalog": herb_catalog_out,
            },
            "alchemy": {
                "level": int(alchemy["level"]),
                "assigned_souls": alch_souls,
                "auto_progress_pct": int(round(float(alchemy.get("auto_progress", 0.0)))),
                "pills_per_hour": pills_per_hour,
                "upgrade_gold": alch_ug,
                "upgrade_herbs": alch_uh,
                "active_recipe": str(alchemy.get("active_recipe") or "peiyuan"),
            },
            "exploration": {
                "scout_cooldown_sec": scout_cd_sec,
                "total_scouts": int(exp_d.get("total_scouts", 0)),
                "wings": [dict(w) for w in exp_d["wings"]],
            },
        }

    # -----------------------------------------------------------------------
    # sw41 Pillar 1: Tiered Slow Equipment Drop Pacing helpers
    # -----------------------------------------------------------------------
    def _ensure_loot_pacing(self, st: dict | None = None) -> dict:
        target = st if st is not None else self.state
        now = time.time()
        if not isinstance(target.get("loot_next_regular_ts"), (int, float)) or float(target.get("loot_next_regular_ts", 0.0)) <= 0.0:
            target["loot_next_regular_ts"] = now + random.uniform(LOOT_REGULAR_MIN_SEC, LOOT_REGULAR_MAX_SEC)
        if not isinstance(target.get("loot_next_rare_ts"), (int, float)) or float(target.get("loot_next_rare_ts", 0.0)) <= 0.0:
            target["loot_next_rare_ts"] = now + random.uniform(LOOT_RARE_MIN_SEC, LOOT_RARE_MAX_SEC)
        if "loot_starter_dropped" not in target:
            target["loot_starter_dropped"] = bool(int(target.get("kills", 0)) > 3)
        else:
            target["loot_starter_dropped"] = bool(target.get("loot_starter_dropped", False))
        if "hide_junk_drops" not in target:
            target["hide_junk_drops"] = True
        else:
            target["hide_junk_drops"] = bool(target.get("hide_junk_drops", True))
        return {
            "loot_next_regular_ts": float(target["loot_next_regular_ts"]),
            "loot_next_rare_ts": float(target["loot_next_rare_ts"]),
            "loot_starter_dropped": bool(target["loot_starter_dropped"]),
            "hide_junk_drops": bool(target["hide_junk_drops"]),
        }

    def _loot_pacing_info(self, now: float | None = None) -> dict:
        st = self.state
        self._ensure_loot_pacing(st)
        now_ts = time.time() if now is None else float(now)
        next_reg = max(0, int(round(float(st.get("loot_next_regular_ts", now_ts)) - now_ts)))
        next_rare = max(0, int(round(float(st.get("loot_next_rare_ts", now_ts)) - now_ts)))
        return {
            "regular_interval_label": LOOT_REGULAR_INTERVAL_LABEL,
            "rare_interval_label": LOOT_RARE_INTERVAL_LABEL,
            "next_regular_sec": next_reg,
            "next_rare_sec": next_rare,
            "hide_junk_drops": bool(st.get("hide_junk_drops", True)),
        }

    def _try_paced_idle_drop(self, elite: bool = False, min_tier: int = 0, now: float | None = None) -> dict | None:
        st = self.state
        self._ensure_loot_pacing(st)
        now_ts = time.time() if now is None else float(now)
        total_kills = int(st.get("kills", 0))

        # Allow 1 onboarding starter drop within the first 1-3 kills for g2_bag
        if not st.get("loot_starter_dropped", False) and total_kills <= 3:
            st["loot_starter_dropped"] = True
            st["loot_next_regular_ts"] = now_ts + random.uniform(LOOT_REGULAR_MIN_SEC, LOOT_REGULAR_MAX_SEC)
            return self._spawn_loot(elite=elite, min_tier=max(0, min_tier), max_tier=max(1, min_tier))

        # Scarce rare/purple/gold/legendary tier drop (30-60 min)
        if now_ts >= float(st.get("loot_next_rare_ts", 0.0)):
            st["loot_next_rare_ts"] = now_ts + random.uniform(LOOT_RARE_MIN_SEC, LOOT_RARE_MAX_SEC)
            st["loot_next_regular_ts"] = max(
                float(st.get("loot_next_regular_ts", 0.0)),
                now_ts + random.uniform(LOOT_REGULAR_MIN_SEC, LOOT_REGULAR_MAX_SEC),
            )
            return self._spawn_loot(elite=True, min_tier=max(2, min_tier), max_tier=5)

        # Normal/effective drop (3-6 min)
        if now_ts >= float(st.get("loot_next_regular_ts", 0.0)):
            st["loot_next_regular_ts"] = now_ts + random.uniform(LOOT_REGULAR_MIN_SEC, LOOT_REGULAR_MAX_SEC)
            return self._spawn_loot(elite=elite, min_tier=min_tier, max_tier=max(1, min_tier))

        return None

    # -----------------------------------------------------------------------
    # sw46: Ground-Drop Event Ring Buffer & Ground Boss Treasure Chests
    # -----------------------------------------------------------------------
    def _ensure_recent_drops(self, st: dict | None = None) -> list:
        target = st if st is not None else self.state
        raw = target.get("recent_drops")
        if not isinstance(raw, list):
            raw = []
        cleaned = [d for d in raw if isinstance(d, dict)]
        if len(cleaned) > 10:
            cleaned = cleaned[-10:]
        target["recent_drops"] = cleaned
        return cleaned

    def _record_ground_drop(
        self,
        name: str,
        tier: int = 0,
        kind: str = "equip",
        slot: str = "",
        affix_summary: str = "",
    ) -> dict:
        drops = self._ensure_recent_drops(self.state)
        t_val = max(0, min(5, int(tier)))
        tier_label = XIANXIA_TIER_NAMES[t_val] if 0 <= t_val < len(XIANXIA_TIER_NAMES) else "凡品"
        kind_s = str(kind or "equip")
        entry = {
            "drop_id": secrets.token_hex(5),
            "name": str(name),
            "kind": kind_s,
            "slot": str(slot),
            "tier": t_val,
            "tier_label": tier_label,
            "is_junk": bool(kind_s == "equip" and t_val <= 1),
            "is_rare": bool(t_val >= 3 or kind_s == "scroll"),
            "affix_summary": str(affix_summary),
            "at": time.time(),
        }
        drops.append(entry)
        if len(drops) > 10:
            del drops[:-10]
        return entry

    def _ensure_pending_boss_chests(self, st: dict | None = None) -> list:
        target = st if st is not None else self.state
        raw = target.get("pending_boss_chests")
        if not isinstance(raw, list):
            raw = []
        cleaned = [c for c in raw if isinstance(c, dict) and not c.get("opened", False)]
        if len(cleaned) > 6:
            cleaned = cleaned[-6:]
        target["pending_boss_chests"] = cleaned
        return cleaned

    def _spawn_boss_chest(
        self,
        spec: dict,
        source: str,
        gold_gain: int,
        spirit_gain: int,
        dropped_scroll_name: str = "",
        items: list[dict] | None = None,
    ) -> dict:
        chests = self._ensure_pending_boss_chests(self.state)
        base_tier = int(spec.get("guaranteed_tier", spec.get("min_gear_tier", 3)))
        rarity_tier = max(3, min(5, base_tier + 1))
        boss_name = str(spec.get("boss_name") or spec.get("name") or "妖王")
        boss_realm = str(spec.get("realm_name") or spec.get("boss_realm_name") or "")
        item_list = list(items) if items else []
        if not any(int(it.get("tier", 0)) >= 3 or it.get("kind") == "scroll" for it in item_list):
            item_list.append({
                "name": "妖王珍宝秘匣",
                "kind": "mat",
                "slot": "宝箱",
                "tier": rarity_tier,
                "tier_label": XIANXIA_TIER_NAMES[min(5, rarity_tier)],
                "affix_summary": "开启必得珍稀铸材与丹药",
            })
        chest = {
            "id": "chest_" + secrets.token_hex(5),
            "boss_name": boss_name,
            "boss_realm": boss_realm,
            "source": str(source),
            "rarity_tier": rarity_tier,
            "gold": int(gold_gain),
            "spirit": int(spirit_gain),
            "scroll_name": str(dropped_scroll_name or ""),
            "items": item_list,
            "opened": False,
            "created_at": time.time(),
        }
        chests.append(chest)
        if len(chests) > 6:
            del chests[:-6]
        return chest

    # -----------------------------------------------------------------------
    # sw41 Pillar 2: Combat-Only Pills + Auto-Use Pill Strategy helpers
    # -----------------------------------------------------------------------
    def _ensure_combat_pills(self, st: dict | None = None) -> tuple[dict, dict, dict]:
        target = st if st is not None else self.state
        bag = target.get("combat_pill_bag")
        if not isinstance(bag, dict):
            bag = {"hp_small": 3, "hp_mid": 1, "mp_spirit": 2, "buff_atk": 1, "buff_def": 1, "buff_exp": 1}
            target["combat_pill_bag"] = bag
        for pid in COMBAT_PILL_MAP:
            bag[pid] = max(0, int(bag.get(pid, 0)))

        strat = target.get("pill_strategy")
        if not isinstance(strat, dict):
            strat = {}
            target["pill_strategy"] = strat
        strat["auto_hp_enabled"] = bool(strat.get("auto_hp_enabled", True))
        try:
            hp_th = int(strat.get("hp_threshold_pct", 50))
        except (TypeError, ValueError):
            hp_th = 50
        strat["hp_threshold_pct"] = max(15, min(85, hp_th))
        hp_pid = str(strat.get("hp_pill_id") or "hp_small")
        if hp_pid not in COMBAT_PILL_MAP or COMBAT_PILL_MAP[hp_pid]["type"] != "hp":
            hp_pid = "hp_small"
        strat["hp_pill_id"] = hp_pid

        strat["auto_mp_enabled"] = bool(strat.get("auto_mp_enabled", False))
        try:
            mp_th = int(strat.get("mp_threshold_pct", 30))
        except (TypeError, ValueError):
            mp_th = 30
        strat["mp_threshold_pct"] = max(10, min(80, mp_th))
        mp_pid = str(strat.get("mp_pill_id") or "mp_spirit")
        if mp_pid not in COMBAT_PILL_MAP or COMBAT_PILL_MAP[mp_pid]["type"] != "mp":
            mp_pid = "mp_spirit"
        strat["mp_pill_id"] = mp_pid

        strat["auto_buff_atk"] = bool(strat.get("auto_buff_atk", False))
        strat["auto_buff_def"] = bool(strat.get("auto_buff_def", False))
        strat["auto_buff_exp"] = bool(strat.get("auto_buff_exp", False))

        active = target.get("active_pill_buffs")
        if not isinstance(active, dict):
            active = {bid: 0.0 for bid in COMBAT_PILL_BUFF_IDS}
            target["active_pill_buffs"] = active
        for bid in COMBAT_PILL_BUFF_IDS:
            try:
                val = float(active.get(bid, 0.0))
                if not math.isfinite(val) or val < 0.0:
                    val = 0.0
            except (TypeError, ValueError):
                val = 0.0
            active[bid] = val
        return bag, strat, active

    def _active_pill_buff_bonuses(self, now: float | None = None, st: dict | None = None) -> dict:
        target = st if st is not None else self.state
        _, _, active = self._ensure_combat_pills(target)
        now_ts = time.time() if now is None else float(now)
        out = {"atk_pct": 0, "hp_pct": 0, "exp_pct": 0}
        for bid in COMBAT_PILL_BUFF_IDS:
            if float(active.get(bid, 0.0)) > now_ts:
                spec = COMBAT_PILL_MAP[bid]
                stat_k = spec["stat"]
                out[stat_k] = int(out.get(stat_k, 0)) + int(spec["val"])
        return out

    def _tick_combat_pills(self, now: float | None = None, st: dict | None = None) -> list[str]:
        target = st if st is not None else self.state
        bag, strat, active = self._ensure_combat_pills(target)
        now_ts = time.time() if now is None else float(now)
        consumed: list[str] = []
        mapping = (
            ("auto_buff_atk", "buff_atk"),
            ("auto_buff_def", "buff_def"),
            ("auto_buff_exp", "buff_exp"),
        )
        for flag_k, bid in mapping:
            if not strat.get(flag_k, False):
                continue
            if float(active.get(bid, 0.0)) <= now_ts and int(bag.get(bid, 0)) > 0:
                bag[bid] = int(bag[bid]) - 1
                spec = COMBAT_PILL_MAP[bid]
                active[bid] = now_ts + float(spec["duration_sec"])
                consumed.append(bid)
                if target is self.state:
                    self._log(f"💊 自动服丹：「{spec['name']}」已自动补服（{spec['desc']}）")
        return consumed

    def _combat_pills_info(self, now: float | None = None) -> dict:
        st = self.state
        bag, strat, active = self._ensure_combat_pills(st)
        now_ts = time.time() if now is None else float(now)
        active_view: dict[str, dict] = {}
        for bid in COMBAT_PILL_BUFF_IDS:
            spec = COMBAT_PILL_MAP[bid]
            exp_ts = float(active.get(bid, 0.0))
            rem = max(0.0, exp_ts - now_ts)
            active_view[bid] = {
                "id": bid,
                "name": spec["name"],
                "stat": spec["stat"],
                "val": int(spec["val"]),
                "active": rem > 0.0,
                "remain_sec": int(math.ceil(rem)) if rem > 0.0 else 0,
                "expire_ts": round(exp_ts, 2),
            }
        return {
            "catalog": [dict(p) for p in COMBAT_PILL_CATALOG],
            "bag": {pid: int(bag.get(pid, 0)) for pid in COMBAT_PILL_MAP},
            "strategy": dict(strat),
            "active_buffs": active_view,
        }

    # -----------------------------------------------------------------------
    # sw41 Pillar 3: Boss-Dropped Squad Formation Scrolls helpers
    # -----------------------------------------------------------------------
    def _ensure_formations(self, st: dict | None = None) -> tuple[dict, list[str], str]:
        target = st if st is not None else self.state
        legacy_migrate = "learned_formations" not in target

        scrolls = target.get("formation_scrolls")
        if not isinstance(scrolls, dict):
            scrolls = {}
            target["formation_scrolls"] = scrolls
        for fid in SQUAD_FORMATION_MAP:
            scrolls[fid] = max(0, int(scrolls.get(fid, 0)))

        raw_learned = target.get("learned_formations")
        if not isinstance(raw_learned, list):
            raw_learned = []
        learned: list[str] = []
        for fid in raw_learned:
            sfid = str(fid)
            if sfid in SQUAD_FORMATION_MAP and sfid not in learned:
                learned.append(sfid)

        if legacy_migrate and int(target.get("tomb_cleared", 0)) >= 1:
            for starter_fid in ("liangyi", "sancai"):
                if starter_fid not in learned:
                    learned.append(starter_fid)
            scrolls["sixiang"] = max(1, int(scrolls.get("sixiang", 0)))

        target["learned_formations"] = learned

        sel = str(target.get("selected_formation_id") or "").strip()
        if sel and sel not in SQUAD_FORMATION_MAP:
            sel = ""
        target["selected_formation_id"] = sel
        return scrolls, learned, sel

    def _squad_formation_info(
        self,
        peers: list[dict] | None = None,
        unlocks: dict | None = None,
        st: dict | None = None,
    ) -> dict:
        target = st if st is not None else self.state
        scrolls, learned, sel_id = self._ensure_formations(target)
        learned_set = set(learned)
        if peers is None:
            peers = self._build_peers()
        sq = self._ensure_squad_idle(target)
        squad_active = bool(sq.get("mode") == "squad")

        member_states: list[dict] = [
            {
                "name": str(target.get("name") or "剑修"),
                "is_self": True,
                "learned": bool(sel_id and sel_id in learned_set),
            }
        ]
        # Only check real player teammates in the current squad room (no fake NPC allies)
        room_teammates = [m for m in (self._real_squad_members() if target is self.state and squad_active else []) if not m.get("is_self")]
        for m in room_teammates:
            p_learned = set(m.get("learned_formations") or [])
            member_states.append({
                "name": str(m.get("name") or "道友"),
                "is_self": False,
                "learned": bool(sel_id and sel_id in p_learned),
            })

        if not sel_id or sel_id not in SQUAD_FORMATION_MAP:
            return {
                "catalog": [dict(f) for f in SQUAD_FORMATION_CATALOG],
                "scrolls": {fid: int(scrolls.get(fid, 0)) for fid in SQUAD_FORMATION_MAP},
                "learned": list(learned),
                "selected_id": "",
                "selected_name": "",
                "activated": False,
                "active_in_combat": False,
                "req_members": 0,
                "learned_count": 0,
                "missing_members": [],
                "member_states": member_states,
                "bonuses": {},
                "aura_style": "",
                "aura_color": "",
            }

        spec = SQUAD_FORMATION_MAP[sel_id]
        req_members = int(spec["req_members"])
        player_learned = sel_id in learned_set
        learned_count = sum(1 for m in member_states if m["learned"])
        missing_members = [m["name"] for m in member_states if not m["learned"]]
        activated = bool(player_learned and learned_count >= req_members)

        return {
            "catalog": [dict(f) for f in SQUAD_FORMATION_CATALOG],
            "scrolls": {fid: int(scrolls.get(fid, 0)) for fid in SQUAD_FORMATION_MAP},
            "learned": list(learned),
            "selected_id": sel_id,
            "selected_name": spec["name"],
            "activated": activated,
            "active_in_combat": bool(squad_active and activated),
            "req_members": req_members,
            "learned_count": learned_count,
            "missing_members": missing_members,
            "member_states": member_states,
            "bonuses": dict(spec["bonuses"]),
            "aura_style": spec["aura_style"],
            "aura_color": spec["aura_color"],
        }

    def _active_formation_bonuses(self, st: dict | None = None) -> dict:
        target = st if st is not None else self.state
        if target.get("boss_battle"):
            return {"atk_pct": 0, "hp_pct": 0, "crit_pct": 0.0, "exp_pct": 0, "dmg_reduce_pct": 0}
        sq = self._ensure_squad_idle(target)
        if sq.get("mode") != "squad":
            return {"atk_pct": 0, "hp_pct": 0, "crit_pct": 0.0, "exp_pct": 0, "dmg_reduce_pct": 0}
        f_info = self._squad_formation_info(st=target)
        if not f_info.get("activated"):
            return {"atk_pct": 0, "hp_pct": 0, "crit_pct": 0.0, "exp_pct": 0, "dmg_reduce_pct": 0}
        b = f_info.get("bonuses") or {}
        return {
            "atk_pct": int(b.get("atk_pct", 0)),
            "hp_pct": int(b.get("hp_pct", 0)),
            "crit_pct": float(b.get("crit_pct", 0.0)),
            "exp_pct": int(b.get("exp_pct", 0)),
            "dmg_reduce_pct": int(b.get("dmg_reduce_pct", 0)),
        }

    # -----------------------------------------------------------------------
    # sw41 Pillar 4: Dongfu 4-Pillar Continuous Production Queues helpers
    # -----------------------------------------------------------------------
    @staticmethod
    def _default_life_queues() -> dict:
        now = time.time()
        return {
            "herbs_queue": {"target_id": "lingcao", "running": False, "progress_sec": 0.0, "total_produced": 0, "status": "idle"},
            "alchemy_queue": {"target_id": "hp_small", "running": False, "progress_sec": 0.0, "total_produced": 0, "status": "idle"},
            "craft_queue": {"target_id": "xuantie", "running": False, "progress_sec": 0.0, "total_produced": 0, "status": "idle"},
            "scripture_queue": {"target_id": "basic_sword", "running": False, "progress_sec": 0.0, "total_produced": 0, "status": "idle"},
            "herb_bag": {"lingcao": 6, "qinglian": 4, "ninglu": 4, "chiyan": 2, "lingzhi": 2, "xuanbing": 1},
            "craft_bag": {"xuantie": 1, "recast_stone": 0, "ward_talisman": 0, "array_jade": 0},
            "scripture_levels": {sid: 0 for sid in SCRIPTURE_MAP},
            "last_tick_ts": now,
        }

    def _ensure_life_queues(self, st: dict | None = None) -> dict:
        target = st if st is not None else self.state
        dl = target.get("dongfu_life")
        if not isinstance(dl, dict):
            dl = self._default_life_queues()
            target["dongfu_life"] = dl

        def _norm_q(key: str, default_id: str, valid_map: dict) -> dict:
            q = dl.get(key)
            if not isinstance(q, dict):
                q = {"target_id": default_id, "running": False, "progress_sec": 0.0, "total_produced": 0, "status": "idle"}
                dl[key] = q
            tid = str(q.get("target_id") or default_id)
            if tid not in valid_map:
                tid = default_id
            q["target_id"] = tid
            q["running"] = bool(q.get("running", False))
            try:
                psec = float(q.get("progress_sec", 0.0))
                if not math.isfinite(psec) or psec < 0.0:
                    psec = 0.0
            except (TypeError, ValueError):
                psec = 0.0
            q["progress_sec"] = psec
            q["total_produced"] = max(0, int(q.get("total_produced", 0)))
            q["status"] = str(q.get("status") or ("running" if q["running"] else "idle"))
            return q

        _norm_q("herbs_queue", "lingcao", LIFE_HERB_MAP)
        _norm_q("alchemy_queue", "hp_small", COMBAT_PILL_MAP)
        _norm_q("craft_queue", "xuantie", CRAFT_MAP)
        _norm_q("scripture_queue", "basic_sword", SCRIPTURE_MAP)

        hbag = dl.get("herb_bag")
        if not isinstance(hbag, dict):
            hbag = {"lingcao": 6, "qinglian": 4, "ninglu": 4, "chiyan": 2, "lingzhi": 2, "xuanbing": 1}
            dl["herb_bag"] = hbag
        for hid in LIFE_HERB_MAP:
            hbag[hid] = max(0, int(hbag.get(hid, 0)))

        cbag = dl.get("craft_bag")
        if not isinstance(cbag, dict):
            cbag = {"xuantie": 1, "recast_stone": 0, "ward_talisman": 0, "array_jade": 0}
            dl["craft_bag"] = cbag
        for cid in CRAFT_MAP:
            cbag[cid] = max(0, int(cbag.get(cid, 0)))

        slvs = dl.get("scripture_levels")
        if not isinstance(slvs, dict):
            slvs = {sid: 0 for sid in SCRIPTURE_MAP}
            dl["scripture_levels"] = slvs
        for sid, spec in SCRIPTURE_MAP.items():
            slvs[sid] = max(0, min(int(spec["max_lv"]), int(slvs.get(sid, 0))))

        if not isinstance(dl.get("last_tick_ts"), (int, float)):
            dl["last_tick_ts"] = time.time()
        return dl

    @staticmethod
    def _scripture_cycle_sec(scripture_id: str, cur_lv: int) -> int:
        spec = SCRIPTURE_MAP[scripture_id]
        base = int(spec["base_cycle_sec"])
        return int(round(base * (1.0 + 0.15 * max(0, int(cur_lv)))))

    def _scripture_bonuses(self, st: dict | None = None) -> dict:
        target = st if st is not None else self.state
        dl = self._ensure_life_queues(target)
        slvs = dl["scripture_levels"]
        atk_pct = 0.0
        hp_pct = 0.0
        exp_pct = 0.0
        crit_pct = 0.0
        life_speed_pct = 0.0
        for sid, spec in SCRIPTURE_MAP.items():
            lv = int(slvs.get(sid, 0))
            if lv <= 0:
                continue
            val = lv * float(spec["per_lv"])
            stat_k = spec["stat"]
            if stat_k == "atk_pct":
                atk_pct += val
            elif stat_k == "hp_pct":
                hp_pct += val
            elif stat_k == "exp_pct":
                exp_pct += val
            elif stat_k == "crit_pct":
                crit_pct += val
            elif stat_k == "life_speed_pct":
                life_speed_pct += val
        return {
            "atk_pct": round(atk_pct, 1),
            "hp_pct": round(hp_pct, 1),
            "exp_pct": round(exp_pct, 1),
            "crit_pct": round(crit_pct, 1),
            "life_speed_pct": round(life_speed_pct, 1),
        }

    def _tick_life_queues(self, elapsed_sec: float | None = None, st: dict | None = None, now: float | None = None) -> dict:
        target = st if st is not None else self.state
        dl = self._ensure_life_queues(target)
        pill_bag, _, _ = self._ensure_combat_pills(target)
        now_ts = time.time() if now is None else float(now)
        if elapsed_sec is None:
            last_ts = float(dl.get("last_tick_ts", now_ts))
            dt = max(0.0, min(DONGFU_MAX_TICK_SEC, now_ts - last_ts))
        else:
            dt = max(0.0, min(DONGFU_MAX_TICK_SEC, float(elapsed_sec)))
        dl["last_tick_ts"] = now_ts
        # sw189: 旧版洞府四队列（种药/炼丹/制作/藏经阁）已全面由 xx_engine 单线程日程与剑魂体系接管，
        # 冻结旧版后台双轨产出，保留既有藏经阁加成与旧库存只读兼容，彻底消除双系统重叠！
        return dl

        s_bon = self._scripture_bonuses(target)
        base_speed = 1.0 + float(s_bon["life_speed_pct"]) / 100.0
        soul_counts = self._dongfu_soul_pillar_counts(target)
        eff_dt_herbs = dt * (base_speed + soul_counts["herbs"] * 0.15)
        eff_dt_alch = dt * (base_speed + soul_counts["alchemy"] * 0.15)
        eff_dt_craft = dt * (base_speed + soul_counts["craft"] * 0.15)
        eff_dt_scrip = dt * (base_speed + soul_counts["scripture"] * 0.15)

        # 1) Herbs continuous queue (never auto-switches player choice)
        hq = dl["herbs_queue"]
        if hq["running"]:
            h_spec = LIFE_HERB_MAP[hq["target_id"]]
            cycle = float(h_spec["cycle_sec"])
            prog = float(hq["progress_sec"]) + eff_dt_herbs
            cycles = min(5000, int(prog // cycle))
            if cycles > 0:
                prog -= cycles * cycle
                qty = cycles * int(h_spec.get("yield_qty", 1))
                dl["herb_bag"][hq["target_id"]] = int(dl["herb_bag"].get(hq["target_id"], 0)) + qty
                hq["total_produced"] = int(hq["total_produced"]) + qty
            hq["progress_sec"] = round(max(0.0, prog), 2)
            hq["status"] = "running"

        # 2) Alchemy continuous queue (consumes herbs -> combat_pill_bag)
        aq = dl["alchemy_queue"]
        if aq["running"]:
            p_spec = COMBAT_PILL_MAP[aq["target_id"]]
            cycle = float(p_spec["craft_sec"])
            req_herbs = p_spec["herbs"]
            hbag = dl["herb_bag"]
            can_afford = all(int(hbag.get(hk, 0)) >= int(hv) for hk, hv in req_herbs.items())
            if not can_afford:
                aq["status"] = "insufficient_herbs"
            else:
                prog = float(aq["progress_sec"]) + eff_dt_alch
                produced = 0
                while prog >= cycle and produced < 5000:
                    if not all(int(hbag.get(hk, 0)) >= int(hv) for hk, hv in req_herbs.items()):
                        break
                    for hk, hv in req_herbs.items():
                        hbag[hk] = int(hbag[hk]) - int(hv)
                    pill_bag[aq["target_id"]] = int(pill_bag.get(aq["target_id"], 0)) + 1
                    prog -= cycle
                    produced += 1
                aq["total_produced"] = int(aq["total_produced"]) + produced
                if prog >= cycle and not all(int(hbag.get(hk, 0)) >= int(hv) for hk, hv in req_herbs.items()):
                    aq["progress_sec"] = round(max(0.0, cycle - 0.1), 2)
                    aq["status"] = "insufficient_herbs"
                else:
                    aq["progress_sec"] = round(max(0.0, prog), 2)
                    aq["status"] = "running"

        # 3) Craft workshop continuous queue
        cq = dl["craft_queue"]
        if cq["running"]:
            c_spec = CRAFT_MAP[cq["target_id"]]
            cycle = float(c_spec["cycle_sec"])
            prog = float(cq["progress_sec"]) + eff_dt_craft
            cycles = min(5000, int(prog // cycle))
            if cycles > 0:
                prog -= cycles * cycle
                dl["craft_bag"][cq["target_id"]] = int(dl["craft_bag"].get(cq["target_id"], 0)) + cycles
                cq["total_produced"] = int(cq["total_produced"]) + cycles
            cq["progress_sec"] = round(max(0.0, prog), 2)
            cq["status"] = "running"

        # 4) Scripture library long-horizon study queue
        sq_q = dl["scripture_queue"]
        if sq_q["running"]:
            s_spec = SCRIPTURE_MAP[sq_q["target_id"]]
            slvs = dl["scripture_levels"]
            cur_lv = int(slvs.get(sq_q["target_id"], 0))
            max_lv = int(s_spec["max_lv"])
            if cur_lv >= max_lv:
                sq_q["running"] = False
                sq_q["progress_sec"] = 0.0
                sq_q["status"] = "maxed"
            else:
                prog = float(sq_q["progress_sec"]) + eff_dt_scrip
                gained = 0
                while cur_lv < max_lv:
                    cycle = float(self._scripture_cycle_sec(sq_q["target_id"], cur_lv))
                    if prog < cycle:
                        break
                    prog -= cycle
                    cur_lv += 1
                    slvs[sq_q["target_id"]] = cur_lv
                    gained += 1
                    if target is self.state:
                        self._log(f"📖 藏经阁研读精进！{s_spec['title']}突破至 Lv.{cur_lv}（{s_spec['desc']}）")
                sq_q["total_produced"] = int(sq_q["total_produced"]) + gained
                if cur_lv >= max_lv:
                    sq_q["running"] = False
                    sq_q["progress_sec"] = 0.0
                    sq_q["status"] = "maxed"
                else:
                    sq_q["progress_sec"] = round(max(0.0, prog), 2)
                    sq_q["status"] = "running"
        return dl

    def _dongfu_life_info(self, now: float | None = None) -> dict:
        st = self.state
        now_ts = time.time() if now is None else float(now)
        dl = self._tick_life_queues(st=st, now=now_ts)
        s_bon = self._scripture_bonuses(st)
        speed_mult = 1.0 + float(s_bon["life_speed_pct"]) / 100.0

        hq = dl["herbs_queue"]
        h_spec = LIFE_HERB_MAP[hq["target_id"]]
        h_cycle = float(h_spec["cycle_sec"])
        herbs_view = {
            **hq,
            "herb_id": hq["target_id"],
            "target_name": h_spec["name"],
            "cycle_sec": int(h_spec["cycle_sec"]),
            "eff_cycle_sec": round(h_cycle / speed_mult, 1),
            "yield_qty": int(h_spec["yield_qty"]),
            "progress_pct": min(100, int(round((float(hq["progress_sec"]) / max(1.0, h_cycle)) * 100.0))),
        }

        aq = dl["alchemy_queue"]
        p_spec = COMBAT_PILL_MAP[aq["target_id"]]
        a_cycle = float(p_spec["craft_sec"])
        alchemy_view = {
            **aq,
            "pill_id": aq["target_id"],
            "target_name": p_spec["name"],
            "cycle_sec": int(p_spec["craft_sec"]),
            "eff_cycle_sec": round(a_cycle / speed_mult, 1),
            "req_herbs": dict(p_spec["herbs"]),
            "progress_pct": min(100, int(round((float(aq["progress_sec"]) / max(1.0, a_cycle)) * 100.0))),
        }

        cq = dl["craft_queue"]
        c_spec = CRAFT_MAP[cq["target_id"]]
        c_cycle = float(c_spec["cycle_sec"])
        craft_view = {
            **cq,
            "item_id": cq["target_id"],
            "target_name": c_spec["name"],
            "cycle_sec": int(c_spec["cycle_sec"]),
            "eff_cycle_sec": round(c_cycle / speed_mult, 1),
            "progress_pct": min(100, int(round((float(cq["progress_sec"]) / max(1.0, c_cycle)) * 100.0))),
        }

        sq_q = dl["scripture_queue"]
        s_spec = SCRIPTURE_MAP[sq_q["target_id"]]
        cur_slv = int(dl["scripture_levels"].get(sq_q["target_id"], 0))
        s_cycle = float(self._scripture_cycle_sec(sq_q["target_id"], min(cur_slv, int(s_spec["max_lv"]) - 1)))
        scripture_view = {
            **sq_q,
            "scripture_id": sq_q["target_id"],
            "target_name": s_spec["title"],
            "level": cur_slv,
            "max_lv": int(s_spec["max_lv"]),
            "cycle_sec": int(s_cycle),
            "eff_cycle_sec": round(s_cycle / speed_mult, 1),
            "progress_pct": 100 if cur_slv >= int(s_spec["max_lv"]) else min(100, int(round((float(sq_q["progress_sec"]) / max(1.0, s_cycle)) * 100.0))),
        }

        scripture_cat_view = [
            {
                **s,
                "level": int(dl["scripture_levels"].get(s["id"], 0)),
                "next_cycle_sec": self._scripture_cycle_sec(s["id"], min(int(dl["scripture_levels"].get(s["id"], 0)), int(s["max_lv"]) - 1)),
            }
            for s in SCRIPTURE_CATALOG
        ]

        return {
            "herbs_queue": herbs_view,
            "alchemy_queue": alchemy_view,
            "craft_queue": craft_view,
            "scripture_queue": scripture_view,
            "herb_catalog": [dict(h) for h in LIFE_HERB_CATALOG],
            "herb_bag": {hid: int(dl["herb_bag"].get(hid, 0)) for hid in LIFE_HERB_MAP},
            "craft_catalog": [dict(c) for c in CRAFT_CATALOG],
            "craft_bag": {cid: int(dl["craft_bag"].get(cid, 0)) for cid in CRAFT_MAP},
            "scripture_catalog": scripture_cat_view,
            "scripture_levels": {sid: int(dl["scripture_levels"].get(sid, 0)) for sid in SCRIPTURE_MAP},
            "scripture_bonuses": s_bon,
            "life_speed_mult": round(speed_mult, 2),
        }

    # -----------------------------------------------------------------------
    # sw41 Pillar 5:「山海灵境」Secret Realm Dungeons helpers
    # -----------------------------------------------------------------------
    def _ensure_spirit_realms(self, st: dict | None = None) -> dict:
        target = st if st is not None else self.state
        sr = target.get("spirit_realm_state")
        if not isinstance(sr, dict):
            sr = {
                "clears": {r["id"]: 0 for r in SPIRIT_REALMS},
                "last_run_at": {r["id"]: 0.0 for r in SPIRIT_REALMS},
            }
            target["spirit_realm_state"] = sr
        clears = sr.get("clears")
        if not isinstance(clears, dict):
            clears = {}
            sr["clears"] = clears
        last_run = sr.get("last_run_at")
        if not isinstance(last_run, dict):
            last_run = {}
            sr["last_run_at"] = last_run
        for r in SPIRIT_REALMS:
            rid = r["id"]
            clears[rid] = max(0, int(clears.get(rid, 0)))
            try:
                ts = float(last_run.get(rid, 0.0))
                if not math.isfinite(ts) or ts < 0.0:
                    ts = 0.0
            except (TypeError, ValueError):
                ts = 0.0
            last_run[rid] = ts
        return sr

    def _spirit_realm_effective_power(self, stats: dict) -> int:
        st = self.state
        base_p = int(stats["power"])
        sq = self._ensure_squad_idle(st)
        syn = self._party_synergy()
        mult = 1.0
        if sq.get("mode") == "squad":
            mult += 0.25
        mult += float(syn.get("team_atk_pct", 0)) * 0.004
        return max(1, int(round(base_p * mult)))

    def _spirit_realms_info(self, stats: dict, now: float | None = None) -> list[dict]:
        st = self.state
        sr = self._ensure_spirit_realms(st)
        now_ts = time.time() if now is None else float(now)
        eff_power = self._spirit_realm_effective_power(stats)
        out: list[dict] = []
        for r in SPIRIT_REALMS:
            rid = r["id"]
            cd_sec = int(r["cooldown_sec"])
            elapsed = max(0.0, now_ts - float(sr["last_run_at"].get(rid, 0.0)))
            cd_rem = max(0, int(math.ceil(cd_sec - elapsed))) if elapsed < cd_sec else 0
            b_stage = int(r.get("boss_realm_stage", 4))
            b_realm_name = str(r.get("boss_realm_name", r["rec_realm"]))
            r_diff, sup_lbl, r_crush = self._boss_realm_status(b_stage)
            out.append({
                "id": rid,
                "name": r["name"],
                "rec_realm": r["rec_realm"],
                "rec_power": int(r["rec_power"]),
                "min_power": int(r["min_power"]),
                "boss_name": r["boss_name"],
                "boss_realm_stage": b_stage,
                "boss_realm_name": b_realm_name,
                "realm_stage": b_stage,
                "realm_name": b_realm_name,
                "realm_diff": r_diff,
                "suppress_label": sup_lbl,
                "realm_crush": r_crush,
                "desc": r["desc"],
                "drop_preview": r["drop_preview"],
                "scroll_pool": list(r["scroll_pool"]),
                "cleared_count": int(sr["clears"].get(rid, 0)),
                "cooldown_sec": cd_sec,
                "cooldown_remain_sec": cd_rem,
                "effective_power": eff_power,
                "can_challenge": cd_rem <= 0 and eff_power >= int(r["min_power"]),
                "recommended_met": eff_power >= int(r["rec_power"]),
            })
        return out

    def _active_set_bonuses(self) -> dict:
        st = self.state
        r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
        worn = st.get("worn") or {}
        counts: dict[str, int] = {}
        for item in worn.values():
            if not isinstance(item, dict):
                continue
            _ensure_item_affixes(item, fallback_stage=r_stage)
            sid = str(item.get("set_id") or "")
            if sid in EQUIP_SETS:
                counts[sid] = counts.get(sid, 0) + 1

        totals: dict[str, int | float | bool] = {
            "atk_pct": 0.0,
            "hp_pct": 0.0,
            "crit_pct": 0.0,
            "crit_dmg_pct": 0.0,
            "skill_cd_red": 0.0,
            "basic_dmg_pct": 0.0,
            "skill_dmg_pct": 0.0,
            "ult_dmg_pct": 0.0,
            "boss_dmg_pct": 0.0,
            "intent_gain_pct": 0.0,
            "lifesteal_pct": 0.0,
            "skill_shield_pct": 0.0,
            "dr_pct": 0.0,
            "ult_reset_skill": False,
            "ult_heal_pct": 0.0,
        }
        sets_out: list[dict] = []
        for sid, cnt in counts.items():
            es = EQUIP_SETS[sid]
            act2 = cnt >= 2
            act4 = cnt >= 4
            act6 = cnt >= 6
            for is_act, b_key in ((act2, "bonus_2"), (act4, "bonus_4"), (act6, "bonus_6")):
                if not is_act or not isinstance(es.get(b_key), dict):
                    continue
                for bk, bv in es[b_key].items():
                    if bk == "desc":
                        continue
                    if isinstance(bv, bool):
                        totals[bk] = bool(totals.get(bk, False) or bv)
                    elif bk in totals:
                        totals[bk] = round(float(totals[bk]) + float(bv), 2)
            b6_desc = str((es.get("bonus_6") or {}).get("desc") or "")
            sets_out.append({
                "id": es["id"],
                "name": es["name"],
                "seal": es["seal"],
                "color": es["color"],
                "gear_tier": int(es["gear_tier"]),
                "biome_id": es["biome_id"],
                "biome_name": es["biome_name"],
                "count": cnt,
                "active_2": act2,
                "active_4": act4,
                "active_6": act6,
                "bonus_2_desc": es["bonus_2"]["desc"],
                "bonus_4_desc": es["bonus_4"]["desc"],
                "bonus_6_desc": b6_desc,
            })
        sets_out.sort(key=lambda x: (-int(x["count"]), -int(x["gear_tier"]), x["id"]))
        return {"sets": sets_out, "totals": totals}

    def _stats(self) -> dict:
        """Compact slow-burn stat engine (sw60): 4 clean buckets, real defense mitigation, Sword Art Mastery."""
        st = self.state
        fs = st["flying_sword"]
        worn = st.get("worn") or {}
        r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
        sub = max(1, min(_BC.realm_layers(r_stage), int(st.get("sub_layer", 1))))

        # 1) Compact base stats from realm + sub-layer (xxidle scale: 炼体1层 80HP/8ATK/4DEF)
        realm_base_hp, realm_base_atk, realm_base_def = _BC.stage_base_stats(r_stage, sub)
        realm_atk = sum(REALMS[i]["bonus_atk"] for i in range(r_stage + 1))
        realm_hp = sum(REALMS[i]["bonus_hp"] for i in range(r_stage + 1))

        # 2) Natal Flying Sword base ATK (scales with realm anchor so forging stays relevant!) + Sword Art Mastery
        forge_lv = max(0, int(fs.get("forge_lv", 0)))
        forge_atk = _BC.calc_forge_base_atk(forge_lv, r_stage)
        cs = self._ensure_custom_sword(fs)
        temper_cap = _BC.max_temper_hits_for_stage(r_stage)
        temper_capped = min(temper_cap, max(0, int(cs.get("temper_hits", 0))))
        temper_bonus_atk = round(temper_capped * max(0.25, STAGE_ANCHORS[r_stage]["base_atk"] * 0.008), 1)
        temper_atk_pct = round(min(10.0, temper_capped * 0.1), 1)
        art_lv = max(1, int(fs.get("sword_art_lv", 1)))
        art_info = _BC.sword_art_tier_info(art_lv)
        tier_atk = max(0, (int(fs.get("tier", 1)) - 1)) * max(2.0, STAGE_ANCHORS[r_stage]["base_atk"] * 0.06)

        # 3) Equipment base stats (ATK / DEF / HP, 50% penalty if durability == 0) + single structured affixes
        gear_atk = sum(int(round(int(x.get("atk", 0)) * (0.5 if int(x.get("durability", 100)) <= 0 else 1.0))) for x in worn.values())
        gear_hp = sum(int(round(int(x.get("hp", 0)) * (0.5 if int(x.get("durability", 100)) <= 0 else 1.0))) for x in worn.values())
        gear_def = sum(int(round(int(x.get("def", x.get("ac", 0))) * (0.5 if int(x.get("durability", 100)) <= 0 else 1.0))) for x in worn.values())
        appraise_hp_pct = sum(
            float((x.get("appraise_affix") or {}).get("value", 0.0))
            for x in worn.values()
            if isinstance(x, dict) and x.get("appraised") and (x.get("appraise_affix") or {}).get("kind") == "hp_pct"
        )
        affix_stats = self._parse_worn_affixes(worn)
        rune_stats = self._parse_sword_runes(fs)

        # 4) Converged additive percentage multipliers (capped at +180% ATK / +140% HP — no 5.6x runaway!)
        tomb_atk_pct = min(25, int(st.get("tomb_cleared", 0)) * 5)
        intent_atk_pct = 8 if fs.get("intent") == "slay" else 0
        intent_hp_pct = 12 if fs.get("intent") == "guard" else 0
        c_spec = self._class_spec()
        syn = self._party_synergy()
        _, _, aff_atk_pct = self._affinity_stats()
        spec_atk_pct = int(round(int(c_spec["atk_pct"]) * 0.7)) if c_spec else 0
        spec_hp_pct = int(round(int(c_spec["hp_pct"]) * 0.7)) if c_spec else 0
        stele_bon = _TW.calc_stele_bonus(st)
        trial_bonus_pct = float(stele_bon["atk_pct"])
        trial_hp_bonus_pct = float(stele_bon["hp_pct"])
        codex_unlocked = (
            len(set(st.get("codex_mobs") or []))
            + len(set(st.get("codex_swords") or []))
            + len(set(st.get("codex_adventures") or []))
        )
        codex_bonus_pct = min(20, codex_unlocked // 2)
        pill_buffs = self._active_pill_buff_bonuses(st=st)
        form_bon = self._active_formation_bonuses(st=st)
        scrip_bon = self._scripture_bonuses(st=st)
        set_totals = self._active_set_bonuses()["totals"]
        core_bon = self._guard_core_bonuses(st)
        xx_st_s = _XX_ENG.ensure_xx_state(st)
        bg_bon = _XX_ENG._calc_bagua_bonuses(xx_st_s, forge_lv=forge_lv)
        sect_bon_cur = _SR.get_sect_bonuses(st)

        def _soft_cap_pct(val: float, knee: float = 180.0, slope: float = 0.50) -> float:
            v = max(0.0, float(val))
            return v if v <= knee else (knee + (v - knee) * slope)

        raw_atk_pct = (
            tomb_atk_pct
            + intent_atk_pct
            + spec_atk_pct
            + syn["team_atk_pct"]
            + aff_atk_pct
            + trial_bonus_pct
            + codex_bonus_pct
            + min(24.0, float(rune_stats["atk_pct"]))
            + temper_atk_pct
            + float(pill_buffs["atk_pct"])
            + float(form_bon["atk_pct"])
            + min(30.0, float(scrip_bon["atk_pct"]))
            + float(set_totals["atk_pct"])
            + float(core_bon["atk_pct"])
            + float(bg_bon["atk_pct"])
            + float(sect_bon_cur["atk_pct"])
        )
        total_atk_pct = round(_soft_cap_pct(raw_atk_pct, knee=180.0, slope=0.50), 1)
        atk_mult = 1.0 + total_atk_pct / 100.0

        synergy_hp_pct = int(syn["team_dr_pct"] * 0.3 + syn["team_heal_pct"] * 0.25)
        raw_hp_pct = (
            intent_hp_pct
            + spec_hp_pct
            + codex_bonus_pct
            + synergy_hp_pct
            + float(pill_buffs["hp_pct"])
            + float(form_bon["hp_pct"])
            + min(30.0, float(scrip_bon["hp_pct"]))
            + float(set_totals["hp_pct"])
            + min(45.0, appraise_hp_pct)
            + float(core_bon["hp_pct"])
            + float(bg_bon["hp_pct"])
            + float(sect_bon_cur["hp_pct"])
            + trial_hp_bonus_pct
        )
        total_hp_pct = round(_soft_cap_pct(raw_hp_pct, knee=180.0, slope=0.50), 1)
        hp_mult = 1.0 + total_hp_pct / 100.0

        enh_res = _XX_ENG.compute_enhance_resonance(st)
        enh_stat_mult = 1.0 + float(enh_res.get("all_stat_pct", 0.0)) / 100.0
        raw_atk = realm_base_atk + forge_atk + tier_atk + temper_bonus_atk + gear_atk + int(core_bon["flat_atk"])
        dc_min = max(1, int(round(raw_atk * 0.88 * atk_mult * enh_stat_mult)))
        dc_max = max(dc_min + 1, int(round(raw_atk * 1.08 * atk_mult * enh_stat_mult)))
        def_mult = (1.0 + (intent_hp_pct + float(set_totals["dr_pct"]) + float(core_bon["def_pct"]) + float(bg_bon["def_pct"]) + float(sect_bon_cur["def_pct"])) / 100.0) * enh_stat_mult
        ac_max = max(1, int(round((realm_base_def + gear_def + int(core_bon["flat_def"])) * def_mult)))
        ac_min = max(1, int(round(ac_max * 0.85)))
        max_hp = max(20, int(round((realm_base_hp + gear_hp + int(core_bon["flat_hp"])) * hp_mult * enh_stat_mult)))

        crit_rate = round(
            min(
                85.0,
                10.0
                + (5.0 if fs.get("intent") == "slay" else 0.0)
                + float(affix_stats["crit_pct"])
                + min(15.0, float(rune_stats["crit_pct"]))
                + float(form_bon["crit_pct"])
                + float(scrip_bon["crit_pct"])
                + float(set_totals["crit_pct"])
                + float(core_bon["crit_pct"])
                + float(bg_bon["crit_pct"]),
            ),
            1,
        )
        crit_dmg = round(150.0 + float(affix_stats["crit_dmg"]) + float(set_totals["crit_dmg_pct"]) + float(core_bon["crit_dmg_pct"]) + float(bg_bon["crit_dmg_pct"]), 1)
        atk_speed = round(
            min(90.0, float(min(25, forge_lv) + (int(fs.get("tier", 1)) - 1) * 3 + min(20, rune_stats["speed_pct"])) + float(affix_stats["atk_speed"]) + float(core_bon["atk_speed"])),
            1,
        )
        lifesteal = round(min(32.0, float(affix_stats["lifesteal_pct"]) + float(set_totals["lifesteal_pct"]) + float(core_bon["lifesteal_pct"])), 1)
        exp_bonus = round(
            min(
                140.0,
                (12.0 if fs.get("intent") == "dao" else 0.0)
                + float(affix_stats["exp_pct"])
                + min(20.0, float(rune_stats["exp_pct"]))
                + float(pill_buffs["exp_pct"])
                + float(form_bon["exp_pct"])
                + float(scrip_bon["exp_pct"])
                + float(core_bon["exp_pct"]),
            ),
            1,
        )
        xx_st_s["_panel_exp_bonus_pct"] = exp_bonus
        xx_st_s["_sect_life_speed_pct"] = float(sect_bon_cur.get("life_speed_pct", 0.0))
        xx_st_s["_sect_alch_rate_pct"] = float(sect_bon_cur.get("alch_rate_pct", 0.0))
        xx_st_s["_sect_alch_double_pct"] = float(sect_bon_cur.get("alch_double_pct", 0.0))

        mit_ratio = _BC.defense_mitigation(ac_max, r_stage)
        mitigation_pct = round((1.0 - mit_ratio) * 100.0, 1)

        crit_power_mult = 1.0 + (crit_rate / 100.0) * max(0.0, (crit_dmg - 100.0) / 100.0) * 0.30
        speed_power_mult = 1.0 + min(0.80, atk_speed / 100.0) * 0.20
        art_power_mult = 1.0 + (float(art_info["skill_mult"]) - 1.0) * 0.35

        # Clean power aligned to REALMS.req_power (~1.1x-1.35x req_power at full same-realm investment)
        power = max(
            1,
            int(
                round(
                    dc_max * 10.0 * crit_power_mult * speed_power_mult * art_power_mult
                    + ac_max * 5.0
                    + max_hp * 0.5
                )
            ),
        )
        st["last_power"] = power
        return {
            "dc_min": dc_min,
            "dc_max": dc_max,
            "ac_min": ac_min,
            "ac_max": ac_max,
            "defense": ac_max,
            "mitigation_pct": mitigation_pct,
            "max_hp": max_hp,
            "power": power,
            "crit_rate": crit_rate,
            "crit_dmg": crit_dmg,
            "atk_speed": atk_speed,
            "lifesteal": lifesteal,
            "exp_bonus": exp_bonus,
            "drop_pct": round(float(bg_bon.get("drop_pct", 0.0)), 1),
            "bagua_bonuses": bg_bon,
            "sword_art_lv": art_lv,
            "sword_art_tier": art_info["tier_name"],
            "sword_art_mult": float(art_info["skill_mult"]),
            "tomb_atk_pct": tomb_atk_pct,
            "aff_atk_pct": aff_atk_pct,
            "trial_bonus_pct": trial_bonus_pct,
            "codex_bonus_pct": codex_bonus_pct,
            "dongfu_combat_pct": 0,
            "dongfu_gold_pct": 0,
            "total_atk_pct": total_atk_pct,
            "crit_chance_pct": int(round(crit_rate)),
            "armor_pen": 0,
            "lifesteal_pct": int(round(lifesteal)),
            "exp_bonus_pct": int(round(exp_bonus)),
            "team_dr_pct": min(60, syn["team_dr_pct"] + int(form_bon["dmg_reduce_pct"]) + int(round(float(set_totals["dr_pct"]) + float(core_bon["dr_pct"]) + float(sect_bon_cur.get("dr_pct", 0.0))))),
            "team_heal_pct": syn["team_heal_pct"],
            "speed_bonus": int(round(atk_speed)),
            "realm_atk": realm_atk,
            "realm_hp": realm_hp,
            "pill_atk_pct": int(pill_buffs["atk_pct"]),
            "pill_hp_pct": int(pill_buffs["hp_pct"]),
            "pill_exp_pct": int(pill_buffs["exp_pct"]),
            "formation_atk_pct": int(form_bon["atk_pct"]),
            "formation_hp_pct": int(form_bon["hp_pct"]),
            "scripture_atk_pct": float(scrip_bon["atk_pct"]),
            "scripture_hp_pct": float(scrip_bon["hp_pct"]),
            "set_atk_pct": float(set_totals["atk_pct"]),
            "set_hp_pct": float(set_totals["hp_pct"]),
            "set_dr_pct": float(set_totals["dr_pct"]),
            "stat_breakdown": {
                "base_hp": int(round(realm_base_hp)),
                "gear_hp": int(round(gear_hp)),
                "hp_pct": round(total_hp_pct, 1),
                "base_atk": int(round(realm_base_atk)),
                "sword_atk": int(round(forge_atk + tier_atk + temper_bonus_atk)),
                "gear_atk": int(round(gear_atk)),
                "atk_pct": round(total_atk_pct, 1),
                "base_def": int(round(realm_base_def)),
                "gear_def": int(round(gear_def)),
            },
        }

    # =========================================================================
    # sw152 · 引仙剑「剑格」内丹镶嵌 & 多轮妖王攻坚补给工具方法
    # =========================================================================
    def _ensure_sword_guard(self, st: dict | None = None) -> tuple[dict | None, list[dict], int]:
        target = st if st is not None else self.state
        fs = target.setdefault("flying_sword", {})
        guard_core = fs.get("guard_core")
        if not isinstance(guard_core, dict):
            guard_core = None
            fs["guard_core"] = None
        core_bag = target.get("inner_cores")
        if not isinstance(core_bag, list):
            core_bag = []
            target["inner_cores"] = core_bag
        essence = max(0, int(target.get("core_essence", 0)))
        target["core_essence"] = essence
        return guard_core, core_bag, essence

    def _guard_core_bonuses(self, st: dict | None = None) -> dict:
        guard_core, _, _ = self._ensure_sword_guard(st)
        return _IC.compute_core_effective_bonuses(guard_core)

    def _count_rare_core_mats(self, st: dict | None = None) -> dict[str, int]:
        target = st if st is not None else self.state
        xx_st = _XX_ENG.ensure_xx_state(target)
        out: dict[str, int] = {}
        for mid in _XX_CAT.ULTRA_RARE_CORE_MATS:
            out[mid] = _XX_ENG.count_item(xx_st, mid, include_warehouse=True)
        return out

    def _add_inner_core(self, core_obj: dict, announce: bool = True) -> dict:
        st = self.state
        _, core_bag, _ = self._ensure_sword_guard(st)
        core_bag.append(core_obj)
        core_bag.sort(key=_IC.core_sort_key)
        # Keep core bag tidy: auto-salvage lowest-rarity excess core if > CORE_BAG_MAX
        while len(core_bag) > _IC.CORE_BAG_MAX:
            dropped = core_bag.pop()
            rm = _IC.CORE_RARITIES.get(int(dropped.get("rarity", 1)), _IC.CORE_RARITIES[1])
            st["flying_sword"]["spirit"] = int(st["flying_sword"].get("spirit", 0)) + int(rm["salvage_spirit"])
            st["core_essence"] = int(st.get("core_essence", 0)) + int(rm["salvage_essence"])
        r_num = int(core_obj.get("rarity", 1))
        if announce and r_num >= 4:
            self._record_ground_drop(
                name=f"{core_obj['rarity_label']}内丹·{core_obj['name']}",
                tier=min(5, r_num),
                kind="core",
                slot="剑格内丹",
                affix_summary=core_obj.get("effect_name") or _IC.core_stat_summary(core_obj),
            )
        if announce and r_num >= 4:
            eff_tag = f"（特效【{core_obj['effect_name']}】）" if core_obj.get("effect_name") else ""
            prefix_ico = "🌟 惊世奇缘！" if r_num >= 5 else "💎 斩获剑格内丹！"
            self._log(f"{prefix_ico}获得{core_obj['rarity_label']}内丹「{core_obj['name']}」{eff_tag}，已存入【修行→锻剑→剑格内丹匣】（非灵仓丹药）！")
        return core_obj

    def _count_recovery_hp_pills(self, st: dict | None = None) -> int:
        target = st if st is not None else self.state
        bag, _, _ = self._ensure_combat_pills(target)
        total = int(bag.get("hp_small", 0)) + int(bag.get("hp_mid", 0))
        xx_st = _XX_ENG.ensure_xx_state(target)
        for pid in ("pill_hp_t3", "pill_hp_t2", "pill_hp_t1"):
            total += _XX_ENG.count_item(xx_st, pid, include_warehouse=False)
        return total

    def _consume_one_hp_pill(self, stats: dict, manual: bool = False) -> tuple[str | None, int]:
        """Consume 1 HP recovery pill (combat_pills first or xx alchemy pill_hp_t3/t2/t1), boosted by Guard Core."""
        st = self.state
        bag, strat, _ = self._ensure_combat_pills(st)
        core_bon = self._guard_core_bonuses(st)
        et_pill = st.get("endless_active") if isinstance(st.get("endless_active"), dict) and st["endless_active"].get("mode") == "tower" else None
        if et_pill and int(et_pill.get("pill_limit", 0)) > 0 and int(et_pill.get("pills_used", 0)) >= int(et_pill["pill_limit"]):
            if manual:
                raise ValueError(f"本层受【断药禁制】限制，最多服用 {et_pill['pill_limit']} 颗回血丹（已用尽）！")
            return None, 0
        role_inf = self._player_tomb_role(st) if (st.get("boss_battle") or et_pill) else None
        role_hmult = float(role_inf["heal_mult"]) if role_inf else 1.0
        miasma_mult = 0.70 if (et_pill and "miasma" in (et_pill.get("affixes") or [])) else 1.0
        heal_mult = (1.0 + float(core_bon.get("pill_heal_pct", 0.0)) / 100.0) * role_hmult * miasma_mult
        max_hp = max(1, int(stats["max_hp"]))
        cur_hp = max_hp if st.get("hp") is None else max(0, min(max_hp, int(st["hp"])))
        if manual and cur_hp >= max_hp:
            return None, 0

        # 1) Try xx alchemy HP recovery pills (pill_hp_t3 -> t2 -> t1) when in boss battle or higher potency
        xx_st = _XX_ENG.ensure_xx_state(st)
        xx_hp_order = ("pill_hp_t3", "pill_hp_t2", "pill_hp_t1")
        if manual or st.get("boss_battle"):
            for xpid in xx_hp_order:
                if _XX_ENG.count_item(xx_st, xpid, include_warehouse=False) > 0:
                    _XX_ENG.consume_item(xx_st, xpid, 1, include_warehouse=False)
                    spec = _XX_CAT.ITEMS[xpid]
                    base_heal = int(spec.get("hp_val", 40)) + int(round(max_hp * float(spec.get("hp_pct", 0.15))))
                    heal_amt = max(1, int(round(base_heal * heal_mult)))
                    st["hp"] = min(max_hp, cur_hp + heal_amt)
                    rem = _XX_ENG.count_item(xx_st, xpid, include_warehouse=False)
                    tag = "急服回血丹" if manual else "自动服丹"
                    self._log(f"💊 {tag}：「{spec['name']}」回复气血 +{heal_amt}（余 {rem}）")
                    if st.get("boss_battle"):
                        bb_m = self._ensure_boss_meter(st["boss_battle"])
                        st["boss_battle"]["pills_used"] = int(st["boss_battle"].get("pills_used", 0)) + 1
                        bb_m["self_heal"] = int(bb_m.get("self_heal", 0)) + int(heal_amt)
                    elif et_pill:
                        et_pill["pills_used"] = int(et_pill.get("pills_used", 0)) + 1
                    return xpid, heal_amt

        # 2) Combat pills bag (hp_small / hp_mid)
        pref = str(strat.get("hp_pill_id") or "hp_mid")
        candidates = [pref] + [pid for pid in ("hp_mid", "hp_small") if pid != pref]
        for pid in candidates:
            if int(bag.get(pid, 0)) > 0:
                spec = COMBAT_PILL_MAP[pid]
                bag[pid] = int(bag[pid]) - 1
                base_heal = max(1, int(round(max_hp * (int(spec["restore_pct"]) / 100.0))))
                heal_amt = max(1, int(round(base_heal * heal_mult)))
                st["hp"] = min(max_hp, cur_hp + heal_amt)
                tag = "急服回血丹" if manual else "自动服丹"
                self._log(f"💊 {tag}：「{spec['name']}」回复气血 +{heal_amt}（余 {bag[pid]}）")
                if st.get("boss_battle"):
                    bb_m = self._ensure_boss_meter(st["boss_battle"])
                    st["boss_battle"]["pills_used"] = int(st["boss_battle"].get("pills_used", 0)) + 1
                    bb_m["self_heal"] = int(bb_m.get("self_heal", 0)) + int(heal_amt)
                elif et_pill:
                    et_pill["pills_used"] = int(et_pill.get("pills_used", 0)) + 1
                return pid, heal_amt

        # 3) Fallback to xx alchemy HP pills outside boss battle too
        for xpid in xx_hp_order:
            if _XX_ENG.count_item(xx_st, xpid, include_warehouse=False) > 0:
                _XX_ENG.consume_item(xx_st, xpid, 1, include_warehouse=False)
                spec = _XX_CAT.ITEMS[xpid]
                base_heal = int(spec.get("hp_val", 40)) + int(round(max_hp * float(spec.get("hp_pct", 0.15))))
                heal_amt = max(1, int(round(base_heal * heal_mult)))
                st["hp"] = min(max_hp, cur_hp + heal_amt)
                rem = _XX_ENG.count_item(xx_st, xpid, include_warehouse=False)
                self._log(f"💊 自动服丹：「{spec['name']}」回复气血 +{heal_amt}（余 {rem}）")
                return xpid, heal_amt

        return None, 0

    def _check_auto_combat_pills(self, stats: dict) -> list[str]:
        """Real auto-potion execution for HP (combat pills + xx alchemy pills) and Sword Intent (MP)."""
        st = self.state
        bag, strat, _ = self._ensure_combat_pills(st)
        used: list[str] = []
        max_hp = max(1, int(stats["max_hp"]))
        cur_hp = max_hp if st.get("hp") is None else max(0, min(max_hp, int(st["hp"])))
        hp_pct_now = (cur_hp * 100.0) / max_hp
        # During multi-wave Boss Gauntlet, trigger auto-healing slightly earlier (+10% safety threshold)
        hp_thresh = float(strat.get("hp_threshold_pct", 45))
        if st.get("boss_battle"):
            hp_thresh = max(hp_thresh, 55.0)
        if strat.get("auto_hp_enabled", True) and hp_pct_now <= hp_thresh:
            pid, _ = self._consume_one_hp_pill(stats, manual=False)
            if pid:
                used.append(pid)
        cur_intent = max(0, min(100, int(st.get("sword_intent_charge", 0))))
        if strat.get("auto_mp_enabled", False) and cur_intent <= float(strat.get("mp_threshold_pct", 30)):
            mp_pid = str(strat.get("mp_pill_id") or "mp_spirit")
            if int(bag.get(mp_pid, 0)) > 0:
                spec = COMBAT_PILL_MAP[mp_pid]
                bag[mp_pid] = int(bag[mp_pid]) - 1
                st["sword_intent_charge"] = min(100, cur_intent + int(spec["restore_pct"]))
                used.append(mp_pid)
                self._log(f"💊 自动服丹：「{spec['name']}」恢复剑意 +{spec['restore_pct']}%（余 {bag[mp_pid]}）")
        return used

    def _apply_enemy_retaliation(self, stats: dict, mob_atk: int, is_boss: bool = False) -> dict:
        """Real enemy counter-attack with defense mitigation, shield absorption, auto-potion & safe rest."""
        st = self.state
        r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
        max_hp = max(1, int(stats["max_hp"]))
        cur_hp = max_hp if st.get("hp") is None else max(1, min(max_hp, int(st["hp"])))
        mit = _BC.defense_mitigation(stats["ac_max"], r_stage)
        team_dr_pct = float(stats.get("team_dr_pct", 0))
        boss_bb = st.get("boss_battle") if is_boss else None
        if boss_bb:
            r_inf = self._player_tomb_role(st)
            team_dr_pct += float(r_inf.get("dr_pct", 0.0))
        dr = max(0.22, 1.0 - team_dr_pct / 100.0)
        raw_f = float(mob_atk) * mit * dr * random.uniform(0.90, 1.10)
        if boss_bb and time.time() < float(boss_bb.get("stagger_broken_until", 0.0)):
            raw_f *= 0.70
        if not is_boss and str(st.get("area") or "") == "0:稻草人":
            raw_f *= 0.52
        raw = (1 if random.random() < raw_f else 0) if raw_f < 1.0 else max(1, int(round(raw_f)))
        shield = max(0, int(st.get("shield", 0)))
        shield_absorbed = 0
        if shield >= raw:
            st["shield"] = shield - raw
            shield_absorbed = raw
            hp_dmg = 0
        else:
            st["shield"] = 0
            shield_absorbed = shield
            hp_dmg = raw - shield
            cur_hp = max(1, cur_hp - hp_dmg)
            st["hp"] = cur_hp
        if boss_bb:
            bb_m = self._ensure_boss_meter(boss_bb)
            mitigated_amt = max(0, int(round(float(mob_atk) - raw_f)))
            tank_credit = max(1, int(round(mitigated_amt * 0.75)) + int(round(shield_absorbed * 1.45)) + int(hp_dmg))
            bb_m["self_tank"] = int(bb_m.get("self_tank", 0)) + tank_credit

        auto_used = self._check_auto_combat_pills(stats)
        # Guard Core passive: 玄冰护罡 thorns_intent restores sword intent when taking hits
        core_bon = self._guard_core_bonuses(st)
        if hp_dmg > 0 and int(core_bon.get("thorns_intent", 0)) > 0:
            st["sword_intent_charge"] = min(100, int(st.get("sword_intent_charge", 0)) + int(core_bon["thorns_intent"]))
        cur_hp = max(1, min(max_hp, int(st.get("hp", cur_hp))))
        entered_rest = False
        if (cur_hp / max_hp) <= REST_ENTER_HP_RATIO:
            st["resting"] = True
            entered_rest = True
            if is_boss and st.get("boss_battle"):
                nm = st["boss_battle"]["name"]
                st["boss_battle"] = None
                self._log(f"🩸 气血告急且丹药不足，暂退剑冢「{nm}」回城吐纳调息...")
            elif isinstance(st.get("endless_active"), dict) and st["endless_active"].get("mode") == "tower":
                self._finish_endless_trial(reason="hp_low")
            else:
                self._log("🩸 气血低于警戒线且回血丹耗尽，自动转入【吐纳调息】快速回血（回满 85% 后自动续战）")
        return {"dmg_taken": hp_dmg, "auto_pills": auto_used, "entered_rest": entered_rest}

    def _log(self, text: str) -> None:
        evs = self.state.setdefault("events", [])
        evs.append(text)
        if len(evs) > 18:
            del evs[:-18]

    def _add_spirit_sense(self, amount: int) -> int:
        st = self.state
        if int(st.get("realm_stage", 0)) < 1:
            return 0
        prev = int(st.get("spirit_sense", 0))
        nxt = min(9999, prev + max(1, int(amount)))
        st["spirit_sense"] = nxt
        if prev < 120 <= nxt and int(st.get("realm_stage", 0)) == 1:
            self._log("✨ 剑识圆满！灵剑已孕育剑灵雏形，炼气九层圆满即可渡筑基劫唤醒剑灵！")
        return nxt - prev

    def _grant_xianyu(self, amount: int) -> int:
        amt = max(0, int(amount))
        if amt <= 0:
            return 0
        xx = _XX_ENG.ensure_xx_state(self.state)
        xx["xianyu"] = int(xx.get("xianyu", 0)) + amt
        return amt

    def _grant_exp(self, amount: int) -> int:
        st = self.state
        fs = st["flying_sword"]
        affix_stats = self._parse_worn_affixes(st.get("worn") or {})
        rune_stats = self._parse_sword_runes(fs)
        pill_exp_pct = int(self._active_pill_buff_bonuses(st=st)["exp_pct"])
        form_exp_pct = int(self._active_formation_bonuses(st=st)["exp_pct"])
        scrip_exp_pct = float(self._scripture_bonuses(st=st)["exp_pct"])
        exp_bonus_pct = min(
            120.0,
            (12.0 if fs.get("intent") == "dao" else 0.0)
            + float(affix_stats["exp_pct"])
            + min(20.0, float(rune_stats["exp_pct"]))
            + float(pill_exp_pct)
            + float(form_exp_pct)
            + float(scrip_exp_pct),
        )
        mult = 1.0 + exp_bonus_pct / 100.0
        gain = max(1, int(round(amount * mult)))
        r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
        max_l = _BC.realm_layers(r_stage)
        sub = max(1, min(max_l, int(st.get("sub_layer", 1))))
        # sw62 manual layer breakthrough + sw111 piecewise overflow decay (<150% 100%, 150~300% 50%, 300~1000% 20%, >=1000% 10%)
        layer_need = _XX_CAT.get_layer_exp(r_stage, sub)
        prev_exp = int(st.get("exp", 0))
        xx = _XX_ENG.ensure_xx_state(st)
        frac = float(xx["cult"].get("overflow_frac", 0.0))
        nxt_exp, new_frac = _XX_ENG.apply_overflow_exp_gain(prev_exp, float(gain), layer_need, frac_acc=frac)
        st["exp"] = nxt_exp
        xx["cult"]["overflow_frac"] = round(new_frac, 6)
        st["level"] = _BC.cumulative_level(r_stage, sub)
        layer_tag = f"{r_stage}:{sub}"
        if prev_exp < layer_need <= st["exp"] and xx["cult"].get("cap_notified_layer") != layer_tag:
            xx["cult"]["cap_notified_layer"] = layer_tag
            if sub < max_l:
                pill_id = _XX_CAT.REALM_BREAK_TABLE[r_stage]["break_pill"]
                pill_name = _XX_CAT.ITEMS[pill_id]["name"]
                self._log(f"✨ 当前层修为已圆满！请前往【修行】服「{pill_name}」手动破境晋阶（溢出修为已保留）")
            else:
                self._log("⚡ 当前大境修为已圆满！请备妥破境丹前往升仙台渡劫破境！")
        return st["exp"] - prev_exp

    def _sync_spirit_tier(self) -> None:
        fs = self.state["flying_sword"]
        sp = int(fs.get("spirit", 0))
        unlocked = list(fs.get("unlocked_forms") or ["embryo"])
        best_tier = int(fs.get("tier", 1))
        for spec in SPIRIT_TIERS:
            if sp >= spec["need_spirit"]:
                if spec["id"] not in unlocked:
                    unlocked.append(spec["id"])
                    self._log(f"✨ 剑灵化形解锁：「{spec['name']}」已可在养剑殿幻化！")
                if spec["tier"] > best_tier:
                    best_tier = spec["tier"]
                    fs["spirit_form"] = spec["id"]
        fs["tier"] = best_tier
        fs["unlocked_forms"] = unlocked

    def _make_loot_item(
        self,
        elite: bool,
        min_tier: int = 0,
        max_tier: int = 5,
        gear_tier_override: int | None = None,
    ) -> dict:
        st = self.state
        slot, names = random.choice(LOOT_TABLE)
        fortune_bonus = 0.08 if st["flying_sword"].get("intent") == "fortune" else 0.0
        r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))

        # Resolve 7-tier realm-bound gear era from override -> current area -> player stage fallback
        if isinstance(gear_tier_override, int) and gear_tier_override in GEAR_TIERS:
            gt = GEAR_TIERS[gear_tier_override]
        else:
            area_spec = AREAS.get(str(st.get("area") or ""))
            area_gt = area_spec.get("gear_tier") if isinstance(area_spec, dict) else None
            if isinstance(area_gt, int) and area_gt in GEAR_TIERS:
                gt = GEAR_TIERS[area_gt]
            else:
                gt = _gear_tier_for_stage(r_stage)
        gt_num = int(gt["tier"])
        es = EQUIP_SETS[str(gt["set_id"])]

        r = random.random() + (0.16 if elite else 0.0) + fortune_bonus
        if r > 1.04 or (elite and r_stage >= 3 and r > 0.99):
            tier = 5
        elif r > 0.965:
            tier = 4
        elif r > 0.86:
            tier = 3
        elif r > 0.66:
            tier = 2
        elif r > 0.34:
            tier = 1
        else:
            tier = 0

        # Clamp strictly to era quality bounds while safely respecting explicit caller min_tier / max_tier
        lo_t = max(0, min(5, max(int(gt["min_q"]), int(min_tier))))
        hi_t = max(lo_t, min(5, min(int(gt["max_q"]), int(max_tier))))
        tier = max(lo_t, min(hi_t, tier))

        role_spec = SLOT_ROLE_MAP.get(slot, SLOT_ROLE_DEFAULT)
        atk_w = float(role_spec["atk_w"])
        hp_w = float(role_spec["hp_w"])
        def_w = 1.35 if role_spec["role"] == "主防" else (0.95 if role_spec["role"] == "灵效" else 0.65)
        p_mult = float(gt["power_mult"])

        # Compact slow-burn equipment values calibrated to STAGE_ANCHORS
        base_atk = (3.2 + random.uniform(0.0, 1.2)) * (1.0 + tier * 0.22) * p_mult
        base_hp = (13.0 + random.uniform(0.0, 5.0)) * (1.0 + tier * 0.20) * p_mult
        base_def = (1.7 + random.uniform(0.0, 0.7)) * (1.0 + tier * 0.20) * p_mult
        atk = max(1, int(round(base_atk * atk_w)))
        hp = max(4, int(round(base_hp * hp_w)))
        defense = max(1, int(round(base_def * def_w)))
        score = max(1, int(round(atk * 4.5 + defense * 3.0 + hp * 0.5 + tier * 8.0 * p_mult)))

        era_name_map = GEAR_ERA_NAMES.get(gt_num, {})
        item_name = str(era_name_map.get(slot) or names[min(len(names) - 1, tier)])
        tier_label = XIANXIA_TIER_NAMES[min(len(XIANXIA_TIER_NAMES) - 1, tier)]
        item = {
            "id": secrets.token_hex(6),
            "name": item_name,
            "slot": slot,
            "slot_role": str(role_spec["role"]),
            "gear_tier": gt_num,
            "gear_tier_code": str(gt["code"]),
            "gear_era_name": str(gt["era_name"]),
            "set_id": str(es["id"]),
            "set_name": str(es["name"]),
            "set_seal": str(es["seal"]),
            "set_color": str(es["color"]),
            "tier": tier_label,
            "aff_tier": tier,
            "aff_tier_name": tier_label,
            "score": score,
            "atk": atk,
            "dc": atk,
            "def": defense,
            "ac": defense,
            "hp": hp,
            "melt_spirit": max(8, int(round((12 + tier * 10) * (0.8 + 0.25 * gt_num)))),
            "melt_gold": max(6, int(round((8 + tier * 8) * (0.7 + 0.45 * p_mult)))),
            "count": 1,
        }
        return _ensure_item_affixes(item, fallback_stage=r_stage)

    def _spawn_loot(
        self,
        elite: bool = False,
        min_tier: int = 0,
        force_pending: bool = False,
        max_tier: int = 5,
        gear_tier_override: int | None = None,
    ) -> dict:
        """所有怪物、精英与妖王不再直接掉落成品装备，统一转为锻造材料、灵锭与淬炼砂（成品装备均由玩家锻造）。"""
        st = self.state
        st["pending_loot"] = []
        r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
        eff_stage = r_stage
        if gear_tier_override is not None:
            eff_stage = min(r_stage + 1, max(eff_stage, max(0, int(gear_tier_override) - 1)))

        xx_st = _XX_ENG.ensure_xx_state(st)
        forge_sk_lv = int((xx_st.get("life_skills") or {}).get("forge", {}).get("lv", 1))

        if eff_stage <= 0:
            mat_pool = ["beast_bone", "beast_hide", "copper_ore", "tin_ore", "bronze_ingot"]
            sand_id = "sand_t1"
        elif eff_stage == 1:
            mat_pool = ["hard_bone", "hard_hide", "iron_ore", "iron_ingot", "jade_shard"]
            sand_id = "sand_t2"
        elif eff_stage == 2:
            mat_pool = ["spirit_bone", "spirit_hide", "dark_iron_ore", "dark_iron_ingot", "jade_shard"]
            sand_id = "sand_t3"
        else:
            # sw158: Only drop Lv.54 star_iron_ore once player's forge skill is high enough (>= Lv.38), else keep usable T3/T4 mats
            mat_pool = ["spirit_bone", "spirit_hide", "spirit_silver_ore", "mithril_ingot", "dark_iron_ingot", "jade_shard"]
            if r_stage >= 3 and forge_sk_lv >= 38:
                mat_pool.append("star_iron_ore")
            sand_id = "sand_t3"

        mat_id = random.choice(mat_pool)
        mat_spec = _XX_CAT.ITEMS.get(mat_id) or {"name": "灵铁锻材"}
        mat_name = str(mat_spec.get("name", mat_id))
        qty = random.randint(2, 4) if elite else random.randint(1, 2)

        tier = max(int(min_tier), 2 if elite else 0)
        tier = max(0, min(int(max_tier), tier))
        qual_by_tier = ["common", "uncommon", "rare", "epic", "legendary", "legendary"]
        qual = qual_by_tier[max(0, min(len(qual_by_tier) - 1, tier))]
        tier_name = XIANXIA_TIER_NAMES[max(0, min(len(XIANXIA_TIER_NAMES) - 1, tier))]

        xx_st = _XX_ENG.ensure_xx_state(st)
        _XX_ENG.add_item(xx_st, r_stage, mat_id, qty, quality=qual, prefer_warehouse=True)

        sand_tail = ""
        if elite:
            sand_qty = 2 if tier >= 3 else 1
            _XX_ENG.add_item(xx_st, r_stage, sand_id, sand_qty, quality="common", prefer_warehouse=True)
            sand_name = str((_XX_CAT.ITEMS.get(sand_id) or {}).get("name", "淬火砂"))
            sand_tail = f" · {sand_name}×{sand_qty}"

        display_name = f"{mat_name}×{qty}"
        aff_summary = f"锻造材料 · 供洞府锻造装备{sand_tail}"
        self._record_ground_drop(
            name=display_name,
            tier=tier,
            kind="mat",
            slot="锻材",
            affix_summary=aff_summary,
        )
        self._log(f"斩妖拾得锻材「{display_name}」({tier_name}){sand_tail}，已直入洞府灵仓（成品装备请前往洞府锻造）。")
        return {
            "id": f"mat_{mat_id}_{secrets.token_hex(3)}",
            "item_id": mat_id,
            "name": display_name,
            "kind": "mat",
            "slot": "锻材",
            "tier": tier_name,
            "aff_tier": tier,
            "aff_tier_name": tier_name,
            "aff_summary": aff_summary,
            "qty": qty,
            "quality": qual,
            "score": 0,
        }

    def _do_equip_recommended(self) -> tuple[int, int, int, int]:
        st = self.state
        fs = st["flying_sword"]
        bag = st.setdefault("bag", [])
        legacy_pending = st.get("pending_loot") or []
        if legacy_pending:
            existing_ids = {x.get("id") for x in bag if isinstance(x, dict)}
            for it in legacy_pending:
                if isinstance(it, dict) and it.get("id") not in existing_ids:
                    bag.append(it)
                    existing_ids.add(it.get("id"))
            st["pending_loot"] = []

        best_by_slot: dict[str, dict] = {}
        r_stage_eq = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
        for item in bag:
            if not isinstance(item, dict):
                continue
            _ensure_item_affixes(item, fallback_stage=r_stage_eq)
            slot = str(item.get("slot") or "法宝")
            cur = st["worn"].get(slot)
            cur_score = int(cur.get("score", 0)) if cur else 0
            item_score = int(item.get("score", 0))
            if item_score > cur_score:
                prev = best_by_slot.get(slot)
                if prev is None or (item_score, int(item.get("aff_tier", 0))) > (
                    int(prev.get("score", 0)),
                    int(prev.get("aff_tier", 0)),
                ):
                    best_by_slot[slot] = item

        if not best_by_slot:
            return 0, 0, 0, 0

        chosen_ids = {it.get("id") for it in best_by_slot.values()}
        st["bag"] = [x for x in bag if x.get("id") not in chosen_ids]

        equipped_count = 0
        total_delta = 0
        spirit_gain = 0
        gold_gain = 0
        for slot, item in best_by_slot.items():
            old = st["worn"].get(slot)
            old_score = int(old.get("score", 0)) if old else 0
            delta = int(item.get("score", 0)) - old_score
            st["worn"][slot] = item
            equipped_count += 1
            total_delta += delta
            if old:
                # sw232: 一键换强装绝不销毁换下的旧装（防止高阶+0新装因评分低于高强化旧装而被直接误融！）
                st["bag"].append(old)

        self._sync_spirit_tier()
        return equipped_count, total_delta, spirit_gain, gold_gain

    def _do_melt_inferior(self) -> tuple[int, int, int, int]:
        st = self.state
        fs = st["flying_sword"]
        bag = st.setdefault("bag", [])
        kept = []
        melted_count = 0
        spirit_gain = 0
        gold_gain = 0
        sense_gain = 0
        r_stage_ml = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))

        for item in bag:
            if not isinstance(item, dict):
                continue
            _ensure_item_affixes(item, fallback_stage=r_stage_ml)
            slot = str(item.get("slot") or "法宝")
            cur = st["worn"].get(slot)
            cur_score = int(cur.get("score", 0)) if cur else 0
            cur_gt = int(cur.get("gear_tier", 1)) if cur else 0
            item_score = int(item.get("score", 0))
            item_gt = int(item.get("gear_tier", 1))
            # sw232: 自动保护高评分、高品阶（如四阶+0胚子）、已强化、仙品/天地神兵及已锁定装备，绝不一键误融
            protected = (
                item_score > cur_score
                or item_gt > cur_gt
                or int(item.get("enhance_lv", 0)) > 0
                or int(item.get("aff_tier", 0)) >= 4
                or bool(item.get("is_divine"))
                or bool(item.get("locked"))
            )
            if protected:
                kept.append(item)
            else:
                ms = int(item.get("melt_spirit", 24))
                mg = int(item.get("melt_gold", 25))
                spirit_gain += ms
                gold_gain += mg
                sense_gain += self._add_spirit_sense(8)
                melted_count += 1

        st["bag"] = kept
        if melted_count > 0:
            fs["spirit"] += spirit_gain
            st["gold"] += gold_gain
            self._sync_spirit_tier()
        return melted_count, spirit_gain, gold_gain, sense_gain

    def _build_bag_view_and_recommend(self) -> tuple[list[dict], dict]:
        st = self.state
        worn = st.get("worn") or {}
        bag = st.get("bag") or []
        annotated_bag: list[dict] = []
        best_by_slot: dict[str, dict] = {}
        r_stage_bv = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))

        for item in bag:
            if not isinstance(item, dict):
                continue
            _ensure_item_affixes(item, fallback_stage=r_stage_bv)
            slot = str(item.get("slot") or "法宝")
            cur = worn.get(slot)
            cur_score = int(cur.get("score", 0)) if cur else 0
            item_score = int(item.get("score", 0))
            delta = item_score - cur_score
            is_upgrade = delta > 0
            annotated_bag.append({
                **item,
                "is_upgrade": is_upgrade,
                "score_delta": delta,
            })
            if is_upgrade:
                prev = best_by_slot.get(slot)
                if prev is None or (item_score, int(item.get("aff_tier", 0))) > (prev["score"], prev["aff_tier"]):
                    best_by_slot[slot] = {
                        "id": item.get("id", ""),
                        "name": item.get("name", ""),
                        "slot": slot,
                        "score": item_score,
                        "delta": delta,
                        "aff_tier": int(item.get("aff_tier", 0)),
                        "aff_tier_name": str(item.get("aff_tier_name", "普通")),
                    }

        top_upgrade = None
        if best_by_slot:
            top_upgrade = max(best_by_slot.values(), key=lambda x: (x["delta"], x["score"], x["aff_tier"]))

        equip_recommend = {
            "count": len(best_by_slot),
            "total_delta": sum(x["delta"] for x in best_by_slot.values()),
            "best_item": top_upgrade,
            "bag_count": len(bag),
            "bag_max": BAG_MAX,
        }
        return annotated_bag, equip_recommend

    def _get_boss_spec(self, boss_id: str) -> dict | None:
        return next((b for b in SWORD_TOMB_BOSSES if b["id"] == boss_id), None)

    _BOSS_ELEMENT_MAP: dict[str, tuple[str, str]] = {
        "tomb_1": ("wood", "木"),
        "tomb_2": ("metal", "金"),
        "tomb_3": ("earth", "土"),
        "tomb_4": ("fire", "火"),
        "tomb_5": ("water", "水"),
    }

    _TOMB_ROLE_PROFILES: dict[str, dict] = {
        "burst": {
            "id": "burst", "name": "破穹爆发", "short": "爆发", "category": "dps",
            "dmg_mult": 1.12, "break_dmg_mult": 1.15, "dr_pct": 0.0,
            "shield_pct": 0.0, "heal_mult": 1.0, "regen_pct": 0.0, "stagger_mult": 1.25,
            "passive_desc": "对妖王伤害+12% · 破势虚弱增伤+15% · 破势+25%（主攻输出榜）",
        },
        "aoe": {
            "id": "aoe", "name": "疾风群攻", "short": "群攻", "category": "dps",
            "dmg_mult": 1.10, "break_dmg_mult": 1.12, "dr_pct": 0.0,
            "shield_pct": 0.0, "heal_mult": 1.0, "regen_pct": 0.008, "stagger_mult": 1.18,
            "passive_desc": "对妖王伤害+10% · 破势虚弱增伤+12% · 破势+18%（主攻输出榜）",
        },
        "tank": {
            "id": "tank", "name": "玄岳护盾", "short": "护盾", "category": "tank",
            "dmg_mult": 0.98, "break_dmg_mult": 1.08, "dr_pct": 18.0,
            "shield_pct": 0.045, "heal_mult": 1.05, "regen_pct": 0.008, "stagger_mult": 1.45,
            "passive_desc": "妖王反击减伤+18% · 攻聚剑罡护盾 · 撼岳破势+45%（主攻承伤榜）",
        },
        "healer": {
            "id": "healer", "name": "寒渊治疗", "short": "治疗", "category": "heal",
            "dmg_mult": 0.96, "break_dmg_mult": 1.10, "dr_pct": 6.0,
            "shield_pct": 0.012, "heal_mult": 1.32, "regen_pct": 0.036, "stagger_mult": 1.10,
            "passive_desc": "丹药与回春疗效+32% · 每次攻伐触发甘霖回血（主攻治疗榜）",
        },
        "buffer": {
            "id": "buffer", "name": "灵韵增益", "short": "增益", "category": "heal",
            "dmg_mult": 1.04, "break_dmg_mult": 1.15, "dr_pct": 5.0,
            "shield_pct": 0.015, "heal_mult": 1.24, "regen_pct": 0.028, "stagger_mult": 1.20,
            "passive_desc": "回春疗效+24% · 破势增伤+15% · 兼具续航与辅助（主攻治疗/破势）",
        },
        "balanced": {
            "id": "balanced", "name": "太极均衡", "short": "均衡", "category": "balanced",
            "dmg_mult": 1.06, "break_dmg_mult": 1.08, "dr_pct": 8.0,
            "shield_pct": 0.022, "heal_mult": 1.14, "regen_pct": 0.018, "stagger_mult": 1.12,
            "passive_desc": "攻+6% · 减伤+8% · 攻聚薄盾与微澜回春（三榜均衡兼修）",
        },
    }

    def _player_tomb_role(self, st: dict) -> dict:
        """Resolve player's active combat class/role from Bagua specialization or primary Five-Element meridian."""
        xx = _XX_ENG.ensure_xx_state(st)
        try:
            bg = _XX_ENG._compute_bagua_view(st, xx)
            pr = str(bg.get("primary_role") or "balanced")
        except Exception:
            pr = "balanced"
        if pr == "balanced":
            el = str((xx.get("sword_elements") or {}).get("primary") or "")
            el_map = {"metal": "burst", "fire": "aoe", "earth": "tank", "water": "healer", "wood": "buffer"}
            pr = el_map.get(el, "balanced")
        return dict(self._TOMB_ROLE_PROFILES.get(pr, self._TOMB_ROLE_PROFILES["balanced"]))

    def _ensure_boss_meter(self, bb: dict) -> dict:
        m = bb.setdefault("meter", {"self_dps": 0, "self_tank": 0, "self_heal": 0})
        bb.setdefault("stagger", 0.0)
        bb.setdefault("stagger_max", 100.0)
        bb.setdefault("stagger_broken_until", 0.0)
        bb.setdefault("break_count", 0)
        return m

    def _build_boss_analytics(self, bb: dict, spec: dict, now: float | None = None) -> dict:
        """Build 3-board Role Contribution Meter (输出榜 / 承伤榜 / 治疗榜) + Stagger + Element metadata."""
        now_t = float(now if now is not None else time.time())
        st = self.state
        m = self._ensure_boss_meter(bb)
        role_inf = self._player_tomb_role(st)
        bid = str(bb.get("boss_id") or spec.get("id") or "tomb_1")
        el_id, el_cn = self._BOSS_ELEMENT_MAP.get(bid, ("water", "水"))

        stag_max = max(1.0, float(bb.get("stagger_max", 100.0)))
        broken_until = float(bb.get("stagger_broken_until", 0.0))
        stag_broken = now_t < broken_until
        stag_rem = round(max(0.0, broken_until - now_t), 1)
        stag_pct = 100 if stag_broken else max(0, min(100, int(round((float(bb.get("stagger", 0.0)) / stag_max) * 100.0))))

        # Compute overall 4-wave fight progress [0.05..1.0] to pace peer role benchmarks cleanly
        waves = _IC.get_boss_waves(spec["id"], spec["name"])
        w_tot = max(1, len(waves))
        w_idx = max(1, min(w_tot, int(bb.get("wave_idx", 1))))
        cur_hp_frac = 1.0 - (max(0, int(bb.get("hp", 0))) / max(1, int(bb.get("max_hp", 1))))
        prog = max(0.06, min(1.0, ((w_idx - 1) + cur_hp_frac) / w_tot))
        elapsed = max(1.0, now_t - float(bb.get("started_at", now_t)))
        t_factor = max(prog, min(1.0, elapsed / max(25.0, float(spec.get("time_limit", 90)) * 0.65)))

        boss_base_hp = max(300, int(spec.get("hp", 2000)))
        boss_base_atk = max(8, int(spec.get("atk", 16)))
        dps_scale = boss_base_hp * 1.15 * t_factor
        tank_scale = boss_base_atk * 22.0 * t_factor
        heal_scale = boss_base_atk * 14.0 * t_factor

        # 4 distinct class-archetype realm peers so DPS / Tank / Healer roles clearly shine on their own boards
        peer_specs = [
            ("沧溟剑客", "爆发", 0.96, 0.34, 0.18),
            ("凌霄青锋", "群攻", 0.88, 0.40, 0.24),
            ("镇岳铁壁", "护盾", 0.56, 0.96, 0.42),
            ("素心灵医", "治疗", 0.44, 0.48, 0.94),
        ]
        # Deterministic micro-jitter per battle so numbers feel live without flickering every poll
        seed_val = int(float(bb.get("started_at", 1.0))) % 97
        self_name = str(st.get("name") or "本尊剑修")
        self_dps = max(0, int(m.get("self_dps", 0)))
        self_tank = max(0, int(m.get("self_tank", 0)))
        self_heal = max(0, int(m.get("self_heal", 0)))

        def _make_board(key_idx: int, scale: float, self_val: int) -> tuple[list[dict], int]:
            rows = [{"name": self_name, "role_short": role_inf["short"], "value": self_val, "is_self": True}]
            for i, ps in enumerate(peer_specs):
                jit = 0.94 + (((seed_val + i * 17 + key_idx * 13) % 13) * 0.01)
                val = max(1, int(round(scale * ps[key_idx] * jit)))
                rows.append({"name": ps[0], "role_short": ps[1], "value": val, "is_self": False})
            rows.sort(key=lambda r: (-r["value"], 0 if r["is_self"] else 1))
            top_v = max(1, rows[0]["value"])
            self_rk = 5
            out = []
            for idx, r in enumerate(rows[:5], start=1):
                if r["is_self"]:
                    self_rk = idx
                out.append({
                    "rank": idx,
                    "name": r["name"],
                    "role_short": r["role_short"],
                    "value": r["value"],
                    "pct": max(4, min(100, int(round((r["value"] / top_v) * 100.0)))) if r["value"] > 0 else 0,
                    "is_self": r["is_self"],
                })
            return out, self_rk

        dps_rows, dps_rk = _make_board(2, dps_scale, self_dps)
        tank_rows, tank_rk = _make_board(3, tank_scale, self_tank)
        heal_rows, heal_rk = _make_board(4, heal_scale, self_heal)

        board_ranks = [
            (dps_rk, "dps", "输出首席"),
            (tank_rk, "tank", "承伤首席"),
            (heal_rk, "heal", "治疗首席"),
        ]
        # Prefer player's own primary category on ties
        pref_cat = role_inf.get("category", "dps")
        board_ranks.sort(key=lambda x: (x[0], 0 if x[1] == pref_cat else 1))
        best_rank, best_board, best_title = board_ranks[0]

        return {
            "element": el_id,
            "element_name": el_cn,
            "phase_markers": [35, 70],
            "stagger_pct": stag_pct,
            "stagger_broken": stag_broken,
            "stagger_broken_rem": stag_rem,
            "break_count": int(bb.get("break_count", 0)),
            "role": {
                "id": role_inf["id"],
                "name": role_inf["name"],
                "short": role_inf["short"],
                "category": role_inf["category"],
                "passive_desc": role_inf["passive_desc"],
            },
            "ranks": {
                "dps": dps_rk,
                "tank": tank_rk,
                "heal": heal_rk,
                "best_rank": best_rank,
                "best_board": best_board,
                "best_title": best_title if best_rank == 1 else ("三榜前三" if best_rank <= 3 else "稳步参战"),
            },
            "boards": {
                "dps": dps_rows,
                "tank": tank_rows,
                "heal": heal_rows,
            },
        }

    def _boss_realm_status(self, boss_stage: int) -> tuple[int, str, bool]:
        player_stage = int(self.state.get("realm_stage", 0))
        realm_diff = player_stage - int(boss_stage)
        if realm_diff <= -1:
            label = "越境苦战"
        elif realm_diff == 0:
            label = "同境死斗"
        elif realm_diff == 1:
            label = "高境压制"
        elif realm_diff == 2:
            label = "高境碾压"
        else:
            label = "境界秒杀"
        return realm_diff, label, bool(realm_diff >= 2)

    def _calc_boss_damage(self, bb: dict, raw_dmg: int, is_ult: bool = False) -> tuple[int, int, str]:
        """Real boss damage scaling without artificial 2.6% hard-cap — forging & gear upgrades truly matter!"""
        boss_stage = int(bb.get("realm_stage", 1))
        realm_diff, label, _ = self._boss_realm_status(boss_stage)
        base = max(1, int(raw_dmg))
        if realm_diff <= -1:
            dmg = int(round(base * 0.68))
        elif realm_diff == 0:
            dmg = int(round(base * 1.00))
        elif realm_diff == 1:
            dmg = int(round(base * 1.45))
        elif realm_diff == 2:
            dmg = int(round(base * 2.40))
        else:
            dmg = int(round(base * 4.50))
        return max(1, dmg), realm_diff, label

    def _grant_boss_wave_rewards(self, bb: dict, spec: dict, wave_spec: dict) -> dict:
        """Grant per-wave kill rewards for Demon King Waves 1-3 (gold/exp/spirit + T4/T5 mats + Inner Cores + ultra-rare roll)."""
        st = self.state
        layer = int(spec["layer"])
        w_idx = int(wave_spec["wave"])
        if not bb.get("reward_eligible", True):
            empty_item = {
                "wave": w_idx,
                "name": wave_spec["name"],
                "role_label": wave_spec["role_label"],
                "gold": 0,
                "exp": 0,
                "spirit": 0,
                "mats": [],
                "core_name": "",
                "reward_capped": True,
            }
            bb.setdefault("wave_rewards", []).append(empty_item)
            self._log(f"⚔️ 斩破【{wave_spec['role_label']}】「{wave_spec['name']}」（剑冢令不足，本轮演武无掉落）")
            return empty_item
        rew = spec["rewards"]
        ratio = float(wave_spec.get("rew_ratio", 0.20))
        core_bon = self._guard_core_bonuses(st)
        xx_st_w = _XX_ENG.ensure_xx_state(st)
        bg_drop_pct = float(_XX_ENG._calc_bagua_bonuses(xx_st_w, forge_lv=int((st.get("flying_sword") or {}).get("forge_lv", 0))).get("drop_pct", 0.0))
        rare_mult = 1.0 + (float(core_bon.get("rare_drop_pct", 0.0)) + bg_drop_pct) / 100.0

        gold_g = max(12, int(round(rew["gold"] * ratio)))
        spirit_g = max(8, int(round(rew["spirit"] * ratio)))
        # sw184: anchor Demon King wave EXP to unified xx_engine curve (~15~25 min equivalent per wave)
        base_hr, _ = _XX_ENG.calc_cult_exp_per_hr(st, mode="hunt", area_id=str(st.get("area") or "0:稻草人"))
        wave_exp_raw = max(8, int(round(base_hr * (0.35 * ratio))))
        exp_g = self._grant_exp(wave_exp_raw)
        st["gold"] += gold_g
        st["flying_sword"]["spirit"] += spirit_g
        self._sync_spirit_tier()

        xx_st = _XX_ENG.ensure_xx_state(st)
        r_stg = max(0, min(9, int(st.get("realm_stage", 0))))
        mats_dropped: list[str] = []

        # sw158: Layered wave material drops aligned with Boss Layer & Player Realm (no T5/ultra mats on Layer 1~2!)
        if layer <= 1:
            # 1重（炼气圆满）：掉落二阶实用锻材（精铁锭/韧骨/韧皮/玉简）
            w_pool = ["iron_ingot", "hard_bone", "hard_hide", "jade_shard"]
            if random.random() < (0.35 if w_idx == 1 else (0.70 if w_idx == 2 else 1.0)) * rare_mult:
                mid = random.choice(w_pool)
                qty = 2 if w_idx >= 3 else 1
                _XX_ENG.add_item(xx_st, r_stg, mid, qty, quality="uncommon" if w_idx < 3 else "rare")
                mats_dropped.append(f"{_XX_CAT.ITEMS[mid]['name']}×{qty}")
        elif layer == 2:
            # 2重（筑基圆满）：主掉三阶锻材 + 第3轮领主 28% 小概率尝鲜 T4 妖材（不掉 T5）
            w_pool = ["dark_iron_ingot", "spirit_bone", "spirit_hide", "jade_shard"]
            if random.random() < (0.40 if w_idx == 1 else (0.75 if w_idx == 2 else 1.0)) * rare_mult:
                mid = random.choice(w_pool)
                qty = 2 if w_idx >= 3 else 1
                _XX_ENG.add_item(xx_st, r_stg, mid, qty, quality="rare")
                mats_dropped.append(f"{_XX_CAT.ITEMS[mid]['name']}×{qty}")
            if w_idx >= 3 and random.random() < 0.28 * rare_mult:
                mid4 = random.choice(_XX_CAT.BOSS_MATS_T4)
                _XX_ENG.add_item(xx_st, r_stg, mid4, 1, quality="rare")
                mats_dropped.append(f"{_XX_CAT.ITEMS[mid4]['name']}×1")
        else:
            # 3~5重（金丹~化神）：主产 T4 妖材，3重第3轮起小概率出 T5，4~5重稳产 T5 与极稀核心材
            t4_chance = (0.30 if w_idx == 1 else (0.68 if w_idx == 2 else 1.0)) * rare_mult
            if random.random() < t4_chance:
                mid = random.choice(_XX_CAT.BOSS_MATS_T4)
                qty = 2 if (w_idx >= 3 and (layer >= 4 or random.random() < 0.45)) else 1
                _XX_ENG.add_item(xx_st, r_stg, mid, qty, quality="rare")
                mats_dropped.append(f"{_XX_CAT.ITEMS[mid]['name']}×{qty}")

            t5_chance = (
                (0.12 if (w_idx == 2 and layer >= 4) else 0.0)
                + ((0.14 if layer == 3 else (0.32 + (layer - 3) * 0.08)) if w_idx >= 3 else 0.0)
            ) * rare_mult
            if t5_chance > 0 and random.random() < t5_chance:
                mid5 = random.choice(_XX_CAT.BOSS_MATS_T5)
                _XX_ENG.add_item(xx_st, r_stg, mid5, 1, quality="epic")
                m5_name = _XX_CAT.ITEMS[mid5]["name"]
                mats_dropped.append(f"{m5_name}×1")
                self._record_ground_drop(name=m5_name, tier=5, kind="mat", slot="五阶妖材", affix_summary="殿前领主稀有掉落")

            ur_chance = ((0.0020 if (w_idx == 2 and layer >= 4) else (0.0035 + (layer - 2) * 0.0018 if w_idx >= 3 else 0.0)) * rare_mult)
            if ur_chance > 0 and random.random() < ur_chance:
                umid = random.choice(_XX_CAT.ULTRA_RARE_CORE_MATS)
                _XX_ENG.add_item(xx_st, r_stg, umid, 1, quality="legendary")
                u_name = _XX_CAT.ITEMS[umid]["name"]
                mats_dropped.append(f"【极稀】{u_name}×1")
                self._record_ground_drop(name=u_name, tier=5, kind="exotic", slot="极稀核心材料", affix_summary="引仙剑格升星至宝")
                self._log(f"🌟 极稀降世！击破{wave_spec['role_label']}「{wave_spec['name']}」爆出核心珍材「{u_name}」×1！")

        # Inner Core drop per wave (Wave 1: 42% 凡/灵; Wave 2: 62% 灵/玄 + 10%地; Wave 3: 82% 玄/地特殊丹)
        dropped_core = None
        c_roll = random.random()
        if w_idx == 1 and c_roll < 0.42 * rare_mult:
            r_pick = 2 if random.random() < 0.35 else 1
            dropped_core = self._add_inner_core(_IC.spawn_wild_inner_core(wave_spec["name"], int(spec.get("realm_stage", 2)), r_pick))
        elif w_idx == 2 and c_roll < 0.62 * rare_mult:
            r_sub = random.random()
            r_pick = 4 if r_sub < 0.12 * rare_mult else (3 if r_sub < 0.50 else 2)
            dropped_core = self._add_inner_core(_IC.spawn_wild_inner_core(wave_spec["name"], int(spec.get("realm_stage", 2)), r_pick))
        elif w_idx >= 3 and c_roll < 0.82 * rare_mult:
            r_pick = 4 if random.random() < 0.38 * rare_mult else 3
            dropped_core = self._add_inner_core(_IC.spawn_wild_inner_core(wave_spec["name"], int(spec.get("realm_stage", 2)), r_pick))

        summary_item = {
            "wave": w_idx,
            "name": wave_spec["name"],
            "role_label": wave_spec["role_label"],
            "gold": gold_g,
            "exp": exp_g,
            "spirit": spirit_g,
            "mats": mats_dropped,
            "core_name": f"{dropped_core['rarity_label']}·{dropped_core['name']}" if dropped_core else "",
        }
        bb.setdefault("wave_rewards", []).append(summary_item)
        extra_bits = list(mats_dropped)
        if dropped_core:
            extra_bits.append(f"{dropped_core['rarity_label']}内丹「{dropped_core['name']}」")
        tail = (" · 掉落 " + "、".join(extra_bits)) if extra_bits else ""
        self._log(f"⚔️ 斩破【{wave_spec['role_label']}】「{wave_spec['name']}」！修为+{exp_g} · 灵金+{gold_g} · 剑灵+{spirit_g}{tail}")
        return summary_item

    def _try_wild_core_and_rare_drop(self, area: dict) -> None:
        """Every wild monster kill rolls for monster-specific Inner Cores; elites also roll T4 mats & ultra-rare core mats."""
        st = self.state
        elite = bool(area.get("elite", False))
        m_name = str(area.get("mob") or area.get("name") or "山海妖兽")
        m_stage = max(0, int(area.get("req_stage", st.get("realm_stage", 0))))
        core_bon = self._guard_core_bonuses(st)
        xx_drop_st = _XX_ENG.ensure_xx_state(st)
        bg_drop_w = float(_XX_ENG._calc_bagua_bonuses(xx_drop_st, forge_lv=int((st.get("flying_sword") or {}).get("forge_lv", 0))).get("drop_pct", 0.0))
        rare_mult = 1.0 + (float(core_bon.get("rare_drop_pct", 0.0)) + bg_drop_w) / 100.0

        roll = random.random()
        if elite:
            if roll < 0.022 * rare_mult:
                self._add_inner_core(_IC.spawn_wild_inner_core(m_name, m_stage, 4))
            elif roll < 0.11 * rare_mult:
                self._add_inner_core(_IC.spawn_wild_inner_core(m_name, m_stage, 3))
            elif roll < 0.34 * rare_mult:
                self._add_inner_core(_IC.spawn_wild_inner_core(m_name, m_stage, 2))
            # sw158: Gate T4 monster mats & T5 ultra-rare core mats strictly to JinDan+ (stage >= 3) elites;
            # lower-realm elites drop realm-matched forging ingots/jade instead of unusable endgame mats!
            xx_st = _XX_ENG.ensure_xx_state(st)
            r_stg = max(0, min(9, int(st.get("realm_stage", 0))))
            if m_stage >= 3 and r_stg >= 3:
                if random.random() < 0.035 * rare_mult:
                    mid = random.choice(_XX_CAT.BOSS_MATS_T4)
                    _XX_ENG.add_item(xx_st, r_stg, mid, 1, quality="rare")
                if random.random() < 0.0015 * rare_mult:
                    umid = random.choice(_XX_CAT.ULTRA_RARE_CORE_MATS)
                    _XX_ENG.add_item(xx_st, r_stg, umid, 1, quality="legendary")
                    u_name = _XX_CAT.ITEMS[umid]["name"]
                    self._record_ground_drop(name=u_name, tier=5, kind="exotic", slot="极稀核心材料", affix_summary="精英妖兽极稀掉落")
                    self._log(f"🌟 鸿运齐天！斩杀金丹以上精英「{m_name}」爆出极稀核心材料「{u_name}」×1！")
            elif m_stage >= 1 and random.random() < 0.08 * rare_mult:
                mid = random.choice(["dark_iron_ingot", "jade_shard"] if m_stage >= 2 else ["iron_ingot", "jade_shard"])
                _XX_ENG.add_item(xx_st, r_stg, mid, 1, quality="uncommon" if m_stage == 1 else "rare")
        else:
            if roll < 0.005 * rare_mult:
                self._add_inner_core(_IC.spawn_wild_inner_core(m_name, m_stage, 3))
            elif roll < 0.042 * rare_mult:
                self._add_inner_core(_IC.spawn_wild_inner_core(m_name, m_stage, 2))
            elif roll < 0.18 * rare_mult:
                self._add_inner_core(_IC.spawn_wild_inner_core(m_name, m_stage, 1))

    def _resolve_boss_victory(self, bb: dict) -> dict:
        st = self.state
        spec = self._get_boss_spec(bb["boss_id"]) or SWORD_TOMB_BOSSES[0]
        layer = int(spec["layer"])
        first_clear = layer > int(st.get("tomb_cleared", 0))

        # Phase 3: 3-day accumulating Sword Tomb Token Pool (max 9, +1/8h; deducted upfront on boss_challenge!)
        now_v = time.time()
        t_pool = _DC.ensure_tomb_tokens(st, now_v)
        if "token_consumed" in bb:
            reward_allowed = bool(bb.get("reward_eligible", False))
        else:
            reward_allowed = int(t_pool["tokens"]) > 0
            if reward_allowed:
                t_pool["tokens"] = int(t_pool["tokens"]) - 1
        reward_max = int(t_pool["max_tokens"])
        reward_used = reward_max - int(t_pool["tokens"])

        st["kills"] += 1
        if first_clear:
            st["tomb_cleared"] = layer
        tk = st.setdefault("tomb_kills", {})
        tk[spec["id"]] = int(tk.get(spec["id"], 0)) + 1
        self._unlock_codex("codex_mobs", spec["id"])

        if not reward_allowed:
            outcome = {
                "id": secrets.token_hex(4),
                "victory": True,
                "first_clear": first_clear,
                "reward_capped": True,
                "daily_reward_used": reward_used,
                "daily_reward_max": reward_max,
                "boss_id": spec["id"],
                "boss_name": spec["name"],
                "layer": layer,
                "gold": 0,
                "spirit": 0,
                "xianyu": 0,
                "exp": 0,
                "loot_name": "",
                "loot_tier": "",
                "gift_drop": "",
                "dropped_scroll": None,
                "boss_chest": None,
                "at": time.time(),
            }
            st["boss_battle"] = None
            st["last_boss_outcome"] = outcome
            self._log(f"⚔️ 斩破剑冢第{layer}重「{spec['name']}」！剑冢战令（0/{reward_max}，每8h自动回1枚）暂空，本次仅作试剑历练。")
            return outcome
        rew = spec["rewards"]
        final_analytics = self._build_boss_analytics(bb, spec, now=now_v)
        best_rk = int(final_analytics["ranks"]["best_rank"])
        best_title = str(final_analytics["ranks"]["best_title"])
        role_gold_mult = 1.20 if best_rk == 1 else (1.10 if best_rk <= 3 else 1.0)
        role_exp_mult = 1.15 if best_rk == 1 else (1.08 if best_rk <= 3 else 1.0)
        role_award = {
            "rank": best_rk,
            "board": final_analytics["ranks"]["best_board"],
            "title": best_title,
            "gold_bonus_pct": int(round((role_gold_mult - 1.0) * 100)),
            "exp_bonus_pct": int(round((role_exp_mult - 1.0) * 100)),
        }
        gold_gain = int(round((int(rew["gold"] * (1.5 if first_clear else 1.0)) + int(rew.get("lingfu", 0)) * 18) * role_gold_mult))
        spirit_gain = int(rew["spirit"] * (1.4 if first_clear else 1.0))
        xianyu_gain = max(2, int(rew.get("lingfu", 15)) // 5) * (2 if first_clear else 1)
        base_hr_cl, _ = _XX_ENG.calc_cult_exp_per_hr(st, mode="hunt", area_id=str(st.get("area") or "0:稻草人"))
        boss_exp_raw = max(20, int(round(base_hr_cl * (1.25 if first_clear else 0.85) * role_exp_mult)))
        exp_gain = self._grant_exp(boss_exp_raw)

        st["gold"] += gold_gain
        self._grant_xianyu(xianyu_gain)
        st["flying_sword"]["spirit"] += spirit_gain
        self._sync_spirit_tier()
        boss_gt = int(_gear_tier_for_stage(int(spec.get("realm_stage", 2)))["tier"])
        loot = self._spawn_loot(elite=True, min_tier=spec["guaranteed_tier"], force_pending=True, gear_tier_override=boss_gt)
        gift_id = random.choice(list(SPIRIT_GIFTS.keys()))
        xx_st_b = _XX_ENG.ensure_xx_state(st)
        _XX_ENG.add_item(xx_st_b, max(0, min(9, int(st.get("realm_stage", 0)))), gift_id, 1, quality="rare", prefer_warehouse=False)
        gift_name = SPIRIT_GIFTS[gift_id]["name"]

        # Pillar 3: Boss-dropped rare Squad Formation Scroll
        scrolls, learned, _ = self._ensure_formations(st)
        dropped_scroll = None
        scroll_fid = TOMB_LAYER_SCROLL_MAP.get(layer)
        if scroll_fid and scroll_fid in SQUAD_FORMATION_MAP:
            need_scroll = (scroll_fid not in learned) and int(scrolls.get(scroll_fid, 0)) == 0
            if first_clear or need_scroll or random.random() < 0.45:
                scrolls[scroll_fid] = int(scrolls.get(scroll_fid, 0)) + 1
                f_spec = SQUAD_FORMATION_MAP[scroll_fid]
                dropped_scroll = {"id": scroll_fid, "name": f_spec["name"], "scroll_name": f"{f_spec['name']}图"}
                self._record_ground_drop(
                    name=dropped_scroll["scroll_name"],
                    tier=5 if layer >= 4 else 4,
                    kind="scroll",
                    slot="阵图",
                    affix_summary=f"剑阵卷轴 · {f_spec['name']}",
                )

        # Rare T4/T5 Life-Skill Tool drop from Sword Tomb Bosses (Layer 2-3: 1.5% T4; Layer 4-5: 0.5% T5 / 2.5% T4)
        dropped_rare_tool = None
        if layer >= 2:
            rt_roll = random.random()
            rt_id = None
            rt_qual = "epic"
            rt_tier = 4
            if layer >= 4:
                if rt_roll < 0.005:
                    rt_id = random.choice(_XX_CAT.RARE_TOOLS_T5)
                    rt_qual = "legendary"
                    rt_tier = 5
                elif rt_roll < 0.030:
                    rt_id = random.choice(_XX_CAT.RARE_TOOLS_T4)
                    rt_qual = "epic"
                    rt_tier = 4
            else:
                if rt_roll < 0.015:
                    rt_id = random.choice(_XX_CAT.RARE_TOOLS_T4)
                    rt_qual = "epic"
                    rt_tier = 4
            if rt_id:
                xx_st = _XX_ENG.ensure_xx_state(st)
                r_stg = max(0, min(9, int(st.get("realm_stage", 0))))
                _XX_ENG.add_item(xx_st, r_stg, rt_id, 1, quality=rt_qual)
                rt_spec = _XX_CAT.ITEMS[rt_id]
                dropped_rare_tool = {"id": rt_id, "name": rt_spec["name"], "tier": rt_tier, "desc": rt_spec.get("desc", "")}
                self._record_ground_drop(
                    name=rt_spec["name"],
                    tier=rt_tier,
                    kind="tool",
                    slot="稀世工具",
                    affix_summary=f"速度+{int(round(rt_spec.get('speed_bonus', 0)*100))}% · 高品+{int(round(rt_spec.get('quality_bonus', 0)*100))}%",
                )
                self._log(f"✨ 剑冢妖王遗宝！喜获稀世工具「{rt_spec['name']}」×1！")

        # sw152/sw158: Layered Demon King Final Wave Material Drops (strictly matched to Boss Layer!)
        core_bon_v = self._guard_core_bonuses(st)
        rare_mult_v = 1.0 + float(core_bon_v.get("rare_drop_pct", 0.0)) / 100.0
        xx_st_v = _XX_ENG.ensure_xx_state(st)
        r_stg_v = max(0, min(9, int(st.get("realm_stage", 0))))
        boss_mats_dropped: list[dict] = []
        dropped_ultra_mat = None

        if layer <= 1:
            # 第1重（炼气圆满）：稳掉二/三阶实用灵锭与玉简（不越级掉 T4/T5）
            m_id = random.choice(["iron_ingot", "dark_iron_ingot", "jade_shard"])
            m_qty = 3 if first_clear else 2
            _XX_ENG.add_item(xx_st_v, r_stg_v, m_id, m_qty, quality="rare")
            boss_mats_dropped.append({"id": m_id, "name": _XX_CAT.ITEMS[m_id]["name"], "qty": m_qty, "tier": int(_XX_CAT.ITEMS[m_id].get("tier", 2))})
        elif layer == 2:
            # 第2重（筑基圆满）：稳掉 1~2 枚 T4 妖材（不掉 T5 与五阶极稀材）
            t4_id = random.choice(_XX_CAT.BOSS_MATS_T4)
            t4_qty = 2 if first_clear else 1
            _XX_ENG.add_item(xx_st_v, r_stg_v, t4_id, t4_qty, quality="rare")
            boss_mats_dropped.append({"id": t4_id, "name": _XX_CAT.ITEMS[t4_id]["name"], "qty": t4_qty, "tier": 4})
        else:
            # 第3~5重（金丹/元婴/化神）：稳掉 T4 妖材；第3重起概率掉 T5（4~5重必掉 T5）；第3重起开放极稀核心材与太虚混元晶
            t4_id = random.choice(_XX_CAT.BOSS_MATS_T4)
            t4_qty = 2 if (layer >= 4 or first_clear) else 1
            _XX_ENG.add_item(xx_st_v, r_stg_v, t4_id, t4_qty, quality="rare")
            boss_mats_dropped.append({"id": t4_id, "name": _XX_CAT.ITEMS[t4_id]["name"], "qty": t4_qty, "tier": 4})

            t5_prob = 1.0 if (layer >= 4 or first_clear) else (0.38 * rare_mult_v)
            if random.random() < t5_prob:
                t5_id = random.choice(_XX_CAT.BOSS_MATS_T5)
                t5_qty = 2 if (layer >= 5 and first_clear) else 1
                _XX_ENG.add_item(xx_st_v, r_stg_v, t5_id, t5_qty, quality="epic")
                t5_name = _XX_CAT.ITEMS[t5_id]["name"]
                boss_mats_dropped.append({"id": t5_id, "name": t5_name, "qty": t5_qty, "tier": 5})
                self._record_ground_drop(name=t5_name, tier=5, kind="mat", slot="五阶妖王材", affix_summary=f"{spec['name']}本源材料")

            ur_p = (0.18 if (first_clear and layer >= 4) else (0.015 + (layer - 2) * 0.005)) * rare_mult_v
            ur_pity = int(st.get("tomb_ultra_pity", 0) or 0)
            pity_triggered = (layer >= 4 and ur_pity + 1 >= 15)
            if pity_triggered or random.random() < ur_p:
                st["tomb_ultra_pity"] = 0
                um_id = "universal_taixu_crystal" if random.random() < 0.28 else random.choice(_XX_CAT.ULTRA_RARE_CORE_MATS)
                _XX_ENG.add_item(xx_st_v, r_stg_v, um_id, 1, quality="legendary")
                um_spec = _XX_CAT.ITEMS[um_id]
                dropped_ultra_mat = {"id": um_id, "name": um_spec["name"], "tier": 5, "desc": um_spec.get("desc", "")}
                self._record_ground_drop(name=um_spec["name"], tier=5, kind="exotic", slot="极稀核心材料", affix_summary="引仙剑格升星至宝")
                pity_tag = "（15次保底触发！）" if pity_triggered else ""
                self._log(f"🌟 绝世奇珍！斩杀妖王「{spec['name']}」爆出极稀核心材料「{um_spec['name']}」×1{pity_tag}！")
            elif layer >= 4:
                st["tomb_ultra_pity"] = ur_pity + 1

            # Rare Demon King drop: 护炉防爆符 (layer >= 3: 8%+3%*(layer-3), first_clear layer>=4: 35%)
            fg_p = (0.35 if (first_clear and layer >= 4) else (0.08 + max(0, layer - 3) * 0.03)) * rare_mult_v
            if layer >= 3 and random.random() < fg_p:
                _XX_ENG.add_item(xx_st_v, r_stg_v, "tal_furnace_guard", 1, quality="epic", prefer_warehouse=True)
                boss_mats_dropped.append({"id": "tal_furnace_guard", "name": "护炉防爆符", "qty": 1, "tier": 4})
                self._record_ground_drop(name="护炉防爆符", tier=4, kind="mat", slot="天炉防爆符", affix_summary="冲天地级失败免反噬、保资格")
                self._log(f"🛡️ 稀世灵符！斩杀妖王「{spec['name']}」获赠「护炉防爆符」×1！")

        # Demon King Inner Core (First clear 100% 天品王丹; repeat 45%+layer*6% 天品王丹; ultra-rare 0.5%+layer*0.14% 仙品神丹!)
        dropped_boss_core = None
        mythic_p = (0.005 + layer * 0.0014) * rare_mult_v
        king_p = 1.0 if first_clear else min(0.88, (0.45 + layer * 0.06) * rare_mult_v)
        if random.random() < mythic_p:
            dropped_boss_core = self._add_inner_core(_IC.spawn_boss_inner_core(spec["id"], int(spec.get("realm_stage", 3)), mythic=True))
        elif random.random() < king_p:
            dropped_boss_core = self._add_inner_core(_IC.spawn_boss_inner_core(spec["id"], int(spec.get("realm_stage", 3)), mythic=False))
        else:
            # Even when King Core doesn't drop on repeat clear, drop a guaranteed 地品 Special Core!
            dropped_boss_core = self._add_inner_core(_IC.spawn_wild_inner_core(spec["name"], int(spec.get("realm_stage", 3)), 4))

        # sw46: Spawn Ground Boss Treasure Chest
        chest_items: list[dict] = []
        if loot:
            l_tier = max(0, min(5, int(loot.get("aff_tier", 2))))
            chest_items.append({
                "name": str(loot["name"]),
                "kind": str(loot.get("kind", "mat")),
                "slot": str(loot.get("slot", "锻材")),
                "tier": l_tier,
                "tier_label": str(loot.get("tier") or XIANXIA_TIER_NAMES[l_tier]),
                "affix_summary": str(loot.get("aff_summary", "")),
            })
        if dropped_scroll:
            s_tier = 5 if layer >= 4 else 4
            chest_items.append({
                "name": str(dropped_scroll["scroll_name"]),
                "kind": "scroll",
                "slot": "阵图",
                "tier": s_tier,
                "tier_label": XIANXIA_TIER_NAMES[s_tier],
                "affix_summary": f"剑阵卷轴 · {dropped_scroll['name']}",
            })
        if dropped_rare_tool:
            rt_t = int(dropped_rare_tool["tier"])
            chest_items.append({
                "name": str(dropped_rare_tool["name"]),
                "kind": "tool",
                "slot": "稀世工具",
                "tier": rt_t,
                "tier_label": XIANXIA_TIER_NAMES[rt_t],
                "affix_summary": str(dropped_rare_tool["desc"]),
            })
        if dropped_boss_core:
            bc_t = min(5, int(dropped_boss_core.get("rarity", 5)))
            chest_items.append({
                "name": f"{dropped_boss_core['rarity_label']}内丹·{dropped_boss_core['name']}",
                "kind": "core",
                "slot": "剑格内丹",
                "tier": bc_t,
                "tier_label": dropped_boss_core["rarity_label"],
                "affix_summary": dropped_boss_core.get("effect_name") or _IC.core_stat_summary(dropped_boss_core),
            })
        if dropped_ultra_mat:
            chest_items.append({
                "name": str(dropped_ultra_mat["name"]),
                "kind": "exotic",
                "slot": "极稀核心材",
                "tier": 5,
                "tier_label": XIANXIA_TIER_NAMES[5],
                "affix_summary": "引仙剑格升星至宝",
            })
        for bm in boss_mats_dropped:
            chest_items.append({
                "name": f"{bm['name']}×{bm['qty']}",
                "kind": "mat",
                "slot": f"T{bm['tier']}妖材",
                "tier": bm["tier"],
                "tier_label": XIANXIA_TIER_NAMES[min(5, bm["tier"])],
                "affix_summary": "剑冢妖王专属高阶妖材",
            })
        chest_items.append({
            "name": f"剑灵灵礼·{gift_name}",
            "kind": "mat",
            "slot": "灵礼",
            "tier": 3,
            "tier_label": XIANXIA_TIER_NAMES[3],
            "affix_summary": "赠予剑灵提升羁绊好感",
        })
        boss_chest = self._spawn_boss_chest(
            spec=spec,
            source="sword_tomb",
            gold_gain=gold_gain,
            spirit_gain=spirit_gain,
            dropped_scroll_name=dropped_scroll["scroll_name"] if dropped_scroll else "",
            items=chest_items,
        )

        outcome = {
            "id": secrets.token_hex(4),
            "victory": True,
            "first_clear": first_clear,
            "boss_id": spec["id"],
            "boss_name": spec["name"],
            "layer": layer,
            "gold": gold_gain,
            "spirit": spirit_gain,
            "xianyu": xianyu_gain,
            "exp": exp_gain,
            "loot_name": loot["name"],
            "loot_tier": loot["aff_tier_name"],
            "gift_drop": gift_name,
            "dropped_scroll": dropped_scroll,
            "dropped_boss_core": dropped_boss_core,
            "dropped_ultra_mat": dropped_ultra_mat,
            "boss_mats_dropped": boss_mats_dropped,
            "wave_rewards": list(bb.get("wave_rewards") or []),
            "pills_used": int(bb.get("pills_used", 0)),
            "boss_chest": boss_chest,
            "analytics": final_analytics,
            "role_award": role_award,
            "at": time.time(),
        }
        st["boss_battle"] = None
        st["last_boss_outcome"] = outcome
        tag = "首通封碑！" if first_clear else "再次镇压！"
        scroll_tail = f" · 阵图「{dropped_scroll['scroll_name']}」×1" if dropped_scroll else ""
        core_tail = f" · {dropped_boss_core['rarity_label']}内丹「{dropped_boss_core['name']}」" if dropped_boss_core else ""
        mat_tail = (" · 妖材 " + "、".join(f"{m['name']}×{m['qty']}" for m in boss_mats_dropped)) if boss_mats_dropped else ""
        role_tail = f" · 【{best_title}】功勋加赏+{role_award['gold_bonus_pct']}%金" if role_award["gold_bonus_pct"] > 0 else ""
        self._log(f"⚔️ {tag}斩杀四轮剑冢妖王「{spec['name']}」！灵金+{gold_gain} · 剑灵+{spirit_gain} · 仙玉+{xianyu_gain}{role_tail}{core_tail}{mat_tail}{scroll_tail}！")
        return outcome

    def _check_boss_timeout(self) -> bool:
        st = self.state
        bb = st.get("boss_battle")
        if not bb:
            return False
        now = time.time()
        if now >= float(bb.get("expires_at", 0)):
            spec = self._get_boss_spec(bb["boss_id"]) or SWORD_TOMB_BOSSES[0]
            refunded = False
            if bb.get("token_consumed") and len(bb.get("wave_rewards") or []) == 0:
                t_pool = _DC.ensure_tomb_tokens(st, now)
                if int(t_pool["tokens"]) < int(t_pool["max_tokens"]):
                    t_pool["tokens"] = int(t_pool["tokens"]) + 1
                    refunded = True
            st["boss_battle"] = None
            st["last_boss_outcome"] = {
                "id": secrets.token_hex(4),
                "victory": False,
                "boss_id": spec["id"],
                "boss_name": spec["name"],
                "layer": int(spec["layer"]),
                "remain_hp": max(1, int(bb.get("hp", 1))),
                "max_hp": int(bb.get("max_hp", spec["hp"])),
                "token_refunded": refunded,
                "at": now,
            }
            ref_txt = "（未过首轮，已退还 1 枚剑冢令）" if refunded else ""
            self._log(f"⏳ 剑冢时限已至，未能斩杀「{spec['name']}」{ref_txt}，暂退休整，铸剑破境后再战！")
            return True
        return False

    def _calc_idle_rewards(self, elapsed_sec: float) -> dict:
        """24h equivalent slow-burn offline rewards anchored to STAGE_ANCHORS (85% online efficiency)."""
        st = self.state
        r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
        area = AREAS.get(st.get("area", "0:稻草人"), AREAS["0:稻草人"])
        anc = STAGE_ANCHORS[r_stage]
        expected_kill_exp = max(1.0, anc["exp_per_hr"] / (60.0 * anc["kpm"]))
        area_ratio = float(area["exp"]) / expected_kill_exp
        base = _BC.calc_offline_rewards_base(r_stage, elapsed_sec, area_exp_ratio=area_ratio)

        syn = self._party_synergy()
        party_mult = 1.0 + syn["offline_bonus_pct"] / 100.0
        sq = self._ensure_squad_idle(st)
        squad_exp_mult = 1.0 + self._real_squad_exp_pct(st) / 100.0
        form_exp_pct = int(self._active_formation_bonuses(st=st)["exp_pct"])
        pill_exp_pct = int(self._active_pill_buff_bonuses(st=st)["exp_pct"])
        scrip_exp_pct = float(self._scripture_bonuses(st=st)["exp_pct"])
        extra_exp_mult = 1.0 + (form_exp_pct + pill_exp_pct + scrip_exp_pct) / 100.0

        raw_exp = max(1, int(round(base["exp"] * party_mult * squad_exp_mult * extra_exp_mult)))
        raw_gold = max(1, int(round(base["gold"] * party_mult)))
        raw_spirit = max(1, int(round(base["spirit"] * party_mult)))
        raw_art_xp = max(1, int(round(base["art_xp"] * party_mult)))
        raw_sense = max(0, int(round(12 * (base["elapsed_sec"] / 3600.0) * party_mult))) if r_stage == 1 else 0
        return {
            "elapsed_sec": base["elapsed_sec"],
            "minutes": base["minutes"],
            "exp": raw_exp,
            "gold": raw_gold,
            "spirit": raw_spirit,
            "art_xp": raw_art_xp,
            "sense": raw_sense,
        }

    def _deal_damage(self, dmg: int, passive_idle: bool = False, is_ult: bool = False, stats: dict | None = None, cast_element: str | None = None) -> dict:
        st = self.state
        dmg = max(1, int(dmg))
        stats_now = stats if stats is not None else self._stats()
        core_bon = self._guard_core_bonuses(st)
        # Guard Core combat passives: skill_dmg_pct on ult, echo follow-up strike, and hit_heal / lifesteal!
        if is_ult and float(core_bon.get("skill_dmg_pct", 0.0)) > 0.0:
            dmg = max(1, int(round(dmg * (1.0 + float(core_bon["skill_dmg_pct"]) / 100.0))))
        if float(core_bon.get("echo_chance", 0.0)) > 0.0 and random.random() < float(core_bon["echo_chance"]):
            dmg = max(1, int(round(dmg * (1.0 + float(core_bon.get("echo_mult", 0.50))))))
        ls_pct = float(stats_now.get("lifesteal", 0.0))
        hit_heal_pct = float(core_bon.get("hit_heal_pct", 0.0))
        if (ls_pct > 0.0 or hit_heal_pct > 0.0) and not passive_idle:
            max_hp_now = max(1, int(stats_now["max_hp"]))
            cur_hp_now = max_hp_now if st.get("hp") is None else max(0, min(max_hp_now, int(st["hp"])))
            heal_from_ls = int(round(dmg * (ls_pct / 100.0))) if ls_pct > 0.0 else 0
            heal_from_core = int(round(max_hp_now * (hit_heal_pct / 100.0))) if hit_heal_pct > 0.0 else 0
            tot_hit_heal = heal_from_ls + heal_from_core
            if tot_hit_heal > 0 and cur_hp_now < max_hp_now:
                st["hp"] = min(max_hp_now, cur_hp_now + tot_hit_heal)
            if tot_hit_heal > 0 and st.get("boss_battle"):
                bb_m0 = self._ensure_boss_meter(st["boss_battle"])
                bb_m0["self_heal"] = int(bb_m0.get("self_heal", 0)) + tot_hit_heal
        bb = st.get("boss_battle")
        if bb:
            if self._check_boss_timeout():
                return {"dmg": 0, "killed": False, "is_boss": True, "timeout": True}
            spec_b = self._get_boss_spec(str(bb.get("boss_id") or "")) or SWORD_TOMB_BOSSES[0]
            if "realm_stage" not in bb or "realm_name" not in bb:
                bb.setdefault("realm_stage", int(spec_b.get("realm_stage", 1)))
                bb.setdefault("realm_name", str(spec_b.get("realm_name", "")))
            waves = _IC.get_boss_waves(spec_b["id"], spec_b["name"])
            wave_idx = max(1, min(len(waves), int(bb.get("wave_idx", len(waves)))))
            cur_wave = waves[wave_idx - 1]
            bb_m = self._ensure_boss_meter(bb)
            role_inf = self._player_tomb_role(st)
            now = time.time()
            is_broken_now = now < float(bb.get("stagger_broken_until", 0.0))

            raw_dmg = dmg
            set_boss_pct = float(self._active_set_bonuses()["totals"].get("boss_dmg_pct", 0.0))
            res_boss_pct = float(_XX_ENG.compute_enhance_resonance(st).get("boss_dmg_pct", 0.0))
            core_boss_pct = float(core_bon.get("boss_dmg_pct", 0.0))
            total_boss_pct = set_boss_pct + res_boss_pct + core_boss_pct
            if total_boss_pct > 0.0:
                raw_dmg = max(1, int(raw_dmg * (1.0 + total_boss_pct / 100.0)))
            # Apply tactical role damage multiplier + stagger-broken vulnerability (+35% base * role break mult)
            raw_dmg = max(1, int(round(raw_dmg * float(role_inf.get("dmg_mult", 1.0)))))
            if is_broken_now:
                raw_dmg = max(1, int(round(raw_dmg * 1.35 * float(role_inf.get("break_dmg_mult", 1.0)))))
            final_dmg, realm_diff, suppress_label = self._calc_boss_damage(bb, raw_dmg, is_ult=is_ult)
            bb["last_hit_ts"] = now
            bb["hits_landed"] = int(bb.get("hits_landed", 0)) + 1
            bb["hp"] = max(0, int(bb["hp"]) - final_dmg)
            bb_m["self_dps"] = int(bb_m.get("self_dps", 0)) + final_dmg

            # Role combat passives during boss fight: Tank sword-shield & Healer/Buffer spirit-regen
            max_hp_r = max(1, int(stats_now["max_hp"]))
            sh_pct = float(role_inf.get("shield_pct", 0.0))
            if sh_pct > 0.0:
                add_sh = max(1, int(round(max_hp_r * sh_pct)))
                cap_sh = max(add_sh, int(round(max_hp_r * 0.35)))
                st["shield"] = min(cap_sh, max(0, int(st.get("shield", 0))) + add_sh)
            rg_pct = float(role_inf.get("regen_pct", 0.0))
            if rg_pct > 0.0:
                rg_amt = max(1, int(round(max_hp_r * rg_pct * float(role_inf.get("heal_mult", 1.0)))))
                cur_hp_r = max_hp_r if st.get("hp") is None else max(0, min(max_hp_r, int(st["hp"])))
                actual_rg = max(0, min(max_hp_r, cur_hp_r + rg_amt) - cur_hp_r)
                st["hp"] = min(max_hp_r, cur_hp_r + rg_amt)
                # Count actual heal + 55% overheal ward so healers keeping HP full still rank properly
                bb_m["self_heal"] = int(bb_m.get("self_heal", 0)) + actual_rg + int(round((rg_amt - actual_rg) * 0.55))

            # Stagger (破势) accumulation & Break trigger
            if not is_broken_now:
                base_stag = 14.0 if is_ult else 6.8
                add_stag = base_stag * float(role_inf.get("stagger_mult", 1.0))
                bb["stagger"] = float(bb.get("stagger", 0.0)) + add_stag
                if bb["stagger"] >= float(bb.get("stagger_max", 100.0)):
                    bb["stagger"] = 0.0
                    bb["stagger_broken_until"] = now + 8.0
                    bb["break_count"] = int(bb.get("break_count", 0)) + 1
                    self._log(f"💥 破势击溃！「{bb.get('wave_name') or bb['name']}」陷入 8 秒虚弱（承伤+35% · 反击-30%）！")
            self._grant_sword_art_xp(2)
            if bb["hp"] <= 0:
                if wave_idx < len(waves):
                    # Multi-wave transition: grant this wave's rewards, preserve hero HP, advance to next wave!
                    wave_rew = self._grant_boss_wave_rewards(bb, spec_b, cur_wave)
                    next_wave = waves[wave_idx]
                    next_hp = max(120, int(round(int(spec_b["hp"]) * float(next_wave["hp_ratio"]))))
                    bb["wave_idx"] = int(next_wave["wave"])
                    bb["wave_total"] = len(waves)
                    bb["wave_role"] = str(next_wave["role"])
                    bb["wave_role_label"] = str(next_wave["role_label"])
                    bb["wave_name"] = str(next_wave["name"])
                    bb["hp"] = next_hp
                    bb["max_hp"] = next_hp
                    bonus_sec = int(cur_wave.get("bonus_sec", 20))
                    if bonus_sec > 0:
                        bb["expires_at"] = float(bb.get("expires_at", now)) + bonus_sec
                        bb["time_limit"] = int(bb.get("time_limit", spec_b["time_limit"])) + bonus_sec
                    self._log(f"🔥 【{next_wave['role_label']}】「{next_wave['name']}」现身截杀！时限+{bonus_sec}s，注意气血与回血丹药！")
                    return {
                        "dmg": final_dmg,
                        "killed": True,
                        "wave_cleared": True,
                        "wave_reward": wave_rew,
                        "next_wave": next_wave,
                        "is_boss": True,
                        "target_name": next_wave["name"],
                        "realm_diff": realm_diff,
                        "suppress_label": suppress_label,
                        "realm_crush": bool(realm_diff >= 2),
                    }
                outcome = self._resolve_boss_victory(bb)
                return {
                    "dmg": final_dmg,
                    "killed": True,
                    "is_boss": True,
                    "boss_outcome": outcome,
                    "realm_diff": realm_diff,
                    "suppress_label": suppress_label,
                    "realm_crush": bool(realm_diff >= 2),
                }
            # Boss counter-attack scaled by wave intensity (makes healing pills truly matter across 4 waves!)
            wave_atk = max(4, int(round(int(spec_b.get("atk", 12)) * float(cur_wave.get("atk_mult", 1.0)))))
            retal = self._apply_enemy_retaliation(stats_now, wave_atk, is_boss=True)
            return {
                "dmg": final_dmg,
                "killed": False,
                "is_boss": True,
                "target_name": bb.get("wave_name") or bb["name"],
                "realm_diff": realm_diff,
                "suppress_label": suppress_label,
                "realm_crush": bool(realm_diff >= 2),
                "dmg_taken": retal["dmg_taken"],
                "entered_rest": retal["entered_rest"],
            }

        et_tw = st.get("endless_active")
        if isinstance(et_tw, dict) and et_tw.get("mode") == "tower":
            now = time.time()
            if now >= float(et_tw.get("expires_at", 0.0)):
                out = self._finish_endless_trial(reason="timeout")
                return {"dmg": 0, "killed": False, "is_boss": True, "is_tower": True, "timeout": True, "trial_outcome": out}

            affs = set(et_tw.get("affixes") or [])
            role_inf = self._player_tomb_role(st)
            stele_bon = _TW.calc_stele_bonus(st)
            max_hp_tw = max(1, int(et_tw.get("max_hp", 1)))
            max_hp_p = max(1, int(stats_now["max_hp"]))
            is_broken_tw = now < float(et_tw.get("stagger_broken_until", 0.0))

            if "heaven_suppress" in affs:
                if (now - float(et_tw.get("started_at", now))) >= 60.0:
                    out = self._finish_endless_trial(reason="heaven_annihilate")
                    return {"dmg": 0, "killed": False, "is_boss": True, "is_tower": True, "timeout": True, "trial_outcome": out}
                if now >= float(et_tw.get("suppress_next_at", now + 10.0)):
                    et_tw["suppress_stacks"] = min(8, int(et_tw.get("suppress_stacks", 0)) + 1)
                    et_tw["suppress_next_at"] = now + 10.0

            if "element_shift" in affs and now >= float(et_tw.get("shift_next_at", now + 15.0)):
                cur_el = str(et_tw.get("shift_el") or et_tw.get("element") or "wood")
                el_ids = [x[0] for x in _TW.ELEMENTS_SEQ]
                nxt_el = el_ids[(el_ids.index(cur_el) + 1) % len(el_ids)] if cur_el in el_ids else "water"
                et_tw["shift_el"] = nxt_el
                et_tw["shift_next_at"] = now + 15.0
                self._log(f"🌀 【五行轮转】通天塔守卫切换灵抗为【{_TW.ELEMENT_CN.get(nxt_el, nxt_el)}】！")

            if "guard_summon" in affs and not et_tw.get("guards_summoned") and int(et_tw["hp"]) * 100 <= max_hp_tw * 70:
                et_tw["guards_summoned"] = True
                et_tw["guards_left"] = 3
                et_tw["guards_hp_hits"] = 0
                self._log("🛡️ 【灵傀护阵】尊者唤出 3 尊护阵灵傀，未清完前尊者减伤 75%（大招可一次清场）！")

            raw_d = float(dmg)
            set_bp = float(self._active_set_bonuses()["totals"].get("boss_dmg_pct", 0.0))
            res_bp = float(_XX_ENG.compute_enhance_resonance(st).get("boss_dmg_pct", 0.0))
            core_bp = float(core_bon.get("boss_dmg_pct", 0.0))
            raw_d *= (1.0 + (set_bp + res_bp + core_bp) / 100.0)
            raw_d *= float(role_inf.get("dmg_mult", 1.0))

            if "element_shift" in affs:
                xx_se = (_XX_ENG.ensure_xx_state(st).get("sword_elements") or {})
                p_el = str(cast_element or xx_se.get("primary") or "")
                s_el = str(et_tw.get("shift_el") or et_tw.get("element") or "wood")
                if p_el and p_el == s_el:
                    raw_d *= 0.55
                elif p_el and _TW.ELEMENT_COUNTERS.get(p_el) == s_el:
                    raw_d *= 1.35

            if "heaven_suppress" in affs and int(et_tw.get("suppress_stacks", 0)) > 0:
                raw_d *= max(0.55, 1.0 - 0.05 * int(et_tw["suppress_stacks"]))

            if int(et_tw.get("guards_left", 0)) > 0:
                if is_ult:
                    et_tw["guards_left"] = 0
                    self._log("⚔️ 剑招横扫！三尊护阵灵傀尽数斩碎，尊者护阵破除！")
                else:
                    et_tw["guards_hp_hits"] = int(et_tw.get("guards_hp_hits", 0)) + 1
                    if et_tw["guards_hp_hits"] >= 2:
                        et_tw["guards_hp_hits"] = 0
                        et_tw["guards_left"] = max(0, int(et_tw["guards_left"]) - 1)
                        if et_tw["guards_left"] == 0:
                            self._log("⚔️ 护阵灵傀已全部清除，尊者减伤解除！")
                    raw_d *= 0.25

            if int(et_tw.get("shield", 0)) > 0:
                raw_d *= 0.45

            if is_broken_tw:
                raw_d *= 1.35 * float(role_inf.get("break_dmg_mult", 1.0))

            final_dmg, realm_diff, suppress_label = self._calc_boss_damage(et_tw, max(1, int(round(raw_d))), is_ult=is_ult)

            b_sh = max(0, int(et_tw.get("shield", 0)))
            if b_sh > 0:
                if b_sh >= final_dmg:
                    et_tw["shield"] = b_sh - final_dmg
                else:
                    et_tw["shield"] = 0
                    et_tw["hp"] = max(0, int(et_tw["hp"]) - (final_dmg - b_sh))
                    self._log("💥 金钟护罡被击碎！守卫失去减伤护盾！")
            else:
                et_tw["hp"] = max(0, int(et_tw["hp"]) - final_dmg)

            et_tw["hits_landed"] = int(et_tw.get("hits_landed", 0)) + 1
            et_tw["last_hit_ts"] = now
            self._grant_sword_art_xp(2)

            miasma_m = 0.70 if "miasma" in affs else 1.0
            sh_pct_r = float(role_inf.get("shield_pct", 0.0))
            if sh_pct_r > 0.0:
                add_sh = max(1, int(round(max_hp_p * sh_pct_r)))
                st["shield"] = min(max(add_sh, int(round(max_hp_p * 0.35))), max(0, int(st.get("shield", 0))) + add_sh)
            rg_pct_r = float(role_inf.get("regen_pct", 0.0))
            if rg_pct_r > 0.0:
                rg_amt = max(1, int(round(max_hp_p * rg_pct_r * float(role_inf.get("heal_mult", 1.0)) * miasma_m)))
                cur_hp_p = max_hp_p if st.get("hp") is None else max(0, min(max_hp_p, int(st["hp"])))
                st["hp"] = min(max_hp_p, cur_hp_p + rg_amt)

            if "intent_seal" in affs and int(st.get("sword_intent_charge", 0)) > 0:
                st["sword_intent_charge"] = max(0, int(st["sword_intent_charge"]) - 2)

            if not is_broken_tw:
                stag_base = 15.0 if is_ult else 6.6
                stag_bonus = 1.0 + float(stele_bon.get("stagger_pct", 0.0)) / 100.0
                et_tw["stagger"] = float(et_tw.get("stagger", 0.0)) + stag_base * float(role_inf.get("stagger_mult", 1.0)) * stag_bonus
                if et_tw["stagger"] >= float(et_tw.get("stagger_max", 100.0)):
                    et_tw["stagger"] = 0.0
                    et_tw["stagger_broken_until"] = now + 8.0
                    et_tw["break_count"] = int(et_tw.get("break_count", 0)) + 1
                    extra_brk = []
                    if int(et_tw.get("shield", 0)) > 0:
                        et_tw["shield"] = 0
                        extra_brk.append("金钟盾粉碎")
                    if float(et_tw.get("thunder_charge_until", 0.0)) > now:
                        et_tw["thunder_charge_until"] = 0.0
                        et_tw["thunder_next_at"] = now + 18.0
                        extra_brk.append("天雷蓄力打断")
                    tail_b = (" · " + "、".join(extra_brk)) if extra_brk else ""
                    self._log(f"💥 破势击溃！通天塔第 {et_tw['floor']} 层守卫陷入 8 秒虚弱（承伤+35%{tail_b}）！")
                    is_broken_tw = True

            if int(et_tw["hp"]) <= 0:
                f_cleared = int(et_tw["floor"])
                st["endless_active"] = None
                out = _TW.grant_floor_first_clear(self, f_cleared)
                out["id"] = secrets.token_hex(4)
                out["at"] = now
                st["last_trial_outcome"] = out
                fc_tag = "首通！" if out["first_clear"] else "再通！"
                item_tail = (" · 获 " + "、".join(out["items"])) if out["items"] else ""
                stele_tail = " · 🗿解锁永久镇塔碑文(+1.5%攻血)" if out.get("stele_unlocked") else ""
                self._log(f"🏆 通天塔第 {f_cleared} 层{fc_tag} 斩破「{et_tw['name']}」！灵金+{out['gold']} · 丹髓+{out['dan_sui']} · 仙玉+{out['xianyu']}{item_tail}{stele_tail}")
                return {
                    "dmg": final_dmg,
                    "killed": True,
                    "is_boss": True,
                    "is_tower": True,
                    "trial_outcome": out,
                    "realm_diff": realm_diff,
                    "suppress_label": suppress_label,
                }

            if not is_broken_tw:
                if "lifesteal_bite" in affs and now >= float(et_tw.get("lifesteal_next_at", now + 12.0)):
                    et_tw["lifesteal_next_at"] = now + 12.0
                    heal_b = max(10, int(round(max_hp_tw * 0.06)))
                    et_tw["hp"] = min(max_hp_tw, int(et_tw["hp"]) + heal_b)
                    drain_p = max(1, int(round(max_hp_p * 0.08)))
                    st["hp"] = max(1, int(st.get("hp", max_hp_p)) - drain_p)
                    self._log(f"🩸 【嗜血狂噬】守卫汲取气血 -{drain_p}，自愈 +{heal_b:,}！")

                if "twin_link" in affs and now >= float(et_tw.get("twin_next_at", now + 14.0)) and int(et_tw["hp"]) * 100 > max_hp_tw * 20:
                    et_tw["twin_next_at"] = now + 14.0
                    heal_tw = max(15, int(round(max_hp_tw * 0.08)))
                    et_tw["hp"] = min(max_hp_tw, int(et_tw["hp"]) + heal_tw)
                    self._log(f"🔗 【双生共命】双守卫连携互愈 +{heal_tw:,}（打满破势可斩断）！")

                if "thunder_charge" in affs:
                    tc_until = float(et_tw.get("thunder_charge_until", 0.0))
                    if tc_until > 0.0 and now >= tc_until:
                        et_tw["thunder_charge_until"] = 0.0
                        et_tw["thunder_next_at"] = now + 18.0
                        th_raw = max(10, int(round(max_hp_p * 0.58 * max(0.35, 1.0 - float(role_inf.get("dr_pct", 0.0)) / 100.0))))
                        sh_p = max(0, int(st.get("shield", 0)))
                        if sh_p >= th_raw:
                            st["shield"] = sh_p - th_raw
                            self._log(f"⚡ 【天雷重击】被剑罡护盾全额格挡（挡伤 {th_raw}）！")
                        else:
                            st["shield"] = 0
                            th_hp = th_raw - sh_p
                            st["hp"] = max(1, int(st.get("hp", max_hp_p)) - th_hp)
                            self._log(f"⚡ 【天雷灭杀】未能及时破势打断，遭受重创 -{th_hp} 气血！")
                    elif tc_until <= 0.0 and now >= float(et_tw.get("thunder_next_at", now + 16.0)):
                        et_tw["thunder_charge_until"] = now + 6.0
                        self._log("⚡ 【天雷蓄力】尊者开始 6 秒天雷蓄力！速打满破势打断或举盾硬抗！")

            if "thorns" in affs:
                th_ref = min(max(1, int(round(max_hp_p * 0.14))), max(1, int(round(final_dmg * 0.14))))
                sh_p = max(0, int(st.get("shield", 0)))
                if sh_p >= th_ref:
                    st["shield"] = sh_p - th_ref
                else:
                    st["shield"] = 0
                    st["hp"] = max(1, int(st.get("hp", max_hp_p)) - (th_ref - sh_p))

            tw_atk = float(et_tw.get("atk", 20))
            if "enrage_35" in affs and int(et_tw["hp"]) * 100 <= max_hp_tw * 35:
                tw_atk *= 1.50
            if "miasma" in affs:
                tw_atk *= 1.15
            if "heaven_suppress" in affs and int(et_tw.get("suppress_stacks", 0)) > 0:
                tw_atk *= (1.0 + 0.10 * int(et_tw["suppress_stacks"]))
            if is_broken_tw:
                tw_atk *= 0.70
            retal = self._apply_enemy_retaliation(stats_now, max(4, int(round(tw_atk))), is_boss=False)
            return {
                "dmg": final_dmg,
                "killed": False,
                "is_boss": True,
                "is_tower": True,
                "target_name": et_tw["name"],
                "realm_diff": realm_diff,
                "suppress_label": suppress_label,
                "dmg_taken": retal["dmg_taken"],
                "entered_rest": retal["entered_rest"],
            }

        area = AREAS.get(st["area"], AREAS["0:稻草人"])
        st["mob_hp"] = int(st.get("mob_hp", area["hp"])) - dmg
        retal_dmg = 0
        entered_rest = False
        if st["mob_hp"] <= 0:
            st["kills"] += 1
            self._unlock_codex("codex_mobs", st["area"])
            sq = self._ensure_squad_idle(st)
            squad_exp_mult = (1.0 + int(sq.get("synergy_exp_pct", 15)) / 100.0) if sq.get("mode") == "squad" else 1.0
            self._grant_exp(int(round(area["exp"] * squad_exp_mult)))
            st["gold"] += max(1, int(area["gold"]))
            st["flying_sword"]["spirit"] += 6 + (4 if area["elite"] else 0)
            self._grant_sword_art_xp(4 + (3 if area["elite"] else 0))
            self._add_spirit_sense(3 if area["elite"] else 2)
            # Natural breathing recovery between monsters (3.2s engage interval)
            self._heal_player_hp(stats_now, heal_pct=3.5)
            self._sync_spirit_tier()
            self._try_paced_idle_drop(elite=bool(area["elite"]))
            self._try_wild_core_and_rare_drop(area)
            st["mob_hp"] = area["hp"]
            return {"dmg": dmg, "killed": True, "is_boss": False, "target_name": area["name"], "dmg_taken": 0}
        # Surviving mob counter-attacks
        retal = self._apply_enemy_retaliation(stats_now, int(area.get("atk", 5)), is_boss=False)
        retal_dmg = retal["dmg_taken"]
        entered_rest = retal["entered_rest"]
        return {"dmg": dmg, "killed": False, "is_boss": False, "target_name": area["name"], "dmg_taken": retal_dmg, "entered_rest": entered_rest}

    def _current_stage_task(self) -> dict | None:
        st = self.state
        idx = int(st.get("task_idx", 0))
        if idx >= len(STAGE_TASKS):
            return None
        spec = STAGE_TASKS[idx]
        metric = spec["metric"]
        if metric == "kills":
            cur = int(st.get("kills", 0))
        elif metric == "forge_lv":
            cur = int(st["flying_sword"].get("forge_lv", 0))
        elif metric == "spirit":
            cur = int(st["flying_sword"].get("spirit", 0))
        elif metric == "tomb_cleared":
            cur = int(st.get("tomb_cleared", 0))
        elif metric == "realm_stage":
            cur = int(st.get("realm_stage", 0))
        elif metric == "ult_casts":
            cur = int(st.get("ult_casts", 0))
        elif metric == "dongfu_started":
            dl = self._ensure_life_queues(st)
            xx_g3 = _XX_ENG.ensure_xx_state(st)
            g8_c = (xx_g3.get("guide8") or {}).get("counters") or {}
            ls_any = any(
                int((rec or {}).get("lv", 1)) > 1 or int((rec or {}).get("xp", 0)) > 0
                for rec in (xx_g3.get("life_skills") or {}).values()
            )
            cur = 1 if (
                bool(st.get("guide_dongfu_done", False))
                or bool(dl["herbs_queue"].get("running"))
                or bool(dl["alchemy_queue"].get("running"))
                or int(dl["herbs_queue"].get("total_produced", 0)) > 0
                or int(dl["alchemy_queue"].get("total_produced", 0)) > 0
                or str((xx_g3.get("schedule") or {}).get("mode") or "") in ("gather", "craft")
                or int(g8_c.get("gathered_once", 0)) > 0
                or int(g8_c.get("forged_once", 0)) > 0
                or int(g8_c.get("crafted_cult_pill", 0)) > 0
                or ls_any
            ) else 0
        else:
            cur = 0
        target = int(spec["target"])
        ready = cur >= target
        rew = spec["reward"]
        rew_gold = int(rew["gold"]) + int(rew.get("lingfu", 0)) * 18
        rew_xy = max(2, int(rew.get("lingfu", 0)) // 4)
        rew_txt = f"灵金+{rew_gold} · 剑灵+{rew['spirit']} · 仙玉+{rew_xy}"
        return {
            "id": spec["id"],
            "index": idx + 1,
            "total": len(STAGE_TASKS),
            "title": spec["title"],
            "desc": spec["desc"],
            "current": min(cur, target),
            "target": target,
            "progress_text": f"{min(cur, target)}/{target}",
            "reward": rew,
            "reward_text": rew_txt,
            "ready": ready,
            "can_claim": ready,
        }

    @staticmethod
    def _guardian_title_for(success_count: int) -> str:
        c = max(0, int(success_count or 0))
        if c >= 30:
            return "万劫护法圣尊"
        if c >= 10:
            return "镇劫剑尊"
        if c >= 3:
            return "护道真人"
        if c >= 1:
            return "护法新锐"
        return ""

    @classmethod
    def _ensure_guardian(cls, st: dict) -> dict:
        g = st.get("guardian")
        if not isinstance(g, dict):
            g = {}
            st["guardian"] = g
        g["listed"] = bool(g.get("listed", False))
        g["success_count"] = max(0, int(g.get("success_count", 0) or 0))
        g["fail_count"] = max(0, int(g.get("fail_count", 0) or 0))
        g["total_gold"] = max(0, int(g.get("total_gold", 0) or 0))
        g["total_xianyu"] = max(0, int(g.get("total_xianyu", g.get("total_lingfu", 0)) or 0))
        g["title"] = cls._guardian_title_for(g["success_count"])
        reps = g.get("reports")
        if not isinstance(reps, list):
            reps = []
        g["reports"] = reps[-12:]
        g["unread_count"] = max(0, min(len(g["reports"]), int(g.get("unread_count", 0) or 0)))
        return g

    @staticmethod
    def _calc_guardian_bonus(g_stage: int, g_success: int, breaker_stage: int) -> int:
        # Base +10%, scales cleanly up to +20% with guardian realm advantage and guardian experience
        stage_adv = max(0, int(g_stage) - int(breaker_stage))
        base_stage_b = min(4, max(0, int(g_stage)))
        exp_b = 3 if g_success >= 10 else (2 if g_success >= 3 else (1 if g_success >= 1 else 0))
        return int(max(10, min(20, 10 + stage_adv * 3 + base_stage_b + exp_b)))

    @staticmethod
    def _guardian_reward_for_stage(next_stage: int) -> tuple[int, int]:
        ns = max(1, min(9, int(next_stage)))
        return 260 + ns * 140, 3 + ns * 2

    def _iter_peer_account_sources(self) -> list[tuple[str, Path, SwordWorldEngine | None]]:
        """Return (account_id, path, live_engine_or_none) for all peer accounts in the active save scope."""
        sources: dict[str, tuple[Path, SwordWorldEngine | None]] = {}
        in_prod_scope = (self.save_path == SAVE_FILE) or (self.save_path.parent == SAVES_DIR)

        if in_prod_scope:
            with _SESSION_LOCK:
                for aid, eng in _SESSION_ENGINES.items():
                    if aid and aid != self.account_id and eng is not self:
                        sources[aid] = (eng.save_path, eng)
            if SAVE_FILE.exists() and self.account_id != "default" and "default" not in sources:
                sources["default"] = (SAVE_FILE, None)
            if SAVES_DIR.is_dir():
                for p in sorted(SAVES_DIR.glob("*.json")):
                    aid = p.stem
                    if aid and aid != self.account_id and aid not in sources:
                        sources[aid] = (p, None)
        else:
            # Isolated directory (unit tests / sandbox): scan sibling json saves only
            parent = self.save_path.parent
            if parent.is_dir():
                for p in sorted(parent.glob("*.json")):
                    if p.resolve() == self.save_path.resolve():
                        continue
                    aid = p.stem
                    if aid and aid != self.account_id and aid not in sources:
                        sources[aid] = (p, None)

        return [(aid, p, eng) for aid, (p, eng) in sources.items()]

    def _list_guardian_candidates(self, breaker_stage: int) -> list[dict]:
        now = time.time()
        rew_gold, rew_lf = self._guardian_reward_for_stage(breaker_stage + 1)
        out: list[dict] = []
        for aid, path, live_eng in self._iter_peer_account_sources():
            data: dict | None = None
            is_online = False
            if live_eng is not None and hasattr(live_eng, "state") and isinstance(live_eng.state, dict):
                data = live_eng.state
                last_t = float(data.get("last_tick", 0) or 0)
                is_online = (now - last_t) < 300.0
            elif path.exists():
                try:
                    loaded = json.loads(path.read_text(encoding="utf-8"))
                    if isinstance(loaded, dict):
                        data = loaded
                        last_t = float(data.get("last_tick", 0) or 0)
                        is_online = (now - last_t) < 300.0
                except Exception:
                    data = None
            if not data:
                continue
            g = data.get("guardian")
            if not isinstance(g, dict) or not bool(g.get("listed", False)):
                continue
            g_stage = max(0, min(len(REALMS) - 1, int(data.get("realm_stage", 0) or 0)))
            g_sub = max(1, min(_BC.realm_layers(g_stage), int(data.get("sub_layer", 1) or 1)))
            g_succ = max(0, int(g.get("success_count", 0) or 0))
            g_fail = max(0, int(g.get("fail_count", 0) or 0))
            g_title = self._guardian_title_for(g_succ)
            bonus_rate = self._calc_guardian_bonus(g_stage, g_succ, breaker_stage)
            out.append({
                "account_id": aid,
                "name": str(data.get("name") or aid),
                "stage": g_stage,
                "realm_name": f"{REALMS[g_stage]['name']}·{_BC.layer_cn(g_sub)}层",
                "online": is_online,
                "status_label": "在线" if is_online else "离线元神",
                "title": g_title or "挂牌道友",
                "success_count": g_succ,
                "fail_count": g_fail,
                "bonus_rate": bonus_rate,
                "reward_gold": rew_gold,
                "reward_xianyu": rew_lf,
            })
        out.sort(key=lambda x: (-int(x["bonus_rate"]), -int(x["stage"]), -int(x["online"]), x["name"]))
        return out[:24]

    def _settle_guardian_outcome(
        self,
        guardian_id: str,
        breaker_name: str,
        trib_name: str,
        to_realm: str,
        next_stage: int,
        success: bool,
        final_rate: int,
        failure_reasons: list[str],
    ) -> dict | None:
        gid = str(guardian_id or "").strip()
        if not gid or gid == self.account_id:
            return None
        target_path: Path | None = None
        target_eng: SwordWorldEngine | None = None
        for aid, path, live_eng in self._iter_peer_account_sources():
            if aid == gid:
                target_path = path
                target_eng = live_eng
                break
        if target_path is None and target_eng is None:
            return None

        rew_gold, rew_xy = self._guardian_reward_for_stage(next_stage) if success else (0, 0)
        ts_str = time.strftime("%m-%d %H:%M")

        def _apply_to_state(g_st: dict) -> dict | None:
            g = self._ensure_guardian(g_st)
            if not g["listed"]:
                return None
            if success:
                g["success_count"] += 1
                g["title"] = self._guardian_title_for(g["success_count"])
                g["total_gold"] += rew_gold
                g["total_xianyu"] += rew_xy
                g_st["gold"] = int(g_st.get("gold", 0)) + rew_gold
                g_xx = _XX_ENG.ensure_xx_state(g_st)
                g_xx["xianyu"] = int(g_xx.get("xianyu", 0)) + rew_xy
                msg = f"为「{breaker_name}」护法渡过「{trib_name}」晋入{to_realm}！获灵金+{rew_gold}、仙玉+{rew_xy}" + (f" · 称号【{g['title']}】" if g["title"] else "")
            else:
                g["fail_count"] += 1
                reason_txt = "；".join(failure_reasons) if failure_reasons else "天威反噬未能破劫"
                msg = f"为「{breaker_name}」护法渡「{trib_name}」惜败（无赏赐）。失败原因：{reason_txt}"
            report = {
                "id": secrets.token_hex(4),
                "ts": round(time.time(), 1),
                "time_str": ts_str,
                "breaker_name": breaker_name,
                "trib_name": trib_name,
                "to_realm": to_realm,
                "success": bool(success),
                "rate": int(final_rate),
                "reward_gold": rew_gold,
                "reward_xianyu": rew_xy,
                "failure_reasons": list(failure_reasons) if not success else [],
                "message": msg,
            }
            g["reports"] = (g["reports"] + [report])[-12:]
            g["unread_count"] = min(len(g["reports"]), int(g.get("unread_count", 0)) + 1)
            logs = g_st.get("logs")
            if isinstance(logs, list):
                logs.append({"ts": round(time.time(), 2), "text": ("🛡️ " if success else "⚠️ ") + msg})
                if len(logs) > 80:
                    del logs[:-80]
            return {
                "account_id": gid,
                "name": str(g_st.get("name") or gid),
                "title": g["title"] or "挂牌道友",
                "success_count": g["success_count"],
                "reward_gold": rew_gold,
                "reward_xianyu": rew_xy,
            }

        if target_eng is not None:
            with target_eng._lock:
                res = _apply_to_state(target_eng.state)
                if res:
                    target_eng._save(force=True)
                return res

        if target_path is not None and target_path.exists():
            with _GUARDIAN_FILE_LOCK:
                try:
                    loaded = json.loads(target_path.read_text(encoding="utf-8"))
                    if not isinstance(loaded, dict):
                        return None
                    res = _apply_to_state(loaded)
                    if res:
                        tmp = target_path.with_suffix(".tmp")
                        tmp.write_text(json.dumps(loaded, ensure_ascii=False, indent=2), encoding="utf-8")
                        tmp.replace(target_path)
                    return res
                except Exception:
                    return None
        return None

    def _ascension_info(self, stats: dict) -> dict:
        st = self.state
        cur_idx = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
        cur = REALMS[cur_idx]
        nxt = REALMS[cur_idx + 1] if cur_idx + 1 < len(REALMS) else None
        pity = int(st.get("trib_pity", 0))
        g_self = self._ensure_guardian(st)
        guardian_self_view = {
            "listed": bool(g_self["listed"]),
            "success_count": int(g_self["success_count"]),
            "fail_count": int(g_self["fail_count"]),
            "total_gold": int(g_self["total_gold"]),
            "total_xianyu": int(g_self["total_xianyu"]),
            "title": str(g_self["title"]),
            "unread_count": int(g_self["unread_count"]),
            "reports": list(reversed(g_self["reports"][-8:])),
            "next_title": (
                "护法新锐（1次）" if g_self["success_count"] < 1
                else "护道真人（3次）" if g_self["success_count"] < 3
                else "镇劫剑尊（10次）" if g_self["success_count"] < 10
                else "万劫护法圣尊（30次）" if g_self["success_count"] < 30
                else "已达绝巅"
            ),
        }

        if not nxt:
            return {
                "stage": cur_idx,
                "realm_name": self._realm_display_name(),
                "major_name": cur["name"],
                "is_body_temper": bool(cur.get("is_body_temper", False)),
                "desc": cur["desc"],
                "maxed": True,
                "can_attempt": False,
                "base_rate": 100,
                "elixir_rate": 100,
                "elixir_cost": ELIXIR_GOLD_COST,
                "pity_bonus": pity,
                "realm_atk": stats["realm_atk"],
                "realm_hp": stats["realm_hp"],
                "guardian_self": guardian_self_view,
                "guardian_candidates": [],
                "plan": None,
                "next": None,
            }

        max_l = _BC.realm_layers(cur_idx)
        sub_now = max(1, min(max_l, int(st.get("sub_layer", 1))))
        req_sub = int(nxt.get("req_sub_layer", max_l))
        req_sense = int(nxt.get("req_sense", 0))
        sense_now = int(st.get("spirit_sense", 0))
        lv_ok = sub_now >= req_sub
        cur_exp = int(st.get("exp", 0))
        req_exp = int(_XX_CAT.get_layer_exp(cur_idx, max_l))
        exp_ok = cur_exp >= req_exp
        xx_st_asc = _XX_ENG.ensure_xx_state(st)
        trib_pill_id = str(_XX_CAT.REALM_BREAK_TABLE[cur_idx]["trib_pill"])
        trib_pill_name = str(_XX_CAT.ITEMS[trib_pill_id]["name"])
        trib_owned_eff = 0.0
        for _q in _XX_CAT.QUALITY_ORDER:
            _cnt = _XX_ENG.count_item(xx_st_asc, trib_pill_id, quality=_q, include_warehouse=True)
            if _cnt > 0:
                trib_owned_eff += _cnt * float(_XX_CAT.QUALITIES[_q]["mult"])
        trib_pill_ok = (trib_owned_eff + 1e-6) >= 1.0
        pw_ok = int(stats["power"]) >= nxt["req_power"]
        tb_ok = int(st.get("tomb_cleared", 0)) >= nxt["req_tomb"]
        sense_ok = (req_sense <= 0) or (sense_now >= req_sense)
        can_attempt = lv_ok and exp_ok and trib_pill_ok and tb_ok and sense_ok and (int(stats["power"]) >= int(nxt["req_power"] * 0.70))

        ratio = int(stats["power"]) / max(1, nxt["req_power"])
        power_delta = int(round((ratio - 0.75) * 70))
        base_rate = int(max(45, min(95, round(58 + power_delta + pity))))
        has_jindan_buff = bool(st.get("dongfu_jindan_buff", False))
        elixir_rate = 100 if has_jindan_buff else min(100, base_rate + 20)

        # Dual-track tribulation plan: extra pills (1.0 -> 3.0 eff, +12% per extra 1.0 eff, max +24%) + optional opted-in guardian (+10%..+20%)
        min_pill_eff = 1.0
        max_pill_eff = 3.0
        per_extra_pill_bonus = 12
        max_pill_bonus = 24
        max_self_rate = 100 if has_jindan_buff else min(98, base_rate + max_pill_bonus)
        guardian_candidates = self._list_guardian_candidates(cur_idx)
        best_guardian_bonus = max((int(c["bonus_rate"]) for c in guardian_candidates), default=20)
        max_total_rate = 100 if has_jindan_buff else min(100, base_rate + max_pill_bonus + best_guardian_bonus)

        factors = [
            {"id": "base", "label": "大境天劫基准", "value": "58%", "note": "各境渡劫基础通率"},
            {
                "id": "power",
                "label": "战力抗劫修正",
                "value": f"{'+' if power_delta >= 0 else ''}{power_delta}%",
                "note": f"当前战力 {int(stats['power'])} / 建议 {int(nxt['req_power'])}" + ("（低于建议值将拉低成率）" if not pw_ok else "（已达稳渡标准）"),
                "warn": not pw_ok,
            },
            {
                "id": "pity",
                "label": "历劫天道保底",
                "value": f"+{pity}%",
                "note": "每次失败自动叠加 +10%~15%，最高 +45%",
            },
            {
                "id": "pills",
                "label": f"多备{trib_pill_name}",
                "value": f"0% ~ +{max_pill_bonus}%",
                "note": f"最低 {min_pill_eff:.0f} 效力起渡，每多投 1 效力 +{per_extra_pill_bonus}%，最高投 {max_pill_eff:.0f} 效力封顶（自渡最高 {max_self_rate}%）",
            },
            {
                "id": "guardian",
                "label": "道友元神护道",
                "value": "+10% ~ +20%",
                "note": "邀请已同意挂牌的在线/离线道友护法；成功给护道者赏赐与称号，失败无赏但发原因战报",
            },
            {
                "id": "trial",
                "label": "升仙台交互试炼",
                "value": "S:+25% / A:+16% / B:+8%",
                "note": "格挡天雷并斩除心魔可提成率；若真元归零溃散则直接渡劫失败！",
            },
        ]
        fail_risks = [
            f"① 破境丹仅投最低 1 效力时成率较低（当前单丹 {base_rate}%），建议多备至 3 效力（自渡可达 {max_self_rate}%）或邀挂牌道友护法",
            f"② 当前战力若低于推荐值（{int(nxt['req_power'])}），抗劫修正为负，失败风险显著升高",
            "③ 升仙台试炼中未及时格挡天雷、真元归零溃散将直接导致渡劫失败，护道者亦无法获得赏赐",
            "④ 最终成率未达 100% 时仍存在天威反噬几率；失败不降境界，每次叠加保底，下次更稳",
        ]

        return {
            "stage": cur_idx,
            "sub_layer": sub_now,
            "realm_name": self._realm_display_name(),
            "major_name": cur["name"],
            "is_body_temper": bool(cur.get("is_body_temper", False)),
            "desc": cur["desc"],
            "maxed": False,
            "can_attempt": can_attempt,
            "all_recommended": lv_ok and pw_ok and tb_ok and sense_ok,
            "base_rate": base_rate,
            "elixir_rate": elixir_rate,
            "elixir_cost": ELIXIR_GOLD_COST,
            "dongfu_jindan_buff": has_jindan_buff,
            "pity_bonus": pity,
            "realm_atk": stats["realm_atk"],
            "realm_hp": stats["realm_hp"],
            "guardian_self": guardian_self_view,
            "guardian_candidates": guardian_candidates,
            "plan": {
                "min_pill_eff": min_pill_eff,
                "max_pill_eff": max_pill_eff,
                "owned_pill_eff": round(trib_owned_eff, 2),
                "per_extra_pill_bonus": per_extra_pill_bonus,
                "max_pill_bonus": max_pill_bonus,
                "min_rate": base_rate,
                "max_self_rate": max_self_rate,
                "max_total_rate": max_total_rate,
                "factors": factors,
                "fail_risks": fail_risks,
            },
            "next": {
                "stage": nxt["stage"],
                "name": nxt["name"],
                "trib_name": nxt["trib_name"],
                "is_body_temper": bool(nxt.get("is_body_temper", False)),
                "is_sword_incarnation": bool(nxt.get("is_sword_incarnation", False)),
                "bolts": nxt["bolts"],
                "req_sub_layer": req_sub,
                "req_lv": nxt["stage"] * 10,
                "req_exp": req_exp,
                "cur_exp": cur_exp,
                "exp_ok": exp_ok,
                "trib_pill_id": trib_pill_id,
                "trib_pill_name": trib_pill_name,
                "trib_owned_eff": round(trib_owned_eff, 2),
                "trib_pill_ok": trib_pill_ok,
                "req_power": nxt["req_power"],
                "req_tomb": nxt["req_tomb"],
                "req_sense": req_sense,
                "sense_now": sense_now,
                "lv_ok": lv_ok,
                "power_ok": pw_ok,
                "tomb_ok": tb_ok,
                "sense_ok": sense_ok,
                "bonus_atk": nxt["bonus_atk"],
                "bonus_hp": nxt["bonus_hp"],
                "reward_spirit": nxt["reward_spirit"],
                "reward_xianyu": max(5, int(nxt.get("reward_lingfu", 15)) // 3),
                "desc": nxt["desc"],
            },
        }

    def _next_realm_preview(self, stats: dict, asc: dict | None = None) -> dict:
        st = self.state
        cur_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
        cur_spec = REALMS[cur_stage]
        max_l = _BC.realm_layers(cur_stage)
        cur_layer = max(1, min(max_l, int(st.get("sub_layer", 1))))
        is_max_realm = cur_stage >= len(REALMS) - 1
        next_stage = min(cur_stage + 1, len(REALMS) - 1)
        nxt_spec = None if is_max_realm else REALMS[next_stage]
        if asc is None:
            asc = self._ascension_info(stats)

        exp_now = max(0, int(st.get("exp", 0)))
        max_exp = max(1, int(self._max_exp(st.get("level", 1))))
        exp_pct = round(min(100.0, max(0.0, (exp_now * 100.0) / max_exp)), 1)

        req_layer = int(nxt_spec.get("req_sub_layer", max_l)) if nxt_spec else max_l
        layer_ok = cur_layer >= req_layer

        cur_power = int(stats["power"])
        req_power = int(nxt_spec["req_power"]) if nxt_spec else 0
        power_ok = True if is_max_realm else (cur_power >= req_power)

        cur_tomb = int(st.get("tomb_cleared", 0))
        req_tomb = int(nxt_spec["req_tomb"]) if nxt_spec else 0
        tomb_ok = True if is_max_realm else (cur_tomb >= req_tomb)

        cur_forge = int((st.get("flying_sword") or {}).get("forge_lv", 0))
        rec_forge = max(1, (cur_stage + 1) * 3)

        if is_max_realm:
            next_name = "渡劫成仙"
            next_is_body_temper = False
            next_unlock_note = MAX_REALM_UNLOCK_NOTE
            hp_gain_pct, atk_gain_pct = 0, 0
            req_sense = 0
            sense_ok = True
        else:
            next_name = str(nxt_spec["name"])
            next_is_body_temper = bool(nxt_spec.get("is_body_temper", False))
            next_unlock_note = NEXT_REALM_UNLOCK_NOTES.get(next_stage, MAX_REALM_UNLOCK_NOTE)
            hp_gain_pct, atk_gain_pct = NEXT_REALM_GAIN_PCT.get(next_stage, (45, 38))
            req_sense = int(nxt_spec.get("req_sense", 0))
            sense_ok = (req_sense <= 0) or (int(st.get("spirit_sense", 0)) >= req_sense)

        return {
            "current_stage": cur_stage,
            "current_name": str(cur_spec["name"]),
            "current_layer": cur_layer,
            "is_max_realm": is_max_realm,
            "next_stage": next_stage,
            "next_name": next_name,
            "next_is_body_temper": next_is_body_temper,
            "next_unlock_note": next_unlock_note,
            "exp": exp_now,
            "max_exp": max_exp,
            "exp_pct": exp_pct,
            "req_layer": req_layer,
            "layer_ok": layer_ok,
            "cur_power": cur_power,
            "req_power": req_power,
            "power_ok": power_ok,
            "cur_tomb": cur_tomb,
            "req_tomb": req_tomb,
            "tomb_ok": tomb_ok,
            "cur_sense": int(st.get("spirit_sense", 0)),
            "req_sense": req_sense,
            "sense_ok": sense_ok,
            "cur_forge": cur_forge,
            "rec_forge": rec_forge,
            "success_rate_pct": int(asc.get("base_rate", 100)),
            "can_breakthrough": bool(asc.get("can_attempt", False)),
            "hp_gain_pct": int(hp_gain_pct),
            "atk_gain_pct": int(atk_gain_pct),
        }

    def _chapter_charter_info(self, stats: dict, asc_view: dict) -> dict:
        st = self.state
        r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
        max_l = _BC.realm_layers(r_stage)
        sub_layer = max(1, min(max_l, int(st.get("sub_layer", 1))))
        cur_realm = REALMS[r_stage]
        nxt_realm = REALMS[r_stage + 1] if r_stage + 1 < len(REALMS) else None

        chapter = CULTIVATION_CHAPTERS[-1]
        for ch in CULTIVATION_CHAPTERS:
            if r_stage in ch["stages"]:
                chapter = ch
                break

        gt = _gear_tier_for_stage(r_stage)
        rec_set_id = str(chapter.get("target_set_by_stage", {}).get(r_stage) or gt["set_id"])
        es = EQUIP_SETS.get(rec_set_id, EQUIP_SETS[str(gt["set_id"])])
        rec_biome_id = str(gt["biome_id"])
        rec_biome_name = str(gt["biome_name"])

        worn = st.get("worn") or {}
        raw_set_count = 0
        for it in worn.values():
            if not isinstance(it, dict):
                continue
            _ensure_item_affixes(it, fallback_stage=r_stage)
            if str(it.get("set_id") or "") == es["id"]:
                raw_set_count += 1
        rec_set_count = min(4, raw_set_count)

        next_unlock = dict(NEXT_UNLOCK_ROADMAP.get(r_stage, ALL_UNLOCKED_ROADMAP))

        # Goal 1: Short — regional set collection
        set_target = 2 if raw_set_count < 2 else 4
        goal_short = {
            "id": "short",
            "kind": "短目标",
            "title": f"集齐「{es['name']}」{set_target}件",
            "current": min(set_target, raw_set_count),
            "target": set_target,
            "done": raw_set_count >= set_target,
            "cta_label": f"前往{rec_biome_name}",
            "action": f"travel:{rec_biome_id}",
        }

        # Goal 2: Mid — realm power / tomb clear / Tier-7 endgame gear
        tomb_cleared = int(st.get("tomb_cleared", 0))
        cur_power = int(stats["power"])
        if nxt_realm is not None:
            req_tomb = int(nxt_realm.get("req_tomb", 0))
            req_power = int(nxt_realm.get("req_power", 0))
            if req_tomb > 0 and tomb_cleared < req_tomb:
                goal_mid = {
                    "id": "mid",
                    "kind": "中目标",
                    "title": f"剑冢镇压第 {req_tomb} 重妖王",
                    "current": min(req_tomb, tomb_cleared),
                    "target": req_tomb,
                    "done": tomb_cleared >= req_tomb,
                    "cta_label": "挑战剑冢",
                    "action": "drawer:adventure:boss",
                }
            else:
                target_p = max(1, req_power)
                goal_mid = {
                    "id": "mid",
                    "kind": "中目标",
                    "title": f"战力达标 {target_p:,}",
                    "current": min(target_p, cur_power),
                    "target": target_p,
                    "done": cur_power >= target_p,
                    "cta_label": "铸剑提战",
                    "action": "drawer:cultivate",
                }
        else:
            worn_t7 = sum(
                1 for it in worn.values()
                if isinstance(it, dict) and int(it.get("gear_tier", 1)) >= 7
            )
            goal_mid = {
                "id": "mid",
                "kind": "中目标",
                "title": "穿戴七阶青莲仙器 4 件",
                "current": min(4, worn_t7),
                "target": 4,
                "done": worn_t7 >= 4,
                "cta_label": "查看行囊",
                "action": "drawer:bag",
            }

        # Goal 3: Milestone — next realm breakthrough (or Stage 9 final pinnacle)
        if nxt_realm is not None:
            can_ascend = bool(asc_view.get("can_attempt", False))
            req_l = int(nxt_realm.get("req_sub_layer", max_l))
            goal_milestone = {
                "id": "milestone",
                "kind": "阶段终考",
                "title": f"突破至「{nxt_realm['name']}」",
                "current": min(req_l, sub_layer),
                "target": req_l,
                "done": can_ascend,
                "cta_label": "登台渡劫" if can_ascend else "修行总览",
                "action": "ascend" if can_ascend else "drawer:cultivate",
            }
        else:
            goal_milestone = {
                "id": "milestone",
                "kind": "阶段终考",
                "title": "渡劫大圆满 · 镇压五重妖帝",
                "current": min(5, tomb_cleared),
                "target": 5,
                "done": tomb_cleared >= 5,
                "cta_label": "挑战剑冢",
                "action": "drawer:adventure:boss",
            }

        return {
            "chapter_no": int(chapter["chapter_no"]),
            "chapter_name": str(chapter["name"]),
            "chapter_theme": str(chapter["theme"]),
            "realm_range": str(chapter["realm_range"]),
            "realm_stage": r_stage,
            "realm_name": str(cur_realm["name"]),
            "sub_layer": sub_layer,
            "recommended_biome_id": rec_biome_id,
            "recommended_biome_name": rec_biome_name,
            "recommended_gear_tier": int(gt["tier"]),
            "recommended_gear_code": str(gt["code"]),
            "recommended_gear_era": str(gt["era_name"]),
            "recommended_set_id": str(es["id"]),
            "recommended_set_name": str(es["name"]),
            "recommended_set_count": rec_set_count,
            "next_unlock": next_unlock,
            "goals": [goal_short, goal_mid, goal_milestone],
        }

    def _analytics_info(self, stats: dict) -> dict:
        """Transparent real-time rate, combat risk, pill consumption & ETA evaluator (xxidle-inspired)."""
        st = self.state
        r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
        max_l = _BC.realm_layers(r_stage)
        sub = max(1, min(max_l, int(st.get("sub_layer", 1))))
        area = AREAS.get(st.get("area", "0:稻草人"), AREAS["0:稻草人"])
        anc = STAGE_ANCHORS[r_stage]
        exp_mult = 1.0 + float(stats["exp_bonus"]) / 100.0
        sq = self._ensure_squad_idle(st)
        squad_mult = 1.0 + self._real_squad_exp_pct(st) / 100.0

        # Expected combat metrics in current area
        avg_hit = ((stats["dc_min"] + stats["dc_max"]) * 0.5) * float(stats.get("sword_art_mult", 1.0))
        crit_ev = 1.0 + (float(stats["crit_rate"]) / 100.0) * ((float(stats["crit_dmg"]) - 100.0) / 100.0)
        eff_hit = max(1.0, avg_hit * crit_ev)
        hits_to_kill = max(1.0, float(area["hp"]) / eff_hit)
        atk_interval = MOB_BASE_INTERVAL / (1.0 + min(0.80, float(stats["atk_speed"]) / 160.0))
        sec_per_kill = max(MIN_SEC_PER_KILL, hits_to_kill * atk_interval + MOB_ENGAGE_SEC)
        kills_per_min = min(MAX_KILLS_PER_MIN, 60.0 / sec_per_kill)

        xx_hunt_hr, _ = _XX_ENG.calc_cult_exp_per_hr(st, mode="hunt", area_id=str(st.get("area") or "0:稻草人"))
        xx_med_hr, _ = _XX_ENG.calc_cult_exp_per_hr(st, mode="meditate")
        hunt_exp_hr = max(1, int(round(xx_hunt_hr * 1.35 * squad_mult)))
        hunt_gold_hr = max(1, int(round(area["gold"] * kills_per_min * 60.0)))
        meditate_exp_hr = max(1, int(round(xx_med_hr)))
        art_xp_hr = max(1, int(round((4 + (3 if area["elite"] else 0)) * kills_per_min * 60.0)))

        # Combat damage taken vs sustain -> pill/hr & risk level
        mit = _BC.defense_mitigation(stats["ac_max"], r_stage)
        dr = max(0.25, 1.0 - float(stats.get("team_dr_pct", 0)) / 100.0)
        retal_hits = max(0.0, hits_to_kill - 1.0)
        dmg_per_mob = float(area.get("atk", 5)) * mit * dr * retal_hits
        hp_loss_min = dmg_per_mob * kills_per_min
        school = self._active_school()
        school_heal_pct = 2.5 if school["id"] == "war_tank" else (4.0 if school["id"] == "priest_heal" else 0.0)
        breath_heal_per_mob = stats["max_hp"] * 0.035
        sustain_per_mob = breath_heal_per_mob + eff_hit * hits_to_kill * (float(stats["lifesteal"]) / 100.0) + stats["max_hp"] * (school_heal_pct / 100.0) * hits_to_kill
        sustain_min = sustain_per_mob * kills_per_min
        net_hp_drain_hr = max(0.0, (hp_loss_min - sustain_min) * 60.0)
        pill_heal = max(1.0, stats["max_hp"] * 0.35)
        est_pills_hr = round(net_hp_drain_hr / pill_heal, 1)
        if net_hp_drain_hr <= 0.1:
            risk_label = "安稳无损"
        elif est_pills_hr <= 6.0:
            risk_label = "轻耗续航"
        elif est_pills_hr <= 16.0:
            risk_label = "激战耗丹"
        else:
            risk_label = "凶险易退"

        if st.get("boss_battle"):
            mode = "boss"
        elif st.get("resting"):
            mode = "resting"
        elif st.get("hunting"):
            mode = "hunting"
        else:
            mode = "meditating"

        active_exp_hr = hunt_exp_hr if mode == "hunting" else meditate_exp_hr
        rem_layer_exp = max(0, self._max_exp() - int(st.get("exp", 0)))
        eta_layer_sec = int(round((rem_layer_exp / max(1.0, active_exp_hr)) * 3600.0)) if sub < max_l else 0
        rem_realm_exp = rem_layer_exp + sum(_XX_CAT.get_layer_exp(r_stage, l) for l in range(sub + 1, max_l))
        eta_realm_sec = int(round((rem_realm_exp / max(1.0, active_exp_hr)) * 3600.0)) if sub < max_l else 0

        return {
            "mode": mode,
            "kills_per_min": round(kills_per_min, 1),
            "exp_per_hr": active_exp_hr,
            "hunt_exp_per_hr": hunt_exp_hr,
            "meditate_exp_per_hr": meditate_exp_hr,
            "gold_per_hr": hunt_gold_hr if mode == "hunting" else 0,
            "hunt_gold_per_hr": hunt_gold_hr,
            "sword_art_xp_per_hr": art_xp_hr if mode == "hunting" else int(round(art_xp_hr * 0.25)),
            "hp_loss_per_min": round(hp_loss_min, 1),
            "sustain_hp_per_min": round(sustain_min, 1),
            "est_pills_per_hr": est_pills_hr,
            "risk_label": risk_label,
            "mitigation_pct": stats["mitigation_pct"],
            "eta_layer_sec": eta_layer_sec,
            "eta_realm_sec": eta_realm_sec,
            "formulas": {
                "defense": f"减伤 = 防御 / (K + 防御)，当前减伤 {stats['mitigation_pct']}%",
                "cultivation": f"吐纳 {meditate_exp_hr}/时 (1.15×) · 狩猎 {hunt_exp_hr}/时 · 离线 85%（上限 24 小时）",
                "sword_art": f"本命飞剑功法 {stats['sword_art_tier']} Lv.{stats['sword_art_lv']}（剑诀倍率 ×{stats['sword_art_mult']:.2f}）",
            },
        }

    def _tick_adventure_charges(self, now: float | None = None) -> None:
        """sw229: 1-hour accumulable Adventure Charge Pool (regen 1 per 3600s, cap = 6)."""
        ts = time.time() if now is None else float(now)
        st = self.state
        cap = ADVENTURE_CHARGE_CAP
        step = ADVENTURE_REGEN_SEC
        today = time.strftime("%Y-%m-%d", time.localtime(ts))
        if st.get("adventure_daily_day") != today:
            st["adventure_daily_day"] = today
            st["adventure_daily_earned"] = 0
            st["adventure_daily_done"] = 0
            if float(st.get("adventure_next_at", 0.0)) <= ts:
                st["adventure_next_at"] = ts + step

        st.setdefault("adventure_daily_earned", 0)
        st.setdefault("adventure_daily_done", 0)
        cur_charges = max(0, int(st.get("adventure_charges", 0)))
        if cur_charges > cap:
            cur_charges = cap
            st["adventure_charges"] = cap

        next_at = float(st.get("adventure_next_at", 0.0))
        if next_at <= 0.0:
            next_at = ts + step
            st["adventure_next_at"] = next_at

        if ts >= next_at:
            if cur_charges < cap:
                gained = max(1, int((ts - next_at) // step) + 1)
                add_c = min(cap - cur_charges, gained)
                st["adventure_charges"] = cur_charges + add_c
                st["adventure_daily_earned"] = int(st.get("adventure_daily_earned", 0)) + add_c
                # Keep fractional progress aligned to hourly intervals when still below cap
                if cur_charges + add_c >= cap:
                    next_at = ts + step
                else:
                    next_at = next_at + gained * step
                    if next_at <= ts:
                        next_at = ts + step
            else:
                next_at = ts + step
        st["adventure_next_at"] = next_at

    def tick(self, force_hit: bool = False) -> None:
        with self._lock:
            self._tick_unlocked(force_hit=force_hit)

    def _tick_unlocked(self, force_hit: bool = False) -> None:
        st = self.state
        now = time.time()
        dt = max(0.0, min(60.0, now - float(st.get("last_tick", now))))
        st["last_tick"] = now

        # 自动补服限时增益丹 & 推进洞府四系生活持续队列（含分魂加速）& 奇遇令自然凝聚
        self._tick_adventure_charges(now=now)
        self._tick_combat_pills(now=now)
        self._tick_life_queues(now=now)
        xx_handled_hunt = _XX_ENG.tick_xx(self, st, dt, now)

        # 检查剑冢妖王是否超时
        if st.get("boss_battle"):
            self._check_boss_timeout()

        # 检查 30 秒无尽割草试炼是否到期结算
        et = st.get("endless_active")
        if et and now >= float(et.get("expires_at", 0.0)):
            self._finish_endless_trial()
            self._save(force=True)

        stats = self._stats()
        max_hp = max(1, int(stats["max_hp"]))
        if st.get("hp") is None:
            st["hp"] = max_hp
        cur_hp = max(1, min(max_hp, int(st["hp"])))
        st["hp"] = cur_hp

        # 严格互斥：除剑冢/无尽试炼外，非狩猎日程（静室打坐/洞府采炼）绝不允许同时自动打怪
        _xx_s_tick = _XX_ENG.ensure_xx_state(st)["schedule"]
        _sched_mode_tick = str(_xx_s_tick.get("mode") or "meditate")
        if not st.get("boss_battle") and not st.get("endless_active"):
            if _sched_mode_tick != "hunt":
                st["hunting"] = False
                st["meditating"] = (_sched_mode_tick == "meditate")

        # 休整调息 / 闭关吐纳模式：持续回血并获得稳健吐纳修为（行中修）
        is_resting = bool(st.get("resting", False))
        active_fight = (bool(st.get("hunting")) and not is_resting) or bool(st.get("boss_battle")) or bool(st.get("endless_active"))

        if is_resting and dt >= 0.5:
            # Regenerate HP during emergency combat resting
            if cur_hp < max_hp:
                regen = max(1, int(round(max_hp * (REST_REGEN_PCT_PER_SEC / 100.0) * dt)))
                cur_hp = min(max_hp, cur_hp + regen)
                st["hp"] = cur_hp
            if (cur_hp / max_hp) >= REST_EXIT_HP_RATIO:
                st["resting"] = False
                is_resting = False
                self._log("🌿 气血已调息充盈（≥85%），自动重返历练御剑斩妖！")

        if (not active_fight or is_resting or xx_handled_hunt) and not force_hit:
            return

        if int(st.get("realm_stage", 0)) >= 1:
            st["wield_seconds"] = float(st.get("wield_seconds", 0.0)) + max(0.5, dt)

        bb_now = st.get("boss_battle")
        is_boss_or_trial = bool(bb_now) or bool(st.get("endless_active"))
        if bb_now:
            interval = max(0.85, 1.35 / (1.0 + min(0.60, float(stats["atk_speed"]) / 160.0)))
        else:
            base_interval = 0.95 if st.get("endless_active") else MOB_BASE_INTERVAL
            interval = base_interval / (1.0 + min(0.80, float(stats["atk_speed"]) / 160.0))
        if not force_hit and not is_boss_or_trial and now < float(st.get("next_mob_ts", 0.0)):
            return
        if not force_hit and bb_now:
            last_hit_ts = float(bb_now.get("last_hit_ts", 0.0))
            if last_hit_ts > 0.0 and (now - last_hit_ts) < interval * 0.85:
                return
        rounds = max(1, int(dt / interval)) if dt >= interval else (1 if force_hit else 0)
        if rounds <= 0:
            return
        max_rounds = 4 if bb_now else 8

        boss_ended = False
        passive_idle_tick = (not force_hit) and (not st.get("boss_battle")) and (not st.get("endless_active"))
        area_now = AREAS.get(st["area"], AREAS["0:稻草人"])
        is_boss_or_elite = bool(st.get("boss_battle")) or bool(st.get("endless_active")) or bool(area_now.get("elite"))
        xx_ai_t = (_XX_ENG.ensure_xx_state(st).get("combat_ai") or {})
        auto_ult_on = bool(xx_ai_t.get("auto_ult", True))
        for _ in range(min(rounds, max_rounds)):
            if st.get("resting") and not force_hit:
                break
            if (
                is_boss_or_trial
                and auto_ult_on
                and int(st.get("realm_stage", 0)) >= 1
                and int(st.get("sword_intent_charge", 0)) >= 100
                and (now - float(st.get("last_ult_ts", 0.0))) >= 1.2
            ):
                st["last_ult_ts"] = now
                st["ult_casts"] = int(st.get("ult_casts", 0)) + 1
                st["sword_intent_charge"] = 0
                school_au = self._active_school()
                ult_au = school_au["skills"]["ult"]
                set_au = self._active_set_bonuses()["totals"]
                u_dmg = max(1, int(stats["dc_max"] * float(ult_au.get("mult", 4.8)) * (1.0 + float(set_au["ult_dmg_pct"]) / 100.0) * random.uniform(0.95, 1.05)))
                if school_au["id"] == "mage_ctrl":
                    u_dmg = int(u_dmg * max(1.5, float(stats["crit_dmg"]) / 100.0))
                self._heal_player_hp(stats, heal_pct=float(ult_au.get("heal_pct", 0.0)) + float(set_au["ult_heal_pct"]), shield_pct=float(ult_au.get("shield_pct", 0.0)))
                res = self._deal_damage(u_dmg, is_ult=True, stats=stats)
            else:
                hit = self._roll_basic_slash(stats, is_boss_or_elite=is_boss_or_elite)
                res = self._deal_damage(hit["dmg"], passive_idle=passive_idle_tick, stats=stats)
            if res.get("is_boss") and (res.get("killed") or res.get("timeout")):
                boss_ended = True
                break
            if res.get("entered_rest"):
                break
            if passive_idle_tick and res.get("killed"):
                st["next_mob_ts"] = now + MOB_ENGAGE_SEC
                break
        self._save(force=boss_ended)

    def action(self, body: dict) -> tuple[dict, str, dict]:
        with self._lock:
            return self._action_unlocked(body)

    def _action_unlocked(self, body: dict) -> tuple[dict, str, dict]:
        st = self.state
        act = str(body.get("action") or "")
        fs = st["flying_sword"]
        issue = ""
        extra: dict = {}
        force_save = act not in HIGH_FREQ_ACTIONS

        if act.startswith("xx_"):
            handled, xx_issue, xx_extra = _XX_ENG.handle_xx_action(self, act, body)
            if handled:
                self._state_rev += 1
                if xx_extra.get("cast_result", {}).get("killed"):
                    force_save = True
                self._save(force=force_save)
                return self.snapshot(), xx_issue, xx_extra

        if act == "zone_area":
            area_id = str(body.get("area") or "0:稻草人")
            if area_id not in AREAS:
                raise ValueError("未找到对应的山海历练区")
            area_spec = AREAS[area_id]
            req_stage = int(area_spec.get("req_stage", 0))
            req_sub = int(area_spec.get("req_sub_layer", 1))
            cur_stage = max(0, int(st.get("realm_stage", 0)))
            cur_sub = max(1, int(st.get("sub_layer", 1)))
            if cur_stage < req_stage:
                raise ValueError(
                    f"境界不足，前往「{area_spec['map']}·{area_spec['name']}」需先突破至【{REALMS[req_stage]['name']}】"
                )
            if cur_stage == req_stage and cur_sub < req_sub:
                raise ValueError(
                    f"层数不足，前往「{area_spec['map']}·{area_spec['name']}」需达到【{REALMS[req_stage]['name']}·{_BC.layer_cn(req_sub)}层】"
                )
            st["boss_battle"] = None
            st["endless_active"] = None
            st["area"] = area_id
            st["world_map"] = str(area_spec.get("world_map") or ("fishing_village" if req_stage <= 1 else "qingyun_world"))
            st["mob_hp"] = area_spec["hp"]
            sq = self._ensure_squad_idle(st)
            sq["target_area"] = area_id
            _xx_sa = _XX_ENG.ensure_xx_state(st)["schedule"]
            if _xx_sa.get("mode") == "hunt":
                _xx_sa["target_id"] = area_id
                _xx_sa["label"] = _XX_ENG._schedule_label("hunt", area_id)
            self._unlock_codex("codex_mobs", st["area"])
            issue = f"已御剑抵达 {area_spec['map']}·{area_spec['name']}"
        elif act in ("zone_meditate", "zone_stop"):
            # sw189: 兼容旧版静修/停战指令，统一收敛至 xx_engine 日程停战静修并清理独立战线
            _, issue, _ex_stop = _XX_ENG.handle_xx_action(self, "xx_schedule_stop", {})
            extra.update(_ex_stop)
        elif act == "world_map_switch":
            map_id = str(body.get("map_id") or "").strip()
            if map_id not in WORLD_MAP_MAP:
                raise ValueError("未找到对应的修仙界域")
            r_cur = max(0, int(st.get("realm_stage", 0)))
            if map_id == "qingyun_world" and r_cur < 2:
                raise ValueError("需突破至【筑基境】方可御剑飞升前往「青云仙镇 · 山海大世界」")
            st["world_map"] = map_id
            st["hunting"] = False
            st["meditating"] = True
            _xx_wm = _XX_ENG.ensure_xx_state(st)
            _xx_wm["schedule"]["mode"] = "meditate"
            _xx_wm["schedule"]["target_id"] = ""
            _xx_wm["schedule"]["label"] = "静室吐纳"
            cur_area_spec = AREAS.get(str(st.get("area") or "0:稻草人"))
            cur_area_map = (
                str(cur_area_spec.get("world_map") or ("fishing_village" if int(cur_area_spec.get("req_stage", 0)) <= 1 else "qingyun_world"))
                if cur_area_spec else ""
            )
            if cur_area_map != map_id:
                sub_cur = max(1, int(st.get("sub_layer", 1)))
                target_aid = None
                for aid, aspec in AREAS.items():
                    amap = str(aspec.get("world_map") or ("fishing_village" if int(aspec.get("req_stage", 0)) <= 1 else "qingyun_world"))
                    if amap != map_id:
                        continue
                    req_s = int(aspec.get("req_stage", 0))
                    req_sub = int(aspec.get("req_sub_layer", 1))
                    if (r_cur > req_s) or (r_cur == req_s and sub_cur >= req_sub):
                        target_aid = aid
                        break
                if target_aid:
                    st["boss_battle"] = None
                    st["endless_active"] = None
                    st["area"] = target_aid
                    st["mob_hp"] = int(AREAS[target_aid]["hp"])
                    sq = self._ensure_squad_idle(st)
                    sq["target_area"] = target_aid
            trans_msg = (
                "⛵ 已返回「墨溪渔村」"
                if map_id == "fishing_village"
                else "☁️ 御剑飞升！已抵达「青云仙镇 · 山海大世界」"
            )
            self._log(trans_msg)
            issue = trans_msg
            force_save = True
        elif act == "zone_hunt":
            had_bb = bool(st.get("boss_battle"))
            _xx_s_chk = _XX_ENG.ensure_xx_state(st)["schedule"]
            if not had_bb and str(_xx_s_chk.get("mode") or "") in ("gather", "craft"):
                raise ValueError(f"主身正在「{_xx_s_chk.get('label') or '洞府采炼'}」中，不可同时开启自动刷怪（请先停止当前日程，或交由剑魂代劳）")
            stats_h = self._stats()
            if st.get("resting") and int(st.get("hp", stats_h["max_hp"])) >= int(stats_h["max_hp"] * 0.30):
                st["resting"] = False
            st["meditating"] = False
            st["hunting"] = True
            if not had_bb:
                _xx_s_chk["mode"] = "hunt"
                _xx_s_chk["target_id"] = st["area"]
                _xx_s_chk["label"] = _XX_ENG._schedule_label("hunt", st["area"])
            self.tick(force_hit=True)
            if had_bb and not st.get("boss_battle") and (st.get("last_boss_outcome") or {}).get("boss_chest"):
                extra["boss_chest"] = st["last_boss_outcome"]["boss_chest"]
            issue = "已开启自动御剑斩妖"
        elif act in ("zone_stop", "zone_meditate"):
            st["hunting"] = False
            st["meditating"] = False
            _xx_st = _XX_ENG.ensure_xx_state(st)
            _xx_st["schedule"]["mode"] = "meditate"
            _xx_st["schedule"]["target_id"] = ""
            _xx_st["schedule"]["label"] = "闲游待命"
            issue = "已收剑暂停御敌"
        elif act == "zone_target":
            _xx_s_t = _XX_ENG.ensure_xx_state(st)["schedule"]
            if not st.get("boss_battle") and not st.get("endless_active") and str(_xx_s_t.get("mode") or "") in ("gather", "craft"):
                raise ValueError(f"主身正在「{_xx_s_t.get('label') or '洞府采炼'}」中，不可同时御敌刷怪")
            if st.get("hunting") or st.get("boss_battle") or st.get("endless_active"):
                had_bb = bool(st.get("boss_battle"))
                had_tw = bool(st.get("endless_active"))
                self.tick(force_hit=True)
                if had_bb and not st.get("boss_battle") and (st.get("last_boss_outcome") or {}).get("boss_chest"):
                    extra["boss_chest"] = st["last_boss_outcome"]["boss_chest"]
                if had_tw and not st.get("endless_active") and st.get("last_trial_outcome"):
                    extra["trial_outcome"] = st["last_trial_outcome"]
        elif act == "slash":
            now_sl = time.time()
            if (now_sl - float(st.get("_last_slash_ts", 0.0) or 0.0)) < 0.30:
                raise ValueError("剑气尚在回聚，请稍候再挥剑")
            st["_last_slash_ts"] = now_sl
            _xx_s_sl = _XX_ENG.ensure_xx_state(st)["schedule"]
            if not st.get("boss_battle") and not st.get("endless_active") and str(_xx_s_sl.get("mode") or "") in ("gather", "craft"):
                raise ValueError(f"主身正在「{_xx_s_sl.get('label') or '洞府采炼'}」中，不可同时挥剑刷怪（请先停止当前日程）")
            stats = self._stats()
            area_now = AREAS.get(st["area"], AREAS["0:稻草人"])
            is_boss_or_elite = bool(st.get("boss_battle")) or bool(st.get("endless_active")) or bool(area_now.get("elite"))
            hit = self._roll_basic_slash(stats, is_boss_or_elite=is_boss_or_elite)
            res = self._deal_damage(hit["dmg"], is_ult=False)
            if res.get("killed") or res.get("timeout"):
                force_save = True
            if res.get("trial_outcome"):
                extra["trial_outcome"] = res["trial_outcome"]
            if res.get("boss_outcome") and res["boss_outcome"].get("dropped_scroll"):
                extra["dropped_scroll"] = res["boss_outcome"]["dropped_scroll"]
            if res.get("boss_outcome") and res["boss_outcome"].get("boss_chest"):
                extra["boss_chest"] = res["boss_outcome"]["boss_chest"]
            extra["slash_result"] = {
                **res,
                "crit": hit["crit"],
                "basic_name": hit["basic_name"],
                "basic_tag": hit["basic_tag"],
                "school_id": hit["school_id"],
                "vfx_style": hit["vfx_style"],
                "heal_amt": hit["heal_amt"],
                "shield_amt": hit["shield_amt"],
                "intent_gain": hit["intent_gain"],
            }
            issue = f"施展「{hit['basic_name']}」造成 {int(res.get('dmg', hit['dmg']))} 伤害"
        elif act == "wave_sweep":
            # 水墨妖潮割草群体结算：主身采炼中严禁同时刷怪
            _xx_s_ws = _XX_ENG.ensure_xx_state(st)["schedule"]
            if not st.get("boss_battle") and str(_xx_s_ws.get("mode") or "") in ("gather", "craft"):
                raise ValueError(f"主身正在「{_xx_s_ws.get('label') or '洞府采炼'}」中，不可同时御敌刷怪（请先停止当前日程）")
            now = time.time()
            slain = max(1, min(10, int(body.get("slain", 1))))
            combo = max(0, int(body.get("combo", 0)))
            if combo > int(st.get("max_combo", 0)):
                st["max_combo"] = combo
            if st.get("boss_battle") or (isinstance(st.get("endless_active"), dict) and st["endless_active"].get("mode") == "tower"):
                stats = self._stats()
                hit = self._roll_basic_slash(stats, is_boss_or_elite=True)
                res = self._deal_damage(hit["dmg"], is_ult=False)
                actual_dmg = int(res.get("dmg", hit["dmg"]))
                if res.get("killed") or res.get("timeout"):
                    force_save = True
                if res.get("trial_outcome"):
                    extra["trial_outcome"] = res["trial_outcome"]
                if res.get("boss_outcome") and res["boss_outcome"].get("dropped_scroll"):
                    extra["dropped_scroll"] = res["boss_outcome"]["dropped_scroll"]
                if res.get("boss_outcome") and res["boss_outcome"].get("boss_chest"):
                    extra["boss_chest"] = res["boss_outcome"]["boss_chest"]
                extra["sweep_result"] = {
                    "slain": 1 if res.get("killed") else 0,
                    "is_boss": True,
                    "is_tower": bool(res.get("is_tower")),
                    "dmg": actual_dmg,
                    "crit": hit["crit"],
                    "basic_name": hit["basic_name"],
                    "school_id": hit["school_id"],
                    "vfx_style": hit["vfx_style"],
                    "heal_amt": hit["heal_amt"],
                    "intent_gain": hit["intent_gain"],
                    "realm_diff": res.get("realm_diff", 0),
                    "suppress_label": res.get("suppress_label", ""),
                    "realm_crush": bool(res.get("realm_crush", False)),
                }
            else:
                area = AREAS.get(st["area"], AREAS["0:稻草人"])
                self._unlock_codex("codex_mobs", st["area"])
                r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
                # Server-side slow-burn rate guard: cap effective rewarded kills by elapsed window
                dt_sweep = max(0.0, now - float(st.get("last_sweep_ts", 0.0)))
                if float(st.get("last_sweep_ts", 0.0)) > 0.0 and not st.get("endless_active"):
                    max_allowed = max(1, min(6, int(math.floor(dt_sweep * (MAX_KILLS_PER_MIN / 60.0) * 1.45)) + (1 if dt_sweep >= 1.2 else 0)))
                    eff_slain = min(slain, max_allowed)
                else:
                    eff_slain = min(slain, 4)
                wave_no = int(st.get("wave_no", 1))
                elite_wave = (wave_no % 3 == 0)
                scale = 0.72 if eff_slain > 1 else 1.0
                sq = self._ensure_squad_idle(st)
                squad_exp_mult = (1.0 + int(sq.get("synergy_exp_pct", 15)) / 100.0) if sq.get("mode") == "squad" else 1.0
                # sw184: unified slow-burn online combat EXP (1.35x passive hunt rate via rolling budget; fixes 100x leak!)
                raw_sweep_exp = _XX_ENG.consume_online_combat_exp(
                    st,
                    st["area"],
                    kills_count=eff_slain,
                    bonus_mult=(1.20 if elite_wave else 1.0) * squad_exp_mult,
                    now=now,
                )
                exp_gain = self._grant_exp(raw_sweep_exp) if raw_sweep_exp > 0 else 0
                gold_gain = max(1, int(round(area["gold"] * eff_slain * scale * (1.20 if elite_wave else 1.0))))
                spirit_gain = int((5 + r_stage * 2 + (3 if elite_wave else 0)) * eff_slain)
                st["kills"] += eff_slain
                self._grant_sword_art_xp(eff_slain * 3)
                if st.get("endless_active"):
                    if now >= float(st["endless_active"].get("expires_at", 0.0)):
                        self._finish_endless_trial()
                        force_save = True
                    else:
                        st["endless_active"]["kills"] = int(st["endless_active"].get("kills", 0)) + slain
                st["gold"] += gold_gain
                fs["spirit"] += spirit_gain
                if r_stage >= 1:
                    st["wield_seconds"] = float(st.get("wield_seconds", 0.0)) + 2.0 + eff_slain * 0.4
                self._add_spirit_sense(eff_slain * 2)
                # Apply real enemy counter-attack on wave sweep
                stats_sw = self._stats()
                if not st.get("endless_active"):
                    self._apply_enemy_retaliation(stats_sw, int(round(area.get("atk", 5) * min(2.0, 0.75 + 0.35 * eff_slain))), is_boss=False)
                slain = eff_slain
                st["wave_slain"] = int(st.get("wave_slain", 0)) + slain
                wave_cleared = False
                if st["wave_slain"] >= 10:
                    st["wave_slain"] = st["wave_slain"] % 10
                    st["wave_no"] = wave_no + 1
                    wave_cleared = True
                    wave_gold = int(area["gold"] * (1.2 if elite_wave else 0.8))
                    wave_spirit = (35 if elite_wave else 20) + r_stage * 10
                    st["gold"] += wave_gold
                    fs["spirit"] += wave_spirit
                    gold_gain += wave_gold
                    spirit_gain += wave_spirit
                    self._log(f"🌊 清扫第 {wave_no} 波{'精英' if elite_wave else ''}妖潮！额外赏赐 灵金+{wave_gold} · 剑灵+{wave_spirit}")
                    if random.random() < 0.35:
                        g_id = random.choice(["lotus_dew", "crimson_fruit", "sword_tea"])
                        xx_st_w = _XX_ENG.ensure_xx_state(st)
                        _XX_ENG.add_item(xx_st_w, max(0, min(9, int(st.get("realm_stage", 0)))), g_id, 1, quality="rare", prefer_warehouse=False)
                        self._log(f"🎁 妖潮遗落灵珍「{SPIRIT_GIFTS[g_id]['name']}」×1，已收入随身行囊（点击即可温养引仙剑）！")

                # 特殊水墨妖物击破赏赐（金墨聚宝蟾 / 玄甲魔将 / 裂魂墨影）：由服务端按击杀数独立概率判定，防客户端伪造
                t_cnt = 1 if (slain > 0 and random.random() < min(0.45, 0.10 * slain)) else 0
                sh_cnt = 1 if (slain > 0 and random.random() < min(0.38, 0.08 * slain)) else 0
                sp_cnt = 1 if (slain > 0 and random.random() < min(0.32, 0.06 * slain)) else 0

                if t_cnt > 0 or sh_cnt > 0 or sp_cnt > 0:
                    bonus_gold = t_cnt * max(130, int(area["gold"] * 3.4)) if t_cnt > 0 else 0
                    bonus_spirit = sh_cnt * (28 + r_stage * 10) if sh_cnt > 0 else 0
                    bonus_exp = 0
                    bonus_sense = 0
                    if bonus_gold > 0:
                        st["gold"] += bonus_gold
                        gold_gain += bonus_gold
                    if bonus_spirit > 0:
                        fs["spirit"] += bonus_spirit
                        spirit_gain += bonus_spirit
                    if sp_cnt > 0:
                        sp_raw = _XX_ENG.consume_online_combat_exp(st, st["area"], kills_count=sp_cnt, bonus_mult=1.25, now=now)
                        bonus_exp = self._grant_exp(sp_raw) if sp_raw > 0 else 0
                        exp_gain += bonus_exp
                        bonus_sense = self._add_spirit_sense(sp_cnt * 8)
                    extra["special_bonus"] = {
                        "treasure": t_cnt,
                        "shield": sh_cnt,
                        "split": sp_cnt,
                        "gold": bonus_gold,
                        "spirit": bonus_spirit,
                        "exp": bonus_exp,
                    }
                    sp_names = []
                    if t_cnt > 0:
                        sp_names.append(f"金墨聚宝蟾×{t_cnt}" if t_cnt > 1 else "金墨聚宝蟾")
                    if sh_cnt > 0:
                        sp_names.append(f"玄甲魔将×{sh_cnt}" if sh_cnt > 1 else "玄甲魔将")
                    if sp_cnt > 0:
                        sp_names.append(f"裂魂墨影×{sp_cnt}" if sp_cnt > 1 else "裂魂墨影")
                    sp_parts = []
                    if bonus_gold > 0:
                        sp_parts.append(f"灵金+{bonus_gold}")
                    if bonus_spirit > 0:
                        sp_parts.append(f"剑灵+{bonus_spirit}")
                    if bonus_exp > 0:
                        sp_parts.append(f"修为+{bonus_exp}")
                    if bonus_sense > 0:
                        sp_parts.append(f"灵识+{bonus_sense}")
                    sp_icon = "🪙" if t_cnt > 0 else ("🛡️" if sh_cnt > 0 else "✨")
                    self._log(f"{sp_icon} 击破{'、'.join(sp_names)}：{' · '.join(sp_parts)}")

                self._sync_spirit_tier()
                if sh_cnt > 0:
                    self._spawn_loot(area["elite"] or elite_wave, min_tier=1)
                else:
                    self._try_paced_idle_drop(elite=bool(area["elite"] or elite_wave), now=now)
                st["last_sweep_ts"] = now
                school_sw = self._active_school()
                basic_sw = school_sw["skills"]["basic"]
                stats_sw = self._stats()
                set_totals_sw = self._active_set_bonuses()["totals"]
                sw_heal_pct = float(set_totals_sw["lifesteal_pct"])
                sw_shield_pct = 0.0
                if school_sw["id"] == "war_tank":
                    sw_heal_pct += 3.0
                    sw_shield_pct += 3.0
                elif school_sw["id"] == "priest_heal":
                    sw_heal_pct += 4.0
                sw_heal_amt = 0
                if sw_heal_pct > 0 or sw_shield_pct > 0:
                    sw_heal_amt, _ = self._heal_player_hp(stats_sw, heal_pct=sw_heal_pct, shield_pct=sw_shield_pct)
                sw_base_intent = 8 if school_sw["id"] == "mage_dps" else 6
                sw_intent_gain = max(1, int(round(sw_base_intent * (1.0 + float(set_totals_sw["intent_gain_pct"]) / 100.0))))
                st["sword_intent_charge"] = min(100, int(st.get("sword_intent_charge", 0)) + sw_intent_gain)
                extra["sweep_result"] = {
                    "slain": slain,
                    "exp_gain": exp_gain,
                    "gold_gain": gold_gain,
                    "spirit_gain": spirit_gain,
                    "wave_cleared": wave_cleared,
                    "wave_no": int(st.get("wave_no", 1)),
                    "elite_wave": elite_wave,
                    "school_id": school_sw["id"],
                    "vfx_style": school_sw["vfx_style"],
                    "basic_name": basic_sw["name"],
                    "heal_amt": sw_heal_amt,
                    "intent_gain": sw_intent_gain,
                }
        elif act == "combat_form_toggle":
            if int(st.get("realm_stage", 0)) < INCARNATE_UNLOCK_STAGE:
                raise ValueError("炼气圆满渡过「筑基化剑劫」晋入筑基境后，方可解锁「以身化剑」形态！")
            want = str(body.get("mode") or "")
            if want not in ("mortal", "incarnate"):
                cur_pref = st.get("combat_form_pref", "auto")
                want = "mortal" if cur_pref != "mortal" else "incarnate"
            st["combat_form_pref"] = want
            issue = "已切换为「以身化剑」形态：本命飞剑凌空御敌！" if want == "incarnate" else "已回溯「人剑同行」幻影：重温小剑修提剑岁月！"
        elif act == "sword_ult":
            now = time.time()
            if int(st.get("realm_stage", 0)) < 1:
                raise ValueError("需突破至【炼气境】方可释放本命飞剑大招！")
            if int(st.get("sword_intent_charge", 0)) < 100:
                raise ValueError(f"剑意蓄能不足（当前 {int(st.get('sword_intent_charge', 0))}% / 100%），挥剑积满后方可施放大招")
            if now - float(st.get("last_ult_ts", 0.0)) < 1.2:
                raise ValueError("剑意尚在回流，请稍候再释放剑诀大招")
            st["last_ult_ts"] = now
            st["ult_casts"] = int(st.get("ult_casts", 0)) + 1
            st["sword_intent_charge"] = 0
            school = self._active_school()
            ult = school["skills"]["ult"]
            stats = self._stats()
            set_totals_u = self._active_set_bonuses()["totals"]
            ult_mult = float(ult.get("mult", 4.8))
            set_ult_pct = float(set_totals_u["ult_dmg_pct"])
            ult_dmg = max(1, int(stats["dc_max"] * ult_mult * (1.0 + set_ult_pct / 100.0) * random.uniform(0.95, 1.05)))

            bb_pre = st.get("boss_battle")
            execute_triggered = False
            if school["id"] == "war_dps" and bb_pre:
                bb_max = max(1, int(bb_pre.get("max_hp", 1)))
                if int(bb_pre.get("hp", bb_max)) / bb_max < 0.45:
                    ult_dmg = int(ult_dmg * 1.30)
                    execute_triggered = True

            guaranteed_crit = (school["id"] == "mage_ctrl")
            if guaranteed_crit:
                crit_mult = max(1.5, float(stats["crit_dmg"]) / 100.0)
                ult_dmg = int(ult_dmg * crit_mult)

            heal_pct = float(ult.get("heal_pct", 0.0)) + float(set_totals_u["ult_heal_pct"])
            shield_pct = float(ult.get("shield_pct", 0.0))
            heal_amt, _ = self._heal_player_hp(stats, heal_pct=heal_pct, shield_pct=shield_pct)

            reset_skill_triggered = bool(set_totals_u["ult_reset_skill"])
            if reset_skill_triggered:
                st["last_spirit_skill_ts"] = 0.0

            res = self._deal_damage(ult_dmg, is_ult=True)
            actual_ult_dmg = int(res.get("dmg", ult_dmg))
            ult_cleared = 0 if res.get("is_boss") else max(1, int(ult.get("cleared", 7)))
            if res.get("trial_outcome"):
                extra["trial_outcome"] = res["trial_outcome"]

            u_notes = []
            if execute_triggered:
                u_notes.append("陨星斩杀+30%")
            if guaranteed_crit:
                u_notes.append("星阵必暴")
            if set_ult_pct > 0:
                u_notes.append(f"赤霄焚天+{int(round(set_ult_pct))}%破甲")
            if reset_skill_triggered:
                u_notes.append("青莲重置绝技")
            if heal_amt > 0:
                u_notes.append(f"回血+{heal_amt}")
            if shield_pct > 0:
                u_notes.append(f"护盾{int(shield_pct)}%")
            ult_freeze = float(ult.get("freeze_sec", 0.0))
            if ult_freeze > 0:
                u_notes.append(f"定身{ult_freeze:g}s")
            effect_note = " · ".join(u_notes) if u_notes else ult["tag"]

            ult_result = dict(res)
            ult_result.update({
                "ult_name": ult["name"],
                "name": ult["name"],
                "school_id": school["id"],
                "vfx_style": school["vfx_style"],
                "tag": ult["tag"],
                "freeze_sec": ult_freeze,
                "cleared": ult_cleared,
                "heal_amt": heal_amt,
                "shield_pct": shield_pct,
                "guaranteed_crit": guaranteed_crit,
                "execute_triggered": execute_triggered,
                "reset_skill": reset_skill_triggered,
                "effect_note": effect_note,
            })
            extra["ult_result"] = ult_result
            if res.get("boss_outcome") and res["boss_outcome"].get("dropped_scroll"):
                extra["dropped_scroll"] = res["boss_outcome"]["dropped_scroll"]
            if res.get("boss_outcome") and res["boss_outcome"].get("boss_chest"):
                extra["boss_chest"] = res["boss_outcome"]["boss_chest"]
            if res.get("is_boss") and res.get("killed"):
                issue = f"「{ult['name']}」斩出 {actual_ult_dmg} 伤害，一剑诛灭妖王！"
            elif res.get("is_boss"):
                issue = f"「{ult['name']}」重创妖王 -{actual_ult_dmg} 气血！"
            else:
                issue = f"「{ult['name']}」降世，斩出 {actual_ult_dmg} 点剑意巨伤！"
        elif act == "boss_challenge":
            if int(st.get("realm_stage", 0)) < 1:
                raise ValueError("境界不足，剑冢妖王需突破至【炼气境】方可分重开启挑战！")
            now = time.time()
            self._check_boss_timeout()
            if st.get("endless_active"):
                if now >= float(st["endless_active"].get("expires_at", 0.0)):
                    self._finish_endless_trial()
                else:
                    rem_et = max(1, int(math.ceil(float(st["endless_active"].get("expires_at", now)) - now)))
                    raise ValueError(f"当前正处于「无尽试炼」独立战线（剩余 {rem_et} 秒），请先完成或结束试炼后再挑战剑冢妖王！")
            boss_id = str(body.get("boss_id") or "")
            bb_cur = st.get("boss_battle")
            if bb_cur:
                if str(bb_cur.get("boss_id") or "") == boss_id:
                    issue = f"当前正处于剑冢第 {bb_cur['layer']} 重「{bb_cur['name']}」独立战线，已切回战场！"
                else:
                    raise ValueError(f"当前正处于剑冢第 {bb_cur['layer']} 重「{bb_cur['name']}」独立战线，请先击败或撤出后再挑战其他妖王！")
            else:
                spec = self._get_boss_spec(boss_id)
                if not spec:
                    raise ValueError("未找到对应剑冢妖王")
                if int(spec["layer"]) > int(st.get("tomb_cleared", 0)) + 1:
                    raise ValueError("需先镇压前一重剑冢妖王，方可开启此层封印")
                b_stage = int(spec.get("realm_stage", 1))
                if int(st.get("realm_stage", 0)) < b_stage:
                    req_r_nm = REALMS[min(len(REALMS) - 1, b_stage)]["name"]
                    raise ValueError(f"境界不足，挑战剑冢第 {spec['layer']} 重「{spec['name']}」需突破至【{req_r_nm}】！")
                if int(st["level"]) < int(spec["req_lv"]):
                    raise ValueError(f"修为不足，挑战「{spec['name']}」需达到 Lv.{spec['req_lv']}")
                b_realm_name = str(spec.get("realm_name", ""))
                _, sup_lbl, _ = self._boss_realm_status(b_stage)
                waves = _IC.get_boss_waves(spec["id"], spec["name"])
                w1 = waves[0]
                w1_hp = max(120, int(round(int(spec["hp"]) * float(w1["hp_ratio"]))))
                total_time = int(spec["time_limit"]) * 2
                # Deduct 1 Sword Tomb Token upfront (refunded if retreating/timing out before clearing Wave 1!)
                t_pool_c = _DC.ensure_tomb_tokens(st, now)
                tok_consumed = False
                rew_eligible = False
                if int(t_pool_c["tokens"]) > 0:
                    t_pool_c["tokens"] = int(t_pool_c["tokens"]) - 1
                    tok_consumed = True
                    rew_eligible = True
                st["boss_battle"] = {
                    "boss_id": spec["id"],
                    "layer": spec["layer"],
                    "name": spec["name"],
                    "title": spec["title"],
                    "realm_stage": b_stage,
                    "realm_name": b_realm_name,
                    "boss_form_stage": int(spec.get("boss_form_stage", b_stage + 1)),
                    "species_p1": str(spec.get("species_p1", "old_huai")),
                    "species_p2": str(spec.get("species_p2", "jade_qilin")),
                    "true_form_name": str(spec.get("true_form_name", spec["name"])),
                    "wave_idx": 1,
                    "wave_total": len(waves),
                    "wave_role": str(w1["role"]),
                    "wave_role_label": str(w1["role_label"]),
                    "wave_name": str(w1["name"]),
                    "wave_rewards": [],
                    "reward_eligible": rew_eligible,
                    "token_consumed": tok_consumed,
                    "pills_used": 0,
                    "hp": w1_hp,
                    "max_hp": w1_hp,
                    "started_at": now,
                    "expires_at": now + total_time,
                    "time_limit": total_time,
                    "last_hit_ts": 0.0,
                    "hits_landed": 0,
                    "stagger": 0.0,
                    "stagger_max": 100.0,
                    "stagger_broken_until": 0.0,
                    "break_count": 0,
                    "meter": {"self_dps": 0, "self_tank": 0, "self_heal": 0},
                }
                st["meditating"] = False
                st["hunting"] = True
                st["last_tick"] = now
                self._log(f"⚔️ 踏入剑冢第 {spec['layer']} 重，开启四轮攻坚（小怪→精英→领主→{spec['name']}及护法 · {sup_lbl}）！首轮迎战「{w1['name']}」！")
                issue = f"已闯入第 {spec['layer']} 重剑冢四轮攻坚！第 1/4 轮：{w1['name']}！"
        elif act == "boss_use_hp_pill":
            stats = self._stats()
            pid, heal_amt = self._consume_one_hp_pill(stats, manual=True)
            if not pid:
                if int(st.get("hp", stats["max_hp"])) >= int(stats["max_hp"]):
                    issue = "当前气血充盈，无需急服回血丹。"
                else:
                    raise ValueError("随身行囊与战丹袋中暂无可用回血丹（可前往洞府炼丹或商号补给）")
            else:
                issue = f"急服回血丹生效！气血 +{heal_amt}"
        elif act == "sword_core_equip":
            core_id = str(body.get("core_id") or "")
            guard_core, core_bag, _ = self._ensure_sword_guard(st)
            idx = next((i for i, c in enumerate(core_bag) if str(c.get("id")) == core_id), -1)
            if idx < 0:
                raise ValueError("未在内丹匣中找到该内丹")
            new_core = core_bag.pop(idx)
            if guard_core:
                core_bag.append(guard_core)
                core_bag.sort(key=_IC.core_sort_key)
            st["flying_sword"]["guard_core"] = new_core
            eff_tag = f" · 激活【{new_core['effect_name']}】" if new_core.get("effect_name") else ""
            issue = f"已将{new_core['rarity_label']}内丹「{new_core['name']}」镶嵌至引仙剑【剑格】{eff_tag}！"
            self._log(f"💎 {issue}")
        elif act == "sword_core_unequip":
            guard_core, core_bag, _ = self._ensure_sword_guard(st)
            if not guard_core:
                raise ValueError("引仙剑【剑格】当前未镶嵌内丹")
            core_bag.append(guard_core)
            core_bag.sort(key=_IC.core_sort_key)
            st["flying_sword"]["guard_core"] = None
            issue = f"已从剑格卸下「{guard_core['name']}」并收入内丹匣。"
        elif act == "sword_core_salvage":
            core_id = str(body.get("core_id") or "")
            max_r = int(body.get("max_rarity") or 0)
            confirmed = bool(body.get("confirmed", False))
            _, core_bag, essence = self._ensure_sword_guard(st)
            removed: list[dict] = []
            if core_id:
                idx = next((i for i, c in enumerate(core_bag) if str(c.get("id")) == core_id), -1)
                if idx < 0:
                    raise ValueError("未找到要融炼的内丹")
                target_c = core_bag[idx]
                if (int(target_c.get("rarity", 1)) >= 3 or int(target_c.get("star", 0)) > 0) and not confirmed:
                    raise ValueError("高品（地品/天品）或已升星内丹需二次确认后方可融炼")
                removed.append(core_bag.pop(idx))
            elif max_r >= 1:
                kept = []
                for c in core_bag:
                    # sw232: 批量融低品内丹自动保护已升星（star > 0）内丹
                    if int(c.get("rarity", 1)) <= max_r and int(c.get("star", 0)) <= 0:
                        removed.append(c)
                    else:
                        kept.append(c)
                core_bag[:] = kept
            if not removed:
                raise ValueError("当前没有符合融丹条件的多余内丹")
            sp_gain = 0
            es_gain = 0
            for c in removed:
                rm = _IC.CORE_RARITIES.get(int(c.get("rarity", 1)), _IC.CORE_RARITIES[1])
                sp_gain += int(rm["salvage_spirit"])
                es_gain += int(rm["salvage_essence"])
            st["flying_sword"]["spirit"] = int(st["flying_sword"].get("spirit", 0)) + sp_gain
            st["core_essence"] = essence + es_gain
            self._sync_spirit_tier()
            issue = f"已融炼 {len(removed)} 枚内丹，获丹髓 +{es_gain}、剑灵 +{sp_gain}！"
            self._log(f"🔥 {issue}")
        elif act == "sword_core_upgrade":
            guard_core, _, essence = self._ensure_sword_guard(st)
            if not guard_core:
                raise ValueError("请先在引仙剑【剑格】中镶嵌一枚内丹后再淬炼升星")
            cost = _IC.core_upgrade_cost(guard_core)
            if cost.get("maxed"):
                raise ValueError("该剑格内丹已达 +5★ 圆满之境！")
            if essence < int(cost["essence"]):
                raise ValueError(f"丹髓不足（需 {cost['essence']}，当前 {essence}，可融炼多余内丹获取）")
            if int(st.get("gold", 0)) < int(cost["gold"]):
                raise ValueError(f"灵金不足（需 {cost['gold']}）")
            used_rare_name = ""
            if cost.get("rare_mat_required") or bool(body.get("use_rare_mat")):
                xx_st = _XX_ENG.ensure_xx_state(st)
                chosen_mid = next((mid for mid in _XX_CAT.ULTRA_RARE_CORE_MATS if _XX_ENG.count_item(xx_st, mid, include_warehouse=True) > 0), "")
                if not chosen_mid:
                    if cost.get("rare_mat_required"):
                        raise ValueError("升至 +4★ / +5★ 需消耗 1 枚极稀核心材料（太初剑髓 / 混沌星核 / 天劫雷晶）")
                else:
                    _XX_ENG.consume_item(xx_st, chosen_mid, 1, include_warehouse=True)
                    used_rare_name = _XX_CAT.ITEMS[chosen_mid]["name"]
            st["core_essence"] = essence - int(cost["essence"])
            st["gold"] = int(st.get("gold", 0)) - int(cost["gold"])
            guard_core["star"] = int(guard_core.get("star", 0)) + 1
            rare_tail = f"（融合「{used_rare_name}」）" if used_rare_name else ""
            issue = f"引仙剑格淬丹成功！「{guard_core['name']}」升至 +{guard_core['star']}★{rare_tail}，属性与特效大幅跃升！"
            self._log(f"✨ {issue}")
        elif act in (
            "sect_join", "sect_cancel_apply", "sect_create", "sect_leave",
            "sect_donate", "sect_collect_reroll", "sect_salary_claim",
            "sect_upgrade_hall", "sect_learn_tech", "sect_learn_school",
            "sect_update_settings", "sect_review_app", "sect_set_role",
            "sect_kick", "sect_transfer_master",
            "sect_boss_attack", "sect_boss_claim",
        ):
            cur_stats_sec = self._stats()
            _, issue, sec_extra = _SR.handle_sect_action(
                act,
                body,
                st,
                self.account_id,
                int(cur_stats_sec["power"]),
                self._realm_display_name(),
                _XX_ENG,
                _XX_CAT,
            )
            extra.update(sec_extra)
            self._log(issue)
        elif act == "leaderboard_refresh":
            _SR.invalidate_lb_cache()
            issue = "已刷新全服山海排行榜！"
        elif act == "sword_recycle_mats":
            xx_st = _XX_ENG.ensure_xx_state(st)
            max_t = int(body.get("max_tier") or 1)
            res_rec = _DC.execute_mat_recycle(
                st, xx_st, _XX_CAT, max_tier=max_t, temper_need_fn=_XX_ENG._sword_temper_need
            )
            self._sync_spirit_tier()
            lv_up_msg = f" · 本命剑晋升至 +{res_rec['forge_lv']}！" if int(res_rec.get("leveled", 0)) > 0 else ""
            issue = f"万材熔炉淬炼完成！熔入 {res_rec['melted_qty']} 份基础材 → 铸剑灵韵 +{res_rec['temper_gain']} · 丹髓 +{res_rec['essence_gain']} · 剑魂 +{res_rec['spirit_gain']}{lv_up_msg}"
            self._log(f"🔥 {issue}")
        elif act == "divine_weapon_rename":
            item_id = str(body.get("item_id") or "")
            new_nm = str(body.get("name") or "")
            clean_nm = _DC.rename_divine_item(st, item_id, new_nm, str(getattr(self, "account_id", "") or ""))
            issue = f"天地神兵铭名成功！全服唯一威名「{clean_nm}」已登【山海神兵榜】！"
            self._log(f"🏆 {issue}")
        elif act == "boss_retreat":
            if st.get("boss_battle"):
                bb_ret = st["boss_battle"]
                nm = bb_ret["name"]
                refunded_r = False
                if bb_ret.get("token_consumed") and len(bb_ret.get("wave_rewards") or []) == 0:
                    t_pool_r = _DC.ensure_tomb_tokens(st, time.time())
                    if int(t_pool_r["tokens"]) < int(t_pool_r["max_tokens"]):
                        t_pool_r["tokens"] = int(t_pool_r["tokens"]) + 1
                        refunded_r = True
                st["boss_battle"] = None
                ref_msg = "（未过首轮，已退还 1 枚剑冢令）" if refunded_r else ""
                self._log(f"已暂退剑冢，脱离与「{nm}」的对决{ref_msg}。")
                issue = f"已安全撤出剑冢秘境{ref_msg}"
        elif act == "guardian_toggle":
            g = self._ensure_guardian(st)
            want = body.get("listed")
            g["listed"] = (not g["listed"]) if want is None else bool(want)
            self._save(force=True)
            if g["listed"]:
                issue = "已开启「护道挂牌」：在线或离线时同道均可邀请你的元神护法渡劫，成则共赢灵金、仙玉与护道称号！"
                self._log("🛡️ " + issue)
            else:
                issue = "已关闭「护道挂牌」，暂不再接受同道渡劫护法邀请。"
                self._log("🛡️ " + issue)
        elif act == "guardian_reports_read":
            g = self._ensure_guardian(st)
            g["unread_count"] = 0
            self._save(force=True)
            issue = "已阅全部护道战报。"
        elif act == "ascension_start":
            stats = self._stats()
            asc = self._ascension_info(stats)
            if asc["maxed"]:
                raise ValueError("你已渡劫成仙，登临万古绝巅！")
            nxt = asc["next"]
            if not nxt["lv_ok"]:
                req_l = int(nxt.get("req_sub_layer", _BC.realm_layers(int(st.get("realm_stage", 0)))))
                raise ValueError(f"小境界尚未圆满，需达到 {asc['major_name']}·{_BC.layer_cn(req_l)}层 方可渡「{nxt['trib_name']}」")
            if not nxt.get("exp_ok", False):
                raise ValueError(f"本层修为尚未圆满（{nxt.get('cur_exp', 0)}/{nxt.get('req_exp', 0)}），请先蓄满修为方可渡「{nxt['trib_name']}」")
            if not nxt.get("trib_pill_ok", False):
                raise ValueError(f"缺少渡劫破境丹「{nxt.get('trib_pill_name', '破境丹')}」（需至少 1.0 效力，当前 {nxt.get('trib_owned_eff', 0)}，请先去洞府炼丹）")
            if not nxt["sense_ok"]:
                raise ValueError(f"灵剑剑识尚未圆满（{nxt['sense_now']}/{nxt['req_sense']}），请继续斩妖/铸剑/温养以孕育剑灵！")
            if not nxt["tomb_ok"]:
                raise ValueError(f"剑心未固，需先镇压剑冢第 {nxt['req_tomb']} 重妖王")
            if not asc["can_attempt"]:
                raise ValueError(f"当前战力过低（建议 {nxt['req_power']}），恐难抗天雷，请先铸剑换装！")

            # 校验可选护道道友（必须已主动挂牌）
            req_guardian_id = str(body.get("guardian_id") or "").strip()
            selected_guardian: dict | None = None
            guardian_bonus = 0
            if req_guardian_id:
                cands = asc.get("guardian_candidates") or []
                selected_guardian = next((c for c in cands if str(c["account_id"]) == req_guardian_id), None)
                if selected_guardian is None:
                    raise ValueError("所选护道道友未挂牌或已撤回护法许可，请刷新护道列表后重试")
                guardian_bonus = int(selected_guardian.get("bonus_rate", 10))

            # 解析渡劫丹投入效力（最低 1.0 起渡，最高 3.0 封顶；每多 1.0 效力 +12%，上限 +24%）
            try:
                raw_pill_target = float(body.get("pill_eff_target", 1.0) or 1.0)
            except (TypeError, ValueError):
                raw_pill_target = 1.0
            pill_target = max(1.0, min(3.0, raw_pill_target))
            owned_eff_now = float(nxt.get("trib_owned_eff", 0.0) or 0.0)
            if pill_target > owned_eff_now + 1e-6:
                pill_target = max(1.0, min(3.0, math.floor(owned_eff_now + 1e-6)))

            # 实际消耗大境界破境丹（按 pill_target 效力扣除）
            xx_st_trib = _XX_ENG.ensure_xx_state(st)
            t_pid = str(nxt.get("trib_pill_id") or "")
            consumed_pill_eff = 0.0
            if t_pid:
                for _q in ("common", "uncommon", "rare", "epic", "legendary", "inferior"):
                    if consumed_pill_eff + 1e-6 >= pill_target:
                        break
                    _c = _XX_ENG.count_item(xx_st_trib, t_pid, quality=_q, include_warehouse=True)
                    if _c <= 0:
                        continue
                    _u = float(_XX_CAT.QUALITIES[_q]["mult"])
                    _need_c = min(_c, int(math.ceil((pill_target - consumed_pill_eff - 1e-6) / _u)))
                    if _need_c > 0:
                        _XX_ENG.consume_item(xx_st_trib, t_pid, qty=_need_c, quality=_q, include_warehouse=True)
                        consumed_pill_eff += _need_c * _u
            extra_pill_eff = max(0.0, min(2.0, consumed_pill_eff - 1.0))
            extra_pill_bonus = min(24, int(round(extra_pill_eff * 12.0)))

            use_elixir = bool(body.get("use_body_elixir"))
            df = self._ensure_dongfu(st)
            cp_bag, _, _ = self._ensure_combat_pills(st)
            jindan_protected = bool(st.get("dongfu_jindan_buff", False))
            if jindan_protected:
                st["dongfu_jindan_buff"] = False
                df["jindan_buff"] = False
                rate = 100
                use_elixir = True
            elif use_elixir:
                if int(cp_bag.get("jindan", 0)) > 0:
                    cp_bag["jindan"] = int(cp_bag["jindan"]) - 1
                    jindan_protected = True
                    rate = 100
                elif int(df["pills"].get("jindan", 0)) > 0 and int(st["gold"]) < ELIXIR_GOLD_COST:
                    df["pills"]["jindan"] -= 1
                    jindan_protected = True
                    rate = 100
                else:
                    if int(st["gold"]) < ELIXIR_GOLD_COST:
                        raise ValueError(f"灵金不足，祭出护体金丹需要 {ELIXIR_GOLD_COST} 灵金")
                    st["gold"] -= ELIXIR_GOLD_COST
                    rate = min(100, asc["elixir_rate"] + extra_pill_bonus + guardian_bonus)
            else:
                rate = min(98, asc["base_rate"] + extra_pill_bonus + guardian_bonus)

            trial_played = bool(body.get("trial_played", False))
            trial_survived = bool(body.get("trial_survived", True))
            try:
                trial_score = max(0, min(100, int(body.get("trial_score", 0) or 0)))
            except (TypeError, ValueError):
                trial_score = 0
            raw_trial_grade = str(body.get("trial_grade") or "").strip().upper()
            trial_grade = ""
            trial_bonus_rate = 0
            trial_bonus_spirit = 0
            trial_bonus_xianyu = 0

            if trial_played:
                if not trial_survived:
                    trial_grade = "F"
                else:
                    if raw_trial_grade in ("S", "A", "B", "C") and trial_score == 0:
                        trial_grade = raw_trial_grade
                        trial_score = {"S": 92, "A": 78, "B": 60, "C": 40}[trial_grade]
                    elif trial_score >= 88 or (raw_trial_grade == "S" and trial_score >= 88):
                        trial_grade = "S"
                    elif trial_score >= 72:
                        trial_grade = "A"
                    elif trial_score >= 52:
                        trial_grade = "B"
                    else:
                        trial_grade = "C"

                    if trial_grade == "S":
                        trial_bonus_rate = 25
                        trial_bonus_spirit = max(1, int(round(int(nxt["reward_spirit"]) * 0.25)))
                        trial_bonus_xianyu = 5
                    elif trial_grade == "A":
                        trial_bonus_rate = 16
                        trial_bonus_spirit = max(1, int(round(int(nxt["reward_spirit"]) * 0.15)))
                        trial_bonus_xianyu = 2
                    elif trial_grade == "B":
                        trial_bonus_rate = 8
                    else:
                        trial_bonus_rate = 0
                    rate = min(100, rate + trial_bonus_rate)

            roll = random.randint(1, 100)
            if trial_played and not trial_survived:
                success = False
            else:
                success = True if jindan_protected else (roll <= rate)
            before_power = stats["power"]

            failure_reasons: list[str] = []
            if not success:
                if trial_played and not trial_survived:
                    failure_reasons.append("升仙台试炼中真元归零溃散，未能扛过天雷")
                if not nxt["power_ok"]:
                    failure_reasons.append(f"渡劫时战力（{before_power}）低于推荐值（{nxt['req_power']}）")
                if extra_pill_bonus <= 0 and not jindan_protected:
                    failure_reasons.append(f"{nxt['trib_pill_name']}仅投入基础 1 效力，未叠满多丹加成")
                if not selected_guardian and not jindan_protected:
                    failure_reasons.append("未邀请已挂牌道友元神护法")
                if not (trial_played and not trial_survived):
                    failure_reasons.append(f"天劫反噬（本次综合成率 {rate}%，差之毫厘）")

            guardian_outcome = None
            if selected_guardian:
                guardian_outcome = self._settle_guardian_outcome(
                    guardian_id=str(selected_guardian["account_id"]),
                    breaker_name=str(st.get("name") or self.account_id),
                    trib_name=str(nxt["trib_name"]),
                    to_realm=str(nxt["name"]),
                    next_stage=int(nxt["stage"]),
                    success=success,
                    final_rate=rate,
                    failure_reasons=failure_reasons,
                )

            if success:
                prev_stage = int(st.get("realm_stage", 0))
                is_incarnate = bool(nxt.get("is_sword_incarnation", False))
                st["realm_stage"] = int(nxt["stage"])
                st["sub_layer"] = 1
                st["exp"] = 0
                st["level"] = _BC.cumulative_level(st["realm_stage"], 1)
                st["trib_pity"] = 0
                unlock_school = (st["realm_stage"] == SCHOOL_UNLOCK_STAGE and not st.get("class_spec"))
                if unlock_school:
                    st["pending_talent_choice"] = True
                if is_incarnate:
                    st["combat_form_pref"] = "incarnate"
                total_reward_spirit = int(nxt["reward_spirit"]) + trial_bonus_spirit
                total_reward_xianyu = max(5, int(nxt.get("reward_lingfu", 15)) // 3) + trial_bonus_xianyu
                fs["spirit"] += total_reward_spirit
                self._grant_xianyu(total_reward_xianyu)
                self._grant_sword_art_xp(60 + st["realm_stage"] * 35)
                self._sync_spirit_tier()
                after_stats = self._stats()
                st["hp"] = after_stats["max_hp"]
                st["resting"] = False
                guard_note = f"（得道友「{guardian_outcome['name']}」元神护道 +{guardian_bonus}%）" if guardian_outcome else ""
                if is_incarnate:
                    self._log(f"⚔️ 剑灵出世 · 人剑合一！肉身化作剑光融入灵剑，晋入【{nxt['name']}·一层】！{guard_note}")
                elif st["realm_stage"] == SCHOOL_UNLOCK_STAGE:
                    self._log(f"✨ 脱胎炼体，引气入剑！晋入【炼气境·一层】，开启「六大飞剑道统功法」择派，可任择一脉精修飞剑三式！{guard_note}")
                else:
                    grade_note = f"（升仙台评级 {trial_grade}，额外赏赐剑魂+{trial_bonus_spirit}、仙玉+{trial_bonus_xianyu}）" if trial_played and (trial_bonus_spirit > 0 or trial_bonus_xianyu > 0) else ""
                    self._log(f"⚡ 渡劫飞升！成功抗过「{nxt['trib_name']}」，晋入【{nxt['name']}·一层】！战力 +{after_stats['power'] - before_power}！{guard_note}{grade_note}")
                if prev_stage < 2 and st["realm_stage"] >= 2:
                    self._log("☁️ 【筑基境】已成！现已解锁「青云仙镇 · 山海大世界」，可经村口渡口或世界地图切换御剑飞升入驻！")
                extra["tribulation"] = {
                    "success": True,
                    "is_sword_incarnation": is_incarnate,
                    "unlock_talent_choice": unlock_school,
                    "trib_name": nxt["trib_name"],
                    "bolts": nxt["bolts"],
                    "from_realm": asc["major_name"],
                    "to_realm": nxt["name"],
                    "rate": rate,
                    "used_elixir": use_elixir,
                    "consumed_pill_eff": round(consumed_pill_eff, 2),
                    "extra_pill_bonus": extra_pill_bonus,
                    "guardian_name": guardian_outcome["name"] if guardian_outcome else "",
                    "guardian_bonus": guardian_bonus,
                    "guardian_reward": (
                        {"gold": guardian_outcome["reward_gold"], "xianyu": guardian_outcome["reward_xianyu"], "title": guardian_outcome["title"]}
                        if guardian_outcome else None
                    ),
                    "failure_reasons": [],
                    "power_before": before_power,
                    "power_after": after_stats["power"],
                    "bonus_atk": nxt["bonus_atk"],
                    "bonus_hp": nxt["bonus_hp"],
                    "reward_spirit": total_reward_spirit,
                    "reward_xianyu": total_reward_xianyu,
                    "desc": nxt["desc"],
                    "trial_played": trial_played,
                    "trial_survived": trial_survived,
                    "trial_grade": trial_grade,
                    "trial_score": trial_score,
                    "trial_bonus_rate": trial_bonus_rate,
                    "trial_bonus_spirit": trial_bonus_spirit,
                    "trial_bonus_xianyu": trial_bonus_xianyu,
                }
                issue = f"以身化剑成功！晋入【{nxt['name']}】！{guard_note}" if is_incarnate else f"渡劫成功！境界晋升【{nxt['name']}】！{guard_note}"
            else:
                qi_shattered = trial_played and not trial_survived
                pity_gain = 10 if qi_shattered else 15
                st["trib_pity"] = min(45, int(st.get("trib_pity", 0)) + pity_gain)
                consolation_spirit = 45 + int(nxt["stage"]) * 15
                fs["spirit"] += consolation_spirit
                self._sync_spirit_tier()
                reason_summary = "；".join(failure_reasons[:2])
                if qi_shattered:
                    self._log(f"⚡ 升仙台渡劫真元溃散，未能抗过「{nxt['trib_name']}」，天道保底 +10%！（原因：{reason_summary}）")
                    issue = f"升仙台渡劫真元溃散（{reason_summary}），天道保底 +10%（累计 +{st['trib_pity']}%）"
                else:
                    self._log(f"⚡ 渡「{nxt['trib_name']}」功亏一篑！修为无损，剑灵+{consolation_spirit}，心境磨砺下次成功率 +15%（累计 +{st['trib_pity']}%）。原因：{reason_summary}")
                    issue = f"天雷余威震散灵气（{reason_summary}），下次成率 +{st['trib_pity']}%"
                extra["tribulation"] = {
                    "success": False,
                    "trib_name": nxt["trib_name"],
                    "bolts": nxt["bolts"],
                    "from_realm": asc["major_name"],
                    "to_realm": nxt["name"],
                    "rate": rate,
                    "used_elixir": use_elixir,
                    "consumed_pill_eff": round(consumed_pill_eff, 2),
                    "extra_pill_bonus": extra_pill_bonus,
                    "guardian_name": guardian_outcome["name"] if guardian_outcome else "",
                    "guardian_bonus": guardian_bonus,
                    "guardian_reward": None,
                    "failure_reasons": failure_reasons,
                    "pity_bonus": st["trib_pity"],
                    "reward_spirit": consolation_spirit,
                    "trial_played": trial_played,
                    "trial_survived": trial_survived,
                    "trial_grade": trial_grade,
                    "trial_score": trial_score,
                    "trial_bonus_rate": trial_bonus_rate,
                    "trial_bonus_spirit": 0,
                    "trial_bonus_xianyu": 0,
                }
        elif act == "stage_task_claim":
            task = self._current_stage_task()
            if not task:
                raise ValueError("所有阶段大道任务皆已圆满！")
            if not task["ready"]:
                raise ValueError(f"尚未达成「{task['title']}」目标（当前 {task['progress_text']}）")
            rew = task["reward"]
            rew_gold = int(rew["gold"]) + int(rew.get("lingfu", 0)) * 18
            rew_xy = max(2, int(rew.get("lingfu", 0)) // 4)
            st["gold"] += rew_gold
            self._grant_xianyu(rew_xy)
            fs["spirit"] += int(rew["spirit"])
            st["task_idx"] = int(st.get("task_idx", 0)) + 1
            self._sync_spirit_tier()
            issue = f"大道赏赐！「{task['title']}」完成：灵金+{rew_gold} · 剑灵+{rew['spirit']} · 仙玉+{rew_xy}"
            self._log("🎁 " + issue)
        elif act == "loot_equip":
            pending = st.setdefault("pending_loot", [])
            if not pending:
                raise ValueError("当前没有待抉择的新法宝")
            item_id = str(body.get("item_id") or "")
            idx = next((i for i, x in enumerate(pending) if x.get("id") == item_id), 0)
            item = pending.pop(idx)
            slot = item.get("slot", "法宝")
            old = st["worn"].get(slot)
            st["worn"][slot] = item
            if old:
                ms = int(old.get("melt_spirit", 20))
                mg = int(old.get("melt_gold", 20))
                fs["spirit"] += ms
                st["gold"] += mg
                self._sync_spirit_tier()
                issue = f"已换上「{item['name']}」，旧宝融剑 +剑灵{ms}"
            else:
                issue = f"已佩戴「{item['name']}」！"
            self._log(issue)
        elif act == "loot_melt":
            pending = st.setdefault("pending_loot", [])
            if not pending:
                raise ValueError("当前没有待融剑的新法宝")
            item_id = str(body.get("item_id") or "")
            idx = next((i for i, x in enumerate(pending) if x.get("id") == item_id), 0)
            item = pending.pop(idx)
            ms = int(item.get("melt_spirit", 24))
            mg = int(item.get("melt_gold", 28))
            fs["spirit"] += ms
            st["gold"] += mg
            self._grant_exp(18 + int(item.get("aff_tier", 0)) * 22)
            sense_add = self._add_spirit_sense(14 + int(item.get("aff_tier", 0)) * 8)
            self._sync_spirit_tier()
            issue = f"融剑化灵！「{item['name']}」化为 剑灵+{ms} · 灵金+{mg}" + (f" · 灵识+{sense_add}" if sense_add else "")
            self._log(issue)
        elif act == "spirit_morph":
            form_id = str(body.get("form") or "")
            unlocked = fs.get("unlocked_forms") or ["embryo"]
            if form_id not in unlocked:
                spec = next((s for s in SPIRIT_TIERS if s["id"] == form_id), None)
                need = spec["need_spirit"] if spec else 999
                raise ValueError(f"尚未解锁此化形，需要剑灵修为达到 {need}")
            fs["spirit_form"] = form_id
            spec = next((s for s in SPIRIT_TIERS if s["id"] == form_id), None)
            issue = f"剑灵已化形为「{spec['name'] if spec else form_id}」！"
        elif act == "spirit_gift":
            gift_id = str(body.get("gift_id") or "")
            if gift_id not in SPIRIT_GIFTS:
                raise ValueError("未知的剑灵灵礼")
            gift = SPIRIT_GIFTS[gift_id]
            inv = st.setdefault("spirit_gifts_inv", {"lotus_dew": 2, "crimson_fruit": 1, "sword_tea": 1, "star_jade": 0})
            if int(inv.get(gift_id, 0)) > 0:
                inv[gift_id] = int(inv[gift_id]) - 1
                used_inv = True
            else:
                used_inv = False
                cost = int(gift["cost"])
                if int(st["gold"]) < cost:
                    raise ValueError(f"灵金不足，购买「{gift['name']}」需要 {cost} 灵金")
                st["gold"] -= cost
            aff_gain = int(gift["aff"])
            spirit_gain = int(gift["spirit"])
            st["spirit_affinity"] = int(st.get("spirit_affinity", 0)) + aff_gain
            fs["spirit"] = int(fs.get("spirit", 0)) + spirit_gain
            sense_gain = self._add_spirit_sense(int(gift["sense"])) if int(gift["sense"]) > 0 else 0
            self._sync_spirit_tier()
            extra["gift_result"] = {
                "gift_id": gift_id,
                "gift_name": gift["name"],
                "aff_gain": aff_gain,
                "spirit_gain": spirit_gain,
                "sense_gain": sense_gain,
                "used_inv": used_inv,
                "quote": gift["quote"],
            }
            src_txt = "消耗库存" if used_inv else "消耗灵金"
            issue = (
                f"赠予剑灵「{gift['name']}」（{src_txt}）！好感+{aff_gain} · 剑灵+{spirit_gain}"
                + (f" · 灵识+{sense_gain}" if sense_gain else "")
            )
            self._log("🎁 " + issue)
        elif act == "spirit_story_claim":
            chapter_id = str(body.get("chapter_id") or "")
            spec = next((s for s in SPIRIT_STORIES if s["id"] == chapter_id), None)
            if not spec:
                raise ValueError("未找到对应的剑灵轶事章节")
            aff = int(st.get("spirit_affinity", 0))
            if aff < int(spec["need_aff"]):
                raise ValueError(f"剑灵好感不足，解锁「{spec['title']}」需要 {spec['need_aff']} 好感（当前 {aff}）")
            claimed = st.setdefault("spirit_stories_claimed", [])
            if chapter_id in claimed:
                raise ValueError(f"「{spec['title']}」的章节赏赐已领取过")
            rew = spec["reward"]
            st["gold"] += int(rew.get("gold", 0))
            fs["spirit"] = int(fs.get("spirit", 0)) + int(rew.get("spirit", 0))
            if int(rew.get("xianyu", 0)) > 0:
                self._grant_xianyu(int(rew.get("xianyu", 0)))
            claimed.append(chapter_id)
            self._sync_spirit_tier()
            extra["story_reward"] = {
                "chapter_id": chapter_id,
                "title": spec["title"],
                "reward_text": spec["reward_text"],
            }
            issue = f"剑灵轶事「{spec['title']}」领奖成功：{spec['reward_text']}"
            self._log("📖 " + issue)
        elif act == "spirit_assist_cast":
            r_stage_q = int(st.get("realm_stage", 0))
            sub_l_q = max(1, int(st.get("sub_layer", 1)))
            if r_stage_q < 1 and sub_l_q < 6:
                raise ValueError("突破至【炼体六层】即可领悟剑气绝技 (Q)！")
            now = time.time()
            school = self._active_school()
            skill = school["skills"]["skill"]
            set_totals_q = self._active_set_bonuses()["totals"]
            cd_sec = max(2.0, round(float(skill.get("cd_sec", SPIRIT_SKILL_COOLDOWN)) - float(set_totals_q["skill_cd_red"]), 2))
            elapsed = now - float(st.get("last_spirit_skill_ts", 0.0))
            if elapsed < cd_sec:
                rem = max(0.1, round(cd_sec - elapsed, 1))
                raise ValueError(f"流派绝技「{skill['name']}」蓄灵中，请 {rem:.1f} 秒后再施展")
            form = str(fs.get("spirit_form") or "embryo")
            if form not in SPIRIT_ACTIVE_SKILLS:
                form = "embryo"
            stats = self._stats()
            _, aff_lv, _ = self._affinity_stats()
            armor_break_pct = float(skill.get("armor_break_pct", 0.0))
            boss_break_mult = (1.0 + armor_break_pct / 100.0) if (st.get("boss_battle") and armor_break_pct > 0) else 1.0
            set_skill_dmg_mult = 1.0 + float(set_totals_q["skill_dmg_pct"]) / 100.0
            dmg = max(1, int(stats["dc_max"] * float(skill["mult"]) * boss_break_mult * set_skill_dmg_mult * (1.0 + (aff_lv - 1) * 0.05)))
            st["last_spirit_skill_ts"] = now
            st["spirit_affinity"] = int(st.get("spirit_affinity", 0)) + 6

            heal_pct = float(skill.get("heal_pct", 0.0))
            shield_pct = float(skill.get("shield_pct", 0.0)) + float(set_totals_q["skill_shield_pct"])
            heal_amt, _ = self._heal_player_hp(stats, heal_pct=heal_pct, shield_pct=shield_pct)
            intent_bonus = 18 if school["id"] == "mage_dps" else 0
            if intent_bonus > 0:
                st["sword_intent_charge"] = min(100, int(st.get("sword_intent_charge", 0)) + intent_bonus)

            sk_freeze = float(skill.get("freeze_sec", 0.0))
            cleared_cfg = max(1, int(skill.get("cleared", 5)))
            note_parts = []
            if armor_break_pct > 0:
                note_parts.append(f"破甲+{int(armor_break_pct)}%")
            if heal_amt > 0:
                note_parts.append(f"回血+{heal_amt}")
            if shield_pct > 0:
                note_parts.append(f"护盾{int(shield_pct)}%")
            if sk_freeze > 0:
                note_parts.append(f"定身{sk_freeze:g}s")
            if intent_bonus > 0:
                note_parts.append(f"剑意+{intent_bonus}%")
            effect_note = " · ".join(note_parts) if note_parts else skill["tag"]

            actual_sp_dmg = dmg
            if st.get("boss_battle") or (isinstance(st.get("endless_active"), dict) and st["endless_active"].get("mode") == "tower"):
                res = self._deal_damage(dmg, is_ult=True)
                actual_sp_dmg = int(res.get("dmg", dmg))
                is_boss = True
                killed = bool(res.get("killed", False))
                if res.get("trial_outcome"):
                    extra["trial_outcome"] = res["trial_outcome"]
                if res.get("boss_outcome") and res["boss_outcome"].get("dropped_scroll"):
                    extra["dropped_scroll"] = res["boss_outcome"]["dropped_scroll"]
                if res.get("boss_outcome") and res["boss_outcome"].get("boss_chest"):
                    extra["boss_chest"] = res["boss_outcome"]["boss_chest"]
                cleared = 0
                tgt_word = "通天塔守卫" if res.get("is_tower") else "妖王"
                if res.get("timeout"):
                    issue = f"施展「{skill['name']}」，但时限已至，未能斩杀{tgt_word}（好感+6）"
                elif killed:
                    issue = f"施展「{skill['name']}」斩出 {actual_sp_dmg} 伤害，一剑诛灭{tgt_word}！（好感+6）"
                else:
                    issue = f"施展「{skill['name']}」重创{tgt_word} -{actual_sp_dmg} 气血！（{effect_note} · 好感+6）"
                self._log("✨ " + issue)
            else:
                is_boss = False
                area = AREAS.get(st["area"], AREAS["0:稻草人"])
                self._unlock_codex("codex_mobs", st["area"])
                # Real damage calculation against monster HP instead of fabricating free kills
                art_mult = float(stats.get("sword_art_mult", 1.0))
                skill_dmg = max(1, int(round(dmg * art_mult)))
                real_kills = max(1, min(3, int(skill_dmg // max(1, int(area["hp"])))))
                killed = True
                cleared = real_kills
                wave_no = int(st.get("wave_no", 1))
                elite_wave = (wave_no % 3 == 0)
                raw_sk_exp = _XX_ENG.consume_online_combat_exp(
                    st,
                    st["area"],
                    kills_count=cleared,
                    bonus_mult=(1.15 if elite_wave else 1.0),
                    now=now,
                )
                exp_gain = self._grant_exp(raw_sk_exp) if raw_sk_exp > 0 else 0
                gold_gain = max(1, int(round(area["gold"] * cleared * (1.15 if elite_wave else 1.0))))
                spirit_gain = int((6 + (3 if elite_wave else 0)) * cleared)
                st["kills"] += cleared
                st["gold"] += gold_gain
                fs["spirit"] += spirit_gain
                self._grant_sword_art_xp(8 + cleared * 3)
                if int(st.get("realm_stage", 0)) >= 1:
                    st["wield_seconds"] = float(st.get("wield_seconds", 0.0)) + 2.5
                self._add_spirit_sense(cleared * 3)
                st["wave_slain"] = int(st.get("wave_slain", 0)) + cleared
                if st["wave_slain"] >= 10:
                    st["wave_slain"] = st["wave_slain"] % 10
                    st["wave_no"] = wave_no + 1
                    wave_gold = max(1, int(round(area["gold"] * (1.2 if elite_wave else 0.8))))
                    wave_spirit = 20 if elite_wave else 12
                    st["gold"] += wave_gold
                    fs["spirit"] += wave_spirit
                    gold_gain += wave_gold
                    spirit_gain += wave_spirit
                    self._log(f"🌊 飞剑绝技清扫第 {wave_no} 波{'精英' if elite_wave else ''}妖潮！赏赐 灵金+{wave_gold} · 剑魂+{wave_spirit}")
                self._sync_spirit_tier()
                self._try_paced_idle_drop(elite=bool(area["elite"] or elite_wave), now=now)
                dmg = skill_dmg
                issue = (
                    f"施展「{skill['name']}」斩出 {dmg} 伤害！斩妖 {cleared} 只 · "
                    f"{effect_note} · 修为+{exp_gain} · 灵金+{gold_gain} · 剑魂+{spirit_gain}（好感+6）"
                )
                self._log("✨ " + issue)

            extra["spirit_skill_result"] = {
                "form": form,
                "school_id": school["id"],
                "vfx_style": school["vfx_style"],
                "tag": skill["tag"],
                "name": skill["name"],
                "dmg": actual_sp_dmg if is_boss else dmg,
                "is_boss": is_boss,
                "killed": killed,
                "freeze_sec": sk_freeze,
                "cleared": 0 if is_boss else cleared,
                "heal_amt": heal_amt,
                "shield_pct": shield_pct,
                "intent_bonus": intent_bonus,
                "effect_note": effect_note,
            }
        elif act == "sword_intro_ack":
            fs["unlocked"] = True
            issue = "引仙剑已滴血认主！"
        elif act == "sword_draw_complete":
            first_draw = not bool(st.get("sword_drawn", True))
            st["sword_drawn"] = True
            if first_draw:
                st["gold"] += 260
                self._grant_xianyu(5)
                fs["spirit"] += 30
                self._sync_spirit_tier()
                issue = "⚔️ 裂碑拔剑！神秘剑胚破石而出：灵金+260 · 仙玉+5 · 剑灵+30！"
                self._log(issue)
            else:
                issue = "重温剑冢拔剑，剑心澄明！"
        elif act == "adventure_trigger":
            cur_adv = st.get("active_adventure")
            if cur_adv:
                spec = next((a for a in ADVENTURE_POOL if a["id"] == cur_adv), None)
                if spec:
                    extra["adventure"] = spec
                    return self.snapshot(), f"奇遇卷轴已展开：「{spec['title']}」", extra
            charges = int(st.get("adventure_charges", 0))
            if charges <= 0:
                raise ValueError(f"当前奇遇令已用尽，每 1 小时自动凝聚 1 枚（最多可累积 {ADVENTURE_CHARGE_CAP} 枚）！")
            st["adventure_charges"] = charges - 1
            if charges >= ADVENTURE_CHARGE_CAP:
                st["adventure_next_at"] = time.time() + ADVENTURE_REGEN_SEC
            weights = [max(0.01, float(a.get("weight", 1.0))) for a in ADVENTURE_POOL]
            spec = random.choices(ADVENTURE_POOL, weights=weights, k=1)[0]
            st["active_adventure"] = spec["id"]
            extra["adventure"] = spec
            issue = f"📜 山海奇遇降临：「{spec['title']}」！"
        elif act == "adventure_choose":
            adv_id = str(body.get("adventure_id") or st.get("active_adventure") or "")
            choice_idx = int(body.get("choice", 0))
            spec = next((a for a in ADVENTURE_POOL if a["id"] == adv_id), None)
            if not spec or st.get("active_adventure") != adv_id:
                raise ValueError("该奇遇已结束，请重新寻访山海奇遇")
            choices = spec["choices"]
            ch = choices[max(0, min(len(choices) - 1, choice_idx))]
            eff = ch.get("effect") or {}

            cost_gold = int(eff.get("gold_cost", 0))
            if cost_gold > 0:
                if int(st["gold"]) < cost_gold:
                    raise ValueError(f"灵金不足，此项抉择需要 {cost_gold} 灵金")
                st["gold"] -= cost_gold

            parts = []
            r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
            if eff.get("gold"):
                g = int(eff["gold"] * (1.0 + r_stage * 0.8) + int(st["level"]) * 35)
                st["gold"] += g
                parts.append(f"灵金+{g}")
            if eff.get("exp_mult"):
                # sw220: anchor adventure EXP to ~35-55 min of current cultivation EXP/hr (eliminates 12h inversion!)
                med_hr, _ = _XX_ENG.calc_cult_exp_per_hr(st, mode="meditate")
                raw_adv_exp = max(12, int(round(med_hr * 0.55 * float(eff["exp_mult"]))))
                eg = self._grant_exp(raw_adv_exp)
                parts.append(f"修为+{eg}")
            if eff.get("spirit"):
                sp = int(eff["spirit"] * (1.0 + r_stage * 0.4))
                fs["spirit"] += sp
                parts.append(f"剑灵+{sp}")
            if eff.get("xianyu"):
                xy = int(eff["xianyu"])
                self._grant_xianyu(xy)
                parts.append(f"仙玉+{xy}")
            if eff.get("sense"):
                sa = self._add_spirit_sense(int(eff["sense"]))
                if sa > 0:
                    parts.append(f"灵识+{sa}")
                else:
                    fs["spirit"] += 45
                    parts.append("剑灵+45")
            if eff.get("wield_add"):
                st["wield_seconds"] = float(st.get("wield_seconds", 0.0)) + float(eff["wield_add"])
                parts.append(f"运剑+{int(eff['wield_add'])}s")
            if eff.get("free_forge"):
                # sw229: 稀世老铁匠奇遇统一注入当前铸阶 10% 灵韵进度，保持克制且稀有
                lv_cur = max(0, int(fs.get("forge_lv", 0)))
                need_cur = _XX_ENG._sword_temper_need(lv_cur)
                cnt_ff = max(1, int(eff["free_forge"]))
                add_tp = max(60, int(round(need_cur * 0.10 * cnt_ff)))
                cur_tp = max(0, int(fs.get("temper_exp", 0))) + add_tp
                leveled_ff = 0
                while cur_tp >= _XX_ENG._sword_temper_need(lv_cur):
                    cur_tp -= _XX_ENG._sword_temper_need(lv_cur)
                    lv_cur += 1
                    leveled_ff += 1
                fs["forge_lv"] = lv_cur
                fs["temper_exp"] = cur_tp
                if leveled_ff > 0:
                    parts.append(f"铸剑灵韵+{add_tp}（+10%进度 · 本命剑突破至+{lv_cur}！）")
                else:
                    parts.append(f"铸剑灵韵+{add_tp}（+10%进度 · {cur_tp}/{_XX_ENG._sword_temper_need(lv_cur)}）")
            if eff.get("loot_tier"):
                # sw228: 奇遇承诺赐予「法宝」时，真正生成一件同境界高品成品法宝入剑匣（不再误走怪物掉材 _spawn_loot 变矿石）
                r_gt = int(_gear_tier_for_stage(r_stage)["tier"])
                item = self._make_loot_item(elite=True, min_tier=int(eff["loot_tier"]), gear_tier_override=r_gt)
                st.setdefault("bag", []).append(item)
                self._record_ground_drop(
                    name=item["name"],
                    tier=int(item.get("aff_tier", 1)),
                    kind="gear",
                    slot=str(item.get("slot", "法宝")),
                    affix_summary=f"{item.get('gear_tier_code', '')}·{item.get('aff_tier_name', '')} · 评分{item.get('score', 0)}",
                )
                parts.append(f"获法宝「{item['aff_tier_name']}·{item['name']}」({item.get('slot', '法宝')} · 已入剑匣)")
            if eff.get("party_boost"):
                boosted = 0
                for a in st.get("party_allies") or []:
                    a["sub_layer"] = min(10, int(a.get("sub_layer", 1)) + 1)
                    boosted += 1
                if boosted:
                    parts.append(f"{boosted}位道友齐升小层")
                else:
                    st["gold"] += 180
                    parts.append("灵金+180")

            st["active_adventure"] = None
            st["adventures_done"] = int(st.get("adventures_done", 0)) + 1
            st["adventure_daily_done"] = int(st.get("adventure_daily_done", 0)) + 1
            self._unlock_codex("codex_adventures", adv_id)
            self._sync_spirit_tier()
            summary = " · ".join(parts) if parts else "心境微有所悟"
            issue = f"奇遇圆满！「{spec['title']}」收获：{summary}"
            self._log("📜 " + issue)
            extra["adventure_outcome"] = {
                "title": spec["title"],
                "choice_label": ch["label"],
                "summary": summary,
            }
        elif act == "sword_forge":
            r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
            cost = _calc_forge_cost(fs["forge_lv"])
            if st["gold"] < cost:
                raise ValueError(f"灵金不足，铸剑需要 {cost} 金币")
            grade = str(body.get("forge_grade") or "normal")
            if grade not in ("perfect", "great", "normal"):
                grade = "normal"
            st["gold"] -= cost
            fs["forge_lv"] += 1
            rew_map = _calc_forge_rewards(r_stage)
            sp_gain = int(rew_map[grade]["spirit"])
            # Cap gold refund strictly below forge cost (<=55%) so forging can never mint net positive gold
            gold_bonus = min(int(rew_map[grade]["lingfu"]) * 20, int(cost * 0.55))
            art_xp_gain = int(rew_map[grade].get("art_xp", 25))
            sense_base = 18 if grade == "perfect" else (12 if grade == "great" else 8)
            fs["spirit"] += sp_gain
            if gold_bonus > 0:
                st["gold"] += gold_bonus
            self._grant_sword_art_xp(art_xp_gain)
            if grade == "perfect":
                st["forge_crits"] = int(st.get("forge_crits", 0)) + 1
            sense_add = self._add_spirit_sense(sense_base)
            runes = fs.setdefault("runes", [])
            if len(runes) > 1 and fs["forge_lv"] >= 5:
                runes[1]["unlocked"] = True
                if runes[1].get("name") == "尚未蕴养":
                    runes[1]["name"] = "青霜剑脊"
                    runes[1]["desc"] = "暴击几率 +5%"
            if len(runes) > 2 and fs["forge_lv"] >= 10:
                runes[2]["unlocked"] = True
                if runes[2].get("name") == "尚未蕴养":
                    runes[2]["name"] = "灵犀剑心"
                    runes[2]["desc"] = "御剑攻速 +8%"
            self._sync_spirit_tier()
            _XX_ENG.ensure_xx_state(st)["guide8"]["counters"]["forged_once"] += 1
            extra["forge_result"] = {
                "grade": grade,
                "forge_lv": fs["forge_lv"],
                "spirit_gain": sp_gain,
                "gold_bonus": gold_bonus,
                "art_xp_gain": art_xp_gain,
                "sense_gain": sense_add,
            }
            if grade == "perfect":
                issue = f"🔥 神匠暴击！本命剑淬炼至 +{fs['forge_lv']}，剑魂 +{sp_gain} · 功法熟练 +{art_xp_gain} · 返灵金 +{gold_bonus}" + (f" · 剑识+{sense_add}" if sense_add else "")
            elif grade == "great":
                issue = f"✨ 良匠成锋！本命剑提升至 +{fs['forge_lv']}，剑魂 +{sp_gain} · 功法熟练 +{art_xp_gain} · 返灵金 +{gold_bonus}"
            else:
                issue = f"铸剑成功！本命剑提升至 +{fs['forge_lv']}，剑魂 +{sp_gain} · 功法熟练 +{art_xp_gain}" + (f"，剑识 +{sense_add}" if sense_add else "")
        elif act == "sword_commune":
            now_c = time.time()
            rem_cd = 30.0 - (now_c - float(st.get("last_commune_ts", 0.0)))
            if rem_cd > 0.0:
                raise ValueError(f"剑心正在温养回灵中，请 {max(1, int(math.ceil(rem_cd)))} 秒后再行共鸣")
            st["last_commune_ts"] = now_c
            fs["bond"] += 5
            fs["wisdom"] += 5
            fs["spirit"] += 24
            art_add = self._grant_sword_art_xp(22)
            sense_add = self._add_spirit_sense(10)
            self._sync_spirit_tier()
            issue = f"剑心通明！剑魂 +24 · 飞剑功法熟练 +{art_add}" + (f" · 剑识 +{sense_add}" if sense_add else "")
        elif act == "sword_feed":
            r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
            cost = _calc_feed_cost(r_stage, fs.get("tier", 1))
            sp_gain = _calc_feed_spirit(r_stage, fs.get("tier", 1))
            if st["gold"] < cost:
                raise ValueError(f"灵金不足，喂剑需要 {cost} 灵金")
            st["gold"] -= cost
            fs["spirit"] += sp_gain
            art_add = self._grant_sword_art_xp(18 + r_stage * 8)
            self._sync_spirit_tier()
            issue = f"灵金化灵融入剑身，剑魂 +{sp_gain} · 飞剑功法熟练 +{art_add}"
        elif act == "sword_refine":
            r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
            cost = _BC.calc_refine_cost(r_stage)
            if st["gold"] < cost:
                raise ValueError(f"灵金不足，洗炼剑韵需要 {cost} 灵金")
            st["gold"] -= cost
            rnames = [
                ("青莲剑气", "挥剑伤害 +10%"),
                ("赤霄焚天", "暴击几率 +6%"),
                ("太虚御剑", "御剑攻速 +9%"),
                ("鸿蒙聚灵", "斩妖修为 +10%"),
            ]
            runes = fs.setdefault("runes", [])
            rolled = []
            for r in runes:
                if r.get("unlocked"):
                    nm, desc = random.choice(rnames)
                    r["name"] = nm
                    r["desc"] = desc
                    rolled.append(nm)
            if not rolled and runes:
                nm, desc = random.choice(rnames)
                runes[0]["unlocked"] = True
                runes[0]["name"] = nm
                runes[0]["desc"] = desc
                rolled.append(nm)
            issue = f"剑韵洗炼成功：领悟「{' / '.join(rolled)}」"
        elif act == "sword_morph":
            m = str(body.get("morph") or "qing")
            if m in ("qing", "flame", "frost", "gold", "void"):
                fs["morph"] = m
                issue = "剑形幻化成功！"
        elif act == "sword_intent":
            it = str(body.get("intent") or "slay")
            if it in ("slay", "guard", "fortune", "dao"):
                fs["intent"] = it
                issue = "剑意流派已切换！"
        elif act == "sword_toggle_recycle":
            fs["recycle_to_sword"] = not fs.get("recycle_to_sword", False)
            issue = "已开启废装自动融剑" if fs["recycle_to_sword"] else "已关闭废装自动融剑（掉落法宝将直接收入剑匣）"
        elif act == "sword_customize":
            cs = self._ensure_custom_sword(fs)
            if "blade_style" in body and body["blade_style"] is not None:
                val = str(body["blade_style"]).strip()
                if val not in CUSTOM_SWORD_BLADE_IDS:
                    raise ValueError(f"无效的剑身形制：{val}")
                cs["blade_style"] = val
            if "guard_style" in body and body["guard_style"] is not None:
                val = str(body["guard_style"]).strip()
                if val not in CUSTOM_SWORD_GUARD_IDS:
                    raise ValueError(f"无效的剑格形制：{val}")
                cs["guard_style"] = val
            if "pommel_style" in body and body["pommel_style"] is not None:
                val = str(body["pommel_style"]).strip()
                if val not in CUSTOM_SWORD_POMMEL_IDS:
                    raise ValueError(f"无效的剑首形制：{val}")
                cs["pommel_style"] = val
            if "ink_finish" in body and body["ink_finish"] is not None:
                val = str(body["ink_finish"]).strip()
                if val not in CUSTOM_SWORD_FINISH_IDS:
                    raise ValueError(f"无效的墨色淬火：{val}")
                cs["ink_finish"] = val
            if "blade_len" in body and body["blade_len"] is not None:
                cs["blade_len"] = self._clamp_float(body["blade_len"], 0.78, 1.28, cs["blade_len"])
            if "blade_width" in body and body["blade_width"] is not None:
                cs["blade_width"] = self._clamp_float(body["blade_width"], 0.72, 1.35, cs["blade_width"])
            if "curve" in body and body["curve"] is not None:
                cs["curve"] = self._clamp_float(body["curve"], -0.35, 0.35, cs["curve"])
            name_updated = False
            if "custom_name" in body and body["custom_name"] is not None:
                clean_nm = self._sanitize_sword_name(body["custom_name"])
                cs["custom_name"] = clean_nm
                fs["name"] = clean_nm if clean_nm else "引仙剑"
                name_updated = True
            hit_done = False
            r_stage_cs = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
            temper_cap = _BC.max_temper_hits_for_stage(r_stage_cs)
            if bool(body.get("temper_hit")):
                cur_hits = int(cs.get("temper_hits", 0))
                if cur_hits >= temper_cap:
                    raise ValueError(f"当前境界千锤锻打已达上限（{cur_hits}/{temper_cap}），破境后可继续锻打")
                t_cost = _BC.calc_temper_cost(cur_hits, r_stage_cs)
                if int(st.get("gold", 0)) < t_cost:
                    raise ValueError(f"灵金不足，千锤锻打需要 {t_cost} 灵金")
                st["gold"] = int(st["gold"]) - t_cost
                cs["temper_hits"] = cur_hits + 1
                self._grant_sword_art_xp(10 + r_stage_cs * 4)
                hit_done = True
            temper_capped = min(temper_cap, int(cs["temper_hits"]))
            temper_atk = round(temper_capped * max(0.25, STAGE_ANCHORS[r_stage_cs]["base_atk"] * 0.008), 1)
            extra["custom_sword"] = dict(cs)
            if hit_done:
                issue = f"🔨 千锤百炼！本命剑已锻打 {cs['temper_hits']}/{temper_cap} 锤（锻锋 +{temper_atk} 攻）"
            elif name_updated and cs["custom_name"]:
                issue = f"✒️ 剑铭已镌！本命飞剑定名为「{fs['name']}」"
            else:
                issue = f"⚒️ 本命飞剑「{fs['name']}」形制已重塑！"
        elif act == "bag_equip_item":
            item_id = str(body.get("item_id") or "")
            bag = st.setdefault("bag", [])
            idx = next((i for i, x in enumerate(bag) if x.get("id") == item_id), None)
            if idx is None:
                raise ValueError("剑匣中未找到该法宝")
            item = bag.pop(idx)
            slot = str(item.get("slot") or "法宝")
            old = st["worn"].get(slot)
            st["worn"][slot] = item
            melted_old = False
            if old:
                if len(bag) < BAG_MAX:
                    bag.append(old)
                else:
                    fs["spirit"] += int(old.get("melt_spirit", 20))
                    st["gold"] += int(old.get("melt_gold", 20))
                    melted_old = True
            self._sync_spirit_tier()
            st["guide_bag_done"] = True
            score_val = int(item.get("score", 0))
            issue = (
                f"已佩戴「{item['name']}」(评分 {score_val})"
                + ("，剑匣已满旧装已融剑" if melted_old else "")
            )
            self._log(issue)
        elif act == "bag_melt_item":
            item_id = str(body.get("item_id") or "")
            bag = st.setdefault("bag", [])
            idx = next((i for i, x in enumerate(bag) if x.get("id") == item_id), None)
            if idx is None:
                raise ValueError("剑匣中未找到该法宝")
            item = bag.pop(idx)
            ms = int(item.get("melt_spirit", 24))
            mg = int(item.get("melt_gold", 25))
            fs["spirit"] += ms
            st["gold"] += mg
            sense_add = self._add_spirit_sense(8)
            self._sync_spirit_tier()
            issue = (
                f"🔥 已融炼「{item['name']}」：剑灵+{ms} · 灵金+{mg}"
                + (f" · 灵识+{sense_add}" if sense_add else "")
            )
            self._log(issue)
        elif act == "bag_equip_recommended":
            st["guide_bag_done"] = True
            eq_cnt, eq_delta, eq_sp, eq_gd = self._do_equip_recommended()
            extra["equip_result"] = {
                "count": eq_cnt,
                "total_delta": eq_delta,
                "spirit": eq_sp,
                "gold": eq_gd,
            }
            if eq_cnt > 0:
                issue = f"✨ 已一键换上 {eq_cnt} 件推荐新装（总战力评分 +{eq_delta:,}），换下装备已安全放回剑匣！"
                self._log(issue)
            else:
                issue = "当前已穿戴最优法宝，无需更换"
        elif act == "bag_melt_inferior":
            st["guide_bag_done"] = True
            melt_cnt, m_sp, m_gd, m_sense = self._do_melt_inferior()
            extra["melt_result"] = {
                "count": melt_cnt,
                "spirit": m_sp,
                "gold": m_gd,
                "sense": m_sense,
            }
            if melt_cnt > 0:
                issue = (
                    f"🔥 已融炼 {melt_cnt} 件旧装：剑灵+{m_sp} · 灵金+{m_gd}"
                    + (f" · 灵识+{m_sense}" if m_sense else "")
                )
                self._log(issue)
            else:
                issue = "剑匣中暂无可融炼的旧装（已自动保护所有推荐新装）"
        elif act == "auto_equip_best":
            st["guide_bag_done"] = True
            eq_cnt, eq_delta, eq_sp, eq_gd = self._do_equip_recommended()
            melt_cnt, m_sp, m_gd, m_sense = self._do_melt_inferior()
            if eq_cnt > 0 and melt_cnt > 0:
                issue = (
                    f"✨ 已一键换上 {eq_cnt} 件推荐新装（评分 +{eq_delta:,}），"
                    f"并融炼 {melt_cnt} 件旧装（剑灵+{eq_sp + m_sp} · 灵金+{eq_gd + m_gd}）！"
                )
                self._log(issue)
            elif eq_cnt > 0:
                issue = f"✨ 已一键换上 {eq_cnt} 件推荐新装（总战力评分 +{eq_delta:,}），换下装备已安全放回剑匣！"
                self._log(issue)
            elif melt_cnt > 0:
                issue = (
                    f"🔥 已融炼 {melt_cnt} 件旧装：剑灵+{m_sp} · 灵金+{m_gd}"
                    + (f" · 灵识+{m_sense}" if m_sense else "")
                )
                self._log(issue)
            else:
                issue = "当前已穿戴最优法宝，剑匣无冗余旧装！"
        elif act == "bag_sort":
            def _bag_sort_key(x: dict) -> tuple[int, int, int]:
                cur = st["worn"].get(x.get("slot", ""))
                cur_score = int(cur.get("score", 0)) if cur else 0
                is_up = 1 if int(x.get("score", 0)) > cur_score else 0
                return (-is_up, -int(x.get("aff_tier", 0)), -int(x.get("score", 0)))
            st["bag"].sort(key=_bag_sort_key)
            st["guide_bag_done"] = True
            issue = "剑匣已整理完毕"
        elif act == "bag_reclaim_junk":
            jv = self._ensure_junk_vault(st)
            cnt = int(jv["count"])
            gold_gain = int(jv["gold_value"])
            spirit_gain = int(jv["spirit_value"])
            if cnt > 0:
                st["gold"] += gold_gain
                fs["spirit"] = int(fs.get("spirit", 0)) + spirit_gain
                sense_gain = self._add_spirit_sense(min(120, cnt * 4))
                jv["count"] = 0
                jv["gold_value"] = 0
                jv["spirit_value"] = 0
                jv["by_tier"] = {}
                self._sync_spirit_tier()
                extra["reclaim_result"] = {
                    "count": cnt,
                    "gold": gold_gain,
                    "spirit": spirit_gain,
                    "sense": sense_gain,
                }
                issue = (
                    f"🔥 已一键熔炼 {cnt} 件废品法器：灵金+{gold_gain:,} · 剑灵+{spirit_gain:,}"
                    + (f" · 灵识+{sense_gain}" if sense_gain else "")
                )
                self._log(issue)
            else:
                extra["reclaim_result"] = {"count": 0, "gold": 0, "spirit": 0, "sense": 0}
                issue = "废品库当前为空，暂无可熔炼的废品法器"
        elif act == "bag_toggle_auto_sort":
            jv = self._ensure_junk_vault(st)
            if "auto_sort" in body:
                jv["auto_sort"] = bool(body["auto_sort"])
            elif "enabled" in body:
                jv["auto_sort"] = bool(body["enabled"])
            else:
                jv["auto_sort"] = not bool(jv.get("auto_sort", True))
            issue = (
                "已开启废品法器自动归类（劣于当前装备将自动收入废品库）"
                if jv["auto_sort"]
                else "已关闭废品法器自动归类（掉落将直接收入剑匣）"
            )
        elif act == "world_move":
            now = time.time()
            def _safe_coord(v: object, limit: float = 240.0) -> float:
                try:
                    f = float(v)
                    if not math.isfinite(f):
                        return 0.0
                    return round(max(-limit, min(limit, f)), 2)
                except (TypeError, ValueError):
                    return 0.0
            x = _safe_coord(body.get("x", 0.0), 240.0)
            z = _safe_coord(body.get("z", 0.0), 240.0)
            facing = _safe_coord(body.get("facing", 0.0), 6.29)
            slashing = bool(body.get("slashing", False))
            r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
            c_spec = self._class_spec()
            is_yujian = bool(r_stage >= 5 and st.get("combat_form_pref", "auto") != "mortal")
            p_role, p_role_label, p_skill = self._live_peer_role(c_spec)
            _, my_learned, _ = self._ensure_formations(st)
            xx_w = _XX_ENG.ensure_xx_state(st)
            wd = xx_w.get("wardrobe") or {}
            w_skin = str(wd.get("equipped") or "bamboo")
            w_dyes_raw = (wd.get("dyes") or {}).get(w_skin)
            w_dyes = list(w_dyes_raw)[:5] if isinstance(w_dyes_raw, list) else [0, 0, 0, 0, 0]
            w_map = str(body.get("world_map") or st.get("world_map") or ("fishing_village" if r_stage <= 1 else "qingyun_world"))
            if w_map in ("fishing_village", "qingyun_world"):
                st["world_map"] = w_map
            with _LIVE_PEERS_LOCK:
                prev_peer = _LIVE_PEERS.get(self.account_id) or {}
                _LIVE_PEERS[self.account_id] = {
                    "id": self.account_id,
                    "name": str(st.get("name") or self.account_id),
                    "realm": self._realm_display_name(),
                    "realm_stage": r_stage,
                    "sword_shape": c_spec["sword_shape"] if c_spec else "lotus",
                    "is_yujian": is_yujian,
                    "wardrobe_skin": w_skin,
                    "wardrobe_dyes": w_dyes,
                    "world_map": w_map,
                    "x": x,
                    "z": z,
                    "facing": facing,
                    "slashing": slashing,
                    "color": c_spec["color"] if c_spec else "#2b6b5c",
                    "role": p_role,
                    "role_label": p_role_label,
                    "skill_name": p_skill,
                    "learned_formations": list(my_learned),
                    "say_text": str(prev_peer.get("say_text") or ""),
                    "say_at": float(prev_peer.get("say_at", 0.0)),
                    "updated_at": now,
                }
            peers = self._build_peers(now)
            my_sect_id = str((st.get("sect") or {}).get("sect_id") or "")
            my_pname = str(st.get("name") or self.account_id)[:12]
            with _WORLD_CHAT_LOCK:
                _JH_BOTS.tick_jianghu_chat(_WORLD_CHAT_LOG, now)
                chat_recent = self._filter_world_chat_unlocked(my_sect_id, my_pname)
            online_cnt = sum(1 for p in peers if p.get("is_live")) + 1 + _JH_BOTS.active_bot_count(now)
            return {"ok": True, "peers": peers, "world_chat": chat_recent, "online_count": online_cnt}, "", {"peers": peers, "world_chat": chat_recent, "online_count": online_cnt}
        elif act == "world_say":
            now = time.time()
            channel = str(body.get("channel") or "nearby").strip().lower()
            if channel not in ("nearby", "world", "sect", "whisper"):
                channel = "nearby"
            emote = str(body.get("emote") or "").strip().lower()
            raw_txt = str(body.get("text") or "").strip()
            if emote and emote in _WORLD_EMOTE_MAP:
                say_text = _WORLD_EMOTE_MAP[emote]
            else:
                say_text = " ".join(raw_txt.split())[:48]
            if not say_text:
                raise ValueError("请输入传音内容")
            p_name = str(st.get("name") or self.account_id)[:12]
            p_realm = self._realm_display_name()
            my_sect_id = str((st.get("sect") or {}).get("sect_id") or "")
            target_name = str(body.get("target_name") or "").strip()[:12]
            target_id = str(body.get("target_id") or "").strip()[:32]

            if channel == "sect" and not my_sect_id:
                raise ValueError("尚未拜入仙宗，请先前往【宗门】加入仙宗后再传音")
            if channel == "whisper":
                if not target_name:
                    raise ValueError("请先选择或指定私聊对象")
                if not target_id:
                    # Try matching online live peer first, then Jianghu roster
                    with _LIVE_PEERS_LOCK:
                        for pid, rec in _LIVE_PEERS.items():
                            if str(rec.get("name") or "") == target_name:
                                target_id = str(pid)
                                break
                    if not target_id:
                        t_bot = _JH_BOTS.find_bot_by_name(target_name)
                        if t_bot:
                            target_id = str(t_bot["id"])

            msg_entry = {
                "id": f"wc_{int(now * 1000)}_{secrets.token_hex(2)}",
                "sender_id": self.account_id,
                "name": p_name,
                "realm": p_realm,
                "text": say_text,
                "channel": channel,
                "sect_id": my_sect_id if channel == "sect" else "",
                "target_id": target_id if channel == "whisper" else "",
                "target_name": target_name if channel == "whisper" else "",
                "emote": emote,
                "ts": round(now, 2),
            }
            with _WORLD_CHAT_LOCK:
                _JH_BOTS.tick_jianghu_chat(_WORLD_CHAT_LOG, now)
                _WORLD_CHAT_LOG.append(msg_entry)
                if len(_WORLD_CHAT_LOG) > 80:
                    del _WORLD_CHAT_LOG[:-80]
                chat_recent = self._filter_world_chat_unlocked(my_sect_id, p_name)
            _JH_BOTS.schedule_player_reply(
                p_name,
                say_text,
                emote=emote,
                now=now,
                channel=channel,
                player_id=self.account_id,
                sect_id=my_sect_id,
                target_name=target_name,
            )
            if channel in ("nearby", "world"):
                with _LIVE_PEERS_LOCK:
                    rec = _LIVE_PEERS.get(self.account_id)
                    if rec is not None:
                        rec["say_text"] = say_text
                        rec["say_at"] = now
                        rec["updated_at"] = now
                    else:
                        r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
                        c_spec = self._class_spec()
                        p_role, p_role_label, p_skill = self._live_peer_role(c_spec)
                        _LIVE_PEERS[self.account_id] = {
                            "id": self.account_id,
                            "name": p_name,
                            "realm": p_realm,
                            "realm_stage": r_stage,
                            "sword_shape": c_spec["sword_shape"] if c_spec else "lotus",
                            "is_yujian": bool(r_stage >= 5 and st.get("combat_form_pref", "auto") != "mortal"),
                            "x": 0.0,
                            "z": 0.0,
                            "facing": 0.0,
                            "slashing": False,
                            "color": c_spec["color"] if c_spec else "#2b6b5c",
                            "role": p_role,
                            "role_label": p_role_label,
                            "skill_name": p_skill,
                            "learned_formations": ["liangyi", "sancai"],
                            "say_text": say_text,
                            "say_at": now,
                            "updated_at": now,
                        }
            peers = self._build_peers(now)
            extra["world_chat"] = chat_recent
            extra["say_msg"] = msg_entry
            extra["peers"] = peers
            issue = f"传音：{say_text}"
        elif act == "mark_intro_seen":
            seen = bool(body.get("seen", True))
            st["intro_story_seen"] = seen
            force_save = True
            extra["intro_story"] = {
                "seen": seen,
                "title": INTRO_STORY_TITLE,
            }
            issue = "已阅问道序章，踏入青云剑途" if seen else "已重置问道序章状态"
        elif act == "guide_dismiss":
            dismissed = bool(body.get("dismissed", True))
            st["guide_dismissed"] = dismissed
            issue = "已收起问道指引，可随时重新展开" if dismissed else "已重新开启问道指引"
        elif act == "guide_visit":
            target = str(body.get("target") or body.get("step_id") or "").strip()
            if target in ("bag", "g1_bag", "g2_bag"):
                st["guide_bag_done"] = True
                issue = "已查阅行囊法器词条"
            elif target in ("dongfu", "g3_dongfu", "g4_dongfu"):
                st["guide_dongfu_done"] = True
                issue = "已踏入洞府查看灵阵"
        elif act == "guide_claim_step":
            step_id = str(body.get("step_id") or "").strip()
            g_info = self._guide_info()
            step = next((s for s in g_info["steps"] if s["id"] == step_id), None)
            if not step:
                raise ValueError("未找到对应的问道指引步骤")
            if not step["done"]:
                raise ValueError(f"尚未完成「{step['title']}」，完成后方可领取赏赐")
            if step["claimed"]:
                raise ValueError(f"「{step['title']}」赏赐已领取过")
            claimed_list = st.setdefault("guide_claimed", [])
            if not isinstance(claimed_list, list):
                claimed_list = []
                st["guide_claimed"] = claimed_list
            claimed_list.append(step_id)
            rew_gold = int(step["reward_gold"])
            st["gold"] += rew_gold
            extra["guide_claim"] = {
                "step_id": step_id,
                "title": step["title"],
                "reward_gold": rew_gold,
            }
            issue = f"🎁 领取问道指引「{step['title']}」赏赐：灵金+{rew_gold}！"
            self._log(issue)
        elif act == "squad_set_mode":
            sq = self._ensure_squad_idle(st)
            if "mode" in body and body.get("mode") is not None:
                mode_val = str(body.get("mode") or "").strip().lower()
                if mode_val not in ("solo", "squad"):
                    raise ValueError("无效的历练模式，仅支持 solo 或 squad")
                sq["mode"] = mode_val
            req_area = str(body.get("area") or "").strip()
            if req_area:
                if req_area not in AREAS:
                    raise ValueError("未找到对应的山海历练区")
                area_spec = AREAS[req_area]
                req_stage = int(area_spec.get("req_stage", 0))
                cur_stage = max(0, int(st.get("realm_stage", 0)))
                if cur_stage < req_stage:
                    raise ValueError(
                        f"境界不足，前往「{area_spec['map']}·{area_spec['name']}」需先突破至【{REALMS[req_stage]['name']}】"
                    )
                sq["target_area"] = req_area
                st["area"] = req_area
                st["mob_hp"] = area_spec["hp"]
                self._unlock_codex("codex_mobs", req_area)
            raw_rc = body.get("room_code")
            if raw_rc is not None:
                clean_rc = re.sub(r"[^\w\u4e00-\u9fff\-]", "", str(raw_rc).strip())[:12]
                if clean_rc:
                    sq["room_code"] = clean_rc
            if sq["mode"] == "solo":
                self._sync_squad_room(force_remove=True)
            else:
                self._sync_squad_room(force_remove=False)
            sq_info = self._squad_idle_info()
            extra["squad_idle"] = sq_info
            if sq_info["mode"] == "squad":
                cnt = sq_info["member_count"]
                exp_p = sq_info["synergy_exp_pct"]
                issue = (
                    f"已切入组队猎妖 · 房号 #{sq_info['room_code']}（{cnt}/5 同道 · 修为+{exp_p}%）"
                    if cnt >= 2
                    else f"已切入组队猎妖 · 房号 #{sq_info['room_code']}（1/5，可加入下方江湖剑队或分享口令邀同道共刷）"
                )
            else:
                issue = "已切回单刷猎妖模式"
        elif act == "squad_create_room":
            sq = self._ensure_squad_idle(st)
            raw_rc = str(body.get("room_code") or "").strip()
            clean_rc = re.sub(r"[^\w\u4e00-\u9fff\-]", "", raw_rc)[:12]
            if not clean_rc:
                clean_rc = f"青云-{secrets.token_hex(2).upper()}"
            sq["room_code"] = clean_rc
            sq["mode"] = "squad"
            self._sync_squad_room(force_remove=False)
            sq_info = self._squad_idle_info()
            extra["squad_idle"] = sq_info
            issue = f"已创建新剑队 #{sq_info['room_code']}（1/5，无系统助战，可复制口令邀同道加入）"
        elif act == "squad_join_room":
            sq = self._ensure_squad_idle(st)
            raw_rc = str(body.get("room_code") or "").strip().lstrip("#")
            clean_rc = re.sub(r"[^\w\u4e00-\u9fff\-]", "", raw_rc)[:12]
            if len(clean_rc) < 2:
                raise ValueError("请输入有效的剑队口令（至少 2 个字符）")
            now_ts = time.time()
            aid = str(self.account_id)
            with _SQUAD_ROOMS_LOCK:
                self._prune_squad_rooms_unlocked(now_ts)
                room = _SQUAD_ROOMS.get(clean_rc)
                if room and aid not in (room.get("members") or {}) and len(room.get("members") or {}) >= SQUAD_MAX_MEMBERS:
                    raise ValueError(f"剑队 #{clean_rc} 已满编（5/5 真实道友）")
                room_area = str(room.get("target_area") or "") if room else ""
            sq["room_code"] = clean_rc
            sq["mode"] = "squad"
            if room_area and room_area in AREAS:
                req_st = int(AREAS[room_area].get("req_stage", 0))
                if int(st.get("realm_stage", 0)) >= req_st:
                    sq["target_area"] = room_area
            self._sync_squad_room(force_remove=False)
            sq_info = self._squad_idle_info()
            extra["squad_idle"] = sq_info
            _JH_BOTS.schedule_squad_welcome(
                sq_info["room_code"],
                str(st.get("name") or self.account_id),
                sq_info["synergy_exp_pct"],
                now=now_ts,
            )
            issue = f"🤝 已加入剑队 #{sq_info['room_code']}（{sq_info['member_count']}/5 同道 · 组队修为+{sq_info['synergy_exp_pct']}%）！"
            self._log(issue)
        elif act == "squad_leave_room":
            sq = self._ensure_squad_idle(st)
            old_rc = sq["room_code"]
            sq["mode"] = "solo"
            sq["room_code"] = self._default_room_code()
            self._sync_squad_room(force_remove=True)
            sq_info = self._squad_idle_info()
            extra["squad_idle"] = sq_info
            issue = f"已离开剑队 #{old_rc}，切回单刷猎妖"
        elif act == "squad_rally":
            sq = self._ensure_squad_idle(st)
            mode_val = str(body.get("mode") or "squad").strip().lower()
            if mode_val not in ("solo", "squad"):
                raise ValueError("无效的历练模式，仅支持 solo 或 squad")
            sq["mode"] = mode_val
            sq["rallied_once"] = True
            req_area = str(body.get("area") or "").strip()
            target_area = req_area or str(sq.get("target_area") or st.get("area") or "0:稻草人")
            if target_area in AREAS:
                area_spec = AREAS[target_area]
                req_stage = int(area_spec.get("req_stage", 0))
                cur_stage = max(0, int(st.get("realm_stage", 0)))
                if cur_stage >= req_stage:
                    st["area"] = target_area
                    st["mob_hp"] = area_spec["hp"]
                    sq["target_area"] = target_area
                    self._unlock_codex("codex_mobs", target_area)
                elif req_area:
                    raise ValueError(
                        f"境界不足，前往「{area_spec['map']}·{area_spec['name']}」需先突破至【{REALMS[req_stage]['name']}】"
                    )
            elif req_area:
                raise ValueError("未找到对应的山海历练区")
            st["boss_battle"] = None
            st["endless_active"] = None
            st["meditating"] = False
            st["hunting"] = True
            _xx_sr = _XX_ENG.ensure_xx_state(st)["schedule"]
            _xx_sr["mode"] = "hunt"
            _xx_sr["target_id"] = st["area"]
            _xx_sr["label"] = _XX_ENG._schedule_label("hunt", st["area"])
            st["last_tick"] = time.time()
            self._sync_squad_room(force_remove=(mode_val != "squad"))
            sq_info = self._squad_idle_info()
            extra["squad_idle"] = sq_info
            extra["rallied"] = True
            area_now = AREAS.get(st["area"], AREAS["0:稻草人"])
            if mode_val == "squad":
                cnt = sq_info["member_count"]
                exp_p = sq_info["synergy_exp_pct"]
                if cnt >= 2:
                    issue = f"⚔️ 剑队集结出征（{cnt}/5 真实同道）！前往「{area_now['map']}·{area_now['name']}」挂机（组队修为+{exp_p}%）"
                else:
                    issue = f"⚔️ 已建队前往「{area_now['map']}·{area_now['name']}」（当前 1/5，无系统助战，邀同道凭口令 #{sq_info['room_code']} 入队即可激活组队修为）"
            else:
                issue = f"⚔️ 御剑出城！前往「{area_now['map']}·{area_now['name']}」开启单刷猎妖"
            self._log(issue)
        elif act == "mir_idle_config":
            if "auto_equip" in body:
                st["auto_equip"] = str(body["auto_equip"])
                issue = f"自动穿戴已{'开启' if st['auto_equip'] != 'off' else '关闭'}"
        elif act == "select_class_spec":
            if int(st.get("realm_stage", 0)) < SCHOOL_UNLOCK_STAGE and not st.get("class_spec"):
                raise ValueError("晋入「炼气境」引气入剑后，方可择定剑道流派！")
            spec_id = str(body.get("spec_id") or "")
            spec = CLASS_SPECS.get(spec_id)
            if not spec:
                raise ValueError("未知的剑道流派专精")
            st["class_spec"] = spec_id
            st["pending_talent_choice"] = False
            self._unlock_codex("codex_swords", spec_id)
            issue = f"已择定剑道流派「{spec['school_name']}」：{spec['school_tag']}！"
            self._log("⚔️ " + issue)
        elif act == "party_recruit":
            ally_id = str(body.get("ally_id") or "")
            roster_spec = next((r for r in ALLY_ROSTER if r["id"] == ally_id), None)
            if not roster_spec:
                raise ValueError("未找到该道友")
            allies = st.setdefault("party_allies", [])
            if any(a["id"] == ally_id for a in allies):
                raise ValueError(f"「{roster_spec['name']}」已在你的剑阵小队中")
            if len(allies) >= 4:
                raise ValueError("剑阵小队最多容纳 5 人（主角 + 4 位道友），请先调整阵容")
            allies.append({
                "id": roster_spec["id"],
                "name": roster_spec["name"],
                "spec_id": roster_spec["spec_id"],
                "realm_stage": int(st.get("realm_stage", 0)),
                "sub_layer": max(1, int(st.get("sub_layer", 1))),
                "joined_at": time.time(),
            })
            self._unlock_codex("codex_swords", roster_spec["spec_id"])
            sp = CLASS_SPECS[roster_spec["spec_id"]]
            issue = f"「{roster_spec['name']}」({sp['archetype_name']}·{sp['role']}) 加入 5 人剑阵小队！"
            self._log("🤝 " + issue)
        elif act == "party_dismiss":
            ally_id = str(body.get("ally_id") or "")
            allies = st.setdefault("party_allies", [])
            before = len(allies)
            st["party_allies"] = [a for a in allies if a.get("id") != ally_id]
            if len(st["party_allies"]) < before:
                issue = "已请该道友暂离剑阵小队"
        elif act == "party_quick_trinity":
            # 一键补齐最多 5 人战法牧三才剑阵（优先补坦克+法控+治疗+输出）
            allies = st.setdefault("party_allies", [])
            existing = {a["id"] for a in allies}
            priority = ["ally_tank", "ally_mctrl", "ally_pheal", "ally_mdps", "ally_pdps", "ally_wdps"]
            added = []
            for aid in priority:
                if len(allies) >= 4:
                    break
                if aid in existing:
                    continue
                r = next((x for x in ALLY_ROSTER if x["id"] == aid), None)
                if r:
                    allies.append({
                        "id": r["id"],
                        "name": r["name"],
                        "spec_id": r["spec_id"],
                        "realm_stage": int(st.get("realm_stage", 0)),
                        "sub_layer": max(1, int(st.get("sub_layer", 1))),
                        "joined_at": time.time(),
                    })
                    self._unlock_codex("codex_swords", r["spec_id"])
                    added.append(r["name"])
            if added:
                issue = f"五人三才剑阵已就位！新入队：{'、'.join(added)}"
                self._log("🤝 " + issue)
            else:
                issue = "当前已是满编 5 人剑阵小队！"
        elif act == "claim_idle_combat":
            # sw184: retire duplicate legacy offline combat claim — unified under xx_engine offline settlement!
            now = time.time()
            st["last_offline_claim_ts"] = now
            syn = self._party_synergy()
            extra["offline_report"] = {
                "elapsed_sec": 0,
                "minutes": 0,
                "party_count": syn["count"],
                "trinity": syn["trinity"],
                "offline_bonus_pct": 0,
                "max_offline_bonus_pct": MAX_OFFLINE_BONUS_PCT,
                "exp": 0,
                "gold": 0,
                "spirit": 0,
                "sense": 0,
                "allies": [],
                "merged": True,
            }
            issue = "离线历练已统一合并至【洞府离线结算】，不再重复结算。"
        elif act == "endless_trial_start":
            _rs = int(st.get("realm_stage", 0))
            _sl = int(st.get("sub_layer", 1))
            if _rs < 2 or (_rs == 2 and _sl < 3):
                raise ValueError("境界不足，镇魔通天塔需达到【筑基三层】方可开启！")
            now = time.time()
            self._check_boss_timeout()
            bb_cur = st.get("boss_battle")
            if bb_cur:
                raise ValueError(f"当前正处于剑冢第 {bb_cur['layer']} 重「{bb_cur['name']}」独立战线中，请先击败或撤出妖王后再登通天塔！")
            tw = _TW.ensure_tower_state(st, now)
            max_f = int(tw.get("max_floor", 0))
            req_f = int(body.get("floor") or (max_f + 1))
            req_f = max(1, min(_TW.TOWER_MAX_FLOOR, req_f))
            if req_f > max_f + 1:
                raise ValueError(f"尚未解锁第 {req_f} 层，请先通关第 {max_f + 1} 层！")
            if st.get("endless_active"):
                if now >= float(st["endless_active"].get("expires_at", 0.0)):
                    self._finish_endless_trial(reason="timeout")
                else:
                    issue = f"正在攻坚通天塔第 {st['endless_active'].get('floor', req_f)} 层，已切回实战战场！"
            if not st.get("endless_active"):
                tb = _TW.create_tower_battle(req_f, now)
                st["endless_active"] = tb
                st["meditating"] = False
                st["hunting"] = True
                st["resting"] = False
                st["last_tick"] = now
                aff_txt = " · 机制：" + "、".join(_TW.AFFIX_DEFS[a]["short"] for a in tb["affixes"] if a in _TW.AFFIX_DEFS) if tb["affixes"] else ""
                issue = f"🗼 踏入镇魔通天塔第 {req_f} 层！迎战【{tb['type_label']}】「{tb['name']}」{aff_txt}"
                self._log(issue)
        elif act == "endless_trial_finish":
            if st.get("endless_active"):
                reason_arg = "timeout" if time.time() >= float(st["endless_active"].get("expires_at", 0.0)) else "retreat"
                outcome = self._finish_endless_trial(reason=reason_arg)
                extra["trial_outcome"] = outcome
                issue = f"🗼 已撤出通天塔第 {outcome['floor']} 层（{outcome['reason_label']}）"
            else:
                outcome = st.get("last_trial_outcome")
                extra["trial_outcome"] = outcome
                issue = "当前无进行中的通天塔攻坚"
        elif act == "tower_sweep":
            _rs = int(st.get("realm_stage", 0))
            _sl = int(st.get("sub_layer", 1))
            if _rs < 2 or (_rs == 2 and _sl < 3):
                raise ValueError("境界不足，镇魔通天塔需达到【筑基三层】方可开启！")
            report = _TW.execute_tower_sweep(self)
            extra["sweep_report"] = report
            item_tail = (" · " + "、".join(report["items"])) if report["items"] else ""
            issue = f"🧹 一键扫荡通天塔 1F~{report['to_floor']}F 完成！灵金+{report['gold']:,} · 丹髓+{report['dan_sui']} · 剑灵+{report['spirit']}{item_tail}（余令 {report['tokens_left']}/{report['tokens_max']}）"
            self._log(issue)
        elif act == "codex_claim_milestone":
            milestone_id = str(body.get("milestone_id") or "")
            spec = next((m for m in CODEX_MILESTONES if m["id"] == milestone_id), None)
            if not spec:
                raise ValueError("未找到对应的山海图鉴里程碑")
            codex_now = self._codex_info()
            unlocked_cnt = int(codex_now["unlocked_count"])
            if unlocked_cnt < int(spec["need"]):
                raise ValueError(f"图鉴收录不足，需要收录 {spec['need']} 条（当前 {unlocked_cnt}）")
            claimed = st.setdefault("codex_milestones_claimed", [])
            if milestone_id in claimed:
                raise ValueError("该山海图鉴里程碑赏赐已领取过")
            rew = spec["reward"]
            st["gold"] += int(rew.get("gold", 0))
            fs["spirit"] = int(fs.get("spirit", 0)) + int(rew.get("spirit", 0))
            if int(rew.get("xianyu", 0)) > 0:
                self._grant_xianyu(int(rew.get("xianyu", 0)))
            claimed.append(milestone_id)
            self._sync_spirit_tier()
            extra["codex_reward"] = {
                "milestone_id": milestone_id,
                "reward_text": spec["reward_text"],
            }
            issue = f"山海图鉴里程碑（{spec['need']}条）领奖成功：{spec['reward_text']}"
            self._log("📚 " + issue)
        elif act == "reincarnate_new":
            # 重修轮回 / 重开新号：清空进度，从碎剑谷初遇墨石 + 凡胎一层「人+剑胚」重新体验完整序幕与十境修仙路
            old_name = st.get("name") or f"剑修{random.randint(1000, 9999)}"
            self.state = self._default_state()
            self.state["name"] = old_name
            self.state["intro_story_seen"] = False
            self.state["sword_drawn"] = False
            self.state["events"] = ["重入碎剑谷！断骨墨石微裂，古剑胚初鸣，从凡胎一层再启问道之路！"]
            self._save(force=True)
            return self.snapshot(), "已重开新局，重返碎剑谷初遇墨石之境！", extra
        elif act == "rename_hero":
            raw_name = str(body.get("name") or "").strip()
            clean_name = re.sub(r"\s+", " ", raw_name).strip()[:12]
            if not clean_name:
                raise ValueError("道号不可为空，请输入 1~12 个字符")
            old_name = st.get("name") or "剑修"
            st["name"] = clean_name
            self._log(f"✒️ 道号更易：「{old_name}」更名为「{clean_name}」。")
            self._save(force=True)
            return self.snapshot(), f"道号已更名为「{clean_name}」", extra
        elif act.startswith("dongfu_"):
            now = time.time()
            df = self._tick_dongfu(st, now=now)
            unlocked_slots = self._dongfu_unlocked_slots(st, df)

            if act == "dongfu_harvest_all":
                pending = df["pending"]
                h_gain = int(pending["herbs"])
                g_gain = int(pending["gold"])
                e_gain_raw = int(pending["exp"])
                s_gain = int(pending["spirit"])
                pending["herbs"] = max(0.0, float(pending["herbs"]) - h_gain)
                pending["gold"] = max(0.0, float(pending["gold"]) - g_gain)
                pending["exp"] = max(0.0, float(pending["exp"]) - e_gain_raw)
                pending["spirit"] = max(0.0, float(pending["spirit"]) - s_gain)

                pills_harvested: dict[str, int] = {}
                total_pills_harvested = 0
                for pid in DONGFU_PILL_MAP:
                    cnt = int(pending["pills"].get(pid, 0))
                    if cnt > 0:
                        df["pills"][pid] = int(df["pills"].get(pid, 0)) + cnt
                        pending["pills"][pid] = 0
                        pills_harvested[pid] = cnt
                        total_pills_harvested += cnt

                # sw184: legacy offline double-dip removed (all offline EXP/gold unified under xx_engine)
                offline_included = False
                st["last_offline_claim_ts"] = now

                df["herbs"] = int(df.get("herbs", 0)) + h_gain
                st["gold"] += g_gain
                e_gain = self._grant_exp(e_gain_raw) if e_gain_raw > 0 else 0
                fs["spirit"] = int(fs.get("spirit", 0)) + s_gain
                self._sync_spirit_tier()

                extra["dongfu_harvest"] = {
                    "herbs": h_gain,
                    "gold": g_gain,
                    "exp": e_gain,
                    "spirit": s_gain,
                    "pills": pills_harvested,
                    "pills_total": total_pills_harvested,
                    "offline_included": offline_included,
                }
                st["guide_dongfu_done"] = True
                if h_gain or g_gain or e_gain or s_gain or total_pills_harvested:
                    parts = []
                    if h_gain:
                        parts.append(f"灵草+{h_gain}")
                    if g_gain:
                        parts.append(f"灵金+{g_gain}")
                    if e_gain:
                        parts.append(f"修为+{e_gain}")
                    if s_gain:
                        parts.append(f"剑灵+{s_gain}")
                    if total_pills_harvested:
                        parts.append(f"丹药+{total_pills_harvested}")
                    issue = f"剑灵分魂归位，总收{'、'.join(parts)}"
                    self._log("⛰️ " + issue)
                else:
                    issue = "洞府灵脉方才收讫，剑灵分魂正在继续吐纳蕴养，稍后再收！"

            elif act == "dongfu_split_soul":
                souls = df["souls"]
                if len(souls) >= DONGFU_MAX_SOULS:
                    raise ValueError("剑灵分魂已达四魂圆满之境（对应洞府四大支柱）")
                cost_sp, cost_gd = self._dongfu_split_cost(len(souls))
                if int(fs.get("spirit", 0)) < cost_sp:
                    raise ValueError(f"剑魂不足，凝聚新分魂需要 {cost_sp} 剑魂")
                if int(st.get("gold", 0)) < cost_gd:
                    raise ValueError(f"灵金不足，凝聚新分魂需要 {cost_gd} 灵金")
                fs["spirit"] -= cost_sp
                st["gold"] -= cost_gd
                idx = len(souls)
                default_role = ("herbs", "alchemy", "craft", "scripture")[min(3, idx)]
                new_soul = {
                    "id": f"soul_{idx + 1}",
                    "name": DONGFU_SOUL_NAMES[min(idx, len(DONGFU_SOUL_NAMES) - 1)],
                    "role": default_role,
                    "level": 1,
                    "efficiency": 1.0,
                }
                souls.append(new_soul)
                self._ensure_dongfu(st)
                issue = f"本命剑分化灵光！「{new_soul['name']}」出世，已派驻【{DONGFU_SOUL_ROLES[default_role]}】队列（速度 +15%）！"
                self._log("⛰️ " + issue)

            elif act == "dongfu_assign_soul":
                soul_id = str(body.get("soul_id") or "")
                raw_role = str(body.get("role") or "")
                role = DONGFU_SOUL_ROLE_CANON.get(raw_role, "")
                if not role:
                    raise ValueError("无效的分魂委派去处，支持：仙田(herbs)、炼丹(alchemy)、工坊(craft)、藏经(scripture)")
                soul = next((s for s in df["souls"] if s.get("id") == soul_id), None)
                if not soul:
                    raise ValueError("未找到对应的剑灵分魂")
                soul["role"] = role
                st["guide_dongfu_done"] = True
                issue = f"已委派「{soul['name']}」入驻洞府【{DONGFU_SOUL_ROLES[role]}】持续队列（该队列速度 +15%）！"

            elif act == "dongfu_deploy_array":
                try:
                    slot = int(body.get("slot", -1))
                except (TypeError, ValueError):
                    slot = -1
                if slot < 0 or slot >= unlocked_slots:
                    raise ValueError("该阵眼尚未开启或槽位无效")
                array_id = str(body.get("array_id") or "")
                spec = DONGFU_ARRAY_MAP.get(array_id)
                if not spec:
                    raise ValueError("未知的洞府阵法")
                cost_gd = int(spec["build_gold"])
                cost_sp = int(spec["build_spirit"])
                if int(st.get("gold", 0)) < cost_gd:
                    raise ValueError(f"灵金不足，布设「{spec['name']}」需要 {cost_gd} 灵金")
                if int(fs.get("spirit", 0)) < cost_sp:
                    raise ValueError(f"剑灵修为不足，布设「{spec['name']}」需要 {cost_sp} 剑灵")
                old = df["arrays"][slot]
                if old and old.get("array_id") in DONGFU_ARRAY_MAP:
                    old_spec = DONGFU_ARRAY_MAP[old["array_id"]]
                    st["gold"] += int(old_spec["build_gold"]) // 2
                    fs["spirit"] += int(old_spec["build_spirit"]) // 2
                st["gold"] -= cost_gd
                fs["spirit"] -= cost_sp
                df["arrays"][slot] = {"array_id": array_id, "level": 1}
                st["guide_dongfu_done"] = True
                issue = f"已在阵眼 #{slot + 1} 布设「{spec['name']}」Lv.1！"
                self._log("⛰️ " + issue)

            elif act == "dongfu_upgrade_array":
                try:
                    slot = int(body.get("slot", -1))
                except (TypeError, ValueError):
                    slot = -1
                if slot < 0 or slot >= unlocked_slots or not df["arrays"][slot]:
                    raise ValueError("该阵眼尚未布设阵法")
                entry = df["arrays"][slot]
                aid = entry["array_id"]
                lv = int(entry.get("level", 1))
                if lv >= DONGFU_MAX_ARRAY_LV:
                    raise ValueError("该阵法已达圆满巅峰")
                spec = DONGFU_ARRAY_MAP[aid]
                ug, us = self._dongfu_array_upgrade_cost(aid, lv)
                if int(st.get("gold", 0)) < ug:
                    raise ValueError(f"灵金不足，升阶「{spec['name']}」需要 {ug} 灵金")
                if int(fs.get("spirit", 0)) < us:
                    raise ValueError(f"剑灵修为不足，升阶「{spec['name']}」需要 {us} 剑灵")
                st["gold"] -= ug
                fs["spirit"] -= us
                entry["level"] = lv + 1
                issue = f"「{spec['name']}」已升至 Lv.{entry['level']}！"
                self._log("⛰️ " + issue)

            elif act == "dongfu_remove_array":
                try:
                    slot = int(body.get("slot", -1))
                except (TypeError, ValueError):
                    slot = -1
                if slot < 0 or slot >= len(df["arrays"]) or not df["arrays"][slot]:
                    raise ValueError("该阵眼当前为空")
                old = df["arrays"][slot]
                spec = DONGFU_ARRAY_MAP.get(old.get("array_id", ""), DONGFU_ARRAY_CATALOG[0])
                ref_g = int(spec["build_gold"]) // 2
                ref_s = int(spec["build_spirit"]) // 2
                st["gold"] += ref_g
                fs["spirit"] += ref_s
                df["arrays"][slot] = None
                issue = f"已撤除阵眼 #{slot + 1} 的「{spec['name']}」，返还灵金+{ref_g} · 剑灵+{ref_s}"

            elif act == "dongfu_upgrade_farm":
                farm = df["farm"]
                lv = int(farm["level"])
                if lv >= DONGFU_MAX_FARM_LV:
                    raise ValueError("仙田已扩建至最高灵阶")
                ug, uh = self._dongfu_farm_upgrade_cost(lv)
                if int(st.get("gold", 0)) < ug:
                    raise ValueError(f"灵金不足，扩建仙田需要 {ug} 灵金")
                if int(df.get("herbs", 0)) < uh:
                    raise ValueError(f"灵草不足，扩建仙田需要 {uh} 灵草")
                st["gold"] -= ug
                df["herbs"] -= uh
                farm["level"] = lv + 1
                plot_grid = farm["plot_grid"]
                for p in plot_grid:
                    if not p.get("unlocked"):
                        p["unlocked"] = True
                        p["crop_id"] = "qingling"
                        p["planted_at"] = now
                        break
                farm["plots"] = sum(1 for p in plot_grid if p.get("unlocked"))
                self._ensure_dongfu(st)
                issue = f"仙田已升至 Lv.{farm['level']}，灵畦扩至 {farm['plots']} 块！"
                self._log("⛰️ " + issue)

            elif act == "dongfu_plot_unlock":
                try:
                    plot_idx = int(body.get("plot_idx", -1))
                except (TypeError, ValueError):
                    plot_idx = -1
                if plot_idx < 0 or plot_idx >= DONGFU_MAX_PLOTS:
                    raise ValueError("灵畦编号无效")
                farm = df["farm"]
                plot_grid = farm["plot_grid"]
                plot = plot_grid[plot_idx]
                if plot.get("unlocked"):
                    raise ValueError(f"第 {plot_idx + 1} 号灵畦已开垦")
                cost_gd = int(DONGFU_PLOT_UNLOCK_COSTS[plot_idx])
                if int(st.get("gold", 0)) < cost_gd:
                    raise ValueError(f"灵金不足，开垦第 {plot_idx + 1} 号灵畦需要 {cost_gd} 灵金")
                st["gold"] -= cost_gd
                plot["unlocked"] = True
                plot["crop_id"] = "qingling"
                plot["planted_at"] = now
                farm["plots"] = sum(1 for p in plot_grid if p.get("unlocked"))
                st["guide_dongfu_done"] = True
                extra["plot_idx"] = plot_idx
                extra["cost_gold"] = cost_gd
                issue = f"灵脉贯通！已开垦第 {plot_idx + 1} 号灵畦并种下「青灵草」（消耗 {cost_gd} 灵金）"
                self._log("🌱 " + issue)

            elif act == "dongfu_plot_plant":
                try:
                    plot_idx = int(body.get("plot_idx", -1))
                except (TypeError, ValueError):
                    plot_idx = -1
                if plot_idx < 0 or plot_idx >= DONGFU_MAX_PLOTS:
                    raise ValueError("灵畦编号无效")
                farm = df["farm"]
                plot_grid = farm["plot_grid"]
                plot = plot_grid[plot_idx]
                if not plot.get("unlocked"):
                    raise ValueError(f"第 {plot_idx + 1} 号灵畦尚未开垦，请先消耗灵金开垦")
                crop_id = str(body.get("crop_id") or "").strip()
                spec = DONGFU_HERB_MAP.get(crop_id)
                if not spec:
                    raise ValueError("未知的灵草品种")
                if int(farm["level"]) < int(spec["req_farm_lv"]):
                    raise ValueError(f"仙田需达到 Lv.{spec['req_farm_lv']} 方可栽种「{spec['name']}」")
                plot["crop_id"] = crop_id
                plot["planted_at"] = now
                st["guide_dongfu_done"] = True
                extra["plot_idx"] = plot_idx
                extra["crop_id"] = crop_id
                extra["crop_name"] = spec["name"]
                issue = f"第 {plot_idx + 1} 号灵畦已改种「{spec['name']}」（{spec['bonus_tag']}）"
                self._log("🌱 " + issue)

            elif act == "dongfu_plot_harvest":
                try:
                    plot_idx = int(body.get("plot_idx", -1))
                except (TypeError, ValueError):
                    plot_idx = -1
                farm = df["farm"]
                farm_lv = int(farm["level"])
                plot_grid = farm["plot_grid"]
                bonuses = self._dongfu_bonuses(df, st)
                plot_states, _ = self._dongfu_eval_plots(df, bonuses, now)
                r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
                herb_lv_scale = 1.0 + 0.18 * (farm_lv - 1)

                target_indices: list[int] = []
                include_pending = False
                if plot_idx == -1:
                    target_indices = [p["idx"] for p in plot_states if p["unlocked"] and p["ready"]]
                    include_pending = True
                else:
                    if plot_idx < 0 or plot_idx >= DONGFU_MAX_PLOTS:
                        raise ValueError("灵畦编号无效")
                    p_info = plot_states[plot_idx]
                    if not p_info["unlocked"]:
                        raise ValueError(f"第 {plot_idx + 1} 号灵畦尚未开垦")
                    if not p_info["ready"]:
                        raise ValueError(
                            f"第 {plot_idx + 1} 号「{p_info['crop_name']}」尚在生长（{p_info['progress_pct']}% · 约 {p_info['remain_sec']} 秒后成熟）"
                        )
                    target_indices = [plot_idx]

                harvested_plots: list[int] = []
                herbs_gained = 0
                gold_bonus = 0
                exp_bonus_raw = 0
                spirit_bonus = 0

                for idx in target_indices:
                    p_raw = plot_grid[idx]
                    cid = str(p_raw.get("crop_id") or "qingling")
                    spec = DONGFU_HERB_MAP.get(cid, DONGFU_HERB_CATALOG[0])
                    h_plot = max(1, int(round(8.0 * float(spec["yield_mult"]) * herb_lv_scale)))
                    if cid == "jianlan":
                        h_plot += max(2, int(round(3.0 * herb_lv_scale)))
                    elif cid == "zhusha":
                        gold_bonus += int(round((85 + r_stage * 45) * herb_lv_scale))
                    elif cid == "lingzhi":
                        exp_bonus_raw += int(round((110 + r_stage * 90) * herb_lv_scale))
                    elif cid == "binglian":
                        spirit_bonus += int(round((22 + r_stage * 10) * herb_lv_scale))
                    elif cid == "hongmeng":
                        gold_bonus += int(round((110 + r_stage * 55) * herb_lv_scale))
                        exp_bonus_raw += int(round((140 + r_stage * 110) * herb_lv_scale))
                        spirit_bonus += int(round((28 + r_stage * 14) * herb_lv_scale))
                    herbs_gained += h_plot
                    harvested_plots.append(idx)
                    p_raw["planted_at"] = now

                pending_herbs_taken = 0
                if include_pending:
                    pending_herbs_taken = int(df["pending"].get("herbs", 0.0))
                    if pending_herbs_taken > 0:
                        df["pending"]["herbs"] = max(0.0, float(df["pending"]["herbs"]) - pending_herbs_taken)
                        herbs_gained += pending_herbs_taken

                if herbs_gained > 0:
                    df["herbs"] = int(df.get("herbs", 0)) + herbs_gained
                if gold_bonus > 0:
                    st["gold"] += gold_bonus
                exp_bonus = self._grant_exp(exp_bonus_raw) if exp_bonus_raw > 0 else 0
                if spirit_bonus > 0:
                    fs["spirit"] = int(fs.get("spirit", 0)) + spirit_bonus
                    self._sync_spirit_tier()

                st["guide_dongfu_done"] = True
                bonus_parts: list[str] = []
                if gold_bonus > 0:
                    bonus_parts.append(f"灵金+{gold_bonus}")
                if exp_bonus > 0:
                    bonus_parts.append(f"修为+{exp_bonus}")
                if spirit_bonus > 0:
                    bonus_parts.append(f"剑灵+{spirit_bonus}")
                bonus_text = " · ".join(bonus_parts)

                extra["harvested_plots"] = harvested_plots
                extra["herbs_gained"] = herbs_gained
                extra["bonus_text"] = bonus_text
                extra["bonus"] = {"gold": gold_bonus, "exp": exp_bonus, "spirit": spirit_bonus}

                if harvested_plots or herbs_gained > 0:
                    tail = f"（附得 {bonus_text}）" if bonus_text else ""
                    if len(harvested_plots) == 1 and plot_idx >= 0:
                        cname = DONGFU_HERB_MAP[plot_grid[plot_idx]["crop_id"]]["name"]
                        issue = f"采收第 {plot_idx + 1} 号灵畦「{cname}」：灵草+{herbs_gained}{tail}"
                    elif harvested_plots:
                        issue = f"共采收 {len(harvested_plots)} 块成熟灵畦：灵草+{herbs_gained}{tail}"
                    else:
                        issue = f"归拢仙田灵草+{herbs_gained}"
                    self._log("🌿 " + issue)
                else:
                    issue = "九宫灵畦尚在吐纳生长中，稍候片刻即可采收！"

            elif act == "dongfu_set_recipe":
                pill_id = str(body.get("pill_id") or "")
                if pill_id not in DONGFU_PILL_MAP:
                    raise ValueError("未知的丹药配方")
                df["alchemy"]["active_recipe"] = pill_id
                issue = f"丹炉自动炼制配方已切换为「{DONGFU_PILL_MAP[pill_id]['name']}」"

            elif act == "dongfu_brew_pill":
                pill_id = str(body.get("pill_id") or df["alchemy"].get("active_recipe") or "peiyuan")
                spec = DONGFU_PILL_MAP.get(pill_id)
                if not spec:
                    raise ValueError("未知的丹药配方")
                hc = int(spec["herb_cost"])
                gc = int(spec["gold_cost"])
                if int(df.get("herbs", 0)) < hc:
                    raise ValueError(f"灵草不足，炼制「{spec['name']}」需要 {hc} 灵草")
                if int(st.get("gold", 0)) < gc:
                    raise ValueError(f"灵金不足，炼制「{spec['name']}」需要 {gc} 灵金")
                df["herbs"] -= hc
                st["gold"] -= gc
                df["pills"][pill_id] = int(df["pills"].get(pill_id, 0)) + 1
                extra["brew_result"] = {"pill_id": pill_id, "name": spec["name"], "count": df["pills"][pill_id]}
                issue = f"丹火凝成！剑灵即刻炼出「{spec['name']}」×1！"
                self._log("⛰️ " + issue)

            elif act == "dongfu_use_pill":
                pill_id = str(body.get("pill_id") or "")
                spec = DONGFU_PILL_MAP.get(pill_id)
                if not spec:
                    raise ValueError("未知的丹药类型")
                if int(df["pills"].get(pill_id, 0)) < 1:
                    raise ValueError(f"当前暂无「{spec['name']}」，请先炼制或总收成丹")
                df["pills"][pill_id] -= 1
                r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
                if pill_id == "peiyuan":
                    exp_raw = max(160, int(self._max_exp() * 0.08))
                    exp_gain = self._grant_exp(exp_raw)
                    df["perm_atk"] = int(df.get("perm_atk", 0)) + 12
                    df["perm_hp"] = int(df.get("perm_hp", 0)) + 90
                    extra["pill_result"] = {"pill_id": pill_id, "exp": exp_gain, "perm_atk": 12, "perm_hp": 90}
                    issue = f"服下「培元丹」！修为+{exp_gain}，永久攻击+12 · 气血+90！"
                elif pill_id == "juling":
                    sp_gain = 80 + r_stage * 40
                    gd_gain = 220 + r_stage * 140
                    fs["spirit"] = int(fs.get("spirit", 0)) + sp_gain
                    st["gold"] += gd_gain
                    self._sync_spirit_tier()
                    extra["pill_result"] = {"pill_id": pill_id, "spirit": sp_gain, "gold": gd_gain}
                    issue = f"服下「聚灵丹」！剑灵+{sp_gain} · 灵金+{gd_gain}！"
                else:
                    st["dongfu_jindan_buff"] = True
                    df["jindan_buff"] = True
                    sp_gain = 35
                    fs["spirit"] = int(fs.get("spirit", 0)) + sp_gain
                    self._sync_spirit_tier()
                    extra["pill_result"] = {"pill_id": pill_id, "jindan_buff": True, "spirit": sp_gain}
                    issue = f"服下「护体金丹」！金光护体，下次渡劫成功率直达 100%（剑灵+{sp_gain}）！"
                self._log("💊 " + issue)

            elif act == "dongfu_upgrade_alchemy":
                alchemy = df["alchemy"]
                lv = int(alchemy["level"])
                if lv >= DONGFU_MAX_ALCH_LV:
                    raise ValueError("三昧丹炉已达最高灵阶")
                ug, uh = self._dongfu_alchemy_upgrade_cost(lv)
                if int(st.get("gold", 0)) < ug:
                    raise ValueError(f"灵金不足，升级丹炉需要 {ug} 灵金")
                if int(df.get("herbs", 0)) < uh:
                    raise ValueError(f"灵草不足，升级丹炉需要 {uh} 灵草")
                st["gold"] -= ug
                df["herbs"] -= uh
                alchemy["level"] = lv + 1
                self._ensure_dongfu(st)
                issue = f"三昧丹炉已升至 Lv.{alchemy['level']}，剑灵成丹效率提升！"
                self._log("⛰️ " + issue)

            elif act == "dongfu_scout":
                exp_d = df["exploration"]
                elapsed_sc = now - float(exp_d.get("last_scout_at", 0.0))
                if elapsed_sc < DONGFU_SCOUT_COOLDOWN:
                    rem = max(1, int(round(DONGFU_SCOUT_COOLDOWN - elapsed_sc)))
                    raise ValueError(f"剑灵分魂尚在归途，请 {rem} 秒后再遣探秘")
                wings = exp_d["wings"]
                candidates = [w for w in wings if int(w.get("progress_pct", 0)) < 99] or wings
                wing = candidates[int(exp_d.get("total_scouts", 0)) % len(candidates)]
                step = random.choice([1, 2])
                wing["progress_pct"] = min(99, int(wing.get("progress_pct", 0)) + step)
                if wing["progress_pct"] >= 30:
                    wing["status"] = "探索中"
                elif wing["progress_pct"] >= 10:
                    wing["status"] = "迷雾封锁"
                else:
                    wing["status"] = "待寻踪迹"

                r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
                h_gain = random.randint(6, 12)
                s_gain = random.randint(14, 24) + r_stage * 6
                g_gain = random.randint(70, 130) + r_stage * 45
                df["herbs"] = int(df.get("herbs", 0)) + h_gain
                fs["spirit"] = int(fs.get("spirit", 0)) + s_gain
                st["gold"] += g_gain
                self._sync_spirit_tier()
                exp_d["last_scout_at"] = now
                exp_d["total_scouts"] = int(exp_d.get("total_scouts", 0)) + 1
                extra["scout_result"] = {
                    "wing_id": wing["id"],
                    "wing_name": wing["name"],
                    "progress_pct": wing["progress_pct"],
                    "herbs": h_gain,
                    "spirit": s_gain,
                    "gold": g_gain,
                }
                issue = f"剑灵潜入「{wing['name']}」探秘（进度 {wing['progress_pct']}%），寻得灵草+{h_gain} · 剑灵+{s_gain} · 灵金+{g_gain}！"
                self._log("🧭 " + issue)
            else:
                raise ValueError(f"未知的洞府操作：{act}")
        elif act == "pill_strategy_set":
            bag, strat, _ = self._ensure_combat_pills(st)
            if "auto_hp_enabled" in body and body["auto_hp_enabled"] is not None:
                strat["auto_hp_enabled"] = bool(body["auto_hp_enabled"])
            if "hp_threshold_pct" in body and body["hp_threshold_pct"] is not None:
                try:
                    v = int(body["hp_threshold_pct"])
                except (TypeError, ValueError):
                    raise ValueError("气血吃药阈值无效")
                strat["hp_threshold_pct"] = max(15, min(85, v))
            if "hp_pill_id" in body and body["hp_pill_id"] is not None:
                hp_pid = str(body["hp_pill_id"]).strip()
                if hp_pid not in COMBAT_PILL_MAP or COMBAT_PILL_MAP[hp_pid]["type"] != "hp":
                    raise ValueError(f"无效的回血丹药：{hp_pid}")
                strat["hp_pill_id"] = hp_pid
            if "auto_mp_enabled" in body and body["auto_mp_enabled"] is not None:
                strat["auto_mp_enabled"] = bool(body["auto_mp_enabled"])
            if "mp_threshold_pct" in body and body["mp_threshold_pct"] is not None:
                try:
                    v = int(body["mp_threshold_pct"])
                except (TypeError, ValueError):
                    raise ValueError("灵力吃药阈值无效")
                strat["mp_threshold_pct"] = max(10, min(80, v))
            if "mp_pill_id" in body and body["mp_pill_id"] is not None:
                mp_pid = str(body["mp_pill_id"]).strip()
                if mp_pid not in COMBAT_PILL_MAP or COMBAT_PILL_MAP[mp_pid]["type"] != "mp":
                    raise ValueError(f"无效的回灵丹药：{mp_pid}")
                strat["mp_pill_id"] = mp_pid
            for flag_k in ("auto_buff_atk", "auto_buff_def", "auto_buff_exp"):
                if flag_k in body and body[flag_k] is not None:
                    strat[flag_k] = bool(body[flag_k])
            self._tick_combat_pills()
            extra["pill_strategy"] = dict(strat)
            issue = f"挂机吃药策略已更新（血<{strat['hp_threshold_pct']}%用{COMBAT_PILL_MAP[strat['hp_pill_id']]['name']}）"
        elif act == "pill_consume":
            pill_id = str(body.get("pill_id") or "").strip()
            spec = COMBAT_PILL_MAP.get(pill_id)
            if not spec:
                raise ValueError(f"未知的战斗丹药：{pill_id}")
            bag, _, active = self._ensure_combat_pills(st)
            if int(bag.get(pill_id, 0)) < 1:
                raise ValueError(f"丹囊中「{spec['name']}」不足，请前往洞府炼丹队列补充")
            bag[pill_id] = int(bag[pill_id]) - 1
            now = time.time()
            if spec["type"] == "hp":
                stats_now = self._stats()
                heal_amount, _ = self._heal_player_hp(stats_now, heal_pct=int(spec["restore_pct"]))
                if st.get("resting") and int(st.get("hp", 0)) >= int(stats_now["max_hp"] * 0.50):
                    st["resting"] = False
                extra["pill_effect"] = {
                    "pill_id": pill_id,
                    "name": spec["name"],
                    "type": "hp",
                    "restore_pct": int(spec["restore_pct"]),
                    "heal_amount": heal_amount,
                    "hp_now": int(st.get("hp", stats_now["max_hp"])),
                    "remaining": int(bag[pill_id]),
                }
                issue = f"服下「{spec['name']}」，气血真实回复 +{heal_amount:,}（{spec['restore_pct']}%）！"
            elif spec["type"] == "mp":
                mp_pct = int(spec["restore_pct"])
                st["sword_intent_charge"] = min(100, int(st.get("sword_intent_charge", 0)) + mp_pct)
                spirit_restore = max(1, mp_pct)
                extra["pill_effect"] = {
                    "pill_id": pill_id,
                    "name": spec["name"],
                    "type": "mp",
                    "restore_pct": mp_pct,
                    "mp_restore_pct": mp_pct,
                    "spirit_restore": spirit_restore,
                    "intent_now": int(st["sword_intent_charge"]),
                    "remaining": int(bag[pill_id]),
                }
                issue = f"服下「{spec['name']}」，剑意充能即刻回复 +{mp_pct}%！"
            elif spec["type"] == "cultivation":
                today_s = time.strftime("%Y-%m-%d")
                dq = st.setdefault("daily_break_pills", {"day": today_s, "used": 0})
                if dq.get("day") != today_s:
                    dq["day"] = today_s
                    dq["used"] = 0
                if int(dq.get("used", 0)) >= 10:
                    bag[pill_id] = int(bag[pill_id]) + 1
                    raise ValueError("今日丹毒已满（每日限服 10 枚聚气晋阶丹），请明日再服！")
                dq["used"] = int(dq.get("used", 0)) + 1
                r_st_p = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
                pill_exp_raw = max(25, int(round(STAGE_ANCHORS[r_st_p]["exp_per_hr"] * 0.25)))
                exp_g = self._grant_exp(pill_exp_raw)
                extra["pill_effect"] = {
                    "pill_id": pill_id,
                    "name": spec["name"],
                    "type": "cultivation",
                    "exp_gain": exp_g,
                    "daily_used": dq["used"],
                    "daily_limit": 10,
                    "remaining": int(bag[pill_id]),
                }
                issue = f"服下「{spec['name']}」，丹力化作纯正修为 +{exp_g:,}（今日 {dq['used']}/10）！"
            elif spec["type"] == "tribulation":
                st["dongfu_jindan_buff"] = True
                df = self._ensure_dongfu(st)
                df["jindan_buff"] = True
                extra["pill_effect"] = {
                    "pill_id": pill_id,
                    "name": spec["name"],
                    "type": "tribulation",
                    "jindan_buff": True,
                    "remaining": int(bag[pill_id]),
                }
                issue = "服下「护体金丹」，金光护体！下次大境渡劫成功率直达 100%！"
            else:
                dur = int(spec["duration_sec"])
                expire_ts = now + dur
                active[pill_id] = expire_ts
                extra["pill_effect"] = {
                    "pill_id": pill_id,
                    "name": spec["name"],
                    "type": "buff",
                    "stat": spec["stat"],
                    "val": int(spec["val"]),
                    "duration_sec": dur,
                    "expire_ts": round(expire_ts, 2),
                    "remaining": int(bag[pill_id]),
                }
                issue = f"服下「{spec['name']}」！{spec['desc']}"
            self._log("💊 " + issue)
        elif act == "formation_learn":
            fid = str(body.get("formation_id") or "").strip()
            spec = SQUAD_FORMATION_MAP.get(fid)
            if not spec:
                raise ValueError(f"未知的剑阵图录：{fid}")
            scrolls, learned, _ = self._ensure_formations(st)
            if fid in learned:
                raise ValueError(f"你已参悟「{spec['name']}」，无需重复研习阵图")
            if int(scrolls.get(fid, 0)) < 1:
                raise ValueError(f"行囊中尚无「{spec['name']}图」，可讨伐 {spec['drop_source']} 获取")
            scrolls[fid] = int(scrolls[fid]) - 1
            learned.append(fid)
            extra["formation_learned"] = {"id": fid, "name": spec["name"], "bonuses": dict(spec["bonuses"])}
            issue = f"📜 参悟阵图成功！已习得「{spec['name']}」（{spec['bonus_text']}）！"
            self._log(issue)
        elif act == "squad_set_formation":
            fid = str(body.get("formation_id") or "").strip()
            scrolls, learned, _ = self._ensure_formations(st)
            if fid:
                spec = SQUAD_FORMATION_MAP.get(fid)
                if not spec:
                    raise ValueError(f"未知的剑阵：{fid}")
                st["selected_formation_id"] = fid
                f_info = self._squad_formation_info()
                extra["squad_formation"] = f_info
                if f_info["activated"]:
                    issue = f"☯️ 剑阵已启：「{spec['name']}」全员共鸣生效（{spec['bonus_text']}）！"
                else:
                    miss_str = "、".join(f_info["missing_members"]) if f_info["missing_members"] else "人手不足"
                    issue = f"已选定「{spec['name']}」，尚待以下道友参悟阵图：{miss_str}"
            else:
                st["selected_formation_id"] = ""
                extra["squad_formation"] = self._squad_formation_info()
                issue = "已收起小队剑阵"
        elif act == "life_queue_set":
            skill = str(body.get("skill") or "").strip().lower()
            target_id = str(body.get("target_id") or "").strip()
            running = bool(body.get("running", True))
            dl = self._tick_life_queues(st=st)
            if skill == "herbs":
                if target_id not in LIFE_HERB_MAP:
                    raise ValueError(f"未知的种药品种：{target_id}")
                q = dl["herbs_queue"]
                if q["target_id"] != target_id:
                    q["target_id"] = target_id
                    q["progress_sec"] = 0.0
                q["running"] = running
                q["status"] = "running" if running else "paused"
                t_name = LIFE_HERB_MAP[target_id]["name"]
                issue = f"🌱 种药持续队列已{'启动' if running else '暂停'}：「{t_name}」（绝不自动切草）"
            elif skill == "alchemy":
                if target_id not in COMBAT_PILL_MAP:
                    raise ValueError(f"未知的炼丹配方：{target_id}")
                q = dl["alchemy_queue"]
                if q["target_id"] != target_id:
                    q["target_id"] = target_id
                    q["progress_sec"] = 0.0
                q["running"] = running
                q["status"] = "running" if running else "paused"
                t_name = COMBAT_PILL_MAP[target_id]["name"]
                issue = f"⚗️ 炼丹持续队列已{'启动' if running else '暂停'}：「{t_name}」"
            elif skill == "craft":
                if target_id not in CRAFT_MAP:
                    raise ValueError(f"未知的制作图纸：{target_id}")
                q = dl["craft_queue"]
                if q["target_id"] != target_id:
                    q["target_id"] = target_id
                    q["progress_sec"] = 0.0
                q["running"] = running
                q["status"] = "running" if running else "paused"
                t_name = CRAFT_MAP[target_id]["name"]
                issue = f"⚒️ 制作工坊队列已{'启动' if running else '暂停'}：「{t_name}」"
            elif skill == "scripture":
                if target_id not in SCRIPTURE_MAP:
                    raise ValueError(f"未知的藏经阁典籍：{target_id}")
                s_spec = SCRIPTURE_MAP[target_id]
                cur_lv = int(dl["scripture_levels"].get(target_id, 0))
                if running and cur_lv >= int(s_spec["max_lv"]):
                    raise ValueError(f"{s_spec['title']}已研读至圆满 Lv.{s_spec['max_lv']}")
                q = dl["scripture_queue"]
                if q["target_id"] != target_id:
                    q["target_id"] = target_id
                    q["progress_sec"] = 0.0
                q["running"] = running
                q["status"] = "running" if running else "paused"
                issue = f"📖 藏经阁研读队列已{'启动' if running else '暂停'}：{s_spec['title']}（当前 Lv.{cur_lv}）"
            else:
                raise ValueError(f"未知的洞府生活队列：{skill}")
            st["guide_dongfu_done"] = True
            extra["life_queue"] = {"skill": skill, "target_id": target_id, "running": running}
        elif act == "life_queue_stop":
            skill = str(body.get("skill") or "").strip().lower()
            dl = self._tick_life_queues(st=st)
            q_key_map = {
                "herbs": ("herbs_queue", "种药"),
                "alchemy": ("alchemy_queue", "炼丹"),
                "craft": ("craft_queue", "制作工坊"),
                "scripture": ("scripture_queue", "藏经阁研读"),
            }
            if skill not in q_key_map:
                raise ValueError(f"未知的洞府生活队列：{skill}")
            q_key, label = q_key_map[skill]
            dl[q_key]["running"] = False
            dl[q_key]["status"] = "paused"
            extra["life_queue"] = {"skill": skill, "running": False}
            issue = f"已暂停洞府【{label}】持续队列"
        elif act == "craft_use_item":
            item_id = str(body.get("item_id") or "").strip()
            spec = CRAFT_MAP.get(item_id)
            if not spec:
                raise ValueError(f"未知的工坊制物：{item_id}")
            dl = self._ensure_life_queues(st)
            cbag = dl["craft_bag"]
            if int(cbag.get(item_id, 0)) < 1:
                raise ValueError(f"工坊行囊中「{spec['name']}」不足")
            cbag[item_id] = int(cbag[item_id]) - 1
            r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
            if item_id == "xuantie":
                cs = self._ensure_custom_sword(fs)
                cs["temper_hits"] = int(cs.get("temper_hits", 0)) + 3
                sp_gain = 45 + r_stage * 15
                fs["spirit"] = int(fs.get("spirit", 0)) + sp_gain
                self._sync_spirit_tier()
                extra["craft_use_result"] = {"item_id": item_id, "temper_hits_add": 3, "spirit": sp_gain}
                issue = f"🔨 使用「淬剑玄铁」免费锻打本命剑 +3 锤，剑灵 +{sp_gain}！"
            elif item_id == "recast_stone":
                gd_gain = 420 + r_stage * 180
                sp_gain = 120 + r_stage * 45
                st["gold"] += gd_gain
                fs["spirit"] = int(fs.get("spirit", 0)) + sp_gain
                self._sync_spirit_tier()
                extra["craft_use_result"] = {"item_id": item_id, "gold": gd_gain, "spirit": sp_gain}
                issue = f"✨ 炼化「装备重铸石」：灵金 +{gd_gain:,} · 剑灵 +{sp_gain}！"
            elif item_id == "ward_talisman":
                gold_gain = 360
                st["gold"] += gold_gain
                st["dongfu_jindan_buff"] = True
                df = self._ensure_dongfu(st)
                df["jindan_buff"] = True
                extra["craft_use_result"] = {"item_id": item_id, "gold": gold_gain, "jindan_buff": True}
                issue = f"🛡️ 催动「护身灵符」：灵金 +{gold_gain}，并激活渡劫护体金光（下次渡劫必成）！"
            else:
                sp_gain = 160 + r_stage * 50
                fs["spirit"] = int(fs.get("spirit", 0)) + sp_gain
                sense_gain = self._add_spirit_sense(45)
                if sense_gain <= 0:
                    fs["spirit"] += 60
                    sp_gain += 60
                self._sync_spirit_tier()
                extra["craft_use_result"] = {"item_id": item_id, "spirit": sp_gain, "sense": sense_gain}
                issue = f"☯️ 吸收「阵盘灵玉」：剑灵 +{sp_gain}" + (f" · 灵识 +{sense_gain}" if sense_gain else "") + "！"
            self._log(issue)
        elif act == "spirit_realm_challenge":
            realm_id = str(body.get("realm_id") or "").strip()
            spec = SPIRIT_REALM_MAP.get(realm_id)
            if not spec:
                raise ValueError(f"未知的山海灵境：{realm_id}")
            now = time.time()
            sr = self._ensure_spirit_realms(st)
            cd_sec = int(spec["cooldown_sec"])
            elapsed = max(0.0, now - float(sr["last_run_at"].get(realm_id, 0.0)))
            if elapsed < cd_sec:
                rem = max(1, int(math.ceil(cd_sec - elapsed)))
                raise ValueError(f"「{spec['name']}」灵脉恢复中，请 {rem} 秒后再闯")
            stats_now = self._stats()
            eff_power = self._spirit_realm_effective_power(stats_now)
            min_p = int(spec["min_power"])
            rec_p = int(spec["rec_power"])
            if eff_power < min_p:
                raise ValueError(
                    f"当前综合战力 {eff_power:,} 不足以抗衡「{spec['boss_name']}」（最低战力 {min_p:,}，推荐 {rec_p:,}）"
                )
            win_rate = 100 if eff_power >= int(rec_p * 0.80) else max(55, int(round(55 + 45 * (eff_power / max(1, rec_p)))))
            victory = (win_rate >= 100) or (random.randint(1, 100) <= win_rate)
            if victory:
                sr["clears"][realm_id] = int(sr["clears"].get(realm_id, 0)) + 1
                sr["last_run_at"][realm_id] = now
                first_clear = sr["clears"][realm_id] == 1
                rew = spec["rewards"]
                gold_gain = int(rew["gold"] * (1.3 if first_clear else 1.0))
                spirit_gain = int(rew["spirit"] * (1.3 if first_clear else 1.0))
                base_hr_b2, _ = _XX_ENG.calc_cult_exp_per_hr(st, mode="hunt", area_id=str(st.get("area") or "0:稻草人"))
                exp_gain = self._grant_exp(max(20, int(round(base_hr_b2 * (1.25 if first_clear else 0.85)))))
                st["gold"] += gold_gain
                fs["spirit"] = int(fs.get("spirit", 0)) + spirit_gain
                self._sync_spirit_tier()

                # Drop Formation Scroll (prioritize unlearned scroll from pool)
                scrolls, learned, _ = self._ensure_formations(st)
                pool = list(spec["scroll_pool"])
                unlearned_pool = [fid for fid in pool if fid not in learned]
                picked_fid = random.choice(unlearned_pool) if unlearned_pool else random.choice(pool)
                scrolls[picked_fid] = int(scrolls.get(picked_fid, 0)) + 1
                f_spec = SQUAD_FORMATION_MAP[picked_fid]
                dropped_scroll = {
                    "id": picked_fid,
                    "name": f_spec["name"],
                    "scroll_name": f"{f_spec['name']}图",
                }
                sr_scroll_tier = 5 if realm_id == "taixu_realm" else 4
                self._record_ground_drop(
                    name=dropped_scroll["scroll_name"],
                    tier=sr_scroll_tier,
                    kind="scroll",
                    slot="阵图",
                    affix_summary=f"山海灵境阵图 · {f_spec['name']}",
                )

                # Drop herbs & craft materials into dongfu_life bags
                dl = self._ensure_life_queues(st)
                herb_gains: dict[str, int] = {}
                for hk, hv in (spec.get("herb_drops") or {}).items():
                    if hk in dl["herb_bag"]:
                        dl["herb_bag"][hk] = int(dl["herb_bag"][hk]) + int(hv)
                        herb_gains[hk] = int(hv)
                craft_gains: dict[str, int] = {}
                for ck, cv in (spec.get("craft_drops") or {}).items():
                    if ck in dl["craft_bag"]:
                        dl["craft_bag"][ck] = int(dl["craft_bag"][ck]) + int(cv)
                        craft_gains[ck] = int(cv)

                # Scarce rare gear drop chance (guaranteed on first clear)
                gear_drop = None
                gear_item = None
                if first_clear or random.random() < float(spec.get("rare_gear_chance", 0.4)):
                    gear_item = self._spawn_loot(elite=True, min_tier=int(spec.get("min_gear_tier", 2)))
                    gear_drop = {"id": gear_item["id"], "name": gear_item["name"], "tier": gear_item["tier"], "score": gear_item["score"]}

                # sw46: Spawn Ground Boss Treasure Chest for Spirit Realm victory
                sr_chest_items: list[dict] = [
                    {
                        "name": dropped_scroll["scroll_name"],
                        "kind": "scroll",
                        "slot": "阵图",
                        "tier": sr_scroll_tier,
                        "tier_label": XIANXIA_TIER_NAMES[sr_scroll_tier],
                        "affix_summary": f"山海灵境阵图 · {f_spec['name']}",
                    }
                ]
                if gear_item:
                    g_tier = max(0, min(5, int(gear_item.get("aff_tier", 2))))
                    sr_chest_items.append({
                        "name": str(gear_item["name"]),
                        "kind": str(gear_item.get("kind") or "mat"),
                        "slot": str(gear_item.get("slot", "锻材")),
                        "tier": g_tier,
                        "tier_label": str(gear_item.get("tier") or XIANXIA_TIER_NAMES[g_tier]),
                        "affix_summary": str(gear_item.get("aff_summary", "")),
                    })
                for ck, cv in craft_gains.items():
                    c_spec = CRAFT_MAP.get(ck)
                    if c_spec and cv > 0:
                        sr_chest_items.append({
                            "name": f"{c_spec['name']}×{cv}",
                            "kind": "mat",
                            "slot": "仙材",
                            "tier": 3,
                            "tier_label": XIANXIA_TIER_NAMES[3],
                            "affix_summary": str(c_spec.get("use_desc", "")),
                        })
                boss_chest = self._spawn_boss_chest(
                    spec=spec,
                    source="spirit_realm",
                    gold_gain=gold_gain,
                    spirit_gain=spirit_gain,
                    dropped_scroll_name=dropped_scroll["scroll_name"],
                    items=sr_chest_items,
                )

                extra["dropped_scroll"] = dropped_scroll
                extra["boss_chest"] = boss_chest
                extra["spirit_realm_result"] = {
                    "realm_id": realm_id,
                    "realm_name": spec["name"],
                    "boss_name": spec["boss_name"],
                    "boss_realm_stage": int(spec.get("boss_realm_stage", 4)),
                    "boss_realm_name": str(spec.get("boss_realm_name", spec["rec_realm"])),
                    "victory": True,
                    "first_clear": first_clear,
                    "cleared_count": sr["clears"][realm_id],
                    "effective_power": eff_power,
                    "gold": gold_gain,
                    "spirit": spirit_gain,
                    "exp": exp_gain,
                    "dropped_scroll": dropped_scroll,
                    "herb_drops": herb_gains,
                    "craft_drops": craft_gains,
                    "gear_drop": gear_drop,
                    "boss_chest": boss_chest,
                }
                gear_txt = f" · 稀缺法宝「{gear_drop['name']}」({gear_drop['tier']})" if gear_drop else ""
                issue = (
                    f"🏔️ 攻破「{spec['name']}」斩杀{spec['boss_name']}！"
                    f"掉落阵图「{dropped_scroll['scroll_name']}」×1 · 灵金+{gold_gain:,} · 剑灵+{spirit_gain}{gear_txt}"
                )
                self._log(issue)
            else:
                sr["last_run_at"][realm_id] = max(0.0, now - max(0, cd_sec - 10))
                cons_sp = max(25, int(spec["rewards"]["spirit"] * 0.15))
                fs["spirit"] = int(fs.get("spirit", 0)) + cons_sp
                extra["spirit_realm_result"] = {
                    "realm_id": realm_id,
                    "realm_name": spec["name"],
                    "boss_name": spec["boss_name"],
                    "victory": False,
                    "effective_power": eff_power,
                    "rec_power": rec_p,
                    "spirit": cons_sp,
                }
                issue = f"⚔️ 未能击破「{spec['boss_name']}」，暂退调息（剑灵+{cons_sp}，建议组队或提战至 {rec_p:,} 再战）"
                self._log(issue)
        elif act == "loot_filter_set":
            self._ensure_loot_pacing(st)
            raw_hide = body.get("hide_junk_drops")
            if raw_hide is None:
                hide_val = not bool(st.get("hide_junk_drops", True))
            elif isinstance(raw_hide, str):
                hide_val = raw_hide.strip().lower() not in ("0", "false", "no", "off", "")
            else:
                hide_val = bool(raw_hide)
            st["hide_junk_drops"] = hide_val
            extra["loot_pacing"] = self._loot_pacing_info()
            issue = (
                "已开启「屏蔽凡品杂物掉落」：地面仅展示良品以上光柱与珍宝"
                if hide_val
                else "已关闭杂物过滤：地面将显示全部品质装备掉落"
            )
            self._log(issue)
        elif act == "boss_chest_open":
            req_id = str(body.get("chest_id") or "").strip()
            chests = self._ensure_pending_boss_chests(st)
            target_idx = -1
            if req_id:
                for idx, ch in enumerate(chests):
                    if str(ch.get("id") or "") == req_id and not ch.get("opened", False):
                        target_idx = idx
                        break
            elif chests:
                target_idx = 0

            if target_idx < 0:
                extra["chest_opened"] = {
                    "already_opened": True,
                    "chest_id": req_id,
                }
                issue = "该妖王宝箱已被开启或暂无待启宝箱"
            else:
                chest = chests.pop(target_idx)
                chest["opened"] = True
                rarity = max(3, min(5, int(chest.get("rarity_tier", 3))))
                bonus_gold = max(180, int(round(max(200, int(chest.get("gold", 300))) * 0.25)))
                bonus_spirit = max(60, int(round(max(120, int(chest.get("spirit", 120))) * 0.25)))
                st["gold"] += bonus_gold
                fs["spirit"] = int(fs.get("spirit", 0)) + bonus_spirit
                self._sync_spirit_tier()

                dl = self._ensure_life_queues(st)
                mat_id = "recast_stone" if rarity >= 4 else "xuantie"
                dl["craft_bag"][mat_id] = int(dl["craft_bag"].get(mat_id, 0)) + 1
                bonus_mat_name = CRAFT_MAP[mat_id]["name"]

                pill_bag, _, _ = self._ensure_combat_pills(st)
                pill_id = "buff_atk" if rarity >= 4 else "hp_mid"
                pill_bag[pill_id] = int(pill_bag.get(pill_id, 0)) + 1
                bonus_pill_name = COMBAT_PILL_MAP[pill_id]["name"]

                self._record_ground_drop(
                    name=f"{bonus_mat_name}×1",
                    tier=rarity,
                    kind="mat",
                    slot="宝箱珍材",
                    affix_summary=f"启箱额外赠礼 · {bonus_pill_name}×1 · 灵金+{bonus_gold}",
                )
                extra["chest_opened"] = {
                    "already_opened": False,
                    "chest_id": chest["id"],
                    "boss_name": chest["boss_name"],
                    "boss_realm": chest.get("boss_realm", ""),
                    "source": chest.get("source", "sword_tomb"),
                    "rarity_tier": rarity,
                    "bonus_gold": bonus_gold,
                    "bonus_spirit": bonus_spirit,
                    "bonus_mat_id": mat_id,
                    "bonus_mat_name": bonus_mat_name,
                    "bonus_pill_id": pill_id,
                    "bonus_pill_name": bonus_pill_name,
                    "items": list(chest.get("items") or []),
                    "scroll_name": str(chest.get("scroll_name") or ""),
                }
                issue = (
                    f"🎁 开启「{chest['boss_name']}」珍宝箱：额外获得 灵金+{bonus_gold:,} · "
                    f"剑灵+{bonus_spirit} · {bonus_mat_name}×1 · {bonus_pill_name}×1！"
                )
                self._log(issue)

        self._state_rev += 1
        self._save(force=force_save)
        return self.snapshot(), issue, extra

    def snapshot(self) -> dict:
        with self._lock:
            return self._snapshot_unlocked()

    def _snapshot_unlocked(self) -> dict:
        self.tick()
        st = self.state
        area = AREAS.get(st["area"], AREAS["0:稻草人"])
        stats = self._stats()
        fs = st["flying_sword"]
        t_idx = max(0, min(len(SPIRIT_TIERS) - 1, int(fs["tier"]) - 1))
        next_spec = SPIRIT_TIERS[t_idx + 1] if t_idx + 1 < len(SPIRIT_TIERS) else None
        now = time.time()

        bb = st.get("boss_battle")
        boss_view = None
        if bb:
            spec_b = self._get_boss_spec(str(bb.get("boss_id") or "")) or SWORD_TOMB_BOSSES[0]
            if "realm_stage" not in bb or "realm_name" not in bb:
                bb.setdefault("realm_stage", int(spec_b.get("realm_stage", 2)))
                bb.setdefault("realm_name", str(spec_b.get("realm_name", "")))
            rem = max(0.0, float(bb["expires_at"]) - now)
            b_stage = int(bb.get("realm_stage", 2))
            b_realm_name = str(bb.get("realm_name") or f"{REALMS[max(0, min(len(REALMS) - 1, b_stage))]['name']}·圆满")
            r_diff, sup_lbl, r_crush = self._boss_realm_status(b_stage)
            b_hp = max(1, int(bb["hp"]))
            b_max_hp = max(1, int(bb["max_hp"]))
            b_waves = _IC.get_boss_waves(spec_b["id"], spec_b["name"])
            b_wave_idx = max(1, min(len(b_waves), int(bb.get("wave_idx", len(b_waves)))))
            b_cur_wave = b_waves[b_wave_idx - 1]
            b_is_final_wave = (b_wave_idx >= len(b_waves))
            b_is_p2 = bool(b_is_final_wave and (b_hp * 2 <= b_max_hp))
            b_species_p1 = str(bb.get("species_p1") or spec_b.get("species_p1") or "old_huai")
            b_species_p2 = str(bb.get("species_p2") or spec_b.get("species_p2") or "jade_qilin")
            b_true_form = str(bb.get("true_form_name") or spec_b.get("true_form_name") or bb["name"])
            b_species = b_species_p2 if b_is_p2 else b_species_p1
            b_phase = 2 if b_is_p2 else 1
            b_form_stage = int(bb.get("boss_form_stage") or spec_b.get("boss_form_stage") or (b_stage + 1))
            b_display_name = b_true_form if b_is_p2 else str(bb.get("wave_name") or b_cur_wave["name"] or bb["name"])
            b_analytics = self._build_boss_analytics(bb, spec_b, now=now)
            boss_view = {
                "boss_id": bb["boss_id"],
                "layer": bb["layer"],
                "name": bb["name"],
                "element": b_analytics["element"],
                "element_name": b_analytics["element_name"],
                "phase_markers": b_analytics["phase_markers"],
                "stagger_pct": b_analytics["stagger_pct"],
                "stagger_broken": b_analytics["stagger_broken"],
                "stagger_broken_rem": b_analytics["stagger_broken_rem"],
                "break_count": b_analytics["break_count"],
                "analytics": b_analytics,
                "wave_name": b_display_name,
                "wave_idx": b_wave_idx,
                "wave_total": len(b_waves),
                "wave_role": str(bb.get("wave_role") or b_cur_wave["role"]),
                "wave_role_label": str(bb.get("wave_role_label") or b_cur_wave["role_label"]),
                "wave_rewards": list(bb.get("wave_rewards") or []),
                "waves_preview": [{"wave": wv["wave"], "role": wv["role"], "short": ("小怪" if wv["wave"] == 1 else ("精英" if wv["wave"] == 2 else ("领主" if wv["wave"] == 3 else "妖王护法")))} for wv in b_waves],
                "hp_pill_stock": self._count_recovery_hp_pills(st),
                "pills_used": int(bb.get("pills_used", 0)),
                "title": bb["title"],
                "realm_stage": b_stage,
                "boss_form_stage": b_form_stage,
                "species": b_species,
                "species_p1": b_species_p1,
                "species_p2": b_species_p2,
                "true_form_name": b_true_form,
                "phase": b_phase,
                "realm_name": b_realm_name,
                "realm_diff": r_diff,
                "suppress_label": sup_lbl,
                "realm_crush": r_crush,
                "hp": b_hp,
                "max_hp": b_max_hp,
                "remain_sec": round(rem, 1),
                "time_limit": int(bb["time_limit"]),
                "started_at": float(bb.get("started_at", now)),
                "hits_landed": int(bb.get("hits_landed", 0)),
            }
            field_mob = {
                "id": bb["boss_id"],
                "name": b_display_name,
                "species": b_species,
                "species_p1": b_species_p1,
                "species_p2": b_species_p2,
                "true_form_name": b_true_form,
                "phase": b_phase,
                "boss_form_stage": b_form_stage,
                "realm_stage": b_stage,
                "realm_name": b_realm_name,
                "mob_realm": b_realm_name,
                "realm_diff": r_diff,
                "suppress_label": sup_lbl,
                "realm_crush": r_crush,
                "hp": b_hp,
                "max_hp": b_max_hp,
                "elite": False,
                "boss": True,
                "title": bb["title"],
            }
        elif isinstance(st.get("endless_active"), dict) and st["endless_active"].get("mode") == "tower":
            et_m = st["endless_active"]
            field_mob = {
                "id": f"tower-{et_m.get('floor', 1)}",
                "name": str(et_m.get("name") or "镇塔守卫"),
                "species": str(et_m.get("species") or "old_huai"),
                "realm_stage": int(et_m.get("realm_stage", 2)),
                "realm_name": str(et_m.get("realm_name") or "筑基境"),
                "mob_realm": str(et_m.get("realm_name") or "筑基境"),
                "hp": max(1, int(et_m.get("hp", 1))),
                "max_hp": max(1, int(et_m.get("max_hp", 1))),
                "elite": et_m.get("floor_type") == "elite",
                "boss": True,
                "trial": True,
                "tower": True,
                "title": str(et_m.get("title") or f"通天塔·第{et_m.get('floor', 1)}层"),
            }
        else:
            m_stage = int(area.get("mob_realm_stage", area.get("req_stage", 0)))
            m_realm = str(area.get("mob_realm") or area.get("lv") or REALMS[min(len(REALMS) - 1, m_stage)]["name"])
            field_mob = {
                "id": "mob-1",
                "name": area["name"],
                "species": str(area.get("species", "moss_stag")),
                "ring": int(area.get("ring", 1)),
                "biome_id": str(area.get("biome_id", "bamboo")),
                "realm_stage": m_stage,
                "realm_name": m_realm,
                "mob_realm": m_realm,
                "hp": max(1, int(st.get("mob_hp", area["hp"]))),
                "max_hp": area["hp"],
                "elite": area["elite"],
                "boss": False,
            }

        tomb_cleared = int(st.get("tomb_cleared", 0))
        tomb_kills = st.get("tomb_kills") or {}
        tomb_list = []
        for b in SWORD_TOMB_BOSSES:
            layer = int(b["layer"])
            b_stage = int(b.get("realm_stage", 2))
            r_diff, sup_lbl, r_crush = self._boss_realm_status(b_stage)
            k_tpl = _IC.BOSS_KING_CORES.get(b["id"]) or {}
            tomb_list.append({
                **b,
                "wave_total": 4,
                "king_core_preview": {
                    "name": k_tpl.get("name", ""),
                    "effect_name": k_tpl.get("effect_name", ""),
                    "effect_desc": k_tpl.get("effect_desc", ""),
                },
                "realm_stage": b_stage,
                "realm_name": str(b.get("realm_name", "")),
                "species_p1": str(b.get("species_p1", "old_huai")),
                "species_p2": str(b.get("species_p2", "jade_qilin")),
                "true_form_name": str(b.get("true_form_name", b["name"])),
                "realm_diff": r_diff,
                "suppress_label": sup_lbl,
                "realm_crush": r_crush,
                "unlocked": layer <= tomb_cleared + 1,
                "cleared": layer <= tomb_cleared,
                "lv_ok": int(st["level"]) >= int(b["req_lv"]) and int(st.get("realm_stage", 0)) >= b_stage,
                "kills": int(tomb_kills.get(b["id"], 0)),
            })

        r_stage = max(0, min(len(REALMS) - 1, int(st.get("realm_stage", 0))))
        cur_sub_layer = max(1, min(_BC.realm_layers(r_stage), int(st.get("sub_layer", 1))))
        worn_view = {}
        for slot_k, w_item in (st.get("worn") or {}).items():
            if isinstance(w_item, dict):
                worn_view[slot_k] = _ensure_item_affixes(w_item, fallback_stage=r_stage)
        annotated_bag, equip_recommend = self._build_bag_view_and_recommend()
        junk_summary = self._junk_summary()
        equip_sets_view = self._active_set_bonuses()
        peers_view = self._build_peers(now)
        guide_view = self._guide_info()
        xx_view = _XX_ENG.build_xx_snapshot(self, st, stats, now)
        guide_view = _XX_ENG.project_guide_for_legacy(xx_view, guide_view)
        df_raw = self._ensure_dongfu(st)
        unlocks_view = self._unlocks_info(st, df_raw)
        squad_idle_view = self._squad_idle_info(unlocks_view)
        asc_view = self._ascension_info(stats)
        next_realm_preview = self._next_realm_preview(stats, asc_view)
        chapter_charter_view = self._chapter_charter_info(stats, asc_view)
        analytics_view = self._analytics_info(stats)
        areas_view = []
        for aid, a in AREAS.items():
            a_req_stage = int(a.get("req_stage", 0))
            a_req_sub = int(a.get("req_sub_layer", 1))
            a_gt_num = int(a.get("gear_tier", _gear_tier_for_stage(a_req_stage)["tier"]))
            a_gt = GEAR_TIERS.get(a_gt_num, GEAR_TIERS[1])
            areas_view.append({
                "id": aid,
                "name": a["name"],
                "map": a["map"],
                "lv": a.get("lv", REALMS[min(len(REALMS) - 1, a_req_stage)]["name"]),
                "mob_realm": str(a.get("mob_realm", a.get("lv", ""))),
                "mob_realm_stage": int(a.get("mob_realm_stage", a_req_stage)),
                "hp": int(a["hp"]),
                "atk": int(a.get("atk", 5)),
                "exp": int(a["exp"]),
                "gold": int(a["gold"]),
                "elite": bool(a["elite"]),
                "req_stage": a_req_stage,
                "req_sub_layer": a_req_sub,
                "gear_tier": a_gt_num,
                "gear_tier_code": str(a_gt["code"]),
                "gear_era_name": str(a_gt["era_name"]),
                "set_id": str(a.get("set_id", a_gt["set_id"])),
                "set_name": str(a.get("set_name", EQUIP_SETS[str(a_gt["set_id"])]["name"])),
                "biome_id": str(a.get("biome_id", a_gt["biome_id"])),
                "species": str(a.get("species", "moss_stag")),
                "ring": int(a.get("ring", 1 if a_req_stage == 0 else (2 if a_req_stage <= 3 else 3))),
                "world_map": str(a.get("world_map") or ("fishing_village" if a_req_stage <= 1 else "qingyun_world")),
                "unlocked": (r_stage > a_req_stage) or (r_stage == a_req_stage and cur_sub_layer >= a_req_sub),
            })
        kills_per_min = float(analytics_view["kills_per_min"]) if (st["hunting"] and not bb and not st.get("resting")) else 0.0
        exp_per_hour = int(analytics_view["exp_per_hr"])
        # sw184: legacy idle_combat retired & merged into xx_engine offline report (zero duplicate popups!)
        idle_combat = {"elapsed_sec": 0, "minutes": 0, "exp": 0, "gold": 0, "spirit": 0, "art_xp": 0, "sense": 0, "merged": True}

        active_school = copy.deepcopy(self._active_school())
        raw_cur_hp = st.get("hp")
        cur_hp = stats["max_hp"] if raw_cur_hp is None else max(1, min(stats["max_hp"], int(raw_cur_hp)))
        cur_shield = max(0, min(stats["max_hp"], int(st.get("shield", 0))))
        cur_intent_charge = max(0, min(100, int(st.get("sword_intent_charge", 0))))
        self_payload = {
            "name": st["name"],
            "level": st["level"],
            "exp": st["exp"],
            "max_exp": self._max_exp(st["level"]),
            "hp": cur_hp,
            "max_hp": stats["max_hp"],
            "resting": bool(st.get("resting", False)),
            "meditating": bool(st.get("meditating", False)) or (not bool(st.get("hunting", False)) and not bool(bb)),
            "shield": cur_shield,
            "sword_intent_charge": cur_intent_charge,
            "power": stats["power"],
            "dc_min": stats["dc_min"],
            "dc_max": stats["dc_max"],
            "ac_min": stats["ac_min"],
            "ac_max": stats["ac_max"],
            "defense": stats["defense"],
            "mitigation_pct": stats["mitigation_pct"],
            "crit_rate": stats["crit_rate"],
            "crit_dmg": stats["crit_dmg"],
            "atk_speed": stats["atk_speed"],
            "lifesteal": stats["lifesteal"],
            "exp_bonus": stats["exp_bonus"],
            "sword_art_lv": stats["sword_art_lv"],
            "sword_art_tier": stats["sword_art_tier"],
        }

        bound_email = _get_bound_email(self.account_id)
        my_sect_id = str((st.get("sect") or {}).get("sect_id") or "")
        my_pname = str(st.get("name") or self.account_id)[:12]
        with _WORLD_CHAT_LOCK:
            _JH_BOTS.tick_jianghu_chat(_WORLD_CHAT_LOG, now)
            world_chat_snap = self._filter_world_chat_unlocked(my_sect_id, my_pname)
        return {
            "ok": True,
            "state": "active",
            "guest": not bool(bound_email),
            "bound": bool(bound_email),
            "email": bound_email,
            "authenticated": True,
            "state_rev": int(getattr(self, "_state_rev", 0)),
            "account_id": self.account_id,
            "accounts": (
                self.list_accounts()
                if (not MULTI_SESSION or os.environ.get("SWORDIDLE_LOCAL_DEV") == "1")
                else [self._account_summary(self.account_id, st)]
            ),
            "view": {
                "character": st["name"],
                "level": st["level"],
                "currencies": {"gold": st["gold"], "xianyu": int((st.get("xx") or {}).get("xianyu", 0))},
                "saved_ability": {
                    **stats,
                    "exp": st["exp"],
                    "max_exp": self._max_exp(st["level"]),
                },
                "equipment": worn_view,
                "bag": annotated_bag,
            },
            "world": {
                "epoch": st["epoch"],
                "self": self_payload,
                "hero": dict(self_payload),
                "player": {
                    "name": st["name"],
                    "level": st["level"],
                    "stats": {
                        "atk": stats["dc_max"],
                        "hp": stats["max_hp"],
                        "dc_min": stats["dc_min"],
                        "dc_max": stats["dc_max"],
                        "ac_min": stats["ac_min"],
                        "ac_max": stats["ac_max"],
                        "max_hp": stats["max_hp"],
                        "power": stats["power"],
                        "crit_rate": stats["crit_rate"],
                        "crit_dmg": stats["crit_dmg"],
                        "atk_speed": stats["atk_speed"],
                        "lifesteal": stats["lifesteal"],
                        "exp_bonus": stats["exp_bonus"],
                    },
                },
                "equipment": worn_view,
                "equip_sets": equip_sets_view,
                "gear_tiers_catalog": [dict(v) for v in GEAR_TIERS.values()],
                "equip_sets_catalog": [copy.deepcopy(v) for v in EQUIP_SETS.values()],
                "chapter_charter": chapter_charter_view,
                "cultivation_chapters": [copy.deepcopy(c) for c in CULTIVATION_CHAPTERS],
                "growth": {"gold": st["gold"], "xianyu": int((st.get("xx") or {}).get("xianyu", 0))},
                "skills": [
                    {"id": "basic", "name": active_school["skills"]["basic"]["name"], "tag": active_school["skills"]["basic"]["tag"]},
                    {"id": "skill", "name": active_school["skills"]["skill"]["name"], "tag": active_school["skills"]["skill"]["tag"]},
                    {"id": "ult", "name": active_school["skills"]["ult"]["name"], "tag": active_school["skills"]["ult"]["tag"]},
                ],
                "sword_school": active_school,
                "mir_skills": {"idle_config": {"auto_equip": st.get("auto_equip", "off")}},
                "bag": {
                    "items": annotated_bag,
                    "count": len(annotated_bag),
                    "max": BAG_MAX + max(0, int((st.get("xx") or {}).get("bag_extra_slots", 0))),
                    "junk_summary": junk_summary,
                },
                "junk_summary": junk_summary,
                "equip_recommend": equip_recommend,
                "peers": peers_view,
                "online_count": sum(1 for p in peers_view if p.get("is_live")) + 1 + _JH_BOTS.active_bot_count(now),
                "world_chat": world_chat_snap,
                "guide": guide_view,
                "intro_story": {
                    "seen": bool(st.get("intro_story_seen", False)),
                    "title": INTRO_STORY_TITLE,
                },
                "unlocks": unlocks_view,
                "squad_idle": squad_idle_view,
                "loot_pacing": self._loot_pacing_info(now),
                "recent_drops": list(self._ensure_recent_drops(st)),
                "pending_boss_chests": [
                    dict(c) for c in self._ensure_pending_boss_chests(st) if not c.get("opened", False)
                ],
                "combat_pills": self._combat_pills_info(now),
                "squad_formation": self._squad_formation_info(peers=peers_view, unlocks=unlocks_view),
                "dongfu_life": self._dongfu_life_info(now),
                "spirit_realms": self._spirit_realms_info(stats, now=now),
                "pending_loot": st.get("pending_loot", []),
                "combat_form": {
                    "mode": "incarnate" if (int(st.get("realm_stage", 0)) >= INCARNATE_UNLOCK_STAGE and st.get("combat_form_pref", "auto") != "mortal") else "mortal",
                    "incarnate_unlocked": int(st.get("realm_stage", 0)) >= INCARNATE_UNLOCK_STAGE,
                    "label": "人剑合一" if (int(st.get("realm_stage", 0)) >= INCARNATE_UNLOCK_STAGE and st.get("combat_form_pref", "auto") != "mortal") else ("炼气 · 灵剑道统" if int(st.get("realm_stage", 0)) >= 1 else "炼体 · 人+剑胚"),
                    "next_unlock_hint": "炼气九层 + 剑识圆满，渡「筑基化剑劫」解锁人剑合一与剑灵出世",
                },
                "realms": [
                    {
                        "stage": int(r["stage"]),
                        "name": str(r["name"]),
                        "layers": int(r["layers"]),
                        "req_power": int(r["req_power"]),
                        "req_tomb": int(r["req_tomb"]),
                    }
                    for r in REALMS
                ],
                "analytics": analytics_view,
                "balance_version": BALANCE_VERSION,
                "xx_version": _XX_CAT.XX_VERSION,
                "xx": xx_view,
                "sword_evolution": self._evolution_info(),
                "sword_drawn": bool(st.get("sword_drawn", True)),
                "adventures": {
                    "charges": min(ADVENTURE_CHARGE_CAP, max(0, int(st.get("adventure_charges", 0)))),
                    "max_charges": ADVENTURE_CHARGE_CAP,
                    "done": int(st.get("adventures_done", 0)),
                    "daily_done": int(st.get("adventure_daily_done", 0)),
                    "daily_earned": int(st.get("adventure_daily_earned", 0)),
                    "daily_max": ADVENTURE_CHARGE_CAP,
                    "regen_sec": int(ADVENTURE_REGEN_SEC),
                    "next_in_sec": 0 if int(st.get("adventure_charges", 0)) >= ADVENTURE_CHARGE_CAP else max(0, int(float(st.get("adventure_next_at", 0.0)) - now)),
                    "active": next((a for a in ADVENTURE_POOL if a["id"] == st.get("active_adventure")), None),
                },
                "class_talent": {
                    "current": self._class_spec(),
                    "pending_choice": bool(st.get("pending_talent_choice", False)),
                    "unlocked": int(st.get("realm_stage", 0)) >= SCHOOL_UNLOCK_STAGE or bool(st.get("class_spec")),
                    "unlock_stage": SCHOOL_UNLOCK_STAGE,
                    "unlock_realm": "炼气境",
                    "specs": list(CLASS_SPECS.values()),
                },
                "gold": int(st["gold"]),
                "currencies": {
                    "gold": int(st["gold"]),
                    "xianyu": int((st.get("xx") or {}).get("xianyu", 0)),
                },
                "party": self._party_info(stats),
                "sect": _SR.build_sect_snapshot(st, self.account_id, int(stats["power"]), self._realm_display_name(), xx_eng=_XX_ENG, xx_cat=_XX_CAT),
                "leaderboards": _SR.build_global_leaderboards(self, self._iter_peer_account_sources(), REALMS, _BC, _DC),
                "spirit_bond": self._spirit_bond_info(),
                "endless_trial": self._endless_trial_info(),
                "codex": self._codex_info(),
                "dongfu": self._dongfu_info(now),
                "ascension": asc_view,
                "next_realm_preview": next_realm_preview,
                "idle_combat": idle_combat,
                "stage_task": self._current_stage_task(),
                "sword_tomb": {
                    "cleared": tomb_cleared,
                    "total": len(SWORD_TOMB_BOSSES),
                    "atk_bonus_pct": tomb_cleared * 8,
                    "tomb_tokens": _DC.ensure_tomb_tokens(st, now),
                    "daily_reward_used": _DC.TOMB_TOKEN_MAX - int(_DC.ensure_tomb_tokens(st, now)["tokens"]),
                    "daily_reward_max": _DC.TOMB_TOKEN_MAX,
                    "active_battle": boss_view,
                    "last_outcome": st.get("last_boss_outcome"),
                    "bosses": tomb_list,
                },
                "target": dict(field_mob),
                "zone": {
                    "area": st["area"],
                    "area_name": bb["title"] if bb else area["map"],
                    "world_map": str(st.get("world_map") or ("qingyun_world" if r_stage >= 2 else "fishing_village")),
                    "world_maps": [
                        {**m, "unlocked": r_stage >= int(m["req_stage"])}
                        for m in WORLD_MAPS
                    ],
                    "biome_id": str(area.get("biome_id", "bamboo")),
                    "ring": int(area.get("ring", 1)),
                    "species": str(field_mob.get("species", area.get("species", "moss_stag"))),
                    "hunting": bool(st["hunting"]) or bool(bb) or bool(st.get("endless_active")),
                    "kills": st["kills"],
                    "wave_no": int(st.get("wave_no", 1)),
                    "wave_slain": int(st.get("wave_slain", 0)),
                    "wave_target": 10,
                    "elite_wave": int(st.get("wave_no", 1)) % 3 == 0,
                    "max_combo": int(st.get("max_combo", 0)),
                    "kills_per_min": round(kills_per_min, 1),
                    "exp_per_hour": exp_per_hour,
                    "areas": areas_view,
                    "field": [field_mob],
                },
                "flying_sword": {
                    **fs,
                    "guard_core": (
                        {
                            **fs["guard_core"],
                            "stat_summary": _IC.core_stat_summary(fs["guard_core"]),
                            "upgrade_cost": _IC.core_upgrade_cost(fs["guard_core"]),
                        }
                        if isinstance(fs.get("guard_core"), dict) else None
                    ),
                    "core_bag": [
                        {**c, "stat_summary": _IC.core_stat_summary(c)}
                        for c in (st.get("inner_cores") or [])
                    ],
                    "core_essence": int(st.get("core_essence", 0)),
                    "rare_core_mats": self._count_rare_core_mats(st),
                    "custom_sword": dict(self._ensure_custom_sword(fs)),
                    "custom_sword_catalog": CUSTOM_SWORD_CATALOG,
                    "forge_cost": _calc_forge_cost(fs.get("forge_lv", 0)),
                    "feed_cost": _calc_feed_cost(r_stage, fs.get("tier", 1)),
                    "feed_spirit_gain": _calc_feed_spirit(r_stage, fs.get("tier", 1)),
                    "refine_cost": _BC.calc_refine_cost(r_stage),
                    "temper_cost": _BC.calc_temper_cost(int(self._ensure_custom_sword(fs).get("temper_hits", 0)), r_stage),
                    "temper_cap": _BC.max_temper_hits_for_stage(r_stage),
                    "sword_art": {
                        **_BC.sword_art_tier_info(int(fs.get("sword_art_lv", 1))),
                        "xp": int(fs.get("sword_art_xp", 0)),
                        "next_xp": _BC.sword_art_xp_need(int(fs.get("sword_art_lv", 1))),
                    },
                    "forge_rewards": _calc_forge_rewards(r_stage),
                    "tier_name": SPIRIT_TIERS[t_idx]["name"],
                    "next_spirit_need": next_spec["need_spirit"] if next_spec else fs["spirit"],
                    "next_tier_name": next_spec["name"] if next_spec else "已达鸿蒙巅峰",
                    "bond_name": f"剑诀熟练 Lv.{max(1, int(fs.get('sword_art_lv', 1)))}",
                    "wisdom_name": _BC.sword_art_tier_info(int(fs.get("sword_art_lv", 1)))["tier_name"],
                    "speed_bonus": stats["speed_bonus"],
                },
                "events": st.get("events", []),
            },
        }


ENGINE = SwordWorldEngine()
_SESSION_LOCK = threading.Lock()
_SESSION_ENGINES: dict[str, SwordWorldEngine] = {"default": ENGINE}


def _normalize_email(raw: str) -> str:
    email = str(raw or "").strip().lower()
    if not email or len(email) > 120 or not _EMAIL_RE.match(email):
        raise ValueError("请输入有效的邮箱地址")
    return email


def _validate_password(raw: str) -> str:
    pw = str(raw or "")
    if len(pw) < 6 or len(pw) > 64:
        raise ValueError("密码长度需为 6~64 位")
    return pw


def _hash_password(password: str, salt_hex: str) -> str:
    return hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        bytes.fromhex(salt_hex),
        100_000,
    ).hex()


def _load_accounts_registry_unlocked() -> dict:
    if not ACCOUNTS_REGISTRY_FILE.exists():
        return {"by_email": {}}
    try:
        data = json.loads(ACCOUNTS_REGISTRY_FILE.read_text(encoding="utf-8"))
        if isinstance(data, dict) and isinstance(data.get("by_email"), dict):
            return data
    except Exception:
        pass
    return {"by_email": {}}


def _save_accounts_registry_unlocked(reg: dict) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    tmp = ACCOUNTS_REGISTRY_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(reg, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, ACCOUNTS_REGISTRY_FILE)


def _get_bound_email(account_id: str) -> str:
    aid = str(account_id or "").strip()
    if not aid:
        return ""
    with _ACCOUNTS_LOCK:
        reg = _load_accounts_registry_unlocked()
        for email, rec in reg.get("by_email", {}).items():
            if isinstance(rec, dict) and str(rec.get("account_id") or "") == aid:
                return str(rec.get("email") or email)
    return ""


def _register_or_bind_email(email: str, password: str, account_id: str) -> dict:
    clean_email = _normalize_email(email)
    clean_pw = _validate_password(password)
    aid = str(account_id or "").strip()
    if not aid:
        raise ValueError("账号标识无效")
    with _ACCOUNTS_LOCK:
        reg = _load_accounts_registry_unlocked()
        by_email = reg.setdefault("by_email", {})
        if clean_email in by_email:
            raise ValueError("该邮箱已注册，请直接登录或更换邮箱")
        for existing_email, rec in by_email.items():
            if isinstance(rec, dict) and str(rec.get("account_id") or "") == aid:
                raise ValueError(f"当前存档已绑定邮箱（{existing_email}）")
        salt_hex = secrets.token_hex(16)
        by_email[clean_email] = {
            "email": clean_email,
            "account_id": aid,
            "salt": salt_hex,
            "pw_hash": _hash_password(clean_pw, salt_hex),
            "created_at": round(time.time(), 3),
        }
        _save_accounts_registry_unlocked(reg)
        return dict(by_email[clean_email])


def _verify_email_login(email: str, password: str) -> dict:
    clean_email = _normalize_email(email)
    clean_pw = str(password or "")
    if not clean_pw:
        raise ValueError("请输入密码")
    with _ACCOUNTS_LOCK:
        reg = _load_accounts_registry_unlocked()
        rec = reg.get("by_email", {}).get(clean_email)
    if not isinstance(rec, dict):
        raise ValueError("该邮箱尚未注册，请先注册或使用游客体验")
    salt_hex = str(rec.get("salt") or "")
    expected = str(rec.get("pw_hash") or "")
    if not salt_hex or not expected:
        raise ValueError("账号凭证异常，请联系道友重置")
    actual = _hash_password(clean_pw, salt_hex)
    if not secrets.compare_digest(actual, expected):
        raise ValueError("邮箱或密码错误")
    return dict(rec)


def _flush_all_engines() -> None:
    with _SESSION_LOCK:
        engines = list(_SESSION_ENGINES.values())
    for eng in engines:
        eng.flush_save()


atexit.register(_flush_all_engines)


def _get_or_create_session_engine(account_id: str, display_name: str = "", fresh: bool = False) -> SwordWorldEngine:
    aid = SwordWorldEngine._sanitize_account_id(account_id)
    if not aid or aid == SID_LOGGED_OUT:
        aid = f"p_{secrets.token_hex(4)}"
        fresh = True
    save_path = SAVE_FILE if aid == "default" else SAVES_DIR / f"{aid}.json"
    with _SESSION_LOCK:
        existing = _SESSION_ENGINES.get(aid)
        if existing is not None and not fresh:
            existing.logged_out = False
            return existing
        if existing is not None and fresh:
            existing.flush_save()
        eng = SwordWorldEngine(account_id=aid, save_path=save_path, display_name=display_name, fresh=fresh)
        _SESSION_ENGINES[aid] = eng
        return eng


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt: str, *args) -> None:
        return

    def _read_sid_cookie(self) -> str:
        raw_cookie = self.headers.get("Cookie") or ""
        if not raw_cookie:
            return ""
        jar = SimpleCookie()
        try:
            jar.load(raw_cookie)
        except Exception:
            return ""
        morsel = jar.get(SID_COOKIE_NAME)
        return str(morsel.value).strip() if morsel else ""

    @staticmethod
    def _cookie_header(sid: str) -> str:
        return f"{SID_COOKIE_NAME}={sid}; Path=/; Max-Age=2592000; SameSite=Lax; HttpOnly"

    def _resolve_multi_engine(self) -> tuple[SwordWorldEngine | None, str | None]:
        """Returns (engine_or_None_if_logged_out, new_cookie_sid_or_None)."""
        sid = self._read_sid_cookie()
        if sid == SID_LOGGED_OUT:
            return None, None
        if not sid:
            new_sid = f"p_{secrets.token_hex(4)}"
            eng = _get_or_create_session_engine(new_sid, fresh=True)
            return eng, new_sid
        clean = SwordWorldEngine._sanitize_account_id(sid)
        if not clean:
            new_sid = f"p_{secrets.token_hex(4)}"
            eng = _get_or_create_session_engine(new_sid, fresh=True)
            return eng, new_sid
        eng = _get_or_create_session_engine(clean, fresh=False)
        return eng, (clean if clean != sid else None)

    def _send_json(self, code: int, obj: dict, set_sid: str | None = None) -> None:
        raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        accept_enc = (self.headers.get("Accept-Encoding") or "").lower()
        use_gzip = ("gzip" in accept_enc) and (len(raw) > 1024)
        payload = gzip.compress(raw, compresslevel=5) if use_gzip else raw
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        if set_sid is not None:
            self.send_header("Set-Cookie", self._cookie_header(set_sid))
        if use_gzip:
            self.send_header("Content-Encoding", "gzip")
            self.send_header("Vary", "Accept-Encoding")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def _proxy(self, method: str) -> None:
        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(length) if length > 0 else None
        req = urllib.request.Request(UPSTREAM + self.path, data=body, method=method)
        for h in ("Content-Type", "Cookie", "X-MirIdle-Request"):
            if self.headers.get(h):
                req.add_header(h, self.headers.get(h))
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                data = resp.read()
                self.send_response(resp.status)
                for k, v in resp.headers.items():
                    if k.lower() in ("content-type", "set-cookie", "cache-control"):
                        self.send_header(k, v)
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
        except urllib.error.HTTPError as e:
            data = e.read()
            self.send_response(e.code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        except Exception as e:
            self._send_json(502, {"ok": False, "error": f"上游服务暂不可达：{e}"})

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/independent/"):
            if UPSTREAM:
                return self._proxy("GET")
            if parsed.path == "/api/independent/session":
                if MULTI_SESSION:
                    eng, new_sid = self._resolve_multi_engine()
                    if eng is None:
                        pub_accs = ENGINE.list_accounts() if (os.environ.get("SWORDIDLE_LOCAL_DEV") == "1") else []
                        return self._send_json(200, {
                            "ok": True,
                            "authenticated": False,
                            "accounts": pub_accs,
                        })
                    return self._send_json(200, eng.snapshot(), set_sid=new_sid)
                if ENGINE.logged_out:
                    return self._send_json(200, {
                        "ok": True,
                        "authenticated": False,
                        "accounts": ENGINE.list_accounts(),
                    })
                return self._send_json(200, ENGINE.snapshot())
            return self._send_json(404, {"ok": False, "error": "未知接口"})

        rel = "index.html" if parsed.path in ("/", "") else parsed.path.lstrip("/")
        target = (FRONTEND / rel).resolve()
        if not str(target).startswith(str(FRONTEND.resolve())) or not target.is_file():
            self.send_error(404, "Not Found")
            return
        raw, gz, mime = _get_static_cached(target)
        accept_enc = (self.headers.get("Accept-Encoding") or "").lower()
        use_gzip = ("gzip" in accept_enc) and (gz is not None)
        payload = gz if use_gzip else raw
        self.send_response(200)
        self.send_header(
            "Content-Type",
            f"{mime}; charset=utf-8"
            if mime.startswith("text/") or mime in ("application/javascript", "application/json", "image/svg+xml")
            else mime,
        )
        if parsed.path.startswith("/vendor/") or parsed.path.startswith("/assets/"):
            self.send_header("Cache-Control", "public, max-age=86400")
        elif target.suffix == ".html":
            self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        else:
            self.send_header("Cache-Control", "no-cache")
        if gz is not None:
            self.send_header("Vary", "Accept-Encoding")
        if use_gzip:
            self.send_header("Content-Encoding", "gzip")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_HEAD(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/independent/"):
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            return
        rel = "index.html" if parsed.path in ("/", "") else parsed.path.lstrip("/")
        target = (FRONTEND / rel).resolve()
        if not str(target).startswith(str(FRONTEND.resolve())) or not target.is_file():
            self.send_error(404, "Not Found")
            return
        raw, gz, mime = _get_static_cached(target)
        self.send_response(200)
        self.send_header("Content-Type", f"{mime}; charset=utf-8" if mime.startswith("text/") or mime in ("application/javascript", "application/json", "image/svg+xml") else mime)
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/independent/"):
            if UPSTREAM:
                return self._proxy("POST")
            length = int(self.headers.get("Content-Length") or 0)
            raw_body = self.rfile.read(length).decode("utf-8") if length > 0 else ""
            try:
                body = json.loads(raw_body or "{}")
            except Exception:
                return self._send_json(400, {"ok": False, "error": "请求体格式无效"})
            if not isinstance(body, dict):
                body = {}
            if parsed.path == "/api/independent/logout":
                if MULTI_SESSION:
                    sid = self._read_sid_cookie()
                    with _SESSION_LOCK:
                        cur_eng = _SESSION_ENGINES.get(sid)
                    if cur_eng:
                        cur_eng.flush_save()
                    pub_accs_lo = ENGINE.list_accounts() if (os.environ.get("SWORDIDLE_LOCAL_DEV") == "1") else []
                    return self._send_json(
                        200,
                        {"ok": True, "authenticated": False, "accounts": pub_accs_lo},
                        set_sid=SID_LOGGED_OUT,
                    )
                return self._send_json(200, ENGINE.logout())
            if parsed.path == "/api/independent/register":
                try:
                    req_email = str(body.get("email") or "")
                    req_pw = str(body.get("password") or "")
                    req_name = str(body.get("username") or body.get("name") or "").strip()[:12]
                    new_aid = f"u_{secrets.token_hex(5)}"
                    _register_or_bind_email(req_email, req_pw, new_aid)
                    if MULTI_SESSION:
                        eng = _get_or_create_session_engine(new_aid, display_name=req_name, fresh=True)
                        if req_name:
                            eng.state["name"] = req_name
                        eng.flush_save()
                        return self._send_json(200, eng.snapshot(), set_sid=eng.account_id)
                    snap = ENGINE.switch_account(account_id=new_aid, display_name=req_name, fresh=True)
                    return self._send_json(200, snap)
                except ValueError as e:
                    return self._send_json(400, {"ok": False, "error": str(e)})
            if parsed.path == "/api/independent/email_login":
                try:
                    req_email = str(body.get("email") or "")
                    req_pw = str(body.get("password") or "")
                    rec = _verify_email_login(req_email, req_pw)
                    target_aid = str(rec.get("account_id") or "")
                    if MULTI_SESSION:
                        eng = _get_or_create_session_engine(target_aid, fresh=False)
                        return self._send_json(200, eng.snapshot(), set_sid=eng.account_id)
                    snap = ENGINE.switch_account(account_id=target_aid, fresh=False)
                    return self._send_json(200, snap)
                except ValueError as e:
                    return self._send_json(400, {"ok": False, "error": str(e)})
            if parsed.path == "/api/independent/bind_guest":
                try:
                    req_email = str(body.get("email") or "")
                    req_pw = str(body.get("password") or "")
                    if MULTI_SESSION:
                        eng, new_sid = self._resolve_multi_engine()
                        if eng is None:
                            return self._send_json(401, {"ok": False, "error": "请先进入游客存档再绑定邮箱"})
                        _register_or_bind_email(req_email, req_pw, eng.account_id)
                        eng.flush_save()
                        return self._send_json(200, eng.snapshot(), set_sid=new_sid or eng.account_id)
                    _register_or_bind_email(req_email, req_pw, ENGINE.account_id)
                    ENGINE.flush_save()
                    return self._send_json(200, ENGINE.snapshot())
                except ValueError as e:
                    return self._send_json(400, {"ok": False, "error": str(e)})
            if parsed.path == "/api/independent/login":
                if MULTI_SESSION:
                    req_aid = SwordWorldEngine._sanitize_account_id(str(body.get("account_id") or ""))
                    req_name = str(body.get("username") or body.get("name") or "").strip()[:12]
                    is_fresh = bool(body.get("fresh", False))
                    caller_sid = self._read_sid_cookie()
                    if req_aid:
                        target_aid = req_aid
                    elif req_name:
                        target_aid = SwordWorldEngine._slug_from_name(req_name)
                    else:
                        target_aid = f"p_{secrets.token_hex(4)}"
                        is_fresh = True
                    # Security: email-bound accounts MUST authenticate via /email_login (never passwordless /login)
                    if _get_bound_email(target_aid):
                        return self._send_json(403, {"ok": False, "error": "该存档已绑定邮箱，请使用邮箱+密码登录"})
                    # Security: block fresh=True from wiping another existing account's save!
                    target_exists = (
                        (target_aid == "default" and SAVE_FILE.exists())
                        or (SAVES_DIR / f"{target_aid}.json").exists()
                        or (target_aid in _SESSION_ENGINES)
                    )
                    if is_fresh and target_exists and caller_sid != target_aid:
                        if req_aid:
                            return self._send_json(403, {"ok": False, "error": "禁止覆盖他人已有存档，请新建游客存档或使用邮箱注册"})
                        target_aid = f"p_{secrets.token_hex(4)}"
                    eng = _get_or_create_session_engine(target_aid, display_name=req_name, fresh=is_fresh)
                    if req_name and not eng.state.get("name"):
                        eng.state["name"] = req_name
                    return self._send_json(200, eng.snapshot(), set_sid=eng.account_id)
                req_aid_s = SwordWorldEngine._sanitize_account_id(str(body.get("account_id") or ""))
                if req_aid_s and _get_bound_email(req_aid_s):
                    return self._send_json(403, {"ok": False, "error": "该存档已绑定邮箱，请使用邮箱+密码登录"})
                return self._send_json(
                    200,
                    ENGINE.switch_account(
                        account_id=str(body.get("account_id") or ""),
                        display_name=str(body.get("username") or body.get("name") or ""),
                        fresh=bool(body.get("fresh", False)),
                    ),
                )
            if parsed.path == "/api/independent/guest":
                if MULTI_SESSION:
                    is_fresh = bool(body.get("fresh", False))
                    sid = self._read_sid_cookie()
                    if is_fresh or not sid or sid == SID_LOGGED_OUT:
                        target_aid = f"p_{secrets.token_hex(4)}"
                        eng = _get_or_create_session_engine(
                            target_aid,
                            display_name=str(body.get("username") or body.get("name") or ""),
                            fresh=True,
                        )
                    else:
                        eng = _get_or_create_session_engine(sid, fresh=False)
                    return self._send_json(200, eng.snapshot(), set_sid=eng.account_id)
                if bool(body.get("fresh", False)):
                    return self._send_json(
                        200,
                        ENGINE.switch_account(
                            display_name=str(body.get("username") or body.get("name") or ""),
                            fresh=True,
                        ),
                    )
                ENGINE.logged_out = False
                return self._send_json(200, ENGINE.snapshot())
            if parsed.path in ("/api/independent/world/action", "/api/independent/action"):
                try:
                    if MULTI_SESSION:
                        eng, new_sid = self._resolve_multi_engine()
                        if eng is None:
                            return self._send_json(401, {"ok": False, "error": "请先登录道号再进行修仙操作"})
                        snap, issue, extra = eng.action(body)
                        if issue:
                            snap["issue"] = issue
                            snap["message"] = issue
                        if extra:
                            snap.update(extra)
                        return self._send_json(200, snap, set_sid=new_sid)
                    snap, issue, extra = ENGINE.action(body)
                    if issue:
                        snap["issue"] = issue
                        snap["message"] = issue
                    if extra:
                        snap.update(extra)
                    return self._send_json(200, snap)
                except ValueError as e:
                    return self._send_json(400, {"ok": False, "error": str(e)})
        self._send_json(404, {"ok": False, "error": "未知接口"})


def main() -> None:
    srv = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    mode = (
        f"代理模式 -> {UPSTREAM}"
        if UPSTREAM
        else ("公网多人独立存档模式" if MULTI_SESSION else "独立模式（本地存档）")
    )
    print(f"[SwordIdle] 一剑问道已启动：http://127.0.0.1:{PORT}/ ({mode})")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        _flush_all_engines()
        srv.server_close()


if __name__ == "__main__":
    main()
