#!/usr/bin/env python3
"""Comprehensive verification suite for SwordIdle x xxidle.com deep replication (sw62)."""
from __future__ import annotations

import ast
import importlib.util
import shutil
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from server import app as sa  # noqa: E402

_CAT_SPEC = importlib.util.spec_from_file_location("test_xx_cat", ROOT / "server" / "xx_catalog.py")
assert _CAT_SPEC and _CAT_SPEC.loader
CAT = importlib.util.module_from_spec(_CAT_SPEC)
_CAT_SPEC.loader.exec_module(CAT)

_ENG_SPEC = importlib.util.spec_from_file_location("test_xx_eng", ROOT / "server" / "xx_engine.py")
assert _ENG_SPEC and _ENG_SPEC.loader
ENG = importlib.util.module_from_spec(_ENG_SPEC)
_ENG_SPEC.loader.exec_module(ENG)


def check(cond: bool, msg: str) -> None:
    if not cond:
        raise AssertionError(msg)


def test_stdlib_and_clean_tokens() -> None:
    stdlib = set(sys.stdlib_module_names) | {"__future__", "builtins"}
    forbidden = "\U0001fab7"
    for fname in ("xx_catalog.py", "xx_engine.py", "app.py"):
        path = ROOT / "server" / fname
        src = path.read_text(encoding="utf-8")
        check(forbidden not in src, f"{fname}: contains forbidden emoji token!")
        tree = ast.parse(src, filename=str(path))
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                for a in node.names:
                    check(a.name.split(".")[0] in stdlib, f"{fname}: non-stdlib import {a.name}")
            elif isinstance(node, ast.ImportFrom) and node.level == 0 and node.module:
                check(node.module.split(".")[0] in stdlib, f"{fname}: non-stdlib from {node.module}")
    check(len(CAT.REALM_BREAK_TABLE) == 10, "Expected 10 realms in REALM_BREAK_TABLE")
    check(len(CAT.ROOT_COMBOS) == 10, f"Expected 10 ROOT_COMBOS, got {len(CAT.ROOT_COMBOS)}")
    check(len(CAT.SWORD_SPELLS) == 55, f"Expected 55 SWORD_SPELLS, got {len(CAT.SWORD_SPELLS)}")
    check(sum(s["reward_gold"] for s in CAT.GUIDE8_STEPS) == 500, "GUIDE8 total reward must be 500 gold")
    print("[PASS] Stdlib-only AST check, zero forbidden tokens, and catalog completeness")


def test_guide8_full_walkthrough() -> None:
    with tempfile.TemporaryDirectory() as td:
        eng = sa.SwordWorldEngine(account_id="g8", save_path=Path(td) / "g8.json", fresh=True)
        w = eng.snapshot()["world"]

        # Unlocks check: core 5 tabs open at minute 0, advanced locked until 炼气/筑基
        u = w["unlocks"]
        for k in ("cultivate", "dongfu", "bag", "adventure_solo", "settings"):
            check(u[k] is True, f"Minute-0 unlock {k} must be True for Guide8")
        for k in ("sword_tomb", "spirit_realms", "squad", "spirit_bond", "dongfu_library", "advanced"):
            check(u[k] is False, f"Late-game system {k} must stay locked at Stage 0")

        check(w["xx"]["guide8"]["active"] is True, "Guide8 should be active on fresh account")
        check(w["guide"]["total_steps"] == 8, "Projected world.guide should show 8 steps")
        gold_start = eng.state["gold"]

        # Step 1: Ack
        eng.action({"action": "xx_guide8_ack"})

        # Step 2: Gather 2 spirit_grass
        eng.action({"action": "xx_schedule_set", "mode": "gather", "target_id": "spirit_grass", "count": 2})
        ENG.tick_xx(eng, eng.state, 7.0, time.time())
        check(eng.state["xx"]["guide8"]["counters"]["herb_gathered"] >= 2, "Step 2 should gather >=2 spirit_grass")
        eng.action({"action": "xx_guide8_claim", "step_id": "g2_herb"})

        # Step 3: Gather 2 pine_wood
        eng.action({"action": "xx_schedule_set", "mode": "gather", "target_id": "pine_wood", "count": 2})
        ENG.tick_xx(eng, eng.state, 7.0, time.time())
        check(eng.state["xx"]["guide8"]["counters"]["wood_gathered"] >= 2, "Step 3 should gather >=2 pine_wood")
        eng.action({"action": "xx_guide8_claim", "step_id": "g3_wood"})

        # Step 4: Deposit all to warehouse
        eng.action({"action": "xx_bag_deposit_all"})
        check(len(eng.state["xx"]["inventory"]) == 0, "Inventory should be empty after deposit_all")
        check(len(eng.state["xx"]["warehouse"]) >= 2, "Warehouse should hold deposited herbs & wood")
        eng.action({"action": "xx_guide8_claim", "step_id": "g4_deposit"})

        # Step 5: Craft 1 聚气丹 (auto-pulling from warehouse!)
        eng.action({"action": "xx_schedule_set", "mode": "craft", "target_id": "alch_pill_cult_t1", "count": 1})
        ENG.tick_xx(eng, eng.state, 5.0, time.time())
        check(eng.state["xx"]["guide8"]["counters"]["crafted_cult_pill"] >= 1, "Step 5 should craft 聚气丹 from warehouse")
        eng.action({"action": "xx_guide8_claim", "step_id": "g5_alchemy"})

        # Step 6: Consume 1 聚气丹 & meditate
        eng.action({"action": "xx_bag_use", "item_id": "pill_cult_t1", "qty": 1})
        eng.action({"action": "xx_schedule_set", "mode": "meditate"})
        eng.action({"action": "xx_guide8_claim", "step_id": "g6_meditate"})

        # Step 7: Choose primary + secondary meridians
        eng.action({"action": "xx_meridian_set", "primary": "wood", "secondary": "fire"})
        se_snap = eng.snapshot()["world"]["xx"]["sword_elements"]
        check(se_snap["chosen"] is True and se_snap["combo_passive"]["name"] == "借木生火", "Wood+Fire should unlock 借木生火")
        eng.action({"action": "xx_guide8_claim", "step_id": "g7_meridian"})

        # Step 8: Smelt bronze_ingot & forge natal sword
        ENG.add_item(eng.state["xx"], 0, "copper_ore", 2)
        ENG.add_item(eng.state["xx"], 0, "tin_ore", 2)
        ENG.add_item(eng.state["xx"], 0, "pine_wood", 2)
        eng.action({"action": "xx_schedule_set", "mode": "craft", "target_id": "smelt_bronze_ingot", "count": 1})
        ENG.tick_xx(eng, eng.state, 5.0, time.time())
        eng.action({"action": "xx_sword_forge_xx"})
        check(eng.state["flying_sword"]["forge_lv"] == 1, "xx_sword_forge_xx should upgrade forge_lv to 1")
        gold_before_8 = eng.state["gold"]
        eng.action({"action": "xx_guide8_claim", "step_id": "g8_forge_hunt"})
        check(eng.state["gold"] == gold_before_8 + 120, "Step 8 should grant 120 gold")

        g8_end = eng.snapshot()["world"]["xx"]["guide8"]
        check(g8_end["earned_reward"] == 500, f"Expected 500 total reward, got {g8_end['earned_reward']}")
        check(g8_end["all_claimed"] is True and g8_end["active"] is False, "Guide8 should finish after all 8 claims")
        check(eng.state["gold"] > gold_start, "Net gold should grow cleanly")
    print("[PASS] Complete 8-step novice walkthrough (500 gold total, zero lock walls)")


def test_schedule_shelve_queue_and_exp_ratios() -> None:
    with tempfile.TemporaryDirectory() as td:
        eng = sa.SwordWorldEngine(account_id="sch", save_path=Path(td) / "sch.json", fresh=True)
        # Verify exact 行中修 ratios: 1.0 / 0.8 / 0.5 / 0.4
        e_med, f_med = ENG.calc_cult_exp_per_hr(eng.state, "meditate")
        e_hnt, f_hnt = ENG.calc_cult_exp_per_hr(eng.state, "hunt")
        e_gat, f_gat = ENG.calc_cult_exp_per_hr(eng.state, "gather")
        e_crf, f_crf = ENG.calc_cult_exp_per_hr(eng.state, "craft")
        check((f_med, f_hnt, f_gat, f_crf) == (1.0, 0.8, 0.5, 0.4), "Activity factors mismatch")
        check(abs(e_hnt / e_med - 0.8) < 0.01, f"Hunt ratio mismatch: {e_hnt}/{e_med}")
        check(abs(e_gat / e_med - 0.5) < 0.01, f"Gather ratio mismatch: {e_gat}/{e_med}")
        check(abs(e_crf / e_med - 0.4) < 0.01, f"Craft ratio mismatch: {e_crf}/{e_med}")

        # Shelve & resume half-progress
        eng.action({"action": "xx_schedule_set", "mode": "gather", "target_id": "copper_ore", "count": 5})
        ENG.tick_xx(eng, eng.state, 1.5, time.time())
        eng.action({"action": "xx_schedule_set", "mode": "gather", "target_id": "pine_wood", "count": 2})
        sh = eng.state["xx"]["schedule"]["shelved"]
        check(sh is not None and sh["target_id"] == "copper_ore" and sh["remaining_count"] == 5, "Shelve failed")
        check(sh["progress"] >= 1.4, f"Half progress lost on shelve: {sh['progress']}")

        eng.action({"action": "xx_schedule_resume"})
        sc = eng.state["xx"]["schedule"]
        check(sc["target_id"] == "copper_ore" and sc["remaining_count"] == 5 and sc["progress"] >= 1.4, "Resume failed")

        # Queue & loop & queue_del & stop
        eng.action({"action": "xx_schedule_set", "mode": "gather", "target_id": "spirit_grass", "count": 1, "queue": True})
        eng.action({"action": "xx_schedule_set", "mode": "gather", "target_id": "tin_ore", "count": 1, "queue": True})
        check(len(eng.state["xx"]["schedule"]["queue"]) == 2, "Queue should have 2 items")
        eng.action({"action": "xx_schedule_queue_del", "index": 1})
        check(len(eng.state["xx"]["schedule"]["queue"]) == 1, "Queue del failed")
        # Finish copper_ore (5 cycles * 3s = 15s) -> auto pops spirit_grass!
        ENG.tick_xx(eng, eng.state, 16.0, time.time())
        check(eng.state["xx"]["schedule"]["target_id"] == "spirit_grass", "Queue did not auto-advance")
        eng.action({"action": "xx_schedule_stop"})
        check(eng.state["xx"]["schedule"]["mode"] == "meditate", "Stop should return to meditate")
    print("[PASS] Single-thread schedule, shelve/resume half-progress, queue, and 1.0/0.8/0.5/0.4 EXP ratios")


def test_manual_breakthrough_and_overflow_exp() -> None:
    with tempfile.TemporaryDirectory() as td:
        eng = sa.SwordWorldEngine(account_id="brk", save_path=Path(td) / "brk.json", fresh=True)
        # Clear starter breakthrough pill first
        eng.state["xx"]["inventory"].pop("pill_break_t0:common", None)
        # Grant 150 EXP at 炼体一层 (max_exp=60) -> must NOT auto-jump!
        eng._grant_exp(150)
        check(eng.state["sub_layer"] == 1, f"Must NOT auto-jump sub_layer, got {eng.state['sub_layer']}")
        check(eng.state["exp"] >= 150, f"Overflow EXP must be preserved, got {eng.state['exp']}")

        # Attempt breakthrough without pill -> must fail
        failed = False
        try:
            eng.action({"action": "xx_break_layer"})
        except ValueError:
            failed = True
        check(failed, "xx_break_layer must fail without breakthrough pills")

        # Test inferior pills (0.5 efficacy each): 1 is insufficient, 2 succeed!
        ENG.add_item(eng.state["xx"], 0, "pill_break_t0", 1, "inferior")
        failed2 = False
        try:
            eng.action({"action": "xx_break_layer"})
        except ValueError:
            failed2 = True
        check(failed2, "1 inferior pill (0.5 eff) must not break 1.0 eff layer")

        ENG.add_item(eng.state["xx"], 0, "pill_break_t0", 1, "inferior")
        exp_before = eng.state["exp"]
        eng.action({"action": "xx_break_layer", "pill_quality": "inferior"})
        check(eng.state["sub_layer"] == 2, "2 inferior pills should break layer 1 -> 2")
        check(eng.state["exp"] == exp_before - 60, f"Overflow EXP mismatch: expected {exp_before - 60}, got {eng.state['exp']}")

        # Daily cultivation pill quota: inferior consumes 0.5 quota
        ENG.add_item(eng.state["xx"], 0, "pill_cult_t1", 2, "inferior")
        q_before = eng.state["xx"]["cult"]["cult_pill_quota"]
        eng.action({"action": "xx_bag_use", "item_id": "pill_cult_t1", "quality": "inferior", "qty": 1})
        check(abs(eng.state["xx"]["cult"]["cult_pill_quota"] - (q_before - 0.5)) < 1e-6, "Inferior cult pill should use 0.5 quota")
    print("[PASS] Manual layer breakthrough, overflow EXP preservation, and inferior pill efficacy/quota")


def test_five_element_spells_reactions_and_xp_split() -> None:
    with tempfile.TemporaryDirectory() as td:
        eng = sa.SwordWorldEngine(account_id="el1", save_path=Path(td) / "el1.json", fresh=True)
        eng.action({"action": "xx_meridian_set", "primary": "wood", "secondary": "fire"})
        # Unlock L1 wood & L1 fire spells using starting 1 pt each
        eng.action({"action": "xx_spell_unlock", "spell_id": "wood_l1_a"})
        eng.action({"action": "xx_spell_unlock", "spell_id": "fire_l1_a"})
        eng.action({"action": "xx_spell_auto_setup"})
        slots = eng.state["xx"]["sword_elements"]["active_slots"]
        check("wood_l1_a" in slots and "fire_l1_a" in slots, f"Auto setup missed spells: {slots}")

        # Refine locked before 筑基
        threw_ref = False
        try:
            eng.action({"action": "xx_spell_refine", "element": "wood", "stat": "power"})
        except ValueError:
            threw_ref = True
        check(threw_ref, "xx_spell_refine must require 筑基境")

        # Run live hunt to trigger 相生·借木生火 reaction, kill mob, and split elemental XP!
        eng.action({"action": "xx_schedule_set", "mode": "hunt", "target_id": "0:稻草人"})
        now = time.time()
        for i in range(12):
            ENG.tick_xx(eng, eng.state, 2.0, now + i * 2.0)
        se = eng.state["xx"]["sword_elements"]
        check(eng.state["kills"] >= 1, "Hunt should kill at least 1 mob")
        check("相生" in se["last_reaction"] or "相克" in se["last_reaction"], f"Expected reaction, got '{se['last_reaction']}'")
        total_el_xp = se["levels"]["wood"]["xp"] + se["levels"]["fire"]["xp"]
        check(total_el_xp > 0, "Elemental combat XP should accumulate")

        # Leveling up to Lv.3 grants +1 skill point
        pts_before = se["levels"]["wood"]["pts"]
        ENG._award_element_xp(eng.state["xx"], "wood", 300)
        check(se["levels"]["wood"]["lv"] >= 3 and se["levels"]["wood"]["pts"] == pts_before + 1, "Every 3 levels must grant +1 pt")

        # Refine works at 筑基境
        eng.state["realm_stage"] = 2
        eng.action({"action": "xx_spell_refine", "element": "wood", "stat": "power"})
        check(se["levels"]["wood"]["refine"]["power"] == 1, "Zhujii refine power should increment")
    print("[PASS] Five-Element spells, auto-setup, 6s seal reactions, XP split, +1pt/3lv, and Zhujii refine")


def test_heart_method_ai_dan_poison_and_preview() -> None:
    with tempfile.TemporaryDirectory() as td:
        eng = sa.SwordWorldEngine(account_id="ai1", save_path=Path(td) / "ai1.json", fresh=True)
        # Mind presets
        eng.action({"action": "xx_mind_set", "preset": "steady", "strategy": "sustain"})
        check(eng.state["xx"]["combat"]["mind"]["hp_pill_pct"] == 50, "steady preset should set hp_pill_pct=50")
        eng.action({"action": "xx_mind_set", "preset": "frugal"})
        check(eng.state["xx"]["combat"]["mind"]["hp_pill_pct"] == 22, "frugal preset should set hp_pill_pct=22")
        eng.action({"action": "xx_mind_set", "preset": "balanced"})

        # Dan poison >= 60 halves heal; >= 100 blocks pill; decays -1/sec
        max_hp = eng._stats()["max_hp"]
        eng.state["hp"] = 10
        eng.state["xx"]["combat"]["dan_poison"] = 65.0
        eng.action({"action": "xx_bag_use", "item_id": "pill_hp_t1"})
        check(eng.state["hp"] == 10 + 20, f"At dan_poison>=60 heal should be halved (20), got {eng.state['hp'] - 10}")

        eng.state["xx"]["combat"]["dan_poison"] = 100.0
        blocked = False
        try:
            eng.action({"action": "xx_bag_use", "item_id": "pill_hp_t1"})
        except ValueError:
            blocked = True
        check(blocked, "At dan_poison>=100 recovery pill must be blocked")

        ENG.tick_xx(eng, eng.state, 15.0, time.time())
        check(eng.state["xx"]["combat"]["dan_poison"] <= 85.1, "dan_poison must decay at -1/sec")

        # Retreat when out of pills and HP low in hunt
        eng.state["xx"]["inventory"].clear()
        eng.state["xx"]["warehouse"].clear()
        eng.action({"action": "xx_schedule_set", "mode": "hunt", "target_id": "0:稻草人"})
        eng.state["hp"] = max(1, int(max_hp * 0.15))
        ENG.tick_xx(eng, eng.state, 2.0, time.time())
        check(eng.state["xx"]["schedule"]["mode"] == "meditate", "Low HP + no pills must retreat to meditate")

        # Hunt preview metrics
        prev = ENG.compute_hunt_preview(eng, eng.state, "0:稻草人")
        for k in ("kills_per_hr", "exp_per_hr", "gold_per_hr", "pills_per_hr", "pill_runout_min", "risk_level", "beast_element"):
            check(k in prev, f"Hunt preview missing key {k}")
        check(prev["risk_level"] in ("安稳", "可控", "凶险"), f"Bad risk level {prev['risk_level']}")
    print("[PASS] Heart-Method AI presets, dan_poison (60 half / 100 block / -1s decay), safe retreat & hunt preview")


def test_economy_gear_tools_fish_alt_and_offline() -> None:
    with tempfile.TemporaryDirectory() as td:
        eng = sa.SwordWorldEngine(account_id="eco", save_path=Path(td) / "eco.json", fresh=True)
        xx = eng.state["xx"]

        # 1) Alt fish ingredient for breakthrough pill
        ENG.add_item(xx, 0, "spirit_crucian", 2)
        ENG.add_item(xx, 0, "pine_wood", 1)
        eng.action({"action": "xx_schedule_set", "mode": "craft", "target_id": "alch_pill_break_t0", "count": 1})
        ENG.tick_xx(eng, eng.state, 5.0, time.time())
        check(ENG.count_item(xx, "pill_break_t0") >= 2, "Fish alt ingredient should craft pill_break_t0")

        # 2) Craft real gear into st["bag"], enhance, repair, decompose
        ENG.add_item(xx, 0, "bronze_ingot", 2)
        ENG.add_item(xx, 0, "pine_wood", 1)
        ENG.add_item(xx, 0, "sand_t1", 3)
        ENG.add_item(xx, 0, "repair_paste_t1", 1)
        bag_before = len(eng.state["bag"])
        eng.action({"action": "xx_schedule_set", "mode": "craft", "target_id": "gear_t1_weapon", "count": 1})
        ENG.tick_xx(eng, eng.state, 6.0, time.time())
        check(len(eng.state["bag"]) == bag_before + 1, "Forging gear_t1_weapon should add real gear to st['bag']")
        new_gear = eng.state["bag"][-1]
        eng.action({"action": "xx_gear_enhance", "slot_or_id": new_gear["id"]})
        check(new_gear["enhance_lv"] == 1, "Enhance +0 -> +1 must succeed")
        new_gear["durability"] = 50
        eng.action({"action": "xx_gear_repair", "slot_or_id": new_gear["id"]})
        check(new_gear["durability"] == 90, "Repair paste t1 should add +40 durability")
        eng.action({"action": "xx_gear_decompose", "item_id": new_gear["id"]})
        check(len(eng.state["bag"]) == bag_before, "Decompose should remove gear from bag")

        # 3) Tool speeds up gathering
        base_cyc = ENG.calc_gather_cycle_sec(xx, CAT.GATHER_NODE_MAP["copper_ore"])
        ENG.add_item(xx, 0, "pick_bronze", 1)
        eng.action({"action": "xx_equip_tool", "item_id": "pick_bronze"})
        fast_cyc = ENG.calc_gather_cycle_sec(xx, CAT.GATHER_NODE_MAP["copper_ore"])
        check(fast_cyc < base_cyc, f"Bronze pick should speed up mining: {fast_cyc} vs {base_cyc}")

        # 4) Warehouse lock + 95% NPC sell + batch_low
        ENG.add_item(xx, 0, "copper_ore", 10, "common", prefer_warehouse=True)
        ENG.add_item(xx, 0, "pill_dreg", 5, "common", prefer_warehouse=True)
        eng.action({"action": "xx_bag_lock", "source": "warehouse", "key": "copper_ore:common"})
        lock_blocked = False
        try:
            eng.action({"action": "xx_bag_sell", "source": "warehouse", "item_id": "copper_ore", "quality": "common", "qty": 5})
        except ValueError:
            lock_blocked = True
        check(lock_blocked, "Locked item must not be sellable")
        eng.action({"action": "xx_bag_sell", "source": "warehouse", "batch_low": True})
        check(ENG.count_item(xx, "pill_dreg") == 0, "batch_low should sell pill_dreg")

        # 5) 24h offline settlement
        eng.action({"action": "xx_schedule_set", "mode": "gather", "target_id": "copper_ore", "count": 0})
        rep = ENG.settle_offline_xx(eng, eng.state, 36 * 3600)  # capped at 24h (86400s)
        check(rep["elapsed_sec"] == 86400, f"Offline cap should be 86400s, got {rep['elapsed_sec']}")
        check(rep["exp"] > 0 and len(rep["items"]) > 0, f"24h offline gather should yield exp & items: {rep}")

        # 6) Legacy data/save.json safe non-destructive load test
        legacy_src = ROOT / "data" / "save.json"
        if legacy_src.exists():
            orig_bytes = legacy_src.read_bytes()
            legacy_dst = Path(td) / "legacy_copy.json"
            shutil.copy(legacy_src, legacy_dst)
            eng_leg = sa.SwordWorldEngine(account_id="leg_xx", save_path=legacy_dst, fresh=False)
            snap_leg = eng_leg.snapshot()
            check("xx" in snap_leg["world"] and snap_leg["world"]["xx"]["version"] == "sw62", "Legacy save should gain xx state")
            check(legacy_src.read_bytes() == orig_bytes, "Real data/save.json must NEVER be modified!")
    print("[PASS] Economy (fish alt, real gear forge/enhance/repair/decompose, tools, lock/sell), 24h offline & legacy save")


def main() -> None:
    test_stdlib_and_clean_tokens()
    test_guide8_full_walkthrough()
    test_schedule_shelve_queue_and_exp_ratios()
    test_manual_breakthrough_and_overflow_exp()
    test_five_element_spells_reactions_and_xp_split()
    test_heart_method_ai_dan_poison_and_preview()
    test_economy_gear_tools_fish_alt_and_offline()
    print("\nALL XXIDLE DEEP REPLICATION (SW62) BACKEND TESTS PASSED!")


if __name__ == "__main__":
    main()
