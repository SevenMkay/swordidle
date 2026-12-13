#!/usr/bin/env python3
"""
SwordIdle (一剑问道) — Headless Edge CDP Browser Verification Suite.

Usage:
  python tests/verify_browser.py --url http://127.0.0.1:8766
  python tests/verify_browser.py --spawn-server

Notes:
- Uses Microsoft Edge (--headless=new --remote-debugging-port=...) and Python `websockets`.
- With --spawn-server, runs an isolated server on a free port against an isolated temp copy
  of data/save.json so data/save.json on disk is NEVER modified.
"""
from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import os
import shutil
import socket
import statistics
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

import websockets

ROOT = Path(__file__).resolve().parents[1]
SERVER_APP = ROOT / "server" / "app.py"
DATA_SAVE = ROOT / "data" / "save.json"
DEFAULT_EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"


class BrowserCheckFailure(AssertionError):
    pass


def check_true(cond: bool, msg: str) -> None:
    if not cond:
        raise BrowserCheckFailure(msg)


def find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def sha256_file(path: Path) -> str | None:
    if not path.exists():
        return None
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


class IsolatedServer:
    def __init__(self, tmp_dir: Path) -> None:
        self.tmp_dir = tmp_dir
        self.port = find_free_port()
        self.proc: subprocess.Popen | None = None
        self.url = f"http://127.0.0.1:{self.port}"

    def start(self, timeout: float = 15.0) -> None:
        temp_save = self.tmp_dir / "isolated_save.json"
        if DATA_SAVE.is_file():
            shutil.copy2(DATA_SAVE, temp_save)

        bootstrap = (
            "import os, pathlib; "
            "app_p = pathlib.Path(os.environ['SWORDIDLE_APP_PATH']); "
            "src = app_p.read_text(encoding='utf-8'); "
            "src = src.replace('SAVE_FILE = DATA_DIR / \"save.json\"', 'SAVE_FILE = Path(os.environ[\"SWORDIDLE_TEMP_SAVE\"])', 1); "
            "ns = {'__name__': '__main__', '__file__': str(app_p)}; "
            "exec(compile(src, str(app_p), 'exec'), ns)"
        )
        env = os.environ.copy()
        env["PORT"] = str(self.port)
        env["SWORDIDLE_APP_PATH"] = str(SERVER_APP)
        env["SWORDIDLE_TEMP_SAVE"] = str(temp_save)
        self.proc = subprocess.Popen(
            [sys.executable, "-c", bootstrap],
            cwd=str(ROOT),
            env=env,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        deadline = time.time() + timeout
        while time.time() < deadline:
            if self.proc.poll() is not None:
                err = self.proc.stderr.read().decode("utf-8", errors="replace") if self.proc.stderr else ""
                raise RuntimeError(f"Spawned server exited early ({self.proc.returncode}): {err}")
            try:
                with urllib.request.urlopen(f"{self.url}/api/independent/session", timeout=1.0) as resp:
                    if resp.status == 200:
                        return
            except Exception:
                time.sleep(0.15)
        raise TimeoutError(f"Spawned server did not respond on {self.url} within {timeout}s")

    def stop(self) -> None:
        if self.proc and self.proc.poll() is None:
            self.proc.terminate()
            try:
                self.proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                self.proc.kill()
                self.proc.wait(timeout=3)


class CDPClient:
    def __init__(self, ws_url: str) -> None:
        self.ws_url = ws_url
        self.ws = None
        self._id = 0
        self._pending: dict[int, asyncio.Future] = {}
        self._reader_task: asyncio.Task | None = None
        self.console_errors: list[str] = []
        self.page_errors: list[str] = []
        self.http_errors: list[str] = []

    async def connect(self) -> None:
        self.ws = await websockets.connect(self.ws_url, max_size=16 * 1024 * 1024)
        self._reader_task = asyncio.create_task(self._read_loop())

    async def close(self) -> None:
        if self._reader_task:
            self._reader_task.cancel()
            try:
                await self._reader_task
            except asyncio.CancelledError:
                pass
        if self.ws:
            await self.ws.close()

    async def _read_loop(self) -> None:
        assert self.ws is not None
        async for raw in self.ws:
            msg = json.loads(raw)
            if "id" in msg:
                fut = self._pending.pop(msg["id"], None)
                if fut and not fut.done():
                    if "error" in msg:
                        fut.set_exception(RuntimeError(f"CDP error: {msg['error']}"))
                    else:
                        fut.set_result(msg.get("result", {}))
            else:
                self._handle_event(msg.get("method", ""), msg.get("params", {}))

    def _handle_event(self, method: str, params: dict) -> None:
        if method == "Runtime.consoleAPICalled":
            if params.get("type") == "error":
                args = []
                for a in params.get("args", []):
                    if "value" in a:
                        args.append(str(a["value"]))
                    elif "description" in a:
                        args.append(str(a["description"]))
                    else:
                        args.append(json.dumps(a, ensure_ascii=False))
                self.console_errors.append(" ".join(args))
        elif method == "Runtime.exceptionThrown":
            details = params.get("exceptionDetails") or {}
            exc = details.get("exception") or {}
            text = exc.get("description") or details.get("text") or json.dumps(details, ensure_ascii=False)
            self.page_errors.append(text)
        elif method == "Log.entryAdded":
            entry = params.get("entry") or {}
            if entry.get("level") == "error":
                url = entry.get("url", "")
                if "favicon.ico" not in url:
                    self.console_errors.append(f"[Log:{entry.get('source','')}] {entry.get('text','')} ({url})")
        elif method == "Network.responseReceived":
            resp = params.get("response") or {}
            status = int(resp.get("status", 0))
            url = str(resp.get("url", ""))
            if status >= 400 and "favicon.ico" not in url:
                self.http_errors.append(f"HTTP {status} {url}")

    async def call(self, method: str, params: dict | None = None, timeout: float = 20.0) -> dict:
        assert self.ws is not None
        self._id += 1
        cid = self._id
        fut = asyncio.get_running_loop().create_future()
        self._pending[cid] = fut
        await self.ws.send(json.dumps({"id": cid, "method": method, "params": params or {}}))
        return await asyncio.wait_for(fut, timeout=timeout)

    async def eval_js(self, expression: str, await_promise: bool = True, timeout: float = 20.0):
        res = await self.call(
            "Runtime.evaluate",
            {
                "expression": expression,
                "returnByValue": True,
                "awaitPromise": await_promise,
            },
            timeout=timeout,
        )
        if "exceptionDetails" in res:
            details = res["exceptionDetails"]
            exc = (details.get("exception") or {}).get("description") or details.get("text")
            raise RuntimeError(f"JS exception: {exc}")
        return (res.get("result") or {}).get("value")


async def run_browser_checks(base_url: str, edge_path: str, timeout: float) -> None:
    check_true(Path(edge_path).is_file(), f"Edge executable not found at: {edge_path}")

    cdp_port = find_free_port()
    with tempfile.TemporaryDirectory(prefix="swordidle_edge_", ignore_cleanup_errors=True) as td:
        profile_dir = Path(td) / "profile"
        profile_dir.mkdir(parents=True, exist_ok=True)
        edge_cmd = [
            edge_path,
            "--headless=new",
            f"--remote-debugging-port={cdp_port}",
            f"--user-data-dir={profile_dir}",
            "--no-first-run",
            "--no-default-browser-check",
            "--disable-background-timer-throttling",
            "--disable-renderer-backgrounding",
            "--enable-webgl",
            "--ignore-gpu-blocklist",
            "--enable-unsafe-swiftshader",
            "about:blank",
        ]
        edge_proc = subprocess.Popen(edge_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        cdp: CDPClient | None = None
        try:
            ws_url = None
            deadline = time.time() + 15.0
            while time.time() < deadline:
                if edge_proc.poll() is not None:
                    err = edge_proc.stderr.read().decode("utf-8", errors="replace") if edge_proc.stderr else ""
                    raise RuntimeError(f"Edge exited early ({edge_proc.returncode}): {err}")
                try:
                    with urllib.request.urlopen(f"http://127.0.0.1:{cdp_port}/json/list", timeout=1.0) as r:
                        targets = json.loads(r.read())
                        for t in targets:
                            if t.get("type") == "page" and t.get("webSocketDebuggerUrl"):
                                ws_url = t["webSocketDebuggerUrl"]
                                break
                    if ws_url:
                        break
                except Exception:
                    await asyncio.sleep(0.15)
            check_true(bool(ws_url), f"Could not connect to Edge CDP on port {cdp_port}")

            cdp = CDPClient(ws_url)
            await cdp.connect()

            await cdp.call("Runtime.enable")
            await cdp.call("Page.enable")
            await cdp.call("Log.enable")
            await cdp.call("Network.enable")
            await cdp.call(
                "Emulation.setDeviceMetricsOverride",
                {
                    "width": 460,
                    "height": 840,
                    "deviceScaleFactor": 2,
                    "mobile": True,
                },
            )

            await cdp.call("Page.navigate", {"url": base_url})

            # Wait for app hydration + WebGLInkStage.isReady()
            ready_deadline = time.time() + timeout
            ready_info = None
            while time.time() < ready_deadline:
                ready_info = await cdp.eval_js(
                    """(() => {
                        const shell = document.querySelector('#app-shell');
                        const auth = document.querySelector('#auth-overlay');
                        const pwr = document.querySelector('#hud-power');
                        const glReady = !!(window.WebGLInkStage && typeof window.WebGLInkStage.isReady === 'function' && window.WebGLInkStage.isReady());
                        return {
                            hasShell: !!shell,
                            authHidden: auth ? auth.hidden : true,
                            powerText: pwr ? pwr.textContent.trim() : '',
                            glReady,
                        };
                    })()"""
                )
                if (
                    ready_info
                    and ready_info["hasShell"]
                    and ready_info["authHidden"]
                    and ready_info["powerText"]
                    and ready_info["powerText"] != "0"
                    and ready_info["glReady"]
                ):
                    break
                await asyncio.sleep(0.2)

            check_true(
                bool(ready_info and ready_info["glReady"]),
                f"App or WebGLInkStage failed to become ready within {timeout}s: {ready_info} {cdp.page_errors} {cdp.console_errors}",
            )
            print(f"[PASS] App hydrated at 460x840 & WebGLInkStage.isReady() === true (power={ready_info['powerText']})")

            await cdp.eval_js("document.querySelector('#btn-open-settings').click()")
            await asyncio.sleep(0.2)
            robe = await cdp.eval_js(Path(__file__).with_name("check_hero_wardrobe.js").read_text(encoding="utf8"))
            check_true(robe == "ok", f"Hero wardrobe: {robe}")
            print("[PASS] All five wardrobe selections updated the live hero")
            sky = await cdp.eval_js(Path(__file__).with_name("check_ink_weather.js").read_text(encoding="utf8"))
            check_true(sky == "ok", f"Weather: {sky}")
            await cdp.eval_js("document.querySelector('#btn-open-settings').click()")

            sky_result = await cdp.eval_js(Path(__file__).with_name("check_weather_render.js").read_text(encoding="utf8"))
            check_true(sky_result == 'ok', f"Weather render/restore failed: {sky_result}")
            print("[PASS] Weather controls, rain/snow and temporary tribulation override")

            # 1. Active combat on Tab 1 + 60+ requestAnimationFrame timestamps
            for _ in range(5):
                await cdp.eval_js("document.querySelector('#btn-slash-main')?.click()")
                await asyncio.sleep(0.08)

            # Visual cast only. No backend action or MP cost.
            check_true(await cdp.eval_js("""WebGLInkStage.castElementalSpellAtLocked({
                element:'water',spellId:'water_l3_c',dmg:1,autoChain:true
            }).hit"""), "Mobile double helix spell failed to find a target")
            raf_timestamps = await cdp.eval_js(
                """new Promise((resolve) => {
                    const ts = [];
                    function step(now) {
                        ts.push(now);
                        if (ts.length >= 65) resolve(ts);
                        else requestAnimationFrame(step);
                    }
                    requestAnimationFrame(step);
                })""",
                await_promise=True,
                timeout=15.0,
            )
            check_true(
                isinstance(raf_timestamps, list) and len(raf_timestamps) >= 60,
                f"Expected >= 60 rAF samples, got {len(raf_timestamps) if isinstance(raf_timestamps, list) else raf_timestamps}",
            )
            deltas = [raf_timestamps[i + 1] - raf_timestamps[i] for i in range(len(raf_timestamps) - 1)]
            med_dt = statistics.median(deltas)
            max_dt = max(deltas)
            check_true(all(d > 0 for d in deltas), f"Non-positive rAF delta detected: {deltas[:10]}")
            check_true(max_dt < 500.0, f"Severe compositor stall detected in rAF: max_dt={max_dt:.1f}ms")
            print(f"[PASS] Active combat + {len(raf_timestamps)} rAF frames (median={med_dt:.1f}ms, max={max_dt:.1f}ms)")

            # 2. Check all 5 consolidated monochrome tabs (with Dongfu): overflow, visible images, accordions, re-render persistence
            tabs = ["dao", "cultivate", "dongfu", "bag", "adventure"]
            for tab in tabs:
                await cdp.eval_js(f"document.querySelector('.nav-item[data-tab=\"{tab}\"]')?.click()")
                await asyncio.sleep(0.18)

                layout = await cdp.eval_js(
                    f"""(() => {{
                        const pane = document.querySelector('#pane-{tab}');
                        const docSw = document.documentElement.scrollWidth;
                        const paneSw = pane ? pane.scrollWidth : 0;
                        const paneCw = pane ? pane.clientWidth : 0;
                        const imgs = Array.from(pane ? pane.querySelectorAll('img') : []);
                        const badImgs = imgs
                            .filter(im => {{
                                if (im.closest('[hidden]')) return false;
                                const r = im.getBoundingClientRect();
                                return r.width > 0 && r.height > 0 && !(im.complete && im.naturalWidth > 0);
                            }})
                            .map(im => im.getAttribute('src'));
                        const accs = Array.from(pane ? pane.querySelectorAll('[data-accordion]') : []).map(acc => {{
                            const id = acc.getAttribute('data-accordion');
                            const tgl = acc.querySelector('[data-acc-toggle]');
                            const body = acc.querySelector('[data-acc-body]');
                            return {{
                                id,
                                hasToggle: !!tgl,
                                hasBody: !!body,
                                expanded: tgl ? tgl.getAttribute('aria-expanded') : null,
                                hidden: body ? body.hidden : null,
                            }};
                        }});
                        return {{ docSw, paneSw, paneCw, badImgs, accs }};
                    }})()"""
                )
                check_true(
                    layout["docSw"] <= 460,
                    f"Tab '{tab}' horizontal document overflow: scrollWidth={layout['docSw']} > 460",
                )
                check_true(
                    layout["paneSw"] <= layout["paneCw"],
                    f"Tab '{tab}' pane overflow: scrollWidth={layout['paneSw']} > clientWidth={layout['paneCw']}",
                )
                check_true(
                    not layout["badImgs"],
                    f"Tab '{tab}' broken visible images: {layout['badImgs']}",
                )
                if tab == "cultivate":
                    terrace = await cdp.eval_js(Path(__file__).with_name("check_ascension.js").read_text(encoding="utf8"), timeout=45.0)
                    check_true(terrace == "webgl", f"Unexpected mobile terrace engine {terrace}")
                    print("[PASS] Mobile realm entry, two seals, trial and retreat")
                if tab == "adventure":
                    # The adventure hub now opens dedicated views. Exercise the
                    # hunting/casting settings and return without changing progress.
                    hub = await cdp.eval_js("""(() => {
                        const pane = document.querySelector('#pane-adventure');
                        const hunt = pane.querySelector('[data-adv-hub-enter="hunt"]');
                        const tomb = pane.querySelector('[data-adv-hub-enter="tomb"]');
                        hunt?.click();
                        return !!(hunt && tomb);
                    })()""")
                    check_true(hub, "Missing hunt or tomb in the adventure hub")
                    await asyncio.sleep(.25)
                    check_true(await cdp.eval_js("""(() => {
                        const pane=document.querySelector('#pane-adventure');
                        const back=pane.querySelector('[data-adv-back-hub]');
                        if(!back || !pane.querySelector('.adv-zones-card') || pane.scrollWidth>pane.clientWidth) return false;
                        back.click();
                        return !!pane.querySelector('[data-adv-hub-enter="hunt"]');
                    })()"""), "Hunting view did not open and return to the adventure hub")
                if tab in ("dao", "cultivate"):
                    check_true(
                        len(layout["accs"]) >= 1,
                        f"Tab '{tab}' has zero [data-accordion] secondary panels",
                    )
                for acc in layout["accs"]:
                    check_true(
                        acc["hasToggle"] and acc["hasBody"],
                        f"Tab '{tab}' accordion {acc['id']} missing toggle or body",
                    )
                    check_true(
                        acc["expanded"] == "false" and acc["hidden"] is True,
                        f"Tab '{tab}' accordion {acc['id']} did not start collapsed: {acc}",
                    )

                # Expand, test persistence across re-render/poll, check dao canvas height, then collapse
                for acc in layout["accs"]:
                    acc_id = acc["id"]
                    await cdp.eval_js(
                        f"""(() => {{
                            const tgl = document.querySelector('#pane-{tab} [data-acc-toggle="{acc_id}"]');
                            tgl?.scrollIntoView({{ block: 'center' }});
                            tgl?.click();
                        }})()"""
                    )
                    await asyncio.sleep(0.1)

                    after_open = await cdp.eval_js(
                        f"""(() => {{
                            const pane = document.querySelector('#pane-{tab}');
                            const tgl = pane.querySelector('[data-acc-toggle="{acc_id}"]');
                            const body = pane.querySelector('[data-acc-body="{acc_id}"]');
                            const canvas = document.querySelector('#ink-vfx-canvas');
                            const badImgs = Array.from(body ? body.querySelectorAll('img') : [])
                                .filter(im => {{
                                    const r = im.getBoundingClientRect();
                                    return r.width > 0 && r.height > 0 && !(im.complete && im.naturalWidth > 0);
                                }})
                                .map(im => im.getAttribute('src'));
                            return {{
                                expanded: tgl?.getAttribute('aria-expanded'),
                                hidden: body?.hidden,
                                docSw: document.documentElement.scrollWidth,
                                paneSw: pane.scrollWidth,
                                paneCw: pane.clientWidth,
                                canvasH: canvas ? canvas.getBoundingClientRect().height : 0,
                                badImgs,
                            }};
                        }})()"""
                    )
                    check_true(
                        after_open["expanded"] == "true" and after_open["hidden"] is False,
                        f"Tab '{tab}' accordion {acc_id} failed to expand on click: {after_open}",
                    )
                    check_true(
                        after_open["docSw"] <= 460 and after_open["paneSw"] <= after_open["paneCw"],
                        f"Tab '{tab}' overflowed after expanding {acc_id}: {after_open}",
                    )
                    check_true(
                        not after_open["badImgs"],
                        f"Tab '{tab}' broken images inside expanded {acc_id}: {after_open['badImgs']}",
                    )
                    if tab == "dao" and acc_id == "dao-details":
                        check_true(
                            after_open["canvasH"] > 150,
                            f"Tab 'dao' #ink-vfx-canvas height shrunk to {after_open['canvasH']}px <= 150px",
                        )

                    # Wait through a poll/re-render tick (and on dao click slash) to confirm accordion stays open
                    if tab == "dao":
                        await cdp.eval_js("document.querySelector('#btn-slash-main')?.click()")
                    await asyncio.sleep(1.3)
                    still_open = await cdp.eval_js(
                        f"""(() => {{
                            const pane = document.querySelector('#pane-{tab}');
                            const tgl = pane.querySelector('[data-acc-toggle="{acc_id}"]');
                            const body = pane.querySelector('[data-acc-body="{acc_id}"]');
                            return {{ expanded: tgl?.getAttribute('aria-expanded'), hidden: body?.hidden }};
                        }})()"""
                    )
                    check_true(
                        still_open["expanded"] == "true" and still_open["hidden"] is False,
                        f"Tab '{tab}' accordion {acc_id} collapsed unexpectedly after re-render/poll: {still_open}",
                    )

                    # Collapse back
                    await cdp.eval_js(
                        f"document.querySelector('#pane-{tab} [data-acc-toggle=\"{acc_id}\"]')?.click()"
                    )
                    await asyncio.sleep(0.08)
                    after_close = await cdp.eval_js(
                        f"""(() => {{
                            const pane = document.querySelector('#pane-{tab}');
                            const tgl = pane.querySelector('[data-acc-toggle="{acc_id}"]');
                            const body = pane.querySelector('[data-acc-body="{acc_id}"]');
                            return {{ expanded: tgl?.getAttribute('aria-expanded'), hidden: body?.hidden }};
                        }})()"""
                    )
                    check_true(
                        after_close["expanded"] == "false" and after_close["hidden"] is True,
                        f"Tab '{tab}' accordion {acc_id} failed to collapse on second click: {after_close}",
                    )

                print(f"[PASS] Tab '{tab}': 460px zero overflow, valid images, {len(layout['accs'])} accordion(s) expand/persist/collapse")

            # 3. Typography verification via getComputedStyle across tabs
            # First check dao + top HUD + global body/buttons/cards
            await cdp.eval_js("document.querySelector('.nav-item[data-tab=\"dao\"]')?.click()")
            await asyncio.sleep(0.15)
            typo_dao = await cdp.eval_js(
                """(() => {
                    const selectors = [
                        'body', '#btn-slash-main', '.btn-ink', '.side-act-btn', '.nav-item',
                        '[data-acc-toggle]', '#hud-power', '#hud-gold', '#hud-jade', '.cult-head b',
                        '.hero-name', '.realm-pill', '.foe-name', '.quest-txt'
                    ];
                    const seals = ['.seal-avatar', '.auth-seal', '.auth-card h1', '.draw-title', '.trib-title'];
                    const out = { sans: [], seals: [] };
                    for (const s of selectors) {
                        const el = document.querySelector(s);
                        if (el) out.sans.push({ sel: s, ff: getComputedStyle(el).fontFamily });
                    }
                    for (const s of seals) {
                        const el = document.querySelector(s);
                        if (el) out.seals.push({ sel: s, ff: getComputedStyle(el).fontFamily });
                    }
                    return out;
                })()"""
            )
            # Also check zones tab card/list selectors (expand zones-tomb and zones-areas)
            await cdp.eval_js("document.querySelector('.nav-item[data-tab=\"zones\"]')?.click()")
            await asyncio.sleep(0.15)
            await cdp.eval_js(
                """(() => {
                    document.querySelector('#pane-zones [data-acc-toggle="zones-tomb"]')?.click();
                    document.querySelector('#pane-zones [data-acc-toggle="zones-areas"]')?.click();
                })()"""
            )
            await asyncio.sleep(0.1)
            typo_zones = await cdp.eval_js(
                """(() => {
                    const selectors = ['.ink-card', '.tomb-info-head strong', '.zone-row-info strong'];
                    return selectors.map(s => {
                        const el = document.querySelector(s);
                        return el ? { sel: s, ff: getComputedStyle(el).fontFamily } : null;
                    }).filter(Boolean);
                })()"""
            )

            all_sans = typo_dao["sans"] + typo_zones
            for item in all_sans:
                ff = item["ff"].lower()
                check_true(
                    not any(bad in ff for bad in ("kaiti", "stkaiti", "楷体")),
                    f"Forbidden KaiTi font computed on {item['sel']}: {item['ff']}",
                )
                if item["sel"] in (".nav-item", ".hero-name"):
                    # Song UI v2 section 9.2 explicitly uses --v2-song-serif here.
                    check_true("noto serif sc" in ff and "songti sc" in ff,
                               f"Missing Song UI title font on {item['sel']}: {item['ff']}")
                else:
                    check_true(
                        any(good in ff for good in ("pingfang", "microsoft yahei", "noto sans", "system-ui", "sans-serif")),
                        f"Expected modern sans-serif on {item['sel']}, got: {item['ff']}",
                    )
            for item in typo_dao["seals"]:
                ff = item["ff"].lower()
                check_true(
                    not any(bad in ff for bad in ("kaiti", "stkaiti", "楷体")),
                    f"Forbidden KaiTi font computed on seal/heading {item['sel']}: {item['ff']}",
                )
            print(f"[PASS] Computed font-family verified across {len(all_sans)} UI elements + {len(typo_dao['seals'])} seals/headings (zero KaiTi)")

            # 4. Smart bag & recommended gear controls + #loot-compare-card hidden
            await cdp.eval_js("document.querySelector('.nav-item[data-tab=\"bag\"]')?.click()")
            await asyncio.sleep(0.15)
            for bag_act in ("bag_sort", "bag_equip_recommended", "bag_melt_inferior"):
                await cdp.eval_js(f"document.querySelector('[data-bag-act=\"{bag_act}\"]')?.click()")
                await asyncio.sleep(0.2)
                loot_hidden = await cdp.eval_js("document.querySelector('#loot-compare-card')?.hidden")
                check_true(loot_hidden is True, f"#loot-compare-card became visible after {bag_act}!")

            await cdp.eval_js("document.querySelector('.nav-item[data-tab=\"dao\"]')?.click()")
            await asyncio.sleep(0.15)
            await cdp.eval_js("document.querySelector('#btn-quick-equip')?.click()")
            await asyncio.sleep(0.2)
            loot_hidden = await cdp.eval_js("document.querySelector('#loot-compare-card')?.hidden")
            check_true(loot_hidden is True, "#loot-compare-card became visible after #btn-quick-equip!")
            print("[PASS] Smart bag controls & recommended gear work; #loot-compare-card stays hidden")

            # 5. Repeated Tomb Draw & Tribulation ceremonies (start -> stop -> start)
            tomb_res = await cdp.eval_js(
                """(() => {
                    const ov = document.querySelector('#tomb-draw-overlay');
                    const cv = document.querySelector('#tomb-draw-canvas');
                    if (!ov || !cv || !window.WebGLCeremonies) return { ok: false, reason: 'missing' };
                    ov.hidden = false;
                    const r1 = window.WebGLCeremonies.startTombDraw(cv);
                    window.WebGLCeremonies.updateTombDraw?.(40);
                    window.WebGLCeremonies.pulseTombPull?.();
                    window.WebGLCeremonies.stopTombDraw();
                    const r2 = window.WebGLCeremonies.startTombDraw(cv);
                    window.WebGLCeremonies.updateTombDraw?.(90);
                    window.WebGLCeremonies.stopTombDraw();
                    ov.hidden = true;
                    return { ok: !!(r1 && r2), r1, r2 };
                })()"""
            )
            check_true(tomb_res and tomb_res.get("ok"), f"Repeated Tomb Draw WebGL ceremony failed: {tomb_res}")

            trib_res = await cdp.eval_js(
                """(() => {
                    const ov = document.querySelector('#tribulation-overlay');
                    const cv = document.querySelector('#trib-canvas');
                    if (!ov || !cv || !window.WebGLCeremonies) return { ok: false, reason: 'missing' };
                    const opts = { swordShape: 'classic', palette: { blade: '#dce8e4', edge: '#2b6b5c', accent: '#c99535' } };
                    ov.hidden = false;
                    const r1 = window.WebGLCeremonies.startTribulation(cv, opts);
                    window.WebGLCeremonies.strikeTribulation?.(0, 3, false);
                    window.WebGLCeremonies.finishTribulation?.(true);
                    window.WebGLCeremonies.stopTribulation();
                    const r2 = window.WebGLCeremonies.startTribulation(cv, opts);
                    window.WebGLCeremonies.strikeTribulation?.(0, 3, true);
                    window.WebGLCeremonies.finishTribulation?.(false);
                    window.WebGLCeremonies.stopTribulation();
                    ov.hidden = true;
                    return { ok: !!(r1 && r2), r1, r2 };
                })()"""
            )
            check_true(trib_res and trib_res.get("ok"), f"Repeated Tribulation WebGL ceremony failed: {trib_res}")
            print("[PASS] Repeated Tomb Draw & Tribulation ceremonies (start -> stop -> start) with pooled WebGL")

            # Stage-only previews never start a server challenge.
            await cdp.eval_js("document.querySelector('.nav-item[data-tab=dao]')?.click()")
            forms = await cdp.eval_js("""(async () => {
                const stage=WebGLInkStage, book=InkMob3D, seen=new Set(), animate=book.animate;
                // Live idle-game updates can clear the synthetic encounter between frames.
                const sync=stage.syncHordeConfig, configure=stage.syncConfig;
                const previousMode=stage.getActivityMode();
                stage.setActivityMode("hunt");
                let encounter;
                stage.syncConfig=stage.syncHordeConfig=opts=>sync({...opts,...encounter});
                book.animate=function(model,...args){
                    if(InkExpansion.bosses[model.id])seen.add(model.id);
                    animate(model,...args);
                };
                try {
                    for(let i=2;i<=6;i++)for(const life of [1,.5]){
                        encounter={bossMode:true,bossRealmStage:i,bossFormStage:i,bossSpecies:"",bossLife:life};
                        sync(encounter);
                        for(let j=0;j<12&&!seen.has(InkExpansion.form(i,life));j++)
                            await new Promise(requestAnimationFrame);
                    }
                    return [...seen];
                } finally {
                    book.animate=animate; stage.syncHordeConfig=sync; stage.syncConfig=configure;
                    sync({bossMode:false});
                    stage.setActivityMode(previousMode);
                }
            })()""")
            check_true(len(forms)==10, f"Missing mobile boss forms: {forms} {cdp.page_errors} {cdp.console_errors}")
            print("[PASS] Ten animated mobile boss forms")

            # 6. Final check: zero runtime console/page/HTTP errors
            check_true(not cdp.console_errors, "Console errors detected:\n  " + "\n  ".join(cdp.console_errors))
            check_true(not cdp.page_errors, "Page/WebGL exceptions detected:\n  " + "\n  ".join(cdp.page_errors))
            check_true(not cdp.http_errors, "HTTP >= 400 errors detected:\n  " + "\n  ".join(cdp.http_errors))
            print("[PASS] Zero console.error, zero pageerror, zero HTTP >= 400 responses")

        finally:
            if cdp:
                await cdp.close()
            if edge_proc.poll() is None:
                edge_proc.terminate()
                try:
                    edge_proc.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    edge_proc.kill()
                    edge_proc.wait(timeout=3)


def main() -> int:
    parser = argparse.ArgumentParser(description="SwordIdle headless Edge CDP verification")
    parser.add_argument("--url", default="http://127.0.0.1:8766", help="Target server URL")
    parser.add_argument("--spawn-server", action="store_true", help="Spawn isolated server with temp save copy")
    parser.add_argument("--edge-path", default=DEFAULT_EDGE, help="Path to msedge.exe")
    parser.add_argument("--timeout", type=float, default=45.0, help="Readiness timeout in seconds")
    args = parser.parse_args()

    server: IsolatedServer | None = None
    try:
        with tempfile.TemporaryDirectory(prefix="swordidle_srv_") as td:
            target_url = args.url.rstrip("/")
            if args.spawn_server:
                server = IsolatedServer(Path(td))
                server.start()
                target_url = server.url
                print(f"[INFO] Spawned isolated server at {target_url}")

            asyncio.run(run_browser_checks(target_url, args.edge_path, args.timeout))
    except BrowserCheckFailure as exc:
        print(f"[FAIL] {exc}", file=sys.stderr)
        return 1
    except Exception as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        return 1
    finally:
        if server:
            server.stop()

    print("\nALL BROWSER ACCEPTANCE CHECKS PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
