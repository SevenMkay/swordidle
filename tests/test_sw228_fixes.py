import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "server"))

import app as game_app
import xx_engine as XX


def _make_engine():
    eng = game_app.SwordWorldEngine(save_path=None)
    st = eng.state
    xx = XX.ensure_xx_state(st)
    return eng, st, xx


def test_forge_feed_all_no_500_cap_and_fair_xp():
    eng, st, xx = _make_engine()
    st["realm_stage"] = 3
    st["flying_sword"]["forge_lv"] = 16
    st["flying_sword"]["temper_exp"] = 0
    XX.add_item(xx, 3, "iron_ore", 2500, quality="common", prefer_warehouse=True)
    assert XX.count_item(xx, "iron_ore", include_warehouse=True) == 2500

    _, msg, extra = eng.action({"action": "xx_sword_feed_mat", "item_id": "iron_ore", "qty": "all"})
    res = extra["feed_result"]
    # Bug 1: must consume ALL 2500 (not capped at 500!)
    assert res["qty"] == 2500, f"Expected qty=2500, got {res['qty']}"
    assert XX.count_item(xx, "iron_ore", include_warehouse=True) == 0
    # Bug 5: 2500 T2 ore at forge_lv=16 should yield real levels (>= 2 levels, not 13%!)
    assert res["leveled"] >= 2, f"Expected >=2 levels from 2500 T2 ore at lv16, got {res}"
    print("PASS test_forge_feed_all_no_500_cap_and_fair_xp:", res)


def test_adventure_loot_gives_real_gear_not_ore():
    eng, st, xx = _make_engine()
    st["realm_stage"] = 2
    st["gold"] = 5000
    st["bag"] = []
    wh_before = dict((xx.get("warehouse") or {}).get("items") or {})
    st["active_adventure"] = "adv_peddler"

    snap, issue, extra = eng.action({"action": "adventure_choose", "adventure_id": "adv_peddler", "choice": 0})
    assert len(st["bag"]) == 1, f"Expected 1 real gear in bag, got {st['bag']}"
    gear = st["bag"][0]
    assert gear.get("score", 0) > 0, f"Expected positive gear score, got {gear}"
    valid_slots = {s for s, _ in game_app.LOOT_TABLE}
    assert gear.get("slot") in valid_slots, f"Unexpected slot: {gear}"
    assert gear.get("kind") != "mat", f"Adventure should not return mat: {gear}"
    wh_after = dict((xx.get("warehouse") or {}).get("items") or {})
    assert wh_after == wh_before, "Adventure loot_tier should not dump ore into warehouse"
    assert "法宝" in issue, f"Expected 法宝 in summary: {issue}"
    print("PASS test_adventure_loot_gives_real_gear_not_ore:", gear["name"], gear["slot"], gear["aff_tier_name"], "score=", gear["score"])


def test_adventure_smith_balanced_and_rate_capped():
    # sw229: 1h regen, max cap 6, existing 30 clamped cleanly to 6
    eng0, st0, _ = _make_engine()
    assert game_app.ADVENTURE_CHARGE_CAP == 6
    assert game_app.ADVENTURE_REGEN_SEC == 3600.0
    st0["adventure_charges"] = 30
    eng0._tick_adventure_charges(now=time.time())
    assert st0["adventure_charges"] == 6, f"Expected cap clamp to 6, got {st0['adventure_charges']}"

    # Accumulates 1 per hour up to 6
    st0["adventure_charges"] = 1
    t0 = time.time()
    st0["adventure_next_at"] = t0 + 3600.0
    eng0._tick_adventure_charges(now=t0 + 3600.0 * 3 + 10.0)
    assert st0["adventure_charges"] == 4, f"Expected 1 + 3 = 4 after 3h, got {st0['adventure_charges']}"

    # adv_smith weight is drastically lowered (~1.27%)
    smith = next(a for a in game_app.ADVENTURE_POOL if a["id"] == "adv_smith")
    assert float(smith.get("weight", 1.0)) <= 0.25 and smith.get("rare") is True

    # adv_smith grants 10% forge temper_exp (both low & high forge_lv)
    for lv in (4, 16):
        eng, st, _ = _make_engine()
        st["flying_sword"]["forge_lv"] = lv
        st["flying_sword"]["temper_exp"] = 0
        st["active_adventure"] = "adv_smith"
        need = XX._sword_temper_need(lv)
        eng.action({"action": "adventure_choose", "adventure_id": "adv_smith", "choice": 0})
        assert st["flying_sword"]["forge_lv"] == lv
        ratio = st["flying_sword"]["temper_exp"] / need
        assert 0.09 <= ratio <= 0.11, f"Expected ~10% progress at lv {lv}, got {ratio:.3f}"
    print("PASS test_adventure_smith_balanced_and_rate_capped: cap=6, 1h/chg, smith_weight=", smith["weight"], "smith_pct=10%")


def test_retreat_recovery_auto_resumes_original_hunt():
    eng, st, xx = _make_engine()
    st["realm_stage"] = 1
    stats = eng._stats()
    max_hp = int(stats["max_hp"])
    m_mp = XX.max_mp_for(1, 1)

    # Start hunting a specific target
    area_id = next(k for k in game_app.AREAS if k.startswith("1:"))
    eng.action({"action": "xx_schedule_set", "mode": "hunt", "target_id": area_id, "count": 25})
    assert xx["schedule"]["mode"] == "hunt"
    assert xx["schedule"]["target_id"] == area_id
    before_rem = int(xx["schedule"]["remaining_count"])

    # Drop HP below retreat line & clear HP pills -> triggers retreat to town
    xx["inventory"].clear()
    xx["warehouse"].clear()
    st["hp"] = max(1, int(max_hp * 0.10))
    xx["combat"]["mp"] = m_mp * 0.5
    now = time.time()
    XX.tick_xx(eng, st, 2.0, now)
    assert xx["schedule"]["mode"] == "meditate", f"Expected meditate after retreat, got {xx['schedule']}"
    rr = xx["schedule"].get("retreat_resume")
    assert isinstance(rr, dict) and rr["target_id"] == area_id and rr["remaining_count"] == before_rem

    # Tick in town until HP and MP recover fully -> must auto-resume original hunt!
    for step in range(1, 30):
        XX.tick_xx(eng, st, 5.0, now + step * 5.0)
        if xx["schedule"]["mode"] == "hunt":
            break
    assert xx["schedule"]["mode"] == "hunt", f"Expected auto-resume to hunt, got {xx['schedule']}"
    assert xx["schedule"]["target_id"] == area_id
    assert xx["schedule"]["retreat_resume"] is None
    assert st["hunting"] is True
    print("PASS test_retreat_recovery_auto_resumes_original_hunt")


def test_manual_schedule_change_clears_retreat_resume():
    eng, st, xx = _make_engine()
    xx["schedule"]["mode"] = "meditate"
    xx["schedule"]["retreat_resume"] = {"mode": "hunt", "target_id": "0:稻草人", "label": "斩妖·稻草人", "remaining_count": 0}
    gid = XX.CAT.GATHER_NODES[0]["id"]
    eng.action({"action": "xx_schedule_set", "mode": "gather", "target_id": gid})
    assert xx["schedule"]["mode"] == "gather"
    assert xx["schedule"]["retreat_resume"] is None
    print("PASS test_manual_schedule_change_clears_retreat_resume")


if __name__ == "__main__":
    test_forge_feed_all_no_500_cap_and_fair_xp()
    test_adventure_loot_gives_real_gear_not_ore()
    test_adventure_smith_balanced_and_rate_capped()
    test_retreat_recovery_auto_resumes_original_hunt()
    test_manual_schedule_change_clears_retreat_resume()
    print("ALL_SW228_TESTS_PASSED")
