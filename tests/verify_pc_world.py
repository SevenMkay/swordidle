#!/usr/bin/env python3
"""
SwordIdle (一剑问道) — PC Open-World Headless Edge CDP Verification Suite.

Covers SPEC.md §6:
  1. Static forbidden-token & cache-busting checks (`backdrop-filter`, `🪷`,
     `KaiTi`/`STKaiti`/`楷体` in PC files, `?v=sw21` in `frontend/web.html`,
     optional `--check-mobile-clean`).
  2. Launch 1: WebGL 3D Mode at 1280x800
     (`--enable-webgl --ignore-gpu-blocklist --enable-unsafe-swiftshader`):
     - WebGLBigWorld.isReady() === true && WebGLBigWorld.is2DFallback() === false
     - HUD hydration, zero overflow, valid visible images, zero KaiTi computed font,
       `#btn-auto-roam` displays `R` keycap
     - All PC controls: WASD, Right-Click pathfinding (incl. near-horizon),
       Shift dash, Left-Click & Space slash, Q, E, R, 1-5 drawers + close,
       H hide/show HUD, M Moyu removal check, Esc Boss Key live idle telemetry
     - >= 60 rAF frames during active play (positive deltas, max_dt < 500ms)
     - Screenshot capture (world, drawer, Boss Key dashboard) to --screenshot-dir
     - Zero console.error, zero Runtime.exceptionThrown, zero HTTP >= 400
  3. Launch 2: 2D Canvas Fallback Mode at 1280x800 (`--disable-webgl`):
     - WebGLBigWorld.isReady() === true && WebGLBigWorld.is2DFallback() === true
     - HUD hydration, zero overflow, valid visible images, zero KaiTi computed font
     - All PC controls, >= 60 rAF frames, screenshot capture, zero errors

Usage:
  python tests/verify_pc_world.py --spawn-server
  python tests/verify_pc_world.py --spawn-server --check-mobile-clean --screenshot-dir C:\\tmp\\shots
"""
from __future__ import annotations

import argparse
import asyncio
import base64
import hashlib
import json
import math
import os
import re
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
FRONTEND_DIR = ROOT / "frontend"
SERVER_DIR = ROOT / "server"
DATA_SAVE = ROOT / "data" / "save.json"
DEFAULT_EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

PC_FILES = (
    FRONTEND_DIR / "web.html",
    FRONTEND_DIR / "web-world.css",
    FRONTEND_DIR / "web-world.js",
    FRONTEND_DIR / "webgl-big-world.js",
)

PRESERVED_FILES = (
    "frontend/index.html",
    "frontend/sword-idle.css",
    "frontend/sword-idle.js",
    "frontend/webgl-ink-stage.js",
    "frontend/webgl-ceremonies.js",
    "frontend/sword-spirit-art.js",
    "server/app.py",
    "data/save.json",
)

EXPECTED_WEB_HTML_ASSETS = (
    "./sword-idle.css?v=sw84",
    "./web-world.css?v=sw97-maiden",
    "./vendor/three.min.js?v=r147",
    "./ink-icons.js?v=sw68",
    "./cultivation-analytics.js?v=sw60",
    "./ink-expansion.js?v=phantom1",
    "./ink-wilds.js?v=sw145",
    "./ink-bestiary.js?v=beasts4",
    "./ink-mob-3d.js?v=phantom1",
    "./hero-wardrobe.css?v=sw92-wardrobe",
    "./assets/hero-heads/mh08-data.js?v=wuxia1",
    "./assets/hero-heads/qing-head-data.js?v=qing2",
    "./assets/hero-heads/lotus-head-data.js?v=wardrobe3",
    "./hero-heads.js?v=wardrobe4",
    "./hero-wardrobe.js?v=wardrobe4",
    "./ink-flying-swords.js?v=sw143",
    "./ink-king-arts.js?v=sw145",
    "./ink-sword-arts.js?v=sw145",
    "./ink-weather.js?v=sw146",
    "./webgl-ink-stage.js?v=sw146",
    "./webgl-ceremonies.js?v=sw54",
    "./ink-landscape.js?v=sw144",
    "./ink-architecture.js?v=sw141",
    "./ink-domains.js?v=sw146",
    "./ink-ascension.js?v=sw146",
    "./webgl-big-world.js?v=sw146",
    "./sword-spirit-art.js?v=sw54",
    "./web-world.js?v=sw146",
)

VIEWPORT_W = 1280
VIEWPORT_H = 800


class PcWorldCheckFailure(AssertionError):
    pass


def check_true(cond: bool, msg: str) -> None:
    if not cond:
        raise PcWorldCheckFailure(msg)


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


# ---------------------------------------------------------------------------
# 1. Static Checks (SPEC.md §6.1)
# ---------------------------------------------------------------------------

def _strip_comments(text: str, suffix: str) -> str:
    if suffix == ".css":
        return re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    if suffix == ".js":
        text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
        return re.sub(r"(?m)//.*$", "", text)
    if suffix == ".html":
        return re.sub(r"<!--.*?-->", "", text, flags=re.S)
    if suffix == ".py":
        return re.sub(r"(?m)#.*$", "", text)
    return text


def run_static_checks(check_mobile_clean: bool) -> None:
    text_exts = {".py", ".html", ".css", ".js", ".svg", ".json", ".md"}
    lotus_hits: list[str] = []
    backdrop_hits: list[str] = []

    for base in (FRONTEND_DIR, SERVER_DIR):
        for p in base.rglob("*"):
            if not p.is_file() or "__pycache__" in p.parts:
                continue
            if p.suffix.lower() not in text_exts or p.name == "three.min.js":
                continue
            raw = p.read_text(encoding="utf-8", errors="replace")
            rel = str(p.relative_to(ROOT))
            if "🪷" in raw:
                lotus_hits.append(rel)
            code_only = _strip_comments(raw, p.suffix.lower())
            if "backdrop-filter" in code_only.lower():
                backdrop_hits.append(rel)

    check_true(not lotus_hits, f"Forbidden '🪷' found in: {', '.join(lotus_hits)}")
    check_true(not backdrop_hits, f"Forbidden active 'backdrop-filter' found in: {', '.join(backdrop_hits)}")

    # KaiTi / STKaiti / 楷体 check across all 4 PC files (CSS, HTML, JS, Canvas ctx.font)
    kaiti_hits: list[str] = []
    kaiti_re = re.compile(r"(kaiti|stkaiti|楷体)", re.IGNORECASE)
    for p in PC_FILES:
        check_true(p.is_file(), f"Missing PC file: {p}")
        text = p.read_text(encoding="utf-8", errors="replace")
        code_only = _strip_comments(text, p.suffix.lower())
        for lineno, line in enumerate(code_only.splitlines(), 1):
            if kaiti_re.search(line):
                kaiti_hits.append(f"{p.relative_to(ROOT)}:{lineno}: {line.strip()[:80]}")
    check_true(not kaiti_hits, "Forbidden KaiTi/STKaiti/楷体 found in PC files:\n  " + "\n  ".join(kaiti_hits))

    # Cache busting check in frontend/web.html
    web_html = (FRONTEND_DIR / "web.html").read_text(encoding="utf-8")
    missing_assets = [asset for asset in EXPECTED_WEB_HTML_ASSETS if asset not in web_html]
    check_true(
        not missing_assets,
        f"frontend/web.html missing expected cache-busted asset URL(s): {missing_assets}",
    )
    stale_sw20 = re.findall(r"""(?:href|src)=["']([^"']*\?v=sw20)["']""", web_html)
    check_true(
        not stale_sw20,
        f"frontend/web.html still references stale ?v=sw20 asset(s): {stale_sw20}",
    )

    print("[PASS] Static PC checks: zero backdrop-filter, zero '🪷', zero KaiTi/楷体, asset versions verified")

    if check_mobile_clean:
        res = subprocess.run(
            ["git", "status", "--porcelain", "--", *PRESERVED_FILES],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
            check=False,
        )
        check_true(res.returncode == 0, f"git status failed: {res.stderr.strip()}")
        dirty = [ln for ln in res.stdout.splitlines() if ln.strip()]
        check_true(
            not dirty,
            "Preserved mobile/backend/save files were modified:\n  " + "\n  ".join(dirty),
        )
        print("[PASS] Mobile, backend, and data/save.json preserved clean (zero git changes)")


# ---------------------------------------------------------------------------
# 2. Isolated Server & CDP Client
# ---------------------------------------------------------------------------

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

    async def key_press(self, code: str, key: str, vk: int, hold_sec: float = 0.04) -> None:
        await self.call(
            "Input.dispatchKeyEvent",
            {"type": "rawKeyDown", "code": code, "key": key, "windowsVirtualKeyCode": vk, "nativeVirtualKeyCode": vk},
        )
        if hold_sec > 0:
            await asyncio.sleep(hold_sec)
        await self.call(
            "Input.dispatchKeyEvent",
            {"type": "keyUp", "code": code, "key": key, "windowsVirtualKeyCode": vk, "nativeVirtualKeyCode": vk},
        )

    async def mouse_click(self, x: float, y: float, button: str = "left", hold_sec: float = 0.05) -> None:
        btn_flag = 1 if button == "left" else 2
        await self.call("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": x, "y": y, "button": "none"})
        await self.call(
            "Input.dispatchMouseEvent",
            {"type": "mousePressed", "x": x, "y": y, "button": button, "buttons": btn_flag, "clickCount": 1},
        )
        if hold_sec > 0:
            await asyncio.sleep(hold_sec)
        await self.call(
            "Input.dispatchMouseEvent",
            {"type": "mouseReleased", "x": x, "y": y, "button": button, "buttons": 0, "clickCount": 1},
        )

    async def capture_screenshot(self, out_path: Path) -> None:
        res = await self.call("Page.captureScreenshot", {"format": "png", "fromSurface": True})
        data = res.get("data")
        check_true(bool(data), f"Empty screenshot data for {out_path}")
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_bytes(base64.b64decode(data))


# ---------------------------------------------------------------------------
# 3. PC Open-World Browser Verification (Launch 1: WebGL 3D, Launch 2: 2D Fallback)
# ---------------------------------------------------------------------------

async def verify_pc_launch(
    base_url: str,
    edge_path: str,
    timeout: float,
    expect_2d_fallback: bool,
    screenshot_dir: Path | None,
    isolated: bool = False,
) -> None:
    mode_tag = "Launch 2 (2D Fallback)" if expect_2d_fallback else "Launch 1 (WebGL 3D)"
    prefix = "launch2_2d" if expect_2d_fallback else "launch1_webgl"
    check_true(Path(edge_path).is_file(), f"Edge executable not found at: {edge_path}")

    cdp_port = find_free_port()
    with tempfile.TemporaryDirectory(prefix=f"swordidle_{prefix}_", ignore_cleanup_errors=True) as td:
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
            f"--window-size={VIEWPORT_W},{VIEWPORT_H}",
        ]
        if expect_2d_fallback:
            edge_cmd.append("--disable-webgl")
        else:
            edge_cmd.extend(["--enable-webgl", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"])
        edge_cmd.append("about:blank")

        edge_proc = subprocess.Popen(edge_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        cdp: CDPClient | None = None
        try:
            ws_url = None
            deadline = time.time() + 15.0
            while time.time() < deadline:
                if edge_proc.poll() is not None:
                    err = edge_proc.stderr.read().decode("utf-8", errors="replace") if edge_proc.stderr else ""
                    raise RuntimeError(f"[{mode_tag}] Edge exited early ({edge_proc.returncode}): {err}")
                try:
                    with urllib.request.urlopen(f"http://127.0.0.1:{cdp_port}/json/list", timeout=1.0) as r:
                        for t in json.loads(r.read()):
                            if t.get("type") == "page" and t.get("webSocketDebuggerUrl"):
                                ws_url = t["webSocketDebuggerUrl"]
                                break
                    if ws_url:
                        break
                except Exception:
                    await asyncio.sleep(0.15)
            check_true(bool(ws_url), f"[{mode_tag}] Could not connect to Edge CDP on port {cdp_port}")

            cdp = CDPClient(ws_url)
            await cdp.connect()
            await cdp.call("Runtime.enable")
            await cdp.call("Page.enable")
            await cdp.call("Log.enable")
            await cdp.call("Network.enable")
            await cdp.call(
                "Emulation.setDeviceMetricsOverride",
                {
                    "width": VIEWPORT_W,
                    "height": VIEWPORT_H,
                    "deviceScaleFactor": 1,
                    "mobile": False,
                },
            )

            target_url = f"{base_url}/web.html"
            await cdp.call("Page.navigate", {"url": target_url})

            # Wait for hydration + WebGLBigWorld.isReady()
            ready_deadline = time.time() + timeout
            ready_info = None
            while time.time() < ready_deadline:
                ready_info = await cdp.eval_js(
                    """(() => {
                        const shell = document.querySelector('#web-world-shell');
                        const auth = document.querySelector('#auth-overlay');
                        const pwr = document.querySelector('#hud-power');
                        const cv = document.querySelector('#web-world-canvas');
                        const bw = window.WebGLBigWorld;
                        const ready = !!(bw && typeof bw.isReady === 'function' && bw.isReady());
                        const is2d = !!(bw && typeof bw.is2DFallback === 'function' && bw.is2DFallback());
                        return {
                            hasShell: !!shell,
                            authHidden: auth ? auth.hidden : true,
                            powerText: pwr ? pwr.textContent.trim() : '',
                            canvasW: cv ? cv.width : 0,
                            canvasH: cv ? cv.height : 0,
                            ready,
                            is2d,
                        };
                    })()"""
                )
                if (
                    ready_info
                    and ready_info["hasShell"]
                    and ready_info["authHidden"]
                    and ready_info["powerText"]
                    and ready_info["powerText"] != "0"
                    and ready_info["ready"]
                    and ready_info["canvasW"] >= VIEWPORT_W
                ):
                    break
                await asyncio.sleep(0.2)

            check_true(
                bool(ready_info and ready_info["ready"]),
                f"[{mode_tag}] App or WebGLBigWorld failed to become ready within {timeout}s: {ready_info}",
            )
            check_true(
                ready_info["is2d"] is expect_2d_fallback,
                f"[{mode_tag}] Expected WebGLBigWorld.is2DFallback() === {expect_2d_fallback}, got {ready_info['is2d']}",
            )
            await asyncio.sleep(0.4)
            print(
                f"[PASS] {mode_tag} hydrated at {VIEWPORT_W}x{VIEWPORT_H}: "
                f"isReady=True, is2DFallback={ready_info['is2d']}, power={ready_info['powerText']}"
            )

            if not expect_2d_fallback:
                paths = await cdp.eval_js("""(() => {
                  const {walk} = window.InkArchitecture;
                  const checks = [walk(0, 0, false) === 0, walk(0, 0, true) === 0,
                    walk(0, 10, true) === .75, walk(0, 10, false) === 0,
                    walk(-121.07, 30.5, true, -1) > .8, walk(-128.4, 136.4, false, -1) > .8];
                  for (const s of [-1,1]) {
                    for (const d of [-1,1]) {
                      const x=11.51*s, z=17.58*d;
                      checks.push(walk(x,z,false)>.85,walk(x,z,true)===0,
                        walk(x,z-3,false)<.15,walk(x,z+3,false)<.15);
                    }
                    const x=s<0?-14.8:14.2,z=s<0?4.5:5.2,yaw=s<0 ? .72 : -.68;
                    const dx=x+3.32*Math.sin(yaw)-s*1.534,dz=z+3.32*Math.cos(yaw)-11.333;
                    let prev=.75;
                    for(let j=0;j<=30;j++){
                      const y=walk(s*1.534+dx*j/30,11.333+dz*j/30,true);
                      checks.push(y>=.74 && Math.abs(y-prev)<.11);
                      prev=y;
                    }
                    checks.push(Math.abs(prev-1.57)<.02);
                  }
                  return checks.every(Boolean);
                })()""")
                check_true(paths, "Bridge and wharf walk heights inconsistent across the two maps")
                print("[PASS] Four town bridges, two fishing walks, wharf and two exterior crossings")

            # Optional live boss round trip. Only the test server may receive game actions.
            if isolated and not expect_2d_fallback and os.environ.get("SWORDIDLE_TOMB_REVIEW") == "1":
                await cdp.key_press("Digit4", "4", 52)
                await asyncio.sleep(.6)
                await cdp.eval_js("""document.querySelector('[data-adv-hub-enter="tomb"]')?.click()""")
                await asyncio.sleep(.5)
                await cdp.eval_js("""document.querySelector('[data-select-tomb-layer="1"]')?.click()""")
                await asyncio.sleep(.5)
                if screenshot_dir:
                    await cdp.capture_screenshot(screenshot_dir / "tomb-entry.png")
                await cdp.eval_js("""document.querySelector('[data-boss-id="tomb_1"]')?.click()""")
                for _ in range(40):
                    await asyncio.sleep(.2)
                    if await cdp.eval_js("WebGLBigWorld.getWorldState().domainId"):
                        break
                await asyncio.sleep(.65)
                if screenshot_dir:
                    await cdp.capture_screenshot(screenshot_dir / "tomb-battle.png")
                current = await cdp.eval_js("WebGLBigWorld.getWorldState().domainId")
                check_true(current in ("old_huai", "jade_qilin"), f"First challenge did not load: {current}")
                await cdp.eval_js("document.querySelector('#btn-boss-retreat').click()")
                for _ in range(40):
                    await asyncio.sleep(.2)
                    if not await cdp.eval_js("WebGLBigWorld.getWorldState().domainId"):
                        break
                check_true(not await cdp.eval_js("WebGLBigWorld.getWorldState().domainId"), "Retreat failed")
                check_true(not (cdp.page_errors or cdp.console_errors or cdp.http_errors),
                           str(cdp.page_errors + cdp.console_errors + cdp.http_errors))
                print("[PASS] Entered and left a server-backed sword tomb battle")
                return

            # Optional art review on the isolated server. Keep the normal acceptance run unchanged.
            if screenshot_dir and not expect_2d_fallback and os.environ.get("SWORDIDLE_SCENERY_REVIEW") == "1":
                await cdp.eval_js("""(() => {
                    const style=document.createElement('style');
                    style.textContent='body * {visibility:hidden!important} #web-world-canvas{visibility:visible!important}';
                    document.head.append(style);
                })()""")
                # An engine-only switch gets reverted by the next world snapshot.
                # Only click the map switch on the temporary save copy.
                regions = {
                    "qingyun_world": ["sanctum", "tomb", "pillars", "crimson", "frost", "lotus", "reef"],
                    "fishing_village": ["village", "bamboo", "grove", "brook", "foothill", "stream"],
                }
                count = 0
                for map_id, locations in regions.items():
                    if await cdp.eval_js("WebGLBigWorld.getWorldMap()") != map_id:
                        if not isolated:
                            continue
                        await cdp.eval_js(
                            f"""document.querySelector('#web-world-map-pills [data-world-map-switch="{map_id}"]').click()"""
                        )
                        for _ in range(60):
                            await asyncio.sleep(.1)
                            if await cdp.eval_js("WebGLBigWorld.getWorldMap()") == map_id:
                                break
                        else:
                            raise PcWorldCheckFailure(f"Could not switch isolated save to {map_id}")
                    for region in locations:
                        await cdp.eval_js("""(id=>{
                            const world=WebGLBigWorld;
                            if(id!=='reef')return world.teleportToLandmark(id==='village'?'sanctum':id);
                            const list=world.LANDMARKS;
                            list.push({...list[0],id,x:146,z:134,isTown:false});
                            try{return world.teleportToLandmark(id)}finally{list.pop()}
                        })(""" + json.dumps(region) + ")")
                        await asyncio.sleep(.83)
                        check_true(await cdp.eval_js("WebGLBigWorld.getWorldMap()") == map_id,
                                   f"Unexpected map while capturing {region}")
                        await cdp.capture_screenshot(screenshot_dir / f"scene-{region}.png")
                        count += 1
                check_true(not (cdp.page_errors or cdp.console_errors or cdp.http_errors),
                           str(cdp.page_errors + cdp.console_errors + cdp.http_errors))
                print(f"[PASS] {count} scenery views")
                return

            # Verify InkBestiary & InkMob3D modules are loaded and ready
            ink_modules = await cdp.eval_js(
                """(() => ({
                    hasBestiarySample: typeof window.InkBestiary?.sample === 'function',
                    hasBestiaryFrame: typeof window.InkBestiary?.frame === 'function',
                    hasMob3DCreate: typeof window.InkMob3D?.create === 'function',
                    hasMob3DAnimate: typeof window.InkMob3D?.animate === 'function',
                }))()"""
            )
            check_true(
                bool(ink_modules and ink_modules["hasBestiarySample"] and ink_modules["hasBestiaryFrame"]),
                f"[{mode_tag}] window.InkBestiary is not loaded/ready: {ink_modules}",
            )
            check_true(
                bool(ink_modules and ink_modules["hasMob3DCreate"] and ink_modules["hasMob3DAnimate"]),
                f"[{mode_tag}] window.InkMob3D is not loaded/ready: {ink_modules}",
            )
            print(f"[PASS] {mode_tag} InkBestiary & InkMob3D modules loaded and ready")

            # Overflow, visible images, #btn-auto-roam keycap, typography
            base_checks = await cdp.eval_js(
                """(() => {
                    const docSw = document.documentElement.scrollWidth;
                    const docSh = document.documentElement.scrollHeight;
                    const cvRect = document.querySelector('#web-world-canvas')?.getBoundingClientRect();
                    const roamKbd = document.querySelector('#btn-auto-roam kbd')?.textContent?.trim() || '';
                    const badImgs = Array.from(document.querySelectorAll('img'))
                        .filter(im => {
                            if (im.closest('[hidden]')) return false;
                            const r = im.getBoundingClientRect();
                            return r.width > 0 && r.height > 0 && !(im.complete && im.naturalWidth > 0);
                        })
                        .map(im => im.getAttribute('src'));
                    const typoSelectors = [
                        'body', '.web-hero-card', '.hero-name', '.realm-pill', '#hud-power',
                        '.web-landmark-pill', '.web-minimap-loc', '.web-util-btn',
                        '#btn-skill-basic', '#btn-spirit-skill', '#btn-ult',
                        '#btn-auto-roam', '.web-drawer-tab', '.web-controls-hint'
                    ];
                    const typo = [];
                    for (const s of typoSelectors) {
                        const el = document.querySelector(s);
                        if (el) typo.push({ sel: s, ff: getComputedStyle(el).fontFamily });
                    }
                    const rectOf = (sel) => {
                        const el = document.querySelector(sel);
                        if (!el || el.closest('[hidden]')) return null;
                        const r = el.getBoundingClientRect();
                        return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
                    };
                    const rSpirit = rectOf('#spirit-companion');
                    const rDock = rectOf('.web-bottom-dock');
                    const rCombatRow = rectOf('.web-combat-row');
                    const rBbar = rectOf('#web-bottom-cult-bar');
                    const rNextRealm = rectOf('#web-next-realm-card');
                    const rGuide = rectOf('#guide-strip');
                    const rQuest = rectOf('#quest-strip');
                    const nextRealmDisplay = (() => {
                        const el = document.querySelector('#web-next-realm-card');
                        return el ? getComputedStyle(el).display : 'none';
                    })();
                    const rectsOverlap = (a, b) => !!(a && b && a.width > 0 && a.height > 0 && b.width > 0 && b.height > 0 &&
                        a.left + 0.5 < b.right && a.right - 0.5 > b.left && a.top + 0.5 < b.bottom && a.bottom - 0.5 > b.top);
                    const combinedBottomH = (rCombatRow && rBbar) ? (rBbar.bottom - rCombatRow.top) : 999;
                    return {
                        docSw,
                        docSh,
                        cvW: cvRect ? cvRect.width : 0,
                        cvH: cvRect ? cvRect.height : 0,
                        roamKbd,
                        badImgs,
                        typo,
                        spiritDockOverlap: rectsOverlap(rSpirit, rDock),
                        spiritBbarOverlap: rectsOverlap(rSpirit, rBbar),
                        rSpirit,
                        rDock,
                        rCombatRow,
                        rBbar,
                        combinedBottomH,
                        nextRealmHidden: nextRealmDisplay === 'none' || !rNextRealm || rNextRealm.width === 0,
                        guideVisible: !!(rGuide && rGuide.width > 0 && rGuide.height > 0),
                        questVisible: !!(rQuest && rQuest.width > 0 && rQuest.height > 0),
                        rGuide,
                    };
                })()"""
            )
            check_true(
                base_checks["docSw"] <= VIEWPORT_W and base_checks["docSh"] <= VIEWPORT_H,
                f"[{mode_tag}] Viewport overflow detected: scroll={base_checks['docSw']}x{base_checks['docSh']} > {VIEWPORT_W}x{VIEWPORT_H}",
            )
            check_true(
                not base_checks["spiritDockOverlap"] and not base_checks["spiritBbarOverlap"],
                f"[{mode_tag}] #spirit-companion overlaps bottom dock/bar (drawer closed): spirit={base_checks['rSpirit']}, dock={base_checks['rDock']}, bbar={base_checks['rBbar']}",
            )
            check_true(
                base_checks["nextRealmHidden"],
                f"[{mode_tag}] Legacy #web-next-realm-card must be hidden (merged into #guide-strip)",
            )
            check_true(
                not (base_checks["guideVisible"] and base_checks["questVisible"]),
                f"[{mode_tag}] Duplicate quest clutter: both #guide-strip and #quest-strip are visible simultaneously",
            )
            check_true(
                bool(base_checks["rBbar"]) and base_checks["rBbar"]["width"] < VIEWPORT_W * 0.72,
                f"[{mode_tag}] #web-bottom-cult-bar must be centered non-full-width (<72% viewport): {base_checks['rBbar']}",
            )
            check_true(
                base_checks["combinedBottomH"] <= 80.0,
                f"[{mode_tag}] Combined bottom HUD height (.web-combat-row -> #web-bottom-cult-bar) too tall: {base_checks['combinedBottomH']:.1f}px > 80px",
            )
            check_true(
                base_checks["cvW"] >= VIEWPORT_W and base_checks["cvH"] >= VIEWPORT_H,
                f"[{mode_tag}] Canvas size too small: {base_checks['cvW']}x{base_checks['cvH']}",
            )
            check_true(
                base_checks["roamKbd"] == "R",
                f"[{mode_tag}] Expected #btn-auto-roam keycap 'R', got {base_checks['roamKbd']!r}",
            )
            check_true(
                not base_checks["badImgs"],
                f"[{mode_tag}] Broken visible images: {base_checks['badImgs']}",
            )
            for item in base_checks["typo"]:
                ff = item["ff"].lower()
                check_true(
                    not any(bad in ff for bad in ("kaiti", "stkaiti", "楷体")),
                    f"[{mode_tag}] Forbidden KaiTi font computed on {item['sel']}: {item['ff']}",
                )
                check_true(
                    any(good in ff for good in ("pingfang", "microsoft yahei", "noto sans", "system-ui", "sans-serif")),
                    f"[{mode_tag}] Expected modern sans-serif on {item['sel']}, got: {item['ff']}",
                )
            print(
                f"[PASS] {mode_tag} layout & typography: zero overflow, R keycap, "
                f"bottomH={base_checks['combinedBottomH']:.1f}px, bbarW={base_checks['rBbar']['width']:.0f}px, "
                f"{len(base_checks['typo'])} elements sans-serif"
            )

            # sw54 Hover-HUD verification: #guide-strip, #btn-skill-basic, #web-bottom-cult-bar
            hover_targets = [
                ("#guide-strip", ".web-guide-hover-panel", True),
                ("#btn-skill-basic", "#btn-skill-basic .web-skill-hover-tip", False),
                ("#web-bottom-cult-bar", "#web-bottom-cult-bar .web-bbar-hover-tip", False),
            ]
            for trigger_sel, tip_sel, check_overflow in hover_targets:
                trig_rect = await cdp.eval_js(
                    f"""(() => {{
                        const el = document.querySelector({json.dumps(trigger_sel)});
                        if (!el || el.closest('[hidden]')) return null;
                        const r = el.getBoundingClientRect();
                        return {{ cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height }};
                    }})()"""
                )
                if trigger_sel == "#guide-strip" and (not trig_rect or trig_rect["w"] <= 0):
                    continue
                check_true(
                    bool(trig_rect and trig_rect["w"] > 0 and trig_rect["h"] > 0),
                    f"[{mode_tag}] Hover trigger {trigger_sel} not visible: {trig_rect}",
                )
                await cdp.call("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": trig_rect["cx"], "y": trig_rect["cy"], "button": "none"})
                tip_state = None
                for _ in range(10):
                    await asyncio.sleep(0.08)
                    tip_state = await cdp.eval_js(
                        f"""(() => {{
                            const tip = document.querySelector({json.dumps(tip_sel)});
                            if (!tip) return null;
                            const cs = getComputedStyle(tip);
                            const r = tip.getBoundingClientRect();
                            return {{
                                vis: cs.visibility,
                                op: parseFloat(cs.opacity || '0'),
                                w: r.width,
                                h: r.height,
                                left: r.left,
                                right: r.right,
                                top: r.top,
                                bottom: r.bottom,
                                textLen: (tip.textContent || '').trim().length,
                                docSw: document.documentElement.scrollWidth,
                                docSh: document.documentElement.scrollHeight,
                            }};
                        }})()"""
                    )
                    if tip_state and tip_state["vis"] == "visible" and tip_state["op"] >= 0.85:
                        break
                check_true(
                    bool(tip_state and tip_state["vis"] == "visible" and tip_state["op"] > 0.7 and tip_state["w"] > 40 and tip_state["textLen"] > 4),
                    f"[{mode_tag}] Hovering {trigger_sel} failed to reveal {tip_sel}: {tip_state}",
                )
                if check_overflow:
                    check_true(
                        tip_state["docSw"] <= VIEWPORT_W and tip_state["docSh"] <= VIEWPORT_H
                        and tip_state["left"] >= 0 and tip_state["right"] <= VIEWPORT_W and tip_state["bottom"] <= VIEWPORT_H,
                        f"[{mode_tag}] Hover popover {tip_sel} overflowed viewport: {tip_state}",
                    )
            await cdp.call("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": 640, "y": 360, "button": "none"})
            await asyncio.sleep(0.2)
            print(f"[PASS] {mode_tag} sw54 hover popovers verified (#guide-strip, #btn-skill-basic, #web-bottom-cult-bar)")

            # Screenshot 1: default open-world view
            if screenshot_dir is not None:
                await cdp.capture_screenshot(screenshot_dir / f"{prefix}_world.png")

            # Controls test 1: WASD movement changes hero (x, z)
            pos_before = await cdp.eval_js("window.WebGLBigWorld.getMinimapData()?.hero")
            check_true(
                pos_before and math.isfinite(pos_before["x"]) and math.isfinite(pos_before["z"]),
                f"[{mode_tag}] Invalid initial minimap hero coords: {pos_before}",
            )
            await cdp.call("Input.dispatchKeyEvent", {"type": "rawKeyDown", "code": "KeyW", "key": "w", "windowsVirtualKeyCode": 87})
            await cdp.call("Input.dispatchKeyEvent", {"type": "rawKeyDown", "code": "KeyD", "key": "d", "windowsVirtualKeyCode": 68})
            await asyncio.sleep(0.35)
            await cdp.call("Input.dispatchKeyEvent", {"type": "keyUp", "code": "KeyW", "key": "w", "windowsVirtualKeyCode": 87})
            await cdp.call("Input.dispatchKeyEvent", {"type": "keyUp", "code": "KeyD", "key": "d", "windowsVirtualKeyCode": 68})
            await asyncio.sleep(0.08)
            pos_after_wasd = await cdp.eval_js("window.WebGLBigWorld.getMinimapData()?.hero")
            dist_wasd = math.hypot(pos_after_wasd["x"] - pos_before["x"], pos_after_wasd["z"] - pos_before["z"])
            check_true(
                dist_wasd > 0.25,
                f"[{mode_tag}] WASD movement did not move hero meaningfully: before={pos_before}, after={pos_after_wasd}",
            )

            # Controls test 2: Right-Click pathfinding (mid-ground + upper horizon edge case)
            await cdp.mouse_click(860, 420, button="right")
            await asyncio.sleep(0.25)
            horizon_aim = await cdp.eval_js("window.WebGLBigWorld.aimAngleFromScreen(640, 40)")
            check_true(
                isinstance(horizon_aim, (int, float)) and math.isfinite(horizon_aim),
                f"[{mode_tag}] aimAngleFromScreen near horizon returned non-finite: {horizon_aim!r}",
            )
            await cdp.mouse_click(640, 40, button="right")
            await asyncio.sleep(0.1)

            # Controls test 3: Shift dash, Left-Click & Space slash, Q, E, R
            await cdp.key_press("ShiftLeft", "Shift", 16)
            await asyncio.sleep(0.12)
            await cdp.mouse_click(760, 390, button="left")
            await asyncio.sleep(0.1)
            await cdp.key_press("Space", " ", 32)
            await asyncio.sleep(0.1)
            await cdp.key_press("KeyQ", "q", 81)
            await asyncio.sleep(0.1)
            await cdp.key_press("KeyE", "e", 69)
            await asyncio.sleep(0.12)

            roam0 = await cdp.eval_js("document.querySelector('#btn-auto-roam')?.getAttribute('aria-pressed')")
            await cdp.key_press("KeyR", "r", 82)
            await asyncio.sleep(0.1)
            roam1 = await cdp.eval_js("document.querySelector('#btn-auto-roam')?.getAttribute('aria-pressed')")
            check_true(
                roam0 != roam1 and roam1 in ("true", "false"),
                f"[{mode_tag}] KeyR did not toggle #btn-auto-roam aria-pressed: {roam0!r} -> {roam1!r}",
            )
            # Ensure autoRoam is active during rAF frame pacing check, then restore later
            if roam1 != "true":
                await cdp.key_press("KeyR", "r", 82)
                await asyncio.sleep(0.08)

            # Active play >= 60 rAF frames
            await cdp.mouse_click(720, 410, button="left")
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
                f"[{mode_tag}] Expected >= 60 rAF frames, got {raf_timestamps}",
            )
            deltas = [raf_timestamps[i + 1] - raf_timestamps[i] for i in range(len(raf_timestamps) - 1)]
            med_dt = statistics.median(deltas)
            max_dt = max(deltas)
            check_true(all(d > 0 for d in deltas), f"[{mode_tag}] Non-positive rAF delta: {deltas[:10]}")
            check_true(max_dt < 500.0, f"[{mode_tag}] Severe compositor stall: max_dt={max_dt:.1f}ms")
            print(f"[PASS] {mode_tag} controls + {len(raf_timestamps)} rAF frames (median={med_dt:.1f}ms, max={max_dt:.1f}ms)")

            # Toggle R back off cleanly if needed
            await cdp.key_press("KeyR", "r", 82)
            await asyncio.sleep(0.08)

            # Controls test 4: 1-5 consolidated monochrome drawer tabs (with Dongfu) + screenshot + close
            expected_tabs = [
                ("Digit1", "1", 49, "cultivate", "修行"),
                ("Digit2", "2", 50, "dongfu", "洞府"),
                ("Digit3", "3", 51, "bag", "行囊"),
                ("Digit4", "4", 52, "adventure", "历练"),
                ("Digit5", "5", 53, "settings", "设置"),
            ]
            for idx, (code, key, vk, tab_id, tab_title) in enumerate(expected_tabs):
                await cdp.key_press(code, key, vk)
                await cdp.eval_js(
                    """(async () => {
                        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
                        const els = [...document.querySelectorAll('#web-drawer, .web-bottom-dock, #spirit-companion')];
                        const anims = els.flatMap(el => (el.getAnimations ? el.getAnimations() : []));
                        if (anims.length) {
                            await Promise.race([
                                Promise.all(anims.map(a => a.finished.catch(() => {}))),
                                new Promise(r => setTimeout(r, 1200)),
                            ]);
                        }
                        const imgs = [...document.querySelectorAll('#web-drawer-body img')].filter(im => !im.complete);
                        if (imgs.length) {
                            await Promise.race([
                                Promise.all(imgs.map(im => new Promise(r => { im.addEventListener('load', r, { once: true }); im.addEventListener('error', r, { once: true }); }))),
                                new Promise(r => setTimeout(r, 1500)),
                            ]);
                        }
                        await new Promise(r => requestAnimationFrame(r));
                    })()"""
                )
                d_info = await cdp.eval_js(
                    f"""(() => {{
                        const dr = document.querySelector('#web-drawer');
                        const title = document.querySelector('#web-drawer-title')?.textContent?.trim();
                        const body = document.querySelector('#web-drawer-body');
                        const activeBtn = document.querySelector('.web-drawer-tab[data-drawer="{tab_id}"]');
                        const badImgs = Array.from(body ? body.querySelectorAll('img') : [])
                            .filter(im => {{
                                if (im.closest('[hidden]')) return false;
                                const r = im.getBoundingClientRect();
                                return r.width > 0 && r.height > 0 && !(im.complete && im.naturalWidth > 0);
                            }})
                            .map(im => im.getAttribute('src'));
                        const els = Array.from(body ? body.querySelectorAll('button, strong, span, div, h3, p, label') : []).slice(0, 20);
                        const kaitiEls = els
                            .filter(el => /(kaiti|stkaiti|楷体)/i.test(getComputedStyle(el).fontFamily || ''))
                            .map(el => el.className || el.tagName);
                        const rectOf = (sel) => {{
                            const el = document.querySelector(sel);
                            if (!el || el.closest('[hidden]')) return null;
                            const r = el.getBoundingClientRect();
                            return {{ left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }};
                        }};
                        const rectsOverlap = (a, b) => !!(a && b && a.width > 0 && a.height > 0 && b.width > 0 && b.height > 0 &&
                            a.left + 0.5 < b.right && a.right - 0.5 > b.left && a.top + 0.5 < b.bottom && a.bottom - 0.5 > b.top);
                        const rSpirit = rectOf('#spirit-companion');
                        const rDock = rectOf('.web-bottom-dock');
                        const rBbar = rectOf('#web-bottom-cult-bar');
                        const rDrawer = rectOf('#web-drawer');
                        const rRightTop = rectOf('.web-right-top');
                        const rTopCenter = rectOf('.web-top-center');
                        return {{
                            hidden: dr ? dr.hidden : true,
                            title,
                            isActive: activeBtn ? activeBtn.classList.contains('is-active') : false,
                            bodyLen: body ? body.innerHTML.length : 0,
                            docSw: document.documentElement.scrollWidth,
                            badImgs,
                            kaitiEls,
                            overlaps: {{
                                spiritDock: rectsOverlap(rSpirit, rDock),
                                spiritBbar: rectsOverlap(rSpirit, rBbar),
                                drawerDock: rectsOverlap(rDrawer, rDock),
                                drawerBbar: rectsOverlap(rDrawer, rBbar),
                                drawerRightTop: rectsOverlap(rDrawer, rRightTop),
                                drawerTopCenter: rectsOverlap(rDrawer, rTopCenter),
                            }},
                            rects: {{ rSpirit, rDock, rBbar, rDrawer, rRightTop, rTopCenter }},
                        }};
                    }})()"""
                )
                check_true(
                    d_info["hidden"] is False and d_info["isActive"] and d_info["title"] == tab_title and d_info["bodyLen"] > 50,
                    f"[{mode_tag}] Drawer tab {tab_id} failed to open via {code}: {d_info}",
                )
                check_true(d_info["docSw"] <= VIEWPORT_W, f"[{mode_tag}] Overflow with drawer {tab_id}: {d_info['docSw']}")
                check_true(not d_info["badImgs"], f"[{mode_tag}] Broken images in drawer {tab_id}: {d_info['badImgs']}")
                check_true(not d_info["kaitiEls"], f"[{mode_tag}] KaiTi font in drawer {tab_id}: {d_info['kaitiEls']}")
                ov = d_info["overlaps"]
                check_true(
                    not any(ov.values()),
                    f"[{mode_tag}] HUD/Drawer/Dock overlap with drawer {tab_id} open: overlaps={ov}, rects={d_info['rects']}",
                )
                if tab_id == "settings":
                    sky = await cdp.eval_js(Path(__file__).with_name("check_ink_weather.js").read_text(encoding="utf8"))
                    check_true(sky == "ok", f"Weather: {sky}")
                if tab_id == "settings" and not expect_2d_fallback:
                    robe = await cdp.eval_js(Path(__file__).with_name("check_hero_wardrobe.js").read_text(encoding="utf8"))
                    check_true(robe == "ok", f"Hero wardrobe: {robe}")
                    print("[PASS] All five wardrobe selections updated the live hero")
                if idx == 1 and screenshot_dir is not None:
                    await cdp.capture_screenshot(screenshot_dir / f"{prefix}_drawer.png")

            # Close drawer via #btn-close-drawer
            await cdp.eval_js("document.querySelector('#btn-close-drawer')?.click()")
            await asyncio.sleep(0.12)
            drawer_closed = await cdp.eval_js("document.querySelector('#web-drawer')?.hidden")
            check_true(drawer_closed is True, f"[{mode_tag}] Drawer failed to close on #btn-close-drawer")
            print(f"[PASS] {mode_tag} drawers 1-5 open/overflow/images/typography/close verified")

            sky_result = await cdp.eval_js(Path(__file__).with_name("check_weather_render.js").read_text(encoding="utf8"))
            check_true(sky_result == 'ok', f"Weather render/restore failed: {sky_result}")
            print("[PASS] Weather controls, rain/snow and temporary tribulation override")

            terrace = await cdp.eval_js(Path(__file__).with_name("check_ascension.js").read_text(encoding="utf8"), timeout=45.0)
            check_true(terrace == ("canvas" if expect_2d_fallback else "webgl"), f"Unexpected terrace engine {terrace}")
            print(f"[PASS] {mode_tag} realm entry, two seals, trial and retreat")

            # Controls test 5: H hide/show HUD
            await cdp.key_press("KeyH", "h", 72)
            await asyncio.sleep(0.12)
            hud_hidden_1 = await cdp.eval_js("document.body.classList.contains('is-hud-hidden')")
            check_true(hud_hidden_1 is True, f"[{mode_tag}] KeyH did not enable body.is-hud-hidden")
            await cdp.key_press("KeyH", "h", 72)
            await asyncio.sleep(0.12)
            hud_hidden_0 = await cdp.eval_js("document.body.classList.contains('is-hud-hidden')")
            check_true(hud_hidden_0 is False, f"[{mode_tag}] Second KeyH did not restore HUD")

            # Regression check: H (hide HUD) -> 1 -> Esc must cleanly enter body.is-boss-key (and Esc exits)
            await cdp.key_press("KeyH", "h", 72)
            await asyncio.sleep(0.1)
            await cdp.key_press("Digit1", "1", 49)
            await asyncio.sleep(0.1)
            await cdp.key_press("Escape", "Escape", 27)
            await asyncio.sleep(0.15)
            h_boss_on = await cdp.eval_js(
                "(() => ({ bossCls: document.body.classList.contains('is-boss-key'), ovHidden: document.querySelector('#boss-key-overlay')?.hidden }))()"
            )
            check_true(
                h_boss_on["bossCls"] is True and h_boss_on["ovHidden"] is False,
                f"[{mode_tag}] H -> 1 -> Esc regression failed to enter Boss Key: {h_boss_on}",
            )
            await cdp.key_press("Escape", "Escape", 27)
            await asyncio.sleep(0.15)
            h_boss_off = await cdp.eval_js(
                "(() => ({ bossCls: document.body.classList.contains('is-boss-key'), ovHidden: document.querySelector('#boss-key-overlay')?.hidden, hudHidden: document.body.classList.contains('is-hud-hidden') }))()"
            )
            check_true(
                h_boss_off["bossCls"] is False and h_boss_off["ovHidden"] is True,
                f"[{mode_tag}] Esc after H -> 1 -> Esc failed to exit Boss Key cleanly: {h_boss_off}",
            )
            if h_boss_off["hudHidden"]:
                await cdp.key_press("KeyH", "h", 72)
                await asyncio.sleep(0.1)

            # Controls test 6: Verify M Moyu mode is completely removed
            moyu_absent = await cdp.eval_js(
                """(() => ({
                    btnExists: !!document.querySelector('#btn-moyu-lite'),
                    barExists: !!document.querySelector('#moyu-mini-bar'),
                }))()"""
            )
            check_true(
                moyu_absent["btnExists"] is False and moyu_absent["barExists"] is False,
                f"[{mode_tag}] Legacy Moyu UI elements still present in DOM: {moyu_absent}",
            )
            await cdp.key_press("KeyM", "m", 77)
            await asyncio.sleep(0.16)
            moyu_after_key = await cdp.eval_js(
                """(() => {
                    window.SwordWebWorld?.setMoyuMode?.(1);
                    return {
                        moyuLiteCls: document.body.classList.contains('is-moyu-lite'),
                        moyuMode: window.SwordWebWorld?.getState?.()?.moyuMode ?? -1,
                    };
                })()"""
            )
            check_true(
                moyu_after_key["moyuLiteCls"] is False and moyu_after_key["moyuMode"] == 0,
                f"[{mode_tag}] Pressing M or setMoyuMode(1) activated legacy Moyu mode: {moyu_after_key}",
            )

            # Controls test 7: Esc Boss Key live idle telemetry dashboard + zero overflow + screenshot + exit
            await cdp.key_press("Escape", "Escape", 27)
            await asyncio.sleep(0.22)
            boss_on = await cdp.eval_js(
                """(() => {
                    const ov = document.querySelector('#boss-key-overlay');
                    const txt = (sel) => (document.querySelector(sel)?.textContent || '').trim();
                    const lifeRows = Array.from(document.querySelectorAll('#bk-life-tbody tr')).map(
                        tr => (tr.textContent || '').trim()
                    );
                    const logItems = Array.from(document.querySelectorAll('#bk-log-list li')).map(
                        li => (li.textContent || '').trim()
                    );
                    return {
                        cls: document.body.classList.contains('is-boss-key'),
                        ovHidden: ov ? ov.hidden : true,
                        docSw: document.documentElement.scrollWidth,
                        docSh: document.documentElement.scrollHeight,
                        realm: txt('#bk-realm'),
                        area: txt('#bk-area'),
                        hp: txt('#bk-hp'),
                        gold: txt('#bk-gold'),
                        sword: txt('#bk-sword'),
                        kills: txt('#bk-kills'),
                        pending: txt('#bk-pending'),
                        pillPanel: txt('#bk-pill-panel'),
                        lifeRowCount: lifeRows.length,
                        lifeRowsNonEmpty: lifeRows.every(r => r.length > 0),
                        logCount: logItems.length,
                        logsNonEmpty: logItems.every(l => l.length > 0),
                        hasHarvestBtn: !!document.querySelector('#btn-bk-harvest'),
                        hasRoamBtn: !!document.querySelector('#btn-bk-roam'),
                        hasExitBtn: !!document.querySelector('#btn-bk-exit'),
                    };
                })()"""
            )
            check_true(
                boss_on["cls"] is True and boss_on["ovHidden"] is False,
                f"[{mode_tag}] Esc failed to activate Boss Key dashboard: {boss_on}",
            )
            check_true(
                boss_on["docSw"] <= VIEWPORT_W and boss_on["docSh"] <= VIEWPORT_H,
                f"[{mode_tag}] Boss Key dashboard overflow detected: {boss_on['docSw']}x{boss_on['docSh']} > {VIEWPORT_W}x{VIEWPORT_H}",
            )
            check_true(
                bool(boss_on["realm"]) and bool(boss_on["area"]) and bool(boss_on["pillPanel"])
                and boss_on["lifeRowCount"] == 4 and boss_on["lifeRowsNonEmpty"]
                and boss_on["logCount"] >= 1 and boss_on["logsNonEmpty"]
                and boss_on["hasHarvestBtn"] and boss_on["hasRoamBtn"] and boss_on["hasExitBtn"],
                f"[{mode_tag}] Boss Key telemetry incomplete: {boss_on}",
            )
            if screenshot_dir is not None and not expect_2d_fallback:
                await cdp.capture_screenshot(screenshot_dir / f"{prefix}_boss_key.png")
            await cdp.key_press("Escape", "Escape", 27)
            await asyncio.sleep(0.18)
            boss_off = await cdp.eval_js(
                "(() => ({ cls: document.body.classList.contains('is-boss-key'), ovHidden: document.querySelector('#boss-key-overlay')?.hidden }))()"
            )
            check_true(
                boss_off["cls"] is False and boss_off["ovHidden"] is True,
                f"[{mode_tag}] Second Esc failed to exit Boss Key dashboard: {boss_off}",
            )
            print(f"[PASS] {mode_tag} HUD hide (H), Moyu (M) removed, Boss Key (Esc) live telemetry verified")

            # The initial town is a safe zone. Verify actual pose changes outside it.
            await cdp.eval_js("""(() => {
                const book = WebGLBigWorld.is2DFallback() ? window.InkBestiary : window.InkMob3D;
                window.inkChanges = 0;
                window.inkMob3DCalls = 0;
                if (book === window.InkMob3D) {
                    const animate = book.animate;
                    book.animate = function(model, ...args) {
                        window.inkMob3DCalls++;
                        const joint = model && model.group && (model.group.children[1] || model.group.children[0]);
                        const before = joint ? (joint.rotation.x + joint.rotation.y + joint.rotation.z + joint.scale.x) : 0;
                        animate(model, ...args);
                        if (joint && before !== joint.rotation.x + joint.rotation.y + joint.rotation.z + joint.scale.x) window.inkChanges++;
                    };
                    window.WebGLBigWorld.teleportToLandmark('bamboo');
                    return;
                }
                const sample = book.sample;
                const previous = new WeakMap();
                book.sample = function(m, ...args) {
                    const pose = sample(m, ...args);
                    if (previous.has(m) && previous.get(m) !== pose) window.inkChanges++;
                    previous.set(m, pose);
                    return pose;
                };
                window.WebGLBigWorld.teleportToLandmark('bamboo');
            })()""")
            for _ in range(30):
                await asyncio.sleep(.2)
                if await cdp.eval_js("window.inkChanges >= 3"):
                    break
            bamboo_stats = await cdp.eval_js("({ inkChanges: window.inkChanges || 0, inkMob3DCalls: window.inkMob3DCalls || 0 })")
            check_true(bamboo_stats["inkChanges"] >= 3, f"[{mode_tag}] No animated mobs in bamboo: {bamboo_stats}")
            if not expect_2d_fallback:
                check_true(
                    bamboo_stats["inkMob3DCalls"] >= 3,
                    f"[{mode_tag}] Expected active InkMob3D.animate calls in bamboo, got: {bamboo_stats}",
                )
            if screenshot_dir is not None:
                await cdp.capture_screenshot(screenshot_dir / f"{prefix}_bamboo.png")
            print(f"[PASS] {mode_tag} animated monster poses in bamboo ({bamboo_stats})")

            # Exercise every transformation without mutating server progression.
            forms = await cdp.eval_js("""(async () => {
              // Exiting Boss Key enables auto-roam. A live assist cast can freeze the preview
              // boss and cancel the windup that this test needs to observe.
              const roam=document.querySelector('#btn-auto-roam');
              if(roam?.getAttribute('aria-pressed')==='true')roam.click();
              const world = window.WebGLBigWorld, ids = [];
              const sync=world.syncConfig;
              let encounter;
              world.syncConfig=opts=>sync({...opts,...encounter});
              window.finishBossPreview=()=>{world.syncConfig=sync;sync({bossMode:false})};
              for (let stage=2;stage<=6;stage++) {
                sync({bossMode:false});
                for (const life of [1,.5]) {
                  const species=InkExpansion.form(stage,life);
                  encounter={bossMode:true,bossRealmStage:stage-1,bossLife:life,tombSpecies:species};
                  sync(encounter);
                  await new Promise(requestAnimationFrame);
                  await new Promise(requestAnimationFrame);
                  if(!world.is2DFallback() && (world.getWorldState().domainId!==species ||
                     world.getMinimapData().mobs.some(m=>!m.isBoss || m.isFieldBoss))) return ids;
                  const list = world.getMinimapData().mobs.filter(m=>m.isBoss && !m.isFieldBoss);
                  if (list.length!==1 || list[0].species!==InkExpansion.form(stage,life)) return ids;
                  ids.push(list[0].species);
                }
              }
              return ids;
            })()""")
            check_true(len(set(forms)) == 10, f"[{mode_tag}] Boss forms: {forms}")
            await asyncio.sleep(.42)
            if screenshot_dir is not None:
                await cdp.capture_screenshot(screenshot_dir / f"{prefix}_giant.png")
            # Use client-only test damage against the preview boss. No progress or save changes.
            cast = await cdp.eval_js("""(() => {
              const world = WebGLBigWorld;
              const arts = Object.keys(InkSwordArts.skills);
              const hit = world.castElementalSpellAtLocked({spellId:'fire_l3_c',element:'fire',dmg:1});
              return [arts.length,hit.hit];
            })()""")
            check_true(cast == [65, True], f"[{mode_tag}] Flying sword cast failed: {cast}")
            await asyncio.sleep(.32)
            if screenshot_dir is not None:
                await cdp.capture_screenshot(screenshot_dir / f"{prefix}_wings.png")
            # Observe a real telegraph and its resolution in the existing preview.
            await cdp.eval_js("""(() => {
              const k=InkKingArts, hits=k.hits;
              window.kingPreview={};
              k.hits=(cast,x,z)=>{
                const hit=hits(cast,x,z);
                window.kingPreview.contact={id:cast.id,name:cast.name,hit};
                return hit;
              };
              const paint=k.paint;
              k.paint=(cast,t,tell,tools)=>{
                if(tell)window.kingPreview.warning=cast.name;
                return paint(cast,t,tell,tools);
              };
              const finish=window.finishBossPreview;
              window.finishBossPreview=()=>{k.hits=hits;k.paint=paint;finish()};
            })()""")
            for _ in range(80):
                if await cdp.eval_js("!!window.kingPreview.warning"):
                    break
                await asyncio.sleep(.1)
            if screenshot_dir is not None:
                await asyncio.sleep(.32)
                await cdp.capture_screenshot(screenshot_dir / f"{prefix}_warning.png")
            for _ in range(32):
                if await cdp.eval_js("!!window.kingPreview.contact"):
                    break
                await asyncio.sleep(.1)
            preview = await cdp.eval_js("window.kingPreview")
            await cdp.eval_js("window.finishBossPreview()")
            check_true(preview.get("warning") and preview["warning"] == preview.get("contact", {}).get("name"),
                       f"[{mode_tag}] Boss skill telegraph / impact mismatch: {preview}")
            print(f"[PASS] {mode_tag} king skill {preview['contact']}")
            check_true(await cdp.eval_js("!WebGLBigWorld.getWorldState().domainId && WebGLBigWorld.getMinimapData().mobs.some(m=>!m.isBoss)"),
                       "Open world not restored on leaving the tomb")
            print(f"[PASS] {mode_tag} ten distinct boss forms and return to world")

            # Exercise all three patrol rotations without awarding loot or changing the player's save.
            patrol = await cdp.eval_js("""(() => {
              const world=WebGLBigWorld, map=world.getWorldMap(), field=InkWilds.field;
              const seen=new Set(), small=new Set(), phantoms=new Set(), counts=[];
              try {
                for (const round of [0,1,2]) {
                  InkWilds.field=zone=>field(zone,round);
                  for (const next of ['qingyun_world','fishing_village']) {
                    world.setWorldMap(next);
                    const mobs=world.getMinimapData().mobs;
                    counts.push(mobs.filter(m=>m.isFieldBoss).length);
                    for(const m of mobs){
                      if(m.isFieldBoss && InkWilds.bosses[m.species]) seen.add(m.species);
                      if(InkWilds.small[m.species])small.add(m.species);
                      if(InkExpansion.phantoms[m.species])phantoms.add(m.species);
                    }
                  }
                }
              } finally { InkWilds.field=field; world.setWorldMap(map); }
              return {count:seen.size,small:small.size,phantoms:phantoms.size,counts};
            })()""")
            check_true(patrol["count"] == 13 and patrol["counts"] == [4, 1, 4, 1, 4, 1] and patrol["small"] == 20,
                       f"[{mode_tag}] wild patrol spawns: {patrol}")
            check_true(patrol["phantoms"] == 3, f"[{mode_tag}] phantom spawns: {patrol}")
            print(f"[PASS] {mode_tag} 3 phantoms, 20 wild beasts and 13 field bosses across both maps")

            # Final error assertions (including WebGL shader compilation / runtime errors)
            shader_errs = [e for e in cdp.console_errors if "shader" in e.lower() or "webgl" in e.lower() or "glsl" in e.lower()]
            check_true(not shader_errs, f"[{mode_tag}] WebGL/shader errors:\n  " + "\n  ".join(shader_errs))
            check_true(not cdp.console_errors, f"[{mode_tag}] Console errors:\n  " + "\n  ".join(cdp.console_errors))
            check_true(not cdp.page_errors, f"[{mode_tag}] Uncaught exceptions:\n  " + "\n  ".join(cdp.page_errors))
            check_true(not cdp.http_errors, f"[{mode_tag}] HTTP >= 400:\n  " + "\n  ".join(cdp.http_errors))
            print(f"[PASS] {mode_tag} zero console.error, zero pageerror, zero WebGL shader errors, zero HTTP >= 400")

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
    parser = argparse.ArgumentParser(description="SwordIdle PC Open-World headless Edge CDP verification")
    parser.add_argument("--url", default="http://127.0.0.1:8766", help="Target server URL")
    parser.add_argument("--spawn-server", action="store_true", help="Spawn isolated server with temp save copy")
    parser.add_argument("--edge-path", default=DEFAULT_EDGE, help="Path to msedge.exe")
    parser.add_argument("--timeout", type=float, default=45.0, help="Readiness timeout in seconds")
    parser.add_argument("--screenshot-dir", default=None, help="Directory to save PNG screenshots")
    parser.add_argument("--skip-static", action="store_true", help="Skip static forbidden-token checks")
    parser.add_argument("--check-mobile-clean", action="store_true", help="Assert preserved mobile/backend/save files have zero git diff")
    args = parser.parse_args()

    save_hash_before = sha256_file(DATA_SAVE)
    screenshot_dir = Path(args.screenshot_dir) if args.screenshot_dir else None

    server: IsolatedServer | None = None
    try:
        if not args.skip_static:
            run_static_checks(check_mobile_clean=args.check_mobile_clean)

        with tempfile.TemporaryDirectory(prefix="swordidle_pc_srv_") as td:
            target_url = args.url.rstrip("/")
            if args.spawn_server:
                server = IsolatedServer(Path(td))
                server.start()
                target_url = server.url
                print(f"[INFO] Spawned isolated server at {target_url}")

            asyncio.run(
                verify_pc_launch(
                    base_url=target_url,
                    edge_path=args.edge_path,
                    timeout=args.timeout,
                    expect_2d_fallback=False,
                    isolated=args.spawn_server,
                    screenshot_dir=screenshot_dir,
                )
            )
            asyncio.run(
                verify_pc_launch(
                    base_url=target_url,
                    edge_path=args.edge_path,
                    timeout=args.timeout,
                    expect_2d_fallback=True,
                    screenshot_dir=screenshot_dir,
                )
            )
    except PcWorldCheckFailure as exc:
        print(f"[FAIL] {exc}", file=sys.stderr)
        return 1
    except Exception as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        return 1
    finally:
        if server:
            server.stop()

    save_hash_after = sha256_file(DATA_SAVE)
    if save_hash_before != save_hash_after:
        print("[FAIL] data/save.json was modified during verification!", file=sys.stderr)
        return 1

    print("\nALL PC OPEN-WORLD ACCEPTANCE CHECKS PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
