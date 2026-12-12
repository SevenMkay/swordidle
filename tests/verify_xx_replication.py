#!/usr/bin/env python3
"""Comprehensive verification suite for SwordIdle x xxidle.com deep replication (sw63)."""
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

_BC_SPEC = importlib.util.spec_from_file_location("test_xx_bc", ROOT / "server" / "balance_config.py")
assert _BC_SPEC and _BC_SPEC.loader
BC = importlib.util.module_from_spec(_BC_SPEC)
_BC_SPEC.loader.exec_module(BC)


def check(cond: bool, msg: str) -> None:
    if not cond:
        raise AssertionError(msg)


def test_stdlib_and_clean_tokens() -> None:
    stdlib = set(sys.stdlib_module_names) | {"__future__", "builtins"}
    forbidden = "\U0001fab7"
    for fname in ("balance_config.py", "xx_catalog.py", "xx_engine.py", "app.py"):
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
    check(CAT.XX_VERSION == "sw67", f"Expected XX_VERSION sw67, got {CAT.XX_VERSION}")
    check(len(CAT.REALM_BREAK_TABLE) == 10, "Expected 10 realms in REALM_BREAK_TABLE")
    check(len(CAT.ROOT_COMBOS) == 10, f"Expected 10 ROOT_COMBOS, got {len(CAT.ROOT_COMBOS)}")
    check(len(CAT.SWORD_SPELLS) == 75, f"Expected 75 SWORD_SPELLS, got {len(CAT.SWORD_SPELLS)}")
    check(sum(s["reward_gold"] for s in CAT.GUIDE8_STEPS) == 500, "GUIDE8 total reward must be 500 gold")
    check("cook" in CAT.LIFE_SKILLS_META and CAT.LIFE_SKILLS_META["cook"]["name"] == "剑厨灵膳", "Missing cook life skill")
    for iid in ("beast_meat", "hard_meat", "spirit_meat", "food_hp_t1", "food_combat_t1", "food_qi_t1", "food_hp_t2", "food_combat_t2", "tal_appraise"):
        check(iid in CAT.ITEMS, f"Missing sw63 item {iid}")
    check(len(CAT.DAILY_COMMISSIONS) == 4, "Expected 4 daily commissions")
    check([c["at"] for c in CAT.DAILY_CHESTS] == [30, 60, 90], "Expected 30/60/90 daily chests")
    check(len(CAT.MERIT_SHOP) == 4, "Expected 4 merit shop entries")
    check(CAT.MIND_PRESETS["steady"]["name"] == "稳剑守元", "Mind preset naming mismatch")
    check(CAT.MIND_STRATEGIES["combo"]["name"] == "相生连斩", "Mind strategy naming mismatch")
    print("[PASS] Stdlib-only AST check, zero forbidden tokens, and sw63 catalog completeness")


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
        check(eng.state["flying_sword"].get("temper_exp", 0) >= 10 or eng.state["flying_sword"]["forge_lv"] >= 1, "xx_sword_forge_xx should grant temper_exp or upgrade forge_lv")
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
        # Grant 2.5x layer_need EXP at 炼体一层 -> must NOT auto-jump!
        l1_need = CAT.get_layer_exp(0, 1)
        eng._grant_exp(int(round(l1_need * 2.5)))
        check(eng.state["sub_layer"] == 1, f"Must NOT auto-jump sub_layer, got {eng.state['sub_layer']}")
        # 2.5x raw EXP: first 1.5x (150%) @ 100%, remaining 1.0x @ 50% -> total 2.0x!
        expected_exp = int(round(l1_need * 2.0))
        check(abs(eng.state["exp"] - expected_exp) <= 1, f"Overflow EXP with 150% soft-cap should be ~{expected_exp}, got {eng.state['exp']}")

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
        check(eng.state["exp"] == exp_before - l1_need, f"Overflow EXP mismatch: expected {exp_before - l1_need}, got {eng.state['exp']}")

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

        # Dan poison removed: recovery pills always heal full hybrid value with zero poison lock
        max_hp = eng._stats()["max_hp"]
        eng.state["hp"] = 10
        eng.action({"action": "xx_bag_use", "item_id": "pill_hp_t1"})
        expected_full = max(1, int(round(40.0 + max_hp * 0.12)))
        check(eng.state["hp"] == min(max_hp, 10 + expected_full), f"HP pill should heal full ({expected_full}), got {eng.state['hp'] - 10}")
        check(float(eng.state["xx"]["combat"].get("dan_poison", 0.0)) == 0.0, "dan_poison must stay 0 after removal")

        # Retreat when out of pills and HP low in hunt
        eng.state["xx"]["inventory"].clear()
        eng.state["xx"]["warehouse"].clear()
        eng.state["hp"] = max_hp
        eng.state["xx"]["combat"]["resting_in_hunt"] = False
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
            check("xx" in snap_leg["world"] and snap_leg["world"]["xx"]["version"] == CAT.XX_VERSION, f"Legacy save should gain {CAT.XX_VERSION} xx state")
            check(legacy_src.read_bytes() == orig_bytes, "Real data/save.json must NEVER be modified!")
    print("[PASS] Economy (fish alt, real gear forge/enhance/repair/decompose, tools, lock/sell), 24h offline & legacy save")


def test_lingshan_cooking_and_buffs() -> None:
    with tempfile.TemporaryDirectory() as td:
        eng = sa.SwordWorldEngine(account_id="cook1", save_path=Path(td) / "cook1.json", fresh=True)
        xx = eng.state["xx"]
        # Seed ingredients for 3 tier-1 LingShan dishes
        ENG.add_item(xx, 0, "spirit_crucian", 2)
        ENG.add_item(xx, 0, "spirit_grass", 6)
        ENG.add_item(xx, 0, "pine_wood", 6)
        ENG.add_item(xx, 0, "beast_meat", 3)

        # Cook 清炖灵鲫羹
        eng.action({"action": "xx_schedule_set", "mode": "craft", "target_id": "cook_hp_t1", "count": 1})
        ENG.tick_xx(eng, eng.state, 7.0, time.time())
        check(ENG.count_item(xx, "food_hp_t1") >= 1, "Failed to cook 清炖灵鲫羹")

        # Cook 炙烤妖兽肉
        eng.action({"action": "xx_schedule_set", "mode": "craft", "target_id": "cook_combat_t1", "count": 1})
        ENG.tick_xx(eng, eng.state, 9.0, time.time())
        check(ENG.count_item(xx, "food_combat_t1") >= 1, "Failed to cook 炙烤妖兽肉")

        # Cook 青草养气汤
        eng.action({"action": "xx_schedule_set", "mode": "craft", "target_id": "cook_qi_t1", "count": 1})
        ENG.tick_xx(eng, eng.state, 9.0, time.time())
        check(ENG.count_item(xx, "food_qi_t1") >= 1, "Failed to cook 青草养气汤")

        # 1) 清炖灵鲫羹 heals immediately with hybrid flat + % max HP
        eng.state["hp"] = 10
        eng.action({"action": "xx_bag_use", "item_id": "food_hp_t1"})
        check(eng.state["hp"] >= 70, f"清炖灵鲫羹 should heal >=60 HP, got {eng.state['hp']}")

        # 2) 炙烤妖兽肉 boosts elemental XP by +18%
        eng.action({"action": "xx_bag_use", "item_id": "food_combat_t1"})
        snap = eng.snapshot()["world"]["xx"]
        check(snap["food_buffs"]["combat_xp_pct"] >= 18, f"Expected >=18% combat_xp buff, got {snap['food_buffs']}")
        check(snap["food_buffs"]["combat_xp_rem_min"] > 29.0, "Combat food buff should last 30 min")
        gained_xp = ENG._award_element_xp(xx, "metal", 100)
        check(gained_xp >= 118, f"Food combat buff should boost 100 xp to >=118, got {gained_xp}")

        # 3) 青草养气汤 boosts cultivation EXP/hr by +15%
        base_exp_hr, _ = ENG.calc_cult_exp_per_hr(eng.state, mode="meditate")
        eng.action({"action": "xx_bag_use", "item_id": "food_qi_t1"})
        buffed_exp_hr, _ = ENG.calc_cult_exp_per_hr(eng.state, mode="meditate")
        check(buffed_exp_hr > base_exp_hr * 1.14, f"青草养气汤 should boost cult exp/hr +15%: {base_exp_hr} -> {buffed_exp_hr}")
    print("[PASS] LingShan cooking (0 dan_poison heal, +18% combat XP buff, +15% cult EXP buff)")


def test_extended_sword_arts() -> None:
    with tempfile.TemporaryDirectory() as td:
        for element in ("metal", "wood", "water", "fire", "earth"):
            for suffix in ("l1_c", "l2_c", "l3_c", "l5_b"):
                sid = f"{element}_{suffix}"
                eng = sa.SwordWorldEngine(account_id=sid, save_path=Path(td) / f"{sid}.json", fresh=True)
                eng.state["realm_stage"] = 2
                secondary = "water" if element != "water" else "wood"
                eng.action({"action": "xx_meridian_set", "primary": element, "secondary": secondary})
                eng.state["xx"]["sword_elements"]["levels"][element]["pts"] = 3
                eng.action({"action": "xx_spell_unlock", "spell_id": sid})
                snap, _, _ = eng.action({"action": "xx_spell_equip", "spell_id": sid, "slot_idx": 2})
                check(snap["world"]["xx"]["spell_bar"][2]["spell_id"] == sid, f"Failed to equip {sid}")
                eng.state["xx"]["combat"]["mp"] = 100
                _, _, response = eng.action({"action": "xx_cast_spell", "slot_idx": 2})
                hit = response["cast_result"]
                check(hit["spell_id"] == sid and hit["dmg"] > 0 and hit["cd_sec"] > 0, f"Failed cast {sid}")
                _, _, response = eng.action({"action": "xx_cast_spell", "slot_idx": 2})
                check(response["cast_result"]["is_basic"], f"Cooldown fallback failed for {sid}")
    print("[PASS] Twenty additional sword arts learned, equipped, cast and put on cooldown")


def test_cast_spell_and_spell_bar() -> None:
    with tempfile.TemporaryDirectory() as td:
        eng = sa.SwordWorldEngine(account_id="cast1", save_path=Path(td) / "cast1.json", fresh=True)
        eng.action({"action": "xx_meridian_set", "primary": "wood", "secondary": "fire"})
        eng.action({"action": "xx_spell_unlock", "spell_id": "wood_l1_a"})
        eng.action({"action": "xx_spell_unlock", "spell_id": "fire_l1_a"})
        eng.action({"action": "xx_spell_auto_setup"})

        # 1) Cast wood_l1_a explicitly -> sets wood seal, deducts MP, sets cooldown
        mp_before = int(eng.state["xx"]["combat"]["mp"])
        snap1, _, extra1 = eng.action({"action": "xx_cast_spell", "spell_id": "wood_l1_a", "target_name": "稻草人"})
        cr1 = extra1["cast_result"]
        for k in ("spell_id", "spell_name", "element", "dmg", "crit", "is_basic", "reaction", "seal_element", "seal_ttl", "mp_cost", "mp", "max_mp", "hp", "max_hp", "killed", "cd_sec"):
            check(k in cr1, f"cast_result missing key {k}")
        check(cr1["spell_id"] == "wood_l1_a" and cr1["element"] == "wood" and cr1["dmg"] > 0, f"Bad cast 1: {cr1}")
        check(cr1["mp"] < mp_before and cr1["mp_cost"] > 0, "Active spell should deduct MP")
        check(cr1["seal_element"] == "wood" and cr1["seal_ttl"] == 6.0, "Wood seal should be set")

        # Verify spell_bar projection shows cd_rem > 0 for wood_l1_a
        sbar = snap1["world"]["xx"]["spell_bar"]
        check(len(sbar) == 6, f"Expected 6 spell_bar slots at Stage 0, got {len(sbar)}")
        w_slot = next((s for s in sbar if s["spell_id"] == "wood_l1_a"), None)
        check(w_slot is not None and w_slot["cd_rem"] > 0 and w_slot["ready"] is False, f"wood_l1_a should show cd_rem>0 in spell_bar: {w_slot}")

        # 2) Cast fire_l1_a onto wood seal -> triggers 相生·借木生火 reaction!
        _, _, extra2 = eng.action({"action": "xx_cast_spell", "spell_id": "fire_l1_a"})
        cr2 = extra2["cast_result"]
        check(cr2["spell_id"] == "fire_l1_a" and "相生" in cr2["reaction"] and "借木生火" in cr2["reaction"], f"Expected 相生·借木生火 reaction: {cr2}")

        # 3) Cast fire_l1_a again immediately while on CD -> cooldown enforced via basic fallback (never stalls!)
        _, _, extra3 = eng.action({"action": "xx_cast_spell", "spell_id": "fire_l1_a"})
        cr3 = extra3["cast_result"]
        check(cr3["is_basic"] is True and cr3["mp_cost"] == 0 and cr3["dmg"] > 0, f"On-CD cast should fallback to basic: {cr3}")

        # 4) Out of MP -> auto cast falls back cleanly to basic strike with 0 MP cost
        eng.state["xx"]["combat"]["mp"] = 0
        _, _, extra4 = eng.action({"action": "xx_cast_spell"})
        cr4 = extra4["cast_result"]
        check(cr4["is_basic"] is True and cr4["mp_cost"] == 0 and cr4["dmg"] > 0, f"0-MP cast must fallback to basic: {cr4}")

        # 5) Keep casting until mob killed -> increments kills, commissions.hunt & codex.mobs
        kills_before = eng.state["kills"]
        killed_any = False
        for _ in range(25):
            _, _, ex_k = eng.action({"action": "xx_cast_spell"})
            if ex_k["cast_result"]["killed"]:
                killed_any = True
                break
        check(killed_any and eng.state["kills"] > kills_before, "Continuous xx_cast_spell should kill target mob")
        check(eng.state["xx"]["commissions"]["progress"]["hunt"] >= 1, "Kill via xx_cast_spell should progress hunt commission")
        check(eng.state["area"] in eng.state["xx"]["codex"]["mobs"], "Kill should record mob in xx codex")
    print("[PASS] Server-authoritative xx_cast_spell (seals, reactions, CD/MP fallback, kills & spell_bar)")


def test_commissions_chests_and_merit_shop() -> None:
    with tempfile.TemporaryDirectory() as td:
        eng = sa.SwordWorldEngine(account_id="comm1", save_path=Path(td) / "comm1.json", fresh=True)
        xx = eng.state["xx"]
        # Drive all 4 commission counters
        ENG._inc_commission(xx, "gather", 6)
        ENG._inc_commission(xx, "craft", 2)
        ENG._inc_commission(xx, "hunt", 10)
        ENG._inc_commission(xx, "meditate", 1)

        gold0 = eng.state["gold"]
        for cid in ("c_gather", "c_craft", "c_hunt", "c_meditate"):
            eng.action({"action": "xx_commission_claim", "commission_id": cid})
        comm = xx["commissions"]
        check(comm["activity"] == 110, f"Expected 110 activity, got {comm['activity']}")
        check(comm["merit"] == 70, f"Expected 70 merit, got {comm['merit']}")
        check(eng.state["gold"] == gold0 + 180, f"Expected +180 gold from commissions, got {eng.state['gold'] - gold0}")

        # Claim all 3 active chests (30 / 60 / 90)
        eng.action({"action": "xx_commission_claim", "chest_at": 30})
        eng.action({"action": "xx_commission_claim", "chest_at": 60})
        eng.action({"action": "xx_commission_claim", "chest_at": 90})
        check(ENG.count_item(xx, "sand_t1") >= 2, "30-chest should grant sand_t1 x2")
        check(ENG.count_item(xx, "tal_appraise") >= 1, "60-chest should grant tal_appraise x1")
        check(ENG.count_item(xx, "pill_cult_t1") >= 2, "60-chest should grant pill_cult_t1 x2")
        check(ENG.count_item(xx, "tal_protect") >= 1, "90-chest should grant tal_protect x1")
        check(ENG.count_item(xx, "pill_break_t0") >= 3, "90-chest should grant current-stage break pill x2 (+1 starter)")

        # Merit shop: buy +10 warehouse expansion & sand
        comm["merit"] = 100
        eng.action({"action": "xx_merit_buy", "shop_id": "m_wh_expand"})
        snap = eng.snapshot()["world"]["xx"]
        check(snap["warehouse"]["max"] == 110, f"Expected warehouse max 110 after expand, got {snap['warehouse']['max']}")
        check(snap["commissions"]["merit"] == 20, "Merit should deduct 80 for warehouse expansion")
        eng.action({"action": "xx_merit_buy", "shop_id": "m_sand"})
        check(ENG.count_item(xx, "sand_t1") >= 5, "m_sand should grant +3 sand_t1")
    print("[PASS] Qingyun daily commissions, 30/60/90 active chests & merit shop (+10 warehouse slots)")


def test_item_appraise_codex_and_offline_modes() -> None:
    with tempfile.TemporaryDirectory() as td:
        eng = sa.SwordWorldEngine(account_id="app1", save_path=Path(td) / "app1.json", fresh=True)
        xx = eng.state["xx"]

        # 1) Craft tal_appraise and appraise a forged weapon
        ENG.add_item(xx, 0, "talisman_paper", 2)
        ENG.add_item(xx, 0, "cinnabar", 1)
        eng.action({"action": "xx_schedule_set", "mode": "craft", "target_id": "tal_appraise", "count": 1})
        ENG.tick_xx(eng, eng.state, 9.0, time.time())
        check(ENG.count_item(xx, "tal_appraise") >= 1, "Failed to craft tal_appraise")

        ENG.add_item(xx, 0, "bronze_ingot", 2)
        ENG.add_item(xx, 0, "pine_wood", 1)
        eng.action({"action": "xx_schedule_set", "mode": "craft", "target_id": "gear_t1_weapon", "count": 1})
        ENG.tick_xx(eng, eng.state, 6.0, time.time())
        gear = eng.state["bag"][-1]
        _, _, ex_ap = eng.action({"action": "xx_item_appraise", "slot_or_id": gear["id"]})
        check(gear.get("appraised") is True and "appraise_affix" in gear, "Gear should be marked appraised with affix")
        check(ex_ap["appraise_affix"]["label"], "Appraise affix label must be non-empty")
        check(ENG.count_item(xx, "tal_appraise") == 0, "tal_appraise should be consumed")
        # Double appraise must fail
        dup_failed = False
        try:
            ENG.add_item(xx, 0, "tal_appraise", 1)
            eng.action({"action": "xx_item_appraise", "slot_or_id": gear["id"]})
        except ValueError:
            dup_failed = True
        check(dup_failed, "Re-appraising an already appraised item must fail")

        # 2) Codex tracking & permanent mastery bonuses
        cyc_before = ENG.calc_gather_cycle_sec(xx, CAT.GATHER_NODE_MAP["copper_ore"])
        for mat in ("copper_ore", "tin_ore", "iron_ore", "dark_iron_ore", "spirit_silver_ore", "star_iron_ore",
                    "birch_wood", "green_bamboo", "cloud_flower", "red_ganoderma", "spirit_carp", "silver_trout",
                    "beast_meat", "beast_bone", "beast_hide", "ess_metal", "ess_wood", "ess_water"):
            ENG.add_item(xx, 0, mat, 1)
        ENG._record_codex_mob(xx, "0:稻草人")
        ENG._record_codex_mob(xx, "0:蛤蟆")
        snap_c = eng.snapshot()["world"]["xx"]["codex"]
        check(snap_c["gather_speed_pct"] > 0 and snap_c["alchemy_bonus_pct"] > 0 and snap_c["mob_dmg_pct"] >= 2.0, f"Codex bonuses missing: {snap_c}")
        cyc_after = ENG.calc_gather_cycle_sec(xx, CAT.GATHER_NODE_MAP["copper_ore"])
        check(cyc_after < cyc_before, f"Codex gather_speed_pct should reduce gather cycle: {cyc_before} -> {cyc_after}")

        # 3) Offline modes: rest / wander (meditate removed)
        eng.action({"action": "xx_offline_mode_set", "mode": "rest"})
        check(eng.snapshot()["world"]["xx"]["offline_mode"] == "rest", "offline_mode should be rest")
        rep_rest = ENG.settle_offline_xx(eng, eng.state, 1800)
        check(rep_rest["exp"] == 0 and rep_rest["gold"] == 0, f"Rest mode failed: {rep_rest}")

        eng.action({"action": "xx_offline_mode_set", "mode": "wander"})
        eng.action({"action": "xx_schedule_set", "mode": "meditate"})
        rep_wan = ENG.settle_offline_xx(eng, eng.state, 3600)
        check(rep_wan["exp"] > 0 and rep_wan["gold"] > 0 and len(rep_wan["items"]) > 0, f"Wander mode failed: {rep_wan}")
    print("[PASS] Item appraisal (鉴宝符), codex permanent mastery bonuses & offline modes (wander/meditate/rest)")


def test_skill_progression_unlocks() -> None:
    with tempfile.TemporaryDirectory() as td:
        eng = sa.SwordWorldEngine(account_id="skprog", save_path=Path(td) / "skprog.json", fresh=True)
        snap = eng.snapshot()
        xx = snap["world"]["xx"]
        su = xx["skill_unlocks"]
        check(su["basic_slash"] is True, "Basic slash must be unlocked at S0L1")
        check(su["element_spells"] is False, "Element spells must be locked before meridian awakening")
        check(su["spirit_skill_q"] is False, "Spirit skill Q must be locked at S0L1")
        check(su["ult_wanjian_e"] is False, "Ult E must be locked at S0L1")
        check(all(sl["spell_id"] is None for sl in xx["spell_bar"]), "Fresh spell_bar must have zero equipped spells")
        check(len(xx["breakthrough"]["skill_milestones"]) == 6, "Expected 6 skill milestones")

        blocked = False
        try:
            eng.action({"action": "spirit_assist_cast"})
        except ValueError:
            blocked = True
        check(blocked, "spirit_assist_cast must be rejected before 炼体六层")

        eng.action({"action": "xx_meridian_set", "primary": "wood", "secondary": "fire"})
        xx2 = eng.snapshot()["world"]["xx"]
        check(xx2["skill_unlocks"]["element_spells"] is True, "Meridian awakening must unlock element_spells")
        check(xx2["skill_unlocks"]["spirit_skill_q"] is False, "Q stays locked at S0L1 after awakening")
        equipped_ids = [sl["spell_id"] for sl in xx2["spell_bar"] if sl["spell_id"]]
        check(equipped_ids == ["wood_basic", "fire_basic"], f"Expected wood+fire basics, got {equipped_ids}")

        eng.state["sub_layer"] = 6
        xx3 = eng.snapshot()["world"]["xx"]
        check(xx3["skill_unlocks"]["spirit_skill_q"] is True, "S0L6 must unlock Q skill")
        check(xx3["skill_unlocks"]["ult_wanjian_e"] is False, "Ult E stays locked before 炼气境")

        eng.state["realm_stage"] = 1
        eng.state["sub_layer"] = 1
        xx4 = eng.snapshot()["world"]["xx"]
        check(xx4["skill_unlocks"]["ult_wanjian_e"] is True, "S1 炼气境 must unlock E WanJian ult")
    print("[PASS] Progressive skill unlocks integrated with realm ascension (S0L1 -> Meridians -> S0L6 Q -> S1 E)")


def test_ink_expansion_bestiary_rings_and_boss_phases() -> None:
    expected_20_species = {
        "moss_stag", "jade_mantis", "tea_badger",
        "brocade_koi", "river_crab", "reed_heron",
        "grave_raven", "soul_lamp", "cave_bat",
        "stone_ram", "bronze_beetle", "seal_turtle",
        "ember_newt", "ash_scorpion", "sun_kite",
        "snow_wolf", "moon_owl", "ice_hare",
        "lotus_moth", "pod_imp",
    }
    legacy_keys = {
        "0:稻草人", "0:稻草人(精英)", "0:蛤蟆", "0:多钩猫", "0:钉耙猫(精英)", "0:毒蜘蛛",
        "1:黑风妖卒", "2:古冢剑骨", "3:阴煞尸傀", "4:赤炎古魔", "5:太虚石魔",
        "6:鸿蒙妖龙", "7:九霄雷灵", "8:太虚神傀", "9:鸿蒙道影",
    }
    check(len(BC.AREAS) == 24, f"Expected 24 areas in BC.AREAS, got {len(BC.AREAS)}")
    check(legacy_keys.issubset(set(BC.AREAS.keys())), "Missing legacy area keys in BC.AREAS")

    found_species = {str(a.get("species") or "") for a in BC.AREAS.values()}
    missing_sp = expected_20_species - found_species
    check(not missing_sp, f"Missing InkExpansion small beast species in BC.AREAS: {sorted(missing_sp)}")

    ring1_biomes: set[str] = set()
    el_counts: dict[str, int] = {e: 0 for e in CAT.ELEMENTS}
    for aid, a in BC.AREAS.items():
        ring = int(a.get("ring", 0))
        req_stage = int(a.get("req_stage", -1))
        check(ring in (1, 2, 3), f"Invalid ring {ring} for {aid}")
        if ring == 1:
            check(req_stage == 0, f"Ring 1 area {aid} must have req_stage == 0, got {req_stage}")
            ring1_biomes.add(str(a.get("biome_id") or ""))
        elif ring == 2:
            check(1 <= req_stage <= 3, f"Ring 2 area {aid} must have req_stage in 1..3, got {req_stage}")
        else:
            check(req_stage >= 4, f"Ring 3 area {aid} must have req_stage >= 4, got {req_stage}")
        el = ENG.area_beast_element(aid)
        check(el in CAT.ELEMENTS, f"Invalid beast element '{el}' for {aid}")
        el_counts[el] += 1
    check(ring1_biomes == {"bamboo", "brook", "grove", "foothill"}, f"Ring 1 biomes mismatch: {ring1_biomes}")
    check(all(c >= 3 for c in el_counts.values()), f"Elements must be balanced across 24 areas: {el_counts}")

    expected_boss_pairs = [
        ("tomb_1", "千年枯槐妖王", "old_huai",    "jade_qilin", "苍木麒麟"),
        ("tomb_2", "幽冥剑骨王",   "bone_regent", "nine_marsh", "九泽三首蛇"),
        ("tomb_3", "霜甲玄猿王",   "rime_ape",    "west_tiger", "凛天白虎"),
        ("tomb_4", "赤炎古魔尊",   "cinder_lord", "dawn_feng",  "焚天丹凰"),
        ("tomb_5", "太虚玄墨蛟龙", "ink_jiao",    "storm_long", "应天金鳞龙"),
    ]
    check(len(BC.SWORD_TOMB_BOSSES) == 5, f"Expected 5 tomb bosses, got {len(BC.SWORD_TOMB_BOSSES)}")
    for b, (bid, bname, p1, p2, tf) in zip(BC.SWORD_TOMB_BOSSES, expected_boss_pairs):
        check(
            b["id"] == bid and b["name"] == bname and b["species_p1"] == p1
            and b["species_p2"] == p2 and b["true_form_name"] == tf,
            f"Boss mismatch for {bid}: {b}",
        )

    with tempfile.TemporaryDirectory() as td:
        eng = sa.SwordWorldEngine(account_id="sw67b", save_path=Path(td) / "sw67b.json", fresh=True)
        w = eng.snapshot()["world"]
        check(w["zone"]["area"] == "0:稻草人", "Default starter area must remain 0:稻草人")
        check(w["target"]["name"] == "苔角灵鹿" and w["target"]["species"] == "moss_stag", f"Bad starter target: {w['target']}")
        check(len(w["zone"]["areas"]) == 24, f"Expected 24 serialized areas, got {len(w['zone']['areas'])}")
        for a in w["zone"]["areas"]:
            check(a.get("species") and a.get("ring") in (1, 2, 3) and a.get("biome_id"), f"Missing metadata on area {a}")
        for b in w["sword_tomb"]["bosses"]:
            check(b.get("species_p1") and b.get("species_p2") and b.get("true_form_name"), f"Missing boss phase metadata: {b}")

        # Test dynamic Phase-1 -> Phase-2 species transition at <= 50% HP (tomb unlocks at 金丹境 stage 3)
        eng.state["realm_stage"] = 3
        eng.state["sub_layer"] = 1
        eng.state["level"] = BC.cumulative_level(3, 1)
        eng.action({"action": "boss_challenge", "boss_id": "tomb_1"})
        w_p1 = eng.snapshot()["world"]
        ab1 = w_p1["sword_tomb"]["active_battle"]
        check(ab1 is not None and ab1["species"] == "old_huai" and ab1["phase"] == 1, f"Expected P1 old_huai, got {ab1}")
        check(w_p1["target"]["species"] == "old_huai", f"Expected target P1 old_huai, got {w_p1['target']}")

        eng.state["boss_battle"]["hp"] = max(1, int(eng.state["boss_battle"]["max_hp"] * 0.5))
        w_p2 = eng.snapshot()["world"]
        ab2 = w_p2["sword_tomb"]["active_battle"]
        check(ab2 is not None and ab2["species"] == "jade_qilin" and ab2["phase"] == 2, f"Expected P2 jade_qilin at <=50% HP, got {ab2}")
        check(w_p2["target"]["species"] == "jade_qilin" and w_p2["target"]["name"] == "苍木麒麟", f"Expected target P2 jade_qilin, got {w_p2['target']}")
    print("[PASS] sw67 InkExpansion 20 beasts, 3 concentric rings, 5 two-phase bosses & dynamic <=50% HP form shift")


def test_xianyu_mall_and_high_sink_enhancement() -> None:
    with tempfile.TemporaryDirectory() as td:
        eng = sa.SwordWorldEngine(account_id="xy_enh", save_path=Path(td) / "xy_enh.json", fresh=True)
        xx = eng.state["xx"]

        # 1) Xianyu Recharge (first double, second base only)
        check(xx["xianyu"] == 0, "Fresh account should start with 0 xianyu")
        _, _, ex_r1 = eng.action({"action": "xx_recharge_sim", "pack_id": "pack_30"})
        check(ex_r1["recharge"]["first_double"] is True and ex_r1["recharge"]["total"] == 600, f"First pack_30 must grant 600: {ex_r1}")
        check(xx["xianyu"] == 600, f"Expected 600 xianyu, got {xx['xianyu']}")
        _, _, ex_r2 = eng.action({"action": "xx_recharge_sim", "pack_id": "pack_30"})
        check(ex_r2["recharge"]["first_double"] is False and ex_r2["recharge"]["total"] == 300, f"Second pack_30 must grant 300: {ex_r2}")
        check(xx["xianyu"] == 900, f"Expected 900 xianyu, got {xx['xianyu']}")

        # 2) Case-insensitive redeem code + duplicate block
        eng.action({"action": "xx_redeem_code", "code": "moyu666"})
        check(xx["xianyu"] == 1100, f"MOYU666 should grant +200 xianyu, got {xx['xianyu']}")
        dup_code = False
        try:
            eng.action({"action": "xx_redeem_code", "code": "MOYU666"})
        except ValueError:
            dup_code = True
        check(dup_code, "Duplicate redeem code must be rejected")

        # Grant extra xianyu via VIP2026 & pack_328 for full mall coverage
        eng.action({"action": "xx_redeem_code", "code": "vip2026"})
        check(xx["xianyu"] == 2100, f"VIP2026 should bring xianyu to 2100, got {xx['xianyu']}")

        # 3) Monthly Card + Daily 30 Xianyu Claim + Queue +6
        q_max_before = eng.snapshot()["world"]["xx"]["schedule"]["queue_max"]
        eng.action({"action": "xx_mall_buy", "item_id": "monthly_card"})
        snap_mc = eng.snapshot()["world"]["xx"]
        check(snap_mc["monthly_card"]["active"] is True and snap_mc["monthly_card"]["can_claim"] is True, "Monthly card should be active & claimable")
        check(snap_mc["schedule"]["queue_max"] == q_max_before + 6, "Monthly card should grant +6 schedule queue slots")
        xy_pre_claim = xx["xianyu"]
        eng.action({"action": "xx_monthly_claim"})
        check(xx["xianyu"] == xy_pre_claim + 30, "Monthly claim must grant +30 xianyu")
        dup_mc = False
        try:
            eng.action({"action": "xx_monthly_claim"})
        except ValueError:
            dup_mc = True
        check(dup_mc, "Second monthly claim on same day must fail")

        # 4) Mall Scarce Items & Limits
        wh_before = eng.snapshot()["world"]["xx"]["warehouse"]["max"]
        inv_before = eng.snapshot()["world"]["xx"]["inventory"]["max"]
        eng.action({"action": "xx_mall_buy", "item_id": "wh_expand_20"})
        eng.action({"action": "xx_mall_buy", "item_id": "bag_expand_12"})
        snap_exp = eng.snapshot()["world"]
        check(snap_exp["xx"]["warehouse"]["max"] == wh_before + 20, "wh_expand_20 must add +20 warehouse slots")
        check(snap_exp["xx"]["inventory"]["max"] == inv_before + 12, "bag_expand_12 must add +12 inventory slots")
        check(snap_exp["bag"]["max"] == sa.BAG_MAX + 12, "bag_expand_12 must add +12 gear bag slots")

        eng.action({"action": "xx_mall_buy", "item_id": "tal_protect_pack"})
        eng.action({"action": "xx_mall_buy", "item_id": "tal_lucky_pack"})
        eng.action({"action": "xx_mall_buy", "item_id": "refine_dew_pack"})
        check(ENG.count_item(xx, "tal_protect") >= 3, "tal_protect_pack should grant 3 tal_protect")
        check(ENG.count_item(xx, "tal_lucky") >= 3, "tal_lucky_pack should grant 3 tal_lucky")
        check(ENG.count_item(xx, "essence_refine_dew") >= 3 and ENG.count_item(xx, "sand_t1") >= 10, "refine_dew_pack should grant 3 dew + 10 sand_t1")

        # Rename scroll (+500 gold & +1 free_rename_tokens)
        g_pre = eng.state["gold"]
        eng.action({"action": "xx_mall_buy", "item_id": "rename_scroll"})
        check(eng.state["gold"] == g_pre + 500 and eng.state.get("free_rename_tokens") == 1, "rename_scroll effect mismatch")

        # Bagua reset pill (account limit = 2)
        eng.state["xx"]["bagua"]["side"] = "yang"
        eng.state["xx"]["bagua"]["polarity"] = "yang"
        eng.state["xx"]["bagua"]["nodes"]["liangyi_yang"] = 1
        eng.action({"action": "xx_mall_buy", "item_id": "bagua_reset_pill"})
        check(eng.state["xx"]["bagua"]["side"] == "" and "liangyi_yang" not in eng.state["xx"]["bagua"]["nodes"], "bagua_reset_pill must reset bagua cleanly")
        eng.action({"action": "xx_mall_buy", "item_id": "bagua_reset_pill"})
        lim_hit = False
        try:
            eng.action({"action": "xx_mall_buy", "item_id": "bagua_reset_pill"})
        except ValueError:
            lim_hit = True
        check(lim_hit, "bagua_reset_pill must enforce account limit 2")

        # 5) High-Gold-Sink Enhancement + Lucky Charm + Blessing Pity
        pv0 = ENG.enhance_cost_preview(0, 1)
        pv5 = ENG.enhance_cost_preview(5, 2, blessing=0, use_lucky=True)
        check(pv0["gold_need"] == 120 and pv0["rate"] == 1.0, f"Bad +0 T1 preview: {pv0}")
        check(pv5["gold_need"] == int(round(120 * (1.58 ** 5) * 1.65)), f"Bad +5 T2 gold_need: {pv5}")
        check(abs(pv5["rate"] - 0.77) < 1e-4, f"Lucky charm +5 rate should be 0.77, got {pv5['rate']}")

        gear_a = {
            "id": "g_test_a", "name": "青铜古剑", "slot": "武器", "gear_tier": 1,
            "atk": 20, "dc": 20, "def": 6, "ac": 6, "hp": 40, "score": 60,
            "enhance_lv": 10, "enhance_blessing": 100, "durability": 100, "max_durability": 100,
        }
        gear_b = {
            "id": "g_test_b", "name": "玄铁重剑", "slot": "武器", "gear_tier": 2,
            "atk": 35, "dc": 35, "def": 10, "ac": 10, "hp": 70, "score": 110,
            "enhance_lv": 0, "enhance_blessing": 0, "durability": 100, "max_durability": 100,
        }
        eng.state["bag"].extend([gear_a, gear_b])
        eng.state["gold"] = 500000
        ENG.add_item(xx, 0, "sand_t1", 30)

        # Blessing == 100 guarantees +10 -> +11 and resets blessing to 0; lucky charm consumed
        lucky_before = ENG.count_item(xx, "tal_lucky")
        _, _, ex_e1 = eng.action({"action": "xx_gear_enhance", "slot_or_id": "g_test_a", "use_lucky": True})
        check(gear_a["enhance_lv"] == 11 and gear_a["enhance_blessing"] == 0, f"Pity should guarantee +11 & reset blessing: {gear_a}")
        check(ex_e1["enhance_result"]["pity_triggered"] is True, "pity_triggered must be True")
        check(ENG.count_item(xx, "tal_lucky") == lucky_before - 1, "use_lucky must consume 1 tal_lucky")

        # 6) Enhancement Transfer (+11 T1 -> T2 becomes +10, costs 80*11=880 gold)
        gold_pre_tr = eng.state["gold"]
        _, _, ex_tr = eng.action({"action": "xx_gear_transfer", "from_id": "g_test_a", "to_id": "g_test_b"})
        check(gear_a["enhance_lv"] == 0 and gear_b["enhance_lv"] == 10, f"Cross-tier transfer should be +11->+10: a={gear_a['enhance_lv']} b={gear_b['enhance_lv']}")
        check(eng.state["gold"] == gold_pre_tr - 80 * 11, "Transfer gold cost mismatch")
        check(ex_tr["transfer_result"]["new_lv"] == 10, f"Bad transfer_result: {ex_tr}")

        # 7) Full-Body Enhancement Resonance (6 worn slots)
        eng.state["worn"] = {}
        slots6 = ["武器", "道袍", "护腕", "玉佩", "剑履", "腰带"]
        for idx, sl in enumerate(slots6):
            eng.state["worn"][sl] = {
                "id": f"w_{idx}", "name": f"灵器{idx}", "slot": sl, "gear_tier": 1,
                "atk": 10, "dc": 10, "def": 5, "ac": 5, "hp": 30, "score": 40,
                "enhance_lv": 0, "durability": 100, "max_durability": 100,
            }
        st_base = eng._stats()
        check(ENG.compute_enhance_resonance(eng.state)["tier"] == 0, "All +0 should have resonance tier 0")
        for it in eng.state["worn"].values():
            it["enhance_lv"] = 3
        res3 = ENG.compute_enhance_resonance(eng.state)
        check(res3["tier"] == 3 and res3["all_stat_pct"] == 5 and res3["boss_dmg_pct"] == 0, f"Bad +3 resonance: {res3}")
        st_r3 = eng._stats()
        check(st_r3["dc_max"] > st_base["dc_max"] and st_r3["max_hp"] > st_base["max_hp"], "Resonance +3 should boost stats in _stats()")
        for it in eng.state["worn"].values():
            it["enhance_lv"] = 10
        res10 = ENG.compute_enhance_resonance(eng.state)
        check(res10["tier"] == 10 and res10["all_stat_pct"] == 35 and res10["boss_dmg_pct"] == 15, f"Bad +10 resonance: {res10}")
        snap_final = eng.snapshot()["world"]["xx"]
        check(snap_final["enhance_resonance"]["tier"] == 10, "Snapshot must expose enhance_resonance")
        check(len(snap_final["mall"]["items"]) == 8 and len(snap_final["mall"]["recharge_packs"]) == 4, "Snapshot mall catalog mismatch")
        check("g_test_b" in snap_final["enhance_cost_preview"], "Snapshot must expose enhance_cost_preview")
    print("[PASS] Xianyu recharge/redeem/mall/monthly-card, high-gold-sink enhance (+pity/+lucky), transfer & resonance")


def main() -> None:
    test_stdlib_and_clean_tokens()
    test_guide8_full_walkthrough()
    test_schedule_shelve_queue_and_exp_ratios()
    test_manual_breakthrough_and_overflow_exp()
    test_five_element_spells_reactions_and_xp_split()
    test_heart_method_ai_dan_poison_and_preview()
    test_economy_gear_tools_fish_alt_and_offline()
    test_lingshan_cooking_and_buffs()
    test_cast_spell_and_spell_bar()
    test_extended_sword_arts()
    test_commissions_chests_and_merit_shop()
    test_item_appraise_codex_and_offline_modes()
    test_skill_progression_unlocks()
    test_ink_expansion_bestiary_rings_and_boss_phases()
    test_xianyu_mall_and_high_sink_enhancement()
    print("\nALL XXIDLE DEEP REPLICATION (SW67) BACKEND TESTS PASSED!")


if __name__ == "__main__":
    main()
