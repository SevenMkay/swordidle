#!/usr/bin/env python3
"""
SwordIdle (一剑问道) — Static Integrity & Numerical Balance Verification Suite.

Checks:
1. Static repository & dependency invariants:
   - server/app.py imports only Python standard library modules
   - frontend/assets/pixel-atlas/ has all 52 files & frontend/vendor/three.min.js exists
   - Zero occurrences of '🪷' and 'backdrop-filter' in frontend/ and server/
   - Zero KaiTi / STKaiti / 楷体 on non-seal / non-heading CSS rules in frontend/sword-idle.css
   - docs/numerical-balance-report.md exists and is non-empty
2. Numerical simulation & data/save.json compatibility (isolated temp copies; data/save.json untouched):
   - Loads data/save.json cleanly via SwordWorldEngine, defeats tomb_5 within time_limit, ascends to Stage 6 (化神境)
   - Steps fresh save through Stages 0->6, Layers 1->10, tomb_1->tomb_5, forging, smart bag,
     endless trial, adventure, idle combat time scaling (15m vs 8h), zone_area gating
   - Verifies _make_loot_item drops all 8 slots
   - Verifies monotonic power/EXP scaling and finite non-negative invariants
"""
from __future__ import annotations

import ast
import copy
import hashlib
import math
import os
import re
import shutil
import sys
import tempfile
import time
import types
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SERVER_APP = ROOT / "server" / "app.py"
FRONTEND_DIR = ROOT / "frontend"
SERVER_DIR = ROOT / "server"
DATA_SAVE = ROOT / "data" / "save.json"
REPORT_PATH = ROOT / "docs" / "numerical-balance-report.md"

EXPECTED_8_SLOTS = ("武器", "道袍", "剑冠", "玉佩", "护腕", "玉戒", "腰带", "剑履")
LEGACY_AREAS = (
    "0:稻草人",
    "0:稻草人(精英)",
    "0:蛤蟆",
    "0:多钩猫",
    "0:钉耙猫(精英)",
    "0:毒蜘蛛",
)
ALLOWED_SERIF_SELECTORS = frozenset({
    "#hud-seal",
    ".seal-avatar",
    ".auth-seal",
    ".realm-seal-lg",
    ".modal-seal",
    ".trib-seal-stamp",
    ".auth-card h1",
    ".draw-title",
    ".trib-title",
})


def sha256_file(path: Path) -> str | None:
    if not path.exists():
        return None
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


class VerificationFailure(AssertionError):
    pass


def check_true(cond: bool, msg: str) -> None:
    if not cond:
        raise VerificationFailure(msg)


def check_finite_nonneg(val: object, name: str, minimum: float = 0.0) -> None:
    if isinstance(val, bool) or not isinstance(val, (int, float)):
        raise VerificationFailure(f"{name} must be numeric, got {type(val).__name__}: {val!r}")
    if math.isnan(val) or math.isinf(val):
        raise VerificationFailure(f"{name} must be finite, got {val!r}")
    if val < minimum:
        raise VerificationFailure(f"{name} must be >= {minimum}, got {val!r}")


# ---------------------------------------------------------------------------
# 1. Static Repository Checks
# ---------------------------------------------------------------------------

def check_app_stdlib() -> None:
    src = SERVER_APP.read_text(encoding="utf-8")
    tree = ast.parse(src, filename=str(SERVER_APP))
    stdlib_names = set(sys.stdlib_module_names) | {"__future__", "builtins"}
    non_stdlib: list[str] = []
    imported: set[str] = set()

    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                top = alias.name.split(".")[0]
                imported.add(top)
                if top not in stdlib_names:
                    non_stdlib.append(f"line {node.lineno}: import {alias.name}")
        elif isinstance(node, ast.ImportFrom):
            if node.level == 0 and node.module:
                top = node.module.split(".")[0]
                imported.add(top)
                if top not in stdlib_names:
                    non_stdlib.append(f"line {node.lineno}: from {node.module} import ...")

    check_true(
        not non_stdlib,
        "server/app.py contains non-stdlib imports: " + "; ".join(non_stdlib),
    )
    print(f"[PASS] server/app.py stdlib-only check ({len(imported)} stdlib modules)")


def check_assets() -> None:
    atlas_dir = FRONTEND_DIR / "assets" / "pixel-atlas"
    check_true(atlas_dir.is_dir(), f"Missing directory: {atlas_dir}")
    atlas_files = [p for p in atlas_dir.rglob("*") if p.is_file()]
    check_true(
        len(atlas_files) == 52,
        f"Expected 52 files in frontend/assets/pixel-atlas/, found {len(atlas_files)}",
    )
    three_js = FRONTEND_DIR / "vendor" / "three.min.js"
    check_true(three_js.is_file() and three_js.stat().st_size > 50_000, f"Missing or invalid {three_js}")
    print(f"[PASS] Assets check (52 pixel-atlas files + three.min.js {three_js.stat().st_size:,} bytes)")


def _strip_comments_for_code(text: str, suffix: str) -> str:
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


def check_forbidden_strings() -> None:
    text_exts = {".py", ".html", ".css", ".js", ".svg", ".json", ".md"}
    lotus_hits: list[str] = []
    backdrop_hits: list[str] = []
    backdrop_comment_notes: list[str] = []

    for base in (FRONTEND_DIR, SERVER_DIR):
        for p in base.rglob("*"):
            if not p.is_file():
                continue
            if "__pycache__" in p.parts or p.suffix.lower() not in text_exts:
                continue
            if p.name == "three.min.js":
                continue
            text = p.read_text(encoding="utf-8", errors="replace")
            rel = p.relative_to(ROOT)
            if "🪷" in text:
                lotus_hits.append(str(rel))
            code_only = _strip_comments_for_code(text, p.suffix.lower())
            if "backdrop-filter" in code_only.lower():
                backdrop_hits.append(str(rel))
            elif "backdrop-filter" in text.lower():
                backdrop_comment_notes.append(str(rel))

    check_true(not lotus_hits, f"Found forbidden '🪷' in: {', '.join(lotus_hits)}")
    check_true(not backdrop_hits, f"Found forbidden 'backdrop-filter' CSS/code in: {', '.join(backdrop_hits)}")
    note = f" (comment-only mention in {', '.join(backdrop_comment_notes)})" if backdrop_comment_notes else ""
    print(f"[PASS] Zero '🪷' and zero CSS/code 'backdrop-filter' across frontend/ and server/{note}")


def _strip_css_comments(css: str) -> str:
    return re.sub(r"/\*.*?\*/", "", css, flags=re.S)


def _iter_css_rules(css: str):
    """Yield (selector_text, body_text) for top-level and @media-nested CSS style rules."""
    i = 0
    n = len(css)
    while i < n:
        brace = css.find("{", i)
        if brace == -1:
            break
        sel = css[i:brace].strip()
        depth = 1
        j = brace + 1
        while j < n and depth > 0:
            if css[j] == "{":
                depth += 1
            elif css[j] == "}":
                depth -= 1
            j += 1
        body = css[brace + 1 : j - 1]
        if sel.startswith("@"):
            # Recurse into @media / @supports blocks, skip @keyframes bodies
            if sel.lower().startswith(("@media", "@supports")):
                yield from _iter_css_rules(body)
        else:
            yield sel, body
        i = j


def check_css_fonts() -> None:
    css_path = FRONTEND_DIR / "sword-idle.css"
    raw = css_path.read_text(encoding="utf-8")
    clean = _strip_css_comments(raw)

    kaiti_violations: list[str] = []
    serif_violations: list[str] = []

    for sel, body in _iter_css_rules(clean):
        sub_sels = [re.sub(r"\s+", " ", s.strip()) for s in sel.split(",") if s.strip()]
        is_seal_or_heading = bool(sub_sels) and all(
            s in ALLOWED_SERIF_SELECTORS for s in sub_sels
        )
        body_lower = body.lower()
        if any(tok in body_lower for tok in ("kaiti", "stkaiti", "楷体")):
            if not is_seal_or_heading:
                kaiti_violations.append(f"{sel!r} -> {body.strip()[:120]!r}")

        # Check font-family declarations using var(--serif) outside seal/heading rules
        for m in re.finditer(r"font-family\s*:\s*([^;]+)", body, flags=re.I):
            val = m.group(1).strip()
            if "var(--serif)" in val and not is_seal_or_heading:
                serif_violations.append(f"{sel!r} uses font-family: {val}")

    check_true(
        not kaiti_violations,
        "Found KaiTi/STKaiti/楷体 on non-seal/non-heading CSS rules:\n  " + "\n  ".join(kaiti_violations[:10]),
    )
    check_true(
        not serif_violations,
        "Found var(--serif) on non-seal/non-heading CSS rules:\n  " + "\n  ".join(serif_violations[:10]),
    )
    print("[PASS] CSS typography check (zero KaiTi/STKaiti and var(--serif) restricted to seals/headings)")


def check_balance_report() -> None:
    check_true(REPORT_PATH.is_file(), f"Missing balance report: {REPORT_PATH}")
    content = REPORT_PATH.read_text(encoding="utf-8").strip()
    check_true(len(content) >= 200, f"Balance report is too short ({len(content)} chars): {REPORT_PATH}")
    print(f"[PASS] Balance report present ({len(content):,} chars): {REPORT_PATH.relative_to(ROOT)}")


# ---------------------------------------------------------------------------
# 2. Isolated Engine Loader (Never touches data/save.json on disk)
# ---------------------------------------------------------------------------

def load_app_module(tmp_dir: Path) -> types.ModuleType:
    """Load server/app.py in memory with SAVE_FILE redirected to tmp_dir."""
    src = SERVER_APP.read_text(encoding="utf-8")
    init_save = tmp_dir / "_init_dummy_save.json"
    patched_src = src.replace(
        'SAVE_FILE = DATA_DIR / "save.json"',
        f"SAVE_FILE = Path({str(init_save)!r})",
        1,
    )
    check_true(patched_src != src, "Failed to redirect SAVE_FILE in isolated module loader")
    # Disable module-level atexit registration inside test loader
    patched_src = patched_src.replace("atexit.register(ENGINE.flush_save)", "pass")
    mod = types.ModuleType("swordidle_app_isolated")
    mod.__file__ = str(SERVER_APP)
    exec(compile(patched_src, str(SERVER_APP), "exec"), mod.__dict__)
    return mod


def make_engine(app_mod: types.ModuleType, save_path: Path):
    app_mod.SAVE_FILE = save_path
    return app_mod.SwordWorldEngine()


def assert_snapshot_invariants(snap: dict, ctx: str) -> None:
    check_true(snap.get("ok") is True, f"[{ctx}] snapshot ok != True")
    world = snap.get("world") or {}
    self_info = world.get("self") or {}
    sa = (snap.get("view") or {}).get("saved_ability") or {}
    asc = world.get("ascension") or {}
    fs = world.get("flying_sword") or {}
    zone = world.get("zone") or {}
    growth = world.get("growth") or {}

    for key in ("exp", "max_exp", "max_hp", "power", "dc_min", "dc_max", "ac_min", "ac_max"):
        check_finite_nonneg(self_info.get(key), f"[{ctx}] world.self.{key}")
        check_finite_nonneg(sa.get(key), f"[{ctx}] view.saved_ability.{key}")

    check_true(self_info["max_exp"] >= 1, f"[{ctx}] max_exp < 1: {self_info['max_exp']}")
    check_true(self_info["max_hp"] >= 1, f"[{ctx}] max_hp < 1: {self_info['max_hp']}")
    check_true(
        self_info["dc_min"] <= self_info["dc_max"],
        f"[{ctx}] dc_min ({self_info['dc_min']}) > dc_max ({self_info['dc_max']})",
    )
    check_true(
        self_info["ac_min"] <= self_info["ac_max"],
        f"[{ctx}] ac_min ({self_info['ac_min']}) > ac_max ({self_info['ac_max']})",
    )
    check_finite_nonneg(growth.get("gold"), f"[{ctx}] growth.gold")
    check_finite_nonneg(growth.get("lingfu"), f"[{ctx}] growth.lingfu")
    check_finite_nonneg(fs.get("spirit"), f"[{ctx}] flying_sword.spirit")
    check_finite_nonneg(fs.get("forge_cost"), f"[{ctx}] flying_sword.forge_cost", minimum=1)
    check_finite_nonneg(zone.get("exp_per_hour", 0), f"[{ctx}] zone.exp_per_hour")
    kpm = zone.get("kills_per_min", 0)
    check_finite_nonneg(kpm, f"[{ctx}] zone.kills_per_min")
    check_true(float(kpm) <= 16.01, f"[{ctx}] zone.kills_per_min={kpm} exceeds 16.0 grounded cap")

    nrp = world.get("next_realm_preview")
    check_true(isinstance(nrp, dict), f"[{ctx}] world.next_realm_preview missing")
    for k in (
        "current_stage", "current_name", "current_layer", "is_max_realm",
        "next_stage", "next_name", "next_is_body_temper", "next_unlock_note",
        "exp", "max_exp", "exp_pct", "req_layer", "layer_ok",
        "cur_power", "req_power", "power_ok", "cur_tomb", "req_tomb", "tomb_ok",
        "cur_forge", "rec_forge", "success_rate_pct", "can_breakthrough",
        "hp_gain_pct", "atk_gain_pct",
    ):
        check_true(k in nrp, f"[{ctx}] next_realm_preview missing key {k}: {nrp}")
    check_true(bool(nrp["next_name"]) and bool(nrp["next_unlock_note"]), f"[{ctx}] empty next_name/next_unlock_note: {nrp}")
    check_true(0 <= int(nrp["success_rate_pct"]) <= 100, f"[{ctx}] invalid success_rate_pct: {nrp['success_rate_pct']}")
    check_true(0.0 <= float(nrp["exp_pct"]) <= 100.0, f"[{ctx}] invalid exp_pct: {nrp['exp_pct']}")

    intro = world.get("intro_story")
    check_true(
        isinstance(intro, dict) and isinstance(intro.get("seen"), bool) and bool(intro.get("title")),
        f"[{ctx}] world.intro_story invalid: {intro}",
    )

    if not asc.get("maxed"):
        base_rate = asc.get("base_rate")
        elixir_rate = asc.get("elixir_rate")
        check_finite_nonneg(base_rate, f"[{ctx}] ascension.base_rate")
        check_finite_nonneg(elixir_rate, f"[{ctx}] ascension.elixir_rate")
        check_true(45 <= base_rate <= 95, f"[{ctx}] base_rate={base_rate} outside [45, 95]")
        check_true(elixir_rate <= 100, f"[{ctx}] elixir_rate={elixir_rate} > 100")
        check_true(base_rate <= elixir_rate, f"[{ctx}] base_rate={base_rate} > elixir_rate={elixir_rate}")


def fight_boss_within_limit(eng, boss_id: str) -> bool:
    """Challenge boss_id and simulate real-time player combat within time_limit."""
    snap, _, _ = eng.action({"action": "boss_challenge", "boss_id": boss_id})
    bb = snap["world"]["sword_tomb"].get("active_battle")
    check_true(bb is not None and bb["boss_id"] == boss_id, f"Failed to enter boss battle {boss_id}")
    time_limit = int(bb["time_limit"])

    # Simulate up to time_limit seconds of combat (1 hit/sec + 1 ult + 1 spirit assist if ready)
    ult_used = False
    spirit_used = False
    for sec in range(time_limit):
        if not eng.state.get("boss_battle"):
            break
        # Keep battle within simulated clock window by only doing real actions
        if not ult_used and (time.time() - float(eng.state.get("last_ult_ts", 0.0))) >= 1.2:
            eng.action({"action": "sword_ult"})
            ult_used = True
        elif not spirit_used and (time.time() - float(eng.state.get("last_spirit_skill_ts", 0.0))) >= 12.0:
            try:
                eng.action({"action": "spirit_assist_cast"})
                spirit_used = True
            except ValueError:
                pass
        else:
            eng.tick(force_hit=True)

        # Simulate basic slash cadence (1.0s per hit) without advancing wall-clock beyond limit
        if eng.state.get("boss_battle"):
            # Also simulate manual wave_sweep hits that a player clicks during a boss fight
            eng.action({"action": "wave_sweep", "slain": 1, "combo": sec + 1})

    outcome = eng.state.get("last_boss_outcome") or {}
    return eng.state.get("boss_battle") is None and bool(outcome.get("victory")) and outcome.get("boss_id") == boss_id


# ---------------------------------------------------------------------------
# 3. data/save.json Compatibility & Endgame Test
# ---------------------------------------------------------------------------

def test_existing_save_compatibility(app_mod: types.ModuleType, tmp_dir: Path) -> None:
    check_true(DATA_SAVE.is_file(), f"Missing {DATA_SAVE}")
    save_copy = tmp_dir / "save_compat.json"
    shutil.copy2(DATA_SAVE, save_copy)

    eng = make_engine(app_mod, save_copy)
    snap = eng.snapshot()
    assert_snapshot_invariants(snap, "save.json initial")

    check_true("玉佩" in (eng.state.get("worn") or {}), "save.json missing worn['玉佩']")
    intro_save = snap["world"].get("intro_story") or {}
    check_true(
        intro_save.get("seen") is True and intro_save.get("title") == "初临青云 · 问道序章",
        f"data/save.json must migrate with intro_story.seen == True, got {intro_save}",
    )
    u_save = snap["world"].get("unlocks") or {}
    check_true(
        u_save.get("all_unlocked") is True
        and u_save.get("cultivate") is True
        and u_save.get("dongfu") is True
        and u_save.get("squad") is True
        and u_save.get("advanced") is True,
        f"data/save.json must have all progressive unlocks enabled, got {u_save}",
    )
    asc = snap["world"]["ascension"]
    check_true(asc["stage"] == 5, f"Expected save.json stage == 5, got {asc['stage']}")
    check_true(asc["sub_layer"] == 10, f"Expected save.json sub_layer == 10, got {asc['sub_layer']}")

    # Defeat tomb_5 within time_limit
    won = fight_boss_within_limit(eng, "tomb_5")
    check_true(won, "data/save.json failed to defeat tomb_5 within time_limit!")
    check_true(int(eng.state.get("tomb_cleared", 0)) >= 5, "tomb_cleared did not reach 5 after tomb_5 victory")

    snap_after_boss = eng.snapshot()
    assert_snapshot_invariants(snap_after_boss, "save.json post-tomb_5")

    # Ascend into Stage 6 (凝丹境)
    ascended = False
    for _ in range(10):
        _, _, extra = eng.action({"action": "ascension_start", "use_body_elixir": True})
        trib = extra.get("tribulation") or {}
        if trib.get("success"):
            ascended = True
            break
    check_true(ascended, "data/save.json failed to ascend to Stage 6 (凝丹境) within 10 attempts")

    snap_s6 = eng.snapshot()
    assert_snapshot_invariants(snap_s6, "save.json Stage 6")
    check_true(snap_s6["world"]["ascension"]["stage"] == 6, "Expected realm_stage == 6")
    check_true(snap_s6["world"]["ascension"]["major_name"] == "凝丹境", "Expected major_name == '凝丹境'")
    check_true(snap_s6["world"]["combat_form"]["incarnate_unlocked"] is True, "Stage 6 save should keep incarnate_unlocked == True")
    cs_leg = snap_s6["world"]["flying_sword"].get("custom_sword")
    check_true(isinstance(cs_leg, dict) and cs_leg.get("blade_style") == "qingfeng", f"Legacy save missing hydrated custom_sword: {cs_leg}")
    print("[PASS] data/save.json compatibility: loaded cleanly, defeated tomb_5, ascended to 凝丹境, custom_sword hydrated")


# ---------------------------------------------------------------------------
# 4. Feature & Full Progression Simulation (Fresh Save)
# ---------------------------------------------------------------------------

def test_loot_8_slots(app_mod: types.ModuleType, tmp_dir: Path) -> None:
    eng = make_engine(app_mod, tmp_dir / "loot_test.json")
    seen_slots: set[str] = set()
    for _ in range(600):
        item = eng._make_loot_item(elite=True, min_tier=1)
        seen_slots.add(item["slot"])
        check_finite_nonneg(item["score"], "loot.score", minimum=1)
        check_finite_nonneg(item["atk"], "loot.atk")
        check_finite_nonneg(item["hp"], "loot.hp")
        check_finite_nonneg(item["melt_spirit"], "loot.melt_spirit", minimum=1)
        check_finite_nonneg(item["melt_gold"], "loot.melt_gold", minimum=1)
        if seen_slots == set(EXPECTED_8_SLOTS):
            break

    missing = set(EXPECTED_8_SLOTS) - seen_slots
    check_true(not missing, f"_make_loot_item did not produce all 8 slots; missing: {sorted(missing)}")
    print(f"[PASS] _make_loot_item produces all 8 slots: {', '.join(EXPECTED_8_SLOTS)}")


def test_zone_area_gating(app_mod: types.ModuleType, tmp_dir: Path) -> None:
    eng = make_engine(app_mod, tmp_dir / "zone_test.json")
    snap = eng.snapshot()
    areas = snap["world"]["zone"].get("areas")
    check_true(isinstance(areas, list) and len(areas) >= 6, "world.zone.areas missing or < 6 entries")

    by_id = {a["id"]: a for a in areas}
    for leg_id in LEGACY_AREAS:
        check_true(leg_id in by_id, f"Legacy area missing from world.zone.areas: {leg_id}")
        check_true(by_id[leg_id].get("unlocked") is True, f"Legacy area {leg_id} must remain unlocked at stage 0")
        eng.action({"action": "zone_area", "area": leg_id})

    locked_areas = [a for a in areas if not a.get("unlocked")]
    if locked_areas:
        target_locked = locked_areas[0]["id"]
        raised = False
        try:
            eng.action({"action": "zone_area", "area": target_locked})
        except ValueError:
            raised = True
        check_true(raised, f"zone_area on locked area {target_locked} did not raise ValueError (HTTP 400)")
        print(f"[PASS] zone_area gating: {len(LEGACY_AREAS)} legacy areas unlocked, locked area {target_locked!r} rejected (400)")
    else:
        print(f"[PASS] zone_area legacy check ({len(LEGACY_AREAS)} legacy areas unlocked; no stage-locked areas defined)")


def test_idle_combat_time_scaling(app_mod: types.ModuleType, tmp_dir: Path) -> None:
    eng15 = make_engine(app_mod, tmp_dir / "idle15.json")
    eng15.state["level"] = 25
    eng15.state["realm_stage"] = 2
    eng15.state["sub_layer"] = 5
    base_state = copy.deepcopy(eng15.state)

    now = time.time()
    eng15.state["last_offline_claim_ts"] = now - 900.0  # 15m
    _, _, ex15 = eng15.action({"action": "claim_idle_combat"})
    rep15 = ex15.get("offline_report") or {}

    eng8h = make_engine(app_mod, tmp_dir / "idle8h.json")
    eng8h.state = copy.deepcopy(base_state)
    eng8h.state["last_offline_claim_ts"] = now - 28800.0  # 8h
    _, _, ex8h = eng8h.action({"action": "claim_idle_combat"})
    rep8h = ex8h.get("offline_report") or {}

    check_true(rep15 and rep8h, "claim_idle_combat missing offline_report")
    check_true(
        rep8h["exp"] > rep15["exp"] and rep8h["gold"] > rep15["gold"] and rep8h["spirit"] > rep15["spirit"],
        f"claim_idle_combat did not scale with elapsed time: 15m={rep15} vs 8h={rep8h}",
    )
    snap = eng8h.snapshot()
    idle_preview = snap["world"].get("idle_combat")
    check_true(isinstance(idle_preview, dict) and "exp" in idle_preview, "snapshot().world.idle_combat missing")
    print(
        f"[PASS] claim_idle_combat time scaling: 15m (exp={rep15['exp']}, gold={rep15['gold']}, spirit={rep15['spirit']}) "
        f"< 8h (exp={rep8h['exp']}, gold={rep8h['gold']}, spirit={rep8h['spirit']})"
    )


def test_bag_endless_adventure(app_mod: types.ModuleType, tmp_dir: Path) -> None:
    eng = make_engine(app_mod, tmp_dir / "misc_test.json")

    # Smart bag: add one clear upgrade and one inferior item
    eng.state["bag"] = []
    eng.state["worn"] = {
        "武器": {"id": "w0", "name": "青竹剑", "slot": "武器", "aff_tier": 0, "score": 50, "atk": 10, "hp": 20, "melt_spirit": 20, "melt_gold": 20},
    }
    eng.state["bag"].append(
        {"id": "up1", "name": "太虚仙剑", "slot": "武器", "aff_tier": 4, "aff_tier_name": "传说", "score": 500, "atk": 100, "hp": 200, "melt_spirit": 80, "melt_gold": 80}
    )
    eng.state["bag"].append(
        {"id": "inf1", "name": "木剑", "slot": "武器", "aff_tier": 0, "aff_tier_name": "普通", "score": 10, "atk": 2, "hp": 5, "melt_spirit": 24, "melt_gold": 25}
    )

    _, _, eq_ex = eng.action({"action": "bag_equip_recommended"})
    check_true(eq_ex["equip_result"]["count"] == 1, f"Expected equip_result.count == 1, got {eq_ex}")
    check_true(eng.state["worn"]["武器"]["id"] == "up1", "bag_equip_recommended did not equip upgrade")

    _, _, ml_ex = eng.action({"action": "bag_melt_inferior"})
    check_true(ml_ex["melt_result"]["count"] >= 1, f"Expected melt_result.count >= 1, got {ml_ex}")
    check_true(len(eng.state["bag"]) == 0, f"Expected empty bag after melting inferior, got {len(eng.state['bag'])}")
    check_true(eng.state.get("pending_loot") == [], "pending_loot must stay empty")

    # Endless trial start -> sweep -> finish
    eng.action({"action": "endless_trial_start"})
    for c in range(3):
        eng.action({"action": "wave_sweep", "slain": 4, "combo": c + 1})
    _, _, tr_ex = eng.action({"action": "endless_trial_finish"})
    to = tr_ex.get("trial_outcome") or {}
    check_true(to.get("kills", 0) >= 12, f"Expected endless trial kills >= 12, got {to}")
    check_finite_nonneg(to.get("gold"), "trial_outcome.gold")
    check_finite_nonneg(to.get("spirit"), "trial_outcome.spirit")
    check_finite_nonneg(to.get("lingfu"), "trial_outcome.lingfu")
    check_finite_nonneg(to.get("exp"), "trial_outcome.exp")

    # Adventure trigger -> choose
    _, _, adv_ex = eng.action({"action": "adventure_trigger"})
    adv = adv_ex.get("adventure") or {}
    check_true(bool(adv.get("id")), "adventure_trigger did not return adventure")
    # Pick a choice that doesn't require more gold than available
    choice_idx = 0
    for idx, ch in enumerate(adv.get("choices") or []):
        if int((ch.get("effect") or {}).get("gold_cost", 0)) <= int(eng.state.get("gold", 0)):
            choice_idx = idx
            break
    _, _, ch_ex = eng.action({"action": "adventure_choose", "adventure_id": adv["id"], "choice": choice_idx})
    check_true(bool(ch_ex.get("adventure_outcome")), "adventure_choose missing adventure_outcome")
    print("[PASS] bag_equip_recommended, bag_melt_inferior, endless_trial, adventure_trigger/choose")


def test_custom_sword_shaping(app_mod: types.ModuleType, tmp_dir: Path) -> None:
    save_path = tmp_dir / "custom_sword_test.json"
    eng = make_engine(app_mod, save_path)
    snap0 = eng.snapshot()
    fs0 = snap0["world"]["flying_sword"]
    cs0 = fs0.get("custom_sword")
    cat = fs0.get("custom_sword_catalog")

    check_true(isinstance(cs0, dict), "flying_sword.custom_sword missing from snapshot")
    check_true(isinstance(cat, dict), "flying_sword.custom_sword_catalog missing from snapshot")
    for key, expected_len in (("blade_styles", 5), ("guard_styles", 5), ("pommel_styles", 4), ("ink_finishes", 5)):
        check_true(
            isinstance(cat.get(key), list) and len(cat[key]) == expected_len,
            f"custom_sword_catalog.{key} expected {expected_len} entries, got {cat.get(key)}",
        )
    check_true(
        cs0["blade_style"] == "qingfeng"
        and cs0["guard_style"] == "cloud"
        and cs0["pommel_style"] == "tassel"
        and cs0["ink_finish"] == "songyan"
        and cs0["temper_hits"] == 0,
        f"Unexpected default custom_sword: {cs0}",
    )

    # Reject invalid style IDs
    for field, bad_val in (
        ("blade_style", "laser_saber"),
        ("guard_style", "unknown_guard"),
        ("pommel_style", "bad_pommel"),
        ("ink_finish", "neon_pink"),
    ):
        rejected = False
        try:
            eng.action({"action": "sword_customize", field: bad_val})
        except ValueError:
            rejected = True
        check_true(rejected, f"sword_customize accepted invalid {field}={bad_val!r}")

    # Valid customization + slider clamping + HTML-safe custom_name (max 8 chars)
    snap1, _, ex1 = eng.action({
        "action": "sword_customize",
        "blade_style": "longyuan",
        "guard_style": "bagua",
        "pommel_style": "jade",
        "ink_finish": "zhusha",
        "blade_len": 9.99,
        "blade_width": 0.10,
        "curve": -5.0,
        "custom_name": "<b>太虚青莲神剑九霄</b>",
    })
    cs1 = snap1["world"]["flying_sword"]["custom_sword"]
    check_true(
        cs1["blade_style"] == "longyuan"
        and cs1["guard_style"] == "bagua"
        and cs1["pommel_style"] == "jade"
        and cs1["ink_finish"] == "zhusha",
        f"Custom sword styles not saved: {cs1}",
    )
    check_true(
        abs(cs1["blade_len"] - 1.28) < 1e-6
        and abs(cs1["blade_width"] - 0.72) < 1e-6
        and abs(cs1["curve"] - (-0.35)) < 1e-6,
        f"Slider clamping failed: {cs1}",
    )
    check_true(
        "<" not in cs1["custom_name"]
        and ">" not in cs1["custom_name"]
        and len(cs1["custom_name"]) == 8
        and snap1["world"]["flying_sword"]["name"] == cs1["custom_name"],
        f"custom_name sanitization/reflection failed: {cs1} / {snap1['world']['flying_sword']['name']!r}",
    )
    check_true(isinstance(ex1.get("custom_sword"), dict), "sword_customize missing extra.custom_sword")

    # Lower/upper opposite bounds + temper_hit bonus & cap
    dc_before = snap1["world"]["self"]["dc_max"]
    for _ in range(10):
        eng.action({"action": "sword_customize", "blade_len": 0.1, "blade_width": 9.0, "curve": 5.0, "temper_hit": True})
    snap_t10 = eng.snapshot()
    cs_t10 = snap_t10["world"]["flying_sword"]["custom_sword"]
    check_true(
        abs(cs_t10["blade_len"] - 0.78) < 1e-6
        and abs(cs_t10["blade_width"] - 1.35) < 1e-6
        and abs(cs_t10["curve"] - 0.35) < 1e-6,
        f"Opposite slider clamping failed: {cs_t10}",
    )
    check_true(cs_t10["temper_hits"] == 10, f"Expected temper_hits == 10, got {cs_t10['temper_hits']}")
    check_true(snap_t10["world"]["self"]["dc_max"] > dc_before, "temper_hit did not increase dc_max")

    # Verify cap at 100 temper hits
    eng.state["flying_sword"]["custom_sword"]["temper_hits"] = 100
    dc_at_100 = eng.snapshot()["world"]["self"]["dc_max"]
    eng.action({"action": "sword_customize", "temper_hit": True})
    snap_at_101 = eng.snapshot()
    check_true(snap_at_101["world"]["flying_sword"]["custom_sword"]["temper_hits"] == 101, "temper_hits did not increment to 101")
    check_true(snap_at_101["world"]["self"]["dc_max"] == dc_at_100, f"temper_hits bonus exceeded 100-hit cap: {dc_at_100} -> {snap_at_101['world']['self']['dc_max']}")

    # Persistence across reload
    eng.flush_save()
    eng_reloaded = make_engine(app_mod, save_path)
    snap_rel = eng_reloaded.snapshot()
    cs_rel = snap_rel["world"]["flying_sword"]["custom_sword"]
    check_true(
        cs_rel["blade_style"] == "longyuan"
        and cs_rel["temper_hits"] == 101
        and snap_rel["world"]["flying_sword"]["name"] == cs1["custom_name"],
        f"custom_sword failed to persist across reload: {cs_rel}",
    )
    print("[PASS] Custom sword shaping: catalog, validation, clamping, custom_name, temper_hits bonus/cap & persistence")


def test_full_progression_0_to_9(app_mod: types.ModuleType, tmp_dir: Path) -> None:
    expected_realms = ["淬皮境", "锻骨境", "易筋境", "洗髓境", "炼气境", "筑基境", "凝丹境", "元婴境", "化神境", "合道境"]
    check_true(
        [r["name"] for r in app_mod.REALMS] == expected_realms,
        f"Expected 10 realms {expected_realms}, got {[r['name'] for r in app_mod.REALMS]}",
    )
    for st_i in range(4):
        check_true(bool(app_mod.REALMS[st_i].get("is_body_temper")) is True, f"Stage {st_i} must have is_body_temper=True")

    eng = make_engine(app_mod, tmp_dir / "prog_0_to_9.json")

    # Verify sw42 13x-19x slower EXP curve vs sw41 (1150 * 2.25**s * 1.30**(sub-1))
    def _sw41_max_exp(s: int, sub: int) -> int:
        return int(round(1150.0 * (2.25 ** s) * (1.30 ** (sub - 1))))

    eng.state["realm_stage"] = 0
    eng.state["sub_layer"] = 1
    s0_l1 = eng._max_exp()
    s0_ratio = s0_l1 / _sw41_max_exp(0, 1)
    check_true(s0_l1 == 16000, f"Expected S0 L1 max_exp == 16000, got {s0_l1}")
    check_true(s0_ratio >= 13.0, f"Expected S0 L1 max_exp >= 13x slower than sw41, got {s0_ratio:.2f}x ({s0_l1})")

    eng.state["realm_stage"] = 0
    eng.state["sub_layer"] = 10
    s0_l10 = eng._max_exp()
    check_true(s0_l10 == 194664, f"Expected S0 L10 max_exp == 194664, got {s0_l10}")

    eng.state["realm_stage"] = 4
    eng.state["sub_layer"] = 10
    s4_l10 = eng._max_exp()
    check_true(s4_l10 == 5447493, f"Expected S4 L10 max_exp == 5447493, got {s4_l10}")

    eng.state["realm_stage"] = 8
    eng.state["sub_layer"] = 10
    s8_l10 = eng._max_exp()
    check_true(s8_l10 == 152443198, f"Expected S8 L10 max_exp == 152443198, got {s8_l10}")
    check_true(
        s8_l10 / _sw41_max_exp(8, 10) >= 18.0,
        f"Expected S8 L10 max_exp >= 18x slower than sw41, got {s8_l10 / _sw41_max_exp(8, 10):.2f}x",
    )

    eng.state["realm_stage"] = 0
    eng.state["sub_layer"] = 1

    eng.action({"action": "sword_draw_complete"})
    eng.action({"action": "party_quick_trinity"})

    stage_layer_records: dict[tuple[int, int], dict] = {}
    tomb_bosses = {b["layer"]: b for b in app_mod.SWORD_TOMB_BOSSES}

    for stage in range(10):
        check_true(int(eng.state["realm_stage"]) == stage, f"Expected realm_stage={stage}, got {eng.state['realm_stage']}")

        # Switch to highest unlocked area for reasonable EXP pacing
        snap = eng.snapshot()
        areas = snap["world"]["zone"].get("areas") or []
        unlocked_areas = [a for a in areas if a.get("unlocked", True)]
        if unlocked_areas:
            best_area = max(unlocked_areas, key=lambda a: a.get("exp", 0))
            if eng.state["area"] != best_area["id"]:
                eng.action({"action": "zone_area", "area": best_area["id"]})

        # Step through sub-layers 1 -> 10
        guard_sweeps = 0
        while int(eng.state["sub_layer"]) < 10:
            sub = int(eng.state["sub_layer"])
            if (stage, sub) not in stage_layer_records:
                s_now = eng.snapshot()
                assert_snapshot_invariants(s_now, f"S{stage}L{sub}")
                stage_layer_records[(stage, sub)] = {
                    "power": s_now["world"]["self"]["power"],
                    "max_exp": s_now["world"]["self"]["max_exp"],
                    "dc_max": s_now["world"]["self"]["dc_max"],
                }

            eng.action({"action": "wave_sweep", "slain": 8, "combo": guard_sweeps + 1})
            # Upgrade gear & forge when affordable
            if guard_sweeps % 3 == 0:
                eng.action({"action": "auto_equip_best"})
            forge_cost = int(eng.snapshot()["world"]["flying_sword"]["forge_cost"])
            if int(eng.state["gold"]) >= forge_cost:
                eng.action({"action": "sword_forge", "forge_grade": "great"})
            guard_sweeps += 1
            check_true(guard_sweeps < 1500, f"Soft-lock detected advancing layers in Stage {stage} (stuck at L{eng.state['sub_layer']})")

        # Record L10
        s_l10 = eng.snapshot()
        assert_snapshot_invariants(s_l10, f"S{stage}L10")
        stage_layer_records[(stage, 10)] = {
            "power": s_l10["world"]["self"]["power"],
            "max_exp": s_l10["world"]["self"]["max_exp"],
            "dc_max": s_l10["world"]["self"]["dc_max"],
        }

        if stage == 9:
            check_true(s_l10["world"]["ascension"]["maxed"] is True, "Stage 9 (合道境) should report ascension.maxed == True")
            nrp_max = s_l10["world"]["next_realm_preview"]
            check_true(
                nrp_max["is_max_realm"] is True
                and nrp_max["next_name"] == "合道圆满"
                and nrp_max["next_unlock_note"] == "剑道大成 · 傲视山海九域",
                f"Unexpected Stage 9 max next_realm_preview: {nrp_max}",
            )
            break

        nxt_spec = app_mod.REALMS[stage + 1]

        # Build spirit_sense if needed (Stage 4 炼气境 -> Stage 5 筑基境)
        sense_guard = 0
        while int(eng.state.get("spirit_sense", 0)) < int(nxt_spec.get("req_sense", 0)):
            eng.action({"action": "sword_commune"})
            eng.action({"action": "wave_sweep", "slain": 8, "combo": 10})
            sense_guard += 1
            check_true(sense_guard < 100, f"Soft-lock building spirit_sense in Stage {stage}")

        # Clear required tomb boss if needed
        req_tomb = int(nxt_spec.get("req_tomb", 0))
        while int(eng.state.get("tomb_cleared", 0)) < req_tomb:
            next_layer = int(eng.state.get("tomb_cleared", 0)) + 1
            boss_spec = tomb_bosses[next_layer]
            # Farm & forge until near recommended power if needed
            prep_guard = 0
            while eng.snapshot()["world"]["self"]["power"] < boss_spec["rec_power"] and prep_guard < 80:
                eng.action({"action": "wave_sweep", "slain": 10, "combo": 20})
                eng.action({"action": "auto_equip_best"})
                fc = int(eng.snapshot()["world"]["flying_sword"]["forge_cost"])
                if eng.state["gold"] >= fc:
                    eng.action({"action": "sword_forge", "forge_grade": "great"})
                prep_guard += 1

            won = fight_boss_within_limit(eng, boss_spec["id"])
            if not won:
                # Try one more round of forging/equipping before declaring soft-lock
                for _ in range(15):
                    eng.action({"action": "wave_sweep", "slain": 10, "combo": 30})
                    eng.action({"action": "auto_equip_best"})
                    fc = int(eng.snapshot()["world"]["flying_sword"]["forge_cost"])
                    if eng.state["gold"] >= fc:
                        eng.action({"action": "sword_forge", "forge_grade": "perfect"})
                won = fight_boss_within_limit(eng, boss_spec["id"])
            check_true(won, f"Soft-lock: failed to defeat {boss_spec['id']} in Stage {stage}")

        # Ensure minimum attempt power (reach req_power)
        req_power = int(nxt_spec.get("req_power", 0))
        pwr_guard = 0
        while eng.snapshot()["world"]["self"]["power"] < req_power and pwr_guard < 80:
            eng.action({"action": "wave_sweep", "slain": 10, "combo": 25})
            eng.action({"action": "auto_equip_best"})
            fc = int(eng.snapshot()["world"]["flying_sword"]["forge_cost"])
            if eng.state["gold"] >= fc:
                eng.action({"action": "sword_forge", "forge_grade": "great"})
            pwr_guard += 1

        # Attempt ascension
        asc_ok = False
        for _ in range(12):
            use_elixir = int(eng.state["lingfu"]) >= app_mod.ELIXIR_LINGFU_COST
            _, _, ex = eng.action({"action": "ascension_start", "use_body_elixir": use_elixir})
            trib = ex.get("tribulation") or {}
            if trib.get("success"):
                asc_ok = True
                break
            else:
                check_finite_nonneg(trib.get("reward_spirit", 0), "tribulation_fail.reward_spirit")
        check_true(asc_ok, f"Soft-lock: failed ascension_start from Stage {stage} -> {stage + 1}")

        # Choose class spec if prompted on Stage 1
        if eng.state.get("pending_talent_choice"):
            eng.action({"action": "select_class_spec", "spec_id": "war_dps"})

    # Verify monotonic max_exp within stages and across stages
    for s in range(10):
        for sub in range(1, 10):
            if (s, sub) in stage_layer_records and (s, sub + 1) in stage_layer_records:
                e1 = stage_layer_records[(s, sub)]["max_exp"]
                e2 = stage_layer_records[(s, sub + 1)]["max_exp"]
                check_true(e2 > e1, f"Non-monotonic max_exp in Stage {s}: L{sub}={e1} -> L{sub+1}={e2}")
    for s in range(9):
        e_cur = stage_layer_records[(s, 10)]["max_exp"]
        e_nxt = stage_layer_records[(s + 1, 10)]["max_exp"]
        check_true(e_nxt > e_cur, f"Non-monotonic max_exp across stages: S{s}L10={e_cur} -> S{s+1}L10={e_nxt}")

        p_cur = stage_layer_records[(s, 10)]["power"]
        p_nxt = stage_layer_records[(s + 1, 10)]["power"]
        check_true(p_nxt > p_cur, f"Non-monotonic realm power across stages: S{s}L10={p_cur} -> S{s+1}L10={p_nxt}")

    summary = ", ".join(
        f"S{s}:P={stage_layer_records[(s, 10)]['power']:,}/EXP={stage_layer_records[(s, 10)]['max_exp']:,}"
        for s in range(10)
    )
    print(f"[PASS] Full progression simulation S0->S9 L1->L10 (S0={s0_ratio:.1f}x slower) ({summary})")


def test_dongfu_system(app_mod: types.ModuleType, tmp_dir: Path) -> None:
    eng = make_engine(app_mod, tmp_dir / "dongfu_test.json")
    snap0 = eng.snapshot()
    assert_snapshot_invariants(snap0, "dongfu initial")
    df0 = snap0["world"].get("dongfu")
    check_true(isinstance(df0, dict), "world.dongfu missing from snapshot")

    required_keys = (
        "name", "level", "herbs", "pending_herbs", "pending_gold", "pending_exp",
        "pending_spirit", "pending_pills", "total_pending_items", "pills",
        "pill_catalog", "souls", "arrays", "farm", "alchemy", "exploration",
    )
    for k in required_keys:
        check_true(k in df0, f"world.dongfu missing required key: {k}")

    check_true(df0["herbs"] == 60, f"Expected starter herbs=60, got {df0['herbs']}")
    check_true(df0["souls"]["count"] == 2 and df0["souls"]["max"] == 5, f"Unexpected starter souls: {df0['souls']}")
    check_true(df0["arrays"]["unlocked_slots"] == 4 and df0["arrays"]["max_slots"] == 6, f"Unexpected starter slots: {df0['arrays']}")
    check_true(df0["pending_herbs"] >= 12 and df0["pending_gold"] >= 180, f"Missing starter pending harvest: {df0}")

    # 1. Harvest all starter pending resources
    gold_before = eng.state["gold"]
    herbs_before = df0["herbs"]
    snap_h, msg_h, ex_h = eng.action({"action": "dongfu_harvest_all"})
    check_true("总收" in msg_h, f"dongfu_harvest_all unexpected message: {msg_h}")
    check_true(eng.state["gold"] > gold_before, "dongfu_harvest_all did not grant gold")
    check_true(snap_h["world"]["dongfu"]["herbs"] > herbs_before, "dongfu_harvest_all did not grant herbs")
    check_true(snap_h["world"]["dongfu"]["pending_herbs"] == 0, "pending_herbs not cleared after harvest")
    check_true((ex_h.get("dongfu_harvest") or {}).get("herbs", 0) >= 12, f"Unexpected harvest extra: {ex_h}")

    # 2. Simulate 45 minutes of passive production & auto-alchemy
    eng.state["dongfu"]["last_tick_at"] = time.time() - 2700.0
    snap_tick = eng.snapshot()
    df_tick = snap_tick["world"]["dongfu"]
    check_true(df_tick["pending_herbs"] > 0 and df_tick["pending_gold"] > 0 and df_tick["pending_exp"] > 0, "Passive Dongfu tick did not accrue resources")
    check_true(df_tick["pending_pills"] >= 1, f"Auto-alchemy did not produce >=1 pill in 45m: {df_tick}")
    eng.action({"action": "dongfu_harvest_all"})

    # 3. Deploy & upgrade jianyi array -> confirm power/atk/hp strictly increase
    eng.state["gold"] += 5000
    eng.state["flying_sword"]["spirit"] += 500
    snap_pre_arr = eng.snapshot()
    p_before = snap_pre_arr["world"]["self"]["power"]
    dc_before = snap_pre_arr["world"]["self"]["dc_max"]
    hp_before = snap_pre_arr["world"]["self"]["max_hp"]

    snap_dep, _, _ = eng.action({"action": "dongfu_deploy_array", "slot": 2, "array_id": "jianyi"})
    p_dep = snap_dep["world"]["self"]["power"]
    check_true(p_dep > p_before, f"Deploying jianyi array did not increase power: {p_before} -> {p_dep}")
    check_true(snap_dep["world"]["self"]["dc_max"] > dc_before, "Deploying jianyi did not increase dc_max")
    check_true(snap_dep["world"]["self"]["max_hp"] > hp_before, "Deploying jianyi did not increase max_hp")

    snap_upg, _, _ = eng.action({"action": "dongfu_upgrade_array", "slot": 2})
    p_upg = snap_upg["world"]["self"]["power"]
    check_true(p_upg > p_dep, f"Upgrading jianyi array did not increase power: {p_dep} -> {p_upg}")
    check_true(snap_upg["world"]["dongfu"]["arrays"]["slots"][2]["level"] == 2, "Array level did not increment to 2")

    # 4. Assign soul to array -> array_soul_mult rises to 1.25 and boosts bonuses; split soul -> 3 souls
    snap_asgn, _, _ = eng.action({"action": "dongfu_assign_soul", "soul_id": "soul_1", "role": "array"})
    bon_asgn = snap_asgn["world"]["dongfu"]["arrays"]["bonuses"]
    check_true(bon_asgn["array_soul_mult"] == 1.25, f"Expected array_soul_mult=1.25, got {bon_asgn}")
    check_true(bon_asgn["combat_pct"] > snap_upg["world"]["dongfu"]["arrays"]["bonuses"]["combat_pct"], "Array soul did not boost combat_pct")

    snap_split, _, _ = eng.action({"action": "dongfu_split_soul"})
    check_true(snap_split["world"]["dongfu"]["souls"]["count"] == 3, "dongfu_split_soul did not create 3rd soul")
    check_true(snap_split["world"]["dongfu"]["souls"]["list"][2]["name"] == "太虚分魂", "3rd soul name mismatch")

    # 5. Upgrade farm & alchemy, switch recipe, remove array
    snap_fm, _, _ = eng.action({"action": "dongfu_upgrade_farm"})
    check_true(snap_fm["world"]["dongfu"]["farm"]["level"] == 2 and snap_fm["world"]["dongfu"]["farm"]["plots"] == 4, "dongfu_upgrade_farm failed")
    check_true(snap_fm["world"]["dongfu"]["arrays"]["unlocked_slots"] == 5, "Slot 5 did not unlock at farm Lv.2")

    eng.state["dongfu"]["herbs"] += 100
    snap_al, _, _ = eng.action({"action": "dongfu_upgrade_alchemy"})
    check_true(snap_al["world"]["dongfu"]["alchemy"]["level"] == 2, "dongfu_upgrade_alchemy failed")
    snap_rec, _, _ = eng.action({"action": "dongfu_set_recipe", "pill_id": "juling"})
    check_true(snap_rec["world"]["dongfu"]["alchemy"]["active_recipe"] == "juling", "dongfu_set_recipe failed")

    # 6. Brew & use pills (peiyuan increases atk/hp; juling grants spirit/gold; jindan sets 100% breakthrough buff)
    snap_pre_pill = eng.snapshot()
    dc_pre_pill = snap_pre_pill["world"]["self"]["dc_max"]
    hp_pre_pill = snap_pre_pill["world"]["self"]["max_hp"]
    eng.action({"action": "dongfu_brew_pill", "pill_id": "peiyuan"})
    snap_use_py, _, _ = eng.action({"action": "dongfu_use_pill", "pill_id": "peiyuan"})
    check_true(snap_use_py["world"]["self"]["dc_max"] > dc_pre_pill, "peiyuan pill did not increase dc_max")
    check_true(snap_use_py["world"]["self"]["max_hp"] > hp_pre_pill, "peiyuan pill did not increase max_hp")

    sp_pre_jl = eng.state["flying_sword"]["spirit"]
    eng.action({"action": "dongfu_brew_pill", "pill_id": "juling"})
    eng.action({"action": "dongfu_use_pill", "pill_id": "juling"})
    check_true(eng.state["flying_sword"]["spirit"] > sp_pre_jl, "juling pill did not grant spirit")

    eng.action({"action": "dongfu_brew_pill", "pill_id": "jindan"})
    snap_jd, _, _ = eng.action({"action": "dongfu_use_pill", "pill_id": "jindan"})
    check_true(snap_jd["world"]["dongfu"].get("jindan_buff") is True, "jindan pill did not activate jindan_buff")
    check_true(snap_jd["world"]["ascension"]["elixir_rate"] == 100, "jindan_buff did not set elixir_rate=100")

    # 7. Remove array refunds 50% base cost
    gold_pre_rm = eng.state["gold"]
    snap_rm, _, _ = eng.action({"action": "dongfu_remove_array", "slot": 2})
    check_true(snap_rm["world"]["dongfu"]["arrays"]["slots"][2]["array_id"] is None, "dongfu_remove_array did not clear slot")
    check_true(eng.state["gold"] == gold_pre_rm + 150, "dongfu_remove_array did not refund 50% jianyi base gold")

    # 8. Scout sealed wing & enforce cooldown
    wings_before = [w["progress_pct"] for w in snap_rm["world"]["dongfu"]["exploration"]["wings"]]
    snap_sc, _, ex_sc = eng.action({"action": "dongfu_scout"})
    wings_after = [w["progress_pct"] for w in snap_sc["world"]["dongfu"]["exploration"]["wings"]]
    check_true(sum(wings_after) > sum(wings_before), f"dongfu_scout did not advance wing progress: {wings_before} -> {wings_after}")
    check_true(snap_sc["world"]["dongfu"]["exploration"]["scout_cooldown_sec"] > 0, "dongfu_scout did not set cooldown")
    check_true(bool(ex_sc.get("scout_result")), "dongfu_scout missing scout_result")

    cd_rejected = False
    try:
        eng.action({"action": "dongfu_scout"})
    except ValueError:
        cd_rejected = True
    check_true(cd_rejected, "Immediate second dongfu_scout did not raise ValueError cooldown check")

    # 9. Verify 4 Dongfu wings (library, spring, forge, beast) & legacy 3-wing hydration
    wing_ids = [w["id"] for w in snap_sc["world"]["dongfu"]["exploration"]["wings"]]
    check_true(
        wing_ids == ["library", "spring", "forge", "beast"],
        f"Expected 4 Dongfu wings ['library', 'spring', 'forge', 'beast'], got {wing_ids}",
    )
    eng.state["dongfu"]["exploration"]["wings"] = [
        {"id": "library", "name": "藏经阁", "progress_pct": 55, "status": "探索中", "preview": "x"},
        {"id": "spring", "name": "灵泉池", "progress_pct": 22, "status": "迷雾封锁", "preview": "y"},
        {"id": "forge", "name": "炼器坊", "progress_pct": 9, "status": "待寻踪迹", "preview": "z"},
    ]
    eng._ensure_dongfu(eng.state)
    hyd_wings = eng.state["dongfu"]["exploration"]["wings"]
    check_true(
        [w["id"] for w in hyd_wings] == ["library", "spring", "forge", "beast"]
        and hyd_wings[0]["progress_pct"] == 55
        and hyd_wings[3]["name"] == "灵兽园",
        f"Legacy 3-wing hydration failed: {hyd_wings}",
    )

    # 10. 3x3 Nine-Palace Interactive Spirit-Herb Garden (plot_grid, unlock, plant, harvest)
    eng_p = make_engine(app_mod, tmp_dir / "dongfu_plots_test.json")
    snap_p0 = eng_p.snapshot()
    farm0 = snap_p0["world"]["dongfu"]["farm"]
    plot_grid0 = farm0.get("plot_grid")
    herb_cat0 = farm0.get("herb_catalog")
    check_true(isinstance(plot_grid0, list) and len(plot_grid0) == 9, f"Expected 9 plots in plot_grid, got {len(plot_grid0) if isinstance(plot_grid0, list) else plot_grid0}")
    check_true(farm0.get("max_plots") == 9 and farm0.get("unlocked_plots") == 3 and farm0.get("plots") == 3, f"Expected 3/9 unlocked plots initially: {farm0}")
    check_true(sum(1 for p in plot_grid0 if p["unlocked"]) == 3, "plot_grid unlocked count mismatch")
    check_true(isinstance(herb_cat0, list) and len(herb_cat0) == 6, f"Expected 6 herbs in herb_catalog, got {herb_cat0}")
    check_true(plot_grid0[3]["unlocked"] is False and plot_grid0[3]["unlock_cost_gold"] == 240, f"Unexpected plot 3 initial state: {plot_grid0[3]}")

    # Unlock plot 3 and verify exact gold deduction
    eng_p.state["gold"] = 1000
    snap_un, _, ex_un = eng_p.action({"action": "dongfu_plot_unlock", "plot_idx": 3})
    farm_un = snap_un["world"]["dongfu"]["farm"]
    check_true(eng_p.state["gold"] == 1000 - 240, f"dongfu_plot_unlock did not deduct 240 gold: {eng_p.state['gold']}")
    check_true(farm_un["plot_grid"][3]["unlocked"] is True and farm_un["unlocked_plots"] == 4 and farm_un["plots"] == 4, f"Plot 3 unlock state mismatch: {farm_un}")
    check_true(ex_un.get("plot_idx") == 3, f"dongfu_plot_unlock missing plot_idx extra: {ex_un}")

    # Plant zhusha (朱砂灵果) on plot 0
    snap_pl, _, ex_pl = eng_p.action({"action": "dongfu_plot_plant", "plot_idx": 0, "crop_id": "zhusha"})
    p0_after = snap_pl["world"]["dongfu"]["farm"]["plot_grid"][0]
    check_true(p0_after["crop_id"] == "zhusha" and p0_after["crop_name"] == "朱砂灵果", f"dongfu_plot_plant failed: {p0_after}")
    check_true(ex_pl.get("crop_id") == "zhusha" and ex_pl.get("crop_name") == "朱砂灵果", f"dongfu_plot_plant extra mismatch: {ex_pl}")

    # Single-plot harvest while immature must raise ValueError
    immature_rejected = False
    try:
        eng_p.action({"action": "dongfu_plot_harvest", "plot_idx": 0})
    except ValueError:
        immature_rejected = True
    check_true(immature_rejected, "dongfu_plot_harvest allowed harvesting immature plot 0")

    # Fast-forward plot 0 (zhusha) to mature -> single-plot harvest grants herbs + gold bonus
    eng_p.state["dongfu"]["farm"]["plot_grid"][0]["planted_at"] = time.time() - 120.0
    herbs_pre_h0 = eng_p.state["dongfu"]["herbs"]
    gold_pre_h0 = eng_p.state["gold"]
    snap_h0, _, ex_h0 = eng_p.action({"action": "dongfu_plot_harvest", "plot_idx": 0})
    check_true(eng_p.state["dongfu"]["herbs"] > herbs_pre_h0, "dongfu_plot_harvest(0) did not grant herbs")
    check_true(eng_p.state["gold"] > gold_pre_h0, "dongfu_plot_harvest(0) zhusha did not grant gold bonus")
    check_true(ex_h0.get("harvested_plots") == [0] and ex_h0.get("herbs_gained", 0) > 0 and "灵金+" in str(ex_h0.get("bonus_text", "")), f"Unexpected single harvest extra: {ex_h0}")
    check_true(snap_h0["world"]["dongfu"]["farm"]["plot_grid"][0]["progress_pct"] < 20, "Harvested plot 0 did not reset planted_at")

    # Fast-forward plots 1, 2, 3 to mature -> harvest all (-1) collects all ready plots + pending herbs
    for pi in (1, 2, 3):
        eng_p.state["dongfu"]["farm"]["plot_grid"][pi]["planted_at"] = time.time() - 120.0
    herbs_pre_all = eng_p.state["dongfu"]["herbs"]
    snap_hall, _, ex_hall = eng_p.action({"action": "dongfu_plot_harvest", "plot_idx": -1})
    check_true(ex_hall.get("harvested_plots") == [1, 2, 3], f"dongfu_plot_harvest(-1) unexpected harvested_plots: {ex_hall}")
    check_true(eng_p.state["dongfu"]["herbs"] > herbs_pre_all and ex_hall.get("herbs_gained", 0) >= 24, f"dongfu_plot_harvest(-1) herbs gain too low: {ex_hall}")
    check_true(snap_hall["world"]["dongfu"]["pending_herbs"] == 0, "dongfu_plot_harvest(-1) did not collect pending herbs")

    assert_snapshot_invariants(snap_sc, "dongfu final")
    assert_snapshot_invariants(snap_hall, "dongfu 9-plot final")
    print("[PASS] Dongfu system: hydration, harvest_all, passive tick, arrays, souls, 9-plot farm, alchemy, pills, 4 wings & scout")


def test_multi_affix_and_junk_vault(app_mod: types.ModuleType, tmp_dir: Path) -> None:
    eng = make_engine(app_mod, tmp_dir / "affix_junk_test.json")
    snap0 = eng.snapshot()

    # 1. Verify starter worn items and legacy save items have deterministic affixes & affix_list
    eq = snap0["world"].get("equipment")
    check_true(isinstance(eq, dict) and "武器" in eq, "world.equipment missing from snapshot")
    w0 = eq["武器"]
    for key in ("atk", "hp", "crit_rate", "crit_dmg", "atk_speed", "lifesteal", "exp_bonus"):
        check_true(key in (w0.get("affixes") or {}), f"Missing affix key {key} on starter weapon")
    check_true(isinstance(w0.get("affix_list"), list) and len(w0["affix_list"]) >= 2, "Starter weapon affix_list invalid")
    check_true(w0.get("tier") in app_mod.XIANXIA_TIER_NAMES, f"Invalid starter tier: {w0.get('tier')}")

    # 2. Check tier scaling (凡品 1 secondary -> 仙品/神品 5 secondary) and value bounds
    sec_bounds = {
        "crit_rate": (1.5, 14.0),
        "crit_dmg": (8.0, 55.0),
        "atk_speed": (3.0, 22.0),
        "lifesteal": (1.0, 8.0),
        "exp_bonus": (2.0, 15.0),
    }
    for tier_idx in range(6):
        probe = app_mod._ensure_item_affixes({
            "id": f"probe_t{tier_idx}",
            "name": f"测试法器{tier_idx}",
            "slot": "武器",
            "aff_tier": tier_idx,
            "atk": 100 + tier_idx * 50,
            "hp": 300 + tier_idx * 100,
            "score": 500 + tier_idx * 250,
        })
        aff = probe["affixes"]
        active_sec = [k for k in sec_bounds if float(aff[k]) > 0.0]
        expected_sec = min(5, tier_idx + 1)
        check_true(len(active_sec) == expected_sec, f"Tier {tier_idx} expected {expected_sec} secondary affixes, got {len(active_sec)}")
        for k in active_sec:
            lo, hi = sec_bounds[k]
            check_true(lo <= float(aff[k]) <= hi, f"Affix {k}={aff[k]} out of [{lo}, {hi}]")
        for row in probe["affix_list"]:
            check_true(all(f in row for f in ("key", "label", "value", "tone")), f"Invalid affix_list row: {row}")
            check_true(row["tone"] in ("gold", "jade", "red"), f"Invalid affix tone: {row['tone']}")

    # 3. Verify aggregated affixes in stats (saved_ability, world.self, world.hero, world.player.stats)
    cr0 = snap0["world"]["self"]["crit_rate"]
    cd0 = snap0["world"]["self"]["crit_dmg"]
    p0 = snap0["world"]["self"]["power"]
    for loc_name, loc in (
        ("saved_ability", snap0["view"]["saved_ability"]),
        ("world.self", snap0["world"]["self"]),
        ("world.hero", snap0["world"]["hero"]),
        ("world.player.stats", snap0["world"]["player"]["stats"]),
    ):
        for stat_k in ("crit_rate", "crit_dmg", "atk_speed", "lifesteal", "exp_bonus"):
            check_finite_nonneg(loc.get(stat_k), f"{loc_name}.{stat_k}")

    # Equip a high-tier 仙品 weapon and verify crit_rate, crit_dmg, and power increase
    eng.state["worn"]["武器"] = app_mod._ensure_item_affixes({
        "id": "xian_sword_1",
        "name": "太虚灵剑",
        "slot": "武器",
        "aff_tier": 4,
        "tier": "仙品",
        "score": 2680,
        "atk": 420,
        "hp": 1200,
    })
    snap1 = eng.snapshot()
    check_true(snap1["world"]["self"]["crit_rate"] > cr0, "Equipping 仙品 weapon did not raise crit_rate")
    check_true(snap1["world"]["self"]["crit_dmg"] > cd0, "Equipping 仙品 weapon did not raise crit_dmg")
    check_true(snap1["world"]["self"]["power"] > p0, "Equipping 仙品 weapon did not raise power")

    # 4. Verify legacy data/save.json items are hydrated with affixes & affix_list
    save_copy = tmp_dir / "save_affix_compat.json"
    shutil.copy2(DATA_SAVE, save_copy)
    eng_leg = make_engine(app_mod, save_copy)
    snap_leg = eng_leg.snapshot()
    for slot_k, item in snap_leg["world"]["equipment"].items():
        check_true(isinstance(item.get("affixes"), dict) and isinstance(item.get("affix_list"), list), f"Legacy worn[{slot_k}] missing affixes")
    check_true(isinstance(snap_leg["world"]["bag"], dict) and isinstance(snap_leg["world"]["bag"].get("items"), list), "world.bag.items missing on legacy save")
    check_true(isinstance(snap_leg["world"]["bag"].get("junk_summary"), dict), "world.bag.junk_summary missing on legacy save")

    # 5. Auto-Sort Junk Artifact Vault + bag_reclaim_junk + bag_toggle_auto_sort
    eng_j = make_engine(app_mod, tmp_dir / "junk_vault_test.json")
    eng_j.state["bag"] = []
    # Equip very high score items in all 8 slots so every fresh drop is strictly inferior
    for slot in EXPECTED_8_SLOTS:
        eng_j.state["worn"][slot] = app_mod._ensure_item_affixes({
            "id": f"max_{slot}",
            "name": f"神品{slot}",
            "slot": slot,
            "aff_tier": 5,
            "tier": "神品",
            "score": 999999,
            "atk": 5000,
            "hp": 15000,
        })
    snap_j0 = eng_j.snapshot()
    js0 = snap_j0["world"]["bag"]["junk_summary"]
    check_true(js0["auto_sort"] is True and js0["count"] == 0, f"Unexpected initial junk_summary: {js0}")

    for _ in range(5):
        eng_j._spawn_loot(elite=False, min_tier=0)
    snap_j1 = eng_j.snapshot()
    js1 = snap_j1["world"]["bag"]["junk_summary"]
    check_true(js1["count"] == 5, f"Expected 5 items auto-sorted to junk_vault, got {js1}")
    check_true(len(eng_j.state["bag"]) == 0, f"Inferior drops clogged bag while auto_sort=True: {len(eng_j.state['bag'])}")
    check_true(js1["gold_value"] > 0 and js1["spirit_value"] > 0 and sum(js1["by_tier"].values()) == 5, f"Invalid junk_summary totals: {js1}")

    gold_pre = eng_j.state["gold"]
    sp_pre = eng_j.state["flying_sword"]["spirit"]
    snap_rec, msg_rec, ex_rec = eng_j.action({"action": "bag_reclaim_junk"})
    check_true(eng_j.state["gold"] == gold_pre + js1["gold_value"], "bag_reclaim_junk did not grant exact gold_value")
    check_true(eng_j.state["flying_sword"]["spirit"] == sp_pre + js1["spirit_value"], "bag_reclaim_junk did not grant exact spirit_value")
    js_after = snap_rec["world"]["bag"]["junk_summary"]
    check_true(js_after["count"] == 0 and js_after["gold_value"] == 0 and js_after["spirit_value"] == 0 and js_after["by_tier"] == {}, f"Junk vault not cleared: {js_after}")
    check_true(bool(msg_rec) and (ex_rec.get("reclaim_result") or {}).get("count") == 5, f"Unexpected reclaim_result: {ex_rec}")

    # Toggle auto_sort OFF -> inferior drops go to bag instead of junk_vault
    snap_off, _, _ = eng_j.action({"action": "bag_toggle_auto_sort"})
    check_true(snap_off["world"]["bag"]["junk_summary"]["auto_sort"] is False, "bag_toggle_auto_sort did not disable auto_sort")
    eng_j._spawn_loot(elite=False, min_tier=0)
    check_true(len(eng_j.state["bag"]) == 1 and eng_j.state["junk_vault"]["count"] == 0, "Drop with auto_sort=False did not enter bag")
    snap_on, _, _ = eng_j.action({"action": "bag_toggle_auto_sort"})
    check_true(snap_on["world"]["bag"]["junk_summary"]["auto_sort"] is True, "bag_toggle_auto_sort did not re-enable auto_sort")
    print("[PASS] Multi-affix artifacts (1->5 secondary affixes + stats) & junk vault auto-sort/reclaim/toggle")


def test_peers_and_guide(app_mod: types.ModuleType, tmp_dir: Path) -> None:
    # Clear any shared peer state in isolated module
    with app_mod._LIVE_PEERS_LOCK:
        app_mod._LIVE_PEERS.clear()

    eng_a = app_mod.SwordWorldEngine(account_id="peer_alpha", save_path=tmp_dir / "peer_a.json", display_name="清风剑主", fresh=True)
    eng_b = app_mod.SwordWorldEngine(account_id="peer_beta", save_path=tmp_dir / "peer_b.json", display_name="紫霞道友", fresh=True)

    # 1. Calm newcomer start + intro_story + next_realm_preview + grounded kill rate + Solo snapshot has 4 roaming Xianxia NPC peers
    snap_a0 = eng_a.snapshot()
    check_true(snap_a0["world"]["zone"]["hunting"] is False, "Fresh account must start calmly with zone.hunting == False")
    intro0 = snap_a0["world"].get("intro_story") or {}
    check_true(
        intro0.get("seen") is False and intro0.get("title") == "初临青云 · 问道序章",
        f"Fresh account must have intro_story.seen == False, got {intro0}",
    )
    snap_intro, _, ex_intro = eng_a.action({"action": "mark_intro_seen"})
    check_true(
        snap_intro["world"]["intro_story"]["seen"] is True
        and (ex_intro.get("intro_story") or {}).get("seen") is True,
        f"mark_intro_seen did not toggle seen to True: {snap_intro['world']['intro_story']} / {ex_intro}",
    )
    nrp0 = snap_a0["world"]["next_realm_preview"]
    check_true(
        nrp0["current_stage"] == 0
        and nrp0["current_name"] == "淬皮境"
        and nrp0["next_stage"] == 1
        and nrp0["next_name"] == "锻骨境"
        and nrp0["req_power"] == 3500
        and nrp0["req_tomb"] == 0
        and nrp0["next_unlock_note"] == "筋骨重铸 · 气血攻防跃升"
        and nrp0["rec_forge"] == 3
        and 35 <= nrp0["hp_gain_pct"] <= 60
        and 28 <= nrp0["atk_gain_pct"] <= 50,
        f"Unexpected fresh next_realm_preview: {nrp0}",
    )
    # Grounded monster kill rate check on fresh hunting account (8-16 只/分)
    eng_kpm = app_mod.SwordWorldEngine(account_id="kpm_probe", save_path=tmp_dir / "kpm_probe.json", display_name="测速剑修", fresh=True)
    eng_kpm.state["hunting"] = True
    snap_kpm = eng_kpm.snapshot()
    kpm_fresh = float(snap_kpm["world"]["zone"]["kills_per_min"])
    check_true(8.0 <= kpm_fresh <= 16.0, f"Fresh hunting kills_per_min={kpm_fresh} outside grounded [8.0, 16.0] range")
    peers_solo = snap_a0["world"].get("peers")
    check_true(isinstance(peers_solo, list) and len(peers_solo) == 4, f"Expected 4 peers when solo, got {peers_solo}")
    expected_npc_roles = {
        "青莲剑子": ("aoe", "群剑", "青莲剑雨"),
        "赤霄散人": ("burst", "爆发", "赤霄烈斩"),
        "太虚道姑": ("healer", "治疗", "青莲回春"),
        "玄墨剑客": ("tank", "护盾", "玄墨护盾"),
    }
    solo_by_name = {p["name"]: p for p in peers_solo}
    for req_name, (exp_role, exp_label, exp_skill) in expected_npc_roles.items():
        check_true(req_name in solo_by_name, f"Missing roaming cultivator {req_name} in solo peers")
        p = solo_by_name[req_name]
        check_true(
            p.get("role") == exp_role and p.get("role_label") == exp_label and p.get("skill_name") == exp_skill,
            f"Unexpected MMO role for {req_name}: {p}",
        )
    for p in peers_solo:
        for k in ("id", "name", "realm", "realm_stage", "sword_shape", "is_yujian", "x", "z", "facing", "color", "role", "role_label", "skill_name", "is_live"):
            check_true(k in p, f"Peer missing field {k}: {p}")
        check_true(p["is_live"] is False, f"Solo NPC peer should have is_live=False: {p}")

    # 2. peer_beta sends world_move -> fast response & visible as is_live=True with MMO role fields
    mv_res, _, _ = eng_b.action({"action": "world_move", "x": 12.5, "z": -6.25, "facing": 1.2, "slashing": True})
    check_true(mv_res.get("ok") is True and isinstance(mv_res.get("peers"), list), f"world_move returned invalid payload: {mv_res}")
    snap_a1 = eng_a.snapshot()
    peers_coop = snap_a1["world"]["peers"]
    check_true(len(peers_coop) == 4, f"Expected 4 peers in co-op view, got {len(peers_coop)}")
    live_found = [p for p in peers_coop if p.get("is_live") is True and p.get("id") == "peer_beta"]
    check_true(len(live_found) == 1, f"peer_beta not visible as live peer to peer_alpha: {peers_coop}")
    check_true(
        live_found[0]["name"] == "紫霞道友" and live_found[0]["x"] == 12.5 and live_found[0]["z"] == -6.25,
        f"Live peer state mismatch: {live_found[0]}",
    )
    check_true(
        bool(live_found[0].get("role")) and bool(live_found[0].get("role_label")) and bool(live_found[0].get("skill_name")),
        f"Live peer missing MMO role fields: {live_found[0]}",
    )

    with app_mod._LIVE_PEERS_LOCK:
        app_mod._LIVE_PEERS.clear()

    # 3. Granular realm-staged feature unlocks (world.unlocks) & 6-step guide & guide_claim_step & guide_dismiss
    u0 = snap_a0["world"].get("unlocks")
    check_true(isinstance(u0, dict), "world.unlocks missing from snapshot")
    check_true(
        u0.get("adventure_solo") is True
        and u0.get("bag") is True
        and u0.get("settings") is True
        and u0.get("sword_forge") is True
        and u0.get("cultivate") is True
        and u0.get("sword_tomb") is False
        and u0.get("dongfu") is False
        and u0.get("dongfu_farm") is False
        and u0.get("dongfu_alchemy") is False
        and u0.get("dongfu_craft") is False
        and u0.get("dongfu_library") is False
        and u0.get("spirit_realms") is False
        and u0.get("sword_school") is False
        and u0.get("squad") is False
        and u0.get("spirit_bond") is False
        and u0.get("advanced") is False
        and u0.get("all_unlocked") is False,
        f"Unexpected initial realm-staged unlocks on fresh account: {u0}",
    )
    check_true(
        isinstance(u0.get("hints"), dict)
        and all(
            k in u0["hints"]
            for k in (
                "cultivate", "sword_forge", "sword_tomb", "dongfu", "dongfu_farm",
                "dongfu_alchemy", "dongfu_craft", "dongfu_library", "spirit_realms",
                "sword_school", "squad", "spirit_bond", "advanced",
            )
        )
        and isinstance(u0.get("short_tags"), dict)
        and u0["short_tags"].get("sword_tomb") == "锻骨启"
        and u0["short_tags"].get("dongfu") == "锻骨启"
        and u0["short_tags"].get("dongfu_alchemy") == "易筋启"
        and u0["short_tags"].get("spirit_realms") == "洗髓启"
        and u0["short_tags"].get("squad") == "炼气启"
        and u0["short_tags"].get("spirit_bond") == "筑基启",
        f"Unexpected unlocks hints/short_tags: {u0}",
    )

    # Independent fresh check for Stage 0->5 granular staged unlock ladder
    eng_u = app_mod.SwordWorldEngine(account_id="unlock_probe", save_path=tmp_dir / "unlock_probe.json", display_name="测锁剑修", fresh=True)
    eng_u.state["realm_stage"] = 1
    u_s1 = eng_u.snapshot()["world"]["unlocks"]
    check_true(
        u_s1["sword_tomb"] is True and u_s1["dongfu"] is True and u_s1["dongfu_farm"] is True
        and u_s1["dongfu_alchemy"] is False and u_s1["squad"] is False,
        f"Stage 1 should unlock sword_tomb/dongfu/dongfu_farm only: {u_s1}",
    )
    eng_u.state["realm_stage"] = 2
    u_s2 = eng_u.snapshot()["world"]["unlocks"]
    check_true(
        u_s2["dongfu_alchemy"] is True and u_s2["dongfu_craft"] is True
        and u_s2["dongfu_library"] is False and u_s2["spirit_realms"] is False,
        f"Stage 2 should unlock dongfu_alchemy/dongfu_craft: {u_s2}",
    )
    eng_u.state["realm_stage"] = 3
    u_s3 = eng_u.snapshot()["world"]["unlocks"]
    check_true(
        u_s3["dongfu_library"] is True and u_s3["spirit_realms"] is True
        and u_s3["sword_school"] is False and u_s3["squad"] is False,
        f"Stage 3 should unlock dongfu_library/spirit_realms: {u_s3}",
    )
    eng_u.state["realm_stage"] = 4
    u_s4 = eng_u.snapshot()["world"]["unlocks"]
    check_true(
        u_s4["sword_school"] is True and u_s4["squad"] is True
        and u_s4["spirit_bond"] is False and u_s4["all_unlocked"] is False,
        f"Stage 4 should unlock sword_school/squad: {u_s4}",
    )
    eng_u.state["realm_stage"] = 5
    u_s5 = eng_u.snapshot()["world"]["unlocks"]
    check_true(
        u_s5["spirit_bond"] is True and u_s5["advanced"] is True and u_s5["all_unlocked"] is True,
        f"Stage 5 should unlock spirit_bond/advanced/all_unlocked: {u_s5}",
    )

    g0 = snap_a0["world"].get("guide")
    check_true(isinstance(g0, dict), "world.guide missing from snapshot")
    check_true(
        g0["dismissed"] is False and g0["total_steps"] == 6 and g0["completed_count"] == 0 and g0["active_step"] == 0,
        f"Unexpected initial 6-step guide: {g0}",
    )
    expected_ids = ["g1_solo", "g2_bag", "g3_forge", "g4_dongfu", "g5_squad", "g6_ascend"]
    step_ids = [s["id"] for s in g0["steps"]]
    check_true(step_ids == expected_ids, f"Unexpected guide step ids: {step_ids}")
    for s in g0["steps"]:
        for k in ("id", "route", "title", "desc", "target", "done", "reward_gold", "reward_text", "claimed", "can_claim"):
            check_true(k in s, f"Guide step missing field {k}: {s}")
        check_true(s["done"] is False and s["claimed"] is False and s["can_claim"] is False, f"Initial step should be incomplete/unclaimed: {s}")

    # Claiming an incomplete step must raise ValueError
    early_claim_rejected = False
    try:
        eng_a.action({"action": "guide_claim_step", "step_id": "g1_solo"})
    except ValueError:
        early_claim_rejected = True
    check_true(early_claim_rejected, "guide_claim_step allowed claiming incomplete step g1_solo")

    # Step 1: g1_solo (slay 3 monsters -> unlocks cultivate) + claim reward
    snap_g1, _, _ = eng_a.action({"action": "wave_sweep", "slain": 3, "combo": 3})
    st1 = snap_g1["world"]["guide"]["steps"][0]
    check_true(st1["done"] is True and st1["can_claim"] is True and st1["claimed"] is False, f"g1_solo did not complete: {st1}")
    check_true(snap_g1["world"]["unlocks"]["cultivate"] is True, "kills=3 did not unlock cultivate on eng_a")
    gold_pre = eng_a.state["gold"]
    snap_c1, _, ex_c1 = eng_a.action({"action": "guide_claim_step", "step_id": "g1_solo"})
    check_true(eng_a.state["gold"] == gold_pre + 180, f"g1_solo claim did not grant 180 gold: {gold_pre} -> {eng_a.state['gold']}")
    check_true(snap_c1["world"]["guide"]["steps"][0]["claimed"] is True and snap_c1["world"]["guide"]["steps"][0]["can_claim"] is False, "g1_solo claimed flag not updated")
    check_true((ex_c1.get("guide_claim") or {}).get("reward_gold") == 180, f"Unexpected guide_claim extra: {ex_c1}")

    dup_claim_rejected = False
    try:
        eng_a.action({"action": "guide_claim_step", "step_id": "g1_solo"})
    except ValueError:
        dup_claim_rejected = True
    check_true(dup_claim_rejected, "Duplicate guide_claim_step on g1_solo did not raise ValueError")

    # Step 2: g2_bag (equip starter/dropped artifact in bag) + claim reward
    snap_g2, _, _ = eng_a.action({"action": "bag_equip_recommended"})
    check_true(snap_g2["world"]["guide"]["steps"][1]["done"] is True, "g2_bag did not complete after bag_equip_recommended")
    gold_pre = eng_a.state["gold"]
    eng_a.action({"action": "guide_claim_step", "step_id": "g2_bag"})
    check_true(eng_a.state["gold"] == gold_pre + 260, "g2_bag claim did not grant 260 gold")

    # Step 3: g3_forge (forge flying sword) + claim reward
    snap_g3, _, _ = eng_a.action({"action": "sword_forge", "forge_grade": "normal"})
    check_true(snap_g3["world"]["guide"]["steps"][2]["done"] is True, "g3_forge did not complete after sword_forge")
    gold_pre = eng_a.state["gold"]
    eng_a.action({"action": "guide_claim_step", "step_id": "g3_forge"})
    check_true(eng_a.state["gold"] == gold_pre + 360, "g3_forge claim did not grant 360 gold")

    # Step 4: g4_dongfu (harvest dongfu) + claim reward
    snap_g4, _, _ = eng_a.action({"action": "dongfu_harvest_all"})
    check_true(snap_g4["world"]["guide"]["steps"][3]["done"] is True, "g4_dongfu did not complete after dongfu_harvest_all")
    check_true(snap_g4["world"]["unlocks"]["dongfu"] is True, "guide_dongfu_done should preserve dongfu unlock on eng_a")
    gold_pre = eng_a.state["gold"]
    eng_a.action({"action": "guide_claim_step", "step_id": "g4_dongfu"})
    check_true(eng_a.state["gold"] == gold_pre + 500, "g4_dongfu claim did not grant 500 gold")

    # 4. Squad Idle Co-Op (squad_set_mode, squad_rally, squad_active, +20% EXP bonus) & Step 5 (g5_squad)
    sq0 = snap_a0["world"].get("squad_idle")
    check_true(isinstance(sq0, dict), "world.squad_idle missing from snapshot")
    check_true(
        sq0["mode"] == "solo"
        and sq0.get("squad_active") is False
        and str(sq0["room_code"]).startswith("青云-")
        and sq0["rallied_once"] is False
        and sq0["synergy_exp_pct"] == 20
        and abs(float(sq0["drop_scale"]) - 0.65) < 1e-6,
        f"Unexpected initial squad_idle: {sq0}",
    )
    idle_solo = eng_a._calc_idle_rewards(1800.0)

    # squad_set_mode: switch to squad, update target area, sanitize room_code to <= 12 chars
    snap_sm, _, ex_sm = eng_a.action({
        "action": "squad_set_mode",
        "mode": "squad",
        "area": "0:蛤蟆",
        "room_code": "青云-99887766554433!!!",
    })
    sq_sm = snap_sm["world"]["squad_idle"]
    check_true(
        sq_sm["mode"] == "squad" and sq_sm.get("squad_active") is True and sq_sm["target_area"] == "0:蛤蟆",
        f"squad_set_mode failed: {sq_sm}",
    )
    check_true(len(sq_sm["room_code"]) <= 12 and "!" not in sq_sm["room_code"], f"room_code not sanitized/truncated: {sq_sm['room_code']!r}")
    check_true((ex_sm.get("squad_idle") or {}).get("mode") == "squad" and (ex_sm.get("squad_idle") or {}).get("squad_active") is True, f"squad_set_mode missing extra.squad_idle: {ex_sm}")

    # Verify +20% squad synergy EXP bonus in idle combat
    idle_squad = eng_a._calc_idle_rewards(1800.0)
    check_true(
        idle_squad["exp"] > idle_solo["exp"],
        f"Squad mode did not boost idle EXP by +20%: solo={idle_solo['exp']} vs squad={idle_squad['exp']}",
    )

    # squad_rally: marks rallied_once, enables hunting, completes g5_squad
    snap_rl, _, ex_rl = eng_a.action({"action": "squad_rally", "area": "0:多钩猫", "mode": "squad"})
    check_true(ex_rl.get("rallied") is True and isinstance(ex_rl.get("squad_idle"), dict), f"squad_rally extra invalid: {ex_rl}")
    check_true(
        snap_rl["world"]["squad_idle"]["rallied_once"] is True
        and snap_rl["world"]["zone"]["area"] == "0:多钩猫"
        and snap_rl["world"]["zone"]["hunting"] is True,
        f"squad_rally did not update zone/hunting/rallied_once: {snap_rl['world']['zone']} / {snap_rl['world']['squad_idle']}",
    )
    check_true(snap_rl["world"]["guide"]["steps"][4]["done"] is True, "g5_squad did not complete after squad_rally")
    gold_pre = eng_a.state["gold"]
    eng_a.action({"action": "guide_claim_step", "step_id": "g5_squad"})
    check_true(eng_a.state["gold"] == gold_pre + 680, "g5_squad claim did not grant 680 gold")

    # Step 6: g6_ascend (realm_stage >= 1) + claim reward
    eng_a.state["realm_stage"] = 1
    snap_g6 = eng_a.snapshot()
    g6 = snap_g6["world"]["guide"]
    check_true(
        g6["steps"][5]["done"] is True and g6["completed_count"] == 6 and g6["active_step"] == 6,
        f"g6_ascend did not complete all 6 steps: {g6}",
    )
    gold_pre = eng_a.state["gold"]
    eng_a.action({"action": "guide_claim_step", "step_id": "g6_ascend"})
    check_true(eng_a.state["gold"] == gold_pre + 1000, "g6_ascend claim did not grant 1000 gold")

    # Dismiss & replay guide
    snap_dis, _, _ = eng_a.action({"action": "guide_dismiss", "dismissed": True})
    check_true(snap_dis["world"]["guide"]["dismissed"] is True, "guide_dismiss(True) failed")
    snap_rep, _, _ = eng_a.action({"action": "guide_dismiss", "dismissed": False})
    check_true(snap_rep["world"]["guide"]["dismissed"] is False, "guide_dismiss(False) failed")
    print("[PASS] Co-op peers (MMO roles + live sync), 6-step guide (+guide_claim_step), & squad_idle (set_mode/rally/+20% EXP)")


def test_sw41_five_pillars(app_mod: types.ModuleType, tmp_dir: Path) -> None:
    # ------------------------------------------------------------------
    # 1. Pillar 1: Tiered Slow Equipment Drop Pacing (loot_pacing)
    # ------------------------------------------------------------------
    eng_l = make_engine(app_mod, tmp_dir / "sw41_loot_pacing.json")
    eng_l.state["bag"] = []
    eng_l.state["junk_vault"]["auto_sort"] = False
    snap_l0 = eng_l.snapshot()
    lp0 = snap_l0["world"].get("loot_pacing")
    check_true(
        isinstance(lp0, dict)
        and lp0.get("regular_interval_label") == "3–6分钟/件"
        and lp0.get("rare_interval_label") == "30–60分钟/件"
        and isinstance(lp0.get("next_rare_sec"), int)
        and lp0["next_rare_sec"] >= 0,
        f"world.loot_pacing invalid: {lp0}",
    )
    # Onboarding starter drop allowed within kills <= 3
    eng_l.action({"action": "wave_sweep", "slain": 2, "combo": 2})
    check_true(len(eng_l.state["bag"]) == 1, f"Expected 1 onboarding drop at kills=2, got {len(eng_l.state['bag'])}")
    # Further kills while timer is active must NOT drop equipment
    eng_l.action({"action": "wave_sweep", "slain": 5, "combo": 7})
    check_true(len(eng_l.state["bag"]) == 1, f"Idle drop fired during 3-6m cooldown: {len(eng_l.state['bag'])}")
    # Advance regular timer -> drops 1 normal item (tier <= 1)
    eng_l.state["loot_next_regular_ts"] = time.time() - 5.0
    eng_l.action({"action": "wave_sweep", "slain": 1, "combo": 8})
    check_true(len(eng_l.state["bag"]) == 2, f"Expected regular drop after timer elapsed, got {len(eng_l.state['bag'])}")
    check_true(int(eng_l.state["bag"][-1]["aff_tier"]) <= 1, f"Regular drop exceeded normal tier cap: {eng_l.state['bag'][-1]}")
    # Advance rare timer -> drops 1 rare+ item (tier >= 2)
    eng_l.state["loot_next_rare_ts"] = time.time() - 5.0
    eng_l.action({"action": "wave_sweep", "slain": 1, "combo": 9})
    check_true(len(eng_l.state["bag"]) == 3, f"Expected rare drop after rare timer elapsed, got {len(eng_l.state['bag'])}")
    check_true(int(eng_l.state["bag"][-1]["aff_tier"]) >= 2, f"Rare timer drop was below tier 2: {eng_l.state['bag'][-1]}")

    # ------------------------------------------------------------------
    # 2. Pillar 2: Combat-Only Pills + Auto-Use Pill Strategy
    # ------------------------------------------------------------------
    eng_p = make_engine(app_mod, tmp_dir / "sw41_combat_pills.json")
    snap_p0 = eng_p.snapshot()
    cp0 = snap_p0["world"].get("combat_pills")
    check_true(
        isinstance(cp0, dict)
        and len(cp0.get("catalog") or []) == 6
        and cp0["bag"]["hp_small"] >= 3
        and cp0["bag"]["buff_atk"] >= 1,
        f"combat_pills initial state invalid: {cp0}",
    )
    # Strategy clamping & validation
    snap_st, _, _ = eng_p.action({
        "action": "pill_strategy_set",
        "auto_hp_enabled": True,
        "hp_threshold_pct": 999,
        "hp_pill_id": "hp_mid",
        "auto_mp_enabled": True,
        "mp_threshold_pct": 2,
        "mp_pill_id": "mp_spirit",
        "auto_buff_atk": False,
    })
    strat1 = snap_st["world"]["combat_pills"]["strategy"]
    check_true(
        strat1["hp_threshold_pct"] == 85
        and strat1["hp_pill_id"] == "hp_mid"
        and strat1["mp_threshold_pct"] == 10
        and strat1["auto_mp_enabled"] is True,
        f"pill_strategy_set clamping failed: {strat1}",
    )
    bad_pill_rejected = False
    try:
        eng_p.action({"action": "pill_strategy_set", "hp_pill_id": "buff_atk"})
    except ValueError:
        bad_pill_rejected = True
    check_true(bad_pill_rejected, "pill_strategy_set accepted non-HP pill for hp_pill_id")

    # HP/MP pill consume returns pill_effect with NO permanent stat inflation
    base_dc = snap_st["world"]["self"]["dc_max"]
    base_hp = snap_st["world"]["self"]["max_hp"]
    base_exp_bonus = snap_st["world"]["self"]["exp_bonus"]
    _, _, ex_hp = eng_p.action({"action": "pill_consume", "pill_id": "hp_small"})
    check_true((ex_hp.get("pill_effect") or {}).get("heal_amount", 0) > 0, f"hp_small missing heal_amount: {ex_hp}")
    _, _, ex_mp = eng_p.action({"action": "pill_consume", "pill_id": "mp_spirit"})
    check_true((ex_mp.get("pill_effect") or {}).get("mp_restore_pct") == 50, f"mp_spirit missing mp_restore_pct: {ex_mp}")

    # Buff pill activates timed bonus and reverts completely on expiry (NO permanent inflation)
    snap_ba, _, ex_ba = eng_p.action({"action": "pill_consume", "pill_id": "buff_atk"})
    check_true(snap_ba["world"]["combat_pills"]["active_buffs"]["buff_atk"]["active"] is True, "buff_atk not active")
    check_true(snap_ba["world"]["self"]["dc_max"] > base_dc, "buff_atk did not boost dc_max while active")
    check_true(eng_p.state["dongfu"]["perm_atk"] == 0, "combat pill mutated perm_atk!")
    # Expire buff_atk -> dc_max returns exactly to base_dc
    eng_p.state["active_pill_buffs"]["buff_atk"] = time.time() - 10.0
    snap_exp = eng_p.snapshot()
    check_true(snap_exp["world"]["combat_pills"]["active_buffs"]["buff_atk"]["active"] is False, "buff_atk stayed active after expiry")
    check_true(snap_exp["world"]["self"]["dc_max"] == base_dc, f"dc_max did not revert after buff expiry: {base_dc} vs {snap_exp['world']['self']['dc_max']}")

    # Auto-buff refreshes expired buff automatically on tick
    eng_p.state["combat_pill_bag"]["buff_exp"] = 2
    snap_ab, _, _ = eng_p.action({"action": "pill_strategy_set", "auto_buff_exp": True})
    check_true(snap_ab["world"]["combat_pills"]["active_buffs"]["buff_exp"]["active"] is True, "auto_buff_exp did not auto-consume")
    check_true(snap_ab["world"]["combat_pills"]["bag"]["buff_exp"] == 1, "auto_buff_exp did not decrement bag count")
    check_true(snap_ab["world"]["self"]["exp_bonus"] > base_exp_bonus, "buff_exp did not increase exp_bonus")

    # ------------------------------------------------------------------
    # 3. Pillar 3: Boss-Dropped Squad Formation Scrolls & Missing Check
    # ------------------------------------------------------------------
    with app_mod._LIVE_PEERS_LOCK:
        app_mod._LIVE_PEERS.clear()
    eng_f = make_engine(app_mod, tmp_dir / "sw41_formations.json")
    eng_f.state["kills"] = 20  # unlock squad
    eng_f.state["formation_scrolls"]["sancai"] = 1
    eng_f.state["formation_scrolls"]["sixiang"] = 1
    eng_f.action({"action": "formation_learn", "formation_id": "sancai"})
    eng_f.action({"action": "formation_learn", "formation_id": "sixiang"})
    check_true(
        "sancai" in eng_f.state["learned_formations"]
        and "sixiang" in eng_f.state["learned_formations"]
        and eng_f.state["formation_scrolls"]["sancai"] == 0,
        f"formation_learn did not consume scroll or record learned: {eng_f.state['learned_formations']}",
    )

    # Selecting sixiang -> missing 青莲剑子 & 赤霄散人 -> activated=False
    snap_sx, _, _ = eng_f.action({"action": "squad_set_formation", "formation_id": "sixiang"})
    sf_sx = snap_sx["world"]["squad_formation"]
    check_true(
        sf_sx["activated"] is False
        and "青莲剑子" in sf_sx["missing_members"]
        and "赤霄散人" in sf_sx["missing_members"]
        and sf_sx["learned_count"] == 3
        and sf_sx["req_members"] == 4,
        f"sixiang missing-member check failed: {sf_sx}",
    )

    # Selecting sancai in solo mode -> activated=True, but bonuses NOT applied until squad_active=True
    dc_solo_sc = eng_f.action({"action": "squad_set_formation", "formation_id": "sancai"})[0]["world"]["self"]["dc_max"]
    sf_sc_solo = eng_f.snapshot()["world"]["squad_formation"]
    check_true(
        sf_sc_solo["activated"] is True
        and sf_sc_solo["missing_members"] == []
        and sf_sc_solo["active_in_combat"] is False,
        f"sancai solo state mismatch: {sf_sc_solo}",
    )
    # Switch to squad mode -> bonuses NOW apply!
    snap_sq_sc, _, _ = eng_f.action({"action": "squad_set_mode", "mode": "squad"})
    check_true(snap_sq_sc["world"]["squad_formation"]["active_in_combat"] is True, "sancai active_in_combat not True in squad mode")
    check_true(snap_sq_sc["world"]["self"]["dc_max"] > dc_solo_sc, "sancai formation bonus did not raise dc_max in squad mode")

    # Verify legacy data/save.json hydrates learned_formations & sixiang scroll
    save_copy = tmp_dir / "save_form_compat.json"
    shutil.copy2(DATA_SAVE, save_copy)
    eng_leg = make_engine(app_mod, save_copy)
    sf_leg = eng_leg.snapshot()["world"]["squad_formation"]
    check_true(
        "liangyi" in sf_leg["learned"] and "sancai" in sf_leg["learned"] and sf_leg["scrolls"]["sixiang"] >= 1,
        f"Legacy save formation hydration failed: {sf_leg}",
    )

    # ------------------------------------------------------------------
    # 4. Pillar 4: Dongfu 4-Pillar Continuous Production Queues
    # ------------------------------------------------------------------
    eng_q = make_engine(app_mod, tmp_dir / "sw41_life_queues.json")
    snap_q0 = eng_q.snapshot()
    dc_pre_sc = snap_q0["world"]["self"]["dc_max"]
    dl0 = snap_q0["world"].get("dongfu_life")
    check_true(
        isinstance(dl0, dict)
        and all(k in dl0 for k in ("herbs_queue", "alchemy_queue", "craft_queue", "scripture_queue", "craft_catalog", "craft_bag", "scripture_catalog", "scripture_levels", "scripture_bonuses")),
        f"world.dongfu_life missing required keys: {dl0}",
    )
    eng_q.action({"action": "life_queue_set", "skill": "herbs", "target_id": "lingcao", "running": True})
    eng_q.action({"action": "life_queue_set", "skill": "alchemy", "target_id": "hp_small", "running": True})
    eng_q.action({"action": "life_queue_set", "skill": "craft", "target_id": "xuantie", "running": True})
    eng_q.action({"action": "life_queue_set", "skill": "scripture", "target_id": "basic_sword", "running": True})

    hp_pills_pre = eng_q.state["combat_pill_bag"]["hp_small"]
    xuantie_pre = eng_q.state["dongfu_life"]["craft_bag"]["xuantie"]
    eng_q._tick_life_queues(elapsed_sec=1000.0)
    snap_q1 = eng_q.snapshot()
    dl1 = snap_q1["world"]["dongfu_life"]
    check_true(dl1["herbs_queue"]["target_id"] == "lingcao" and dl1["herbs_queue"]["total_produced"] >= 20, f"herbs_queue failed: {dl1['herbs_queue']}")
    check_true(snap_q1["world"]["combat_pills"]["bag"]["hp_small"] > hp_pills_pre, "alchemy_queue did not produce hp_small into combat_pill_bag")
    check_true(dl1["craft_bag"]["xuantie"] > xuantie_pre, "craft_queue did not produce xuantie")
    check_true(dl1["scripture_levels"]["basic_sword"] >= 1, f"scripture_queue did not level up basic_sword: {dl1['scripture_levels']}")
    check_true(dl1["scripture_bonuses"]["atk_pct"] >= 2.0, f"scripture_bonuses atk_pct missing: {dl1['scripture_bonuses']}")
    check_true(snap_q1["world"]["self"]["dc_max"] > dc_pre_sc, "Learned scripture did not boost hero dc_max")

    # Test life_queue_stop & craft_use_item
    eng_q.action({"action": "life_queue_stop", "skill": "craft"})
    check_true(eng_q.snapshot()["world"]["dongfu_life"]["craft_queue"]["running"] is False, "life_queue_stop failed")
    hits_pre = eng_q.state["flying_sword"]["custom_sword"]["temper_hits"]
    _, _, ex_cu = eng_q.action({"action": "craft_use_item", "item_id": "xuantie"})
    check_true(
        eng_q.state["flying_sword"]["custom_sword"]["temper_hits"] == hits_pre + 3
        and (ex_cu.get("craft_use_result") or {}).get("temper_hits_add") == 3,
        f"craft_use_item(xuantie) failed: {ex_cu}",
    )

    # ------------------------------------------------------------------
    # 5. Pillar 5:「山海灵境」Secret Realm Dungeons
    # ------------------------------------------------------------------
    eng_r = make_engine(app_mod, tmp_dir / "sw41_spirit_realms.json")
    eng_r.state["level"] = 35
    eng_r.state["realm_stage"] = 4
    eng_r.state["flying_sword"]["forge_lv"] = 12
    snap_r0 = eng_r.snapshot()
    sr_list = snap_r0["world"].get("spirit_realms")
    check_true(
        isinstance(sr_list, list) and [r["id"] for r in sr_list] == ["bamboo_realm", "frost_realm", "taixu_realm"],
        f"world.spirit_realms invalid: {sr_list}",
    )
    snap_r1, _, ex_r1 = eng_r.action({"action": "spirit_realm_challenge", "realm_id": "bamboo_realm"})
    res_r1 = ex_r1.get("spirit_realm_result") or {}
    dsc_r1 = ex_r1.get("dropped_scroll") or {}
    check_true(
        res_r1.get("victory") is True
        and res_r1.get("cleared_count") == 1
        and dsc_r1.get("id") in ("liangyi", "sancai")
        and eng_r.state["formation_scrolls"][dsc_r1["id"]] >= 1,
        f"spirit_realm_challenge(bamboo_realm) failed: {ex_r1}",
    )
    # Cooldown must reject immediate repeat challenge
    cd_err = False
    try:
        eng_r.action({"action": "spirit_realm_challenge", "realm_id": "bamboo_realm"})
    except ValueError:
        cd_err = True
    check_true(cd_err, "spirit_realm_challenge did not enforce cooldown")
    assert_snapshot_invariants(snap_r1, "sw41 spirit_realm final")
    print("[PASS] sw41 5 pillars: loot_pacing, combat_pills/strategy, squad_formations, dongfu_life queues & spirit_realms")


def test_sw42_boss_pacing_and_mob_realms(app_mod: types.ModuleType, tmp_dir: Path) -> None:
    # 1. Every area in AREAS, every boss in SWORD_TOMB_BOSSES, and every dungeon in SPIRIT_REALMS
    #    must carry explicit non-empty realm name & realm stage.
    for aid, area in app_mod.AREAS.items():
        check_true(
            isinstance(area.get("mob_realm"), str) and bool(area["mob_realm"].strip()),
            f"AREAS[{aid!r}] missing non-empty mob_realm: {area}",
        )
        m_stage = area.get("mob_realm_stage")
        check_true(
            isinstance(m_stage, int) and 0 <= m_stage <= 9,
            f"AREAS[{aid!r}] invalid mob_realm_stage: {m_stage!r}",
        )

    for b in app_mod.SWORD_TOMB_BOSSES:
        check_true(
            isinstance(b.get("realm_name"), str) and bool(b["realm_name"].strip()),
            f"SWORD_TOMB_BOSSES[{b['id']!r}] missing non-empty realm_name: {b}",
        )
        check_true(
            isinstance(b.get("realm_stage"), int) and 0 <= b["realm_stage"] <= 9,
            f"SWORD_TOMB_BOSSES[{b['id']!r}] invalid realm_stage: {b}",
        )
        check_true(
            90 <= int(b.get("time_limit", 0)) <= 120,
            f"SWORD_TOMB_BOSSES[{b['id']!r}] time_limit={b.get('time_limit')} outside [90, 120]",
        )

    for r in app_mod.SPIRIT_REALMS:
        check_true(
            isinstance(r.get("boss_realm_name"), str) and bool(r["boss_realm_name"].strip()),
            f"SPIRIT_REALMS[{r['id']!r}] missing non-empty boss_realm_name: {r}",
        )
        check_true(
            isinstance(r.get("boss_realm_stage"), int) and 0 <= r["boss_realm_stage"] <= 9,
            f"SPIRIT_REALMS[{r['id']!r}] invalid boss_realm_stage: {r}",
        )

    eng = make_engine(app_mod, tmp_dir / "sw42_boss_pacing.json")
    snap0 = eng.snapshot()
    tgt0 = snap0["world"].get("target")
    check_true(
        isinstance(tgt0, dict)
        and bool(tgt0.get("name"))
        and bool(tgt0.get("realm_name"))
        and isinstance(tgt0.get("realm_stage"), int),
        f"world.target missing name/realm_name/realm_stage during normal hunt: {tgt0}",
    )
    for a_view in snap0["world"]["zone"]["areas"]:
        check_true(
            bool(a_view.get("mob_realm")) and isinstance(a_view.get("mob_realm_stage"), int),
            f"zone.areas entry missing mob_realm/mob_realm_stage: {a_view}",
        )
    for sr_view in snap0["world"]["spirit_realms"]:
        check_true(
            bool(sr_view.get("boss_realm_name")) and isinstance(sr_view.get("boss_realm_stage"), int),
            f"world.spirit_realms entry missing boss_realm_name/boss_realm_stage: {sr_view}",
        )
    for b_view in snap0["world"]["sword_tomb"]["bosses"]:
        for k in ("realm_stage", "realm_name", "realm_diff", "suppress_label", "realm_crush"):
            check_true(k in b_view, f"sword_tomb.bosses entry missing {k}: {b_view}")

    # 2. Same-realm (realm_diff == 0) boss battle durability check:
    #    tomb_1 has realm_stage=2, hp=96000. Even with huge ATK at stage 2, normal hits
    #    are capped at <= 2.6% maxHp and ult at <= 6.2% maxHp -> cannot die in < 25 normal hits!
    eng.state["realm_stage"] = 2
    eng.state["sub_layer"] = 10
    eng.state["level"] = 30
    eng.state["flying_sword"]["forge_lv"] = 60  # high ATK to test toughness cap strictly
    snap_b, _, _ = eng.action({"action": "boss_challenge", "boss_id": "tomb_1"})
    ab = snap_b["world"]["sword_tomb"].get("active_battle")
    tgt_b = snap_b["world"].get("target")
    check_true(
        isinstance(ab, dict)
        and ab["realm_stage"] == 2
        and ab["realm_name"] == "易筋境·圆满"
        and ab["realm_diff"] == 0
        and ab["suppress_label"] == "同境死斗"
        and ab["realm_crush"] is False,
        f"Same-realm active_battle metadata mismatch: {ab}",
    )
    check_true(
        isinstance(tgt_b, dict)
        and tgt_b["boss"] is True
        and tgt_b["realm_name"] == "易筋境·圆满"
        and tgt_b["realm_diff"] == 0
        and tgt_b["suppress_label"] == "同境死斗"
        and tgt_b["realm_crush"] is False,
        f"Same-realm world.target metadata mismatch: {tgt_b}",
    )

    max_hp = int(ab["max_hp"])
    normal_cap = max(1, int(max_hp * 0.026))
    ult_cap = max(1, int(max_hp * 0.062))

    for hit_idx in range(25):
        hp_before = int(eng.state["boss_battle"]["hp"])
        _, _, ex_sw = eng.action({"action": "wave_sweep", "slain": 1, "combo": hit_idx + 1})
        sw_res = ex_sw.get("sweep_result") or {}
        check_true(
            int(sw_res.get("dmg", 0)) <= normal_cap,
            f"Same-realm normal strike #{hit_idx+1} exceeded 2.6% cap: {sw_res.get('dmg')} > {normal_cap}",
        )
        check_true(
            eng.state.get("boss_battle") is not None and int(eng.state["boss_battle"]["hp"]) > 0,
            f"Same-realm tomb_1 died too fast on hit #{hit_idx+1} (must survive >= 25 normal hits)!",
        )
        hp_after = int(eng.state["boss_battle"]["hp"])
        check_true(hp_before - hp_after <= normal_cap, f"Actual HP drop exceeded 2.6% cap: {hp_before - hp_after} > {normal_cap}")

    # Verify ult cap at same realm (<= 6.2% maxHp)
    eng.state["last_ult_ts"] = 0.0
    hp_pre_ult = int(eng.state["boss_battle"]["hp"])
    _, _, ex_u = eng.action({"action": "sword_ult"})
    ult_dmg_actual = int((ex_u.get("ult_result") or {}).get("dmg", 0))
    check_true(
        ult_dmg_actual <= ult_cap and (hp_pre_ult - int(eng.state["boss_battle"]["hp"])) <= ult_cap,
        f"Same-realm ult exceeded 6.2% cap: {ult_dmg_actual} > {ult_cap}",
    )
    eng.action({"action": "boss_retreat"})

    # 3. High-realm crush (realm_diff >= 3): Stage 6 cultivator (with Stage 6 gear) vs tomb_1 (Stage 2)
    #    realm_diff == 4 -> 14x damage, NO per-hit cap -> crushes tomb_1 in <= 4 hits!
    eng.state["realm_stage"] = 6
    eng.state["sub_layer"] = 1
    eng.state["level"] = 61
    eng.state["flying_sword"]["forge_lv"] = 45
    for slot_k in EXPECTED_8_SLOTS:
        eng.state["worn"][slot_k] = app_mod._ensure_item_affixes({
            "id": f"s6_{slot_k}",
            "name": f"凝丹{slot_k}",
            "slot": slot_k,
            "aff_tier": 4,
            "tier": "仙品",
            "score": 1800,
            "atk": 320 if slot_k in ("武器", "玉戒", "护腕") else 140,
            "hp": 900,
        })
    snap_c, _, _ = eng.action({"action": "boss_challenge", "boss_id": "tomb_1"})
    ab_c = snap_c["world"]["sword_tomb"].get("active_battle")
    check_true(
        isinstance(ab_c, dict)
        and ab_c["realm_diff"] >= 3
        and ab_c["suppress_label"] == "境界秒杀"
        and ab_c["realm_crush"] is True,
        f"High-realm crush active_battle metadata mismatch: {ab_c}",
    )
    crush_hits = 0
    for i in range(4):
        if not eng.state.get("boss_battle"):
            break
        eng.action({"action": "wave_sweep", "slain": 1, "combo": i + 1})
        crush_hits += 1
    check_true(
        eng.state.get("boss_battle") is None
        and bool((eng.state.get("last_boss_outcome") or {}).get("victory")),
        f"High-realm (realm_diff >= 3) failed to crush tomb_1 within 4 hits (remaining={eng.state.get('boss_battle')})",
    )
    print(
        f"[PASS] sw42 boss pacing & mob realms: 15 AREAS + 5 bosses + 3 realms tagged; "
        f"same-realm survived 25 hits (<=2.6%/hit, ult<=6.2%); high-realm crushed tomb_1 in {crush_hits} hit(s)"
    )


def test_sw46_ground_drops_and_boss_chest(app_mod: types.ModuleType, tmp_dir: Path) -> None:
    eng = make_engine(app_mod, tmp_dir / "sw46_ground_drops.json")
    snap0 = eng.snapshot()

    # 1. hide_junk_drops defaults to True & loot_filter_set toggles False <-> True
    lp0 = snap0["world"].get("loot_pacing") or {}
    check_true(
        lp0.get("hide_junk_drops") is True,
        f"loot_pacing.hide_junk_drops must default to True, got {lp0!r}",
    )
    check_true(
        isinstance(snap0["world"].get("recent_drops"), list),
        f"world.recent_drops must be a list, got {type(snap0['world'].get('recent_drops'))}",
    )
    check_true(
        snap0["world"].get("pending_boss_chests") == [],
        f"world.pending_boss_chests must default to [], got {snap0['world'].get('pending_boss_chests')!r}",
    )

    snap_f, _, ex_f = eng.action({"action": "loot_filter_set", "hide_junk_drops": False})
    check_true(
        snap_f["world"]["loot_pacing"]["hide_junk_drops"] is False
        and (ex_f.get("loot_pacing") or {}).get("hide_junk_drops") is False,
        f"loot_filter_set(False) failed: snap={snap_f['world']['loot_pacing']} extra={ex_f}",
    )
    snap_t, _, ex_t = eng.action({"action": "loot_filter_set", "hide_junk_drops": True})
    check_true(
        snap_t["world"]["loot_pacing"]["hide_junk_drops"] is True
        and (ex_t.get("loot_pacing") or {}).get("hide_junk_drops") is True,
        f"loot_filter_set(True) failed: snap={snap_t['world']['loot_pacing']} extra={ex_t}",
    )

    # Legacy hydration check: strip new keys from saved JSON and reload
    eng.flush_save()
    raw_save = app_mod.json.loads(eng.save_path.read_text(encoding="utf-8"))
    raw_save.pop("hide_junk_drops", None)
    raw_save.pop("recent_drops", None)
    raw_save.pop("pending_boss_chests", None)
    eng.save_path.write_text(app_mod.json.dumps(raw_save, ensure_ascii=False), encoding="utf-8")
    eng_reloaded = make_engine(app_mod, eng.save_path)
    snap_leg = eng_reloaded.snapshot()
    check_true(
        snap_leg["world"]["loot_pacing"]["hide_junk_drops"] is True
        and snap_leg["world"]["recent_drops"] == []
        and snap_leg["world"]["pending_boss_chests"] == [],
        "Legacy save hydration for hide_junk_drops/recent_drops/pending_boss_chests failed",
    )

    # 2. _spawn_loot records structured recent_drops with accurate is_junk/is_rare & cap at 10
    eng._spawn_loot(elite=False, min_tier=0, max_tier=1)
    drops1 = eng.snapshot()["world"]["recent_drops"]
    check_true(len(drops1) == 1, f"Expected 1 recent drop after _spawn_loot, got {len(drops1)}")
    d_junk = drops1[-1]
    check_true(
        d_junk["kind"] == "equip"
        and int(d_junk["tier"]) <= 1
        and d_junk["is_junk"] is True
        and d_junk["is_rare"] is False
        and bool(d_junk["drop_id"])
        and bool(d_junk["tier_label"])
        and bool(d_junk["slot"]),
        f"Low-tier ground drop metadata invalid: {d_junk}",
    )

    eng._spawn_loot(elite=True, min_tier=3, max_tier=5)
    drops2 = eng.snapshot()["world"]["recent_drops"]
    d_rare = drops2[-1]
    check_true(
        d_rare["kind"] == "equip"
        and int(d_rare["tier"]) >= 3
        and d_rare["is_junk"] is False
        and d_rare["is_rare"] is True,
        f"Rare ground drop metadata invalid: {d_rare}",
    )

    for _ in range(14):
        eng._spawn_loot(elite=False, min_tier=0, max_tier=2)
    drops_cap = eng.snapshot()["world"]["recent_drops"]
    check_true(
        len(drops_cap) == 10,
        f"recent_drops ring buffer must cap at 10, got {len(drops_cap)}",
    )

    # 3. Sword Tomb Boss victory spawns pending_boss_chests + extra['boss_chest'], and boss_chest_open clears & rewards
    eng.state["realm_stage"] = 6
    eng.state["sub_layer"] = 1
    eng.state["level"] = 61
    eng.state["flying_sword"]["forge_lv"] = 45
    for slot_k in EXPECTED_8_SLOTS:
        eng.state["worn"][slot_k] = app_mod._ensure_item_affixes({
            "id": f"sw46_s6_{slot_k}",
            "name": f"仙阶{slot_k}",
            "slot": slot_k,
            "aff_tier": 4,
            "tier": "仙品",
            "score": 1800,
            "atk": 320 if slot_k in ("武器", "玉戒", "护腕") else 140,
            "hp": 900,
        })
    eng.action({"action": "boss_challenge", "boss_id": "tomb_1"})
    boss_chest_from_extra = None
    for i in range(6):
        if not eng.state.get("boss_battle"):
            break
        _, _, ex_sw = eng.action({"action": "wave_sweep", "slain": 1, "combo": i + 1})
        if ex_sw.get("boss_chest"):
            boss_chest_from_extra = ex_sw["boss_chest"]

    snap_post_boss = eng.snapshot()
    pending_chests = snap_post_boss["world"]["pending_boss_chests"]
    check_true(
        isinstance(boss_chest_from_extra, dict)
        and boss_chest_from_extra.get("source") == "sword_tomb"
        and int(boss_chest_from_extra.get("rarity_tier", 0)) >= 3
        and bool(boss_chest_from_extra.get("boss_name"))
        and len(boss_chest_from_extra.get("items") or []) >= 1,
        f"Sword Tomb victory missing structured extra['boss_chest']: {boss_chest_from_extra}",
    )
    check_true(
        len(pending_chests) == 1 and pending_chests[0]["id"] == boss_chest_from_extra["id"],
        f"pending_boss_chests did not expose Sword Tomb chest: {pending_chests}",
    )
    # Verify scroll ground drop was recorded
    scroll_drops = [d for d in snap_post_boss["world"]["recent_drops"] if d.get("kind") == "scroll"]
    check_true(
        len(scroll_drops) >= 1 and scroll_drops[-1]["is_rare"] is True and int(scroll_drops[-1]["tier"]) >= 4,
        f"Expected boss formation scroll in recent_drops: {snap_post_boss['world']['recent_drops']}",
    )

    gold_before = int(eng.state["gold"])
    spirit_before = int(eng.state["flying_sword"]["spirit"])
    craft_before = sum(int(v) for v in eng.state["dongfu_life"]["craft_bag"].values())
    pills_before = sum(int(v) for v in eng.state["combat_pill_bag"].values())

    chest_id = boss_chest_from_extra["id"]
    snap_open, _, ex_open = eng.action({"action": "boss_chest_open", "chest_id": chest_id})
    opened = ex_open.get("chest_opened") or {}
    check_true(
        opened.get("already_opened") is False
        and opened.get("chest_id") == chest_id
        and int(opened.get("bonus_gold", 0)) > 0
        and int(opened.get("bonus_spirit", 0)) > 0
        and bool(opened.get("bonus_mat_name")),
        f"boss_chest_open payload invalid: {opened}",
    )
    check_true(
        snap_open["world"]["pending_boss_chests"] == [],
        f"Opened chest was not removed from pending_boss_chests: {snap_open['world']['pending_boss_chests']}",
    )
    check_true(
        int(eng.state["gold"]) >= gold_before + int(opened["bonus_gold"])
        and int(eng.state["flying_sword"]["spirit"]) >= spirit_before + int(opened["bonus_spirit"])
        and sum(int(v) for v in eng.state["dongfu_life"]["craft_bag"].values()) == craft_before + 1
        and sum(int(v) for v in eng.state["combat_pill_bag"].values()) == pills_before + 1,
        "boss_chest_open did not grant expected bonus gold/spirit/craft mat/combat pill",
    )

    # Re-opening same chest must return graceful already_opened=True without crashing
    _, _, ex_reopen = eng.action({"action": "boss_chest_open", "chest_id": chest_id})
    check_true(
        (ex_reopen.get("chest_opened") or {}).get("already_opened") is True,
        f"Re-opening chest should gracefully return already_opened=True, got {ex_reopen}",
    )

    # 4. Spirit Realm Boss victory also spawns pending_boss_chests + extra['boss_chest'], and omitted chest_id opens oldest
    snap_sr, _, ex_sr = eng.action({"action": "spirit_realm_challenge", "realm_id": "bamboo_realm"})
    sr_chest = ex_sr.get("boss_chest")
    check_true(
        isinstance(sr_chest, dict)
        and sr_chest.get("source") == "spirit_realm"
        and int(sr_chest.get("rarity_tier", 0)) >= 3
        and bool(sr_chest.get("scroll_name"))
        and len(snap_sr["world"]["pending_boss_chests"]) == 1,
        f"Spirit Realm victory missing boss_chest: extra={sr_chest}, pending={snap_sr['world']['pending_boss_chests']}",
    )
    snap_sr_open, _, ex_sr_open = eng.action({"action": "boss_chest_open"})
    check_true(
        (ex_sr_open.get("chest_opened") or {}).get("chest_id") == sr_chest["id"]
        and snap_sr_open["world"]["pending_boss_chests"] == [],
        f"boss_chest_open (default oldest) failed for Spirit Realm chest: {ex_sr_open}",
    )

    print(
        f"[PASS] sw46 ground drops, junk filter & boss chests: hide_junk_drops default/toggle/hydrate ok; "
        f"recent_drops ring buffer (cap=10, is_junk/is_rare/scroll) ok; "
        f"sword_tomb & spirit_realm chests spawn/open/idempotent ok"
    )


def test_sw50_sword_schools_and_skills(app_mod: types.ModuleType, tmp_dir: Path) -> None:
    eng = make_engine(app_mod, tmp_dir / "sw50_schools.json")
    snap0 = eng.snapshot()

    # 1. Default body_temper school & locked class_talent during 炼体期 (stages 0..3)
    sc0 = snap0["world"].get("sword_school") or {}
    ct0 = snap0["world"].get("class_talent") or {}
    check_true(
        sc0.get("id") == "body_temper"
        and sc0.get("school_name") == "凡胎淬剑"
        and sc0.get("vfx_style") == "ink_steel"
        and (sc0.get("skills") or {}).get("basic", {}).get("name") == "淬锋剑斩"
        and (sc0.get("skills") or {}).get("skill", {}).get("name") == "古胚震岳"
        and (sc0.get("skills") or {}).get("ult", {}).get("name") == "万剑归宗",
        f"Default body_temper sword_school invalid: {sc0}",
    )
    check_true(
        ct0.get("unlocked") is False
        and ct0.get("unlock_stage") == 4
        and ct0.get("unlock_realm") == "炼气境"
        and ct0.get("pending_choice") is False,
        f"Initial class_talent gating invalid: {ct0}",
    )

    # Selecting a school before stage 4 must be rejected with friendly 炼气境 message
    blocked_err = ""
    try:
        eng.action({"action": "select_class_spec", "spec_id": "war_dps"})
    except ValueError as exc:
        blocked_err = str(exc)
    check_true(
        "炼气境" in blocked_err,
        f"Expected 炼气境 gate error when selecting school at stage 0, got: {blocked_err!r}",
    )

    # 2. Ascending to stages 1, 2, 3 must NOT unlock class_talent or set pending_talent_choice
    def _force_ascend_one_stage(engine) -> dict:
        st = engine.state
        nxt_idx = int(st["realm_stage"]) + 1
        nxt = app_mod.REALMS[nxt_idx]
        st["sub_layer"] = 10
        st["level"] = int(st["realm_stage"]) * 10 + 10
        st["tomb_cleared"] = max(int(st.get("tomb_cleared", 0)), int(nxt.get("req_tomb", 0)))
        st["spirit_sense"] = max(int(st.get("spirit_sense", 0)), int(nxt.get("req_sense", 0)))
        st["dongfu_jindan_buff"] = True  # guaranteed 100% breakthrough for deterministic gating check
        while engine.snapshot()["world"]["self"]["power"] < int(nxt["req_power"]):
            st["flying_sword"]["forge_lv"] = int(st["flying_sword"].get("forge_lv", 0)) + 25
        for _ in range(5):
            snap_a, _, ex_a = engine.action({"action": "ascension_start", "use_body_elixir": True})
            trib = ex_a.get("tribulation") or {}
            if trib.get("success"):
                return {"snap": snap_a, "trib": trib}
        raise VerificationFailure(f"Failed deterministic ascend to stage {nxt_idx}")

    for expected_stage in (1, 2, 3):
        res_a = _force_ascend_one_stage(eng)
        trib_a = res_a["trib"]
        snap_a = res_a["snap"]
        check_true(
            int(eng.state["realm_stage"]) == expected_stage
            and trib_a.get("unlock_talent_choice") is False
            and eng.state.get("pending_talent_choice") is False
            and snap_a["world"]["class_talent"]["unlocked"] is False
            and snap_a["world"]["class_talent"]["pending_choice"] is False,
            f"Stage {expected_stage} ascension must NOT trigger school choice: trib={trib_a}, ct={snap_a['world']['class_talent']}",
        )

    # 3. Ascending to stage 4 (炼气境) MUST unlock class_talent & trigger pending_talent_choice
    res_4 = _force_ascend_one_stage(eng)
    trib_4 = res_4["trib"]
    snap_4 = res_4["snap"]
    check_true(
        int(eng.state["realm_stage"]) == 4
        and trib_4.get("unlock_talent_choice") is True
        and eng.state.get("pending_talent_choice") is True
        and snap_4["world"]["class_talent"]["unlocked"] is True
        and snap_4["world"]["class_talent"]["pending_choice"] is True,
        f"Stage 4 (炼气境) ascension must trigger school choice: trib={trib_4}, ct={snap_4['world']['class_talent']}",
    )
    check_true(
        any("剑道六流" in ev for ev in (eng.state.get("events") or [])[-3:]),
        f"Stage 4 ascension log missing 剑道六流 announcement: {(eng.state.get('events') or [])[-3:]}",
    )

    # 4. Select each of the 6 schools and verify distinct 3-skill kits + combat execution
    expected_specs = ("war_dps", "war_tank", "mage_dps", "mage_ctrl", "priest_dps", "priest_heal")
    seen_school_names: set[str] = set()
    seen_vfx: set[str] = set()
    seen_basics: set[str] = set()
    seen_skills: set[str] = set()
    seen_ults: set[str] = set()

    for sid in expected_specs:
        snap_s, issue_s, _ = eng.action({"action": "select_class_spec", "spec_id": sid})
        check_true(
            eng.state.get("class_spec") == sid
            and eng.state.get("pending_talent_choice") is False
            and "已择定剑道流派" in issue_s,
            f"select_class_spec({sid}) failed: issue={issue_s!r}",
        )
        sc = snap_s["world"]["sword_school"]
        sks = sc.get("skills") or {}
        ask = snap_s["world"]["spirit_bond"]["active_skill"]
        check_true(
            sc.get("id") == sid
            and bool(sc.get("school_name"))
            and bool(sc.get("school_tag"))
            and bool(sc.get("vfx_style"))
            and ask.get("school_id") == sid
            and ask.get("vfx_style") == sc["vfx_style"]
            and ask.get("name") == sks["skill"]["name"]
            and ask.get("tag") == sks["skill"]["tag"]
            and float(ask.get("cooldown_sec", 0)) == float(sks["skill"]["cd_sec"]),
            f"School/active_skill mismatch for {sid}: sc={sc}, ask={ask}",
        )
        seen_school_names.add(sc["school_name"])
        seen_vfx.add(sc["vfx_style"])
        seen_basics.add(sks["basic"]["name"])
        seen_skills.add(sks["skill"]["name"])
        seen_ults.add(sks["ult"]["name"])

        # Drop HP slightly to verify tank / healer recovery
        cur_max_hp = int(snap_s["world"]["self"]["max_hp"])
        eng.state["hp"] = max(1, cur_max_hp // 2)
        eng.state["sword_intent_charge"] = 0

        # Basic slash
        _, _, ex_sl = eng.action({"action": "slash"})
        sl_res = ex_sl.get("slash_result") or {}
        check_true(
            sl_res.get("school_id") == sid
            and sl_res.get("vfx_style") == sc["vfx_style"]
            and sl_res.get("basic_name") == sks["basic"]["name"]
            and int(sl_res.get("dmg", 0)) >= 1,
            f"slash result invalid for {sid}: {sl_res}",
        )
        if sid == "mage_dps":
            check_true(int(sl_res.get("intent_gain", 0)) == 8, f"mage_dps basic must grant +8 intent, got {sl_res}")
        if sid in ("war_tank", "priest_heal"):
            check_true(int(sl_res.get("heal_amt", 0)) > 0, f"{sid} basic must heal HP, got {sl_res}")

        # Q skill (spirit_assist_cast)
        eng.state["last_spirit_skill_ts"] = 0.0
        eng.state["hp"] = max(1, cur_max_hp // 2)
        intent_pre_q = int(eng.state.get("sword_intent_charge", 0))
        _, _, ex_q = eng.action({"action": "spirit_assist_cast"})
        q_res = ex_q.get("spirit_skill_result") or {}
        check_true(
            q_res.get("school_id") == sid
            and q_res.get("vfx_style") == sc["vfx_style"]
            and q_res.get("name") == sks["skill"]["name"]
            and q_res.get("tag") == sks["skill"]["tag"]
            and int(q_res.get("cleared", 0)) == int(sks["skill"]["cleared"])
            and float(q_res.get("freeze_sec", -1)) == float(sks["skill"]["freeze_sec"])
            and bool(q_res.get("effect_note"))
            and "form" in q_res and "dmg" in q_res and "is_boss" in q_res and "killed" in q_res,
            f"spirit_assist_cast result invalid for {sid}: {q_res}",
        )
        if sid == "mage_dps":
            check_true(
                int(eng.state.get("sword_intent_charge", 0)) >= min(100, intent_pre_q + 18),
                f"mage_dps Q skill must grant +18 intent, pre={intent_pre_q} post={eng.state.get('sword_intent_charge')}",
            )
        if float(sks["skill"].get("heal_pct", 0)) > 0:
            check_true(int(q_res.get("heal_amt", 0)) > 0, f"{sid} Q skill must heal HP: {q_res}")

        # E ult (sword_ult)
        eng.state["last_ult_ts"] = 0.0
        eng.state["hp"] = max(1, cur_max_hp // 2)
        _, _, ex_u = eng.action({"action": "sword_ult"})
        u_res = ex_u.get("ult_result") or {}
        check_true(
            u_res.get("school_id") == sid
            and u_res.get("vfx_style") == sc["vfx_style"]
            and u_res.get("ult_name") == sks["ult"]["name"]
            and u_res.get("tag") == sks["ult"]["tag"]
            and int(u_res.get("cleared", 0)) == int(sks["ult"]["cleared"])
            and float(u_res.get("freeze_sec", -1)) == float(sks["ult"]["freeze_sec"])
            and bool(u_res.get("effect_note"))
            and "dmg" in u_res and "is_boss" in u_res and "killed" in u_res,
            f"sword_ult result invalid for {sid}: {u_res}",
        )
        if sid == "mage_ctrl":
            check_true(u_res.get("guaranteed_crit") is True, f"mage_ctrl ult must guarantee crit: {u_res}")
        if float(sks["ult"].get("heal_pct", 0)) > 0:
            check_true(int(u_res.get("heal_amt", 0)) > 0, f"{sid} ult must heal HP: {u_res}")

    check_true(
        len(seen_school_names) == 6
        and len(seen_vfx) == 6
        and len(seen_basics) == 6
        and len(seen_skills) == 6
        and len(seen_ults) == 6,
        "All 6 schools must have distinct school_name, vfx_style, basic, skill, and ult names",
    )

    # 5. Ascending to stage 5 AFTER choosing a school must NOT re-trigger pending_talent_choice
    res_5 = _force_ascend_one_stage(eng)
    check_true(
        int(eng.state["realm_stage"]) == 5
        and res_5["trib"].get("unlock_talent_choice") is False
        and eng.state.get("pending_talent_choice") is False,
        f"Stage 5 ascension should not re-trigger pending_talent_choice: {res_5['trib']}",
    )

    # 6. Verify war_dps execute bonus & sw42 same-realm Boss per-hit caps still enforced
    eng_cap = make_engine(app_mod, tmp_dir / "sw50_cap.json")
    eng_cap.state["realm_stage"] = 4
    eng_cap.state["sub_layer"] = 10
    eng_cap.state["level"] = 50
    eng_cap.state["tomb_cleared"] = 2
    eng_cap.state["flying_sword"]["forge_lv"] = 80
    eng_cap.action({"action": "select_class_spec", "spec_id": "war_dps"})
    eng_cap.action({"action": "boss_challenge", "boss_id": "tomb_3"})  # tomb_3 is stage 4 (same realm!)
    bb_cap = eng_cap.state["boss_battle"]
    max_hp_b = int(bb_cap["max_hp"])
    # Put boss below 45% HP to trigger war_dps execute path
    bb_cap["hp"] = int(max_hp_b * 0.40)
    _, _, ex_bsl = eng_cap.action({"action": "slash"})
    check_true(
        int((ex_bsl.get("slash_result") or {}).get("dmg", 0)) <= max(1, int(max_hp_b * 0.026)),
        f"war_dps same-realm basic slash exceeded 2.6% boss cap: {ex_bsl}",
    )
    eng_cap.state["last_ult_ts"] = 0.0
    _, _, ex_bult = eng_cap.action({"action": "sword_ult"})
    bu_res = ex_bult.get("ult_result") or {}
    check_true(
        bu_res.get("execute_triggered") is True
        and int(bu_res.get("dmg", 0)) <= max(1, int(max_hp_b * 0.062)),
        f"war_dps execute ult failed or exceeded 6.2% boss cap: {bu_res}",
    )
    eng_cap.action({"action": "boss_retreat"})

    # 7. Verify zero '巡山' in server/app.py and _RUNE_DMG_RE intact
    app_src = SERVER_APP.read_text(encoding="utf-8")
    check_true("巡山" not in app_src, "server/app.py still contains '巡山' instead of '御敌'")
    check_true(hasattr(app_mod, "_RUNE_DMG_RE"), "server/app.py missing _RUNE_DMG_RE")

    print(
        "[PASS] sw50 Sword Dao Schools & 3-Skill Combat: stage 4 炼气境 unlock gating ok; "
        "6 schools + body_temper distinct 3-skill kits ok; slash/Q/E mechanics & sw42 boss caps ok"
    )


def test_sw51_gear_tiers_sets_charter_and_unlocks(app_mod: types.ModuleType, tmp_dir: Path) -> None:
    # 1. Verify 7 GEAR_TIERS, 7 EQUIP_SETS, 4 CULTIVATION_CHAPTERS & AREAS tagging
    check_true(len(app_mod.GEAR_TIERS) == 7, f"Expected 7 GEAR_TIERS, got {len(app_mod.GEAR_TIERS)}")
    check_true(len(app_mod.EQUIP_SETS) == 7, f"Expected 7 EQUIP_SETS, got {len(app_mod.EQUIP_SETS)}")
    check_true(len(app_mod.CULTIVATION_CHAPTERS) == 4, f"Expected 4 CULTIVATION_CHAPTERS, got {len(app_mod.CULTIVATION_CHAPTERS)}")
    for aid, area in app_mod.AREAS.items():
        gt_num = area.get("gear_tier")
        sid = area.get("set_id")
        check_true(
            isinstance(gt_num, int) and gt_num in app_mod.GEAR_TIERS
            and sid in app_mod.EQUIP_SETS
            and bool(area.get("set_name"))
            and bool(area.get("biome_id")),
            f"AREAS[{aid!r}] missing valid gear_tier/set_id/set_name/biome_id: {area}",
        )

    # 2. Strict quality clamping across all 7 tiers (Stage 0 幽篁竹海 NEVER drops 珍/宝/仙/神品!)
    eng = make_engine(app_mod, tmp_dir / "sw51_gear.json")
    eng.state["realm_stage"] = 0
    eng.state["level"] = 5
    eng.state["area"] = "0:多钩猫"  # 幽篁竹海
    for _ in range(150):
        it = eng._make_loot_item(elite=True)
        check_true(
            it["gear_tier"] == 1
            and it["gear_tier_code"] == "一阶"
            and it["gear_era_name"] == "凡铁锻体装"
            and it["set_id"] == "bamboo_body"
            and it["set_name"] == "青竹锻体套"
            and it["set_seal"] == "竹"
            and 0 <= int(it["aff_tier"]) <= 1
            and it["tier"] in ("凡品", "良品"),
            f"Stage 0 幽篁竹海 dropped out-of-cap or wrong-tier gear: {it}",
        )

    # Test all 7 tiers quality bounds & monotonic power_mult scaling at fixed level=50
    eng.state["level"] = 50
    tier_avg_scores: list[float] = []
    tier_area_probe = {
        1: "0:多钩猫",
        2: "2:古冢剑骨",
        3: "4:赤炎古魔",
        4: "5:太虚石魔",
        5: "6:鸿蒙妖龙",
        6: "7:九霄雷灵",
        7: "8:太虚神傀",
    }
    for gt_num in range(1, 8):
        gt = app_mod.GEAR_TIERS[gt_num]
        eng.state["realm_stage"] = int(gt["min_stage"])
        eng.state["area"] = tier_area_probe[gt_num]
        scores = []
        for _ in range(40):
            it = eng._make_loot_item(elite=True)
            check_true(
                it["gear_tier"] == gt_num
                and it["gear_tier_code"] == gt["code"]
                and it["gear_era_name"] == gt["era_name"]
                and it["set_id"] == gt["set_id"]
                and int(gt["min_q"]) <= int(it["aff_tier"]) <= int(gt["max_q"]),
                f"Tier {gt_num} drop violated era bounds {gt}: {it}",
            )
            scores.append(int(it["score"]))
        tier_avg_scores.append(sum(scores) / len(scores))

    for i in range(6):
        check_true(
            tier_avg_scores[i + 1] > tier_avg_scores[i] * 1.25,
            f"Tier {i+2} avg score ({tier_avg_scores[i+1]:.1f}) not clearly superior to Tier {i+1} ({tier_avg_scores[i]:.1f})",
        )

    # 3. Slot role weighting check (主攻 vs 主防 vs 灵效)
    eng.state["realm_stage"] = 4
    eng.state["level"] = 50
    eng.state["area"] = "4:赤炎古魔"
    role_atk: dict[str, list[int]] = {"主攻": [], "主防": [], "灵效": []}
    role_hp: dict[str, list[int]] = {"主攻": [], "主防": [], "灵效": []}
    for _ in range(240):
        it = eng._make_loot_item(elite=False)
        slot = it["slot"]
        expected_role = "主攻" if slot in ("武器", "玉戒") else ("主防" if slot in ("道袍", "护腕", "腰带") else "灵效")
        check_true(it["slot_role"] == expected_role, f"Slot {slot} expected role {expected_role}, got {it['slot_role']}")
        role_atk[expected_role].append(int(it["atk"]))
        role_hp[expected_role].append(int(it["hp"]))
    avg_atk_off = sum(role_atk["主攻"]) / max(1, len(role_atk["主攻"]))
    avg_atk_def = sum(role_atk["主防"]) / max(1, len(role_atk["主防"]))
    avg_hp_off = sum(role_hp["主攻"]) / max(1, len(role_hp["主攻"]))
    avg_hp_def = sum(role_hp["主防"]) / max(1, len(role_hp["主防"]))
    check_true(avg_atk_off > avg_atk_def * 1.6, f"主攻 ATK ({avg_atk_off:.1f}) should greatly exceed 主防 ATK ({avg_atk_def:.1f})")
    check_true(avg_hp_def > avg_hp_off * 1.7, f"主防 HP ({avg_hp_def:.1f}) should greatly exceed 主攻 HP ({avg_hp_off:.1f})")

    # 4. All 7 Regional EQUIP_SETS 2pc & 4pc stat + combat effects
    def _equip_set_pieces(engine, set_id: str, count: int) -> None:
        es = app_mod.EQUIP_SETS[set_id]
        gt = app_mod.GEAR_TIERS[int(es["gear_tier"])]
        engine.state["worn"] = {}
        for idx in range(count):
            slot = EXPECTED_8_SLOTS[idx]
            engine.state["worn"][slot] = app_mod._ensure_item_affixes({
                "id": f"set_{set_id}_{idx}",
                "name": f"{es['name']}{slot}",
                "slot": slot,
                "gear_tier": int(gt["tier"]),
                "set_id": set_id,
                "aff_tier": int(gt["min_q"]),
                "atk": 100,
                "hp": 400,
                "score": 640,
            })

    eng_s = make_engine(app_mod, tmp_dir / "sw51_sets.json")
    eng_s.state["realm_stage"] = 5
    eng_s.state["level"] = 55
    eng_s.state["worn"] = {}
    base_stats = eng_s._stats()

    # bamboo_body: 2pc hp+15%, 4pc lifesteal+3% + basic slash heals
    _equip_set_pieces(eng_s, "bamboo_body", 2)
    b2 = eng_s._active_set_bonuses()
    check_true(b2["totals"]["hp_pct"] == 15 and b2["totals"]["lifesteal_pct"] == 0, f"bamboo_body 2pc mismatch: {b2}")
    hp_b2 = eng_s._stats()["max_hp"]
    _equip_set_pieces(eng_s, "bamboo_body", 4)
    b4 = eng_s._active_set_bonuses()
    check_true(b4["totals"]["lifesteal_pct"] == 3, f"bamboo_body 4pc mismatch: {b4}")
    eng_s.state["hp"] = max(1, hp_b2 // 2)
    _, _, ex_bb = eng_s.action({"action": "slash"})
    check_true(int((ex_bb.get("slash_result") or {}).get("heal_amt", 0)) > 0, f"bamboo_body 4pc did not heal on slash: {ex_bb}")

    # creek_edge: 2pc crit+8%, 4pc skill_cd_red -1.5s
    _equip_set_pieces(eng_s, "creek_edge", 4)
    ce_snap = eng_s.snapshot()
    base_sk_cd = float(eng_s._active_school()["skills"]["skill"]["cd_sec"])
    ce_cd = float(ce_snap["world"]["spirit_bond"]["active_skill"]["cooldown_sec"])
    check_true(
        abs(ce_cd - (base_sk_cd - 1.5)) < 1e-6
        and ce_snap["world"]["equip_sets"]["totals"]["crit_pct"] == 8
        and ce_snap["world"]["equip_sets"]["totals"]["skill_cd_red"] == 1.5,
        f"creek_edge 4pc CD reduction mismatch: base={base_sk_cd}, actual={ce_cd}, totals={ce_snap['world']['equip_sets']['totals']}",
    )
    # Confirm spirit_assist_cast allows recasting after (base_cd - 1.5)s
    eng_s.state["last_spirit_skill_ts"] = time.time() - (base_sk_cd - 1.4)
    eng_s.action({"action": "spirit_assist_cast"})

    # tomb_intent: 2pc intent_gain +25% (6 -> 8), 4pc basic_dmg +30%
    _equip_set_pieces(eng_s, "tomb_intent", 4)
    eng_s.state["sword_intent_charge"] = 0
    _, _, ex_ti = eng_s.action({"action": "slash"})
    check_true(
        int((ex_ti.get("slash_result") or {}).get("intent_gain", 0)) >= 8
        and eng_s._active_set_bonuses()["totals"]["basic_dmg_pct"] == 30,
        f"tomb_intent 4pc mismatch: {ex_ti}",
    )

    # void_array: 2pc skill_dmg +25%, 4pc atk +10% & skill_shield +12%
    _equip_set_pieces(eng_s, "void_array", 4)
    eng_s.state["last_spirit_skill_ts"] = 0.0
    eng_s.state["shield"] = 0
    _, _, ex_va = eng_s.action({"action": "spirit_assist_cast"})
    q_va = ex_va.get("spirit_skill_result") or {}
    check_true(
        float(q_va.get("shield_pct", 0)) >= 12.0
        and int(eng_s.state.get("shield", 0)) > 0
        and eng_s._active_set_bonuses()["totals"]["atk_pct"] == 10,
        f"void_array 4pc mismatch: q={q_va}, shield={eng_s.state.get('shield')}",
    )

    # crimson_burn: 2pc crit_dmg +35%, 4pc ult_dmg +35% + 破甲 note
    _equip_set_pieces(eng_s, "crimson_burn", 4)
    cb_stats = eng_s._stats()
    check_true(cb_stats["crit_dmg"] >= base_stats["crit_dmg"] + 35.0, f"crimson_burn 2pc crit_dmg missing: {cb_stats['crit_dmg']} vs {base_stats['crit_dmg']}")
    eng_s.state["last_ult_ts"] = 0.0
    _, _, ex_cb = eng_s.action({"action": "sword_ult"})
    check_true(
        "赤霄焚天" in str((ex_cb.get("ult_result") or {}).get("effect_note", "")),
        f"crimson_burn 4pc ult note missing: {ex_cb.get('ult_result')}",
    )

    # frost_sovereign: 2pc hp+20% & dr+10%, 4pc boss_dmg+25%
    _equip_set_pieces(eng_s, "frost_sovereign", 4)
    fs_stats = eng_s._stats()
    check_true(
        fs_stats["set_dr_pct"] == 10.0 and fs_stats["team_dr_pct"] >= 10
        and eng_s._active_set_bonuses()["totals"]["boss_dmg_pct"] == 25,
        f"frost_sovereign 4pc mismatch: stats={fs_stats}",
    )

    # lotus_dao: 2pc atk+20%/hp+20%, 4pc sword_ult resets last_spirit_skill_ts == 0 & heals 20%
    _equip_set_pieces(eng_s, "lotus_dao", 4)
    ld_stats = eng_s._stats()
    eng_s.state["last_spirit_skill_ts"] = time.time()  # Q currently on cooldown
    eng_s.state["last_ult_ts"] = 0.0
    eng_s.state["hp"] = max(1, ld_stats["max_hp"] // 2)
    _, _, ex_ld = eng_s.action({"action": "sword_ult"})
    u_ld = ex_ld.get("ult_result") or {}
    check_true(
        u_ld.get("reset_skill") is True
        and float(eng_s.state.get("last_spirit_skill_ts", 1.0)) == 0.0
        and int(u_ld.get("heal_amt", 0)) >= int(ld_stats["max_hp"] * 0.19),
        f"lotus_dao 4pc ult reset/heal failed: u={u_ld}, last_q_ts={eng_s.state.get('last_spirit_skill_ts')}",
    )
    # Q skill must be immediately castable right after sword_ult!
    eng_s.action({"action": "spirit_assist_cast"})

    # 5. chapter_charter across stages 0, 1, 4, 5, 8, 9 (never blank!)
    eng_c = make_engine(app_mod, tmp_dir / "sw51_charter.json")
    expected_charter = {
        0: (1, "bamboo", "一阶", "青竹锻体套", 1),
        1: (1, "bamboo", "一阶", "青竹锻体套", 2),
        4: (2, "tomb", "三阶", "古冢剑意套", 5),
        5: (2, "pillars", "四阶", "太虚镇灵套", 9),
        8: (4, "lotus", "七阶", "青莲大道套", 9),
        9: (4, "lotus", "七阶", "青莲大道套", 9),
    }
    for stg, (exp_ch, exp_bio, exp_code, exp_set, exp_next_u) in expected_charter.items():
        eng_c.state["realm_stage"] = stg
        eng_c.state["sub_layer"] = 5
        snap_c = eng_c.snapshot()
        cc = snap_c["world"].get("chapter_charter") or {}
        check_true(
            cc.get("chapter_no") == exp_ch
            and cc.get("realm_stage") == stg
            and cc.get("recommended_biome_id") == exp_bio
            and cc.get("recommended_gear_code") == exp_code
            and cc.get("recommended_set_name") == exp_set
            and 0 <= int(cc.get("recommended_set_count", -1)) <= 4
            and (cc.get("next_unlock") or {}).get("stage") == exp_next_u
            and isinstance(cc.get("goals"), list) and len(cc["goals"]) == 3,
            f"chapter_charter invalid at stage {stg}: {cc}",
        )
        for g in cc["goals"]:
            check_true(
                bool(g.get("title")) and bool(g.get("cta_label")) and bool(g.get("action"))
                and isinstance(g.get("current"), int) and isinstance(g.get("target"), int) and g["target"] >= 1
                and isinstance(g.get("done"), bool),
                f"chapter_charter goal malformed at stage {stg}: {g}",
            )

    # 6. Full data/save.json compatibility for sw51 fields
    save_copy = tmp_dir / "sw51_save_compat.json"
    shutil.copy2(DATA_SAVE, save_copy)
    eng_leg = make_engine(app_mod, save_copy)
    snap_leg = eng_leg.snapshot()
    w_leg = snap_leg["world"]
    check_true(
        isinstance(w_leg.get("equip_sets"), dict)
        and isinstance(w_leg.get("gear_tiers_catalog"), list) and len(w_leg["gear_tiers_catalog"]) == 7
        and isinstance(w_leg.get("equip_sets_catalog"), list) and len(w_leg["equip_sets_catalog"]) == 7
        and isinstance(w_leg.get("chapter_charter"), dict) and len(w_leg["chapter_charter"]["goals"]) == 3
        and w_leg["unlocks"]["all_unlocked"] is True,
        f"data/save.json missing sw51 snapshot fields: keys={sorted(w_leg.keys())}",
    )
    for slot_k, item in w_leg["equipment"].items():
        check_true(
            int(item.get("gear_tier", 0)) in app_mod.GEAR_TIERS
            and item.get("set_id") in app_mod.EQUIP_SETS
            and item.get("slot_role") in ("主攻", "主防", "灵效"),
            f"data/save.json worn[{slot_k}] missing sw51 hydrated fields: {item}",
        )

    print(
        "[PASS] sw51 7-tier gear eras, slot roles, 7 regional 2pc/4pc sets, "
        "4-chapter charter, stage 0->5 unlocks & save.json compatibility"
    )


def test_sw53_tribulation_trial_backend(app_mod: types.ModuleType, tmp_dir: Path) -> None:
    eng = make_engine(app_mod, tmp_dir / "sw53_trib_trial.json")
    st = eng.state

    def prepare_terrace(stage: int, attempts: int) -> None:
        spec = app_mod.REALMS[stage + 1]
        st["exp"] = app_mod._XX_CAT.get_layer_exp(stage, app_mod._BC.realm_layers(stage))
        st["spirit_sense"] = spec.get("req_sense", 0)
        st["tomb_cleared"] = spec["req_tomb"]
        pill = app_mod._XX_CAT.REALM_BREAK_TABLE[stage]["trib_pill"]
        app_mod._XX_ENG.add_item(app_mod._XX_ENG.ensure_xx_state(st), stage, pill, qty=attempts)

    nxt = app_mod.REALMS[1]
    st["realm_stage"] = 0
    st["sub_layer"] = 10
    st["level"] = 10
    prepare_terrace(0, 2)
    st["trib_pity"] = 0
    while eng.snapshot()["world"]["self"]["power"] < int(nxt["req_power"]) * 2:
        st["flying_sword"]["forge_lv"] = int(st["flying_sword"].get("forge_lv", 0)) + 15

    # 1. trial_played=True, trial_survived=False MUST force failure +10% pity & log
    _, _, ex_fail = eng.action({
        "action": "ascension_start",
        "trial_played": True,
        "trial_survived": False,
        "trial_score": 24,
        "trial_grade": "F",
    })
    trib_fail = ex_fail.get("tribulation") or {}
    check_true(
        trib_fail.get("success") is False
        and int(st["realm_stage"]) == 0
        and int(st["trib_pity"]) == 10
        and trib_fail.get("pity_bonus") == 10
        and trib_fail.get("trial_grade") == "F"
        and trib_fail.get("trial_bonus_rate") == 0
        and trib_fail.get("trial_bonus_spirit") == 0
        and trib_fail.get("trial_bonus_lingfu") == 0
        and any("升仙台渡劫真元溃散" in ev and "+10%" in ev for ev in (st.get("events") or [])[-2:]),
        f"sw53 trial_survived=False mismatch: trib={trib_fail}, pity={st['trib_pity']}, events={(st.get('events') or [])[-2:]}",
    )

    # 2. trial_played=True, trial_survived=True, trial_grade='S' MUST grant +25% rate, +25% spirit & +10 lingfu
    base_rate_before = int(eng.snapshot()["world"]["ascension"]["base_rate"])
    spirit_before = int(st["flying_sword"]["spirit"])
    lingfu_before = int(st["lingfu"])
    # Ensure high enough rate so base_rate + 25% == 100% deterministic pass
    st["trib_pity"] = max(int(st["trib_pity"]), 20)
    base_rate_ready = int(eng.snapshot()["world"]["ascension"]["base_rate"])
    _, _, ex_s = eng.action({
        "action": "ascension_start",
        "trial_played": True,
        "trial_survived": True,
        "trial_score": 94,
        "trial_grade": "S",
    })
    trib_s = ex_s.get("tribulation") or {}
    expected_bonus_spirit = max(1, int(round(int(nxt["reward_spirit"]) * 0.25)))
    check_true(
        trib_s.get("success") is True
        and int(st["realm_stage"]) == 1
        and trib_s.get("trial_grade") == "S"
        and int(trib_s.get("trial_score", 0)) == 94
        and int(trib_s.get("trial_bonus_rate", 0)) == 25
        and int(trib_s.get("rate", 0)) == min(100, base_rate_ready + 25)
        and int(trib_s.get("trial_bonus_spirit", 0)) == expected_bonus_spirit
        and int(trib_s.get("trial_bonus_lingfu", 0)) == 10
        and int(st["flying_sword"]["spirit"]) == spirit_before + int(nxt["reward_spirit"]) + expected_bonus_spirit
        and int(st["lingfu"]) == lingfu_before + int(nxt["reward_lingfu"]) + 10,
        f"sw53 Grade S bonus mismatch: base={base_rate_before}/{base_rate_ready}, trib={trib_s}",
    )

    # 3. Grade A bonus check (+16% rate, +15% spirit, +5 lingfu)
    nxt2 = app_mod.REALMS[2]
    st["sub_layer"] = 10
    st["level"] = 20
    st["trib_pity"] = 30
    prepare_terrace(1, 1)
    while eng.snapshot()["world"]["self"]["power"] < int(nxt2["req_power"]) * 2:
        st["flying_sword"]["forge_lv"] = int(st["flying_sword"].get("forge_lv", 0)) + 15
    spirit_pre_a = int(st["flying_sword"]["spirit"])
    lingfu_pre_a = int(st["lingfu"])
    _, _, ex_a = eng.action({
        "action": "ascension_start",
        "trial_played": True,
        "trial_survived": True,
        "trial_score": 78,
        "trial_grade": "A",
    })
    trib_a = ex_a.get("tribulation") or {}
    exp_a_sp = max(1, int(round(int(nxt2["reward_spirit"]) * 0.15)))
    check_true(
        trib_a.get("success") is True
        and trib_a.get("trial_grade") == "A"
        and int(trib_a.get("trial_bonus_rate", 0)) == 16
        and int(trib_a.get("trial_bonus_spirit", 0)) == exp_a_sp
        and int(trib_a.get("trial_bonus_lingfu", 0)) == 5
        and int(st["flying_sword"]["spirit"]) == spirit_pre_a + int(nxt2["reward_spirit"]) + exp_a_sp
        and int(st["lingfu"]) == lingfu_pre_a + int(nxt2["reward_lingfu"]) + 5,
        f"sw53 Grade A bonus mismatch: trib={trib_a}",
    )

    print(
        "[PASS] sw53 ascension_start interactive trial backend: trial_survived=False forces fail +10% pity; "
        "Grade S (+25% rate/+25% spirit/+10 lingfu) & Grade A (+16% rate/+15% spirit/+5 lingfu) bonuses verified"
    )


def main() -> int:
    try:
        check_app_stdlib()
        check_assets()
        check_forbidden_strings()
        check_css_fonts()
        check_balance_report()

        with tempfile.TemporaryDirectory(prefix="swordidle_balance_") as td:
            tmp_dir = Path(td)
            app_mod = load_app_module(tmp_dir)
            test_existing_save_compatibility(app_mod, tmp_dir)
            test_loot_8_slots(app_mod, tmp_dir)
            test_zone_area_gating(app_mod, tmp_dir)
            test_idle_combat_time_scaling(app_mod, tmp_dir)
            test_bag_endless_adventure(app_mod, tmp_dir)
            test_dongfu_system(app_mod, tmp_dir)
            test_multi_affix_and_junk_vault(app_mod, tmp_dir)
            test_peers_and_guide(app_mod, tmp_dir)
            test_custom_sword_shaping(app_mod, tmp_dir)
            test_sw41_five_pillars(app_mod, tmp_dir)
            test_sw42_boss_pacing_and_mob_realms(app_mod, tmp_dir)
            test_sw46_ground_drops_and_boss_chest(app_mod, tmp_dir)
            test_sw50_sword_schools_and_skills(app_mod, tmp_dir)
            test_sw51_gear_tiers_sets_charter_and_unlocks(app_mod, tmp_dir)
            test_sw53_tribulation_trial_backend(app_mod, tmp_dir)
            test_full_progression_0_to_9(app_mod, tmp_dir)
    except VerificationFailure as exc:
        print(f"[FAIL] {exc}", file=sys.stderr)
        return 1

    print("\nALL BALANCE & INTEGRITY CHECKS PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
