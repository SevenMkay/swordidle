"""
SwordIdle (墨鱼修仙) — 智能作息排期引擎 (smart_scheduler.py · sw175)

基于玩家实时状态（境界进度、灵仓/包裹库存、生活技能等级、当前装备短板、可安全挂机区域），
自动解析「采集 → 熔炼/加工 → 丹膳/锻器 → 斩妖冲境」依赖链，生成可直接执行的作息时间表。
"""
from __future__ import annotations

import math
import time
from typing import Any

AUTO_GOALS: list[dict[str, str]] = [
    {"id": "smart", "name": "智能诊断", "badge": "推荐", "desc": "巡检境界、库存、丹药与装备短板，自动编排最省心闭环"},
    {"id": "breakthrough", "name": "破境冲关", "badge": "修为", "desc": "优先补齐进阶/聚气丹药底料，大段稳刷最高安全区修为"},
    {"id": "gear", "name": "铸器提战", "badge": "装备", "desc": "针对装备短板解析矿木→熔锭→锻器全链，再出城试锋"},
    {"id": "alchemy", "name": "丹膳自给", "badge": "续航", "desc": "采草垂钓配合炼丹烹膳，攒足血蓝丹与增益灵膳"},
    {"id": "balanced", "name": "百艺均衡", "badge": "成长", "desc": "优先拉齐落后生活技能等级，穿插斩妖稳步提升"},
]

TIME_WINDOWS: list[dict[str, Any]] = [
    {"hours": 2, "label": "2小时", "sub": "午休小憩"},
    {"hours": 4, "label": "4小时", "sub": "半日忙工"},
    {"hours": 8, "label": "8小时", "sub": "上班/安睡"},
    {"hours": 12, "label": "12小时", "sub": "全天挂机"},
    {"hours": 24, "label": "24小时", "sub": "长途闭关"},
]

_SKILL_CN: dict[str, str] = {
    "mine": "采矿",
    "herb": "采药",
    "wood": "伐木",
    "fish": "垂钓",
    "treasure": "寻宝",
    "alchemy": "炼丹",
    "forge": "锻器",
    "cook": "灵膳",
    "talisman": "炼金",
    "hunt": "斩妖",
    "meditate": "吐纳",
}


def _round_minutes_sec(sec: float, min_sec: float = 300.0, max_sec: float = 14400.0) -> float:
    clamped = max(min_sec, min(max_sec, float(sec)))
    # Quantize to 5-minute blocks for short tasks, 15-minute blocks for >= 45m tasks
    step = 900.0 if clamped >= 2700.0 else 300.0
    return float(max(min_sec, round(clamped / step) * step))


def _fmt_dur_cn(sec: float) -> str:
    s = max(0, int(round(sec)))
    if s <= 0:
        return "持续"
    h = s // 3600
    m = (s % 3600) // 60
    if h > 0 and m > 0:
        return f"{h}时{m}分"
    if h > 0:
        return f"{h}小时"
    return f"{max(1, m)}分钟"


def _fmt_clock(ts: float) -> str:
    return time.strftime("%H:%M", time.localtime(ts))


def _build_indexes(xx: dict, r_stage: int, cat_mod: Any) -> dict[str, Any]:
    skills = xx.get("life_skills") or {}

    def _sk_lv(sk: str) -> int:
        return max(1, int((skills.get(sk) or {}).get("lv", 1) or 1))

    unlocked_gather: list[dict[str, Any]] = []
    gather_by_item: dict[str, dict[str, Any]] = {}
    bonus_gather_by_item: dict[str, dict[str, Any]] = {}
    for n in cat_mod.GATHER_NODES:
        if r_stage >= int(n.get("req_stage", 0)) and _sk_lv(n["skill"]) >= int(n.get("req_lv", 1)):
            unlocked_gather.append(n)
            iid = str(n.get("item_id") or "")
            if iid:
                prev = gather_by_item.get(iid)
                if prev is None or int(n.get("req_lv", 1)) <= int(prev.get("req_lv", 1)):
                    gather_by_item[iid] = n
            biid = str(n.get("bonus_item_id") or "")
            if biid and biid not in bonus_gather_by_item:
                bonus_gather_by_item[biid] = n

    unlocked_craft: list[dict[str, Any]] = []
    craft_by_output: dict[str, dict[str, Any]] = {}
    for rec in cat_mod.CRAFT_RECIPES:
        if r_stage >= int(rec.get("req_stage", 0)) and _sk_lv(rec["skill"]) >= int(rec.get("req_lv", 1)):
            unlocked_craft.append(rec)
            oid = str(rec.get("output_id") or "")
            if oid and oid not in craft_by_output:
                craft_by_output[oid] = rec

    return {
        "unlocked_gather": unlocked_gather,
        "gather_by_item": gather_by_item,
        "bonus_gather_by_item": bonus_gather_by_item,
        "unlocked_craft": unlocked_craft,
        "craft_by_output": craft_by_output,
        "sk_lv": _sk_lv,
    }


def _pick_safe_hunt_area(st: dict, r_stage: int, sub_l: int, bc_mod: Any) -> tuple[str, dict[str, Any]]:
    """Pick the highest unlocked hunt area that is comfortable and safe for AFK farming."""
    cur_area = str(st.get("area") or "0:稻草人")
    candidates: list[tuple[int, int, str, dict[str, Any]]] = []
    for aid, spec in bc_mod.AREAS.items():
        req_st = int(spec.get("req_stage", 0))
        req_sub = int(spec.get("req_sub_layer", 1))
        if r_stage > req_st or (r_stage == req_st and sub_l >= req_sub):
            candidates.append((req_st, req_sub, aid, spec))
    if not candidates:
        return "0:稻草人", bc_mod.AREAS["0:稻草人"]
    candidates.sort(key=lambda x: (x[0], x[1], int(x[3].get("exp", 0))))
    # If the player's currently selected area is unlocked & within same stage, respect it if reasonably high
    best_st, best_sub, best_aid, best_spec = candidates[-1]
    if cur_area in bc_mod.AREAS:
        cur_spec = bc_mod.AREAS[cur_area]
        cur_req_st = int(cur_spec.get("req_stage", 0))
        cur_req_sub = int(cur_spec.get("req_sub_layer", 1))
        if (r_stage > cur_req_st or (r_stage == cur_req_st and sub_l >= cur_req_sub)) and cur_req_st == best_st:
            return cur_area, cur_spec
    return best_aid, best_spec


def _item_name(iid: str, cat_mod: Any) -> str:
    it = cat_mod.ITEMS.get(iid)
    return str(it["name"]) if it else iid


def _can_resolve_recipe(rec: dict, idx: dict, xx: dict, xx_eng: Any, depth: int = 0) -> bool:
    if depth > 2:
        return False
    for iid, req_qty in (rec.get("ingredients") or {}).items():
        have = xx_eng.count_item(xx, iid, include_warehouse=True, respect_locks=True)
        if have >= int(req_qty):
            continue
        if iid in idx["gather_by_item"] or iid in idx["bonus_gather_by_item"]:
            continue
        sub_rec = idx["craft_by_output"].get(iid)
        if sub_rec and _can_resolve_recipe(sub_rec, idx, xx, xx_eng, depth + 1):
            continue
        return False
    return True


def _pick_best_recipe(
    recipes: list[dict],
    idx: dict,
    xx: dict,
    xx_eng: Any,
    prefer_ready: bool = False,
) -> dict | None:
    resolvable = [r for r in recipes if _can_resolve_recipe(r, idx, xx, xx_eng)]
    if not resolvable:
        return None

    def _score(r: dict) -> tuple[int, int, int]:
        ready = 1 if xx_eng._find_matching_ingredients(xx, r) is not None else 0
        return (
            ready if prefer_ready else 0,
            int(r.get("req_stage", 0)),
            int(r.get("req_lv", 1)),
        )

    resolvable.sort(key=_score, reverse=True)
    return resolvable[0]


def _count_total_pills(xx: dict, cat_mod: Any, xx_eng: Any) -> tuple[int, int]:
    """Return (hp_mp_pill_count, cult_break_pill_count)."""
    hp_mp = 0
    cult_brk = 0
    for iid, spec in cat_mod.ITEMS.items():
        if (spec.get("cat") or spec.get("category")) != "pill":
            continue
        cnt = xx_eng.count_item(xx, iid, include_warehouse=True, respect_locks=False)
        if cnt <= 0:
            continue
        nm = str(spec.get("name") or "")
        if any(k in nm for k in ("回春", "回血", "回灵", "疗伤", "续命", "甘露")):
            hp_mp += cnt
        else:
            cult_brk += cnt
    return hp_mp, cult_brk


def _diagnose_player(engine: Any, st: dict, xx: dict, idx: dict, xx_eng: Any, cat_mod: Any, bc_mod: Any) -> dict[str, Any]:
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    sub_l = max(1, int(st.get("sub_layer", 1)))
    exp = int(st.get("exp", 0) or 0)
    max_exp = max(1, int(engine._max_exp(int(st.get("level", 1) or 1))))
    exp_ratio = min(1.0, exp / max_exp)

    hp_mp_pills, cult_pills = _count_total_pills(xx, cat_mod, xx_eng)

    # Check worn gear lag
    worn = st.get("worn") or {}
    gear_tiers = []
    for it in worn.values():
        if isinstance(it, dict):
            try:
                gear_tiers.append(int(it.get("gear_tier", 1) or 1))
            except (TypeError, ValueError):
                gear_tiers.append(1)
    avg_tier = (sum(gear_tiers) / len(gear_tiers)) if gear_tiers else 0.0
    gear_lagging = (len(gear_tiers) < 3) or (r_stage >= 1 and avg_tier < max(1.0, r_stage * 0.85))

    # Check if warehouse already has rich surplus ready to craft immediately
    ready_crafts: list[dict] = []
    for rec in idx["unlocked_craft"]:
        if xx_eng._find_matching_ingredients(xx, rec) is not None:
            # Estimate max craftable batches
            ings = rec.get("ingredients") or {}
            max_b = 999
            for iid, q in ings.items():
                have = xx_eng.count_item(xx, iid, include_warehouse=True, respect_locks=True)
                max_b = min(max_b, have // max(1, int(q)))
            if max_b >= 6:
                ready_crafts.append((max_b, rec))
    ready_crafts.sort(key=lambda x: (int(x[1].get("req_stage", 0)), int(x[1].get("req_lv", 1)), x[0]), reverse=True)

    # Lowest gathering & craft skills
    gather_skills = ["herb", "wood", "mine", "fish"]
    lowest_g_sk = min(gather_skills, key=lambda s: idx["sk_lv"](s))
    craft_skills = ["alchemy", "forge", "cook", "talisman"]
    lowest_c_sk = min(craft_skills, key=lambda s: idx["sk_lv"](s))

    near_breakthrough = (exp_ratio >= 0.72) or (sub_l >= 8)

    # Choose optimal automatic strategy & diagnosis headline
    if near_breakthrough and cult_pills < 3:
        rec_goal = "breakthrough"
        headline = f"修为已达 {int(exp_ratio * 100)}% 逼近破境，建议先补齐破境/聚气丹再稳刷冲关"
    elif hp_mp_pills < 6 and any(r.get("skill") == "alchemy" for r in idx["unlocked_craft"]):
        rec_goal = "alchemy"
        headline = f"战斗恢复丹药仅余 {hp_mp_pills} 颗，建议先采药炼丹备足续航再出城斩妖"
    elif gear_lagging and any(r.get("skill") == "forge" for r in idx["unlocked_craft"]):
        rec_goal = "gear"
        headline = "当前法器阶位略低于本境，建议先采矿锻器补强战力再挂机斩妖"
    elif ready_crafts:
        rec_goal = "smart"
        top_b, top_r = ready_crafts[0]
        headline = f"灵仓底料充沛（可直炼「{top_r['name']}」×{min(top_b, 99)}），先消库存再出城涨修为"
    else:
        rec_goal = "balanced"
        headline = f"当前状态均衡，推荐补强「{_SKILL_CN.get(lowest_g_sk, lowest_g_sk)} / {_SKILL_CN.get(lowest_c_sk, lowest_c_sk)}」并稳刷本境修为"

    return {
        "realm_stage": r_stage,
        "sub_layer": sub_l,
        "exp_ratio": round(exp_ratio, 3),
        "hp_mp_pills": hp_mp_pills,
        "cult_pills": cult_pills,
        "gear_lagging": gear_lagging,
        "ready_top_craft": ready_crafts[0][1] if ready_crafts else None,
        "ready_top_batches": ready_crafts[0][0] if ready_crafts else 0,
        "lowest_gather_skill": lowest_g_sk,
        "lowest_craft_skill": lowest_c_sk,
        "recommended_goal": rec_goal,
        "headline": headline,
    }


def _append_craft_chain(
    steps: list[dict[str, Any]],
    rec: dict[str, Any],
    desired_batches: int,
    budget_sec: float,
    idx: dict[str, Any],
    xx: dict,
    xx_eng: Any,
    cat_mod: Any,
    virtual_stock: dict[str, int],
    reason_prefix: str = "",
    depth: int = 0,
) -> float:
    """Resolve missing ingredients recursively (gather -> smelt -> craft) within budget_sec. Returns spent sec."""
    if budget_sec < 300.0 or depth > 2:
        return 0.0

    craft_cyc = max(1.0, float(xx_eng.calc_craft_cycle_sec(xx, rec)))
    # Bound craft batches so craft itself uses at most 55% of this chain's budget (leaving room for gathers)
    max_batches_by_time = max(3, int((budget_sec * 0.55) / craft_cyc))
    batches = max(3, min(desired_batches, max_batches_by_time))

    def _get_stock(iid: str) -> int:
        if iid not in virtual_stock:
            virtual_stock[iid] = xx_eng.count_item(xx, iid, include_warehouse=True, respect_locks=True)
        return virtual_stock[iid]

    spent = 0.0
    all_in_stock = True
    ings = rec.get("ingredients") or {}

    for iid, req_per in ings.items():
        need_tot = int(req_per) * batches
        have = _get_stock(iid)
        shortage = max(0, need_tot - have)
        if shortage <= 0:
            continue
        all_in_stock = False
        rem_budget = max(0.0, budget_sec - spent - max(300.0, batches * craft_cyc))
        if rem_budget < 300.0:
            break

        # 1) Direct gather node
        g_node = idx["gather_by_item"].get(iid) or idx["bonus_gather_by_item"].get(iid)
        if g_node is not None:
            g_cyc = max(1.0, float(xx_eng.calc_gather_cycle_sec(xx, g_node)))
            # Extra factor if bonus drop only
            yield_mult = 1.25 if g_node.get("item_id") == iid else 3.2
            est_sec = _round_minutes_sec(shortage * g_cyc * yield_mult, min_sec=300.0, max_sec=min(rem_budget, budget_sec * 0.45))
            if est_sec >= 300.0:
                est_yield = max(shortage, int(est_sec / (g_cyc * yield_mult)))
                virtual_stock[iid] = have + est_yield
                steps.append({
                    "mode": "gather",
                    "target_id": g_node["id"],
                    "label": xx_eng._schedule_label("gather", g_node["id"]),
                    "duration_sec": est_sec,
                    "count": 0,
                    "tag": "补齐底料",
                    "skill_label": _SKILL_CN.get(g_node["skill"], "采集"),
                    "reason": f"缺「{_item_name(iid, cat_mod)}」{shortage}份（存{have}），先采后炼不断档",
                    "is_stock_ready": False,
                })
                spent += est_sec
            continue

        # 2) Intermediate craftable material (e.g. bronze_ingot / iron_ingot)
        sub_rec = idx["craft_by_output"].get(iid)
        if sub_rec is not None:
            out_qty = max(1, int(sub_rec.get("output_qty", 1)))
            sub_batches = max(2, math.ceil(shortage / out_qty))
            sub_spent = _append_craft_chain(
                steps,
                sub_rec,
                sub_batches,
                min(rem_budget, budget_sec * 0.55),
                idx,
                xx,
                xx_eng,
                cat_mod,
                virtual_stock,
                reason_prefix="前置熔炼",
                depth=depth + 1,
            )
            spent += sub_spent
            virtual_stock[iid] = _get_stock(iid) + sub_batches * out_qty

    # Deduct consumed stock virtually
    for iid, req_per in ings.items():
        virtual_stock[iid] = max(0, _get_stock(iid) - int(req_per) * batches)

    rem_for_craft = max(300.0, budget_sec - spent)
    craft_sec = _round_minutes_sec(batches * craft_cyc * 1.15, min_sec=300.0, max_sec=rem_for_craft)
    tag = "库存直炼" if all_in_stock else (reason_prefix or "成器加工")
    reason = (
        f"灵仓底料充足，直接消耗库存完成「{rec['name']}」"
        if all_in_stock
        else f"底料采齐后自动衔接收尾，成批炼制「{rec['name']}」"
    )
    steps.append({
        "mode": "craft",
        "target_id": rec["id"],
        "label": xx_eng._schedule_label("craft", rec["id"]),
        "duration_sec": craft_sec,
        "count": 0,
        "tag": tag,
        "skill_label": _SKILL_CN.get(rec["skill"], "制造"),
        "reason": reason,
        "is_stock_ready": all_in_stock,
    })
    spent += craft_sec
    return spent


def _merge_adjacent_steps(steps: list[dict[str, Any]]) -> list[dict[str, Any]]:
    merged: list[dict[str, Any]] = []
    for s in steps:
        if (
            merged
            and merged[-1]["mode"] == s["mode"]
            and merged[-1]["target_id"] == s["target_id"]
            and merged[-1].get("count", 0) == 0
            and s.get("count", 0) == 0
        ):
            merged[-1]["duration_sec"] = float(merged[-1]["duration_sec"]) + float(s["duration_sec"])
        else:
            merged.append(dict(s))
    return merged


def build_smart_schedule(
    engine: Any,
    st: dict,
    xx: dict,
    xx_eng: Any,
    cat_mod: Any,
    bc_mod: Any,
    goal: str = "smart",
    hours: float = 8.0,
    tail_continue: bool = False,
    now: float | None = None,
) -> dict[str, Any]:
    """Build a dependency-aware, state-diagnosed schedule plan for the requested goal & duration window."""
    ts = time.time() if now is None else float(now)
    req_goal = str(goal or "smart").strip().lower()
    if req_goal not in {g["id"] for g in AUTO_GOALS}:
        req_goal = "smart"

    try:
        hrs = float(hours)
    except (TypeError, ValueError):
        hrs = 8.0
    hrs = max(0.5, min(24.0, hrs))
    total_sec = round(hrs * 3600.0)

    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    sub_l = max(1, int(st.get("sub_layer", 1)))
    idx = _build_indexes(xx, r_stage, cat_mod)
    diag = _diagnose_player(engine, st, xx, idx, xx_eng, cat_mod, bc_mod)
    eff_goal = diag["recommended_goal"] if req_goal == "smart" else req_goal

    hunt_area_id, hunt_spec = _pick_safe_hunt_area(st, r_stage, sub_l, bc_mod)
    hunt_label = xx_eng._schedule_label("hunt", hunt_area_id)

    steps: list[dict[str, Any]] = []
    virtual_stock: dict[str, int] = {}
    q_cap = max(3, min(8, int(xx_eng.queue_max_len(xx, now=ts))))

    # Scale batch counts naturally with the chosen time window
    scale_batches = max(6, min(48, int(round(hrs * 4.5))))
    life_budget = total_sec * (0.40 if eff_goal == "breakthrough" else (0.58 if eff_goal in ("gear", "alchemy") else 0.52))
    spent = 0.0

    if eff_goal == "breakthrough":
        # Prefer breakthrough / tribulation / cultivation pill recipes
        alch_recs = [r for r in idx["unlocked_craft"] if r.get("skill") == "alchemy"]
        brk_recs = [r for r in alch_recs if any(k in r["name"] for k in ("破境", "筑基", "晋阶", "聚气", "金丹", "元婴"))]
        chosen = _pick_best_recipe(brk_recs or alch_recs, idx, xx, xx_eng, prefer_ready=False)
        if chosen:
            spent += _append_craft_chain(
                steps, chosen, max(5, scale_batches // 2), life_budget, idx, xx, xx_eng, cat_mod, virtual_stock, reason_prefix="破境备丹"
            )
        else:
            # Early rookie fallback: gather highest unlocked herb for 25% of time
            herbs = [n for n in idx["unlocked_gather"] if n["skill"] == "herb"]
            if herbs:
                top_h = max(herbs, key=lambda n: (int(n["req_stage"]), int(n["req_lv"])))
                g_sec = _round_minutes_sec(total_sec * 0.25, min_sec=300.0, max_sec=life_budget)
                steps.append({
                    "mode": "gather",
                    "target_id": top_h["id"],
                    "label": xx_eng._schedule_label("gather", top_h["id"]),
                    "duration_sec": g_sec,
                    "count": 0,
                    "tag": "灵草屯仓",
                    "skill_label": "采药",
                    "reason": "提前囤积灵草，为后续炼制破境丹备料",
                    "is_stock_ready": False,
                })
                spent += g_sec

    elif eff_goal == "gear":
        forge_recs = [r for r in idx["unlocked_craft"] if r.get("skill") == "forge"]
        # Prefer gear recipes close to player's realm (if mats resolvable or already in warehouse),
        # otherwise pick highest-tier unlocked forge/smelt recipe so high-realm players don't craft T1 bronze!
        tier_gear_recs = [r for r in forge_recs if r.get("gear_spec") and int(r.get("req_stage", 0)) >= max(0, r_stage - 1)]
        chosen = (
            _pick_best_recipe(tier_gear_recs, idx, xx, xx_eng, prefer_ready=True)
            or _pick_best_recipe(forge_recs, idx, xx, xx_eng, prefer_ready=False)
        )
        if chosen:
            spent += _append_craft_chain(
                steps, chosen, max(5, scale_batches // 2), life_budget, idx, xx, xx_eng, cat_mod, virtual_stock, reason_prefix="铸器提战"
            )
        else:
            mines = [n for n in idx["unlocked_gather"] if n["skill"] == "mine"]
            if mines:
                top_m = max(mines, key=lambda n: (int(n["req_stage"]), int(n["req_lv"])))
                g_sec = _round_minutes_sec(total_sec * 0.35, min_sec=300.0, max_sec=life_budget)
                steps.append({
                    "mode": "gather",
                    "target_id": top_m["id"],
                    "label": xx_eng._schedule_label("gather", top_m["id"]),
                    "duration_sec": g_sec,
                    "count": 0,
                    "tag": "采矿备锭",
                    "skill_label": "采矿",
                    "reason": "采集矿石积累锻器熟度与铸剑底料",
                    "is_stock_ready": False,
                })
                spent += g_sec

    elif eff_goal == "alchemy":
        alch_recs = [r for r in idx["unlocked_craft"] if r.get("skill") == "alchemy"]
        hp_recs = [r for r in alch_recs if any(k in r["name"] for k in ("回春", "回血", "回灵", "聚气"))]
        chosen_a = _pick_best_recipe(hp_recs or alch_recs, idx, xx, xx_eng, prefer_ready=False)
        if chosen_a:
            spent += _append_craft_chain(
                steps, chosen_a, max(6, scale_batches // 2), life_budget * 0.62, idx, xx, xx_eng, cat_mod, virtual_stock, reason_prefix="炼丹续航"
            )
        cook_recs = [r for r in idx["unlocked_craft"] if r.get("skill") == "cook"]
        chosen_c = _pick_best_recipe(cook_recs, idx, xx, xx_eng, prefer_ready=False)
        if chosen_c and (life_budget - spent) >= 600.0:
            spent += _append_craft_chain(
                steps, chosen_c, max(4, scale_batches // 3), life_budget - spent, idx, xx, xx_eng, cat_mod, virtual_stock, reason_prefix="灵膳增益"
            )

    elif eff_goal == "smart" and diag.get("ready_top_craft"):
        # Clear warehouse surplus directly, then gather one high-tier mat
        top_r = diag["ready_top_craft"]
        top_b = max(4, min(scale_batches, int(diag.get("ready_top_batches", 8))))
        spent += _append_craft_chain(
            steps, top_r, top_b, life_budget * 0.65, idx, xx, xx_eng, cat_mod, virtual_stock, reason_prefix="库存清仓"
        )
        # Supplement with highest unlocked gather of lowest skill
        g_pool = [n for n in idx["unlocked_gather"] if n["skill"] == diag["lowest_gather_skill"]] or idx["unlocked_gather"]
        if g_pool and (life_budget - spent) >= 600.0:
            top_g = max(g_pool, key=lambda n: (int(n["req_stage"]), int(n["req_lv"])))
            g_sec = _round_minutes_sec(life_budget - spent, min_sec=300.0, max_sec=life_budget * 0.45)
            steps.append({
                "mode": "gather",
                "target_id": top_g["id"],
                "label": xx_eng._schedule_label("gather", top_g["id"]),
                "duration_sec": g_sec,
                "count": 0,
                "tag": "补弱提级",
                "skill_label": _SKILL_CN.get(top_g["skill"], "采集"),
                "reason": f"拉升较落后的「{_SKILL_CN.get(top_g['skill'], '采集')}」等级并补充灵仓",
                "is_stock_ready": False,
            })
            spent += g_sec

    else:
        # Balanced: raise 2 lowest gather skills + 1 craft skill
        g_skills_sorted = sorted(["herb", "wood", "mine", "fish"], key=lambda s: idx["sk_lv"](s))
        for sk in g_skills_sorted[:2]:
            rem_l = life_budget - spent
            if rem_l < 600.0:
                break
            pool = [n for n in idx["unlocked_gather"] if n["skill"] == sk]
            if not pool:
                continue
            top_n = max(pool, key=lambda n: (int(n["req_stage"]), int(n["req_lv"])))
            g_sec = _round_minutes_sec(life_budget * 0.30, min_sec=300.0, max_sec=rem_l)
            g_cyc = max(1.0, float(xx_eng.calc_gather_cycle_sec(xx, top_n)))
            iid_g = str(top_n.get("item_id") or "")
            if iid_g:
                base_have = virtual_stock.get(iid_g, xx_eng.count_item(xx, iid_g, include_warehouse=True, respect_locks=True))
                virtual_stock[iid_g] = base_have + max(1, int(g_sec / g_cyc))
            steps.append({
                "mode": "gather",
                "target_id": top_n["id"],
                "label": xx_eng._schedule_label("gather", top_n["id"]),
                "duration_sec": g_sec,
                "count": 0,
                "tag": "补弱提级",
                "skill_label": _SKILL_CN.get(sk, "采集"),
                "reason": f"「{_SKILL_CN.get(sk, sk)}」仅 Lv.{idx['sk_lv'](sk)}，优先轮作拉齐百艺",
                "is_stock_ready": False,
            })
            spent += g_sec
        c_recs = [r for r in idx["unlocked_craft"] if r.get("skill") == diag["lowest_craft_skill"]] or idx["unlocked_craft"]
        chosen_bal = _pick_best_recipe(c_recs, idx, xx, xx_eng, prefer_ready=True)
        if chosen_bal and (life_budget - spent) >= 600.0:
            spent += _append_craft_chain(
                steps, chosen_bal, max(5, scale_batches // 2), life_budget - spent, idx, xx, xx_eng, cat_mod, virtual_stock, reason_prefix="百艺兼修"
            )

    steps = _merge_adjacent_steps(steps)
    # Trim to leave room for the final hunt anchor within queue_max_len
    if len(steps) >= q_cap:
        steps = steps[: q_cap - 1]
    spent = sum(float(s["duration_sec"]) for s in steps)

    # Final anchor: safe-zone hunt filling all remaining time cleanly!
    rem_sec = max(600.0, float(total_sec) - spent)
    if tail_continue:
        steps.append({
            "mode": "hunt",
            "target_id": hunt_area_id,
            "label": hunt_label,
            "duration_sec": 0.0,
            "count": 0,
            "tag": "持续收尾",
            "skill_label": "斩妖",
            "reason": f"前序采炼跑完后，自动在「{hunt_spec.get('map', '安全区')}」持续御敌涨修为直至上线",
            "is_stock_ready": True,
        })
    else:
        steps.append({
            "mode": "hunt",
            "target_id": hunt_area_id,
            "label": hunt_label,
            "duration_sec": round(rem_sec),
            "count": 0,
            "tag": "稳刷修为",
            "skill_label": "斩妖",
            "reason": f"本境高性价比安全点「{hunt_spec.get('map', '')}·{hunt_spec.get('name', '')}」，稳定收割修为与装备",
            "is_stock_ready": True,
        })

    # Compute wall-clock timeline & total estimated EXP using exact engine formula
    cursor = ts
    exp_hr_base = max(12.0, float(xx_eng.calc_cult_exp_per_hr(st, mode="meditate", now=ts)[0]))
    total_exp_est = 0
    for i, s in enumerate(steps):
        dur = float(s.get("duration_sec", 0.0) or 0.0)
        s["order"] = i + 1
        s["dur_text"] = _fmt_dur_cn(dur) if dur > 0 else "持续挂机"
        s["start_time"] = _fmt_clock(cursor)
        s["end_time"] = _fmt_clock(cursor + dur) if dur > 0 else "持续"
        try:
            step_exp_hr = float(
                xx_eng.calc_cult_exp_per_hr(
                    st,
                    mode=s["mode"],
                    area_id=s["target_id"] if s["mode"] == "hunt" else None,
                    now=ts,
                )[0]
            )
        except Exception:
            step_exp_hr = exp_hr_base
        est_dur = dur if dur > 0 else max(1800.0, float(total_sec) - sum(float(x.get("duration_sec", 0.0) or 0.0) for x in steps))
        s["exp_per_hr"] = round(step_exp_hr, 1)
        total_exp_est += int(round(step_exp_hr * (est_dur / 3600.0)))
        cursor += dur

    goal_meta = next((g for g in AUTO_GOALS if g["id"] == req_goal), AUTO_GOALS[0])
    eff_meta = next((g for g in AUTO_GOALS if g["id"] == eff_goal), AUTO_GOALS[0])
    summary = (
        f"已按「{goal_meta['name']}（实际倾向：{eff_meta['name']}）」编排 {len(steps)} 段作息，"
        f"覆盖 {_fmt_dur_cn(total_sec)}（预计收获约 +{total_exp_est:,} 修为）"
        if req_goal == "smart"
        else f"已按「{goal_meta['name']}」编排 {len(steps)} 段作息，覆盖 {_fmt_dur_cn(total_sec)}（预计收获约 +{total_exp_est:,} 修为）"
    )

    return {
        "goal": req_goal,
        "effective_goal": eff_goal,
        "hours": hrs,
        "tail_continue": bool(tail_continue),
        "total_sec": total_sec,
        "total_text": _fmt_dur_cn(total_sec),
        "total_exp_est": total_exp_est,
        "diagnosis": diag["headline"],
        "recommended_goal": diag["recommended_goal"],
        "summary": summary,
        "goals": AUTO_GOALS,
        "windows": TIME_WINDOWS,
        "steps": steps,
    }


def quick_auto_hint(engine: Any, st: dict, xx: dict, xx_eng: Any, cat_mod: Any, bc_mod: Any) -> dict[str, Any]:
    """Lightweight diagnosis hint embedded into xx.schedule snapshot."""
    r_stage = max(0, min(9, int(st.get("realm_stage", 0))))
    idx = _build_indexes(xx, r_stage, cat_mod)
    diag = _diagnose_player(engine, st, xx, idx, xx_eng, cat_mod, bc_mod)
    return {
        "recommended_goal": diag["recommended_goal"],
        "headline": diag["headline"],
    }
