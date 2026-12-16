import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "server"))

import app as game_app
import balance_config as BC
import xx_engine as XX


def _make_engine():
    tmp = Path(tempfile.mkdtemp()) / "test_save.json"
    eng = game_app.SwordWorldEngine(save_path=tmp)
    st = eng.state
    xx = XX.ensure_xx_state(st)
    return eng, st, xx


def test_6piece_set_bonuses_exist_and_activate():
    # Every set in EQUIP_SETS must define bonus_6
    for sid, es in BC.EQUIP_SETS.items():
        assert "bonus_6" in es and es["bonus_6"].get("desc"), f"Missing bonus_6 in {sid}"

    eng, st, _ = _make_engine()
    st["realm_stage"] = 3
    slots = ["武器", "道袍", "护腕", "剑履", "剑冠", "腰带"]
    st["worn"] = {}
    for i, sl in enumerate(slots):
        st["worn"][sl] = {
            "id": f"t3_{i}", "name": f"古冢测试{i}", "slot": sl,
            "gear_tier": 3, "set_id": "tomb_intent", "aff_tier": 2,
            "score": 200, "atk": 15, "def": 10, "hp": 60,
        }
    sb = eng._active_set_bonuses()
    tomb = next(s for s in sb["sets"] if s["id"] == "tomb_intent")
    assert tomb["count"] == 6
    assert tomb["active_2"] and tomb["active_4"] and tomb["active_6"]
    assert tomb["bonus_6_desc"] == BC.EQUIP_SETS["tomb_intent"]["bonus_6"]["desc"]
    assert sb["totals"]["atk_pct"] >= 16.0
    assert sb["totals"]["crit_pct"] >= 8.0
    print("PASS test_6piece_set_bonuses_exist_and_activate:", tomb["bonus_6_desc"])


def test_daily_chests_grant_modest_stage_scaled_exp():
    eng0, st0, xx0 = _make_engine()
    st0["realm_stage"] = 0
    xx0["commissions"]["activity"] = 90
    st0["exp"] = 0
    _, msg0, extra0 = eng0.action({"action": "xx_commission_claim", "chest_at": 30})
    exp0 = int(extra0["chest_reward"]["exp"])
    assert exp0 > 0 and "修为" in msg0

    eng3, st3, xx3 = _make_engine()
    st3["realm_stage"] = 3
    xx3["commissions"]["activity"] = 90
    st3["exp"] = 0
    _, msg3, extra3 = eng3.action({"action": "xx_commission_claim", "chest_at": 90})
    exp3 = int(extra3["chest_reward"]["exp"])
    assert exp3 > exp0, f"Stage 3 chest EXP ({exp3}) should scale above Stage 0 ({exp0})"
    med_hr3, _ = XX.calc_cult_exp_per_hr(st3, mode="meditate")
    assert exp3 <= med_hr3 * 0.70, f"Daily chest EXP should stay modest (<0.7h), got {exp3} vs hr={med_hr3}"
    print("PASS test_daily_chests_grant_modest_stage_scaled_exp: stage0_30=", exp0, "stage3_90=", exp3)


def test_equip_recommended_never_destroys_tier4_gear_and_melt_protects_it():
    eng, st, _ = _make_engine()
    st["realm_stage"] = 3
    t3_plus13 = {
        "id": "t3_belt_13", "name": "古冢·护腰", "slot": "腰带",
        "gear_tier": 3, "set_id": "tomb_intent", "aff_tier": 3,
        "enhance_lv": 13, "score": 528, "atk": 12, "def": 40, "hp": 320,
    }
    t4_plus0 = {
        "id": "t4_belt_0", "name": "太虚·镇灵带", "slot": "腰带",
        "gear_tier": 4, "set_id": "void_array", "aff_tier": 2,
        "enhance_lv": 0, "score": 211, "atk": 8, "def": 25, "hp": 180,
    }
    st["worn"] = {"腰带": t3_plus13}
    st["bag"] = [t4_plus0]

    # Step 1: Manual equip Tier-4 belt -> Tier-3 +13 moves into bag
    eng.action({"action": "bag_equip_item", "item_id": "t4_belt_0"})
    assert st["worn"]["腰带"]["id"] == "t4_belt_0"
    assert any(x["id"] == "t3_belt_13" for x in st["bag"])

    # Step 2: Click 一键换强装 (bag_equip_recommended) -> Tier-3 +13 equips back, Tier-4 MUST stay safely in bag!
    eng.action({"action": "bag_equip_recommended"})
    assert st["worn"]["腰带"]["id"] == "t3_belt_13"
    assert any(x["id"] == "t4_belt_0" for x in st["bag"]), "Tier-4 gear was destroyed by bag_equip_recommended!"

    # Step 3: Even 一键融旧装 (bag_melt_inferior) MUST protect higher-tier Tier-4 gear!
    eng.action({"action": "bag_melt_inferior"})
    assert any(x["id"] == "t4_belt_0" for x in st["bag"]), "Tier-4 gear was destroyed by bag_melt_inferior!"
    print("PASS test_equip_recommended_never_destroys_tier4_gear_and_melt_protects_it")


def test_core_salvage_requires_confirmation_and_batch_protects_starred():
    eng, st, _ = _make_engine()
    heavenly_5star = {
        "id": "core_sky_5", "name": "赤霄天丹", "rarity": 4, "star": 5, "rarity_name": "天品",
    }
    low_2star = {
        "id": "core_low_2", "name": "青木黄丹", "rarity": 1, "star": 2, "rarity_name": "黄品",
    }
    low_0star = {
        "id": "core_low_0", "name": "凡尘黄丹", "rarity": 1, "star": 0, "rarity_name": "黄品",
    }
    _, core_bag, _ = eng._ensure_sword_guard(st)
    core_bag[:] = [heavenly_5star, low_2star, low_0star]

    # Without confirmed=True, heavenly 5-star core MUST be rejected!
    rejected = False
    try:
        eng.action({"action": "sword_core_salvage", "core_id": "core_sky_5"})
    except ValueError as exc:
        rejected = "二次确认" in str(exc)
    assert rejected, "High-rarity / starred core salvage must require confirmed=True!"
    assert any(c["id"] == "core_sky_5" for c in core_bag)

    # Batch salvage max_rarity=2 MUST salvage low_0star while protecting low_2star & heavenly_5star!
    eng.action({"action": "sword_core_salvage", "max_rarity": 2, "confirmed": True})
    ids_left = {c["id"] for c in core_bag}
    assert "core_sky_5" in ids_left and "core_low_2" in ids_left and "core_low_0" not in ids_left

    # Explicit confirmed=True allows intentional salvage
    eng.action({"action": "sword_core_salvage", "core_id": "core_sky_5", "confirmed": True})
    assert all(c["id"] != "core_sky_5" for c in core_bag)
    print("PASS test_core_salvage_requires_confirmation_and_batch_protects_starred")


def test_spell_auto_unlock_and_gold_upgrade():
    eng, st, xx = _make_engine()
    se = xx["sword_elements"]
    se["chosen"] = True
    se["primary"] = "wood"
    se["secondary"] = "water"
    se["levels"]["wood"]["pts"] = 0
    se["levels"]["water"]["pts"] = 0
    st["realm_stage"] = 0
    st["gold"] = 1000

    snap = eng.snapshot()["world"]["xx"]
    cat = {s["id"]: s for s in snap["sword_elements"]["spells_catalog"]}

    # Stage 0 spell automatically unlocked at rank 1 even with 0 legacy pts!
    sp1 = cat["wood_l1_a"]
    assert sp1["unlocked"] is True and sp1["rank"] == 1, sp1
    assert sp1["upgrade_gold"] == 600 and sp1["can_learn"] is True, sp1

    # Higher realm spell stays locked with clear realm name
    sp_hi = cat["wood_divine"]
    assert sp_hi["unlocked"] is False and sp_hi["can_learn"] is False and sp_hi["req_realm_name"], sp_hi

    # Can equip immediately without paying points
    eng.action({"action": "xx_spell_equip", "slot_idx": 0, "spell_id": "wood_l1_a"})
    assert se["active_slots"][0] == "wood_l1_a"

    # Upgrade rank 1 -> 2 costs 600 gold (leaving 400 gold)
    eng.action({"action": "xx_spell_unlock", "spell_id": "wood_l1_a"})
    assert se["unlocked_spells"]["wood_l1_a"] == 2 and st["gold"] == 400, (se["unlocked_spells"], st["gold"])

    # Next upgrade (rank 2 -> 3) costs 1800 gold -> should fail cleanly when gold=400
    failed_gold = False
    try:
        eng.action({"action": "xx_spell_unlock", "spell_id": "wood_l1_a"})
    except ValueError as e:
        failed_gold = "灵金不足" in str(e)
    assert failed_gold, "Expected gold-insufficient error for rank 2->3 upgrade"
    print("PASS test_spell_auto_unlock_and_gold_upgrade")


if __name__ == "__main__":
    test_6piece_set_bonuses_exist_and_activate()
    test_daily_chests_grant_modest_stage_scaled_exp()
    test_equip_recommended_never_destroys_tier4_gear_and_melt_protects_it()
    test_core_salvage_requires_confirmation_and_batch_protects_starred()
    test_spell_auto_unlock_and_gold_upgrade()
    print("ALL_SW232_TESTS_PASSED")
