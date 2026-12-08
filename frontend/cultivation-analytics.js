/* ==========================================================================
   SwordIdle · Cultivation Efficiency & Progression ETA Analytics
   Zero-dependency IIFE exposing window.CultivationAnalytics
   Monochrome Sumi-e aesthetic (sw26/sw27): Xuan-paper #f4f0e8, ink #1c1c1a,
   colored numerals only (#255d4f jade, #8a611c bronze-gold, #9e3026 cinnabar).
   ========================================================================== */
(function (root) {
  "use strict";

  var STYLE_ID = "cultivation-analytics-style";

  var REALM_NAMES = [
    "凡胎境",
    "炼体境",
    "炼气境",
    "筑基境",
    "凝丹境",
    "元婴境",
    "化神境",
  ];

  var LAYER_CN = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];

  // Mirrors server/app.py AREAS for resilient fallback when world.zone.areas is omitted
  var AREAS_FALLBACK = {
    "0:稻草人": { id: "0:稻草人", name: "枯木剑傀", map: "青竹山径", hp: 36, exp: 45, gold: 25, elite: false, req_stage: 0 },
    "0:稻草人(精英)": { id: "0:稻草人(精英)", name: "百年槐灵(精英)", map: "青竹山径", hp: 96, exp: 120, gold: 68, elite: true, req_stage: 0 },
    "0:蛤蟆": { id: "0:蛤蟆", name: "碧潭吞雾蟾", map: "墨溪浅滩", hp: 160, exp: 200, gold: 110, elite: false, req_stage: 0 },
    "0:多钩猫": { id: "0:多钩猫", name: "幽影灵狸", map: "幽篁竹海", hp: 260, exp: 320, gold: 175, elite: false, req_stage: 0 },
    "0:钉耙猫(精英)": { id: "0:钉耙猫(精英)", name: "赤爪山魈(精英)", map: "幽篁深处", hp: 420, exp: 540, gold: 300, elite: true, req_stage: 0 },
    "0:毒蜘蛛": { id: "0:毒蜘蛛", name: "蚀骨玄蛛", map: "寒烟古谷", hp: 620, exp: 800, gold: 460, elite: false, req_stage: 0 },
    "1:黑风妖卒": { id: "1:黑风妖卒", name: "黑风妖卒", map: "落霞山坡", hp: 1400, exp: 1150, gold: 820, elite: false, req_stage: 1 },
    "2:古冢剑骨": { id: "2:古冢剑骨", name: "古冢剑骨", map: "残剑古冢", hp: 3800, exp: 2600, gold: 2100, elite: false, req_stage: 2 },
    "3:阴煞尸傀": { id: "3:阴煞尸傀", name: "阴煞尸傀", map: "寒渊禁地", hp: 9500, exp: 5800, gold: 5200, elite: false, req_stage: 3 },
    "4:赤炎古魔": { id: "4:赤炎古魔", name: "赤炎古魔", map: "焚天剑池", hp: 22000, exp: 12500, gold: 12000, elite: true, req_stage: 4 },
    "5:太虚石魔": { id: "5:太虚石魔", name: "太虚石魔", map: "太虚裂隙", hp: 48000, exp: 26500, gold: 26000, elite: false, req_stage: 5 },
    "6:鸿蒙妖龙": { id: "6:鸿蒙妖龙", name: "鸿蒙妖龙", map: "鸿蒙剑墟", hp: 98000, exp: 56000, gold: 54000, elite: true, req_stage: 6 },
  };

  var STAGE_DEFAULT_AREA = [
    "0:稻草人",
    "1:黑风妖卒",
    "2:古冢剑骨",
    "3:阴煞尸傀",
    "4:赤炎古魔",
    "5:太虚石魔",
    "6:鸿蒙妖龙",
  ];

  var RUNE_EXP_RE = /斩妖修为\s*\+(\d+)%/g;
  var AFFIX_EXP_RE = /(?:悟道|修为)\s*\+(\d+(?:\.\d+)?)%/g;

  function toNum(v, fallback) {
    var n = Number(v);
    return Number.isFinite(n) ? n : (fallback !== undefined ? fallback : 0);
  }

  function clamp(v, lo, hi) {
    var n = toNum(v, lo);
    return n < lo ? lo : (n > hi ? hi : n);
  }

  function clampInt(v, lo, hi) {
    return Math.floor(clamp(v, lo, hi));
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Exact backend formula: int(95 * (2.15 ** r_stage) * (1.22 ** (sub - 1)))
  function calcExpNeed(realmStage, subLayer) {
    var st = clampInt(realmStage, 0, REALM_NAMES.length - 1);
    var sub = clampInt(subLayer, 1, 10);
    return Math.max(1, Math.floor(95 * Math.pow(2.15, st) * Math.pow(1.22, sub - 1)));
  }

  // Exact backend formula: int(180 + lv * 160 + (lv ** 2) * 18)
  function calcForgeCost(forgeLv) {
    var lv = Math.max(0, Math.floor(toNum(forgeLv, 0)));
    return Math.floor(180 + lv * 160 + lv * lv * 18);
  }

  function formatNum(n) {
    var num = Number(n);
    if (!Number.isFinite(num)) return "0";
    var sign = num < 0 ? "-" : "";
    var abs = Math.abs(num);
    if (abs >= 1e8) {
      var yi = abs / 1e8;
      var yiStr = yi >= 100 ? Math.round(yi).toString() : yi.toFixed(yi >= 10 ? 1 : 2).replace(/\.?0+$/, "");
      return sign + yiStr + "亿";
    }
    if (abs >= 1e4) {
      var wan = abs / 1e4;
      var wanStr = wan >= 100 ? Math.round(wan).toString() : wan.toFixed(1).replace(/\.0$/, "");
      return sign + wanStr + "万";
    }
    if (abs > 0 && abs < 1) {
      return sign + abs.toFixed(1).replace(/\.0$/, "");
    }
    return sign + String(Math.round(abs));
  }

  function formatEta(seconds) {
    if (seconds === null || seconds === undefined) return "--";
    var num = Number(seconds);
    if (!Number.isFinite(num) || num < 0) return "--";
    if (num === 0) return "已就绪";
    var s = Math.max(1, Math.round(num));
    if (s < 60) {
      return "约 " + s + " 秒";
    }
    if (s < 3600) {
      var m = Math.floor(s / 60);
      var remS = s % 60;
      return remS > 0 ? ("约 " + m + " 分 " + remS + " 秒") : ("约 " + m + " 分");
    }
    if (s < 86400) {
      var h = Math.floor(s / 3600);
      var remM = Math.floor((s % 3600) / 60);
      return remM > 0 ? ("约 " + h + " 小时 " + remM + " 分") : ("约 " + h + " 小时");
    }
    var d = Math.floor(s / 86400);
    var remH = Math.floor((s % 86400) / 3600);
    return remH > 0 ? ("约 " + d + " 天 " + remH + " 小时") : ("约 " + d + " 天");
  }

  function ensureStyles() {
    if (typeof document === "undefined" || !document.head) return;
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
      ".ca-card{box-sizing:border-box;flex:0 0 auto;flex-shrink:0;width:100%;max-width:100%;margin-bottom:8px;overflow:hidden;background:var(--paper-solid,#f4f0e8);color:var(--ink,#1c1c1a);border:1px solid var(--line-strong,rgba(24,24,22,0.24));border-radius:10px;padding:10px 11px;font-family:\"PingFang SC\",\"Microsoft YaHei\",\"Microsoft YaHei UI\",\"Noto Sans SC\",system-ui,-apple-system,sans-serif;font-variant-numeric:tabular-nums;line-height:1.4;box-shadow:0 2px 8px rgba(18,18,16,0.06);}",
      ".ca-card *,.ca-card *::before,.ca-card *::after{box-sizing:border-box;}",
      ".ca-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0;padding-bottom:7px;margin-bottom:8px;border-bottom:1px solid var(--line,rgba(24,24,22,0.14));}",
      ".ca-head-left{display:flex;align-items:center;gap:6px;min-width:0;overflow:hidden;}",
      ".ca-title{font-size:13px;font-weight:700;color:var(--ink,#1c1c1a);letter-spacing:0.02em;white-space:nowrap;}",
      ".ca-realm-tag{font-size:11px;font-weight:600;color:var(--ink-2,#4a4843);background:rgba(28,28,26,0.06);border:1px solid rgba(28,28,26,0.14);border-radius:4px;padding:1px 5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}",
      ".ca-meta{font-size:11px;color:var(--ink-3,#7c786e);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex-shrink:1;min-width:0;}",
      ".ca-bars{display:flex;flex-direction:column;gap:6px;flex-shrink:0;padding:7px 8px;margin-bottom:8px;background:rgba(28,28,26,0.03);border:1px solid var(--line,rgba(24,24,22,0.13));border-radius:7px;}",
      ".ca-bar-item{display:flex;flex-direction:column;gap:3px;flex-shrink:0;}",
      ".ca-bar-top{display:flex;align-items:baseline;justify-content:space-between;gap:6px;font-size:11px;line-height:1.3;}",
      ".ca-bar-lbl{font-weight:700;color:var(--ink,#1c1c1a);white-space:nowrap;flex-shrink:0;}",
      ".ca-bar-nums{font-size:10.5px;color:var(--ink-2,#4a4843);text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}",
      ".ca-bar-nums b{font-weight:700;}",
      ".ca-track{width:100%;height:5px;border-radius:99px;background:rgba(28,28,26,0.10);overflow:hidden;flex-shrink:0;}",
      ".ca-fill{height:100%;border-radius:99px;background:#1c1c1a;transition:width 0.22s ease;}",
      ".ca-fill.is-jade{background:#255d4f;}",
      ".ca-fill.is-gold{background:#8a611c;}",
      ".ca-fill.is-red{background:#9e3026;}",
      ".ca-stack-bar{display:flex;width:100%;height:5px;flex-shrink:0;border-radius:99px;overflow:hidden;background:rgba(28,28,26,0.10);margin-bottom:5px;}",
      ".ca-seg-combat{background:#255d4f;height:100%;}",
      ".ca-seg-dongfu{background:#8a611c;height:100%;}",
      ".ca-seg-gear{background:#3a3833;height:100%;}",
      ".ca-dot{display:inline-block;width:6px;height:6px;border-radius:50%;margin-right:4px;vertical-align:1px;}",
      ".ca-dot-combat{background:#255d4f;}",
      ".ca-dot-dongfu{background:#8a611c;}",
      ".ca-dot-gear{background:#3a3833;}",
      ".ca-pct-tag{font-size:10px;color:var(--ink-3,#7c786e);margin-left:3px;font-weight:600;}",
      ".ca-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;flex-shrink:0;margin-bottom:8px;}",
      ".ca-kpi{min-width:0;flex-shrink:0;overflow:hidden;background:rgba(28,28,26,0.03);border:1px solid var(--line,rgba(24,24,22,0.13));border-radius:7px;padding:7px 8px;display:flex;flex-direction:column;gap:2px;}",
      ".ca-kpi-label{font-size:11px;color:var(--ink-2,#4a4843);display:flex;align-items:center;justify-content:space-between;gap:4px;white-space:nowrap;overflow:hidden;}",
      ".ca-kpi-label-txt{overflow:hidden;text-overflow:ellipsis;}",
      ".ca-pill{font-size:10px;font-weight:600;color:#255d4f;background:rgba(37,93,79,0.09);border:1px solid rgba(37,93,79,0.22);border-radius:3px;padding:0 4px;line-height:1.45;flex-shrink:0;}",
      ".ca-kpi-val{font-size:14px;font-weight:700;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--ink,#1c1c1a);}",
      ".ca-kpi-unit{font-size:11px;font-weight:500;color:var(--ink-2,#4a4843);margin-left:2px;}",
      ".ca-kpi-sub{font-size:10.5px;color:var(--ink-3,#7c786e);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}",
      ".ca-jade{color:#255d4f !important;}",
      ".ca-gold{color:#8a611c !important;}",
      ".ca-cinnabar{color:#9e3026 !important;}",
      ".ca-muted{color:var(--ink-3,#7c786e);}",
      ".ca-breakdown{display:flex;flex-direction:column;gap:4px;flex-shrink:0;padding:6px 8px;margin-bottom:7px;background:rgba(28,28,26,0.025);border:1px solid var(--line,rgba(24,24,22,0.11));border-radius:7px;}",
      ".ca-row{display:flex;align-items:baseline;justify-content:space-between;gap:8px;min-width:0;font-size:11.5px;line-height:1.4;}",
      ".ca-row-label{color:var(--ink-2,#4a4843);font-weight:600;white-space:nowrap;flex-shrink:0;}",
      ".ca-row-val{min-width:0;text-align:right;color:var(--ink,#1c1c1a);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}",
      ".ca-row-detail{font-size:10.5px;color:var(--ink-3,#7c786e);margin-left:4px;}",
      ".ca-power-strip{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;flex-shrink:0;padding:0 2px 7px;font-size:11px;color:var(--ink-2,#4a4843);}",
      ".ca-power-item{white-space:nowrap;}",
      ".ca-power-num{font-weight:600;color:#8a611c;}",
      ".ca-tip{display:flex;align-items:center;gap:5px;flex-shrink:0;padding:6px 8px;border:1px dashed rgba(28,28,26,0.28);border-radius:6px;background:rgba(244,240,232,0.75);font-size:11.5px;line-height:1.4;color:var(--ink,#1c1c1a);word-break:break-word;}",
      ".ca-tip-alert{border-color:rgba(158,48,38,0.42);}",
      ".ca-tip-tag{flex-shrink:0;font-size:10.5px;font-weight:700;padding:0 4px;border-radius:3px;border:1px solid rgba(28,28,26,0.25);color:var(--ink,#1c1c1a);line-height:1.5;}",
      ".ca-tip-alert .ca-tip-tag{color:#9e3026;border-color:rgba(158,48,38,0.38);}",
      ".ca-tip-text{min-width:0;flex:1;}",
      ".ca-compact-line{display:inline-flex;align-items:center;flex-wrap:wrap;gap:3px;max-width:100%;font-size:11.5px;line-height:1.35;color:var(--ink-2,#4a4843);font-variant-numeric:tabular-nums;}",
      ".ca-compact-line b{font-weight:700;}",
      "@media (max-width:390px){.ca-card{padding:8px 9px;}.ca-grid{gap:5px;}.ca-kpi{padding:6px 7px;}.ca-kpi-val{font-size:13px;}.ca-row{font-size:11px;}.ca-row-detail{display:none;}}",
    ].join("");
    document.head.appendChild(style);
  }

  function resolveArea(w, realmStage) {
    var zone = (w && typeof w.zone === "object" && w.zone) || {};
    var areaId = "";
    if (typeof zone.area === "string" && zone.area) {
      areaId = zone.area;
    } else if (typeof w.area === "string" && w.area) {
      areaId = w.area;
    } else if (w.area && typeof w.area === "object" && w.area.id) {
      areaId = String(w.area.id);
    }

    var found = null;
    if (Array.isArray(zone.areas) && areaId) {
      for (var i = 0; i < zone.areas.length; i++) {
        if (zone.areas[i] && zone.areas[i].id === areaId) {
          found = zone.areas[i];
          break;
        }
      }
    }
    if (!found && w.area && typeof w.area === "object" && (w.area.exp || w.area.hp)) {
      found = w.area;
    }
    if (!found && areaId && AREAS_FALLBACK[areaId]) {
      found = AREAS_FALLBACK[areaId];
    }
    if (!found) {
      var defId = STAGE_DEFAULT_AREA[clampInt(realmStage, 0, STAGE_DEFAULT_AREA.length - 1)] || "0:稻草人";
      found = AREAS_FALLBACK[defId];
    }

    var fieldMob = Array.isArray(zone.field) && zone.field.length > 0 ? zone.field[0] : null;
    var hp = Math.max(1, toNum(found.hp, fieldMob ? toNum(fieldMob.max_hp, 36) : 36));
    var exp = Math.max(1, toNum(found.exp, 45));
    var gold = Math.max(0, toNum(found.gold, 25));
    var mapName = String(zone.area_name || found.map || found.name || "青竹山径");
    var mobName = String(found.name || (fieldMob && fieldMob.name) || "山海妖物");

    return {
      id: String(found.id || areaId || "0:稻草人"),
      name: mobName,
      map: mapName,
      hp: hp,
      exp: exp,
      gold: gold,
      elite: Boolean(found.elite),
    };
  }

  function parseGearExpPct(equipment) {
    if (!equipment || typeof equipment !== "object") return 0;
    var items = Array.isArray(equipment) ? equipment : Object.keys(equipment).map(function (k) { return equipment[k]; });
    var total = 0;
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (!item || typeof item !== "object") continue;
      if (item.affixes && typeof item.affixes === "object" && item.affixes.exp_bonus != null) {
        total += Math.max(0, toNum(item.affixes.exp_bonus, 0));
      } else if (item.aff_summary) {
        var summary = String(item.aff_summary);
        AFFIX_EXP_RE.lastIndex = 0;
        var m;
        while ((m = AFFIX_EXP_RE.exec(summary)) !== null) {
          total += Math.max(0, toNum(m[1], 0));
        }
      }
    }
    return Math.round(Math.min(90, total) * 10) / 10;
  }

  function parseRuneExpPct(fs) {
    if (!fs || !Array.isArray(fs.runes)) return 0;
    var total = 0;
    for (var i = 0; i < fs.runes.length; i++) {
      var r = fs.runes[i];
      if (!r || typeof r !== "object" || !r.unlocked) continue;
      var desc = String(r.desc || "");
      RUNE_EXP_RE.lastIndex = 0;
      var m;
      while ((m = RUNE_EXP_RE.exec(desc)) !== null) {
        total += Math.max(0, toNum(m[1], 0));
      }
    }
    return Math.min(48, Math.round(total));
  }

  function analyzeDongfu(w, realmStage) {
    var df = (w && typeof w.dongfu === "object" && w.dongfu) || {};
    var arrRaw = df.arrays;
    var arrObj = (arrRaw && !Array.isArray(arrRaw) && typeof arrRaw === "object") ? arrRaw : {};
    var slots = Array.isArray(arrObj.slots)
      ? arrObj.slots
      : (Array.isArray(arrRaw) ? arrRaw : []);
    var bonuses = (arrObj.bonuses && typeof arrObj.bonuses === "object") ? arrObj.bonuses : {};

    var unlockedSlots = arrObj.unlocked_slots != null
      ? Math.max(0, Math.floor(toNum(arrObj.unlocked_slots, slots.length)))
      : slots.length;

    // Determine array soul multiplier: 1 + 0.25 * count(role === "array")
    var arraySoulMult = toNum(bonuses.array_soul_mult, 0);
    if (arraySoulMult <= 0) {
      var soulsList = (df.souls && Array.isArray(df.souls.list))
        ? df.souls.list
        : (Array.isArray(df.souls) ? df.souls : []);
      var arraySouls = 0;
      for (var sIdx = 0; sIdx < soulsList.length; sIdx++) {
        if (soulsList[sIdx] && soulsList[sIdx].role === "array") arraySouls++;
      }
      arraySoulMult = Math.round((1 + 0.25 * arraySouls) * 100) / 100;
    }

    var realmProdScale = 1 + realmStage * 0.5;
    var spiritProdScale = 1 + realmStage * 0.25;
    var rawExpPct = 0;
    var rawGoldPct = 0;
    var rawCombatPct = 0;
    var passiveExpPerMin = 0;
    var passiveGoldPerMin = 0;
    var passiveSpiritPerMin = 0;
    var emptySlots = 0;
    var julingCount = 0;
    var shengjinCount = 0;

    var slotCheckCount = Math.max(unlockedSlots, slots.length);
    for (var i = 0; i < unlockedSlots; i++) {
      var sl = i < slots.length ? slots[i] : null;
      if (!sl || !sl.array_id) {
        emptySlots++;
        continue;
      }
      var aid = String(sl.array_id);
      var lv = Math.max(1, Math.floor(toNum(sl.level, 1)));
      if (aid === "juling") {
        julingCount++;
        rawExpPct += 8 * lv;
        passiveExpPerMin += 45 * lv * realmProdScale * arraySoulMult;
        passiveSpiritPerMin += 4.5 * lv * spiritProdScale * arraySoulMult;
      } else if (aid === "shengjin") {
        shengjinCount++;
        rawGoldPct += 10 * lv;
        passiveGoldPerMin += 60 * lv * realmProdScale * arraySoulMult;
      } else if (aid === "jianyi") {
        rawCombatPct += 4 * lv;
      }
    }

    // Fallback if caller passes bonuses.exp_per_min / gold_per_min directly without slots
    if (passiveExpPerMin <= 0 && toNum(bonuses.exp_per_min, 0) > 0) {
      passiveExpPerMin = toNum(bonuses.exp_per_min, 0);
    }
    if (passiveGoldPerMin <= 0 && toNum(bonuses.gold_per_min, 0) > 0) {
      passiveGoldPerMin = toNum(bonuses.gold_per_min, 0);
    }
    if (passiveSpiritPerMin <= 0 && toNum(bonuses.spirit_per_min, 0) > 0) {
      passiveSpiritPerMin = toNum(bonuses.spirit_per_min, 0);
    }

    var expPct = bonuses.exp_pct != null
      ? clamp(bonuses.exp_pct, 0, 120)
      : Math.min(120, Math.round(rawExpPct * arraySoulMult));
    var goldPct = bonuses.gold_pct != null
      ? clamp(bonuses.gold_pct, 0, 150)
      : Math.min(150, Math.round(rawGoldPct * arraySoulMult));
    var combatPct = bonuses.combat_pct != null
      ? clamp(bonuses.combat_pct, 0, 60)
      : Math.min(60, Math.round(rawCombatPct * arraySoulMult));

    var pills = (df.pills && typeof df.pills === "object") ? df.pills : {};
    var peiyuanPills = Math.max(0, Math.floor(toNum(pills.peiyuan, 0)));

    return {
      unlockedSlots: unlockedSlots,
      totalTrackedSlots: slotCheckCount,
      emptySlots: emptySlots,
      julingCount: julingCount,
      shengjinCount: shengjinCount,
      arraySoulMult: arraySoulMult,
      expPct: expPct,
      goldPct: goldPct,
      combatPct: combatPct,
      passiveExpPerMin: passiveExpPerMin,
      passiveGoldPerMin: passiveGoldPerMin,
      passiveSpiritPerMin: passiveSpiritPerMin,
      peiyuanPills: peiyuanPills,
    };
  }

  function analyzeEquipRecommend(w) {
    var rec = (w && w.equip_recommend && typeof w.equip_recommend === "object")
      ? w.equip_recommend
      : (w && w.bag && w.bag.equip_recommend && typeof w.bag.equip_recommend === "object" ? w.bag.equip_recommend : null);
    if (rec) {
      var cnt = Math.max(0, Math.floor(toNum(rec.count, 0)));
      var delta = Math.max(0, Math.round(toNum(rec.total_delta, rec.best_item ? toNum(rec.best_item.delta, 0) : 0)));
      return { count: cnt, delta: delta };
    }
    var bagItems = Array.isArray(w && w.bag)
      ? w.bag
      : (w && w.bag && Array.isArray(w.bag.items) ? w.bag.items : []);
    var upCount = 0;
    var upDelta = 0;
    for (var i = 0; i < bagItems.length; i++) {
      var it = bagItems[i];
      if (it && it.is_upgrade) {
        upCount++;
        upDelta += Math.max(0, toNum(it.score_delta, 0));
      }
    }
    return { count: upCount, delta: Math.round(upDelta) };
  }

  function compute(inputWorld) {
    var raw = (inputWorld && typeof inputWorld === "object") ? inputWorld : {};
    var rawView = (raw.view && typeof raw.view === "object") ? raw.view : null;
    var w = (raw.world && typeof raw.world === "object") ? raw.world : raw;

    var selfObj = (w.self && typeof w.self === "object") ? w.self
      : ((w.hero && typeof w.hero === "object") ? w.hero : {});
    var playerStats = (w.player && w.player.stats && typeof w.player.stats === "object") ? w.player.stats : {};
    var directStats = (w.stats && typeof w.stats === "object") ? w.stats : {};
    var savedAbility = (rawView && rawView.saved_ability && typeof rawView.saved_ability === "object") ? rawView.saved_ability : {};
    var asc = (w.ascension && typeof w.ascension === "object") ? w.ascension : {};
    var fs = (w.flying_sword && typeof w.flying_sword === "object")
      ? w.flying_sword
      : ((w.sword && typeof w.sword === "object") ? w.sword : {});

    // Realm stage (0..6) & layer (1..10)
    var level = Math.max(1, Math.floor(toNum(selfObj.level, toNum(w.level, toNum(w.player && w.player.level, 1)))));
    var derivedStage = Math.floor((level - 1) / 10);
    var derivedLayer = ((level - 1) % 10) + 1;

    var realmStage = clampInt(
      asc.stage != null ? asc.stage
        : (w.realm_stage != null ? w.realm_stage
          : (selfObj.realm_stage != null ? selfObj.realm_stage : derivedStage)),
      0,
      REALM_NAMES.length - 1
    );
    var realmLayer = clampInt(
      asc.sub_layer != null ? asc.sub_layer
        : (w.realm_layer != null ? w.realm_layer
          : (w.sub_layer != null ? w.sub_layer
            : (selfObj.sub_layer != null ? selfObj.sub_layer : derivedLayer))),
      1,
      10
    );

    var realmName = REALM_NAMES[realmStage] || "凡胎境";
    var realmDisplay = String(asc.realm_name || (realmName + "·" + (LAYER_CN[realmLayer - 1] || "一") + "层"));

    // EXP & Need
    var exp = Math.max(0, toNum(
      selfObj.exp != null ? selfObj.exp
        : (w.exp != null ? w.exp : savedAbility.exp),
      0
    ));
    var expNeed = Math.max(1, Math.floor(toNum(
      selfObj.max_exp != null ? selfObj.max_exp
        : (w.exp_need != null ? w.exp_need
          : (w.next_exp != null ? w.next_exp
            : (savedAbility.max_exp != null ? savedAbility.max_exp : calcExpNeed(realmStage, realmLayer)))),
      calcExpNeed(realmStage, realmLayer)
    )));

    // Currencies & Forge
    var gold = Math.max(0, toNum(
      w.growth && w.growth.gold != null ? w.growth.gold
        : (w.gold != null ? w.gold : (rawView && rawView.currencies ? rawView.currencies.gold : 0)),
      0
    ));
    var spirit = Math.max(0, toNum(fs.spirit != null ? fs.spirit : w.spirit, 0));
    var forgeLv = Math.max(0, Math.floor(toNum(
      fs.forge_lv != null ? fs.forge_lv
        : (fs.level != null ? fs.level : w.sword_level),
      0
    )));
    var forgeCost = Math.max(1, Math.floor(toNum(
      fs.forge_cost != null ? fs.forge_cost : calcForgeCost(forgeLv),
      calcForgeCost(forgeLv)
    )));

    // Combat stats
    var power = Math.max(0, Math.round(toNum(
      selfObj.power != null ? selfObj.power
        : (directStats.power != null ? directStats.power
          : (playerStats.power != null ? playerStats.power : (w.power != null ? w.power : savedAbility.power))),
      0
    )));
    var atkFallback = toNum(directStats.atk, toNum(playerStats.atk, 16));
    var dcMax = Math.max(1, toNum(
      selfObj.dc_max != null ? selfObj.dc_max
        : (directStats.dc_max != null ? directStats.dc_max
          : (playerStats.dc_max != null ? playerStats.dc_max
            : (savedAbility.dc_max != null ? savedAbility.dc_max : atkFallback))),
      16
    ));
    var dcMin = Math.max(1, Math.min(dcMax, toNum(
      selfObj.dc_min != null ? selfObj.dc_min
        : (directStats.dc_min != null ? directStats.dc_min
          : (playerStats.dc_min != null ? playerStats.dc_min
            : (savedAbility.dc_min != null ? savedAbility.dc_min : Math.round(dcMax * 0.72)))),
      Math.max(1, Math.round(dcMax * 0.72))
    )));
    var maxHp = Math.max(1, Math.round(toNum(
      selfObj.max_hp != null ? selfObj.max_hp
        : (directStats.max_hp != null ? directStats.max_hp
          : (directStats.hp != null ? directStats.hp
            : (playerStats.max_hp != null ? playerStats.max_hp : (savedAbility.max_hp != null ? savedAbility.max_hp : 160)))),
      160
    )));
    var critRate = clamp(
      selfObj.crit_rate != null ? selfObj.crit_rate
        : (directStats.crit_rate != null ? directStats.crit_rate
          : (playerStats.crit_rate != null ? playerStats.crit_rate : savedAbility.crit_rate)),
      0,
      100
    );
    if (selfObj.crit_rate == null && directStats.crit_rate == null && playerStats.crit_rate == null && savedAbility.crit_rate == null) {
      critRate = 12;
    }
    var critDmg = Math.max(100, toNum(
      selfObj.crit_dmg != null ? selfObj.crit_dmg
        : (directStats.crit_dmg != null ? directStats.crit_dmg
          : (playerStats.crit_dmg != null ? playerStats.crit_dmg : savedAbility.crit_dmg)),
      150
    ));
    var atkSpeed = clamp(
      selfObj.atk_speed != null ? selfObj.atk_speed
        : (directStats.atk_speed != null ? directStats.atk_speed
          : (playerStats.atk_speed != null ? playerStats.atk_speed : savedAbility.atk_speed)),
      0,
      200
    );
    var lifesteal = clamp(
      selfObj.lifesteal != null ? selfObj.lifesteal
        : (directStats.lifesteal != null ? directStats.lifesteal
          : (playerStats.lifesteal != null ? playerStats.lifesteal : savedAbility.lifesteal)),
      0,
      100
    );

    // Dongfu & EXP bonus breakdown
    var dfStats = analyzeDongfu(w, realmStage);
    var arrayExpPct = dfStats.expPct;
    var arrayGoldPct = dfStats.goldPct;
    var dongfuCombatPct = dfStats.combatPct || clamp(toNum(savedAbility.dongfu_combat_pct, directStats.dongfu_combat_pct), 0, 60);

    var intentBonusPct = (fs.intent === "dao") ? 15 : 0;
    var rawGearExpPct = parseGearExpPct(w.equipment || (rawView && rawView.equipment));
    var runeExpPct = parseRuneExpPct(fs);

    var reportedExpBonus = selfObj.exp_bonus != null ? toNum(selfObj.exp_bonus, null)
      : (directStats.exp_bonus != null ? toNum(directStats.exp_bonus, null)
        : (directStats.exp_bonus_pct != null ? toNum(directStats.exp_bonus_pct, null)
          : (playerStats.exp_bonus != null ? toNum(playerStats.exp_bonus, null)
            : (savedAbility.exp_bonus != null ? toNum(savedAbility.exp_bonus, null) : null))));

    var summedBonus = intentBonusPct + arrayExpPct + rawGearExpPct + runeExpPct;
    var gearExpPct = rawGearExpPct;
    if (reportedExpBonus !== null && reportedExpBonus > summedBonus + 0.1) {
      // Attribute any unenumerated bonus (e.g. from minimal mock stats.exp_bonus) to gear/dao
      gearExpPct = Math.round((gearExpPct + (reportedExpBonus - summedBonus)) * 10) / 10;
    }
    var expBonusPct = Math.round(Math.min(160, reportedExpBonus !== null ? Math.max(reportedExpBonus, summedBonus) : summedBonus) * 10) / 10;
    var totalExpMultPct = Math.round(100 + expBonusPct);
    var expMult = 1 + expBonusPct / 100;

    // Area & combat kill rate (matches server/app.py snapshot() lines 4981-4989)
    var zone = (w.zone && typeof w.zone === "object") ? w.zone : {};
    var isHunting = (typeof zone.hunting === "boolean") ? zone.hunting : true;
    var area = resolveArea(w, realmStage);

    var critMultAvg = Math.max(0.5, (critDmg - 100) / 100);
    var avgHit = (dcMin + dcMax) * 0.5 * (1 + critMultAvg * (critRate / 100));
    var hitsPerSec = (1 / 1.2) * (1 + Math.min(1.5, atkSpeed / 100));
    var hitsToKill = Math.max(1, area.hp / Math.max(1, avgHit));
    var secPerKill = Math.max(1, hitsToKill / Math.max(0.5, hitsPerSec));
    var killsPerMin = isHunting ? Math.min(60, 60 / secPerKill) : 0;

    var combatBaseExpPerMin = 0;
    var combatExpPerMin = 0;
    var combatBaseGoldPerMin = 0;
    var combatGoldPerMin = 0;

    // Support optional explicit idle_rate / offline overrides in lightweight payloads
    var idleRateObj = (w.idle_rate && typeof w.idle_rate === "object")
      ? w.idle_rate
      : ((w.offline && typeof w.offline === "object" && w.offline.exp_per_min != null) ? w.offline : null);

    if (isHunting) {
      if (idleRateObj && toNum(idleRateObj.exp_per_min, 0) > 0) {
        combatExpPerMin = toNum(idleRateObj.exp_per_min, 0);
        combatBaseExpPerMin = combatExpPerMin / expMult;
      } else if (toNum(zone.exp_per_hour, 0) > 0 && !Array.isArray(zone.areas)) {
        combatExpPerMin = toNum(zone.exp_per_hour, 0) / 60;
        combatBaseExpPerMin = combatExpPerMin / expMult;
        killsPerMin = Math.min(60, combatBaseExpPerMin / Math.max(1, area.exp));
      } else {
        combatBaseExpPerMin = area.exp * killsPerMin;
        combatExpPerMin = combatBaseExpPerMin * expMult;
      }

      if (idleRateObj && toNum(idleRateObj.gold_per_min, 0) > 0) {
        combatGoldPerMin = toNum(idleRateObj.gold_per_min, 0);
        combatBaseGoldPerMin = combatGoldPerMin / (1 + arrayGoldPct / 100);
      } else {
        combatBaseGoldPerMin = area.gold * killsPerMin;
        combatGoldPerMin = combatBaseGoldPerMin * (1 + arrayGoldPct / 100);
      }
    }

    // Decompose combat EXP bonus proportionally so breakdown sums exactly to expPerMin
    var combatBonusExpPerMin = Math.max(0, combatExpPerMin - combatBaseExpPerMin);
    var gearPlusRuneExpPct = Math.round((gearExpPct + runeExpPct) * 10) / 10;
    var nonArrayBonusPct = gearPlusRuneExpPct + intentBonusPct;
    var bonusWeightSum = arrayExpPct + nonArrayBonusPct;
    var arrayMultExpPerMin = bonusWeightSum > 0
      ? combatBonusExpPerMin * (arrayExpPct / bonusWeightSum)
      : 0;
    var gearAndIntentExpPerMin = Math.max(0, combatBonusExpPerMin - arrayMultExpPerMin);

    var dongfuPassiveExpPerMin = dfStats.passiveExpPerMin;
    var dongfuTotalExpPerMin = dongfuPassiveExpPerMin + arrayMultExpPerMin;
    var expPerMinRaw = Math.max(0, combatBaseExpPerMin + dongfuTotalExpPerMin + gearAndIntentExpPerMin);
    var combatBaseExpRounded = Math.round(combatBaseExpPerMin);
    var dongfuPassiveExpRounded = Math.round(dongfuPassiveExpPerMin);
    var arrayMultExpRounded = Math.round(arrayMultExpPerMin);
    var dongfuTotalExpRounded = dongfuPassiveExpRounded + arrayMultExpRounded;
    var gearAndIntentExpRounded = Math.round(gearAndIntentExpPerMin);
    var expPerMin = combatBaseExpRounded + dongfuTotalExpRounded + gearAndIntentExpRounded;
    var expPerMinForEta = expPerMinRaw > 0 ? expPerMinRaw : expPerMin;

    var dongfuPassiveGoldPerMin = dfStats.passiveGoldPerMin;
    var goldPerMin = Math.max(0, combatGoldPerMin + dongfuPassiveGoldPerMin);

    // Progression ETA: next layer & full realm (Layer 10 圆满)
    var isMaxedRealm = Boolean(asc.maxed) || (realmStage >= REALM_NAMES.length - 1 && realmLayer >= 10 && exp >= expNeed);
    var isAscensionReady = !isMaxedRealm && (Boolean(asc.ready) || (realmLayer >= 10 && exp >= expNeed));

    var nextLayerRemainingExp = Math.max(0, Math.ceil(expNeed - exp));
    var nextLayerEtaSec = null;
    var nextLayerEtaText = "--";

    if (isMaxedRealm) {
      nextLayerRemainingExp = 0;
      nextLayerEtaSec = 0;
      nextLayerEtaText = "已达巅峰圆满";
    } else if (isAscensionReady) {
      nextLayerRemainingExp = 0;
      nextLayerEtaSec = 0;
      nextLayerEtaText = "已圆满 · 可渡劫破境";
    } else if (nextLayerRemainingExp <= 0) {
      nextLayerEtaSec = 0;
      nextLayerEtaText = "即将突破";
    } else if (expPerMinForEta > 0) {
      nextLayerEtaSec = Math.max(1, Math.ceil((nextLayerRemainingExp / expPerMinForEta) * 60));
      nextLayerEtaText = formatEta(nextLayerEtaSec);
    } else {
      nextLayerEtaSec = null;
      nextLayerEtaText = "暂未产出";
    }

    var fullRealmRemainingExp = nextLayerRemainingExp;
    if (!isMaxedRealm && !isAscensionReady && realmLayer < 10) {
      for (var l = realmLayer + 1; l <= 10; l++) {
        fullRealmRemainingExp += calcExpNeed(realmStage, l);
      }
    }
    var fullRealmEtaSec = null;
    var fullRealmEtaText = "--";
    if (isMaxedRealm) {
      fullRealmRemainingExp = 0;
      fullRealmEtaSec = 0;
      fullRealmEtaText = "已达巅峰圆满";
    } else if (isAscensionReady || fullRealmRemainingExp <= 0) {
      fullRealmRemainingExp = 0;
      fullRealmEtaSec = 0;
      fullRealmEtaText = "已圆满 · 可渡劫破境";
    } else if (expPerMinForEta > 0) {
      fullRealmEtaSec = Math.max(1, Math.ceil((fullRealmRemainingExp / expPerMinForEta) * 60));
      fullRealmEtaText = formatEta(fullRealmEtaSec);
    } else {
      fullRealmEtaSec = null;
      fullRealmEtaText = "暂未产出";
    }

    // Next sword forge ETA
    var forgeRemainingGold = Math.max(0, Math.ceil(forgeCost - gold));
    var nextForgeEtaSec = null;
    var nextForgeEtaText = "开启挂机后计算";
    var nextForgeShortText = "待开启挂机";
    if (forgeRemainingGold <= 0) {
      nextForgeEtaSec = 0;
      nextForgeEtaText = "立即可淬剑";
      nextForgeShortText = "立即可淬";
    } else if (goldPerMin > 0) {
      nextForgeEtaSec = Math.max(1, Math.ceil((forgeRemainingGold / goldPerMin) * 60));
      var forgeEtaFmt = formatEta(nextForgeEtaSec);
      nextForgeEtaText = "灵金" + forgeEtaFmt + "可淬剑";
      nextForgeShortText = forgeEtaFmt + "可淬";
    }

    // Power breakdown
    var atkText = dcMin === dcMax ? formatNum(dcMax) : (formatNum(dcMin) + "-" + formatNum(dcMax));
    var powerBreakdown = {
      power: power,
      atkMin: Math.round(dcMin),
      atkMax: Math.round(dcMax),
      atkText: atkText,
      hp: maxHp,
      critRate: Math.round(critRate * 10) / 10,
      critDmg: Math.round(critDmg * 10) / 10,
      atkSpeed: Math.round(atkSpeed * 10) / 10,
      lifesteal: Math.round(lifesteal * 10) / 10,
      dongfuCombatPct: Math.round(dongfuCombatPct),
      labels: [
        { key: "atk", label: "攻击", value: atkText },
        { key: "hp", label: "气血", value: formatNum(maxHp) },
        { key: "critRate", label: "暴击率", value: (Math.round(critRate * 10) / 10) + "%" },
        { key: "critDmg", label: "爆伤", value: (Math.round(critDmg * 10) / 10) + "%" },
        { key: "atkSpeed", label: "攻速", value: "+" + (Math.round(atkSpeed * 10) / 10) + "%" },
        { key: "dongfuCombatPct", label: "洞府战力阵加成", value: "+" + Math.round(dongfuCombatPct) + "%" },
      ],
    };

    // Smart Tip (strict dynamic priority, concise <= 22 Chinese chars)
    var equipRec = analyzeEquipRecommend(w);
    var smartTip = "";
    var smartTipTag = "建议";
    var smartTipAlert = false;

    if (isAscensionReady) {
      smartTip = "修为已圆满 · 立即渡劫破境";
      smartTipTag = "破境";
      smartTipAlert = true;
    } else if (dfStats.emptySlots > 0) {
      smartTip = "洞府有 " + dfStats.emptySlots + " 个空阵位 · 速布【聚灵阵】";
      smartTipTag = "布阵";
      smartTipAlert = true;
    } else if (equipRec.count > 0) {
      smartTip = "有 " + equipRec.count + " 件高阶新装 · 一键换装提速";
      smartTipTag = "换装";
      smartTipAlert = true;
    } else if (forgeRemainingGold <= 0) {
      smartTip = "灵金已满 · 立即淬剑 +" + (forgeLv + 1);
      smartTipTag = "淬剑";
      smartTipAlert = true;
    } else if (dfStats.peiyuanPills > 0) {
      smartTip = "存有 " + dfStats.peiyuanPills + " 枚培元丹 · 服用增修为";
      smartTipTag = "服丹";
      smartTipAlert = false;
    } else if (!isHunting) {
      smartTip = "挂机已暂停 · 点击开启自动斩妖";
      smartTipTag = "挂机";
      smartTipAlert = true;
    } else if (isMaxedRealm) {
      smartTip = "已登巅峰 · 淬剑升阶并挑战剑冢";
      smartTipTag = "圆满";
      smartTipAlert = false;
    } else {
      smartTip = "升级【聚灵阵】或换高悟道法器提速";
      smartTipTag = "修行";
      smartTipAlert = false;
    }

    return {
      realmStage: realmStage,
      realmLayer: realmLayer,
      realmName: realmName,
      realmDisplay: realmDisplay,
      exp: Math.round(exp),
      expNeed: expNeed,
      expPct: Math.min(100, Math.round((exp / expNeed) * 1000) / 10),
      gold: Math.round(gold),
      spirit: Math.round(spirit),
      isHunting: isHunting,
      isAscensionReady: isAscensionReady,
      isMaxedRealm: isMaxedRealm,
      area: area,
      killsPerMin: Math.round(killsPerMin * 10) / 10,

      // EXP rate & breakdown
      expPerMin: expPerMin,
      expPerHour: Math.round(expPerMinForEta * 60),
      combatBaseExpPerMin: combatBaseExpRounded,
      combatExpPerMin: Math.round(combatExpPerMin),
      dongfuPassiveExpPerMin: dongfuPassiveExpRounded,
      arrayMultExpPerMin: arrayMultExpRounded,
      dongfuTotalExpPerMin: dongfuTotalExpRounded,
      gearAndIntentExpPerMin: gearAndIntentExpRounded,
      expBonusPct: expBonusPct,
      arrayExpPct: arrayExpPct,
      gearExpPct: gearExpPct,
      runeExpPct: runeExpPct,
      gearPlusRuneExpPct: gearPlusRuneExpPct,
      intentBonusPct: intentBonusPct,
      totalExpMultPct: totalExpMultPct,

      // Gold rate & Forge ETA
      goldPerMin: Math.round(goldPerMin),
      combatBaseGoldPerMin: Math.round(combatBaseGoldPerMin),
      combatGoldPerMin: Math.round(combatGoldPerMin),
      dongfuPassiveGoldPerMin: Math.round(dongfuPassiveGoldPerMin),
      arrayGoldPct: arrayGoldPct,
      forgeLv: forgeLv,
      forgeCost: forgeCost,
      forgeRemainingGold: forgeRemainingGold,
      nextForgeEtaSec: nextForgeEtaSec,
      nextForgeEtaText: nextForgeEtaText,
      nextForgeShortText: nextForgeShortText,

      // Layer & Realm ETA
      nextLayerRemainingExp: nextLayerRemainingExp,
      nextLayerEtaSec: nextLayerEtaSec,
      nextLayerEtaText: nextLayerEtaText,
      fullRealmRemainingExp: fullRealmRemainingExp,
      fullRealmEtaSec: fullRealmEtaSec,
      fullRealmEtaText: fullRealmEtaText,

      // Combat power & Dongfu summary
      powerBreakdown: powerBreakdown,
      dongfuSummary: dfStats,
      equipRecommend: equipRec,

      // Actionable optimization hint
      smartTip: smartTip,
      smartTipTag: smartTipTag,
      smartTipAlert: smartTipAlert,
    };
  }

  function renderCardHtml(world) {
    ensureStyles();
    var m = compute(world);

    var areaMeta = m.isHunting
      ? (m.area.map + " · " + formatNum(m.killsPerMin) + "只/分")
      : (m.area.map + " · 挂机暂停");

    var nextValClass = m.isAscensionReady ? "ca-cinnabar" : (m.isMaxedRealm ? "ca-gold" : "ca-jade");
    var nextSubText = m.isAscensionReady
      ? "前往【修行】渡劫破境"
      : (m.isMaxedRealm
        ? "已登鸿蒙巅峰"
        : (m.nextLayerRemainingExp > 0
          ? ("还差 " + formatNum(m.nextLayerRemainingExp) + " 修为")
          : "修为已满即将进境"));

    var fullValClass = m.isAscensionReady ? "ca-cinnabar" : "ca-gold";
    var fullSubText = (m.isAscensionReady || m.isMaxedRealm)
      ? "本境十层已圆满"
      : ("距十层圆满差 " + formatNum(m.fullRealmRemainingExp));

    var forgeSubText = m.nextForgeEtaSec === 0
      ? ("立即可淬 · 需 " + formatNum(m.forgeCost) + " 金")
      : (m.nextForgeShortText + " · 差 " + formatNum(m.forgeRemainingGold) + " 金");

    var bonusPill = m.expBonusPct > 0
      ? '<span class="ca-pill">+' + escapeHtml(formatNum(m.expBonusPct)) + "%</span>"
      : '<span class="ca-pill">100%</span>';

    var dongfuDetail = "灵脉 +" + formatNum(m.dongfuPassiveExpPerMin) + " · 聚灵 +" + formatNum(m.arrayExpPct) + "%";
    var gearDetail = "悟道 +" + formatNum(m.gearPlusRuneExpPct) + "% · 剑意 +" + formatNum(m.intentBonusPct) + "%";
    var combatDetail = m.isHunting ? ("约 " + formatNum(m.killsPerMin) + " 只/分") : "未挂机";

    var pb = m.powerBreakdown;
    var powerItems = [
      '<span class="ca-power-item">战力 <span class="ca-power-num">' + escapeHtml(formatNum(pb.power)) + "</span></span>",
      '<span class="ca-power-item">攻 <span class="ca-power-num">' + escapeHtml(pb.atkText) + "</span></span>",
      '<span class="ca-power-item">血 <span class="ca-power-num">' + escapeHtml(formatNum(pb.hp)) + "</span></span>",
      '<span class="ca-power-item">暴 <span class="ca-power-num">' + escapeHtml(pb.critRate) + "%/" + escapeHtml(pb.critDmg) + "%</span></span>",
      '<span class="ca-power-item">速 <span class="ca-power-num">+' + escapeHtml(pb.atkSpeed) + "%</span></span>",
    ];
    if (pb.dongfuCombatPct > 0) {
      powerItems.push('<span class="ca-power-item">阵法攻血 <span class="ca-power-num">+' + escapeHtml(pb.dongfuCombatPct) + "%</span></span>");
    }

    // 直观三联进度条：本层修为 / 本境十层 / 本命淬剑灵金
    var layerBarPct = m.isAscensionReady || m.isMaxedRealm ? 100 : clamp(m.expPct, 0, 100);
    var layerFillCls = m.isAscensionReady ? "is-red" : "is-jade";
    var layerRightHtml = m.isAscensionReady
      ? '<b class="ca-cinnabar">已满 · 立即破境</b>'
      : (m.isMaxedRealm
        ? '<b class="ca-gold">100% · 鸿蒙巅峰</b>'
        : (escapeHtml(formatNum(m.exp)) + "/" + escapeHtml(formatNum(m.expNeed)) + ' · <b class="ca-jade">' + escapeHtml(layerBarPct.toFixed(1)) + "%</b> · " + escapeHtml(m.nextLayerEtaText)));

    var realmProgressPct = m.isAscensionReady || m.isMaxedRealm
      ? 100
      : clamp(((Math.max(1, m.realmLayer) - 1 + (layerBarPct / 100)) / 10) * 100, 0, 100);
    var realmFillCls = m.isAscensionReady ? "is-red" : "is-gold";
    var realmRightHtml = (m.isAscensionReady || m.isMaxedRealm)
      ? '<b class="' + (m.isAscensionReady ? "ca-cinnabar" : "ca-gold") + '">10/10层 · 已圆满</b>'
      : (escapeHtml(m.realmLayer) + '/10层 · 圆满 <b class="ca-gold">' + escapeHtml(m.fullRealmEtaText) + "</b>");

    var forgeBarPct = m.forgeCost > 0 ? clamp((m.gold / m.forgeCost) * 100, 0, 100) : 100;
    var forgeFillCls = m.nextForgeEtaSec === 0 ? "is-gold" : "";
    var forgeRightHtml = m.nextForgeEtaSec === 0
      ? ('+' + escapeHtml(m.forgeLv) + '→+' + escapeHtml(m.forgeLv + 1) + ' · <b class="ca-gold">立即可淬</b>')
      : ('+' + escapeHtml(m.forgeLv) + '→+' + escapeHtml(m.forgeLv + 1) + ' · ' + escapeHtml(formatNum(m.gold)) + '/' + escapeHtml(formatNum(m.forgeCost)) + '金 · <b class="ca-gold">' + escapeHtml(m.nextForgeShortText) + "</b>");

    // 堆叠占比条（斩妖 / 洞府 / 法器悟道）
    var sumSrc = Math.max(1, m.combatBaseExpPerMin + m.dongfuTotalExpPerMin + m.gearAndIntentExpPerMin);
    var pctCombat = Math.round((m.combatBaseExpPerMin / sumSrc) * 100);
    var pctDongfu = Math.round((m.dongfuTotalExpPerMin / sumSrc) * 100);
    var pctGear = Math.max(0, 100 - pctCombat - pctDongfu);

    return [
      '<section class="ca-card" data-ca-stage="', m.realmStage, '" data-ca-layer="', m.realmLayer, '">',
      '  <div class="ca-head">',
      '    <div class="ca-head-left">',
      '      <span class="ca-title">修炼效率总览</span>',
      '      <span class="ca-realm-tag">', escapeHtml(m.realmDisplay), "</span>",
      "    </div>",
      '    <span class="ca-meta">', escapeHtml(areaMeta), "</span>",
      "  </div>",
      '  <div class="ca-bars">',
      '    <div class="ca-bar-item">',
      '      <div class="ca-bar-top"><span class="ca-bar-lbl">本层修为</span><span class="ca-bar-nums">', layerRightHtml, "</span></div>",
      '      <div class="ca-track"><div class="ca-fill ', layerFillCls, '" style="width:', layerBarPct.toFixed(1), '%"></div></div>',
      "    </div>",
      '    <div class="ca-bar-item">',
      '      <div class="ca-bar-top"><span class="ca-bar-lbl">本境圆满</span><span class="ca-bar-nums">', realmRightHtml, "</span></div>",
      '      <div class="ca-track"><div class="ca-fill ', realmFillCls, '" style="width:', realmProgressPct.toFixed(1), '%"></div></div>',
      "    </div>",
      '    <div class="ca-bar-item">',
      '      <div class="ca-bar-top"><span class="ca-bar-lbl">本命淬剑</span><span class="ca-bar-nums">', forgeRightHtml, "</span></div>",
      '      <div class="ca-track"><div class="ca-fill ', forgeFillCls, '" style="width:', forgeBarPct.toFixed(1), '%"></div></div>',
      "    </div>",
      "  </div>",
      '  <div class="ca-grid">',
      '    <div class="ca-kpi">',
      '      <div class="ca-kpi-label"><span class="ca-kpi-label-txt">修为效率</span>', bonusPill, "</div>",
      '      <div class="ca-kpi-val ca-jade">+', escapeHtml(formatNum(m.expPerMin)), '<span class="ca-kpi-unit">/分</span></div>',
      '      <div class="ca-kpi-sub">倍率 ', escapeHtml(m.totalExpMultPct), "% · 时产 ", escapeHtml(formatNum(m.expPerHour)), "</div>",
      "    </div>",
      '    <div class="ca-kpi">',
      '      <div class="ca-kpi-label"><span class="ca-kpi-label-txt">下层倒计时</span></div>',
      '      <div class="ca-kpi-val ', nextValClass, '">', escapeHtml(m.nextLayerEtaText), "</div>",
      '      <div class="ca-kpi-sub">', escapeHtml(nextSubText), "</div>",
      "    </div>",
      '    <div class="ca-kpi">',
      '      <div class="ca-kpi-label"><span class="ca-kpi-label-txt">圆满倒计时</span></div>',
      '      <div class="ca-kpi-val ', fullValClass, '">', escapeHtml(m.fullRealmEtaText), "</div>",
      '      <div class="ca-kpi-sub">', escapeHtml(fullSubText), "</div>",
      "    </div>",
      '    <div class="ca-kpi">',
      '      <div class="ca-kpi-label"><span class="ca-kpi-label-txt">灵金 / 淬剑</span></div>',
      '      <div class="ca-kpi-val ca-gold">+', escapeHtml(formatNum(m.goldPerMin)), '<span class="ca-kpi-unit">金/分</span></div>',
      '      <div class="ca-kpi-sub">', escapeHtml(forgeSubText), "</div>",
      "    </div>",
      "  </div>",
      '  <div class="ca-breakdown">',
      '    <div class="ca-stack-bar" title="修为来源占比">',
      '      <div class="ca-seg-combat" style="width:', pctCombat, '%"></div>',
      '      <div class="ca-seg-dongfu" style="width:', pctDongfu, '%"></div>',
      '      <div class="ca-seg-gear" style="width:', pctGear, '%"></div>',
      "    </div>",
      '    <div class="ca-row">',
      '      <span class="ca-row-label"><i class="ca-dot ca-dot-combat"></i>斩妖御剑<span class="ca-pct-tag">', pctCombat, "%</span></span>",
      '      <span class="ca-row-val"><strong class="ca-jade">+', escapeHtml(formatNum(m.combatBaseExpPerMin)), '/分</strong><span class="ca-row-detail">', escapeHtml(combatDetail), "</span></span>",
      "    </div>",
      '    <div class="ca-row">',
      '      <span class="ca-row-label"><i class="ca-dot ca-dot-dongfu"></i>洞府阵法<span class="ca-pct-tag">', pctDongfu, "%</span></span>",
      '      <span class="ca-row-val"><strong class="ca-gold">+', escapeHtml(formatNum(m.dongfuTotalExpPerMin)), '/分</strong><span class="ca-row-detail">', escapeHtml(dongfuDetail), "</span></span>",
      "    </div>",
      '    <div class="ca-row">',
      '      <span class="ca-row-label"><i class="ca-dot ca-dot-gear"></i>法器悟道<span class="ca-pct-tag">', pctGear, "%</span></span>",
      '      <span class="ca-row-val"><strong>+', escapeHtml(formatNum(m.gearAndIntentExpPerMin)), '/分</strong><span class="ca-row-detail">', escapeHtml(gearDetail), "</span></span>",
      "    </div>",
      "  </div>",
      '  <div class="ca-power-strip">', powerItems.join(""), "</div>",
      '  <div class="ca-tip', (m.smartTipAlert ? " ca-tip-alert" : ""), '">',
      '    <span class="ca-tip-tag">', escapeHtml(m.smartTipTag), "</span>",
      '    <span class="ca-tip-text">', escapeHtml(m.smartTip), "</span>",
      "  </div>",
      "</section>",
    ].join("");
  }

  function renderCompactLine(world) {
    ensureStyles();
    var m = compute(world);
    var rateHtml = '<b class="ca-jade">+' + escapeHtml(formatNum(m.expPerMin)) + "/分</b>";
    if (m.isAscensionReady) {
      return '<span class="ca-compact-line">' + rateHtml + ' · <b class="ca-cinnabar">十层圆满 · 可破境</b></span>';
    }
    if (m.isMaxedRealm) {
      return '<span class="ca-compact-line">' + rateHtml + ' · <b class="ca-gold">已登鸿蒙巅峰</b></span>';
    }
    if (m.nextLayerEtaSec === null) {
      return '<span class="ca-compact-line">' + rateHtml + ' · <span class="ca-muted">挂机暂停</span></span>';
    }
    var forgeTag = m.nextForgeEtaSec === 0 ? ' · <b class="ca-gold">可淬剑</b>' : "";
    return '<span class="ca-compact-line">' + rateHtml + ' · 下层 <b class="ca-jade">' + escapeHtml(m.nextLayerEtaText) + "</b>" + forgeTag + "</span>";
  }

  var api = {
    compute: compute,
    formatEta: formatEta,
    formatNum: formatNum,
    renderCardHtml: renderCardHtml,
    renderCompactLine: renderCompactLine,
    calcExpNeed: calcExpNeed,
    calcForgeCost: calcForgeCost,
    ensureStyles: ensureStyles,
  };

  if (typeof window !== "undefined") {
    window.CultivationAnalytics = api;
    ensureStyles();
  } else if (root && typeof root === "object") {
    root.CultivationAnalytics = api;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
