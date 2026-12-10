#!/usr/bin/env python3
"""Comprehensive verification suite for SwordIdle v2 (sw60) slow-burn & Natal Flying Sword overhaul."""
from __future__ import annotations

import ast
import shutil
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from server import app as sa  # noqa: E402
from server import balance_config as bc  # noqa: E402


def check(cond: bool, msg: str) -> None:
    if not cond:
        raise AssertionError(msg)


def test_stdlib_only() -> None:
    stdlib = set(sys.stdlib_module_names) | {"__future__", "builtins"}
    for path in (ROOT / "server" / "app.py", ROOT / "server" / "balance_config.py"):
        tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                for a in node.names:
                    check(a.name.split(".")[0] in stdlib, f"{path.name}: non-stdlib import {a.name}")
            elif isinstance(node, ast.ImportFrom) and node.level == 0 and node.module:
                check(node.module.split(".")[0] in stdlib, f"{path.name}: non-stdlib from {node.module}")
    print("[PASS] stdlib-only check on server/app.py & server/balance_config.py")


def test_realms_and_anchors() -> None:
    expected = [
        ("炼体境", 9), ("炼气境", 9), ("筑基境", 9), ("金丹境", 12), ("元婴境", 15),
        ("化神境", 18), ("炼虚境", 18), ("合体境", 18), ("大乘境", 18), ("渡劫境", 9),
    ]
    check(len(bc.REALMS) == 10, f"Expected 10 realms, got {len(bc.REALMS)}")
    for i, (nm, ly) in enumerate(expected):
        r = bc.REALMS[i]
        check(r["name"] == nm and r["layers"] == ly, f"Realm {i} mismatch: {r['name']}({r['layers']}) != {nm}({ly})")
    # Boss & Spirit Realm reward alignment (no 6.8% inversion!)
    for b in bc.SWORD_TOMB_BOSSES:
        s = b["realm_stage"]
        mob = [a for a in bc.AREAS.values() if a["req_stage"] == s][-1]
        ratio = b["rewards"]["exp"] / max(1, mob["exp"])
        check(ratio >= 80.0, f"{b['id']} exp ratio too low: {ratio:.1f}x")
    for sr in bc.SPIRIT_REALMS:
        s = sr["boss_realm_stage"]
        mob = [a for a in bc.AREAS.values() if a["req_stage"] == s][-1]
        ratio = sr["rewards"]["exp"] / max(1, mob["exp"])
        check(ratio >= 80.0, f"{sr['id']} exp ratio too low: {ratio:.1f}x")
    # 24h offline reward scales cleanly across all 10 stages
    for s in range(10):
        off = bc.calc_offline_rewards_base(s, 24 * 3600)
        exp_target = bc.STAGE_ANCHORS[s]["exp_per_hr"] * 24 * bc.OFFLINE_EFFICIENCY
        check(abs(off["exp"] - exp_target) <= max(5, exp_target * 0.02), f"Stage {s} 24h offline mismatch")
    print("[PASS] 10-realm structure, boss/spirit-realm reward anchors, and 24h offline scaling")


def test_combat_hp_pills_rest_and_meditation() -> None:
    with tempfile.TemporaryDirectory() as td:
        eng = sa.SwordWorldEngine(account_id="c1", save_path=Path(td) / "c1.json", fresh=True)
        w = eng.snapshot()["world"]
        check(w["ascension"]["realm_name"] == "炼体境·一层", f"Bad start realm: {w['ascension']['realm_name']}")
        check(w["self"]["max_hp"] < 200 and w["self"]["dc_max"] < 30, "Starter stats should be compact xxidle scale")
        check(w["analytics"]["risk_label"] == "安稳无损", f"Starter zone should be safe, got {w['analytics']['risk_label']}")

        # 1) Auto HP pill triggers when HP drops below threshold
        max_hp = w["self"]["max_hp"]
        eng.state["hp"] = int(max_hp * 0.35)
        before_hp_pills = eng.state["combat_pill_bag"]["hp_small"]
        snap2, _, _ = eng.action({"action": "slash"})
        check(eng.state["combat_pill_bag"]["hp_small"] == before_hp_pills - 1, "Auto HP pill did not consume")
        check(snap2["world"]["self"]["hp"] > int(max_hp * 0.35), "Auto HP pill did not restore real HP")

        # 2) Depleting HP pills & hitting low HP enters safe resting & recovers HP + calm meditation EXP
        eng.state["combat_pill_bag"]["hp_small"] = 0
        eng.state["combat_pill_bag"]["hp_mid"] = 0
        eng.state["hp"] = max(1, int(max_hp * 0.14))
        eng.state["hunting"] = True
        eng.action({"action": "slash"})
        check(eng.state["resting"] is True, "Should enter safe resting when HP <= 16% and out of pills")
        exp_before_rest = eng.state["exp"]
        eng.state["last_tick"] = time.time() - 20.0
        eng.tick()
        check(eng.state["hp"] >= int(max_hp * 0.85) and eng.state["resting"] is False, "Should recover HP to >=85% and exit resting")
        check(eng.state["exp"] > exp_before_rest, "Calm resting/meditation should earn steady EXP")

        # 3) Manual break_pill (with daily 10 quota) & jindan tribulation shield
        exp_pre = eng.state["exp"]
        eng.action({"action": "pill_consume", "pill_id": "break_pill"})
        check(eng.state["exp"] != exp_pre or eng.state["sub_layer"] > 1, "break_pill should grant cultivation EXP")
        eng.state["combat_pill_bag"]["jindan"] = 1
        eng.action({"action": "pill_consume", "pill_id": "jindan"})
        check(eng.state["dongfu_jindan_buff"] is True, "jindan pill should activate 100% tribulation shield")
    print("[PASS] Real combat HP/DEF mitigation, auto-potion, safe rest/meditation, break_pill & jindan")


def test_flying_sword_arts_and_anti_exploit() -> None:
    with tempfile.TemporaryDirectory() as td:
        eng = sa.SwordWorldEngine(account_id="s1", save_path=Path(td) / "s1.json", fresh=True)
        eng.state["gold"] = 5000
        # Forging grows Sword Art Mastery
        for _ in range(4):
            eng.action({"action": "sword_forge", "forge_grade": "perfect"})
        art = eng.snapshot()["world"]["flying_sword"]["sword_art"]
        check(art["level"] >= 2, f"Expected sword_art_lv >= 2 after 4 perfect forges, got {art}")

        # Commune 30s cooldown guard
        eng.action({"action": "sword_commune"})
        threw = False
        try:
            eng.action({"action": "sword_commune"})
        except ValueError:
            threw = True
        check(threw, "sword_commune must enforce 30s cooldown")

        # Temper hit costs gold & enforces stage cap
        g_before = eng.state["gold"]
        eng.action({"action": "sword_customize", "temper_hit": True})
        check(eng.state["gold"] < g_before, "temper_hit must consume gold")
        eng.state["flying_sword"]["custom_sword"]["temper_hits"] = bc.max_temper_hits_for_stage(0)
        threw_cap = False
        try:
            eng.action({"action": "sword_customize", "temper_hit": True})
        except ValueError:
            threw_cap = True
        check(threw_cap, "temper_hit must enforce per-stage cap")

        # Stage 0 sub-layer area gating
        threw_gate = False
        try:
            eng.action({"action": "zone_area", "area": "0:毒蜘蛛"})
        except ValueError:
            threw_gate = True
        check(threw_gate, "0:毒蜘蛛 must require 炼体八层")
        eng.state["sub_layer"] = 8
        eng.action({"action": "zone_area", "area": "0:毒蜘蛛"})
        check(eng.state["area"] == "0:毒蜘蛛", "0:毒蜘蛛 should unlock at 炼体八层")

        # Ascension S0 -> S1 unlocks 6 Flying Sword Daos immediately!
        eng.state["sub_layer"] = 9
        eng.state["dongfu_jindan_buff"] = True
        snap_s1, _, _ = eng.action({"action": "ascension_start", "use_body_elixir": True})
        w1 = snap_s1["world"]
        check(w1["ascension"]["stage"] == 1 and w1["ascension"]["major_name"] == "炼气境", "Should ascend to 炼气境")
        check(w1["class_talent"]["unlocked"] is True and w1["class_talent"]["pending_choice"] is True, "炼气境 must unlock Flying Sword Dao choice")

        # Ascension S1 -> S2 unlocks Sword Incarnation (人剑合一)!
        eng.state["sub_layer"] = 9
        eng.state["tomb_cleared"] = 1
        eng.state["spirit_sense"] = 120
        eng.state["flying_sword"]["forge_lv"] = 12
        eng.state["dongfu_jindan_buff"] = True
        snap_s2, _, _ = eng.action({"action": "ascension_start", "use_body_elixir": True})
        w2 = snap_s2["world"]
        check(w2["ascension"]["stage"] == 2 and w2["ascension"]["major_name"] == "筑基境", "Should ascend to 筑基境")
        check(w2["combat_form"]["incarnate_unlocked"] is True, "筑基境 must unlock Sword Incarnation")
    print("[PASS] Natal Flying Sword Arts, anti-exploit guards, sub-layer gating, S0->S1->S2 milestones")


def test_unified_dongfu_party_and_legacy_migration() -> None:
    with tempfile.TemporaryDirectory() as td:
        eng = sa.SwordWorldEngine(account_id="u1", save_path=Path(td) / "u1.json", fresh=True)
        # 1) Unified Dongfu: souls assigned to 'herbs' genuinely accelerate dongfu_life herbs_queue
        eng.action({"action": "life_queue_set", "skill": "herbs", "target_id": "lingcao", "running": True})
        souls = eng.state["dongfu"]["souls"]
        for s in souls:
            eng.action({"action": "dongfu_assign_soul", "soul_id": s["id"], "role": "herbs"})
        before_herbs = eng.state["dongfu_life"]["herb_bag"]["lingcao"]
        # 45s cycle with 2 souls (+30% speed = 1.3x) -> 100s elapsed gives 130s eff -> 2 cycles (+4 herbs)
        eng._tick_life_queues(elapsed_sec=100.0)
        after_herbs = eng.state["dongfu_life"]["herb_bag"]["lingcao"]
        check(after_herbs - before_herbs >= 4, f"Expected soul-accelerated herbs >= 4, got {after_herbs - before_herbs}")

        # 2) Unified Party: recruiting ALLY_ROSTER companions populates peers & activates squad formation!
        eng.state["realm_stage"] = 2
        eng.action({"action": "party_recruit", "ally_id": "ally_tank"})
        eng.action({"action": "party_recruit", "ally_id": "ally_pheal"})
        eng.state["formation_scrolls"]["liangyi"] = 1
        eng.action({"action": "formation_learn", "formation_id": "liangyi"})
        eng.action({"action": "squad_set_mode", "mode": "squad"})
        eng.action({"action": "squad_set_formation", "formation_id": "liangyi"})
        w = eng.snapshot()["world"]
        peer_ids = {p["id"] for p in w["peers"]}
        check("ally_tank" in peer_ids and "ally_pheal" in peer_ids, f"Recruited allies missing from peers: {peer_ids}")
        check(w["squad_formation"]["activated"] is True, "Formation should activate with recruited allies")

        # 3) Legacy data/save.json clean migration on temp copy
        legacy_src = ROOT / "data" / "save.json"
        if legacy_src.exists():
            legacy_dst = Path(td) / "legacy.json"
            shutil.copy(legacy_src, legacy_dst)
            eng_leg = sa.SwordWorldEngine(account_id="leg", save_path=legacy_dst, fresh=False)
            wl = eng_leg.snapshot()["world"]
            check(wl["balance_version"] == bc.BALANCE_VERSION, "Legacy save did not migrate to sw60")
            check(wl["growth"]["gold"] < 100_000, f"Legacy gold should rescale cleanly, got {wl['growth']['gold']}")
    print("[PASS] Unified Dongfu soul acceleration, unified Party/Formation, and legacy save migration")


def main() -> None:
    test_stdlib_only()
    test_realms_and_anchors()
    test_combat_hp_pills_rest_and_meditation()
    test_flying_sword_arts_and_anti_exploit()
    test_unified_dongfu_party_and_legacy_migration()
    print("\nALL SW60 OVERHAUL VERIFICATION CHECKS PASSED!")


if __name__ == "__main__":
    main()
