#!/usr/bin/env python3
"""
SwordIdle · 一剑问道 — 轻量独立服务端（零第三方依赖，纯 Python 标准库）
支持两种运行模式：
  1. 独立模式（默认）：内置完整一剑修仙引擎与本地 JSON 存档（data/save.json）
  2. 代理模式：设置环境变量 SWORDIDLE_UPSTREAM=http://host:port 转发 /api/independent/*
"""
from __future__ import annotations

import json
import mimetypes
import os
import random
import secrets
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
FRONTEND = ROOT / "frontend"
DATA_DIR = ROOT / "data"
SAVE_FILE = DATA_DIR / "save.json"
UPSTREAM = os.environ.get("SWORDIDLE_UPSTREAM", "").rstrip("/")
PORT = int(os.environ.get("PORT", "8766"))

AREAS = {
    "0:稻草人": {"name": "枯木剑傀", "map": "青竹山径", "hp": 36, "exp": 45, "gold": 22, "elite": False},
    "0:稻草人(精英)": {"name": "百年槐灵(精英)", "map": "青竹山径", "hp": 96, "exp": 120, "gold": 65, "elite": True},
    "0:蛤蟆": {"name": "碧潭吞雾蟾", "map": "墨溪浅滩", "hp": 140, "exp": 180, "gold": 95, "elite": False},
    "0:多钩猫": {"name": "幽影灵狸", "map": "幽篁竹海", "hp": 220, "exp": 290, "gold": 150, "elite": False},
    "0:钉耙猫(精英)": {"name": "赤爪山魈(精英)", "map": "幽篁深处", "hp": 380, "exp": 520, "gold": 280, "elite": True},
    "0:毒蜘蛛": {"name": "蚀骨玄蛛", "map": "寒烟古谷", "hp": 540, "exp": 760, "gold": 420, "elite": False},
}

LOOT_TABLE = [
    ("武器", ["青竹剑", "青霜古剑", "玄铁灵剑", "赤霄宝剑", "太虚剑"]),
    ("道袍", ["素麻道袍", "云纹道袍", "青莲法衣", "玄霄仙袍"]),
    ("护腕", ["青玉护腕", "玄铁剑腕", "灵犀护腕", "太虚玉镯"]),
    ("玉戒", ["灵纹玉戒", "青霜剑戒", "赤炎宝戒", "鸿蒙道戒"]),
    ("玉佩", ["静心玉佩", "聚灵古佩", "青莲剑佩", "太虚仙佩"]),
]
TIER_NAMES = ["普通", "精良", "稀有", "绝世", "传说"]
SPIRIT_TIERS = ["蒙尘剑胚", "青莲剑灵", "赤霄剑魂", "太虚剑仙", "鸿蒙剑祖"]


class SwordWorldEngine:
    def __init__(self) -> None:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        self.state = self._load()

    def _default_state(self) -> dict:
        return {
            "epoch": secrets.token_hex(12),
            "name": f"剑修{random.randint(1000, 9999)}",
            "level": 1,
            "exp": 0,
            "gold": 500,
            "lingfu": 20,
            "area": "0:稻草人",
            "hunting": False,
            "kills": 0,
            "mob_hp": 36,
            "last_tick": time.time(),
            "auto_equip": "on",
            "worn": {
                "武器": {"name": "青竹剑", "slot": "武器", "aff_tier": 0, "score": 12, "aff_summary": "基础剑锋"},
                "道袍": {"name": "素麻道袍", "slot": "道袍", "aff_tier": 0, "score": 10, "aff_summary": "初阶护体"},
            },
            "bag": [],
            "flying_sword": {
                "name": "引仙剑",
                "unlocked": True,
                "tier": 1,
                "forge_lv": 0,
                "spirit": 0,
                "bond": 10,
                "wisdom": 10,
                "morph": "qing",
                "intent": "slay",
                "recycle_to_sword": True,
                "runes": [
                    {"slot_name": "剑锋韵", "unlocked": True, "name": "青莲初绽", "desc": "挥剑伤害 +12%"},
                    {"slot_name": "剑脊韵", "unlocked": False, "name": "尚未蕴养", "unlock_hint": "铸剑 +5 开启"},
                    {"slot_name": "剑心韵", "unlocked": False, "name": "尚未蕴养", "unlock_hint": "铸剑 +10 开启"},
                ],
            },
            "events": ["欢迎踏入一剑问道！点击「挥剑」唤醒本命引仙剑。"],
        }

    def _load(self) -> dict:
        if SAVE_FILE.exists():
            try:
                return json.loads(SAVE_FILE.read_text(encoding="utf-8"))
            except Exception:
                pass
        st = self._default_state()
        self._save(st)
        return st

    def _save(self, st: dict | None = None) -> None:
        SAVE_FILE.write_text(json.dumps(st or self.state, ensure_ascii=False, indent=2), encoding="utf-8")

    def _max_exp(self, lv: int) -> int:
        return int(120 * (1.28 ** max(0, lv - 1)))

    def _stats(self) -> dict:
        st = self.state
        lv = int(st["level"])
        fs = st["flying_sword"]
        gear_score = sum(int(x.get("score", 0)) for x in st["worn"].values())
        dc_min = int(6 + lv * 2.2 + fs["forge_lv"] * 4 + gear_score * 0.4)
        dc_max = int(12 + lv * 3.8 + fs["forge_lv"] * 7 + gear_score * 0.7)
        ac_min = int(4 + lv * 1.4 + gear_score * 0.3)
        ac_max = int(8 + lv * 2.4 + gear_score * 0.5)
        max_hp = int(120 + lv * 38 + gear_score * 3)
        power = int(dc_max * 12 + ac_max * 6 + max_hp * 0.6 + fs["forge_lv"] * 45)
        return {
            "dc_min": dc_min, "dc_max": dc_max,
            "ac_min": ac_min, "ac_max": ac_max,
            "max_hp": max_hp, "power": power,
        }

    def _log(self, text: str) -> None:
        evs = self.state.setdefault("events", [])
        evs.append(text)
        if len(evs) > 16:
            del evs[:-16]

    def _spawn_loot(self, elite: bool) -> None:
        st = self.state
        slot, names = random.choice(LOOT_TABLE)
        r = random.random() + (0.14 if elite else 0.0)
        tier = 4 if r > 0.985 else 3 if r > 0.92 else 2 if r > 0.76 else 1 if r > 0.45 else 0
        lv = int(st["level"])
        score = int((lv * 3 + random.randint(4, 14)) * (1 + tier * 0.45))
        item = {
            "name": names[min(len(names) - 1, tier)],
            "slot": slot,
            "aff_tier": tier,
            "aff_tier_name": TIER_NAMES[tier],
            "score": score,
            "aff_summary": f"{TIER_NAMES[tier]}灵韵 · 战力+{score * 10}",
            "count": 1,
        }
        cur = st["worn"].get(slot)
        if st.get("auto_equip") != "off" and (not cur or score > int(cur.get("score", 0))):
            st["worn"][slot] = item
            self._log(f"自动换装「{item['name']}」({TIER_NAMES[tier]}，评分 {score})！")
        elif st["flying_sword"].get("recycle_to_sword") and tier <= 1:
            gain = 15 + tier * 20
            st["flying_sword"]["spirit"] += gain
            st["gold"] += 18 + lv * 2
            self._log(f"废装「{item['name']}」自动融剑，剑灵 +{gain}。")
        elif len(st["bag"]) < 28:
            st["bag"].append(item)
            self._log(f"斩妖掉落「{item['name']}」({TIER_NAMES[tier]})，收入剑匣。")

    def tick(self, force_hit: bool = False) -> None:
        st = self.state
        now = time.time()
        dt = max(0.0, min(60.0, now - float(st.get("last_tick", now))))
        st["last_tick"] = now
        if not st.get("hunting") and not force_hit:
            return
        rounds = max(1, int(dt / 1.2)) if dt >= 1.2 else (1 if force_hit else 0)
        if rounds <= 0:
            return
        area = AREAS.get(st["area"], AREAS["0:稻草人"])
        stats = self._stats()
        for _ in range(min(rounds, 12)):
            dmg = random.randint(stats["dc_min"], stats["dc_max"])
            if random.random() < 0.25:
                dmg = int(dmg * 1.8)
            st["mob_hp"] = int(st.get("mob_hp", area["hp"])) - dmg
            if st["mob_hp"] <= 0:
                st["kills"] += 1
                st["exp"] += area["exp"]
                st["gold"] += area["gold"]
                st["flying_sword"]["spirit"] += 8 + (6 if area["elite"] else 0)
                while st["exp"] >= self._max_exp(st["level"]) and st["level"] < 50:
                    st["exp"] -= self._max_exp(st["level"])
                    st["level"] += 1
                    st["lingfu"] += 10
                    self._log(f"修为圆满，突破至 Lv.{st['level']}！灵元 +10。")
                # 剑灵随剑灵修为自动进阶
                sp = st["flying_sword"]["spirit"]
                st["flying_sword"]["tier"] = 5 if sp >= 8000 else 4 if sp >= 3000 else 3 if sp >= 1000 else 2 if sp >= 250 else 1
                if random.random() < (0.55 if area["elite"] else 0.30):
                    self._spawn_loot(area["elite"])
                st["mob_hp"] = area["hp"]
        self._save()

    def action(self, body: dict) -> tuple[dict, str]:
        st = self.state
        act = str(body.get("action") or "")
        fs = st["flying_sword"]
        issue = ""

        if act == "zone_area":
            area_id = str(body.get("area") or "0:稻草人")
            if area_id in AREAS:
                st["area"] = area_id
                st["mob_hp"] = AREAS[area_id]["hp"]
                issue = f"已御剑抵达 {AREAS[area_id]['map']}·{AREAS[area_id]['name']}"
        elif act == "zone_hunt":
            st["hunting"] = True
            self.tick(force_hit=True)
            issue = "已开启自动御剑斩妖"
        elif act == "zone_stop":
            st["hunting"] = False
            issue = "已收剑静修"
        elif act == "zone_target":
            self.tick(force_hit=True)
        elif act == "sword_intro_ack":
            fs["unlocked"] = True
            issue = "引仙剑已滴血认主！"
        elif act == "sword_forge":
            cost = 180 + fs["forge_lv"] * 120
            if st["gold"] < cost:
                raise ValueError(f"灵金不足，铸剑需要 {cost} 金币")
            st["gold"] -= cost
            fs["forge_lv"] += 1
            fs["spirit"] += 60
            if fs["forge_lv"] >= 5:
                fs["runes"][1]["unlocked"] = True
            if fs["forge_lv"] >= 10:
                fs["runes"][2]["unlocked"] = True
            issue = f"铸剑成功！引仙剑提升至 +{fs['forge_lv']}"
        elif act == "sword_commune":
            fs["bond"] += 10
            fs["wisdom"] += 8
            fs["spirit"] += 45
            issue = "剑心通明！人剑羁绊与剑灵修为大涨"
        elif act == "sword_feed":
            cost = 200
            if st["gold"] < cost:
                raise ValueError(f"灵金不足，喂剑需要 {cost} 金币")
            st["gold"] -= cost
            fs["spirit"] += 90
            issue = "灵金化灵融入剑身，剑灵修为 +90"
        elif act == "sword_refine":
            cost = 150
            if st["gold"] < cost:
                raise ValueError(f"灵金不足，洗炼剑韵需要 {cost} 金币")
            st["gold"] -= cost
            rnames = [("青莲剑气", "挥剑伤害 +18%"), ("赤霄焚天", "暴击几率 +8%"), ("太虚御剑", "御剑攻速 +15%"), ("鸿蒙聚灵", "斩妖修为 +16%")]
            nm, desc = random.choice(rnames)
            fs["runes"][0]["name"] = nm
            fs["runes"][0]["desc"] = desc
            issue = f"剑韵洗炼成功：领悟「{nm}」"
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
            fs["recycle_to_sword"] = not fs.get("recycle_to_sword", True)
            issue = "已开启废装自动融剑" if fs["recycle_to_sword"] else "已关闭废装自动融剑"
        elif act == "auto_equip_best":
            swapped = 0
            keep = []
            for item in st["bag"]:
                slot = item.get("slot", "法宝")
                cur = st["worn"].get(slot)
                if not cur or int(item.get("score", 0)) > int(cur.get("score", 0)):
                    if cur:
                        keep.append(cur)
                    st["worn"][slot] = item
                    swapped += 1
                else:
                    keep.append(item)
            st["bag"] = keep
            issue = f"已换上 {swapped} 件更强法宝！" if swapped else "当前已是最强配置"
        elif act == "bag_sort":
            st["bag"].sort(key=lambda x: (-int(x.get("aff_tier", 0)), -int(x.get("score", 0))))
            issue = "剑匣已整理完毕"
        elif act == "mir_idle_config":
            if "auto_equip" in body:
                st["auto_equip"] = str(body["auto_equip"])
                issue = f"自动穿戴已{'开启' if st['auto_equip'] != 'off' else '关闭'}"
        elif act == "claim_idle_combat":
            bonus = 240 + st["level"] * 40
            st["exp"] += bonus
            st["gold"] += 150 + st["level"] * 25
            issue = f"已领取离线修为 +{bonus}"
        elif act == "ascension_start":
            issue = "正在蓄力破境，继续挥剑斩妖即可冲关！"

        self._save()
        return self.snapshot(), issue

    def snapshot(self) -> dict:
        self.tick()
        st = self.state
        area = AREAS.get(st["area"], AREAS["0:稻草人"])
        stats = self._stats()
        fs = st["flying_sword"]
        t_idx = max(0, min(len(SPIRIT_TIERS) - 1, int(fs["tier"]) - 1))
        return {
            "ok": True,
            "state": "active",
            "guest": True,
            "view": {
                "character": st["name"],
                "level": st["level"],
                "currencies": {"gold": st["gold"], "lingfu": st["lingfu"]},
                "saved_ability": {
                    **stats,
                    "exp": st["exp"],
                    "max_exp": self._max_exp(st["level"]),
                },
                "equipment": st["worn"],
                "bag": st["bag"],
            },
            "world": {
                "epoch": st["epoch"],
                "self": {
                    "name": st["name"],
                    "level": st["level"],
                    "exp": st["exp"],
                    "max_exp": self._max_exp(st["level"]),
                    "max_hp": stats["max_hp"],
                    "power": stats["power"],
                    "dc_min": stats["dc_min"],
                    "dc_max": stats["dc_max"],
                    "ac_min": stats["ac_min"],
                    "ac_max": stats["ac_max"],
                },
                "growth": {"gold": st["gold"], "lingfu": st["lingfu"]},
                "skills": [{"id": "basic", "name": "青莲剑诀"}],
                "mir_skills": {"idle_config": {"auto_equip": st.get("auto_equip", "on")}},
                "zone": {
                    "area": st["area"],
                    "area_name": area["map"],
                    "hunting": bool(st["hunting"]),
                    "kills": st["kills"],
                    "exp_per_hour": int(area["exp"] * 1800) if st["hunting"] else 0,
                    "field": [{
                        "id": "mob-1",
                        "name": area["name"],
                        "hp": max(1, int(st.get("mob_hp", area["hp"]))),
                        "max_hp": area["hp"],
                        "elite": area["elite"],
                        "boss": False,
                    }],
                },
                "flying_sword": {
                    **fs,
                    "tier_name": SPIRIT_TIERS[t_idx],
                    "bond_name": f"心意相通 Lv.{max(1, fs['bond'] // 10)}",
                    "wisdom_name": f"灵智初开 Lv.{max(1, fs['wisdom'] // 10)}",
                    "speed_bonus": fs["forge_lv"] * 3 + fs["tier"] * 5,
                },
                "events": st.get("events", []),
            },
        }


ENGINE = SwordWorldEngine()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt: str, *args) -> None:
        return

    def _send_json(self, code: int, obj: dict) -> None:
        raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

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
                return self._send_json(200, ENGINE.snapshot())
            return self._send_json(404, {"ok": False, "error": "未知接口"})

        rel = "index.html" if parsed.path in ("/", "") else parsed.path.lstrip("/")
        target = (FRONTEND / rel).resolve()
        if not str(target).startswith(str(FRONTEND.resolve())) or not target.is_file():
            self.send_error(404, "Not Found")
            return
        raw = target.read_bytes()
        mime, _ = mimetypes.guess_type(str(target))
        self.send_response(200)
        self.send_header("Content-Type", f"{mime or 'application/octet-stream'}; charset=utf-8" if (mime or "").startswith("text/") or mime == "application/javascript" else (mime or "application/octet-stream"))
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/independent/"):
            if UPSTREAM:
                return self._proxy("POST")
            length = int(self.headers.get("Content-Length") or 0)
            body = json.loads(self.rfile.read(length).decode("utf-8") or "{}") if length > 0 else {}
            if parsed.path in ("/api/independent/guest", "/api/independent/login"):
                return self._send_json(200, ENGINE.snapshot())
            if parsed.path == "/api/independent/world/action":
                try:
                    snap, issue = ENGINE.action(body)
                    if issue:
                        snap["issue"] = issue
                    return self._send_json(200, snap)
                except ValueError as e:
                    return self._send_json(400, {"ok": False, "error": str(e)})
        self._send_json(404, {"ok": False, "error": "未知接口"})


def main() -> None:
    srv = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    mode = f"代理模式 -> {UPSTREAM}" if UPSTREAM else "独立模式（本地存档）"
    print(f"[SwordIdle] 一剑问道已启动：http://127.0.0.1:{PORT}/ ({mode})")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        srv.server_close()


if __name__ == "__main__":
    main()
