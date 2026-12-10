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
    "炼体境",
    "炼气境",
    "筑基境",
    "金丹境",
    "元婴境",
    "化神境",
    "炼虚境",
    "合体境",
    "大乘境",
    "渡劫境",
  ];

  var REALM_LAYERS = [9, 9, 9, 12, 15, 18, 18, 18, 18, 9];

  var LAYER_CN = [
    "一", "二", "三", "四", "五", "六", "七", "八", "九", "十",
    "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八",
  ];

  var EARLY_LAYER_EXPS = {
    0: [60, 90, 120, 160, 210, 260, 320, 380, 400],
    1: [100, 150, 200, 300, 450, 650, 900, 1200, 1600],
    2: [1200, 1600, 2100, 2700, 3400, 4200, 5000, 5400, 5500],
  };

  // Mirrors server/balance_config.py AREAS for resilient fallback when world.zone.areas is omitted
  var AREAS_FALLBACK = {
    "0:稻草人": { id: "0:稻草人", name: "枯木剑傀", map: "青竹山径", mob_realm: "炼体境·一层", mob_realm_stage: 0, hp: 59, exp: 1, gold: 1, elite: false, req_stage: 0 },
    "0:稻草人(精英)": { id: "0:稻草人(精英)", name: "百年槐灵(精英)", map: "青竹山径", mob_realm: "炼体境·三层", mob_realm_stage: 0, hp: 114, exp: 1, gold: 1, elite: true, req_stage: 0 },
    "0:蛤蟆": { id: "0:蛤蟆", name: "碧潭吞雾蟾", map: "墨溪浅滩", mob_realm: "炼体境·四层", mob_realm_stage: 0, hp: 77, exp: 1, gold: 1, elite: false, req_stage: 0 },
    "0:多钩猫": { id: "0:多钩猫", name: "幽影灵狸", map: "幽篁竹海", mob_realm: "炼体境·六层", mob_realm_stage: 0, hp: 87, exp: 1, gold: 1, elite: false, req_stage: 0 },
    "0:钉耙猫(精英)": { id: "0:钉耙猫(精英)", name: "赤爪山魈(精英)", map: "幽篁深处", mob_realm: "炼体境·七层", mob_realm_stage: 0, hp: 154, exp: 1, gold: 1, elite: true, req_stage: 0 },
    "0:毒蜘蛛": { id: "0:毒蜘蛛", name: "蚀骨玄蛛", map: "寒烟古谷", mob_realm: "炼体境·九层", mob_realm_stage: 0, hp: 102, exp: 1, gold: 1, elite: false, req_stage: 0 },
    "1:黑风妖卒": { id: "1:黑风妖卒", name: "黑风妖卒", map: "落霞山坡", mob_realm: "炼气境·五层", mob_realm_stage: 1, hp: 189, exp: 1, gold: 1, elite: false, req_stage: 1 },
    "2:古冢剑骨": { id: "2:古冢剑骨", name: "古冢剑骨", map: "残剑古冢", mob_realm: "筑基境·五层", mob_realm_stage: 2, hp: 447, exp: 3, gold: 3, elite: false, req_stage: 2 },
    "3:阴煞尸傀": { id: "3:阴煞尸傀", name: "阴煞尸傀", map: "寒渊禁地", mob_realm: "金丹境·六层", mob_realm_stage: 3, hp: 993, exp: 9, gold: 7, elite: false, req_stage: 3 },
    "4:赤炎古魔": { id: "4:赤炎古魔", name: "赤炎古魔", map: "焚天剑池", mob_realm: "元婴境·七层", mob_realm_stage: 4, hp: 3686, exp: 39, gold: 24, elite: true, req_stage: 4 },
    "5:太虚石魔": { id: "5:太虚石魔", name: "太虚石魔", map: "太虚裂隙", mob_realm: "化神境·八层", mob_realm_stage: 5, hp: 4536, exp: 96, gold: 45, elite: false, req_stage: 5 },
    "6:鸿蒙妖龙": { id: "6:鸿蒙妖龙", name: "鸿蒙妖龙", map: "鸿蒙剑墟", mob_realm: "炼虚境·九层", mob_realm_stage: 6, hp: 15649, exp: 396, gold: 154, elite: true, req_stage: 6 },
    "7:九霄雷灵": { id: "7:九霄雷灵", name: "九霄雷灵", map: "九霄雷池", mob_realm: "合体境·九层", mob_realm_stage: 7, hp: 17852, exp: 885, gold: 273, elite: false, req_stage: 7 },
    "8:太虚神傀": { id: "8:太虚神傀", name: "太虚神傀", map: "太虚星海", mob_realm: "大乘境·九层", mob_realm_stage: 8, hp: 34132, exp: 2634, gold: 645, elite: false, req_stage: 8 },
    "9:鸿蒙道影": { id: "9:鸿蒙道影", name: "鸿蒙道影", map: "鸿蒙天门", mob_realm: "渡劫境·五层", mob_realm_stage: 9, hp: 113497, exp: 10752, gold: 2145, elite: true, req_stage: 9 },
  };

  var STAGE_DEFAULT_AREA = [
    "0:稻草人",
    "1:黑风妖卒",
    "2:古冢剑骨",
    "3:阴煞尸傀",
    "4:赤炎古魔",
    "5:太虚石魔",
    "6:鸿蒙妖龙",
    "7:九霄雷灵",
    "8:太虚神傀",
    "9:鸿蒙道影",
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

  // Mirrors server/balance_config.py (sw60) slow-burn layer EXP
  function calcExpNeed(realmStage, subLayer) {
    var st = clampInt(realmStage, 0, REALM_NAMES.length - 1);
    var maxL = REALM_LAYERS[st] || 9;
    var sub = clampInt(subLayer, 1, maxL);
    if (EARLY_LAYER_EXPS[st]) {
      return EARLY_LAYER_EXPS[st][Math.min(EARLY_LAYER_EXPS[st].length - 1, sub - 1)];
    }
    var stageTotals = [2000, 5550, 31100, 180000, 960000, 4800000, 22000000, 95000000, 380000000, 1200000000];
    var total = stageTotals[st] || 180000;
    return Math.max(10, Math.round((total / maxL) * Math.pow(1.16, sub - Math.ceil(maxL / 2))));
  }

  // Mirrors server/balance_config.py calc_forge_cost
  function calcForgeCost(forgeLv) {
    var lv = Math.max(0, Math.floor(toNum(forgeLv, 0)));
    return Math.round(45 * Math.pow(1.16, Math.min(lv, 60)) + lv * 22);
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
      return "约 " + s + "秒";
    }
    if (s < 3600) {
      var m = Math.floor(s / 60);
      var remS = s % 60;
      return remS > 0 ? ("约 " + m + "分" + remS + "秒") : ("约 " + m + "分");
    }
    if (s < 86400) {
      var h = Math.floor(s / 3600);
      var remM = Math.floor((s % 3600) / 60);
      return remM > 0 ? ("约 " + h + "小时" + remM + "分") : ("约 " + h + "小时");
    }
    var d = Math.floor(s / 86400);
    if (d >= 30) {
      var mo = Math.floor(d / 30);
      var remD = d % 30;
      return remD > 0 ? ("约 " + mo + "月" + remD + "天") : ("约 " + mo + "月");
    }
    var remH = Math.floor((s % 86400) / 3600);
    return remH > 0 ? ("约 " + d + "天" + remH + "小时") : ("约 " + d + "天");
  }

  function formatRateNum(n) {
    var num = Number(n);
    if (!Number.isFinite(num)) return "0";
    var abs = Math.abs(num);
    if (abs >= 1e4 || (abs > 0 && abs < 1)) {
      return formatNum(num);
    }
    var sign = num < 0 ? "-" : "";
    return sign + String(Math.round(abs)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function formatCompactEta(seconds) {
    if (seconds === null || seconds === undefined) return "--";
    var num = Number(seconds);
    if (!Number.isFinite(num) || num < 0) return "--";
    if (num === 0) return "已就绪";
    var s = Math.max(1, Math.round(num));
    if (s < 60) {
      return "约" + s + "秒";
    }
    if (s < 3600) {
      var m = Math.floor(s / 60);
      var remS = s % 60;
      if (m >= 10 || remS === 0) return "约" + m + "分";
      return "约" + m + "分" + remS + "秒";
    }
    if (s < 86400) {
      var h = Math.floor(s / 3600);
      var remM = Math.floor((s % 3600) / 60);
      return remM > 0 ? ("约" + h + "小时" + remM + "分") : ("约" + h + "小时");
    }
    var d = Math.floor(s / 86400);
    if (d >= 30) {
      var mo = Math.floor(d / 30);
      var remD = d % 30;
      return remD > 0 ? ("约" + mo + "月" + remD + "天") : ("约" + mo + "月");
    }
    var remH = Math.floor((s % 86400) / 3600);
    return remH > 0 ? ("约" + d + "天" + remH + "小时") : ("约" + d + "天");
  }

  var BRUSH_FEIBAI_URI =
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 180 14' preserveAspectRatio='none'%3E" +
    "%3Cpath d='M0 2.4Q46 1.6 92 2.6T180 2.0' stroke='%23f6f2ea' stroke-opacity='0.28' stroke-width='0.9' fill='none'/%3E" +
    "%3Cpath d='M14 5.2Q64 4.5 116 5.6T176 4.8' stroke='%23f6f2ea' stroke-opacity='0.22' stroke-width='0.75' fill='none'/%3E" +
    "%3Cpath d='M0 7.9Q54 8.7 108 7.5T180 8.3' stroke='%230a0908' stroke-opacity='0.22' stroke-width='1.0' fill='none'/%3E" +
    "%3Cpath d='M24 10.6Q80 9.9 134 11.0T178 10.3' stroke='%23f6f2ea' stroke-opacity='0.24' stroke-width='0.75' fill='none'/%3E" +
    "%3Cpath d='M96 3.7H168M36 6.6H120M116 11.8H174' stroke='%23f6f2ea' stroke-opacity='0.32' stroke-width='0.55' stroke-linecap='round'/%3E" +
    "%3C/svg%3E\")";

  function ensureStyles() {
    if (typeof document === "undefined" || !document.head) return;
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
      ".ca-card{box-sizing:border-box;flex:0 0 auto;flex-shrink:0;width:100%;max-width:100%;margin-bottom:6px;overflow:hidden;background:var(--paper-solid,#f4f0e8);color:var(--ink,#1c1c1a);border:1px solid var(--line-strong,rgba(24,24,22,0.24));border-radius:3px;padding:8px 10px;font-family:\"PingFang SC\",\"Microsoft YaHei\",\"Microsoft YaHei UI\",\"Noto Sans SC\",system-ui,-apple-system,sans-serif;font-variant-numeric:tabular-nums;line-height:1.35;box-shadow:0 2px 6px rgba(18,18,16,0.05);}",
      ".ca-card *,.ca-card *::before,.ca-card *::after{box-sizing:border-box;}",
      ".ca-head{display:flex;align-items:center;justify-content:space-between;gap:6px;flex:0 0 auto;flex-shrink:0;padding-bottom:5px;margin-bottom:6px;border-bottom:1px solid var(--line,rgba(24,24,22,0.13));}",
      ".ca-head-left{display:flex;align-items:center;gap:5px;min-width:0;overflow:hidden;}",
      ".ca-title{font-size:12.5px;font-weight:700;color:var(--ink,#1c1c1a);letter-spacing:0.02em;white-space:nowrap;}",
      ".ca-realm-tag{font-size:10.5px;font-weight:600;color:var(--ink-2,#4a4843);background:rgba(28,28,26,0.05);border:1px solid rgba(28,28,26,0.16);border-radius:2px;padding:0 5px;line-height:1.5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}",
      ".ca-meta{font-size:10.5px;color:var(--ink-3,#7c786e);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex-shrink:1;min-width:0;}",
      ".ca-bars{display:flex;flex-direction:column;gap:6px;flex:0 0 auto;flex-shrink:0;padding:6px 8px;margin-bottom:6px;background:rgba(20,19,17,0.025);border:0.5px solid var(--line,rgba(20,19,17,0.14));border-radius:2px;}",
      ".ca-bar-row{display:grid;grid-template-columns:28px minmax(44px,1fr) auto;align-items:center;gap:7px;flex-shrink:0;}",
      ".ca-bar-lbl{font-size:11px;font-weight:700;color:var(--ink,#1c1c1a);white-space:nowrap;}",
      ".ca-bar-nums{font-size:10.5px;color:var(--ink-2,#4a4843);text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}",
      ".ca-bar-nums b{font-weight:700;}",
      ".ca-track,.ca-bar-track{position:relative;width:100%;height:7px;border-radius:2px;background:linear-gradient(90deg,rgba(20,19,17,0.08),rgba(20,19,17,0.045) 55%,rgba(20,19,17,0.09));border:1px solid rgba(20,19,17,0.24);border-left:1.5px solid rgba(20,19,17,0.42);border-right:1.5px solid rgba(20,19,17,0.42);box-shadow:inset 0 1px 2px rgba(14,13,12,0.12);overflow:hidden;flex-shrink:0;}",
      ".ca-fill,.ca-bar-fill{position:relative;height:100%;border-radius:1px 6px 2px 1px / 1px 50% 35% 1px;background-color:#1a1917;background-image:" + BRUSH_FEIBAI_URI + ",linear-gradient(90deg,#1a1917 0%,#38342e 62%,#565047 100%);background-size:100% 100%,100% 100%;background-repeat:no-repeat;box-shadow:1px 0 4px rgba(14,13,12,0.28);transition:width 0.22s ease;}",
      ".ca-fill::after,.ca-bar-fill::after{content:'';position:absolute;top:0;right:-1px;width:6px;height:100%;background:linear-gradient(90deg,transparent 0%,rgba(246,242,234,0.26) 55%,rgba(14,13,12,0.24) 100%);border-radius:0 5px 2px 0;pointer-events:none;}",
      ".ca-fill.is-jade,.ca-bar-fill.is-jade{background-color:#22433a;background-image:" + BRUSH_FEIBAI_URI + ",linear-gradient(90deg,#22433a 0%,#355d51 74%,#436e61 100%);}",
      ".ca-fill.is-gold,.ca-bar-fill.is-gold{background-color:#5e4923;background-image:" + BRUSH_FEIBAI_URI + ",linear-gradient(90deg,#5e4923 0%,#876b37 74%,#9e7f44 100%);}",
      ".ca-fill.is-red,.ca-bar-fill.is-red{background-color:#7a2216;background-image:" + BRUSH_FEIBAI_URI + ",linear-gradient(90deg,#7a2216 0%,#a8321f 74%,#bc422d 100%);}",
      ".ca-rate-strip{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;flex:0 0 auto;flex-shrink:0;margin-bottom:6px;}",
      ".ca-rate-cell{min-width:0;flex:0 0 auto;flex-shrink:0;overflow:hidden;background:rgba(20,19,17,0.025);border:0.5px solid var(--line,rgba(20,19,17,0.14));border-radius:2px;padding:5px 7px;display:flex;flex-direction:column;gap:1px;}",
      ".ca-rate-lbl{display:flex;align-items:center;justify-content:space-between;gap:3px;font-size:10.5px;color:var(--ink-3,#7c786e);white-space:nowrap;overflow:hidden;}",
      ".ca-rate-val{font-size:13.5px;font-weight:700;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--ink,#1c1c1a);}",
      ".ca-pill{font-size:9.5px;font-weight:600;color:#22433a;background:rgba(34,67,58,0.09);border:1px solid rgba(34,67,58,0.24);border-radius:2px;padding:0 3px;line-height:1.4;flex-shrink:0;}",
      ".ca-src-inline{display:flex;flex-direction:column;gap:4px;flex:0 0 auto;flex-shrink:0;}",
      ".ca-stack-bar{display:flex;width:100%;height:7px;flex:0 0 auto;flex-shrink:0;border-radius:2px;overflow:hidden;background:linear-gradient(90deg,rgba(20,19,17,0.08),rgba(20,19,17,0.045) 55%,rgba(20,19,17,0.09));border:1px solid rgba(20,19,17,0.24);border-left:1.5px solid rgba(20,19,17,0.42);border-right:1.5px solid rgba(20,19,17,0.42);box-shadow:inset 0 1px 2px rgba(14,13,12,0.12);}",
      ".ca-seg-combat{background-color:#22433a;background-image:" + BRUSH_FEIBAI_URI + ",linear-gradient(90deg,#22433a 0%,#355d51 100%);background-size:100% 100%;height:100%;box-shadow:inset -1px 0 0 rgba(244,240,232,0.48);}",
      ".ca-seg-dongfu{background-color:#5e4923;background-image:" + BRUSH_FEIBAI_URI + ",linear-gradient(90deg,#5e4923 0%,#876b37 100%);background-size:100% 100%;height:100%;box-shadow:inset -1px 0 0 rgba(244,240,232,0.48);}",
      ".ca-seg-gear{background-color:#1a1917;background-image:" + BRUSH_FEIBAI_URI + ",linear-gradient(90deg,#1a1917 0%,#38342e 65%,#565047 100%);background-size:100% 100%;height:100%;}",
      ".ca-src-legend{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-shrink:0;font-size:10.5px;color:var(--ink-2,#4a4843);white-space:nowrap;overflow:hidden;}",
      ".ca-src-item{display:inline-flex;align-items:center;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}",
      ".ca-src-item b{font-weight:700;margin-left:2px;}",
      ".ca-dot{display:inline-block;width:6px;height:6px;border-radius:1px;margin-right:4px;flex-shrink:0;}",
      ".ca-dot-combat{background:#2d5349;}",
      ".ca-dot-dongfu{background:#7a5e2e;}",
      ".ca-dot-gear{background:#38342e;}",
      ".ca-jade{color:#255d4f !important;}",
      ".ca-gold{color:#8a611c !important;}",
      ".ca-cinnabar{color:#9e3026 !important;}",
      ".ca-muted{color:var(--ink-3,#7c786e);}",
      ".ca-compact-line{display:inline-flex;align-items:center;flex-wrap:wrap;gap:3px;max-width:100%;font-size:11.5px;line-height:1.35;color:var(--ink-2,#4a4843);font-variant-numeric:tabular-nums;}",
      ".ca-compact-line b{font-weight:700;}",
      "@media (max-width:390px){.ca-card{padding:7px 8px;}.ca-bar-row{grid-template-columns:26px minmax(36px,1fr) auto;gap:5px;}.ca-rate-cell{padding:4px 5px;}.ca-rate-val{font-size:12.5px;}.ca-src-legend{font-size:10px;}}",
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
    var mobRealm = String(found.mob_realm || (fieldMob && (fieldMob.realm_name || fieldMob.mob_realm)) || found.lv || "淬皮境·一层");
    var mobRealmStage = clampInt(
      found.mob_realm_stage != null ? found.mob_realm_stage
        : (fieldMob && fieldMob.realm_stage != null ? fieldMob.realm_stage : (found.req_stage != null ? found.req_stage : realmStage)),
      0,
      REALM_NAMES.length - 1
    );

    return {
      id: String(found.id || areaId || "0:稻草人"),
      name: mobName,
      map: mapName,
      mob_realm: mobRealm,
      mob_realm_stage: mobRealmStage,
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

    // Realm stage (0..9) & layer (1..10)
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
    var maxLayerForStage = REALM_LAYERS[realmStage] || 9;
    var realmLayer = clampInt(
      asc.sub_layer != null ? asc.sub_layer
        : (w.realm_layer != null ? w.realm_layer
          : (w.sub_layer != null ? w.sub_layer
            : (selfObj.sub_layer != null ? selfObj.sub_layer : derivedLayer))),
      1,
      maxLayerForStage
    );

    var realmName = REALM_NAMES[realmStage] || "炼体境";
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

    // Area & combat kill rate (matches server/app.py snapshot() grounded 8-16 只/分 cadence)
    var zone = (w.zone && typeof w.zone === "object") ? w.zone : {};
    var isHunting = (typeof zone.hunting === "boolean") ? zone.hunting : true;
    var area = resolveArea(w, realmStage);

    var critMultAvg = Math.max(0.5, (critDmg - 100) / 100);
    var avgHit = (dcMin + dcMax) * 0.5 * (1 + critMultAvg * (critRate / 100));
    var hitsPerSec = (1 / 1.6) * (1 + Math.min(0.85, atkSpeed / 160));
    var hitsToKill = Math.max(1, area.hp / Math.max(1, avgHit));
    var secPerKill = Math.max(3.75, 2.8 + hitsToKill / Math.max(0.4, hitsPerSec));
    var killsPerMin = isHunting ? Math.min(16, 60 / secPerKill) : 0;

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
        killsPerMin = Math.min(16, combatBaseExpPerMin / Math.max(1, area.exp));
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

    // Prefer Single Source of Truth backend analytics (world.analytics) when available
    var srvAn = (w.analytics && typeof w.analytics === "object") ? w.analytics : null;
    if (srvAn && toNum(srvAn.exp_per_hr, 0) > 0) {
      expPerMinRaw = toNum(srvAn.exp_per_hr, 0) / 60;
      expPerMin = Math.max(1, Math.round(expPerMinRaw));
      expPerMinForEta = expPerMinRaw;
      goldPerMin = toNum(srvAn.gold_per_hr, 0) / 60;
      killsPerMin = toNum(srvAn.kills_per_min, killsPerMin);
    }

    // Progression ETA: next layer & full realm (dynamic layers per realm)
    var isMaxedRealm = Boolean(asc.maxed) || (realmStage >= REALM_NAMES.length - 1 && realmLayer >= maxLayerForStage && exp >= expNeed);
    var isAscensionReady = !isMaxedRealm && (Boolean(asc.ready) || (realmLayer >= maxLayerForStage));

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
    } else if (srvAn && toNum(srvAn.eta_layer_sec, 0) > 0) {
      nextLayerEtaSec = Math.round(toNum(srvAn.eta_layer_sec, 0));
      nextLayerEtaText = formatEta(nextLayerEtaSec);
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
    if (!isMaxedRealm && !isAscensionReady && realmLayer < maxLayerForStage) {
      for (var l = realmLayer + 1; l < maxLayerForStage; l++) {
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
    } else if (srvAn && toNum(srvAn.eta_realm_sec, 0) > 0) {
      fullRealmEtaSec = Math.round(toNum(srvAn.eta_realm_sec, 0));
      fullRealmEtaText = formatEta(fullRealmEtaSec);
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
      : (m.area.map + " · 已暂停");

    // 1. 本层进度条
    var layerBarPct = (m.isAscensionReady || m.isMaxedRealm) ? 100 : clamp(m.expPct, 0, 100);
    var layerFillCls = m.isAscensionReady ? "is-red" : (m.isMaxedRealm ? "is-gold" : "is-jade");
    var layerRightHtml = m.isAscensionReady
      ? '<b class="ca-cinnabar">已圆满 · 可破境</b>'
      : (m.isMaxedRealm
        ? '<b class="ca-gold">100% · 已圆满</b>'
        : (m.nextLayerEtaSec === 0
          ? '<b class="ca-jade">100%</b> · 即将进境'
          : (m.nextLayerEtaSec === null
            ? ('<b class="ca-jade">' + Math.round(layerBarPct) + '%</b> · 已暂停')
            : ('<b class="ca-jade">' + Math.round(layerBarPct) + '%</b> · ' + escapeHtml(formatCompactEta(m.nextLayerEtaSec))))));
    var layerTitle = "本层修为 " + formatNum(m.exp) + " / " + formatNum(m.expNeed);

    // 2. 圆满进度条
    var realmProgressPct = (m.isAscensionReady || m.isMaxedRealm)
      ? 100
      : clamp(((Math.max(1, m.realmLayer) - 1 + (layerBarPct / 100)) / 10) * 100, 0, 100);
    var realmFillCls = m.isAscensionReady ? "is-red" : "is-gold";
    var realmRightHtml = (m.isAscensionReady || m.isMaxedRealm)
      ? '<b class="' + (m.isAscensionReady ? "ca-cinnabar" : "ca-gold") + '">10/10层 · 已圆满</b>'
      : (m.fullRealmEtaSec === null
        ? (escapeHtml(m.realmLayer) + "/10层 · 已暂停")
        : (escapeHtml(m.realmLayer) + '/10层 · <b class="ca-gold">' + escapeHtml(formatCompactEta(m.fullRealmEtaSec)) + "</b>"));
    var realmTitle = (m.isAscensionReady || m.isMaxedRealm)
      ? "本境十层已圆满"
      : ("距十层圆满差 " + formatNum(m.fullRealmRemainingExp) + " 修为");

    // 3. 淬剑进度条
    var forgeBarPct = m.forgeCost > 0 ? clamp((m.gold / m.forgeCost) * 100, 0, 100) : 100;
    var forgeFillCls = m.nextForgeEtaSec === 0 ? "is-gold" : "";
    var forgePrefix = "+" + escapeHtml(m.forgeLv) + "→+" + escapeHtml(m.forgeLv + 1);
    var forgeRightHtml = m.nextForgeEtaSec === 0
      ? (forgePrefix + ' · <b class="ca-gold">立即可淬</b>')
      : (m.nextForgeEtaSec === null
        ? (forgePrefix + " · 已暂停")
        : (forgePrefix + ' · <b class="ca-gold">' + escapeHtml(formatCompactEta(m.nextForgeEtaSec)) + "</b>"));
    var forgeTitle = "灵金 " + formatNum(m.gold) + " / " + formatNum(m.forgeCost);

    // 效率加成徽章
    var bonusPill = m.expBonusPct > 0
      ? '<span class="ca-pill">+' + escapeHtml(formatNum(m.expBonusPct)) + "%</span>"
      : "";

    // 堆叠来源占比（斩妖 / 洞府 / 悟道）
    var sumSrc = Math.max(1, m.combatBaseExpPerMin + m.dongfuTotalExpPerMin + m.gearAndIntentExpPerMin);
    var pctCombat = Math.round((m.combatBaseExpPerMin / sumSrc) * 100);
    var pctDongfu = Math.round((m.dongfuTotalExpPerMin / sumSrc) * 100);
    var pctGear = Math.max(0, 100 - pctCombat - pctDongfu);

    var titleCombat = "斩妖 +" + formatNum(m.combatBaseExpPerMin) + "/分";
    var titleDongfu = "洞府 +" + formatNum(m.dongfuTotalExpPerMin) + "/分（灵脉 +" + formatNum(m.dongfuPassiveExpPerMin) + " · 聚灵 +" + formatNum(m.arrayExpPct) + "%）";
    var titleGear = "悟道 +" + formatNum(m.gearAndIntentExpPerMin) + "/分（法器/剑篆 +" + formatNum(m.gearPlusRuneExpPct) + "% · 剑意 +" + formatNum(m.intentBonusPct) + "%）";

    return [
      '<section class="ca-card" data-ca-stage="', m.realmStage, '" data-ca-layer="', m.realmLayer, '">',
      '  <div class="ca-head">',
      '    <div class="ca-head-left">',
      '      <span class="ca-title">修炼效率</span>',
      '      <span class="ca-realm-tag">', escapeHtml(m.realmDisplay), "</span>",
      "    </div>",
      '    <span class="ca-meta">', escapeHtml(areaMeta), "</span>",
      "  </div>",
      '  <div class="ca-bars">',
      '    <div class="ca-bar-row" title="', escapeHtml(layerTitle), '">',
      '      <span class="ca-bar-lbl">本层</span>',
      '      <div class="ca-track"><div class="ca-fill ', layerFillCls, '" style="width:', layerBarPct.toFixed(1), '%"></div></div>',
      '      <span class="ca-bar-nums">', layerRightHtml, "</span>",
      "    </div>",
      '    <div class="ca-bar-row" title="', escapeHtml(realmTitle), '">',
      '      <span class="ca-bar-lbl">圆满</span>',
      '      <div class="ca-track"><div class="ca-fill ', realmFillCls, '" style="width:', realmProgressPct.toFixed(1), '%"></div></div>',
      '      <span class="ca-bar-nums">', realmRightHtml, "</span>",
      "    </div>",
      '    <div class="ca-bar-row" title="', escapeHtml(forgeTitle), '">',
      '      <span class="ca-bar-lbl">淬剑</span>',
      '      <div class="ca-track"><div class="ca-fill ', forgeFillCls, '" style="width:', forgeBarPct.toFixed(1), '%"></div></div>',
      '      <span class="ca-bar-nums">', forgeRightHtml, "</span>",
      "    </div>",
      "  </div>",
      '  <div class="ca-rate-strip">',
      '    <div class="ca-rate-cell">',
      '      <div class="ca-rate-lbl"><span>修为/分</span>', bonusPill, "</div>",
      '      <div class="ca-rate-val ca-jade">+', escapeHtml(formatRateNum(m.expPerMin)), "</div>",
      "    </div>",
      '    <div class="ca-rate-cell">',
      '      <div class="ca-rate-lbl"><span>灵金/分</span></div>',
      '      <div class="ca-rate-val ca-gold">+', escapeHtml(formatRateNum(m.goldPerMin)), "</div>",
      "    </div>",
      '    <div class="ca-rate-cell">',
      '      <div class="ca-rate-lbl"><span>时产修为</span></div>',
      '      <div class="ca-rate-val">', escapeHtml(formatRateNum(m.expPerHour)), "</div>",
      "    </div>",
      "  </div>",
      '  <div class="ca-src-inline">',
      '    <div class="ca-stack-bar" title="修为来源占比">',
      '      <div class="ca-seg-combat" style="width:', pctCombat, '%"></div>',
      '      <div class="ca-seg-dongfu" style="width:', pctDongfu, '%"></div>',
      '      <div class="ca-seg-gear" style="width:', pctGear, '%"></div>',
      "    </div>",
      '    <div class="ca-src-legend">',
      '      <span class="ca-src-item" title="', escapeHtml(titleCombat), '"><i class="ca-dot ca-dot-combat"></i>斩妖<b class="ca-jade">', pctCombat, "%</b></span>",
      '      <span class="ca-src-item" title="', escapeHtml(titleDongfu), '"><i class="ca-dot ca-dot-dongfu"></i>洞府<b class="ca-gold">', pctDongfu, "%</b></span>",
      '      <span class="ca-src-item" title="', escapeHtml(titleGear), '"><i class="ca-dot ca-dot-gear"></i>悟道<b>', pctGear, "%</b></span>",
      "    </div>",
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
