"""
SwordIdle (墨鱼修仙) — 江湖活人陪玩引擎 (jianghu_bots.py · sw172)

为单机/小服玩家营造真实鲜活的仙侠江湖氛围：
1. 20 位性格鲜明、境界跨度完整（炼体 → 渡劫）的常驻江湖道友；
2. 服务端自然节奏的同城传音 / 江湖闲聊 + 玩家发言/拱手/问好/切磋后的实时智能接话；
3. 历练大厅 4 支常驻江湖剑队（不同境界段，可随时一键加入陪刷享真实组队修为加成，单刷依然 100% 独行）；
4. 排行榜（境界/战力/百艺/宗门）与全服神兵榜真实江湖竞争生态；
5. 动态呼吸式在线人数与时间演进修为成长。
"""
from __future__ import annotations

import math
import random
import secrets
import threading
import time
from typing import Any

_LOCK = threading.Lock()
_LAST_AUTO_CHAT_TS = 0.0
_NEXT_AUTO_CHAT_GAP = 42.0
_PENDING_REPLIES: list[dict[str, Any]] = []
_BOOT_SEEDED = False

# 20 位常驻江湖道友（前 6 位与 PC 主城 3D 同城道友一一对应，使用真实衣橱装扮并同步频道传音气泡！）
JIANGHU_ROSTER: list[dict[str, Any]] = [
    {"id": "jh_01", "name": "青衫听雨", "stage": 0, "sub": 5, "power": 420,    "forge": 2,  "sect_id": "sect_qingyun",  "sect_name": "青云剑宗",   "role_label": "青霜剑", "best_skill": "采药 Lv.14", "life_tot": 48,  "color": "#2b6b5c", "area": "0:稻草人",   "skin": "river",     "dyes": [0, 0, 0, 0, 0]},
    {"id": "jh_02", "name": "墨竹剑客", "stage": 1, "sub": 2, "power": 1180,   "forge": 4,  "sect_id": "sect_qingyun",  "sect_name": "青云剑宗",   "role_label": "天雷剑", "best_skill": "锻器 Lv.18", "life_tot": 64,  "color": "#3b5878", "area": "1:黑风妖卒", "skin": "bamboo",    "dyes": [0, 0, 0, 0, 0]},
    {"id": "jh_03", "name": "云溪小道", "stage": 0, "sub": 3, "power": 260,    "forge": 1,  "sect_id": "sect_xiaoyao",  "sect_name": "逍遥散仙盟", "role_label": "灵泉剑", "best_skill": "垂钓 Lv.11", "life_tot": 32,  "color": "#4d6f56", "area": "0:蛤蟆",     "skin": "jadepeak",  "dyes": [0, 0, 0, 0, 0]},
    {"id": "jh_04", "name": "疏影横斜", "stage": 1, "sub": 6, "power": 2350,   "forge": 7,  "sect_id": "sect_danxia",   "sect_name": "丹霞药谷",   "role_label": "霜莲剑", "best_skill": "炼丹 Lv.24", "life_tot": 88,  "color": "#7a4a5e", "area": "1:潭蛇精",   "skin": "camellia",  "dyes": [0, 0, 0, 0, 0]},
    {"id": "jh_05", "name": "孤舟蓑笠", "stage": 2, "sub": 1, "power": 4680,   "forge": 10, "sect_id": "sect_hanyuan",  "sect_name": "寒渊剑派",   "role_label": "玄岳剑", "best_skill": "垂钓 Lv.32", "life_tot": 115, "color": "#566473", "area": "2:古冢剑骨", "skin": "snowfall",  "dyes": [0, 0, 0, 0, 0]},
    {"id": "jh_06", "name": "问剑南山", "stage": 1, "sub": 4, "power": 1720,   "forge": 5,  "sect_id": "sect_tiangong", "sect_name": "天工铸剑阁", "role_label": "烈阳剑", "best_skill": "采矿 Lv.21", "life_tot": 76,  "color": "#8f5236", "area": "1:黑风妖卒", "skin": "magpie",    "dyes": [0, 0, 0, 0, 0]},
    {"id": "jh_07", "name": "清风徐来", "stage": 0, "sub": 7, "power": 640,    "forge": 3,  "sect_id": "sect_danxia",   "sect_name": "丹霞药谷",   "role_label": "疾风剑", "best_skill": "炼丹 Lv.15", "life_tot": 54,  "color": "#2f6d6a", "area": "0:多钩猫",   "skin": "mist",      "dyes": [0, 0, 0, 0, 0]},
    {"id": "jh_08", "name": "沧溟客",   "stage": 2, "sub": 5, "power": 7850,   "forge": 14, "sect_id": "sect_taixu",    "sect_name": "太虚星宫",   "role_label": "太虚剑", "best_skill": "锻器 Lv.35", "life_tot": 142, "color": "#42526b", "area": "2:引魂灯",   "skin": "sirocco",   "dyes": [0, 0, 0, 0, 0]},
    {"id": "jh_09", "name": "踏雪寻梅", "stage": 0, "sub": 4, "power": 350,    "forge": 2,  "sect_id": "sect_xiaoyao",  "sect_name": "逍遥散仙盟", "role_label": "冰魄剑", "best_skill": "采药 Lv.12", "life_tot": 41,  "color": "#6b4c70", "area": "0:稻草人",   "skin": "crescent",  "dyes": [0, 0, 0, 0, 0]},
    {"id": "jh_10", "name": "竹林听风", "stage": 2, "sub": 3, "power": 6120,   "forge": 12, "sect_id": "sect_qingyun",  "sect_name": "青云剑宗",   "role_label": "青莲剑", "best_skill": "灵膳 Lv.29", "life_tot": 126, "color": "#356652", "area": "2:古冢剑骨", "skin": "butterfly", "dyes": [0, 0, 0, 0, 0]},
    {"id": "jh_11", "name": "赤霞真人", "stage": 3, "sub": 4, "power": 18600,  "forge": 19, "sect_id": "sect_danxia",   "sect_name": "丹霞药谷",   "role_label": "赤霄剑", "best_skill": "炼丹 Lv.46", "life_tot": 205, "color": "#a83226", "area": "3:阴煞尸傀", "skin": "ember",     "dyes": [0, 0, 0, 0, 0]},
    {"id": "jh_12", "name": "玄霜剑主", "stage": 3, "sub": 8, "power": 26400,  "forge": 23, "sect_id": "sect_hanyuan",  "sect_name": "寒渊剑派",   "role_label": "玄霜剑", "best_skill": "锻器 Lv.51", "life_tot": 236, "color": "#2f5f88", "area": "3:铜甲兜虫", "skin": "mist",      "dyes": [1, 1, 0, 0, 1]},
    {"id": "jh_13", "name": "太虚散人", "stage": 4, "sub": 3, "power": 48900,  "forge": 28, "sect_id": "sect_taixu",    "sect_name": "太虚星宫",   "role_label": "星陨剑", "best_skill": "炼金 Lv.58", "life_tot": 282, "color": "#58488a", "area": "4:赤炎古魔", "skin": "jadepeak",  "dyes": [2, 2, 0, 0, 0]},
    {"id": "jh_14", "name": "青莲居士", "stage": 3, "sub": 2, "power": 14200,  "forge": 17, "sect_id": "sect_qingyun",  "sect_name": "青云剑宗",   "role_label": "青莲剑", "best_skill": "采药 Lv.44", "life_tot": 188, "color": "#2c7361", "area": "3:阴煞尸傀", "skin": "lotus",     "dyes": [0, 0, 0, 0, 0]},
    {"id": "jh_15", "name": "北溟鱼",   "stage": 2, "sub": 8, "power": 10400,  "forge": 15, "sect_id": "sect_xiaoyao",  "sect_name": "逍遥散仙盟", "role_label": "寒渊剑", "best_skill": "寻宝 Lv.39", "life_tot": 162, "color": "#3d6a78", "area": "2:赤耳夜蝠", "skin": "sandstar",  "dyes": [0, 0, 0, 0, 0]},
    {"id": "jh_16", "name": "寒江雪",   "stage": 4, "sub": 7, "power": 69200,  "forge": 33, "sect_id": "sect_hanyuan",  "sect_name": "寒渊剑派",   "role_label": "霜天剑", "best_skill": "锻器 Lv.64", "life_tot": 324, "color": "#456880", "area": "4:焦尾蝎",   "skin": "snowfall",  "dyes": [1, 1, 1, 0, 1]},
    {"id": "jh_17", "name": "南柯一梦", "stage": 5, "sub": 2, "power": 118000, "forge": 40, "sect_id": "sect_taixu",    "sect_name": "太虚星宫",   "role_label": "混元剑", "best_skill": "炼丹 Lv.72", "life_tot": 388, "color": "#6e5282", "area": "5:太虚石魔", "skin": "phoenix",   "dyes": [0, 0, 0, 0, 0]},
    {"id": "jh_18", "name": "白衣渡江", "stage": 5, "sub": 6, "power": 162000, "forge": 45, "sect_id": "sect_qingyun",  "sect_name": "青云剑宗",   "role_label": "万剑归", "best_skill": "锻器 Lv.78", "life_tot": 426, "color": "#2f5d52", "area": "5:望月枭",   "skin": "jadepeak",  "dyes": [0, 0, 0, 0, 0]},
    {"id": "jh_19", "name": "紫霄长老", "stage": 6, "sub": 4, "power": 285000, "forge": 54, "sect_id": "sect_tiangong", "sect_name": "天工铸剑阁", "role_label": "紫霄雷", "best_skill": "炼金 Lv.85", "life_tot": 495, "color": "#8b3a2e", "area": "6:鸿蒙妖龙", "skin": "sun",       "dyes": [0, 0, 0, 0, 0]},
    {"id": "jh_20", "name": "星河剑圣", "stage": 7, "sub": 3, "power": 520000, "forge": 66, "sect_id": "sect_taixu",    "sect_name": "太虚星宫",   "role_label": "阴阳剑", "best_skill": "百艺 Lv.92", "life_tot": 560, "color": "#9e7528", "area": "7:九霄雷灵", "skin": "sun",       "dyes": [2, 2, 0, 0, 0]},
]

_STAGE_REALM_NAMES = ["炼体境", "炼气境", "筑基境", "金丹境", "元婴境", "化神境", "炼虚境", "合体境", "大乘境", "渡劫境"]
_CN_NUM = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二"]

# 4 支常驻江湖陪刷剑队（各境界段均有，玩家可在【历练 → 组队】直接点击加入陪刷并享受组队修为加成）
JIANGHU_SQUAD_TEMPLATES: list[dict[str, Any]] = [
    {
        "room_code": "竹海-青衫",
        "target_area": "0:稻草人",
        "member_ids": ["jh_01", "jh_03", "jh_09"],
    },
    {
        "room_code": "寒潭-问剑",
        "target_area": "1:黑风妖卒",
        "member_ids": ["jh_02", "jh_06", "jh_04"],
    },
    {
        "room_code": "剑冢-孤舟",
        "target_area": "2:古冢剑骨",
        "member_ids": ["jh_05", "jh_10", "jh_08"],
    },
    {
        "room_code": "石阵-赤霞",
        "target_area": "3:阴煞尸傀",
        "member_ids": ["jh_11", "jh_14"],
    },
]

_AMBIENT_LINES: list[tuple[str, str, str]] = [
    ("jh_01", "nearby", "刚采完一轮灵草，材料直接进灵仓不用翻包裹太舒服了~"),
    ("jh_02", "world",  "幽篁竹海与墨溪寒潭组队刷怪中，房号 #寒潭-问剑，缺 2 位道友蹭加成！"),
    ("jh_03", "nearby", "在墨溪码头钓了半天鱼，顺便悟了一点剑意，惬意~"),
    ("jh_04", "nearby", "刚在洞府炼出两颗宝品聚气丹，准备今晚冲炼气七层！"),
    ("jh_05", "world",  "古剑冢单刷太孤单，我开了 #剑冢-孤舟 队，筑基道友直接点加入一起刷"),
    ("jh_06", "nearby", "老渔翁剑铺这把剑坯淬到 +5 了，伤害肉眼可见涨了一截"),
    ("jh_07", "world",  "各位师兄安好，刚把八卦盘同仪四象点通，伤害猛涨！"),
    ("jh_08", "world",  "太虚石阵的盘角岩羊掉的精铁真不错，准备凑齐四件太虚套"),
    ("jh_09", "nearby", "新手村苔角灵鹿现在温和多了，单刷一点也不掉血哈哈"),
    ("jh_10", "world",  "刚打完青竹妖王协作秘境，五人自动放技+手动补刀二十秒就斩了，爽！"),
    ("jh_11", "world",  "⚡ 传闻：刚在洞府用宝品灵引开炉，差点冲出天地级神兵！差一点点"),
    ("jh_12", "sect",   "宗门藏经阁的青云引气诀加全玩法修为，同门记得每天换贡献点满~"),
    ("jh_01", "sect",   "同门师兄弟们安好！今日聚灵大殿灵气充沛，祝大家早日破境！"),
    ("jh_04", "sect",   "丹霞同门需要灵草炼丹的可以排个智能作息，先采后炼不断档~"),
    ("jh_08", "sect",   "太虚同门今日宗门俸禄别忘了领，顺便捐点余料升藏剑阁！"),
    ("jh_06", "sect",   "天工同门都在打什么神兵呀，我刚熔完一炉秘银锭准备开炉！"),
    ("jh_03", "sect",   "逍遥盟的道友们慢修不卷，挂机垂钓也挺快活哈哈~"),
    ("jh_15", "world",  "寻宝堪舆挖出个青铜古匣，开出一枚珍品灵引，血赚！"),
    ("jh_16", "world",  "渡元婴雷劫前记得攒几颗护脉丹，或者喊道友护道稳妥得多"),
    ("jh_18", "world",  "白衣执剑行山海，各位道友今日修行可还顺遂？"),
]

_BOOT_LINES: list[tuple[str, str, str]] = [
    ("jh_01", "nearby", "各位道友安好！今日风清云淡，正是采药砺剑好时节~"),
    ("jh_04", "nearby", "刚在洞府开炉炼出一炉上品聚气丹，祝同道破境顺利！"),
    ("jh_02", "world",  "我在【历练 → 组队】开了 #寒潭-问剑，想蹭组队修为加成的道友直接加入！"),
    ("jh_10", "world",  "刚把青竹秘境妖王斩了，队友自动放盾回血真省心哈哈"),
    ("jh_01", "sect",   "同门安好！青云剑宗聚灵大殿香火正旺，每日俸禄记得领哦~"),
    ("jh_08", "sect",   "太虚同门今日可顺遂？挂机前记得用智能作息排好采炼斩妖~"),
    ("jh_04", "sect",   "丹霞药谷炉火正旺，各位同门今日炼丹手气如何？"),
    ("jh_06", "sect",   "天工同门安好，今日准备熔锭锻器的记得先查灵仓余料！"),
    ("jh_05", "sect",   "寒渊同门请了，静水寒潭藏剑骨，稳步修行莫急躁~"),
    ("jh_03", "sect",   "逍遥盟诸位道友安好，佛系挂机垂钓自成仙~"),
]

_EMOTE_REPLIES: dict[str, list[tuple[str, str]]] = {
    "bow": [
        ("jh_01", "@{player} 拱手还礼！见过道友，仙途漫漫，愿君一剑长青~"),
        ("jh_05", "@{player} 道友有礼了，今日剑意颇盛啊！"),
        ("jh_10", "@{player} 师兄请了，可要同往历练刷一波妖兽？"),
    ],
    "greet": [
        ("jh_03", "@{player} 道友安好！刚从灵田收完草药，正准备去斩妖~"),
        ("jh_07", "@{player} 哈哈你好呀！一起挂机摸鱼修仙~"),
        ("jh_04", "@{player} 道友早安，祝今日出仙品法宝！"),
    ],
    "spar": [
        ("jh_02", "@{player} 好胆识！待我温养完飞剑，改日升仙台畔一较高下！"),
        ("jh_06", "@{player} 哈哈接你三招！道友这剑势凌厉得很呐"),
        ("jh_08", "@{player} 点到为止，切磋最能磨砺剑意，随时奉陪！"),
    ],
}

_KEYWORD_REPLIES: list[tuple[tuple[str, ...], list[tuple[str, str]]]] = [
    (("组队", "带", "来人", "刷", "队", "副本", "秘境"), [
        ("jh_02", "@{player} 来呀！我在【历练 → 组队】开了 #寒潭-问剑，点一下直接进队一起刷~"),
        ("jh_01", "@{player} 炼体道友可以进我的 #竹海-青衫 队，一起蹭 +20% 修为加成！"),
        ("jh_05", "@{player} 筑基以上来 #剑冢-孤舟，人齐了刷得飞快！"),
    ]),
    (("渡劫", "突破", "雷劫", "护道", "破境"), [
        ("jh_11", "@{player} 渡劫前记得备齐护脉丹和渡劫丹，胜率拉高再上升仙台！"),
        ("jh_16", "@{player} 祝道友一举破境！雷劫落剑时稳住心神就行~"),
    ]),
    (("开炉", "灵引", "天地", "锻造", "炼丹", "装备"), [
        ("jh_04", "@{player} 四司适合日常批量挂机，想冲天地级铭刻法号就去【洞府 → 开炉】塞宝品/仙品灵引！"),
        ("jh_12", "@{player} 锻造点一下装备图标就能看凡品到天地级全属性对比，挑顺手的造~"),
    ]),
    (("八卦", "卦点", "加点"), [
        ("jh_07", "@{player} 筑基就能点同仪另一半四象了，外圈十二地支也都能点，按自己流派选就行！"),
    ]),
    (("你好", "哈喽", "在吗", "有人", "活人", "早", "晚安"), [
        ("jh_01", "@{player} 在呢在呢！刚收完一波灵草，道友现在修到哪一境啦？"),
        ("jh_09", "@{player} 有人呀~ 都在默默挂机打怪炼丹呢哈哈"),
    ]),
]

_FALLBACK_REPLIES: list[tuple[str, str]] = [
    ("jh_01", "@{player} 所言极是，咱们稳扎稳打一步步修上去~"),
    ("jh_04", "@{player} 哈哈道友说得在理，先喝口茶看飞剑自动斩妖！"),
    ("jh_08", "@{player} 同道中人！仙途漫漫，慢慢养剑才有味道。"),
    ("jh_10", "@{player} 收到~ 祝道友今日鸿运当头，连出极品！"),
]

_ROSTER_BY_ID: dict[str, dict[str, Any]] = {b["id"]: b for b in JIANGHU_ROSTER}


def _realm_label(stage: int, sub: int) -> str:
    st_nm = _STAGE_REALM_NAMES[max(0, min(len(_STAGE_REALM_NAMES) - 1, stage))]
    sub_cn = _CN_NUM[max(0, min(len(_CN_NUM) - 1, sub - 1))]
    return f"{st_nm}·{sub_cn}层"


def active_bot_count(now: float | None = None) -> int:
    """Gentle time-of-day breathing online companion count (11..18)."""
    ts = time.time() if now is None else float(now)
    wave = math.sin(ts / 900.0) * 2.5 + math.cos(ts / 370.0) * 1.2
    return max(11, min(18, int(round(14.5 + wave))))


def find_bot_by_name(name: str) -> dict[str, Any] | None:
    nm = str(name or "").strip()
    if not nm:
        return None
    for b in JIANGHU_ROSTER:
        if b["name"] == nm:
            return b
    return None


def _make_chat_msg(
    bot_id: str,
    text: str,
    now: float,
    channel: str = "nearby",
    sect_id: str = "",
    target_id: str = "",
    target_name: str = "",
) -> dict[str, Any]:
    b = _ROSTER_BY_ID.get(bot_id) or JIANGHU_ROSTER[0]
    ch = channel if channel in ("nearby", "world", "sect", "whisper") else "nearby"
    sid = sect_id or (b.get("sect_id") or "") if ch == "sect" else ""
    return {
        "id": f"jh_{int(now * 1000)}_{secrets.token_hex(2)}",
        "sender_id": b["id"],
        "name": b["name"],
        "realm": _realm_label(b["stage"], b["sub"]),
        "text": str(text)[:64],
        "channel": ch,
        "sect_id": sid,
        "target_id": str(target_id or ""),
        "target_name": str(target_name or ""),
        "emote": "",
        "is_bot": True,
        "ts": round(now, 2),
    }


def tick_jianghu_chat(world_chat_log: list[dict[str, Any]], now: float | None = None) -> None:
    """Ensure initial Jianghu chatter exists across channels, deliver scheduled replies, and emit ambient chat."""
    global _LAST_AUTO_CHAT_TS, _NEXT_AUTO_CHAT_GAP, _BOOT_SEEDED
    ts = time.time() if now is None else float(now)

    with _LOCK:
        # 1. Seed lively initial messages once on server boot if chat log is empty
        if not _BOOT_SEEDED and len(world_chat_log) == 0:
            _BOOT_SEEDED = True
            base_t = ts - 220.0
            for idx, (bid, ch, line) in enumerate(_BOOT_LINES):
                world_chat_log.append(_make_chat_msg(bid, line, base_t + idx * 18.0, channel=ch))
            _LAST_AUTO_CHAT_TS = ts - 18.0
            _NEXT_AUTO_CHAT_GAP = random.uniform(36.0, 62.0)

        # 2. Deliver any scheduled interactive replies to real player messages
        due = [r for r in _PENDING_REPLIES if float(r["deliver_at"]) <= ts]
        if due:
            _PENDING_REPLIES[:] = [r for r in _PENDING_REPLIES if float(r["deliver_at"]) > ts]
            for r in due:
                world_chat_log.append(_make_chat_msg(
                    r["bot_id"],
                    r["text"],
                    ts,
                    channel=str(r.get("channel") or "nearby"),
                    sect_id=str(r.get("sect_id") or ""),
                    target_id=str(r.get("target_id") or ""),
                    target_name=str(r.get("target_name") or ""),
                ))

        # 3. Periodic organic Jianghu ambient chatter (~45-75s interval)
        if _LAST_AUTO_CHAT_TS <= 0.0:
            _LAST_AUTO_CHAT_TS = ts
        elif (ts - _LAST_AUTO_CHAT_TS) >= _NEXT_AUTO_CHAT_GAP:
            _LAST_AUTO_CHAT_TS = ts
            _NEXT_AUTO_CHAT_GAP = random.uniform(45.0, 78.0)
            recent_texts = {str(m.get("text") or "") for m in world_chat_log[-10:]}
            pool = [x for x in _AMBIENT_LINES if x[2] not in recent_texts] or _AMBIENT_LINES
            bid, ch, line = random.choice(pool)
            world_chat_log.append(_make_chat_msg(bid, line, ts, channel=ch))

        if len(world_chat_log) > 80:
            del world_chat_log[:-80]


def schedule_player_reply(
    player_name: str,
    text: str,
    emote: str = "",
    now: float | None = None,
    channel: str = "nearby",
    player_id: str = "",
    sect_id: str = "",
    target_name: str = "",
) -> None:
    """Queue a warm, natural Jianghu companion reply in the matching channel (nearby/world/sect/whisper)."""
    ts = time.time() if now is None else float(now)
    p_nm = str(player_name or "道友")[:10]
    clean = str(text or "").strip()
    ch = channel if channel in ("nearby", "world", "sect", "whisper") else "nearby"

    # Whisper channel: reply only if the target is a Jianghu companion
    if ch == "whisper":
        t_bot = find_bot_by_name(target_name)
        if t_bot is None:
            return
        reply_pool = [
            f"私信收到啦！{p_nm}道友放心，随时可以约我一起组队刷怪~",
            f"哈哈 {p_nm}道友找我有事？刚收完一轮灵仓，正闲着呢！",
            f"{p_nm}道友言重了，仙途漫漫互相照应是应该的~",
        ]
        for kws, replies in _KEYWORD_REPLIES:
            if any(k in clean for k in kws):
                reply_pool = [r[1].replace("@{player} ", "").format(player=p_nm) for r in replies]
                break
        with _LOCK:
            if len(_PENDING_REPLIES) >= 3:
                return
            _PENDING_REPLIES.append({
                "bot_id": t_bot["id"],
                "text": random.choice(reply_pool)[:64],
                "channel": "whisper",
                "target_id": str(player_id or ""),
                "target_name": p_nm,
                "deliver_at": ts + random.uniform(1.4, 2.6),
            })
        return

    # Sect channel: pick a companion from the same sect
    if ch == "sect":
        sect_bots = [b for b in JIANGHU_ROSTER if b.get("sect_id") == sect_id] if sect_id else []
        speaker = random.choice(sect_bots) if sect_bots else JIANGHU_ROSTER[0]
        sect_replies = [
            f"@{p_nm} 同门安好！今日宗门聚灵与藏经阁心法记得兼顾哦~",
            f"@{p_nm} 收到师兄！一起把咱们宗门推上全服榜首！",
            f"@{p_nm} 同门有礼了，缺人刷怪随时喊一声，咱们结伴同去！",
        ]
        for kws, replies in _KEYWORD_REPLIES:
            if any(k in clean for k in kws):
                sect_replies = [r[1].format(player=p_nm) for r in replies]
                break
        with _LOCK:
            if len(_PENDING_REPLIES) >= 3:
                return
            _PENDING_REPLIES.append({
                "bot_id": speaker["id"],
                "text": random.choice(sect_replies)[:64],
                "channel": "sect",
                "sect_id": str(sect_id or speaker.get("sect_id") or ""),
                "deliver_at": ts + random.uniform(1.6, 3.0),
            })
        return

    chosen: tuple[str, str] | None = None
    if emote and emote in _EMOTE_REPLIES:
        chosen = random.choice(_EMOTE_REPLIES[emote])
    else:
        for kws, replies in _KEYWORD_REPLIES:
            if any(k in clean for k in kws):
                chosen = random.choice(replies)
                break
        if chosen is None:
            chosen = random.choice(_FALLBACK_REPLIES)

    bid, tmpl = chosen
    # In nearby channel, prefer one of the 6 town companions so their 3D model pops the reply bubble!
    if ch == "nearby" and bid not in ("jh_01", "jh_02", "jh_03", "jh_04", "jh_05", "jh_06"):
        bid = random.choice(["jh_01", "jh_02", "jh_03", "jh_04", "jh_05", "jh_06"])
    reply_txt = tmpl.format(player=p_nm)
    with _LOCK:
        if len(_PENDING_REPLIES) >= 3:
            return
        _PENDING_REPLIES.append({
            "bot_id": bid,
            "text": reply_txt,
            "channel": ch,
            "deliver_at": ts + random.uniform(1.8, 3.2),
        })


def schedule_squad_welcome(room_code: str, player_name: str, exp_pct: int = 15, now: float | None = None) -> None:
    """When a player joins one of the Jianghu squad rooms, have its leader greet them warmly."""
    rc = str(room_code or "").strip()
    tpl = next((t for t in JIANGHU_SQUAD_TEMPLATES if t["room_code"] == rc), None)
    if tpl is None:
        return
    ts = time.time() if now is None else float(now)
    leader_id = tpl["member_ids"][0]
    p_nm = str(player_name or "道友")[:10]
    msg = f"欢迎 @{p_nm} 加入剑队 #{rc}！咱们稳步刷怪，组队修为 +{int(exp_pct)}% 走起~"
    with _LOCK:
        if len(_PENDING_REPLIES) < 3:
            _PENDING_REPLIES.append({
                "bot_id": leader_id,
                "text": msg,
                "channel": "world",
                "deliver_at": ts + random.uniform(1.2, 2.2),
            })


def ensure_jianghu_squad_rooms(squad_rooms: dict[str, dict[str, Any]], now: float | None = None) -> None:
    """Keep 4 lively Jianghu squads open across realms so players can always join a team & farm together."""
    ts = time.time() if now is None else float(now)
    for tpl in JIANGHU_SQUAD_TEMPLATES:
        rc = tpl["room_code"]
        room = squad_rooms.get(rc)
        if room is None:
            leader = _ROSTER_BY_ID[tpl["member_ids"][0]]
            mems: dict[str, dict[str, Any]] = {}
            for mid in tpl["member_ids"]:
                b = _ROSTER_BY_ID[mid]
                mems[mid] = {
                    "account_id": mid,
                    "name": b["name"],
                    "realm": _realm_label(b["stage"], b["sub"]),
                    "realm_stage": b["stage"],
                    "power": b["power"],
                    "role_label": b["role_label"],
                    "wardrobe_skin": str(b.get("skin") or "bamboo"),
                    "wardrobe_dyes": list(b.get("dyes") or [0, 0, 0, 0, 0]),
                    "learned_formations": ["liangyi", "sancai"],
                    "updated_at": ts,
                    "is_bot": True,
                }
            squad_rooms[rc] = {
                "room_code": rc,
                "leader_id": leader["id"],
                "leader_name": leader["name"],
                "target_area": tpl["target_area"],
                "members": mems,
                "updated_at": ts,
                "is_jianghu_room": True,
            }
        else:
            # Refresh bot member timestamps so Jianghu squad rooms never get pruned
            room["updated_at"] = ts
            mems = room.setdefault("members", {})
            for mid in tpl["member_ids"]:
                if mid in mems:
                    mems[mid]["updated_at"] = ts


def leaderboard_bot_rows(now: float | None = None) -> list[dict[str, Any]]:
    """Return 20 living Jianghu cultivator records for the global Realm/Power/Life/Sect leaderboards."""
    ts = time.time() if now is None else float(now)
    # Subtle slow organic growth over hours so the Jianghu feels alive
    drift = 1.0 + 0.015 * math.sin(ts / 3600.0)
    online_n = active_bot_count(ts)
    rows: list[dict[str, Any]] = []
    for idx, b in enumerate(JIANGHU_ROSTER):
        pwr = max(80, int(round(b["power"] * (drift + (idx % 3) * 0.004))))
        rows.append({
            "account_id": b["id"],
            "name": b["name"],
            "realm_stage": b["stage"],
            "sub_layer": b["sub"],
            "exp": int(b["power"] * 2.4),
            "realm_name": _realm_label(b["stage"], b["sub"]),
            "power": pwr,
            "forge_lv": b["forge"],
            "sect_id": b["sect_id"],
            "sect_name": b["sect_name"],
            "life_total": b["life_tot"],
            "best_skill": b["best_skill"],
            "online": idx < online_n,
            "is_bot": True,
        })
    return rows


def seed_divine_hall_defaults(existing: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Ensure the Divine Hall always showcases storied Jianghu artifacts alongside real player masterpieces."""
    now_i = int(time.time())
    legends = [
        {
            "item_id": "jh_divine_1",
            "unique_name": "星河太虚剑",
            "slot": "武器",
            "tier": "天地级",
            "quality": "heavenly",
            "score": 1480,
            "atk": 228,
            "def": 64,
            "hp": 410,
            "crafted_by": "星河剑圣",
            "account_id": "jh_20",
            "created_at": now_i - 86400 * 3,
        },
        {
            "item_id": "jh_divine_2",
            "unique_name": "紫霄惊雷佩",
            "slot": "玉佩",
            "tier": "仙品",
            "quality": "legendary",
            "score": 960,
            "atk": 112,
            "def": 86,
            "hp": 520,
            "crafted_by": "紫霄长老",
            "account_id": "jh_19",
            "created_at": now_i - 86400 * 2,
        },
        {
            "item_id": "jh_divine_3",
            "unique_name": "寒渊素雪袍",
            "slot": "道袍",
            "tier": "仙品",
            "quality": "legendary",
            "score": 740,
            "atk": 54,
            "def": 118,
            "hp": 680,
            "crafted_by": "玄霜剑主",
            "account_id": "jh_12",
            "created_at": now_i - 86400,
        },
    ]
    merged = list(existing or [])
    seen = {str(x.get("item_id") or "") for x in merged}
    for it in legends:
        if it["item_id"] not in seen:
            merged.append(it)
    merged.sort(key=lambda x: (-int(x.get("quality") == "heavenly"), -int(x.get("score", 0))))
    return merged
