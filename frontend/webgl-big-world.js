/* ==========================================================================
   SwordIdle · WebGL 3D-to-2D 国风水墨开放大世界动作引擎 (webgl-big-world.js)
   全屏 (100vw x 100vh) 3/4 视角水墨山海开放世界：
   - 120x120 宣纸起伏地貌 + 山峦等高墨韵 + 蜿蜒流淌墨溪 + 五大标志性地标
   - 360° 环绕远山水墨群峰 + 体积云雾带 + 随行飘落墨瓣
   - 自由御剑漫游 (WASD / 点击地面水纹寻路 / Shift 御风瞬步 / 自动巡山御剑)
   - 剑客 / 人剑合一主形态 + 4 把独立弹簧追踪 V 字护翼飞剑阵列
   - 18 只漫游妖群（含金墨聚宝蟾 / 玄甲魔将 / 裂魂墨影）+ 鼠标定向三段书法挥斩 / 万剑归宗 / 5阶剑灵绝技
   - 三档摸鱼节能模式 (0=60fps全彩水墨, 1=24fps淡雅低对比摸鱼模式, 2=老板键零GPU暂停)
   ========================================================================== */
(function (root) {
  'use strict';

  const THREE = root.THREE || null;

  /* --------------------------------------------------------------------------
     1. 开放世界常量、八大标志性地标（青云仙镇 + 七大野外秘境）与共享地形高度函数
     -------------------------------------------------------------------------- */
  const WORLD_RADIUS = 148;
  const GROUND_SIZE = 340;
  const TOWN_SAFE_RADIUS = 21.5;
  const MAX_MOBS = 28;

  const PEER_ROLE_SPECS = {
    aoe:    { role: 'aoe',    roleLabel: '群剑', skillName: '青莲剑雨', color: '#2b6b5c', callout: '⚔ 青莲剑雨', badgeColor: '#2b6b5c' },
    burst:  { role: 'burst',  roleLabel: '爆发', skillName: '赤霄烈斩', color: '#a93629', callout: '🔥 赤霄烈斩', badgeColor: '#a93629' },
    healer: { role: 'healer', roleLabel: '治疗', skillName: '青莲回春', color: '#2d8a68', callout: '✚ 青莲回春', badgeColor: '#2d8a68' },
    tank:   { role: 'tank',   roleLabel: '护盾', skillName: '玄墨护盾', color: '#b07d2b', callout: '🛡 玄墨护盾', badgeColor: '#b07d2b' },
  };
  const PEER_ROLE_ORDER = ['aoe', 'burst', 'healer', 'tank'];

  function resolvePeerRoleSpec(raw, idx) {
    if (raw && raw.role && PEER_ROLE_SPECS[raw.role]) {
      return PEER_ROLE_SPECS[raw.role];
    }
    const id = String((raw && raw.id) || '').toLowerCase();
    const nm = String((raw && raw.name) || '');
    if (id === 'npc_qinglian' || nm.indexOf('青莲') >= 0) return PEER_ROLE_SPECS.aoe;
    if (id === 'npc_chixiao' || nm.indexOf('赤霄') >= 0) return PEER_ROLE_SPECS.burst;
    if (id === 'npc_taixu' || nm.indexOf('太虚') >= 0) return PEER_ROLE_SPECS.healer;
    if (id === 'npc_baihe' || id === 'npc_xuanmo' || nm.indexOf('玄墨') >= 0 || nm.indexOf('白鹤') >= 0) return PEER_ROLE_SPECS.tank;
    return PEER_ROLE_SPECS[PEER_ROLE_ORDER[(idx || 0) % PEER_ROLE_ORDER.length]];
  }

  const DEFAULT_COOP_PEERS = [
    { id: 'npc_qinglian', name: '青莲剑子', realm: '金丹', role: 'aoe',    roleLabel: '群剑', skillName: '青莲剑雨', sword_shape: 'lotus',    is_yujian: true,  x:  7.5, z: -5.5, facing: 0.4,  color: '#2b6b5c', is_live: false },
    { id: 'npc_chixiao',  name: '赤霄散人', realm: '筑基', role: 'burst',  roleLabel: '爆发', skillName: '赤霄烈斩', sword_shape: 'heavy',    is_yujian: true,  x: -8.2, z: -4.8, facing: 2.3,  color: '#a93629', is_live: false },
    { id: 'npc_taixu',    name: '太虚道姑', realm: '凝丹', role: 'healer', roleLabel: '治疗', skillName: '青莲回春', sword_shape: 'bagua',    is_yujian: true,  x:  6.4, z:  7.2, facing: -1.1, color: '#2d8a68', is_live: false },
    { id: 'npc_baihe',    name: '玄墨剑客', realm: '炼气', role: 'tank',   roleLabel: '护盾', skillName: '玄墨护盾', sword_shape: 'classic',  is_yujian: false, x: -7.0, z:  6.5, facing: -2.4, color: '#b07d2b', is_live: false },
  ];

  const LANDMARKS = [
    { id: 'sanctum', name: '青云仙镇', short: '仙镇', x: 0,   z: 0,   territoryR: 22, color: '#2b6b5c', isTown: true,  reqStage: 0, tierTag: '安全区',       desc: '青云坊市 · 剑修主城', palette: { ground: '#c9c2b2', rim: '#2b6b5c', wash: '#dfd8c8' } },
    { id: 'bamboo',  name: '幽篁竹海', short: '竹海', x: 72,  z: -14, territoryR: 34, color: '#2d6e58', isTown: false, reqStage: 0, tierTag: '一阶 · 炼体', desc: '竹林剑傀与赤狐出没',   palette: { ground: '#5e8570', rim: '#245c48', wash: '#8cb09a' } },
    { id: 'stream',  name: '墨溪寒潭', short: '寒潭', x: -76, z: 14,  territoryR: 34, color: '#2f6587', isTown: false, reqStage: 1, tierTag: '二阶 · 炼气', desc: '墨潭巨蟾与水雾妖灵',   palette: { ground: '#4a7280', rim: '#265470', wash: '#759ba8' } },
    { id: 'tomb',    name: '古剑冢',   short: '剑冢', x: 0,   z: -86, territoryR: 34, color: '#a83226', isTown: false, reqStage: 2, tierTag: '三阶 · 筑基', desc: '剑冢白骨与剑灵残魂',   palette: { ground: '#5e4942', rim: '#873326', wash: '#80645a' } },
    { id: 'pillars', name: '太虚石阵', short: '石阵', x: 16,  z: 84,  territoryR: 34, color: '#6b3b94', isTown: false, reqStage: 3, tierTag: '四阶 · 金丹', desc: '玄甲石傀镇守古阵',     palette: { ground: '#706582', rim: '#543578', wash: '#968ba8' } },
    { id: 'crimson', name: '落霞赤谷', short: '赤谷', x: 88,  z: -76, territoryR: 34, color: '#b5442b', isTown: false, reqStage: 4, tierTag: '五阶 · 元婴', desc: '赤炎妖狐与焚天妖将',   palette: { ground: '#8f4c3a', rim: '#a13823', wash: '#b06d58' } },
    { id: 'frost',   name: '玄霜雪峰', short: '雪峰', x: -86, z: -74, territoryR: 34, color: '#476b8c', isTown: false, reqStage: 5, tierTag: '六阶 · 化神', desc: '玄霜冰灵与寒渊妖魔',   palette: { ground: '#b6c9d6', rim: '#3f6282', wash: '#d5e2eb' } },
    { id: 'lotus',   name: '青莲秘境', short: '秘境', x: -74, z: 82,  territoryR: 34, color: '#3b7a67', isTown: false, reqStage: 7, tierTag: '七阶 · 仙道', desc: '聚宝金蝉与妖莲守卫',   palette: { ground: '#4c8273', rim: '#276b58', wash: '#7aad9e' } },
  ];

  // 七条连接青云仙镇与七大野外秘境的青石古道与山麓支径（3D/2D/小地图共享单一真源）
  const WORLD_ROADS = [
    { biome: 'tomb',    from: [0.0,   -15.5], to: [0.0,   -74.0], freq: 5.6, amp: 2.4, phase: 0.55, halfW: 1.75, isBranch: false },
    { biome: 'bamboo',  from: [15.5,   -0.5], to: [62.0,  -12.0], freq: 5.2, amp: 2.3, phase: 1.72, halfW: 1.70, isBranch: false },
    { biome: 'stream',  from: [-15.5,   0.5], to: [-66.0,  12.0], freq: 5.0, amp: 2.3, phase: 2.95, halfW: 1.70, isBranch: false },
    { biome: 'pillars', from: [0.5,    15.5], to: [14.0,   72.0], freq: 5.4, amp: 2.2, phase: 4.15, halfW: 1.70, isBranch: false },
    { biome: 'crimson', from: [14.0,  -14.0], to: [78.0,  -66.0], freq: 5.8, amp: 2.6, phase: 0.92, halfW: 1.45, isBranch: true  },
    { biome: 'frost',   from: [-14.0, -14.0], to: [-76.0, -64.0], freq: 5.6, amp: 2.5, phase: 2.18, halfW: 1.45, isBranch: true  },
    { biome: 'lotus',   from: [-14.0,  14.0], to: [-64.0,  72.0], freq: 5.4, amp: 2.5, phase: 3.64, halfW: 1.45, isBranch: true  },
  ];
  const MINIMAP_ROADS = WORLD_ROADS.map((rd) => ({
    from: rd.from,
    to: rd.to,
    biome: rd.biome,
  }));

  const SPECIES_NAMES = {
    bamboo_puppet: '百年枯槐',
    flame_fox: '九尾赤狐',
    ink_toad: '吞雾巨蟾',
    spider_demon: '蚀骨玄蛛',
    boar_demon: '黑风妖彘',
    serpent_demon: '寒渊玄蛟',
    golem: '玄甲石傀',
    sword_ghost: '剑冢白骨',
    frost_wraith: '玄霜冰灵',
    lotus_demon: '妖莲魔将',
    treasure: '聚宝金蝉',
    shield: '玄甲魔将',
    split: '裂魂墨影',
    mini: '墨影分魂',
  };

  const SPECIAL_KINDS = ['treasure', 'shield', 'split'];
  const SPECIAL_LABELS = {
    treasure: '聚宝金蝉',
    shield: '玄甲魔将',
    split: '裂魂墨影',
  };
  const ORDINARY_SPECIES = [
    'bamboo_puppet', 'flame_fox', 'ink_toad', 'spider_demon',
    'boar_demon', 'serpent_demon', 'golem', 'sword_ghost',
    'frost_wraith', 'lotus_demon',
  ];

  const REALM_STAGE_NAMES = [
    '炼体', '炼气', '筑基', '金丹', '元婴',
    '化神', '炼虚', '合体', '大乘', '渡劫',
  ];

  const BIOME_REALM_PRESETS = {
    sanctum: { stage: 0, normal: '炼体三层', elite: '炼体圆满', mini: '炼体二层' },
    bamboo:  { stage: 0, normal: '炼体三层', elite: '炼体圆满', mini: '炼体二层' },
    stream:  { stage: 1, normal: '炼气四层', elite: '炼气圆满', mini: '炼气三层' },
    tomb:    { stage: 2, normal: '筑基五层', elite: '筑基圆满', mini: '筑基三层' },
    pillars: { stage: 3, normal: '金丹六层', elite: '金丹圆满', mini: '金丹四层' },
    crimson: { stage: 4, normal: '元婴七层', elite: '元婴圆满', mini: '元婴五层' },
    frost:   { stage: 5, normal: '化神八层', elite: '化神圆满', mini: '化神五层' },
    lotus:   { stage: 7, normal: '合体九层', elite: '合体圆满', mini: '合体六层' },
  };

  function formatMobRealmLabel(stage, isEliteOrBoss) {
    const idx = Math.max(0, Math.min(REALM_STAGE_NAMES.length - 1, Math.round(Number(stage) || 0)));
    const base = REALM_STAGE_NAMES[idx] || '炼体';
    if (isEliteOrBoss) return `${base}圆满`;
    const sub = idx === 0 ? '三层' : idx === 1 ? '四层' : idx === 2 ? '六层' : idx === 3 ? '七层' : idx === 4 ? '六层' : idx === 5 ? '七层' : '八层';
    return `${base}${sub}`;
  }

  function resolveMobRealmInfo(lm, opts = {}) {
    if (opts.isBoss) {
      const st = Math.max(0, Math.min(9, Math.round(Number(opts.bossRealmStage) || 0)));
      const nm = (opts.bossRealmName && String(opts.bossRealmName).trim()) || formatMobRealmLabel(st, true);
      return { realmStage: st, realmName: nm };
    }
    const preset = (lm && lm.id && BIOME_REALM_PRESETS[lm.id]) || BIOME_REALM_PRESETS.bamboo;
    const isEliteOrSpec = Boolean(opts.elite || opts.specialKind);
    const isMini = Boolean(opts.isMiniSplit);
    return {
      realmStage: preset.stage,
      realmName: isMini ? preset.mini : (isEliteOrSpec ? preset.elite : preset.normal),
    };
  }

  function createInitialExplorePois() {
    return [
      { id: 'town_forge',        kind: 'town_forge',  name: '炼剑坊',     x: -11, z: -10, color: '#9e3026', ready: true, cooldown: 0, drawer: 'cultivate', isTownBuilding: true,  biome: 'sanctum' },
      { id: 'town_dongfu',       kind: 'town_dongfu', name: '丹药阁',     x: 11,  z: -10, color: '#255d4f', ready: true, cooldown: 0, drawer: 'dongfu',    isTownBuilding: true,  biome: 'sanctum' },
      { id: 'town_bag',          kind: 'town_bag',    name: '藏宝楼',     x: -11, z: 10,  color: '#8a611c', ready: true, cooldown: 0, drawer: 'bag',       isTownBuilding: true,  biome: 'sanctum' },
      { id: 'town_warp',         kind: 'town_warp',   name: '山海传送阵', x: 11,  z: 10,  color: '#2e5077', ready: true, cooldown: 0, drawer: 'warp',      isTownBuilding: true,  biome: 'sanctum' },
      { id: 'town_ascend',       kind: 'town_ascend', name: '升仙台',     x: 0,   z: -22, color: '#9e3026', ready: true, cooldown: 0, drawer: 'ascend',    isTownBuilding: true,  biome: 'sanctum' },
      { id: 'poi_stele_bamboo',  kind: 'stele',       name: '古剑碑',     x: 64,  z: -22, color: '#2d6e58', ready: true, cooldown: 0, drawer: null,        isTownBuilding: false, biome: 'bamboo'  },
      { id: 'poi_stele_tomb',    kind: 'stele',       name: '古剑碑',     x: 8,   z: -78, color: '#a83226', ready: true, cooldown: 0, drawer: null,        isTownBuilding: false, biome: 'tomb'    },
      { id: 'poi_stele_pillars', kind: 'stele',       name: '古剑碑',     x: 24,  z: 76,  color: '#6b3b94', ready: true, cooldown: 0, drawer: null,        isTownBuilding: false, biome: 'pillars' },
      { id: 'poi_spring_stream', kind: 'spring',      name: '聚灵灵泉',   x: -68, z: 6,   color: '#2f6587', ready: true, cooldown: 0, drawer: null,        isTownBuilding: false, biome: 'stream'  },
      { id: 'poi_spring_frost',  kind: 'spring',      name: '聚灵灵泉',   x: -78, z: -66, color: '#476b8c', ready: true, cooldown: 0, drawer: null,        isTownBuilding: false, biome: 'frost'   },
      { id: 'poi_chest_crimson', kind: 'chest',       name: '秘境古箱',   x: 80,  z: -68, color: '#b5442b', ready: true, cooldown: 0, drawer: null,        isTownBuilding: false, biome: 'crimson' },
      { id: 'poi_chest_lotus',   kind: 'chest',       name: '秘境古箱',   x: -66, z: 74,  color: '#3b7a67', ready: true, cooldown: 0, drawer: null,        isTownBuilding: false, biome: 'lotus'   },
      { id: 'poi_chest_tomb',    kind: 'chest',       name: '秘境古箱',   x: -10, z: -94, color: '#a83226', ready: true, cooldown: 0, drawer: null,        isTownBuilding: false, biome: 'tomb'    },
    ];
  }

  function smoothstepJS(e0, e1, x) {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }

  /* --------------------------------------------------------------------------
     sw40 墨分五色调色：所有场景彩色向松烟暖墨灰收敛（≈42% 去饱和），
     仅高纯度朱砂红（血条 / 危险前摇 / 暴击）保留点睛；结果全部缓存，零每帧开销
     -------------------------------------------------------------------------- */
  const INK_CINNABAR = '#a8321f';
  const INK_TONE_AMT = 0.5;
  const _inkHexCache = new Map();
  const _inkCssCache = new Map();
  const _inkRgbOut = [0, 0, 0];

  function inkToneRgb(r, g, b, k) {
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const sat = mx > 0 ? (mx - mn) / mx : 0;
    let kk = k;
    // 朱砂点睛：高纯度朱红保留（仅轻收），其余彩色一律向墨灰靠拢
    if (sat > 0.5 && r > 110 && r > g * 2.0 && r > b * 2.0) {
      // 高纯朱红收敛为统一朱砂 #a8321f 色相（保留明度层次）
      const lr = (0.299 * r + 0.587 * g + 0.114 * b) / 83.1;
      r = r + (168 * lr - r) * 0.35;
      g = g + (50 * lr - g) * 0.35;
      b = b + (31 * lr - b) * 0.35;
      kk = k * 0.18;
    }
    const L = 0.299 * r + 0.587 * g + 0.114 * b;
    const gr = L * 1.018, gg = L, gb = L * 0.952; // 松烟暖墨灰（带宣纸暖调）
    _inkRgbOut[0] = Math.max(0, Math.min(255, Math.round(r + (gr - r) * kk)));
    _inkRgbOut[1] = Math.max(0, Math.min(255, Math.round(g + (gg - g) * kk)));
    _inkRgbOut[2] = Math.max(0, Math.min(255, Math.round(b + (gb - b) * kk)));
    return _inkRgbOut;
  }

  function _hex2(v) {
    return (v < 16 ? '0' : '') + v.toString(16);
  }

  function _parseHexInto(s) {
    // s 不含 '#'
    if (s.length === 3 || s.length === 4) {
      const r = parseInt(s[0] + s[0], 16), g = parseInt(s[1] + s[1], 16), b = parseInt(s[2] + s[2], 16);
      return (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) ? [r, g, b] : null;
    }
    if (s.length === 6 || s.length === 8) {
      const r = parseInt(s.slice(0, 2), 16), g = parseInt(s.slice(2, 4), 16), b = parseInt(s.slice(4, 6), 16);
      return (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) ? [r, g, b] : null;
    }
    return null;
  }

  function inkHex(hex, amt) {
    if (typeof hex !== 'string' || hex.charCodeAt(0) !== 35) return hex;
    const k = amt === undefined ? INK_TONE_AMT : amt;
    const key = k === INK_TONE_AMT ? hex : hex + '|' + k;
    const hit = _inkHexCache.get(key);
    if (hit) return hit;
    const rgb = _parseHexInto(hex.slice(1).trim());
    if (!rgb) return hex;
    const o = inkToneRgb(rgb[0], rgb[1], rgb[2], k);
    const out = '#' + _hex2(o[0]) + _hex2(o[1]) + _hex2(o[2]);
    if (_inkHexCache.size > 2048) _inkHexCache.clear();
    _inkHexCache.set(key, out);
    return out;
  }

  /* CSS 颜色字符串（#hex / rgb() / rgba()）墨阶化，其它（渐变名/关键字）原样返回 */
  function inkCss(str) {
    if (typeof str !== 'string') return str;
    const hit = _inkCssCache.get(str);
    if (hit !== undefined) return hit;
    let out = str;
    const c0 = str.charCodeAt(0);
    if (c0 === 35) {
      const s = str.slice(1).trim();
      const rgb = _parseHexInto(s);
      if (rgb) {
        const o = inkToneRgb(rgb[0], rgb[1], rgb[2], INK_TONE_AMT);
        if (s.length === 8) {
          out = `rgba(${o[0]},${o[1]},${o[2]},${(parseInt(s.slice(6, 8), 16) / 255).toFixed(3)})`;
        } else if (s.length === 4) {
          out = `rgba(${o[0]},${o[1]},${o[2]},${(parseInt(s[3] + s[3], 16) / 255).toFixed(3)})`;
        } else {
          out = '#' + _hex2(o[0]) + _hex2(o[1]) + _hex2(o[2]);
        }
      }
    } else if (c0 === 114 && (str.startsWith('rgb(') || str.startsWith('rgba('))) {
      const open = str.indexOf('(');
      const close = str.lastIndexOf(')');
      if (open > 0 && close > open) {
        const parts = str.slice(open + 1, close).split(',');
        if (parts.length >= 3) {
          const r = parseFloat(parts[0]), g = parseFloat(parts[1]), b = parseFloat(parts[2]);
          if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
            const o = inkToneRgb(r, g, b, INK_TONE_AMT);
            out = parts.length >= 4
              ? `rgba(${o[0]},${o[1]},${o[2]},${parts[3].trim()})`
              : `rgb(${o[0]},${o[1]},${o[2]})`;
          }
        }
      }
    }
    if (_inkCssCache.size > 6000) _inkCssCache.clear();
    _inkCssCache.set(str, out);
    return out;
  }

  /* 为 Canvas2D 上下文实例安装墨阶调色拦截（fillStyle / strokeStyle / shadowColor / 渐变色标），仅初始化时一次 */
  function inkify2D(c) {
    if (!c || c.__inkified) return c;
    try {
      const proto = Object.getPrototypeOf(c);
      const wrapProp = (name) => {
        const d = Object.getOwnPropertyDescriptor(proto, name);
        if (!d || !d.set || !d.get) return;
        Object.defineProperty(c, name, {
          configurable: true,
          enumerable: true,
          get() { return d.get.call(this); },
          set(v) { d.set.call(this, typeof v === 'string' ? inkCss(v) : v); },
        });
      };
      wrapProp('fillStyle');
      wrapProp('strokeStyle');
      wrapProp('shadowColor');
      const wrapGrad = (g) => {
        if (g && typeof g.addColorStop === 'function') {
          const add = g.addColorStop;
          g.addColorStop = function (o, col) { add.call(this, o, inkCss(col)); };
        }
        return g;
      };
      const crg = c.createRadialGradient;
      const clg = c.createLinearGradient;
      if (typeof crg === 'function') {
        c.createRadialGradient = function (x0, y0, r0, x1, y1, r1) { return wrapGrad(crg.call(this, x0, y0, r0, x1, y1, r1)); };
      }
      if (typeof clg === 'function') {
        c.createLinearGradient = function (x0, y0, x1, y1) { return wrapGrad(clg.call(this, x0, y0, x1, y1)); };
      }
      c.__inkified = true;
    } catch (e) { /* 拦截失败时保持原生上下文 */ }
    return c;
  }

  /* 与 GLSL 完全一致的蜿蜒墨溪中心线（自北向南穿过西谷并汇入 (-76, 14) 寒潭） */
  function streamCenterX(z) {
    return -75.5 + Math.sin((z - 14.0) * 0.042) * 7.8 + Math.sin(z * 0.020) * 2.4;
  }

  /* 预计算墨溪采样点（供小地图与世界地图精确同步绘制蜿蜒墨溪） */
  const STREAM_POINTS = [];
  for (let sz = -132; sz <= 132; sz += 8) {
    STREAM_POINTS.push({ x: Number(streamCenterX(sz).toFixed(2)), z: sz });
  }

  /* 计算七大野外秘境面向青云仙镇入口的「地界石碑」坐标（距秘境中心 ~28 单位，微微错开道路中线） */
  function computeRegionBoundarySteles() {
    const out = [];
    for (let i = 1; i < LANDMARKS.length; i++) {
      const lm = LANDMARKS[i];
      const dist = Math.hypot(lm.x, lm.z) || 1;
      const ux = lm.x / dist;
      const uz = lm.z / dist;
      const px = -uz;
      const pz = ux;
      const side = (i % 2 === 0) ? 1 : -1;
      const sx = lm.x - ux * 28.0 + px * 2.4 * side;
      const sz = lm.z - uz * 28.0 + pz * 2.4 * side;
      out.push({
        id: lm.id,
        name: lm.name,
        short: lm.short,
        tierTag: lm.tierTag,
        color: lm.color,
        x: sx,
        z: sz,
        ry: Math.atan2(-ux, -uz),
      });
    }
    return out;
  }
  const REGION_BOUNDARY_STELES = computeRegionBoundarySteles();

  /* 共享世界地形高度函数：主角、妖物、地标、剑阵与水纹严密贴合地面 */
  function terrainHeight(x, z) {
    const r = Math.hypot(x, z);
    let h = Math.sin(x * 0.052) * Math.cos(z * 0.052) * 1.15
          + Math.sin(x * 0.11 + z * 0.085) * 0.44;

    // 外圈山谷缓升，烘托辽阔山海盆地感 (r > 118)
    if (r > 118) {
      const rim = (r - 118) / 42;
      h += rim * rim * 2.8;
    }

    // 1. 青云仙镇 (0, 0) 宽敞平坦坊市广场 + 北门外升仙台 (0, -22) 平整石基
    const sanctumFlat = smoothstepJS(16.0, 24.5, r);
    h *= sanctumFlat;
    const dAscend = Math.hypot(x, z + 22);
    if (dAscend < 9.2) {
      const ascBlend = 1.0 - smoothstepJS(5.4, 9.2, dAscend);
      h *= (1.0 - ascBlend);
    }

    // 2. 古剑冢 (0, -86) 微隆古丘平台
    const dTomb = Math.hypot(x - 0, z + 86);
    if (dTomb < 21.0) {
      const blend = 1.0 - smoothstepJS(9.5, 21.0, dTomb);
      h = h * (1.0 - blend) + 0.94 * blend;
    }

    // 3. 幽篁竹海 (72, -14) 温润竹岭
    const dBamboo = Math.hypot(x - 72, z + 14);
    if (dBamboo < 22.0) {
      const blend = 1.0 - smoothstepJS(9.0, 22.0, dBamboo);
      h = h * (1.0 - blend) + (0.72 + Math.sin(x * 0.16) * 0.14) * blend;
    }

    // 4. 太虚石阵 (16, 84) 古朴石台
    const dPillars = Math.hypot(x - 16, z - 84);
    if (dPillars < 20.0) {
      const blend = 1.0 - smoothstepJS(9.0, 20.0, dPillars);
      h = h * (1.0 - blend) + 0.68 * blend;
    }

    // 5. 落霞赤谷 (88, -76) 赤岩高地
    const dCrimson = Math.hypot(x - 88, z + 76);
    if (dCrimson < 21.0) {
      const blend = 1.0 - smoothstepJS(9.0, 21.0, dCrimson);
      h = h * (1.0 - blend) + 0.98 * blend;
    }

    // 6. 玄霜雪峰 (-86, -74) 冰霜雪台
    const dFrost = Math.hypot(x + 86, z + 74);
    if (dFrost < 22.0) {
      const blend = 1.0 - smoothstepJS(9.0, 22.0, dFrost);
      h = h * (1.0 - blend) + 1.22 * blend;
    }

    // 7. 青莲秘境 (-74, 82) 灵莲瑶台
    const dLotus = Math.hypot(x + 74, z - 82);
    if (dLotus < 21.0) {
      const blend = 1.0 - smoothstepJS(9.0, 21.0, dLotus);
      h = h * (1.0 - blend) + 0.56 * blend;
    }

    // 8. 蜿蜒墨溪河床与 (-76, 14) 墨溪寒潭凹陷
    const dStream = Math.abs(x - streamCenterX(z));
    const dPond = Math.hypot(x + 76, z - 14);
    const streamDip = -0.58 * (1.0 - smoothstepJS(2.0, 5.8, dStream));
    const pondDip = -0.78 * (1.0 - smoothstepJS(5.4, 12.6, dPond));
    const waterDip = Math.min(streamDip, pondDip);
    h += waterDip * sanctumFlat;

    return h;
  }

  /* 升仙台三阶八角玉台落脚高程（主角走上/传送至升仙台时自然登阶而立） */
  function getAscensionStepHeight(x, z) {
    const d = Math.hypot(x, z + 22);
    if (d < 2.35) return 1.05;
    if (d < 3.65) return 0.70;
    if (d < 4.90) return 0.35;
    return 0;
  }

  /* --------------------------------------------------------------------------
     2. 自定义 GLSL 着色器（全部使用 precision highp float，杜绝精度冲突）
     -------------------------------------------------------------------------- */
  const WORLD_GROUND_VERT = `
    precision highp float;
    varying vec3 vWorldPos;
    varying vec3 vNormalW;
    varying float vElev;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vElev = wp.y;
      vNormalW = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const WORLD_GROUND_FRAG = `
    precision highp float;
    varying vec3 vWorldPos;
    varying vec3 vNormalW;
    varying float vElev;

    uniform float uTime;
    uniform float uDanger;
    uniform float uStealth;
    uniform float uStorm;
    uniform vec3 uFogColor;
    uniform vec3 uHeroPos;
    uniform vec2 uResolution;

    float hash21(vec2 p) {
      p = fract(p * vec2(127.1, 311.7));
      p += dot(p, p + 34.53);
      return fract(p.x * p.y);
    }

    float noise2(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float fbm(vec2 p) {
      float v = 0.5 * noise2(p);
      p = p * 2.06 + vec2(9.1, 5.7);
      v += 0.25 * noise2(p);
      return v * 1.3333;
    }

    float streamCenter(float z) {
      return -75.5 + sin((z - 14.0) * 0.042) * 7.8 + sin(z * 0.020) * 2.4;
    }

    // 有机断续湿墨疆界笔触（零额外 FBM：复用 splash / splashSub 绘出宋画疆界墨线）
    float frontierStroke(vec2 delta, float r, float targetR, float splash, float splashSub) {
      float ang = atan(delta.y, delta.x);
      float rW = r + (splashSub - 0.5) * 1.65 + sin(ang * 5.0) * 0.36;
      float band = smoothstep(0.98, 0.12, abs(rW - targetR));
      float dash = smoothstep(0.20, 0.74, sin(ang * 28.0 + splash * 2.4) * 0.5 + 0.5);
      float washHalo = smoothstep(2.6, 0.0, abs(rW - targetR)) * 0.26 * (0.45 + 0.55 * splash);
      return clamp(band * (0.34 + 0.66 * dash) + washHalo, 0.0, 1.0);
    }

    vec3 roadSample(vec2 p, vec2 a, vec2 b, float freq, float amp, float phase, float halfW) {
      vec2 ab = b - a;
      float len = length(ab);
      vec2 dir = ab / max(len, 0.001);
      vec2 nrm = vec2(-dir.y, dir.x);
      vec2 ap = p - a;
      float t = dot(ap, dir);
      float u = clamp(t / max(len, 0.001), 0.0, 1.0);
      float env = sin(u * 3.14159265);
      float sway = sin(u * freq + phase) * amp * env;
      float side = dot(ap, nrm) - sway;
      float endMask = smoothstep(-0.6, 2.1, t) * smoothstep(len + 0.6, len - 2.3, t);
      float edgeWear = (noise2(p * 1.15 + vec2(phase, -phase)) - 0.5) * 0.68;
      float dEdge = abs(side) + edgeWear;
      float mask = endMask * smoothstep(halfW + 0.65, halfW - 0.35, dEdge);
      return vec3(mask, t, side);
    }

    void main() {
      vec2 xz = vWorldPos.xz;
      float rOrigin = length(xz);

      // 1. 清润宋元泼墨山水色盘（以明净温润生宣留白为底，石绿/花青/松烟清透分层，绝不混泥发脏）
      vec3 paperBase    = mix(vec3(0.948, 0.928, 0.880), vec3(0.76, 0.68, 0.63), uDanger * 0.40);
      vec3 warmPaper    = mix(vec3(0.906, 0.878, 0.822), vec3(0.70, 0.60, 0.56), uDanger * 0.40);
      vec3 celadonWash  = mix(vec3(0.605, 0.722, 0.678), vec3(0.52, 0.44, 0.42), uDanger * 0.46);
      vec3 azuriteWash  = mix(vec3(0.415, 0.562, 0.592), vec3(0.40, 0.34, 0.36), uDanger * 0.46);
      vec3 pineInk      = mix(vec3(0.175, 0.252, 0.278), vec3(0.22, 0.17, 0.19), uDanger * 0.46);
      vec3 inkDark      = vec3(0.112, 0.145, 0.168);

      // 大笔舒展低频域扭曲泼墨场（大块流动墨韵，彻底告别高频噪点与泥泞斑块）
      vec2 q = vec2(fbm(xz * 0.024), fbm(xz * 0.024 + vec2(4.7, 1.9)));
      float splash = fbm(xz * 0.036 + q * 1.95);
      float splashSub = noise2(xz * 0.062 - q * 1.25 + vec2(3.1, -2.6));
      float nMacro = (q.x + q.y) * 0.5;
      vec3 N = normalize(vNormalW);
      float slope = clamp(1.0 - N.y, 0.0, 1.0);
      float ndl = dot(N, normalize(vec3(-0.46, 0.78, 0.48))) * 0.5 + 0.5;

      // 65% 明净宣纸留白基底，仅在舒展大笔处落清透水墨晕染
      vec3 col = mix(paperBase, warmPaper, smoothstep(0.36, 0.78, splashSub) * 0.36);

      // 仅两层清透大写意泼墨（淡石绿青晕 + 坡麓花青松烟浓墨），附一道细腻水彩“墨晕水痕”
      float townCalm = mix(0.12, 1.0, smoothstep(16.0, 30.0, rOrigin));
      float washField = splash * 0.66 + nMacro * 0.34;
      float broadCeladon = smoothstep(0.46, 0.76, washField) * townCalm;
      float broadAzurite = smoothstep(0.58, 0.84, washField + slope * 0.34) * townCalm;
      float slopeInk     = smoothstep(0.14, 0.44, slope) * smoothstep(0.34, 0.74, splash);
      float wetRim       = smoothstep(0.44, 0.485, washField) * smoothstep(0.545, 0.485, washField) * townCalm;

      col = mix(col, celadonWash, clamp(broadCeladon * 0.42, 0.0, 0.46));
      col = mix(col, azuriteWash, clamp(broadAzurite * 0.44, 0.0, 0.48));
      col = mix(col, pineInk,     clamp(slopeInk * 0.52 + broadAzurite * broadAzurite * 0.22, 0.0, 0.56));
      col = mix(col, mix(azuriteWash, pineInk, 0.42), wetRim * 0.24);

      // 舒朗大片宣纸“留白”呼吸带（保持整体明澈雅致）
      float liubaiPocket = smoothstep(0.50, 0.22, washField);
      col = mix(col, paperBase * 1.015, liubaiPocket * 0.62);

      // 极轻盈长笔势方向肌理（仅顺坡微现，绝不在平地产生脏噪点）
      vec2 brushRot = vec2(xz.x * 0.82 + xz.y * 0.57, -xz.x * 0.57 + xz.y * 0.82);
      float feibaiStreak = noise2(vec2(brushRot.x * 0.18 + q.x * 1.2, brushRot.y * 0.85 + q.y * 1.6));
      float feibaiLift = smoothstep(0.68, 0.92, feibaiStreak) * broadCeladon;
      col = mix(col, paperBase * 1.015, feibaiLift * 0.34);

      // 1B. 七道清润青石古道（温润浅石板 + 柔雅淡灰石缝，以明度自然引路）
      vec3 rdN  = roadSample(xz, vec2(0.0, -15.5),   vec2(0.0, -74.0),   5.6, 2.4, 0.55, 1.75);
      vec3 rdE  = roadSample(xz, vec2(15.5, -0.5),   vec2(62.0, -12.0),  5.2, 2.3, 1.72, 1.70);
      vec3 rdW  = roadSample(xz, vec2(-15.5, 0.5),   vec2(-66.0, 12.0),  5.0, 2.3, 2.95, 1.70);
      vec3 rdS  = roadSample(xz, vec2(0.5, 15.5),    vec2(14.0, 72.0),   5.4, 2.2, 4.15, 1.70);
      vec3 rdNE = roadSample(xz, vec2(14.0, -14.0),  vec2(78.0, -66.0),  5.8, 2.6, 0.92, 1.45);
      vec3 rdNW = roadSample(xz, vec2(-14.0, -14.0), vec2(-76.0, -64.0), 5.6, 2.5, 2.18, 1.45);
      vec3 rdSW = roadSample(xz, vec2(-14.0, 14.0),  vec2(-64.0, 72.0),  5.4, 2.5, 3.64, 1.45);
      vec3 rdBest = rdN;
      if (rdE.x > rdBest.x) rdBest = rdE;
      if (rdW.x > rdBest.x) rdBest = rdW;
      if (rdS.x > rdBest.x) rdBest = rdS;
      if (rdNE.x > rdBest.x) rdBest = rdNE;
      if (rdNW.x > rdBest.x) rdBest = rdNW;
      if (rdSW.x > rdBest.x) rdBest = rdSW;

      if (rdBest.x > 0.01) {
        float shoulder = smoothstep(0.01, 0.28, rdBest.x) * smoothstep(0.70, 0.24, rdBest.x);
        col = mix(col, mix(celadonWash * 0.88, azuriteWash * 0.92, splash), shoulder * 0.24);

        float stoneWear = noise2(xz * 1.4 + q * 0.6);
        float rowCoord = rdBest.y * 0.74 + (stoneWear - 0.5) * 0.10;
        float rowId = floor(rowCoord);
        float rowF = fract(rowCoord);
        float colCoord = rdBest.z * 0.66 + mod(rowId, 2.0) * 0.48 + (stoneWear - 0.5) * 0.10;
        float colId = floor(colCoord);
        float colF = fract(colCoord);
        float slabRand = hash21(vec2(rowId + 17.3, colId + 31.7));
        float gapW = 0.065 + 0.028 * stoneWear;
        float slabInside = smoothstep(0.0, gapW, min(rowF, 1.0 - rowF))
                         * smoothstep(0.0, gapW * 1.15, min(colF, 1.0 - colF));
        float brokenMask = smoothstep(0.12, 0.42, slabRand + rdBest.x * 0.52);
        vec3 slabLight = mix(vec3(0.920, 0.896, 0.844), vec3(0.842, 0.822, 0.774), slabRand);
        vec3 mortarCol = vec3(0.64, 0.63, 0.58);
        vec3 roadCol = mix(mortarCol, slabLight, mix(0.45, 1.0, slabInside * brokenMask));
        float roadFade = smoothstep(0.10, 0.74, rdBest.x) * 0.84;
        col = mix(col, roadCol, roadFade);
      }

      // 2. 八大秘境清透泼墨设色（每域从明净宣纸直接晕出单一主色调，留白中心 + 舒展外围泼墨，绝不叠脏）
      float biomeMaskMax = 0.0;

      // (a) 青云仙镇 (0, 0)：朗润素宣青石广坪 + 细雅柔石缝 + 极清雅太极墨环
      if (rOrigin < 24.5) {
        if (rOrigin < 19.2) {
          vec2 plazaWarp = xz + (q - 0.5) * 0.65;
          float townSq = smoothstep(17.5, 14.2, max(abs(plazaWarp.x), abs(plazaWarp.y)));
          float aveX = smoothstep(2.7, 1.35, abs(xz.y + (q.x - 0.5) * 0.35)) * smoothstep(17.8, 14.8, abs(xz.x));
          float aveZ = smoothstep(2.7, 1.35, abs(xz.x + (q.y - 0.5) * 0.35)) * smoothstep(17.8, 14.8, abs(xz.y));
          float plazaMask = clamp(max(townSq, max(aveX, aveZ)), 0.0, 1.0);
          if (plazaMask > 0.008) {
            float plazaRim = smoothstep(0.02, 0.24, plazaMask) * smoothstep(0.56, 0.24, plazaMask);
            col = mix(col, vec3(0.68, 0.66, 0.60), plazaRim * 0.22);

            vec2 pCoord = xz * 0.44 + (q - 0.5) * 0.06;
            float plazaRowId = floor(pCoord.y);
            pCoord.x += mod(plazaRowId, 2.0) * 0.5;
            vec2 tileId = floor(pCoord);
            vec2 tileF = fract(pCoord);
            float tileRand = hash21(tileId + vec2(11.3, 27.9));
            float seam = smoothstep(0.0, 0.055, min(tileF.x, 1.0 - tileF.x))
                       * smoothstep(0.0, 0.055, min(tileF.y, 1.0 - tileF.y));
            float softSeam = mix(0.72, 1.0, seam);
            vec3 paperStone = vec3(0.935, 0.914, 0.866);
            vec3 stoneVar = mix(paperStone * 0.955, paperStone * 1.015, tileRand * 0.7 + splashSub * 0.3);
            vec3 softMortar = vec3(0.76, 0.74, 0.68);
            vec3 flagCol = mix(softMortar, stoneVar, softSeam);
            col = mix(col, flagCol, smoothstep(0.02, 0.78, plazaMask) * 0.88);
          }

          if (rOrigin < 9.8) {
            float ang = atan(xz.y, xz.x);
            float rWarp = rOrigin + (splashSub - 0.5) * 0.65 + sin(ang * 3.0 + 0.6) * 0.16;
            float zenRing = smoothstep(0.36, 0.06, abs(rWarp - 6.2)) * (0.45 + 0.55 * splash);
            float centerPaper = smoothstep(6.2, 1.6, rWarp);
            col = mix(col, paperBase * 1.015, centerPaper * 0.65);
            col = mix(col, pineInk, clamp(zenRing * 0.42, 0.0, 0.46));
          }
        }
        float townBorderR = rOrigin + (splashSub - 0.5) * 0.45;
        float townPathRing = smoothstep(1.05, 0.18, abs(townBorderR - 20.2));
        if (townPathRing > 0.01) {
          float townAng = atan(xz.y, xz.x);
          float townDash = smoothstep(0.24, 0.76, sin(townAng * 32.0 + splash * 2.0) * 0.5 + 0.5);
          col = mix(col, vec3(0.30, 0.48, 0.42), townPathRing * (0.28 + 0.42 * townDash) * 0.42);
          biomeMaskMax = max(biomeMaskMax, townPathRing * 0.5);
        }
      }

      // (b) 古剑冢 (0, -86)：清冷黛青铁墨大笔扫晕 + 素宣留白空坪（清寂剑意，绝无棕泥发脏）
      vec2 vTomb = xz - vec2(0.0, -86.0);
      float dTomb = length(vTomb);
      if (dTomb < 40.0) {
        float tombMask = smoothstep(38.0, 11.0, dTomb + (splash - 0.5) * 7.0);
        float tombClearing = smoothstep(11.0, 3.8, dTomb + (splashSub - 0.5) * 4.5);
        vec3 tombPaper = vec3(0.936, 0.922, 0.888);
        vec3 slateMist = vec3(0.565, 0.625, 0.665);
        vec3 ironInk   = vec3(0.245, 0.315, 0.365);
        float tombSweep = smoothstep(0.24, 0.66, splash * 0.68 + nMacro * 0.32);
        float tombDeep  = smoothstep(0.52, 0.82, splash * 0.68 + nMacro * 0.32);
        float tombEdge  = smoothstep(0.42, 0.47, splash) * smoothstep(0.54, 0.47, splash);
        vec3 tombCol = mix(tombPaper, slateMist, tombSweep * 0.72);
        tombCol = mix(tombCol, ironInk, tombDeep * 0.68);
        tombCol = mix(tombCol, ironInk * 0.88, tombEdge * 0.24);
        tombCol = mix(tombCol, tombPaper, tombClearing * 0.54);
        col = mix(col, tombCol, tombMask * 0.88);
        float tombRing = frontierStroke(vTomb, dTomb, 34.2, splash, splashSub);
        col = mix(col, ironInk, tombRing * 0.28);
        biomeMaskMax = max(biomeMaskMax, tombMask);
      }

      // (c) 幽篁竹海 (72, -14)：明净生宣留白 + 清润石绿竹青大写意泼墨（张大千式清透翠墨山水）
      vec2 vBamboo = xz - vec2(72.0, -14.0);
      float dBamboo = length(vBamboo);
      if (dBamboo < 40.5) {
        float bmMask = smoothstep(38.5, 11.0, dBamboo + (splash - 0.5) * 7.2);
        float bmClearing = smoothstep(10.8, 3.8, dBamboo + (splashSub - 0.5) * 4.6);
        vec3 bmPaper = vec3(0.946, 0.932, 0.886);
        vec3 bmJadeLite = vec3(0.585, 0.742, 0.662);
        vec3 bmJadeDeep = vec3(0.225, 0.435, 0.365);
        float bmSweep = smoothstep(0.22, 0.64, splash * 0.66 + nMacro * 0.34);
        float bmDeep  = smoothstep(0.50, 0.80, splash * 0.66 + nMacro * 0.34);
        float bmRim   = smoothstep(0.42, 0.475, splash) * smoothstep(0.54, 0.475, splash);
        vec3 bmCol = mix(bmPaper, bmJadeLite, bmSweep * 0.76);
        bmCol = mix(bmCol, bmJadeDeep, bmDeep * 0.70);
        bmCol = mix(bmCol, bmJadeDeep * 0.84, bmRim * 0.26);
        bmCol = mix(bmCol, bmPaper, bmClearing * 0.52);
        col = mix(col, bmCol, bmMask * 0.88);
        float bmRing = frontierStroke(vBamboo, dBamboo, 34.2, splash, splashSub);
        col = mix(col, bmJadeDeep, bmRing * 0.26);
        biomeMaskMax = max(biomeMaskMax, bmMask);
      }

      // (d) 墨溪寒潭 (-76, 14)：月白浅滩宣纸透底 + 清澈花青潭域水彩晕染
      vec2 vStream = xz - vec2(-76.0, 14.0);
      float dStreamReg = length(vStream);
      if (dStreamReg < 40.0) {
        float stMask = smoothstep(38.0, 10.5, dStreamReg + (splash - 0.5) * 6.8);
        float shoalBand = smoothstep(19.0, 9.0, dStreamReg) * smoothstep(5.8, 11.5, dStreamReg);
        vec3 stPaper = vec3(0.945, 0.935, 0.902);
        vec3 stCyanLite = vec3(0.610, 0.745, 0.785);
        vec3 stCyanDeep = vec3(0.260, 0.440, 0.515);
        vec3 stCol = mix(stPaper, stCyanLite, smoothstep(0.30, 0.72, splash) * 0.72);
        stCol = mix(stCol, stCyanDeep, smoothstep(0.58, 0.85, splash) * 0.58);
        stCol = mix(stCol, stPaper, shoalBand * 0.74);
        float oldWaterLine = smoothstep(0.45, 0.08, abs(dStreamReg - 12.8 + (splash - 0.5) * 2.4));
        stCol = mix(stCol, stCyanDeep, oldWaterLine * 0.20);
        col = mix(col, stCol, stMask * 0.84);
        float stRing = frontierStroke(vStream, dStreamReg, 34.2, splash, splashSub);
        col = mix(col, stCyanDeep, stRing * 0.26);
        biomeMaskMax = max(biomeMaskMax, stMask);
      }

      // (e) 太虚石阵 (16, 84)：清雅烟紫淡墨外环 + 纯净无纹素白石坪
      vec2 vPillars = xz - vec2(16.0, 84.0);
      float dPillars = length(vPillars);
      if (dPillars < 40.0) {
        float pWarp = dPillars + (splashSub - 0.5) * 3.0;
        float pMask = smoothstep(37.6, 10.5, pWarp);
        float pClearing = smoothstep(14.5, 5.5, pWarp);
        float pTerraceInk = smoothstep(0.55, 0.08, abs(pWarp - 15.2)) * (0.45 + 0.55 * splash);
        vec3 pPaper = vec3(0.942, 0.926, 0.892);
        vec3 violetMist = vec3(0.675, 0.655, 0.765);
        vec3 violetInk  = vec3(0.355, 0.335, 0.475);
        vec3 pCol = mix(pPaper, violetMist, smoothstep(0.30, 0.70, splash) * 0.70);
        pCol = mix(pCol, violetInk, smoothstep(0.58, 0.85, splash) * 0.56);
        pCol = mix(pCol, pPaper, pClearing * 0.84);
        pCol = mix(pCol, violetInk, pTerraceInk * 0.28);
        col = mix(col, pCol, pMask * 0.84);
        float pRing = frontierStroke(vPillars, dPillars, 34.2, splash, splashSub);
        col = mix(col, violetInk, pRing * 0.26);
        biomeMaskMax = max(biomeMaskMax, pMask);
      }

      // (f) 落霞赤谷 (88, -76)：明润暖宣谷底 + 清透落霞朱赭外崖泼染（清雅不脏）
      vec2 vCrimson = xz - vec2(88.0, -76.0);
      float dCrimson = length(vCrimson);
      if (dCrimson < 40.0) {
        float crMask = smoothstep(38.0, 10.5, dCrimson + (splash - 0.5) * 6.6);
        float crClearing = smoothstep(16.0, 5.5, dCrimson + (splashSub - 0.5) * 3.4);
        vec3 crPaper = vec3(0.948, 0.916, 0.862);
        vec3 apricotWash = vec3(0.835, 0.620, 0.505);
        vec3 cinnabarInk = vec3(0.585, 0.305, 0.235);
        vec3 crCol = mix(crPaper, apricotWash, smoothstep(0.30, 0.70, splash) * 0.70);
        crCol = mix(crCol, cinnabarInk, smoothstep(0.58, 0.86, splash) * 0.60);
        crCol = mix(crCol, crPaper, crClearing * 0.80);
        col = mix(col, crCol, crMask * 0.84);
        float crRing = frontierStroke(vCrimson, dCrimson, 34.2, splash, splashSub);
        col = mix(col, cinnabarInk, crRing * 0.26);
        biomeMaskMax = max(biomeMaskMax, crMask);
      }

      // (g) 玄霜雪峰 (-86, -74)：清冽月白宣雪 + 澄净冰青长影
      vec2 vFrost = xz - vec2(-86.0, -74.0);
      float dFrost = length(vFrost);
      if (dFrost < 40.5) {
        float frMask = smoothstep(38.5, 10.5, dFrost + (splash - 0.5) * 6.4);
        vec3 xuanSnow = vec3(0.955, 0.950, 0.930);
        vec3 iceBlue  = vec3(0.640, 0.760, 0.845);
        vec3 slateIce = vec3(0.360, 0.490, 0.595);
        float shadowCast = smoothstep(0.44, 0.78, splash * 0.72 + slope * 0.75);
        vec3 frCol = mix(xuanSnow, iceBlue, shadowCast * 0.62);
        frCol = mix(frCol, slateIce, smoothstep(0.24, 0.46, slope) * 0.54);
        col = mix(col, frCol, frMask * 0.88);
        float frRing = frontierStroke(vFrost, dFrost, 34.2, splash, splashSub);
        col = mix(col, slateIce, frRing * 0.26);
        biomeMaskMax = max(biomeMaskMax, frMask);
      }

      // (h) 青莲秘境 (-74, 82)：碧玉清泉与月白倒影（空灵通透）
      vec2 vLotus = xz - vec2(-74.0, 82.0);
      float dLotus = length(vLotus);
      if (dLotus < 40.0) {
        float ltMask = smoothstep(38.0, 10.5, dLotus + (splash - 0.5) * 6.4);
        float shallowMask = smoothstep(15.5, 5.8, dLotus + (splashSub - 0.5) * 3.5);
        vec3 moonWhite = vec3(0.935, 0.945, 0.918);
        vec3 jadeLite  = vec3(0.555, 0.768, 0.715);
        vec3 jadeDeep  = vec3(0.235, 0.495, 0.445);
        vec3 ltCol = mix(moonWhite, jadeLite, smoothstep(0.28, 0.70, splash) * 0.74);
        ltCol = mix(ltCol, jadeDeep, smoothstep(0.58, 0.86, splash) * 0.58);
        ltCol = mix(ltCol, moonWhite, shallowMask * 0.74);
        float mudRing = smoothstep(0.42, 0.08, abs(dLotus - 10.6 + (splashSub - 0.5) * 1.2));
        ltCol = mix(ltCol, jadeDeep, mudRing * 0.22);
        col = mix(col, ltCol, ltMask * 0.84);
        float ltRing = frontierStroke(vLotus, dLotus, 34.2, splash, splashSub);
        col = mix(col, jadeDeep, ltRing * 0.26);
        biomeMaskMax = max(biomeMaskMax, ltMask);
      }

      // 3. 蜿蜒流淌墨溪 + 墨溪寒潭 (-76, 14)：澄净花青潭水 + 浅滩宣白留白 + 一笔清隽墨岸
      float dStream = abs(xz.x - streamCenter(xz.y));
      float dPond = length(xz - vec2(-76.0, 14.0));
      float bankFbm = (splash - 0.5) * 1.45;
      float streamWidth = 2.65 + sin(xz.y * 0.14) * 0.48;
      float streamField = smoothstep(streamWidth + 1.55, streamWidth - 0.65, dStream + bankFbm);
      float pondField = smoothstep(9.2, 4.8, dPond + bankFbm * 0.85);
      float waterMask = clamp(max(streamField, pondField), 0.0, 1.0);

      if (waterMask > 0.004) {
        float bankCrisp = smoothstep(0.02, 0.14, waterMask) * smoothstep(0.30, 0.13, waterMask) * (0.65 + 0.35 * splashSub);
        col = mix(col, pineInk, clamp(bankCrisp * 0.52, 0.0, 0.55));

        vec2 flowUv = vec2(xz.x * 0.42 + q.x * 0.35, xz.y * 0.32 - uTime * 0.44);
        float rip1 = noise2(flowUv * 1.85);
        float rip2 = noise2(vec2(xz.x * 0.70 + uTime * 0.16, xz.y * 0.66 - uTime * 0.32));
        float ripple = smoothstep(0.58, 0.90, rip1 * 0.58 + rip2 * 0.42);
        float pondAng = atan(xz.y - 14.0, xz.x + 76.0);
        float brokenArc = smoothstep(0.18, 0.64, sin(pondAng * 3.0 + dPond * 0.45 + 0.8));
        float pondWave = sin(dPond * 2.4 - uTime * 1.45 + q.y * 1.8) * 0.5 + 0.5;
        float pondSheen = smoothstep(0.76, 0.96, pondWave) * pondField * brokenArc * 0.52;

        vec3 waterDeep = mix(vec3(0.165, 0.305, 0.375), vec3(0.24, 0.24, 0.28), uDanger * 0.44);
        vec3 waterLite = mix(vec3(0.455, 0.625, 0.675), vec3(0.50, 0.48, 0.52), uDanger * 0.40);
        vec3 liubaiCol = paperBase * 1.015;

        vec3 wCol = mix(waterDeep, waterLite, clamp(ripple * 0.55 + pondSheen, 0.0, 1.0));
        float shoreLiubai = smoothstep(0.08, 0.28, waterMask) * smoothstep(0.56, 0.24, waterMask) * (0.50 + 0.50 * rip1);
        wCol = mix(wCol, liubaiCol, clamp(shoreLiubai * 0.72 + pondSheen * 0.44 + ripple * 0.16, 0.0, 0.80));
        col = mix(col, wCol, smoothstep(0.06, 0.48, waterMask) * 0.92);
      }

      // 4. 远山空灵白岚云带（战斗区清澈零灰雾，仅外围山脚 r > 72 舒展洁净素白流云）
      float distFromHero = length(vWorldPos.xz - uHeroPos.xz);
      vec2 mistUv1 = xz * 0.036 + vec2(uTime * 0.018, -uTime * 0.012);
      float mistW = noise2(mistUv1);
      float cloudStream = fbm(xz * 0.048 + (q * 0.75 + vec2(mistW, 1.0 - mistW) * 0.65) + vec2(uTime * 0.014, 0.0));
      float outerMistZone = smoothstep(66.0, 114.0, rOrigin);
      float mistBand = smoothstep(0.52, 0.84, cloudStream) * outerMistZone;
      vec3 cloudWhite = mix(paperBase * 1.02, vec3(0.965, 0.948, 0.908), 0.55);
      col = mix(col, cloudWhite, clamp(mistBand * 0.44, 0.0, 0.46));

      // 柔和宋画斜阳微立体感（彻底移除高频噪点颗粒，保持宣纸洁净雅致）
      col *= (0.955 + 0.075 * ndl);

      // 摸鱼低对比护眼滤镜
      if (uStealth > 0.01) {
        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        vec3 muted = mix(vec3(luma), vec3(0.83, 0.81, 0.77), 0.40);
        col = mix(col, muted, uStealth * 0.68);
      }

      // 渡劫天雷黑云压境冷墨天光滤镜
      if (uStorm > 0.005) {
        col = mix(col, col * vec3(0.50, 0.55, 0.63), clamp(uStorm, 0.0, 1.0) * 0.64);
      }

      // 远景径向云雾后推（战区 82u 内零雾化保持墨韵锐利，远山 82..152u 平滑消融至宣纸天际）
      float radialFog = smoothstep(82.0, 152.0, distFromHero);
      float worldEdgeFog = smoothstep(138.0, 170.0, rOrigin);
      float fogAmt = clamp(max(radialFog, worldEdgeFog), 0.0, 1.0);
      col = mix(col, uFogColor, fogAmt);

      // 古画卷边缘淡墨收束暗角
      vec2 scrUv = gl_FragCoord.xy / max(uResolution, vec2(1.0));
      vec2 vigP = (scrUv - 0.5) * vec2(1.08, 1.0);
      float vig = smoothstep(0.40, 0.96, length(vigP));
      float vigInk = vig * (0.80 + 0.20 * splashSub);
      col = mix(col, col * vec3(0.865, 0.858, 0.844), vigInk * 0.56);

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  /* 360° 宣纸天穹着色器（淡墨云天 + 东北天际朱砂印日 + 与地面/山脚雾色无缝衔接） */
  const WORLD_SKY_VERT = `
    precision highp float;
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const WORLD_SKY_FRAG = `
    precision highp float;
    varying vec3 vDir;
    uniform float uTime;
    uniform float uDanger;
    uniform float uStealth;
    uniform float uStorm;
    uniform float uFlash;
    uniform vec3 uFlashColor;
    uniform vec3 uFogColor;
    uniform vec2 uResolution;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0.0; float a = 0.5;
      for (int i = 0; i < 3; i++) {
        v += a * noise(p);
        p = p * 2.04 + vec2(5.2, 1.7);
        a *= 0.5;
      }
      return v * 1.14;
    }

    void main() {
      vec3 d = normalize(vDir);
      // 适配长焦平远视角的柔和天穹仰角映射，使淡墨云天与朱砂印日自然浮现于远山之上
      float elev = clamp(d.y + 0.115, -0.15, 1.0);
      float az = atan(d.z, d.x);

      // 宋画温润暖绢天穹（天顶 #dfd8c9 暖古绢 -> 天际 #d5cfc1 温润云雾，渡劫时沉入乌墨劫云）
      vec3 horPeace = vec3(0.835, 0.812, 0.757);
      vec3 topPeace = vec3(0.875, 0.847, 0.788);
      vec3 horDanger = vec3(0.58, 0.42, 0.37);
      vec3 topDanger = vec3(0.24, 0.16, 0.17);

      vec3 horC = mix(horPeace, horDanger, uDanger);
      vec3 topC = mix(topPeace, topDanger, uDanger);
      vec3 horStorm = vec3(0.17, 0.20, 0.24);
      vec3 topStorm = vec3(0.055, 0.068, 0.092);
      horC = mix(horC, horStorm, uStorm);
      topC = mix(topC, topStorm, uStorm);
      vec3 col = mix(horC, topC, smoothstep(0.00, 0.42, elev));

      // 宋画淡花青与暖烟墨云岚（黑云压境时化作翻涌乌墨劫云）
      vec2 skyUv = vec2(az * 2.4 + uTime * (0.009 + uStorm * 0.042), elev * 6.4);
      vec2 cw = vec2(fbm(skyUv), fbm(skyUv + vec2(3.8, -1.9)));
      float cl = fbm(skyUv * 1.25 + cw * 1.60 - vec2(uTime * (0.007 + uStorm * 0.032), 0.0));
      float clBand = smoothstep(0.01, 0.12, elev) * smoothstep(0.55 + uStorm * 0.30, 0.14, elev);
      float clMask = smoothstep(0.44 - uStorm * 0.14, 0.80 - uStorm * 0.12, cl) * clBand;
      float clRim = smoothstep(0.40, 0.48, cl) * smoothstep(0.56, 0.48, cl) * clBand;
      vec3 clInk = mix(mix(vec3(0.56, 0.62, 0.61), vec3(0.26, 0.17, 0.18), uDanger), vec3(0.04, 0.05, 0.07), uStorm);
      vec3 clWarm = mix(mix(vec3(0.75, 0.72, 0.66), vec3(0.39, 0.26, 0.24), uDanger), vec3(0.16, 0.19, 0.24), uStorm);
      col = mix(col, mix(clWarm, clInk, smoothstep(0.48, 0.76, cl)), clMask * (0.24 + uStorm * 0.56));
      col = mix(col, clInk * 0.86, clRim * (0.11 + uStorm * 0.22));

      // 轻柔横披流云丝带（零额外 FBM：暖绢云缕随风轻游，升仙台渡劫时转为暗墨云带）
      float wispBand = smoothstep(0.035, 0.15, elev) * smoothstep(0.48 + uStorm * 0.28, 0.17, elev);
      float wispRibbon = sin(elev * 24.0 + cw.x * 3.2 - uTime * (0.045 + uStorm * 0.16) + sin(az * 3.0 + cw.y * 2.1) * 1.35) * 0.5 + 0.5;
      float wispMask = smoothstep(0.60 - uStorm * 0.14, 0.92 - uStorm * 0.10, wispRibbon * (0.55 + 0.45 * cl)) * wispBand;
      vec3 wispCol = mix(mix(vec3(0.895, 0.872, 0.822), vec3(0.52, 0.36, 0.32), uDanger), vec3(0.075, 0.095, 0.135), uStorm);
      col = mix(col, wispCol, wispMask * (0.24 + uStorm * 0.40));

      // 古矿朱砂印日（适配长焦 FOV=28 的精致小印泥朱日，悬于远山淡云之上，绝不裁切）
      vec3 sunDir = normalize(vec3(0.20, -0.072, -0.977));
      float sunDot = max(dot(d, sunDir), 0.0);
      float sunEdgeNoise = (noise(d.xy * 120.0) - 0.5) * 0.000045;
      float sunHalo = pow(sunDot, 140.0) * 0.28;
      float sunDisc = smoothstep(0.99966 + sunEdgeNoise, 0.99978 + sunEdgeNoise, sunDot);
      float sunWetRim = smoothstep(0.99960 + sunEdgeNoise, 0.99970 + sunEdgeNoise, sunDot) * smoothstep(0.99982, 0.99970, sunDot);
      float sealTex = 0.86 + 0.14 * noise(d.xy * 190.0);
      vec3 sunCol = mix(vec3(0.71, 0.31, 0.24), vec3(0.78, 0.24, 0.20), uDanger);
      vec3 haloCol = mix(vec3(0.83, 0.71, 0.59), vec3(0.72, 0.30, 0.23), uDanger);
      float sunVis = (1.0 - uStorm * 0.92);
      col = mix(col, mix(col, haloCol, 0.44), sunHalo * (1.0 - uStealth * 0.7) * sunVis);
      col = mix(col, sunCol * 0.86, sunWetRim * 0.28 * (1.0 - uStealth * 0.5) * sunVis);
      col = mix(col, sunCol * sealTex, sunDisc * (0.72 - uStealth * 0.42) * sunVis);

      // 古绢细微纸筋纤维
      float fiber = (noise(vec2(az * 98.0, elev * 34.0)) - 0.5) * 0.020
                  + (noise(vec2(az * 32.0, elev * 110.0)) - 0.5) * 0.014;
      col += fiber;
      // sw40 天穹墨分五色（朱砂印日已在前绘制，此处仅轻收云岚花青）
      float skyLuma = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, vec3(skyLuma * 1.018, skyLuma, skyLuma * 0.952), 0.30 * (1.0 - sunDisc) * (1.0 - uDanger * 0.5));

      if (uStealth > 0.01) {
        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(col, mix(vec3(luma), vec3(0.83, 0.81, 0.77), 0.45), uStealth * 0.7);
      }

      // 天际低处与地面远雾 / 山腰断云完全无缝融合（消除 z=-60 边线对比）
      float horizonFog = smoothstep(0.045, -0.002, elev);
      col = mix(col, uFogColor, horizonFog);

      // 与地面完全一致的古卷边缘柔晕暗角
      vec2 scrUv = gl_FragCoord.xy / max(uResolution, vec2(1.0));
      vec2 vigP = (scrUv - 0.5) * vec2(1.08, 1.0);
      float vig = smoothstep(0.36, 0.95, length(vigP));
      // sw40 宣纸卷边淡墨暗角：外圈以淡墨晕收边（随泼墨场轻微起伏，似墨渗纸边）
      col = mix(col, col * vec3(0.880, 0.872, 0.858), vig * 0.58);

      col = mix(col, uFlashColor, clamp(uFlash, 0.0, 0.44));
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  /* 360° 张大千泼墨青绿远山群峰着色器（焦墨山脊 + 石青石绿泼彩流淌 + 山腰云海断山） */
  const HORIZON_MTN_VERT = `
    precision highp float;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const HORIZON_MTN_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uSeed;
    uniform float uDanger;
    uniform float uStealth;
    uniform float uStorm;
    uniform float uRingAlpha;
    uniform vec3 uCrestColor;
    uniform vec3 uMistColor;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0.0; float a = 0.5;
      for (int i = 0; i < 3; i++) {
        v += a * noise(p);
        p = p * 2.05 + vec2(3.7, 1.9);
        a *= 0.5;
      }
      return v * 1.14;
    }

    void main() {
      float x = vUv.x * 5.6 + uSeed;
      float arch = sin(clamp(vUv.x, 0.0, 1.0) * 3.14159);
      // 域扭曲雄奇山脊轮廓
      float warpX = (fbm(vec2(x * 0.9, uSeed * 0.7)) - 0.5) * 0.65;
      float ridge = (0.22 + 0.50 * pow(arch, 0.62))
        + 0.16 * sin((x + warpX) * 1.65 + uSeed)
        + 0.09 * cos((x - warpX) * 3.85 - uSeed * 1.3)
        + (fbm(vec2((x + warpX) * 1.85, uSeed)) - 0.5) * 0.18;
      ridge = clamp(ridge, 0.10, 0.93);

      // 湿墨渗化毛边剪影（无锯齿硬边）
      float seep = (fbm(vec2(vUv.x * 24.0 + uSeed, vUv.y * 18.0)) - 0.5) * 0.042;
      float sil = smoothstep(ridge + 0.032, ridge - 0.018, vUv.y + seep);
      if (sil < 0.01) discard;

      float depth = clamp((ridge - vUv.y) / max(0.15, ridge), 0.0, 1.0);
      vec2 spUv = vec2(vUv.x * 4.2 + uSeed, vUv.y * 3.2);
      vec2 sw = vec2(fbm(spUv), fbm(spUv + vec2(4.7, 1.8)));
      float pigment = fbm(spUv * 1.35 + sw * 1.95);
      float dripFlow = fbm(vec2(vUv.x * 9.5 + sw.x * 1.4, vUv.y * 2.4 + depth * 1.8));
      float ridgeInk = smoothstep(0.22, 0.0, depth);

      // 宋画浓墨山脊 -> 山腹花青墨青积染 -> 山脚断开化入宣纸云雾
      vec3 deepCrest = mix(uCrestColor * 0.58, vec3(0.24, 0.14, 0.15), uDanger * 0.58);
      vec3 azurite   = mix(vec3(0.20, 0.34, 0.39), vec3(0.38, 0.22, 0.21), uDanger * 0.58);
      vec3 malachite = mix(vec3(0.28, 0.42, 0.39), vec3(0.44, 0.28, 0.24), uDanger * 0.58);
      vec3 body = mix(uCrestColor * 1.02, uMistColor, 0.34);

      vec3 col = mix(deepCrest, body, smoothstep(0.05, 0.54, depth));
      // 浓郁花青与墨青顺山势泼墨晕染
      float mineralMask = smoothstep(0.34, 0.74, pigment) * smoothstep(0.02, 0.26, depth) * smoothstep(0.86, 0.28, depth);
      col = mix(col, mix(azurite, malachite, smoothstep(0.36, 0.72, dripFlow)), mineralMask * 0.56);
      // 披麻/斧劈皴法焦墨肌理（同时调制山脊焦墨勾勒飞白）
      float cunfa = fbm(vec2(vUv.x * 16.0 + vUv.y * 5.2 + uSeed, vUv.y * 12.0));
      // 山脊浓墨焦笔勾勒（近峰松烟浓重，远峰清淡缥缈）
      float ridgeBrush = smoothstep(0.115, 0.008, depth) * (0.64 + 0.36 * smoothstep(0.20, 0.76, cunfa));
      vec3 charInk = mix(vec3(0.078, 0.105, 0.118), vec3(0.19, 0.10, 0.11), uDanger * 0.55);
      col = mix(col, deepCrest * 0.68, ridgeInk * 0.58);
      col = mix(col, charInk, ridgeBrush * (0.68 * uRingAlpha + 0.12));
      float wetEdge = smoothstep(0.32, 0.40, pigment) * smoothstep(0.50, 0.40, pigment);
      col = mix(col, charInk, wetEdge * 0.26 * (1.0 - depth * 0.62));

      // 皴法焦墨肌理 + 古绢细纹
      col = mix(col, deepCrest * 0.76, smoothstep(0.38, 0.80, cunfa) * (1.0 - depth * 0.72) * 0.34);
      col += (noise(gl_FragCoord.xy * 0.30) - 0.5) * 0.018;
      // 适度收拢墨韵（保留浓墨与花青青绿远山层次）
      float mtnLuma = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, vec3(mtnLuma * 1.015, mtnLuma, mtnLuma * 0.955), 0.24 * (1.0 - uDanger * 0.45));

      // 山脚断开让雾穿（山腰以下自然融于陈宣流云，突出上部浓墨山脊剪影）
      float mistDrift = fbm(vec2(vUv.x * 3.8 + uTime * 0.026 + uSeed, vUv.y * 2.8 + sw.y * 0.6));
      float waistBand = smoothstep(0.62, 0.08, vUv.y + (mistDrift - 0.5) * 0.32);
      float baseMist = waistBand * (0.72 + 0.28 * waistBand);
      float cloudScroll = smoothstep(0.48, 0.76, fbm(vec2(vUv.x * 5.2 - uTime * 0.032 + uSeed, vUv.y * 5.4))) * smoothstep(0.16, 0.42, vUv.y) * smoothstep(0.68, 0.44, vUv.y);
      col = mix(col, uMistColor, clamp(baseMist * 0.96 + cloudScroll * 0.68, 0.0, 0.98));

      if (uStealth > 0.01) {
        col = mix(col, uMistColor, uStealth * 0.38);
      }
      if (uStorm > 0.005) {
        col = mix(col, col * vec3(0.42, 0.48, 0.56), uStorm * 0.68);
      }

      float sideFade = smoothstep(0.0, 0.19, vUv.x) * smoothstep(1.0, 0.81, vUv.x);
      float botFade  = smoothstep(0.0, 0.38, vUv.y + (mistDrift - 0.5) * 0.12);
      float alpha = sil * sideFade * botFade * uRingAlpha;
      if (alpha < 0.01) discard;
      gl_FragColor = vec4(col, alpha);
    }
  `;

  /* 宋元泼墨统一环境着色器（与 InkMob3D 同源光向、三阶墨色、折带皴擦、焦墨勾边与湿墨接地） */
  const ENV_INK_VERT = `
    precision highp float;
    varying vec3 vWorldPos;
    varying vec3 vLocalPos;
    varying vec3 vNormalW;
    varying vec3 vViewPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vec4 mv = viewMatrix * wp;
      vWorldPos = wp.xyz;
      vLocalPos = position;
      vNormalW = normalize(mat3(modelMatrix) * normal);
      vViewPos = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }
  `;

  const ENV_INK_FRAG = `
    precision highp float;
    varying vec3 vWorldPos;
    varying vec3 vLocalPos;
    varying vec3 vNormalW;
    varying vec3 vViewPos;

    uniform vec3 uColor;
    uniform vec3 uRimColor;
    uniform vec3 uInkColor;
    uniform vec3 uFogColor;
    uniform vec2 uFogRange;
    uniform vec3 uMood;
    uniform vec4 uParams; // x: cunfaScale, y: dryStrength, z: rimWidth, w: baseAoStrength

    float hash3(vec3 p) {
      p = fract(p * 0.1031);
      p += dot(p, p.zyx + 31.32);
      return fract((p.x + p.y) * p.z);
    }

    float noise3(vec3 p) {
      vec3 k = floor(p);
      vec3 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(
          mix(hash3(k), hash3(k + vec3(1.0, 0.0, 0.0)), f.x),
          mix(hash3(k + vec3(0.0, 1.0, 0.0)), hash3(k + vec3(1.0, 1.0, 0.0)), f.x),
          f.y
        ),
        mix(
          mix(hash3(k + vec3(0.0, 0.0, 1.0)), hash3(k + vec3(1.0, 0.0, 1.0)), f.x),
          mix(hash3(k + vec3(0.0, 1.0, 1.0)), hash3(k + vec3(1.0, 1.0, 1.0)), f.x),
          f.y
        ),
        f.z
      );
    }

    void main() {
      vec3 N = normalize(vNormalW);
      if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(vViewPos);
      float viewDist = length(vViewPos);

      // 与 InkMob3D 严格一致的宋画斜阳主光向
      vec3 sunDir = normalize(vec3(-0.46, 0.78, 0.48));
      vec3 sp = vWorldPos * uParams.x;

      // 轻量 3D 泼墨积晕 + 干笔折带皴擦 + 生宣纤维
      float pools = noise3(sp * 0.58) - 0.5;
      float cunfa = noise3(vec3(sp.x * 2.65, sp.y * 0.92, sp.z * 2.45) + pools * 1.65);
      float fibre = noise3(vec3(sp.x * 5.20, sp.y * 1.85, sp.z * 4.85) + pools * 1.15);

      // 三阶宋画水墨明暗色阶（清润明澈，迎光暖宣 -> 中景本色 -> 背阴青墨，绝不焦黑发脏）
      float d = dot(N, sunDir) + 0.18 * pools + 0.08 * (cunfa - 0.5);
      float light = 0.56
        + 0.16 * smoothstep(-0.24, -0.04, d)
        + 0.20 * smoothstep(0.16, 0.30, d)
        + 0.14 * smoothstep(0.56, 0.72, d);

      vec3 col = mix(uInkColor, uColor * light, 0.92) + uRimColor * max(d, 0.0) * 0.11;
      col += pools * 0.055 + (cunfa - 0.5) * 0.036;

      // 背光面轻雅干笔折带皴
      float dryMask = smoothstep(0.62, 0.88, cunfa) * uParams.y * 0.52 * (1.0 - max(0.0, d) * 0.78);
      col = mix(col, uInkColor, clamp(dryMask, 0.0, 0.34));

      // 迎光脊线宣纸飞白留白微提亮
      float litFiber = smoothstep(0.66, 0.92, fibre) * 0.20 * max(0.0, d);
      col = mix(col, uRimColor, clamp(litFiber, 0.0, 0.26));

      // 湿墨接地压重 AO（令岩石、竹根、石碑、树干、亭柱牢牢扎根大地，绝不飘浮发虚）
      float baseAo = smoothstep(0.95, -0.25, vLocalPos.y) * uParams.w;
      col = mix(col, uInkColor, clamp(baseAo, 0.0, 0.62));

      // 焦墨 Fresnel 轮廓勾边（与 InkMob3D 同笔法，令景物与妖兽归于同一宋画长卷）
      float edge = abs(dot(N, V)) + 0.078 * pools;
      col = mix(uInkColor, col, smoothstep(0.10, uParams.z, edge));

      // 摸鱼与渡劫氛围同步
      if (uMood.y > 0.01) {
        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(col, mix(vec3(luma), vec3(0.82, 0.80, 0.76), 0.36), uMood.y * 0.62);
      }
      if (uMood.z > 0.005) {
        col = mix(col, col * vec3(0.52, 0.57, 0.65), clamp(uMood.z, 0.0, 1.0) * 0.58);
      }

      // 远景大气雾化（近中景完全清透锐利，仅远距平滑入雾）
      float fogAmt = smoothstep(uFogRange.x, uFogRange.y, viewDist);
      col = mix(col, uFogColor, clamp(fogAmt, 0.0, 1.0));

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  /* 流动水墨云雾带着色器（域扭曲飘逸流云，略带淡青墨气韵） */
  const WORLD_MIST_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uSeed;
    uniform vec3 uColor;
    uniform float uAlpha;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    void main() {
      vec2 p = vec2(vUv.x * 3.4 + uTime * 0.032 + uSeed, vUv.y * 2.1);
      float w1 = noise(p * 1.2 + vec2(0.0, uTime * 0.012));
      float w2 = noise(p * 2.3 - vec2(uTime * 0.020, 1.7));
      float n = noise(p + vec2(w1, w2) * 0.95) * 0.64 + w2 * 0.36;
      float edgeY = smoothstep(0.0, 0.40, vUv.y) * smoothstep(1.0, 0.26, vUv.y);
      float edgeX = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
      float a = smoothstep(0.30, 0.76, n) * edgeY * edgeX * uAlpha;
      if (a < 0.01) discard;
      vec3 tint = mix(uColor, vec3(0.75, 0.77, 0.74), smoothstep(0.55, 0.85, w1) * 0.15);
      gl_FragColor = vec4(tint, a);
    }
  `;

  /* 墨溪寒潭灵波光环着色器 */
  const POND_RIPPLE_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform vec3 uColor;
    uniform float uStealth;

    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if (r > 1.0) discard;
      float wave1 = sin(r * 18.0 - uTime * 2.2) * 0.5 + 0.5;
      float wave2 = sin(r * 10.0 - uTime * 1.3 + atan(p.y, p.x) * 2.0) * 0.5 + 0.5;
      float ring = smoothstep(0.64, 0.94, wave1) * 0.6 + smoothstep(0.70, 0.96, wave2) * 0.4;
      float edge = smoothstep(1.0, 0.52, r) * smoothstep(0.06, 0.24, r);
      float alpha = ring * edge * (0.42 - uStealth * 0.20);
      if (alpha < 0.02) discard;
      gl_FragColor = vec4(mix(uColor, vec3(0.84, 0.83, 0.78), ring * 0.46), alpha);
    }
  `;

  /* 古剑冢泼墨赤雾旋环着色器 */
  const TOMB_MIST_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uStealth;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if (r > 1.0) discard;
      float ang = atan(p.y, p.x);
      float n1 = noise(p * 3.2 + vec2(uTime * 0.14, -uTime * 0.10));
      float n2 = noise(p * 6.4 - vec2(uTime * 0.18, uTime * 0.12));
      float swirl = sin(ang * 2.0 - r * 4.5 + uTime * 0.72 + n1 * 2.6) * 0.5 + 0.5;
      float cloud = smoothstep(1.0, 0.22, r + (n1 - 0.5) * 0.24) * (0.35 + 0.65 * smoothstep(0.25, 0.85, n1 * 0.6 + n2 * 0.4));
      float alpha = cloud * (0.20 + 0.24 * swirl) * (1.0 - uStealth * 0.65);
      if (alpha < 0.01) discard;
      vec3 col = mix(vec3(0.16, 0.13, 0.14), vec3(0.64, 0.20, 0.16), swirl * 0.65);
      gl_FragColor = vec4(col, alpha);
    }
  `;

  /* 试剑台一笔破墨禅意剑阵着色器（彻底取代生硬几何同心圆，呈献手绘飞白破墨圆相） */
  const SANCTUM_CALLIGRAPHY_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform vec3 uColor;
    uniform vec3 uAccent;
    uniform float uPulse;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if (r > 1.0) discard;
      float ang = atan(p.y, p.x);

      // 有机毛笔按提粗细与飞白笔丝
      float nFlow = noise(vec2(cos(ang) * 2.4 + 1.1, sin(ang) * 2.4 - 0.8));
      float bristle = noise(vec2(ang * 13.0, r * 14.0 + nFlow * 2.4));
      float rWarp = r + (nFlow - 0.5) * 0.12 + sin(ang * 3.0) * 0.025;

      // 主一笔圆相（一端饱满浓墨，一端轻提飞白出锋）
      float thick1 = 0.036 + 0.052 * (0.5 + 0.5 * sin(ang + 0.7));
      float gap1 = smoothstep(-0.88, -0.45, sin(ang - 1.15));
      float stroke1 = smoothstep(thick1, thick1 * 0.14, abs(rWarp - 0.78)) * (0.38 + 0.62 * smoothstep(0.24, 0.78, bristle)) * (0.12 + 0.88 * gap1);

      // 内层飘逸流墨丝带（随时间缓缓旋转吐纳）
      float ang2 = ang + uTime * 0.22;
      float swirlWisp = smoothstep(0.055, 0.008, abs(rWarp - 0.48 - sin(ang2 * 2.0) * 0.06)) * smoothstep(0.32, 0.80, sin(ang2 * 2.0 + 0.6) * 0.5 + 0.5) * (0.42 + 0.58 * bristle);

      // 笔锋外溅墨点（飞墨散点）
      float dropCell = noise(p * 11.5 + vec2(2.3, -1.7));
      float drops = smoothstep(0.86, 0.94, dropCell) * smoothstep(0.96, 0.62, r) * smoothstep(0.55, 0.78, r);

      // 柔墨外晕
      float softWash = smoothstep(0.24, 0.0, abs(rWarp - 0.74)) * (0.35 + 0.65 * nFlow) * 0.22;

      float inkMask = clamp(stroke1 * 0.88 + swirlWisp * 0.52 + drops * 0.75 + softWash, 0.0, 1.0);
      if (inkMask < 0.015) discard;

      vec3 mutedBase = mix(uColor * 0.78, vec3(0.18, 0.36, 0.32), 0.24);
      vec3 mutedAcc  = mix(uAccent, vec3(0.66, 0.53, 0.27), 0.38);
      vec3 col = mix(mutedBase, vec3(0.17, 0.19, 0.18), stroke1 * 0.56);
      col = mix(col, mutedAcc, clamp(swirlWisp * 0.48 + uPulse * 0.52, 0.0, 0.80));
      float alpha = clamp(inkMask * (0.46 + uPulse * 0.30), 0.0, 0.78);
      gl_FragColor = vec4(col, alpha);
    }
  `;

  /* 狂草泼墨斩剑气着色器（粗细笔锋 + 干笔飞白 + 外缘飞墨散点） */
  const SPLASH_SLASH_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uProgress;
    uniform vec3 uColor1;
    uniform vec3 uColor2;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    void main() {
      float head = clamp(uProgress * 1.60, 0.0, 1.18);
      float tail = clamp((uProgress - 0.16) * 1.40, 0.0, 1.06);
      float along = smoothstep(tail, tail + 0.24, vUv.x) * smoothstep(head + 0.05, head - 0.12, vUv.x);
      float uClamped = clamp(vUv.x, 0.0, 1.0);
      float taper = pow(sin(uClamped * 3.14159), 0.72) * smoothstep(0.0, 0.10, uClamped) * smoothstep(1.0, 0.82, uClamped);

      // 狂草毛笔飞白笔丝与外缘墨点飞溅
      float bristle = noise(vec2(vUv.x * 26.0, vUv.y * 8.5));
      float splashEdge = noise(vec2(vUv.x * 14.0 + 3.1, vUv.y * 5.2));
      float centerDist = abs(vUv.y - 0.5) * 2.0;
      float warpDist = centerDist - (bristle - 0.5) * 0.36 - (splashEdge - 0.5) * 0.22;
      float bodyMask = smoothstep(taper * 0.98, taper * 0.12, warpDist);

      // 飞白留白丝线（沿挥剑弧向拉出干笔质感）
      float dryStreak = smoothstep(0.68, 0.92, noise(vec2(vUv.x * 18.0, vUv.y * 22.0))) * smoothstep(0.22, 0.78, centerDist);
      bodyMask *= (1.0 - dryStreak * 0.58);

      // 弧外飞墨散点
      float speck = smoothstep(0.84, 0.94, noise(vec2(vUv.x * 34.0, vUv.y * 18.0))) * smoothstep(0.95, 0.45, centerDist) * taper;
      float core = smoothstep(0.28, 0.02, centerDist) * taper;

      vec3 col = mix(uColor2, uColor1, smoothstep(0.16, 0.66, centerDist));
      float lumaS = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, mix(vec3(lumaS), vec3(0.18, 0.36, 0.32), 0.22), 0.24);
      col = mix(col, vec3(0.17, 0.19, 0.18), smoothstep(0.55, 0.92, centerDist) * 0.52);
      col = mix(col, vec3(0.88, 0.85, 0.78), core * 0.68);
      float fadeOut = 1.0 - smoothstep(0.56, 1.0, uProgress);
      float alpha = along * clamp(bodyMask + speck * 0.70, 0.0, 1.0) * fadeOut;
      if (alpha < 0.025) discard;
      gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.90));
    }
  `;

  /* 剑修/人剑合一飘逸水墨仙绸丝带着色器 */
  const HERO_RIBBON_VERT = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uSpeed;
    uniform float uPhase;
    void main() {
      vUv = uv;
      vec3 pos = position;
      float tail = uv.x;
      float amp = (0.14 + uSpeed * 0.16) * tail * tail;
      pos.x += sin(uTime * 5.2 - tail * 5.5 + uPhase) * amp;
      pos.y += cos(uTime * 4.1 - tail * 4.4 + uPhase * 1.3) * amp * 0.72;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `;

  const HERO_RIBBON_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform vec3 uColorA;
    uniform vec3 uColorB;
    uniform float uOpacity;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    void main() {
      float edge = abs(vUv.y - 0.5) * 2.0;
      float bristle = noise(vec2(vUv.x * 12.0 - uTime * 2.2, vUv.y * 5.5));
      float taper = smoothstep(0.0, 0.14, vUv.x) * pow(smoothstep(1.0, 0.06, vUv.x), 1.45);
      float mask = smoothstep(0.95, 0.14, edge - (bristle - 0.5) * 0.24) * taper;
      if (mask < 0.015) discard;
      vec3 col = mix(uColorA, uColorB, smoothstep(0.15, 0.85, vUv.x + (bristle - 0.5) * 0.25));
      float lumaR = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, mix(vec3(lumaR), vec3(0.17, 0.19, 0.18), 0.35), 0.26);
      gl_FragColor = vec4(col, mask * uOpacity * 0.82);
    }
  `;

  /* 流墨写意妖兽柔边晕染着色器（菲涅尔柔墨边缘 + 缓慢流墨波纹，彻底柔化多边形硬棱） */
  const DEMON_FLUID_VERT = `
    precision highp float;
    uniform float uTime;
    varying vec3 vNormalV;
    varying vec3 vViewDir;
    varying vec3 vLocalPos;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      vLocalPos = position;
      vec3 pos = position;
      float wave = sin(position.y * 3.6 - uTime * 2.3 + position.x * 2.4 + position.z * 2.1);
      pos += normal * (wave * 0.014);
      vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
      vNormalV = normalize(normalMatrix * normal);
      vViewDir = normalize(-mvPos.xyz);
      gl_Position = projectionMatrix * mvPos;
    }
  `;

  const DEMON_FLUID_FRAG = `
    precision highp float;
    uniform float uTime;
    uniform vec3 uBaseColor;
    uniform vec3 uRimColor;
    uniform float uOpacity;
    varying vec3 vNormalV;
    varying vec3 vViewDir;
    varying vec3 vLocalPos;
    varying vec2 vUv;
    void main() {
      vec3 n = normalize(vNormalV);
      vec3 v = normalize(vViewDir);
      float ndv = clamp(abs(dot(n, v)), 0.0, 1.0);
      float fres = 1.0 - ndv;
      float flowA = sin(vLocalPos.y * 4.8 - uTime * 1.85 + sin(vLocalPos.x * 3.9 + vLocalPos.z * 3.5 + uTime * 1.05) * 1.35) * 0.5 + 0.5;
      float flowB = cos(vLocalPos.x * 5.2 - vLocalPos.z * 4.4 + uTime * 1.35) * 0.5 + 0.5;
      float inkFlow = flowA * 0.65 + flowB * 0.35;
      float rimBlend = smoothstep(0.30, 0.90, fres) * (0.62 + 0.38 * inkFlow);
      vec3 deepCore = uBaseColor * (0.86 + 0.22 * inkFlow);
      vec3 col = mix(deepCore, uRimColor, rimBlend);
      // 轮廓极边缘柔墨微透晕开，令妖体与宣纸水墨自然交融
      float edgeSoft = 1.0 - smoothstep(0.84, 1.0, fres) * 0.30;
      float alpha = clamp(uOpacity * edgeSoft, 0.0, 1.0);
      if (alpha < 0.02) discard;
      gl_FragColor = vec4(col, alpha);
    }
  `;

  /* 角色御剑飞行世界空间弯曲流线型水墨清风拖尾着色器（羽化淡隐、零矩形生硬边缘） */
  const FLIGHT_STREAMLINE_VERT = `
    precision highp float;
    attribute float aAlpha;
    varying vec2 vUv;
    varying float vAlpha;
    void main() {
      vUv = uv;
      vAlpha = aAlpha;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const FLIGHT_STREAMLINE_FRAG = `
    precision highp float;
    uniform float uTime;
    uniform vec3 uColorCore;
    uniform vec3 uColorEdge;
    uniform float uOpacity;
    varying vec2 vUv;
    varying float vAlpha;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    void main() {
      float across = sin(clamp(vUv.y, 0.0, 1.0) * 3.14159265);
      float softEdge = pow(max(0.0, across), 1.65);
      float leadFade = smoothstep(0.0, 0.14, vUv.x);
      float tailFade = pow(smoothstep(1.0, 0.02, vUv.x), 1.65);
      float strand = 0.66 + 0.34 * sin(vUv.y * 12.56637 + sin(vUv.x * 7.5 - uTime * 5.2) * 1.55);
      float grain = 0.78 + 0.22 * noise(vec2(vUv.x * 14.0 - uTime * 3.8, vUv.y * 5.0));
      float a = softEdge * leadFade * tailFade * strand * grain * vAlpha * uOpacity;
      if (a < 0.008) discard;
      float coreMask = pow(max(0.0, across), 2.8) * smoothstep(0.75, 0.05, vUv.x);
      vec3 col = mix(uColorEdge, uColorCore, clamp(coreMask * 0.85, 0.0, 1.0));
      gl_FragColor = vec4(col, clamp(a, 0.0, 0.78));
    }
  `;

  /* 手绘破墨扩散环着色器（彻底取代生硬几何平圆环 RingGeometry） */
  const INK_RING_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform vec3 uColor;
    uniform float uOpacity;
    uniform float uSeed;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if (r > 1.0) discard;
      float ang = atan(p.y, p.x);
      float n1 = noise(vec2(cos(ang) * 2.6 + uSeed, sin(ang) * 2.6 - uSeed));
      float bristle = noise(vec2(ang * 12.0 + uSeed, r * 14.0));
      float rWarp = r + (n1 - 0.5) * 0.14;
      float thick = 0.065 + 0.065 * (0.5 + 0.5 * sin(ang + uSeed));
      float gap = smoothstep(-0.90, -0.45, sin(ang - 0.9 + uSeed));
      float ring = smoothstep(thick, thick * 0.12, abs(rWarp - 0.78)) * (0.35 + 0.65 * smoothstep(0.24, 0.78, bristle)) * (0.14 + 0.86 * gap);
      float wash = smoothstep(0.26, 0.0, abs(rWarp - 0.76)) * 0.24;
      float a = clamp(ring + wash, 0.0, 1.0) * uOpacity;
      if (a < 0.015) discard;
      vec3 col = mix(uColor, vec3(0.14, 0.16, 0.16), ring * 0.35);
      gl_FragColor = vec4(col, a);
    }
  `;

  /* 脚下水墨朱砂锁敌印环着色器（单次预分配复用，零每帧分配） */
  const TARGET_LOCK_SEAL_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uHitPulse;
    uniform float uIsBoss;

    float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
                 mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if (r > 1.0 || r < 0.28) discard;
      float ang = atan(p.y, p.x);

      float rotOuter = ang - uTime * 0.90;
      float quadWave = cos(rotOuter * 4.0);
      float arcMask = smoothstep(-0.18, 0.26, quadWave);
      float nBrush = vnoise(vec2(rotOuter * 6.0, r * 10.0));
      float rOuterWarp = r + (nBrush - 0.5) * 0.055;
      float outerRing = smoothstep(0.074, 0.016, abs(rOuterWarp - 0.84)) * arcMask * (0.55 + 0.45 * nBrush);

      float rotInner = ang + uTime * 0.58;
      float innerGap = smoothstep(-0.65, -0.15, sin(rotInner * 2.0));
      float innerRing = smoothstep(0.042, 0.010, abs(r - 0.65)) * (0.35 + 0.65 * innerGap) * 0.64;

      float tickAng = abs(sin(rotOuter * 2.0));
      float tickMask = smoothstep(0.11, 0.02, tickAng) * smoothstep(0.56, 0.64, r) * smoothstep(0.84, 0.74, r);
      float softGlow = smoothstep(0.22, 0.0, abs(r - 0.76)) * 0.20;

      float breath = 0.84 + 0.16 * sin(uTime * 4.2);
      float alpha = clamp((outerRing * 0.92 + innerRing + tickMask * 0.88 + softGlow) * breath, 0.0, 0.94);
      if (alpha < 0.02) discard;

      vec3 colCinnabar = vec3(0.78, 0.21, 0.15);
      vec3 colInk = vec3(0.14, 0.12, 0.11);
      vec3 colGold = vec3(0.90, 0.72, 0.35);
      vec3 baseCol = mix(colCinnabar, colInk, innerRing * 0.55);
      baseCol = mix(baseCol, colGold, clamp(tickMask * 0.65 + uIsBoss * 0.22 + uHitPulse * 0.55, 0.0, 1.0));
      gl_FragColor = vec4(baseCol, alpha);
    }
  `;

  /* 妖物出招蓄力预警朱砂墨环着色器（4 环预分配对象池，零每帧分配） */
  const WINDUP_RING_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uProgress;
    uniform float uIntensity;
    uniform float uTime;

    float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
                 mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if (r > 1.0) discard;
      float ang = atan(p.y, p.x);
      float prog = clamp(uProgress, 0.0, 1.0);
      float n1 = vnoise(vec2(cos(ang) * 3.0 + uTime * 1.4, sin(ang) * 3.0 - uTime * 1.4));
      float rWarp = r + (n1 - 0.5) * 0.06;

      float outerEdge = smoothstep(0.085, 0.015, abs(rWarp - 0.88)) * (0.65 + 0.35 * n1);
      float fillRadius = mix(0.22, 0.88, prog);
      float innerWave = smoothstep(0.075, 0.012, abs(rWarp - fillRadius)) * (0.55 + 0.45 * prog);
      float fillWash = smoothstep(fillRadius + 0.04, fillRadius - 0.28, r) * (0.10 + 0.22 * prog);

      float urgency = 0.74 + 0.26 * sin(prog * 18.85);
      float a = clamp((outerEdge * 0.92 + innerWave * 0.86 + fillWash) * uIntensity * urgency, 0.0, 0.92);
      if (a < 0.02) discard;

      vec3 colCinnabar = vec3(0.84, 0.20, 0.13);
      vec3 colHot = vec3(0.96, 0.48, 0.24);
      vec3 colInk = vec3(0.18, 0.11, 0.10);
      vec3 col = mix(colCinnabar, colHot, clamp(prog * 0.55 + innerWave * 0.45, 0.0, 1.0));
      col = mix(col, colInk, outerEdge * 0.18 * (1.0 - prog));
      gl_FragColor = vec4(col, a);
    }
  `;

  /* 柔光灯笼暖晕着色器 */
  const LANTERN_GLOW_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uPhase;
    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if (r > 1.0) discard;
      float pulse = 0.86 + 0.14 * sin(uTime * 3.0 + uPhase);
      float a = pow(1.0 - r, 2.3) * 0.36 * pulse;
      vec3 col = mix(vec3(0.84, 0.69, 0.42), vec3(0.90, 0.84, 0.68), smoothstep(0.55, 0.0, r));
      gl_FragColor = vec4(col, a);
    }
  `;

  /* 内置优雅降级着色器（全部 precision highp float，以防 WebGLInkStage 部分键缺失） */
  const FALLBACK_SIMPLE_VERT = `
    precision highp float;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const FALLBACK_SLASH_FRAG = SPLASH_SLASH_FRAG;
  const FALLBACK_ARRAY_FRAG = SANCTUM_CALLIGRAPHY_FRAG;

  // 飘逸行草水墨题款与飘血字族（兼顾 Windows / macOS / 现代浏览器行书仿宋意韵）
  const INK_CALLIGRAPHY_FONT = '"STXingkai", "Xingkai SC", "FangSong", "STFangsong", "Songti SC", "STSong", serif';

  /* 手绘宣纸渗化泼墨妖兽广告牌着色器（全部 precision highp float，有机湿墨边缘微颤 + 受击闪白 + 左右镜像） */
  const PAINTED_MOB_VERT = `
    precision highp float;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const PAINTED_MOB_FRAG = `
    precision highp float;
    uniform sampler2D uMap;
    uniform float uTime;
    uniform float uPhase;
    uniform float uHitFlash;
    uniform float uFlipX;
    uniform float uOpacity;
    varying vec2 vUv;
    void main() {
      vec2 uv = vUv;
      if (uFlipX < 0.0) uv.x = 1.0 - uv.x;
      vec2 centered = uv - vec2(0.5, 0.5);
      float edgeDist = length(centered);
      float edgeFactor = smoothstep(0.15, 0.48, edgeDist);
      float waveX = sin(uv.y * 12.0 - uTime * 2.5 + uPhase) * 0.0095;
      float waveY = cos(uv.x * 9.0 + uTime * 2.1 + uPhase * 1.37) * 0.0062;
      vec2 sampleUv = clamp(uv + vec2(waveX, waveY) * edgeFactor, 0.002, 0.998);
      vec4 tex = texture2D(uMap, sampleUv);
      float breathAlpha = 1.0 - 0.08 * edgeFactor * (0.5 + 0.5 * sin(uTime * 2.7 + uPhase + uv.y * 6.5));
      float alpha = tex.a * uOpacity * breathAlpha;
      if (alpha < 0.015) discard;
      vec3 col = tex.rgb;
      if (uHitFlash > 0.01) {
        vec3 flashCol = mix(vec3(0.97, 0.93, 0.85), vec3(0.96, 0.42, 0.28), 0.30);
        col = mix(col, flashCol, clamp(uHitFlash * 0.78, 0.0, 0.86));
      }
      gl_FragColor = vec4(col, alpha);
    }
  `;

  /* --------------------------------------------------------------------------
     3. 主引擎闭包：window.WebGLBigWorld
     -------------------------------------------------------------------------- */
  const WebGLBigWorld = (() => {
    let canvas = null;
    let renderer = null;
    let scene = null;
    let camera = null;
    let width = 1280;
    let height = 720;
    let ready = false;
    let mode2D = false;
    let ctx2d = null;
    let dpr2d = 1;
    let rafId = 0;

    // 时间与摸鱼节能状态 (0=60fps全彩, 1=24fps淡雅低对比, 2=老板键零GPU暂停)
    let stealthMode = 0;
    let stealthLerp = 0;
    let dangerLerp = 0;
    let clockTime = 0;
    let lastFrameMs = 0;
    let lastRenderMs = 0;
    let hitstopSec = 0;
    let flashVal = 0;
    let flashHex = '#f2d084';
    let arrayPulse = 0;
    let shakeAmt = 0;

    // 预分配复用对象（彻底消除 loop() 内 GC 分配；无 THREE 时安全回退为 null / 轻量对象）
    const _v1 = THREE ? new THREE.Vector3() : null;
    const _v2 = THREE ? new THREE.Vector3() : null;
    const _v3 = THREE ? new THREE.Vector3() : null;
    const _v4 = THREE ? new THREE.Vector3() : null;
    const _upAxis = THREE ? new THREE.Vector3(0, 1, 0) : null;
    const _ndc = THREE ? new THREE.Vector2() : null;
    const _groundPlane = THREE ? new THREE.Plane(new THREE.Vector3(0, 1, 0), 0) : null;
    const _rayHit = THREE ? new THREE.Vector3() : null;
    const _raycaster = THREE ? new THREE.Raycaster() : null;
    const _fogPeace = THREE ? new THREE.Color('#ece5d6') : null;
    const _fogDanger = THREE ? new THREE.Color('#5f524c') : null;
    const _fogStealth = THREE ? new THREE.Color('#d3cec2') : null;
    const _fogStorm = THREE ? new THREE.Color('#272e38') : null;
    const _fogCol = THREE ? new THREE.Color('#ece5d6') : null;
    const _envFogRange = THREE ? new THREE.Vector2(133.5, 283.5) : null;
    const _envMood = THREE ? new THREE.Vector3(0, 0, 0) : null;
    const _flashColor = THREE ? new THREE.Color('#d4b46c') : null;
    const _screenRes = THREE ? new THREE.Vector2(1280, 720) : null;
    const _qInv = THREE ? new THREE.Quaternion() : null;
    const _petalPeaceCols = THREE ? [
      new THREE.Color(inkHex('#c7a49e')),
      new THREE.Color(inkHex('#d6c4bc')),
      new THREE.Color(inkHex('#7d9d90')),
    ] : [];
    const _petalDangerCols = THREE ? [
      new THREE.Color(inkHex('#ff5530')),
      new THREE.Color(inkHex('#f5a638')),
      new THREE.Color(inkHex('#d42f1e')),
    ] : [];
    const _tmpColor = THREE ? new THREE.Color() : null;

    function setFlashColor(col) {
      flashHex = col || '#f2d084';
      if (_flashColor) _flashColor.set(flashHex);
    }

    // 玩家状态与相机状态（高俯视水墨长卷全景镜头：~52°俯角，默认 camDist=57.5 缩小画面30%完整收入青云仙镇与远山）
    const heroPos = THREE ? new THREE.Vector3(0, 0, 0) : { x: 0, y: 0, z: 0 };
    const heroVel = THREE ? new THREE.Vector3(0, 0, 0) : { x: 0, y: 0, z: 0 };
    const camPos = THREE ? new THREE.Vector3(0, 57.5 * 0.78, 57.5 * 0.62) : { x: 0, y: 57.5 * 0.78, z: 57.5 * 0.62 };
    const camLook = THREE ? new THREE.Vector3(0, 0.55, 0) : { x: 0, y: 0.55, z: 0 };
    let cam2dX = 0;
    let cam2dZ = 0;
    let shake2dX = 0;
    let shake2dY = 0;
    const Y_SQUASH_2D = 0.64;
    const PERSP_K_2D = 0.004;
    const HORIZON_Y_RATIO_2D = 0.50;
    let heroFacing = -Math.PI * 0.5; // 标准 XZ 极角 atan2(dz, dx)，默认朝北(-Z)
    let heroYaw = Math.PI;           // Three.js rotation.y = atan2(dx, dz)
    let camDist = 57.5;
    let inputVx = 0;
    let inputVz = 0;
    let moveTarget = null;           // { x, z } 点击寻路目标
    let autoRoam = false;
    const rallyState = {
      active: false,
      id: '',
      name: '',
      x: 0,
      z: 0,
      dist: 0,
      arrived: false,
      squadRally: false,
    };
    let rallyTargetIsTown = false;
    let dashTimer = 0;
    const dashDuration = 0.18;
    let dashCooldown = 0;
    let dashDirX = 0;
    let dashDirZ = -1;
    let dashTrailAcc = 0;
    let slashSwing = 0;
    let slashTimer = 0;
    const slashDuration = 0.44;
    let autoSlashCd = 0;
    let castTimer = 0;
    const castDuration = 0.85;
    let heroActionMode = 'idle';
    let footstepAcc = 0;
    let footstepSide = 1;
    let comboIdx = 0;
    let activeComboForm = 0;
    let mobFreezeTimer = 0;
    let mobSlowTimer = 0;
    let respawnTimer = 0;
    let nextRespawnInterval = 4.8;
    let manualFlightTimer = 0;
    let frameCounter = 0;

    // 真实主角血量、护盾、地图境界危险分层与锁敌状态
    let heroMaxHp = 1000;
    let heroHp = 1000;
    let heroShield = 0;
    let heroMaxShield = 350;
    let heroShieldTimer = 0;
    let heroShieldVfxTimer = 0;
    let heroShieldVfxColor = '#e2b548';
    let heroHitFlash = 0;
    let heroDeadTimer = 0;
    let heroRegenAcc = 0;
    let lastHeroHitAt = -99;
    let lockedTargetMob = null;
    let lockedTargetTimer = 0;
    let manualLockedMob = null;
    let hoveredMob = null;
    let _mobUidSeq = 0;
    let lastHitMob = null;
    let lastHitMobAt = -99;
    let focusedCombatMob = null;
    let targetLockSeal3d = null;
    let targetLockSealMat = null;
    let lockedReticleGroup = null;
    let lockedReticleOuter = null;
    let lockedReticleInner = null;
    let lockedReticleTicks = null;
    let hoverReticleMesh = null;
    const windupRingPool3d = [];
    const _windupSlotMobs = [null, null, null, null];
    const _windupSlotScore = [Infinity, Infinity, Infinity, Infinity];
    let curDangerLv = 0;
    let curDangerLabel = '安全区';
    let curInTown = true;

    // 升仙台渡劫黑云压境天雷风暴状态
    let worldStormActive = false;
    let worldStormFactor = 0;
    let stormBoltTimer = 0;
    const stormBolts3d = [];
    const stormBolts2d = [];
    let sharedBoltSegGeo = null;

    // sw50 6大剑道流派水墨战斗特效系统（零每帧分配对象池 + 惰性缓存程序化宣纸印章）
    const SCHOOL_ID_TO_STYLE = {
      body_temper: 'ink_steel',
      default: 'ink_steel',
      war_dps: 'heavy_crimson',
      war_tank: 'shield_gold',
      mage_dps: 'thunder_violet',
      mage_ctrl: 'star_indigo',
      priest_dps: 'talisman_flame',
      priest_heal: 'lotus_jade',
    };
    const SCHOOL_VFX_PALETTES = {
      ink_steel: {
        id: 'body_temper',
        primary: '#3d4448',
        secondary: '#1a1917',
        accent: '#d8e0e4',
        flash: '#cfd6d9',
        ring: '#4a5359',
        slashScale: 1.0,
      },
      heavy_crimson: {
        id: 'war_dps',
        primary: '#b62e22',
        secondary: '#241614',
        accent: '#e87c4a',
        flash: '#d45a44',
        ring: '#9e2b20',
        slashScale: 1.35,
      },
      shield_gold: {
        id: 'war_tank',
        primary: '#c9962c',
        secondary: '#262015',
        accent: '#f6df8c',
        flash: '#f0d482',
        ring: '#cfa036',
        slashScale: 1.08,
      },
      thunder_violet: {
        id: 'mage_dps',
        primary: '#7b42c8',
        secondary: '#1d1330',
        accent: '#f0e2ff',
        flash: '#b488f5',
        ring: '#743bc2',
        slashScale: 1.05,
      },
      star_indigo: {
        id: 'mage_ctrl',
        primary: '#325896',
        secondary: '#131e33',
        accent: '#c4e2ff',
        flash: '#8cbef2',
        ring: '#3c6cb0',
        slashScale: 1.12,
      },
      talisman_flame: {
        id: 'priest_dps',
        primary: '#d44424',
        secondary: '#2c1410',
        accent: '#f5a442',
        flash: '#eb7646',
        ring: '#c83b1e',
        slashScale: 1.06,
      },
      lotus_jade: {
        id: 'priest_heal',
        primary: '#2a8f72',
        secondary: '#162e27',
        accent: '#9ff0d0',
        flash: '#88e0be',
        ring: '#2f997a',
        slashScale: 1.06,
      },
    };
    let currentSchoolStyle = 'ink_steel';
    let currentSchoolId = 'body_temper';
    let currentSchoolColor = '';

    const _schoolStampCache2d = Object.create(null);
    const _schoolTexCache3d = Object.create(null);
    const schoolBolts3d = [];
    const schoolBoltPool3d = [];
    const schoolBolts2d = [];
    const schoolDecals3d = [];
    const schoolDecalPool3d = [];
    const schoolDecals2d = [];
    const schoolPillars3d = [];
    const schoolPillarPool3d = [];
    const schoolPillars2d = [];
    const schoolWisps3d = [];
    const schoolWisps2d = [];
    const schoolStarBlades3d = [];
    const schoolStarBlades2d = [];
    const schoolHeavyCrashing3d = [];
    const schoolHeavyCrashing2d = [];
    let schoolSwordWallGroup3d = null;
    const schoolSwordWallState = { active: false, timer: 0, maxTimer: 2.6, pulseAcc: 0, angle: 0 };
    let schoolThunderCloudGroup3d = null;
    const schoolThunderCloudState = { active: false, timer: 0, maxTimer: 2.0, x: 0, y: 0, z: 0, angle: 0 };
    let sharedSchoolPillarGeo = null;
    let sharedSchoolWispGeo = null;

    // 2D 水墨开放大世界回退引擎专属景物与特效池
    const petals2d = [];
    const dashGhosts2d = [];
    const slashFX2d = [];
    const rings2d = [];
    const rainSwords2d = [];
    const particles2d = [];
    const orbs2d = [];
    const spiritVfx2d = [];
    const fleetingStrikes2d = [];
    const worldProps2d = [];
    const contourHills2d = [];
    const cloudVeils2d = [];
    const heroTrail2d = [];
    let heroTrailAcc2d = 0;
    const _trail2dPtsX = new Float32Array(16);
    const _trail2dPtsY = new Float32Array(16);
    const _trail2dPtsS = new Float32Array(16);
    const drawList2d = [];

    // 2D 预烘焙宣纸纹理与泼墨晕染印章（零每帧 gradient/canvas 分配，锁定 60fps）
    let paperPattern2d = null;
    let xuanFiberPattern2d = null;
    let splashInkStamp2d = null;
    let softRectShadowStamp2d = null;
    let splashCyanStamp2d = null;
    let splashJadeStamp2d = null;
    let splashOchreStamp2d = null;
    let cloudVeilStamp2d = null;
    let pineCloudDark2d = null;
    let pineCloudJade2d = null;
    let willowCloudStamp2d = null;
    let mobSmokeDark2d = null;
    let heroAuraStamp2d = null;
    let heroImmortalAuraStamp2d = null;
    let demonAuraStamp2d = null;
    let softMobInkShadow2d = null;
    let calligraphySanctumStamp2d = null;
    let calligraphyPillarsStamp2d = null;
    let washStampJade2d = null;
    let washStampInk2d = null;
    let washStampMist2d = null;
    let washStampTomb2d = null;
    let washStampPurple2d = null;
    let washStampGold2d = null;
    let washStampRed2d = null;
    let orbStampGold2d = null;
    let orbStampJade2d = null;
    let lanternGlowStamp2d = null;
    let sunHaloStamp2d = null;
    let pondWashStamp2d = null;
    let baguaWashStamp2d = null;
    let pillarStampJade2d = null;
    let pillarStampGold2d = null;
    let pillarStampCinnabar2d = null;
    let pillarStampChest2d = null;
    let mobWashInk2d = null;
    let mobWashCrimson2d = null;
    let mobWashJade2d = null;
    let mobWashGold2d = null;
    let mobWashIce2d = null;
    let cachedScreenGradKey2d = '';
    let cachedSkyGrad2d = null;
    let cachedHorizonMistGrad2d = null;
    let cachedDangerVigGrad2d = null;
    let cachedScrollVigGrad2d = null;
    let cachedMtnGrads2d = [];

    // 3D 飘逸墨绸丝带、主角世界空间流线型御剑飞行拖尾与漂移云纱列表
    const heroRibbonMats = [];
    const driftingVeils3d = [];
    let heroAuraGroup = null;
    const FLIGHT_RIBBON_PTS = 14;
    const _flightPtsX = new Float32Array(FLIGHT_RIBBON_PTS);
    const _flightPtsY = new Float32Array(FLIGHT_RIBBON_PTS);
    const _flightPtsZ = new Float32Array(FLIGHT_RIBBON_PTS);
    let _flightRibbonInit = false;
    let _flightRibbonAcc = 0;
    let _flightRibbonVis = 0;
    let heroFlightRibbon3d = null;
    let heroFlightRibbonGeo = null;
    let heroFlightRibbonMat = null;

    // 同步配置
    let cfgIsIncarnate = false;
    let cfgSwordShape = 'classic';
    let cfgBasePalette = { blade: '#eef5f1', edge: '#2b6b5c', guard: '#b58732', vfx: '#2b6b5c' };
    let cfgPalette = { blade: '#eef5f1', edge: '#2b6b5c', guard: '#b58732', vfx: '#2b6b5c' };
    let cfgCustomSword = null;
    let cfgRealmStage = 0;
    let currentRealmStage = 0;
    let currentChapterNo = 1;

    const CUSTOM_SWORD_FINISH_PALETTES = {
      songyan:  { blade: '#d6d0c4', edge: '#1d1b18', guard: '#5c5852', vfx: '#4a4640' },
      qingcui:  { blade: '#d8e6df', edge: '#1d3830', guard: '#255d4f', vfx: '#255d4f' },
      zhusha:   { blade: '#edd9d1', edge: '#9e3026', guard: '#7a251e', vfx: '#9e3026' },
      gilt:     { blade: '#ede2c7', edge: '#8a611c', guard: '#b58732', vfx: '#9e7222' },
      xuanbing: { blade: '#dae4ee', edge: '#2e5077', guard: '#3b648f', vfx: '#2e5077' },
    };

    function hexToRgbTriplet(hex) {
      const s = String(hex || '').replace('#', '').trim();
      if (s.length === 3) {
        return [
          parseInt(s[0] + s[0], 16) || 0,
          parseInt(s[1] + s[1], 16) || 0,
          parseInt(s[2] + s[2], 16) || 0,
        ];
      }
      if (s.length >= 6) {
        return [
          parseInt(s.slice(0, 2), 16) || 0,
          parseInt(s.slice(2, 4), 16) || 0,
          parseInt(s.slice(4, 6), 16) || 0,
        ];
      }
      return null;
    }

    function blendHexColor(hexA, hexB, t) {
      const a = hexToRgbTriplet(hexA);
      const b = hexToRgbTriplet(hexB);
      if (!a || !b) return hexB || hexA || '#2b6b5c';
      const k = Math.max(0, Math.min(1, Number(t) || 0));
      const r = Math.round(a[0] + (b[0] - a[0]) * k);
      const g = Math.round(a[1] + (b[1] - a[1]) * k);
      const bl = Math.round(a[2] + (b[2] - a[2]) * k);
      return '#' + [r, g, bl].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
    }

    function getCustomSwordMetrics(spec) {
      const s = (spec && typeof spec === 'object') ? spec : null;
      if (!s) {
        return { active: false, lenScale: 1.0, widthScale: 1.0, curve: 0, bladeStyle: '', guardStyle: '', pommelStyle: '', inkFinish: '' };
      }
      const bladeStyle = String(s.blade_style || '');
      const rawLen = Number(s.blade_len);
      const rawWid = Number(s.blade_width);
      const rawCur = Number(s.curve);
      const lenScale = Number.isFinite(rawLen) ? Math.max(0.78, Math.min(1.28, rawLen)) : 1.0;
      const baseWid = Number.isFinite(rawWid) ? Math.max(0.72, Math.min(1.35, rawWid)) : 1.0;
      const styleWidMul = bladeStyle === 'zhongjian' ? 1.18 : bladeStyle === 'qingfeng' ? 0.90 : 1.0;
      const widthScale = Math.max(0.68, Math.min(1.52, baseWid * styleWidMul));
      const curve = Number.isFinite(rawCur) ? Math.max(-0.35, Math.min(0.35, rawCur)) : 0;
      return {
        active: true,
        lenScale,
        widthScale,
        curve,
        bladeStyle,
        guardStyle: String(s.guard_style || ''),
        pommelStyle: String(s.pommel_style || ''),
        inkFinish: String(s.ink_finish || ''),
      };
    }

    function recomputeEffectivePalette() {
      const next = { ...cfgBasePalette };
      const fin = cfgCustomSword && cfgCustomSword.ink_finish
        ? CUSTOM_SWORD_FINISH_PALETTES[cfgCustomSword.ink_finish]
        : null;
      if (fin) {
        next.blade = blendHexColor(next.blade || '#eef5f1', fin.blade, 0.62);
        next.edge = blendHexColor(next.edge || '#2b6b5c', fin.edge, 0.65);
        next.guard = blendHexColor(next.guard || '#b58732', fin.guard, 0.56);
        next.vfx = blendHexColor(next.vfx || '#2b6b5c', fin.vfx, 0.45);
      }
      cfgPalette = next;
    }
    let cfgBaseHp = 180;
    let cfgHeroPower = 120;
    let cfgHeroDmgRef = 30;
    let cfgBossMode = false;
    let cfgBossRealmStage = 2;
    let cfgBossRealmName = '易筋境·圆满';
    let cfgBossName = '';
    let bossLife = 1;
    let cfgTrialMode = false;
    let cfgEliteWave = false;
    let cfgBladeColor = '#2b6b5c';
    let cfgPartyAllies = [];
    let cfgOnSpecialSpawn = null;
    let cfgOnExploreInteract = null;
    let cfgOnHeroHit = null;
    let cfgOnHeroDeath = null;
    let cfgOnRallyArrived = null;
    let cfgOnPeerSkill = null;
    let cfgOnPickupDrop = null;
    let cfgOnBossChestOpen = null;
    let hideJunkDrops = true;
    let cfgHeroSig = '';
    let cfgPartySig = '';
    let cfgActiveFormation = null;

    // 阵法脚下虚影跟随状态（60fps 零每帧分配，3D 与 2D 回退共享）
    const squadFormationState = {
      active: false,
      initialized: false,
      cx: 0,
      cz: 0,
      outerAngle: 0,
      innerAngle: 0,
      opacity: 0.22,
      color: '#3d5266',
    };
    let squadFormationGroup = null;
    let squadFormOuterRing = null;
    let squadFormInnerBagua = null;
    let squadFormTicksGroup = null;
    let squadFormRuneDisc = null;
    let squadFormOuterMat = null;
    let squadFormInnerMat = null;
    let squadFormTickMat = null;
    let squadFormDiscMat = null;
    let squadFormLastColor = '';

    // 场景关键节点与扁平化动画列表（零 scene.traverse）
    let heroRoot = null;
    let heroModel = null;
    let heroShadowRing = null;
    let heroImmortalAuraMesh = null;
    let heroRealmHaloGroup = null;
    const _realmHaloCanvasCache = Object.create(null);
    const _realmHaloTexCache = Object.create(null);
    const _realmTmpColor = THREE ? new THREE.Color() : null;
    const _realmGoldColor = THREE ? new THREE.Color('#d8b45c') : null;
    const _realmJadeColor = THREE ? new THREE.Color('#4eb494') : null;
    const _realmCoolMistColor = THREE ? new THREE.Color('#6e8580') : null;
    let heroCastCircleMesh = null;
    let heroCastCircleMat = null;
    let heroHpBarGroup = null;
    let heroHpFillMesh = null;
    let heroHpFillMat = null;
    let heroShieldFillMesh = null;
    let heroShieldMesh = null;
    let heroShieldMat = null;
    let rallyBeacon3d = null;
    let rallyPennantPivot = null;
    let rallyBeaconRing = null;
    let rallyBeaconBeamMat = null;
    let groundMat = null;
    let skyMat = null;
    let skyDome = null;
    let baguaMesh = null;
    let baguaMat = null;
    let townSafeRingMesh = null;
    let ascendBaguaMesh = null;
    let ascendBaguaMat = null;
    const ascendBrazierOrbs = [];
    let pondRippleMat = null;
    let tombMistMat = null;
    let townWarpRingMesh = null;
    const horizonMats = [];
    const mistMats = [];
    const worldShaderMats = [];  // 扁平化追踪所有需同步 uTime 的 ShaderMaterial
    const biomeGroups3d = [];    // 外围 7 大秘境按距离裁剪组（距离 > 88 自动隐藏，稳锁 60fps）
    const explorePois = createInitialExplorePois();
    const explorePoiMeshes3d = []; // 野外探索奇遇点 3D 雕塑节点
    const bambooStalks = [];     // 摇曳翠竹引用
    const willowFronds = [];     // 溪边垂柳引用
    const pillarRings = [];      // 太虚石阵悬浮金印环引用
    const lotusPads3d = [];      // 墨溪寒潭漂浮墨莲
    const petalMotes = [];       // 随行飘落墨瓣
    const distantBirds3d = [];   // 4 只远空墨鸿（轻量 V 翼水墨飞鸟，< 0.02ms GPU 开销）
    const distantBirds2d = [
      { nx: 0.14, ny: 0.105, vx: 0.017, sc: 1.00, phase: 0.3, flapSpd: 4.2, bobAmp: 0.008 },
      { nx: 0.185, ny: 0.128, vx: 0.017, sc: 0.84, phase: 1.4, flapSpd: 4.5, bobAmp: 0.007 },
      { nx: 0.228, ny: 0.095, vx: 0.017, sc: 0.72, phase: 2.6, flapSpd: 4.8, bobAmp: 0.006 },
      { nx: 0.74, ny: 0.145, vx: 0.013, sc: 0.78, phase: 4.1, flapSpd: 3.9, bobAmp: 0.007 },
    ];
    const allySwords = [];       // 保持空置，绝不在主角左右常驻悬浮副剑
    const fleetingStrikes3d = []; // 战斗协斩时飞掠而过的「飞剑掠影」墨气剑光
    const coopPeers = [];        // 同屏共战道友（AI剑修 + 实时在线道友）
    let coopPeersInitialized = false;
    const _peerSkillTexCache = Object.create(null);
    const _mobNameplateCanvasCache = Object.create(null);
    const _mobNameplateTexCache = Object.create(null);
    const _mobNameplateMatCache = Object.create(null);
    const watercolorMistPlanes3d = [];
    let _bambooLeafSprigMat = null;
    let _inkShadowBlotMat = null;
    let _demonAuraRingMat = null;
    let _heroImmortalAuraMat = null;
    let _lanternCandleHaloMat = null;
    let _inkTileRoofTex = null;
    const _inkTileRoofMats = Object.create(null);
    let _pineNeedleFanTex = null;
    const _pineNeedleFanMats = Object.create(null);
    let _townMedallionMat = null;
    let _inkLotusPadMat = null;
    let _latticeWindowMat = null;
    let _inkWashWallMat = null;
    const _inkWashStoneMats = Object.create(null);
    let _softRectInkShadowMat = null;
    let _thatchRoofMat = null;
    let pillarCompassDisc3d = null;
    const shrineRibbons3d = [];
    let _watercolorMistCanvas = null;
    let _watercolorMistTex = null;
    let sharedPeerHpFrameGeo = null;
    let sharedPeerHpBgGeo = null;
    let sharedPeerHpFillGeo = null;
    let sharedPeerShFillGeo = null;
    let sharedPeerShieldDomeGeo = null;
    let sharedPeerShieldRingGeo = null;

    function isManualFlight() {
      return Boolean(
        manualFlightTimer > 0
        || Math.hypot(inputVx, inputVz) > 0.04
        || moveTarget
        || rallyState.active
        || dashTimer > 0
      );
    }

    function isHeroManuallyWalking() {
      return Boolean(!autoRoam && (Math.hypot(inputVx, inputVz) > 0.05 || moveTarget !== null));
    }

    function isHeroYujian() {
      return Boolean(isManualFlight() || cfgIsIncarnate || cfgRealmStage >= 2);
    }

    // 战斗与特效对象池
    const mobs = [];
    const demonPool = Object.create(null);
    const slashFX = [];
    const slashMatPool = [];
    const slashMeshPool = [];
    const rings = [];
    const ringMatPool = [];
    const ringMeshPool = [];
    const rainSwords = [];
    const rainSwordPool = Object.create(null);
    const particles = [];
    const particleMeshPool = [];
    const orbs = [];
    const groundDrops = [];
    const bossChests = [];
    let _dropSeq = 0;
    let _chestSeq = 0;
    const _dropLabelTexCache = Object.create(null);
    const _dropLabelMatCache = Object.create(null);
    let _dropLabelCacheCount = 0;
    const _lootPillarMatCache = Object.create(null);
    const _sharedLootTimeUniform = { value: 0 };
    const _sharedDemonTimeUniform = { value: 0 };
    const _fluidDemonMatCache = Object.create(null);
    let _fluidInkWispTex = null;
    const _fluidInkWispMatCache = Object.create(null);
    const sharedBasicMats = Object.create(null);
    const sharedEnvInkMats = Object.create(null);
    const _groundSplashDecalMats = Object.create(null);

    const CANONICAL_MOB_SPECIES = new Set([
      'bamboo_puppet', 'flame_fox', 'boar_demon', 'ink_toad', 'serpent_demon',
      'spider_demon', 'sword_ghost', 'golem', 'frost_wraith', 'lotus_demon',
      'shield', 'treasure', 'split', 'mini', 'boss',
    ]);

    function normalizeCanonicalSpecies(species, isBoss = false) {
      if (isBoss && root.InkExpansion?.bosses[species]) return species;
      if (!isBoss && root.InkExpansion?.small[species]) return species;
      if (isBoss) return 'boss';
      const raw = String(species || '').trim().toLowerCase();
      if (CANONICAL_MOB_SPECIES.has(raw)) return raw;
      if (raw.includes('boss')) return 'boss';
      if (raw.includes('fox')) return 'flame_fox';
      if (raw.includes('boar')) return 'boar_demon';
      if (raw.includes('toad') && raw.includes('treasure')) return 'treasure';
      if (raw.includes('toad')) return 'ink_toad';
      if (raw.includes('serpent') || raw.includes('snake')) return 'serpent_demon';
      if (raw.includes('spider')) return 'spider_demon';
      if (raw.includes('sword') || raw.includes('ghost')) return 'sword_ghost';
      if (raw.includes('golem')) return 'golem';
      if (raw.includes('frost') || raw.includes('wraith')) return 'frost_wraith';
      if (raw.includes('lotus')) return 'lotus_demon';
      if (raw.includes('shield')) return 'shield';
      if (raw.includes('treasure')) return 'treasure';
      if (raw.includes('mini')) return 'mini';
      if (raw.includes('split')) return 'split';
      return 'bamboo_puppet';
    }

    // 共享几何体
    let sharedSlashGeo = null;
    let sharedSpinSlashGeo = null;
    let sharedRingGeo = null;
    let sharedDropGeo = null;
    let sharedPetalGeo = null;
    let sharedOrbGeo = null;
    let sharedDropPouchGeo = null;
    let sharedDropJadeGeo = null;
    let sharedDropScrollGeo = null;
    let sharedRarePillarGeo = null;
    let sharedRareInnerPillarGeo = null;
    let sharedRareRingGeo = null;
    let sharedDropHaloGeo = null;
    let sharedChestBaseGeo = null;
    let sharedChestLidGeo = null;
    let sharedChestTrimBandGeo = null;
    let sharedChestRimGeo = null;
    let sharedChestLockGeo = null;
    let sharedChestGlowCoreGeo = null;
    let sharedChestLidTrimGeo = null;

    /* ----------------------------------------------------------------------
       辅助工具：安全复用 WebGLInkStage 建模器与着色器（附内置降级回退）
       ---------------------------------------------------------------------- */
    function getInkStage() {
      return root.WebGLInkStage || null;
    }

    function getShader(key, fallback) {
      const ink = getInkStage();
      if (ink && ink.shaders && typeof ink.shaders[key] === 'string' && ink.shaders[key].length > 20) {
        return ink.shaders[key];
      }
      return fallback;
    }

    function markSharedGeo(geo) {
      if (geo) {
        geo.userData = geo.userData || {};
        geo.userData._sharedGeo = true;
      }
      return geo;
    }

    function inkToneOpts(opts) {
      if (!opts || typeof opts !== 'object' || opts._inkToned) return opts;
      const o = { ...opts, _inkToned: true };
      const keys = Object.keys(o);
      for (let i = 0; i < keys.length; i++) {
        const v = o[keys[i]];
        if (typeof v === 'string' && v.charCodeAt(0) === 35) o[keys[i]] = inkHex(v);
      }
      return o;
    }

    function makeInkMatSafe(opts = {}) {
      opts = inkToneOpts(opts);
      const ink = getInkStage();
      if (ink && typeof ink.makeInkMat === 'function') {
        const m = ink.makeInkMat(opts);
        trackWorldShaderMat(m);
        return m;
      }
      return new THREE.MeshBasicMaterial({
        color: opts.mid || opts.lit || '#d6dfd9',
        transparent: opts.opacity !== undefined && opts.opacity < 1,
        opacity: opts.opacity !== undefined ? opts.opacity : 1,
        side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      });
    }

    function makeOutlineMatSafe(widthVal = 0.011, color = '#2e2a24', windAmp = 0, opacity = 1.0) {
      const ink = getInkStage();
      if (ink && typeof ink.makeOutlineMat === 'function') {
        const m = ink.makeOutlineMat(widthVal, color, windAmp, opacity);
        trackWorldShaderMat(m);
        return m;
      }
      return new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, transparent: opacity < 1, opacity });
    }

    function makeOutlinedMeshSafe(geo, inkOpts = {}, outlineWidth = 0, outlineColor = '#2e2a24') {
      inkOpts = inkToneOpts(inkOpts);
      const ink = getInkStage();
      // 地形地标与古松竹石默认使用零硬黑描边，依托 INK_NPR_FRAG 菲涅尔淡墨晕染呈现写意水墨轮廓
      if (outlineWidth > 0.0005 && ink && typeof ink.makeOutlinedMesh === 'function') {
        const g = ink.makeOutlinedMesh(geo, inkOpts, outlineWidth, outlineColor);
        if (g.userData.inkMat) trackWorldShaderMat(g.userData.inkMat);
        if (g.userData.outlineMat) trackWorldShaderMat(g.userData.outlineMat);
        return g;
      }
      const g = new THREE.Group();
      const mat = makeInkMatSafe(inkOpts);
      g.add(new THREE.Mesh(geo, mat));
      g.userData.inkMat = mat;
      return g;
    }

    function buildSwordSafe(shape, pal, opts) {
      const ink = getInkStage();
      if (ink && typeof ink.build3DSword === 'function') {
        const sw = ink.build3DSword(shape, pal, opts);
        registerGroupShaderMats(sw);
        return sw;
      }
      const g = new THREE.Group();
      const blade = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 2.2, 4),
        new THREE.MeshBasicMaterial({ color: (pal && pal.edge) || '#2b6b5c' })
      );
      blade.position.y = 1.1;
      g.add(blade);
      return g;
    }

    function buildSwordsmanSafe(pal, realmStage, opts = {}) {
      const ink = getInkStage();
      if (ink && typeof ink.build3DSwordsman === 'function') {
        const man = ink.build3DSwordsman(pal, realmStage, opts);
        man.rotation.y = 0; // 对齐 +Z 朝向以适配大世界自由转向
        registerGroupShaderMats(man);
        return man;
      }
      const g = new THREE.Group();
      const body = makeOutlinedMeshSafe(
        new THREE.CylinderGeometry(0.24, 0.36, 1.55, 10),
        { lit: '#f5f0e6', mid: '#c9dbd3', shadow: '#3d554e', rim: '#7ad4b8' },
        0.012,
        '#2e2a24'
      );
      body.position.y = 0.85;
      g.add(body);
      const hat = makeOutlinedMeshSafe(
        new THREE.ConeGeometry(0.62, 0.28, 12),
        { lit: '#e4d5b7', mid: '#8c7654', shadow: '#382e20', rim: '#f5e8c8' },
        0.010,
        '#2e2a24'
      );
      hat.position.y = 1.92;
      g.add(hat);
      return g;
    }

    let mobSharedGeos = null;

    /* 预烘焙 64x64 地面宣纸湿墨接触影（深松烟墨心向生宣自然渗化，令立体墨兽牢牢扎根大地） */
    function getInkShadowBlotMat() {
      if (_inkShadowBlotMat) return _inkShadowBlotMat;
      if (!THREE || typeof document === 'undefined') return getSharedBasicMat('#13171d', false, 0.42);
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext('2d');
      if (!ctx) return getSharedBasicMat('#13171d', false, 0.42);
      ctx.clearRect(0, 0, 64, 64);

      // 多层偏心湿墨渗化圈：松烟焦墨核心 -> 润墨晕散 -> 生宣无痕衰减
      const blobs = [
        { x: 32, y: 32, r: 29, a0: 0.46, a1: 0.16 },
        { x: 28, y: 33, r: 24, a0: 0.34, a1: 0.11 },
        { x: 36, y: 31, r: 22, a0: 0.30, a1: 0.09 },
        { x: 32, y: 32, r: 16, a0: 0.54, a1: 0.22 },
      ];
      for (let i = 0; i < blobs.length; i++) {
        const b = blobs[i];
        const g = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, b.r);
        g.addColorStop(0, `rgba(14, 18, 22, ${b.a0})`);
        g.addColorStop(0.54, `rgba(21, 26, 31, ${b.a1})`);
        g.addColorStop(1, 'rgba(21, 26, 31, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        opacity: 0.96,
      });
      mat.userData = { _sharedMat: true };
      _inkShadowBlotMat = mat;
      return mat;
    }

    /* 预烘焙 64x64 精英/妖王克制朱砂地印（仅用于首领与精英妖物，普通怪禁用同心光环） */
    function getDemonAuraRingMat() {
      if (_demonAuraRingMat) return _demonAuraRingMat;
      if (!THREE || typeof document === 'undefined') return getSharedBasicMat('#9e3022', true, 0.28, true);
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext('2d');
      if (!ctx) return getSharedBasicMat('#9e3022', true, 0.28, true);
      ctx.clearRect(0, 0, 64, 64);

      const g = ctx.createRadialGradient(32, 32, 8, 32, 32, 30);
      g.addColorStop(0.0, 'rgba(18, 16, 18, 0.16)');
      g.addColorStop(0.52, 'rgba(142, 42, 28, 0.22)');
      g.addColorStop(0.76, 'rgba(156, 46, 30, 0.28)');
      g.addColorStop(1.0, 'rgba(24, 16, 16, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(32, 32, 30, 0, Math.PI * 2);
      ctx.fill();

      // 断续手绘朱砂印弧（克制破墨，绝非刺眼橙环）
      ctx.strokeStyle = 'rgba(164, 46, 30, 0.52)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        const a0 = k * ((Math.PI * 2) / 3) + 0.18;
        ctx.beginPath();
        ctx.arc(32, 32, 22, a0, a0 + 1.55);
        ctx.stroke();
      }

      const tex = new THREE.CanvasTexture(c);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      mat.userData = { _sharedMat: true };
      _demonAuraRingMat = mat;
      return mat;
    }

    /* 预烘焙 64x64 剑修足下清雅宣白碧玉仙环（冷调清辉 vs 妖物熏朱砂，敌我极性一秒分明） */
    function getHeroImmortalAuraMat() {
      if (_heroImmortalAuraMat) return _heroImmortalAuraMat;
      if (!THREE || typeof document === 'undefined') return getSharedBasicMat('#4aa88c', true, 0.42, true);
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext('2d');
      if (!ctx) return getSharedBasicMat('#4aa88c', true, 0.42, true);
      ctx.clearRect(0, 0, 64, 64);

      const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
      g.addColorStop(0.0, 'rgba(244, 240, 232, 0.45)');
      g.addColorStop(0.42, 'rgba(244, 240, 232, 0.28)');
      g.addColorStop(0.68, 'rgba(74, 168, 140, 0.36)');
      g.addColorStop(0.86, 'rgba(74, 168, 140, 0.14)');
      g.addColorStop(1.0, 'rgba(74, 168, 140, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(32, 32, 31, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(74, 168, 140, 0.62)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(32, 32, 23, 0, Math.PI * 2);
      ctx.stroke();

      const tex = new THREE.CanvasTexture(c);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      mat.userData = { _sharedMat: true };
      _heroImmortalAuraMat = mat;
      return mat;
    }

    /* ======================================================================
       sw51 四大修仙篇章视觉演化（凡胎炼体 / 引气入道 / 结丹问婴 / 化神合道）
       零每帧分配：预烘焙 256×256 宣纸古金水墨书法剑轮 + 池化 4 柄微缩悬剑 + 足下流派灵环
       ====================================================================== */
    function resolveRealmChapterNo(stage, explicitChapterNo) {
      if (explicitChapterNo !== undefined && explicitChapterNo !== null && explicitChapterNo !== '') {
        const ch = Math.round(Number(explicitChapterNo));
        if (Number.isFinite(ch) && ch >= 1 && ch <= 4) return ch;
      }
      const st = Math.max(0, Math.min(9, Math.round(Number(stage) || 0)));
      if (st <= 1) return 1; // 炼体引气: 炼体 / 炼气
      if (st <= 3) return 2; // 筑基金丹: 筑基 / 金丹
      if (st <= 5) return 3; // 元婴化神: 元婴 / 化神
      return 4;              // 炼虚渡劫: 炼虚 / 合体 / 大乘 / 渡劫
    }

    function getRealmSchoolTintHex() {
      if (currentSchoolColor && /^#[0-9a-fA-F]{3,8}$/.test(currentSchoolColor)) return currentSchoolColor;
      const pal = SCHOOL_VFX_PALETTES[currentSchoolStyle];
      if (pal && currentSchoolStyle !== 'ink_steel' && pal.primary) return pal.primary;
      return (cfgPalette && cfgPalette.vfx) || '#3c8a73';
    }

    function getRealmHaloCanvas2D(variant = 'primary') {
      if (_realmHaloCanvasCache[variant]) return _realmHaloCanvasCache[variant];
      if (typeof document === 'undefined') return null;
      const isQiRing = variant === 'qi_ring';
      const sz = isQiRing ? 128 : 256;
      const cv = document.createElement('canvas');
      cv.width = sz;
      cv.height = sz;
      const c = cv.getContext('2d');
      if (!c) return null;
      const half = sz * 0.5;
      c.clearRect(0, 0, sz, sz);

      if (isQiRing) {
        // 中性宣白羽化灵气足环（通过材质 color 实时染成流派色或金玉色，零重建）
        const rg = c.createRadialGradient(half, half, 14, half, half, 61);
        rg.addColorStop(0.0, 'rgba(255, 252, 244, 0.00)');
        rg.addColorStop(0.50, 'rgba(255, 252, 244, 0.14)');
        rg.addColorStop(0.74, 'rgba(255, 252, 244, 0.56)');
        rg.addColorStop(0.88, 'rgba(255, 252, 244, 0.24)');
        rg.addColorStop(1.0, 'rgba(255, 252, 244, 0.00)');
        c.fillStyle = rg;
        c.fillRect(0, 0, sz, sz);

        c.save();
        c.translate(half, half);
        c.lineCap = 'round';
        // 外圈破墨飞白弧
        c.strokeStyle = 'rgba(255, 252, 244, 0.86)';
        c.lineWidth = 3.2;
        for (let k = 0; k < 4; k++) {
          const a0 = k * Math.PI * 0.5 + 0.14;
          c.beginPath();
          c.arc(0, 0, 50, a0, a0 + Math.PI * 0.36);
          c.stroke();
        }
        // 内圈细灵气环
        c.strokeStyle = 'rgba(255, 252, 244, 0.52)';
        c.lineWidth = 1.6;
        c.beginPath();
        c.arc(0, 0, 41, 0, Math.PI * 2);
        c.stroke();
        // 四方灵脉星点
        c.fillStyle = 'rgba(255, 253, 246, 0.92)';
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI * 0.5;
          c.beginPath();
          c.arc(Math.cos(a) * 50, Math.sin(a) * 50, 2.8, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      } else if (variant === 'celestial') {
        // 第4篇章「化神合道」外层合道仙轮（矿石青玉 + 泥金反旋书法双圆 + 十二辰微刻）
        const rg = c.createRadialGradient(half, half, 66, half, half, 126);
        rg.addColorStop(0.0, 'rgba(78, 178, 148, 0.00)');
        rg.addColorStop(0.42, 'rgba(78, 178, 148, 0.14)');
        rg.addColorStop(0.72, 'rgba(232, 198, 108, 0.34)');
        rg.addColorStop(0.88, 'rgba(130, 224, 194, 0.20)');
        rg.addColorStop(1.0, 'rgba(78, 178, 148, 0.00)');
        c.fillStyle = rg;
        c.fillRect(0, 0, sz, sz);

        c.save();
        c.translate(half, half);
        c.lineCap = 'round';
        // 外层青玉毛笔长弧（三段留白飞白）
        for (let k = 0; k < 3; k++) {
          const a0 = k * (Math.PI * 2 / 3) + 0.12;
          c.strokeStyle = 'rgba(84, 186, 154, 0.78)';
          c.lineWidth = 5.4;
          c.beginPath();
          c.arc(0, 0, 111, a0, a0 + Math.PI * 0.52);
          c.stroke();

          c.strokeStyle = 'rgba(244, 218, 138, 0.88)';
          c.lineWidth = 2.4;
          c.beginPath();
          c.arc(0, 0, 104, a0 + 0.08, a0 + Math.PI * 0.48);
          c.stroke();
        }
        // 松烟细墨内衬环
        c.strokeStyle = 'rgba(34, 38, 36, 0.44)';
        c.lineWidth = 2.0;
        c.beginPath();
        c.arc(0, 0, 96, 0, Math.PI * 2);
        c.stroke();
        // 十二天干仙刻与云气卷笔
        for (let k = 0; k < 12; k++) {
          const a = (k * Math.PI * 2) / 12;
          const isMajor = (k % 3) === 0;
          const r0 = isMajor ? 92 : 98;
          const r1 = isMajor ? 120 : 114;
          c.strokeStyle = isMajor ? 'rgba(248, 228, 158, 0.92)' : 'rgba(148, 228, 200, 0.62)';
          c.lineWidth = isMajor ? 2.8 : 1.5;
          c.beginPath();
          c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
          c.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
          c.stroke();
          if (isMajor) {
            // 四方仙剑菱芒
            const tx = Math.cos(a) * 116;
            const ty = Math.sin(a) * 116;
            c.fillStyle = 'rgba(255, 246, 206, 0.95)';
            c.beginPath();
            c.arc(tx, ty, 3.6, 0, Math.PI * 2);
            c.fill();
          }
        }
        c.restore();
      } else {
        // 第3/4篇章「背后剑轮光相」古金松烟书法圆相（纯毛笔曲线 + 八卦爻刻，零系统字体）
        const rg = c.createRadialGradient(half, half, 48, half, half, 124);
        rg.addColorStop(0.0, 'rgba(226, 188, 96, 0.00)');
        rg.addColorStop(0.35, 'rgba(226, 188, 96, 0.12)');
        rg.addColorStop(0.68, 'rgba(218, 178, 86, 0.36)');
        rg.addColorStop(0.84, 'rgba(42, 38, 34, 0.24)');
        rg.addColorStop(1.0, 'rgba(42, 38, 34, 0.00)');
        c.fillStyle = rg;
        c.fillRect(0, 0, sz, sz);

        c.save();
        c.translate(half, half);
        c.lineCap = 'round';
        // 松烟焦墨书法主环（两段带飞白收锋的泼墨圆弧）
        c.strokeStyle = 'rgba(34, 31, 28, 0.72)';
        c.lineWidth = 9.0;
        c.beginPath();
        c.arc(0, 0, 95, 0.14, Math.PI * 1.18);
        c.stroke();
        c.lineWidth = 6.2;
        c.beginPath();
        c.arc(0, 0, 95, Math.PI * 1.28, Math.PI * 1.94);
        c.stroke();

        // 泥金叠笔高光主环（与松烟相映成宋画泥金禅圆）
        c.strokeStyle = 'rgba(224, 184, 92, 0.90)';
        c.lineWidth = 4.6;
        c.beginPath();
        c.arc(0, 0, 94, 0.08, Math.PI * 1.88);
        c.stroke();
        c.strokeStyle = 'rgba(252, 236, 178, 0.88)';
        c.lineWidth = 1.9;
        c.beginPath();
        c.arc(0, 0, 92, 0.30, Math.PI * 1.62);
        c.stroke();

        // 内圈细泥金圆线
        c.strokeStyle = 'rgba(232, 198, 114, 0.66)';
        c.lineWidth = 1.7;
        c.beginPath();
        c.arc(0, 0, 76, 0, Math.PI * 2);
        c.stroke();

        // 八卦方位微刻（纯几何短爻线，零文字）
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          c.save();
          c.rotate(a);
          c.strokeStyle = (k % 2 === 0) ? 'rgba(246, 224, 152, 0.86)' : 'rgba(54, 48, 42, 0.66)';
          c.lineWidth = 2.0;
          if (k % 2 === 0) {
            c.beginPath();
            c.moveTo(81, -7);
            c.lineTo(81, 7);
            c.moveTo(86, -5);
            c.lineTo(86, 5);
            c.stroke();
          } else {
            c.beginPath();
            c.moveTo(81, -7);
            c.lineTo(81, -1.8);
            c.moveTo(81, 1.8);
            c.lineTo(81, 7);
            c.stroke();
          }
          c.restore();
        }

        // 四方剑锋金芒菱点
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI * 0.5;
          c.save();
          c.rotate(a);
          c.fillStyle = 'rgba(255, 245, 204, 0.94)';
          c.beginPath();
          c.moveTo(106, 0);
          c.lineTo(98, 3.6);
          c.lineTo(92, 0);
          c.lineTo(98, -3.6);
          c.closePath();
          c.fill();
          c.restore();
        }
        c.restore();
      }

      _realmHaloCanvasCache[variant] = cv;
      return cv;
    }

    function getRealmHaloTex(variant = 'primary') {
      if (_realmHaloTexCache[variant]) return _realmHaloTexCache[variant];
      if (!THREE) return null;
      const cv = getRealmHaloCanvas2D(variant);
      if (!cv) return null;
      const tex = new THREE.CanvasTexture(cv);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      _realmHaloTexCache[variant] = tex;
      return tex;
    }

    function createMiniOrbitSwordBladeGeo() {
      const geo = new THREE.BufferGeometry();
      // 轻盈菱脊微缩灵剑（沿 +Y 朝向剑尖，长 0.82）
      const verts = new Float32Array([
        0.0,  0.46,  0.00,  -0.075, -0.22,  0.00,   0.00, -0.26,  0.032,
        0.0,  0.46,  0.00,   0.00,  -0.26,  0.032,  0.075, -0.22,  0.00,
        0.0,  0.46,  0.00,   0.075, -0.22,  0.00,   0.00, -0.26, -0.032,
        0.0,  0.46,  0.00,   0.00,  -0.26, -0.032, -0.075, -0.22,  0.00,
      ]);
      geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      geo.computeVertexNormals();
      return markSharedGeo(geo);
    }

    function buildHeroRealmHalo3D() {
      if (mode2D || !THREE || !heroRoot) return;
      if (heroRealmHaloGroup) return;

      heroRealmHaloGroup = new THREE.Group();
      heroRealmHaloGroup.name = 'heroRealmHaloGroup';

      // 1. 第2~4篇章足下流派灵气环（水平贴地，随 rootHover 补偿）
      const qiTex = getRealmHaloTex('qi_ring');
      const underfootQiMat = new THREE.MeshBasicMaterial({
        map: qiTex,
        color: '#3c8a73',
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const underfootQiMesh = new THREE.Mesh(markSharedGeo(new THREE.PlaneGeometry(3.45, 3.45)), underfootQiMat);
      underfootQiMesh.rotation.x = -Math.PI * 0.5;
      underfootQiMesh.position.set(0, 0.068, 0);
      underfootQiMesh.renderOrder = 4;
      underfootQiMesh.visible = false;
      heroRealmHaloGroup.add(underfootQiMesh);

      // 第4篇章专属外层金玉反旋灵环
      const outerFootRingMat = new THREE.MeshBasicMaterial({
        map: qiTex,
        color: '#d8b962',
        transparent: true,
        opacity: 0.50,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const outerFootRingMesh = new THREE.Mesh(markSharedGeo(new THREE.PlaneGeometry(4.50, 4.50)), outerFootRingMat);
      outerFootRingMesh.rotation.x = -Math.PI * 0.5;
      outerFootRingMesh.position.set(0, 0.062, 0);
      outerFootRingMesh.renderOrder = 3;
      outerFootRingMesh.visible = false;
      heroRealmHaloGroup.add(outerFootRingMesh);

      // 2. 第2~4篇章周身徐徐升腾的灵气墨尘（8颗静态池化微粒，零每帧分配）
      const motesGroup = new THREE.Group();
      const moteGeo = markSharedGeo(new THREE.OctahedronGeometry(0.072, 0));
      const motesMat = new THREE.MeshBasicMaterial({
        color: '#6ec4a8',
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const qiMotes = [];
      for (let i = 0; i < 8; i++) {
        const m = new THREE.Mesh(moteGeo, motesMat);
        m.renderOrder = 6;
        motesGroup.add(m);
        qiMotes.push({
          mesh: m,
          angleOff: (i * Math.PI * 2) / 8 + (i % 2) * 0.25,
          radius: 0.86 + (i % 3) * 0.18,
          speed: 0.34 + (i % 4) * 0.06,
          phase: i / 8,
          baseScale: 0.82 + (i % 3) * 0.22,
        });
      }
      motesGroup.visible = false;
      heroRealmHaloGroup.add(motesGroup);

      // 3. 第3~4篇章背后悬浮剑轮光相 + 池化 4 柄环绕微缩灵剑（倾斜面向高俯视镜头）
      const backHaloPivot = new THREE.Group();
      backHaloPivot.rotation.order = 'YXZ';
      backHaloPivot.position.set(0, 1.62, -0.48);
      backHaloPivot.visible = false;

      const primaryHaloMat = new THREE.MeshBasicMaterial({
        map: getRealmHaloTex('primary'),
        color: '#ffffff',
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const primaryHaloMesh = new THREE.Mesh(markSharedGeo(new THREE.PlaneGeometry(2.88, 2.88)), primaryHaloMat);
      primaryHaloMesh.renderOrder = 5;
      backHaloPivot.add(primaryHaloMesh);

      const celestialHaloMat = new THREE.MeshBasicMaterial({
        map: getRealmHaloTex('celestial'),
        color: '#ffffff',
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const celestialHaloMesh = new THREE.Mesh(markSharedGeo(new THREE.PlaneGeometry(3.75, 3.75)), celestialHaloMat);
      celestialHaloMesh.position.z = -0.05;
      celestialHaloMesh.renderOrder = 4;
      celestialHaloMesh.visible = false;
      backHaloPivot.add(celestialHaloMesh);

      // 4 柄预池化微缩灵剑（第3篇章显 2 柄，第4篇章显 4 柄）
      const miniBladeGeo = createMiniOrbitSwordBladeGeo();
      const miniGuardGeo = markSharedGeo(new THREE.BoxGeometry(0.24, 0.052, 0.052));
      const miniGlowGeo = markSharedGeo(new THREE.PlaneGeometry(0.24, 0.94));
      const miniBladeMat = new THREE.MeshBasicMaterial({
        color: '#f6eed2',
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const miniGuardMat = new THREE.MeshBasicMaterial({
        color: '#cfa03c',
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      });
      const miniGlowMat = new THREE.MeshBasicMaterial({
        color: '#e5c668',
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const miniSwords = [];
      for (let i = 0; i < 4; i++) {
        const sw = new THREE.Group();
        const blade = new THREE.Mesh(miniBladeGeo, miniBladeMat);
        blade.renderOrder = 7;
        sw.add(blade);
        const guard = new THREE.Mesh(miniGuardGeo, miniGuardMat);
        guard.position.set(0, -0.24, 0);
        guard.renderOrder = 7;
        sw.add(guard);
        const glow = new THREE.Mesh(miniGlowGeo, miniGlowMat);
        glow.position.set(0, 0.06, -0.015);
        glow.renderOrder = 6;
        sw.add(glow);
        sw.visible = false;
        backHaloPivot.add(sw);
        miniSwords.push(sw);
      }

      heroRealmHaloGroup.add(backHaloPivot);
      heroRealmHaloGroup.userData = {
        underfootQiMesh,
        underfootQiMat,
        outerFootRingMesh,
        outerFootRingMat,
        motesGroup,
        qiMotes,
        motesMat,
        backHaloPivot,
        primaryHaloMesh,
        primaryHaloMat,
        celestialHaloMesh,
        celestialHaloMat,
        miniSwords,
        miniBladeMat,
        miniGlowMat,
      };
      heroRoot.add(heroRealmHaloGroup);
      syncHeroRealmHaloAppearance();
    }

    function syncHeroRealmHaloAppearance() {
      const ch = currentChapterNo;
      const schoolHex = getRealmSchoolTintHex();

      // 调和主角足下基础仙环与墨影，令第1篇章保持清雅凡胎克制，第2~4篇章层次递进
      if (!mode2D && heroShadowRing && heroShadowRing.material && heroShadowRing.material.uniforms) {
        if (ch <= 1) {
          if (_realmCoolMistColor) heroShadowRing.material.uniforms.uColor.value.copy(_realmCoolMistColor);
          heroShadowRing.material.uniforms.uOpacity.value = 0.24;
          heroShadowRing.scale.setScalar(0.96);
        } else if (ch === 2) {
          heroShadowRing.material.uniforms.uColor.value.set(schoolHex);
          heroShadowRing.material.uniforms.uOpacity.value = 0.42;
          heroShadowRing.scale.setScalar(1.08);
        } else if (ch === 3) {
          if (_realmTmpColor && _realmGoldColor) {
            _realmTmpColor.set(schoolHex).lerp(_realmGoldColor, 0.28);
            heroShadowRing.material.uniforms.uColor.value.copy(_realmTmpColor);
          }
          heroShadowRing.material.uniforms.uOpacity.value = 0.48;
          heroShadowRing.scale.setScalar(1.14);
        } else {
          if (_realmTmpColor && _realmJadeColor && _realmGoldColor) {
            _realmTmpColor.copy(_realmJadeColor).lerp(_realmGoldColor, 0.35);
            heroShadowRing.material.uniforms.uColor.value.copy(_realmTmpColor);
          }
          heroShadowRing.material.uniforms.uOpacity.value = 0.54;
          heroShadowRing.scale.setScalar(1.20);
        }
      }
      if (!mode2D && heroImmortalAuraMesh && heroImmortalAuraMesh.material) {
        heroImmortalAuraMesh.material.opacity = ch <= 1 ? 0.32 : (ch === 2 ? 0.58 : (ch === 3 ? 0.70 : 0.80));
        heroImmortalAuraMesh.scale.setScalar(ch <= 1 ? 0.94 : (ch === 2 ? 1.08 : (ch === 3 ? 1.15 : 1.22)));
      }

      if (mode2D || !heroRealmHaloGroup || !heroRealmHaloGroup.userData) return;
      const ud = heroRealmHaloGroup.userData;

      // Chapter 1: 纯净凡胎，无悬浮剑轮与灵气足环
      ud.underfootQiMesh.visible = ch >= 2;
      ud.outerFootRingMesh.visible = ch >= 4;
      ud.motesGroup.visible = ch >= 2;
      ud.backHaloPivot.visible = ch >= 3;
      ud.primaryHaloMesh.visible = ch >= 3;
      ud.celestialHaloMesh.visible = ch >= 4;

      const activeMotes = ch === 2 ? 5 : (ch === 3 ? 6 : (ch >= 4 ? 8 : 0));
      for (let i = 0; i < ud.qiMotes.length; i++) {
        ud.qiMotes[i].mesh.visible = i < activeMotes;
      }

      const activeSwords = ch === 3 ? 2 : (ch >= 4 ? 4 : 0);
      for (let i = 0; i < ud.miniSwords.length; i++) {
        ud.miniSwords[i].visible = i < activeSwords;
      }

      if (_realmTmpColor && _realmGoldColor && _realmJadeColor) {
        if (ch === 2) {
          ud.underfootQiMat.color.set(schoolHex);
          ud.motesMat.color.set(schoolHex).lerp(_realmCoolMistColor, 0.15);
        } else if (ch === 3) {
          _realmTmpColor.set(schoolHex).lerp(_realmGoldColor, 0.34);
          ud.underfootQiMat.color.copy(_realmTmpColor);
          ud.motesMat.color.copy(_realmTmpColor);
          ud.miniBladeMat.color.set('#f7efd4');
          ud.miniGlowMat.color.copy(_realmGoldColor);
        } else if (ch >= 4) {
          _realmTmpColor.copy(_realmJadeColor).lerp(_realmGoldColor, 0.36);
          ud.underfootQiMat.color.copy(_realmTmpColor);
          ud.outerFootRingMat.color.copy(_realmGoldColor).lerp(_realmJadeColor, 0.25);
          ud.motesMat.color.copy(_realmJadeColor).lerp(_realmGoldColor, 0.45);
          ud.miniBladeMat.color.set('#eefbf4');
          ud.miniGlowMat.color.copy(_realmJadeColor).lerp(_realmGoldColor, 0.40);
        }
      }
    }

    function updateHeroRealmHalo3D(t, rootHover, isYujian) {
      if (mode2D || !heroRealmHaloGroup || !heroRealmHaloGroup.userData) return;
      const alive = heroDeadTimer <= 0;
      const ch = currentChapterNo;
      heroRealmHaloGroup.visible = alive && ch >= 2;
      if (!heroRealmHaloGroup.visible) return;

      const ud = heroRealmHaloGroup.userData;
      // 1. 足下流派灵环脉冲 + 第4篇章金玉外环反旋
      if (ud.underfootQiMesh.visible) {
        const pulse = 1.0 + Math.sin(t * 2.5) * 0.055;
        const baseS = ch >= 4 ? 1.16 : (ch === 3 ? 1.08 : 1.0);
        ud.underfootQiMesh.position.y = 0.068 - rootHover;
        ud.underfootQiMesh.scale.setScalar(baseS * pulse);
        ud.underfootQiMesh.rotation.z = t * 0.32;
        ud.underfootQiMat.opacity = (ch >= 4 ? 0.72 : (ch === 3 ? 0.62 : 0.48)) + Math.sin(t * 2.5) * 0.08;
      }
      if (ud.outerFootRingMesh.visible) {
        const p2 = 1.0 + Math.cos(t * 1.9) * 0.045;
        ud.outerFootRingMesh.position.y = 0.062 - rootHover;
        ud.outerFootRingMesh.scale.setScalar(p2);
        ud.outerFootRingMesh.rotation.z = -t * 0.24;
        ud.outerFootRingMat.opacity = 0.56 + Math.cos(t * 1.9) * 0.10;
      }

      // 2. 周身升腾灵气微尘（零分配原位更新）
      if (ud.motesGroup.visible) {
        const activeMotes = ch === 2 ? 5 : (ch === 3 ? 6 : 8);
        for (let i = 0; i < activeMotes; i++) {
          const mt = ud.qiMotes[i];
          const u = (t * mt.speed + mt.phase) % 1.0;
          const ang = mt.angleOff + t * 0.65;
          const rad = mt.radius * (1.0 - u * 0.22);
          const env = Math.sin(u * Math.PI);
          mt.mesh.position.set(
            Math.cos(ang) * rad,
            0.14 - rootHover * 0.5 + u * 2.05,
            Math.sin(ang) * rad
          );
          mt.mesh.rotation.y = t * 1.8 + i;
          mt.mesh.scale.setScalar(mt.baseScale * (0.35 + 0.85 * env));
        }
      }

      // 3. 第3~4篇章背后悬浮剑轮光相 + 微缩灵剑环绕（始终朝向高俯视等距镜头并稳居剑修身后）
      if (ud.backHaloPivot.visible) {
        const dBack = 0.50;
        const sinY = Math.sin(heroYaw);
        const cosY = Math.cos(heroYaw);
        ud.backHaloPivot.position.set(
          dBack * sinY,
          1.62 + (isYujian ? 0.20 : 0.0) + Math.sin(t * 2.2) * 0.05,
          -dBack * cosY
        );
        ud.backHaloPivot.rotation.y = -heroYaw;
        ud.backHaloPivot.rotation.x = -0.56;

        ud.primaryHaloMesh.rotation.z = -t * 0.42;
        const haloBreath = 1.0 + Math.sin(t * 2.0) * 0.035;
        ud.primaryHaloMesh.scale.setScalar((ch >= 4 ? 1.04 : 0.96) * haloBreath);
        ud.primaryHaloMat.opacity = (ch >= 4 ? 0.90 : 0.82) + Math.sin(t * 2.4) * 0.06;

        if (ud.celestialHaloMesh.visible) {
          ud.celestialHaloMesh.rotation.z = t * 0.28;
          ud.celestialHaloMesh.scale.setScalar(1.0 + Math.cos(t * 1.7) * 0.04);
          ud.celestialHaloMat.opacity = 0.82 + Math.cos(t * 2.1) * 0.08;
        }

        const nSw = ch >= 4 ? 4 : 2;
        const orbitR = ch >= 4 ? 1.54 : 1.26;
        const orbitSpeed = ch >= 4 ? 0.95 : 0.72;
        const step = (Math.PI * 2) / nSw;
        for (let i = 0; i < nSw; i++) {
          const sw = ud.miniSwords[i];
          const a = t * orbitSpeed + i * step;
          sw.position.set(
            Math.cos(a) * orbitR,
            Math.sin(a) * orbitR,
            0.06 + Math.sin(t * 3.1 + i * 1.57) * 0.04
          );
          sw.rotation.set(0, 0, a);
        }
      }
    }

    /* 预烘焙 128x128 郑板桥/宋画水墨竹叶簇贴图（全局初始化一次生成，零每帧分配） */
    function getBambooLeafSprigMat() {
      if (_bambooLeafSprigMat) return _bambooLeafSprigMat;
      if (!THREE || typeof document === 'undefined') return getSharedBasicMat('#2b3832', true, 0.92);
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d');
      if (!ctx) return getSharedBasicMat('#2b3832', true, 0.92);
      ctx.clearRect(0, 0, 128, 128);

      // 细劲墨竹枝梗
      ctx.strokeStyle = 'rgba(24, 32, 28, 0.86)';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(64, 118);
      ctx.quadraticCurveTo(60, 86, 56, 54);
      ctx.moveTo(61, 88);
      ctx.quadraticCurveTo(74, 74, 86, 58);
      ctx.moveTo(58, 72);
      ctx.quadraticCurveTo(44, 62, 34, 52);
      ctx.stroke();

      // 书法「个/介」字披针形墨竹叶（二次贝塞尔运笔，起笔藏锋、中腹丰润、出锋尖逸）
      const drawInkLeaf = (ox, oy, ang, len, wid, color, alpha) => {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(ang);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(len * 0.28, -wid, len, wid * 0.18);
        ctx.quadraticCurveTo(len * 0.34, wid * 0.72, 0, 0);
        ctx.closePath();
        ctx.fill();
        // 极淡叶脉留白笔意
        ctx.strokeStyle = 'rgba(220, 224, 214, 0.14)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(len * 0.08, 0);
        ctx.quadraticCurveTo(len * 0.45, -wid * 0.15, len * 0.84, wid * 0.10);
        ctx.stroke();
        ctx.restore();
      };

      // 远层淡墨衬叶（虚）
      drawInkLeaf(56, 58, -2.55, 42, 6.2, '#3b4e45', 0.62);
      drawInkLeaf(82, 62, -0.58, 40, 5.8, '#3b4e45', 0.60);
      // 中层青黛墨叶（润）
      drawInkLeaf(38, 55, -2.15, 46, 6.8, '#263830', 0.88);
      drawInkLeaf(57, 56, -1.62, 50, 7.0, '#263830', 0.90);
      drawInkLeaf(84, 60, -0.22, 46, 6.6, '#263830', 0.86);
      // 前层松烟焦墨主叶（实，经典「介」字撇捺下垂气韵）
      drawInkLeaf(55, 64, -2.72, 52, 7.8, '#121917', 0.98);
      drawInkLeaf(58, 60, -1.08, 54, 8.0, '#121917', 0.99);
      drawInkLeaf(78, 66,  0.22, 48, 7.4, '#121917', 0.96);
      drawInkLeaf(44, 68,  2.78, 44, 6.8, '#121917', 0.94);

      const tex = new THREE.CanvasTexture(c);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.08,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      mat.userData = { _sharedMat: true };
      _bambooLeafSprigMat = mat;
      return mat;
    }

    /* 预烘焙 64x64 石灯笼暖琥珀烛心柔晕贴图（全局共享一次生成） */
    function getLanternCandleHaloMat() {
      if (_lanternCandleHaloMat) return _lanternCandleHaloMat;
      if (!THREE || typeof document === 'undefined') return getSharedBasicMat('#d8a252', true, 0.34);
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext('2d');
      if (!ctx) return getSharedBasicMat('#d8a252', true, 0.34);
      ctx.clearRect(0, 0, 64, 64);
      const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
      g.addColorStop(0, 'rgba(244, 212, 146, 0.82)');
      g.addColorStop(0.28, 'rgba(216, 162, 82, 0.42)');
      g.addColorStop(0.65, 'rgba(196, 138, 64, 0.12)');
      g.addColorStop(1, 'rgba(196, 138, 64, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);

      const tex = new THREE.CanvasTexture(c);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      mat.userData = { _sharedMat: true };
      _lanternCandleHaloMat = mat;
      return mat;
    }

    /* 预烘焙 256x256 宋式泼墨晕染黛瓦屋面贴图（初始化一次生成、全局复用，破除僵硬网格线条） */
    function getInkTileRoofMat(tintHex = '#ffffff') {
      const key = String(tintHex || '#ffffff').toLowerCase();
      if (_inkTileRoofMats[key]) return _inkTileRoofMats[key];
      if (!THREE || typeof document === 'undefined') return getSharedBasicMat('#181b1a', true, 1.0);
      if (!_inkTileRoofTex) {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        const ctx = c.getContext('2d');
        if (ctx) {
          // 1. 宋画水墨由脊至檐湿墨晕染渐变（正脊焦松烟墨 -> 坡中青黛润墨 -> 檐口浓湿滴水墨）
          const slopeGrad = ctx.createLinearGradient(0, 0, 0, 256);
          slopeGrad.addColorStop(0.00, '#0e1315');
          slopeGrad.addColorStop(0.14, '#1b2224');
          slopeGrad.addColorStop(0.38, '#3a4444');
          slopeGrad.addColorStop(0.56, '#4b5554');
          slopeGrad.addColorStop(0.76, '#2a3233');
          slopeGrad.addColorStop(0.90, '#161b1d');
          slopeGrad.addColorStop(1.00, '#0d1113');
          ctx.fillStyle = slopeGrad;
          ctx.fillRect(0, 0, 256, 256);

          // 2. 水彩湿染边缘云气与风化墨渍晕散（破除生硬均匀色块）
          for (let i = 0; i < 46; i++) {
            const rx = ((i * 67 + (i % 4) * 19) % 256);
            const ry = ((i * 107 + (i % 5) * 13) % 256);
            const rr = 18 + (i % 6) * 10;
            const g = ctx.createRadialGradient(rx, ry, 2, rx, ry, rr);
            if (i % 3 === 0) {
              g.addColorStop(0, 'rgba(134, 144, 138, 0.22)');
              g.addColorStop(0.6, 'rgba(98, 108, 103, 0.08)');
              g.addColorStop(1, 'rgba(80, 90, 86, 0)');
            } else if (i % 3 === 1) {
              g.addColorStop(0, 'rgba(14, 18, 17, 0.24)');
              g.addColorStop(0.65, 'rgba(22, 27, 26, 0.09)');
              g.addColorStop(1, 'rgba(22, 27, 26, 0)');
            } else {
              g.addColorStop(0, 'rgba(176, 180, 170, 0.14)');
              g.addColorStop(0.55, 'rgba(128, 134, 126, 0.06)');
              g.addColorStop(1, 'rgba(128, 134, 126, 0)');
            }
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(rx, ry, rr, 0, Math.PI * 2);
            ctx.fill();
          }

          // 3. 手绘微曲水墨筒瓦笔触（二次贝塞尔柔弯瓦垄，轻重浓淡疏密交错，绝无机械直线网格）
          ctx.lineCap = 'round';
          const cols = 14;
          const colW = 256 / cols;
          for (let col = 0; col < cols; col++) {
            const bx = (col + 0.5) * colW;
            const wobble1 = Math.sin(col * 1.9 + 0.4) * 2.2;
            const wobble2 = Math.cos(col * 2.3 + 1.1) * 2.0;

            // 宽晕浓墨瓦沟影
            const grooveAlpha = 0.28 + ((col * 7) % 5) * 0.055;
            ctx.strokeStyle = `rgba(10, 14, 16, ${grooveAlpha.toFixed(3)})`;
            ctx.lineWidth = 4.6 + (col % 3) * 1.0;
            ctx.beginPath();
            ctx.moveTo(bx - colW * 0.45, 6);
            ctx.quadraticCurveTo(bx - colW * 0.45 + wobble1, 128, bx - colW * 0.45 + wobble2 * 0.5, 250);
            ctx.stroke();

            // 枯笔焦墨瓦垄细脉
            const inkAlpha = 0.34 + ((col * 11) % 6) * 0.045;
            ctx.strokeStyle = `rgba(12, 16, 18, ${inkAlpha.toFixed(3)})`;
            ctx.lineWidth = 1.9 + (col % 2) * 0.7;
            ctx.beginPath();
            ctx.moveTo(bx - colW * 0.42, 4);
            ctx.quadraticCurveTo(bx - colW * 0.42 + wobble1 * 0.85, 132, bx - colW * 0.42 + wobble2 * 0.4, 252);
            ctx.stroke();

            // 受光烟岚飞白淡青瓦脊微光
            const hiAlpha = 0.14 + ((col * 5) % 4) * 0.035;
            ctx.strokeStyle = `rgba(188, 196, 188, ${hiAlpha.toFixed(3)})`;
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.moveTo(bx + wobble2 * 0.3, 24);
            ctx.quadraticCurveTo(bx + wobble1 * 0.7, 122, bx - wobble2 * 0.3, 224);
            ctx.stroke();
          }

          // 4. 柔和波纹横向瓦叠晕带（手绘波浪淡墨压缝，破除生硬横格）
          const rows = 8;
          for (let row = 1; row < rows; row++) {
            const ry = (row / rows) * 236 + 10;
            const rowAlpha = 0.14 + ((row * 3) % 4) * 0.04;
            ctx.strokeStyle = `rgba(14, 18, 17, ${rowAlpha.toFixed(3)})`;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(0, ry);
            for (let sx = 0; sx <= 256; sx += 32) {
              const wy = ry + Math.sin(sx * 0.08 + row * 1.4) * 2.1;
              ctx.quadraticCurveTo(sx - 16, wy - 1.2, sx, wy);
            }
            ctx.stroke();
          }

          // 5. 坡腰烟雾羽化柔晕 + 檐口湿墨滴水瓦晕染（无机械小圆圈）
          const mistBand = ctx.createLinearGradient(0, 74, 0, 178);
          mistBand.addColorStop(0, 'rgba(186, 192, 184, 0)');
          mistBand.addColorStop(0.45, 'rgba(186, 192, 184, 0.16)');
          mistBand.addColorStop(1, 'rgba(186, 192, 184, 0)');
          ctx.fillStyle = mistBand;
          ctx.fillRect(0, 74, 256, 104);

          for (let col = 0; col < cols; col++) {
            const cx = (col + 0.5) * colW;
            const eg = ctx.createRadialGradient(cx, 248, 1, cx, 248, colW * 0.55);
            eg.addColorStop(0, 'rgba(84, 94, 89, 0.34)');
            eg.addColorStop(0.55, 'rgba(26, 31, 30, 0.42)');
            eg.addColorStop(1, 'rgba(16, 20, 19, 0)');
            ctx.fillStyle = eg;
            ctx.beginPath();
            ctx.arc(cx, 248, colW * 0.55, 0, Math.PI * 2);
            ctx.fill();
          }

          const tex = new THREE.CanvasTexture(c);
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.generateMipmaps = false;
          _inkTileRoofTex = tex;
        }
      }
      const mat = new THREE.MeshBasicMaterial({
        map: _inkTileRoofTex || null,
        color: key,
        side: THREE.DoubleSide,
      });
      mat.userData = { _sharedMat: true };
      _inkTileRoofMats[key] = mat;
      return mat;
    }

    /* 预烘焙 160x160 宋画马远/李唐笔意「松针扇簇」贴图（初始化一次生成，共享多色调） */
    function getPineNeedleFanMat(tintHex = '#ffffff') {
      const key = String(tintHex || '#ffffff').toLowerCase();
      if (_pineNeedleFanMats[key]) return _pineNeedleFanMats[key];
      if (!THREE || typeof document === 'undefined') return getSharedBasicMat('#1e2a25', true, 0.96);
      if (!_pineNeedleFanTex) {
        const c = document.createElement('canvas');
        c.width = 160;
        c.height = 160;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, 160, 160);
          // 底层水墨淡青松云底晕
          const clouds = [
            { x: 80, y: 86, rx: 64, ry: 44, col: 'rgba(34, 48, 42, 0.62)' },
            { x: 46, y: 92, rx: 38, ry: 28, col: 'rgba(26, 38, 34, 0.72)' },
            { x: 114, y: 90, rx: 40, ry: 28, col: 'rgba(28, 40, 35, 0.70)' },
            { x: 80, y: 66, rx: 46, ry: 32, col: 'rgba(42, 58, 51, 0.66)' },
          ];
          for (let i = 0; i < clouds.length; i++) {
            const cl = clouds[i];
            ctx.save();
            ctx.translate(cl.x, cl.y);
            ctx.scale(1, cl.ry / cl.rx);
            const g = ctx.createRadialGradient(0, 0, 4, 0, 0, cl.rx);
            g.addColorStop(0, cl.col);
            g.addColorStop(0.75, cl.col.replace(/[\d.]+\)$/, '0.32)'));
            g.addColorStop(1, 'rgba(20, 30, 26, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(0, 0, cl.rx, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // 宋画「车轮松针」扇簇（7 组放射状松针扇，浓淡焦墨叠画，强化焦墨骨力）
          const fans = [
            { x: 42, y: 96, r: 30, col: '#141e1b', a: 0.94 },
            { x: 118, y: 94, r: 30, col: '#141e1b', a: 0.94 },
            { x: 64, y: 74, r: 32, col: '#1c2a24', a: 0.95 },
            { x: 98, y: 72, r: 31, col: '#1c2a24', a: 0.95 },
            { x: 80, y: 88, r: 35, col: '#0e1514', a: 0.99 },
            { x: 54, y: 102, r: 26, col: '#0d1413', a: 0.98 },
            { x: 106, y: 102, r: 26, col: '#0d1413', a: 0.98 },
          ];
          ctx.lineCap = 'round';
          for (let f = 0; f < fans.length; f++) {
            const fn = fans[f];
            ctx.save();
            ctx.globalAlpha = fn.a;
            ctx.strokeStyle = fn.col;
            ctx.lineWidth = 2.0;
            const rays = 15;
            for (let k = 0; k < rays; k++) {
              const ang = -Math.PI * 0.96 + (k / (rays - 1)) * Math.PI * 0.92;
              const len = fn.r * (0.74 + ((k * 7 + f * 3) % 5) * 0.065);
              ctx.beginPath();
              ctx.moveTo(fn.x, fn.y);
              ctx.lineTo(fn.x + Math.cos(ang) * len, fn.y + Math.sin(ang) * len * 0.72);
              ctx.stroke();
            }
            // 受光微青针尖提亮
            ctx.strokeStyle = 'rgba(110, 134, 120, 0.34)';
            ctx.lineWidth = 1.1;
            for (let k = 2; k < rays - 2; k += 2) {
              const ang = -Math.PI * 0.92 + (k / (rays - 1)) * Math.PI * 0.84;
              const len = fn.r * 0.82;
              ctx.beginPath();
              ctx.moveTo(fn.x + Math.cos(ang) * len * 0.45, fn.y + Math.sin(ang) * len * 0.34);
              ctx.lineTo(fn.x + Math.cos(ang) * len, fn.y + Math.sin(ang) * len * 0.72);
              ctx.stroke();
            }
            ctx.restore();
          }

          // 中心虬曲暗枝托
          ctx.strokeStyle = 'rgba(36, 28, 22, 0.85)';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(80, 118);
          ctx.quadraticCurveTo(72, 102, 54, 96);
          ctx.moveTo(80, 114);
          ctx.quadraticCurveTo(92, 100, 108, 95);
          ctx.stroke();

          const tex = new THREE.CanvasTexture(c);
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.generateMipmaps = false;
          _pineNeedleFanTex = tex;
        }
      }
      const mat = new THREE.MeshBasicMaterial({
        map: _pineNeedleFanTex || null,
        color: key,
        transparent: true,
        alphaTest: 0.08,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      mat.userData = { _sharedMat: true };
      _pineNeedleFanMats[key] = mat;
      return mat;
    }

    /* 预烘焙 384x384 青云仙镇中心青石太极剑印地雕贴图（初始化一次生成，零 Z-fighting） */
    function getTownMedallionMat() {
      if (_townMedallionMat) return _townMedallionMat;
      if (!THREE || typeof document === 'undefined') return getSharedBasicMat('#4a463f', true, 0.38);
      const c = document.createElement('canvas');
      c.width = 384;
      c.height = 384;
      const ctx = c.getContext('2d');
      if (!ctx) return getSharedBasicMat('#4a463f', true, 0.38);
      ctx.clearRect(0, 0, 384, 384);
      const cx = 192, cy = 192;

      // 温润青石底盘淡晕
      const bg = ctx.createRadialGradient(cx, cy, 18, cx, cy, 184);
      bg.addColorStop(0, 'rgba(64, 60, 54, 0.24)');
      bg.addColorStop(0.72, 'rgba(72, 68, 60, 0.28)');
      bg.addColorStop(0.92, 'rgba(54, 52, 46, 0.16)');
      bg.addColorStop(1, 'rgba(54, 52, 46, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(cx, cy, 184, 0, Math.PI * 2);
      ctx.fill();

      // 同心阴刻石环（外圈回纹边框 + 中圈卦位环 + 内圈太极池）
      ctx.strokeStyle = 'rgba(34, 34, 31, 0.78)';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 170, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy, 158, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(cx, cy, 114, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(cx, cy, 68, 0, Math.PI * 2);
      ctx.stroke();

      // 16 道青石扇形铺砖放射缝
      ctx.strokeStyle = 'rgba(42, 40, 36, 0.36)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 16; i++) {
        const a = (Math.PI * 2 * i) / 16;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 116, cy + Math.sin(a) * 116);
        ctx.lineTo(cx + Math.cos(a) * 168, cy + Math.sin(a) * 168);
        ctx.stroke();
      }

      // 八卦阴刻卦画（乾坤坎离震巽艮兑，纯几何线条）
      const trigrams = [
        [1, 1, 1], [0, 1, 1], [1, 0, 1], [0, 0, 1],
        [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0],
      ];
      ctx.strokeStyle = 'rgba(28, 30, 28, 0.76)';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'butt';
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a);
        const bits = trigrams[i];
        for (let b = 0; b < 3; b++) {
          const r = 128 + b * 9.5;
          if (bits[b]) {
            ctx.beginPath();
            ctx.moveTo(-18, -r);
            ctx.lineTo(18, -r);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.moveTo(-18, -r);
            ctx.lineTo(-3.5, -r);
            ctx.moveTo(3.5, -r);
            ctx.lineTo(18, -r);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // 中心阴刻太极双鱼 + 十字古剑印纹
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = 'rgba(28, 30, 28, 0.56)';
      ctx.beginPath();
      ctx.arc(0, 0, 64, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.arc(0, 32, 32, Math.PI * 0.5, -Math.PI * 0.5, true);
      ctx.arc(0, -32, 32, Math.PI * 0.5, -Math.PI * 0.5, false);
      ctx.closePath();
      ctx.fill();

      // 阴阳鱼眼
      ctx.fillStyle = 'rgba(222, 214, 198, 0.72)';
      ctx.beginPath();
      ctx.arc(0, -32, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(28, 30, 28, 0.68)';
      ctx.beginPath();
      ctx.arc(0, 32, 8.5, 0, Math.PI * 2);
      ctx.fill();

      // 纵贯青云古剑刻痕
      ctx.strokeStyle = 'rgba(138, 108, 52, 0.68)';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(0, -102);
      ctx.lineTo(0, 102);
      ctx.moveTo(-22, 54);
      ctx.lineTo(22, 54);
      ctx.stroke();
      ctx.restore();

      const tex = new THREE.CanvasTexture(c);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      mat.userData = { _sharedMat: true };
      _townMedallionMat = mat;
      return mat;
    }

    /* 预烘焙 128x128 寒潭泼墨荷叶贴图（初始化一次生成，共享浮莲） */
    function getInkLotusPadMat() {
      if (_inkLotusPadMat) return _inkLotusPadMat;
      if (!THREE || typeof document === 'undefined') return getSharedBasicMat('#3f6e5b', true, 0.92);
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d');
      if (!ctx) return getSharedBasicMat('#3f6e5b', true, 0.92);
      ctx.clearRect(0, 0, 128, 128);
      const cx = 64, cy = 64;

      // 波浪荷叶轮廓 + 缺口 V 裂
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      const segs = 32;
      for (let i = 0; i <= segs; i++) {
        const a = 0.24 + (i / segs) * (Math.PI * 2 - 0.48);
        const r = 52 + Math.sin(a * 7.0) * 3.4 + Math.cos(a * 4.0) * 2.2;
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      ctx.closePath();

      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 56);
      g.addColorStop(0.0, '#789e89');
      g.addColorStop(0.24, '#4c7b66');
      g.addColorStop(0.72, '#2d5243');
      g.addColorStop(1.0, '#182d25');
      ctx.fillStyle = g;
      ctx.fill();

      // 深墨叶缘勾边与放射状荷脉
      ctx.strokeStyle = 'rgba(18, 30, 25, 0.56)';
      ctx.lineWidth = 2.0;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(154, 184, 166, 0.34)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 11; i++) {
        const a = 0.45 + (i / 10) * (Math.PI * 2 - 0.90);
        const r = 46;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.quadraticCurveTo(
          cx + Math.cos(a + 0.08) * r * 0.55,
          cy + Math.sin(a + 0.08) * r * 0.55,
          cx + Math.cos(a) * r,
          cy + Math.sin(a) * r
        );
        ctx.stroke();
      }
      // 叶脐淡黄绿圆心
      ctx.fillStyle = '#a4bd9c';
      ctx.beginPath();
      ctx.arc(cx, cy, 5.2, 0, Math.PI * 2);
      ctx.fill();

      const tex = new THREE.CanvasTexture(c);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.08,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      mat.userData = { _sharedMat: true };
      _inkLotusPadMat = mat;
      return mat;
    }

    /* 预烘焙 128x128 宋式柔晕宣纸格窗贴图（暖纸灯晕渐变 + 轻墨晕染木棂 + 湿墨裙板，绝无生硬黑格子） */
    function getLatticeWindowMat() {
      if (_latticeWindowMat) return _latticeWindowMat;
      if (!THREE || typeof document === 'undefined') return getSharedBasicMat('#dfd7c7', false, 1.0);
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d');
      if (!ctx) return getSharedBasicMat('#dfd7c7', false, 1.0);

      // 暖光宣纸窗芯渐变（中心微透灯暖 #f2e9d4 -> 边缘旧纸沉温 #cfc5b0）
      const g = ctx.createRadialGradient(64, 44, 6, 64, 52, 74);
      g.addColorStop(0.0, '#f2e9d4');
      g.addColorStop(0.58, '#e3d9c5');
      g.addColorStop(1.0, '#cfc5b0');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);

      // 柔和宣纸水渍微晕
      for (let i = 0; i < 10; i++) {
        const rx = (i * 37 + 14) % 128;
        const ry = (i * 23 + 10) % 86;
        const rr = 14 + (i % 4) * 6;
        const rg = ctx.createRadialGradient(rx, ry, 1, rx, ry, rr);
        rg.addColorStop(0, i % 2 === 0 ? 'rgba(252, 245, 226, 0.24)' : 'rgba(154, 140, 118, 0.14)');
        rg.addColorStop(1, 'rgba(200, 188, 168, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(rx, ry, rr, 0, Math.PI * 2);
        ctx.fill();
      }

      // 顶部檐下柔墨渐隐阴影
      const topShadow = ctx.createLinearGradient(0, 0, 0, 26);
      topShadow.addColorStop(0, 'rgba(36, 30, 25, 0.42)');
      topShadow.addColorStop(1, 'rgba(36, 30, 25, 0)');
      ctx.fillStyle = topShadow;
      ctx.fillRect(0, 0, 128, 26);

      // 下部胡桃墨木裙板柔渐变 (y: 84..128)
      const skirtGrad = ctx.createLinearGradient(0, 82, 0, 128);
      skirtGrad.addColorStop(0.0, 'rgba(66, 52, 42, 0.0)');
      skirtGrad.addColorStop(0.14, 'rgba(62, 49, 40, 0.82)');
      skirtGrad.addColorStop(0.65, 'rgba(46, 36, 29, 0.90)');
      skirtGrad.addColorStop(1.0, 'rgba(32, 25, 20, 0.96)');
      ctx.fillStyle = skirtGrad;
      ctx.fillRect(0, 82, 128, 46);

      // 裙板柔墨晕框（无硬黑线）
      for (const px of [34, 94]) {
        const pg = ctx.createRadialGradient(px, 106, 4, px, 106, 24);
        pg.addColorStop(0, 'rgba(84, 68, 54, 0.24)');
        pg.addColorStop(1, 'rgba(28, 22, 18, 0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(px, 106, 24, 0, Math.PI * 2);
        ctx.fill();
      }

      // 柔和半透明水墨木棂（宽晕底笔 + 温润淡墨细棂，彻底消除生硬黑方格）
      ctx.lineCap = 'round';
      const drawSoftMullion = (x1, y1, x2, y2, wCore) => {
        ctx.strokeStyle = 'rgba(44, 36, 30, 0.16)';
        ctx.lineWidth = wCore + 2.8;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo((x1 + x2) * 0.5 + 0.4, (y1 + y2) * 0.5, x2, y2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(36, 30, 25, 0.56)';
        ctx.lineWidth = wCore;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo((x1 + x2) * 0.5 + 0.3, (y1 + y2) * 0.5, x2, y2);
        ctx.stroke();
      };

      // 四周柔化边框渐变阴影
      const edgeL = ctx.createLinearGradient(0, 0, 12, 0);
      edgeL.addColorStop(0, 'rgba(38, 31, 26, 0.62)');
      edgeL.addColorStop(1, 'rgba(38, 31, 26, 0)');
      ctx.fillStyle = edgeL;
      ctx.fillRect(0, 0, 12, 128);
      const edgeR = ctx.createLinearGradient(128, 0, 116, 0);
      edgeR.addColorStop(0, 'rgba(38, 31, 26, 0.62)');
      edgeR.addColorStop(1, 'rgba(38, 31, 26, 0)');
      ctx.fillStyle = edgeR;
      ctx.fillRect(116, 0, 12, 128);

      // 中柱与腰枋
      drawSoftMullion(64, 6, 64, 122, 2.8);
      drawSoftMullion(6, 86, 122, 86, 2.6);

      // 雅致淡墨格棂（每扇 2x3 疏朗宋式细棂）
      for (const ox of [8, 66]) {
        const w = 54, h = 76;
        for (let i = 1; i <= 2; i++) {
          drawSoftMullion(ox + (w * i) / 3, 8, ox + (w * i) / 3, 84, 1.35);
        }
        for (let j = 1; j <= 3; j++) {
          drawSoftMullion(ox + 1, 8 + (h * j) / 4, ox + w - 1, 8 + (h * j) / 4, 1.25);
        }
      }

      const tex = new THREE.CanvasTexture(c);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      const mat = new THREE.MeshBasicMaterial({ map: tex });
      mat.userData = { _sharedMat: true };
      _latticeWindowMat = mat;
      return mat;
    }

    /* 预烘焙 256x128 江南宋式「粉墙黛瓦」水墨白墙贴图（墙根潮墨青苔向上渗染 + 暖宣旧灰 + 檐下柔影） */
    function getInkWashWallMat() {
      if (_inkWashWallMat) return _inkWashWallMat;
      if (!THREE || typeof document === 'undefined') return getSharedBasicMat('#dcd5c6', false, 1.0);
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 128;
      const ctx = c.getContext('2d');
      if (!ctx) return getSharedBasicMat('#dcd5c6', false, 1.0);

      // 1. 暖宣风化石灰墙基底 + 墙根浓湿青苔墨晕自下而上渗透 + 顶檐重墨压影（强化宋式粉墙黛瓦明暗层次）
      const baseG = ctx.createLinearGradient(0, 0, 0, 128);
      baseG.addColorStop(0.00, '#5a5c58');
      baseG.addColorStop(0.14, '#cfc7b5');
      baseG.addColorStop(0.32, '#ebe4d3');
      baseG.addColorStop(0.66, '#dfd7c5');
      baseG.addColorStop(0.82, '#8b8a80');
      baseG.addColorStop(0.94, '#323735');
      baseG.addColorStop(1.00, '#1a1f20');
      ctx.fillStyle = baseG;
      ctx.fillRect(0, 0, 256, 128);

      // 2. 不规则水彩渗化墙斑与潮气晕染（模拟百年古墙雨渍与生宣晕墨）
      for (let i = 0; i < 32; i++) {
        const rx = (i * 53 + (i % 5) * 17) % 256;
        const ry = (i * 31 + (i % 7) * 11) % 128;
        const rr = 16 + (i % 5) * 11;
        const g = ctx.createRadialGradient(rx, ry, 2, rx, ry, rr);
        if (ry > 82) {
          g.addColorStop(0, 'rgba(46, 51, 45, 0.30)');
          g.addColorStop(0.6, 'rgba(68, 72, 65, 0.12)');
          g.addColorStop(1, 'rgba(68, 72, 65, 0)');
        } else if (i % 3 === 0) {
          g.addColorStop(0, 'rgba(246, 242, 232, 0.30)');
          g.addColorStop(1, 'rgba(246, 242, 232, 0)');
        } else {
          g.addColorStop(0, 'rgba(138, 130, 114, 0.18)');
          g.addColorStop(0.65, 'rgba(118, 114, 102, 0.07)');
          g.addColorStop(1, 'rgba(118, 114, 102, 0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(rx, ry, rr, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. 檐口下方垂落柔墨雨渍痕（极轻透明水墨笔意）
      ctx.lineCap = 'round';
      for (let i = 0; i < 18; i++) {
        const sx = (i * 15.3 + 5) % 256;
        const len = 16 + (i % 5) * 11;
        const lg = ctx.createLinearGradient(sx, 0, sx, len);
        lg.addColorStop(0, 'rgba(34, 38, 36, 0.24)');
        lg.addColorStop(1, 'rgba(34, 38, 36, 0)');
        ctx.strokeStyle = lg;
        ctx.lineWidth = 3 + (i % 3) * 2.2;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.quadraticCurveTo(sx + ((i % 2) ? 2 : -2), len * 0.55, sx, len);
        ctx.stroke();
      }

      // 4. 顶部深檐影压边 + 底边焦墨接地压脚
      const capShadow = ctx.createLinearGradient(0, 0, 0, 26);
      capShadow.addColorStop(0, 'rgba(14, 18, 21, 0.76)');
      capShadow.addColorStop(0.50, 'rgba(24, 28, 30, 0.28)');
      capShadow.addColorStop(1, 'rgba(24, 28, 30, 0)');
      ctx.fillStyle = capShadow;
      ctx.fillRect(0, 0, 256, 26);

      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      const mat = new THREE.MeshBasicMaterial({ map: tex });
      mat.userData = { _sharedMat: true };
      _inkWashWallMat = mat;
      return mat;
    }

    /* 预烘焙 128x128 宋画水墨青石渐染贴图（按 'light'|'mid'|'dark' 缓存，柔化所有石台/须弥座/栏杆/碑座硬边） */
    function getInkWashStoneMat(tone = 'mid') {
      const key = (tone === 'light' || tone === 'dark') ? tone : 'mid';
      if (_inkWashStoneMats[key]) return _inkWashStoneMats[key];
      const fallbackHex = key === 'light' ? '#a69e90' : (key === 'dark' ? '#4f4b44' : '#7e786e');
      if (!THREE || typeof document === 'undefined') return getSharedBasicMat(fallbackHex, false, 1.0);

      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d');
      if (!ctx) return getSharedBasicMat(fallbackHex, false, 1.0);

      const pal = key === 'light'
        ? { center: '#cfc5b2', mid: '#a89f8e', edge: 'rgba(28, 29, 30, 0.62)', blotHi: 'rgba(244, 238, 224, 0.34)', blotLo: 'rgba(42, 42, 40, 0.26)' }
        : (key === 'dark'
          ? { center: '#55534c', mid: '#3a3936', edge: 'rgba(14, 16, 18, 0.76)', blotHi: 'rgba(136, 130, 118, 0.24)', blotLo: 'rgba(14, 16, 18, 0.38)' }
          : { center: '#918b7e', mid: '#6c685f', edge: 'rgba(20, 22, 24, 0.68)', blotHi: 'rgba(204, 198, 182, 0.28)', blotLo: 'rgba(26, 28, 29, 0.30)' });

      // 中心暖古石向四周柔和淡墨过渡
      const rg = ctx.createRadialGradient(60, 56, 8, 64, 64, 88);
      rg.addColorStop(0.0, pal.center);
      rg.addColorStop(0.68, pal.mid);
      rg.addColorStop(1.0, pal.mid);
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, 128, 128);

      // 不规则水彩石纹晕斑
      for (let i = 0; i < 24; i++) {
        const rx = (i * 43 + 11) % 128;
        const ry = (i * 29 + 17) % 128;
        const rr = 10 + (i % 5) * 7;
        const g = ctx.createRadialGradient(rx, ry, 1, rx, ry, rr);
        g.addColorStop(0, i % 2 === 0 ? pal.blotHi : pal.blotLo);
        g.addColorStop(1, 'rgba(80, 76, 70, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(rx, ry, rr, 0, Math.PI * 2);
        ctx.fill();
      }

      // 干笔折带皴焦墨石纹
      ctx.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const y0 = 10 + i * 9.8;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(18, 20, 22, 0.24)' : 'rgba(238, 232, 218, 0.18)';
        ctx.lineWidth = 1.6 + (i % 2) * 0.9;
        ctx.beginPath();
        ctx.moveTo(6, y0);
        ctx.quadraticCurveTo(64, y0 + Math.sin(i * 1.7) * 5.5, 122, y0 + Math.cos(i * 1.3) * 3.5);
        ctx.stroke();
      }

      // 四边柔和墨缝晕染（令长方体石块边缘呈现水彩渗墨柔度而非冷硬几何棱线）
      const bSize = 22;
      const gTop = ctx.createLinearGradient(0, 0, 0, bSize);
      gTop.addColorStop(0, pal.edge); gTop.addColorStop(1, 'rgba(30,28,25,0)');
      ctx.fillStyle = gTop; ctx.fillRect(0, 0, 128, bSize);

      const gBot = ctx.createLinearGradient(0, 128, 0, 128 - bSize);
      gBot.addColorStop(0, pal.edge); gBot.addColorStop(1, 'rgba(30,28,25,0)');
      ctx.fillStyle = gBot; ctx.fillRect(0, 128 - bSize, 128, bSize);

      const gL = ctx.createLinearGradient(0, 0, bSize, 0);
      gL.addColorStop(0, pal.edge); gL.addColorStop(1, 'rgba(30,28,25,0)');
      ctx.fillStyle = gL; ctx.fillRect(0, 0, bSize, 128);

      const gR = ctx.createLinearGradient(128, 0, 128 - bSize, 0);
      gR.addColorStop(0, pal.edge); gR.addColorStop(1, 'rgba(30,28,25,0)');
      ctx.fillStyle = gR; ctx.fillRect(128 - bSize, 0, bSize, 128);

      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      const mat = new THREE.MeshBasicMaterial({ map: tex });
      mat.userData = { _sharedMat: true };
      _inkWashStoneMats[key] = mat;
      return mat;
    }

    /* 预烘焙 128x128 建筑落地羽化墨晕柔影贴图（多层不规则渗墨渐变，令亭台围墙牌坊与宣纸自然融为一体） */
    function getSoftRectInkShadowMat() {
      if (_softRectInkShadowMat) return _softRectInkShadowMat;
      if (!THREE || typeof document === 'undefined') return getSharedBasicMat('#181715', true, 0.20);
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d');
      if (!ctx) return getSharedBasicMat('#181715', true, 0.20);

      ctx.clearRect(0, 0, 128, 128);
      // 多层交错羽化圆角矩形椭圆墨晕，四周完全衰减至 0，无任何贴图硬边
      const blobs = [
        { x: 64, y: 64, rx: 52, ry: 48, a: 0.22 },
        { x: 46, y: 50, rx: 32, ry: 28, a: 0.14 },
        { x: 82, y: 50, rx: 32, ry: 28, a: 0.14 },
        { x: 46, y: 78, rx: 32, ry: 28, a: 0.14 },
        { x: 82, y: 78, rx: 32, ry: 28, a: 0.14 },
        { x: 64, y: 44, rx: 36, ry: 22, a: 0.12 },
        { x: 64, y: 84, rx: 36, ry: 22, a: 0.12 },
        { x: 38, y: 64, rx: 22, ry: 34, a: 0.11 },
        { x: 90, y: 64, rx: 22, ry: 34, a: 0.11 },
        // 轻微笔触不规则外晕
        { x: 52, y: 42, rx: 24, ry: 18, a: 0.06 },
        { x: 78, y: 86, rx: 26, ry: 18, a: 0.06 },
      ];
      for (let i = 0; i < blobs.length; i++) {
        const b = blobs[i];
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.scale(1, b.ry / b.rx);
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, b.rx);
        g.addColorStop(0.0, `rgba(22, 21, 19, ${b.a.toFixed(3)})`);
        g.addColorStop(0.55, `rgba(22, 21, 19, ${(b.a * 0.45).toFixed(3)})`);
        g.addColorStop(1.0, 'rgba(22, 21, 19, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, b.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const tex = new THREE.CanvasTexture(c);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      mat.userData = { _sharedMat: true };
      _softRectInkShadowMat = mat;
      return mat;
    }

    /* 预烘焙 128x128 竹林草亭风化茅草墨顶贴图（初始化一次生成） */
    function getThatchRoofMat() {
      if (_thatchRoofMat) return _thatchRoofMat;
      if (!THREE || typeof document === 'undefined') return getSharedBasicMat('#786c54', true, 1.0);
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d');
      if (!ctx) return getSharedBasicMat('#786c54', true, 1.0);

      // 枯草赭墨基调
      const bg = ctx.createLinearGradient(0, 0, 0, 128);
      bg.addColorStop(0, '#5a503f');
      bg.addColorStop(0.55, '#7e7058');
      bg.addColorStop(0.88, '#665a46');
      bg.addColorStop(1, '#3b3429');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 128, 128);

      // 纵向疏密枯草笔触
      for (let i = 0; i < 140; i++) {
        const x = (i * 19.3) % 128;
        const y0 = (i * 29.7) % 116;
        const len = 14 + (i % 6) * 5;
        ctx.strokeStyle = i % 3 === 0
          ? 'rgba(176, 160, 128, 0.34)'
          : (i % 3 === 1 ? 'rgba(42, 37, 29, 0.42)' : 'rgba(116, 102, 78, 0.36)');
        ctx.lineWidth = 1.2 + (i % 2) * 0.6;
        ctx.beginPath();
        ctx.moveTo(x, y0);
        ctx.lineTo(x + ((i % 3) - 1) * 1.4, Math.min(128, y0 + len));
        ctx.stroke();
      }
      // 3 道竹篾束草横箍
      ctx.fillStyle = 'rgba(34, 30, 24, 0.42)';
      ctx.fillRect(0, 38, 128, 3);
      ctx.fillRect(0, 82, 128, 3.5);
      ctx.fillRect(0, 118, 128, 5);

      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
      mat.userData = { _sharedMat: true };
      _thatchRoofMat = mat;
      return mat;
    }

    /* 预烘焙 256x256 水彩渲染远山烟云贴图（3D 与 2D 共享一次生成，零每帧分配） */
    function getWatercolorMistCanvas() {
      if (_watercolorMistCanvas) return _watercolorMistCanvas;
      if (typeof document === 'undefined') return null;
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      ctx.clearRect(0, 0, 256, 256);

      // 16 团层次柔和的水彩烟云晕染（长卷横云，四边平滑消融至 0，无矩形接缝）
      const puffs = [
        { x: 128, y: 128, rx: 102, ry: 52, col: '238, 233, 222', a: 0.30 },
        { x: 86,  y: 124, rx: 72,  ry: 42, col: '242, 237, 227', a: 0.26 },
        { x: 172, y: 132, rx: 74,  ry: 44, col: '236, 231, 220', a: 0.24 },
        { x: 64,  y: 136, rx: 52,  ry: 32, col: '220, 222, 215', a: 0.20 },
        { x: 194, y: 122, rx: 54,  ry: 32, col: '222, 224, 217', a: 0.20 },
        { x: 112, y: 106, rx: 64,  ry: 34, col: '244, 240, 231', a: 0.24 },
        { x: 148, y: 148, rx: 66,  ry: 34, col: '214, 217, 210', a: 0.18 },
        { x: 96,  y: 146, rx: 56,  ry: 28, col: '216, 218, 212', a: 0.16 },
        { x: 158, y: 110, rx: 58,  ry: 30, col: '242, 238, 229', a: 0.22 },
        { x: 128, y: 120, rx: 52,  ry: 26, col: '248, 244, 236', a: 0.24 },
        { x: 78,  y: 116, rx: 40,  ry: 24, col: '244, 240, 232', a: 0.18 },
        { x: 180, y: 140, rx: 42,  ry: 24, col: '218, 220, 214', a: 0.16 },
        { x: 134, y: 94,  rx: 46,  ry: 22, col: '240, 236, 226', a: 0.15 },
        { x: 118, y: 162, rx: 48,  ry: 22, col: '212, 215, 208', a: 0.14 },
      ];
      for (let i = 0; i < puffs.length; i++) {
        const pf = puffs[i];
        ctx.save();
        ctx.translate(pf.x, pf.y);
        ctx.scale(1, pf.ry / pf.rx);
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, pf.rx);
        g.addColorStop(0, `rgba(${pf.col}, ${pf.a})`);
        g.addColorStop(0.55, `rgba(${pf.col}, ${(pf.a * 0.42).toFixed(3)})`);
        g.addColorStop(1, `rgba(${pf.col}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, pf.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      _watercolorMistCanvas = c;
      return c;
    }

    function getWatercolorMistTex() {
      if (_watercolorMistTex) return _watercolorMistTex;
      if (!THREE) return null;
      const c = getWatercolorMistCanvas();
      if (!c) return null;
      const tex = new THREE.CanvasTexture(c);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      _watercolorMistTex = tex;
      return tex;
    }

    /* 流墨写意妖兽主躯柔墨菲涅尔材质（初始化缓存共享，共享全局 uTime，零每帧分配） */
    function getFluidDemonMat(baseHex, rimHex, opacity = 0.96, doubleSide = false) {
      if (!THREE) return null;
      const op = Math.max(0.05, Math.min(1.0, Number.isFinite(opacity) ? opacity : 0.96));
      const key = `${baseHex}|${rimHex}|${op.toFixed(2)}|${doubleSide ? 1 : 0}`;
      if (!_fluidDemonMatCache[key]) {
        const mat = new THREE.ShaderMaterial({
          vertexShader: DEMON_FLUID_VERT,
          fragmentShader: DEMON_FLUID_FRAG,
          transparent: true,
          depthWrite: op >= 0.85,
          side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
          uniforms: {
            uTime: _sharedDemonTimeUniform,
            uBaseColor: { value: new THREE.Color(baseHex || '#2a2628') },
            uRimColor: { value: new THREE.Color(rimHex || '#5a4648') },
            uOpacity: { value: op },
          },
        });
        mat.userData = { _sharedMat: true };
        _fluidDemonMatCache[key] = mat;
      }
      return _fluidDemonMatCache[key];
    }

    /* 预烘焙唯一 128x64 书法飞白羽化流墨妖烟贴图（全局初始化一次生成，零每帧分配） */
    function getFluidInkWispTex() {
      if (_fluidInkWispTex) return _fluidInkWispTex;
      if (!THREE || typeof document === 'undefined') return null;
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 64;
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      ctx.clearRect(0, 0, 128, 64);

      // 多层渐细羽化流墨烟缕：中段浓润，首尾与上下边缘完全衰减至 0，无任何矩形硬边
      const puffs = [
        { x: 24, y: 32, rx: 20, ry: 12, a: 0.34 },
        { x: 46, y: 30, rx: 28, ry: 17, a: 0.46 },
        { x: 68, y: 34, rx: 30, ry: 16, a: 0.40 },
        { x: 90, y: 31, rx: 24, ry: 11, a: 0.28 },
        { x: 108, y: 33, rx: 14, ry: 7, a: 0.16 },
        { x: 54, y: 26, rx: 22, ry: 9, a: 0.24 },
        { x: 78, y: 38, rx: 20, ry: 8, a: 0.22 },
      ];
      for (let i = 0; i < puffs.length; i++) {
        const p = puffs[i];
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(1, p.ry / p.rx);
        const g = ctx.createRadialGradient(0, 0, 1, 0, 0, p.rx);
        g.addColorStop(0.0, `rgba(255, 255, 255, ${p.a.toFixed(3)})`);
        g.addColorStop(0.52, `rgba(255, 255, 255, ${(p.a * 0.44).toFixed(3)})`);
        g.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, p.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // 细长飞白游墨丝缕增强流动笔意
      ctx.lineCap = 'round';
      for (let s = 0; s < 3; s++) {
        const sy = 26 + s * 6;
        const lg = ctx.createLinearGradient(8, sy, 120, sy);
        lg.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
        lg.addColorStop(0.24, 'rgba(255, 255, 255, 0.36)');
        lg.addColorStop(0.65, 'rgba(255, 255, 255, 0.22)');
        lg.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
        ctx.strokeStyle = lg;
        ctx.lineWidth = s === 1 ? 3.2 : 1.8;
        ctx.beginPath();
        ctx.moveTo(10, sy);
        ctx.bezierCurveTo(42, sy - 6 + s * 4, 82, sy + 7 - s * 4, 118, sy + (s - 1) * 2);
        ctx.stroke();
      }

      const tex = new THREE.CanvasTexture(c);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      _fluidInkWispTex = tex;
      return tex;
    }

    function getFluidInkWispMat(tintHex = '#23262e', opacity = 0.52) {
      if (!THREE) return null;
      const op = Math.max(0.05, Math.min(1.0, Number.isFinite(opacity) ? opacity : 0.52));
      const key = `${tintHex}|${op.toFixed(2)}`;
      if (!_fluidInkWispMatCache[key]) {
        const tex = getFluidInkWispTex();
        const mat = new THREE.MeshBasicMaterial({
          map: tex || null,
          color: new THREE.Color(tintHex || '#23262e'),
          transparent: true,
          opacity: tex ? op : op * 0.45,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        mat.userData = { _sharedMat: true };
        _fluidInkWispMatCache[key] = mat;
      }
      return _fluidInkWispMatCache[key];
    }

    /* 初始化专用纯 Three.js 曲线渐细管/流墨曲面构造器（零外部依赖、零每帧分配、零 NaN） */
    function createBezierTaperTubeGeo(p0, p1, p2, p3, radFn, segs = 12, radialSegs = 10, ovalZ = 1.0) {
      const positions = [];
      const uvs = [];
      const indices = [];

      const evalPt = (t) => {
        const u = 1 - t;
        const tt = t * t, uu = u * u;
        const uuu = uu * u, ttt = tt * t;
        return [
          uuu * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + ttt * p3[0],
          uuu * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + ttt * p3[1],
          uuu * p0[2] + 3 * uu * t * p1[2] + 3 * u * tt * p2[2] + ttt * p3[2],
        ];
      };
      const evalTan = (t) => {
        const u = 1 - t;
        const dx = 3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]);
        const dy = 3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]);
        const dz = 3 * u * u * (p1[2] - p0[2]) + 6 * u * t * (p2[2] - p1[2]) + 3 * t * t * (p3[2] - p2[2]);
        const len = Math.hypot(dx, dy, dz) || 1;
        return [dx / len, dy / len, dz / len];
      };

      // 平行传输标架，杜绝竖直切线奇点与扭曲
      let prevT = evalTan(0);
      let refX = Math.abs(prevT[1]) < 0.9 ? 0 : 1;
      let refY = Math.abs(prevT[1]) < 0.9 ? 1 : 0;
      let refZ = 0;
      let nx = prevT[1] * refZ - prevT[2] * refY;
      let ny = prevT[2] * refX - prevT[0] * refZ;
      let nz = prevT[0] * refY - prevT[1] * refX;
      let nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen; ny /= nLen; nz /= nLen;

      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const pt = evalPt(t);
        const tan = evalTan(t);
        if (i > 0) {
          // 将上一法向投影到与当前切线垂直的平面
          const dot = nx * tan[0] + ny * tan[1] + nz * tan[2];
          nx -= dot * tan[0];
          ny -= dot * tan[1];
          nz -= dot * tan[2];
          const nl = Math.hypot(nx, ny, nz);
          if (nl > 1e-4) {
            nx /= nl; ny /= nl; nz /= nl;
          } else {
            nx = 1; ny = 0; nz = 0;
          }
        }
        const bx = tan[1] * nz - tan[2] * ny;
        const by = tan[2] * nx - tan[0] * nz;
        const bz = tan[0] * ny - tan[1] * nx;
        const r = Math.max(0.004, radFn(t));

        for (let j = 0; j <= radialSegs; j++) {
          const ang = (j / radialSegs) * Math.PI * 2;
          const ca = Math.cos(ang) * r;
          const sa = Math.sin(ang) * r * ovalZ;
          positions.push(
            pt[0] + nx * ca + bx * sa,
            pt[1] + ny * ca + by * sa,
            pt[2] + nz * ca + bz * sa
          );
          uvs.push(j / radialSegs, t);
        }
        prevT = tan;
      }

      const ringStride = radialSegs + 1;
      for (let i = 0; i < segs; i++) {
        for (let j = 0; j < radialSegs; j++) {
          const a = i * ringStride + j;
          const b = (i + 1) * ringStride + j;
          const c = (i + 1) * ringStride + (j + 1);
          const d = i * ringStride + (j + 1);
          indices.push(a, b, d, b, c, d);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    }

    function createOrganicMobBlobGeo(rx, ry, rz, wSegs = 14, hSegs = 10, waveAmp = 0.048, seed = 1.0) {
      const geo = new THREE.SphereGeometry(1.0, wSegs, hSegs);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const w = 1.0
          + waveAmp * Math.sin(x * 2.6 + y * 2.1 + seed)
          + waveAmp * 0.65 * Math.cos(z * 2.8 - y * 2.3 + seed * 1.6);
        pos.setXYZ(i, x * rx * w, y * ry * w, z * rz * w);
      }
      geo.computeVertexNormals();
      return geo;
    }

    function createSmoothTeardropGeo(radius = 0.48, height = 1.12, wSegs = 14, hSegs = 10) {
      const geo = new THREE.SphereGeometry(1.0, wSegs, hSegs);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const yn = (y + 1.0) * 0.5; // 0 (bottom) -> 1 (top)
        // 水墨水滴流线轮廓：中下丰润，上下柔和收尖
        const profile = Math.pow(Math.sin(Math.max(0.001, Math.min(0.999, yn)) * Math.PI), 0.72) * (1.14 - 0.34 * yn);
        const rLocal = Math.hypot(x, z);
        const scaleR = rLocal > 1e-4 ? (radius * profile) / rLocal : 0;
        const gentleSway = Math.sin(yn * Math.PI) * 0.04 * radius;
        pos.setXYZ(i, x * scaleR + gentleSway, y * height * 0.5, z * scaleR);
      }
      geo.computeVertexNormals();
      return geo;
    }

    function createFluidWingGeo() {
      const uSegs = 12;
      const vSegs = 5;
      const positions = [];
      const uvs = [];
      const indices = [];
      for (let iu = 0; iu <= uSegs; iu++) {
        const u = iu / uSegs;
        const x = u * 1.32;
        const yLead = 0.30 * Math.sin(u * Math.PI * 0.84) + 0.14 * u;
        const zLead = -0.10 * u * u;
        const scallop = 0.86 + 0.14 * Math.cos(u * Math.PI * 3.0);
        const yTrail = -0.34 * Math.pow(Math.sin(u * Math.PI), 0.85) * scallop + 0.04 * u;
        const zTrail = -0.24 * Math.sin(u * Math.PI) - 0.06 * u;
        for (let iv = 0; iv <= vSegs; iv++) {
          const v = iv / vSegs;
          const py = yLead + (yTrail - yLead) * v;
          const pz = zLead + (zTrail - zLead) * v + Math.sin(v * Math.PI) * 0.09 * Math.sin(u * Math.PI);
          const px = x - v * 0.14 * Math.sin(u * Math.PI);
          positions.push(px, py, pz);
          uvs.push(u, v);
        }
      }
      const stride = vSegs + 1;
      for (let iu = 0; iu < uSegs; iu++) {
        for (let iv = 0; iv < vSegs; iv++) {
          const a = iu * stride + iv;
          const b = (iu + 1) * stride + iv;
          const c = (iu + 1) * stride + (iv + 1);
          const d = iu * stride + (iv + 1);
          indices.push(a, b, d, b, c, d);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    }

    function createFluidPetalGeo() {
      const uSegs = 10;
      const vSegs = 6;
      const positions = [];
      const uvs = [];
      const indices = [];
      for (let iu = 0; iu <= uSegs; iu++) {
        const u = iu / uSegs;
        const z = u * 1.02;
        const halfW = 0.36 * Math.pow(Math.sin(Math.max(0.001, Math.min(0.999, u)) * Math.PI), 0.72) * (1.06 - 0.18 * u);
        const yArch = 0.26 * Math.sin(u * Math.PI * 0.78) + 0.10 * u * u;
        for (let iv = 0; iv <= vSegs; iv++) {
          const v = iv / vSegs;
          const s = (v - 0.5) * 2.0; // -1 .. 1
          const x = s * halfW;
          const cup = 0.11 * (s * s) * Math.sin(u * Math.PI);
          positions.push(x, yArch + cup, z);
          uvs.push(v, u);
        }
      }
      const stride = vSegs + 1;
      for (let iu = 0; iu < uSegs; iu++) {
        for (let iv = 0; iv < vSegs; iv++) {
          const a = iu * stride + iv;
          const b = (iu + 1) * stride + iv;
          const c = (iu + 1) * stride + (iv + 1);
          const d = iu * stride + (iv + 1);
          indices.push(a, b, d, b, c, d);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    }

    function createFluidWispGeo() {
      const segs = 10;
      const positions = [];
      const uvs = [];
      const indices = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const z = -t * 1.38;
        const x = Math.sin(t * Math.PI * 1.65) * 0.24;
        const y = 0.16 * Math.sin(t * Math.PI) + t * 0.28;
        const hw = 0.22 * Math.pow(Math.sin(Math.max(0.001, Math.min(0.999, t)) * Math.PI), 0.65);
        positions.push(x, y - hw, z, x, y + hw, z);
        uvs.push(t, 0, t, 1);
        if (i < segs) {
          const b = i * 2;
          indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    }

    function createCurvedBladeGeo() {
      const segs = 10;
      const positions = [];
      const uvs = [];
      const indices = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const y = -0.68 + t * 1.38;
        const sweepX = Math.sin(t * Math.PI * 0.9) * 0.08;
        const halfW = 0.095 * (1.0 - 0.72 * Math.pow(t, 1.8)) * (0.65 + 0.35 * Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.7));
        const ridgeZ = 0.028 * (1.0 - t * 0.65);
        positions.push(
          sweepX - halfW, y, 0,
          sweepX, y, ridgeZ,
          sweepX + halfW, y, 0,
          sweepX, y, -ridgeZ
        );
        uvs.push(0, t, 0.5, t, 1, t, 0.5, t);
        if (i < segs) {
          const b = i * 4;
          const n = (i + 1) * 4;
          indices.push(
            b, b + 1, n, b + 1, n + 1, n,
            b + 1, b + 2, n + 1, b + 2, n + 2, n + 1,
            b + 2, b + 3, n + 2, b + 3, n + 3, n + 2,
            b + 3, b, n + 3, b, n, n + 3
          );
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    }

    function createArchedShieldGeo() {
      const geo = new THREE.SphereGeometry(1.0, 14, 10);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        // 柔和曲面玄甲大盾（上圆下收，自然弧拱，彻底消除生硬方砖感）
        const taper = y < 0 ? (1.0 + y * 0.24) : (1.0 - y * 0.08);
        const sx = x * 0.52 * taper;
        const sy = y * 0.64;
        const arch = (1.0 - Math.min(1.0, x * x * 0.7 + y * y * 0.45)) * 0.10;
        const sz = z * 0.095 + arch;
        pos.setXYZ(i, sx, sy, sz);
      }
      geo.computeVertexNormals();
      return geo;
    }

    function createBillowRobeGeo() {
      const geo = new THREE.CylinderGeometry(0.18, 0.58, 1.18, 14, 8, false);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const hn = (y + 0.59) / 1.18; // 0 bottom -> 1 top
        const ang = Math.atan2(z, x);
        const flare = 1.0 + (1.0 - hn) * (0.14 * Math.sin(ang * 3.0) + 0.08 * Math.cos(ang * 5.0));
        const swayX = Math.sin(hn * Math.PI) * 0.07;
        pos.setXYZ(i, x * flare + swayX, y, z * flare);
      }
      geo.computeVertexNormals();
      return geo;
    }

    function ensureMobSharedGeos() {
      if (mobSharedGeos || !THREE) return mobSharedGeos;

      const curvedFoxTailGeo = markSharedGeo(createBezierTaperTubeGeo(
        [0, 0, 0],
        [0, 0.24, -0.44],
        [0, 0.58, -0.82],
        [0, 0.94, -1.08],
        (t) => 0.11 + 0.14 * Math.sin(t * Math.PI) * (1.0 - 0.18 * t) - 0.095 * Math.pow(t, 2.2),
        14,
        10,
        1.0
      ));
      const curvedBranchGeo = markSharedGeo(createBezierTaperTubeGeo(
        [0, 0, 0],
        [0.24, 0.26, 0.05],
        [0.58, 0.52, -0.05],
        [0.92, 0.72, 0.06],
        (t) => (0.135 * (1.0 - 0.74 * t)) * (1.0 + 0.10 * Math.sin(t * 8.5)),
        12,
        9,
        1.0
      ));
      const curvedTuskGeo = markSharedGeo(createBezierTaperTubeGeo(
        [0, 0, 0],
        [0.12, 0.18, 0.08],
        [0.16, 0.44, 0.04],
        [0.02, 0.72, -0.05],
        (t) => 0.105 * Math.pow(1.0 - t, 0.82),
        12,
        10,
        1.0
      ));
      const curvedLegGeo = markSharedGeo(createBezierTaperTubeGeo(
        [0, 0, 0],
        [0.34, 0.34, 0],
        [0.68, 0.28, 0],
        [0.94, -0.44, 0],
        (t) => 0.072 * (1.0 - 0.68 * t) + 0.016 * Math.sin(t * Math.PI),
        12,
        8,
        1.0
      ));
      const fluidWingGeo = markSharedGeo(createFluidWingGeo());
      const fluidPetalGeo = markSharedGeo(createFluidPetalGeo());
      const fluidWispGeo = markSharedGeo(createFluidWispGeo());
      const smoothTrunkGeo = markSharedGeo(createBezierTaperTubeGeo(
        [0, -0.56, 0],
        [0.04, -0.18, 0.03],
        [-0.04, 0.22, -0.02],
        [0.01, 0.58, 0],
        (t) => 0.44 * (1.0 - 0.36 * t) + 0.05 * Math.sin(t * Math.PI * 2.0),
        12,
        12,
        0.95
      ));
      const smoothRootGeo = markSharedGeo(createBezierTaperTubeGeo(
        [0, 0.14, 0],
        [0.24, 0.08, 0.04],
        [0.44, -0.06, -0.03],
        [0.64, -0.14, 0.02],
        (t) => 0.13 * Math.pow(1.0 - t, 0.75),
        10,
        8,
        0.92
      ));
      const smoothLimbGeo = markSharedGeo(createBezierTaperTubeGeo(
        [0, -0.46, 0],
        [0.03, -0.14, 0.02],
        [-0.02, 0.18, -0.02],
        [0, 0.48, 0],
        (t) => 0.125 * (1.0 - 0.42 * t) + 0.018 * Math.sin(t * Math.PI),
        10,
        10,
        1.0
      ));
      const smoothTorusWaveGeo = (() => {
        const g = new THREE.TorusGeometry(1.12, 0.052, 8, 28);
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const y = pos.getY(i);
          const z = pos.getZ(i);
          const ang = Math.atan2(y, x);
          const mul = 1.0 + 0.055 * Math.sin(ang * 6.0);
          pos.setXYZ(i, x * mul, y * mul, z);
        }
        g.computeVertexNormals();
        return markSharedGeo(g);
      })();

      mobSharedGeos = {
        shadow: markSharedGeo(new THREE.CircleGeometry(0.98, 20)),
        auraRing: markSharedGeo(new THREE.CircleGeometry(1.42, 24)),
        hitRing: markSharedGeo(new THREE.RingGeometry(0.55, 0.85, 24)),
        cylBody: smoothTrunkGeo,
        branchCyl: smoothLimbGeo,
        rootClaw: smoothRootGeo,
        coneHat: markSharedGeo(new THREE.SphereGeometry(0.72, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.42)),
        sphereHead: markSharedGeo(createOrganicMobBlobGeo(0.28, 0.28, 0.28, 14, 10, 0.04, 1.2)),
        eyeDot: markSharedGeo(new THREE.SphereGeometry(0.082, 10, 8)),
        hornCone: curvedTuskGeo,
        boxBlade: markSharedGeo(createCurvedBladeGeo()),
        boxHeavy: markSharedGeo(createOrganicMobBlobGeo(0.54, 0.58, 0.40, 14, 10, 0.06, 2.7)),
        boxFist: markSharedGeo(createOrganicMobBlobGeo(0.24, 0.23, 0.24, 12, 10, 0.075, 4.1)),
        shieldSlab: markSharedGeo(createArchedShieldGeo()),
        wingPlane: fluidWingGeo,
        octaCore: markSharedGeo(createSmoothTeardropGeo(0.26, 0.62, 12, 10)),
        octaBody: markSharedGeo(createSmoothTeardropGeo(0.48, 1.12, 14, 10)),
        coneTail: curvedFoxTailGeo,
        coneRobe: markSharedGeo(createBillowRobeGeo()),
        sphereToad: markSharedGeo(createOrganicMobBlobGeo(0.56, 0.56, 0.56, 14, 10, 0.045, 3.3)),
        petalGeo: fluidPetalGeo,
        coinDisc: markSharedGeo(new THREE.CylinderGeometry(0.52, 0.52, 0.10, 20)),
        coinHole: markSharedGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.13, 12)),
        ribRing: markSharedGeo(new THREE.TorusGeometry(0.28, 0.048, 8, 16)),
        torusRing: markSharedGeo(new THREE.TorusGeometry(0.88, 0.055, 8, 24)),
        torusHalo: markSharedGeo(new THREE.TorusGeometry(1.18, 0.075, 10, 28)),
        torusHex: smoothTorusWaveGeo,
        crownPetal: fluidPetalGeo,
        curvedFoxTailGeo,
        curvedBranchGeo,
        curvedTuskGeo,
        curvedLegGeo,
        fluidWingGeo,
        fluidPetalGeo,
        fluidWispGeo,
        paintedMobPlaneGeo: markSharedGeo(new THREE.PlaneGeometry(2.4, 2.4)),
        paintedAuraPlaneGeo: markSharedGeo(new THREE.PlaneGeometry(2.6, 2.6)),
        shieldRing1: markSharedGeo(new THREE.TorusGeometry(0.98, 0.038, 8, 28)),
        shieldRing2: markSharedGeo(new THREE.TorusGeometry(0.86, 0.028, 8, 24)),
        mobHpFrameGeo: markSharedGeo(new THREE.PlaneGeometry(1.39, 0.125)),
        mobHpBgGeo: markSharedGeo(new THREE.PlaneGeometry(1.35, 0.088)),
        mobHpFillGeo: markSharedGeo(new THREE.PlaneGeometry(1.34, 0.075)),
        mobNameplateGeo: markSharedGeo(new THREE.PlaneGeometry(3.05, 0.52)),
      };
      mobSharedGeos.shadow.rotateX(-Math.PI * 0.5);
      mobSharedGeos.auraRing.rotateX(-Math.PI * 0.5);
      mobSharedGeos.hitRing.rotateX(-Math.PI * 0.5);
      mobSharedGeos.shieldRing1.rotateX(Math.PI * 0.5);
      return mobSharedGeos;
    }

    function getMobNameplateCanvas(name, realmName, isSpecialOrBoss) {
      if (typeof document === 'undefined') return null;
      const safeName = String(name || '山海妖兽').trim() || '山海妖兽';
      const safeRealm = String(realmName || '').trim();
      const specFlag = isSpecialOrBoss ? 1 : 0;
      const key = `${safeName}|${safeRealm}|${specFlag}`;
      if (_mobNameplateCanvasCache[key]) return _mobNameplateCanvasCache[key];

      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 44;
      const ctx = c.getContext('2d');
      if (!ctx) return null;

      ctx.clearRect(0, 0, 256, 44);
      const sepText = safeRealm ? ' · ' : '';
      let nameFontPx = 21;
      let realmFontPx = 16;
      const fontFamily = INK_CALLIGRAPHY_FONT;

      ctx.font = `italic 700 ${nameFontPx}px ${fontFamily}`;
      let nameW = ctx.measureText(safeName).width;
      ctx.font = `italic 600 ${realmFontPx}px ${fontFamily}`;
      let sepW = sepText ? ctx.measureText(sepText).width : 0;
      let realmW = safeRealm ? ctx.measureText(safeRealm).width : 0;
      let totalW = nameW + sepW + realmW;

      if (totalW > 224) {
        const shrink = Math.max(0.68, 224 / totalW);
        nameFontPx = Math.max(13, Math.floor(nameFontPx * shrink));
        realmFontPx = Math.max(12, Math.floor(realmFontPx * shrink));
        ctx.font = `italic 700 ${nameFontPx}px ${fontFamily}`;
        nameW = ctx.measureText(safeName).width;
        ctx.font = `italic 600 ${realmFontPx}px ${fontFamily}`;
        sepW = sepText ? ctx.measureText(sepText).width : 0;
        realmW = safeRealm ? ctx.measureText(safeRealm).width : 0;
        totalW = nameW + sepW + realmW;
      }

      // 飘逸行草纯墨题款（无硬框，微斜笔势 + 双遍暖宣纸墨晕光环）
      const textStartX = -totalW * 0.5;
      ctx.save();
      ctx.translate(128, 23);
      ctx.transform(1, 0, -0.07, 1, 0, 0);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(244, 239, 228, 0.98)';
      ctx.shadowBlur = 9;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;

      for (let pass = 0; pass < 2; pass++) {
        ctx.font = `italic 700 ${nameFontPx}px ${fontFamily}`;
        ctx.fillStyle = '#141311';
        ctx.fillText(safeName, textStartX, 0);

        if (safeRealm) {
          ctx.font = `italic 600 ${realmFontPx}px ${fontFamily}`;
          ctx.fillStyle = '#6e685e';
          ctx.fillText(sepText, textStartX + nameW, 0);
          ctx.fillStyle = specFlag ? '#9e2e1d' : '#4c4740';
          ctx.fillText(safeRealm, textStartX + nameW + sepW, 0);
        }
      }
      ctx.restore();

      _mobNameplateCanvasCache[key] = c;
      return c;
    }

    function getMobNameplateTex(name, realmName, isSpecialOrBoss) {
      if (!THREE || typeof document === 'undefined') return null;
      const safeName = String(name || '山海妖兽').trim() || '山海妖兽';
      const safeRealm = String(realmName || '').trim();
      const specFlag = isSpecialOrBoss ? 1 : 0;
      const key = `${safeName}|${safeRealm}|${specFlag}`;
      if (_mobNameplateTexCache[key]) return _mobNameplateTexCache[key];

      const c = getMobNameplateCanvas(safeName, safeRealm, Boolean(specFlag));
      if (!c) return null;
      const tex = new THREE.CanvasTexture(c);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      _mobNameplateTexCache[key] = tex;
      return tex;
    }

    function getMobNameplateMat(name, realmName, isSpecialOrBoss) {
      if (!THREE || typeof document === 'undefined') return null;
      const safeName = String(name || '山海妖兽').trim() || '山海妖兽';
      const safeRealm = String(realmName || '').trim();
      const specFlag = isSpecialOrBoss ? 1 : 0;
      const key = `${safeName}|${safeRealm}|${specFlag}`;
      if (_mobNameplateMatCache[key]) return _mobNameplateMatCache[key];

      const tex = getMobNameplateTex(safeName, safeRealm, Boolean(specFlag));
      if (!tex) return null;
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      mat.userData = { _sharedMat: true };
      _mobNameplateMatCache[key] = mat;
      return mat;
    }

    function applyMobNameplate3D(mesh, name, realmName, isSpecialOrBoss) {
      if (!mesh || !mesh.userData || !mesh.userData.nameplateMesh) return;
      const npMesh = mesh.userData.nameplateMesh;
      const mat = getMobNameplateMat(name, realmName, isSpecialOrBoss);
      if (mat) {
        npMesh.material = mat;
        npMesh.visible = true;
      } else {
        npMesh.visible = false;
      }
    }

    /* 缓存手绘宣纸渗化泼墨妖兽画卷（优先复用 WebGLInkStage 博物馆级画师缓存，并自带独立降级画师） */
    const _bwPaintedMobCanvasCache = Object.create(null);
    const _bwPaintedMobTexCache = Object.create(null);
    const _bwPaintedAuraMatCache = Object.create(null);

    function getPaintedInkMobCanvas(species, elite = false, isBoss = false) {
      const ink = getInkStage();
      if (ink && typeof ink.getPaintedInkMobCanvas === 'function') {
        const c = ink.getPaintedInkMobCanvas(species, elite, isBoss);
        if (c) return c;
      }
      if (typeof document === 'undefined') return null;
      const sp = String(species || 'split').trim().toLowerCase();
      const bossFlag = Boolean(isBoss || sp === 'boss');
      const eliteFlag = Boolean(elite && !bossFlag);
      const key = `${sp}|${eliteFlag ? 1 : 0}|${bossFlag ? 1 : 0}`;
      if (_bwPaintedMobCanvasCache[key]) return _bwPaintedMobCanvasCache[key];

      // 独立降级柔边水墨画师（仅在未加载 webgl-ink-stage.js 时启用）
      const S = bossFlag ? 320 : 256;
      const c = document.createElement('canvas');
      c.width = S;
      c.height = S;
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      const u = S / 256;
      ctx.clearRect(0, 0, S, S);
      const g = ctx.createRadialGradient(128 * u, 136 * u, 8 * u, 128 * u, 136 * u, 96 * u);
      g.addColorStop(0.0, 'rgba(24, 20, 20, 0.88)');
      g.addColorStop(0.55, bossFlag ? 'rgba(154, 40, 26, 0.42)' : 'rgba(34, 30, 32, 0.36)');
      g.addColorStop(1.0, 'rgba(24, 20, 20, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(128 * u, 136 * u, 96 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8452c';
      ctx.shadowColor = '#e8452c';
      ctx.shadowBlur = 10 * u;
      ctx.beginPath();
      ctx.arc(116 * u, 118 * u, 5 * u, 0, Math.PI * 2);
      ctx.arc(140 * u, 118 * u, 5 * u, 0, Math.PI * 2);
      ctx.fill();
      _bwPaintedMobCanvasCache[key] = c;
      return c;
    }

    function getPaintedInkMobTex(species, elite = false, isBoss = false) {
      if (!THREE) return null;
      const ink = getInkStage();
      if (ink && typeof ink.getPaintedInkMobTex === 'function') {
        const t = ink.getPaintedInkMobTex(species, elite, isBoss);
        if (t) return t;
      }
      const sp = String(species || 'split').trim().toLowerCase();
      const bossFlag = Boolean(isBoss || sp === 'boss');
      const eliteFlag = Boolean(elite && !bossFlag);
      const key = `${sp}|${eliteFlag ? 1 : 0}|${bossFlag ? 1 : 0}`;
      if (_bwPaintedMobTexCache[key]) return _bwPaintedMobTexCache[key];
      const c = getPaintedInkMobCanvas(sp, eliteFlag, bossFlag);
      if (!c) return null;
      const tex = new THREE.CanvasTexture(c);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;
      _bwPaintedMobTexCache[key] = tex;
      return tex;
    }

    function getPaintedInkAuraMat(variant = 'normal') {
      const key = String(variant || 'normal');
      if (_bwPaintedAuraMatCache[key]) return _bwPaintedAuraMatCache[key];
      if (!THREE || typeof document === 'undefined') return getSharedBasicMat('#221c1c', true, 0.34, true);
      const ink = getInkStage();
      let c = (ink && typeof ink.getPaintedInkAuraCanvas === 'function') ? ink.getPaintedInkAuraCanvas(key) : null;
      if (!c) {
        c = document.createElement('canvas');
        c.width = 128;
        c.height = 128;
        const ctx = c.getContext('2d');
        if (ctx) {
          const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 58);
          g.addColorStop(0.0, key === 'boss' ? 'rgba(32,14,14,0.52)' : 'rgba(22,20,24,0.44)');
          g.addColorStop(0.55, key === 'crimson' || key === 'boss' ? 'rgba(164,42,26,0.28)' : 'rgba(48,44,48,0.20)');
          g.addColorStop(1.0, 'rgba(22,20,24,0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, 128, 128);
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        opacity: key === 'boss' ? 0.88 : 0.78,
      });
      mat.userData = { _sharedMat: true };
      _bwPaintedAuraMatCache[key] = mat;
      return mat;
    }

    /* 高性能 60fps 立体墨兽 (InkMob3D) 与手绘宣纸妖兽建模器（接地湿墨影、无冗余腰带/刺眼橙环） */
    function buildDemonSafe(species, elite, isBoss = false) {
      const geo = ensureMobSharedGeos();
      const canonSp = normalizeCanonicalSpecies(species, isBoss);
      const g = new THREE.Group();
      const sc = isBoss ? 2.15 : (elite ? 1.52 : (canonSp === 'mini' ? 0.85 : 1.22));
      g.scale.setScalar(sc);
      const ud = g.userData;
      ud.baseScale = sc;
      ud.species = canonSp;
      ud.inkMats = [];

      // 1. 宣纸湿墨接触影（深松烟墨心自然渗化，令每只 3D 妖兽牢牢扎根大地）
      const sh = new THREE.Mesh(geo.shadow, getInkShadowBlotMat());
      sh.position.y = 0.032;
      sh.scale.setScalar(isBoss ? 1.32 : (elite ? 1.14 : 1.04));
      sh.renderOrder = 2;
      g.add(sh);
      ud.contactShadow = sh;

      const useVolume3D = Boolean(root.InkMob3D);

      // 普通怪严格禁用同心橙环（契合《一剑问道》设定）；仅首领与精英保留克制朱砂破墨地印
      if (!useVolume3D || isBoss || elite) {
        const demonAura = new THREE.Mesh(geo.auraRing, getDemonAuraRingMat());
        demonAura.position.y = 0.048;
        demonAura.scale.setScalar(isBoss ? 1.36 : (elite ? 1.12 : 0.96));
        demonAura.renderOrder = 3;
        g.add(demonAura);
        ud.demonAura = demonAura;
      }

      const hitFlashMesh = new THREE.Mesh(geo.hitRing, getSharedBasicMat('#f6f1e4', true, 0.88));
      hitFlashMesh.position.y = 0.78;
      hitFlashMesh.visible = false;
      g.add(hitFlashMesh);
      ud.hitFlashMesh = hitFlashMesh;

      // 妖物蓄势反击朱砂前摇警戒环（共享几何体与材质，零每帧分配）
      const telegraphRing = new THREE.Mesh(geo.hitRing, getDemonAccentMat('#d43924', 0.82, true));
      telegraphRing.position.y = 0.12;
      telegraphRing.visible = false;
      g.add(telegraphRing);
      ud.telegraphRing = telegraphRing;

      const auraVariant = isBoss
        ? 'boss'
        : (canonSp === 'flame_fox' || canonSp === 'lotus_demon')
        ? 'crimson'
        : canonSp === 'frost_wraith'
        ? 'ice'
        : canonSp === 'treasure'
        ? 'gold'
        : (canonSp === 'ink_toad' || canonSp === 'serpent_demon')
        ? 'jade'
        : 'normal';

      const wispTint = isBoss
        ? '#581c18'
        : canonSp === 'flame_fox' || canonSp === 'lotus_demon'
        ? '#68241d'
        : canonSp === 'frost_wraith'
        ? '#4c7c92'
        : canonSp === 'treasure'
        ? '#9c7828'
        : canonSp === 'ink_toad' || canonSp === 'serpent_demon'
        ? '#264442'
        : canonSp === 'bamboo_puppet'
        ? '#3a2b20'
        : '#23262e';

      if (useVolume3D) {
        ud.volume = root.InkMob3D.create(canonSp, Boolean(elite && !isBoss));
        g.add(ud.volume.group);
        ud.inkMats.push(ud.volume.material);
        // 立体墨兽模式彻底跳过旧版广告牌背晕与浮空腰带丝带，保留干净利落的焦墨骨骼剪影
        ud.inkWisps = null;
      } else {
        // 2. 降级广告牌背层视差淡墨雾晕平面
        const backAura = new THREE.Mesh(geo.paintedAuraPlaneGeo, getPaintedInkAuraMat(auraVariant));
        backAura.position.set(0, 1.12, -0.14);
        backAura.renderOrder = 5;
        g.add(backAura);
        ud.inkBackAura = backAura;

        const mobTex = getPaintedInkMobTex(canonSp, elite, isBoss);
        const mobMat = new THREE.ShaderMaterial({
          vertexShader: PAINTED_MOB_VERT,
          fragmentShader: PAINTED_MOB_FRAG,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: {
            uMap:      { value: mobTex },
            uTime:     _sharedDemonTimeUniform,
            uPhase:    { value: Math.random() * 6.283 },
            uHitFlash: { value: 0 },
            uFlipX:    { value: 1.0 },
            uOpacity:  { value: 1.0 },
          },
        });
        const mainPlane = new THREE.Mesh(geo.paintedMobPlaneGeo, mobMat);
        mainPlane.position.set(0, 1.18, 0.0);
        mainPlane.renderOrder = 7;
        g.add(mainPlane);
        ud.inkBillboard = mainPlane;
        ud.inkBillboardMat = mobMat;
        ud.inkMats.push(mobMat);

        // 仅在广告牌回退模式保留绕身流墨烟带
        const wispMatUse = getFluidInkWispMat(wispTint, isBoss ? 0.62 : 0.48);
        const inkWisps = [];
        for (let wi = 0; wi < 2; wi++) {
          const side = wi === 0 ? -1 : 1;
          const wPivot = new THREE.Group();
          const baseY = 0.78 + wi * 0.22;
          const baseRotY = side * (0.34 + wi * 0.14);
          const baseRotZ = side * 0.22;
          wPivot.position.set(side * 0.36, baseY, -0.18);
          wPivot.rotation.set(0.08, baseRotY, baseRotZ);
          const wMesh = new THREE.Mesh(geo.fluidWispGeo, wispMatUse);
          wMesh.scale.set(side, 0.92 + wi * 0.16, 1.0 + (isBoss ? 0.28 : 0.0));
          wMesh.renderOrder = 6;
          wPivot.add(wMesh);
          g.add(wPivot);
          inkWisps.push({
            pivot: wPivot,
            mesh: wMesh,
            side,
            baseY,
            baseRotY,
            baseRotX: 0.08,
            baseRotZ,
            phase: wi * 2.45,
          });
        }
        ud.inkWisps = inkWisps;
      }

      // 4. 玄甲魔将双层可击碎朱砂符箓护盾环（保留清晰战斗破盾视觉反馈）
      if (!isBoss && canonSp === 'shield') {
        const shieldGroup = new THREE.Group();
        shieldGroup.position.set(0, 1.02, 0.0);
        const layer1 = new THREE.Mesh(geo.shieldRing1, getDemonAccentMat('#c83a24', 0.72, true));
        const layer2 = new THREE.Mesh(geo.shieldRing2, getDemonAccentMat('#e8ba52', 0.68, true));
        layer2.rotation.set(Math.PI * 0.36, 0.25, 0);
        shieldGroup.add(layer1);
        shieldGroup.add(layer2);
        g.add(shieldGroup);
        ud.shieldGroup = shieldGroup;
        ud.shieldLayer1 = layer1;
        ud.shieldLayer2 = layer2;
      }

      // 60fps 零纹理分配细墨画卷血条 + 悬浮书法题款（共享 PlaneGeometry + 缓存材质）
      const isHeavyOrElite = Boolean(isBoss || elite || canonSp === 'golem' || canonSp === 'shield' || canonSp === 'lotus_demon' || canonSp === 'sword_ghost');
      const isSpecialFill = Boolean(!isBoss && (elite || canonSp === 'treasure' || canonSp === 'shield' || canonSp === 'split' || canonSp === 'lotus_demon'));
      const hpBarGroup = new THREE.Group();
      hpBarGroup.position.set(0, isBoss ? Math.max(2.58,(ud.volume?.top || 0)+.38) : (isHeavyOrElite ? 2.34 : 2.16), 0);
      hpBarGroup.scale.setScalar((isBoss ? 1.28 : (elite ? 1.10 : 1.02)) / sc);

      const hpFrame = new THREE.Mesh(geo.mobHpFrameGeo, getSharedBasicMat('#181715', true, 0.78));
      hpFrame.renderOrder = 20;
      hpBarGroup.add(hpFrame);

      const hpBg = new THREE.Mesh(geo.mobHpBgGeo, getSharedBasicMat('#ebe4d5', true, 0.88));
      hpBg.position.z = 0.008;
      hpBg.renderOrder = 21;
      hpBarGroup.add(hpBg);

      const hpFill = new THREE.Mesh(geo.mobHpFillGeo, getSharedBasicMat(isSpecialFill ? '#8a6f42' : '#9e2e1d', true, 0.96));
      hpFill.position.z = 0.016;
      hpFill.renderOrder = 22;
      hpBarGroup.add(hpFill);

      const nameplateMesh = new THREE.Mesh(geo.mobNameplateGeo, getSharedBasicMat('#f6f1e8', true, 0.0));
      nameplateMesh.position.set(0, 0.28, 0.02);
      nameplateMesh.renderOrder = 23;
      nameplateMesh.visible = false;
      hpBarGroup.add(nameplateMesh);

      g.add(hpBarGroup);
      ud.hpBarGroup = hpBarGroup;
      ud.hpFillMesh = hpFill;
      ud.nameplateMesh = nameplateMesh;

      return g;
    }

    function createSlashGeoSafe(radius, widthVal, arcAngle, segs) {
      const ink = getInkStage();
      if (ink && typeof ink.createSlashRibbonGeo === 'function') {
        return ink.createSlashRibbonGeo(radius, widthVal, arcAngle, segs);
      }
      const positions = [];
      const uvs = [];
      const indices = [];
      const halfArc = arcAngle * 0.5;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const a = -halfArc + t * arcAngle;
        const rIn = radius - widthVal * 0.5;
        const rOut = radius + widthVal * 0.5;
        const c = Math.cos(a), s = Math.sin(a);
        positions.push(c * rIn, 0, s * rIn, c * rOut, 0.08 * Math.sin(t * Math.PI), s * rOut);
        uvs.push(t, 0, t, 1);
        if (i < segs) {
          const b = i * 2;
          indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    }

    function createBladeGeoSafe(len, wid, thk, tipRatio) {
      const ink = getInkStage();
      if (ink && typeof ink.createBeveledBladeGeo === 'function') {
        return ink.createBeveledBladeGeo(len, wid, thk, tipRatio);
      }
      return new THREE.BoxGeometry(wid, len, thk);
    }

    function trackWorldShaderMat(mat) {
      if (!mat || !mat.uniforms || mat._bwTracked) return;
      mat._bwTracked = true;
      mat._bwDisposed = false;
      if (typeof mat.addEventListener === 'function') {
        mat.addEventListener('dispose', () => { mat._bwDisposed = true; });
      }
      worldShaderMats.push(mat);
    }

    /* 仅在创建模型时一次性收集着色器材质，主循环零 scene.traverse */
    function registerGroupShaderMats(group) {
      if (!group) return;
      group.traverse((child) => {
        if (!child.material) return;
        const list = Array.isArray(child.material) ? child.material : [child.material];
        for (let i = 0; i < list.length; i++) {
          const m = list[i];
          if (m && m.uniforms && (m.uniforms.uTime || m.uniforms.uFogColor)) {
            trackWorldShaderMat(m);
          }
        }
      });
    }

    function disposeGroupSafe(obj) {
      if (!obj) return;
      obj.traverse((child) => {
        if (child.geometry && typeof child.geometry.dispose === 'function') {
          if (!child.geometry.userData || (!child.geometry.userData._sharedGeo && !child.geometry.userData.shared)) {
            child.geometry.dispose();
          }
        }
        if (child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          for (let i = 0; i < mats.length; i++) {
            const m = mats[i];
            if (m && typeof m.dispose === 'function' && (!m.userData || (!m.userData._sharedMat && !m.userData.shared))) {
              m.dispose();
            }
          }
        }
      });
    }

    function getSharedBasicMat(color, doubleSide = false, opacity = 0.9, rawColor = false) {
      const key = `${rawColor ? 'raw|' : ''}${color}|${doubleSide ? 1 : 0}|${opacity.toFixed(2)}`;
      if (!sharedBasicMats[key]) {
        const isOpaque = opacity >= 0.99;
        const m = new THREE.MeshBasicMaterial({
          color: rawColor ? color : inkHex(color),
          transparent: !isOpaque,
          opacity,
          depthWrite: isOpaque,
          side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
        });
        m.userData = { _sharedMat: true };
        sharedBasicMats[key] = m;
      }
      return sharedBasicMats[key];
    }

    /* 妖兽点睛矿物原色缓存材质（跳过 inkHex 50% 灰化，保留象牙骨、朱砂狐尾、苔赭巨蟾、古铜钱与炽瞳辨识度） */
    function getDemonAccentMat(hex, opacity = 1.0, doubleSide = false) {
      return getSharedBasicMat(hex, doubleSide, opacity, true);
    }

    /* 宋元泼墨统一环境缓存着色器材质（零每帧分配、共享全局雾与氛围 uniform 引用，令全图山石树柱与 InkMob3D 融为一体） */
    function getSharedEnvInkMat(hexColor, opts = {}) {
      if (!THREE) return getSharedBasicMat(hexColor, Boolean(opts.doubleSide), 1.0, true);
      const colStr = String(hexColor || '#3c4442').toLowerCase();
      const doubleSide = Boolean(opts.doubleSide);
      const cunfaScale = Number.isFinite(opts.cunfaScale) ? opts.cunfaScale : 1.0;
      const dryStrength = Number.isFinite(opts.dryStrength) ? opts.dryStrength : 0.34;
      const rimWidth = Number.isFinite(opts.rimWidth) ? opts.rimWidth : 0.35;
      const baseAo = Number.isFinite(opts.baseAo) ? opts.baseAo : 0.42;
      const rimHex = String(opts.rimHex || '#f7ecd4').toLowerCase();
      const inkHexCol = String(opts.inkHex || '#13171d').toLowerCase();
      const key = `${colStr}|${doubleSide ? 1 : 0}|${cunfaScale.toFixed(2)}|${dryStrength.toFixed(2)}|${rimWidth.toFixed(2)}|${baseAo.toFixed(2)}|${rimHex}|${inkHexCol}`;
      if (sharedEnvInkMats[key]) return sharedEnvInkMats[key];

      const mat = new THREE.ShaderMaterial({
        vertexShader: ENV_INK_VERT,
        fragmentShader: ENV_INK_FRAG,
        side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
        uniforms: {
          uColor: { value: new THREE.Color(colStr) },
          uRimColor: { value: new THREE.Color(rimHex) },
          uInkColor: { value: new THREE.Color(inkHexCol) },
          uFogColor: { value: _fogCol },
          uFogRange: { value: _envFogRange },
          uMood: { value: _envMood },
          uParams: { value: new THREE.Vector4(cunfaScale, dryStrength, rimWidth, baseAo) },
        },
      });
      mat.userData = { _sharedMat: true };
      sharedEnvInkMats[key] = mat;
      return mat;
    }

    /* 预烘焙 256x256 地面湿墨泼墨底晕 + 焦墨苔点三五聚散贴花（全局按色调缓存 5 套，零每帧分配） */
    function getGroundSplashInkDecalMat(variant = 'pine') {
      const key = String(variant || 'pine');
      if (_groundSplashDecalMats[key]) return _groundSplashDecalMats[key];
      if (!THREE || typeof document === 'undefined') return getInkShadowBlotMat();

      const presets = {
        pine:     { main: [46, 66, 68],   accent: [76, 106, 98],  rim: [34, 52, 56],   seed: 1307, a: 0.18 },
        jade:     { main: [54, 96, 82],   accent: [92, 134, 114], rim: [36, 72, 62],   seed: 2917, a: 0.18 },
        indigo:   { main: [44, 78, 96],   accent: [82, 118, 134], rim: [30, 58, 74],   seed: 4481, a: 0.18 },
        ochre:    { main: [108, 88, 74],  accent: [148, 112, 90], rim: [74, 62, 56],   seed: 6151, a: 0.16 },
        charcoal: { main: [62, 68, 82],   accent: [96, 98, 118],  rim: [42, 48, 60],   seed: 7823, a: 0.17 },
      };
      const pr = presets[key] || presets.pine;
      const S = 256;
      const c = document.createElement('canvas');
      c.width = S;
      c.height = S;
      const ctx = c.getContext('2d');
      if (!ctx) return getInkShadowBlotMat();
      ctx.clearRect(0, 0, S, S);

      let s = pr.seed;
      const rnd = () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
      };
      const cx = S * 0.5;
      const cy = S * 0.5;

      // 1. 清透淡雅水彩晕染底气（绝无脏黑油污感，柔润衬托建筑与崖石）
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * 2 * i) / 6 + (rnd() - 0.5) * 0.5;
        const dist = (i === 0 ? 0.02 : (0.08 + rnd() * 0.18)) * S;
        const lx = cx + Math.cos(ang) * dist;
        const ly = cy + Math.sin(ang) * dist * 0.88;
        const lr = S * (0.20 + rnd() * 0.15);
        const col = i % 2 === 0 ? pr.accent : pr.main;
        const g = ctx.createRadialGradient(lx, ly, lr * 0.08, lx, ly, lr);
        g.addColorStop(0.0, `rgba(${col[0]},${col[1]},${col[2]},${(pr.a * (0.62 + rnd() * 0.25)).toFixed(3)})`);
        g.addColorStop(0.66, `rgba(${col[0]},${col[1]},${col[2]},${(pr.a * 0.34).toFixed(3)})`);
        g.addColorStop(0.86, `rgba(${pr.rim[0]},${pr.rim[1]},${pr.rim[2]},${(pr.a * 0.42).toFixed(3)})`);
        g.addColorStop(1.0, `rgba(${col[0]},${col[1]},${col[2]},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(lx, ly, lr, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. 极克制的清墨小苔点（仅 2 组轻点，保持画卷呼吸与留白）
      for (let gIdx = 0; gIdx < 2; gIdx++) {
        const ga = rnd() * Math.PI * 2;
        const gd = S * (0.22 + rnd() * 0.14);
        const gx = cx + Math.cos(ga) * gd;
        const gy = cy + Math.sin(ga) * gd * 0.86;
        for (let d = 0; d < 3; d++) {
          const dx = gx + (rnd() - 0.5) * 14;
          const dy = gy + (rnd() - 0.5) * 12;
          const rx = 2.0 + rnd() * 2.4;
          const ry = rx * (0.6 + rnd() * 0.3);
          ctx.fillStyle = `rgba(${pr.rim[0]},${pr.rim[1]},${pr.rim[2]},${(0.28 + rnd() * 0.16).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(dx, dy, rx, ry, rnd() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const tex = new THREE.CanvasTexture(c);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
      });
      mat.userData = { _sharedMat: true };
      _groundSplashDecalMats[key] = mat;
      return mat;
    }

    function initSharedGeos() {
      sharedSlashGeo = markSharedGeo(createSlashGeoSafe(3.15, 1.05, Math.PI * 0.90, 28));
      sharedSpinSlashGeo = markSharedGeo(createSlashGeoSafe(3.45, 1.12, Math.PI * 1.92, 42));
      sharedRingGeo = markSharedGeo(new THREE.PlaneGeometry(2.0, 2.0));
      sharedDropGeo = markSharedGeo(new THREE.OctahedronGeometry(0.14, 0));
      sharedOrbGeo = markSharedGeo(new THREE.SphereGeometry(0.14, 7, 7));

      const pGeo = new THREE.PlaneGeometry(0.24, 0.12);
      const pos = pGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        pos.setZ(i, Math.abs(pos.getX(i)) * 0.14);
      }
      pGeo.computeVertexNormals();
      sharedPetalGeo = markSharedGeo(pGeo);

      // 60fps 共享队友细墨血条、护盾条与护盾光罩几何体（零每帧分配）
      sharedPeerHpFrameGeo = markSharedGeo(new THREE.PlaneGeometry(1.29, 0.125));
      sharedPeerHpBgGeo = markSharedGeo(new THREE.PlaneGeometry(1.25, 0.088));
      sharedPeerHpFillGeo = markSharedGeo(new THREE.PlaneGeometry(1.24, 0.075));
      sharedPeerShFillGeo = markSharedGeo(new THREE.PlaneGeometry(1.24, 0.038));
      sharedPeerShieldDomeGeo = markSharedGeo(new THREE.SphereGeometry(1.18, 12, 8));
      sharedPeerShieldRingGeo = markSharedGeo(new THREE.TorusGeometry(1.18, 0.032, 6, 6));

      // 60fps 物理地面掉落与稀有冲天光柱共享几何体（零每帧分配）
      sharedDropPouchGeo = markSharedGeo(new THREE.DodecahedronGeometry(0.28, 0));
      sharedDropJadeGeo = markSharedGeo(new THREE.OctahedronGeometry(0.32, 0));
      const scrGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.68, 10);
      scrGeo.rotateZ(Math.PI * 0.5);
      sharedDropScrollGeo = markSharedGeo(scrGeo);

      const pilGeo = new THREE.CylinderGeometry(0.18, 0.52, 16.5, 12, 1, true);
      pilGeo.translate(0, 8.25, 0);
      sharedRarePillarGeo = markSharedGeo(pilGeo);

      const inPilGeo = new THREE.CylinderGeometry(0.08, 0.22, 14.2, 10, 1, true);
      inPilGeo.translate(0, 7.1, 0);
      sharedRareInnerPillarGeo = markSharedGeo(inPilGeo);

      const rRingGeo = new THREE.RingGeometry(0.68, 0.92, 24);
      rRingGeo.rotateX(-Math.PI * 0.5);
      sharedRareRingGeo = markSharedGeo(rRingGeo);
      const spGeo = new THREE.CylinderGeometry(0.16, 0.44, 11.5, 10, 1, true);
      spGeo.translate(0, 5.75, 0);
      sharedSchoolPillarGeo = markSharedGeo(spGeo);
      sharedSchoolWispGeo = markSharedGeo(new THREE.SphereGeometry(0.18, 7, 7));

      const haloGeo = new THREE.CircleGeometry(0.64, 18);
      haloGeo.rotateX(-Math.PI * 0.5);
      sharedDropHaloGeo = markSharedGeo(haloGeo);

      // 60fps 首领漆金宝箱共享几何体（零每帧分配）
      sharedChestBaseGeo = markSharedGeo(new THREE.BoxGeometry(1.48, 0.76, 1.02));
      const cLidGeo = new THREE.CylinderGeometry(0.51, 0.51, 1.48, 12, 1, false, 0, Math.PI);
      cLidGeo.rotateZ(Math.PI * 0.5);
      sharedChestLidGeo = markSharedGeo(cLidGeo);
      sharedChestTrimBandGeo = markSharedGeo(new THREE.BoxGeometry(0.12, 0.80, 1.08));
      sharedChestRimGeo = markSharedGeo(new THREE.BoxGeometry(1.56, 0.11, 1.08));
      sharedChestLockGeo = markSharedGeo(new THREE.BoxGeometry(0.28, 0.34, 0.10));
      sharedChestGlowCoreGeo = markSharedGeo(new THREE.SphereGeometry(0.46, 12, 10));
      const lidTrimGeo = new THREE.TorusGeometry(0.525, 0.044, 6, 14, Math.PI);
      lidTrimGeo.rotateY(Math.PI * 0.5);
      sharedChestLidTrimGeo = markSharedGeo(lidTrimGeo);
    }

    /* ----------------------------------------------------------------------
       3B. 有机国画水墨景物几何构造器（奇石、古碑、连拱石桥、披针竹叶、弧曲竹竿、古松）
       ---------------------------------------------------------------------- */
    function createOrganicRockGeo(radius = 1.0, seed = 1.3) {
      const geo = new THREE.IcosahedronGeometry(radius, 1);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        let z = pos.getZ(i);
        const disp = 1.0
          + 0.22 * Math.sin(x * 2.8 + seed)
          + 0.16 * Math.cos(z * 3.1 - y * 2.2 + seed * 1.7)
          + 0.10 * Math.sin((x + z) * 4.3 + seed * 0.7);
        x *= disp;
        y *= (0.85 + 0.25 * Math.sin(x * 2.1 - z * 1.9 + seed));
        z *= disp;
        if (y < -radius * 0.35) y = -radius * 0.35 + (y + radius * 0.35) * 0.28;
        pos.setXYZ(i, x, y, z);
      }
      geo.computeVertexNormals();
      return geo;
    }

    function createSculptedMonolithGeo(seed = 1.0) {
      const geo = new THREE.CylinderGeometry(0.18, 0.92, 4.1, 8, 7);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        let z = pos.getZ(i);
        const hNorm = (y + 2.05) / 4.1;
        const ang = Math.atan2(z, x);
        // 有机泼墨剑峰感：自然扭曲、风化棱脊、峰顶削尖，彻底消除方块碑感
        const crag = 1.0
          + 0.24 * Math.sin(ang * 3.0 + seed + hNorm * 1.8)
          + 0.16 * Math.cos(hNorm * 6.2 - ang * 2.0 + seed * 1.4)
          + 0.10 * Math.sin(hNorm * 9.5 + seed);
        const taper = Math.pow(Math.max(0.08, 1.0 - hNorm * 0.72), 0.72);
        x = x * crag * taper + Math.sin(hNorm * Math.PI * 1.15 + seed) * 0.28;
        z = z * crag * taper * 0.68 + Math.cos(hNorm * Math.PI * 0.9 + seed) * 0.16;
        if (hNorm > 0.72) {
          y += x * 0.48 + Math.sin(ang * 2.0 + seed) * 0.22;
        }
        pos.setXYZ(i, x, y, z);
      }
      geo.computeVertexNormals();
      return geo;
    }

    function createWeatheredSwordBladeGeo(len = 5.6, wid = 0.88, thk = 0.26, seed = 1.0) {
      const geo = new THREE.CylinderGeometry(wid * 0.16, wid * 0.56, len, 6, 8);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        let z = pos.getZ(i);
        const hNorm = (y + len * 0.5) / len;
        const notch = 1.0 + 0.16 * Math.sin(hNorm * 11.0 + seed) * Math.cos(x * 3.2 + seed);
        x *= notch;
        z *= (thk / Math.max(0.1, wid)) * (0.9 + 0.25 * Math.sin(hNorm * 7.0 + seed));
        x += Math.sin(hNorm * Math.PI) * 0.12 * Math.cos(seed);
        pos.setXYZ(i, x, y, z);
      }
      geo.computeVertexNormals();
      return geo;
    }

    function createOrganicFoliageCloudGeo(seed = 1.0) {
      const geo = new THREE.IcosahedronGeometry(1.0, 2);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const ang = Math.atan2(z, x);
        const puff = 1.0
          + 0.22 * Math.sin(ang * 3.0 + seed)
          + 0.16 * Math.cos(ang * 5.0 - y * 2.4 + seed * 1.7)
          + 0.12 * Math.sin((x + z) * 3.6 + seed);
        x *= puff;
        z *= puff * 0.92;
        y *= (0.46 + 0.16 * Math.sin(ang * 2.0 + seed));
        if (y < -0.15) y = -0.15 + (y + 0.15) * 0.42;
        pos.setXYZ(i, x, y, z);
      }
      geo.computeVertexNormals();
      return geo;
    }

    function createInkRibbonGeo(length = 3.2, widthVal = 0.42, segs = 18) {
      const positions = [];
      const uvs = [];
      const indices = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const z = -t * length;
        const y = Math.sin(t * Math.PI * 0.85) * 0.34 - t * 0.22;
        const hw = widthVal * 0.5 * (0.35 + 0.65 * Math.sin(Math.min(1, t * 1.15) * Math.PI));
        positions.push(-hw, y, z, hw, y, z);
        uvs.push(t, 0, t, 1);
        if (i < segs) {
          const b = i * 2;
          indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    }

    function createCurvedBambooStalkGeo() {
      const geo = new THREE.CylinderGeometry(0.056, 0.104, 1.0, 7, 6);
      geo.translate(0, 0.5, 0);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const arc = Math.sin(y * Math.PI * 0.85) * 0.085;
        pos.setX(i, pos.getX(i) + arc);
      }
      geo.computeVertexNormals();
      return geo;
    }

    function createBambooLeafGeo() {
      const g = new THREE.BufferGeometry();
      const verts = new Float32Array([
        0.0,    0.0,   0.0,
       -0.075,  0.24,  0.025,
        0.075,  0.24,  0.025,
       -0.052,  0.54, -0.025,
        0.052,  0.54, -0.025,
        0.0,    0.84, -0.12,
      ]);
      const uvs = new Float32Array([
        0.5, 1.0,
        0.0, 0.7,
        1.0, 0.7,
        0.1, 0.35,
        0.9, 0.35,
        0.5, 0.0,
      ]);
      g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      g.setIndex([0, 2, 1,  1, 2, 4,  1, 4, 3,  3, 4, 5]);
      g.computeVertexNormals();
      return g;
    }

    function createSweptArchBridgeGeo(span = 7.4, deckW = 2.48, archH = 1.22, deckThick = 0.28, segs = 18) {
      const positions = [];
      const uvs = [];
      const indices = [];
      const hw = deckW * 0.5;
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const t = u - 0.5;
        const x = t * span;
        const yTop = Math.cos(t * Math.PI) * archH;
        const yBot = yTop - deckThick * (1.0 + 0.35 * (1.0 - Math.cos(t * Math.PI)));
        // 4 顶点截面：顶左、顶右、底右、底左
        positions.push(
          x, yTop, -hw,
          x, yTop,  hw,
          x, yBot,  hw * 1.04,
          x, yBot, -hw * 1.04
        );
        uvs.push(u, 0, u, 1, u, 1, u, 0);
        if (i < segs) {
          const b = i * 4;
          const n = (i + 1) * 4;
          // 顶面
          indices.push(b + 0, b + 1, n + 1,  b + 0, n + 1, n + 0);
          // 底面
          indices.push(b + 2, b + 3, n + 3,  b + 2, n + 3, n + 2);
          // 前侧面 (+z)
          indices.push(b + 1, b + 2, n + 2,  b + 1, n + 2, n + 1);
          // 后侧面 (-z)
          indices.push(b + 3, b + 0, n + 0,  b + 3, n + 0, n + 3);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    }

    function createSweptBridgeRailGeo(span = 7.2, archH = 1.22, yOffset = 0.62, railR = 0.065, segs = 18) {
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const t = (i / segs) - 0.5;
        pts.push(new THREE.Vector3(t * span, Math.cos(t * Math.PI) * archH + yOffset, 0));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      return new THREE.TubeGeometry(curve, segs, railR, 6, false);
    }

    function createGnarledTrunkGeo(height = 3.4, lean = 0.25) {
      const geo = new THREE.CylinderGeometry(0.11, 0.32, height, 8, 10);
      geo.translate(0, height * 0.5, 0);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const t = y / height;
        // 书法 S 形遒劲弯曲树干（苍松/垂柳灵动曲线）
        const sCurveX = Math.sin(t * Math.PI * 1.35) * lean * 1.45 - Math.sin(t * Math.PI * 2.1) * lean * 0.42;
        const sCurveZ = Math.sin(t * Math.PI * 1.65 + 0.4) * 0.28;
        const flare = 1.0 + Math.pow(1.0 - t, 3.0) * 0.36;
        pos.setX(i, pos.getX(i) * flare + sCurveX);
        pos.setZ(i, pos.getZ(i) * flare + sCurveZ);
      }
      geo.computeVertexNormals();
      return geo;
    }

    /* ----------------------------------------------------------------------
       4. 开放世界场景构建：天穹 + 340x340地形 + 三环远山云海 + 青云仙镇与七大秘境 + 地界石碑 + 奇遇探索点
       ---------------------------------------------------------------------- */
    function registerBiomeGroup3D(id, x, z, radius = 88) {
      const grp = new THREE.Group();
      scene.add(grp);
      biomeGroups3d.push({ id, group: grp, x, z, radius });
      return grp;
    }

    /* 宋式重檐歇山飞檐瓦顶几何体（含举折凹弧屋坡 + 飞檐翘角 + 规范筒瓦 UV，共享缓存零分配） */
    function createPavilionRoofGeo(halfW = 3.55, halfD = 3.25, height = 1.48, ridgeHalfW = 0.88) {
      const cols = 8;
      const rows = 5;
      const positions = [];
      const uvs = [];
      const indices = [];

      // 四面屋坡（0: 南+Z, 1: 北-Z, 2: 东+X, 3: 西-X），沿四角垂脊无缝衔接
      for (let face = 0; face < 4; face++) {
        const baseVert = positions.length / 3;
        const uRepeat = (face < 2) ? 3.0 : 2.6;
        for (let iv = 0; iv <= rows; iv++) {
          const v = iv / rows;
          const flare = 1.0 + 0.14 * v * v;
          const rx = ridgeHalfW + (halfW * flare - ridgeHalfW) * v;
          const rz = halfD * flare * v;
          const baseY = height * Math.pow(1.0 - v, 1.38);
          for (let is = 0; is <= cols; is++) {
            const s = (is / cols) * 2.0 - 1.0; // -1 .. +1
            const cornerLift = Math.pow(Math.abs(s), 2.5) * 0.44 * Math.pow(v, 1.55);
            const y = baseY + cornerLift;
            let x = 0, z = 0;
            if (face === 0) {
              x = s * rx; z = rz;
            } else if (face === 1) {
              x = -s * rx; z = -rz;
            } else if (face === 2) {
              x = rx; z = -s * rz;
            } else {
              x = -rx; z = s * rz;
            }
            positions.push(x, y, z);
            // v: 1 (脊顶) -> 0 (檐口)，精准匹配 CanvasTexture (flipY=true) 自上而下的湿墨晕染梯度
            uvs.push((is / cols) * uRepeat, 1.0 - v);
          }
        }
        const stride = cols + 1;
        for (let iv = 0; iv < rows; iv++) {
          for (let is = 0; is < cols; is++) {
            const a = baseVert + iv * stride + is;
            const b = a + 1;
            const c = a + stride;
            const d = c + 1;
            indices.push(a, c, b, b, c, d);
          }
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    }

    /* 宋式连续曲坡「瓦脊墙帽」几何体（替代僵硬方块城垛，微弧出檐 + 精准脊至檐 UV 映射） */
    function createWallRidgeCapGeo(length = 10.95, halfDepth = 0.66, height = 0.42) {
      const segsL = 10;
      const segsV = 4;
      const positions = [];
      const uvs = [];
      const indices = [];
      const uRepeat = Math.max(2.0, length * 0.42);

      // 双面微曲坡顶（side = +1 朝南/前，side = -1 朝北/后）
      for (const side of [1, -1]) {
        const baseVert = positions.length / 3;
        for (let iv = 0; iv <= segsV; iv++) {
          const v = iv / segsV; // 0: 墙脊顶, 1: 瓦檐口
          const y = height * Math.pow(1.0 - v, 1.32);
          const z = side * (0.04 + (halfDepth - 0.04) * v);
          for (let il = 0; il <= segsL; il++) {
            const u = il / segsL;
            const x = (u - 0.5) * length;
            // 檐端轻微柔和起翘感
            const endLift = Math.pow(Math.abs(u * 2.0 - 1.0), 3.0) * 0.05 * v;
            positions.push(x, y + endLift, z);
            uvs.push(u * uRepeat, 1.0 - v);
          }
        }
        const stride = segsL + 1;
        for (let iv = 0; iv < segsV; iv++) {
          for (let il = 0; il < segsL; il++) {
            const a = baseVert + iv * stride + il;
            const b = a + 1;
            const c = a + stride;
            const d = c + 1;
            if (side > 0) indices.push(a, c, b, b, c, d);
            else indices.push(a, b, c, b, d, c);
          }
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    }

    /* 宋画李唐/马远「斧劈皴」棱角层叠奇石几何体（用于落霞/玄霜/青莲危崖与古剑冢乱石基座） */
    function createAxeCutCragGeo(seed = 1.0) {
      const geo = new THREE.CylinderGeometry(0.18, 1.15, 3.2, 6, 5);
      geo.translate(0, 1.45, 0);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        let z = pos.getZ(i);
        const t = Math.max(0, Math.min(1, y / 3.2));
        const ang = Math.atan2(z, x);
        // 斧劈硬折切面 + 阶梯状断崖收分
        const stepCut = Math.floor(t * 4.0) * 0.08;
        const facet = 0.78 + 0.34 * Math.abs(Math.cos(ang * 2.5 + seed)) + 0.16 * Math.sin(y * 2.1 + seed * 1.7);
        const leanX = Math.sin(seed * 1.9) * 0.45 * t * t;
        const leanZ = Math.cos(seed * 1.3) * 0.28 * t * t;
        x = x * (facet - stepCut * 0.35) + leanX;
        z = z * (facet * 0.84) + leanZ;
        if (t > 0.85) y += Math.sin(ang * 2.0 + seed) * 0.32;
        pos.setXYZ(i, x, y, z);
      }
      geo.computeVertexNormals();
      return geo;
    }

    /* 竹林草亭风化茅草圆锥亭顶几何体（微凹出檐 + 自然垂檐） */
    function createThatchConeGeo(radius = 2.62, height = 1.48) {
      const geo = new THREE.ConeGeometry(radius, height, 12, 5, true);
      geo.translate(0, height * 0.5, 0);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        let z = pos.getZ(i);
        const v = Math.max(0, Math.min(1, 1.0 - y / height));
        const flare = 1.0 + v * v * 0.18;
        const ang = Math.atan2(z, x);
        const sag = v > 0.78 ? Math.sin(ang * 6.0) * 0.055 * v : 0;
        pos.setXYZ(i, x * flare, height * Math.pow(1.0 - v, 1.24) + sag, z * flare);
      }
      geo.computeVertexNormals();
      return geo;
    }

    /* 太虚石阵四方收分符文石碑方尖柱几何体 */
    function createTaperedObeliskGeo(botW = 0.72, topW = 0.36, height = 4.9) {
      const geo = new THREE.CylinderGeometry(topW, botW, height, 4, 5);
      geo.rotateY(Math.PI * 0.25);
      geo.translate(0, height * 0.5, 0);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        // 细微古石凿刻凹槽
        const groove = 1.0 - 0.035 * Math.abs(Math.sin(y * 2.4));
        pos.setXYZ(i, x * groove, y, z * groove);
      }
      geo.computeVertexNormals();
      return geo;
    }

    function makeTownPlaqueSprite(title, sub, accentColor) {
      if (!THREE || typeof document === 'undefined') return null;
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 76;
      const ctx = inkify2D(c.getContext('2d'));
      if (!ctx) return null;

      ctx.clearRect(0, 0, 256, 76);
      const bx = 14, by = 10, bw = 228, bh = 54, r = 14;
      // 柔和宣纸水墨晕底（破除僵硬方框感）
      const bgWash = ctx.createRadialGradient(128, 38, 12, 128, 38, 122);
      bgWash.addColorStop(0.0, 'rgba(248, 243, 234, 0.94)');
      bgWash.addColorStop(0.76, 'rgba(240, 234, 222, 0.86)');
      bgWash.addColorStop(1.0, 'rgba(226, 218, 204, 0.45)');
      ctx.fillStyle = bgWash;
      ctx.beginPath();
      ctx.moveTo(bx + r, by);
      ctx.lineTo(bx + bw - r, by);
      ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + r);
      ctx.lineTo(bx + bw, by + bh - r);
      ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - r, by + bh);
      ctx.lineTo(bx + r, by + bh);
      ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - r);
      ctx.lineTo(bx, by + r);
      ctx.quadraticCurveTo(bx, by, bx + r, by);
      ctx.closePath();
      ctx.fill();

      // 淡墨柔晕细描边
      ctx.save();
      ctx.globalAlpha = 0.52;
      ctx.strokeStyle = accentColor || '#2b6b5c';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();

      // 左侧柔和朱印水墨竖条
      const sealG = ctx.createLinearGradient(0, by + 10, 0, by + bh - 10);
      sealG.addColorStop(0, 'rgba(158, 46, 29, 0.25)');
      sealG.addColorStop(0.25, accentColor || '#2b6b5c');
      sealG.addColorStop(0.75, accentColor || '#2b6b5c');
      sealG.addColorStop(1, 'rgba(158, 46, 29, 0.25)');
      ctx.fillStyle = sealG;
      ctx.fillRect(bx + 10, by + 10, 4.5, bh - 20);

      ctx.fillStyle = '#1b1a18';
      ctx.font = `italic 700 24px ${INK_CALLIGRAPHY_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(title || ''), 132, by + 21);

      ctx.fillStyle = '#5a564f';
      ctx.font = `italic 600 14px ${INK_CALLIGRAPHY_FONT}`;
      ctx.fillText(String(sub || ''), 132, by + 42);

      const tex = new THREE.CanvasTexture(c);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
      const spr = new THREE.Sprite(mat);
      spr.scale.set(2.85, 0.84, 1);
      return spr;
    }

    function buildOpenWorld() {
      biomeGroups3d.length = 0;
      explorePoiMeshes3d.length = 0;
      ascendBrazierOrbs.length = 0;
      townWarpRingMesh = null;
      townSafeRingMesh = null;
      ascendBaguaMesh = null;
      ascendBaguaMat = null;
      pillarCompassDisc3d = null;
      shrineRibbons3d.length = 0;
      sharedBoltSegGeo = markSharedGeo(new THREE.BoxGeometry(1, 1, 1));

      // 4.1 360° 宣纸天穹（半径 360，随主角位置中心对齐，适配 340x340 开放大世界永不穿帮）
      skyMat = new THREE.ShaderMaterial({
        vertexShader: WORLD_SKY_VERT,
        fragmentShader: WORLD_SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uDanger: { value: 0 },
          uStealth: { value: 0 },
          uStorm: { value: 0 },
          uFlash: { value: 0 },
          uFlashColor: { value: _flashColor },
          uFogColor: { value: _fogCol },
          uResolution: { value: _screenRes },
        },
      });
      skyDome = new THREE.Mesh(new THREE.SphereGeometry(360, 28, 16), skyMat);
      skyDome.renderOrder = 0;
      scene.add(skyDome);

      // 4.2 340x340 起伏宣纸水墨大地（96x96 分段，顶点与 terrainHeight 完全同步）
      const groundGeo = new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE, 96, 96);
      groundGeo.rotateX(-Math.PI * 0.5);
      const gPos = groundGeo.attributes.position;
      for (let i = 0; i < gPos.count; i++) {
        const vx = gPos.getX(i);
        const vz = gPos.getZ(i);
        gPos.setY(i, terrainHeight(vx, vz));
      }
      groundGeo.computeVertexNormals();

      groundMat = new THREE.ShaderMaterial({
        vertexShader: WORLD_GROUND_VERT,
        fragmentShader: WORLD_GROUND_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uDanger: { value: 0 },
          uStealth: { value: 0 },
          uStorm: { value: 0 },
          uFogColor: { value: _fogCol },
          uHeroPos: { value: heroPos },
          uResolution: { value: _screenRes },
        },
      });
      const groundMesh = new THREE.Mesh(groundGeo, groundMat);
      scene.add(groundMesh);

      // 4.3 三层同心宋画泼墨远山群峰环（远山两层淡墨、近峰松烟浓墨山脊，山脚断开让雾穿）
      const mtnRings = [
        {
          count: 20, rMin: 194, rVar: 12, w: 112, h: 38.0, yBase: 9.8, yVar: 2.6,
          renderOrder: 1, alpha: 0.46,
          palette: ['#7f8c8a', '#889491', '#778583', '#828f8c'],
        },
        {
          count: 18, rMin: 172, rVar: 10, w: 96, h: 31.0, yBase: 7.0, yVar: 2.2,
          renderOrder: 2, alpha: 0.72,
          palette: ['#39494a', '#425252', '#324143', '#3d4d4d'],
        },
        {
          count: 16, rMin: 154, rVar: 8, w: 80, h: 25.0, yBase: 4.5, yVar: 1.6,
          renderOrder: 3, alpha: 0.90,
          palette: ['#182224', '#1f2b2d', '#141d20', '#1c2729'],
        },
      ];
      for (let ri = 0; ri < mtnRings.length; ri++) {
        const rg = mtnRings[ri];
        const mGeo = markSharedGeo(new THREE.PlaneGeometry(rg.w, rg.h, 1, 1));
        for (let i = 0; i < rg.count; i++) {
          const ang = (Math.PI * 2 * i) / rg.count + ri * 0.19 + (i % 2) * 0.06;
          const rad = rg.rMin + (i % 3) * (rg.rVar * 0.5);
          const mat = new THREE.ShaderMaterial({
            vertexShader: HORIZON_MTN_VERT,
            fragmentShader: HORIZON_MTN_FRAG,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            uniforms: {
              uTime: { value: 0 },
              uSeed: { value: 1.4 + ri * 7.3 + i * 2.17 },
              uDanger: { value: 0 },
              uStealth: { value: 0 },
              uStorm: { value: 0 },
              uRingAlpha: { value: rg.alpha },
              uCrestColor: { value: new THREE.Color(rg.palette[i % rg.palette.length]) },
              uMistColor: { value: _fogCol },
            },
          });
          horizonMats.push(mat);
          const mMesh = new THREE.Mesh(mGeo, mat);
          mMesh.renderOrder = rg.renderOrder;
          mMesh.position.set(Math.cos(ang) * rad, rg.yBase + (i % 3) * (rg.yVar * 0.5), Math.sin(ang) * rad);
          mMesh.lookAt(0, mMesh.position.y, 0);
          scene.add(mMesh);
        }
      }

      // 4.4 外围山脚飘动体积云海带 (16 道环绕 WORLD_RADIUS=148 + 8 道低谷云雾)
      const mistGeo = markSharedGeo(new THREE.PlaneGeometry(78, 18.0));
      for (let i = 0; i < 16; i++) {
        const ang = (Math.PI * 2 * i) / 16 + 0.14;
        const rad = 142 + (i % 3) * 6.5;
        const mMat = new THREE.ShaderMaterial({
          vertexShader: getShader('SKY_VERT', FALLBACK_SIMPLE_VERT),
          fragmentShader: WORLD_MIST_FRAG,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: {
            uTime: { value: 0 },
            uSeed: { value: i * 1.93 },
            uColor: { value: _fogCol },
            uAlpha: { value: i % 2 === 0 ? 0.54 : 0.44 },
          },
        });
        mistMats.push(mMat);
        const mist = new THREE.Mesh(mistGeo, mMat);
        mist.renderOrder = 4;
        mist.position.set(Math.cos(ang) * rad, 3.6 + (i % 3) * 0.9, Math.sin(ang) * rad);
        mist.lookAt(0, mist.position.y, 0);
        scene.add(mist);
      }

      const valleyMistGeo = markSharedGeo(new THREE.PlaneGeometry(34, 16));
      const valleySpots = [
        [-62, -16], [-72, 34], [52, -38], [66, 16], [-22, 72], [38, 66], [76, -64], [-74, -62],
      ];
      for (let i = 0; i < valleySpots.length; i++) {
        const vx = valleySpots[i][0], vz = valleySpots[i][1];
        const mMat = new THREE.ShaderMaterial({
          vertexShader: getShader('SKY_VERT', FALLBACK_SIMPLE_VERT),
          fragmentShader: WORLD_MIST_FRAG,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: {
            uTime: { value: 0 },
            uSeed: { value: 9.4 + i * 2.11 },
            uColor: { value: _fogCol },
            uAlpha: { value: 0.10 },
          },
        });
        mistMats.push(mMat);
        const vMist = new THREE.Mesh(valleyMistGeo, mMat);
        vMist.renderOrder = 4;
        vMist.position.set(vx, terrainHeight(vx, vz) + 0.65, vz);
        vMist.rotation.x = -Math.PI * 0.36;
        vMist.rotation.z = i * 0.52;
        scene.add(vMist);
      }

      // 4.4B 飘逸中景仙气云纱带（7 道柔墨轻雾掠过青云仙镇外缘与各大秘境）
      driftingVeils3d.length = 0;
      const midVeilGeo = markSharedGeo(new THREE.PlaneGeometry(26, 7.2));
      const veilSpecs = [
        { x: -18.0, z: -18.5, yOff: 2.35, rotY: 0.24, tiltX: -0.22, alpha: 0.09, driftAmp: 3.2, speed: 0.22, phase: 0.4 },
        { x: 20.0,  z: -16.2, yOff: 2.45, rotY: -0.32, tiltX: -0.18, alpha: 0.08, driftAmp: 2.8, speed: 0.19, phase: 1.9 },
        { x: 0.5,   z: -76.0, yOff: 2.65, rotY: 0.12, tiltX: -0.15, alpha: 0.12, driftAmp: 3.8, speed: 0.24, phase: 3.1 },
        { x: -70.0, z: 10.0,  yOff: 1.95, rotY: 0.48, tiltX: -0.25, alpha: 0.12, driftAmp: 3.0, speed: 0.21, phase: 4.5 },
        { x: 66.0,  z: -12.0, yOff: 2.45, rotY: -0.40, tiltX: -0.20, alpha: 0.10, driftAmp: 3.4, speed: 0.18, phase: 5.4 },
        { x: 14.0,  z: 76.0,  yOff: 2.25, rotY: 0.18, tiltX: -0.24, alpha: 0.10, driftAmp: 3.1, speed: 0.20, phase: 2.7 },
        { x: -68.0, z: 74.0,  yOff: 2.35, rotY: -0.22, tiltX: -0.20, alpha: 0.11, driftAmp: 3.2, speed: 0.21, phase: 1.2 },
      ];
      for (let i = 0; i < veilSpecs.length; i++) {
        const vs = veilSpecs[i];
        const mMat = new THREE.ShaderMaterial({
          vertexShader: getShader('SKY_VERT', FALLBACK_SIMPLE_VERT),
          fragmentShader: WORLD_MIST_FRAG,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: {
            uTime: { value: 0 },
            uSeed: { value: 17.5 + i * 3.17 },
            uColor: { value: _fogCol },
            uAlpha: { value: vs.alpha },
          },
        });
        mistMats.push(mMat);
        const veil = new THREE.Mesh(midVeilGeo, mMat);
        veil.renderOrder = 5;
        const baseY = terrainHeight(vs.x, vs.z) + vs.yOff;
        veil.position.set(vs.x, baseY, vs.z);
        veil.rotation.set(vs.tiltX, vs.rotY, 0);
        scene.add(veil);
        driftingVeils3d.push({
          mesh: veil,
          baseX: vs.x,
          baseY,
          baseZ: vs.z,
          driftAmp: vs.driftAmp,
          speed: vs.speed,
          phase: vs.phase,
        });
      }

      // 4.4C 远山烟云：8 道预烘焙 256x256 水彩云雾低空平流带（零着色器开销、0.6~1.4 u/s 轻缓横移）
      watercolorMistPlanes3d.length = 0;
      const wcMistTex = getWatercolorMistTex();
      if (wcMistTex) {
        const wcMistGeo = markSharedGeo(new THREE.PlaneGeometry(46, 20));
        const wcMistSpecs = [
          { x:  72, z: -20, yOff: 3.2, opacity: 0.09, speed:  0.85, span: 52, phase: 0.12, rotY:  0.14 }, // 幽篁竹海
          { x:   4, z: -90, yOff: 3.4, opacity: 0.11, speed: -0.95, span: 56, phase: 0.37, rotY: -0.08 }, // 古剑冢
          { x: -78, z:  16, yOff: 2.8, opacity: 0.10, speed:  0.72, span: 50, phase: 0.61, rotY:  0.22 }, // 墨溪寒潭
          { x:  20, z:  88, yOff: 3.0, opacity: 0.09, speed: -0.68, span: 52, phase: 0.84, rotY: -0.15 }, // 太虚石阵
          { x:  92, z: -80, yOff: 3.5, opacity: 0.10, speed:  1.15, span: 58, phase: 0.24, rotY: -0.24 }, // 落霞赤谷
          { x: -90, z: -78, yOff: 3.6, opacity: 0.12, speed:  1.32, span: 60, phase: 0.51, rotY:  0.18 }, // 玄霜雪峰
          { x: -76, z:  84, yOff: 3.0, opacity: 0.10, speed: -0.82, span: 52, phase: 0.73, rotY: -0.12 }, // 青莲秘境
          { x:   0, z: -134, yOff: 4.5, opacity: 0.22, speed:  1.05, span: 76, phase: 0.92, rotY:  0.04 }, // 远山山麓云带
        ];
        for (let i = 0; i < wcMistSpecs.length; i++) {
          const ms = wcMistSpecs[i];
          const wcMat = new THREE.MeshBasicMaterial({
            map: wcMistTex,
            transparent: true,
            opacity: ms.opacity,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          const wcMesh = new THREE.Mesh(wcMistGeo, wcMat);
          const baseY = terrainHeight(ms.x, ms.z) + ms.yOff;
          wcMesh.position.set(ms.x, baseY, ms.z);
          wcMesh.rotation.set(-Math.PI * 0.42, ms.rotY, 0);
          wcMesh.renderOrder = 5;
          scene.add(wcMesh);
          watercolorMistPlanes3d.push({
            mesh: wcMesh,
            mat: wcMat,
            baseX: ms.x,
            baseY,
            baseZ: ms.z,
            speed: ms.speed,
            span: ms.span,
            phase: ms.phase,
            baseOpacity: ms.opacity,
          });
        }
      }

      // 4.5 八大开放世界地标（青云仙镇 + 七大野外秘境）+ 七座秘境入口地界石碑 + 奇遇探索点 + 宋画古松与界碑
      buildLandmarkSanctum();
      buildLandmarkTomb();
      buildLandmarkBamboo();
      buildLandmarkStream();
      buildLandmarkPillars();
      buildLandmarkCrimson();
      buildLandmarkFrost();
      buildLandmarkLotus();
      buildRegionBoundarySteles3D();
      buildExplorePois3D();
      buildScenicPines();
      buildIsometricFieldProps();
      buildGroundedSplashDecals3D();

      // 4.6 随行飘落水墨落瓣 (36 片，围绕主角视野循环飘荡)
      for (let i = 0; i < 36; i++) {
        const pMat = new THREE.MeshBasicMaterial({
          color: _petalPeaceCols[i % _petalPeaceCols.length].clone(),
          transparent: true,
          opacity: 0.62,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(sharedPetalGeo, pMat);
        const ox = (Math.random() - 0.5) * 28;
        const oz = (Math.random() - 0.5) * 28;
        const py = 1.5 + Math.random() * 8.5;
        mesh.position.set(ox, py, oz);
        const baseScale = 0.72 + Math.random() * 0.7;
        mesh.scale.setScalar(baseScale);
        scene.add(mesh);
        petalMotes.push({
          mesh,
          mat: pMat,
          baseScale,
          colorIdx: i % _petalPeaceCols.length,
          vx: 0.55 + Math.random() * 0.55,
          vy: -(0.38 + Math.random() * 0.42),
          vz: (Math.random() - 0.5) * 0.45,
          phase: Math.random() * Math.PI * 2,
          spinX: 0.9 + Math.random() * 1.3,
          spinY: 0.7 + Math.random() * 1.1,
          spinZ: 0.8 + Math.random() * 1.2,
        });
      }

      // 4.6B 远空墨鸿 (4 只极轻量水墨飞鸟剪影，共享 2 三角形翼片，< 0.02ms GPU 开销)
      distantBirds3d.length = 0;
      const birdWingGeoL = new THREE.BufferGeometry();
      birdWingGeoL.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
        0.00, 0.00,  0.14,
        0.00, 0.00, -0.14,
       -0.68, 0.06, -0.22,
       -0.68, 0.06, -0.22,
       -0.36, 0.03,  0.04,
        0.00, 0.00,  0.14,
      ]), 3));
      markSharedGeo(birdWingGeoL);
      const birdWingGeoR = new THREE.BufferGeometry();
      birdWingGeoR.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
        0.00, 0.00,  0.14,
        0.36, 0.03,  0.04,
        0.68, 0.06, -0.22,
        0.68, 0.06, -0.22,
        0.00, 0.00, -0.14,
        0.00, 0.00,  0.14,
      ]), 3));
      markSharedGeo(birdWingGeoR);
      const birdMat3d = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#1c2321'),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const birdSpecs3d = [
        { ox: -10.5, zOff: 3.4, yOff: 7.4, speed: 1.85, sc: 1.05, phase: 0.2, flapSpd: 4.3 },
        { ox: -12.8, zOff: 4.1, yOff: 7.9, speed: 1.85, sc: 0.86, phase: 1.3, flapSpd: 4.6 },
        { ox: -14.6, zOff: 2.9, yOff: 7.1, speed: 1.85, sc: 0.78, phase: 2.5, flapSpd: 4.9 },
        { ox:   9.2, zOff: 4.4, yOff: 8.1, speed: 1.42, sc: 0.82, phase: 3.8, flapSpd: 4.0 },
      ];
      for (let i = 0; i < birdSpecs3d.length; i++) {
        const bs = birdSpecs3d[i];
        const bg = new THREE.Group();
        const wL = new THREE.Mesh(birdWingGeoL, birdMat3d);
        const wR = new THREE.Mesh(birdWingGeoR, birdMat3d);
        bg.add(wL);
        bg.add(wR);
        bg.scale.setScalar(bs.sc);
        bg.rotation.y = Math.PI * 0.5; // 翼展对齐前进方向 (+X 滑翔)
        bg.renderOrder = 8;
        scene.add(bg);
        distantBirds3d.push({
          group: bg,
          wingL: wL,
          wingR: wR,
          mat: birdMat3d,
          ox: bs.ox,
          zOff: bs.zOff,
          yOff: bs.yOff,
          speed: bs.speed,
          phase: bs.phase,
          flapSpd: bs.flapSpd,
        });
      }

      // 4.7 主角挂载根节点与脚底手绘破墨灵环
      heroRoot = new THREE.Group();
      heroPos.set(0, terrainHeight(0, 0), 0);
      heroRoot.position.copy(heroPos);
      scene.add(heroRoot);

      // 主角世界空间弯曲流线型水墨清风拖尾（14点环形历史缓冲，原位更新零每帧分配）
      {
        const nPts = FLIGHT_RIBBON_PTS;
        const posArr = new Float32Array(nPts * 2 * 3);
        const uvArr = new Float32Array(nPts * 2 * 2);
        const alphaArr = new Float32Array(nPts * 2);
        const idxArr = new Uint16Array((nPts - 1) * 6);
        for (let i = 0; i < nPts; i++) {
          const t = i / (nPts - 1);
          uvArr[i * 4] = t;
          uvArr[i * 4 + 1] = 0;
          uvArr[i * 4 + 2] = t;
          uvArr[i * 4 + 3] = 1;
          alphaArr[i * 2] = 0;
          alphaArr[i * 2 + 1] = 0;
          if (i < nPts - 1) {
            const b = i * 2;
            const o = i * 6;
            idxArr[o] = b;
            idxArr[o + 1] = b + 1;
            idxArr[o + 2] = b + 2;
            idxArr[o + 3] = b + 1;
            idxArr[o + 4] = b + 3;
            idxArr[o + 5] = b + 2;
          }
        }
        heroFlightRibbonGeo = new THREE.BufferGeometry();
        heroFlightRibbonGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
        heroFlightRibbonGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
        heroFlightRibbonGeo.setAttribute('aAlpha', new THREE.BufferAttribute(alphaArr, 1));
        heroFlightRibbonGeo.setIndex(new THREE.BufferAttribute(idxArr, 1));

        heroFlightRibbonMat = new THREE.ShaderMaterial({
          vertexShader: FLIGHT_STREAMLINE_VERT,
          fragmentShader: FLIGHT_STREAMLINE_FRAG,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: {
            uTime: _sharedDemonTimeUniform,
            uColorCore: { value: new THREE.Color('#ecf4ef') },
            uColorEdge: { value: new THREE.Color(cfgPalette.vfx || '#2b6b5c') },
            uOpacity: { value: 0.56 },
          },
        });
        heroFlightRibbon3d = new THREE.Mesh(heroFlightRibbonGeo, heroFlightRibbonMat);
        heroFlightRibbon3d.frustumCulled = false;
        heroFlightRibbon3d.renderOrder = 5;
        heroFlightRibbon3d.visible = false;
        scene.add(heroFlightRibbon3d);
        _flightRibbonInit = false;
        _flightRibbonAcc = 0;
        _flightRibbonVis = 0;
      }

      const heroRingMat = new THREE.ShaderMaterial({
        vertexShader: getShader('SKY_VERT', FALLBACK_SIMPLE_VERT),
        fragmentShader: INK_RING_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uColor: { value: new THREE.Color(cfgPalette.vfx || '#2b6b5c') },
          uOpacity: { value: 0.42 },
          uSeed: { value: 1.7 },
        },
      });
      heroShadowRing = new THREE.Mesh(sharedRingGeo, heroRingMat);
      heroShadowRing.rotation.x = -Math.PI * 0.5;
      heroShadowRing.position.set(0, 0.06, 0);
      heroShadowRing.scale.setScalar(1.08);
      heroRoot.add(heroShadowRing);

      // 主角脚底宣纸水墨晕染足影 + 宣白碧玉仙环（与妖物熏朱砂妖环瞬间区隔敌我）
      const heroInkBlotGeo = (ensureMobSharedGeos() && mobSharedGeos.shadow) || markSharedGeo(new THREE.CircleGeometry(0.95, 16));
      const heroInkBlot = new THREE.Mesh(heroInkBlotGeo, getInkShadowBlotMat());
      heroInkBlot.position.set(0, 0.04, 0);
      heroInkBlot.scale.setScalar(1.02);
      heroInkBlot.renderOrder = 2;
      heroRoot.add(heroInkBlot);

      const heroAuraGeo = (mobSharedGeos && mobSharedGeos.auraRing) || markSharedGeo(new THREE.CircleGeometry(1.42, 20));
      heroImmortalAuraMesh = new THREE.Mesh(heroAuraGeo, getHeroImmortalAuraMat());
      heroImmortalAuraMesh.position.set(0, 0.055, 0);
      heroImmortalAuraMesh.scale.setScalar(1.12);
      heroImmortalAuraMesh.renderOrder = 3;
      heroRoot.add(heroImmortalAuraMesh);

      // sw51 四大修仙篇章主角灵环与背后剑轮光相（常驻池化于 heroRoot，rebuildHeroModel 零重建）
      buildHeroRealmHalo3D();

      // 掐诀施法专属扩散水墨灵阵（Q/E 施法时在主角脚底展开旋转，平时隐藏）
      heroCastCircleMat = new THREE.ShaderMaterial({
        vertexShader: getShader('SKY_VERT', FALLBACK_SIMPLE_VERT),
        fragmentShader: SANCTUM_CALLIGRAPHY_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color(cfgPalette.vfx || '#2b6b5c') },
          uAccent: { value: new THREE.Color(inkHex('#c89c42')) },
          uPulse: { value: 0.9 },
        },
      });
      heroCastCircleMesh = new THREE.Mesh(markSharedGeo(new THREE.PlaneGeometry(5.6, 5.6)), heroCastCircleMat);
      heroCastCircleMesh.rotation.x = -Math.PI * 0.5;
      heroCastCircleMesh.position.set(0, 0.09, 0);
      heroCastCircleMesh.visible = false;
      heroRoot.add(heroCastCircleMesh);

      // 主角头顶细墨画卷气血条（1.63 x 0.145，细墨 hairline 框 + 宣纸槽）
      heroHpBarGroup = new THREE.Group();
      heroHpBarGroup.position.set(0, 2.95, 0);
      const hFrame = new THREE.Mesh(markSharedGeo(new THREE.PlaneGeometry(1.63, 0.145)), getSharedBasicMat('#181715', true, 0.80));
      hFrame.renderOrder = 25;
      heroHpBarGroup.add(hFrame);
      const hBg = new THREE.Mesh(markSharedGeo(new THREE.PlaneGeometry(1.59, 0.105)), getSharedBasicMat('#ebe4d5', true, 0.90));
      hBg.position.z = 0.008;
      hBg.renderOrder = 26;
      heroHpBarGroup.add(hBg);
      heroHpFillMat = new THREE.MeshBasicMaterial({ color: '#3a4f49', side: THREE.DoubleSide, transparent: true, opacity: 0.98 });
      heroHpFillMesh = new THREE.Mesh(markSharedGeo(new THREE.PlaneGeometry(1.58, 0.09)), heroHpFillMat);
      heroHpFillMesh.position.z = 0.016;
      heroHpFillMesh.renderOrder = 27;
      heroHpBarGroup.add(heroHpFillMesh);
      heroShieldFillMesh = new THREE.Mesh(
        markSharedGeo(new THREE.PlaneGeometry(1.58, 0.045)),
        getSharedBasicMat('#c8a85c', true, 0.96)
      );
      heroShieldFillMesh.position.set(0, -0.072, 0.020);
      heroShieldFillMesh.renderOrder = 28;
      heroShieldFillMesh.visible = false;
      heroHpBarGroup.add(heroShieldFillMesh);
      heroRoot.add(heroHpBarGroup);

      // 主角 3D 金玉六棱护盾结界（仅 heroShield > 0 时显示，零每帧分配）
      heroShieldMesh = new THREE.Group();
      heroShieldMesh.position.set(0, 1.22, 0);
      heroShieldMat = new THREE.MeshBasicMaterial({
        color: '#dfc066',
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const heroShieldDome = new THREE.Mesh(markSharedGeo(new THREE.IcosahedronGeometry(1.36, 1)), heroShieldMat);
      heroShieldDome.renderOrder = 18;
      heroShieldMesh.add(heroShieldDome);
      const heroShieldHexRing = new THREE.Mesh(
        markSharedGeo(new THREE.TorusGeometry(1.38, 0.042, 6, 6)),
        getSharedBasicMat('#efd37a', true, 0.78)
      );
      heroShieldHexRing.rotation.x = Math.PI * 0.5;
      heroShieldHexRing.renderOrder = 19;
      heroShieldMesh.add(heroShieldHexRing);
      const heroShieldJadeRing = new THREE.Mesh(
        markSharedGeo(new THREE.TorusGeometry(1.24, 0.024, 6, 6)),
        getSharedBasicMat('#5ec2a0', true, 0.56)
      );
      heroShieldJadeRing.rotation.x = Math.PI * 0.5;
      heroShieldJadeRing.position.y = 0.42;
      heroShieldJadeRing.renderOrder = 19;
      heroShieldMesh.add(heroShieldJadeRing);
      heroShieldMesh.visible = false;
      heroRoot.add(heroShieldMesh);

      // 4.8 可复用轻量 3D 集合剑幡信标（rallyState.active 时显现于目标秘境）
      rallyBeacon3d = new THREE.Group();
      rallyBeacon3d.visible = false;
      const poleMesh = new THREE.Mesh(
        markSharedGeo(new THREE.CylinderGeometry(0.06, 0.085, 4.9, 8)),
        getSharedBasicMat('#1e2e2a', false, 0.96)
      );
      poleMesh.position.y = 2.45;
      rallyBeacon3d.add(poleMesh);
      const finialMesh = new THREE.Mesh(
        markSharedGeo(new THREE.OctahedronGeometry(0.18, 0)),
        getSharedBasicMat('#e6c56e', false, 0.98)
      );
      finialMesh.position.y = 4.98;
      rallyBeacon3d.add(finialMesh);

      rallyPennantPivot = new THREE.Group();
      rallyPennantPivot.position.set(0, 4.18, 0);
      const pennantTrim = new THREE.Mesh(
        markSharedGeo(new THREE.PlaneGeometry(1.94, 0.98)),
        getSharedBasicMat('#d8b14e', true, 0.95)
      );
      pennantTrim.position.set(0.98, 0, -0.01);
      rallyPennantPivot.add(pennantTrim);
      const pennantSilk = new THREE.Mesh(
        markSharedGeo(new THREE.PlaneGeometry(1.80, 0.84)),
        getSharedBasicMat('#255d4f', true, 0.94)
      );
      pennantSilk.position.set(0.98, 0, 0.01);
      rallyPennantPivot.add(pennantSilk);
      rallyBeacon3d.add(rallyPennantPivot);

      rallyBeaconRing = new THREE.Mesh(
        markSharedGeo(new THREE.RingGeometry(1.35, 1.82, 28)),
        getSharedBasicMat('#e2be5a', true, 0.72)
      );
      rallyBeaconRing.rotation.x = -Math.PI * 0.5;
      rallyBeaconRing.position.y = 0.09;
      rallyBeaconRing.renderOrder = 14;
      rallyBeacon3d.add(rallyBeaconRing);

      const rallyInnerRing = new THREE.Mesh(
        markSharedGeo(new THREE.RingGeometry(0.72, 0.98, 24)),
        getSharedBasicMat('#3ca386', true, 0.62)
      );
      rallyInnerRing.rotation.x = -Math.PI * 0.5;
      rallyInnerRing.position.y = 0.08;
      rallyInnerRing.renderOrder = 14;
      rallyBeacon3d.add(rallyInnerRing);

      rallyBeaconBeamMat = new THREE.MeshBasicMaterial({
        color: '#5ec2a0',
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const rallyBeam = new THREE.Mesh(
        markSharedGeo(new THREE.CylinderGeometry(0.62, 1.12, 14.5, 14, 1, true)),
        rallyBeaconBeamMat
      );
      rallyBeam.position.y = 7.25;
      rallyBeam.renderOrder = 13;
      rallyBeacon3d.add(rallyBeam);
      scene.add(rallyBeacon3d);

      // 4.9 可复用轻量 3D 阵法地面虚影（刷怪时实时跟随小队质心，60fps 零每帧分配）
      buildSquadFormation3D();

      rebuildHeroModel();
      rebuildPartySwords();
    }

    function buildSquadFormationTexture() {
      if (typeof document === 'undefined' || !document.createElement) return null;
      const cvs = document.createElement('canvas');
      cvs.width = 256;
      cvs.height = 256;
      const c2 = cvs.getContext && cvs.getContext('2d');
      if (!c2) return null;
      const half = 128;
      // 淡墨宣晕环形雾底
      const rg = c2.createRadialGradient(half, half, 18, half, half, 124);
      rg.addColorStop(0.0, 'rgba(28, 34, 38, 0.00)');
      rg.addColorStop(0.36, 'rgba(42, 56, 66, 0.14)');
      rg.addColorStop(0.68, 'rgba(32, 42, 48, 0.26)');
      rg.addColorStop(0.88, 'rgba(32, 42, 48, 0.12)');
      rg.addColorStop(1.0, 'rgba(28, 34, 38, 0.00)');
      c2.fillStyle = rg;
      c2.fillRect(0, 0, 256, 256);

      // 淡墨细线双圆与八卦爻纹
      c2.save();
      c2.translate(half, half);
      c2.strokeStyle = 'rgba(246, 241, 230, 0.42)';
      c2.lineWidth = 1.6;
      c2.beginPath();
      c2.arc(0, 0, 108, 0, Math.PI * 2);
      c2.stroke();
      c2.strokeStyle = 'rgba(246, 241, 230, 0.28)';
      c2.lineWidth = 1.2;
      c2.beginPath();
      c2.arc(0, 0, 74, 0, Math.PI * 2);
      c2.stroke();

      // 八方卦爻短刻与微弱朱砂/松烟印点
      for (let k = 0; k < 8; k++) {
        c2.save();
        c2.rotate((k * Math.PI) / 4);
        c2.strokeStyle = 'rgba(246, 241, 230, 0.46)';
        c2.lineWidth = 2.0;
        c2.lineCap = 'round';
        // 三爻简刻
        c2.beginPath();
        c2.moveTo(-10, -88);
        c2.lineTo(10, -88);
        c2.moveTo(-10, -94);
        if (k % 2 === 0) {
          c2.lineTo(-2, -94);
          c2.moveTo(2, -94);
          c2.lineTo(10, -94);
        } else {
          c2.lineTo(10, -94);
        }
        c2.moveTo(-8, -100);
        c2.lineTo(8, -100);
        c2.stroke();

        // 四正方位克制朱砂/玉点
        c2.fillStyle = (k % 2 === 0) ? 'rgba(168, 50, 31, 0.58)' : 'rgba(62, 134, 118, 0.52)';
        c2.beginPath();
        c2.arc(0, -114, 2.6, 0, Math.PI * 2);
        c2.fill();
        c2.restore();
      }
      c2.restore();

      const tex = new THREE.CanvasTexture(cvs);
      tex.needsUpdate = true;
      return tex;
    }

    function buildSquadFormation3D() {
      if (!scene || squadFormationGroup) return;
      squadFormationGroup = new THREE.Group();
      squadFormationGroup.visible = false;
      squadFormationGroup.renderOrder = 4;

      const initCol = (cfgActiveFormation && cfgActiveFormation.aura_color) || '#3d5266';
      squadFormLastColor = initCol;

      // 1. 外圈细水墨环 RingGeometry(5.6, 5.85, 48)
      squadFormOuterMat = new THREE.MeshBasicMaterial({
        color: initCol,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      squadFormOuterRing = new THREE.Mesh(
        markSharedGeo(new THREE.RingGeometry(5.6, 5.85, 48)),
        squadFormOuterMat
      );
      squadFormOuterRing.rotation.x = -Math.PI * 0.5;
      squadFormOuterRing.position.y = 0.01;
      squadFormOuterRing.renderOrder = 5;
      squadFormationGroup.add(squadFormOuterRing);

      // 2. 内圈八角八卦环 RingGeometry(3.4, 3.58, 8)
      squadFormInnerMat = new THREE.MeshBasicMaterial({
        color: initCol,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      squadFormInnerBagua = new THREE.Mesh(
        markSharedGeo(new THREE.RingGeometry(3.4, 3.58, 8)),
        squadFormInnerMat
      );
      squadFormInnerBagua.rotation.x = -Math.PI * 0.5;
      squadFormInnerBagua.position.y = 0.015;
      squadFormInnerBagua.renderOrder = 5;
      squadFormationGroup.add(squadFormInnerBagua);

      // 3. 八道放射水墨剑针刻度线（共享几何与材质，零每帧分配）
      squadFormTickMat = new THREE.MeshBasicMaterial({
        color: initCol,
        transparent: true,
        opacity: 0.20,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const tickGeo = markSharedGeo(new THREE.PlaneGeometry(0.11, 1.85));
      squadFormTicksGroup = new THREE.Group();
      squadFormTicksGroup.position.y = 0.012;
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4;
        const tick = new THREE.Mesh(tickGeo, squadFormTickMat);
        tick.rotation.x = -Math.PI * 0.5;
        tick.rotation.z = -ang;
        tick.position.set(Math.sin(ang) * 4.58, 0, Math.cos(ang) * 4.58);
        tick.renderOrder = 5;
        squadFormTicksGroup.add(tick);
      }
      squadFormationGroup.add(squadFormTicksGroup);

      // 4. 一次性程序化 CanvasTexture 淡墨阵纹盘
      const discTex = buildSquadFormationTexture();
      squadFormDiscMat = new THREE.MeshBasicMaterial({
        map: discTex || null,
        color: initCol,
        transparent: true,
        depthWrite: false,
        opacity: 0.24,
        side: THREE.DoubleSide,
      });
      squadFormRuneDisc = new THREE.Mesh(
        markSharedGeo(new THREE.PlaneGeometry(11.8, 11.8)),
        squadFormDiscMat
      );
      squadFormRuneDisc.rotation.x = -Math.PI * 0.5;
      squadFormRuneDisc.position.y = 0.002;
      squadFormRuneDisc.renderOrder = 4;
      squadFormationGroup.add(squadFormRuneDisc);

      scene.add(squadFormationGroup);
    }

    function updateSquadFormationAura(dt) {
      const isActive = Boolean(
        cfgActiveFormation
        && cfgActiveFormation.activated
        && coopPeers.length > 0
        && !isPeacefulTownMode()
      );
      squadFormationState.active = isActive;
      if (!isActive) {
        squadFormationState.initialized = false;
        if (squadFormationGroup) squadFormationGroup.visible = false;
        return;
      }

      // 主角 + 所有活跃队友平滑质心
      let sumX = heroPos.x;
      let sumZ = heroPos.z;
      let cnt = 1;
      for (let i = 0; i < coopPeers.length; i++) {
        const p = coopPeers[i];
        if (!p) continue;
        sumX += p.x;
        sumZ += p.z;
        cnt += 1;
      }
      const targetCx = sumX / cnt;
      const targetCz = sumZ / cnt;
      if (!squadFormationState.initialized) {
        squadFormationState.cx = targetCx;
        squadFormationState.cz = targetCz;
        squadFormationState.initialized = true;
      } else {
        const k = 1 - Math.exp(-5.0 * dt);
        squadFormationState.cx += (targetCx - squadFormationState.cx) * k;
        squadFormationState.cz += (targetCz - squadFormationState.cz) * k;
      }

      squadFormationState.outerAngle += 0.18 * dt;
      squadFormationState.innerAngle -= 0.26 * dt;
      // 若隐若现呼吸透明度 0.18 .. 0.28
      const breathe = 0.23 + Math.sin(clockTime * 1.65) * 0.05;
      squadFormationState.opacity = breathe;
      const tintColor = (cfgActiveFormation && cfgActiveFormation.aura_color) ? cfgActiveFormation.aura_color : '#3d5266';
      squadFormationState.color = tintColor;

      if (!mode2D && squadFormationGroup) {
        squadFormationGroup.visible = true;
        const gy = terrainHeight(squadFormationState.cx, squadFormationState.cz) + 0.08;
        squadFormationGroup.position.set(squadFormationState.cx, gy, squadFormationState.cz);
        if (squadFormOuterRing) squadFormOuterRing.rotation.z = squadFormationState.outerAngle;
        if (squadFormTicksGroup) squadFormTicksGroup.rotation.y = squadFormationState.outerAngle;
        if (squadFormInnerBagua) squadFormInnerBagua.rotation.z = squadFormationState.innerAngle;
        if (squadFormRuneDisc) squadFormRuneDisc.rotation.z = squadFormationState.outerAngle * 0.55;

        if (squadFormLastColor !== tintColor) {
          squadFormLastColor = tintColor;
          if (squadFormOuterMat) squadFormOuterMat.color.set(tintColor);
          if (squadFormInnerMat) squadFormInnerMat.color.set(tintColor);
          if (squadFormTickMat) squadFormTickMat.color.set(tintColor);
          if (squadFormDiscMat) squadFormDiscMat.color.set(tintColor);
        }
        if (squadFormOuterMat) squadFormOuterMat.opacity = breathe;
        if (squadFormInnerMat) squadFormInnerMat.opacity = breathe * 0.92;
        if (squadFormTickMat) squadFormTickMat.opacity = breathe * 0.84;
        if (squadFormDiscMat) squadFormDiscMat.opacity = breathe;
      }
    }

    /* 地标 1：青云仙镇 (0, 0) —— 试剑广场 + 四方道家飞檐亭阁（炼剑坊/丹药阁/藏宝楼/山海传送阵）+ 四向山门牌坊 */
    function buildLandmarkSanctum() {
      const baseY = terrainHeight(0, 0);
      baguaMat = new THREE.ShaderMaterial({
        vertexShader: getShader('SKY_VERT', FALLBACK_SIMPLE_VERT),
        fragmentShader: SANCTUM_CALLIGRAPHY_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color(cfgPalette.vfx || '#2e5c52') },
          uAccent: { value: new THREE.Color(inkHex('#a88746')) },
          uPulse: { value: 0 },
        },
      });
      baguaMesh = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 11.6), baguaMat);
      baguaMesh.rotation.x = -Math.PI * 0.5;
      baguaMesh.position.set(0, baseY + 0.05, 0);
      baguaMesh.renderOrder = 3;
      scene.add(baguaMesh);

      // 0. 广场中央青石阴刻「太极剑印」地雕盘（紧贴地面 y+0.03，opacity 0.42，绝无 Z-fighting）
      const plazaMedallion = new THREE.Mesh(
        markSharedGeo(new THREE.PlaneGeometry(13.2, 13.2)),
        getTownMedallionMat()
      );
      plazaMedallion.rotation.x = -Math.PI * 0.5;
      plazaMedallion.position.set(0, baseY + 0.03, 0);
      plazaMedallion.renderOrder = 2;
      scene.add(plazaMedallion);

      // 1. 广场四角古石灯笼（风化青墨石柱 + 雕刻焦炭飞檐帽 #232524 + 暖琥珀烛芯 #d8a252 柔晕）
      const plinthGeo = markSharedGeo(new THREE.CylinderGeometry(0.28, 0.42, 0.34, 6));
      const postGeo = markSharedGeo(createGnarledTrunkGeo(1.32, 0.04));
      const sillGeo = markSharedGeo(new THREE.CylinderGeometry(0.42, 0.26, 0.16, 6));
      const chamberGeo = markSharedGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.44, 6));
      const lanternRoofGeo = markSharedGeo((() => {
        const g = new THREE.ConeGeometry(0.76, 0.46, 6, 3);
        const rp = g.attributes.position;
        for (let i = 0; i < rp.count; i++) {
          const y = rp.getY(i);
          const t = (0.23 - y) / 0.46;
          const flare = 1.0 + t * t * 0.34;
          rp.setX(i, rp.getX(i) * flare);
          rp.setZ(i, rp.getZ(i) * flare);
          if (y < -0.12) rp.setY(i, y + Math.pow(t, 2.0) * 0.16);
        }
        g.computeVertexNormals();
        return g;
      })());
      const finialGeo = markSharedGeo(new THREE.OctahedronGeometry(0.09, 0));
      const coreGeo = markSharedGeo(new THREE.OctahedronGeometry(0.115, 0));
      const coreMat = new THREE.MeshBasicMaterial({ color: '#d8a252' });
      coreMat.userData = { _sharedMat: true };
      const haloPlaneGeo = markSharedGeo(new THREE.PlaneGeometry(0.86, 0.86));
      const haloMat = getLanternCandleHaloMat();

      const corners = [
        [-6.2, -6.2], [6.2, -6.2], [-6.2, 6.2], [6.2, 6.2],
        [-2.8, -15.6], [2.8, -15.6], [-2.8, 15.6], [2.8, 15.6],
        [15.6, -2.8], [15.6, 2.8], [-15.6, -2.8], [-15.6, 2.8],
      ];
      for (let i = 0; i < corners.length; i++) {
        const lx = corners[i][0];
        const lz = corners[i][1];
        const ly = terrainHeight(lx, lz);
        const lantern = new THREE.Group();
        lantern.position.set(lx, ly, lz);
        lantern.scale.setScalar(i < 4 ? 0.84 : 0.72);

        const plinth = new THREE.Mesh(plinthGeo, getSharedEnvInkMat('#5c5850', { baseAo: 0.50 }));
        plinth.position.y = 0.16;
        lantern.add(plinth);
        const post = new THREE.Mesh(postGeo, getSharedEnvInkMat('#6f6a60', { baseAo: 0.35 }));
        post.position.y = 0.28;
        lantern.add(post);
        const sill = new THREE.Mesh(sillGeo, getSharedEnvInkMat('#474540', { baseAo: 0.20 }));
        sill.position.y = 1.58;
        lantern.add(sill);
        const chamber = new THREE.Mesh(chamberGeo, getSharedBasicMat('#302c27', false, 0.62));
        chamber.position.y = 1.84;
        lantern.add(chamber);
        const roof = new THREE.Mesh(lanternRoofGeo, getSharedEnvInkMat('#212527', { doubleSide: true, baseAo: 0.15, rimWidth: 0.38 }));
        roof.position.y = 2.25;
        lantern.add(roof);
        const finial = new THREE.Mesh(finialGeo, getSharedEnvInkMat('#181c20', { baseAo: 0.10 }));
        finial.position.y = 2.52;
        lantern.add(finial);
        const core = new THREE.Mesh(coreGeo, coreMat);
        core.position.y = 1.84;
        lantern.add(core);
        const halo1 = new THREE.Mesh(haloPlaneGeo, haloMat);
        halo1.position.y = 1.84;
        halo1.renderOrder = 6;
        lantern.add(halo1);
        const halo2 = new THREE.Mesh(haloPlaneGeo, haloMat);
        halo2.position.y = 1.84;
        halo2.rotation.y = Math.PI * 0.5;
        halo2.renderOrder = 6;
        lantern.add(halo2);
        scene.add(lantern);
      }

      // 2. 四座宋式重檐歇山飞檐亭阁（须弥座台阶 + 格窗美人靠 + 预烘焙筒瓦重檐 + 鸱吻翘角 + 四角宫灯）
      const pavLowerPlinthGeo = markSharedGeo(new THREE.BoxGeometry(6.2, 0.34, 5.55));
      const pavWaistPlinthGeo = markSharedGeo(new THREE.BoxGeometry(5.78, 0.14, 5.12));
      const pavUpperPlinthGeo = markSharedGeo(new THREE.BoxGeometry(6.02, 0.24, 5.36));
      const pavStepGeo = markSharedGeo(new THREE.BoxGeometry(1.95, 0.16, 0.42));
      const pavCheekGeo = markSharedGeo(new THREE.BoxGeometry(0.22, 0.46, 1.18));
      const pavDrumBaseGeo = markSharedGeo(new THREE.CylinderGeometry(0.24, 0.29, 0.22, 8));
      const pavPillarGeo = markSharedGeo(new THREE.CylinderGeometry(0.145, 0.175, 2.72, 8));
      const pavRailHGeo = markSharedGeo(new THREE.BoxGeometry(1.42, 0.08, 0.08));
      const pavRailSideGeo = markSharedGeo(new THREE.BoxGeometry(0.08, 0.08, 3.62));
      const pavBalusterGeo = markSharedGeo(new THREE.BoxGeometry(0.06, 0.58, 0.06));
      const pavWallCoreGeo = markSharedGeo(new THREE.BoxGeometry(3.85, 2.48, 3.30));
      const pavWinFrontGeo = markSharedGeo(new THREE.PlaneGeometry(1.62, 1.85));
      const pavWinSideGeo = markSharedGeo(new THREE.PlaneGeometry(2.15, 1.85));
      const pavEaveBracketGeo = markSharedGeo(new THREE.BoxGeometry(6.48, 0.18, 5.84));
      const pavEaveUnderGeo = markSharedGeo(new THREE.BoxGeometry(5.95, 0.16, 5.32));
      const pavLowerRoofGeo = markSharedGeo(createPavilionRoofGeo(3.62, 3.28, 1.44, 1.05));
      const pavUpperNeckGeo = markSharedGeo(new THREE.BoxGeometry(2.96, 0.72, 2.52));
      const pavUpperTrimGeo = markSharedGeo(new THREE.BoxGeometry(3.26, 0.14, 2.82));
      const pavUpperRoofGeo = markSharedGeo(createPavilionRoofGeo(2.38, 2.08, 1.18, 0.78));
      const pavRidgeBeamGeo = markSharedGeo(new THREE.BoxGeometry(1.78, 0.20, 0.22));
      const pavChiwenGeo = markSharedGeo(new THREE.BoxGeometry(0.18, 0.36, 0.22));
      const pavCornerFinialGeo = markSharedGeo(new THREE.ConeGeometry(0.10, 0.34, 4));
      const pavFinialGeo = markSharedGeo(new THREE.OctahedronGeometry(0.24, 0));
      const pavWarpDaisGeo = markSharedGeo(new THREE.CylinderGeometry(1.95, 2.22, 0.22, 8));
      const pavLanternCordGeo = markSharedGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.36, 4));
      const pavLanternCapGeo = markSharedGeo(new THREE.CylinderGeometry(0.16, 0.20, 0.08, 7));
      const pavLanternBodyGeo = markSharedGeo(new THREE.SphereGeometry(0.24, 8, 6));
      const pavLanternHaloGeo = markSharedGeo(new THREE.PlaneGeometry(1.18, 1.18));

      const roofTileMatLower = getInkTileRoofMat('#e4eae7');
      const roofTileMatUpper = getInkTileRoofMat('#d2dbd8');
      const roofTileMatWall = getInkTileRoofMat('#c9d2cf');
      const latticeWinMat = getLatticeWindowMat();
      const inkWashWallMat = getInkWashWallMat();
      const darkInkStoneMat = getInkWashStoneMat('dark');
      const waistStoneMat = getInkWashStoneMat('dark');
      const midInkStoneMat = getInkWashStoneMat('mid');
      const warmStoneSlabMat = getInkWashStoneMat('light');
      const timberWalnutMat = getSharedEnvInkMat('#322620', { dryStrength: 0.32, rimWidth: 0.36, baseAo: 0.36 });
      const eaveBracketMat = getInkWashStoneMat('light');
      const ridgeBeamMat = getSharedEnvInkMat('#181d20', { dryStrength: 0.28, rimWidth: 0.38, baseAo: 0.18 });
      const ridgeCrestMat = getSharedEnvInkMat('#9a8458', { dryStrength: 0.24, rimWidth: 0.34, baseAo: 0.16 });
      const cinnabarLanternMat = getSharedBasicMat('#9e2e1d', false, 0.96);
      const lanternCapMat = getSharedEnvInkMat('#1a1d1f', { baseAo: 0.12 });
      const softShadowPlaneGeo = markSharedGeo(new THREE.PlaneGeometry(1, 1));
      softShadowPlaneGeo.rotateX(-Math.PI * 0.5);
      const softShadowMat = getSoftRectInkShadowMat();
      const addSoftGroundShadow = (parent, w, d, yOff = 0.025) => {
        const sh = new THREE.Mesh(softShadowPlaneGeo, softShadowMat);
        sh.scale.set(w, 1, d);
        sh.position.y = yOff;
        sh.renderOrder = 1;
        parent.add(sh);
      };

      const pavilions = [
        { x: -11, z: -10, name: '炼剑坊',     sub: '淬剑 · 升阶', accent: '#9e2e1d', pillar: '#6e2c22', isWarp: false },
        { x:  11, z: -10, name: '丹药阁',     sub: '洞府 · 炼丹', accent: '#2b594b', pillar: '#2c221d', isWarp: false },
        { x: -11, z:  10, name: '藏宝楼',     sub: '百宝 · 灵囊', accent: '#9a7838', pillar: '#6e2c22', isWarp: false },
        { x:  11, z:  10, name: '山海传送阵', sub: '御剑 · 跨界', accent: '#2d4e66', pillar: '#2c221d', isWarp: true  },
      ];

      for (let i = 0; i < pavilions.length; i++) {
        const pv = pavilions[i];
        const py = terrainHeight(pv.x, pv.z);
        const pg = new THREE.Group();
        pg.position.set(pv.x, py, pv.z);
        pg.scale.setScalar(0.78);

        // 落地羽化墨晕柔影（令建筑基座自然融入宣纸大地，消除生硬矩形切边）
        addSoftGroundShadow(pg, 9.4, 8.4, 0.025);

        // 2A. 两阶雕石须弥座基台 + 前后石阶踏步与垂带
        const baseLow = new THREE.Mesh(pavLowerPlinthGeo, darkInkStoneMat);
        baseLow.position.y = 0.17;
        pg.add(baseLow);
        const baseWaist = new THREE.Mesh(pavWaistPlinthGeo, waistStoneMat);
        baseWaist.position.y = 0.41;
        pg.add(baseWaist);
        const baseTop = new THREE.Mesh(pavUpperPlinthGeo, warmStoneSlabMat);
        baseTop.position.y = 0.59;
        pg.add(baseTop);

        for (const zDir of [-1, 1]) {
          for (let st = 0; st < 3; st++) {
            const step = new THREE.Mesh(pavStepGeo, st === 2 ? warmStoneSlabMat : darkInkStoneMat);
            step.position.set(0, 0.10 + st * 0.18, zDir * (3.18 - st * 0.30));
            pg.add(step);
          }
          for (const xSide of [-1, 1]) {
            const cheek = new THREE.Mesh(pavCheekGeo, warmStoneSlabMat);
            cheek.position.set(xSide * 1.06, 0.28, zDir * 2.95);
            pg.add(cheek);
          }
        }

        // 2B. 内堂（江南水墨粉墙 + 宣纸格窗内殿 / 传送阵开放八角玉台）
        if (!pv.isWarp) {
          const wall = new THREE.Mesh(pavWallCoreGeo, inkWashWallMat);
          wall.position.y = 1.95;
          pg.add(wall);

          // 四面嵌入式宋式宣纸格窗（前后双扇 + 东西宽窗）
          for (const zSign of [-1, 1]) {
            for (const xOff of [-0.95, 0.95]) {
              const win = new THREE.Mesh(pavWinFrontGeo, latticeWinMat);
              win.position.set(xOff, 1.92, zSign * 1.67);
              if (zSign < 0) win.rotation.y = Math.PI;
              pg.add(win);
            }
          }
          for (const xSign of [-1, 1]) {
            const winS = new THREE.Mesh(pavWinSideGeo, latticeWinMat);
            winS.position.set(xSign * 1.94, 1.92, 0);
            winS.rotation.y = xSign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
            pg.add(winS);
          }
        } else {
          // 传送阵台八角青石阵座 + 悬浮旋转青蓝阵环
          const warpDais = new THREE.Mesh(pavWarpDaisGeo, darkInkStoneMat);
          warpDais.position.y = 0.80;
          pg.add(warpDais);
          const warpRing = new THREE.Mesh(
            markSharedGeo(new THREE.TorusGeometry(1.78, 0.085, 6, 24)),
            getSharedBasicMat('#4a7c9b', false, 0.90)
          );
          warpRing.rotation.x = Math.PI * 0.5;
          warpRing.position.y = 1.02;
          pg.add(warpRing);
          townWarpRingMesh = warpRing;
        }

        // 2C. 八根烟朱/胡桃木柱 + 石柱础 + 美人靠格栅栏杆
        const pOffsets = [
          [-2.35, -2.02], [2.35, -2.02], [-2.35, 2.02], [2.35, 2.02],
          [-0.95, -2.02], [0.95, -2.02], [-0.95, 2.02], [0.95, 2.02],
        ];
        const pMat = getSharedEnvInkMat(pv.pillar, { dryStrength: 0.30, rimWidth: 0.36, baseAo: 0.40 });
        for (let k = 0; k < pOffsets.length; k++) {
          const px = pOffsets[k][0], pz = pOffsets[k][1];
          const drum = new THREE.Mesh(pavDrumBaseGeo, darkInkStoneMat);
          drum.position.set(px, 0.81, pz);
          pg.add(drum);
          const pl = new THREE.Mesh(pavPillarGeo, pMat);
          pl.position.set(px, 2.18, pz);
          pg.add(pl);
        }

        // 前后两侧美人靠木栏（中跨敞开进门）+ 左右通长木格栏杆
        for (const zSign of [-1, 1]) {
          for (const xCenter of [-1.65, 1.65]) {
            const topR = new THREE.Mesh(pavRailHGeo, timberWalnutMat);
            topR.position.set(xCenter, 1.38, zSign * 2.02);
            pg.add(topR);
            const botR = new THREE.Mesh(pavRailHGeo, timberWalnutMat);
            botR.position.set(xCenter, 0.86, zSign * 2.02);
            pg.add(botR);
            for (let b = -1; b <= 1; b++) {
              const bal = new THREE.Mesh(pavBalusterGeo, pMat);
              bal.position.set(xCenter + b * 0.36, 1.12, zSign * 2.02);
              pg.add(bal);
            }
          }
        }
        for (const xSign of [-1, 1]) {
          const topS = new THREE.Mesh(pavRailSideGeo, timberWalnutMat);
          topS.position.set(xSign * 2.35, 1.38, 0);
          pg.add(topS);
          const botS = new THREE.Mesh(pavRailSideGeo, timberWalnutMat);
          botS.position.set(xSign * 2.35, 0.86, 0);
          pg.add(botS);
          for (let b = -2; b <= 2; b++) {
            const bal = new THREE.Mesh(pavBalusterGeo, pMat);
            bal.position.set(xSign * 2.35, 1.12, b * 0.72);
            pg.add(bal);
          }
        }

        // 2D. 下檐斗拱檐口 + 一层阔展宋式筒瓦飞檐顶
        const eaveUnder = new THREE.Mesh(pavEaveUnderGeo, timberWalnutMat);
        eaveUnder.position.y = 3.44;
        pg.add(eaveUnder);
        const eaveTrim = new THREE.Mesh(pavEaveBracketGeo, eaveBracketMat);
        eaveTrim.position.y = 3.58;
        pg.add(eaveTrim);

        const roof1 = new THREE.Mesh(pavLowerRoofGeo, roofTileMatLower);
        roof1.position.y = 3.60;
        pg.add(roof1);

        // 下檐四角翘角檐饰
        const lowerCorners = [[-4.02, -3.65], [4.02, -3.65], [-4.02, 3.65], [4.02, 3.65]];
        for (let c = 0; c < lowerCorners.length; c++) {
          const cf = new THREE.Mesh(pavCornerFinialGeo, ridgeBeamMat);
          cf.position.set(lowerCorners[c][0], 4.10, lowerCorners[c][1]);
          cf.rotation.set(lowerCorners[c][1] > 0 ? 0.38 : -0.38, 0, lowerCorners[c][0] > 0 ? -0.38 : 0.38);
          pg.add(cf);
        }

        // 2E. 二层重檐阁身 + 上檐筒瓦歇山顶 + 雕刻正脊与鸱吻翘角
        const upperNeck = new THREE.Mesh(pavUpperNeckGeo, latticeWinMat);
        upperNeck.position.y = 4.68;
        pg.add(upperNeck);
        const upperTrim = new THREE.Mesh(pavUpperTrimGeo, timberWalnutMat);
        upperTrim.position.y = 5.06;
        pg.add(upperTrim);

        const roof2 = new THREE.Mesh(pavUpperRoofGeo, roofTileMatUpper);
        roof2.position.y = 5.08;
        pg.add(roof2);

        // 正脊 + 双端上扬鸱吻 + 中心主题宝顶
        const ridgeBeam = new THREE.Mesh(pavRidgeBeamGeo, ridgeBeamMat);
        ridgeBeam.position.y = 6.28;
        pg.add(ridgeBeam);
        for (const side of [-1, 1]) {
          const chiwen = new THREE.Mesh(pavChiwenGeo, ridgeCrestMat);
          chiwen.position.set(side * 0.88, 6.42, 0);
          chiwen.rotation.z = -side * 0.24;
          pg.add(chiwen);
        }
        const upperCorners = [[-2.62, -2.30], [2.62, -2.30], [-2.62, 2.30], [2.62, 2.30]];
        for (let c = 0; c < upperCorners.length; c++) {
          const ucf = new THREE.Mesh(pavCornerFinialGeo, ridgeBeamMat);
          ucf.scale.setScalar(0.74);
          ucf.position.set(upperCorners[c][0], 5.52, upperCorners[c][1]);
          ucf.rotation.set(upperCorners[c][1] > 0 ? 0.36 : -0.36, 0, upperCorners[c][0] > 0 ? -0.36 : 0.36);
          pg.add(ucf);
        }
        const finial = new THREE.Mesh(pavFinialGeo, getSharedEnvInkMat(pv.accent, { baseAo: 0.12, rimWidth: 0.34 }));
        finial.position.y = 6.56;
        pg.add(finial);

        // 2F. 四角檐下悬垂烟朱宫灯（暗墨灯盖 + 烟朱灯笼身 #9e2e1d + 共享暖琥珀柔晕）
        const lanternCorners = [[-3.38, -3.05], [3.38, -3.05], [-3.38, 3.05], [3.38, 3.05]];
        for (let c = 0; c < lanternCorners.length; c++) {
          const lx = lanternCorners[c][0], lz = lanternCorners[c][1];
          const cord = new THREE.Mesh(pavLanternCordGeo, lanternCapMat);
          cord.position.set(lx, 3.60, lz);
          pg.add(cord);
          const capTop = new THREE.Mesh(pavLanternCapGeo, lanternCapMat);
          capTop.position.set(lx, 3.40, lz);
          pg.add(capTop);
          const body = new THREE.Mesh(pavLanternBodyGeo, cinnabarLanternMat);
          body.scale.set(0.88, 1.18, 0.88);
          body.position.set(lx, 3.16, lz);
          pg.add(body);
          const capBot = new THREE.Mesh(pavLanternCapGeo, lanternCapMat);
          capBot.scale.setScalar(0.82);
          capBot.position.set(lx, 2.90, lz);
          pg.add(capBot);
          const hA = new THREE.Mesh(pavLanternHaloGeo, haloMat);
          hA.position.set(lx, 3.16, lz);
          hA.renderOrder = 6;
          pg.add(hA);
          const hB = new THREE.Mesh(pavLanternHaloGeo, haloMat);
          hB.position.set(lx, 3.16, lz);
          hB.rotation.y = Math.PI * 0.5;
          hB.renderOrder = 6;
          pg.add(hB);
        }

        // 宣纸悬空匾额（令玩家一眼识别坊市功能）
        const plaque = makeTownPlaqueSprite(pv.name, pv.sub, pv.accent);
        if (plaque) {
          plaque.position.set(0, 7.45, 0);
          pg.add(plaque);
        }

        scene.add(pg);
      }

      // 3. 四方「四柱三间青云牌坊」（北(0,-16) / 南(0,16) / 东(16,0) / 西(-16,0)）
      const gateMainPostGeo = markSharedGeo(new THREE.CylinderGeometry(0.19, 0.26, 4.45, 8));
      const gateSidePostGeo = markSharedGeo(new THREE.CylinderGeometry(0.15, 0.21, 3.35, 8));
      const gatePlinthGeo = markSharedGeo(new THREE.BoxGeometry(0.68, 0.48, 0.82));
      const gateMainLintGeo = markSharedGeo(new THREE.BoxGeometry(3.85, 0.34, 0.42));
      const gateSubLintGeo = markSharedGeo(new THREE.BoxGeometry(3.55, 0.24, 0.32));
      const gateSideLintGeo = markSharedGeo(new THREE.BoxGeometry(1.72, 0.26, 0.34));
      const gateMainRoofGeo = markSharedGeo(createPavilionRoofGeo(2.32, 0.72, 0.82, 1.38));
      const gateSideRoofGeo = markSharedGeo(createPavilionRoofGeo(1.06, 0.56, 0.54, 0.56));
      const gateMainRidgeGeo = markSharedGeo(new THREE.BoxGeometry(2.85, 0.16, 0.18));
      const gatePlaqueFrameGeo = markSharedGeo(new THREE.BoxGeometry(1.62, 0.62, 0.16));
      const gatePlaqueInnerGeo = markSharedGeo(new THREE.BoxGeometry(1.42, 0.44, 0.19));

      const townGates = [
        { x: 0,   z: -16, rotY: 0 },
        { x: 0,   z: 16,  rotY: 0 },
        { x: 16,  z: 0,   rotY: Math.PI * 0.5 },
        { x: -16, z: 0,   rotY: Math.PI * 0.5 },
      ];
      for (let i = 0; i < townGates.length; i++) {
        const gt = townGates[i];
        const gy = terrainHeight(gt.x, gt.z);
        const gg = new THREE.Group();
        gg.position.set(gt.x, gy - 0.05, gt.z);
        gg.rotation.y = gt.rotY;
        addSoftGroundShadow(gg, 9.4, 3.3, 0.075);

        // 四根石木牌坊立柱（中跨双高柱 ±1.68 + 左右次间双侧柱 ±3.18）
        for (const side of [-1, 1]) {
          const mpBase = new THREE.Mesh(gatePlinthGeo, darkInkStoneMat);
          mpBase.position.set(side * 1.68, 0.24, 0);
          gg.add(mpBase);
          const mp = new THREE.Mesh(gateMainPostGeo, warmStoneSlabMat);
          mp.position.set(side * 1.68, 2.38, 0);
          gg.add(mp);

          const spBase = new THREE.Mesh(gatePlinthGeo, darkInkStoneMat);
          spBase.scale.set(0.84, 0.86, 0.84);
          spBase.position.set(side * 3.18, 0.20, 0);
          gg.add(spBase);
          const sp = new THREE.Mesh(gateSidePostGeo, warmStoneSlabMat);
          sp.position.set(side * 3.18, 1.84, 0);
          gg.add(sp);

          // 次间横枋与侧楼墨瓦飞檐顶
          const sLint = new THREE.Mesh(gateSideLintGeo, timberWalnutMat);
          sLint.position.set(side * 2.43, 3.22, 0);
          gg.add(sLint);
          const sRoof = new THREE.Mesh(gateSideRoofGeo, roofTileMatUpper);
          sRoof.position.set(side * 2.48, 3.36, 0);
          gg.add(sRoof);

          // 门楼下双盏红灯笼
          const glBody = new THREE.Mesh(pavLanternBodyGeo, cinnabarLanternMat);
          glBody.scale.set(0.76, 1.04, 0.76);
          glBody.position.set(side * 1.28, 3.16, 0.34);
          gg.add(glBody);
          const glHalo = new THREE.Mesh(pavLanternHaloGeo, haloMat);
          glHalo.scale.setScalar(0.82);
          glHalo.position.set(side * 1.28, 3.16, 0.34);
          glHalo.renderOrder = 6;
          gg.add(glHalo);
        }

        // 中间主跨双层雕梁额枋 + 墨漆金框牌匾 + 主楼歇山墨瓦飞檐顶
        const mLintBot = new THREE.Mesh(gateSubLintGeo, timberWalnutMat);
        mLintBot.position.set(0, 3.62, 0);
        gg.add(mLintBot);
        const mLintTop = new THREE.Mesh(gateMainLintGeo, getSharedEnvInkMat('#6e2c22', { dryStrength: 0.28, rimWidth: 0.36, baseAo: 0.20 }));
        mLintTop.position.set(0, 4.38, 0);
        gg.add(mLintTop);

        const plaqueFrame = new THREE.Mesh(gatePlaqueFrameGeo, ridgeCrestMat);
        plaqueFrame.position.set(0, 4.00, 0);
        gg.add(plaqueFrame);
        const plaqueInner = new THREE.Mesh(gatePlaqueInnerGeo, ridgeBeamMat);
        plaqueInner.position.set(0, 4.00, 0);
        gg.add(plaqueInner);

        const mRoof = new THREE.Mesh(gateMainRoofGeo, roofTileMatLower);
        mRoof.position.set(0, 4.52, 0);
        gg.add(mRoof);
        const mRidge = new THREE.Mesh(gateMainRidgeGeo, ridgeBeamMat);
        mRidge.position.set(0, 5.36, 0);
        gg.add(mRidge);
        for (const side of [-1, 1]) {
          const cw = new THREE.Mesh(pavChiwenGeo, ridgeCrestMat);
          cw.scale.setScalar(0.78);
          cw.position.set(side * 1.42, 5.46, 0);
          cw.rotation.z = -side * 0.25;
          gg.add(cw);
        }
        scene.add(gg);
      }

      // 3B. 内广场四角柔化雕石庭院栏杆（收分八角石望柱 + 水墨青石栏，留出宽阔四向通道）
      const balPostGeo = markSharedGeo(new THREE.CylinderGeometry(0.105, 0.142, 0.80, 8));
      const balCapGeo = markSharedGeo(new THREE.SphereGeometry(0.112, 7, 6));
      const balRailGeo = markSharedGeo(new THREE.BoxGeometry(2.60, 0.095, 0.105));
      const balQuadSigns = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
      for (let q = 0; q < balQuadSigns.length; q++) {
        const sx = balQuadSigns[q][0], sz = balQuadSigns[q][1];
        const bg = new THREE.Group();
        const bx = sx * 6.55, bz = sz * 6.55;
        bg.position.set(bx, terrainHeight(bx, bz), bz);
        // L 形折角柔墨地面阴影
        const shX = new THREE.Mesh(softShadowPlaneGeo, softShadowMat);
        shX.scale.set(3.4, 1, 0.95);
        shX.position.set(-sx * 1.3, 0.025, 0);
        shX.renderOrder = 1;
        bg.add(shX);
        const shZ = new THREE.Mesh(softShadowPlaneGeo, softShadowMat);
        shZ.scale.set(0.95, 1, 3.4);
        shZ.position.set(0, 0.025, -sz * 1.3);
        shZ.renderOrder = 1;
        bg.add(shZ);
        // L 形折角三座莲头八角石望柱 + 双向横石栏
        const postPts = [[0, 0], [-sx * 2.6, 0], [0, -sz * 2.6]];
        for (let p = 0; p < postPts.length; p++) {
          const po = new THREE.Mesh(balPostGeo, midInkStoneMat);
          po.position.set(postPts[p][0], 0.40, postPts[p][1]);
          bg.add(po);
          const cap = new THREE.Mesh(balCapGeo, warmStoneSlabMat);
          cap.position.set(postPts[p][0], 0.86, postPts[p][1]);
          bg.add(cap);
        }
        const railXTop = new THREE.Mesh(balRailGeo, warmStoneSlabMat);
        railXTop.position.set(-sx * 1.3, 0.62, 0);
        bg.add(railXTop);
        const railXBot = new THREE.Mesh(balRailGeo, midInkStoneMat);
        railXBot.position.set(-sx * 1.3, 0.22, 0);
        bg.add(railXBot);

        const railZTop = new THREE.Mesh(balRailGeo, warmStoneSlabMat);
        railZTop.rotation.y = Math.PI * 0.5;
        railZTop.position.set(0, 0.62, -sz * 1.3);
        bg.add(railZTop);
        const railZBot = new THREE.Mesh(balRailGeo, midInkStoneMat);
        railZBot.rotation.y = Math.PI * 0.5;
        railZBot.position.set(0, 0.22, -sz * 1.3);
        bg.add(railZBot);
        scene.add(bg);
      }

      // 3C. 仙镇内庭四角虬曲古松（暗墨曲干 + 预烘焙松针扇簇冠层，令仙镇生机盎然）
      const courtPineTrunkGeo = markSharedGeo(createGnarledTrunkGeo(3.6, 0.58));
      const courtPineBranchGeo = markSharedGeo(createGnarledTrunkGeo(1.75, 0.34));
      const courtPineFanGeo = markSharedGeo(new THREE.PlaneGeometry(2.65, 1.85));
      const courtPineFanMat = getPineNeedleFanMat('#ffffff');
      const courtPineTrunkMat = getSharedEnvInkMat('#2e251f', { cunfaScale: 1.25, dryStrength: 0.42, rimWidth: 0.38, baseAo: 0.52 });
      const courtPines = [
        { x: -7.2, z: -13.2, ry:  0.42, sc: 0.92 },
        { x:  7.2, z: -13.2, ry:  2.72, sc: 0.88 },
        { x: -7.2, z:  13.2, ry: -0.45, sc: 0.90 },
        { x:  7.2, z:  13.2, ry: -2.68, sc: 0.94 },
      ];
      for (let i = 0; i < courtPines.length; i++) {
        const cp = courtPines[i];
        const pg = new THREE.Group();
        pg.position.set(cp.x, terrainHeight(cp.x, cp.z) - 0.10, cp.z);
        pg.rotation.y = cp.ry;
        pg.scale.setScalar(cp.sc);

        pg.add(new THREE.Mesh(courtPineTrunkGeo, courtPineTrunkMat));
        const br1 = new THREE.Mesh(courtPineBranchGeo, courtPineTrunkMat);
        br1.position.set(0.32, 2.25, 0.10);
        br1.rotation.set(0.18, 0.25, 0.86);
        br1.scale.setScalar(0.76);
        pg.add(br1);
        const br2 = new THREE.Mesh(courtPineBranchGeo, courtPineTrunkMat);
        br2.position.set(-0.22, 2.75, -0.14);
        br2.rotation.set(-0.22, -0.35, -0.74);
        br2.scale.setScalar(0.68);
        pg.add(br2);

        const fanSpecs = [
          { x: -0.92, y: 3.02, z:  0.35, sc: 0.88, rx: -0.36, ry: 0.25 },
          { x:  1.12, y: 2.88, z: -0.22, sc: 0.94, rx: -0.42, ry: -0.45 },
          { x:  0.14, y: 3.68, z:  0.08, sc: 1.15, rx: -0.48, ry: 0.12 },
          { x: -0.32, y: 3.45, z: -0.48, sc: 0.92, rx: -0.34, ry: 1.35 },
          { x:  0.48, y: 3.32, z:  0.52, sc: 0.86, rx: -0.38, ry: -1.20 },
        ];
        for (let k = 0; k < fanSpecs.length; k++) {
          const fs = fanSpecs[k];
          const fanA = new THREE.Mesh(courtPineFanGeo, courtPineFanMat);
          fanA.position.set(fs.x, fs.y, fs.z);
          fanA.rotation.set(fs.rx, fs.ry, 0);
          fanA.scale.setScalar(fs.sc);
          fanA.renderOrder = 5;
          pg.add(fanA);
          // 水平顶视角补面，确保高俯视相机下松针冠层丰盈有层次
          const fanTop = new THREE.Mesh(courtPineFanGeo, courtPineFanMat);
          fanTop.position.set(fs.x, fs.y + 0.08, fs.z);
          fanTop.rotation.set(-Math.PI * 0.44, fs.ry + 0.6, 0);
          fanTop.scale.setScalar(fs.sc * 0.92);
          fanTop.renderOrder = 5;
          pg.add(fanTop);
        }
        scene.add(pg);
      }

      // 4. 江南宋式「粉墙黛瓦」仙镇围墙（水墨晕染白墙 + 连续曲坡黛瓦脊帽，彻底消除僵硬方块城垛）
      const wallBodyGeo = markSharedGeo(new THREE.BoxGeometry(10.6, 1.32, 0.64));
      const wallEaveTrimGeo = markSharedGeo(new THREE.BoxGeometry(10.72, 0.10, 0.78));
      const wallRidgeCapGeo = markSharedGeo(createWallRidgeCapGeo(11.0, 0.68, 0.44));
      const wallCrestGeo = markSharedGeo(new THREE.BoxGeometry(10.95, 0.09, 0.14));

      const wallSegments = [
        { x: -8.6, z: -15.8, rotY: 0 },
        { x:  8.6, z: -15.8, rotY: 0 },
        { x: -8.6, z:  15.8, rotY: 0 },
        { x:  8.6, z:  15.8, rotY: 0 },
        { x: -15.8, z: -8.6, rotY: Math.PI * 0.5 },
        { x: -15.8, z:  8.6, rotY: Math.PI * 0.5 },
        { x:  15.8, z: -8.6, rotY: Math.PI * 0.5 },
        { x:  15.8, z:  8.6, rotY: Math.PI * 0.5 },
      ];
      for (let i = 0; i < wallSegments.length; i++) {
        const ws = wallSegments[i];
        const wy = terrainHeight(ws.x, ws.z);
        const wg = new THREE.Group();
        wg.position.set(ws.x, wy, ws.z);
        wg.rotation.y = ws.rotY;

        addSoftGroundShadow(wg, 12.6, 2.35, 0.025);

        const wBody = new THREE.Mesh(wallBodyGeo, inkWashWallMat);
        wBody.position.y = 0.66;
        wg.add(wBody);
        const wTrim = new THREE.Mesh(wallEaveTrimGeo, darkInkStoneMat);
        wTrim.position.y = 1.34;
        wg.add(wTrim);
        const wRidgeCap = new THREE.Mesh(wallRidgeCapGeo, roofTileMatWall);
        wRidgeCap.position.y = 1.36;
        wg.add(wRidgeCap);
        const wCrest = new THREE.Mesh(wallCrestGeo, ridgeBeamMat);
        wCrest.position.y = 1.81;
        wg.add(wCrest);
        scene.add(wg);
      }

      // 5. 四角宋式收分墨瓦角楼 (±15.5, ±15.5)（收分台基 + 柔墨檐腰 + 暖纸格窗 + 泼墨飞檐顶 + 落地柔影）
      const wtPlinthGeo = markSharedGeo(new THREE.CylinderGeometry(1.66, 2.04, 1.92, 4));
      wtPlinthGeo.rotateY(Math.PI * 0.25);
      const wtMidRoofGeo = markSharedGeo(createPavilionRoofGeo(1.78, 1.78, 0.42, 0.96));
      const wtRoomGeo = markSharedGeo(new THREE.BoxGeometry(2.02, 1.42, 2.02));
      const wtEaveGeo = markSharedGeo(new THREE.BoxGeometry(2.75, 0.12, 2.75));
      const wtCorners = [
        [-15.5, -15.5], [15.5, -15.5], [-15.5, 15.5], [15.5, 15.5],
      ];
      for (let i = 0; i < wtCorners.length; i++) {
        const wx = wtCorners[i][0];
        const wz = wtCorners[i][1];
        const wy = terrainHeight(wx, wz);
        const wt = new THREE.Group();
        wt.position.set(wx, wy, wz);

        addSoftGroundShadow(wt, 4.9, 4.9, 0.025);

        const wBase = new THREE.Mesh(wtPlinthGeo, midInkStoneMat);
        wBase.position.y = 0.96;
        wt.add(wBase);
        const wMidRoof = new THREE.Mesh(wtMidRoofGeo, roofTileMatWall);
        wMidRoof.position.y = 1.74;
        wt.add(wMidRoof);
        const wRoom = new THREE.Mesh(wtRoomGeo, latticeWinMat);
        wRoom.position.y = 2.66;
        wt.add(wRoom);
        const wEave = new THREE.Mesh(wtEaveGeo, timberWalnutMat);
        wEave.position.y = 3.40;
        wt.add(wEave);
        const wRoof = new THREE.Mesh(pavUpperRoofGeo, roofTileMatLower);
        wRoof.scale.setScalar(0.80);
        wRoof.position.y = 3.46;
        wt.add(wRoof);
        const wFinial = new THREE.Mesh(pavFinialGeo, getSharedEnvInkMat('#c6922e', { baseAo: 0.12, rimWidth: 0.32 }));
        wFinial.scale.setScalar(0.76);
        wFinial.position.y = 4.52;
        wt.add(wFinial);
        const wGlow = new THREE.Mesh(coreGeo, coreMat);
        wGlow.position.set(0, 2.78, 1.12);
        wt.add(wGlow);
        scene.add(wt);
      }

      // 6. 青玉墨韵安全区护镇结界光环 (r = 18.8，与青云仙镇青石广场/围墙严密对齐：城内禁武，出界即战)
      const safeRingGroup = new THREE.Group();
      safeRingGroup.position.set(0, baseY + 0.08, 0);
      const safeOuter = new THREE.Mesh(
        markSharedGeo(new THREE.RingGeometry(18.52, 19.10, 72)),
        new THREE.MeshBasicMaterial({ color: inkHex('#255d4f'), transparent: true, opacity: 0.58, side: THREE.DoubleSide, depthWrite: false })
      );
      safeOuter.rotation.x = -Math.PI * 0.5;
      safeRingGroup.add(safeOuter);
      const safeInner = new THREE.Mesh(
        markSharedGeo(new THREE.RingGeometry(18.14, 18.32, 72)),
        new THREE.MeshBasicMaterial({ color: inkHex('#c49d4c'), transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })
      );
      safeInner.rotation.x = -Math.PI * 0.5;
      safeRingGroup.add(safeInner);
      scene.add(safeRingGroup);
      townSafeRingMesh = safeRingGroup;

      // 7. 仙镇北门外神圣「升仙台」(0, -22)：石阶神道 + 三阶八角白玉墨台 + 四座镇雷石柱 + 悬空金墨八卦 + 渡劫匾额
      const ascY = terrainHeight(0, -22);

      // 7A. 连接北山门 (0, -16) 与升仙台 (0, -22) 的白玉青石神道阶梯
      const stairGeo = markSharedGeo(new THREE.BoxGeometry(2.9, 0.14, 0.72));
      const stairMat = warmStoneSlabMat;
      const stairTrimMat = midInkStoneMat;
      for (let s = 0; s < 5; s++) {
        const sz = -16.65 - s * 0.74;
        const step = new THREE.Mesh(stairGeo, s % 2 === 0 ? stairMat : stairTrimMat);
        step.position.set(0, ascY + 0.06 + s * 0.035, sz);
        scene.add(step);
      }

      // 7B. 三阶八角白玉墨边主台
      const ascGroup = new THREE.Group();
      ascGroup.position.set(0, ascY, -22);
      addSoftGroundShadow(ascGroup, 13.0, 13.0, 0.025);

      const t1 = new THREE.Mesh(markSharedGeo(new THREE.CylinderGeometry(4.6, 5.2, 0.35, 8)), midInkStoneMat);
      t1.position.y = 0.175;
      ascGroup.add(t1);
      const t1Trim = new THREE.Mesh(markSharedGeo(new THREE.CylinderGeometry(4.68, 4.78, 0.08, 8)), darkInkStoneMat);
      t1Trim.position.y = 0.36;
      ascGroup.add(t1Trim);

      const t2 = new THREE.Mesh(markSharedGeo(new THREE.CylinderGeometry(3.4, 3.9, 0.35, 8)), warmStoneSlabMat);
      t2.position.y = 0.525;
      ascGroup.add(t2);
      const t2Trim = new THREE.Mesh(markSharedGeo(new THREE.CylinderGeometry(3.48, 3.58, 0.08, 8)), darkInkStoneMat);
      t2Trim.position.y = 0.71;
      ascGroup.add(t2Trim);

      const t3 = new THREE.Mesh(markSharedGeo(new THREE.CylinderGeometry(2.2, 2.6, 0.35, 8)), inkWashWallMat);
      t3.position.y = 0.875;
      ascGroup.add(t3);
      const t3Trim = new THREE.Mesh(markSharedGeo(new THREE.CylinderGeometry(2.26, 2.34, 0.07, 8)), getSharedEnvInkMat('#b58932', { baseAo: 0.15 }));
      t3Trim.position.y = 1.06;
      ascGroup.add(t3Trim);

      // 7C. 四角玄墨雕刻「镇雷石柱」与琥珀/碧玉灵火盆
      const tpBaseGeo = markSharedGeo(new THREE.CylinderGeometry(0.46, 0.56, 0.42, 8));
      const tpShaftGeo = markSharedGeo(new THREE.CylinderGeometry(0.27, 0.34, 3.35, 8));
      const tpBandGeo = markSharedGeo(new THREE.TorusGeometry(0.33, 0.05, 5, 12));
      const tpBowlGeo = markSharedGeo(new THREE.CylinderGeometry(0.44, 0.24, 0.28, 8));
      const tpFlameGeo = markSharedGeo(new THREE.OctahedronGeometry(0.24, 0));
      const tpPos = [[-3.5, -3.5], [3.5, -3.5], [-3.5, 3.5], [3.5, 3.5]];
      for (let i = 0; i < tpPos.length; i++) {
        const px = tpPos[i][0];
        const pz = tpPos[i][1];
        const pg = new THREE.Group();
        pg.position.set(px, 0, pz);

        const pBase = new THREE.Mesh(tpBaseGeo, darkInkStoneMat);
        pBase.position.y = 0.21;
        pg.add(pBase);
        const pShaft = new THREE.Mesh(tpShaftGeo, getSharedEnvInkMat('#293034', { cunfaScale: 1.15, dryStrength: 0.38, rimWidth: 0.38, baseAo: 0.48 }));
        pShaft.position.y = 2.08;
        pg.add(pShaft);
        const pBand = new THREE.Mesh(tpBandGeo, getSharedEnvInkMat('#c4963c', { baseAo: 0.14 }));
        pBand.rotation.x = Math.PI * 0.5;
        pBand.position.y = 2.85;
        pg.add(pBand);
        const pBowl = new THREE.Mesh(tpBowlGeo, getSharedEnvInkMat('#414747', { baseAo: 0.22 }));
        pBowl.position.y = 3.86;
        pg.add(pBowl);
        const flameCol = i % 2 === 0 ? '#f5b841' : '#4ad4a8';
        const pFlame = new THREE.Mesh(tpFlameGeo, getSharedBasicMat(flameCol, false, 0.96));
        pFlame.position.y = 4.22;
        pg.add(pFlame);
        ascendBrazierOrbs.push({ mesh: pFlame, baseY: 4.22, phase: i * 1.57 });

        ascGroup.add(pg);
      }

      // 7D. 浮于顶台之上的旋转金墨八卦阵环
      ascendBaguaMat = new THREE.ShaderMaterial({
        vertexShader: getShader('SKY_VERT', FALLBACK_SIMPLE_VERT),
        fragmentShader: SANCTUM_CALLIGRAPHY_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color(inkHex('#c89c3c')) },
          uAccent: { value: new THREE.Color('#9e3026') },
          uPulse: { value: 0.45 },
        },
      });
      ascendBaguaMesh = new THREE.Mesh(markSharedGeo(new THREE.PlaneGeometry(4.3, 4.3)), ascendBaguaMat);
      ascendBaguaMesh.rotation.x = -Math.PI * 0.5;
      ascendBaguaMesh.position.set(0, 1.24, 0);
      ascGroup.add(ascendBaguaMesh);

      // 7E. 宣纸悬空匾额「升仙台 · 渡劫 · 飞升」
      const ascPlaque = makeTownPlaqueSprite('升仙台', '渡劫 · 飞升', '#9e3026');
      if (ascPlaque) {
        ascPlaque.position.set(0, 4.95, 0);
        ascPlaque.scale.set(3.2, 0.94, 1);
        ascGroup.add(ascPlaque);
      }

      scene.add(ascGroup);
    }

    /* 地标 2：古剑冢 (0, -86) —— 泼墨风化剑峰 + 乱石冢基座倾插太古巨剑 + 4 座裂纹古碑 + 墨赤雾海 */
    function buildLandmarkTomb() {
      const cx = 0, cz = -86;
      const baseY = terrainHeight(cx, cz);
      const grp = registerBiomeGroup3D('tomb', cx, cz, 88);

      // 泼墨赤雾旋环
      tombMistMat = new THREE.ShaderMaterial({
        vertexShader: getShader('SKY_VERT', FALLBACK_SIMPLE_VERT),
        fragmentShader: TOMB_MIST_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uStealth: { value: 0 },
        },
      });
      const mistDisc = new THREE.Mesh(new THREE.PlaneGeometry(23, 23), tombMistMat);
      mistDisc.rotation.x = -Math.PI * 0.5;
      mistDisc.position.set(cx, baseY + 0.16, cz);
      grp.add(mistDisc);

      // 6 座泼墨风化有机剑峰石笋
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * 2 * i) / 6 + 0.35;
        const rad = 7.4 + (i % 2) * 1.6;
        const mx = cx + Math.cos(ang) * rad;
        const mz = cz + Math.sin(ang) * rad;
        const monoGeo = markSharedGeo(createSculptedMonolithGeo(1.1 + i * 1.7));
        const mono = makeOutlinedMeshSafe(
          monoGeo,
          { lit: '#77726b', mid: '#474649', shadow: '#262527', rim: '#a85a4c', rimStrength: 0.30, cunfa: 0.84 },
          0
        );
        mono.position.set(mx, terrainHeight(mx, mz) + 1.15, mz);
        mono.scale.set((0.95 + (i % 3) * 0.22) * 0.88, (0.88 + (i % 2) * 0.48) * 0.88, 0.78 * 0.88);
        mono.rotation.set((i % 2 === 0 ? 0.14 : -0.11), ang, (i % 3 - 1) * 0.16);
        grp.add(mono);
      }

      // 7 柄沧桑风化倾插巨剑（每柄深嵌于层叠墨石冢基座之中）
      const guardGeo = markSharedGeo(createOrganicRockGeo(0.52, 4.2));
      const hiltGeo = markSharedGeo(createGnarledTrunkGeo(1.4, 0.08));
      const moundRockGeoA = markSharedGeo(createAxeCutCragGeo(2.3));
      const moundRockGeoB = markSharedGeo(createOrganicRockGeo(1.0, 5.1));
      const moundMatDark = getSharedEnvInkMat('#2e2e32', { cunfaScale: 1.15, dryStrength: 0.44, rimWidth: 0.38, baseAo: 0.55 });
      const moundMatMid = getSharedEnvInkMat('#56514d', { cunfaScale: 1.15, dryStrength: 0.42, rimWidth: 0.36, baseAo: 0.50 });
      const swordSpecs = [
        { dx: 0.0,  dz: -0.4, sc: 1.32, rx: 0.14,  rz: 0.12,  ry: 0.25 },
        { dx: -3.6, dz: 1.8,  sc: 0.96, rx: -0.22, rz: 0.34,  ry: 0.85 },
        { dx: 3.8,  dz: 1.4,  sc: 1.00, rx: 0.18,  rz: -0.36, ry: -0.60 },
        { dx: -2.8, dz: -3.6, sc: 0.88, rx: 0.28,  rz: 0.24,  ry: 1.45 },
        { dx: 3.2,  dz: -3.2, sc: 0.90, rx: -0.24, rz: -0.28, ry: -1.15 },
        { dx: -6.2, dz: -1.4, sc: 0.78, rx: 0.22,  rz: 0.38,  ry: 0.50 },
        { dx: 6.4,  dz: -1.0, sc: 0.82, rx: -0.18, rz: -0.32, ry: -0.78 },
      ];

      for (let i = 0; i < swordSpecs.length; i++) {
        const sp = swordSpecs[i];
        const sx = cx + sp.dx;
        const sz = cz + sp.dz;
        const sy = terrainHeight(sx, sz);

        // 剑冢层叠乱石基座
        const mound = new THREE.Group();
        mound.position.set(sx, sy - 0.12, sz);
        for (let r = 0; r < 3; r++) {
          const ra = i * 1.4 + r * 2.1;
          const rk = new THREE.Mesh(r === 0 ? moundRockGeoA : moundRockGeoB, r === 1 ? moundMatMid : moundMatDark);
          const dist = r === 0 ? 0.28 : (0.72 + r * 0.22);
          rk.position.set(Math.cos(ra) * dist * sp.sc, r === 0 ? 0.08 : 0.26, Math.sin(ra) * dist * sp.sc);
          rk.scale.set((0.68 + r * 0.14) * sp.sc, (0.34 + (r === 0 ? 0.18 : 0.06)) * sp.sc, (0.62 + r * 0.10) * sp.sc);
          rk.rotation.set(0.14 * (r - 1), ra, 0.12 * (1 - r));
          mound.add(rk);
        }
        grp.add(mound);

        const sg = new THREE.Group();
        sg.position.set(sx, sy - 0.45, sz);
        sg.rotation.set(sp.rx, sp.ry, sp.rz);
        sg.scale.setScalar(sp.sc);

        const giantBladeGeo = markSharedGeo(createWeatheredSwordBladeGeo(5.8, 0.92, 0.26, 1.3 + i * 2.1));
        const blade = makeOutlinedMeshSafe(
          giantBladeGeo,
          { lit: '#83817d', mid: '#4b4c4f', shadow: '#27272a', rim: '#b45a4a', rimStrength: 0.34, cunfa: 0.80 },
          0
        );
        blade.position.y = 2.6;
        sg.add(blade);

        const guard = makeOutlinedMeshSafe(
          guardGeo,
          { lit: '#ad8952', mid: '#634a2b', shadow: '#261c11', rim: '#e0a958', cunfa: 0.55 },
          0
        );
        guard.scale.set(2.15, 0.42, 0.65);
        guard.position.y = 4.62;
        sg.add(guard);

        const hilt = makeOutlinedMeshSafe(
          hiltGeo,
          { lit: '#635042', mid: '#332821', shadow: '#17120f', rim: '#c48f45' },
          0
        );
        hilt.position.y = 4.62;
        sg.add(hilt);

        grp.add(sg);
      }

      // 4 座风化裂纹古剑碑（阶梯水墨石座 + 残缺碑身 + 暗赤裂痕 + 落地柔影）
      const steleBaseGeo = markSharedGeo(new THREE.BoxGeometry(1.56, 0.36, 0.96));
      const steleTopBaseGeo = markSharedGeo(new THREE.BoxGeometry(1.26, 0.22, 0.72));
      const steleSlabGeo = markSharedGeo(new THREE.BoxGeometry(0.98, 2.55, 0.32));
      const steleCapGeo = markSharedGeo(new THREE.CylinderGeometry(0.32, 0.52, 0.38, 6));
      const steleCrackGeo = markSharedGeo(new THREE.BoxGeometry(0.065, 1.55, 0.35));
      const steleBaseMat = getInkWashStoneMat('dark');
      const steleSlabMat = getInkWashStoneMat('mid');
      const steleCrackMat = getSharedBasicMat('#9e3729', false, 0.86);
      const steleShadowGeo = markSharedGeo(new THREE.PlaneGeometry(2.8, 2.1));
      steleShadowGeo.rotateX(-Math.PI * 0.5);
      const steleShadowMat = getSoftRectInkShadowMat();
      const steleSpots = [
        { dx: -5.4, dz:  4.6, ry:  0.65, tilt:  0.07 },
        { dx:  5.6, dz:  4.4, ry: -0.72, tilt: -0.09 },
        { dx: -5.8, dz: -5.2, ry:  2.35, tilt: -0.06 },
        { dx:  5.4, dz: -5.4, ry: -2.42, tilt:  0.08 },
      ];
      for (let i = 0; i < steleSpots.length; i++) {
        const st = steleSpots[i];
        const sx = cx + st.dx, sz = cz + st.dz;
        const stg = new THREE.Group();
        stg.position.set(sx, terrainHeight(sx, sz) - 0.04, sz);
        stg.rotation.y = st.ry;

        const stSh = new THREE.Mesh(steleShadowGeo, steleShadowMat);
        stSh.position.y = 0.065;
        stSh.renderOrder = 1;
        stg.add(stSh);

        const b1 = new THREE.Mesh(steleBaseGeo, steleBaseMat);
        b1.position.y = 0.18;
        stg.add(b1);
        const b2 = new THREE.Mesh(steleTopBaseGeo, moundMatDark);
        b2.position.y = 0.44;
        stg.add(b2);
        const slab = new THREE.Mesh(steleSlabGeo, steleSlabMat);
        slab.position.y = 1.72;
        slab.rotation.z = st.tilt;
        stg.add(slab);
        const cap = new THREE.Mesh(steleCapGeo, steleBaseMat);
        cap.position.set(st.tilt * -1.1, 3.05, 0);
        cap.rotation.z = st.tilt;
        stg.add(cap);
        const crack = new THREE.Mesh(steleCrackGeo, steleCrackMat);
        crack.position.set(0.04, 1.65, 0);
        crack.rotation.z = st.tilt + (i % 2 ? 0.14 : -0.14);
        stg.add(crack);
        grp.add(stg);
      }
    }

    /* 地标 3：幽篁竹海 (72, -14) —— 18 根水墨修竹 + 雅致竹林茅草茶亭 + 石桌汀步小径 */
    function buildLandmarkBamboo() {
      const cx = 72, cz = -14;
      const grp = registerBiomeGroup3D('bamboo', cx, cz, 88);
      const stalkGeo = markSharedGeo(createCurvedBambooStalkGeo());
      const nodeGeo = markSharedGeo(new THREE.TorusGeometry(0.092, 0.017, 5, 10));
      nodeGeo.rotateX(Math.PI * 0.5);
      const sprigGeo = markSharedGeo(new THREE.PlaneGeometry(2.35, 2.35));
      const sprigMat = getBambooLeafSprigMat();

      for (let i = 0; i < 18; i++) {
        const ang = (Math.PI * 2 * i) / 18 + (i % 3) * 0.22;
        const rad = i < 6 ? (3.85 + (i % 3) * 1.35) : (6.6 + (i % 4) * 1.85);
        const bx = cx + Math.cos(ang) * rad;
        const bz = cz + Math.sin(ang) * rad;
        const by = terrainHeight(bx, bz);
        const h = 5.4 + (i % 5) * 0.95;

        const pivot = new THREE.Group();
        pivot.position.set(bx, by - 0.15, bz);
        const baseLeanX = ((i % 3) - 1) * 0.045;
        const baseLeanZ = (((i + 1) % 3) - 1) * 0.045;
        pivot.rotation.set(baseLeanX, ang, baseLeanZ);

        // 松烟竹青墨竹竿（宋画三阶明暗 + 焦墨勾边 + 接地湿墨根脚）
        const stalk = new THREE.Mesh(stalkGeo, getSharedEnvInkMat(i % 2 === 0 ? '#365445' : '#263d34', { cunfaScale: 1.4, dryStrength: 0.34, rimWidth: 0.38, baseAo: 0.52 }));
        stalk.scale.set(1.0, h, 1.0);
        pivot.add(stalk);

        for (let n = 1; n <= 3; n++) {
          const t = n / 4.0;
          const ring = new THREE.Mesh(nodeGeo, getSharedEnvInkMat('#16201d', { baseAo: 0.12 }));
          ring.position.set(Math.sin(t * Math.PI * 0.85) * 0.085, h * t, 0);
          pivot.add(ring);
        }

        // 顶部双层十字交叉水墨书法竹叶簇（共享 PlaneGeometry + 预烘焙 128x128 墨竹贴图）
        const crownTiers = [
          { t: 0.72, sc: 0.92, rotOff: i * 0.85 },
          { t: 0.93, sc: 1.08, rotOff: i * 0.85 + 0.78 },
        ];
        for (let c = 0; c < crownTiers.length; c++) {
          const tier = crownTiers[c];
          const tuft = new THREE.Group();
          tuft.position.set(Math.sin(tier.t * Math.PI * 0.85) * 0.085, h * tier.t, 0);
          tuft.scale.setScalar(tier.sc);
          const pA = new THREE.Mesh(sprigGeo, sprigMat);
          pA.rotation.set(0.14, tier.rotOff, 0.06 * ((i % 2) ? 1 : -1));
          pA.renderOrder = 6;
          tuft.add(pA);
          const pB = new THREE.Mesh(sprigGeo, sprigMat);
          pB.rotation.set(-0.12, tier.rotOff + Math.PI * 0.5, -0.06 * ((i % 2) ? 1 : -1));
          pB.renderOrder = 6;
          tuft.add(pB);
          pivot.add(tuft);
        }

        grp.add(pivot);
        bambooStalks.push({
          group: grp,
          pivot,
          baseLeanX,
          baseLeanZ,
          phase: i * 0.73,
          amp: 0.045 + (i % 3) * 0.015,
        });
      }

      // 竹林草亭（清幽竹林中心空地：青苔圆石基 + 6 根修竹墨柱 + 茅草圆锥顶 + 石茶桌与石凳）
      const pavX = cx + 0.3, pavZ = cz + 0.2;
      const pavY = terrainHeight(pavX, pavZ);
      const teaPav = new THREE.Group();
      teaPav.position.set(pavX, pavY, pavZ);

      const teaPlinthGeo = markSharedGeo(new THREE.CylinderGeometry(2.35, 2.58, 0.30, 12));
      const teaPostGeo = markSharedGeo(new THREE.CylinderGeometry(0.075, 0.092, 2.55, 6));
      const teaRingBeamGeo = markSharedGeo(new THREE.TorusGeometry(1.92, 0.065, 6, 18));
      const teaRailGeo = markSharedGeo(new THREE.TorusGeometry(1.92, 0.045, 5, 18, Math.PI * 1.48));
      const teaRoofGeo = markSharedGeo(createThatchConeGeo(2.75, 1.56));
      const teaFinialGeo = markSharedGeo(new THREE.SphereGeometry(0.16, 7, 6));
      const teaTableLegGeo = markSharedGeo(new THREE.CylinderGeometry(0.24, 0.34, 0.62, 8));
      const teaTableTopGeo = markSharedGeo(new THREE.CylinderGeometry(0.68, 0.64, 0.14, 10));
      const teaStoolGeo = markSharedGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.42, 8));
      const teaPotGeo = markSharedGeo(new THREE.SphereGeometry(0.12, 7, 6));

      const mossyStoneMat = getInkWashStoneMat('mid');
      const darkBambooMat = getSharedEnvInkMat('#273830', { dryStrength: 0.34, rimWidth: 0.36, baseAo: 0.46 });
      const paleStoneMat = getInkWashStoneMat('light');

      const teaShadow = new THREE.Mesh(markSharedGeo(new THREE.PlaneGeometry(7.2, 7.2)), getSoftRectInkShadowMat());
      teaShadow.rotation.x = -Math.PI * 0.5;
      teaShadow.position.y = 0.025;
      teaShadow.renderOrder = 1;
      teaPav.add(teaShadow);

      const plinth = new THREE.Mesh(teaPlinthGeo, mossyStoneMat);
      plinth.position.y = 0.15;
      teaPav.add(plinth);

      for (let k = 0; k < 6; k++) {
        const a = (Math.PI * 2 * k) / 6 + 0.2;
        const post = new THREE.Mesh(teaPostGeo, darkBambooMat);
        post.position.set(Math.cos(a) * 1.92, 1.52, Math.sin(a) * 1.92);
        teaPav.add(post);
      }

      const ringBeam = new THREE.Mesh(teaRingBeamGeo, darkBambooMat);
      ringBeam.rotation.x = Math.PI * 0.5;
      ringBeam.position.y = 2.74;
      teaPav.add(ringBeam);

      const bambooRail = new THREE.Mesh(teaRailGeo, getSharedEnvInkMat('#3c5448', { baseAo: 0.25 }));
      bambooRail.rotation.x = Math.PI * 0.5;
      bambooRail.rotation.z = 0.62;
      bambooRail.position.y = 0.94;
      teaPav.add(bambooRail);

      const thatchRoof = new THREE.Mesh(teaRoofGeo, getThatchRoofMat());
      thatchRoof.position.y = 2.66;
      teaPav.add(thatchRoof);

      const thatchFinial = new THREE.Mesh(teaFinialGeo, darkBambooMat);
      thatchFinial.position.y = 4.26;
      teaPav.add(thatchFinial);

      // 石茶桌 + 青瓷茶壶 + 三座石凳
      const tableLeg = new THREE.Mesh(teaTableLegGeo, mossyStoneMat);
      tableLeg.position.y = 0.58;
      teaPav.add(tableLeg);
      const tableTop = new THREE.Mesh(teaTableTopGeo, paleStoneMat);
      tableTop.position.y = 0.94;
      teaPav.add(tableTop);
      const pot = new THREE.Mesh(teaPotGeo, getSharedEnvInkMat('#668c7e', { baseAo: 0.15, rimWidth: 0.34 }));
      pot.scale.set(1.0, 0.78, 1.0);
      pot.position.set(0.10, 1.08, -0.05);
      teaPav.add(pot);

      for (let s = 0; s < 3; s++) {
        const sa = s * ((Math.PI * 2) / 3) + 0.5;
        const stool = new THREE.Mesh(teaStoolGeo, paleStoneMat);
        stool.position.set(Math.cos(sa) * 1.08, 0.50, Math.sin(sa) * 1.08);
        teaPav.add(stool);
      }
      grp.add(teaPav);

      // 蜿蜒青石汀步小径（自西侧小径引向竹林草亭）
      const stepStoneGeo = markSharedGeo(new THREE.CylinderGeometry(0.46, 0.52, 0.11, 7));
      const stepPts = [
        [-2.7, 0.9], [-3.8, 1.5], [-5.0, 1.8], [-6.2, 1.4],
        [-7.3, 0.7], [-8.4, 0.2], [-9.5, -0.4],
      ];
      for (let i = 0; i < stepPts.length; i++) {
        const sx = pavX + stepPts[i][0], sz = pavZ + stepPts[i][1];
        const st = new THREE.Mesh(stepStoneGeo, i % 2 === 0 ? paleStoneMat : mossyStoneMat);
        st.position.set(sx, terrainHeight(sx, sz) + 0.04, sz);
        st.scale.set(1.12, 1.0, 0.84);
        st.rotation.y = i * 0.65;
        grp.add(st);
      }
    }

    /* 地标 4：墨溪寒潭 (-76, 14) —— 灵潭波纹 + 墨木曲拱古桥 + 预烘焙水墨荷叶 + 有机溪石 + 摇曳垂柳 */
    function buildLandmarkStream() {
      const cx = -76, cz = 14;
      const grp = registerBiomeGroup3D('stream', cx, cz, 88);
      const waterY = terrainHeight(cx, cz) + 0.18;

      pondRippleMat = new THREE.ShaderMaterial({
        vertexShader: getShader('SKY_VERT', FALLBACK_SIMPLE_VERT),
        fragmentShader: POND_RIPPLE_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color(inkHex('#4ca8b0')) },
          uStealth: { value: 0 },
        },
      });
      const pondDisc = new THREE.Mesh(new THREE.PlaneGeometry(13.6, 13.6), pondRippleMat);
      pondDisc.rotation.x = -Math.PI * 0.5;
      pondDisc.position.set(cx, waterY, cz);
      grp.add(pondDisc);

      // 跨水「墨溪木拱桥」（z = 22.5，深胡桃墨木桥面 + 双道弯拱木肋 + 烟朱木栏杆 + 桥头暖灯）
      const bridgeZ = 22.5;
      const bridgeX = streamCenterX(bridgeZ);
      const bridgeBaseY = terrainHeight(bridgeX, bridgeZ) + 0.24;
      const bridgeGroup = new THREE.Group();
      bridgeGroup.position.set(bridgeX, bridgeBaseY, bridgeZ);
      bridgeGroup.rotation.y = 0.16;

      const archDeckGeo = markSharedGeo(createSweptArchBridgeGeo(7.8, 2.42, 1.32, 0.24, 18));
      const archDeck = makeOutlinedMeshSafe(
        archDeckGeo,
        { lit: '#6b5544', mid: '#3f3127', shadow: '#1f1813', rim: '#8f755e', cunfa: 0.62 },
        0
      );
      bridgeGroup.add(archDeck);

      // 桥腹双道深墨承重弯拱木肋 + 烟朱雕花栏杆 + 望柱莲头
      const archRibGeo = markSharedGeo(createSweptBridgeRailGeo(7.6, 1.24, -0.14, 0.11, 18));
      const railTopGeo = markSharedGeo(createSweptBridgeRailGeo(7.5, 1.32, 0.72, 0.068, 18));
      const railMidGeo = markSharedGeo(createSweptBridgeRailGeo(7.5, 1.32, 0.36, 0.044, 18));
      const postGeo = markSharedGeo(new THREE.CylinderGeometry(0.078, 0.095, 0.88, 7));
      const postCapGeo = markSharedGeo(new THREE.SphereGeometry(0.11, 7, 6));
      const brLanternGeo = markSharedGeo(new THREE.SphereGeometry(0.14, 7, 6));
      const brHaloGeo = markSharedGeo(new THREE.PlaneGeometry(0.72, 0.72));

      const darkWoodMat = getSharedEnvInkMat('#2f241d', { dryStrength: 0.36, rimWidth: 0.36, baseAo: 0.42 });
      const vermilionWoodMat = getSharedEnvInkMat('#6e2f24', { dryStrength: 0.30, rimWidth: 0.36, baseAo: 0.32 });
      const capGoldMat = getSharedEnvInkMat('#b08f56', { baseAo: 0.15 });
      const brLanternMat = getSharedBasicMat('#a83422', false, 0.96);
      const brHaloMat = getLanternCandleHaloMat();

      for (const side of [-1, 1]) {
        const rib = new THREE.Mesh(archRibGeo, darkWoodMat);
        rib.position.z = side * 0.94;
        bridgeGroup.add(rib);

        const railTop = new THREE.Mesh(railTopGeo, vermilionWoodMat);
        railTop.position.z = side * 1.12;
        bridgeGroup.add(railTop);

        const railMid = new THREE.Mesh(railMidGeo, darkWoodMat);
        railMid.position.z = side * 1.12;
        bridgeGroup.add(railMid);

        for (let i = 0; i < 7; i++) {
          const t = (i / 6) - 0.5;
          const px = t * 7.3;
          const py = Math.cos(t * Math.PI) * 1.32;
          const rp = new THREE.Mesh(postGeo, i === 0 || i === 6 ? vermilionWoodMat : darkWoodMat);
          rp.position.set(px, py + 0.38, side * 1.12);
          bridgeGroup.add(rp);
          const cap = new THREE.Mesh(postCapGeo, capGoldMat);
          cap.position.set(px, py + 0.86, side * 1.12);
          bridgeGroup.add(cap);
          // 桥顶中柱挂置温暖小红灯
          if (i === 3) {
            const bl = new THREE.Mesh(brLanternGeo, brLanternMat);
            bl.position.set(px, py + 1.06, side * 1.12);
            bridgeGroup.add(bl);
            const bh = new THREE.Mesh(brHaloGeo, brHaloMat);
            bh.position.set(px, py + 1.06, side * 1.12);
            bh.renderOrder = 6;
            bridgeGroup.add(bh);
          }
        }
      }
      grp.add(bridgeGroup);

      // 潭边有机雕琢青墨奇石
      const rocks = [
        { x: cx - 5.5, z: cz - 1.8, sx: 1.65, sy: 1.12, sz: 1.35, seed: 1.2 },
        { x: cx - 3.8, z: cz - 5.4, sx: 1.15, sy: 0.88, sz: 1.25, seed: 3.1 },
        { x: cx + 5.2, z: cz - 2.8, sx: 1.45, sy: 1.02, sz: 1.15, seed: 5.4 },
        { x: cx + 4.8, z: cz + 2.4, sx: 0.98, sy: 0.74, sz: 1.08, seed: 7.7 },
      ];
      for (let i = 0; i < rocks.length; i++) {
        const rk = rocks[i];
        const rockGeo = markSharedGeo(createOrganicRockGeo(1.0, rk.seed));
        const m = new THREE.Mesh(rockGeo, getSharedEnvInkMat('#324442', { cunfaScale: 1.05, dryStrength: 0.46, rimWidth: 0.38, baseAo: 0.56 }));
        m.position.set(rk.x, terrainHeight(rk.x, rk.z) + rk.sy * 0.34, rk.z);
        m.scale.set(rk.sx, rk.sy, rk.sz);
        m.rotation.set(0.12 * i, 0.9 * i, 0.08 * i);
        grp.add(m);
      }

      // 2 株溪畔水墨垂柳
      const willowLeafGeo = markSharedGeo(createBambooLeafGeo());
      const willows = [
        { x: cx - 5.2, z: cz + 2.5, lean: 0.26 },
        { x: cx + 5.5, z: cz - 5.6, lean: -0.24 },
      ];
      for (let i = 0; i < willows.length; i++) {
        const w = willows[i];
        const wg = new THREE.Group();
        wg.position.set(w.x, terrainHeight(w.x, w.z) - 0.1, w.z);

        const trunkGeo = markSharedGeo(createGnarledTrunkGeo(3.8, w.lean * 2.1));
        const trunk = new THREE.Mesh(trunkGeo, getSharedEnvInkMat('#5a4d3f', { cunfaScale: 1.25, dryStrength: 0.40, rimWidth: 0.36, baseAo: 0.52 }));
        wg.add(trunk);

        for (let f = 0; f < 6; f++) {
          const fa = (Math.PI * 2 * f) / 6;
          const pivot = new THREE.Group();
          pivot.position.set(Math.cos(fa) * 1.05 + w.lean * 2.1, 3.62, Math.sin(fa) * 1.05);
          for (let seg = 0; seg < 3; seg++) {
            const frond = new THREE.Mesh(
              willowLeafGeo,
              getSharedBasicMat(seg % 2 === 0 ? '#5c9c7d' : '#407e63', true, 0.92)
            );
            frond.rotation.x = Math.PI + 0.12;
            frond.rotation.y = fa + seg * 0.4;
            frond.position.y = -seg * 0.72;
            frond.scale.set(1.25, 1.35, 1.0);
            pivot.add(frond);
          }
          wg.add(pivot);
          willowFronds.push({ group: grp, pivot, phase: i * 2.1 + f * 0.95 });
        }
        grp.add(wg);
      }

      // 寒潭漂浮预烘焙水墨荷叶与素雅荷花（共享 PlaneGeometry + CanvasTexture）
      lotusPads3d.length = 0;
      const padPlaneGeo = markSharedGeo(new THREE.PlaneGeometry(1.56, 1.56));
      padPlaneGeo.rotateX(-Math.PI * 0.5);
      const inkPadMat = getInkLotusPadMat();
      const petalGeo = markSharedGeo(new THREE.ConeGeometry(0.13, 0.28, 4));
      const petalOuterMat = getSharedBasicMat('#e9ded0', false, 1.0);
      const petalInnerMat = getSharedBasicMat('#d8a8a0', false, 1.0);
      const padSpecs = [
        { dx: -2.8, dz: -1.6, sc: 1.08, bloom: true },
        { dx: -1.6, dz: -2.5, sc: 0.84, bloom: false },
        { dx:  2.4, dz: -2.2, sc: 1.02, bloom: true },
        { dx:  3.4, dz: -1.0, sc: 0.78, bloom: false },
        { dx: -3.5, dz:  1.4, sc: 0.96, bloom: false },
        { dx: -2.1, dz:  2.7, sc: 1.15, bloom: true },
        { dx:  1.6, dz:  2.5, sc: 0.90, bloom: false },
        { dx:  2.9, dz:  1.3, sc: 0.82, bloom: true },
        { dx:  0.2, dz: -0.6, sc: 0.92, bloom: true },
        { dx: -0.8, dz:  1.2, sc: 0.76, bloom: false },
      ];
      for (let i = 0; i < padSpecs.length; i++) {
        const ps = padSpecs[i];
        const px = cx + ps.dx;
        const pz = cz + ps.dz;
        const lg = new THREE.Group();
        const py = waterY + 0.04;
        lg.position.set(px, py, pz);
        lg.rotation.y = i * 1.15;
        const pad = new THREE.Mesh(padPlaneGeo, inkPadMat);
        pad.scale.setScalar(ps.sc);
        pad.renderOrder = 4;
        lg.add(pad);
        if (ps.bloom) {
          for (let p = 0; p < 5; p++) {
            const pa = (Math.PI * 2 * p) / 5;
            const pet = new THREE.Mesh(petalGeo, p % 2 === 0 ? petalOuterMat : petalInnerMat);
            pet.position.set(Math.cos(pa) * 0.12 * ps.sc, 0.14 * ps.sc, Math.sin(pa) * 0.12 * ps.sc);
            pet.rotation.set(Math.sin(pa) * 0.52, -pa, -Math.cos(pa) * 0.52);
            pet.scale.setScalar(ps.sc * 0.88);
            lg.add(pet);
          }
        }
        grp.add(lg);
        lotusPads3d.push({ group: grp, node: lg, baseY: py, phase: i * 0.85 });
      }
    }

    /* 地标 5：太虚石阵 (16, 84) —— 6 座收分太虚符碑方尖柱 + 石门框横梁 + 中央缓缓自转太虚石罗盘 */
    function buildLandmarkPillars() {
      const cx = 16, cz = 84;
      const baseY = terrainHeight(cx, cz);
      const grp = registerBiomeGroup3D('pillars', cx, cz, 88);

      const pedBotGeo = markSharedGeo(new THREE.CylinderGeometry(0.95, 1.12, 0.42, 8));
      const pedTopGeo = markSharedGeo(new THREE.CylinderGeometry(0.76, 0.88, 0.30, 8));
      const obeliskGeo = markSharedGeo(createTaperedObeliskGeo(0.70, 0.34, 4.75));
      const capPyraGeo = markSharedGeo(new THREE.ConeGeometry(0.42, 0.72, 4));
      capPyraGeo.rotateY(Math.PI * 0.25);
      const bandBotGeo = markSharedGeo(new THREE.BoxGeometry(0.98, 0.14, 0.98));
      const bandTopGeo = markSharedGeo(new THREE.BoxGeometry(0.70, 0.14, 0.70));
      const sealGeo = markSharedGeo(new THREE.TorusGeometry(0.95, 0.055, 6, 22));

      const pedDarkMat = getInkWashStoneMat('dark');
      const obeliskMat = getInkWashStoneMat('mid');
      const capStoneMat = getInkWashStoneMat('light');
      const runeGoldMat = getSharedEnvInkMat('#c6a458', { dryStrength: 0.24, rimWidth: 0.34, baseAo: 0.18 });
      const sealGoldMat = getSharedBasicMat('#e0bf6e', false, 0.95);

      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * 2 * i) / 6;
        const px = cx + Math.cos(ang) * 7.6;
        const pz = cz + Math.sin(ang) * 7.6;
        const py = terrainHeight(px, pz);

        const pg = new THREE.Group();
        pg.position.set(px, py, pz);
        pg.rotation.y = -ang;
        pg.scale.setScalar(0.94);

        const ped1 = new THREE.Mesh(pedBotGeo, pedDarkMat);
        ped1.position.y = 0.21;
        pg.add(ped1);
        const ped2 = new THREE.Mesh(pedTopGeo, capStoneMat);
        ped2.position.y = 0.56;
        pg.add(ped2);

        const shaft = new THREE.Mesh(obeliskGeo, obeliskMat);
        shaft.position.y = 0.68;
        pg.add(shaft);

        const bandBot = new THREE.Mesh(bandBotGeo, runeGoldMat);
        bandBot.position.y = 2.05;
        pg.add(bandBot);
        const bandTop = new THREE.Mesh(bandTopGeo, runeGoldMat);
        bandTop.position.y = 4.10;
        pg.add(bandTop);

        const cap = new THREE.Mesh(capPyraGeo, capStoneMat);
        cap.position.y = 5.76;
        pg.add(cap);

        const seal = new THREE.Mesh(sealGeo, sealGoldMat);
        seal.position.y = 6.38;
        pg.add(seal);

        grp.add(pg);
        pillarRings.push({ group: grp, mesh: seal, baseY: 6.38, phase: i * 1.05 });
      }

      // 阵北面向仙镇之「太虚石门框」（双符文门柱 + 沉厚雕石横额与檐顶）
      const archX = cx, archZ = cz - 7.6;
      const archY = terrainHeight(archX, archZ);
      const archGrp = new THREE.Group();
      archGrp.position.set(archX, archY, archZ);
      const archSh = new THREE.Mesh(markSharedGeo(new THREE.PlaneGeometry(8.2, 3.2)), getSoftRectInkShadowMat());
      archSh.rotation.x = -Math.PI * 0.5;
      archSh.position.y = 0.025;
      archSh.renderOrder = 1;
      archGrp.add(archSh);
      const archPierGeo = markSharedGeo(new THREE.BoxGeometry(0.92, 4.45, 0.92));
      const archLintelGeo = markSharedGeo(new THREE.BoxGeometry(5.65, 0.66, 1.08));
      const archCorniceGeo = markSharedGeo(new THREE.BoxGeometry(6.15, 0.26, 1.32));
      const archRuneBarGeo = markSharedGeo(new THREE.BoxGeometry(3.4, 0.14, 1.14));
      for (const side of [-1, 1]) {
        const pb = new THREE.Mesh(pedBotGeo, pedDarkMat);
        pb.position.set(side * 2.15, 0.21, 0);
        archGrp.add(pb);
        const pier = new THREE.Mesh(archPierGeo, obeliskMat);
        pier.position.set(side * 2.15, 2.55, 0);
        archGrp.add(pier);
      }
      const lintel = new THREE.Mesh(archLintelGeo, capStoneMat);
      lintel.position.set(0, 4.95, 0);
      archGrp.add(lintel);
      const cornice = new THREE.Mesh(archCorniceGeo, pedDarkMat);
      cornice.position.set(0, 5.40, 0);
      archGrp.add(cornice);
      const runeBar = new THREE.Mesh(archRuneBarGeo, runeGoldMat);
      runeBar.position.set(0, 4.95, 0);
      archGrp.add(runeBar);
      grp.add(archGrp);

      // 阵心低矮雕石台座 + 缓缓自转「太虚石罗盘」
      const compDais = new THREE.Mesh(
        markSharedGeo(new THREE.CylinderGeometry(3.55, 3.85, 0.22, 16)),
        pedDarkMat
      );
      compDais.position.set(cx, baseY + 0.11, cz);
      grp.add(compDais);

      const compDisc = new THREE.Mesh(
        markSharedGeo(new THREE.PlaneGeometry(6.8, 6.8)),
        getTownMedallionMat()
      );
      compDisc.rotation.x = -Math.PI * 0.5;
      compDisc.position.set(cx, baseY + 0.25, cz);
      compDisc.renderOrder = 4;
      grp.add(compDisc);
      pillarCompassDisc3d = compDisc;
    }

    /* 共享外围三秘境「斧劈皴危崖 + 悬崖虬曲古松 + 山神石龛与祈福朱带」构建器（零每帧分配） */
    function addBiomeMountainDecor3D(grp, cx, cz, cfg) {
      const cragGeoA = markSharedGeo(createAxeCutCragGeo(cfg.seedA));
      const cragGeoB = markSharedGeo(createAxeCutCragGeo(cfg.seedB));
      const matA = getSharedEnvInkMat(cfg.cragColA, { cunfaScale: 0.85, dryStrength: 0.46, rimWidth: 0.38, baseAo: 0.56 });
      const matB = getSharedEnvInkMat(cfg.cragColB, { cunfaScale: 0.92, dryStrength: 0.48, rimWidth: 0.38, baseAo: 0.56 });
      const matC = getSharedEnvInkMat(cfg.cragColC, { cunfaScale: 0.88, dryStrength: 0.44, rimWidth: 0.36, baseAo: 0.52 });

      // 1. 三组层叠「斧劈皴山石」岩群
      const cragClusters = cfg.crags || [];
      for (let i = 0; i < cragClusters.length; i++) {
        const cl = cragClusters[i];
        const rx = cx + cl.dx, rz = cz + cl.dz;
        const ry = terrainHeight(rx, rz);
        const cg = new THREE.Group();
        cg.position.set(rx, ry - 0.15, rz);
        cg.rotation.y = cl.ry || 0;

        const main = new THREE.Mesh(cragGeoA, matA);
        main.scale.set(1.35 * cl.sc, 1.48 * cl.sc, 1.05 * cl.sc);
        cg.add(main);

        const flank1 = new THREE.Mesh(cragGeoB, matB);
        flank1.position.set(1.15 * cl.sc, -0.08, 0.42 * cl.sc);
        flank1.scale.set(0.95 * cl.sc, 0.96 * cl.sc, 0.85 * cl.sc);
        flank1.rotation.set(0.08, 0.85, -0.14);
        cg.add(flank1);

        const flank2 = new THREE.Mesh(cragGeoB, matC);
        flank2.position.set(-1.02 * cl.sc, -0.10, -0.35 * cl.sc);
        flank2.scale.set(0.84 * cl.sc, 0.72 * cl.sc, 0.78 * cl.sc);
        flank2.rotation.set(-0.08, -1.1, 0.16);
        cg.add(flank2);
        grp.add(cg);
      }

      // 2. 两株崖畔「悬崖古松」（遒劲横斜曲干 + 预烘焙松针扇簇）
      const cliffTrunkGeo = markSharedGeo(createGnarledTrunkGeo(3.5, 0.78));
      const cliffBranchGeo = markSharedGeo(createGnarledTrunkGeo(1.7, 0.36));
      const cliffFanGeo = markSharedGeo(new THREE.PlaneGeometry(2.55, 1.80));
      const cliffTrunkMat = getSharedEnvInkMat('#2d251f', { cunfaScale: 1.25, dryStrength: 0.42, rimWidth: 0.38, baseAo: 0.52 });
      const cliffFanMat = getPineNeedleFanMat(cfg.pineTint || '#ffffff');
      const pineSpots = cfg.pines || [];
      for (let i = 0; i < pineSpots.length; i++) {
        const pn = pineSpots[i];
        const px = cx + pn.dx, pz = cz + pn.dz;
        const pg = new THREE.Group();
        pg.position.set(px, terrainHeight(px, pz) - 0.12, pz);
        pg.rotation.y = pn.ry || 0;
        pg.scale.setScalar(pn.sc || 0.95);

        pg.add(new THREE.Mesh(cliffTrunkGeo, cliffTrunkMat));
        const br = new THREE.Mesh(cliffBranchGeo, cliffTrunkMat);
        br.position.set(0.45, 2.35, 0.08);
        br.rotation.set(0.14, 0.3, 0.95);
        br.scale.setScalar(0.82);
        pg.add(br);

        const fPos = [
          { x: 1.25, y: 2.85, z:  0.15, sc: 0.95, rx: -0.40, ry:  0.2 },
          { x: 0.25, y: 3.55, z: -0.10, sc: 1.10, rx: -0.44, ry: -0.5 },
          { x: -0.68, y: 3.12, z:  0.28, sc: 0.84, rx: -0.36, ry:  1.1 },
        ];
        for (let k = 0; k < fPos.length; k++) {
          const fp = fPos[k];
          const f1 = new THREE.Mesh(cliffFanGeo, cliffFanMat);
          f1.position.set(fp.x, fp.y, fp.z);
          f1.rotation.set(fp.rx, fp.ry, 0);
          f1.scale.setScalar(fp.sc);
          f1.renderOrder = 5;
          pg.add(f1);
          const fTop = new THREE.Mesh(cliffFanGeo, cliffFanMat);
          fTop.position.set(fp.x, fp.y + 0.06, fp.z);
          fTop.rotation.set(-Math.PI * 0.44, fp.ry + 0.7, 0);
          fTop.scale.setScalar(fp.sc * 0.9);
          fTop.renderOrder = 5;
          pg.add(fTop);
        }
        grp.add(pg);
      }

      // 3. 一座「山神石龛」（水墨石坛 + 粉墙石龛 + 泼墨翘角瓦顶 + 飘拂朱红祈福丝带 + 落地柔影）
      if (cfg.shrine) {
        const sx = cx + cfg.shrine.dx, sz = cz + cfg.shrine.dz;
        const shg = new THREE.Group();
        shg.position.set(sx, terrainHeight(sx, sz) - 0.04, sz);
        shg.rotation.y = cfg.shrine.ry || 0;

        const shShadow = new THREE.Mesh(markSharedGeo(new THREE.PlaneGeometry(3.8, 3.2)), getSoftRectInkShadowMat());
        shShadow.rotation.x = -Math.PI * 0.5;
        shShadow.position.y = 0.065;
        shShadow.renderOrder = 1;
        shg.add(shShadow);

        const shBase1 = new THREE.Mesh(markSharedGeo(new THREE.BoxGeometry(2.15, 0.34, 1.75)), getInkWashStoneMat('dark'));
        shBase1.position.y = 0.17;
        shg.add(shBase1);
        const shBase2 = new THREE.Mesh(markSharedGeo(new THREE.BoxGeometry(1.75, 0.24, 1.42)), getInkWashStoneMat('mid'));
        shBase2.position.y = 0.46;
        shg.add(shBase2);
        const shBody = new THREE.Mesh(markSharedGeo(new THREE.BoxGeometry(1.38, 1.38, 1.10)), getInkWashWallMat());
        shBody.position.y = 1.26;
        shg.add(shBody);
        const shNiche = new THREE.Mesh(markSharedGeo(new THREE.BoxGeometry(0.76, 0.92, 0.22)), getSharedBasicMat('#1e1c1a', false, 1.0));
        shNiche.position.set(0, 1.20, 0.48);
        shg.add(shNiche);

        // 龛内一豆暖琥珀祈福灯火
        const shCandle = new THREE.Mesh(markSharedGeo(new THREE.OctahedronGeometry(0.12, 0)), getSharedBasicMat('#e6ac4c', false, 0.96));
        shCandle.position.set(0, 1.06, 0.54);
        shg.add(shCandle);
        const shHalo = new THREE.Mesh(markSharedGeo(new THREE.PlaneGeometry(0.76, 0.76)), getLanternCandleHaloMat());
        shHalo.position.set(0, 1.08, 0.58);
        shHalo.renderOrder = 6;
        shg.add(shHalo);

        // 迷你宋式翘角墨瓦龛顶
        const shRoof = new THREE.Mesh(markSharedGeo(createPavilionRoofGeo(1.18, 0.98, 0.68, 0.38)), getInkTileRoofMat('#dce2df'));
        shRoof.position.y = 1.92;
        shg.add(shRoof);

        // 龛侧两缕随风飘拂之「朱红祈福丝带」
        const ribGeo = markSharedGeo(new THREE.PlaneGeometry(0.14, 0.96));
        ribGeo.translate(0, -0.48, 0);
        const ribMat = getSharedBasicMat('#b03022', true, 0.94);
        for (const side of [-1, 1]) {
          const rib = new THREE.Mesh(ribGeo, ribMat);
          rib.position.set(side * 0.96, 1.98, 0.56);
          rib.renderOrder = 5;
          shg.add(rib);
          shrineRibbons3d.push({ group: grp, mesh: rib, phase: cfg.seedA + side * 1.3 });
        }
        grp.add(shg);
      }
    }

    /* 地标 6：落霞赤谷 (88, -76) —— 斧劈赤墨危崖、悬崖焦墨松、山神石龛与炽焰余烬阵环 */
    function buildLandmarkCrimson() {
      const cx = 88, cz = -76;
      const grp = registerBiomeGroup3D('crimson', cx, cz, 88);
      const baseY = terrainHeight(cx, cz);

      // 炽焰余烬阵环
      const emberRing = new THREE.Mesh(
        markSharedGeo(new THREE.RingGeometry(4.2, 6.2, 24)),
        getSharedBasicMat('#c94a2e', true, 0.42)
      );
      emberRing.rotation.x = -Math.PI * 0.5;
      emberRing.position.set(cx, baseY + 0.12, cz);
      grp.add(emberRing);

      // 6 座赤墨岩峰与玄曜石碑
      const cragGeo = markSharedGeo(createSculptedMonolithGeo(3.4));
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6 + 0.28;
        const r = 6.4 + (i % 2) * 2.2;
        const rx = cx + Math.cos(a) * r;
        const rz = cz + Math.sin(a) * r;
        const ry = terrainHeight(rx, rz);
        const col = i % 2 === 0 ? '#6e362c' : '#3a292d';
        const crag = new THREE.Mesh(cragGeo, getSharedEnvInkMat(col, { cunfaScale: 0.9, dryStrength: 0.46, rimWidth: 0.38, baseAo: 0.54 }));
        crag.position.set(rx, ry + 1.4, rz);
        crag.scale.set(1.15 + (i % 3) * 0.25, 1.15 + (i % 2) * 0.55, 0.95);
        crag.rotation.set((i % 2 ? 0.14 : -0.12), a, 0.12);
        grp.add(crag);
      }

      // 中心赤炎黑曜巨石 + 悬浮火晶
      const coreMono = new THREE.Mesh(cragGeo, getSharedEnvInkMat('#452422', { cunfaScale: 0.85, dryStrength: 0.48, rimWidth: 0.40, baseAo: 0.56 }));
      coreMono.position.set(cx, baseY + 1.85, cz);
      coreMono.scale.set(1.4, 1.75, 1.25);
      grp.add(coreMono);

      const emberOrb = new THREE.Mesh(
        markSharedGeo(new THREE.OctahedronGeometry(0.68, 0)),
        getSharedBasicMat('#f0823c', false, 0.94)
      );
      emberOrb.position.set(cx, baseY + 5.2, cz);
      grp.add(emberOrb);
      pillarRings.push({ group: grp, mesh: emberOrb, baseY: baseY + 5.2, phase: 2.4 });

      // 斧劈赤墨危崖 + 悬崖焦墨松 + 山神石龛
      addBiomeMountainDecor3D(grp, cx, cz, {
        seedA: 1.7, seedB: 4.3,
        cragColA: '#4d2420', cragColB: '#2b1b1d', cragColC: '#6b362b',
        pineTint: '#c8bfb5',
        crags: [
          { dx: -9.8, dz: -4.2, sc: 1.15, ry:  0.4 },
          { dx:  9.6, dz: -5.5, sc: 1.22, ry: -0.7 },
          { dx:  2.8, dz: -10.4, sc: 1.10, ry: 1.4 },
        ],
        pines: [
          { dx: -8.6, dz:  4.8, sc: 0.96, ry:  0.55 },
          { dx:  8.8, dz:  4.2, sc: 0.92, ry: -2.35 },
        ],
        shrine: { dx: -4.6, dz: 8.6, ry: 0.35 },
      });
    }

    /* 地标 7：玄霜雪峰 (-86, -74) —— 苍蓝寒霜冰尖 + 斧劈雪崖 + 披霜古松 + 山神石龛 */
    function buildLandmarkFrost() {
      const cx = -86, cz = -74;
      const grp = registerBiomeGroup3D('frost', cx, cz, 88);
      const baseY = terrainHeight(cx, cz);

      const frostDisc = new THREE.Mesh(
        markSharedGeo(new THREE.CircleGeometry(7.8, 20)),
        getSharedBasicMat('#b9d4e8', true, 0.36)
      );
      frostDisc.rotation.x = -Math.PI * 0.5;
      frostDisc.position.set(cx, baseY + 0.10, cz);
      grp.add(frostDisc);

      const spireGeo = markSharedGeo(new THREE.ConeGeometry(1.1, 5.4, 5));
      for (let i = 0; i < 7; i++) {
        const a = (Math.PI * 2 * i) / 7;
        const r = i === 0 ? 0.4 : (5.8 + (i % 2) * 2.2);
        const fx = cx + Math.cos(a) * r;
        const fz = cz + Math.sin(a) * r;
        const fy = terrainHeight(fx, fz);
        const scY = i === 0 ? 1.35 : (0.78 + (i % 3) * 0.24);
        const spire = new THREE.Mesh(
          spireGeo,
          getSharedEnvInkMat(i % 2 === 0 ? '#9ab8cf' : '#5f7e9c', { cunfaScale: 0.95, dryStrength: 0.38, rimWidth: 0.38, baseAo: 0.48, rimHex: '#f5f8fc' })
        );
        spire.position.set(fx, fy + 2.4 * scY, fz);
        spire.scale.set(i === 0 ? 1.25 : 0.85, scY, i === 0 ? 1.25 : 0.85);
        spire.rotation.set((i % 2 ? 0.1 : -0.08), a, (i % 3 - 1) * 0.1);
        grp.add(spire);
      }

      const frostRing = new THREE.Mesh(
        markSharedGeo(new THREE.TorusGeometry(1.5, 0.07, 5, 18)),
        getSharedBasicMat('#d8eefc', false, 0.92)
      );
      frostRing.position.set(cx, baseY + 5.8, cz);
      grp.add(frostRing);
      pillarRings.push({ group: grp, mesh: frostRing, baseY: baseY + 5.8, phase: 4.1 });

      // 斧劈玄霜冷崖 + 披霜崖松 + 祈福山神石龛
      addBiomeMountainDecor3D(grp, cx, cz, {
        seedA: 2.9, seedB: 6.1,
        cragColA: '#4a6275', cragColB: '#2d3f4f', cragColC: '#9ab4c8',
        pineTint: '#cfe2ec',
        crags: [
          { dx: -9.6, dz: -4.8, sc: 1.18, ry:  0.6 },
          { dx:  9.4, dz: -4.4, sc: 1.12, ry: -0.9 },
          { dx: -1.8, dz: -10.2, sc: 1.24, ry: 0.2 },
        ],
        pines: [
          { dx: -8.2, dz:  5.4, sc: 0.94, ry:  0.8 },
          { dx:  8.6, dz:  5.0, sc: 0.98, ry: -2.1 },
        ],
        shrine: { dx: 4.8, dz: 8.6, ry: -0.38 },
      });
    }

    /* 地标 8：青莲秘境 (-74, 82) —— 巨型水墨青莲圣坛 + 斧劈青黛岩 + 崖畔古松 + 山神石龛 */
    function buildLandmarkLotus() {
      const cx = -74, cz = 82;
      const grp = registerBiomeGroup3D('lotus', cx, cz, 88);
      const baseY = terrainHeight(cx, cz);

      // 翡翠水池底座
      const poolDisc = new THREE.Mesh(
        markSharedGeo(new THREE.CircleGeometry(8.5, 22)),
        getSharedBasicMat('#3f7868', true, 0.46)
      );
      poolDisc.rotation.x = -Math.PI * 0.5;
      poolDisc.position.set(cx, baseY + 0.08, cz);
      grp.add(poolDisc);

      // 莲台中心玉座
      const dais = new THREE.Mesh(
        markSharedGeo(new THREE.CylinderGeometry(2.8, 3.4, 0.65, 10)),
        getSharedEnvInkMat('#dfd9c8', { cunfaScale: 1.0, dryStrength: 0.32, rimWidth: 0.36, baseAo: 0.44 })
      );
      dais.position.set(cx, baseY + 0.35, cz);
      grp.add(dais);

      // 8 瓣巨型青墨莲瓣环绕圣坛
      const petalGeo = markSharedGeo(new THREE.ConeGeometry(1.15, 3.2, 5));
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        const petal = new THREE.Mesh(
          petalGeo,
          getSharedEnvInkMat(i % 2 === 0 ? '#5c9c87' : '#e0ece4', { doubleSide: true, cunfaScale: 1.1, dryStrength: 0.28, rimWidth: 0.38, baseAo: 0.42 })
        );
        petal.position.set(cx + Math.cos(a) * 3.8, baseY + 1.15, cz + Math.sin(a) * 3.8);
        petal.rotation.set(0, -a, -0.58);
        petal.scale.set(0.95, 1.0, 0.42);
        grp.add(petal);
      }

      // 4 盏悬浮碧玉灵灯
      const lampGeo = markSharedGeo(new THREE.OctahedronGeometry(0.38, 0));
      for (let i = 0; i < 4; i++) {
        const a = (Math.PI * 2 * i) / 4 + 0.4;
        const lamp = new THREE.Mesh(lampGeo, getSharedBasicMat('#96f0d0', false, 0.94));
        const ly = baseY + 3.2 + (i % 2) * 0.6;
        lamp.position.set(cx + Math.cos(a) * 6.2, ly, cz + Math.sin(a) * 6.2);
        grp.add(lamp);
        pillarRings.push({ group: grp, mesh: lamp, baseY: ly, phase: 1.1 + i * 1.4 });
      }

      // 斧劈青黛幽崖 + 崖畔古松 + 山神石龛
      addBiomeMountainDecor3D(grp, cx, cz, {
        seedA: 5.2, seedB: 8.4,
        cragColA: '#263d37', cragColB: '#192925', cragColC: '#426158',
        pineTint: '#dcebe4',
        crags: [
          { dx: -10.2, dz:  4.2, sc: 1.14, ry:  0.5 },
          { dx:   9.8, dz:  5.0, sc: 1.18, ry: -0.8 },
          { dx:  -2.2, dz: 10.6, sc: 1.12, ry:  1.1 },
        ],
        pines: [
          { dx: -9.4, dz: -5.2, sc: 0.98, ry:  0.4 },
          { dx:  9.2, dz: -4.8, sc: 0.94, ry: -2.4 },
        ],
        shrine: { dx: 5.2, dz: -8.8, ry: 2.82 },
      });
    }

    /* 七座宋代风化「地界石碑」：立于七大野外秘境面向仙镇之疆界入口 (dist_from_landmark ≈ 28) */
    function buildRegionBoundarySteles3D() {
      const baseBotGeo = markSharedGeo(new THREE.BoxGeometry(1.78, 0.36, 1.06));
      const baseTopGeo = markSharedGeo(new THREE.BoxGeometry(1.38, 0.24, 0.78));
      const slabGeo = markSharedGeo(createTaperedObeliskGeo(0.62, 0.44, 2.85));
      const capGeo = markSharedGeo(new THREE.CylinderGeometry(0.28, 0.72, 0.42, 4));
      capGeo.rotateY(Math.PI * 0.25);
      const mossRimGeo = markSharedGeo(new THREE.BoxGeometry(1.06, 0.10, 0.62));
      const inlayGeo = markSharedGeo(new THREE.BoxGeometry(0.14, 1.72, 0.48));
      const shadowGeo = markSharedGeo(new THREE.PlaneGeometry(3.2, 2.4));
      shadowGeo.rotateX(-Math.PI * 0.5);

      const baseMat = getInkWashStoneMat('dark');
      const slabMat = getInkWashStoneMat('mid');
      const capMat = getInkWashStoneMat('dark');
      const mossMat = getSharedEnvInkMat('#345244', { dryStrength: 0.36, rimWidth: 0.36, baseAo: 0.24 });
      const shadowMat = getSoftRectInkShadowMat();

      for (let i = 0; i < REGION_BOUNDARY_STELES.length; i++) {
        const st = REGION_BOUNDARY_STELES[i];
        const stg = new THREE.Group();
        stg.position.set(st.x, terrainHeight(st.x, st.z) - 0.04, st.z);
        stg.rotation.y = st.ry;

        const sh = new THREE.Mesh(shadowGeo, shadowMat);
        sh.position.y = 0.065;
        sh.renderOrder = 1;
        stg.add(sh);

        const b1 = new THREE.Mesh(baseBotGeo, baseMat);
        b1.position.y = 0.18;
        stg.add(b1);

        const b2 = new THREE.Mesh(baseTopGeo, slabMat);
        b2.position.y = 0.46;
        stg.add(b2);

        const slab = new THREE.Mesh(slabGeo, slabMat);
        slab.position.y = 0.54;
        slab.scale.set(1.18, 1.0, 0.52);
        stg.add(slab);

        const moss = new THREE.Mesh(mossRimGeo, mossMat);
        moss.position.y = 3.36;
        stg.add(moss);

        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.y = 3.58;
        cap.scale.set(1.18, 0.92, 0.72);
        stg.add(cap);

        const inlay = new THREE.Mesh(inlayGeo, getSharedBasicMat(st.color || '#2b6b5c', false, 0.92));
        inlay.position.set(0, 1.98, 0.02);
        stg.add(inlay);

        const plaque = makeTownPlaqueSprite(st.name, st.tierTag, st.color);
        if (plaque) {
          plaque.position.set(0, 4.55, 0);
          plaque.scale.set(3.25, 0.96, 1);
          stg.add(plaque);
        }

        scene.add(stg);
      }
    }

    /* 野外奇遇探索点 3D 轻量雕塑（古剑碑 / 聚灵灵泉 / 秘境古箱），走近自动采集并刷新光环 */
    function buildExplorePois3D() {
      const steleGeo = markSharedGeo(new THREE.BoxGeometry(0.76, 2.2, 0.34));
      const springGeo = markSharedGeo(new THREE.CylinderGeometry(1.15, 1.35, 0.36, 10));
      const chestGeo = markSharedGeo(new THREE.BoxGeometry(1.25, 0.85, 0.88));
      const auraGeo = markSharedGeo(new THREE.TorusGeometry(1.35, 0.06, 5, 18));
      const orbGeo = markSharedGeo(new THREE.OctahedronGeometry(0.28, 0));

      for (let i = 0; i < explorePois.length; i++) {
        const poi = explorePois[i];
        if (poi.isTownBuilding) continue;
        const grp = new THREE.Group();
        const py = terrainHeight(poi.x, poi.z);
        grp.position.set(poi.x, py, poi.z);

        let bodyMesh;
        if (poi.kind === 'stele') {
          bodyMesh = new THREE.Mesh(steleGeo, getSharedEnvInkMat('#69716f', { cunfaScale: 1.15, dryStrength: 0.40, rimWidth: 0.38, baseAo: 0.50 }));
          bodyMesh.position.y = 1.1;
        } else if (poi.kind === 'spring') {
          bodyMesh = new THREE.Mesh(springGeo, getSharedEnvInkMat('#4a91a8', { cunfaScale: 1.1, dryStrength: 0.32, rimWidth: 0.36, baseAo: 0.42 }));
          bodyMesh.position.y = 0.2;
        } else {
          bodyMesh = new THREE.Mesh(chestGeo, getSharedEnvInkMat('#b07e2d', { cunfaScale: 1.15, dryStrength: 0.34, rimWidth: 0.36, baseAo: 0.46 }));
          bodyMesh.position.y = 0.45;
        }
        grp.add(bodyMesh);

        const auraRing = new THREE.Mesh(auraGeo, getSharedBasicMat(poi.color || '#d4a644', false, 0.88));
        auraRing.rotation.x = Math.PI * 0.5;
        auraRing.position.y = 0.18;
        grp.add(auraRing);

        const floatOrb = new THREE.Mesh(orbGeo, getSharedBasicMat('#ffe48a', false, 0.96));
        floatOrb.position.y = poi.kind === 'stele' ? 2.55 : 1.55;
        grp.add(floatOrb);

        scene.add(grp);
        explorePoiMeshes3d.push({
          poi,
          group: grp,
          auraRing,
          floatOrb,
          baseOrbY: floatOrb.position.y,
          phase: i * 1.35,
        });
      }
    }

    /* 泼墨点景：苍劲 S 曲水墨古松（环绕青云仙镇外缘与山海边界 r=22..100，共享材质锁定 60fps） */
    function buildScenicPines() {
      const cloudGeos = [
        markSharedGeo(createOrganicFoliageCloudGeo(1.2)),
        markSharedGeo(createOrganicFoliageCloudGeo(3.7)),
        markSharedGeo(createOrganicFoliageCloudGeo(6.4)),
      ];
      const trunkGeo = markSharedGeo(createGnarledTrunkGeo(4.4, 0.55));
      const branchGeo = markSharedGeo(createGnarledTrunkGeo(2.0, 0.30));
      const trunkMat = getSharedEnvInkMat('#342a22', { cunfaScale: 1.2, dryStrength: 0.44, rimWidth: 0.38, baseAo: 0.54 });
      const crownMats = [
        getSharedEnvInkMat('#253631', { cunfaScale: 1.05, dryStrength: 0.44, rimWidth: 0.42, baseAo: 0.26 }),
        getSharedEnvInkMat('#30443d', { cunfaScale: 1.05, dryStrength: 0.42, rimWidth: 0.40, baseAo: 0.24 }),
        getSharedEnvInkMat('#1c2a27', { cunfaScale: 1.10, dryStrength: 0.46, rimWidth: 0.44, baseAo: 0.28 }),
      ];

      const pines = [
        // 仙镇外环四隅迎客松（避开亭阁 ±11,±10 与四方山门 ±16）
        { x:  19.5, z: -19.5, sc: 1.08, lean:  0.30 },
        { x: -19.5, z: -19.5, sc: 1.02, lean: -0.28 },
        { x:  19.8, z:  19.2, sc: 1.05, lean:  0.26 },
        { x: -19.8, z:  19.6, sc: 0.98, lean: -0.26 },
        // 中景古道沿途点景松（避开七道古道与支径）
        { x:  32.0, z: -46.0, sc: 1.15, lean:  0.32 },
        { x: -34.0, z: -46.0, sc: 1.08, lean: -0.32 },
        { x:  44.0, z:  34.0, sc: 1.14, lean:  0.28 },
        { x: -18.0, z:  46.0, sc: 1.08, lean: -0.28 },
        // 外环山麓古松（靠近 WORLD_RADIUS=148，绝不穿插 7 大外围秘境）
        { x: 134.0, z: -18.0, sc: 1.32, lean:  0.24 },
        { x: 122.0, z:  66.0, sc: 1.28, lean: -0.26 },
        { x:  66.0, z: 124.0, sc: 1.26, lean:  0.28 },
        { x: -28.0, z: 136.0, sc: 1.30, lean: -0.24 },
        { x: -134.0, z:  42.0, sc: 1.28, lean:  0.26 },
        { x: -136.0, z: -28.0, sc: 1.26, lean: -0.28 },
        { x: -44.0, z: -134.0, sc: 1.34, lean:  0.22 },
        { x:  44.0, z: -134.0, sc: 1.32, lean: -0.24 },
        { x: 110.0, z: -86.0, sc: 1.26, lean:  0.24 },
        { x: -110.0, z: -86.0, sc: 1.26, lean: -0.24 },
      ];

      for (let i = 0; i < pines.length; i++) {
        const pn = pines[i];
        const pg = new THREE.Group();
        pg.position.set(pn.x, terrainHeight(pn.x, pn.z) - 0.14, pn.z);
        pg.scale.setScalar(pn.sc);
        pg.rotation.y = pn.lean > 0 ? 0 : Math.PI;

        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        pg.add(trunk);

        const b1 = new THREE.Mesh(branchGeo, trunkMat);
        b1.position.set(0.35, 2.55, 0.12);
        b1.rotation.set(0.22, 0.4, 0.72);
        b1.scale.setScalar(0.75);
        pg.add(b1);

        const puffs = [
          { dx: -0.95, dy: 3.40, dz: 0.45,  sx: 1.55, sy: 1.12, sz: 1.32, shade: 0 },
          { dx:  1.15, dy: 3.72, dz: -0.40, sx: 1.65, sy: 1.10, sz: 1.38, shade: 1 },
          { dx:  0.10, dy: 4.35, dz: 0.05,  sx: 2.05, sy: 1.22, sz: 1.72, shade: 0 },
          { dx: -0.25, dy: 3.92, dz: -0.58, sx: 1.62, sy: 1.16, sz: 1.42, shade: 2 },
        ];
        for (let k = 0; k < puffs.length; k++) {
          const pd = puffs[k];
          const crown = new THREE.Mesh(cloudGeos[(i + k) % cloudGeos.length], crownMats[pd.shade]);
          crown.position.set(pd.dx, pd.dy, pd.dz);
          crown.rotation.y = (i * 1.1 + k * 0.85);
          crown.scale.set(pd.sx, pd.sy, pd.sz);
          pg.add(crown);
        }
        scene.add(pg);
      }
    }

    /* 高俯视战区宋画点景：青石界碑与散落太湖苔石簇（共享几何体与材质，锁定 60fps） */
    function createShrineGateRoofGeo() {
      const geo = new THREE.BoxGeometry(4.65, 0.34, 0.78, 10, 2, 2);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        let z = pos.getZ(i);
        const nx = Math.abs(x) / 2.325;
        const nz = Math.abs(z) / 0.39;
        const eaveLift = Math.pow(nx, 2.3) * 0.28;
        const ridgeLift = (1.0 - nz) * 0.22 * (1.0 - nx * 0.22);
        if (y > 0) {
          y = y * 0.65 + ridgeLift + eaveLift;
          z *= (1.0 - 0.16 * (1.0 - nz));
        } else {
          y = y * 0.55 + eaveLift * 0.72;
          z *= (1.0 + 0.12 * nx);
        }
        pos.setXYZ(i, x, y, z);
      }
      geo.computeVertexNormals();
      return geo;
    }

    function buildIsometricFieldProps() {
      // 1. 路旁风化青石界碑（沿四向古道引导前往外围七大秘境）
      const markerGeo = markSharedGeo(createSculptedMonolithGeo(2.8));
      const markerMat = getSharedEnvInkMat('#737169', { cunfaScale: 1.15, dryStrength: 0.42, rimWidth: 0.38, baseAo: 0.52 });
      const markers = [
        { x:  3.4,  z: -34.0, ry: 0.2 },
        { x: -3.4,  z: -50.0, ry: -0.3 },
        { x: 30.0,  z: -6.8,  ry: 1.2 },
        { x: 48.0,  z: -11.8, ry: 1.5 },
        { x: -30.5, z:  3.6,  ry: -1.1 },
        { x: -48.0, z:  10.8, ry: -1.4 },
        { x:  2.2,  z: 34.0,  ry: 0.3 },
        { x: 10.2,  z: 50.0,  ry: -0.2 },
        { x: 42.0,  z: -34.0, ry: 0.8 },
        { x: -42.0, z: -34.0, ry: -0.8 },
        { x: -36.0, z:  38.0, ry: -2.2 },
      ];
      for (let i = 0; i < markers.length; i++) {
        const mk = markers[i];
        const m = new THREE.Mesh(markerGeo, markerMat);
        m.position.set(mk.x, terrainHeight(mk.x, mk.z) + 0.56, mk.z);
        m.scale.set(0.44, 0.42, 0.38);
        m.rotation.set(0.06 * (i % 2 ? 1 : -1), mk.ry, 0.05 * (i % 3 - 1));
        scene.add(m);
      }

      // 2. 散落太湖苔石簇（避开青云仙镇内广场 r > 20，强化宋画山石肌理）
      const rockGeos = [
        markSharedGeo(createOrganicRockGeo(1.0, 1.9)),
        markSharedGeo(createOrganicRockGeo(1.0, 4.3)),
        markSharedGeo(createOrganicRockGeo(1.0, 7.1)),
      ];
      const rockMatA = getSharedEnvInkMat('#344542', { cunfaScale: 1.05, dryStrength: 0.46, rimWidth: 0.38, baseAo: 0.56 });
      const rockMatB = getSharedEnvInkMat('#253130', { cunfaScale: 1.10, dryStrength: 0.48, rimWidth: 0.40, baseAo: 0.58 });
      const boulderClusters = [
        { x: -10.5, z: -24.0, sc: 1.12 },
        { x:  11.0, z: -26.5, sc: 1.08 },
        { x:  24.0, z: -12.8, sc: 1.14 },
        { x:  26.5, z:   9.2, sc: 1.06 },
        { x: -24.8, z:  -9.5, sc: 1.16 },
        { x: -23.5, z:  14.8, sc: 1.04 },
        { x: -10.4, z:  25.5, sc: 1.10 },
        { x:  13.8, z:  27.0, sc: 1.08 },
        { x:  34.0, z: -40.0, sc: 1.28 },
        { x: -34.0, z: -38.0, sc: 1.24 },
        { x:  36.0, z:  38.0, sc: 1.22 },
        { x: -32.0, z:  42.0, sc: 1.20 },
      ];
      for (let i = 0; i < boulderClusters.length; i++) {
        const bc = boulderClusters[i];
        const by = terrainHeight(bc.x, bc.z);
        const cg = new THREE.Group();
        cg.position.set(bc.x, by, bc.z);

        const mainR = new THREE.Mesh(rockGeos[i % rockGeos.length], rockMatA);
        mainR.scale.set(1.22 * bc.sc, 0.78 * bc.sc, 1.02 * bc.sc);
        mainR.position.set(0, 0.28 * bc.sc, 0);
        mainR.rotation.y = i * 1.1;
        cg.add(mainR);

        const subR = new THREE.Mesh(rockGeos[(i + 1) % rockGeos.length], rockMatB);
        subR.scale.set(0.76 * bc.sc, 0.52 * bc.sc, 0.68 * bc.sc);
        subR.position.set(0.95 * bc.sc, 0.16 * bc.sc, 0.55 * bc.sc);
        subR.rotation.y = i * 1.7 + 0.8;
        cg.add(subR);

        scene.add(cg);
      }
    }

    /* 一次性铺设落地「泼墨底晕 + 焦墨苔点簇」共享贴花（零每帧分配，令所有亭阁、古松、竹丛、巨岩与石碑浑然扎根宣纸） */
    function buildGroundedSplashDecals3D() {
      const decalGeo = markSharedGeo(new THREE.PlaneGeometry(1, 1));
      decalGeo.rotateX(-Math.PI * 0.5);
      const specs = [
        // 青云仙镇四角亭阁、庭院松与城墙外缘湿墨底晕
        { x: -11.0, z: -10.0, sx: 11.5, sz: 10.5, ry: 0.2,  v: 'pine' },
        { x:  11.0, z: -10.0, sx: 11.5, sz: 10.5, ry: 1.4,  v: 'pine' },
        { x: -11.0, z:  10.0, sx: 11.5, sz: 10.5, ry: 2.5,  v: 'pine' },
        { x:  11.0, z:  10.0, sx: 11.5, sz: 10.5, ry: 0.8,  v: 'indigo' },
        { x:  19.5, z: -19.5, sx: 9.2,  sz: 8.4,  ry: 0.5,  v: 'pine' },
        { x: -19.5, z: -19.5, sx: 9.0,  sz: 8.2,  ry: 1.8,  v: 'pine' },
        { x:  19.8, z:  19.2, sx: 9.2,  sz: 8.6,  ry: 2.7,  v: 'pine' },
        { x: -19.8, z:  19.6, sx: 8.8,  sz: 8.2,  ry: 3.9,  v: 'pine' },
        { x:   0.0, z: -22.0, sx: 13.5, sz: 13.5, ry: 0.4,  v: 'charcoal' },
        // 散落太湖苔石簇与古道松根
        { x: -10.5, z: -24.0, sx: 6.4,  sz: 5.6,  ry: 0.7,  v: 'pine' },
        { x:  11.0, z: -26.5, sx: 6.2,  sz: 5.4,  ry: 1.6,  v: 'pine' },
        { x:  24.0, z: -12.8, sx: 6.8,  sz: 5.8,  ry: 2.1,  v: 'jade' },
        { x:  26.5, z:   9.2, sx: 6.2,  sz: 5.6,  ry: 0.4,  v: 'pine' },
        { x: -24.8, z:  -9.5, sx: 6.6,  sz: 5.8,  ry: 1.9,  v: 'indigo' },
        { x: -23.5, z:  14.8, sx: 6.2,  sz: 5.4,  ry: 2.9,  v: 'indigo' },
        { x:  32.0, z: -46.0, sx: 9.0,  sz: 8.2,  ry: 0.9,  v: 'pine' },
        { x: -34.0, z: -46.0, sx: 8.8,  sz: 8.0,  ry: 2.3,  v: 'pine' },
        { x:  44.0, z:  34.0, sx: 8.6,  sz: 7.8,  ry: 1.2,  v: 'jade' },
        { x: -18.0, z:  46.0, sx: 8.6,  sz: 7.8,  ry: 3.1,  v: 'charcoal' },
        // 幽篁竹海竹林根脚泼墨底晕
        { x:  72.3, z: -13.8, sx: 12.0, sz: 11.2, ry: 0.6,  v: 'jade' },
        { x:  78.0, z: -18.5, sx: 10.5, sz: 9.2,  ry: 1.7,  v: 'jade' },
        { x:  66.2, z:  -9.2, sx: 10.0, sz: 9.0,  ry: 2.8,  v: 'pine' },
        { x:  76.5, z:  -7.5, sx: 9.6,  sz: 8.8,  ry: 4.1,  v: 'jade' },
        // 墨溪寒潭岸石、古桥与垂柳根脚
        { x: -81.5, z:  12.2, sx: 8.2,  sz: 7.2,  ry: 0.8,  v: 'indigo' },
        { x: -70.8, z:  11.2, sx: 7.8,  sz: 7.0,  ry: 2.2,  v: 'indigo' },
        { x: -76.0, z:  22.5, sx: 10.4, sz: 6.2,  ry: 0.2,  v: 'pine' },
        // 古剑冢剑峰与断碑底晕
        { x:   0.0, z: -86.4, sx: 13.8, sz: 12.8, ry: 0.3,  v: 'charcoal' },
        { x:  -5.6, z: -81.4, sx: 8.2,  sz: 7.4,  ry: 1.5,  v: 'ochre' },
        { x:   5.8, z: -81.6, sx: 8.2,  sz: 7.4,  ry: 2.6,  v: 'ochre' },
        { x:   0.0, z: -92.5, sx: 10.4, sz: 9.0,  ry: 3.7,  v: 'charcoal' },
        // 太虚石阵石门框与符碑底座
        { x:  16.0, z:  84.0, sx: 12.6, sz: 12.2, ry: 0.5,  v: 'charcoal' },
        { x:  16.0, z:  76.4, sx: 10.2, sz: 6.8,  ry: 0.0,  v: 'charcoal' },
        { x:  23.2, z:  84.0, sx: 7.8,  sz: 7.2,  ry: 1.4,  v: 'charcoal' },
        { x:   8.8, z:  84.0, sx: 7.8,  sz: 7.2,  ry: 2.7,  v: 'charcoal' },
        // 落霞赤谷、玄霜雪峰、青莲秘境地标与危崖底晕
        { x:  88.0, z: -76.0, sx: 13.6, sz: 12.6, ry: 0.9,  v: 'ochre' },
        { x:  78.2, z: -80.2, sx: 10.2, sz: 9.2,  ry: 2.1,  v: 'charcoal' },
        { x:  97.6, z: -81.5, sx: 10.4, sz: 9.4,  ry: 3.4,  v: 'ochre' },
        { x: -86.0, z: -74.0, sx: 13.4, sz: 12.4, ry: 1.1,  v: 'indigo' },
        { x: -95.6, z: -78.8, sx: 10.2, sz: 9.2,  ry: 2.5,  v: 'indigo' },
        { x: -76.6, z: -78.4, sx: 10.0, sz: 9.0,  ry: 0.4,  v: 'indigo' },
        { x: -74.0, z:  82.0, sx: 14.0, sz: 13.2, ry: 0.7,  v: 'jade' },
        { x: -84.2, z:  86.2, sx: 10.0, sz: 9.0,  ry: 1.9,  v: 'jade' },
        { x: -64.2, z:  87.0, sx: 10.2, sz: 9.2,  ry: 3.0,  v: 'jade' },
      ];
      for (let i = 0; i < specs.length; i++) {
        const sp = specs[i];
        const m = new THREE.Mesh(decalGeo, getGroundSplashInkDecalMat(sp.v));
        m.position.set(sp.x, terrainHeight(sp.x, sp.z) + 0.028, sp.z);
        m.rotation.y = sp.ry;
        m.scale.set(sp.sx, 1, sp.sz);
        m.renderOrder = 1;
        scene.add(m);
      }
      // 七座秘境入口地界石碑落地湿墨底晕
      for (let i = 0; i < REGION_BOUNDARY_STELES.length; i++) {
        const st = REGION_BOUNDARY_STELES[i];
        const m = new THREE.Mesh(decalGeo, getGroundSplashInkDecalMat('pine'));
        m.position.set(st.x, terrainHeight(st.x, st.z) + 0.028, st.z);
        m.rotation.y = st.ry + 0.4;
        m.scale.set(5.4, 1, 4.6);
        m.renderOrder = 1;
        scene.add(m);
      }
    }

    /* 构建主角飘逸水墨仙绸丝带 + 御剑境柔墨灵韵（不重复叠加已由 build3DSwordsman 自带的丝带） */
    function buildHeroEtherealAura(pal, isYujian, hasBuiltInRibbons) {
      const aura = new THREE.Group();
      const cA = new THREE.Color((pal && pal.vfx) || '#2e5c52');
      const cB = new THREE.Color(isYujian ? '#232c2b' : '#2c302e');

      if (!hasBuiltInRibbons) {
        const ribbonGeo = markSharedGeo(createInkRibbonGeo(isYujian ? 3.0 : 2.3, isYujian ? 0.44 : 0.32, 18));
        const specs = [
          { x: -0.28, y: 1.15, z: -0.18, rotZ: 0.22, phase: 0.0, op: isYujian ? 0.58 : 0.48 },
          { x:  0.28, y: 1.08, z: -0.18, rotZ: -0.22, phase: 2.6, op: isYujian ? 0.52 : 0.42 },
        ];
        for (let i = 0; i < specs.length; i++) {
          const sp = specs[i];
          const rMat = new THREE.ShaderMaterial({
            vertexShader: HERO_RIBBON_VERT,
            fragmentShader: HERO_RIBBON_FRAG,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            uniforms: {
              uTime: { value: 0 },
              uSpeed: { value: 0 },
              uPhase: { value: sp.phase },
              uColorA: { value: cA.clone() },
              uColorB: { value: cB.clone() },
              uOpacity: { value: sp.op },
            },
          });
          heroRibbonMats.push(rMat);
          const rMesh = new THREE.Mesh(ribbonGeo, rMat);
          rMesh.position.set(sp.x, sp.y, sp.z);
          rMesh.rotation.z = sp.rotZ;
          aura.add(rMesh);
        }
      }

      // 御剑境专属：足下轻柔青墨御风气旋（衬托脚踏飞剑而不遮蔽剑修身形）
      if (isYujian) {
        const wispGeo = markSharedGeo(new THREE.PlaneGeometry(2.15, 2.15));
        const wispMat = new THREE.ShaderMaterial({
          vertexShader: getShader('SKY_VERT', FALLBACK_SIMPLE_VERT),
          fragmentShader: WORLD_MIST_FRAG,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: {
            uTime: { value: 0 },
            uSeed: { value: 8.8 },
            uColor: { value: cA.clone().lerp(new THREE.Color('#d6d0c2'), 0.52) },
            uAlpha: { value: 0.34 },
          },
        });
        trackWorldShaderMat(wispMat);
        const wisp = new THREE.Mesh(wispGeo, wispMat);
        wisp.rotation.x = -Math.PI * 0.5;
        wisp.position.set(0, 0.24, 0);
        aura.add(wisp);
      }

      return aura;
    }

    /* ----------------------------------------------------------------------
       5. 主角剑修重建（始终保留可见剑修本尊；初境持剑 / 高境御剑；绝无左右常驻副剑）
       ---------------------------------------------------------------------- */
    function applyHeroCustomSwordScale() {
      if (mode2D || !heroModel || !heroModel.userData) return;
      const ud = heroModel.userData;
      const cm = getCustomSwordMetrics(cfgCustomSword);
      const ls = cm.lenScale;
      const ws = cm.widthScale;
      const zs = Math.sqrt(ws);
      if (ud.rideSword) {
        if (!ud._baseRideScale) ud._baseRideScale = ud.rideSword.scale.x || 1.04;
        const b = ud._baseRideScale;
        ud.rideSword.scale.set(b * ws, b * ls, b * zs);
      }
      if (ud.handSword) {
        if (!ud._baseHandScale) ud._baseHandScale = ud.handSword.scale.x || 0.78;
        const b = ud._baseHandScale;
        ud.handSword.scale.set(b * ws, b * ls, b * zs);
      }
    }

    function rebuildHeroModel() {
      if (mode2D || !heroRoot) return;
      const baseYujian = Boolean(cfgIsIncarnate || cfgRealmStage >= 2);
      const stageTag = `${baseYujian ? 'yujian' : 'chijian'}_${Math.min(2, Math.max(0, cfgRealmStage | 0))}`;
      const sig = `${stageTag}|${cfgSwordShape}|${cfgPalette.edge || ''}|${cfgPalette.blade || ''}|${cfgPalette.guard || ''}|${cfgPalette.vfx || ''}`;
      if (sig === cfgHeroSig && heroModel) {
        applyHeroCustomSwordScale();
        return;
      }
      cfgHeroSig = sig;

      if (heroModel) {
        heroRoot.remove(heroModel);
        disposeGroupSafe(heroModel);
        heroModel = null;
      }
      if (heroAuraGroup) {
        heroRoot.remove(heroAuraGroup);
        disposeGroupSafe(heroAuraGroup);
        heroAuraGroup = null;
      }
      heroRibbonMats.length = 0;

      // 主角永远以完整可动仙侠剑修姿态现身，始终预置脚踏飞剑锚点，手动御剑时零重建瞬时现形！
      heroModel = buildSwordsmanSafe(cfgPalette, cfgRealmStage, {
        swordShape: cfgSwordShape,
        isYujian: true,
      });
      heroModel.scale.setScalar(1.06);
      heroModel.position.set(0, 0, 0);
      heroRoot.add(heroModel);

      const ud = heroModel.userData || (heroModel.userData = {});
      if (!ud.rideSwordAnchor) {
        const rideMount = new THREE.Group();
        const rideSw = buildSwordSafe(cfgSwordShape, cfgPalette, { withAura: true });
        rideSw.scale.setScalar(0.68);
        rideSw.rotation.set(Math.PI * 0.5, 0, 0);
        rideSw.position.set(0, 0, -0.35);
        rideMount.add(rideSw);
        rideMount.position.set(0, 0.28, 0);
        heroModel.add(rideMount);
        ud.rideSwordAnchor = rideMount;
        ud.rideSword = rideSw;
        ud._bwFallbackRide = true;
      }
      applyHeroCustomSwordScale();

      const hasBuiltInRibbons = Boolean(ud.ribbonL || ud.ribbonR);
      heroAuraGroup = buildHeroEtherealAura(cfgPalette, true, hasBuiltInRibbons);
      heroRoot.add(heroAuraGroup);

      if (baguaMat && cfgPalette.vfx) {
        baguaMat.uniforms.uColor.value.set(cfgPalette.vfx);
      }
      if (heroShadowRing && heroShadowRing.material && heroShadowRing.material.uniforms && cfgPalette.vfx) {
        heroShadowRing.material.uniforms.uColor.value.set(cfgPalette.vfx);
      }
      if (heroCastCircleMat && cfgPalette.vfx) {
        heroCastCircleMat.uniforms.uColor.value.set(cfgPalette.vfx);
      }
      if (heroFlightRibbonMat && cfgPalette.vfx) {
        heroFlightRibbonMat.uniforms.uColorEdge.value.set(cfgPalette.vfx);
      }
      syncHeroRealmHaloAppearance();
    }

    /* 60fps 零每帧分配：原位更新 14 点世界空间弯曲流线型御剑飞行水墨拖尾 */
    function updateHeroFlightRibbon3D(dt, moveSpeedNow, isYujian) {
      if (mode2D || !heroFlightRibbon3d || !heroFlightRibbonGeo || !heroFlightRibbonMat) return;
      const nPts = FLIGHT_RIBBON_PTS;
      const backX = -Math.cos(heroFacing);
      const backZ = -Math.sin(heroFacing);
      const liftY = isYujian ? 0.52 : 0.88;
      const headX = heroPos.x + backX * 0.52;
      const headY = heroPos.y + liftY;
      const headZ = heroPos.z + backZ * 0.52;

      const isFlying = Boolean(
        heroDeadTimer <= 0
        && moveSpeedNow > 0.65
        && (isYujian || isManualFlight() || dashTimer > 0 || heroActionMode === 'yujian_ride' || heroActionMode === 'dash')
      );

      // 首次初始化或传送跃迁时瞬间重置全部历史点，杜绝跨图拉线
      const jumpDist = _flightRibbonInit
        ? Math.hypot(headX - _flightPtsX[0], headZ - _flightPtsZ[0])
        : 999;
      if (!_flightRibbonInit || jumpDist > 6.5) {
        for (let i = 0; i < nPts; i++) {
          _flightPtsX[i] = headX + backX * (i * 0.04);
          _flightPtsY[i] = headY;
          _flightPtsZ[i] = headZ + backZ * (i * 0.04);
        }
        _flightRibbonInit = true;
        _flightRibbonAcc = 0;
        _flightRibbonVis = 0;
      }

      const targetVis = isFlying
        ? Math.min(1.0, (moveSpeedNow - 0.55) / 5.5 + (dashTimer > 0 ? 0.45 : 0))
        : 0.0;
      const visRate = targetVis > _flightRibbonVis ? 8.5 : 5.2;
      _flightRibbonVis += (targetVis - _flightRibbonVis) * (1 - Math.exp(-visRate * dt));

      // 实时刷新首点 + 定步移位历史环，静止时平滑收拢尾迹
      _flightPtsX[0] = headX;
      _flightPtsY[0] = headY;
      _flightPtsZ[0] = headZ;
      _flightRibbonAcc += dt;
      if (_flightRibbonAcc >= 0.022) {
        _flightRibbonAcc = 0;
        for (let i = nPts - 1; i >= 1; i--) {
          _flightPtsX[i] = _flightPtsX[i - 1];
          _flightPtsY[i] = _flightPtsY[i - 1];
          _flightPtsZ[i] = _flightPtsZ[i - 1];
        }
      } else if (isFlying) {
        const relax = 1 - Math.exp(-16.0 * dt);
        for (let i = 1; i < nPts; i++) {
          _flightPtsX[i] += (_flightPtsX[i - 1] - _flightPtsX[i]) * relax * 0.14;
          _flightPtsY[i] += (_flightPtsY[i - 1] - _flightPtsY[i]) * relax * 0.14;
          _flightPtsZ[i] += (_flightPtsZ[i - 1] - _flightPtsZ[i]) * relax * 0.14;
        }
      }

      if (_flightRibbonVis <= 0.012) {
        heroFlightRibbon3d.visible = false;
        return;
      }
      heroFlightRibbon3d.visible = true;

      const posAttr = heroFlightRibbonGeo.attributes.position;
      const alphaAttr = heroFlightRibbonGeo.attributes.aAlpha;
      const posArr = posAttr.array;
      const alphaArr = alphaAttr.array;
      const baseHalfW = (dashTimer > 0 ? 0.42 : 0.30) * (0.72 + 0.28 * _flightRibbonVis);

      for (let i = 0; i < nPts; i++) {
        const t = i / (nPts - 1);
        const px = _flightPtsX[i];
        const py = _flightPtsY[i];
        const pz = _flightPtsZ[i];

        // 沿真实弯曲轨迹求切线方向
        const prevIdx = i > 0 ? i - 1 : 0;
        const nextIdx = i < nPts - 1 ? i + 1 : nPts - 1;
        let tx = _flightPtsX[prevIdx] - _flightPtsX[nextIdx];
        let tz = _flightPtsZ[prevIdx] - _flightPtsZ[nextIdx];
        const tLen = Math.hypot(tx, tz);
        if (tLen > 1e-4) {
          tx /= tLen;
          tz /= tLen;
        } else {
          tx = -backX;
          tz = -backZ;
        }
        // 水平侧向法向量 + 柔风微摆
        const sx = -tz;
        const sz = tx;
        const ripple = Math.sin(clockTime * 6.8 - t * 6.2) * 0.10 * t * _flightRibbonVis;
        const cx = px + sx * ripple;
        const cy = py + Math.cos(clockTime * 5.1 - t * 4.8) * 0.045 * t;
        const cz = pz + sz * ripple;

        // 流畅纺锤渐细：剑尾平滑展宽至峰，再柔顺收敛为游丝细尖，彻底无矩形钝端
        const leadIn = Math.min(1.0, t / 0.15);
        const leadSmooth = leadIn * leadIn * (3.0 - 2.0 * leadIn);
        const tailTaper = Math.pow(Math.max(0.0, 1.0 - t), 1.38);
        const hw = baseHalfW * (0.20 + 0.80 * leadSmooth) * tailTaper;
        const ptAlpha = _flightRibbonVis * (1.0 - stealthLerp * 0.38);

        const o = i * 6;
        posArr[o]     = cx - sx * hw;
        posArr[o + 1] = cy - hw * 0.18;
        posArr[o + 2] = cz - sz * hw;
        posArr[o + 3] = cx + sx * hw;
        posArr[o + 4] = cy + hw * 0.18;
        posArr[o + 5] = cz + sz * hw;

        alphaArr[i * 2] = ptAlpha;
        alphaArr[i * 2 + 1] = ptAlpha;
      }

      posAttr.needsUpdate = true;
      alphaAttr.needsUpdate = true;
      heroFlightRibbonMat.uniforms.uOpacity.value = dashTimer > 0 ? 0.68 : 0.54;
    }

    function rebuildPartySwords() {
      // 彻底移除主角左右常驻对称悬浮的副剑阵列，保持暗黑/仙侠经典干净剪影；
      // 剑友协战改为在触发攻击时召唤「飞剑掠影」墨气剑光掠过目标后消散。
      if (!mode2D && scene) {
        for (let i = 0; i < allySwords.length; i++) {
          if (allySwords[i].mesh) {
            scene.remove(allySwords[i].mesh);
            disposeGroupSafe(allySwords[i].mesh);
          }
        }
      }
      allySwords.length = 0;
      cfgPartySig = '';
    }

    /* 战斗/协斩触发的瞬时「飞剑掠影」墨气剑光（绝不常驻左右悬空，一掠即散） */
    function spawnFleetingSwordStrike(fromX, fromY, fromZ, toX, toY, toZ, color, swordShape) {
      const col = color || cfgPalette.vfx || '#2b6b5c';
      const dx = toX - fromX;
      const dz = toZ - fromZ;
      const dist = Math.hypot(dx, dz) || 1;
      const nx = dx / dist;
      const nz = dz / dist;
      const startX = fromX - nx * 1.2;
      const startZ = fromZ - nz * 1.2;
      const endX = toX + nx * 2.6;
      const endZ = toZ + nz * 2.6;
      const startY = fromY + 1.15;
      const endY = toY + 0.95;

      if (mode2D) {
        if (fleetingStrikes2d.length < 18) {
          fleetingStrikes2d.push({
            sx: startX, sy: startY, sz: startZ,
            ex: endX, ey: endY, ez: endZ,
            angle: Math.atan2(endZ - startZ, endX - startX),
            color: col,
            swordShape: swordShape || cfgSwordShape || 'classic',
            t: 0,
            speed: 3.6,
          });
        }
        return;
      }
      if (!scene || fleetingStrikes3d.length >= 16) return;
      const sw = acquireRainSword(col);
      sw.scale.setScalar(0.62);
      sw.visible = true;
      const startV = sw.userData._fStart || (sw.userData._fStart = new THREE.Vector3());
      const endV = sw.userData._fEnd || (sw.userData._fEnd = new THREE.Vector3());
      startV.set(startX, startY, startZ);
      endV.set(endX, endY, endZ);
      sw.position.copy(startV);
      _v1.subVectors(endV, startV).normalize();
      sw.quaternion.setFromUnitVectors(_upAxis, _v1);
      scene.add(sw);
      fleetingStrikes3d.push({
        mesh: sw,
        start: startV,
        end: endV,
        t: 0,
        speed: 3.8,
        color: col,
        impactDone: false,
      });
    }

    /* ----------------------------------------------------------------------
       6. 无双割草漫游妖群系统（MAX_MOBS = 28 + 8 大特色妖种 + 视野群聚补怪 + 对象池零 GC）
       ---------------------------------------------------------------------- */
    function acquireDemonMesh(species, elite, isBoss = false) {
      const canonSp = normalizeCanonicalSpecies(species, isBoss);
      const key = `${canonSp}_${isBoss ? 2 : (elite ? 1 : 0)}`;
      const bucket = demonPool[key];
      let mesh;
      if (bucket && bucket.length > 0) {
        mesh = bucket.pop();
        mesh.visible = true;
      } else {
        mesh = buildDemonSafe(canonSp, elite, isBoss);
        mesh.userData._poolKey = key;
      }
      const ud = mesh.userData;
      if (ud.shieldGroup) ud.shieldGroup.visible = (!isBoss && canonSp === 'shield');
      if (ud.shieldLayer2) ud.shieldLayer2.visible = (!isBoss && canonSp === 'shield');
      if (ud.hitFlashMesh) ud.hitFlashMesh.visible = false;
      if (ud.telegraphRing) ud.telegraphRing.visible = false;
      if (ud.hpBarGroup) ud.hpBarGroup.visible = true;
      if (ud.hpFillMesh) {
        ud.hpFillMesh.scale.x = 1;
        ud.hpFillMesh.position.x = 0;
      }
      if (ud.nameplateMesh) ud.nameplateMesh.visible = false;
      if (ud.inkMats) {
        for (let i = 0; i < ud.inkMats.length; i++) {
          if (ud.inkMats[i].uniforms && ud.inkMats[i].uniforms.uHitFlash) {
            ud.inkMats[i].uniforms.uHitFlash.value = 0;
          }
        }
      }
      return mesh;
    }

    function releaseDemonMesh(mesh) {
      if (!mesh) return;
      const key = mesh.userData && mesh.userData._poolKey;
      if (!key) {
        disposeGroupSafe(mesh);
        return;
      }
      mesh.visible = false;
      if (!demonPool[key]) demonPool[key] = [];
      if (demonPool[key].length < 24) {
        demonPool[key].push(mesh);
      } else {
        disposeGroupSafe(mesh);
      }
    }

    function countActiveSpecials() {
      let c = 0;
      for (let i = 0; i < mobs.length; i++) {
        if (mobs[i].specialKind) c++;
      }
      return c;
    }

    function pickSpeciesForLandmark(lmId) {
      const r = Math.random();
      if (lmId === 'bamboo') return r < 0.40 ? 'bamboo_puppet' : r < 0.72 ? 'flame_fox' : 'boar_demon';
      if (lmId === 'stream') return r < 0.38 ? 'ink_toad' : r < 0.72 ? 'serpent_demon' : 'spider_demon';
      if (lmId === 'tomb') return r < 0.42 ? 'sword_ghost' : r < 0.76 ? 'spider_demon' : 'split';
      if (lmId === 'pillars') return r < 0.42 ? 'golem' : r < 0.76 ? 'serpent_demon' : 'shield';
      if (lmId === 'crimson') return r < 0.40 ? 'flame_fox' : r < 0.74 ? 'boar_demon' : 'lotus_demon';
      if (lmId === 'frost') return r < 0.42 ? 'frost_wraith' : r < 0.74 ? 'serpent_demon' : 'golem';
      if (lmId === 'lotus') return r < 0.42 ? 'lotus_demon' : r < 0.74 ? 'treasure' : 'flame_fox';
      // 仙镇门外草野严格刷出新手一阶常怪（枯槐、赤狐、巨蟾、妖彘）
      if (r < 0.28) return 'bamboo_puppet';
      if (r < 0.54) return 'flame_fox';
      if (r < 0.78) return 'ink_toad';
      return 'boar_demon';
    }

    const STARTER_SAFE_SPECIES = ['bamboo_puppet', 'flame_fox', 'boar_demon', 'ink_toad', ...(root.InkExpansion?.pools.bamboo || [])];
    const HIGH_TIER_ORIGIN_MIN_R = 44.0;
    const HIGH_TIER_BAMBOO_X = 72.0;
    const HIGH_TIER_BAMBOO_Z = -14.0;
    const HIGH_TIER_BAMBOO_MIN_R = 34.0;
    const HIGH_TIER_LEASH_R = 32.0;

    /* 严守高阶秘境妖物 (reqStage >= 1) 归巢牵引 (<= 32)，绝不越界踏入城郊缓冲 (r < 44) 或幽篁竹海新手领地 */
    function clampHighTierMobBounds(m) {
      if (!m || m.isBoss || (m.reqStage || 0) < 1) return m;
      if (Number.isFinite(m.homeX) && Number.isFinite(m.homeZ)) {
        const dxHome = m.x - m.homeX;
        const dzHome = m.z - m.homeZ;
        const dHome = Math.hypot(dxHome, dzHome);
        if (dHome > HIGH_TIER_LEASH_R) {
          const scH = HIGH_TIER_LEASH_R / dHome;
          m.x = m.homeX + dxHome * scH;
          m.z = m.homeZ + dzHome * scH;
        }
      }
      const rOrig = Math.hypot(m.x, m.z);
      if (rOrig < HIGH_TIER_ORIGIN_MIN_R) {
        const pushA = rOrig > 0.05 ? Math.atan2(m.z, m.x) : Math.atan2(m.homeZ || -1, m.homeX || 0);
        m.x = Math.cos(pushA) * HIGH_TIER_ORIGIN_MIN_R;
        m.z = Math.sin(pushA) * HIGH_TIER_ORIGIN_MIN_R;
      }
      const dxB = m.x - HIGH_TIER_BAMBOO_X;
      const dzB = m.z - HIGH_TIER_BAMBOO_Z;
      const dBam = Math.hypot(dxB, dzB);
      if (dBam < HIGH_TIER_BAMBOO_MIN_R) {
        const pushB = dBam > 0.05
          ? Math.atan2(dzB, dxB)
          : Math.atan2((m.homeZ || -76) - HIGH_TIER_BAMBOO_Z, (m.homeX || 88) - HIGH_TIER_BAMBOO_X);
        m.x = HIGH_TIER_BAMBOO_X + Math.cos(pushB) * HIGH_TIER_BAMBOO_MIN_R;
        m.z = HIGH_TIER_BAMBOO_Z + Math.sin(pushB) * HIGH_TIER_BAMBOO_MIN_R;
      }
      return m;
    }

    /* 严守青云仙镇 (r >= 24.5) 与升仙台 (d >= 9.0) 野外妖物禁入结界，绝不刷入或漫步至亭阁周边 */
    function clampMobOutsideTown(pos) {
      const TOWN_MIN_R = 24.5;
      const ASC_MIN_R = 9.0;
      for (let pass = 0; pass < 2; pass++) {
        const rOrig = Math.hypot(pos.x, pos.z);
        if (rOrig < TOWN_MIN_R) {
          const pushA = rOrig > 0.05 ? Math.atan2(pos.z, pos.x) : (Math.random() * Math.PI * 2);
          pos.x = Math.cos(pushA) * TOWN_MIN_R;
          pos.z = Math.sin(pushA) * TOWN_MIN_R;
        }
        const dAsc = Math.hypot(pos.x, pos.z + 22.0);
        if (dAsc < ASC_MIN_R) {
          // 若夹在城北门与升仙台之间，顺势推向升仙台以北/外侧
          const pushAsc = dAsc > 0.05 ? Math.atan2(pos.z + 22.0, pos.x) : -Math.PI * 0.5;
          pos.x = Math.cos(pushAsc) * ASC_MIN_R;
          pos.z = -22.0 + Math.sin(pushAsc) * ASC_MIN_R;
        }
      }
      const rFinal = Math.hypot(pos.x, pos.z);
      if (rFinal > WORLD_RADIUS - 2.5) {
        const sc = (WORLD_RADIUS - 2.5) / rFinal;
        pos.x *= sc;
        pos.z *= sc;
      }
      return pos;
    }

    function findActiveBossMob() {
      for (let i = 0; i < mobs.length; i++) {
        if (mobs[i].isBoss && mobs[i].hp > 0) return mobs[i];
      }
      return null;
    }

    function refreshBossForm(m) {
      const id = root.InkExpansion?.form(cfgBossRealmStage, Math.min(bossLife,m.hp/m.maxHp));
      if (!id || !m.isBoss) return;
      if (m.species !== id) {
        if (m.mesh) {
          const old = m.mesh;
          m.mesh = acquireDemonMesh(id,true,true);
          m.mesh.position.copy(old.position);
          m.mesh.quaternion.copy(old.quaternion);
          scene.add(m.mesh);
          scene.remove(old);
          releaseDemonMesh(old);
        }
        m.species = id;
        m._inkPose = null;
      }
      m.name = root.InkExpansion.names[id] || cfgBossName || '镇域妖王';
      applyMobNameplate3D(m.mesh,m.name,m.realmName,true);
    }

    function spawnBossMob(customPos = null) {
      if (!scene && !mode2D) return null;
      const existing = findActiveBossMob();
      if (existing) {
        existing.realmStage = cfgBossRealmStage;
        existing.realmName = cfgBossRealmName || formatMobRealmLabel(cfgBossRealmStage, true);
        existing.tierTag = existing.realmName;
        refreshBossForm(existing);
        return existing;
      }

      let x, z;
      if (customPos && Number.isFinite(customPos.x) && Number.isFinite(customPos.z)) {
        x = customPos.x;
        z = customPos.z;
      } else {
        const ang = Number.isFinite(heroFacing) ? heroFacing : 0;
        x = heroPos.x + Math.cos(ang) * 4.6;
        z = heroPos.z + Math.sin(ang) * 4.6;
      }
      const rFinal = Math.hypot(x, z);
      if (rFinal > WORLD_RADIUS - 3.0) {
        const scR = (WORLD_RADIUS - 3.0) / rFinal;
        x *= scR;
        z *= scR;
      }

      const y = terrainHeight(x, z);
      const species = root.InkExpansion?.form(cfgBossRealmStage,bossLife) || 'boss';
      const bossName = root.InkExpansion?.names[species] || cfgBossName || '镇域妖王';
      const realmInfo = resolveMobRealmInfo(null, {
        isBoss: true,
        bossRealmStage: cfgBossRealmStage,
        bossRealmName: cfgBossRealmName,
      });

      let mesh = null;
      if (!mode2D && scene) {
        mesh = acquireDemonMesh(species, true, true);
        mesh.position.set(x, y, z);
        applyMobNameplate3D(mesh, bossName, realmInfo.realmName, true);
        scene.add(mesh);
      }

      // Boss 拥有巨量气血（同境约 ~42x 参考单次伤害，配合 <=2.6% 单击上限确保 >=32-50s 硬核交锋）
      const refHit = Math.max(
        25,
        cfgHeroDmgRef || 0,
        Math.round(Math.pow(Math.max(100, cfgHeroPower), 0.72)),
        Math.round(cfgBaseHp * 0.22)
      );
      const hp = Math.max(800, Math.round(cfgBaseHp * 4.5), Math.round(refHit * 42));
      const bossMob = {
        uid: 'mob_' + (++_mobUidSeq),
        mesh,
        species,
        specialKind: null,
        name: bossName,
        isBoss: true,
        realmStage: realmInfo.realmStage,
        realmName: realmInfo.realmName,
        reqStage: realmInfo.realmStage,
        tierTag: realmInfo.realmName,
        isMiniSplit: false,
        shieldHits: 0,
        shieldFlash: 0,
        x, y, z,
        vx: 0, vz: 0,
        facing: Math.atan2(heroPos.z - z, heroPos.x - x),
        bob: 0,
        homeX: x,
        homeZ: z,
        patrolAng: Math.random() * Math.PI * 2,
        patrolRad: 6.0,
        patrolDir: 1,
        hp, maxHp: hp,
        elite: true,
        hitFlash: 0,
        hitRecoil: 0,
        recoilTimer: 0,
        atkCd: 1.6,
        atkWindup: 0,
        windupTimer: 0,
        windupMax: 0,
        atkLunge: 0,
        phase: Math.random() * Math.PI * 2,
        speed: 2.85,
      };
      mobs.push(bossMob);
      lockedTargetMob = bossMob;
      lockedTargetTimer = 10.0;
      spawn3DRing(x, y + 0.08, z, 4.6, INK_CINNABAR, 1.9);
      return bossMob;
    }

    function spawnWorldMob(landmarkIdx, forcedSpecial = null, initial = false, customPos = null) {
      if (!scene && !mode2D) return;
      if (forcedSpecial === 'boss') {
        spawnBossMob(customPos);
        return;
      }
      const lmIdxNorm = ((landmarkIdx % LANDMARKS.length) + LANDMARKS.length) % LANDMARKS.length;
      const lm = LANDMARKS[lmIdxNorm];
      const mobLm = lm;
      const mobReqStage = !mobLm.isTown ? (mobLm.reqStage || 0) : 0;
      const isStarterSafeZone = lmIdxNorm === 0 || (lmIdxNorm === 1 && cfgRealmStage === 0);
      let species = pickSpeciesForLandmark(lm.id);
      if (isStarterSafeZone && !STARTER_SAFE_SPECIES.includes(species)) {
        species = STARTER_SAFE_SPECIES[Math.floor(Math.random() * STARTER_SAFE_SPECIES.length)];
      }
      let specialKind = null;
      let elite = isStarterSafeZone ? false : (cfgEliteWave || Math.random() < 0.16);

      if (forcedSpecial) {
        if (SPECIAL_KINDS.includes(forcedSpecial)) {
          specialKind = forcedSpecial;
        }
        species = normalizeCanonicalSpecies(forcedSpecial, false);
        elite = isStarterSafeZone ? false : (species === 'shield' || species === 'lotus_demon');
      } else if (!isStarterSafeZone && !cfgBossMode && countActiveSpecials() < 4 && Math.random() < 0.15) {
        specialKind = SPECIAL_KINDS[Math.floor(Math.random() * SPECIAL_KINDS.length)];
        species = specialKind;
        elite = (specialKind === 'shield');
        if (!initial && typeof cfgOnSpecialSpawn === 'function') {
          try { cfgOnSpecialSpawn(specialKind, SPECIAL_LABELS[specialKind] || specialKind); } catch (_) {}
        }
      } else if (!isStarterSafeZone && SPECIAL_KINDS.includes(species)) {
        specialKind = species;
        if (species === 'shield') elite = true;
      }
      if (!forcedSpecial && !specialKind && root.InkExpansion?.pools[lm.id] && Math.random()<.5) {
        species = root.InkExpansion.pick(lm.id);
      }
      species = normalizeCanonicalSpecies(species, false);

      let x, z;
      if (customPos && Number.isFinite(customPos.x) && Number.isFinite(customPos.z)) {
        x = customPos.x;
        z = customPos.z;
      } else {
        // 仙镇外环在 r=26~35 处刷怪（严守城墙与升仙台禁区），外围七大秘境在 6~24 环形刷怪
        const minR = lm.isTown ? 26.0 : 6.0;
        const maxR = lm.isTown ? 35.0 : 24.0;
        const ang = Math.random() * Math.PI * 2;
        const rad = minR + Math.random() * (maxR - minR);
        x = lm.x + Math.cos(ang) * rad;
        z = lm.z + Math.sin(ang) * rad;
      }

      const clamped = clampMobOutsideTown({ x, z });
      x = clamped.x;
      z = clamped.z;
      const mobHomeX = lm.isTown ? x : (mobReqStage >= 1 ? lm.x : (customPos ? x : lm.x));
      const mobHomeZ = lm.isTown ? z : (mobReqStage >= 1 ? lm.z : (customPos ? z : lm.z));
      if (mobReqStage >= 1) {
        clamped.reqStage = mobReqStage;
        clamped.homeX = mobHomeX;
        clamped.homeZ = mobHomeZ;
        clampHighTierMobBounds(clamped);
        x = clamped.x;
        z = clamped.z;
      }

      const y = terrainHeight(x, z);

      // 依据主角参考单次伤害动态换算妖物耐久：普通怪 ~5-7 剑、聚宝/稀有 ~8-10 剑、精英/魔将 ~12-15 剑
      const refHit = Math.max(
        25,
        cfgHeroDmgRef || 0,
        Math.round(Math.pow(Math.max(100, cfgHeroPower), 0.72)),
        Math.round(cfgBaseHp * 0.22)
      );
      let hitCountTarget = elite ? (12.6 + Math.random() * 2.2) : (5.3 + Math.random() * 1.4);
      let speed = (elite ? 2.55 : 3.2) + Math.random() * 0.8;
      if (species === 'golem') { hitCountTarget *= 1.18; speed *= 0.74; }
      else if (species === 'flame_fox') { hitCountTarget *= 0.88; speed *= 1.32; }
      else if (species === 'bamboo_puppet') { hitCountTarget *= 1.04; speed *= 0.96; }
      else if (species === 'ink_toad') { hitCountTarget *= 1.05; speed *= 1.00; }
      else if (species === 'spider_demon') { hitCountTarget *= 0.90; speed *= 1.28; }
      else if (species === 'boar_demon') { hitCountTarget *= 1.16; speed *= 1.18; }
      else if (species === 'serpent_demon') { hitCountTarget *= 1.08; speed *= 1.12; }
      else if (species === 'frost_wraith') { hitCountTarget *= 1.06; speed *= 1.06; }
      else if (species === 'lotus_demon') { hitCountTarget = 12.8 + Math.random() * 2.2; speed *= 0.94; if (!isStarterSafeZone) elite = true; }
      else if (species === 'treasure') { hitCountTarget = 8.4 + Math.random() * 1.6; speed = 4.6; }
      else if (species === 'shield') { hitCountTarget = 13.0 + Math.random() * 2.0; speed = 2.35; if (!isStarterSafeZone) elite = true; }
      else if (species === 'split') { hitCountTarget = 6.2 + Math.random() * 1.2; speed = 3.25; }

      const baseHpFloor = Math.round(cfgBaseHp * (elite ? 2.2 : species === 'treasure' ? 1.5 : 1.0));
      const hp = Math.max(120, baseHpFloor, Math.round(refHit * hitCountTarget));
      const mobName = root.InkExpansion?.small[species] || SPECIES_NAMES[species] || SPECIAL_LABELS[specialKind] || '山海妖兽';
      const realmInfo = resolveMobRealmInfo(mobLm, {
        elite,
        specialKind,
        isBoss: false,
        isMiniSplit: false,
      });

      let mesh = null;
      if (!mode2D && scene) {
        mesh = acquireDemonMesh(species, elite, false);
        mesh.position.set(x, y, z);
        applyMobNameplate3D(mesh, mobName, realmInfo.realmName, Boolean(elite || specialKind));
        scene.add(mesh);
      }

      mobs.push({
        uid: 'mob_' + (++_mobUidSeq),
        mesh,
        species,
        specialKind,
        name: mobName,
        isBoss: false,
        realmStage: realmInfo.realmStage,
        realmName: realmInfo.realmName,
        reqStage: mobReqStage,
        tierTag: (!mobLm.isTown ? mobLm.tierTag : '一阶 · 凡胎') || '一阶 · 凡胎',
        isMiniSplit: false,
        shieldHits: species === 'shield' ? 2 : 0,
        shieldFlash: 0,
        x, y, z,
        vx: 0, vz: 0,
        facing: Math.random() * Math.PI * 2,
        bob: 0,
        homeX: mobHomeX,
        homeZ: mobHomeZ,
        patrolAng: Math.random() * Math.PI * 2,
        patrolRad: lm.isTown ? (4.5 + Math.random() * 7.5) : (5.5 + Math.random() * 12.0),
        patrolDir: Math.random() < 0.5 ? 1 : -1,
        hp, maxHp: hp,
        elite,
        hitFlash: 0,
        hitRecoil: 0,
        recoilTimer: 0,
        atkCd: 1.5 + Math.random() * 1.0,
        atkWindup: 0,
        windupTimer: 0,
        windupMax: 0,
        atkLunge: 0,
        phase: Math.random() * Math.PI * 2,
        speed,
      });
    }

    function spawnPackNearHero(packSize = 2) {
      if ((!scene && !mode2D) || mobs.length >= MAX_MOBS) return;
      const nearLm = getNearestLandmark();
      let lmIdx = 0;
      for (let i = 0; i < LANDMARKS.length; i++) {
        if (LANDMARKS[i].id === nearLm.id) { lmIdx = i; break; }
      }
      const heroR = Math.hypot(heroPos.x, heroPos.z);
      const count = Math.min(packSize, MAX_MOBS - mobs.length);
      const baseAng = heroFacing + (Math.random() - 0.5) * 1.4;
      for (let k = 0; k < count; k++) {
        let sx, sz;
        if (heroR <= TOWN_SAFE_RADIUS) {
          // 主角在青云仙镇广场内：在面向方向的城外荒野 r=26~34 处刷出妖群（严守禁武城郭边界）
          const a = baseAng + (k - (count - 1) * 0.5) * 0.34;
          const r = 26.0 + Math.random() * 8.0;
          sx = Math.cos(a) * r;
          sz = Math.sin(a) * r;
        } else {
          // 主角在野外：在前方/周边 14~24 单位刷出成群怪潮
          const a = baseAng + (k - (count - 1) * 0.5) * 0.42;
          const r = 14.0 + Math.random() * 10.0;
          sx = heroPos.x + Math.cos(a) * r;
          sz = heroPos.z + Math.sin(a) * r;
        }
        spawnWorldMob(lmIdx, null, false, { x: sx, z: sz });
      }
    }

    function spawnMiniSplitMob(ox, oz, dirSign, parentMob = null) {
      if ((!scene && !mode2D) || mobs.length >= MAX_MOBS + 8) return;
      const splitPos = clampMobOutsideTown({ x: ox + dirSign * 0.95, z: oz + (Math.random() - 0.5) * 0.7 });
      const splitLm = getLandmarkForPoint(splitPos.x, splitPos.z);
      const splitReqStage = (parentMob && Number.isFinite(parentMob.reqStage))
        ? parentMob.reqStage
        : (splitLm && !splitLm.isTown ? (splitLm.reqStage || 0) : 0);
      const splitHomeX = (parentMob && Number.isFinite(parentMob.homeX) && splitReqStage >= 1) ? parentMob.homeX : ox;
      const splitHomeZ = (parentMob && Number.isFinite(parentMob.homeZ) && splitReqStage >= 1) ? parentMob.homeZ : oz;
      if (splitReqStage >= 1) {
        splitPos.reqStage = splitReqStage;
        splitPos.homeX = splitHomeX;
        splitPos.homeZ = splitHomeZ;
        clampHighTierMobBounds(splitPos);
      }
      const x = splitPos.x;
      const z = splitPos.z;
      const y = terrainHeight(x, z);
      const splitName = SPECIES_NAMES.mini || '墨影分魂';
      const realmInfo = resolveMobRealmInfo(splitLm, {
        elite: false,
        specialKind: null,
        isBoss: false,
        isMiniSplit: true,
      });
      let mesh = null;
      if (!mode2D && scene) {
        mesh = acquireDemonMesh('mini', false, false);
        mesh.position.set(x, y, z);
        applyMobNameplate3D(mesh, splitName, realmInfo.realmName, false);
        scene.add(mesh);
      }
      const refHit = Math.max(
        25,
        cfgHeroDmgRef || 0,
        Math.round(Math.pow(Math.max(100, cfgHeroPower), 0.72)),
        Math.round(cfgBaseHp * 0.22)
      );
      const hp = Math.max(70, Math.round(cfgBaseHp * 0.55), Math.round(refHit * 3.2));
      mobs.push({
        uid: 'mob_' + (++_mobUidSeq),
        mesh,
        species: 'mini',
        specialKind: null,
        name: splitName,
        isBoss: false,
        realmStage: realmInfo.realmStage,
        realmName: realmInfo.realmName,
        reqStage: splitReqStage,
        tierTag: (parentMob && parentMob.tierTag) || (splitLm && !splitLm.isTown ? splitLm.tierTag : '一阶 · 凡胎') || '一阶 · 凡胎',
        isMiniSplit: true,
        shieldHits: 0,
        shieldFlash: 0,
        x, y, z,
        vx: dirSign * 5.2,
        vz: (Math.random() - 0.5) * 3.0,
        facing: dirSign > 0 ? 0 : Math.PI,
        bob: 0,
        homeX: splitHomeX,
        homeZ: splitHomeZ,
        patrolAng: Math.random() * Math.PI * 2,
        patrolRad: 4.0,
        patrolDir: dirSign,
        hp, maxHp: hp,
        elite: false,
        hitFlash: 0.5,
        hitRecoil: 0,
        recoilTimer: 0,
        atkCd: 1.6 + Math.random() * 0.9,
        atkWindup: 0,
        windupTimer: 0,
        windupMax: 0,
        atkLunge: 0,
        phase: Math.random() * Math.PI * 2,
        speed: 3.9,
      });
    }

    function populateInitialMobs() {
      // 开局 28 只活怪：青云仙镇四门外 6 只 + 七大外围秘境各 3~4 只，覆盖全部 14 大山海异兽
      const initialPlan = [
        [0, 'bamboo_puppet'], [0, 'flame_fox'], [0, 'ink_toad'], [0, 'boar_demon'], [0, 'bamboo_puppet'], [0, 'flame_fox'],
        [1, 'bamboo_puppet'], [1, 'flame_fox'], [1, 'boar_demon'], [1, 'ink_toad'],
        [2, 'sword_ghost'],   [2, 'spider_demon'], [2, 'split'], [2, 'sword_ghost'],
        [3, 'ink_toad'],      [3, 'serpent_demon'], [3, 'spider_demon'],
        [4, 'golem'],         [4, 'serpent_demon'], [4, 'shield'],
        [5, 'flame_fox'],     [5, 'boar_demon'], [5, 'lotus_demon'],
        [6, 'frost_wraith'],  [6, 'serpent_demon'], [6, 'golem'],
        [7, 'lotus_demon'],   [7, 'treasure'],
      ];
      for (let i = 0; i < initialPlan.length; i++) {
        spawnWorldMob(initialPlan[i][0], initialPlan[i][1], true);
      }
    }

    /* ----------------------------------------------------------------------
       6B. 同屏共战道友系统（3D 轻量仙风道骨剑修 + 宣纸水墨名牌 + 2D 等距共用渲染）
       ---------------------------------------------------------------------- */
    function realmNameToStage(realm) {
      const s = String(realm || '');
      if (/化神|元婴/.test(s)) return 4;
      if (/金丹|凝丹/.test(s)) return 3;
      if (/筑基/.test(s)) return 2;
      if (/炼气|炼体/.test(s)) return 1;
      return 0;
    }

    function makePeerNameplateSprite(name, realm, accentColor, isLive) {
      if (!THREE || typeof document === 'undefined') return null;
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 48;
      const ctx = c.getContext('2d');
      if (!ctx) return null;

      const safeName = String(name || '同道剑修').trim() || '同道剑修';
      const safeRealm = String(realm || '').trim();
      const sepText = safeRealm ? ' · ' : '';
      const fontFamily = INK_CALLIGRAPHY_FONT;
      ctx.clearRect(0, 0, 256, 48);

      let namePx = 21;
      let realmPx = 16;
      ctx.font = `italic 700 ${namePx}px ${fontFamily}`;
      let nameW = ctx.measureText(safeName).width;
      ctx.font = `italic 600 ${realmPx}px ${fontFamily}`;
      let sepW = sepText ? ctx.measureText(sepText).width : 0;
      let realmW = safeRealm ? ctx.measureText(safeRealm).width : 0;
      let totalW = nameW + sepW + realmW;

      if (totalW > 220) {
        const shrink = Math.max(0.68, 220 / totalW);
        namePx = Math.max(13, Math.floor(namePx * shrink));
        realmPx = Math.max(12, Math.floor(realmPx * shrink));
        ctx.font = `italic 700 ${namePx}px ${fontFamily}`;
        nameW = ctx.measureText(safeName).width;
        ctx.font = `italic 600 ${realmPx}px ${fontFamily}`;
        sepW = sepText ? ctx.measureText(sepText).width : 0;
        realmW = safeRealm ? ctx.measureText(safeRealm).width : 0;
        totalW = nameW + sepW + realmW;
      }

      // 飘逸行草凌空题款（微斜笔意 + 暖宣墨晕光环）
      const startX = -totalW * 0.5;
      ctx.save();
      ctx.translate(128, 25);
      ctx.transform(1, 0, -0.07, 1, 0, 0);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(244, 239, 228, 0.98)';
      ctx.shadowBlur = 9;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;

      for (let pass = 0; pass < 2; pass++) {
        ctx.font = `italic 700 ${namePx}px ${fontFamily}`;
        ctx.fillStyle = '#141311';
        ctx.fillText(safeName, startX, 0);
        if (safeRealm) {
          ctx.font = `italic 600 ${realmPx}px ${fontFamily}`;
          ctx.fillStyle = '#6e685e';
          ctx.fillText(sepText, startX + nameW, 0);
          ctx.fillStyle = isLive ? '#265446' : '#4c4740';
          ctx.fillText(safeRealm, startX + nameW + sepW, 0);
        }
      }
      ctx.restore();

      const tex = new THREE.CanvasTexture(c);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
      const spr = new THREE.Sprite(mat);
      spr.scale.set(2.75, 0.52, 1);
      spr.position.set(0, 2.72, 0);
      return { sprite: spr, tex, mat };
    }

    function getPeerSkillCalloutTex(role) {
      if (!THREE || typeof document === 'undefined') return null;
      const key = PEER_ROLE_SPECS[role] ? role : 'aoe';
      if (_peerSkillTexCache[key]) return _peerSkillTexCache[key];

      const spec = PEER_ROLE_SPECS[key];
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 56;
      const ctx = inkify2D(c.getContext('2d'));
      if (!ctx) return null;
      ctx.clearRect(0, 0, 256, 56);

      const label = spec.callout || spec.skillName;
      ctx.font = `italic 700 26px ${INK_CALLIGRAPHY_FONT}`;
      const tw = Math.min(220, Math.ceil(ctx.measureText(label).width));
      const brushRx = Math.min(122, tw * 0.62 + 24);

      // 泼墨飞白柔晕笔痕底韵（取代生硬黑框胶囊）
      ctx.save();
      ctx.translate(128, 28);
      ctx.scale(brushRx, 20);
      const bgGrad = ctx.createRadialGradient(0, 0, 0.1, 0, 0, 1);
      bgGrad.addColorStop(0.0, 'rgba(244, 238, 224, 0.88)');
      bgGrad.addColorStop(0.62, 'rgba(236, 228, 210, 0.62)');
      bgGrad.addColorStop(1.0, 'rgba(236, 228, 210, 0)');
      ctx.fillStyle = bgGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(128, 29);
      ctx.transform(1, 0, -0.10, 1, 0, 0);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(248, 243, 232, 0.98)';
      ctx.shadowBlur = 11;
      ctx.fillStyle = spec.badgeColor || '#1e1b18';
      ctx.fillText(label, 0, 0, 230);
      ctx.shadowColor = spec.badgeColor || 'rgba(43, 107, 92, 0.45)';
      ctx.shadowBlur = 5;
      ctx.fillText(label, 0, 0, 230);
      ctx.restore();

      const tex = new THREE.CanvasTexture(c);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      _peerSkillTexCache[key] = tex;
      return tex;
    }

    function disposePeer3D(p) {
      if (!p) return;
      if (scene && p.root3d) scene.remove(p.root3d);
      if (p.root3d) disposeGroupSafe(p.root3d);
      else if (p.model3d) disposeGroupSafe(p.model3d);
      if (p.nameMat) {
        try { p.nameMat.dispose(); } catch (_) {}
      }
      if (p.nameTex) {
        try { p.nameTex.dispose(); } catch (_) {}
      }
      if (p.skillMat) {
        try { p.skillMat.dispose(); } catch (_) {}
      }
      p.root3d = null;
      p.model3d = null;
      p.nameSprite = null;
      p.nameMat = null;
      p.nameTex = null;
      p.hpBarGroup = null;
      p.hpFill = null;
      p.shieldFill = null;
      p.shieldDomeMesh = null;
      p.skillSprite = null;
      p.skillMat = null;
    }

    function ensurePeer3DMesh(p) {
      if (mode2D || !scene || !THREE || p.root3d) return;
      const rootG = new THREE.Group();
      const pal = {
        blade: '#f3f0e6',
        edge: p.color || '#2b6b5c',
        guard: '#a6823c',
        vfx: p.color || '#2b6b5c',
      };
      const stage = p.realmStage;
      const man = buildSwordsmanSafe(pal, stage, {
        swordShape: p.swordShape || 'classic',
        isYujian: Boolean(p.isYujian),
        lite: true,
      });
      man.scale.setScalar(0.96);
      rootG.add(man);

      // 宣纸水墨渗化足影（共享贴图材质，自然融入宣纸大地）
      const peerShadowGeo = (ensureMobSharedGeos() && mobSharedGeos.shadow) || markSharedGeo(new THREE.CircleGeometry(0.95, 16));
      const shadowM = new THREE.Mesh(peerShadowGeo, getInkShadowBlotMat());
      shadowM.scale.setScalar(0.92);
      shadowM.position.y = 0.04;
      shadowM.renderOrder = 2;
      rootG.add(shadowM);

      // 60fps 轻量细墨画卷队友血条 + 金色护盾细条（共享几何体与材质，零每帧分配）
      const hpG = new THREE.Group();
      hpG.position.set(0, 2.38, 0);
      const pFrame = new THREE.Mesh(
        sharedPeerHpFrameGeo || markSharedGeo(new THREE.PlaneGeometry(1.29, 0.125)),
        getSharedBasicMat('#181715', true, 0.78)
      );
      pFrame.renderOrder = 22;
      hpG.add(pFrame);
      const pBg = new THREE.Mesh(
        sharedPeerHpBgGeo || markSharedGeo(new THREE.PlaneGeometry(1.25, 0.088)),
        getSharedBasicMat('#ebe4d5', true, 0.88)
      );
      pBg.position.z = 0.008;
      pBg.renderOrder = 23;
      hpG.add(pBg);
      const pHpFill = new THREE.Mesh(
        sharedPeerHpFillGeo || markSharedGeo(new THREE.PlaneGeometry(1.24, 0.075)),
        getSharedBasicMat('#2d6b56', true, 0.96)
      );
      pHpFill.position.set(0, 0.004, 0.015);
      pHpFill.renderOrder = 24;
      hpG.add(pHpFill);
      const pShFill = new THREE.Mesh(
        sharedPeerShFillGeo || markSharedGeo(new THREE.PlaneGeometry(1.24, 0.038)),
        getSharedBasicMat('#c8a85c', true, 0.96)
      );
      pShFill.position.set(0, -0.056, 0.018);
      pShFill.renderOrder = 25;
      pShFill.visible = false;
      hpG.add(pShFill);
      rootG.add(hpG);

      // 可复用半透明队友金色护盾光罩（默认隐藏，零每帧分配）
      const domeG = new THREE.Group();
      domeG.position.set(0, 1.15, 0);
      const domeMesh = new THREE.Mesh(
        sharedPeerShieldDomeGeo || markSharedGeo(new THREE.SphereGeometry(1.18, 12, 8)),
        getSharedBasicMat('#e6c56e', true, 0.20)
      );
      domeMesh.renderOrder = 17;
      domeG.add(domeMesh);
      const domeRing = new THREE.Mesh(
        sharedPeerShieldRingGeo || markSharedGeo(new THREE.TorusGeometry(1.18, 0.032, 6, 6)),
        getSharedBasicMat('#f0d47a', true, 0.68)
      );
      domeRing.rotation.x = Math.PI * 0.5;
      domeRing.renderOrder = 18;
      domeG.add(domeRing);
      domeG.visible = false;
      rootG.add(domeG);

      // 预烘焙角色技能浮标精灵（全局仅 4 张缓存纹理，零施法分配）
      const skillTex = getPeerSkillCalloutTex(p.role);
      if (skillTex) {
        const skillMat = new THREE.SpriteMaterial({ map: skillTex, transparent: true, depthWrite: false, opacity: 0.98 });
        const skillSpr = new THREE.Sprite(skillMat);
        skillSpr.scale.set(2.45, 0.54, 1);
        skillSpr.position.set(0, 3.22, 0);
        skillSpr.visible = false;
        skillSpr.renderOrder = 30;
        rootG.add(skillSpr);
        p.skillSprite = skillSpr;
        p.skillMat = skillMat;
      }

      const np = makePeerNameplateSprite(p.name, p.realm, p.color, p.isLive);
      if (np) {
        rootG.add(np.sprite);
        p.nameSprite = np.sprite;
        p.nameTex = np.tex;
        p.nameMat = np.mat;
      }

      rootG.position.set(p.x, p.y, p.z);
      scene.add(rootG);
      p.root3d = rootG;
      p.model3d = man;
      p.hpBarGroup = hpG;
      p.hpFill = pHpFill;
      p.shieldFill = pShFill;
      p.shieldDomeMesh = domeG;
    }

    function syncPeers(peerList) {
      coopPeersInitialized = true;
      // 默认纯独行修仙：未传入有效小队道友列表时彻底清空同屏队友并归零幻影护盾，绝不自动塞入 DEFAULT_COOP_PEERS！
      if (!Array.isArray(peerList) || peerList.length === 0) {
        for (let i = coopPeers.length - 1; i >= 0; i--) {
          disposePeer3D(coopPeers[i]);
        }
        coopPeers.length = 0;
        heroShield = 0;
        heroShieldTimer = 0;
        return;
      }
      const seenNames = new Set();
      const src = [];
      for (let i = 0; i < peerList.length && src.length < 4; i++) {
        const nm = String((peerList[i] && peerList[i].name) || '');
        if (nm && seenNames.has(nm)) continue;
        if (nm) seenNames.add(nm);
        src.push(peerList[i]);
      }
      if (!src.length) {
        for (let i = coopPeers.length - 1; i >= 0; i--) {
          disposePeer3D(coopPeers[i]);
        }
        coopPeers.length = 0;
        heroShield = 0;
        heroShieldTimer = 0;
        return;
      }

      const byId = Object.create(null);
      for (let i = 0; i < coopPeers.length; i++) {
        byId[coopPeers[i].id] = coopPeers[i];
      }

      const nextIds = new Set();
      for (let i = 0; i < src.length; i++) {
        const raw = src[i];
        if (!raw) continue;
        const id = String(raw.id || ('peer_' + i));
        nextIds.add(id);
        const existing = byId[id];
        const roleSpec = resolvePeerRoleSpec(raw, i);
        const name = String(raw.name || '同道剑修').slice(0, 10);
        const realm = String(raw.realm || '金丹').slice(0, 8);
        const swordShape = String(raw.sword_shape || raw.swordShape || 'classic');
        const isYujian = raw.is_yujian !== undefined ? Boolean(raw.is_yujian) : (raw.isYujian !== undefined ? Boolean(raw.isYujian) : realmNameToStage(realm) >= 2);
        const rawColor = String(raw.color || '');
        const color = (!rawColor || rawColor === '#2f5b82' || rawColor === '#2e3432') ? roleSpec.color : rawColor;
        const role = roleSpec.role;
        const roleLabel = String(raw.roleLabel || roleSpec.roleLabel);
        const skillName = String(raw.skillName || roleSpec.skillName);
        const isLive = Boolean(raw.is_live || raw.isLive);
        const rx = Number.isFinite(Number(raw.x)) ? Number(raw.x) : (heroPos.x + Math.cos(i * 1.65) * 9.5);
        const rz = Number.isFinite(Number(raw.z)) ? Number(raw.z) : (heroPos.z + Math.sin(i * 1.65) * 9.5);
        const rfacing = Number.isFinite(Number(raw.facing)) ? Number(raw.facing) : 0;

        if (existing) {
          const visualChanged = existing.name !== name || existing.realm !== realm || existing.isYujian !== isYujian || existing.swordShape !== swordShape || existing.role !== role;
          existing.name = name;
          existing.realm = realm;
          existing.realmStage = realmNameToStage(realm);
          existing.swordShape = swordShape;
          existing.isYujian = isYujian;
          existing.color = color;
          existing.role = role;
          existing.roleLabel = roleLabel;
          existing.skillName = skillName;
          existing.isLive = isLive;
          if (isLive) {
            existing.targetX = Math.max(-WORLD_RADIUS + 2, Math.min(WORLD_RADIUS - 2, rx));
            existing.targetZ = Math.max(-WORLD_RADIUS + 2, Math.min(WORLD_RADIUS - 2, rz));
            existing.targetFacing = rfacing;
            if (raw.slashing && existing.slashTimer <= 0.02 && !isPointInSafeZone(existing.x, existing.z) && !isPeacefulTownMode()) {
              existing.slashTimer = 0.28;
              existing.slashSwing = 1.0;
              spawn3DSlash(existing.x, existing.y, existing.z, existing.facing, existing.color, '#1c1c1a', 0.86, 0.18, false);
            }
          }
          if (visualChanged && !mode2D && ready) {
            disposePeer3D(existing);
            ensurePeer3DMesh(existing);
          }
        } else {
          // 初始将同屏道友轻柔置于主角附近视野圈内（6~14 单位），确保开屏即见并肩斩妖
          let ix = rx;
          let iz = rz;
          if (!isLive) {
            const distH = Math.hypot(ix - heroPos.x, iz - heroPos.z);
            if (distH > 18 || distH < 4.5) {
              const ang = (i * 1.58) + 0.45;
              const rad = 7.2 + (i % 3) * 2.6;
              ix = heroPos.x + Math.cos(ang) * rad;
              iz = heroPos.z + Math.sin(ang) * rad;
            }
          }
          const ir = Math.hypot(ix, iz);
          if (ir > WORLD_RADIUS - 3) {
            ix *= (WORLD_RADIUS - 3) / ir;
            iz *= (WORLD_RADIUS - 3) / ir;
          }
          const p = {
            id,
            name,
            realm,
            realmStage: realmNameToStage(realm),
            role,
            roleLabel,
            skillName,
            swordShape,
            isYujian,
            color,
            isLive,
            hp: 100,
            maxHp: 100,
            shield: 0,
            skillCd: 3.2 + i * 1.4,
            lastSkill: '',
            skillBannerTimer: 0,
            shieldDomeTimer: 0,
            healGlowTimer: 0,
            x: ix,
            y: terrainHeight(ix, iz),
            z: iz,
            vx: 0,
            vz: 0,
            targetX: ix,
            targetZ: iz,
            facing: rfacing,
            targetFacing: rfacing,
            yaw: Math.atan2(Math.cos(rfacing), Math.sin(rfacing)),
            slashTimer: 0,
            slashDuration: 0.28,
            slashSwing: 0,
            slashCd: 0.7 + i * 0.42,
            slashCombo: 0,
            phase: i * 1.73 + 0.5,
            roamAngle: i * 1.55,
            actionMode: 'idle',
            root3d: null,
            model3d: null,
            nameSprite: null,
            nameTex: null,
            nameMat: null,
            hpBarGroup: null,
            hpFill: null,
            shieldFill: null,
            shieldDomeMesh: null,
            skillSprite: null,
            skillMat: null,
          };
          coopPeers.push(p);
          if (ready && !mode2D) ensurePeer3DMesh(p);
        }
      }

      for (let i = coopPeers.length - 1; i >= 0; i--) {
        if (!nextIds.has(coopPeers[i].id)) {
          disposePeer3D(coopPeers[i]);
          coopPeers.splice(i, 1);
        }
      }
      let hasSupportPeer = false;
      for (let i = 0; i < coopPeers.length; i++) {
        if (coopPeers[i].role === 'tank' || coopPeers[i].role === 'healer') {
          hasSupportPeer = true;
          break;
        }
      }
      if (!hasSupportPeer) {
        heroShield = 0;
        heroShieldTimer = 0;
      }
    }

    function updateCoopPeers(dt) {
      if (!coopPeers.length) return;
      const ink = !mode2D ? getInkStage() : null;
      const hasArticulated = Boolean(ink && typeof ink.animate3DSwordsman === 'function');
      const peacefulTown = isPeacefulTownMode();

      // 集合御剑队列朝向基准（V 字御剑编队）
      let rallyFwdX = Math.cos(heroFacing);
      let rallyFwdZ = Math.sin(heroFacing);
      if (rallyState.active) {
        const rdx = rallyState.x - heroPos.x;
        const rdz = rallyState.z - heroPos.z;
        const rd = Math.hypot(rdx, rdz);
        if (rd > 0.5) {
          rallyFwdX = rdx / rd;
          rallyFwdZ = rdz / rd;
        }
      }
      const rallyRightX = -rallyFwdZ;
      const rallyRightZ = rallyFwdX;

      for (let i = 0; i < coopPeers.length; i++) {
        const p = coopPeers[i];
        if (!mode2D && !p.root3d && scene) ensurePeer3DMesh(p);

        if (p.slashTimer > 0) p.slashTimer = Math.max(0, p.slashTimer - dt);
        if (p.slashSwing > 0) p.slashSwing = Math.max(0, p.slashSwing - 4.0 * dt);
        if (p.slashCd > 0) p.slashCd = Math.max(0, p.slashCd - dt);
        if (p.skillCd > 0) p.skillCd = Math.max(0, p.skillCd - dt);
        if (p.skillBannerTimer > 0) p.skillBannerTimer = Math.max(0, p.skillBannerTimer - dt);
        if (p.shieldDomeTimer > 0) {
          p.shieldDomeTimer = Math.max(0, p.shieldDomeTimer - dt);
        } else if (p.shield > 0) {
          p.shield = Math.max(0, p.shield - 14 * dt);
          if (p.shield < 0.5) p.shield = 0;
        }
        if (p.healGlowTimer > 0) p.healGlowTimer = Math.max(0, p.healGlowTimer - dt);

        const peerInTown = isPointInSafeZone(p.x, p.z);
        if (peerInTown && p.hp < p.maxHp) {
          p.hp = Math.min(p.maxHp, p.hp + 18 * dt);
        }

        let wishX = 0;
        let wishZ = 0;
        let moveFactor = 0;
        let speedMax = p.isYujian ? 7.6 : 6.4;
        let bestMob = null;
        let peerCombatTarget = null;
        let peerAnchorDist = Infinity;
        const distHero = Math.hypot(p.x - heroPos.x, p.z - heroPos.z);

        if (p.isLive) {
          const dx = p.targetX - p.x;
          const dz = p.targetZ - p.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.25) {
            wishX = dx / dist;
            wishZ = dz / dist;
            moveFactor = Math.min(1.2, dist * 0.7);
          }
        } else if (rallyState.active) {
          // V 字御剑编队随主角一同飞出青云仙镇赶赴集合剑幡
          const side = (i % 2 === 0) ? 1 : -1;
          const rank = Math.floor(i / 2) + 1;
          const backDist = (rallyState.squadRally ? 2.8 : 3.2) * rank;
          const wingDist = (rallyState.squadRally ? 2.6 : 3.0) * rank * side;
          const slotX = heroPos.x - rallyFwdX * backDist + rallyRightX * wingDist;
          const slotZ = heroPos.z - rallyFwdZ * backDist + rallyRightZ * wingDist;
          const dx = slotX - p.x;
          const dz = slotZ - p.z;
          const d = Math.hypot(dx, dz);
          speedMax = rallyState.squadRally ? 15.8 : 14.8;
          if (d > 0.55) {
            wishX = dx / d;
            wishZ = dz / d;
            moveFactor = Math.min(1.18, 0.55 + d * 0.22);
          } else {
            wishX = rallyFwdX;
            wishZ = rallyFwdZ;
            moveFactor = 0.88;
          }
        } else {
          // 仅在野外（非青云仙镇安全区）寻找附近妖物共同斩杀
          if (!peacefulTown && !peerInTown) {
            let bestDist = Infinity;
            for (let j = 0; j < mobs.length; j++) {
              const m = mobs[j];
              if (isPointInSafeZone(m.x, m.z)) continue;
              const dm = Math.hypot(m.x - p.x, m.z - p.z);
              const dh = Math.hypot(m.x - heroPos.x, m.z - heroPos.z);
              const score = dm + (dh > 22 ? (dh - 22) * 1.6 : 0);
              if (score < bestDist) {
                bestDist = score;
                bestMob = m;
              }
            }
          }

          if (distHero > 25.0) {
            // 距主角过远时御剑归队至视野圈
            const angBack = Math.atan2(heroPos.z - p.z, heroPos.x - p.x) + (i - 1.5) * 0.28;
            wishX = Math.cos(angBack);
            wishZ = Math.sin(angBack);
            moveFactor = 1.05;
            speedMax = Math.max(speedMax, 11.2);
          } else if (bestMob) {
            // MMO 职业战术站位：稳立定势面敌，彻底取消绕圈打转
            const baseAng = Math.atan2(bestMob.z - heroPos.z, bestMob.x - heroPos.x);
            let idealR = 3.5;
            let angOff = (i % 2 === 0 ? 0.95 : -0.95);
            if (p.role === 'tank') {
              idealR = 2.1;
              angOff = 0;
            } else if (p.role === 'burst') {
              idealR = 3.5;
              angOff = 0.95;
            } else if (p.role === 'aoe') {
              idealR = 4.0;
              angOff = -0.95;
            } else if (p.role === 'healer') {
              idealR = 5.6;
              angOff = Math.PI;
            }
            // 同定位道友微调站位角，避免重叠
            let sameRoleRank = 0;
            for (let k = 0; k < i; k++) {
              if (coopPeers[k].role === p.role) sameRoleRank++;
            }
            if (sameRoleRank > 0) {
              angOff += (sameRoleRank % 2 === 1 ? 1 : -1) * 0.36 * Math.ceil(sameRoleRank * 0.5);
            }
            const anchorAng = baseAng + angOff;
            const anchorX = bestMob.x + Math.cos(anchorAng) * idealR;
            const anchorZ = bestMob.z + Math.sin(anchorAng) * idealR;
            const adx = anchorX - p.x;
            const adz = anchorZ - p.z;
            peerAnchorDist = Math.hypot(adx, adz);
            peerCombatTarget = bestMob;

            if (peerAnchorDist > 1.0) {
              wishX = adx / peerAnchorDist;
              wishZ = adz / peerAnchorDist;
              moveFactor = Math.min(0.92, 0.48 + peerAnchorDist * 0.14);
            } else {
              // 抵达战位后稳立不动，面向妖物出剑
              wishX = 0;
              wishZ = 0;
              moveFactor = 0;
            }

            const distToMob = Math.hypot(bestMob.x - p.x, bestMob.z - p.z) || 1;
            if (peerAnchorDist <= 1.25 || distToMob <= idealR + 1.2) {
              // 野外轻度交锋消耗（前排优先扣护盾，保证治疗回血价值）
              if (p.role !== 'healer' && bestMob.species !== 'treasure' && distToMob <= 4.8 && Math.random() < 0.75 * dt) {
                let chip = 6 + Math.random() * 5;
                if (p.shield > 0) {
                  const ab = Math.min(p.shield, chip);
                  p.shield = Math.max(0, p.shield - ab);
                  chip -= ab;
                }
                if (chip > 0) {
                  p.hp = Math.max(32, p.hp - chip);
                }
              }

              if (p.role !== 'healer' && p.slashCd <= 0 && !peerInTown && !peacefulTown) {
                p.slashCd = 1.35 + ((i * 0.31 + Math.random() * 0.55) % 0.85);
                p.slashTimer = p.slashDuration;
                p.slashSwing = 1.0;
                p.slashCombo = (p.slashCombo + 1) % 3;
                const aimMob = Math.atan2(bestMob.z - p.z, bestMob.x - p.x);
                p.facing = aimMob;
                spawn3DSlash(
                  p.x, p.y, p.z,
                  aimMob,
                  p.color || '#2b6b5c',
                  '#1c1c1a',
                  0.84,
                  p.slashCombo === 1 ? -0.22 : 0.20,
                  false
                );
                bestMob.hitFlash = Math.max(bestMob.hitFlash, 0.72);
                bestMob.vx += Math.cos(aimMob) * 2.2;
                bestMob.vz += Math.sin(aimMob) * 2.2;
                if (Math.random() < 0.45) {
                  spawnParticles(bestMob.x, bestMob.y + 0.7, bestMob.z, 2, p.color || '#2b6b5c', '#1c1c1a', 0.65, false);
                }
              }
            }
          } else {
            p.roamAngle += 0.32 * dt * (i % 2 === 0 ? 1 : -1);
            const tx = heroPos.x + Math.cos(p.roamAngle) * (8.5 + (i % 3) * 2.2);
            const tz = heroPos.z + Math.sin(p.roamAngle) * (8.5 + (i % 3) * 2.2);
            const dx = tx - p.x;
            const dz = tz - p.z;
            const d = Math.hypot(dx, dz) || 1;
            if (d > 0.6) {
              wishX = dx / d;
              wishZ = dz / d;
              moveFactor = 0.6;
            }
          }
        }

        const blend = 1 - Math.exp(-(rallyState.active ? 10.5 : 8.5) * dt);
        p.vx += (wishX * speedMax * moveFactor - p.vx) * blend;
        p.vz += (wishZ * speedMax * moveFactor - p.vz) * blend;
        p.x += p.vx * dt;
        p.z += p.vz * dt;

        const pr = Math.hypot(p.x, p.z);
        if (pr > WORLD_RADIUS - 2.0) {
          const cs = (WORLD_RADIUS - 2.0) / pr;
          p.x *= cs;
          p.z *= cs;
        }
        p.y = terrainHeight(p.x, p.z);

        // 野外队友定位绝技施放（严格禁止在青云仙镇安全区内触发！）
        const distHeroNow = Math.hypot(p.x - heroPos.x, p.z - heroPos.z);
        if (!rallyState.active && !peacefulTown && !isPointInSafeZone(p.x, p.z) && heroDeadTimer <= 0 && distHeroNow <= 30.0 && p.skillCd <= 0) {
          if (p.role === 'tank') {
            p.skillCd = 6.8;
            p.shieldDomeTimer = 4.5;
            p.shield = 40;
            p.lastSkill = '🛡 玄墨护盾';
            p.skillBannerTimer = 1.6;
            heroMaxShield = Math.max(1, Math.round(heroMaxHp * 0.35));
            const shieldGrant = Math.round(heroMaxHp * 0.22);
            heroShield = Math.min(heroMaxShield, heroShield + shieldGrant);
            heroShieldTimer = 7.5;
            for (let k = 0; k < coopPeers.length; k++) {
              const other = coopPeers[k];
              if (other !== p && Math.hypot(other.x - p.x, other.z - p.z) <= 28) {
                other.shield = Math.max(other.shield, 24);
                other.shieldDomeTimer = Math.max(other.shieldDomeTimer, 2.8);
              }
            }
            spawn3DRing(p.x, p.y + 0.08, p.z, 3.8, '#d4a846', 1.9);
            spawn3DRing(heroPos.x, heroPos.y + 0.10, heroPos.z, 4.0, '#e6c56e', 1.9);
            spawnParticles(heroPos.x, heroPos.y + 1.05, heroPos.z, 7, '#e6c56e', '#2b6b5c', 0.85, false);
            if (typeof cfgOnPeerSkill === 'function') {
              try {
                cfgOnPeerSkill({
                  peerName: p.name,
                  role: 'tank',
                  skill: '玄墨护盾',
                  effect: 'shield',
                  amount: shieldGrant,
                });
              } catch (_) {}
            }
          } else if (p.role === 'healer') {
            p.skillCd = 6.2;
            p.healGlowTimer = 2.0;
            p.lastSkill = '✚ 青莲回春';
            p.skillBannerTimer = 1.6;
            const healAmt = Math.round(heroMaxHp * 0.14);
            heroHp = Math.min(heroMaxHp, heroHp + healAmt);
            for (let k = 0; k < coopPeers.length; k++) {
              const other = coopPeers[k];
              if (Math.hypot(other.x - p.x, other.z - p.z) <= 30) {
                other.hp = Math.min(other.maxHp, other.hp + 28);
                other.healGlowTimer = Math.max(other.healGlowTimer, 1.5);
              }
            }
            spawn3DRing(p.x, p.y + 0.08, p.z, 3.8, '#2d8a68', 1.8);
            spawn3DRing(heroPos.x, heroPos.y + 0.08, heroPos.z, 3.9, '#4ec795', 1.8);
            spawnParticles(p.x, p.y + 0.72, p.z, 6, '#4ec795', '#ccefe0', 0.72, true);
            spawnParticles(heroPos.x, heroPos.y + 0.80, heroPos.z, 8, '#4ec795', '#e4f7ee', 0.78, true);
            if (typeof cfgOnPeerSkill === 'function') {
              try {
                cfgOnPeerSkill({
                  peerName: p.name,
                  role: 'healer',
                  skill: '青莲回春',
                  effect: 'heal',
                  amount: healAmt,
                });
              } catch (_) {}
            }
          } else if (p.role === 'aoe') {
            p.skillCd = 5.4;
            p.lastSkill = '⚔ 青莲剑雨';
            p.skillBannerTimer = 1.5;
            p.slashTimer = p.slashDuration;
            p.slashSwing = 1.0;
            const targets = [];
            for (let j = 0; j < mobs.length; j++) {
              const m = mobs[j];
              if (isPointInSafeZone(m.x, m.z)) continue;
              const d = Math.hypot(m.x - p.x, m.z - p.z);
              if (d <= 34) targets.push({ m, d });
            }
            targets.sort((a, b) => a.d - b.d);
            for (let k = 0; k < 4; k++) {
              const tm = targets.length ? targets[k % targets.length].m : null;
              const ox = tm
                ? tm.x + (k >= targets.length ? (Math.random() - 0.5) * 3.0 : 0)
                : (p.x + Math.cos(p.facing + (k - 1.5) * 0.45) * 6.5);
              const oz = tm
                ? tm.z + (k >= targets.length ? (Math.random() - 0.5) * 3.0 : 0)
                : (p.z + Math.sin(p.facing + (k - 1.5) * 0.45) * 6.5);
              const oy = terrainHeight(ox, oz);
              spawnRainSword(ox, oy, oz, '#2b6b5c', k * 0.12, 0.86);
              if (tm) {
                tm.hitFlash = Math.max(tm.hitFlash, 0.8);
              }
            }
            spawn3DRing(p.x, p.y + 0.08, p.z, 3.6, '#2b6b5c', 2.2);
            if (targets.length) {
              const t0 = targets[0].m;
              spawn3DRing(t0.x, t0.y + 0.08, t0.z, 4.4, '#4ea88e', 2.0);
            }
            if (typeof cfgOnPeerSkill === 'function') {
              try {
                cfgOnPeerSkill({
                  peerName: p.name,
                  role: 'aoe',
                  skill: '青莲剑雨',
                  effect: 'aoe',
                  amount: 0,
                });
              } catch (_) {}
            }
          } else if (p.role === 'burst') {
            p.skillCd = 4.8;
            p.lastSkill = '🔥 赤霄烈斩';
            p.skillBannerTimer = 1.5;
            p.slashTimer = p.slashDuration;
            p.slashSwing = 1.0;
            let nearest = bestMob;
            if (!nearest) {
              let minD = 34;
              for (let j = 0; j < mobs.length; j++) {
                const m = mobs[j];
                if (isPointInSafeZone(m.x, m.z)) continue;
                const d = Math.hypot(m.x - p.x, m.z - p.z);
                if (d < minD) { minD = d; nearest = m; }
              }
            }
            const aim = nearest ? Math.atan2(nearest.z - p.z, nearest.x - p.x) : p.facing;
            p.facing = aim;
            spawn3DSlash(p.x, p.y + 0.12, p.z, aim, '#a93629', '#e6b856', 1.48, 0.16, false);
            const sx = nearest ? nearest.x : (p.x + Math.cos(aim) * 4.2);
            const sz = nearest ? nearest.z : (p.z + Math.sin(aim) * 4.2);
            const sy = nearest ? nearest.y : terrainHeight(sx, sz);
            spawn3DRing(sx, sy + 0.08, sz, 3.8, '#a93629', 2.3);
            spawnParticles(sx, sy + 0.9, sz, 8, '#a93629', '#e6b856', 1.05, false);
            if (nearest) {
              nearest.hitFlash = Math.max(nearest.hitFlash, 0.9);
              nearest.vx += Math.cos(aim) * 4.0;
              nearest.vz += Math.sin(aim) * 4.0;
            }
            if (typeof cfgOnPeerSkill === 'function') {
              try {
                cfgOnPeerSkill({
                  peerName: p.name,
                  role: 'burst',
                  skill: '赤霄烈斩',
                  effect: 'burst',
                  amount: 0,
                });
              } catch (_) {}
            }
          }
        }

        const spdNow = Math.hypot(p.vx, p.vz);
        if (peerCombatTarget && (peerAnchorDist <= 1.25 || p.slashTimer > 0.02)) {
          const desired = Math.atan2(peerCombatTarget.z - p.z, peerCombatTarget.x - p.x);
          let diff = desired - p.facing;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          p.facing += diff * (1 - Math.exp(-12 * dt));
        } else if (spdNow > 0.35 && p.slashTimer <= 0.02) {
          const desired = Math.atan2(p.vz, p.vx);
          let diff = desired - p.facing;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          p.facing += diff * (1 - Math.exp(-10 * dt));
        } else if (p.isLive && Number.isFinite(p.targetFacing)) {
          let diff = p.targetFacing - p.facing;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          p.facing += diff * (1 - Math.exp(-10 * dt));
        }
        p.yaw = Math.atan2(Math.cos(p.facing), Math.sin(p.facing));

        const rallyFlying = rallyState.active && spdNow > 0.6;
        if (p.slashTimer > 0) {
          p.actionMode = p.slashCombo === 1 ? 'slash2' : 'slash1';
        } else if (rallyFlying) {
          p.actionMode = 'yujian_ride';
        } else if (spdNow > 0.35) {
          p.actionMode = p.isYujian ? 'yujian_ride' : 'walk';
        } else {
          p.actionMode = 'idle';
        }

        if (!mode2D && p.root3d) {
          const hover = hasArticulated
            ? 0
            : ((p.isYujian || rallyFlying) ? (0.34 + Math.sin(clockTime * 3.1 + p.phase) * 0.08) : (Math.abs(Math.sin(clockTime * 9.0 + p.phase)) * Math.min(1, spdNow / 6) * 0.08));
          p.root3d.position.set(p.x, p.y + hover, p.z);
          p.root3d.rotation.y = p.yaw;

          if (p.model3d) {
            const sProg = p.slashTimer > 0 ? Math.max(0, Math.min(1, 1 - p.slashTimer / p.slashDuration)) : 0;
            if (hasArticulated) {
              p.model3d.rotation.set(0, 0, 0);
              ink.animate3DSwordsman(p.model3d, {
                mode: p.actionMode,
                time: clockTime + p.phase,
                speed: spdNow,
                slashProgress: sProg,
                slashCombo: p.slashCombo,
                castProgress: 0,
                dashProgress: 0,
                isYujian: p.isYujian || rallyFlying,
              });
            } else {
              const sSin = Math.sin(p.slashSwing * Math.PI);
              p.model3d.rotation.x = Math.min(0.18, (spdNow / 14) * 0.18) + sSin * 0.22;
              p.model3d.rotation.y = sSin * (p.slashCombo === 1 ? -0.68 : 0.68);
            }
          }

          // 60fps 轻量队友 3D 血条/护盾条朝向相机更新（零分配）
          if (p.hpBarGroup && camera && _qInv) {
            _qInv.copy(p.root3d.quaternion).invert().multiply(camera.quaternion);
            p.hpBarGroup.quaternion.copy(_qInv);
            const hpRatio = p.maxHp > 0 ? Math.max(0.001, Math.min(1, p.hp / p.maxHp)) : 1;
            if (p.hpFill) {
              p.hpFill.scale.x = hpRatio;
              p.hpFill.position.x = -(1 - hpRatio) * 0.62;
            }
            if (p.shieldFill) {
              const shRatio = p.maxHp > 0 ? Math.max(0, Math.min(1, p.shield / p.maxHp)) : 0;
              p.shieldFill.visible = shRatio > 0.01;
              if (p.shieldFill.visible) {
                p.shieldFill.scale.x = shRatio;
                p.shieldFill.position.x = -(1 - shRatio) * 0.62;
              }
            }
          }

          // 3D 护盾光罩显隐与微旋
          if (p.shieldDomeMesh) {
            const showDome = p.shieldDomeTimer > 0 || p.shield > 1;
            p.shieldDomeMesh.visible = showDome;
            if (showDome) {
              p.shieldDomeMesh.rotation.y = clockTime * 1.6 + p.phase;
              p.shieldDomeMesh.scale.setScalar(0.96 + Math.sin(clockTime * 5.2 + p.phase) * 0.04);
            }
          }

          // 3D 预缓存技能浮标轻缓上浮（零纹理创建）
          if (p.skillSprite) {
            if (p.skillBannerTimer > 0) {
              p.skillSprite.visible = true;
              const prog = 1 - Math.max(0, Math.min(1, p.skillBannerTimer / 1.6));
              p.skillSprite.position.y = 3.22 + prog * 0.56;
              if (p.skillMat) {
                p.skillMat.opacity = p.skillBannerTimer < 0.35 ? Math.max(0, p.skillBannerTimer / 0.35) : 0.98;
              }
            } else {
              p.skillSprite.visible = false;
            }
          }
        }
      }
    }

    function getHeroState() {
      return {
        x: heroPos.x,
        y: heroPos.y,
        z: heroPos.z,
        facing: heroFacing,
        slashing: slashTimer > 0,
      };
    }

    function removeMobAt(idx) {
      const m = mobs[idx];
      if (!m) return;
      if (manualLockedMob === m) {
        manualLockedMob = null;
      }
      if (hoveredMob === m) {
        hoveredMob = null;
      }
      if (lockedTargetMob === m) {
        lockedTargetMob = null;
        lockedTargetTimer = 0;
      }
      if (lastHitMob === m) {
        lastHitMob = null;
        lastHitMobAt = -99;
      }
      if (focusedCombatMob === m) {
        focusedCombatMob = null;
      }
      if (scene && m.mesh) {
        scene.remove(m.mesh);
        releaseDemonMesh(m.mesh);
      }
      mobs.splice(idx, 1);
    }

    function resolveRegionForPoint(x, z) {
      const rOrigin = Math.hypot(x, z);
      if (rOrigin <= TOWN_SAFE_RADIUS || Math.hypot(x, z + 22) <= 6.5) {
        return { lm: LANDMARKS[0], dist: rOrigin, inTerritory: true };
      }
      // 东行青石古道新手缓冲走廊：青云仙镇 (0,0) 至幽篁竹海 (72,-14) 一带恒归幽篁竹海（一阶适宜）
      if (x >= 16 && x <= 72 && Math.abs(z + 6) <= 26) {
        return {
          lm: LANDMARKS[1],
          dist: Math.hypot(x - LANDMARKS[1].x, z - LANDMARKS[1].z),
          inTerritory: true,
        };
      }
      let insideBest = null;
      let insideDist = Infinity;
      let nearestWild = LANDMARKS[1];
      let nearestWildDist = Infinity;
      for (let i = 1; i < LANDMARKS.length; i++) {
        const lm = LANDMARKS[i];
        const d = Math.hypot(x - lm.x, z - lm.z);
        const tR = lm.territoryR || 34;
        if (d <= tR && d < insideDist) {
          insideDist = d;
          insideBest = lm;
        }
        if (d < nearestWildDist) {
          nearestWildDist = d;
          nearestWild = lm;
        }
      }
      if (insideBest) {
        return { lm: insideBest, dist: insideDist, inTerritory: true };
      }
      if (rOrigin < nearestWildDist && rOrigin <= 34.0) {
        return { lm: LANDMARKS[0], dist: rOrigin, inTerritory: false };
      }
      return { lm: nearestWild, dist: nearestWildDist, inTerritory: false };
    }

    function getLandmarkForPoint(x, z) {
      return resolveRegionForPoint(x, z).lm;
    }

    function isPointInSafeZone(x, z) {
      return Math.hypot(x, z) <= TOWN_SAFE_RADIUS || Math.hypot(x, z + 22) <= 6.5;
    }

    function isPeacefulTownMode() {
      return !cfgBossMode && !cfgTrialMode && isPointInSafeZone(heroPos.x, heroPos.z);
    }

    function getMobDisplayName(m) {
      if (!m) return '山海妖兽';
      if (m.name) return m.name;
      if (m.specialKind && SPECIAL_LABELS[m.specialKind]) return SPECIAL_LABELS[m.specialKind];
      return SPECIES_NAMES[m.species] || '山海妖兽';
    }

    function computeDangerState() {
      const curLandmark = getNearestLandmark();
      const inTown = isPointInSafeZone(heroPos.x, heroPos.z);
      const dangerDiff = curLandmark.isTown ? -1 : ((curLandmark.reqStage || 0) - cfgRealmStage);
      let dangerLv = 1;
      let dangerLabel = '适宜';
      if (inTown) {
        dangerLv = 0;
        dangerLabel = '安全区';
      } else if (dangerDiff <= 0) {
        dangerLv = 1;
        dangerLabel = '适宜';
      } else if (dangerDiff === 1) {
        dangerLv = 2;
        dangerLabel = '凶险';
      } else {
        dangerLv = 3;
        dangerLabel = '绝境';
      }
      curInTown = inTown;
      curDangerLv = dangerLv;
      curDangerLabel = dangerLabel;
      return { curLandmark, inTown, dangerDiff, dangerLv, dangerLabel };
    }

    function triggerHeroDeath(curLandmark, dangerLabel) {
      heroHp = 0;
      heroShield = 0;
      heroShieldTimer = 0;
      heroDeadTimer = 1.6;
      autoRoam = false;
      moveTarget = null;
      if (rallyState.active) cancelRally();
      dashTimer = 0;
      heroVel.x = 0;
      heroVel.z = 0;

      spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 4.4, '#9e3026', 1.8);
      spawn3DRing(heroPos.x, heroPos.y + 0.08, heroPos.z, 2.8, '#1a1615', 2.4);
      spawnParticles(heroPos.x, heroPos.y + 0.95, heroPos.z, 18, '#9e3026', '#181414', 1.35, false);
      shakeAmt = Math.max(shakeAmt, 0.42);
      setFlashColor('#9e3026');
      flashVal = Math.max(flashVal, 0.42);

      if (typeof cfgOnHeroDeath === 'function') {
        try {
          cfgOnHeroDeath({
            regionName: (curLandmark && curLandmark.name) || '荒野',
            dangerLabel: dangerLabel || '绝境',
          });
        } catch (_) {}
      }
    }

    function spawnStormBoltAtAscension() {
      if (!ready) return;
      const tx = (Math.random() - 0.5) * 2.6;
      const tz = -22 + (Math.random() - 0.5) * 2.6;
      const ty = terrainHeight(tx, tz) + 1.05;

      // 共同落雷环、雷火花与屏幕微震闪烁
      spawn3DRing(tx, ty, tz, 4.8, '#f2d070', 3.0);
      spawn3DRing(tx, ty + 0.06, tz, 3.1, '#7ab8f5', 3.6);
      spawnParticles(tx, ty + 0.65, tz, 10, '#fff3b8', '#4a7eb8', 1.35, false);
      setFlashColor('#dce8ff');
      flashVal = Math.max(flashVal, 0.24);
      shakeAmt = Math.max(shakeAmt, 0.22);

      const segCount = 7;
      const topY = ty + 22.0;
      const pts = [];
      for (let i = 0; i <= segCount; i++) {
        const t = i / segCount;
        const j = (i === 0 || i === segCount) ? 0 : (1.0 - Math.abs(t - 0.5) * 1.4);
        pts.push({
          x: tx + (Math.random() - 0.5) * 2.6 * j,
          y: topY + (ty - topY) * t,
          z: tz + (Math.random() - 0.5) * 2.6 * j,
        });
      }

      if (mode2D) {
        if (stormBolts2d.length < 10) {
          stormBolts2d.push({ pts, life: 1.0, tx, ty, tz });
        }
        return;
      }

      if (!scene || !THREE || !sharedBoltSegGeo) return;
      const boltGroup = new THREE.Group();
      const coreMat = getSharedBasicMat('#fff8d6', false, 0.96);
      const glowMat = getSharedBasicMat('#6cb8ff', false, 0.44);
      for (let i = 0; i < segCount; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        _v1.set(a.x, a.y, a.z);
        _v2.set(b.x, b.y, b.z);
        _v3.subVectors(_v2, _v1);
        const len = Math.max(0.1, _v3.length());
        _v4.copy(_v3).divideScalar(len);

        const core = new THREE.Mesh(sharedBoltSegGeo, coreMat);
        core.position.set((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, (a.z + b.z) * 0.5);
        core.scale.set(0.14, len * 1.04, 0.14);
        core.quaternion.setFromUnitVectors(_upAxis, _v4);
        boltGroup.add(core);

        const glow = new THREE.Mesh(sharedBoltSegGeo, glowMat);
        glow.position.copy(core.position);
        glow.scale.set(0.42, len * 1.04, 0.42);
        glow.quaternion.copy(core.quaternion);
        boltGroup.add(glow);
      }
      scene.add(boltGroup);
      stormBolts3d.push({ group: boltGroup, life: 1.0 });
    }

    function setWorldStorm(active) {
      worldStormActive = Boolean(active);
      if (worldStormActive) {
        stormBoltTimer = 0.08;
      }
    }

    function teleportToAscensionTerrace() {
      if (!ready) return { x: 0, z: -22, name: '升仙台' };
      const tx = 0;
      const tz = -22;
      const ty = terrainHeight(tx, tz) + getAscensionStepHeight(tx, tz);
      heroPos.x = tx;
      heroPos.y = ty;
      heroPos.z = tz;
      heroVel.x = 0;
      heroVel.y = 0;
      heroVel.z = 0;
      moveTarget = null;
      if (rallyState.active) cancelRally();
      dashTimer = 0;
      manualFlightTimer = 1.4;
      heroFacing = Math.PI * 0.5;
      heroYaw = 0;

      if (!mode2D && camPos && camLook) {
        camPos.set(tx, ty + camDist * 0.78, tz + camDist * 0.62);
        camLook.set(tx, ty + 0.55, tz);
        if (camera) {
          camera.position.copy(camPos);
          camera.lookAt(camLook);
        }
        if (heroRoot) heroRoot.position.set(tx, ty, tz);
      } else {
        cam2dX = tx;
        cam2dZ = tz;
      }

      spawn3DRing(tx, ty, tz, 4.6, '#c89c3c', 1.8);
      spawn3DRing(tx, ty + 0.06, tz, 3.0, '#9e3026', 2.4);
      spawnParticles(tx, ty + 0.95, tz, 14, '#f2d070', '#9e3026', 1.15, true);

      return { x: 0, z: -22, name: '升仙台' };
    }

    const MANUAL_LOCK_MAX_DIST = 48.0;
    const CAST_RANGE_DEFAULT = 11.5;

    function ensureMobUid(m) {
      if (!m) return '';
      if (!m.uid) m.uid = 'mob_' + (++_mobUidSeq);
      return m.uid;
    }

    function validateManualLockedMob() {
      if (isPeacefulTownMode() || heroDeadTimer > 0) {
        manualLockedMob = null;
        hoveredMob = null;
        return null;
      }
      if (hoveredMob && (hoveredMob.hp <= 0 || mobs.indexOf(hoveredMob) < 0)) {
        hoveredMob = null;
      }
      if (!manualLockedMob) return null;
      if (manualLockedMob.hp <= 0 || mobs.indexOf(manualLockedMob) < 0) {
        manualLockedMob = null;
        return null;
      }
      const d = Math.hypot(manualLockedMob.x - heroPos.x, manualLockedMob.z - heroPos.z);
      if (d > MANUAL_LOCK_MAX_DIST) {
        manualLockedMob = null;
        return null;
      }
      return manualLockedMob;
    }

    function serializeTargetMob(m, forceLocked = null) {
      if (!m) return null;
      const d = Math.hypot(m.x - heroPos.x, m.z - heroPos.z);
      const rStage = Number.isFinite(m.realmStage) ? m.realmStage : (m.reqStage || 0);
      const rName = m.realmName || formatMobRealmLabel(rStage, Boolean(m.elite || m.isBoss));
      const isLocked = forceLocked !== null ? Boolean(forceLocked) : Boolean(manualLockedMob && m === manualLockedMob);
      return {
        uid: ensureMobUid(m),
        name: getMobDisplayName(m),
        species: m.species,
        hp: Math.max(0, Math.round(m.hp)),
        maxHp: Math.max(1, Math.round(m.maxHp)),
        elite: Boolean(m.elite),
        isBoss: Boolean(m.isBoss),
        realmStage: rStage,
        realmName: rName,
        tierTag: m.tierTag || '一阶 · 凡胎',
        x: m.x,
        z: m.z,
        dist: Number(d.toFixed(1)),
        inCastRange: d <= CAST_RANGE_DEFAULT,
        locked: isLocked,
      };
    }

    function projectWorldToScreen(wx, wy, wz) {
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      if (mode2D) {
        const ppu = getPxPerUnit2D();
        const p = w2s2D(wx, wz, wy, ppu);
        return {
          x: rect.left + p.x,
          y: rect.top + p.y,
          localX: p.x,
          localY: p.y,
          visible: p.x >= -120 && p.x <= rect.width + 120 && p.y >= -120 && p.y <= rect.height + 120,
        };
      }
      if (!camera || !_v3) return null;
      _v3.set(wx, wy, wz);
      _v3.project(camera);
      const lx = (_v3.x * 0.5 + 0.5) * rect.width;
      const ly = (-_v3.y * 0.5 + 0.5) * rect.height;
      const inFrustum = _v3.z >= -1 && _v3.z <= 1;
      return {
        x: rect.left + lx,
        y: rect.top + ly,
        localX: lx,
        localY: ly,
        visible: inFrustum && lx >= -120 && lx <= rect.width + 120 && ly >= -120 && ly <= rect.height + 120,
      };
    }

    function resolveTargetMob() {
      let target = validateManualLockedMob();
      if (!target && lockedTargetMob && lockedTargetTimer > 0 && lockedTargetMob.hp > 0) {
        const dLock = Math.hypot(lockedTargetMob.x - heroPos.x, lockedTargetMob.z - heroPos.z);
        const lockRange = lockedTargetMob.isBoss ? 38.0 : 18.0;
        if (dLock <= lockRange && mobs.indexOf(lockedTargetMob) >= 0) {
          target = lockedTargetMob;
        }
      }
      if (!target && cfgBossMode) {
        const activeBoss = findActiveBossMob();
        if (activeBoss) target = activeBoss;
      }
      if (!target) {
        let bestD = 15.0;
        for (let i = 0; i < mobs.length; i++) {
          const m = mobs[i];
          if (m.hp <= 0) continue;
          const d = Math.hypot(m.x - heroPos.x, m.z - heroPos.z);
          if (d < bestD) {
            bestD = d;
            target = m;
          }
        }
      }
      if (!target) return null;
      return serializeTargetMob(target);
    }

    function resolveFocusedCombatMob() {
      if (isPeacefulTownMode() || heroDeadTimer > 0 || !mobs.length) return null;
      const manual = validateManualLockedMob();
      if (manual) return manual;
      const focusRange = 14.5;
      if (lastHitMob && lastHitMob.hp > 0 && (clockTime - lastHitMobAt) <= 4.5) {
        if (mobs.indexOf(lastHitMob) >= 0) {
          const dLast = Math.hypot(lastHitMob.x - heroPos.x, lastHitMob.z - heroPos.z);
          if (dLast <= focusRange) return lastHitMob;
        } else {
          lastHitMob = null;
          lastHitMobAt = -99;
        }
      }
      let bestBoss = null;
      let bestBossD = focusRange;
      let bestMob = null;
      let bestMobD = focusRange;
      for (let i = 0; i < mobs.length; i++) {
        const m = mobs[i];
        if (!m || m.hp <= 0) continue;
        const d = Math.hypot(m.x - heroPos.x, m.z - heroPos.z);
        if (d > focusRange) continue;
        if (m.isBoss) {
          if (d < bestBossD) {
            bestBossD = d;
            bestBoss = m;
          }
        } else if (d < bestMobD) {
          bestMobD = d;
          bestMob = m;
        }
      }
      return bestBoss || bestMob || null;
    }

    function initCombatFeelVfx3D() {
      if (!scene || !THREE || !sharedRingGeo) return;
      // 1. 单一可复用脚下水墨朱砂锁敌印环（初始化一次，每帧仅切 visible 与更新 position/scale）
      if (!targetLockSeal3d) {
        targetLockSealMat = new THREE.ShaderMaterial({
          vertexShader: getShader('SKY_VERT', FALLBACK_SIMPLE_VERT),
          fragmentShader: TARGET_LOCK_SEAL_FRAG,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: {
            uTime: { value: 0 },
            uHitPulse: { value: 0 },
            uIsBoss: { value: 0 },
          },
        });
        targetLockSeal3d = new THREE.Mesh(sharedRingGeo, targetLockSealMat);
        targetLockSeal3d.rotation.x = -Math.PI * 0.5;
        targetLockSeal3d.renderOrder = 4;
        targetLockSeal3d.visible = false;
        scene.add(targetLockSeal3d);
      }

      // 1B. 主动点击锁敌 3D 朱砂鎏金双环 + 四方墨尖标尺（depthWrite: false，零每帧分配）
      if (!lockedReticleGroup) {
        lockedReticleGroup = new THREE.Group();
        lockedReticleOuter = new THREE.Group();
        lockedReticleInner = new THREE.Group();
        lockedReticleTicks = new THREE.Group();

        const outerMat = new THREE.MeshBasicMaterial({
          color: '#c83b2b',
          transparent: true,
          opacity: 0.90,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const arcGap = 0.22;
        const arcLen = Math.PI * 0.5 - arcGap * 2;
        for (let k = 0; k < 4; k++) {
          const segGeo = new THREE.RingGeometry(0.92, 1.07, 12, 1, k * Math.PI * 0.5 + arcGap, arcLen);
          const segMesh = new THREE.Mesh(segGeo, outerMat);
          segMesh.rotation.x = -Math.PI * 0.5;
          segMesh.renderOrder = 6;
          lockedReticleOuter.add(segMesh);
        }

        const innerMat = new THREE.MeshBasicMaterial({
          color: '#e8c468',
          transparent: true,
          opacity: 0.86,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        for (let k = 0; k < 2; k++) {
          const inGeo = new THREE.RingGeometry(0.67, 0.75, 20, 1, k * Math.PI + 0.18, Math.PI - 0.36);
          const inMesh = new THREE.Mesh(inGeo, innerMat);
          inMesh.rotation.x = -Math.PI * 0.5;
          inMesh.renderOrder = 6;
          lockedReticleInner.add(inMesh);
        }

        const tickMat = new THREE.MeshBasicMaterial({
          color: '#c83b2b',
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const tickGeo = new THREE.PlaneGeometry(0.11, 0.34);
        for (let k = 0; k < 4; k++) {
          const holder = new THREE.Group();
          holder.rotation.y = k * Math.PI * 0.5;
          const tickMesh = new THREE.Mesh(tickGeo, tickMat);
          tickMesh.rotation.x = -Math.PI * 0.5;
          tickMesh.position.set(0, 0.005, -0.84);
          tickMesh.renderOrder = 6;
          holder.add(tickMesh);
          lockedReticleTicks.add(holder);
        }

        lockedReticleGroup.add(lockedReticleOuter);
        lockedReticleGroup.add(lockedReticleInner);
        lockedReticleGroup.add(lockedReticleTicks);
        lockedReticleGroup.visible = false;
        scene.add(lockedReticleGroup);
      }

      // 1C. 鼠标悬停妖物青玉淡环（depthWrite: false）
      if (!hoverReticleMesh) {
        const hoverGeo = new THREE.RingGeometry(0.84, 0.96, 32);
        const hoverMat = new THREE.MeshBasicMaterial({
          color: '#3ea88e',
          transparent: true,
          opacity: 0.58,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        hoverReticleMesh = new THREE.Mesh(hoverGeo, hoverMat);
        hoverReticleMesh.rotation.x = -Math.PI * 0.5;
        hoverReticleMesh.renderOrder = 5;
        hoverReticleMesh.visible = false;
        scene.add(hoverReticleMesh);
      }

      // 2. 4 个预分配可复用妖物出招蓄力预警朱砂墨环（零每帧分配）
      if (windupRingPool3d.length === 0) {
        for (let i = 0; i < 4; i++) {
          const mat = new THREE.ShaderMaterial({
            vertexShader: getShader('SKY_VERT', FALLBACK_SIMPLE_VERT),
            fragmentShader: WINDUP_RING_FRAG,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            uniforms: {
              uProgress: { value: 0 },
              uIntensity: { value: 0.9 },
              uTime: { value: 0 },
            },
          });
          const mesh = new THREE.Mesh(sharedRingGeo, mat);
          mesh.rotation.x = -Math.PI * 0.5;
          mesh.renderOrder = 5;
          mesh.visible = false;
          scene.add(mesh);
          windupRingPool3d.push({ mesh, mat });
        }
      }

      // 3. 预热粒子网格对象池（零战斗期 new THREE.Mesh 分配）
      if (sharedDropGeo && particleMeshPool.length === 0) {
        const defaultInkMat = getSharedBasicMat('#1a1917', false, 0.92);
        for (let i = 0; i < 64; i++) {
          const pm = new THREE.Mesh(sharedDropGeo, defaultInkMat);
          pm.visible = false;
          particleMeshPool.push(pm);
        }
      }
    }

    function updateCombatFeelVfx3D() {
      if (mode2D || !scene) return;
      const peaceful = isPeacefulTownMode();
      // 1. 脚下水墨朱砂锁敌环实时更新（非主动锁敌焦点时显示柔和墨印，避免与主动选定环重叠）
      if (targetLockSeal3d && targetLockSealMat) {
        if (focusedCombatMob && focusedCombatMob !== manualLockedMob && focusedCombatMob.hp > 0 && !peaceful) {
          const fm = focusedCombatMob;
          const sp = fm.species || 'bamboo_puppet';
          const baseRad = fm.isBoss ? 2.55 : (fm.elite ? 1.72 : (sp === 'mini' ? 1.05 : 1.38));
          const hitBoost = Math.min(0.24, (fm.hitFlash || 0) * 0.22);
          const breath = 1.0 + Math.sin(clockTime * 4.4) * 0.065 + hitBoost;
          targetLockSeal3d.visible = true;
          targetLockSeal3d.position.set(fm.x, fm.y + 0.09, fm.z);
          targetLockSeal3d.scale.setScalar(baseRad * breath);
          targetLockSealMat.uniforms.uTime.value = clockTime;
          targetLockSealMat.uniforms.uHitPulse.value = Math.min(1.0, fm.hitFlash || 0);
          targetLockSealMat.uniforms.uIsBoss.value = fm.isBoss ? 1.0 : 0.0;
        } else {
          targetLockSeal3d.visible = false;
        }
      }

      // 1B. 主动点击锁敌 3D 朱砂鎏金选定环实时跟随与旋转呼吸
      if (lockedReticleGroup) {
        if (manualLockedMob && manualLockedMob.hp > 0 && !peaceful) {
          const lm = manualLockedMob;
          const baseScale = lm.isBoss ? 2.4 : (lm.elite ? 1.45 : 1.05);
          const hitBoost = Math.min(0.18, (lm.hitFlash || 0) * 0.16);
          const pulse = 1.0 + Math.sin(clockTime * 4.2) * 0.06 + hitBoost;
          lockedReticleGroup.visible = true;
          lockedReticleGroup.position.set(lm.x, terrainHeight(lm.x, lm.z) + 0.10, lm.z);
          lockedReticleGroup.scale.setScalar(baseScale * pulse);
          if (lockedReticleOuter) lockedReticleOuter.rotation.y = clockTime * 0.85;
          if (lockedReticleInner) lockedReticleInner.rotation.y = -clockTime * 1.25;
          if (lockedReticleTicks) lockedReticleTicks.rotation.y = clockTime * 0.85;
        } else {
          lockedReticleGroup.visible = false;
        }
      }

      // 1C. 鼠标悬停妖物青玉淡环实时跟随
      if (hoverReticleMesh) {
        if (hoveredMob && hoveredMob !== manualLockedMob && hoveredMob.hp > 0 && !peaceful) {
          const hm = hoveredMob;
          const hScale = hm.isBoss ? 2.3 : (hm.elite ? 1.40 : 1.02);
          const hPulse = 1.0 + Math.sin(clockTime * 5.0) * 0.05;
          hoverReticleMesh.visible = true;
          hoverReticleMesh.position.set(hm.x, terrainHeight(hm.x, hm.z) + 0.09, hm.z);
          hoverReticleMesh.scale.setScalar(hScale * hPulse);
          hoverReticleMesh.rotation.z = clockTime * 0.65;
        } else {
          hoverReticleMesh.visible = false;
        }
      }

      // 2. 妖物出招蓄力预警环 4 槽对象池复用更新（零每帧数组/对象分配）
      if (windupRingPool3d.length > 0) {
        for (let s = 0; s < 4; s++) {
          _windupSlotMobs[s] = null;
          _windupSlotScore[s] = Infinity;
        }
        if (!isPeacefulTownMode() && heroDeadTimer <= 0) {
          for (let i = 0; i < mobs.length; i++) {
            const m = mobs[i];
            if (!m || m.hp <= 0 || !(m.windupTimer > 0)) continue;
            const d = Math.hypot(m.x - heroPos.x, m.z - heroPos.z);
            if (d > 58.0) continue;
            const score = d - (m.isBoss ? 100 : (m.elite ? 20 : 0));
            let worstIdx = 0;
            let worstScore = _windupSlotScore[0];
            for (let s = 1; s < 4; s++) {
              if (_windupSlotScore[s] > worstScore) {
                worstScore = _windupSlotScore[s];
                worstIdx = s;
              }
            }
            if (score < worstScore) {
              _windupSlotScore[worstIdx] = score;
              _windupSlotMobs[worstIdx] = m;
            }
          }
        }
        for (let s = 0; s < windupRingPool3d.length; s++) {
          const slot = windupRingPool3d[s];
          const wm = _windupSlotMobs[s];
          if (wm) {
            const wMax = wm.windupMax || ((wm.isBoss || wm.elite) ? 0.62 : 0.42);
            const wProg = 1.0 - Math.max(0, Math.min(1, wm.windupTimer / wMax));
            const ringScale = wm.isBoss
              ? (1.85 + wProg * 2.45)
              : (wm.elite ? (1.25 + wProg * 1.65) : (0.95 + wProg * 1.25));
            slot.mesh.visible = true;
            slot.mesh.position.set(wm.x, wm.y + 0.11, wm.z);
            slot.mesh.scale.setScalar(ringScale);
            slot.mat.uniforms.uProgress.value = wProg;
            slot.mat.uniforms.uIntensity.value = wm.isBoss ? 1.15 : (wm.elite ? 1.02 : 0.90);
            slot.mat.uniforms.uTime.value = clockTime;
          } else {
            slot.mesh.visible = false;
          }
        }
      }
    }

    /* ----------------------------------------------------------------------
       7. 战斗特效池：3D 书法剑气弧、地面扩散墨环、万剑天降、灵珠吸附
       ---------------------------------------------------------------------- */
    function acquireSlashMat(c1, c2) {
      let mat = slashMatPool.pop();
      if (mat) {
        mat.uniforms.uProgress.value = 0;
        mat.uniforms.uColor1.value.set(c1);
        mat.uniforms.uColor2.value.set(c2);
        return mat;
      }
      return new THREE.ShaderMaterial({
        vertexShader: getShader('SKY_VERT', FALLBACK_SIMPLE_VERT),
        fragmentShader: SPLASH_SLASH_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uProgress: { value: 0 },
          uColor1: { value: new THREE.Color(c1) },
          uColor2: { value: new THREE.Color(c2) },
        },
      });
    }

    function releaseSlashMat(mat) {
      if (!mat) return;
      if (slashMatPool.length < 18) slashMatPool.push(mat);
      else mat.dispose();
    }

    function acquireSlashMesh(geo, mat) {
      const m = slashMeshPool.pop();
      if (m) {
        if (m.geometry !== geo) m.geometry = geo;
        if (m.material !== mat) m.material = mat;
        m.visible = true;
        return m;
      }
      return new THREE.Mesh(geo, mat);
    }

    function releaseSlashMesh(m) {
      if (!m) return;
      m.visible = false;
      if (slashMeshPool.length < 24) slashMeshPool.push(m);
    }

    function spawn3DSlash(x, y, z, angleRad, c1, c2, scale = 1.0, tiltZ = 0, isSpin360 = false) {
      if (mode2D) {
        if (slashFX2d.length < 28) {
          slashFX2d.push({
            x, y, z,
            angle: angleRad,
            c1: c1 || '#2b6b5c',
            c2: c2 || '#1a1815',
            scale,
            tilt: tiltZ,
            isSpin360,
            t: 0,
            speed: isSpin360 ? 3.5 : 4.2,
            dir: tiltZ < 0 ? -1 : 1,
          });
        }
        return;
      }
      if (!scene) return;
      const mat = acquireSlashMat(c1 || '#2b6b5c', c2 || '#1a1815');
      const mesh = acquireSlashMesh(isSpin360 ? sharedSpinSlashGeo : sharedSlashGeo, mat);
      mesh.position.set(x, y + 1.18, z);
      // 弧带几何默认朝 +X，rotation.y = -angleRad 将正中对齐 (cos(angleRad), sin(angleRad))
      mesh.rotation.set(0.14 + (Math.random() - 0.5) * 0.16, -angleRad, tiltZ);
      mesh.scale.setScalar(scale);
      scene.add(mesh);
      slashFX.push({ mesh, mat, t: 0, speed: isSpin360 ? 3.8 : 4.4 });
    }

    function acquireRingMat(color) {
      let mat = ringMatPool.pop();
      if (mat) {
        mat.uniforms.uColor.value.set(color);
        mat.uniforms.uOpacity.value = 0.78;
        mat.uniforms.uSeed.value = Math.random() * 12.0;
        return mat;
      }
      return new THREE.ShaderMaterial({
        vertexShader: getShader('SKY_VERT', FALLBACK_SIMPLE_VERT),
        fragmentShader: INK_RING_FRAG,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        uniforms: {
          uColor: { value: new THREE.Color(color) },
          uOpacity: { value: 0.78 },
          uSeed: { value: Math.random() * 12.0 },
        },
      });
    }

    function releaseRingMat(mat) {
      if (!mat) return;
      if (ringMatPool.length < 24) ringMatPool.push(mat);
      else mat.dispose();
    }

    function acquireRingMesh(mat) {
      const m = ringMeshPool.pop();
      if (m) {
        if (m.material !== mat) m.material = mat;
        m.visible = true;
        return m;
      }
      return new THREE.Mesh(sharedRingGeo, mat);
    }

    function releaseRingMesh(m) {
      if (!m) return;
      m.visible = false;
      if (ringMeshPool.length < 28) ringMeshPool.push(m);
    }

    function spawn3DRing(x, y, z, maxScale, color = '#2b6b5c', decaySpeed = 2.4) {
      if (mode2D) {
        if (rings2d.length < 48) {
          rings2d.push({ x, y, z, maxScale, color: color || '#2b6b5c', life: 1.0, decaySpeed });
        }
        return;
      }
      if (!scene) return;
      const mat = acquireRingMat(color);
      const mesh = acquireRingMesh(mat);
      mesh.rotation.set(-Math.PI * 0.5, 0, 0);
      mesh.position.set(x, y + 0.08, z);
      mesh.scale.setScalar(0.25);
      scene.add(mesh);
      rings.push({ mesh, mat, life: 1.0, maxScale, decaySpeed });
    }

    function spawnDestinationMarker(x, z) {
      const y = terrainHeight(x, z);
      const col = cfgPalette.vfx || '#2b6b5c';
      spawn3DRing(x, y, z, 2.35, col, 2.2);
      spawn3DRing(x, y + 0.02, z, 1.35, '#1b1815', 2.9);
    }

    function acquireRainSword(color) {
      const key = color || '#a93629';
      const bucket = rainSwordPool[key];
      if (bucket && bucket.length > 0) {
        const sw = bucket.pop();
        sw.visible = true;
        return sw;
      }
      const sw = buildSwordSafe(cfgSwordShape || 'classic', {
        blade: '#fbf7ee',
        edge: key,
        guard: '#d49d38',
        vfx: key,
      }, { withAura: false });
      sw.userData._rainKey = key;
      return sw;
    }

    function releaseRainSword(sw) {
      if (!sw) return;
      const key = sw.userData && sw.userData._rainKey;
      sw.visible = false;
      if (!key) {
        disposeGroupSafe(sw);
        return;
      }
      if (!rainSwordPool[key]) rainSwordPool[key] = [];
      if (rainSwordPool[key].length < 22) rainSwordPool[key].push(sw);
      else disposeGroupSafe(sw);
    }

    function spawnRainSword(tx, ty, tz, color, delay, scale = 0.82) {
      if (mode2D) {
        const col = color || '#b83c2b';
        rainSwords2d.push({
          sx: tx - 2.6 + (Math.random() - 0.5) * 2.0,
          sy: ty + 14.5 + Math.random() * 4.5,
          sz: tz - 2.2,
          tx, ty, tz,
          progress: -delay,
          color: col,
          scale,
          hit: false,
        });
        return;
      }
      if (!scene) return;
      const col = color || '#b83c2b';
      const sw = acquireRainSword(col);
      sw.scale.setScalar(scale);
      if (!sw.userData._rStart) sw.userData._rStart = new THREE.Vector3();
      if (!sw.userData._rTarget) sw.userData._rTarget = new THREE.Vector3();
      const start = sw.userData._rStart;
      const target = sw.userData._rTarget;
      target.set(tx, ty, tz);
      start.set(tx - 2.4 + (Math.random() - 0.5) * 2.2, ty + 14.5 + Math.random() * 4.5, tz - 2.2);
      sw.position.copy(start);
      _v1.subVectors(target, start).normalize();
      sw.quaternion.setFromUnitVectors(_upAxis, _v1);
      sw.visible = false;
      scene.add(sw);
      rainSwords.push({ mesh: sw, start, target, progress: -delay, color: col, hit: false });
    }

    function acquireParticleMesh(geo, mat) {
      const m = particleMeshPool.pop();
      if (m) {
        if (m.geometry !== geo) m.geometry = geo;
        if (m.material !== mat) m.material = mat;
        m.visible = true;
        return m;
      }
      return new THREE.Mesh(geo, mat);
    }

    function releaseParticleMesh(m) {
      if (!m) return;
      m.visible = false;
      if (particleMeshPool.length < 160) particleMeshPool.push(m);
    }

    function spawnDirectionalInkSparks(x, y, z, dirAngle, spreadRad, count, colorA, colorB, speedScale = 1.0, upwardBias = 1.0) {
      const cnt = Math.max(1, count | 0);
      if (mode2D) {
        if (particles2d.length > 155) return;
        for (let i = 0; i < cnt; i++) {
          const frac = cnt > 1 ? (i / (cnt - 1) - 0.5) : 0;
          const a = dirAngle + frac * spreadRad + (Math.random() - 0.5) * 0.24;
          const spd = (4.2 + Math.random() * 4.4) * speedScale;
          const lifeMax = 0.48 + Math.random() * 0.28;
          particles2d.push({
            x, y, z,
            vx: Math.cos(a) * spd,
            vy: (2.6 + Math.random() * 3.8) * speedScale * upwardBias,
            vz: Math.sin(a) * spd,
            g: -12.6,
            life: lifeMax,
            maxLife: lifeMax,
            rot: a,
            spin: (Math.random() < 0.5 ? -1 : 1) * (6.2 + Math.random() * 4.8),
            size: 0.68 + Math.random() * 0.52,
            color: i % 2 === 0 ? colorA : (colorB || colorA),
            isPetal: false,
          });
        }
        return;
      }
      if (!scene || particles.length > 148 || !sharedDropGeo) return;
      const matA = getSharedBasicMat(colorA, false, 0.94);
      const matB = getSharedBasicMat(colorB || colorA, false, 0.92);
      for (let i = 0; i < cnt; i++) {
        const m = acquireParticleMesh(sharedDropGeo, i % 2 === 0 ? matA : matB);
        m.position.set(x, y, z);
        const bs = 0.68 + Math.random() * 0.56;
        m.scale.setScalar(bs);
        scene.add(m);
        const frac = cnt > 1 ? (i / (cnt - 1) - 0.5) : 0;
        const a = dirAngle + frac * spreadRad + (Math.random() - 0.5) * 0.24;
        const spd = (4.2 + Math.random() * 4.4) * speedScale;
        particles.push({
          mesh: m,
          baseScale: bs,
          vx: Math.cos(a) * spd,
          vy: (2.6 + Math.random() * 3.8) * speedScale * upwardBias,
          vz: Math.sin(a) * spd,
          g: -12.6,
          life: 0.52 + Math.random() * 0.28,
          spin: 7.0 + Math.random() * 5.2,
        });
      }
    }

    function spawnParticles(x, y, z, count, colorA, colorB, speedScale = 1.0, isPetal = false) {
      if (mode2D) {
        if (particles2d.length > 150) return;
        for (let i = 0; i < count; i++) {
          const a = (Math.PI * 2 * i) / Math.max(1, count) + Math.random() * 0.45;
          const spd = (3.4 + Math.random() * 3.8) * speedScale;
          particles2d.push({
            x, y, z,
            vx: Math.cos(a) * spd,
            vy: (2.8 + Math.random() * 4.2) * speedScale,
            vz: Math.sin(a) * spd,
            g: isPetal ? -3.2 : -11.5,
            life: isPetal ? 1.25 : 0.85,
            maxLife: isPetal ? 1.25 : 0.85,
            rot: Math.random() * Math.PI * 2,
            spin: (Math.random() < 0.5 ? -1 : 1) * (5.5 + Math.random() * 4.5),
            size: (isPetal ? 0.95 : 0.72) + Math.random() * 0.55,
            color: i % 2 === 0 ? colorA : (colorB || colorA),
            isPetal,
          });
        }
        return;
      }
      if (!scene || particles.length > 140) return;
      const matA = getSharedBasicMat(colorA, isPetal, 0.92);
      const matB = getSharedBasicMat(colorB || colorA, isPetal, 0.90);
      const geo = isPetal ? sharedPetalGeo : sharedDropGeo;
      for (let i = 0; i < count; i++) {
        const m = acquireParticleMesh(geo, i % 2 === 0 ? matA : matB);
        m.position.set(x, y, z);
        const bs = (isPetal ? 0.95 : 0.72) + Math.random() * 0.58;
        m.scale.setScalar(bs);
        scene.add(m);
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.45;
        const spd = (3.4 + Math.random() * 3.8) * speedScale;
        particles.push({
          mesh: m,
          baseScale: bs,
          vx: Math.cos(a) * spd,
          vy: (2.8 + Math.random() * 4.2) * speedScale,
          vz: Math.sin(a) * spd,
          g: isPetal ? -3.2 : -11.5,
          life: isPetal ? 1.25 : 0.85,
          spin: 6.5 + Math.random() * 5.0,
        });
      }
    }

    /* ==========================================================================
       sw50 6大剑道流派水墨战斗 VFX 引擎（3D WebGL + 2D 回退统一调度，零每帧纹理分配）
       ========================================================================== */
    function resolveSchoolStyle(rawStyle, rawSchoolId) {
      const s = rawStyle ? String(rawStyle).trim() : '';
      if (s && SCHOOL_VFX_PALETTES[s]) return s;
      const id = rawSchoolId ? String(rawSchoolId).trim() : '';
      if (id && SCHOOL_ID_TO_STYLE[id]) return SCHOOL_ID_TO_STYLE[id];
      return currentSchoolStyle || 'ink_steel';
    }

    function getSchoolPalette(style) {
      return SCHOOL_VFX_PALETTES[style] || SCHOOL_VFX_PALETTES.ink_steel;
    }

    function extractSchoolOverride(extra) {
      if (!extra || typeof extra !== 'object') return currentSchoolStyle;
      return resolveSchoolStyle(
        extra.vfxStyle || extra.schoolStyle || extra.school_style,
        extra.schoolId || extra.school_id
      );
    }

    /* 惰性生成并永久缓存 256x256 宣纸流派地面印章（朱砂诛邪符/碧玉青莲曼陀罗/太虚星阵/玄盾金钟阵/破军裂地纹） */
    function getSchoolStampCanvas(kind) {
      if (_schoolStampCache2d[kind]) return _schoolStampCache2d[kind];
      if (typeof document === 'undefined') return null;
      const cv = document.createElement('canvas');
      cv.width = 256;
      cv.height = 256;
      const c = cv.getContext('2d');
      if (!c) return null;
      const cx = 128;
      const cy = 128;

      if (kind === 'talisman') {
        // 赤霄诛邪流：朱砂书法镇魔符印（纯几何毛笔笔触，零系统字体依赖）
        const bg = c.createRadialGradient(cx, cy, 14, cx, cy, 122);
        bg.addColorStop(0, 'rgba(232, 86, 38, 0.34)');
        bg.addColorStop(0.58, 'rgba(196, 52, 26, 0.18)');
        bg.addColorStop(1, 'rgba(196, 52, 26, 0)');
        c.fillStyle = bg;
        c.fillRect(0, 0, 256, 256);

        c.save();
        c.translate(cx, cy);
        // 外圈双朱砂符环
        c.strokeStyle = 'rgba(218, 62, 30, 0.92)';
        c.lineWidth = 5;
        c.beginPath();
        c.arc(0, 0, 108, 0, Math.PI * 2);
        c.stroke();
        c.strokeStyle = 'rgba(245, 168, 66, 0.85)';
        c.lineWidth = 2.4;
        c.setLineDash([12, 6]);
        c.beginPath();
        c.arc(0, 0, 96, 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([]);

        // 竖长符纸印框
        c.fillStyle = 'rgba(184, 42, 22, 0.22)';
        c.strokeStyle = 'rgba(224, 68, 32, 0.95)';
        c.lineWidth = 4.2;
        c.strokeRect(-42, -84, 84, 168);
        c.fillRect(-42, -84, 84, 168);
        c.strokeStyle = 'rgba(248, 198, 96, 0.88)';
        c.lineWidth = 1.8;
        c.strokeRect(-35, -76, 70, 152);

        // 顶部三清笔锋（三勾敕令笔势）
        c.strokeStyle = '#ffdf9e';
        c.lineWidth = 4.4;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(-24, -56); c.lineTo(0, -68); c.lineTo(24, -56);
        c.moveTo(-22, -40); c.lineTo(22, -40);
        c.moveTo(0, -64); c.lineTo(0, 62);
        c.stroke();

        // 中部狂草符胆盘曲朱砂笔触
        c.strokeStyle = '#ff6a38';
        c.lineWidth = 5.2;
        c.beginPath();
        c.moveTo(-24, -22);
        c.bezierCurveTo(28, -30, 26, -4, -24, 0);
        c.bezierCurveTo(28, 6, 26, 30, -22, 34);
        c.quadraticCurveTo(18, 44, 0, 64);
        c.stroke();

        // 符印四周八道朱砂火棘
        c.strokeStyle = 'rgba(245, 134, 52, 0.88)';
        c.lineWidth = 3;
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          c.beginPath();
          c.moveTo(Math.cos(a) * 98, Math.sin(a) * 98);
          c.lineTo(Math.cos(a) * 120, Math.sin(a) * 120);
          c.stroke();
        }
        c.restore();
      } else if (kind === 'lotus') {
        // 青莲济世流：层叠绽放碧玉青莲曼陀罗
        const bg = c.createRadialGradient(cx, cy, 10, cx, cy, 122);
        bg.addColorStop(0, 'rgba(159, 240, 208, 0.42)');
        bg.addColorStop(0.55, 'rgba(42, 143, 114, 0.22)');
        bg.addColorStop(1, 'rgba(42, 143, 114, 0)');
        c.fillStyle = bg;
        c.fillRect(0, 0, 256, 256);

        c.save();
        c.translate(cx, cy);
        // 外圈春泉水雾环
        c.strokeStyle = 'rgba(130, 224, 190, 0.72)';
        c.lineWidth = 2.6;
        c.beginPath();
        c.arc(0, 0, 112, 0, Math.PI * 2);
        c.stroke();
        c.strokeStyle = 'rgba(42, 143, 114, 0.65)';
        c.lineWidth = 1.8;
        c.beginPath();
        c.arc(0, 0, 96, 0, Math.PI * 2);
        c.stroke();

        // 外层 12 瓣青绿宣纸莲瓣
        for (let k = 0; k < 12; k++) {
          c.save();
          c.rotate((k * Math.PI * 2) / 12);
          c.fillStyle = k % 2 === 0 ? 'rgba(54, 166, 134, 0.34)' : 'rgba(126, 224, 190, 0.28)';
          c.strokeStyle = 'rgba(26, 98, 78, 0.88)';
          c.lineWidth = 2.2;
          c.beginPath();
          c.moveTo(0, -18);
          c.quadraticCurveTo(28, -56, 0, -108);
          c.quadraticCurveTo(-28, -56, 0, -18);
          c.fill();
          c.stroke();
          c.restore();
        }
        // 内层 8 瓣莹玉亮瓣
        for (let k = 0; k < 8; k++) {
          c.save();
          c.rotate((k * Math.PI * 2) / 8 + Math.PI / 8);
          c.fillStyle = 'rgba(176, 246, 220, 0.52)';
          c.strokeStyle = 'rgba(42, 143, 114, 0.92)';
          c.lineWidth = 2.0;
          c.beginPath();
          c.moveTo(0, -8);
          c.quadraticCurveTo(22, -38, 0, -72);
          c.quadraticCurveTo(-22, -38, 0, -8);
          c.fill();
          c.stroke();
          c.restore();
        }
        // 金玉莲心
        c.fillStyle = 'rgba(244, 220, 136, 0.86)';
        c.beginPath();
        c.arc(0, 0, 16, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = 'rgba(34, 108, 86, 0.92)';
        c.lineWidth = 2.2;
        c.stroke();
        c.restore();
      } else if (kind === 'star') {
        // 太虚星阵流：靛青银星太虚八卦星图法阵
        const bg = c.createRadialGradient(cx, cy, 8, cx, cy, 122);
        bg.addColorStop(0, 'rgba(130, 184, 248, 0.30)');
        bg.addColorStop(0.6, 'rgba(44, 82, 148, 0.20)');
        bg.addColorStop(1, 'rgba(30, 52, 98, 0)');
        c.fillStyle = bg;
        c.fillRect(0, 0, 256, 256);

        c.save();
        c.translate(cx, cy);
        c.strokeStyle = 'rgba(104, 164, 238, 0.92)';
        c.lineWidth = 3.2;
        c.beginPath();
        c.arc(0, 0, 112, 0, Math.PI * 2);
        c.stroke();
        c.strokeStyle = 'rgba(202, 232, 255, 0.85)';
        c.lineWidth = 1.8;
        c.beginPath();
        c.arc(0, 0, 92, 0, Math.PI * 2);
        c.stroke();

        // 八卦八角星阵
        c.strokeStyle = 'rgba(148, 202, 255, 0.78)';
        c.lineWidth = 2.0;
        for (let pass = 0; pass < 2; pass++) {
          c.beginPath();
          for (let k = 0; k <= 4; k++) {
            const a = (k * Math.PI) / 2 + pass * (Math.PI / 4);
            const px = Math.cos(a) * 90;
            const py = Math.sin(a) * 90;
            if (k === 0) c.moveTo(px, py);
            else c.lineTo(px, py);
          }
          c.stroke();
        }
        // 卦象短横刻度
        c.strokeStyle = 'rgba(218, 238, 255, 0.88)';
        c.lineWidth = 2.6;
        for (let k = 0; k < 8; k++) {
          c.save();
          c.rotate((k * Math.PI) / 4);
          c.beginPath();
          c.moveTo(-12, -101); c.lineTo(12, -101);
          c.moveTo(-12, -106); c.lineTo(-3, -106);
          c.moveTo(3, -106); c.lineTo(12, -106);
          c.stroke();
          c.restore();
        }
        // 北斗七星连线与星芒
        const stars = [[-54, -22], [-26, -34], [-2, -20], [16, -2], [44, 6], [46, 36], [14, 34]];
        c.strokeStyle = 'rgba(214, 240, 255, 0.92)';
        c.lineWidth = 2.2;
        c.beginPath();
        for (let i = 0; i < stars.length; i++) {
          if (i === 0) c.moveTo(stars[i][0], stars[i][1]);
          else c.lineTo(stars[i][0], stars[i][1]);
        }
        c.stroke();
        c.fillStyle = '#eef8ff';
        for (let i = 0; i < stars.length; i++) {
          c.beginPath();
          c.arc(stars[i][0], stars[i][1], 4.2, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      } else if (kind === 'shield_bagua') {
        // 玄盾镇岳流：古铜鎏金八卦金钟阵印
        const bg = c.createRadialGradient(cx, cy, 12, cx, cy, 122);
        bg.addColorStop(0, 'rgba(246, 223, 140, 0.34)');
        bg.addColorStop(0.62, 'rgba(201, 150, 44, 0.22)');
        bg.addColorStop(1, 'rgba(160, 114, 28, 0)');
        c.fillStyle = bg;
        c.fillRect(0, 0, 256, 256);

        c.save();
        c.translate(cx, cy);
        c.strokeStyle = 'rgba(218, 168, 56, 0.95)';
        c.lineWidth = 5.5;
        c.beginPath();
        c.arc(0, 0, 108, 0, Math.PI * 2);
        c.stroke();
        c.strokeStyle = 'rgba(255, 238, 174, 0.90)';
        c.lineWidth = 2.4;
        c.beginPath();
        c.arc(0, 0, 94, 0, Math.PI * 2);
        c.stroke();

        // 厚重八角金盾内框
        c.strokeStyle = 'rgba(218, 168, 56, 0.90)';
        c.lineWidth = 3.8;
        c.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          const px = Math.cos(a) * 76;
          const py = Math.sin(a) * 76;
          if (k === 0) c.moveTo(px, py);
          else c.lineTo(px, py);
        }
        c.closePath();
        c.stroke();

        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          c.beginPath();
          c.moveTo(Math.cos(a) * 44, Math.sin(a) * 44);
          c.lineTo(Math.cos(a) * 106, Math.sin(a) * 106);
          c.stroke();
        }
        c.fillStyle = 'rgba(246, 223, 140, 0.42)';
        c.beginPath();
        c.arc(0, 0, 34, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.restore();
      } else {
        // heavy_crimson crater：破军裂地墨痕与炽赤裂隙
        const bg = c.createRadialGradient(cx, cy, 8, cx, cy, 118);
        bg.addColorStop(0, 'rgba(34, 20, 18, 0.68)');
        bg.addColorStop(0.45, 'rgba(176, 44, 32, 0.34)');
        bg.addColorStop(1, 'rgba(34, 20, 18, 0)');
        c.fillStyle = bg;
        c.fillRect(0, 0, 256, 256);

        c.save();
        c.translate(cx, cy);
        c.lineCap = 'round';
        c.lineJoin = 'round';
        for (let k = 0; k < 9; k++) {
          const a = (k * Math.PI * 2) / 9 + (k % 2 ? 0.14 : -0.09);
          const len = 84 + (k % 3) * 16;
          const midA = a + (k % 2 === 0 ? 0.18 : -0.18);
          // 外层浓墨裂痕
          c.strokeStyle = 'rgba(26, 18, 16, 0.92)';
          c.lineWidth = 6.2;
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(Math.cos(midA) * len * 0.52, Math.sin(midA) * len * 0.52);
          c.lineTo(Math.cos(a) * len, Math.sin(a) * len);
          c.stroke();
          // 内层朱砂炽裂
          c.strokeStyle = 'rgba(232, 92, 56, 0.88)';
          c.lineWidth = 2.4;
          c.stroke();
        }
        c.strokeStyle = 'rgba(186, 46, 34, 0.78)';
        c.lineWidth = 3.2;
        c.beginPath();
        c.arc(0, 0, 56, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      _schoolStampCache2d[kind] = cv;
      return cv;
    }

    function getSchoolDecalTex3D(kind) {
      if (_schoolTexCache3d[kind]) return _schoolTexCache3d[kind];
      if (!THREE) return null;
      const cv = getSchoolStampCanvas(kind);
      if (!cv) return null;
      const tex = new THREE.CanvasTexture(cv);
      tex.needsUpdate = true;
      _schoolTexCache3d[kind] = tex;
      return tex;
    }

    /* 1. 池化水墨锯齿雷链 / 星轨连线（3D 厚实发光段池 + 2D 双笔触雷弧，零每帧分配） */
    function acquireSchoolBolt3D(segCount) {
      let entry = schoolBoltPool3d.pop();
      if (entry) {
        entry.group.visible = true;
        return entry;
      }
      const group = new THREE.Group();
      const cores = [];
      const glows = [];
      const fallbackMat = getSharedBasicMat('#ffffff', false, 0.95, true);
      for (let i = 0; i < segCount; i++) {
        const core = new THREE.Mesh(sharedBoltSegGeo, fallbackMat);
        const glow = new THREE.Mesh(sharedBoltSegGeo, fallbackMat);
        group.add(core);
        group.add(glow);
        cores.push(core);
        glows.push(glow);
      }
      return { group, cores, glows, life: 0, maxLife: 0.35 };
    }

    function releaseSchoolBolt3D(entry) {
      if (!entry) return;
      entry.group.visible = false;
      if (scene) scene.remove(entry.group);
      if (schoolBoltPool3d.length < 30) schoolBoltPool3d.push(entry);
    }

    function spawnSchoolBolt(x1, y1, z1, x2, y2, z2, coreCol, glowCol, widthScale = 1.0, lifeSec = 0.36, jitterScale = 1.0) {
      const segCount = 6;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dz = z2 - z1;
      const dist = Math.hypot(dx, dy, dz) || 1;
      const perpX = -dz / Math.max(0.1, Math.hypot(dx, dz) || 1);
      const perpZ = dx / Math.max(0.1, Math.hypot(dx, dz) || 1);
      const pts = [];
      for (let i = 0; i <= segCount; i++) {
        const t = i / segCount;
        const env = (i === 0 || i === segCount) ? 0 : Math.sin(t * Math.PI);
        const jSide = (Math.random() - 0.5) * Math.min(1.6, dist * 0.22) * jitterScale * env;
        const jY = (Math.random() - 0.5) * 0.72 * jitterScale * env;
        pts.push({
          x: x1 + dx * t + perpX * jSide,
          y: y1 + dy * t + jY,
          z: z1 + dz * t + perpZ * jSide,
        });
      }

      if (mode2D) {
        if (schoolBolts2d.length < 40) {
          schoolBolts2d.push({
            pts,
            coreCol: coreCol || '#f2e6ff',
            glowCol: glowCol || '#7b42c8',
            widthScale,
            life: lifeSec,
            maxLife: lifeSec,
          });
        }
        return;
      }

      if (!scene || !THREE || !sharedBoltSegGeo || schoolBolts3d.length >= 28) return;
      const entry = acquireSchoolBolt3D(segCount);
      const coreMat = getSharedBasicMat(coreCol || '#f2e6ff', false, 0.96, true);
      const glowMat = getSharedBasicMat(glowCol || '#7b42c8', false, 0.44, true);
      for (let i = 0; i < segCount; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        _v1.set(a.x, a.y, a.z);
        _v2.set(b.x, b.y, b.z);
        _v3.subVectors(_v2, _v1);
        const len = Math.max(0.08, _v3.length());
        _v4.copy(_v3).divideScalar(len);

        const core = entry.cores[i];
        core.material = coreMat;
        core.position.set((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, (a.z + b.z) * 0.5);
        core.scale.set(0.085 * widthScale, len * 1.05, 0.085 * widthScale);
        core.quaternion.setFromUnitVectors(_upAxis, _v4);

        const glow = entry.glows[i];
        glow.material = glowMat;
        glow.position.copy(core.position);
        glow.scale.set(0.26 * widthScale, len * 1.05, 0.26 * widthScale);
        glow.quaternion.copy(core.quaternion);
      }
      entry.life = lifeSec;
      entry.maxLife = lifeSec;
      entry.widthScale = widthScale;
      entry.group.scale.set(1, 1, 1);
      scene.add(entry.group);
      schoolBolts3d.push(entry);
    }

    /* 2. 池化地面流派阵印（3D 缓存 CanvasTexture + 2D 旋转宣纸印章） */
    function acquireSchoolDecal3D(kind) {
      const tex = getSchoolDecalTex3D(kind);
      if (!tex || !sharedRingGeo) return null;
      let entry = schoolDecalPool3d.pop();
      if (entry) {
        entry.mat.map = tex;
        entry.mat.opacity = 0.92;
        entry.mat.needsUpdate = true;
        entry.mesh.visible = true;
        return entry;
      }
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(sharedRingGeo, mat);
      mesh.rotation.x = -Math.PI * 0.5;
      mesh.renderOrder = 12;
      return { mesh, mat, life: 0, maxLife: 1.5, maxScale: 4.5, rotSpeed: 0.6 };
    }

    function releaseSchoolDecal3D(entry) {
      if (!entry) return;
      entry.mesh.visible = false;
      if (scene) scene.remove(entry.mesh);
      if (schoolDecalPool3d.length < 16) schoolDecalPool3d.push(entry);
      else entry.mat.dispose();
    }

    function spawnSchoolDecal(kind, x, y, z, maxScale = 4.6, durationSec = 1.6, rotSpeed = 0.65) {
      if (mode2D) {
        if (schoolDecals2d.length < 18) {
          schoolDecals2d.push({
            kind,
            x, y, z,
            maxScale,
            life: durationSec,
            maxLife: durationSec,
            rot: 0,
            rotSpeed,
          });
        }
        return;
      }
      if (!scene || !THREE || schoolDecals3d.length >= 14) return;
      const entry = acquireSchoolDecal3D(kind);
      if (!entry) return;
      entry.mesh.position.set(x, y + 0.10, z);
      entry.mesh.rotation.set(-Math.PI * 0.5, 0, 0);
      entry.mesh.scale.setScalar(0.35);
      entry.life = durationSec;
      entry.maxLife = durationSec;
      entry.maxScale = maxScale;
      entry.rotSpeed = rotSpeed;
      scene.add(entry.mesh);
      schoolDecals3d.push(entry);
    }

    /* 3. 池化星光定身光柱（太虚星阵 Q） */
    function spawnSchoolPillar(x, y, z, heightScale = 1.0, radiusScale = 1.0, color = '#94ccff', durationSec = 1.65) {
      if (mode2D) {
        if (schoolPillars2d.length < 18) {
          schoolPillars2d.push({
            x, y, z,
            heightScale,
            radiusScale,
            color,
            life: durationSec,
            maxLife: durationSec,
          });
        }
        return;
      }
      if (!scene || !THREE || !sharedSchoolPillarGeo || schoolPillars3d.length >= 16) return;
      let entry = schoolPillarPool3d.pop();
      if (!entry) {
        const mat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(color),
          transparent: true,
          opacity: 0.44,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(sharedSchoolPillarGeo, mat);
        mesh.renderOrder = 16;
        entry = { mesh, mat, life: 0, maxLife: 1.5, hScale: 1, rScale: 1 };
      } else {
        entry.mat.color.set(color);
        entry.mat.opacity = 0.44;
        entry.mesh.visible = true;
      }
      entry.mesh.position.set(x, y + 0.04, z);
      entry.mesh.scale.set(radiusScale, heightScale, radiusScale);
      entry.hScale = heightScale;
      entry.rScale = radiusScale;
      entry.life = durationSec;
      entry.maxLife = durationSec;
      scene.add(entry.mesh);
      schoolPillars3d.push(entry);
    }

    /* 4. 青莲碧玉回春灵息（弧线飞返主角） */
    function spawnRecoveryWisp(sx, sy, sz, color = '#52c9a0', accentColor = '#b4fce0') {
      const side = (Math.random() < 0.5 ? -1 : 1) * (1.8 + Math.random() * 2.4);
      const midX = (sx + heroPos.x) * 0.5 + side;
      const midY = Math.max(sy, heroPos.y) + 2.2 + Math.random() * 1.4;
      const midZ = (sz + heroPos.z) * 0.5 + (Math.random() - 0.5) * 2.2;
      if (mode2D) {
        if (schoolWisps2d.length < 28) {
          schoolWisps2d.push({
            sx, sy: sy + 0.9, sz,
            cx: midX, cy: midY, cz: midZ,
            t: 0,
            speed: 1.35 + Math.random() * 0.45,
            color,
            accentColor,
          });
        }
        return;
      }
      if (!scene || !THREE || !sharedSchoolWispGeo || schoolWisps3d.length >= 24) return;
      const mat = getSharedBasicMat(accentColor, false, 0.92, true);
      const mesh = new THREE.Mesh(sharedSchoolWispGeo, mat);
      mesh.position.set(sx, sy + 0.9, sz);
      scene.add(mesh);
      schoolWisps3d.push({
        mesh,
        sx, sy: sy + 0.9, sz,
        cx: midX, cy: midY, cz: midZ,
        t: 0,
        speed: 1.35 + Math.random() * 0.45,
        color,
      });
    }

    /* 5. 玄盾镇岳 E：8 柄鎏金镇岳重剑环绕主角组成旋转剑壁 */
    function ensureSwordWallGroup3D() {
      if (schoolSwordWallGroup3d || !scene || !THREE) return schoolSwordWallGroup3d;
      const grp = new THREE.Group();
      const goldPal = { blade: '#fdf5dc', edge: '#d4a030', guard: '#8c6318', vfx: '#f6df8c' };
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI * 2) / 8;
        const sw = buildSwordSafe('heavy', goldPal, { withAura: false });
        sw.scale.setScalar(1.08);
        sw.position.set(Math.cos(a) * 4.4, 1.55, Math.sin(a) * 4.4);
        sw.rotation.y = -a + Math.PI * 0.5;
        sw.rotation.z = Math.PI; // 剑尖朝下如镇岳巨壁
        grp.add(sw);
      }
      grp.visible = false;
      scene.add(grp);
      schoolSwordWallGroup3d = grp;
      return grp;
    }

    function spawnSwordWall(durationSec = 2.6) {
      schoolSwordWallState.active = true;
      schoolSwordWallState.timer = durationSec;
      schoolSwordWallState.maxTimer = durationSec;
      schoolSwordWallState.pulseAcc = 0;
      if (!mode2D) {
        const grp = ensureSwordWallGroup3D();
        if (grp) {
          grp.visible = true;
          grp.position.set(heroPos.x, heroPos.y, heroPos.z);
        }
      }
    }

    /* 6. 紫霄天雷 E：高空旋转黑紫雷墨劫云环 */
    function ensureThunderCloudGroup3D() {
      if (schoolThunderCloudGroup3d || !scene || !THREE) return schoolThunderCloudGroup3d;
      const grp = new THREE.Group();
      const cloudGeo = markSharedGeo(new THREE.DodecahedronGeometry(1.45, 0));
      const darkMat = getSharedBasicMat('#1d1330', false, 0.72, true);
      const violetMat = getSharedBasicMat('#5e2ea8', false, 0.42, true);
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI * 2) / 12;
        const r = 6.2 + (i % 2) * 1.4;
        const puff = new THREE.Mesh(cloudGeo, i % 3 === 0 ? violetMat : darkMat);
        puff.position.set(Math.cos(a) * r, (i % 2) * 0.45, Math.sin(a) * r);
        puff.scale.set(1.6, 0.55, 1.4);
        grp.add(puff);
      }
      grp.visible = false;
      scene.add(grp);
      schoolThunderCloudGroup3d = grp;
      return grp;
    }

    function spawnThunderCloudRing(cx, cy, cz, durationSec = 2.0) {
      schoolThunderCloudState.active = true;
      schoolThunderCloudState.timer = durationSec;
      schoolThunderCloudState.maxTimer = durationSec;
      schoolThunderCloudState.x = cx;
      schoolThunderCloudState.y = cy;
      schoolThunderCloudState.z = cz;
      if (!mode2D) {
        const grp = ensureThunderCloudGroup3D();
        if (grp) {
          grp.visible = true;
          grp.position.set(cx, cy + 7.8, cz);
        }
      }
    }

    /* 7. 破军重剑 Q/E：巨型陨铁朱砂重剑幻影轰然坠地 + 裂地印章与双层朱砂冲击波 */
    function spawnCrashingGreatsword(sx, sy, sz, tx, ty, tz, scale = 2.2, delay = 0, color = '#b62e22', withCrater = true) {
      if (mode2D) {
        if (schoolHeavyCrashing2d.length < 14) {
          schoolHeavyCrashing2d.push({
            sx, sy, sz, tx, ty, tz,
            scale,
            progress: -delay,
            color,
            withCrater,
            hit: false,
          });
        }
        return;
      }
      if (!scene || !THREE) return;
      const sw = acquireRainSword(color);
      sw.scale.set(scale * 1.18, scale * 1.28, scale * 1.18);
      if (!sw.userData._rStart) sw.userData._rStart = new THREE.Vector3();
      if (!sw.userData._rTarget) sw.userData._rTarget = new THREE.Vector3();
      sw.userData._rStart.set(sx, sy, sz);
      sw.userData._rTarget.set(tx, ty, tz);
      sw.position.copy(sw.userData._rStart);
      _v1.subVectors(sw.userData._rTarget, sw.userData._rStart).normalize();
      sw.quaternion.setFromUnitVectors(_upAxis, _v1);
      sw.visible = false;
      scene.add(sw);
      schoolHeavyCrashing3d.push({
        mesh: sw,
        start: sw.userData._rStart,
        target: sw.userData._rTarget,
        progress: -delay,
        color,
        withCrater,
        hit: false,
      });
    }

    /* 8. 太虚星阵 E：10 柄悬浮星剑以星轨连线锁敌后同步向内贯穿 */
    function spawnStarBladeVolley(cx, cy, cz, targets) {
      const count = 10;
      const ringR = 8.4;
      const positions = [];
      for (let i = 0; i < count; i++) {
        const a = (i * Math.PI * 2) / count;
        const bx = cx + Math.cos(a) * ringR;
        const bz = cz + Math.sin(a) * ringR;
        const by = terrainHeight(bx, bz) + 3.4 + (i % 2) * 0.8;
        positions.push({ x: bx, y: by, z: bz });
      }
      // 星宿连线串起 10 柄星剑
      for (let i = 0; i < count; i++) {
        const pA = positions[i];
        const pB = positions[(i + 1) % count];
        spawnSchoolBolt(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z, '#e0f2ff', '#4c86d4', 0.72, 0.52, 0.08);
        if (i % 2 === 0) {
          const pC = positions[(i + 3) % count];
          spawnSchoolBolt(pA.x, pA.y, pA.z, pC.x, pC.y, pC.z, '#c4e2ff', '#325896', 0.55, 0.48, 0.06);
        }
      }
      for (let i = 0; i < count; i++) {
        const p = positions[i];
        const tgt = targets && targets.length ? targets[i % targets.length] : null;
        const tx = tgt ? tgt.x : cx + (Math.random() - 0.5) * 3.0;
        const tz = tgt ? tgt.z : cz + (Math.random() - 0.5) * 3.0;
        const ty = terrainHeight(tx, tz) + 0.6;
        if (mode2D) {
          if (schoolStarBlades2d.length < 20) {
            schoolStarBlades2d.push({
              sx: p.x, sy: p.y, sz: p.z,
              tx, ty, tz,
              timer: -0.26 - i * 0.025,
              hit: false,
            });
          }
        } else if (scene && THREE) {
          const sw = acquireRainSword('#3c6cb0');
          sw.scale.setScalar(0.95);
          if (!sw.userData._rStart) sw.userData._rStart = new THREE.Vector3();
          if (!sw.userData._rTarget) sw.userData._rTarget = new THREE.Vector3();
          sw.userData._rStart.set(p.x, p.y, p.z);
          sw.userData._rTarget.set(tx, ty, tz);
          sw.position.copy(sw.userData._rStart);
          _v1.subVectors(sw.userData._rTarget, sw.userData._rStart).normalize();
          sw.quaternion.setFromUnitVectors(_upAxis, _v1);
          sw.visible = true;
          scene.add(sw);
          schoolStarBlades3d.push({
            mesh: sw,
            start: sw.userData._rStart,
            target: sw.userData._rTarget,
            timer: -0.26 - i * 0.025,
            hit: false,
          });
        }
      }
    }

    /* --------------------------------------------------------------------------
       三大流派战斗 VFX 调度器（普攻 Basic / 绝技 Q / 万剑 E）
       -------------------------------------------------------------------------- */
    function spawnSchoolBasicVfx(style, aim, crit, candidates, color1, color2, isSpin360) {
      const st = resolveSchoolStyle(style);
      const pal = getSchoolPalette(st);
      const aimX = Math.cos(aim);
      const aimZ = Math.sin(aim);
      const useSchoolHue = st !== 'ink_steel';
      const c1 = crit
        ? (st === 'thunder_violet' ? '#b876ff' : st === 'lotus_jade' ? '#58e0b0' : st === 'star_indigo' ? '#70b4ff' : '#d8422e')
        : (useSchoolHue ? pal.primary : (color1 || pal.primary));
      const c2 = crit ? pal.accent : (useSchoolHue ? pal.secondary : (color2 || pal.secondary));
      const isFinisher = Boolean(isSpin360);
      const baseSc = (cfgIsIncarnate ? 1.32 : 1.15) * (crit ? 1.16 : 1.0) * (pal.slashScale || 1.0) * (isFinisher ? 1.22 : 1.0);
      const tiltZ = activeComboForm === 0 ? 0.10 : activeComboForm === 1 ? -0.42 : 0.08;
      const finisherAccent = useSchoolHue ? pal.accent : '#e4c262';
      const finisherJade = useSchoolHue ? c1 : '#4bb896';

      // 主剑气弧 + 第三式「断浪」更宽阔鎏金玉色/流派双墨月牙重斩
      spawn3DSlash(heroPos.x, heroPos.y, heroPos.z, aim, isFinisher ? finisherJade : c1, c2, baseSc, tiltZ, isSpin360);
      if (isFinisher) {
        spawn3DSlash(heroPos.x, heroPos.y + 0.19, heroPos.z, aim - 0.22, finisherAccent, c2, baseSc * 1.12, -0.26, true);
      } else if (crit || cfgIsIncarnate || st === 'heavy_crimson') {
        spawn3DSlash(heroPos.x, heroPos.y + 0.14, heroPos.z, aim + 0.16, pal.accent, c1, baseSc * 0.88, -tiltZ, false);
      }

      // 掠影飞剑
      const shotDist = st === 'star_indigo' ? 12.2 : 9.5;
      const txEnd = heroPos.x + aimX * shotDist;
      const tzEnd = heroPos.z + aimZ * shotDist;
      spawnFleetingSwordStrike(heroPos.x, heroPos.y, heroPos.z, txEnd, terrainHeight(txEnd, tzEnd), tzEnd, c1, cfgSwordShape);

      if (isFinisher) {
        // 断浪三式：9 颗径向飞溅墨珠/鎏金火星环绕剑弧迸散 + 双重破墨震荡环（复用对象池零分配）
        spawnDirectionalInkSparks(
          heroPos.x + aimX * 1.15,
          heroPos.y + 1.08,
          heroPos.z + aimZ * 1.15,
          aim,
          Math.PI * 1.72,
          9,
          pal.secondary || '#1a1917',
          finisherAccent,
          crit ? 1.38 : 1.24,
          0.95
        );
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 5.6 * (pal.slashScale || 1.0), pal.ring, 2.7);
        spawn3DRing(heroPos.x, heroPos.y + 0.05, heroPos.z, 3.8 * (pal.slashScale || 1.0), finisherAccent, 3.3);
      } else {
        spawnParticles(
          heroPos.x + aimX * 1.4,
          heroPos.y + 1.05,
          heroPos.z + aimZ * 1.4,
          crit ? 10 : 6,
          pal.secondary,
          c1,
          crit ? 1.25 : 0.95,
          st === 'lotus_jade'
        );
      }

      // 各流派普攻标志性视觉特征
      if (st === 'heavy_crimson') {
        // 裂岳重劈：1.35x 重宽朱砂玄铁弧 + 震地裂纹冲击环
        const gx = heroPos.x + aimX * 3.1;
        const gz = heroPos.z + aimZ * 3.1;
        const gy = terrainHeight(gx, gz);
        spawn3DRing(gx, gy, gz, 4.4, pal.primary, 2.5);
        spawn3DRing(gx, gy + 0.04, gz, 2.6, pal.secondary, 3.0);
        spawnParticles(gx, gy + 0.4, gz, 8, '#241614', '#e87c4a', 1.2, false);
        shakeAmt = Math.max(shakeAmt, 0.16);
      } else if (st === 'shield_gold') {
        // 镇岳盾击：古金剑弧 + 主角身周脉冲金盾护环
        spawn3DRing(heroPos.x, heroPos.y + 0.06, heroPos.z, 3.6, '#e8bd54', 2.9);
        spawn3DRing(heroPos.x, heroPos.y + 0.10, heroPos.z, 2.3, '#f6df8c', 3.4);
        heroShieldVfxTimer = Math.max(heroShieldVfxTimer, 0.45);
        heroShieldVfxColor = '#e2b548';
      } else if (st === 'thunder_violet') {
        // 奔雷剑弧：锯齿紫白雷链自首目标向邻近 2 只妖物跳跃！
        const primaryMob = candidates && candidates.length ? candidates[0] : null;
        if (primaryMob) {
          spawnSchoolBolt(
            heroPos.x, heroPos.y + 1.15, heroPos.z,
            primaryMob.x, primaryMob.y + 0.9, primaryMob.z,
            '#f4e8ff', '#7b42c8', 1.0, 0.34, 0.9
          );
          spawnParticles(primaryMob.x, primaryMob.y + 0.9, primaryMob.z, 6, '#f4e8ff', '#7b42c8', 1.15, false);
          // 寻找最近 2 只邻近妖物进行连环雷弧跳跃
          const hops = [];
          for (let i = 0; i < mobs.length; i++) {
            const m = mobs[i];
            if (m === primaryMob) continue;
            const d = Math.hypot(m.x - primaryMob.x, m.z - primaryMob.z);
            if (d <= 9.5) hops.push({ m, d });
          }
          hops.sort((a, b) => a.d - b.d);
          let prev = primaryMob;
          for (let k = 0; k < Math.min(2, hops.length); k++) {
            const nxt = hops[k].m;
            spawnSchoolBolt(
              prev.x, prev.y + 0.9, prev.z,
              nxt.x, nxt.y + 0.9, nxt.z,
              '#f4e8ff', '#8d52e0', 0.92, 0.36, 1.1
            );
            spawn3DRing(nxt.x, nxt.y, nxt.z, 1.9, '#7b42c8', 3.4);
            spawnParticles(nxt.x, nxt.y + 0.85, nxt.z, 5, '#f4e8ff', '#7b42c8', 1.0, false);
            prev = nxt;
          }
        } else {
          // 无贴身目标也释放一道向前迸裂的奔雷剑电弧
          const bx = heroPos.x + aimX * 6.5;
          const bz = heroPos.z + aimZ * 6.5;
          spawnSchoolBolt(
            heroPos.x, heroPos.y + 1.15, heroPos.z,
            bx, terrainHeight(bx, bz) + 0.8, bz,
            '#f4e8ff', '#7b42c8', 1.0, 0.30, 1.0
          );
        }
      } else if (st === 'star_indigo') {
        // 星轨穿刺：修长靛银星光贯刺剑束 + 命中目标寒霜星减速环
        const bx = heroPos.x + aimX * 9.8;
        const bz = heroPos.z + aimZ * 9.8;
        spawnSchoolBolt(
          heroPos.x, heroPos.y + 1.1, heroPos.z,
          bx, terrainHeight(bx, bz) + 0.9, bz,
          '#e6f4ff', '#3c6cb0', 1.15, 0.32, 0.10
        );
        if (candidates && candidates.length) {
          mobSlowTimer = Math.max(mobSlowTimer, 0.65);
          for (let i = 0; i < candidates.length; i++) {
            const cm = candidates[i];
            spawn3DRing(cm.x, cm.y + 0.04, cm.z, 2.3, '#8cbef2', 2.4);
            spawn3DRing(cm.x, cm.y + 0.08, cm.z, 1.4, '#c4e2ff', 3.0);
          }
        }
      } else if (st === 'talisman_flame') {
        // 焚邪符剑：赤焰朱砂余烬火花 + 命中目标短暂火环
        spawnParticles(
          heroPos.x + aimX * 2.4, heroPos.y + 1.1, heroPos.z + aimZ * 2.4,
          10, '#e85a2e', '#f5c04a', 1.25, false
        );
        if (candidates && candidates.length) {
          for (let i = 0; i < candidates.length; i++) {
            const cm = candidates[i];
            spawn3DRing(cm.x, cm.y + 0.05, cm.z, 2.5, '#d44424', 2.6);
            spawnParticles(cm.x, cm.y + 0.9, cm.z, 6, '#f5a442', '#d44424', 1.1, false);
          }
        }
      } else if (st === 'lotus_jade') {
        // 青莲剑波：碧玉墨波斩 + 2~3 道莹绿回春灵息弧线飞返主角
        spawn3DRing(heroPos.x, heroPos.y + 0.04, heroPos.z, 3.2, '#52c9a0', 3.0);
        const wispCount = candidates && candidates.length ? Math.min(3, candidates.length + 1) : 2;
        for (let i = 0; i < wispCount; i++) {
          const cm = candidates && candidates.length ? candidates[i % candidates.length] : null;
          const wx = cm ? cm.x : heroPos.x + aimX * (3.6 + i * 1.1);
          const wz = cm ? cm.z : heroPos.z + aimZ * (3.6 + i * 1.1);
          spawnRecoveryWisp(wx, terrainHeight(wx, wz), wz, '#2a8f72', '#a8fae0');
        }
      } else {
        // ink_steel：松烟墨与冷钢银芒
        spawnParticles(heroPos.x + aimX * 2.2, heroPos.y + 1.05, heroPos.z + aimZ * 2.2, 5, '#d8e0e4', '#1a1917', 1.0, false);
      }

      return c1;
    }

    function spawnSchoolSkillVfx(style, targets, freezeSec, formFallback, color1) {
      const st = resolveSchoolStyle(style);
      const pal = getSchoolPalette(st);
      setFlashColor(pal.flash);
      flashVal = Math.max(flashVal, 0.34);
      shakeAmt = Math.max(shakeAmt, 0.38);
      arrayPulse = Math.max(arrayPulse, 1.38);

      if (st === 'heavy_crimson') {
        // Q 裂地重斩：巨型朱砂玄铁重剑幻影轰然坠下 + 裂地印章 + 径向重墨冲击波 + 飞石朱砂碎屑
        const focus = targets && targets.length ? targets[0] : null;
        const tx = focus ? focus.x : heroPos.x + Math.cos(heroFacing) * 4.8;
        const tz = focus ? focus.z : heroPos.z + Math.sin(heroFacing) * 4.8;
        const ty = terrainHeight(tx, tz);
        spawnCrashingGreatsword(tx - 1.8, ty + 14.5, tz - 1.4, tx, ty, tz, 2.55, 0, '#b62e22', true);
        spawn3DSlash(heroPos.x, heroPos.y + 0.15, heroPos.z, heroFacing, '#b62e22', '#241614', 2.25, -0.55, false);
        spawn3DRing(tx, ty, tz, 9.2, '#b62e22', 1.65);
        spawn3DRing(tx, ty + 0.05, tz, 6.2, '#241614', 2.0);
        spawnParticles(tx, ty + 0.6, tz, 22, '#241614', '#e87c4a', 1.55, false);
        shakeAmt = Math.max(shakeAmt, 0.52);
        return pal.primary;
      }

      if (st === 'shield_gold') {
        // Q 玄盾金钟：1.85s 鎏金八卦金钟护罩环绕主角 + 地面八卦阵印 + 外推金色冲击波
        heroShieldVfxTimer = Math.max(heroShieldVfxTimer, 1.9);
        heroShieldVfxColor = '#e4b84a';
        spawnSchoolDecal('shield_bagua', heroPos.x, heroPos.y, heroPos.z, 5.4, 1.9, 0.55);
        spawn3DRing(heroPos.x, heroPos.y + 0.05, heroPos.z, 9.4, '#e4b84a', 1.7);
        spawn3DRing(heroPos.x, heroPos.y + 0.10, heroPos.z, 6.4, '#f6df8c', 2.1);
        spawnParticles(heroPos.x, heroPos.y + 1.2, heroPos.z, 18, '#f6df8c', '#c9962c', 1.25, false);
        // 震退周围妖物
        if (targets && targets.length) {
          for (let i = 0; i < targets.length; i++) {
            const m = targets[i];
            const dx = m.x - heroPos.x;
            const dz = m.z - heroPos.z;
            const d = Math.hypot(dx, dz) || 1;
            const kb = m.isBoss ? 3.2 : 12.5;
            m.vx += (dx / d) * kb;
            m.vz += (dz / d) * kb;
          }
        }
        return pal.primary;
      }

      if (st === 'thunder_violet') {
        // Q 紫霄雷链：高对比度紫白锯齿多跳雷链同时串联最多 6 只妖物 + 雷火花
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 7.6, '#7b42c8', 2.0);
        spawn3DSlash(heroPos.x, heroPos.y + 0.1, heroPos.z, heroFacing, '#9656eb', '#f0e2ff', 1.7, 0.2, true);
        const chainTargets = (targets || []).slice(0, 6);
        let prevX = heroPos.x;
        let prevY = heroPos.y + 1.25;
        let prevZ = heroPos.z;
        if (chainTargets.length > 0) {
          for (let i = 0; i < chainTargets.length; i++) {
            const m = chainTargets[i];
            spawnSchoolBolt(prevX, prevY, prevZ, m.x, m.y + 0.95, m.z, '#f6ecff', '#8648e0', 1.25, 0.56, 1.15);
            // 同步从主角直劈一道副雷链强化视觉爆发
            if (i % 2 === 1) {
              spawnSchoolBolt(heroPos.x, heroPos.y + 1.3, heroPos.z, m.x, m.y + 0.95, m.z, '#f0e2ff', '#6c34b8', 0.95, 0.46, 1.2);
            }
            spawn3DRing(m.x, m.y, m.z, 2.6, '#9656eb', 2.8);
            spawnParticles(m.x, m.y + 0.95, m.z, 8, '#f6ecff', '#7b42c8', 1.25, false);
            prevX = m.x;
            prevY = m.y + 0.95;
            prevZ = m.z;
          }
        } else {
          // 周围无妖时向四周放射 6 道紫霄雷链
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI * 2) / 6 + heroFacing;
            const tx = heroPos.x + Math.cos(a) * 8.5;
            const tz = heroPos.z + Math.sin(a) * 8.5;
            spawnSchoolBolt(heroPos.x, heroPos.y + 1.2, heroPos.z, tx, terrainHeight(tx, tz) + 0.6, tz, '#f6ecff', '#8648e0', 1.2, 0.50, 1.2);
          }
        }
        return pal.primary;
      }

      if (st === 'star_indigo') {
        // Q 太虚定身阵：宽幅旋转靛银星图八卦阵 + 垂直星光定身光柱冻结妖物！
        const fSec = freezeSec > 0 ? freezeSec : 2.35;
        mobFreezeTimer = Math.max(mobFreezeTimer, fSec);
        spawnSchoolDecal('star', heroPos.x, heroPos.y, heroPos.z, 7.6, fSec, -0.72);
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 10.6, '#487ec8', 1.55);
        spawn3DRing(heroPos.x, heroPos.y + 0.06, heroPos.z, 7.2, '#c4e2ff', 1.9);
        const pillarTargets = (targets || []).slice(0, 6);
        if (pillarTargets.length > 0) {
          for (let i = 0; i < pillarTargets.length; i++) {
            const m = pillarTargets[i];
            spawnSchoolPillar(m.x, m.y, m.z, 1.0, 1.05, '#a8d8ff', Math.min(2.2, fSec));
            spawn3DRing(m.x, m.y + 0.04, m.z, 2.3, '#c4e2ff', 1.9);
          }
        } else {
          for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI * 0.5) + 0.4;
            const px = heroPos.x + Math.cos(a) * 5.8;
            const pz = heroPos.z + Math.sin(a) * 5.8;
            spawnSchoolPillar(px, terrainHeight(px, pz), pz, 0.92, 0.95, '#a8d8ff', 1.7);
          }
        }
        return pal.primary;
      }

      if (st === 'talisman_flame') {
        // Q 镇魔破甲符：巨型朱砂镇魔符印落印战场 + 三重同心朱砂墨火冲击波！
        const focus = targets && targets.length ? targets[0] : null;
        const cx = focus ? focus.x : heroPos.x + Math.cos(heroFacing) * 4.2;
        const cz = focus ? focus.z : heroPos.z + Math.sin(heroFacing) * 4.2;
        const cy = terrainHeight(cx, cz);
        spawnSchoolDecal('talisman', cx, cy, cz, 6.2, 1.85, 0.25);
        spawn3DRing(cx, cy, cz, 10.4, '#d44424', 1.55);
        spawn3DRing(cx, cy + 0.04, cz, 7.4, '#f5a442', 1.95);
        spawn3DRing(cx, cy + 0.08, cz, 4.6, '#2c1410', 2.4);
        spawnParticles(cx, cy + 0.85, cz, 26, '#e85a2e', '#f5c04a', 1.48, false);
        return pal.primary;
      }

      if (st === 'lotus_jade') {
        // Q 青莲灵泉：层叠绽放碧玉青莲曼陀罗 + 升腾莲瓣 + 柔和春泉水雾环 + 回春灵息
        mobSlowTimer = Math.max(mobSlowTimer, 2.0);
        spawnSchoolDecal('lotus', heroPos.x, heroPos.y, heroPos.z, 6.4, 2.1, 0.52);
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 9.2, '#2a8f72', 1.65);
        spawn3DRing(heroPos.x, heroPos.y + 0.05, heroPos.z, 6.2, '#9ff0d0', 2.05);
        spawnParticles(heroPos.x, heroPos.y + 1.0, heroPos.z, 28, '#52c9a0', '#d8fff0', 1.38, true);
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI * 0.5) + Math.random() * 0.5;
          const wx = heroPos.x + Math.cos(a) * 5.2;
          const wz = heroPos.z + Math.sin(a) * 5.2;
          spawnRecoveryWisp(wx, terrainHeight(wx, wz), wz, '#2a8f72', '#a8fae0');
        }
        return pal.primary;
      }

      // ink_steel（凡胎淬剑 / 兼容原五阶剑灵形态回退）
      const col = color1 || pal.primary;
      spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 8.4, '#3d4448', 1.85);
      spawn3DRing(heroPos.x, heroPos.y + 0.05, heroPos.z, 5.4, '#d8e0e4', 2.35);
      spawn3DSlash(heroPos.x, heroPos.y, heroPos.z, heroFacing, '#4a5359', '#1a1917', 1.78, 0.14, true);
      spawnParticles(heroPos.x, heroPos.y + 1.0, heroPos.z, 16, '#1a1917', '#d8e0e4', 1.25, false);
      if (mode2D) {
        spiritVfx2d.push({ kind: formFallback || 'embryo', x: heroPos.x, y: heroPos.y, z: heroPos.z, color: col, life: 1.0, decay: 0.78 });
      }
      return col;
    }

    function spawnSchoolUltVfx(style, inRange, color1) {
      const st = resolveSchoolStyle(style);
      const pal = getSchoolPalette(st);
      setFlashColor(pal.flash);
      flashVal = 0.38;
      shakeAmt = Math.max(shakeAmt, 0.48);
      arrayPulse = 1.45;

      if (st === 'heavy_crimson') {
        // E 破军陨星剑：6 柄巨型朱砂玄铁重剑斜贯天穹陨落 + 裂地弹坑印章与朱砂冲击波
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 10.5, '#b62e22', 1.55);
        for (let i = 0; i < 6; i++) {
          const tgt = inRange && inRange.length ? inRange[i % inRange.length] : null;
          let tx, tz;
          if (tgt) {
            tx = tgt.x + (Math.random() - 0.5) * 1.8;
            tz = tgt.z + (Math.random() - 0.5) * 1.8;
          } else {
            const a = (Math.PI * 2 * i) / 6 + 0.25;
            const r = 4.0 + (i % 2) * 3.8;
            tx = heroPos.x + Math.cos(a) * r;
            tz = heroPos.z + Math.sin(a) * r;
          }
          const ty = terrainHeight(tx, tz);
          spawnCrashingGreatsword(tx - 6.2, ty + 18.0, tz - 4.4, tx, ty, tz, 2.15, i * 0.085, '#b62e22', true);
        }
        return pal.primary;
      }

      if (st === 'shield_gold') {
        // E 镇岳剑壁：8 柄鎏金守护重剑环绕主角旋转成阵壁 + 金色八卦阵脉动 + 持久金钟护盾
        heroShieldVfxTimer = Math.max(heroShieldVfxTimer, 2.6);
        heroShieldVfxColor = '#e4b84a';
        spawnSwordWall(2.6);
        spawnSchoolDecal('shield_bagua', heroPos.x, heroPos.y, heroPos.z, 6.8, 2.5, 0.72);
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 10.4, '#e4b84a', 1.5);
        spawn3DRing(heroPos.x, heroPos.y + 0.06, heroPos.z, 7.2, '#f6df8c', 1.9);
        spawnParticles(heroPos.x, heroPos.y + 1.1, heroPos.z, 24, '#f6df8c', '#c9962c', 1.35, false);
        return pal.primary;
      }

      if (st === 'thunder_violet') {
        // E 九霄天雷阵：头顶旋转黑紫雷墨劫云环 + 14 柄垂直紫雷剑与锯齿落雷劈遍战场
        spawnThunderCloudRing(heroPos.x, heroPos.y, heroPos.z, 2.1);
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 11.2, '#7b42c8', 1.55);
        for (let i = 0; i < 14; i++) {
          const tgt = inRange && inRange.length ? inRange[i % inRange.length] : null;
          let tx, tz;
          if (tgt) {
            tx = tgt.x + (Math.random() - 0.5) * 1.6;
            tz = tgt.z + (Math.random() - 0.5) * 1.6;
          } else {
            const a = (Math.PI * 2 * i) / 14;
            const r = 3.0 + Math.random() * 8.6;
            tx = heroPos.x + Math.cos(a) * r;
            tz = heroPos.z + Math.sin(a) * r;
          }
          const ty = terrainHeight(tx, tz);
          spawnRainSword(tx, ty, tz, i % 2 === 0 ? '#8c4ae8' : '#e6d0ff', i * 0.04, 0.92);
          spawnSchoolBolt(tx + (Math.random() - 0.5) * 1.2, ty + 14.5, tz + (Math.random() - 0.5) * 1.2, tx, ty + 0.2, tz, '#f6ecff', '#7b42c8', 1.25, 0.42 + (i % 3) * 0.1, 1.35);
          if (i % 2 === 0) {
            spawn3DRing(tx, ty, tz, 2.8, '#8c4ae8', 2.4);
          }
        }
        return pal.primary;
      }

      if (st === 'star_indigo') {
        // E 斗转星移剑：星轨连线串起 10 柄悬浮星剑，短暂锁敌后同步向内激射贯穿
        mobFreezeTimer = Math.max(mobFreezeTimer, 1.4);
        spawnSchoolDecal('star', heroPos.x, heroPos.y, heroPos.z, 9.2, 2.2, 0.65);
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 11.4, '#3c6cb0', 1.5);
        spawn3DRing(heroPos.x, heroPos.y + 0.06, heroPos.z, 8.2, '#c4e2ff', 1.85);
        spawnStarBladeVolley(heroPos.x, heroPos.y, heroPos.z, inRange);
        return pal.primary;
      }

      if (st === 'talisman_flame') {
        // E 赤霄焚天剑雨：倾泻 18 柄炽焰朱砂符剑点燃大地水彩火纹涟漪
        spawnSchoolDecal('talisman', heroPos.x, heroPos.y, heroPos.z, 7.8, 2.0, -0.35);
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 11.0, '#d44424', 1.5);
        spawn3DRing(heroPos.x, heroPos.y + 0.05, heroPos.z, 7.6, '#f5a442', 1.9);
        for (let i = 0; i < 18; i++) {
          const tgt = inRange && inRange.length ? inRange[i % inRange.length] : null;
          let tx, tz;
          if (tgt) {
            tx = tgt.x + (Math.random() - 0.5) * 1.8;
            tz = tgt.z + (Math.random() - 0.5) * 1.8;
          } else {
            const a = (Math.PI * 2 * i) / 18;
            const r = 3.0 + Math.random() * 9.5;
            tx = heroPos.x + Math.cos(a) * r;
            tz = heroPos.z + Math.sin(a) * r;
          }
          const ty = terrainHeight(tx, tz);
          spawnRainSword(tx, ty, tz, i % 3 === 0 ? '#f5a442' : '#d44424', i * 0.042, 0.94);
          if (i % 3 === 0) {
            spawn3DRing(tx, ty, tz, 3.6, '#e85a2e', 2.0);
            spawnParticles(tx, ty + 0.5, tz, 6, '#f5a442', '#d44424', 1.25, false);
          }
        }
        return pal.primary;
      }

      if (st === 'lotus_jade') {
        // E 净世青莲剑海：碧玉莲瓣旋风 + 12 柄青瓷灵剑横扫妖群 + 主角扩散同心青莲生机环
        mobSlowTimer = Math.max(mobSlowTimer, 2.2);
        spawnSchoolDecal('lotus', heroPos.x, heroPos.y, heroPos.z, 8.6, 2.3, 0.82);
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 11.4, '#2a8f72', 1.45);
        spawn3DRing(heroPos.x, heroPos.y + 0.05, heroPos.z, 8.2, '#7ce6be', 1.8);
        spawn3DRing(heroPos.x, heroPos.y + 0.10, heroPos.z, 5.2, '#d8fff0', 2.2);
        spawnParticles(heroPos.x, heroPos.y + 1.1, heroPos.z, 34, '#52c9a0', '#e4fff5', 1.55, true);
        for (let i = 0; i < 12; i++) {
          const a = (Math.PI * 2 * i) / 12;
          const sx = heroPos.x + Math.cos(a) * 1.4;
          const sz = heroPos.z + Math.sin(a) * 1.4;
          const ex = heroPos.x + Math.cos(a + 0.45) * 12.2;
          const ez = heroPos.z + Math.sin(a + 0.45) * 12.2;
          spawnFleetingSwordStrike(sx, heroPos.y + 0.4, sz, ex, terrainHeight(ex, ez) + 0.5, ez, i % 2 === 0 ? '#2a8f72' : '#7ce6be', 'lotus');
        }
        for (let i = 0; i < 5; i++) {
          const tgt = inRange && inRange.length ? inRange[i % inRange.length] : null;
          const wx = tgt ? tgt.x : heroPos.x + Math.cos(i * 1.25) * 6.5;
          const wz = tgt ? tgt.z : heroPos.z + Math.sin(i * 1.25) * 6.5;
          spawnRecoveryWisp(wx, terrainHeight(wx, wz), wz, '#2a8f72', '#a8fae0');
        }
        return pal.primary;
      }

      // ink_steel：经典银墨万剑归宗
      const col = color1 || pal.primary;
      spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 9.5, '#3d4448', 1.8);
      spawn3DRing(heroPos.x, heroPos.y + 0.05, heroPos.z, 6.2, '#d8e0e4', 2.2);
      for (let i = 0; i < 18; i++) {
        const target = inRange && inRange.length ? inRange[i % inRange.length] : null;
        let tx, tz;
        if (target) {
          tx = target.x + (Math.random() - 0.5) * 1.4;
          tz = target.z + (Math.random() - 0.5) * 1.4;
        } else {
          const a = (Math.PI * 2 * i) / 18;
          const r = 3.2 + Math.random() * 9.5;
          tx = heroPos.x + Math.cos(a) * r;
          tz = heroPos.z + Math.sin(a) * r;
        }
        spawnRainSword(tx, terrainHeight(tx, tz), tz, i % 3 === 0 ? '#d8e0e4' : '#3d4448', i * 0.045, 0.88);
      }
      return col;
    }

    /* 每帧流派 VFX 更新（3D 与 2D 共享时钟态 + 严格零每帧分配） */
    function updateSchoolVfxCommon(dt) {
      if (heroShieldVfxTimer > 0) {
        heroShieldVfxTimer = Math.max(0, heroShieldVfxTimer - dt);
      }
      if (schoolSwordWallState.active) {
        schoolSwordWallState.timer -= dt;
        schoolSwordWallState.angle += dt * 3.1;
        schoolSwordWallState.pulseAcc += dt;
        if (schoolSwordWallState.pulseAcc >= 0.58) {
          schoolSwordWallState.pulseAcc = 0;
          spawn3DRing(heroPos.x, heroPos.y + 0.05, heroPos.z, 6.4, '#e4b84a', 2.3);
        }
        if (schoolSwordWallState.timer <= 0) {
          schoolSwordWallState.active = false;
          if (schoolSwordWallGroup3d) schoolSwordWallGroup3d.visible = false;
        }
      }
      if (schoolThunderCloudState.active) {
        schoolThunderCloudState.timer -= dt;
        schoolThunderCloudState.angle += dt * 1.9;
        if (schoolThunderCloudState.timer <= 0) {
          schoolThunderCloudState.active = false;
          if (schoolThunderCloudGroup3d) schoolThunderCloudGroup3d.visible = false;
        }
      }
    }

    function updateSchoolVfx3D(dt) {
      updateSchoolVfxCommon(dt);

      if (schoolSwordWallGroup3d && schoolSwordWallState.active) {
        schoolSwordWallGroup3d.visible = true;
        schoolSwordWallGroup3d.position.set(heroPos.x, heroPos.y, heroPos.z);
        schoolSwordWallGroup3d.rotation.y = schoolSwordWallState.angle;
        const lifeFrac = Math.max(0, schoolSwordWallState.timer / schoolSwordWallState.maxTimer);
        const wallScale = lifeFrac > 0.85 ? (1 - lifeFrac) / 0.15 : (lifeFrac < 0.18 ? lifeFrac / 0.18 : 1.0);
        schoolSwordWallGroup3d.scale.setScalar(Math.max(0.05, wallScale));
      }

      if (schoolThunderCloudGroup3d && schoolThunderCloudState.active) {
        schoolThunderCloudGroup3d.visible = true;
        schoolThunderCloudGroup3d.position.set(schoolThunderCloudState.x, schoolThunderCloudState.y + 7.8, schoolThunderCloudState.z);
        schoolThunderCloudGroup3d.rotation.y = schoolThunderCloudState.angle;
        const f = Math.max(0, schoolThunderCloudState.timer / schoolThunderCloudState.maxTimer);
        const s = f < 0.25 ? f / 0.25 : 1.0;
        schoolThunderCloudGroup3d.scale.set(s, s, s);
      }

      for (let i = schoolBolts3d.length - 1; i >= 0; i--) {
        const b = schoolBolts3d[i];
        b.life -= dt;
        if (b.life <= 0) {
          releaseSchoolBolt3D(b);
          schoolBolts3d.splice(i, 1);
        } else {
          const r = Math.max(0.15, b.life / b.maxLife) * (b.widthScale || 1.0);
          b.group.scale.set(1, 1, 1);
          for (let k = 0; k < b.cores.length; k++) {
            b.cores[k].scale.x = 0.085 * r;
            b.cores[k].scale.z = 0.085 * r;
            b.glows[k].scale.x = 0.26 * r;
            b.glows[k].scale.z = 0.26 * r;
          }
        }
      }

      for (let i = schoolDecals3d.length - 1; i >= 0; i--) {
        const d = schoolDecals3d[i];
        d.life -= dt;
        if (d.life <= 0) {
          releaseSchoolDecal3D(d);
          schoolDecals3d.splice(i, 1);
        } else {
          const prog = 1 - d.life / d.maxLife;
          const easeIn = Math.min(1, prog * 5.2);
          const sc = d.maxScale * (0.35 + 0.65 * easeIn);
          d.mesh.scale.setScalar(sc);
          d.mesh.rotation.z += d.rotSpeed * dt;
          const fadeOut = d.life < 0.45 ? d.life / 0.45 : 1.0;
          d.mat.opacity = 0.90 * fadeOut;
        }
      }

      for (let i = schoolPillars3d.length - 1; i >= 0; i--) {
        const p = schoolPillars3d[i];
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.visible = false;
          scene.remove(p.mesh);
          if (schoolPillarPool3d.length < 16) schoolPillarPool3d.push(p);
          else p.mat.dispose();
          schoolPillars3d.splice(i, 1);
        } else {
          const frac = p.life / p.maxLife;
          const pulse = 0.9 + Math.sin(clockTime * 11.0 + i) * 0.12;
          p.mesh.scale.set(p.rScale * pulse * (0.4 + 0.6 * frac), p.hScale, p.rScale * pulse * (0.4 + 0.6 * frac));
          p.mesh.rotation.y += dt * 1.8;
          p.mat.opacity = 0.42 * Math.min(1, frac * 2.4);
        }
      }

      for (let i = schoolWisps3d.length - 1; i >= 0; i--) {
        const w = schoolWisps3d[i];
        w.t += w.speed * dt;
        if (w.t >= 1.0) {
          scene.remove(w.mesh);
          spawn3DRing(heroPos.x, heroPos.y + 0.12, heroPos.z, 1.55, w.color, 4.2);
          schoolWisps3d.splice(i, 1);
        } else {
          const t = w.t;
          const u = 1 - t;
          const ex = heroPos.x;
          const ey = heroPos.y + 1.25;
          const ez = heroPos.z;
          w.mesh.position.set(
            u * u * w.sx + 2 * u * t * w.cx + t * t * ex,
            u * u * w.sy + 2 * u * t * w.cy + t * t * ey,
            u * u * w.sz + 2 * u * t * w.cz + t * t * ez
          );
          w.mesh.scale.setScalar(0.75 + Math.sin(t * Math.PI) * 0.65);
        }
      }

      for (let i = schoolHeavyCrashing3d.length - 1; i >= 0; i--) {
        const cs = schoolHeavyCrashing3d[i];
        cs.progress += 4.6 * dt;
        if (cs.progress < 0) continue;
        cs.mesh.visible = true;
        const p = Math.min(1.0, cs.progress);
        cs.mesh.position.lerpVectors(cs.start, cs.target, p * p * p);
        if (p >= 1.0 && !cs.hit) {
          cs.hit = true;
          if (cs.withCrater) {
            spawnSchoolDecal('crater', cs.target.x, cs.target.y, cs.target.z, 4.4, 1.9, 0);
          }
          spawn3DRing(cs.target.x, cs.target.y, cs.target.z, 5.6, cs.color, 2.0);
          spawn3DRing(cs.target.x, cs.target.y + 0.05, cs.target.z, 3.6, '#241614', 2.5);
          spawnParticles(cs.target.x, cs.target.y + 0.45, cs.target.z, 10, '#241614', '#e87c4a', 1.35, false);
          shakeAmt = Math.max(shakeAmt, 0.34);
        }
        if (cs.progress >= 1.65) {
          scene.remove(cs.mesh);
          releaseRainSword(cs.mesh);
          schoolHeavyCrashing3d.splice(i, 1);
        }
      }

      for (let i = schoolStarBlades3d.length - 1; i >= 0; i--) {
        const sb = schoolStarBlades3d[i];
        sb.timer += dt;
        if (sb.timer < 0) {
          // 悬停锁敌微微颤动
          sb.mesh.position.y = sb.start.y + Math.sin(clockTime * 14 + i) * 0.08;
          continue;
        }
        const p = Math.min(1.0, sb.timer * 4.4);
        sb.mesh.position.lerpVectors(sb.start, sb.target, p * p);
        if (p >= 1.0 && !sb.hit) {
          sb.hit = true;
          spawn3DRing(sb.target.x, sb.target.y, sb.target.z, 2.4, '#8cbef2', 2.8);
          spawnParticles(sb.target.x, sb.target.y + 0.5, sb.target.z, 5, '#e6f4ff', '#3c6cb0', 1.0, false);
        }
        if (sb.timer >= 0.46) {
          scene.remove(sb.mesh);
          releaseRainSword(sb.mesh);
          schoolStarBlades3d.splice(i, 1);
        }
      }
    }

    function updateSchoolVfx2D(dt) {
      updateSchoolVfxCommon(dt);

      for (let i = schoolBolts2d.length - 1; i >= 0; i--) {
        schoolBolts2d[i].life -= dt;
        if (schoolBolts2d[i].life <= 0) schoolBolts2d.splice(i, 1);
      }
      for (let i = schoolDecals2d.length - 1; i >= 0; i--) {
        const d = schoolDecals2d[i];
        d.life -= dt;
        d.rot += d.rotSpeed * dt;
        if (d.life <= 0) schoolDecals2d.splice(i, 1);
      }
      for (let i = schoolPillars2d.length - 1; i >= 0; i--) {
        schoolPillars2d[i].life -= dt;
        if (schoolPillars2d[i].life <= 0) schoolPillars2d.splice(i, 1);
      }
      for (let i = schoolWisps2d.length - 1; i >= 0; i--) {
        const w = schoolWisps2d[i];
        w.t += w.speed * dt;
        if (w.t >= 1.0) {
          spawn3DRing(heroPos.x, heroPos.y + 0.12, heroPos.z, 1.55, w.color, 4.2);
          schoolWisps2d.splice(i, 1);
        }
      }
      for (let i = schoolHeavyCrashing2d.length - 1; i >= 0; i--) {
        const cs = schoolHeavyCrashing2d[i];
        cs.progress += 4.6 * dt;
        if (cs.progress >= 1.0 && !cs.hit) {
          cs.hit = true;
          if (cs.withCrater) {
            spawnSchoolDecal('crater', cs.tx, cs.ty, cs.tz, 4.4, 1.9, 0);
          }
          spawn3DRing(cs.tx, cs.ty, cs.tz, 5.6, cs.color, 2.0);
          spawn3DRing(cs.tx, cs.ty + 0.05, cs.tz, 3.6, '#241614', 2.5);
          spawnParticles(cs.tx, cs.ty + 0.45, cs.tz, 10, '#241614', '#e87c4a', 1.35, false);
          shakeAmt = Math.max(shakeAmt, 0.34);
        }
        if (cs.progress >= 1.65) schoolHeavyCrashing2d.splice(i, 1);
      }
      for (let i = schoolStarBlades2d.length - 1; i >= 0; i--) {
        const sb = schoolStarBlades2d[i];
        sb.timer += dt;
        const p = sb.timer > 0 ? Math.min(1.0, sb.timer * 4.4) : 0;
        if (p >= 1.0 && !sb.hit) {
          sb.hit = true;
          spawn3DRing(sb.tx, sb.ty, sb.tz, 2.4, '#8cbef2', 2.8);
          spawnParticles(sb.tx, sb.ty + 0.5, sb.tz, 5, '#e6f4ff', '#3c6cb0', 1.0, false);
        }
        if (sb.timer >= 0.46) schoolStarBlades2d.splice(i, 1);
      }
    }

    function renderSchoolVfxGround2D(ctx, ppu) {
      for (let i = 0; i < schoolDecals2d.length; i++) {
        const d = schoolDecals2d[i];
        const stamp = getSchoolStampCanvas(d.kind);
        if (!stamp) continue;
        const dp = w2s2D(d.x, d.z, d.y + 0.06, ppu);
        if (dp.dz > 52) continue;
        const prog = 1 - d.life / d.maxLife;
        const easeIn = Math.min(1, prog * 5.2);
        const rad = d.maxScale * (0.35 + 0.65 * easeIn) * ppu * dp.scale;
        const fade = d.life < 0.45 ? d.life / 0.45 : 1.0;
        ctx.save();
        ctx.translate(dp.x, dp.y);
        ctx.scale(1, Y_SQUASH_2D);
        ctx.rotate(d.rot);
        ctx.globalAlpha = 0.88 * Math.max(0, fade);
        ctx.drawImage(stamp, -rad, -rad, rad * 2, rad * 2);
        ctx.restore();
      }
    }

    function renderSchoolVfxForeground2D(ctx, ppu) {
      // 1. 紫霄雷链 / 太虚星轨连线
      for (let i = 0; i < schoolBolts2d.length; i++) {
        const b = schoolBolts2d[i];
        const a = Math.max(0, Math.min(1, b.life / b.maxLife));
        if (a <= 0.02 || !b.pts || b.pts.length < 2) continue;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let k = 0; k < b.pts.length; k++) {
          const sp = w2s2D(b.pts[k].x, b.pts[k].z, b.pts[k].y, ppu);
          if (k === 0) ctx.moveTo(sp.x, sp.y);
          else ctx.lineTo(sp.x, sp.y);
        }
        ctx.globalAlpha = a * 0.56;
        ctx.strokeStyle = b.glowCol;
        ctx.lineWidth = Math.max(3.5, 7.6 * b.widthScale);
        ctx.stroke();
        ctx.globalAlpha = a * 0.96;
        ctx.strokeStyle = b.coreCol;
        ctx.lineWidth = Math.max(1.4, 2.6 * b.widthScale);
        ctx.stroke();
        ctx.restore();
      }

      // 2. 太虚星光定身光柱
      for (let i = 0; i < schoolPillars2d.length; i++) {
        const p = schoolPillars2d[i];
        const sp = w2s2D(p.x, p.z, p.y, ppu);
        if (sp.dz > 52) continue;
        const frac = Math.max(0, p.life / p.maxLife);
        const w = Math.max(10, ppu * sp.scale * 0.92 * p.radiusScale * (0.5 + 0.5 * frac));
        const h = Math.max(90, ppu * sp.scale * 11.5 * p.heightScale);
        ctx.save();
        ctx.fillStyle = p.color;
        ctx.globalAlpha = 0.24 * Math.min(1, frac * 2.4);
        ctx.fillRect(sp.x - w * 0.75, sp.y - h, w * 1.5, h);
        ctx.globalAlpha = 0.54 * Math.min(1, frac * 2.4);
        ctx.fillRect(sp.x - w * 0.28, sp.y - h, w * 0.56, h);
        ctx.fillStyle = '#f2faff';
        ctx.globalAlpha = 0.72 * Math.min(1, frac * 2.4);
        ctx.fillRect(sp.x - w * 0.09, sp.y - h, w * 0.18, h);
        ctx.restore();
      }

      // 3. 紫霄高空黑紫雷墨劫云环
      if (schoolThunderCloudState.active) {
        const cp = w2s2D(schoolThunderCloudState.x, schoolThunderCloudState.z, schoolThunderCloudState.y + 7.5, ppu);
        const f = Math.max(0, Math.min(1, schoolThunderCloudState.timer / schoolThunderCloudState.maxTimer));
        const rad = 7.4 * ppu * cp.scale;
        ctx.save();
        ctx.translate(cp.x, cp.y);
        ctx.scale(1, Y_SQUASH_2D);
        ctx.rotate(schoolThunderCloudState.angle);
        ctx.globalAlpha = 0.62 * Math.min(1, f * 3.0);
        for (let k = 0; k < 10; k++) {
          const a = (k * Math.PI * 2) / 10;
          ctx.fillStyle = k % 2 === 0 ? '#1d1330' : '#4e2794';
          ctx.beginPath();
          ctx.arc(Math.cos(a) * rad, Math.sin(a) * rad, rad * 0.26, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = '#b488f5';
        ctx.lineWidth = Math.max(1.5, 2.6 * cp.scale);
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 4. 玄盾镇岳 8 柄旋转鎏金剑壁
      if (schoolSwordWallState.active) {
        const f = Math.max(0, schoolSwordWallState.timer / schoolSwordWallState.maxTimer);
        const fade = f < 0.2 ? f / 0.2 : 1.0;
        const goldPal = { blade: '#fdf5dc', edge: '#d4a030', guard: '#8c6318', vfx: '#f6df8c' };
        for (let i = 0; i < 8; i++) {
          const a = schoolSwordWallState.angle + (i * Math.PI * 2) / 8;
          const wx = heroPos.x + Math.cos(a) * 4.4;
          const wz = heroPos.z + Math.sin(a) * 4.4;
          const wp = w2s2D(wx, wz, heroPos.y + 1.45, ppu);
          ctx.save();
          ctx.globalAlpha = 0.92 * fade;
          ctx.translate(wp.x, wp.y);
          ctx.rotate(Math.PI * 0.5);
          drawFlyingSwordShape2D(ctx, ppu * wp.scale * 2.55, 'heavy', goldPal, true, clockTime);
          ctx.restore();
        }
      }

      // 5. 破军陨星 / 裂地巨型重剑幻影
      for (let i = 0; i < schoolHeavyCrashing2d.length; i++) {
        const cs = schoolHeavyCrashing2d[i];
        if (cs.progress < 0) continue;
        const p = Math.min(1.0, cs.progress);
        const ease = p * p * p;
        const cx = cs.sx + (cs.tx - cs.sx) * ease;
        const cy = cs.sy + (cs.ty - cs.sy) * ease;
        const cz = cs.sz + (cs.tz - cs.sz) * ease;
        const sp = w2s2D(cx, cz, cy, ppu);
        const tp = w2s2D(cs.tx, cs.tz, cs.ty, ppu);
        const fade = cs.progress > 1.0 ? Math.max(0, 1 - (cs.progress - 1.0) / 0.65) : 1.0;
        ctx.save();
        ctx.globalAlpha = fade * 0.95;
        const ang = Math.atan2(tp.y - sp.y, tp.x - sp.x);
        ctx.translate(sp.x, sp.y);
        ctx.rotate(p < 0.99 ? ang : Math.PI * 0.45);
        drawFlyingSwordShape2D(
          ctx,
          ppu * sp.scale * 2.75 * cs.scale,
          'heavy',
          { blade: '#362624', edge: cs.color, guard: '#e87c4a', vfx: cs.color },
          true,
          clockTime
        );
        ctx.restore();
      }

      // 6. 太虚星剑向内同步贯穿
      for (let i = 0; i < schoolStarBlades2d.length; i++) {
        const sb = schoolStarBlades2d[i];
        const p = sb.timer > 0 ? Math.min(1.0, sb.timer * 4.4) : 0;
        const ease = p * p;
        const cx = sb.sx + (sb.tx - sb.sx) * ease;
        const cy = sb.sy + (sb.ty - sb.sy) * ease;
        const cz = sb.sz + (sb.tz - sb.sz) * ease;
        const sp = w2s2D(cx, cz, cy, ppu);
        const tp = w2s2D(sb.tx, sb.tz, sb.ty, ppu);
        const fade = sb.timer > 0.25 ? Math.max(0, 1 - (sb.timer - 0.25) / 0.22) : 1.0;
        ctx.save();
        ctx.globalAlpha = fade * 0.95;
        ctx.strokeStyle = '#c4e2ff';
        ctx.lineWidth = Math.max(1.8, 3.0 * sp.scale);
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y);
        ctx.lineTo(sp.x + (tp.x - sp.x) * 0.26, sp.y + (tp.y - sp.y) * 0.26);
        ctx.stroke();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(Math.atan2(tp.y - sp.y, tp.x - sp.x));
        drawFlyingSwordShape2D(
          ctx,
          ppu * sp.scale * 2.25,
          'classic',
          { blade: '#e6f4ff', edge: '#3c6cb0', guard: '#8cbef2', vfx: '#8cbef2' },
          true,
          clockTime
        );
        ctx.restore();
      }

      // 7. 青莲碧玉回春灵息
      for (let i = 0; i < schoolWisps2d.length; i++) {
        const w = schoolWisps2d[i];
        const t = w.t;
        const u = 1 - t;
        const ex = heroPos.x;
        const ey = heroPos.y + 1.25;
        const ez = heroPos.z;
        const wx = u * u * w.sx + 2 * u * t * w.cx + t * t * ex;
        const wy = u * u * w.sy + 2 * u * t * w.cy + t * t * ey;
        const wz = u * u * w.sz + 2 * u * t * w.cz + t * t * ez;
        const pt = Math.max(0, t - 0.14);
        const pu = 1 - pt;
        const px = pu * pu * w.sx + 2 * pu * pt * w.cx + pt * pt * ex;
        const py = pu * pu * w.sy + 2 * pu * pt * w.cy + pt * pt * ey;
        const pz = pu * pu * w.sz + 2 * pu * pt * w.cz + pt * pt * ez;
        const sp = w2s2D(wx, wz, wy, ppu);
        const pp = w2s2D(px, pz, py, ppu);
        ctx.save();
        ctx.strokeStyle = w.color;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = Math.max(2.2, 4.2 * sp.scale);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pp.x, pp.y);
        ctx.lineTo(sp.x, sp.y);
        ctx.stroke();
        ctx.fillStyle = w.accentColor;
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, Math.max(3.0, 5.2 * sp.scale), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    function spawnDeathBurst(m, color1) {
      if ((!scene && !mode2D) || !m) return;
      const isTreasure = m.species === 'treasure';
      const isShield = m.species === 'shield';
      const isMini = m.species === 'mini';
      const ringCol = isTreasure ? '#f5c84c' : (color1 || '#2b6b5c');
      // 妖物伏诛浓墨消散爆发：双层破墨扩散环 + 上扬飞散烟墨滴（复用对象池零分配）
      spawn3DRing(m.x, m.y + 0.03, m.z, m.isBoss ? 4.4 : (isTreasure ? 3.4 : m.elite ? 3.1 : 2.35), '#1b1917', 2.0);
      spawn3DRing(m.x, m.y + 0.07, m.z, m.isBoss ? 3.4 : (isTreasure ? 2.8 : m.elite ? 2.4 : 1.75), ringCol, 2.7);
      spawnDirectionalInkSparks(
        m.x, m.y + 0.78, m.z,
        Math.atan2(m.z - heroPos.z, m.x - heroPos.x),
        Math.PI * 2.0,
        m.isBoss ? 14 : (isTreasure ? 12 : (m.elite ? 10 : (isMini ? 5 : 8))),
        isTreasure ? '#ffe47a' : '#181715',
        isTreasure ? '#e3b046' : ringCol,
        m.isBoss ? 1.38 : (isTreasure ? 1.28 : 1.08),
        1.32
      );

      // 爆出灵珠并弧线飞回移动中的主角
      const orbCnt = isTreasure ? 8 : isShield ? 4 : isMini ? 1 : (m.elite ? 3 : 2);
      if (mode2D) {
        for (let k = 0; k < orbCnt; k++) {
          if (orbs2d.length > 72) break;
          const oCol = isTreasure
            ? (k % 2 === 0 ? '#ffe47a' : '#e3b046')
            : (k === 0 ? '#e3b046' : '#4ab596');
          const a = (Math.PI * 2 * k) / orbCnt + Math.random() * 0.4;
          const spd = isTreasure ? (4.8 + Math.random() * 2.2) : (3.4 + Math.random() * 1.8);
          orbs2d.push({
            x: m.x, y: m.y + 0.65, z: m.z,
            vx: Math.cos(a) * spd,
            vy: (4.2 + Math.random() * 2.8),
            vz: Math.sin(a) * spd,
            delay: 0.16 + Math.random() * 0.16,
            color: oCol,
            glow: isTreasure ? '#fff2b0' : (k === 0 ? '#f5d27a' : '#8ce8cc'),
          });
        }
        return;
      }

      const goldBright = getSharedBasicMat('#ffe47a', false, 0.96);
      const goldMat = getSharedBasicMat('#e3b046', false, 0.95);
      const jadeMat = getSharedBasicMat('#4ab596', false, 0.95);
      for (let k = 0; k < orbCnt; k++) {
        if (orbs.length > 70) break;
        const oMat = isTreasure
          ? (k % 2 === 0 ? goldBright : goldMat)
          : (k === 0 ? goldMat : jadeMat);
        const orb = new THREE.Mesh(sharedOrbGeo, oMat);
        orb.position.set(m.x, m.y + 0.65, m.z);
        scene.add(orb);
        const a = (Math.PI * 2 * k) / orbCnt + Math.random() * 0.4;
        const spd = isTreasure ? (4.8 + Math.random() * 2.2) : (3.4 + Math.random() * 1.8);
        orbs.push({
          mesh: orb,
          vx: Math.cos(a) * spd,
          vy: (4.2 + Math.random() * 2.8),
          vz: Math.sin(a) * spd,
          delay: 0.16 + Math.random() * 0.16,
        });
      }
    }

    /* ----------------------------------------------------------------------
       7B. 物理地面掉落、冲天稀有光柱与首领漆金宝箱引擎（60fps 零每帧分配）
       ---------------------------------------------------------------------- */
    const LOOT_PILLAR_VERT = `
      precision highp float;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `;

    const LOOT_PILLAR_FRAG = `
      precision highp float;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        float edge = pow(abs(dot(normalize(vNormalV), normalize(vViewDir))), 0.65);
        float vFade = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 1.45) * smoothstep(0.0, 0.06, vUv.y);
        float rib = 0.84 + 0.16 * sin(vUv.x * 18.84955 + uTime * 1.9 + vUv.y * 5.0);
        float rise = 0.88 + 0.12 * sin(vUv.y * 16.0 - uTime * 4.4);
        vec3 col = mix(uColorB, uColorA, smoothstep(0.0, 0.65, vUv.y));
        float alpha = uOpacity * vFade * edge * rib * rise;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
      }
    `;

    function getLootPillarMat(colorA, colorB, opacity) {
      if (!THREE) return null;
      const key = `${colorA}|${colorB}|${opacity.toFixed(2)}`;
      if (!_lootPillarMatCache[key]) {
        const mat = new THREE.ShaderMaterial({
          vertexShader: LOOT_PILLAR_VERT,
          fragmentShader: LOOT_PILLAR_FRAG,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: {
            uColorA: { value: new THREE.Color(colorA || '#c9962c') },
            uColorB: { value: new THREE.Color(colorB || '#f5d682') },
            uOpacity: { value: opacity },
            uTime: _sharedLootTimeUniform,
          },
        });
        mat.userData = { _sharedMat: true };
        _lootPillarMatCache[key] = mat;
      }
      return _lootPillarMatCache[key];
    }

    function getDropTierStyle(tier, kind) {
      const t = Math.max(0, Math.min(5, Number(tier) || 0));
      const isScroll = kind === 'scroll';
      if (t >= 5 || isScroll) {
        return {
          tier: isScroll ? Math.max(4, t) : t,
          primary: '#c43a24',
          secondary: '#e8b84b',
          textCol: '#b32816',
          haloCol: 'rgba(248, 224, 166, 0.96)',
          pillarOpacity: 0.44,
          pillarScaleY: 1.12,
          ringScale: 1.24,
          isRare: true,
          tierTag: isScroll ? '稀世阵图' : '传世',
          stampKind: 'cinnabar',
        };
      }
      if (t === 4) {
        return {
          tier: 4,
          primary: '#c9962c',
          secondary: '#f2d37c',
          textCol: '#8f5b10',
          haloCol: 'rgba(248, 236, 198, 0.96)',
          pillarOpacity: 0.38,
          pillarScaleY: 1.0,
          ringScale: 1.10,
          isRare: true,
          tierTag: '仙品',
          stampKind: 'gold',
        };
      }
      if (t === 3) {
        return {
          tier: 3,
          primary: '#2e7a68',
          secondary: '#6ad1b5',
          textCol: '#1b5d4d',
          haloCol: 'rgba(236, 245, 240, 0.96)',
          pillarOpacity: 0.32,
          pillarScaleY: 0.86,
          ringScale: 0.96,
          isRare: true,
          tierTag: '珍品',
          stampKind: 'jade',
        };
      }
      if (t === 2) {
        return {
          tier: 2,
          primary: '#2d6b5c',
          secondary: '#7cb5a6',
          textCol: '#29574b',
          haloCol: 'rgba(243, 239, 228, 0.94)',
          pillarOpacity: 0,
          pillarScaleY: 0,
          ringScale: 0.72,
          isRare: false,
          tierTag: '良品',
          stampKind: 'none',
        };
      }
      return {
        tier: t,
        primary: '#6d685e',
        secondary: '#9c9689',
        textCol: '#4c4943',
        haloCol: 'rgba(243, 239, 228, 0.92)',
        pillarOpacity: 0,
        pillarScaleY: 0,
        ringScale: 0.56,
        isRare: false,
        tierTag: t === 1 ? '凡品' : '杂物',
        stampKind: 'none',
      };
    }

    function getDropLabelSpriteMat(tier, label, textCol, haloCol) {
      if (!THREE || typeof document === 'undefined') return null;
      const safeLabel = String(label || '').trim();
      if (!safeLabel) return null;
      const cacheKey = `${tier}|${safeLabel}`;
      if (_dropLabelMatCache[cacheKey]) return _dropLabelMatCache[cacheKey];

      if (_dropLabelCacheCount >= 96) {
        const oldestKey = Object.keys(_dropLabelMatCache)[0];
        if (oldestKey) {
          try {
            if (_dropLabelMatCache[oldestKey]) _dropLabelMatCache[oldestKey].dispose();
            if (_dropLabelTexCache[oldestKey]) _dropLabelTexCache[oldestKey].dispose();
          } catch (_) {}
          delete _dropLabelMatCache[oldestKey];
          delete _dropLabelTexCache[oldestKey];
          _dropLabelCacheCount = Math.max(0, _dropLabelCacheCount - 1);
        }
      }

      const c = document.createElement('canvas');
      c.width = 384;
      c.height = 68;
      const ctx = c.getContext('2d');
      if (!ctx) return null;

      const fontFamily = INK_CALLIGRAPHY_FONT;
      let px = tier >= 4 ? 27 : tier >= 3 ? 25 : 22;
      ctx.font = `italic 700 ${px}px ${fontFamily}`;
      const measured = ctx.measureText(safeLabel).width;
      if (measured > 340) {
        px = Math.max(14, Math.floor(px * (340 / measured)));
        ctx.font = `italic 700 ${px}px ${fontFamily}`;
      }

      ctx.clearRect(0, 0, 384, 68);
      ctx.save();
      ctx.translate(192, 34);
      ctx.transform(1, 0, -0.08, 1, 0, 0);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = haloCol || 'rgba(244, 239, 228, 0.98)';
      ctx.shadowBlur = tier >= 3 ? 12 : 9;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;

      // 飘逸行草宣纸无框题款双遍落墨，柔光晕染无硬框
      ctx.fillStyle = textCol || '#2b2824';
      ctx.fillText(safeLabel, 0, 0);
      ctx.fillText(safeLabel, 0, 0);
      if (tier >= 4) {
        ctx.shadowBlur = 5;
        ctx.lineWidth = 0.85;
        ctx.strokeStyle = tier >= 5 ? 'rgba(232, 184, 75, 0.72)' : 'rgba(245, 220, 146, 0.65)';
        ctx.strokeText(safeLabel, 0, 0);
      }
      ctx.restore();

      const tex = new THREE.CanvasTexture(c);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
      mat.userData = { _sharedMat: true };
      _dropLabelTexCache[cacheKey] = tex;
      _dropLabelMatCache[cacheKey] = mat;
      _dropLabelCacheCount += 1;
      return mat;
    }

    function setHideJunkDrops(flag) {
      hideJunkDrops = Boolean(flag);
      for (let i = 0; i < groundDrops.length; i++) {
        const d = groundDrops[i];
        if (!d.isJunk) continue;
        d.hidden = hideJunkDrops;
        if (d.group) d.group.visible = !d.hidden;
      }
      return hideJunkDrops;
    }

    function buildDropPayload(d) {
      return {
        drop_id: d.drop_id,
        name: d.name,
        display_label: d.displayLabel,
        tier: d.tier,
        tier_label: d.tier_label,
        kind: d.kind,
        is_junk: d.isJunk,
        is_rare: d.isRare,
        affix_summary: d.affix_summary,
        x: d.x,
        z: d.z,
      };
    }

    function buildChestPayload(c) {
      return {
        id: c.id,
        boss_name: c.boss_name,
        realm_name: c.realm_name,
        x: c.x,
        z: c.z,
        state: c.state,
        items: c.items.slice(),
        scroll_name: c.scroll_name,
        gold: c.gold,
        spirit_stones: c.spirit_stones,
        drops_spawned: c.dropsSpawned || 0,
      };
    }

    function build3DGroundDrop(d) {
      if (!THREE || !scene || mode2D) return null;
      if (!sharedDropPouchGeo) initSharedGeos();

      const g = new THREE.Group();
      const style = d.style;

      // 1. 地面掉落实体（阵图卷轴 / 珍宝玉髓 / 灵囊）
      let itemMesh;
      if (d.kind === 'scroll') {
        itemMesh = new THREE.Mesh(sharedDropScrollGeo, getSharedBasicMat(style.secondary, false, 0.96));
        const band = new THREE.Mesh(sharedDropPouchGeo, getSharedBasicMat(style.primary, false, 0.96));
        band.scale.set(0.46, 0.46, 0.46);
        itemMesh.add(band);
      } else if (d.isRare || d.kind === 'equip') {
        itemMesh = new THREE.Mesh(sharedDropJadeGeo, getSharedBasicMat(style.primary, false, 0.96));
        itemMesh.scale.set(1.0, 1.28, 1.0);
      } else {
        itemMesh = new THREE.Mesh(sharedDropPouchGeo, getSharedBasicMat(style.primary, false, 0.95));
        itemMesh.scale.set(1.0, 0.80, 1.0);
      }
      itemMesh.position.y = 0.34;
      g.add(itemMesh);

      // 2. 地面灵韵柔晕（良品以上即显柔和玉光，稀有更亮）
      let haloMesh = null;
      if (d.tier >= 2 || d.isRare) {
        haloMesh = new THREE.Mesh(
          sharedDropHaloGeo,
          getSharedBasicMat(style.secondary, true, d.isRare ? 0.36 : 0.22)
        );
        haloMesh.position.y = 0.05;
        haloMesh.scale.setScalar(d.isRare ? style.ringScale * 1.15 : 0.78);
        g.add(haloMesh);
      }

      // 3. 稀有冲天光柱 + 旋转符文地面阵环 + 凌空无框题款
      let pillarMesh = null;
      let innerPillarMesh = null;
      let ringMesh = null;
      let labelSprite = null;

      if (d.isRare) {
        const pMat = getLootPillarMat(style.primary, style.secondary, style.pillarOpacity);
        if (pMat) {
          pillarMesh = new THREE.Mesh(sharedRarePillarGeo, pMat);
          pillarMesh.position.y = 0.04;
          pillarMesh.scale.set(1.0, style.pillarScaleY, 1.0);
          pillarMesh.renderOrder = 4;
          g.add(pillarMesh);
        }
        if (d.tier >= 4 || d.kind === 'scroll') {
          const inMat = getLootPillarMat(style.secondary, '#fff7dc', style.pillarOpacity * 0.85);
          if (inMat) {
            innerPillarMesh = new THREE.Mesh(sharedRareInnerPillarGeo, inMat);
            innerPillarMesh.position.y = 0.04;
            innerPillarMesh.scale.set(1.0, style.pillarScaleY, 1.0);
            innerPillarMesh.renderOrder = 5;
            g.add(innerPillarMesh);
          }
        }
        ringMesh = new THREE.Mesh(sharedRareRingGeo, getSharedBasicMat(style.primary, true, 0.72));
        ringMesh.position.y = 0.07;
        ringMesh.scale.setScalar(style.ringScale);
        g.add(ringMesh);
      }

      if (d.isRare || d.tier >= 2) {
        const lMat = getDropLabelSpriteMat(d.tier, d.displayLabel, style.textCol, style.haloCol);
        if (lMat) {
          labelSprite = new THREE.Sprite(lMat);
          labelSprite.scale.set(d.isRare ? 3.55 : 2.55, d.isRare ? 0.64 : 0.46, 1);
          labelSprite.position.set(0, d.isRare ? 1.72 : 1.18, 0);
          labelSprite.renderOrder = 6;
          g.add(labelSprite);
        }
      }

      g.position.set(d.x, d.y, d.z);
      g.visible = !d.hidden;
      scene.add(g);

      d.group = g;
      d.itemMesh = itemMesh;
      d.haloMesh = haloMesh;
      d.pillarMesh = pillarMesh;
      d.innerPillarMesh = innerPillarMesh;
      d.ringMesh = ringMesh;
      d.labelSprite = labelSprite;
      return g;
    }

    function disposeGroundDropAt(idx) {
      if (idx < 0 || idx >= groundDrops.length) return;
      const d = groundDrops[idx];
      if (d.group && scene) {
        scene.remove(d.group);
        disposeGroupSafe(d.group);
      }
      groundDrops.splice(idx, 1);
    }

    function spawnGroundDrop(spec = {}) {
      const s = (spec && typeof spec === 'object') ? spec : {};
      const tier = Math.max(0, Math.min(5, Number(s.tier !== undefined ? s.tier : 1) || 0));
      const kind = String(s.kind || 'equip');
      const isJunk = s.is_junk !== undefined ? Boolean(s.is_junk) : (tier <= 1 && kind !== 'scroll');
      const style = getDropTierStyle(tier, kind);
      const isRare = s.is_rare !== undefined ? Boolean(s.is_rare) : style.isRare;

      let sx = Number(s.x);
      let sz = Number(s.z);
      if (!Number.isFinite(sx) || !Number.isFinite(sz)) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 2.0 + Math.random() * 3.0;
        sx = heroPos.x + Math.cos(ang) * rad;
        sz = heroPos.z + Math.sin(ang) * rad;
      }
      const rWorld = Math.hypot(sx, sz);
      if (rWorld > WORLD_RADIUS - 2.2) {
        const sc = (WORLD_RADIUS - 2.2) / rWorld;
        sx *= sc;
        sz *= sc;
      }

      // 杂物过滤：开启隐藏杂物时，不生成杂乱地面模型，仅飘散一粒轻柔墨尘
      if (hideJunkDrops && isJunk) {
        if (scene || mode2D) {
          spawnParticles(sx, terrainHeight(sx, sz) + 0.45, sz, 1, '#6f6a60', '#9c9689', 0.45, false);
        }
        return null;
      }

      // 上限 28 件地面掉落：超出时优先清理最老的非稀有/已落稳掉落
      while (groundDrops.length >= 28) {
        let evictIdx = -1;
        for (let i = 0; i < groundDrops.length; i++) {
          if (!groundDrops[i].isRare) { evictIdx = i; break; }
        }
        if (evictIdx < 0) evictIdx = 0;
        disposeGroundDropAt(evictIdx);
      }

      const rawName = String(
        s.name || (kind === 'gold' ? '灵石袋' : kind === 'scroll' ? '太虚阵图' : kind === 'mat' ? '灵髓玉' : '青锋古剑')
      ).trim();
      const tierLabel = String(s.tier_label || style.tierTag || '').trim();
      const displayLabel = tierLabel && !rawName.startsWith('【') ? `【${tierLabel}】${rawName}` : rawName;

      const launchAng = Math.random() * Math.PI * 2;
      const launchSpd = s.fromChest ? (3.4 + Math.random() * 2.8) : (2.1 + Math.random() * 2.3);
      const vx = Number.isFinite(Number(s.vx)) ? Number(s.vx) : Math.cos(launchAng) * launchSpd;
      const vz = Number.isFinite(Number(s.vz)) ? Number(s.vz) : Math.sin(launchAng) * launchSpd;
      const vy = Number.isFinite(Number(s.vy)) ? Number(s.vy) : (5.5 + Math.random() * 2.5);
      const groundY = terrainHeight(sx, sz);
      const startY = groundY + (Number.isFinite(Number(s.yOff)) ? Number(s.yOff) : 0.85);

      const drop = {
        drop_id: String(s.drop_id || s.id || `drop_${++_dropSeq}`),
        name: rawName,
        displayLabel,
        tier,
        tier_label: tierLabel,
        kind,
        isJunk,
        isRare,
        affix_summary: String(s.affix_summary || ''),
        style,
        x: sx,
        y: startY,
        z: sz,
        groundY,
        vx,
        vy,
        vz,
        bounced: false,
        settled: false,
        settledAt: 0,
        age: 0,
        sparkAcc: Math.random() * 0.35,
        state: 'air', // 'air' | 'settled' | 'collecting'
        collectAge: 0,
        hidden: Boolean(hideJunkDrops && isJunk),
        phase: Math.random() * Math.PI * 2,
        group: null,
        itemMesh: null,
        haloMesh: null,
        pillarMesh: null,
        innerPillarMesh: null,
        ringMesh: null,
        labelSprite: null,
      };

      if (!mode2D && scene) {
        build3DGroundDrop(drop);
      }
      groundDrops.push(drop);
      return buildDropPayload(drop);
    }

    function beginPickupGroundDrop(d, immediateClick = false) {
      if (!d || d.state === 'collecting') return false;
      d.state = 'collecting';
      d.collectAge = 0;
      if (immediateClick && d.isRare && (scene || mode2D)) {
        spawn3DRing(d.x, d.groundY + 0.06, d.z, 2.2, d.style.primary, 3.2);
      }
      return true;
    }

    function finishPickupGroundDropAt(idx) {
      const d = groundDrops[idx];
      if (!d) return;
      const payload = buildDropPayload(d);
      if (scene || mode2D) {
        spawnParticles(
          heroPos.x, heroPos.y + 1.05, heroPos.z,
          d.isRare ? 10 : 4,
          d.style.primary,
          d.style.secondary,
          d.isRare ? 1.05 : 0.72,
          false
        );
        if (d.isRare) {
          spawn3DRing(heroPos.x, heroPos.y + 0.08, heroPos.z, 2.6, d.style.primary, 3.0);
        }
      }
      disposeGroundDropAt(idx);
      if (typeof cfgOnPickupDrop === 'function') {
        try { cfgOnPickupDrop(payload); } catch (_) {}
      }
    }

    function updateGroundDrops(dt) {
      if (!groundDrops.length) return;
      const collectLerp = 1 - Math.exp(-13.5 * dt);
      const tx = heroPos.x;
      const ty = heroPos.y + 1.15;
      const tz = heroPos.z;

      for (let i = groundDrops.length - 1; i >= 0; i--) {
        const d = groundDrops[i];
        d.age += dt;

        if (d.state === 'collecting') {
          d.collectAge += dt;
          d.x += (tx - d.x) * collectLerp;
          d.y += (ty - d.y) * collectLerp;
          d.z += (tz - d.z) * collectLerp;
          const dist2 = (d.x - tx) * (d.x - tx) + (d.y - ty) * (d.y - ty) + (d.z - tz) * (d.z - tz);
          if (d.group) {
            d.group.position.set(d.x, d.y, d.z);
            const shrink = Math.max(0.18, 1.0 - d.collectAge * 2.4);
            d.group.scale.setScalar(shrink);
            if (d.pillarMesh) d.pillarMesh.visible = false;
            if (d.innerPillarMesh) d.innerPillarMesh.visible = false;
            if (d.ringMesh) d.ringMesh.visible = false;
            if (d.labelSprite) d.labelSprite.visible = false;
          }
          if (dist2 < 0.42 || d.collectAge > 0.42) {
            finishPickupGroundDropAt(i);
          }
          continue;
        }

        if (!d.settled) {
          d.x += d.vx * dt;
          d.z += d.vz * dt;
          const rw = Math.hypot(d.x, d.z);
          if (rw > WORLD_RADIUS - 2.0) {
            const sc = (WORLD_RADIUS - 2.0) / rw;
            d.x *= sc;
            d.z *= sc;
            d.vx *= -0.4;
            d.vz *= -0.4;
          }
          d.vy -= 18.0 * dt;
          d.y += d.vy * dt;
          d.groundY = terrainHeight(d.x, d.z);
          if (d.y <= d.groundY) {
            d.y = d.groundY;
            if (!d.bounced) {
              d.bounced = true;
              d.vy = Math.max(2.1, Math.min(3.4, Math.abs(d.vy) * 0.36));
              d.vx *= 0.42;
              d.vz *= 0.42;
              if (!d.hidden && (scene || mode2D)) {
                spawn3DRing(d.x, d.groundY + 0.04, d.z, d.isRare ? 2.65 : 1.45, d.style.primary, 2.7);
                if (d.isRare) {
                  spawn3DRing(d.x, d.groundY + 0.07, d.z, 1.75, d.style.secondary, 3.2);
                  spawnParticles(d.x, d.groundY + 0.35, d.z, 6, d.style.secondary, d.style.primary, 0.85, false);
                }
              }
            } else {
              d.settled = true;
              d.state = 'settled';
              d.settledAt = d.age;
              d.vx = 0;
              d.vy = 0;
              d.vz = 0;
            }
          }
        } else {
          const settledDur = d.age - d.settledAt;
          if (!d.hidden) {
            // 稀有光柱周期性飘升鎏金/朱砂微粒
            if (d.isRare && (scene || mode2D)) {
              d.sparkAcc += dt;
              if (d.sparkAcc >= 0.46) {
                d.sparkAcc = 0;
                spawnParticles(
                  d.x + (Math.random() - 0.5) * 0.55,
                  d.groundY + 0.35,
                  d.z + (Math.random() - 0.5) * 0.55,
                  1,
                  d.style.secondary,
                  d.style.primary,
                  0.58,
                  true
                );
              }
            }
            const distH = Math.hypot(d.x - heroPos.x, d.z - heroPos.z);
            if ((settledDur > 0.75 && distH < 3.2) || d.age > 16.0) {
              beginPickupGroundDrop(d, false);
              continue;
            }
          } else if (d.age > 16.0) {
            disposeGroundDropAt(i);
            continue;
          }
        }

        if (d.group) {
          d.group.position.set(d.x, d.y, d.z);
          if (d.itemMesh) {
            const bob = d.settled ? (Math.sin(clockTime * 3.8 + d.phase) * 0.12 + 0.10) : 0;
            d.itemMesh.position.y = 0.34 + bob;
            d.itemMesh.rotation.y = clockTime * (d.isRare ? 2.4 : 1.5) + d.phase;
          }
          if (d.ringMesh) {
            d.ringMesh.rotation.y = clockTime * 1.6 + d.phase;
            const pulse = d.style.ringScale * (0.94 + Math.sin(clockTime * 4.2 + d.phase) * 0.08);
            d.ringMesh.scale.setScalar(pulse);
          }
          if (d.pillarMesh) {
            const pBreath = d.settled ? (0.92 + Math.sin(clockTime * 3.2 + d.phase) * 0.10) : 0.45;
            d.pillarMesh.scale.set(0.95 + Math.sin(clockTime * 2.5 + d.phase) * 0.08, d.style.pillarScaleY * pBreath, 0.95 + Math.sin(clockTime * 2.5 + d.phase) * 0.08);
          }
          if (d.innerPillarMesh) {
            const pBreath = d.settled ? (0.94 + Math.sin(clockTime * 4.1 + d.phase) * 0.09) : 0.45;
            d.innerPillarMesh.scale.set(1.0, d.style.pillarScaleY * pBreath, 1.0);
          }
          if (d.labelSprite) {
            d.labelSprite.position.y = (d.isRare ? 1.72 : 1.18) + Math.sin(clockTime * 2.8 + d.phase) * 0.08;
          }
        }
      }
    }

    function spawnMobNaturalDrops(m, deathX, deathZ) {
      if (!m || m.isBoss) return;
      const sp = m.species || '';
      const roll = Math.random();
      if (sp === 'treasure') {
        spawnGroundDrop({
          x: deathX, z: deathZ, name: '聚宝古玉', tier: roll < 0.35 ? 4 : 3,
          tier_label: roll < 0.35 ? '仙品' : '珍品', kind: 'equip', is_rare: true,
        });
        spawnGroundDrop({
          x: deathX, z: deathZ, name: '鎏金灵石', tier: 2,
          tier_label: '良品', kind: 'gold', is_junk: false,
        });
        return;
      }
      if (sp === 'shield') {
        spawnGroundDrop({
          x: deathX, z: deathZ, name: '玄甲寒铁剑胚', tier: 3,
          tier_label: '珍品', kind: 'equip', is_rare: true,
        });
        return;
      }
      if (sp === 'split' && !m.isMiniSplit) {
        spawnGroundDrop({
          x: deathX, z: deathZ, name: '裂魂玄晶', tier: roll < 0.5 ? 3 : 2,
          tier_label: roll < 0.5 ? '珍品' : '良品', kind: 'mat',
        });
        return;
      }
      if (m.elite) {
        if (roll < 0.65) {
          const isHigh = roll < 0.24;
          spawnGroundDrop({
            x: deathX, z: deathZ,
            name: isHigh ? '紫府玄锋' : '青纹剑穗',
            tier: isHigh ? 3 : 2,
            tier_label: isHigh ? '珍品' : '良品',
            kind: isHigh ? 'equip' : 'mat',
          });
        }
        return;
      }
      if (roll < 0.025) {
        spawnGroundDrop({ x: deathX, z: deathZ, name: '残霞灵玉', tier: 3, tier_label: '珍品', kind: 'equip' });
      } else if (roll < 0.09) {
        spawnGroundDrop({ x: deathX, z: deathZ, name: '青铜剑鞘', tier: 2, tier_label: '良品', kind: 'mat' });
      } else if (roll < 0.28) {
        spawnGroundDrop({ x: deathX, z: deathZ, name: '碎裂妖甲', tier: 1, tier_label: '凡品', kind: 'mat', is_junk: true });
      }
    }

    function build3DBossChest(c) {
      if (!THREE || !scene || mode2D) return null;
      if (!sharedChestBaseGeo) initSharedGeos();

      const g = new THREE.Group();
      const bodyGroup = new THREE.Group();

      const lacquerMat = getSharedBasicMat('#1d1815', false, 0.98);
      const bronzeMat = getSharedBasicMat('#b88b3a', false, 0.98);
      const sealMat = getSharedBasicMat('#a8321f', false, 0.98);
      const glowMat = getSharedBasicMat('#f7d572', false, 0.88);

      // 漆木箱体底座
      const baseMesh = new THREE.Mesh(sharedChestBaseGeo, lacquerMat);
      baseMesh.position.y = 0.38;
      bodyGroup.add(baseMesh);

      // 青铜鎏金包边与腰带
      const bandL = new THREE.Mesh(sharedChestTrimBandGeo, bronzeMat);
      bandL.position.set(-0.62, 0.40, 0);
      bodyGroup.add(bandL);
      const bandR = new THREE.Mesh(sharedChestTrimBandGeo, bronzeMat);
      bandR.position.set(0.62, 0.40, 0);
      bodyGroup.add(bandR);
      const rimBelt = new THREE.Mesh(sharedChestRimGeo, bronzeMat);
      rimBelt.position.set(0, 0.72, 0);
      bodyGroup.add(rimBelt);

      // 朱砂帝印锁扣
      const lockSeal = new THREE.Mesh(sharedChestLockGeo, sealMat);
      lockSeal.position.set(0, 0.62, 0.53);
      bodyGroup.add(lockSeal);

      // 箱内暖金灵光核心（开箱时绽放）
      const glowCore = new THREE.Mesh(sharedChestGlowCoreGeo, glowMat);
      glowCore.position.set(0, 0.66, 0);
      glowCore.scale.set(1.15, 0.55, 0.80);
      glowCore.visible = false;
      bodyGroup.add(glowCore);

      // 铰链拱形箱盖（绕后沿 (0, 0.76, -0.51) 向后掀开 0 -> -1.85 rad）
      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.76, -0.51);
      const lidMesh = new THREE.Mesh(sharedChestLidGeo, lacquerMat);
      lidMesh.position.set(0, 0, 0.51);
      lidPivot.add(lidMesh);

      const lidArchL = new THREE.Mesh(sharedChestLidTrimGeo, bronzeMat);
      lidArchL.position.set(-0.62, 0, 0.51);
      lidPivot.add(lidArchL);
      const lidArchR = new THREE.Mesh(sharedChestLidTrimGeo, bronzeMat);
      lidArchR.position.set(0.62, 0, 0.51);
      lidPivot.add(lidArchR);
      const lidArchM = new THREE.Mesh(sharedChestLidTrimGeo, sealMat);
      lidArchM.position.set(0, 0, 0.51);
      lidArchM.scale.setScalar(1.02);
      lidPivot.add(lidArchM);
      bodyGroup.add(lidPivot);

      g.add(bodyGroup);

      // 冲天鎏金朱砂天柱光束 + 旋转符文地面阵环
      const pillarMat = getLootPillarMat('#c43a24', '#f2cf6d', 0.34);
      let pillarMesh = null;
      if (pillarMat) {
        pillarMesh = new THREE.Mesh(sharedRarePillarGeo, pillarMat);
        pillarMesh.position.y = 0.04;
        pillarMesh.scale.set(1.38, 1.24, 1.38);
        pillarMesh.renderOrder = 4;
        g.add(pillarMesh);
      }

      const ringMesh = new THREE.Mesh(sharedRareRingGeo, getSharedBasicMat('#d49e35', true, 0.78));
      ringMesh.position.y = 0.07;
      ringMesh.scale.setScalar(1.85);
      g.add(ringMesh);

      // 凌空无框题款：首领宝箱 · 点击开启
      let labelSprite = null;
      const lblMat = getDropLabelSpriteMat(5, '首领宝箱 · 点击开启', '#9e2314', 'rgba(250, 232, 180, 0.98)');
      if (lblMat) {
        labelSprite = new THREE.Sprite(lblMat);
        labelSprite.scale.set(4.1, 0.72, 1);
        labelSprite.position.set(0, 2.35, 0);
        labelSprite.renderOrder = 6;
        g.add(labelSprite);
      }

      g.position.set(c.x, c.y, c.z);
      bodyGroup.position.y = c.dropHeight;
      scene.add(g);

      c.group = g;
      c.bodyGroup = bodyGroup;
      c.lidPivot = lidPivot;
      c.glowCore = glowCore;
      c.pillarMesh = pillarMesh;
      c.ringMesh = ringMesh;
      c.labelSprite = labelSprite;
      return g;
    }

    function disposeBossChestAt(idx) {
      if (idx < 0 || idx >= bossChests.length) return;
      const c = bossChests[idx];
      if (c.group && scene) {
        scene.remove(c.group);
        disposeGroupSafe(c.group);
      }
      bossChests.splice(idx, 1);
    }

    function spawnBossChest(spec = {}) {
      const s = (spec && typeof spec === 'object') ? spec : {};
      while (bossChests.length >= 6) {
        disposeBossChestAt(0);
      }

      let cx = Number(s.x);
      let cz = Number(s.z);
      if (!Number.isFinite(cx) || !Number.isFinite(cz)) {
        cx = heroPos.x + Math.cos(heroFacing) * 3.5;
        cz = heroPos.z + Math.sin(heroFacing) * 3.5;
      }
      const rWorld = Math.hypot(cx, cz);
      if (rWorld > WORLD_RADIUS - 3.0) {
        const sc = (WORLD_RADIUS - 3.0) / rWorld;
        cx *= sc;
        cz *= sc;
      }
      const cy = terrainHeight(cx, cz);

      const chest = {
        id: String(s.id || `boss_chest_${++_chestSeq}`),
        boss_name: String(s.boss_name || cfgBossName || '秘境妖王'),
        realm_name: String(s.realm_name || cfgBossRealmName || ''),
        items: Array.isArray(s.items) ? s.items.slice(0, 8) : [],
        scroll_name: String(s.scroll_name || '').trim(),
        gold: Number(s.gold) || 0,
        spirit_stones: Number(s.spirit_stones) || 0,
        x: cx,
        y: cy,
        z: cz,
        dropHeight: 6.0,
        dropVy: 0,
        landed: false,
        state: 'closed', // 'closed' | 'opening' | 'open'
        age: 0,
        openProgress: 0,
        openAge: 0,
        mistAcc: 0,
        dropsSpawned: 0,
        phase: Math.random() * Math.PI * 2,
        group: null,
        bodyGroup: null,
        lidPivot: null,
        glowCore: null,
        pillarMesh: null,
        ringMesh: null,
        labelSprite: null,
      };

      if (!mode2D && scene) {
        build3DBossChest(chest);
      }
      bossChests.push(chest);
      return buildChestPayload(chest);
    }

    function openBossChest(chest) {
      if (!chest || chest.state !== 'closed') return null;
      chest.state = 'opening';
      chest.openProgress = 0;
      chest.openAge = 0;
      chest.dropHeight = 0;
      chest.landed = true;
      if (chest.bodyGroup) chest.bodyGroup.position.y = 0;
      if (chest.labelSprite) chest.labelSprite.visible = false;
      if (chest.glowCore) chest.glowCore.visible = true;

      if (scene || mode2D) {
        spawn3DRing(chest.x, chest.y + 0.06, chest.z, 5.4, '#e6b84c', 1.6);
        spawn3DRing(chest.x, chest.y + 0.11, chest.z, 3.8, '#c43a24', 2.1);
        spawnParticles(chest.x, chest.y + 0.95, chest.z, 24, '#f5d278', '#c43a24', 1.45, false);
        flashVal = Math.max(flashVal, 0.28);
        setFlashColor('#f5d278');
        shakeAmt = Math.max(shakeAmt, 0.30);
      }

      // 组装 4~7 件首领宝箱喷泉掉落（优先展示首领真实产出 + 稀有冲天光柱）
      const fountainSpecs = [];
      for (let i = 0; i < chest.items.length; i++) {
        const it = chest.items[i];
        if (!it || typeof it !== 'object') continue;
        const t = Math.max(2, Math.min(5, Number(it.tier !== undefined ? it.tier : 4) || 4));
        fountainSpecs.push({
          drop_id: it.drop_id || it.id || undefined,
          name: String(it.name || '太虚神兵'),
          tier: t,
          tier_label: it.tier_label || getDropTierStyle(t, it.kind || 'equip').tierTag,
          kind: String(it.kind || 'equip'),
          is_junk: false,
          is_rare: t >= 3 || it.kind === 'scroll',
          affix_summary: String(it.affix_summary || ''),
        });
      }
      if (chest.scroll_name) {
        fountainSpecs.push({
          name: chest.scroll_name,
          tier: 5,
          tier_label: '稀世阵图',
          kind: 'scroll',
          is_junk: false,
          is_rare: true,
        });
      }
      const bonusPool = [
        { name: '太虚仙髓', tier: 4, tier_label: '仙品', kind: 'equip', is_rare: true },
        { name: '九霄剑魄', tier: 3, tier_label: '珍品', kind: 'mat', is_rare: true },
        { name: '鎏金灵石匣', tier: 3, tier_label: '珍品', kind: 'gold', is_rare: true },
        { name: '古墨剑符', tier: 2, tier_label: '良品', kind: 'mat', is_rare: false },
        { name: '赤霄灵玉', tier: 4, tier_label: '仙品', kind: 'equip', is_rare: true },
      ];
      const targetMin = Math.max(4, Math.min(7, fountainSpecs.length + 3));
      let bIdx = 0;
      while (fountainSpecs.length < targetMin && fountainSpecs.length < 7) {
        fountainSpecs.push({ ...bonusPool[bIdx % bonusPool.length], is_junk: false });
        bIdx++;
      }

      let spawnedCount = 0;
      const total = fountainSpecs.length;
      for (let i = 0; i < total; i++) {
        const ang = (Math.PI * 2 * i) / Math.max(1, total) + (Math.random() - 0.5) * 0.35;
        const spd = 3.2 + Math.random() * 2.6;
        const res = spawnGroundDrop({
          ...fountainSpecs[i],
          x: chest.x + Math.cos(ang) * 0.45,
          z: chest.z + Math.sin(ang) * 0.45,
          yOff: 1.05,
          vx: Math.cos(ang) * spd,
          vz: Math.sin(ang) * spd,
          vy: 6.6 + Math.random() * 2.6,
          fromChest: true,
        });
        if (res) spawnedCount++;
      }
      chest.dropsSpawned = spawnedCount;

      const payload = buildChestPayload(chest);
      if (typeof cfgOnBossChestOpen === 'function') {
        try { cfgOnBossChestOpen(payload); } catch (_) {}
      }
      return { type: 'chest', data: payload, opened: true, dropsSpawned: spawnedCount };
    }

    function openNearestBossChest() {
      let best = null;
      let bestDist = Infinity;
      for (let i = 0; i < bossChests.length; i++) {
        const c = bossChests[i];
        if (c.state !== 'closed') continue;
        const d = Math.hypot(c.x - heroPos.x, c.z - heroPos.z);
        if (d < bestDist) {
          bestDist = d;
          best = c;
        }
      }
      if (!best) return null;
      return openBossChest(best);
    }

    function updateBossChests(dt) {
      if (!bossChests.length) return;
      for (let i = bossChests.length - 1; i >= 0; i--) {
        const c = bossChests[i];
        c.age += dt;

        if (!c.landed) {
          c.dropVy -= 28.0 * dt;
          c.dropHeight += c.dropVy * dt;
          if (c.dropHeight <= 0) {
            c.dropHeight = 0;
            c.dropVy = 0;
            c.landed = true;
            if (scene || mode2D) {
              spawn3DRing(c.x, c.y + 0.05, c.z, 4.4, '#d8a33a', 2.0);
              spawn3DRing(c.x, c.y + 0.09, c.z, 2.9, '#b83222', 2.5);
              spawnParticles(c.x, c.y + 0.35, c.z, 14, '#e6b84c', '#1d1815', 1.15, false);
              shakeAmt = Math.max(shakeAmt, 0.36);
            }
          }
          if (c.bodyGroup) c.bodyGroup.position.y = c.dropHeight;
        }

        if (c.state === 'closed') {
          const distH = Math.hypot(c.x - heroPos.x, c.z - heroPos.z);
          if ((c.landed && c.age > 1.2 && distH < 2.5) || (autoRoam && c.age > 14.0)) {
            openBossChest(c);
          }
        } else if (c.state === 'opening') {
          c.openProgress = Math.min(1.0, c.openProgress + dt / 0.42);
          const ease = 1 - Math.pow(1 - c.openProgress, 3);
          if (c.lidPivot) c.lidPivot.rotation.x = -1.85 * ease;
          if (c.glowCore) {
            c.glowCore.scale.set(1.15 + ease * 0.45, 0.55 + ease * 0.55, 0.80 + ease * 0.35);
          }
          if (c.openProgress >= 1.0) {
            c.state = 'open';
            c.openAge = 0;
          }
        } else if (c.state === 'open') {
          c.openAge += dt;
          c.mistAcc += dt;
          if (c.openAge < 4.5 && c.mistAcc >= 0.30 && (scene || mode2D)) {
            c.mistAcc = 0;
            spawnParticles(
              c.x + (Math.random() - 0.5) * 0.8,
              c.y + 0.72,
              c.z + (Math.random() - 0.5) * 0.5,
              1,
              '#f7d572',
              '#e6b84c',
              0.55,
              true
            );
          }
          if (c.openAge >= 4.5 && c.group) {
            const fade = Math.max(0.01, 1.0 - (c.openAge - 4.5) / 1.0);
            c.group.scale.setScalar(fade);
          }
          if (c.openAge >= 5.5) {
            disposeBossChestAt(i);
            continue;
          }
        }

        if (c.ringMesh) {
          c.ringMesh.rotation.y = clockTime * 1.35 + c.phase;
          const rScale = 1.85 * (0.95 + Math.sin(clockTime * 3.4 + c.phase) * 0.06);
          c.ringMesh.scale.setScalar(rScale);
        }
        if (c.pillarMesh) {
          const pAlphaScale = c.state === 'open' ? Math.max(0.05, 1.0 - c.openAge / 4.8) : 1.0;
          c.pillarMesh.scale.set(1.38, 1.24 * pAlphaScale, 1.38);
        }
        if (c.labelSprite && c.labelSprite.visible) {
          c.labelSprite.position.y = 2.35 + c.dropHeight + Math.sin(clockTime * 3.2 + c.phase) * 0.10;
        }
      }
    }

    function applyDamageToMob(m, rawDmg, color1, specialSlain, flags, ignoreShield = false, isUlt = false) {
      if (!m) return false;
      const numericRaw = Math.max(1, Number(rawDmg) || 1);
      if (!isUlt && numericRaw > cfgHeroDmgRef) {
        cfgHeroDmgRef = Math.round(cfgHeroDmgRef * 0.7 + numericRaw * 0.3);
      }

      let cappedDmg;
      if (m.isBoss || cfgBossMode) {
        // Boss 同境 >=30s 硬核韧性 vs 高境碾压秒杀体系
        const bossStage = (m.isBoss && Number.isFinite(m.realmStage)) ? m.realmStage : cfgBossRealmStage;
        const bossRealmDiff = cfgRealmStage - bossStage;
        let bossDmgMult = 1.0;
        let bossCapRatio = 0; // 0 => 移除单击上限，实现高境界碾压秒杀感
        if (bossRealmDiff <= -1) {
          bossDmgMult = 0.65;
          bossCapRatio = isUlt ? 0.05 : 0.02;
        } else if (bossRealmDiff === 0) {
          bossDmgMult = 1.0;
          bossCapRatio = isUlt ? 0.062 : 0.026;
        } else if (bossRealmDiff === 1) {
          bossDmgMult = 1.65;
          bossCapRatio = isUlt ? 0.14 : 0.06;
        } else {
          bossDmgMult = bossRealmDiff >= 3 ? 12.0 : 4.8;
          bossCapRatio = 0;
        }
        const scaledBossDmg = Math.max(1, numericRaw * bossDmgMult);
        cappedDmg = bossCapRatio > 0
          ? Math.min(scaledBossDmg, Math.max(1, Math.floor(Math.max(1, m.maxHp) * bossCapRatio)))
          : scaledBossDmg;
      } else {
        // 跨境界压制：高阶秘境妖物减伤（高1阶承伤0.55x，高2阶及以上承伤0.25x）
        const mobStage = m.reqStage !== undefined ? m.reqStage : 0;
        const regionStage = (!curInTown && curDangerLv >= 2) ? (cfgRealmStage + (curDangerLv - 1)) : 0;
        const tierDiff = Math.max(mobStage, regionStage) - cfgRealmStage;
        const tierDmgMult = tierDiff >= 2 ? 0.25 : tierDiff === 1 ? 0.55 : 1.0;
        const scaledDmg = Math.max(1, numericRaw * tierDmgMult);

        // 单次伤害上限：保证每只妖物都有清晰多回合交锋过程（普攻普通怪<=30%、精英<=16%、聚宝<=20%，大招<=62%）
        const isEliteMob = Boolean(m.elite || m.species === 'shield' || m.species === 'lotus_demon');
        const capRatio = isUlt
          ? 0.62
          : (isEliteMob ? 0.16 : (m.species === 'treasure' ? 0.20 : 0.30));
        const maxAllowedDmg = Math.max(1, Math.ceil(Math.max(1, m.maxHp) * capRatio));
        cappedDmg = Math.min(scaledDmg, maxAllowedDmg);
      }

      lockedTargetMob = m;
      lockedTargetTimer = (manualLockedMob === m) ? 999 : 4.5;
      lastHitMob = m;
      lastHitMobAt = clockTime;

      if (!ignoreShield && m.shieldHits > 0) {
        m.hp -= Math.max(1, cappedDmg * 0.30);
        m.shieldHits -= 1;
        m.shieldFlash = 1.0;
        m.hitFlash = 0.96;
        m.hitRecoil = 0.72;
        m.recoilTimer = Math.max(m.recoilTimer || 0, 0.22);
        const ud = m.mesh && m.mesh.userData;
        if (m.shieldHits > 0) {
          if (ud && ud.shieldLayer2) ud.shieldLayer2.visible = false;
          spawn3DRing(m.x, m.y + 0.35, m.z, 2.0, '#f2c258', 3.0);
        } else {
          if (ud && ud.shieldGroup) ud.shieldGroup.visible = false;
          spawn3DRing(m.x, m.y + 0.15, m.z, 3.4, '#d63222', 2.4);
          spawn3DRing(m.x, m.y + 0.22, m.z, 2.5, '#f2c258', 2.8);
          spawnParticles(m.x, m.y + 0.9, m.z, 10, '#f2c258', '#d63222', 1.15);
          shakeAmt = Math.max(shakeAmt, 0.34);
          hitstopSec = Math.max(hitstopSec, 0.036);
          if (flags) flags.shieldBroken = true;
        }
      } else {
        m.hp -= cappedDmg;
        if (m.isBoss && m.hp>0 && m.hp<=m.maxHp*.5 && m.hp+cappedDmg>m.maxHp*.5) refreshBossForm(m);
        m.hitFlash = 1.0;
        m.hitRecoil = 1.0;
        m.recoilTimer = Math.max(m.recoilTimer || 0, 0.24);
      }

      if (m.hp <= 0) {
        const deathX = m.x;
        const deathZ = m.z;
        const shouldSplit = (m.species === 'split' && !m.isMiniSplit);
        if (m.specialKind && specialSlain && Object.prototype.hasOwnProperty.call(specialSlain, m.specialKind)) {
          specialSlain[m.specialKind] += 1;
        }
        spawnDeathBurst(m, color1);
        if (m.isBoss) {
          spawnBossChest({
            id: `boss_chest_${++_chestSeq}`,
            x: deathX,
            z: deathZ,
            boss_name: m.name || cfgBossName || '秘境妖王',
            realm_name: m.realmName || cfgBossRealmName || '',
          });
        } else {
          spawnMobNaturalDrops(m, deathX, deathZ);
          // 适宜灵域斩妖温和回气（+6% 最大生命）
          if (heroDeadTimer <= 0 && heroHp < heroMaxHp && computeDangerState().dangerLv <= 1) {
            heroHp = Math.min(heroMaxHp, heroHp + heroMaxHp * 0.06);
          }
        }
        const idx = mobs.indexOf(m);
        if (idx >= 0) removeMobAt(idx);
        if (shouldSplit) {
          spawnMiniSplitMob(deathX, deathZ, -1, m);
          spawnMiniSplitMob(deathX, deathZ, 1, m);
        }
        return true;
      }

      // 清晰受击顿挫与定向飞墨溅射：3~5 滴浓墨顺剑势方向飙飞，令每一剑的斩击手感肉眼可见
      const strikeAng = Math.atan2(m.z - heroPos.z, m.x - heroPos.x);
      spawnDirectionalInkSparks(m.x, m.y + 0.88, m.z, strikeAng, 0.90, isUlt ? 5 : 4, '#18191b', color1 || '#a93629', 1.12, 0.90);
      spawn3DRing(m.x, m.y + 0.12, m.z, 1.55, color1 || '#c83b2b', 3.8);
      hitstopSec = Math.max(hitstopSec, 0.018);
      return false;
    }

    /* ----------------------------------------------------------------------
       8. 屏幕射线投射（地面点击寻路 + 鼠标指向挥斩；自动适配 3D 与 2D 模式）
       ---------------------------------------------------------------------- */
    function getPxPerUnit2D() {
      const clamped = Math.max(26, Math.min(82, camDist));
      return 700 / clamped; // 物理透视反比缩放：26->26.9, 默认 57.5->~12.17 px/unit（较原视角缩小30%）, 82->8.54
    }

    function raycastScreenToGround(clientX, clientY) {
      if (!ready || !canvas) return null;
      if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;

      if (mode2D) {
        const ppu = getPxPerUnit2D();
        const lx = clientX - rect.left;
        const ly = clientY - rect.top;
        // 暗黑/传奇近正交高俯视透视投影精确代数逆变换
        const k = (ly - rect.height * HORIZON_Y_RATIO_2D) / (ppu * Y_SQUASH_2D);
        const invDenom = Math.max(0.18, 1.0 + k * PERSP_K_2D);
        const dz = Math.max(-92, Math.min(72, k / invDenom));
        const persp = 1.0 / Math.max(0.45, Math.min(2.1, 1.0 - dz * PERSP_K_2D));
        const dx = (lx - rect.width * 0.5) / (ppu * persp);
        const wx = cam2dX + dx;
        const wz = cam2dZ + dz;
        return { x: wx, y: terrainHeight(wx, wz), z: wz };
      }

      if (!camera || !_raycaster) return null;
      _ndc.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      _raycaster.setFromCamera(_ndc, camera);
      const rDir = _raycaster.ray.direction;
      _groundPlane.constant = -heroPos.y;
      const hitPlane = rDir.y < -0.02 && _raycaster.ray.intersectPlane(_groundPlane, _rayHit);
      const tooFar = hitPlane && Math.hypot(_rayHit.x - heroPos.x, _rayHit.z - heroPos.z) > 120;

      if (!hitPlane || tooFar) {
        // 点击远山天际线或地平线上方时，沿射线水平分量投射至世界边界，确保寻路与挥斩永不返回 null/NaN
        let hx = rDir.x;
        let hz = rDir.z;
        let hLen = Math.hypot(hx, hz);
        if (hLen < 1e-4) {
          hx = Math.cos(heroFacing);
          hz = Math.sin(heroFacing);
          hLen = 1;
        }
        const nx = hx / hLen;
        const nz = hz / hLen;
        let tx = heroPos.x + nx * (WORLD_RADIUS - 1.5);
        let tz = heroPos.z + nz * (WORLD_RADIUS - 1.5);
        const origD = Math.hypot(tx, tz);
        if (origD > WORLD_RADIUS - 1.5) {
          const s = (WORLD_RADIUS - 1.5) / origD;
          tx *= s;
          tz *= s;
        }
        _rayHit.set(tx, terrainHeight(tx, tz), tz);
        return _rayHit;
      }

      // 二次高程细化，令点击落点与坡地高度吻合
      const h1 = terrainHeight(_rayHit.x, _rayHit.z);
      _groundPlane.constant = -h1;
      if (!_raycaster.ray.intersectPlane(_groundPlane, _rayHit)) {
        _rayHit.y = h1;
      }
      return _rayHit;
    }

    /* ----------------------------------------------------------------------
       9. 公共交互与战斗接口
       ---------------------------------------------------------------------- */
    function setMoveInput(vx, vz) {
      const nx = Number(vx) || 0;
      const nz = Number(vz) || 0;
      const len = Math.hypot(nx, nz);
      if (len > 1.0) {
        inputVx = nx / len;
        inputVz = nz / len;
      } else {
        inputVx = nx;
        inputVz = nz;
      }
      if (len > 0.05) {
        moveTarget = null;
        if (rallyState.active) cancelRally();
        manualFlightTimer = 1.4;
      }
    }

    function moveToScreenPoint(clientX, clientY) {
      const hit = raycastScreenToGround(clientX, clientY);
      if (!hit) return null;
      let tx = hit.x;
      let tz = hit.z;
      const d = Math.hypot(tx, tz);
      if (d > WORLD_RADIUS - 1.5) {
        const s = (WORLD_RADIUS - 1.5) / d;
        tx *= s;
        tz *= s;
      }
      if (rallyState.active) cancelRally();
      moveTarget = { x: tx, z: tz };
      manualFlightTimer = 1.4;
      spawnDestinationMarker(tx, tz);
      return { x: tx, z: tz };
    }

    function aimAngleFromScreen(clientX, clientY) {
      const hit = raycastScreenToGround(clientX, clientY);
      if (!hit) return heroFacing;
      const dx = hit.x - heroPos.x;
      const dz = hit.z - heroPos.z;
      if (dx * dx + dz * dz < 0.001) return heroFacing;
      return Math.atan2(dz, dx);
    }

    function dash() {
      if (!ready || dashCooldown > 0 || heroDeadTimer > 0) return false;
      dashTimer = 0.18;
      dashCooldown = 0.55;
      dashTrailAcc = 0;
      manualFlightTimer = 1.4;

      const inLen = Math.hypot(inputVx, inputVz);
      if (inLen > 0.05) {
        dashDirX = inputVx / inLen;
        dashDirZ = inputVz / inLen;
      } else {
        dashDirX = Math.cos(heroFacing);
        dashDirZ = Math.sin(heroFacing);
      }
      heroFacing = Math.atan2(dashDirZ, dashDirX);
      heroYaw = Math.atan2(dashDirX, dashDirZ);
      moveTarget = null;

      const col = cfgPalette.vfx || '#3ea88e';
      spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 3.1, col, 3.0);
      spawnParticles(heroPos.x, heroPos.y + 0.9, heroPos.z, 12, '#1d2224', col, 1.25);
      if (mode2D) {
        dashGhosts2d.push({
          x: heroPos.x,
          y: heroPos.y,
          z: heroPos.z,
          facing: heroFacing,
          isIncarnate: cfgIsIncarnate,
          color: col,
          life: 1.0,
        });
      }
      shakeAmt = Math.max(shakeAmt, 0.14);
      return true;
    }

    function setAutoRoam(enabled) {
      autoRoam = Boolean(enabled);
      if (autoRoam) moveTarget = null;
    }

    function zoomBy(delta) {
      const d = Number(delta) || 0;
      const step = Math.abs(d) > 10 ? Math.sign(d) * 2.2 : d;
      camDist = Math.max(26, Math.min(82, camDist + step));
    }

    function cleaveDirection(angleRad, dmg, crit, color1, color2, vfxOpts) {
      const specialSlain = { treasure: 0, shield: 0, split: 0 };
      const hitSpecials = [];
      if (!ready || heroDeadTimer > 0 || isPeacefulTownMode()) {
        return {
          slain: 0, hitCount: 0, specialSlain, shieldBroken: false,
          hits: 0, kills: 0, specials: specialSlain, hitSpecials, cleaveCount: 0,
          inSafeZone: isPeacefulTownMode(),
          comboForm: activeComboForm,
          isFinisher: false,
        };
      }

      let c1Arg = color1;
      let c2Arg = color2;
      let extraVfx = vfxOpts;
      if (color1 && typeof color1 === 'object') {
        extraVfx = color1;
        c1Arg = color1.color1 || null;
        c2Arg = color1.color2 || null;
      }
      const activeStyle = extractSchoolOverride(extraVfx);

      let aim = Number.isFinite(angleRad) ? angleRad : heroFacing;
      if (!Number.isFinite(angleRad) && mobs.length) {
        let bestD2 = 196;
        for (let i = 0; i < mobs.length; i++) {
          const dx = mobs[i].x - heroPos.x;
          const dz = mobs[i].z - heroPos.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < bestD2) {
            bestD2 = d2;
            aim = Math.atan2(dz, dx);
          }
        }
      }

      heroFacing = aim;
      heroYaw = Math.atan2(Math.cos(aim), Math.sin(aim));

      activeComboForm = comboIdx;
      comboIdx = (comboIdx + 1) % 3;
      const isFinisher = activeComboForm === 2;
      const isSpin360 = isFinisher;

      slashSwing = 1.0;
      slashTimer = slashDuration;
      arrayPulse = Math.max(arrayPulse, crit ? 1.0 : (isFinisher ? 0.92 : 0.55));
      if (isFinisher) {
        shakeAmt = Math.max(shakeAmt, crit ? 0.32 : 0.26);
        hitstopSec = Math.max(hitstopSec, 0.042);
      } else if (crit) {
        shakeAmt = Math.max(shakeAmt, 0.28);
        hitstopSec = Math.max(hitstopSec, 0.032);
      } else {
        shakeAmt = Math.max(shakeAmt, 0.10);
      }

      const aimX = Math.cos(aim);
      const aimZ = Math.sin(aim);

      // 紧凑单剑交锋范围：主目标 + 紧邻 1~2 只贴身妖物（破军重剑略微加宽横扫扇区）
      const reach = (activeStyle === 'heavy_crimson' ? 6.8 : 6.0) + (cfgIsIncarnate ? 0.8 : 0) + (crit ? 0.5 : 0);
      const reach2 = reach * reach;
      const halfCone = isSpin360 ? Math.PI : (activeStyle === 'heavy_crimson' ? Math.PI * 0.44 : Math.PI * 0.34);
      const cosHalf = Math.cos(halfCone);

      const rawCandidates = [];
      for (let i = 0; i < mobs.length; i++) {
        const m = mobs[i];
        const dx = m.x - heroPos.x;
        const dz = m.z - heroPos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > reach2) continue;
        if (!isSpin360 && d2 > 3.2) {
          const invD = 1 / Math.sqrt(d2);
          const dot = (dx * invD) * aimX + (dz * invD) * aimZ;
          if (dot < cosHalf) continue;
        }
        rawCandidates.push({ m, d2 });
      }
      rawCandidates.sort((a, b) => a.d2 - b.d2);
      const maxHitTargets = isSpin360 ? 3 : 2;
      const candidates = [];
      if (rawCandidates.length > 0) {
        const primary = rawCandidates[0].m;
        candidates.push(primary);
        for (let i = 1; i < rawCandidates.length && candidates.length < maxHitTargets; i++) {
          const cand = rawCandidates[i].m;
          if (isSpin360 || Math.hypot(cand.x - primary.x, cand.z - primary.z) <= 3.4 || rawCandidates[i].d2 <= 9.0) {
            candidates.push(cand);
          }
        }
      }

      // 流派普攻专属水墨 VFX（6大流派 + 凡胎淬剑全区分）
      const c1 = spawnSchoolBasicVfx(activeStyle, aim, Boolean(crit), candidates, c1Arg, c2Arg, isSpin360);

      let slain = 0;
      const flags = { shieldBroken: false };
      const baseDmgVal = Math.max(1, Number(dmg) || 20);
      const damageVal = isFinisher ? Math.max(1, Math.round(baseDmgVal * 1.25)) : baseDmgVal;
      const kbFinisherMult = isFinisher ? 1.28 : 1.0;
      for (let i = 0; i < candidates.length; i++) {
        const m = candidates[i];
        const dx = m.x - heroPos.x;
        const dz = m.z - heroPos.z;
        const dist = Math.hypot(dx, dz) || 1;
        const kb = (m.isBoss ? (crit ? 2.2 : 1.2) : (crit ? 9.5 : 6.4)) * kbFinisherMult;
        m.vx += (dx / dist) * kb;
        m.vz += (dz / dist) * kb;
        if (m.specialKind) hitSpecials.push(m.specialKind);
        if (applyDamageToMob(m, damageVal, c1, specialSlain, flags, false)) {
          slain++;
        }
      }

      return {
        slain,
        hitCount: candidates.length,
        specialSlain,
        shieldBroken: flags.shieldBroken,
        hits: candidates.length,
        kills: slain,
        specials: specialSlain,
        hitSpecials,
        cleaveCount: candidates.length,
        comboForm: activeComboForm,
        isFinisher,
      };
    }

    function slash(opts = {}) {
      if (isPeacefulTownMode()) {
        const specialSlain = { treasure: 0, shield: 0, split: 0 };
        return {
          slain: 0, hitCount: 0, specialSlain, shieldBroken: false,
          hits: 0, kills: 0, specials: specialSlain, hitSpecials: [], cleaveCount: 0,
          inSafeZone: true,
          comboForm: activeComboForm,
          isFinisher: false,
        };
      }
      if (typeof opts === 'number') {
        return cleaveDirection(heroFacing, opts, false);
      }
      const o = opts || {};
      const angle = Number.isFinite(o.angle) ? o.angle : undefined;
      const dmg = o.dmg !== undefined ? o.dmg : (o.damage !== undefined ? o.damage : 24);
      return cleaveDirection(angle, dmg, Boolean(o.crit), o.color1, o.color2, o);
    }

    /* 直接御剑指向齐射：向光标方向激射 2~3 柄穿透水墨飞剑（同步融合当前剑道流派 VFX！） */
    function castFlyingSwordAt(clientX, clientY, optsOrDmg, critArg, color1Arg, color2Arg, vfxOptsArg) {
      const specialSlain = { treasure: 0, shield: 0, split: 0 };
      const hitSpecials = [];
      if (!ready || heroDeadTimer > 0 || isPeacefulTownMode()) {
        return {
          slain: 0, hitCount: 0, specialSlain, shieldBroken: false,
          hits: 0, kills: 0, specials: specialSlain, hitSpecials, cleaveCount: 0,
          inSafeZone: isPeacefulTownMode(),
          comboForm: activeComboForm,
          isFinisher: false,
        };
      }

      let dmg = 24;
      let crit = false;
      let color1 = null;
      let color2 = null;
      let extraVfx = vfxOptsArg || null;
      if (optsOrDmg && typeof optsOrDmg === 'object') {
        dmg = optsOrDmg.dmg !== undefined ? optsOrDmg.dmg : (optsOrDmg.damage !== undefined ? optsOrDmg.damage : 24);
        crit = Boolean(optsOrDmg.crit);
        color1 = optsOrDmg.color1 || null;
        color2 = optsOrDmg.color2 || null;
        extraVfx = optsOrDmg;
      } else {
        if (optsOrDmg !== undefined) dmg = Number(optsOrDmg) || 24;
        crit = Boolean(critArg);
        if (color1Arg && typeof color1Arg === 'object') {
          extraVfx = color1Arg;
          color1 = color1Arg.color1 || null;
          color2 = color1Arg.color2 || null;
        } else {
          color1 = color1Arg || null;
          color2 = color2Arg || null;
        }
      }
      const activeStyle = extractSchoolOverride(extraVfx);
      const pal = getSchoolPalette(activeStyle);

      const aim = aimAngleFromScreen(clientX, clientY);
      heroFacing = aim;
      heroYaw = Math.atan2(Math.cos(aim), Math.sin(aim));
      manualFlightTimer = Math.max(manualFlightTimer, 1.4);

      activeComboForm = comboIdx;
      comboIdx = (comboIdx + 1) % 3;
      const isFinisher = activeComboForm === 2;
      const isSpin360 = isFinisher;

      slashSwing = 1.0;
      slashTimer = slashDuration;
      arrayPulse = Math.max(arrayPulse, crit ? 1.05 : (isFinisher ? 0.95 : 0.62));
      if (isFinisher) {
        shakeAmt = Math.max(shakeAmt, crit ? 0.32 : 0.26);
        hitstopSec = Math.max(hitstopSec, 0.042);
      } else {
        shakeAmt = Math.max(shakeAmt, crit ? 0.30 : 0.12);
        if (crit) hitstopSec = Math.max(hitstopSec, 0.032);
      }

      const aimX = Math.cos(aim);
      const aimZ = Math.sin(aim);

      // 凝练御剑贯穿通道：聚焦主目标与沿线紧邻 1~2 只妖物，逐一拆招更具博弈感
      const maxRange = 11.5;
      const cosWide = Math.cos(0.36); // ~41° 前向聚焦扇区
      const rawCandidates = [];
      for (let i = 0; i < mobs.length; i++) {
        const m = mobs[i];
        const dx = m.x - heroPos.x;
        const dz = m.z - heroPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > maxRange) continue;
        if (dist <= 3.2 || isSpin360) {
          rawCandidates.push({ m, dist });
          continue;
        }
        const along = dx * aimX + dz * aimZ;
        if (along < -0.3) continue;
        const perp = Math.abs(-dx * aimZ + dz * aimX);
        const dot = along / Math.max(0.001, dist);
        if (perp <= 2.2 || (dist <= 10.2 && dot >= cosWide)) {
          rawCandidates.push({ m, dist });
        }
      }
      rawCandidates.sort((a, b) => a.dist - b.dist);
      const maxTargets = (isSpin360 || crit) ? 3 : 2;
      const candidates = [];
      for (let i = 0; i < rawCandidates.length && candidates.length < maxTargets; i++) {
        candidates.push(rawCandidates[i].m);
      }

      const c1 = spawnSchoolBasicVfx(activeStyle, aim, crit, candidates, color1, color2, isSpin360);
      const c2 = activeStyle !== 'ink_steel' ? pal.accent : (color2 || pal.accent);
      const swordCount = (crit || cfgIsIncarnate || isSpin360) ? 3 : 2;
      const fanAngles = swordCount === 3 ? [-0.15, 0, 0.15] : [-0.09, 0.09];
      for (let k = 0; k < fanAngles.length; k++) {
        const a = aim + fanAngles[k];
        const distShot = 13.5;
        const ex = heroPos.x + Math.cos(a) * distShot;
        const ez = heroPos.z + Math.sin(a) * distShot;
        const sx = heroPos.x - Math.sin(a) * ((k - (fanAngles.length - 1) * 0.5) * 0.55);
        const sz = heroPos.z + Math.cos(a) * ((k - (fanAngles.length - 1) * 0.5) * 0.55);
        spawnFleetingSwordStrike(sx, heroPos.y, sz, ex, terrainHeight(ex, ez), ez, k === 1 ? c2 : c1, cfgSwordShape);
      }

      let slain = 0;
      const flags = { shieldBroken: false };
      const baseDmgVal = Math.max(1, Number(dmg) || 24);
      const damageVal = isFinisher ? Math.max(1, Math.round(baseDmgVal * 1.25)) : baseDmgVal;
      const kbFinisherMult = isFinisher ? 1.28 : 1.0;
      for (let i = 0; i < candidates.length; i++) {
        const m = candidates[i];
        const dx = m.x - heroPos.x;
        const dz = m.z - heroPos.z;
        const dist = Math.hypot(dx, dz) || 1;
        const kb = (crit ? 10.2 : 6.8) * kbFinisherMult;
        m.vx += (dx / dist) * kb;
        m.vz += (dz / dist) * kb;
        if (m.specialKind) hitSpecials.push(m.specialKind);
        if (applyDamageToMob(m, damageVal, c1, specialSlain, flags, false)) {
          slain++;
        }
      }

      return {
        slain,
        hitCount: candidates.length,
        specialSlain,
        shieldBroken: flags.shieldBroken,
        hits: candidates.length,
        kills: slain,
        specials: specialSlain,
        hitSpecials,
        cleaveCount: candidates.length,
        comboForm: activeComboForm,
        isFinisher,
      };
    }

    function cleaveAtScreenPoint(clientX, clientY, dmg, crit, color1, color2, vfxOpts) {
      if (isPeacefulTownMode()) {
        const specialSlain = { treasure: 0, shield: 0, split: 0 };
        return {
          slain: 0, hitCount: 0, specialSlain, shieldBroken: false,
          hits: 0, kills: 0, specials: specialSlain, hitSpecials: [], cleaveCount: 0,
          inSafeZone: true,
          comboForm: activeComboForm,
          isFinisher: false,
        };
      }
      return castFlyingSwordAt(clientX, clientY, dmg, crit, color1, color2, vfxOpts);
    }

    function cleaveHorde(dmg, crit, isIncarnate, color1, color2, swipeAngle, vfxOpts) {
      if (isPeacefulTownMode()) {
        const specialSlain = { treasure: 0, shield: 0, split: 0 };
        return {
          slain: 0, hitCount: 0, specialSlain, shieldBroken: false,
          hits: 0, kills: 0, specials: specialSlain, hitSpecials: [], cleaveCount: 0,
          inSafeZone: true,
          comboForm: activeComboForm,
          isFinisher: false,
        };
      }
      if (Number.isFinite(swipeAngle)) {
        return cleaveDirection(swipeAngle, dmg, Boolean(crit), color1, color2, vfxOpts);
      }
      return autoSlashNearest(dmg, Boolean(crit), vfxOpts);
    }

    function clearHordeWithWanJian(color1, vfxOpts) {
      if (isPeacefulTownMode()) return 0;
      const res = castUlt(color1, vfxOpts);
      return res ? (res.slain || 0) : 0;
    }

    function autoSlashNearest(dmg, crit, vfxOpts) {
      if (isPeacefulTownMode() || isHeroManuallyWalking() || autoSlashCd > 0) {
        const specialSlain = { treasure: 0, shield: 0, split: 0 };
        return {
          slain: 0, hitCount: 0, specialSlain, shieldBroken: false,
          hits: 0, kills: 0, specials: specialSlain, hitSpecials: [], cleaveCount: 0,
          inSafeZone: isPeacefulTownMode(),
          walkingSuppressed: isHeroManuallyWalking(),
          onCooldown: autoSlashCd > 0,
          comboForm: activeComboForm,
          isFinisher: false,
        };
      }
      autoSlashCd = 0.92;
      let aim = heroFacing;
      let bestD2 = 169; // 13 单位内自动锁定最近妖物（优先主动选定目标）
      const manualLock = validateManualLockedMob();
      if (manualLock) {
        const mdx = manualLock.x - heroPos.x;
        const mdz = manualLock.z - heroPos.z;
        if (mdx * mdx + mdz * mdz <= 169) {
          aim = Math.atan2(mdz, mdx);
          bestD2 = 0;
        }
      }
      for (let i = 0; i < mobs.length; i++) {
        const dx = mobs[i].x - heroPos.x;
        const dz = mobs[i].z - heroPos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          aim = Math.atan2(dz, dx);
        }
      }
      return cleaveDirection(aim, dmg, crit, null, null, vfxOpts);
    }

    /* ----------------------------------------------------------------------
       9B. 点击选怪锁敌、悬停侦测、自动御剑近身与定向五行飞剑法术施放
       ---------------------------------------------------------------------- */
    const ELEMENT_SPELL_COLORS = {
      metal: { c1: '#d8a83c', c2: '#fff0b8' },
      wood:  { c1: '#2f8a68', c2: '#9ef0cc' },
      water: { c1: '#3688b8', c2: '#a8e2ff' },
      fire:  { c1: '#d44828', c2: '#ffb870' },
      earth: { c1: '#a87d3c', c2: '#ebd494' },
    };

    function findMobAtScreen(clientX, clientY) {
      if (!ready || !canvas || !mobs.length || isPeacefulTownMode()) return null;
      if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;

      const lx = clientX - rect.left;
      const ly = clientY - rect.top;
      const groundHit = raycastScreenToGround(clientX, clientY);
      const gx = groundHit ? groundHit.x : NaN;
      const gz = groundHit ? groundHit.z : NaN;
      const ppu = mode2D ? getPxPerUnit2D() : 0;

      let bestMob = null;
      let bestScore = Infinity;

      for (let i = 0; i < mobs.length; i++) {
        const m = mobs[i];
        if (!m || m.hp <= 0) continue;
        const heroDist = Math.hypot(m.x - heroPos.x, m.z - heroPos.z);
        if (heroDist > MANUAL_LOCK_MAX_DIST) continue;

        const centerY = m.y + (m.isBoss ? 1.8 : 1.0);
        const pxRad = m.isBoss ? 72 : (m.elite ? 52 : 44);
        const gRad = m.isBoss ? 4.8 : (m.elite ? 3.2 : 2.6);

        let pxDist = Infinity;
        if (mode2D) {
          const p = w2s2D(m.x, m.z, centerY, ppu);
          pxDist = Math.hypot(p.x - lx, p.y - ly);
        } else if (camera && _v3) {
          _v3.set(m.x, centerY, m.z);
          _v3.project(camera);
          if (_v3.z >= -1 && _v3.z <= 1) {
            const sx = (_v3.x * 0.5 + 0.5) * rect.width;
            const sy = (-_v3.y * 0.5 + 0.5) * rect.height;
            pxDist = Math.hypot(sx - lx, sy - ly);
          }
        }

        const gDist = Number.isFinite(gx) ? Math.hypot(m.x - gx, m.z - gz) : Infinity;
        if (pxDist > pxRad && gDist > gRad) continue;

        const normPx = pxDist / pxRad;
        const normG = (gDist / gRad) + 0.08;
        const score = Math.min(normPx, normG) + heroDist * 0.0005;
        if (score < bestScore) {
          bestScore = score;
          bestMob = m;
        }
      }
      return bestMob;
    }

    function pickMobAtScreen(clientX, clientY) {
      const m = findMobAtScreen(clientX, clientY);
      return m ? serializeTargetMob(m) : null;
    }

    function isHoveringMobAtScreen(clientX, clientY) {
      hoveredMob = findMobAtScreen(clientX, clientY);
      return Boolean(hoveredMob);
    }

    function lockManualTargetMob(mob) {
      if (!mob || mob.hp <= 0 || isPeacefulTownMode()) return null;
      manualLockedMob = mob;
      lockedTargetMob = mob;
      lockedTargetTimer = 999;
      spawn3DRing(mob.x, mob.y + 0.1, mob.z, mob.isBoss ? 3.2 : 2.0, '#c83b2b', 3.4);
      const dx = mob.x - heroPos.x;
      const dz = mob.z - heroPos.z;
      if (dx * dx + dz * dz > 0.0004) {
        heroFacing = Math.atan2(dz, dx);
        heroYaw = Math.atan2(Math.cos(heroFacing), Math.sin(heroFacing));
      }
      return serializeTargetMob(mob, true);
    }

    function selectTargetMobAtScreen(clientX, clientY) {
      const mob = findMobAtScreen(clientX, clientY);
      if (!mob) return null;
      return lockManualTargetMob(mob);
    }

    function cycleNearestTarget() {
      if (!ready || heroDeadTimer > 0 || isPeacefulTownMode() || !mobs.length) return null;
      const curLock = validateManualLockedMob();
      const within26 = [];
      const within36 = [];
      for (let i = 0; i < mobs.length; i++) {
        const m = mobs[i];
        if (!m || m.hp <= 0) continue;
        const d = Math.hypot(m.x - heroPos.x, m.z - heroPos.z);
        if (d <= 36.0) {
          const entry = { m, d };
          within36.push(entry);
          if (d <= 26.0) within26.push(entry);
        }
      }
      if (!within36.length) return null;
      within26.sort((a, b) => a.d - b.d);
      within36.sort((a, b) => a.d - b.d);

      let chosen = null;
      if (within26.length >= 2) {
        const idx = curLock ? within26.findIndex((e) => e.m === curLock) : -1;
        chosen = idx >= 0 ? within26[(idx + 1) % within26.length].m : within26[0].m;
      } else if (within26.length === 1) {
        if (curLock && curLock === within26[0].m && within36.length >= 2) {
          chosen = within36[1].m;
        } else {
          chosen = within26[0].m;
        }
      } else {
        const idx = curLock ? within36.findIndex((e) => e.m === curLock) : -1;
        chosen = (idx >= 0 && within36.length > 1) ? within36[(idx + 1) % within36.length].m : within36[0].m;
      }
      return chosen ? lockManualTargetMob(chosen) : null;
    }

    function clearLockedTarget() {
      manualLockedMob = null;
      lockedTargetMob = null;
      lockedTargetTimer = 0;
    }

    function getLockedTargetInfo() {
      const m = validateManualLockedMob();
      return m ? serializeTargetMob(m, true) : null;
    }

    function moveTowardsLockedTarget(stopDist = 9.5) {
      const m = validateManualLockedMob();
      if (!m || heroDeadTimer > 0 || isPeacefulTownMode()) {
        return { moving: false, dist: Infinity, inRange: false };
      }
      const sDist = Math.max(2.0, Number(stopDist) || 9.5);
      const dx = m.x - heroPos.x;
      const dz = m.z - heroPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= sDist) {
        return { moving: false, dist: Number(dist.toFixed(1)), inRange: true };
      }
      const invD = 1 / Math.max(0.001, dist);
      const approachOffset = sDist * 0.85;
      let tx = m.x - dx * invD * approachOffset;
      let tz = m.z - dz * invD * approachOffset;
      const worldD = Math.hypot(tx, tz);
      if (worldD > WORLD_RADIUS - 1.5) {
        const sc = (WORLD_RADIUS - 1.5) / worldD;
        tx *= sc;
        tz *= sc;
      }
      if (rallyState.active) cancelRally();
      moveTarget = { x: tx, z: tz };
      manualFlightTimer = Math.max(manualFlightTimer, 1.4);
      return { moving: true, dist: Number(dist.toFixed(1)), inRange: false };
    }

    function castElementalSpellAtLocked(opts = {}) {
      const o = (opts && typeof opts === 'object') ? opts : {};
      if (!ready || heroDeadTimer > 0 || isPeacefulTownMode()) {
        return {
          hit: false,
          killed: false,
          inSafeZone: isPeacefulTownMode(),
          uid: null,
          name: '',
          hp: 0,
          maxHp: 0,
          screenX: null,
          screenY: null,
          dist: Infinity,
        };
      }

      let target = validateManualLockedMob();
      if (!target) {
        let bestD = 16.0;
        for (let i = 0; i < mobs.length; i++) {
          const m = mobs[i];
          if (!m || m.hp <= 0) continue;
          const d = Math.hypot(m.x - heroPos.x, m.z - heroPos.z);
          if (d < bestD) {
            bestD = d;
            target = m;
          }
        }
      }
      if (!target) {
        return {
          hit: false,
          killed: false,
          uid: null,
          name: '',
          hp: 0,
          maxHp: 0,
          screenX: null,
          screenY: null,
          dist: Infinity,
        };
      }

      const dx = target.x - heroPos.x;
      const dz = target.z - heroPos.z;
      const dist = Math.hypot(dx, dz);
      const aim = (dx * dx + dz * dz > 0.0004) ? Math.atan2(dz, dx) : heroFacing;

      heroFacing = aim;
      heroYaw = Math.atan2(Math.cos(aim), Math.sin(aim));
      manualFlightTimer = Math.max(manualFlightTimer, 1.4);

      const isBasic = Boolean(o.isBasic);
      const crit = Boolean(o.crit);
      const elKey = String(o.element || '').trim().toLowerCase();
      const elPal = ELEMENT_SPELL_COLORS[elKey] || { c1: cfgPalette.vfx || '#3ea88e', c2: '#f5d784' };
      const c1 = o.color1 || elPal.c1;
      const c2 = o.color2 || elPal.c2;

      slashSwing = 1.0;
      slashTimer = Math.max(slashTimer, isBasic ? slashDuration * 0.85 : slashDuration);
      if (!isBasic) castTimer = Math.max(castTimer, castDuration * 0.65);
      arrayPulse = Math.max(arrayPulse, crit ? 1.0 : (isBasic ? 0.62 : 0.92));

      // 从主角剑锋位置向目标中心激射飞剑掠影 + 五行灵气剑弧（3D/2D 自动适配）
      const cosA = Math.cos(aim);
      const sinA = Math.sin(aim);
      const sx = heroPos.x + cosA * 0.65 - sinA * 0.32;
      const sy = heroPos.y + 1.15;
      const sz = heroPos.z + sinA * 0.65 + cosA * 0.32;
      const tx = target.x;
      const ty = target.y + 0.9;
      const tz = target.z;

      spawnFleetingSwordStrike(sx, heroPos.y, sz, tx, target.y, tz, c1, cfgSwordShape);
      if (!isBasic || crit) {
        const flankX = heroPos.x + cosA * 0.55 + sinA * 0.42;
        const flankZ = heroPos.z + sinA * 0.55 - cosA * 0.42;
        spawnFleetingSwordStrike(flankX, heroPos.y + 0.15, flankZ, tx, target.y + 0.1, tz, c2, cfgSwordShape);
      }
      spawnSchoolBolt(sx, sy, sz, tx, ty, tz, c2, c1, isBasic ? 0.95 : 1.35, isBasic ? 0.24 : 0.34, isBasic ? 0.32 : 0.62);
      spawn3DSlash(
        heroPos.x + cosA * 1.1,
        heroPos.y + 1.05,
        heroPos.z + sinA * 1.1,
        aim,
        c1,
        c2,
        isBasic ? 0.88 : 1.18,
        (Math.random() - 0.5) * 0.28,
        false
      );
      spawnDirectionalInkSparks(tx, ty, tz, aim, 0.85, isBasic ? (crit ? 7 : 4) : (crit ? 10 : 7), c1, c2, crit ? 1.35 : 1.12, 0.95);
      spawn3DRing(target.x, target.y + 0.14, target.z, target.isBoss ? 2.8 : (isBasic ? 1.8 : 2.5), c1, 3.6);

      if (o.reaction) {
        const reactColor = (typeof o.reaction === 'object' && o.reaction.color) ? o.reaction.color : c2;
        spawn3DRing(target.x, target.y + 0.22, target.z, target.isBoss ? 4.4 : 3.2, reactColor, 2.3);
        spawn3DRing(target.x, target.y + 0.16, target.z, target.isBoss ? 3.2 : 2.3, c1, 2.9);
        spawnParticles(target.x, target.y + 1.0, target.z, 12, reactColor, c1, 1.35, true);
        shakeAmt = Math.max(shakeAmt, 0.28);
        hitstopSec = Math.max(hitstopSec, 0.036);
      }

      // 伤害前投影目标头顶屏幕坐标，保证击杀瞬间也能在准确头顶位置弹出飘字与五行反应提示
      const proj = projectWorldToScreen(target.x, target.y + 1.4, target.z);
      const screenX = proj ? Math.round(proj.x) : null;
      const screenY = proj ? Math.round(proj.y) : null;
      const targetUid = ensureMobUid(target);
      const targetName = getMobDisplayName(target);
      const targetMaxHp = Math.max(1, Math.round(target.maxHp));

      const invD = 1 / Math.max(0.5, dist);
      const kb = target.isBoss ? (crit ? 1.6 : 0.8) : (crit ? 6.2 : 3.6);
      target.vx += dx * invD * kb;
      target.vz += dz * invD * kb;
      shakeAmt = Math.max(shakeAmt, crit ? 0.24 : (isBasic ? 0.09 : 0.16));
      hitstopSec = Math.max(hitstopSec, crit ? 0.032 : (isBasic ? 0.018 : 0.026));

      const specialSlain = { treasure: 0, shield: 0, split: 0 };
      const flags = { shieldBroken: false };
      const dmgVal = Math.max(1, Number(o.dmg !== undefined ? o.dmg : o.damage) || 24);
      const killed = applyDamageToMob(target, dmgVal, c1, specialSlain, flags, false, !isBasic);

      return {
        hit: true,
        killed: Boolean(killed),
        uid: targetUid,
        name: targetName,
        hp: killed ? 0 : Math.max(0, Math.round(target.hp)),
        maxHp: targetMaxHp,
        screenX,
        screenY,
        dist: Number(dist.toFixed(1)),
        shieldBroken: Boolean(flags.shieldBroken),
        specialSlain,
      };
    }

    function spawnSpiritBurst(color) {
      if (!ready) return;
      const col = color || cfgPalette.vfx || '#3ea88e';
      spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 4.2, col, 2.2);
      spawnParticles(heroPos.x, heroPos.y + 1.1, heroPos.z, 14, col, '#f5d784', 1.15, true);
    }

    function triggerEmbryoAssist(dmg, color) {
      const specialSlain = { treasure: 0, shield: 0, split: 0 };
      if (!ready || !mobs.length || isPeacefulTownMode() || isHeroManuallyWalking()) return { slain: 0, specialSlain };
      let target = null;
      let bestD2 = 100;
      for (let i = 0; i < mobs.length; i++) {
        const dx = mobs[i].x - heroPos.x;
        const dz = mobs[i].z - heroPos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) { bestD2 = d2; target = mobs[i]; }
      }
      if (!target) return { slain: 0, specialSlain };
      const col = color || '#9b7b44';
      spawn3DRing(target.x, target.y, target.z, 2.1, col, 3.0);
      const aim = Math.atan2(target.z - heroPos.z, target.x - heroPos.x);
      spawn3DSlash(target.x, target.y, target.z, aim, col, '#262018', 0.85, 0.25, false);
      const slain = applyDamageToMob(target, Math.max(6, Number(dmg) || 12), col, specialSlain, null, false) ? 1 : 0;
      return { slain, specialSlain };
    }

    function triggerDragonPierce(dmg, color) {
      const specialSlain = { treasure: 0, shield: 0, split: 0 };
      if (!ready || !mobs.length || isPeacefulTownMode() || isHeroManuallyWalking()) return { slain: 0, specialSlain };
      let nearest = null;
      let bestD2 = 196;
      for (let i = 0; i < mobs.length; i++) {
        const dx = mobs[i].x - heroPos.x;
        const dz = mobs[i].z - heroPos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) { bestD2 = d2; nearest = mobs[i]; }
      }
      if (!nearest) return { slain: 0, specialSlain };
      const col = color || cfgPalette.vfx || '#2b6b5c';
      const aim = Math.atan2(nearest.z - heroPos.z, nearest.x - heroPos.x);
      spawn3DSlash(heroPos.x, heroPos.y + 0.1, heroPos.z, aim, col, '#f2c258', 1.45, 0.08, false);
      const victims = [];
      for (let i = 0; i < mobs.length && victims.length < 3; i++) {
        const m = mobs[i];
        if (Math.hypot(m.x - heroPos.x, m.z - heroPos.z) <= 13.5) victims.push(m);
      }
      let slain = 0;
      for (let i = 0; i < victims.length; i++) {
        spawn3DRing(victims[i].x, victims[i].y, victims[i].z, 2.2, col, 2.8);
        if (applyDamageToMob(victims[i], Math.max(10, Number(dmg) || 20), col, specialSlain, null, false)) slain++;
      }
      return { slain, specialSlain };
    }

    function tickSwordWheel(dmg, color) {
      const specialSlain = { treasure: 0, shield: 0, split: 0 };
      if (!ready || isPeacefulTownMode() || isHeroManuallyWalking()) return { slain: 0, specialSlain };
      const col = color || cfgPalette.vfx || '#2b6b5c';
      spawn3DRing(heroPos.x, heroPos.y + 0.15, heroPos.z, 5.2, col, 3.2);
      const hitList = [];
      for (let i = 0; i < mobs.length; i++) {
        if (Math.hypot(mobs[i].x - heroPos.x, mobs[i].z - heroPos.z) <= 5.6) hitList.push(mobs[i]);
      }
      let slain = 0;
      for (let i = 0; i < hitList.length; i++) {
        if (applyDamageToMob(hitList[i], Math.max(8, Number(dmg) || 14), col, specialSlain, null, false)) slain++;
      }
      return { slain, specialSlain };
    }

    function triggerPartyCoop(dmg) {
      const specialSlain = { treasure: 0, shield: 0, split: 0 };
      if (!ready || coopPeers.length === 0 || !Array.isArray(cfgPartyAllies) || !cfgPartyAllies.length || !mobs.length || isPeacefulTownMode() || isHeroManuallyWalking()) {
        return { slain: 0, label: '', specialSlain };
      }
      let target = null;
      let bestD2 = 169;
      for (let i = 0; i < mobs.length; i++) {
        const dx = mobs[i].x - heroPos.x;
        const dz = mobs[i].z - heroPos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) { bestD2 = d2; target = mobs[i]; }
      }
      if (!target) return { slain: 0, label: '', specialSlain };
      const allyIdx = Math.floor(Math.random() * cfgPartyAllies.length);
      const allyMeta = cfgPartyAllies[allyIdx] || {};
      const col = allyMeta.color || cfgPalette.vfx || '#2b6b5c';
      const shape = allyMeta.sword_shape || allyMeta.spec_id || 'classic';
      const sideAng = heroFacing + (allyIdx % 2 === 0 ? -1.15 : 1.15);
      const startX = heroPos.x + Math.cos(sideAng) * 2.4;
      const startZ = heroPos.z + Math.sin(sideAng) * 2.4;
      spawnFleetingSwordStrike(startX, heroPos.y, startZ, target.x, target.y, target.z, col, shape);
      spawn3DRing(target.x, target.y, target.z, 2.4, col, 2.8);
      const slain = applyDamageToMob(target, Math.max(10, Number(dmg) || 18), col, specialSlain, null, false) ? 1 : 0;
      const name = allyMeta.name || allyMeta.title || '剑友';
      return { slain, label: `${name}协斩`, specialSlain };
    }

    function castUlt(color1, vfxOpts) {
      const specialSlain = { treasure: 0, shield: 0, split: 0 };
      if (!ready || isPeacefulTownMode()) return { slain: 0, specialSlain, inSafeZone: isPeacefulTownMode() };
      castTimer = castDuration;
      let colArg = color1;
      let extraVfx = vfxOpts;
      if (color1 && typeof color1 === 'object') {
        extraVfx = color1;
        colArg = color1.color1 || color1.schoolColor || null;
      }
      const activeStyle = extractSchoolOverride(extraVfx);

      const inRange = [];
      for (let i = 0; i < mobs.length; i++) {
        const m = mobs[i];
        if (Math.hypot(m.x - heroPos.x, m.z - heroPos.z) <= 15.0) {
          inRange.push(m);
        }
      }

      const col = spawnSchoolUltVfx(activeStyle, inRange, colArg);

      let slain = 0;
      for (let i = 0; i < inRange.length; i++) {
        const m = inRange[i];
        if (applyDamageToMob(m, m.maxHp * 0.62, col, specialSlain, null, true, true)) {
          slain++;
        }
      }
      return { slain, specialSlain };
    }

    function castSpiritSkill(form, color1, freezeSec = 0, vfxOpts) {
      const specialSlain = { treasure: 0, shield: 0, split: 0 };
      if (!ready || isPeacefulTownMode()) return { slain: 0, specialSlain, inSafeZone: isPeacefulTownMode() };
      castTimer = castDuration;
      let f = 'embryo';
      let colArg = color1;
      let fz = freezeSec;
      let extraVfx = vfxOpts;
      if (form && typeof form === 'object') {
        extraVfx = form;
        f = String(form.form || 'embryo');
        colArg = form.color1 || form.schoolColor || null;
        fz = Number(form.freezeSec || 0);
      } else {
        f = String(form || 'embryo');
        if (color1 && typeof color1 === 'object') {
          extraVfx = color1;
          colArg = color1.color1 || null;
        }
      }
      const activeStyle = extractSchoolOverride(extraVfx);
      let slain = 0;
      shakeAmt = Math.max(shakeAmt, 0.38);
      arrayPulse = 1.35;

      const radius = f === 'primordial' ? 20.0 : 16.0;
      const targets = [];
      for (let i = 0; i < mobs.length; i++) {
        const m = mobs[i];
        if (Math.hypot(m.x - heroPos.x, m.z - heroPos.z) <= radius) {
          targets.push(m);
        }
      }

      // 优先触发 6 大流派专属绝技 Q（若仍处于凡胎淬剑 ink_steel 则兼容原五阶剑灵绝技表现）
      if (activeStyle !== 'ink_steel' || (extraVfx && (extraVfx.vfxStyle || extraVfx.schoolId))) {
        const hitCol = spawnSchoolSkillVfx(activeStyle, targets, fz, f, colArg);
        for (let i = 0; i < targets.length; i++) {
          if (applyDamageToMob(targets[i], targets[i].maxHp * 0.62, hitCol, specialSlain, null, true, true)) slain++;
        }
        return { slain, specialSlain };
      }

      if (f === 'lotus') {
        mobSlowTimer = Math.max(mobSlowTimer, 2.6);
        setFlashColor('#7cd4b8');
        flashVal = 0.30;
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 9.2, '#2b6b5c', 1.8);
        spawn3DRing(heroPos.x, heroPos.y + 0.04, heroPos.z, 6.4, '#7cd4b8', 2.2);
        spawnParticles(heroPos.x, heroPos.y + 1.1, heroPos.z, 24, '#74cca8', '#e6f7f0', 1.35, true);
        if (mode2D) {
          spiritVfx2d.push({ kind: 'lotus', x: heroPos.x, y: heroPos.y, z: heroPos.z, color: colArg || '#2b6b5c', life: 1.0, decay: 0.62 });
        }
        for (let i = 0; i < targets.length; i++) {
          if (applyDamageToMob(targets[i], targets[i].maxHp * 0.62, '#2b6b5c', specialSlain, null, true, true)) slain++;
        }
      } else if (f === 'crimson') {
        setFlashColor('#e86c42');
        flashVal = 0.35;
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 8.8, '#c84230', 1.9);
        if (mode2D) {
          spiritVfx2d.push({ kind: 'crimson', x: heroPos.x, y: heroPos.y, z: heroPos.z, color: colArg || '#c84230', life: 1.0, decay: 0.72 });
        }
        const cnt = Math.max(14, targets.length * 2);
        for (let i = 0; i < cnt; i++) {
          const t = targets.length ? targets[i % targets.length] : null;
          const tx = t ? t.x : heroPos.x + (Math.random() - 0.5) * 14.0;
          const tz = t ? t.z : heroPos.z + (Math.random() - 0.5) * 14.0;
          spawnRainSword(tx, terrainHeight(tx, tz), tz, i % 2 === 0 ? '#d84632' : '#f0a642', i * 0.04, 0.90);
        }
        for (let i = 0; i < targets.length; i++) {
          if (applyDamageToMob(targets[i], targets[i].maxHp * 0.62, '#d84632', specialSlain, null, true, true)) slain++;
        }
      } else if (f === 'void') {
        const fSec = fz > 0 ? fz : 2.4;
        mobFreezeTimer = Math.max(mobFreezeTimer, fSec);
        setFlashColor('#9662d4');
        flashVal = 0.34;
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 10.5, '#7240a8', 1.7);
        spawn3DSlash(heroPos.x, heroPos.y, heroPos.z, heroFacing, '#7e49b8', '#e8d0ff', 2.05, 0.45, true);
        spawn3DSlash(heroPos.x, heroPos.y + 0.2, heroPos.z, heroFacing + 1.2, '#b27ee8', '#1a1426', 1.85, -0.45, true);
        if (mode2D) {
          spiritVfx2d.push({ kind: 'void', x: heroPos.x, y: heroPos.y, z: heroPos.z, color: colArg || '#7e49b8', life: 1.0, decay: 1.0 / Math.max(1.5, fSec) });
        }
        for (let i = 0; i < targets.length; i++) {
          if (applyDamageToMob(targets[i], targets[i].maxHp * 0.62, '#7e49b8', specialSlain, null, true, true)) slain++;
        }
      } else if (f === 'primordial') {
        setFlashColor('#f5d784');
        flashVal = 0.46;
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 12.0, '#d49e38', 1.5);
        spawn3DRing(heroPos.x, heroPos.y + 0.05, heroPos.z, 8.2, '#1a1815', 1.9);
        spawn3DSlash(heroPos.x, heroPos.y, heroPos.z, heroFacing, '#d8a238', '#fff8e2', 2.4, 0.35, true);
        spawn3DSlash(heroPos.x, heroPos.y + 0.18, heroPos.z, heroFacing + 0.8, '#a93629', '#f5d784', 2.1, -0.35, true);
        if (mode2D) {
          spiritVfx2d.push({ kind: 'primordial', x: heroPos.x, y: heroPos.y, z: heroPos.z, angle: heroFacing, color: colArg || '#d49e38', life: 1.0, decay: 0.62 });
        }
        for (let i = 0; i < targets.length; i++) {
          if (applyDamageToMob(targets[i], targets[i].maxHp * 0.62, '#d49e38', specialSlain, null, true, true)) slain++;
        }
      } else {
        const hitCol = spawnSchoolSkillVfx('ink_steel', targets, fz, f, colArg);
        for (let i = 0; i < targets.length; i++) {
          if (applyDamageToMob(targets[i], targets[i].maxHp * 0.62, hitCol, specialSlain, null, true, true)) slain++;
        }
      }
      return { slain, specialSlain };
    }

    function collectExplorePoi(poi) {
      if (!poi || poi.isTownBuilding || !poi.ready) return false;
      poi.ready = false;
      poi.cooldown = 40;
      const py = terrainHeight(poi.x, poi.z);
      const col = poi.color || '#d4a644';
      spawn3DRing(poi.x, py, poi.z, 3.8, col, 2.0);
      spawn3DRing(poi.x, py + 0.05, poi.z, 2.5, '#f2cc68', 2.6);
      spawnParticles(poi.x, py + 1.0, poi.z, 12, '#f2cc68', col, 1.15, true);
      if (typeof cfgOnExploreInteract === 'function') {
        try { cfgOnExploreInteract({ ...poi }); } catch (_) {}
      }
      return true;
    }

    function interactAtScreenPoint(clientX, clientY) {
      const hit = raycastScreenToGround(clientX, clientY);
      if (!hit) return null;
      let best = null;
      let bestDist = Infinity;
      for (let i = 0; i < explorePois.length; i++) {
        const poi = explorePois[i];
        if (!poi.isTownBuilding && !poi.ready) continue;
        const maxRad = poi.id === 'town_ascend' ? 5.2 : 3.6;
        const d = Math.hypot(hit.x - poi.x, hit.z - poi.z);
        if (d <= maxRad && d < bestDist) {
          bestDist = d;
          best = poi;
        }
      }
      if (!best) return null;

      if (best.isTownBuilding) {
        const py = terrainHeight(best.x, best.z);
        spawn3DRing(best.x, py, best.z, 3.6, best.color || '#2b6b5c', 2.2);
        if (typeof cfgOnExploreInteract === 'function') {
          try { cfgOnExploreInteract({ ...best }); } catch (_) {}
        }
        return { ...best };
      }

      const heroDist = Math.hypot(heroPos.x - best.x, heroPos.z - best.z);
      if (heroDist <= 16.0) {
        collectExplorePoi(best);
        return { ...best };
      }
      // 距离较远时直接御剑飞向该探索点
      moveTarget = { x: best.x, z: best.z };
      manualFlightTimer = 1.4;
      spawnDestinationMarker(best.x, best.z);
      return { ...best, flyingTo: true };
    }

    function pickLootOrChestAtScreen(clientX, clientY) {
      const hit = raycastScreenToGround(clientX, clientY);
      if (!hit) return null;

      // 优先拾取/开启半径 3.4 内的未开启首领宝箱
      let bestChest = null;
      let bestChestDist = 3.4;
      for (let i = 0; i < bossChests.length; i++) {
        const c = bossChests[i];
        if (c.state !== 'closed') continue;
        const d = Math.hypot(hit.x - c.x, hit.z - c.z);
        if (d <= bestChestDist) {
          bestChestDist = d;
          bestChest = c;
        }
      }
      if (bestChest) {
        const res = openBossChest(bestChest);
        return res ? { type: 'chest', data: res.data } : null;
      }

      // 其次拾取半径 2.4 内的可见地面掉落
      let bestDrop = null;
      let bestDropDist = 2.4;
      for (let i = 0; i < groundDrops.length; i++) {
        const dr = groundDrops[i];
        if (dr.hidden || dr.state === 'collecting') continue;
        const d = Math.hypot(hit.x - dr.x, hit.z - dr.z);
        if (d <= bestDropDist) {
          bestDropDist = d;
          bestDrop = dr;
        }
      }
      if (bestDrop) {
        const payload = buildDropPayload(bestDrop);
        beginPickupGroundDrop(bestDrop, true);
        return { type: 'drop', data: payload };
      }

      return null;
    }

    function teleportToLandmark(landmarkId) {
      if (!ready) return null;
      const targetId = String(landmarkId || '').trim();
      let lm = null;
      for (let i = 0; i < LANDMARKS.length; i++) {
        if (LANDMARKS[i].id === targetId || LANDMARKS[i].name === targetId) {
          lm = LANDMARKS[i];
          break;
        }
      }
      if (!lm) return null;

      const tx = lm.x;
      const tz = lm.z + (lm.isTown ? 3.5 : 4.5);
      const ty = terrainHeight(tx, tz);
      heroPos.x = tx;
      heroPos.y = ty;
      heroPos.z = tz;
      heroVel.x = 0;
      heroVel.y = 0;
      heroVel.z = 0;
      moveTarget = null;
      if (rallyState.active) cancelRally();
      manualFlightTimer = 1.4;

      if (!mode2D && camPos && camLook) {
        camPos.set(tx, ty + camDist * 0.78, tz + camDist * 0.62);
        camLook.set(tx, ty + 0.55, tz);
        if (camera) {
          camera.position.copy(camPos);
          camera.lookAt(camLook);
        }
        if (heroRoot) heroRoot.position.set(tx, ty, tz);
      } else {
        cam2dX = tx;
        cam2dZ = tz;
      }

      // 将较远的 AI 共战道友一并召至身畔
      for (let i = 0; i < coopPeers.length; i++) {
        const p = coopPeers[i];
        if (!p.isLive && Math.hypot(p.x - tx, p.z - tz) > 30) {
          const ang = i * 1.55 + 0.5;
          p.x = tx + Math.cos(ang) * 7.5;
          p.z = tz + Math.sin(ang) * 7.5;
          p.y = terrainHeight(p.x, p.z);
          p.vx = 0;
          p.vz = 0;
        }
      }

      spawn3DRing(tx, ty, tz, 4.8, '#2b6b5c', 1.9);
      spawn3DRing(tx, ty + 0.06, tz, 3.2, '#7ad4b8', 2.4);
      spawnParticles(tx, ty + 1.0, tz, 14, '#7ad4b8', '#f2e8cc', 1.15, true);

      return { id: lm.id, name: lm.name, x: heroPos.x, z: heroPos.z };
    }

    function completeRallyArrival() {
      rallyState.active = false;
      rallyState.arrived = true;
      rallyState.dist = 0;
      if (rallyBeacon3d) rallyBeacon3d.visible = false;

      const ty = heroPos.y;
      spawn3DRing(heroPos.x, ty, heroPos.z, 5.2, '#2b6b5c', 1.8);
      spawn3DRing(heroPos.x, ty + 0.08, heroPos.z, 3.4, '#6cd4b0', 2.4);
      spawnParticles(heroPos.x, ty + 1.0, heroPos.z, 16, '#2b6b5c', '#e6c56e', 1.2, true);

      if (!rallyTargetIsTown) {
        autoRoam = true;
      }

      const snap = {
        active: false,
        id: rallyState.id,
        name: rallyState.name,
        x: rallyState.x,
        z: rallyState.z,
        dist: 0,
        arrived: true,
        squadRally: Boolean(rallyState.squadRally),
      };
      if (typeof cfgOnRallyArrived === 'function') {
        try { cfgOnRallyArrived(snap); } catch (_) {}
      }
      return snap;
    }

    function flyToRegionRally(landmarkId, opts = {}) {
      if (!ready) return null;
      const targetId = String(landmarkId || '').trim();
      const lowerId = targetId.toLowerCase();
      let lm = null;
      for (let i = 0; i < LANDMARKS.length; i++) {
        if (
          LANDMARKS[i].id === targetId
          || LANDMARKS[i].id === lowerId
          || LANDMARKS[i].name === targetId
        ) {
          lm = LANDMARKS[i];
          break;
        }
      }
      if (!lm) return null;

      const tx = lm.x;
      const tz = lm.z + (lm.isTown ? 2.5 : 4.5);
      const dist = Math.hypot(tx - heroPos.x, tz - heroPos.z);

      rallyState.active = true;
      rallyState.id = lm.id;
      rallyState.name = (opts && opts.label) ? String(opts.label) : lm.name;
      rallyState.x = tx;
      rallyState.z = tz;
      rallyState.dist = dist;
      rallyState.arrived = false;
      rallyState.squadRally = Boolean(opts && opts.squadRally);
      rallyTargetIsTown = Boolean(lm.isTown);

      moveTarget = null;
      manualFlightTimer = 1.6;
      heroFacing = Math.atan2(tz - heroPos.z, tx - heroPos.x);
      heroYaw = Math.atan2(Math.cos(heroFacing), Math.sin(heroFacing));

      if (!mode2D && rallyBeacon3d) {
        rallyBeacon3d.position.set(tx, terrainHeight(tx, tz), tz);
        rallyBeacon3d.visible = true;
      }

      spawn3DRing(heroPos.x, heroPos.y + 0.06, heroPos.z, 3.4, '#2b6b5c', 2.4);
      spawnParticles(heroPos.x, heroPos.y + 0.85, heroPos.z, 10, '#2b6b5c', '#e6c56e', 1.0, false);

      return {
        active: true,
        id: rallyState.id,
        name: rallyState.name,
        x: rallyState.x,
        z: rallyState.z,
        dist: Math.round(rallyState.dist),
        arrived: false,
        squadRally: rallyState.squadRally,
      };
    }

    function cancelRally() {
      rallyState.active = false;
      rallyState.arrived = false;
      rallyState.dist = 0;
      if (rallyBeacon3d) rallyBeacon3d.visible = false;
      return true;
    }

    function instantArriveRally() {
      if (!ready || !rallyState.active || !rallyState.id) return null;
      const tx = rallyState.x;
      const tz = rallyState.z;
      const ty = terrainHeight(tx, tz) + getAscensionStepHeight(tx, tz);
      heroPos.x = tx;
      heroPos.y = ty;
      heroPos.z = tz;
      heroVel.x = 0;
      heroVel.y = 0;
      heroVel.z = 0;
      moveTarget = null;
      manualFlightTimer = 1.4;

      if (!mode2D && camPos && camLook) {
        camPos.set(tx, ty + camDist * 0.78, tz + camDist * 0.62);
        camLook.set(tx, ty + 0.55, tz);
        if (camera) {
          camera.position.copy(camPos);
          camera.lookAt(camLook);
        }
        if (heroRoot) heroRoot.position.set(tx, ty, tz);
      } else {
        cam2dX = tx;
        cam2dZ = tz;
      }

      // 瞬移直达时携全体道友列阵现身剑幡旁
      for (let i = 0; i < coopPeers.length; i++) {
        const p = coopPeers[i];
        if (!p.isLive) {
          const ang = i * 1.55 + 0.45;
          p.x = tx + Math.cos(ang) * 5.2;
          p.z = tz + Math.sin(ang) * 5.2;
          p.y = terrainHeight(p.x, p.z);
          p.vx = 0;
          p.vz = 0;
          if (!mode2D && p.root3d) p.root3d.position.set(p.x, p.y, p.z);
        }
      }

      return completeRallyArrival();
    }

    function getNearestLandmark() {
      const res = resolveRegionForPoint(heroPos.x, heroPos.z);
      const best = res.lm || LANDMARKS[0];
      return {
        id: best.id,
        name: best.name,
        short: best.short,
        x: best.x,
        z: best.z,
        territoryR: best.territoryR || (best.isTown ? 22 : 34),
        color: best.color,
        isTown: Boolean(best.isTown),
        reqStage: best.reqStage !== undefined ? best.reqStage : 0,
        tierTag: best.tierTag || (best.isTown ? '安全区' : '一阶 · 凡胎'),
        desc: best.desc || '',
        dist: res.dist,
        inTerritory: Boolean(res.inTerritory),
      };
    }

    function getMinimapData() {
      const mobList = [];
      for (let i = 0; i < mobs.length; i++) {
        const m = mobs[i];
        mobList.push({
          x: m.x,
          z: m.z,
          name: getMobDisplayName(m),
          species: m.species,
          specialKind: m.specialKind,
          elite: Boolean(m.elite),
          isBoss: Boolean(m.isBoss),
          realmStage: Number.isFinite(m.realmStage) ? m.realmStage : 0,
          realmName: m.realmName || formatMobRealmLabel(m.realmStage || 0, Boolean(m.elite || m.isBoss)),
          hp: Math.max(0, Math.round(m.hp)),
          maxHp: Math.max(1, Math.round(m.maxHp)),
          hpRatio: m.maxHp > 0 ? Math.max(0, Math.min(1, m.hp / m.maxHp)) : 1,
        });
      }
      const peerList = [];
      for (let i = 0; i < coopPeers.length; i++) {
        const p = coopPeers[i];
        peerList.push({
          id: p.id,
          name: p.name,
          x: p.x,
          z: p.z,
          color: p.color,
          isLive: p.isLive,
          role: p.role || 'aoe',
          roleLabel: p.roleLabel || '群剑',
          skillName: p.skillName || '',
          lastSkill: p.lastSkill || '',
          skillBannerTimer: Number((p.skillBannerTimer || 0).toFixed(2)),
          hp: Math.max(0, Math.round(p.hp || 0)),
          maxHp: Math.max(1, Math.round(p.maxHp || 100)),
          shield: Math.max(0, Math.round(p.shield || 0)),
        });
      }
      const poiList = [];
      for (let i = 0; i < explorePois.length; i++) {
        const p = explorePois[i];
        poiList.push({
          id: p.id,
          kind: p.kind,
          name: p.name,
          x: p.x,
          z: p.z,
          color: p.color,
          ready: Boolean(p.ready),
          cooldown: Math.max(0, Math.ceil(p.cooldown || 0)),
          drawer: p.drawer || null,
          isTownBuilding: Boolean(p.isTownBuilding),
          biome: p.biome || '',
        });
      }
      const nearestLm = getNearestLandmark();
      return {
        hero: { x: heroPos.x, z: heroPos.z, rot: heroFacing },
        player: { x: heroPos.x, z: heroPos.z, yaw: heroFacing },
        worldRadius: WORLD_RADIUS,
        townSafeRadius: TOWN_SAFE_RADIUS,
        landmark: nearestLm,
        nearestLandmark: nearestLm.name,
        mobs: mobList,
        peers: peerList,
        landmarks: LANDMARKS,
        streamPoints: STREAM_POINTS,
        roads: MINIMAP_ROADS,
        explorePois: poiList,
        isManualFlight: isManualFlight(),
        moveTarget: moveTarget ? { x: moveTarget.x, z: moveTarget.z } : null,
      };
    }

    function getWorldState() {
      const base = getMinimapData();
      const dInfo = computeDangerState();
      const spd = Math.hypot(heroVel.x, heroVel.z);
      base.hero = {
        x: heroPos.x,
        z: heroPos.z,
        y: heroPos.y,
        rot: heroFacing,
        facing: heroFacing,
        speed: spd,
        isYujian: isHeroYujian(),
        isManualFlight: isManualFlight(),
        isWalking: isHeroManuallyWalking(),
        hp: Math.max(0, Math.round(heroHp)),
        maxHp: Math.max(1, Math.round(heroMaxHp)),
        shield: Math.max(0, Math.round(heroShield)),
        maxShield: Math.max(1, Math.round(heroMaxShield)),
        dangerLv: dInfo.dangerLv,
        dangerLabel: dInfo.dangerLabel,
        inTown: dInfo.inTown,
        dead: heroDeadTimer > 0,
      };
      base.rallyState = {
        active: Boolean(rallyState.active),
        id: rallyState.id,
        name: rallyState.name,
        x: rallyState.x,
        z: rallyState.z,
        dist: Math.round(rallyState.dist || 0),
        arrived: Boolean(rallyState.arrived),
        squadRally: Boolean(rallyState.squadRally),
      };
      base.targetMob = resolveTargetMob();
      base.formationAura = {
        active: Boolean(squadFormationState.active),
        id: cfgActiveFormation ? cfgActiveFormation.id : '',
        name: cfgActiveFormation ? cfgActiveFormation.name : '',
        cx: squadFormationState.cx,
        cz: squadFormationState.cz,
        color: squadFormationState.color,
        opacity: squadFormationState.opacity,
      };
      let visDropCount = 0;
      for (let i = 0; i < groundDrops.length; i++) {
        if (!groundDrops[i].hidden) visDropCount++;
      }
      base.groundDropCount = visDropCount;
      base.bossChestCount = bossChests.length;
      base.hideJunkDrops = hideJunkDrops;
      return base;
    }

    function syncConfig(opts = {}) {
      const prevBossMode = cfgBossMode;
      if (opts.isIncarnate !== undefined) cfgIsIncarnate = Boolean(opts.isIncarnate);
      if (opts.swordShape) cfgSwordShape = String(opts.swordShape);
      if (opts.realmStage !== undefined) cfgRealmStage = Math.max(0, Math.min(9, Number(opts.realmStage) || 0));
      else if (opts.stage !== undefined) cfgRealmStage = Math.max(0, Math.min(9, Number(opts.stage) || 0));
      else if (opts.swordStage !== undefined) cfgRealmStage = Math.max(0, Math.min(9, Number(opts.swordStage) || 0));
      if (
        opts.realmStage !== undefined || opts.stage !== undefined || opts.swordStage !== undefined
        || opts.chapterNo !== undefined || opts.chapter_no !== undefined
      ) {
        currentRealmStage = cfgRealmStage;
        currentChapterNo = resolveRealmChapterNo(
          currentRealmStage,
          opts.chapterNo !== undefined ? opts.chapterNo : opts.chapter_no
        );
      }
      if (opts.baseHp) cfgBaseHp = Math.max(20, Number(opts.baseHp));
      if (opts.heroPower !== undefined || opts.power !== undefined) {
        cfgHeroPower = Math.max(50, Number(opts.heroPower !== undefined ? opts.heroPower : opts.power) || cfgHeroPower);
      }
      const explicitDmgRef = Number(opts.heroDmgRef || opts.dcMax || opts.dc_max || 0);
      if (explicitDmgRef > 0) {
        cfgHeroDmgRef = Math.max(25, Math.round(explicitDmgRef));
      } else if (
        opts.heroPower !== undefined || opts.power !== undefined
        || opts.realmStage !== undefined || opts.swordStage !== undefined
      ) {
        const powerFallback = Math.round(Math.pow(Math.max(100, cfgHeroPower), 0.72));
        const stageFallback = Math.round(30 * Math.pow(1.45, cfgRealmStage));
        cfgHeroDmgRef = Math.max(cfgHeroDmgRef, 25, powerFallback, stageFallback);
      }
      if (opts.heroMaxHp !== undefined) {
        const nextMax = Math.max(100, Number(opts.heroMaxHp) || 1000);
        if (nextMax > heroMaxHp && heroDeadTimer <= 0) {
          heroHp = Math.min(nextMax, heroHp + (nextMax - heroMaxHp));
        }
        heroMaxHp = nextMax;
        heroMaxShield = Math.max(1, Math.round(heroMaxHp * 0.35));
        if (heroHp > heroMaxHp) heroHp = heroMaxHp;
        if (heroShield > heroMaxShield) heroShield = heroMaxShield;
      }
      if (opts.bossMode !== undefined) cfgBossMode = Boolean(opts.bossMode);
      if (!cfgBossMode || !prevBossMode) bossLife = 1;
      if (cfgBossMode && Number.isFinite(opts.bossLife)) bossLife = opts.bossLife;
      if (opts.bossRealmStage !== undefined) {
        cfgBossRealmStage = Math.max(0, Math.min(9, Math.round(Number(opts.bossRealmStage) || 0)));
      }
      if (opts.bossRealmName !== undefined && String(opts.bossRealmName).trim()) {
        cfgBossRealmName = String(opts.bossRealmName).trim();
      }
      if (opts.bossName !== undefined && String(opts.bossName).trim()) {
        cfgBossName = String(opts.bossName).trim();
      } else if (cfgBossMode && opts.areaName !== undefined && String(opts.areaName).trim()) {
        cfgBossName = String(opts.areaName).trim();
      }
      if (opts.trialMode !== undefined) cfgTrialMode = Boolean(opts.trialMode);
      if (opts.eliteWave !== undefined) cfgEliteWave = Boolean(opts.eliteWave);
      if (opts.bladeColor) cfgBladeColor = String(opts.bladeColor);
      if (opts.schoolId !== undefined || opts.school_id !== undefined) {
        const sid = String(opts.schoolId !== undefined ? opts.schoolId : opts.school_id || '').trim();
        if (sid) {
          currentSchoolId = sid;
          if (!opts.vfxStyle && !opts.schoolStyle && !opts.school_style && SCHOOL_ID_TO_STYLE[sid]) {
            currentSchoolStyle = SCHOOL_ID_TO_STYLE[sid];
          }
        }
      }
      if (opts.vfxStyle !== undefined || opts.schoolStyle !== undefined || opts.school_style !== undefined) {
        const vs = String(opts.vfxStyle || opts.schoolStyle || opts.school_style || '').trim();
        if (vs && SCHOOL_VFX_PALETTES[vs]) {
          currentSchoolStyle = vs;
          if (!opts.schoolId && !opts.school_id) {
            currentSchoolId = SCHOOL_VFX_PALETTES[vs].id;
          }
        }
      }
      if (opts.schoolColor !== undefined || opts.school_color !== undefined) {
        currentSchoolColor = String(opts.schoolColor || opts.school_color || '').trim();
      }
      if (Array.isArray(opts.partyAllies)) cfgPartyAllies = opts.partyAllies.slice(0, 4);
      if (opts.onSpecialSpawn !== undefined) {
        cfgOnSpecialSpawn = typeof opts.onSpecialSpawn === 'function' ? opts.onSpecialSpawn : null;
      }
      if (opts.onExploreInteract !== undefined) {
        cfgOnExploreInteract = typeof opts.onExploreInteract === 'function' ? opts.onExploreInteract : null;
      }
      if (opts.onHeroHit !== undefined) {
        cfgOnHeroHit = typeof opts.onHeroHit === 'function' ? opts.onHeroHit : null;
      }
      if (opts.onHeroDeath !== undefined) {
        cfgOnHeroDeath = typeof opts.onHeroDeath === 'function' ? opts.onHeroDeath : null;
      }
      if (opts.onRallyArrived !== undefined) {
        cfgOnRallyArrived = typeof opts.onRallyArrived === 'function' ? opts.onRallyArrived : null;
      }
      if (opts.onPeerSkill !== undefined) {
        cfgOnPeerSkill = typeof opts.onPeerSkill === 'function' ? opts.onPeerSkill : null;
      }
      if (opts.onPickupDrop !== undefined) {
        cfgOnPickupDrop = typeof opts.onPickupDrop === 'function' ? opts.onPickupDrop : null;
      }
      if (opts.onBossChestOpen !== undefined) {
        cfgOnBossChestOpen = typeof opts.onBossChestOpen === 'function' ? opts.onBossChestOpen : null;
      }
      if (opts.hideJunkDrops !== undefined) {
        setHideJunkDrops(Boolean(opts.hideJunkDrops));
      }
      if (opts.palette) {
        cfgBasePalette = { ...cfgBasePalette, ...opts.palette };
      }
      if (opts.customSword !== undefined) {
        cfgCustomSword = (opts.customSword && typeof opts.customSword === 'object')
          ? { ...opts.customSword }
          : null;
      }
      if (opts.activeFormation !== undefined) {
        if (opts.activeFormation && typeof opts.activeFormation === 'object') {
          cfgActiveFormation = {
            id: String(opts.activeFormation.id || ''),
            name: String(opts.activeFormation.name || ''),
            activated: Boolean(opts.activeFormation.activated),
            aura_style: String(opts.activeFormation.aura_style || 'bagua'),
            aura_color: String(opts.activeFormation.aura_color || '#3d5266'),
          };
        } else {
          cfgActiveFormation = null;
        }
        const activeNow = Boolean(
          cfgActiveFormation
          && cfgActiveFormation.activated
          && coopPeers.length > 0
          && !isPeacefulTownMode()
        );
        squadFormationState.active = activeNow;
        if (cfgActiveFormation && cfgActiveFormation.aura_color) {
          squadFormationState.color = cfgActiveFormation.aura_color;
        }
        if (!activeNow) {
          squadFormationState.initialized = false;
          if (squadFormationGroup) squadFormationGroup.visible = false;
        }
      }
      if (opts.palette || opts.customSword !== undefined) {
        recomputeEffectivePalette();
      }

      if (ready) {
        rebuildHeroModel();
        applyHeroCustomSwordScale();
        syncHeroRealmHaloAppearance();
        rebuildPartySwords();
        if (cfgBossMode) {
          if (!prevBossMode || !findActiveBossMob()) {
            spawnBossMob();
          } else {
            const activeBoss = findActiveBossMob();
            if (activeBoss) {
              activeBoss.realmStage = cfgBossRealmStage;
              activeBoss.realmName = cfgBossRealmName || formatMobRealmLabel(cfgBossRealmStage, true);
              activeBoss.tierTag = activeBoss.realmName;
              refreshBossForm(activeBoss);
            }
          }
        } else if (prevBossMode) {
          for (let i = mobs.length - 1; i >= 0; i--) {
            if (mobs[i].isBoss) removeMobAt(i);
          }
        }
      }
    }

    function setStealthMode(level) {
      const next = Math.max(0, Math.min(2, Number(level) | 0));
      if (stealthMode === next) return;
      stealthMode = next;
      if (stealthMode === 2) {
        lastFrameMs = 0;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (ready && !document.hidden && !rafId) {
        lastFrameMs = 0;
        lastRenderMs = 0;
        rafId = requestAnimationFrame(loop);
      }
    }

    let listenersAttached = false;

    function attachWindowListeners() {
      if (listenersAttached) return;
      listenersAttached = true;
      root.addEventListener('resize', resize);
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    function calcOptimalPixelRatio(w) {
      const dpr = root.devicePixelRatio || 1;
      return Math.min(w > 1200 ? 1.0 : 1.15, dpr);
    }

    function resize() {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const w = rect.width || root.innerWidth || 1280;
      const h = rect.height || root.innerHeight || 720;
      if (!w || !h) return;
      width = w;
      height = h;
      if (mode2D) {
        dpr2d = Math.min(width > 1200 ? 1.15 : 1.35, root.devicePixelRatio || 1);
        const pw = Math.max(1, Math.round(width * dpr2d));
        const ph = Math.max(1, Math.round(height * dpr2d));
        if (canvas.width !== pw) canvas.width = pw;
        if (canvas.height !== ph) canvas.height = ph;
        return;
      }
      if (!renderer || !camera) return;
      const optPr = calcOptimalPixelRatio(width);
      if (renderer.getPixelRatio && Math.abs(renderer.getPixelRatio() - optPr) > 0.01) {
        renderer.setPixelRatio(optPr);
      }
      renderer.setSize(width, height, false);
      if (_screenRes) {
        const pr = renderer.getPixelRatio ? renderer.getPixelRatio() : optPr;
        _screenRes.set(Math.max(1, width * pr), Math.max(1, height * pr));
      }
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }

    function handleVisibilityChange() {
      if (!ready) return;
      if (document.hidden) {
        lastFrameMs = 0;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (stealthMode < 2 && !rafId) {
        lastFrameMs = 0;
        lastRenderMs = 0;
        rafId = requestAnimationFrame(loop);
      }
    }

    /* ----------------------------------------------------------------------
       9B. 渐进式弹性 WebGL 创建 + 完整 60fps 2D 国风水墨开放大世界回退引擎
       ---------------------------------------------------------------------- */
    function hasValidGLContext(r) {
      if (!r || typeof r.getContext !== 'function') return false;
      try {
        const gl = r.getContext();
        if (!gl) return false;
        if (typeof gl.isContextLost === 'function' && gl.isContextLost()) return false;
        return true;
      } catch (_) {
        return false;
      }
    }

    function createResilientWebGLRenderer(targetCanvas) {
      if (!THREE || !targetCanvas) return null;

      // 先在独立临时离屏画布上探测 WebGL 可用性，避免无 WebGL 时 THREE.WebGLRenderer 输出 console.error 且不污染目标画布上下文
      try {
        const probe = document.createElement('canvas');
        const glProbe =
          probe.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
          probe.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
          probe.getContext('experimental-webgl');
        if (!glProbe || (typeof glProbe.isContextLost === 'function' && glProbe.isContextLost())) {
          return null;
        }
        try {
          const loseExt = glProbe.getExtension('WEBGL_lose_context');
          if (loseExt && typeof loseExt.loseContext === 'function') loseExt.loseContext();
        } catch (_) {}
      } catch (_) {
        return null;
      }

      // 1. 高性能抗锯齿 WebGL（允许软件回退，不因性能警告直接拒建）
      try {
        const r1 = new THREE.WebGLRenderer({
          canvas: targetCanvas,
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
          failIfMajorPerformanceCaveat: false,
        });
        if (hasValidGLContext(r1)) return r1;
        try { r1.dispose(); } catch (_) {}
      } catch (_) {}

      // 2. 默认功耗非抗锯齿 WebGL
      try {
        const r2 = new THREE.WebGLRenderer({
          canvas: targetCanvas,
          antialias: false,
          alpha: false,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
        });
        if (hasValidGLContext(r2)) return r2;
        try { r2.dispose(); } catch (_) {}
      } catch (_) {}

      // 3. 显式探测底层 webgl2 / webgl / experimental-webgl 上下文
      try {
        const gl =
          targetCanvas.getContext('webgl2', { antialias: false, failIfMajorPerformanceCaveat: false }) ||
          targetCanvas.getContext('webgl', { antialias: false, failIfMajorPerformanceCaveat: false }) ||
          targetCanvas.getContext('experimental-webgl');
        if (gl && !(typeof gl.isContextLost === 'function' && gl.isContextLost())) {
          const r3 = new THREE.WebGLRenderer({
            canvas: targetCanvas,
            context: gl,
            antialias: false,
            alpha: false,
          });
          if (hasValidGLContext(r3)) return r3;
          try { r3.dispose(); } catch (_) {}
        }
      } catch (_) {}

      return null;
    }

    function build2DWorldData() {
      worldProps2d.length = 0;
      contourHills2d.length = 0;
      cloudVeils2d.length = 0;
      petals2d.length = 0;
      heroTrail2d.length = 0;

      // 确定性伪随机，保证每次打开 2D 开放世界山海地形雅致稳定
      let seed = 13379;
      function rand() {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      }

      // 1. 全域张大千泼墨青绿山水晕染池（含试剑台周边写意泼彩 + 留白呼吸感）
      const hillCoords = [
        // 试剑台近景诗意泼彩（石青/石绿/淡墨/赭石环绕留白心）
        [-10.5, -7.8, 12.2, 8.2, 0.28, 'cyan', 0.56],
        [11.2, -9.2, 13.4, 8.8, -0.24, 'jade', 0.58],
        [10.8, 8.5, 11.8, 7.6, 0.34, 'ink', 0.46],
        [-11.8, 9.6, 12.5, 8.0, -0.32, 'ochre', 0.48],
        [2.5, -14.8, 11.5, 7.2, 0.14, 'ink', 0.44],
        [-4.2, 13.8, 11.0, 7.0, -0.18, 'cyan', 0.44],
        // 中远景宏阔泼墨青绿山海
        [-16, -24, 15.5, 9.8, 0.25, 'ink', 0.62],
        [18, -25, 16.4, 10.2, -0.20, 'cyan', 0.60],
        [30, -21, 14.2, 9.4, 0.35, 'jade', 0.58],
        [-34, -18, 15.0, 9.6, -0.30, 'ink', 0.56],
        [36, 10, 14.5, 9.2, 0.18, 'jade', 0.54],
        [22, 23, 15.8, 10.0, -0.28, 'cyan', 0.56],
        [-13, 27, 14.4, 8.8, 0.22, 'ochre', 0.52],
        [-34, 24, 15.2, 9.6, -0.18, 'ink', 0.56],
        [17, -4, 11.8, 7.6, 0.12, 'jade', 0.52],
        [-17, -11, 11.4, 7.4, -0.16, 'ochre', 0.46],
        [16, 13, 12.0, 8.0, 0.30, 'cyan', 0.48],
        [-16, 16, 11.6, 7.2, -0.25, 'jade', 0.48],
        [0, -40, 17.5, 10.6, 0.08, 'ink', 0.62],
        [39, -6, 15.0, 9.8, -0.15, 'jade', 0.58],
        [0, 39, 16.8, 10.2, -0.10, 'cyan', 0.56],
      ];
      for (let i = 0; i < hillCoords.length; i++) {
        const h = hillCoords[i];
        contourHills2d.push({
          x: h[0], z: h[1], rx: h[2], rz: h[3], rot: h[4],
          washKind: h[5],
          alpha: h[6],
        });
      }

      // 1B. 9 道缓缓飘荡的书法流云雾纱带（赋予 2D 画卷流动仙气）
      const veilSeeds = [
        [-14, -12, 16.5, 5.4, 0.52, 0.46, 0.14],
        [12, -16, 18.0, 5.8, 0.48, 0.38, -0.10],
        [-22, 4, 15.0, 5.2, 0.56, 0.42, 0.18],
        [18, 6, 16.5, 5.5, 0.46, 0.35, -0.14],
        [-4, 18, 17.2, 5.6, 0.50, 0.44, 0.08],
        [4, -28, 19.0, 6.2, 0.58, 0.40, -0.12],
        [-28, -22, 15.5, 5.0, 0.44, 0.36, 0.15],
        [28, -10, 16.0, 5.4, 0.52, 0.42, -0.16],
        [0, 4, 14.5, 4.6, 0.34, 0.48, 0.06],
      ];
      for (let i = 0; i < veilSeeds.length; i++) {
        const v = veilSeeds[i];
        cloudVeils2d.push({
          x: v[0], z: v[1], w: v[2], h: v[3],
          alpha: v[4], speed: v[5], tilt: v[6],
          phase: i * 1.37,
        });
      }

      // 2. 青云仙镇 (0, 0)：广场石灯笼 + 四座飞檐亭阁 + 四方山门牌坊
      const lanternCorners = [[-6.2, -6.2], [6.2, -6.2], [-6.2, 6.2], [6.2, 6.2]];
      for (let i = 0; i < lanternCorners.length; i++) {
        const lx = lanternCorners[i][0], lz = lanternCorners[i][1];
        worldProps2d.push({ kind: 'lantern', x: lx, z: lz, y: terrainHeight(lx, lz), phase: i * 1.4 });
      }
      const townPavs2d = [
        { x: -11, z: -10, name: '炼剑坊',     sub: '淬剑 · 升阶', accent: '#c83b2b', roof: '#1c2321', isWarp: false },
        { x:  11, z: -10, name: '丹药阁',     sub: '洞府 · 炼丹', accent: '#2d7a64', roof: '#1d2926', isWarp: false },
        { x: -11, z:  10, name: '藏宝楼',     sub: '百宝 · 灵囊', accent: '#c6922e', roof: '#212826', isWarp: false },
        { x:  11, z:  10, name: '山海传送阵', sub: '御剑 · 跨界', accent: '#35688f', roof: '#1a252c', isWarp: true  },
      ];
      for (let i = 0; i < townPavs2d.length; i++) {
        const pv = townPavs2d[i];
        worldProps2d.push({ kind: 'town_pavilion', x: pv.x, z: pv.z, y: terrainHeight(pv.x, pv.z), ...pv });
      }
      const townGates2d = [
        { x: 0,   z: -16, dir: 'ns' },
        { x: 0,   z:  16, dir: 'ns' },
        { x: 16,  z:   0, dir: 'ew' },
        { x: -16, z:   0, dir: 'ew' },
      ];
      for (let i = 0; i < townGates2d.length; i++) {
        const gt = townGates2d[i];
        worldProps2d.push({ kind: 'shrine_gate', x: gt.x, z: gt.z, y: terrainHeight(gt.x, gt.z), dir: gt.dir });
      }
      // 2B. 青云仙镇低矮青石围墙、四角角楼与北门外神圣「升仙台」(0, -22)
      const townWalls2d = [
        { x: -8.6, z: -15.8, orient: 'ns' },
        { x:  8.6, z: -15.8, orient: 'ns' },
        { x: -8.6, z:  15.8, orient: 'ns' },
        { x:  8.6, z:  15.8, orient: 'ns' },
        { x: -15.8, z: -8.6, orient: 'ew' },
        { x: -15.8, z:  8.6, orient: 'ew' },
        { x:  15.8, z: -8.6, orient: 'ew' },
        { x:  15.8, z:  8.6, orient: 'ew' },
      ];
      for (let i = 0; i < townWalls2d.length; i++) {
        const w = townWalls2d[i];
        worldProps2d.push({ kind: 'town_wall', x: w.x, z: w.z, y: terrainHeight(w.x, w.z), orient: w.orient });
      }
      const watchtowers2d = [[-15.5, -15.5], [15.5, -15.5], [-15.5, 15.5], [15.5, 15.5]];
      for (let i = 0; i < watchtowers2d.length; i++) {
        const wx = watchtowers2d[i][0], wz = watchtowers2d[i][1];
        worldProps2d.push({ kind: 'watchtower', x: wx, z: wz, y: terrainHeight(wx, wz), phase: i * 1.5 });
      }
      worldProps2d.push({ kind: 'ascend_terrace', x: 0, z: -22, y: terrainHeight(0, -22) });
      const thunderPillars2d = [[-3.5, -25.5], [3.5, -25.5], [-3.5, -18.5], [3.5, -18.5]];
      for (let i = 0; i < thunderPillars2d.length; i++) {
        const tx = thunderPillars2d[i][0], tz = thunderPillars2d[i][1];
        worldProps2d.push({ kind: 'thunder_pillar', x: tx, z: tz, y: terrainHeight(tx, tz), idx: i });
      }

      // 3. 古剑冢 (0, -86)：6 块裂纹玄墨古碑 + 7 柄倾插太古石巨剑 + 4 座风化古碑
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * 2 * i) / 6 + 0.35;
        const rad = 7.4 + (i % 2) * 1.6;
        const mx = Math.cos(ang) * rad;
        const mz = -86 + Math.sin(ang) * rad;
        worldProps2d.push({
          kind: 'monolith', x: mx, z: mz, y: terrainHeight(mx, mz),
          h: 2.6 + (i % 2) * 1.1, w: 0.72 + (i % 3) * 0.18, tilt: ((i % 3) - 1) * 0.15,
        });
      }
      const swordSpecs = [
        { dx: 0.0,  dz: -0.4, sc: 1.42, tilt: 0.12 },
        { dx: -3.6, dz: 1.8,  sc: 1.08, tilt: 0.30 },
        { dx: 3.8,  dz: 1.4,  sc: 1.12, tilt: -0.32 },
        { dx: -2.8, dz: -3.6, sc: 0.96, tilt: 0.22 },
        { dx: 3.2,  dz: -3.2, sc: 1.00, tilt: -0.25 },
        { dx: -6.2, dz: -1.4, sc: 0.84, tilt: 0.34 },
        { dx: 6.4,  dz: -1.0, sc: 0.86, tilt: -0.30 },
      ];
      for (let i = 0; i < swordSpecs.length; i++) {
        const sp = swordSpecs[i];
        const sx = sp.dx, sz = -86 + sp.dz;
        worldProps2d.push({
          kind: 'tomb_sword', x: sx, z: sz, y: terrainHeight(sx, sz),
          sc: sp.sc, tilt: sp.tilt,
        });
      }
      const tombSteles2d = [
        { dx: -5.4, dz:  4.6, tilt:  0.07 },
        { dx:  5.6, dz:  4.4, tilt: -0.09 },
        { dx: -5.8, dz: -5.2, tilt: -0.06 },
        { dx:  5.4, dz: -5.4, tilt:  0.08 },
      ];
      for (let i = 0; i < tombSteles2d.length; i++) {
        const st = tombSteles2d[i];
        const sx = st.dx, sz = -86 + st.dz;
        worldProps2d.push({ kind: 'tomb_stele', x: sx, z: sz, y: terrainHeight(sx, sz), tilt: st.tilt, idx: i });
      }

      // 4. 幽篁竹海 (72, -14)：18 根摇曳水墨修竹 + 雅致竹林草亭
      for (let i = 0; i < 18; i++) {
        const ang = (Math.PI * 2 * i) / 18 + (i % 3) * 0.22;
        const rad = i < 6 ? (3.85 + (i % 3) * 1.35) : (6.6 + (i % 4) * 1.85);
        const bx = 72 + Math.cos(ang) * rad;
        const bz = -14 + Math.sin(ang) * rad;
        worldProps2d.push({
          kind: 'bamboo', x: bx, z: bz, y: terrainHeight(bx, bz),
          h: 4.8 + (i % 5) * 0.85,
          lean: ((i % 3) - 1) * 0.08,
          phase: i * 0.73,
          amp: 0.06 + (i % 3) * 0.02,
        });
      }
      worldProps2d.push({ kind: 'bamboo_pavilion', x: 72.3, z: -13.8, y: terrainHeight(72.3, -13.8) });

      // 5. 墨溪寒潭 (-76, 14)：4 块青墨奇石 + 2 株溪畔垂柳
      const rocks = [
        { x: -81.5, z: 12.2, sx: 1.5,  sy: 1.05 },
        { x: -79.8, z: 8.6,  sx: 1.15, sy: 0.85 },
        { x: -70.8, z: 11.2, sx: 1.35, sy: 0.95 },
        { x: -71.2, z: 16.4, sx: 1.0,  sy: 0.75 },
      ];
      for (let i = 0; i < rocks.length; i++) {
        const rk = rocks[i];
        worldProps2d.push({ kind: 'rock', x: rk.x, z: rk.z, y: terrainHeight(rk.x, rk.z), sx: rk.sx, sy: rk.sy, idx: i });
      }
      const willows = [
        { x: -81.2, z: 16.5, lean: 0.24 },
        { x: -70.5, z: 8.4,  lean: -0.22 },
      ];
      for (let i = 0; i < willows.length; i++) {
        const w = willows[i];
        worldProps2d.push({ kind: 'willow', x: w.x, z: w.z, y: terrainHeight(w.x, w.z), lean: w.lean, phase: i * 2.1 });
      }

      // 6. 太虚石阵 (16, 84)：6 座收分太虚符碑方尖柱 + 石门框横梁
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * 2 * i) / 6;
        const px = 16 + Math.cos(ang) * 7.6;
        const pz = 84 + Math.sin(ang) * 7.6;
        worldProps2d.push({ kind: 'pillar', x: px, z: pz, y: terrainHeight(px, pz), phase: i * 1.05 });
      }
      worldProps2d.push({ kind: 'pillar_arch', x: 16, z: 76.4, y: terrainHeight(16, 76.4) });

      // 6A. 三大外围秘境景物：落霞赤谷 (88, -76) / 玄霜雪峰 (-86, -74) / 青莲秘境 (-74, 82)
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6 + 0.28;
        const r = 6.4 + (i % 2) * 2.2;
        const rx = 88 + Math.cos(a) * r, rz = -76 + Math.sin(a) * r;
        worldProps2d.push({ kind: 'crimson_crag', x: rx, z: rz, y: terrainHeight(rx, rz), h: 3.1 + (i % 2) * 1.1, idx: i });
      }
      for (let i = 0; i < 7; i++) {
        const a = (Math.PI * 2 * i) / 7;
        const r = i === 0 ? 0.4 : (5.8 + (i % 2) * 2.2);
        const fx = -86 + Math.cos(a) * r, fz = -74 + Math.sin(a) * r;
        worldProps2d.push({ kind: 'frost_spire', x: fx, z: fz, y: terrainHeight(fx, fz), h: i === 0 ? 4.6 : (2.8 + (i % 3) * 0.7), idx: i });
      }
      worldProps2d.push({ kind: 'lotus_altar', x: -74, z: 82, y: terrainHeight(-74, 82) });
      // 三大秘境山神石龛 + 崖畔古松
      const shrines2d = [
        { x: 88 - 4.6, z: -76 + 8.6, phase: 1.7 },
        { x: -86 + 4.8, z: -74 + 8.6, phase: 2.9 },
        { x: -74 + 5.2, z:  82 - 8.8, phase: 5.2 },
      ];
      for (let i = 0; i < shrines2d.length; i++) {
        const sh = shrines2d[i];
        worldProps2d.push({ kind: 'mountain_shrine', x: sh.x, z: sh.z, y: terrainHeight(sh.x, sh.z), phase: sh.phase });
      }

      // 6A2. 七座秘境入口「地界石碑」（与 3D 场景严格同位）
      for (let i = 0; i < REGION_BOUNDARY_STELES.length; i++) {
        const st = REGION_BOUNDARY_STELES[i];
        worldProps2d.push({
          kind: 'region_stele',
          x: st.x,
          z: st.z,
          y: terrainHeight(st.x, st.z),
          name: st.name,
          tierTag: st.tierTag,
          color: st.color,
        });
      }

      // 6B. 宋画点景苍松（含青云仙镇内庭四角古松 + 外环与山海疆界 + 三大秘境悬崖古松）
      const pines2d = [
        // 仙镇内庭四角虬曲古松
        { x:  -7.2, z: -13.2, sc: 0.88, lean:  0.26 },
        { x:   7.2, z: -13.2, sc: 0.86, lean: -0.24 },
        { x:  -7.2, z:  13.2, sc: 0.88, lean:  0.24 },
        { x:   7.2, z:  13.2, sc: 0.90, lean: -0.26 },
        // 三大秘境悬崖古松
        { x:  79.4, z: -71.2, sc: 0.94, lean:  0.30 },
        { x:  96.8, z: -71.8, sc: 0.90, lean: -0.28 },
        { x: -94.2, z: -68.6, sc: 0.92, lean:  0.28 },
        { x: -77.4, z: -69.0, sc: 0.96, lean: -0.30 },
        { x: -83.4, z:  76.8, sc: 0.96, lean:  0.28 },
        { x: -64.8, z:  77.2, sc: 0.92, lean: -0.26 },
        // 仙镇外环与山海古松
        { x:  19.5, z: -19.5, sc: 1.08, lean:  0.26 },
        { x: -19.5, z: -19.5, sc: 1.02, lean: -0.24 },
        { x:  19.8, z:  19.2, sc: 1.05, lean:  0.24 },
        { x: -19.8, z:  19.6, sc: 0.98, lean: -0.22 },
        { x:  32.0, z: -46.0, sc: 1.15, lean:  0.28 },
        { x: -34.0, z: -46.0, sc: 1.08, lean: -0.26 },
        { x:  44.0, z:  34.0, sc: 1.14, lean:  0.24 },
        { x: -18.0, z:  46.0, sc: 1.08, lean: -0.24 },
        { x: 134.0, z: -18.0, sc: 1.28, lean:  0.22 },
        { x: 122.0, z:  66.0, sc: 1.24, lean: -0.24 },
        { x:  66.0, z: 124.0, sc: 1.22, lean:  0.24 },
        { x: -28.0, z: 136.0, sc: 1.26, lean: -0.22 },
        { x: -134.0, z: 42.0, sc: 1.24, lean:  0.24 },
        { x: -136.0, z: -28.0, sc: 1.22, lean: -0.24 },
        { x: -44.0, z: -134.0, sc: 1.28, lean:  0.22 },
        { x:  44.0, z: -134.0, sc: 1.26, lean: -0.22 },
        { x: 110.0, z: -86.0, sc: 1.24, lean:  0.22 },
        { x: -110.0, z: -86.0, sc: 1.24, lean: -0.22 },
      ];
      for (let i = 0; i < pines2d.length; i++) {
        const pn = pines2d[i];
        worldProps2d.push({ kind: 'pine', x: pn.x, z: pn.z, y: terrainHeight(pn.x, pn.z), sc: pn.sc, lean: pn.lean });
      }

      // 6C. 青石界碑与散落太湖苔石簇
      const markers2d = [
        { x:  3.4,  z: -34.0 }, { x: -3.4,  z: -50.0 },
        { x: 30.0,  z:  -6.8 }, { x: 48.0,  z: -11.8 },
        { x: -30.5, z:   3.6 }, { x: -48.0, z:  10.8 },
        { x:  2.2,  z:  34.0 }, { x: 10.2,  z:  50.0 },
        { x: 42.0,  z: -34.0 }, { x: -42.0, z: -34.0 }, { x: -36.0, z: 38.0 },
      ];
      for (let i = 0; i < markers2d.length; i++) {
        const mk = markers2d[i];
        worldProps2d.push({ kind: 'mile_stone', x: mk.x, z: mk.z, y: terrainHeight(mk.x, mk.z), idx: i });
      }

      const boulders2d = [
        { x: -10.5, z: -24.0, sc: 1.12 }, { x:  11.0, z: -26.5, sc: 1.08 },
        { x:  24.0, z: -12.8, sc: 1.14 }, { x:  26.5, z:   9.2, sc: 1.06 },
        { x: -24.8, z:  -9.5, sc: 1.16 }, { x: -23.5, z:  14.8, sc: 1.04 },
        { x: -10.4, z:  25.5, sc: 1.10 }, { x:  13.8, z:  27.0, sc: 1.08 },
        { x:  34.0, z: -40.0, sc: 1.24 }, { x: -34.0, z: -38.0, sc: 1.20 },
      ];
      for (let i = 0; i < boulders2d.length; i++) {
        const bc = boulders2d[i];
        worldProps2d.push({ kind: 'rock', x: bc.x, z: bc.z, y: terrainHeight(bc.x, bc.z), sx: 1.18 * bc.sc, sy: 0.78 * bc.sc, idx: i + 10 });
      }

      // 7. 36 片随行飘落水墨落瓣
      for (let i = 0; i < 36; i++) {
        petals2d.push({
          nx: rand(),
          ny: rand(),
          vx: 0.018 + rand() * 0.022,
          vy: 0.025 + rand() * 0.028,
          size: 3.4 + rand() * 3.6,
          rot: rand() * Math.PI * 2,
          spin: (rand() - 0.5) * 2.6,
          phase: rand() * Math.PI * 2,
          colorIdx: i % 3,
        });
      }
    }

    function makeRadialWashStamp2D(size, stops) {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const gctx = inkify2D(c.getContext('2d'));
      if (!gctx) return c;
      const r = size * 0.5;
      const g = gctx.createRadialGradient(r, r, r * 0.04, r, r, r);
      for (let i = 0; i < stops.length; i++) {
        g.addColorStop(stops[i][0], stops[i][1]);
      }
      gctx.fillStyle = g;
      gctx.beginPath();
      gctx.arc(r, r, r, 0, Math.PI * 2);
      gctx.fill();
      return c;
    }

    /* 预烘焙有机泼墨水彩印章：7-9 朵不规则湿墨晕块 + 水痕边 + 边缘飞墨散点 */
    function makeSplashedInkStamp2D(size, rgbMain, rgbAccent, seedVal, opts = {}) {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const gctx = inkify2D(c.getContext('2d'));
      if (!gctx) return c;

      let s = (seedVal | 0) || 12347;
      const rnd = () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
      };

      const cx = size * 0.5;
      const cy = size * 0.5;
      const baseR = size * 0.32;
      const lobeCnt = opts.lobes || 8;
      const coreAlpha = opts.alpha || 0.30;
      const rimAlpha = opts.rimAlpha || 0.14;
      const speckCnt = opts.specks !== undefined ? opts.specks : 12;

      // 1. 多重错位有机水彩主晕
      for (let i = 0; i < lobeCnt; i++) {
        const ang = (Math.PI * 2 * i) / lobeCnt + (rnd() - 0.5) * 0.65;
        const dist = (i === 0 ? 0.04 : (0.10 + rnd() * 0.24)) * size;
        const lx = cx + Math.cos(ang) * dist;
        const ly = cy + Math.sin(ang) * dist * (opts.elongateY || 0.86);
        const lr = baseR * (0.58 + rnd() * 0.62);
        const col = i % 3 === 0 ? rgbAccent : rgbMain;

        const g = gctx.createRadialGradient(lx, ly, lr * 0.08, lx, ly, lr);
        g.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${(coreAlpha * (0.65 + rnd() * 0.45)).toFixed(3)})`);
        g.addColorStop(0.58, `rgba(${col[0]},${col[1]},${col[2]},${(coreAlpha * 0.52).toFixed(3)})`);
        // 水彩颜料边缘凝结形成清晰“墨晕水痕边”
        g.addColorStop(0.83, `rgba(${Math.max(0, col[0] - 34)},${Math.max(0, col[1] - 34)},${Math.max(0, col[2] - 30)},${(rimAlpha * 1.45).toFixed(3)})`);
        g.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
        gctx.fillStyle = g;
        gctx.beginPath();
        gctx.arc(lx, ly, lr, 0, Math.PI * 2);
        gctx.fill();
      }

      // 2. 柔和不规则水墨花瓣晕核（打破任何正圆感）
      gctx.save();
      gctx.translate(cx, cy);
      gctx.beginPath();
      const verts = 16;
      for (let i = 0; i <= verts; i++) {
        const a = (Math.PI * 2 * i) / verts;
        const rr = baseR * (0.72 + 0.32 * Math.sin(a * 3.0 + seedVal) + 0.18 * Math.cos(a * 5.0 - seedVal * 0.7));
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * rr * (opts.elongateY || 0.85);
        if (i === 0) gctx.moveTo(px, py);
        else gctx.lineTo(px, py);
      }
      gctx.closePath();
      gctx.fillStyle = `rgba(${rgbMain[0]},${rgbMain[1]},${rgbMain[2]},${(coreAlpha * 0.34).toFixed(3)})`;
      gctx.fill();
      gctx.restore();

      // 3. 宣纸泼墨边缘「焦墨苔点三五聚散」与飞墨散点
      const clusterCnt = Math.max(3, Math.floor(speckCnt * 0.35));
      for (let cIdx = 0; cIdx < clusterCnt; cIdx++) {
        const ca = rnd() * Math.PI * 2;
        const cd = size * (0.24 + rnd() * 0.19);
        const gx = cx + Math.cos(ca) * cd;
        const gy = cy + Math.sin(ca) * cd * (opts.elongateY || 0.88);
        const dCnt = 3 + (cIdx % 3);
        for (let d = 0; d < dCnt; d++) {
          const dx = gx + (rnd() - 0.5) * 14;
          const dy = gy + (rnd() - 0.5) * 12;
          const sr = 1.4 + rnd() * 2.8;
          gctx.fillStyle = `rgba(16, 20, 24, ${(Math.min(0.76, coreAlpha * (1.25 + rnd() * 0.75))).toFixed(3)})`;
          gctx.beginPath();
          gctx.ellipse(dx, dy, sr * (1.0 + rnd() * 0.55), sr * 0.72, rnd() * Math.PI, 0, Math.PI * 2);
          gctx.fill();
        }
      }
      return c;
    }

    /* 预烘焙飘逸流云雾纱印章 */
    function makeCloudVeilStamp2D(w, h) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const gctx = inkify2D(c.getContext('2d'));
      if (!gctx) return c;
      const puffs = [
        [0.24, 0.56, 0.24, 0.42, 0.36],
        [0.42, 0.48, 0.28, 0.46, 0.44],
        [0.60, 0.52, 0.27, 0.44, 0.42],
        [0.78, 0.56, 0.22, 0.38, 0.32],
        [0.50, 0.42, 0.22, 0.36, 0.38],
      ];
      for (let i = 0; i < puffs.length; i++) {
        const p = puffs[i];
        const px = w * p[0], py = h * p[1];
        const rx = w * p[2], ry = h * p[3];
        gctx.save();
        gctx.translate(px, py);
        gctx.scale(1, ry / Math.max(1, rx));
        const g = gctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
        g.addColorStop(0, `rgba(222, 216, 203, ${p[4]})`);
        g.addColorStop(0.55, `rgba(214, 208, 194, ${(p[4] * 0.52).toFixed(3)})`);
        g.addColorStop(1, 'rgba(214, 208, 194, 0)');
        gctx.fillStyle = g;
        gctx.beginPath();
        gctx.arc(0, 0, rx, 0, Math.PI * 2);
        gctx.fill();
        gctx.restore();
      }
      return c;
    }

    /* 预烘焙试剑台「一笔破墨禅意圆相」手绘书法阵盘印章（彻底取代几何圆环与16条放射直线） */
    function makeCalligraphySanctumStamp2D(size) {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const gctx = inkify2D(c.getContext('2d'));
      if (!gctx) return c;

      const cx = size * 0.5;
      const cy = size * 0.5;
      const rMain = size * 0.375;

      // 1. 外围淡花青湿墨晕染底气 + 古绢中心留白
      const outerWash = gctx.createRadialGradient(cx, cy, rMain * 0.38, cx, cy, rMain * 1.24);
      outerWash.addColorStop(0, 'rgba(222, 216, 203, 0.48)');
      outerWash.addColorStop(0.58, 'rgba(216, 210, 196, 0.32)');
      outerWash.addColorStop(0.80, 'rgba(78, 114, 112, 0.14)');
      outerWash.addColorStop(0.92, 'rgba(58, 84, 84, 0.07)');
      outerWash.addColorStop(1, 'rgba(58, 84, 84, 0)');
      gctx.fillStyle = outerWash;
      gctx.beginPath();
      gctx.arc(cx, cy, rMain * 1.24, 0, Math.PI * 2);
      gctx.fill();

      // 2. 一笔禅意破墨大圆相（多股毛笔分叉飞白笔触 + 有机提按顿挫 + 起收断口）
      gctx.save();
      gctx.translate(cx, cy);
      gctx.lineCap = 'round';
      gctx.lineJoin = 'round';

      const bristles = [
        { dr: 0,    wMul: 1.0,  alpha: 0.58, col: '32, 46, 44',   a0: 0.28, a1: Math.PI * 2.02 },
        { dr: -4.2, wMul: 0.52, alpha: 0.34, col: '44, 88, 82',   a0: 0.36, a1: Math.PI * 1.94 },
        { dr: 4.5,  wMul: 0.44, alpha: 0.28, col: '26, 32, 30',   a0: 0.48, a1: Math.PI * 1.88 },
        { dr: -8.0, wMul: 0.24, alpha: 0.20, col: '68, 118, 112', a0: 0.72, a1: Math.PI * 1.65 },
        { dr: 8.4,  wMul: 0.22, alpha: 0.22, col: '30, 38, 36',   a0: 0.22, a1: Math.PI * 1.72 },
      ];
      const segs = 72;
      for (let b = 0; b < bristles.length; b++) {
        const br = bristles[b];
        for (let i = 0; i < segs; i++) {
          const u0 = i / segs;
          const u1 = (i + 1) / segs;
          const ang0 = br.a0 + (br.a1 - br.a0) * u0;
          const ang1 = br.a0 + (br.a1 - br.a0) * u1;

          // 干笔飞白自然断笔
          const dryNoise = Math.sin(u0 * 37.0 + b * 2.9) * Math.cos(u0 * 19.0 - b * 1.7);
          if (b >= 2 && dryNoise > 0.42) continue;

          const warp0 = Math.sin(ang0 * 3.0 + 0.5) * 4.8 + Math.cos(ang0 * 5.0 - 0.8) * 2.4;
          const warp1 = Math.sin(ang1 * 3.0 + 0.5) * 4.8 + Math.cos(ang1 * 5.0 - 0.8) * 2.4;
          const rr0 = rMain + br.dr + warp0;
          const rr1 = rMain + br.dr + warp1;

          // 起笔厚重饱满，行笔顿挫，收笔飞白纤细出锋
          const pressure = Math.pow(Math.sin(u0 * Math.PI), 0.55) * (0.65 + 0.55 * (1.0 - u0 * 0.65));
          const lw = Math.max(1.0, size * 0.032 * br.wMul * pressure * (0.85 + 0.25 * Math.sin(u0 * 13.0 + b)));
          const segA = br.alpha * (0.45 + 0.55 * Math.sin(u0 * Math.PI)) * (dryNoise > 0.25 ? 0.52 : 1.0);

          gctx.strokeStyle = `rgba(${br.col}, ${segA.toFixed(3)})`;
          gctx.lineWidth = lw;
          gctx.beginPath();
          gctx.moveTo(Math.cos(ang0) * rr0, Math.sin(ang0) * rr0);
          gctx.lineTo(Math.cos(ang1) * rr1, Math.sin(ang1) * rr1);
          gctx.stroke();
        }
      }

      // 3. 内圈轻盈流墨游丝（隐约太极S气韵）
      gctx.strokeStyle = 'rgba(48, 102, 92, 0.28)';
      gctx.lineWidth = size * 0.011;
      for (let w = 0; w < 2; w++) {
        gctx.save();
        gctx.rotate(w * Math.PI + 0.4);
        gctx.beginPath();
        gctx.moveTo(-rMain * 0.52, -rMain * 0.14);
        gctx.bezierCurveTo(-rMain * 0.18, -rMain * 0.54, rMain * 0.24, -rMain * 0.36, rMain * 0.46, -rMain * 0.04);
        gctx.stroke();
        gctx.restore();
      }

      // 4. 笔锋甩出 22 颗有机飞墨散点
      let spSeed = 88421;
      const srnd = () => {
        spSeed = (spSeed * 16807) % 2147483647;
        return (spSeed - 1) / 2147483646;
      };
      for (let d = 0; d < 22; d++) {
        const da = srnd() * Math.PI * 2;
        const dr = rMain * (0.84 + srnd() * 0.34);
        const rad = 1.2 + srnd() * 3.4;
        gctx.fillStyle = d % 3 === 0 ? 'rgba(46, 98, 90, 0.42)' : 'rgba(28, 34, 32, 0.46)';
        gctx.beginPath();
        gctx.ellipse(Math.cos(da) * dr, Math.sin(da) * dr, rad * 1.35, rad * 0.78, da + 0.5, 0, Math.PI * 2);
        gctx.fill();
      }

      gctx.restore();
      return c;
    }

    /* 预烘焙太虚石阵玄紫破墨禅环印章 */
    function makeCalligraphyPillarsStamp2D(size) {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const gctx = inkify2D(c.getContext('2d'));
      if (!gctx) return c;
      const cx = size * 0.5, cy = size * 0.5, rMain = size * 0.36;
      const wash = makeSplashedInkStamp2D(size, [118, 86, 156], [84, 72, 128], 7133, { alpha: 0.26, rimAlpha: 0.14, specks: 10 });
      gctx.drawImage(wash, 0, 0);
      gctx.save();
      gctx.translate(cx, cy);
      gctx.lineCap = 'round';
      for (let i = 0; i < 48; i++) {
        const u0 = i / 48, u1 = (i + 1) / 48;
        const a0 = u0 * Math.PI * 1.90 + 0.2, a1 = u1 * Math.PI * 1.90 + 0.2;
        if (Math.sin(u0 * 25.0) > 0.55) continue;
        const rr0 = rMain + Math.sin(a0 * 3.0) * 4.0;
        const rr1 = rMain + Math.sin(a1 * 3.0) * 4.0;
        gctx.strokeStyle = i % 4 === 0 ? 'rgba(208, 168, 76, 0.34)' : 'rgba(96, 62, 138, 0.38)';
        gctx.lineWidth = Math.max(1.2, size * 0.018 * Math.sin(u0 * Math.PI));
        gctx.beginPath();
        gctx.moveTo(Math.cos(a0) * rr0, Math.sin(a0) * rr0);
        gctx.lineTo(Math.cos(a1) * rr1, Math.sin(a1) * rr1);
        gctx.stroke();
      }
      gctx.restore();
      return c;
    }

    function init2DAssets(targetCtx) {
      // 1. 256x256 古绢陈宣纸筋与温润茶晕肌理平铺图案（低明度淡雅古绢 #d5cfc1，零每帧分配）
      if (!paperPattern2d) {
        const tile = document.createElement('canvas');
        tile.width = 256;
        tile.height = 256;
        const pctx = inkify2D(tile.getContext('2d'));
        if (pctx) {
          pctx.fillStyle = '#d5cfc1';
          pctx.fillRect(0, 0, 256, 256);

          let s = 48271;
          const rnd = () => {
            s = (s * 16807) % 2147483647;
            return (s - 1) / 2147483646;
          };

          // 古绢茶渍与温润绢丝斑驳晕块
          for (let i = 0; i < 24; i++) {
            const x = rnd() * 256;
            const y = rnd() * 256;
            const rad = 20 + rnd() * 44;
            const gr = pctx.createRadialGradient(x, y, 2, x, y, rad);
            gr.addColorStop(0, i % 3 === 0 ? 'rgba(166, 152, 126, 0.16)' : i % 3 === 1 ? 'rgba(138, 154, 148, 0.08)' : 'rgba(226, 220, 208, 0.20)');
            gr.addColorStop(1, 'rgba(213, 207, 193, 0)');
            pctx.fillStyle = gr;
            pctx.beginPath();
            pctx.arc(x, y, rad, 0, Math.PI * 2);
            pctx.fill();
          }

          // 古绢双轴纸筋长纤维（温润纸丝肌理）
          pctx.lineWidth = 0.72;
          for (let i = 0; i < 300; i++) {
            const x = rnd() * 256;
            const y = rnd() * 256;
            const len = 6 + rnd() * 16;
            const ang = (i % 4 === 0 ? Math.PI * 0.5 : 0) + (rnd() - 0.5) * 0.7;
            pctx.strokeStyle = i % 3 === 0 ? 'rgba(104, 94, 74, 0.068)' : 'rgba(232, 226, 214, 0.085)';
            pctx.beginPath();
            pctx.moveTo(x, y);
            pctx.quadraticCurveTo(
              x + Math.cos(ang) * len * 0.5 + (rnd() - 0.5) * 2.2,
              y + Math.sin(ang) * len * 0.5 + (rnd() - 0.5) * 2.2,
              x + Math.cos(ang) * len,
              y + Math.sin(ang) * len
            );
            pctx.stroke();
          }
          paperPattern2d = targetCtx.createPattern(tile, 'repeat');
        }
      }

      // 1B. 预烘焙 128x128 透明生宣纤维与云母矿物微点覆盖平铺图（仅初始化烘焙一次，零每帧分配）
      if (!xuanFiberPattern2d) {
        const ftile = document.createElement('canvas');
        ftile.width = 128;
        ftile.height = 128;
        const fctx = inkify2D(ftile.getContext('2d'));
        if (fctx) {
          let fs = 91873;
          const frnd = () => {
            fs = (fs * 16807) % 2147483647;
            return (fs - 1) / 2147483646;
          };

          // 极细生宣经纬纤维丝络（无缝缠绕边界，杜绝拼接缝）
          fctx.lineCap = 'round';
          for (let i = 0; i < 168; i++) {
            const x = frnd() * 128;
            const y = frnd() * 128;
            const len = 5 + frnd() * 13;
            const isVert = i % 3 === 0;
            const ang = (isVert ? Math.PI * 0.5 : 0) + (frnd() - 0.5) * 0.52;
            const cx = x + Math.cos(ang) * len * 0.5 + (frnd() - 0.5) * 1.8;
            const cy = y + Math.sin(ang) * len * 0.5 + (frnd() - 0.5) * 1.8;
            const ex = x + Math.cos(ang) * len;
            const ey = y + Math.sin(ang) * len;
            fctx.lineWidth = 0.55 + frnd() * 0.45;
            fctx.strokeStyle = i % 5 === 0
              ? 'rgba(78, 68, 52, 0.24)'
              : i % 2 === 0
              ? 'rgba(116, 102, 80, 0.16)'
              : 'rgba(248, 242, 230, 0.28)';
            for (let ox = -128; ox <= 128; ox += 128) {
              for (let oy = -128; oy <= 128; oy += 128) {
                if (ox !== 0 && x + ox + len < -4 && x + ox - len > 132) continue;
                if (oy !== 0 && y + oy + len < -4 && y + oy - len > 132) continue;
                fctx.beginPath();
                fctx.moveTo(x + ox, y + oy);
                fctx.quadraticCurveTo(cx + ox, cy + oy, ex + ox, ey + oy);
                fctx.stroke();
              }
            }
          }

          // 细微矿物云母与松烟墨点（温润古宣质感）
          for (let i = 0; i < 72; i++) {
            const mx = frnd() * 128;
            const my = frnd() * 128;
            const mr = 0.55 + frnd() * 0.95;
            const kind = i % 4;
            fctx.fillStyle = kind === 0
              ? 'rgba(176, 146, 92, 0.24)'
              : kind === 1
              ? 'rgba(72, 102, 96, 0.18)'
              : kind === 2
              ? 'rgba(58, 52, 44, 0.22)'
              : 'rgba(250, 246, 236, 0.30)';
            fctx.beginPath();
            fctx.arc(mx, my, mr, 0, Math.PI * 2);
            fctx.fill();
          }

          xuanFiberPattern2d = targetCtx.createPattern(ftile, 'repeat');
        }
      }

      // 2. 预烘焙宋画浓淡青绿印章、流云雾纱、一笔破墨圆相与松烟古松云冠
      if (!splashInkStamp2d) {
        splashInkStamp2d = makeSplashedInkStamp2D(224, [20, 27, 30], [36, 48, 50], 1103, { alpha: 0.44, rimAlpha: 0.28, specks: 14 });
        softRectShadowStamp2d = (() => {
          const sc = document.createElement('canvas');
          sc.width = 128;
          sc.height = 96;
          const sctx = sc.getContext('2d');
          if (sctx) {
            const blobs = [
              { x: 64, y: 48, rx: 52, ry: 34, a: 0.22 },
              { x: 42, y: 48, rx: 32, ry: 24, a: 0.14 },
              { x: 86, y: 48, rx: 32, ry: 24, a: 0.14 },
              { x: 64, y: 38, rx: 40, ry: 18, a: 0.10 },
              { x: 64, y: 58, rx: 40, ry: 18, a: 0.10 },
            ];
            for (let bi = 0; bi < blobs.length; bi++) {
              const b = blobs[bi];
              sctx.save();
              sctx.translate(b.x, b.y);
              sctx.scale(1, b.ry / b.rx);
              const g = sctx.createRadialGradient(0, 0, 2, 0, 0, b.rx);
              g.addColorStop(0.0, `rgba(20, 19, 17, ${b.a.toFixed(3)})`);
              g.addColorStop(0.55, `rgba(20, 19, 17, ${(b.a * 0.42).toFixed(3)})`);
              g.addColorStop(1.0, 'rgba(20, 19, 17, 0)');
              sctx.fillStyle = g;
              sctx.beginPath();
              sctx.arc(0, 0, b.rx, 0, Math.PI * 2);
              sctx.fill();
              sctx.restore();
            }
          }
          return sc;
        })();
        splashCyanStamp2d = makeSplashedInkStamp2D(224, [36, 68, 78], [58, 94, 100], 2417, { alpha: 0.38, rimAlpha: 0.24, specks: 13 });
        splashJadeStamp2d = makeSplashedInkStamp2D(224, [44, 82, 68], [72, 108, 92], 3821, { alpha: 0.36, rimAlpha: 0.22, specks: 12 });
        splashOchreStamp2d = makeSplashedInkStamp2D(208, [142, 114, 82], [116, 92, 66], 5197, { alpha: 0.28, rimAlpha: 0.16, specks: 10 });
        cloudVeilStamp2d = makeCloudVeilStamp2D(256, 112);

        pineCloudDark2d = makeSplashedInkStamp2D(160, [24, 34, 32], [18, 26, 24], 6203, { alpha: 0.72, rimAlpha: 0.32, specks: 10, elongateY: 0.62 });
        pineCloudJade2d = makeSplashedInkStamp2D(160, [36, 52, 47], [26, 40, 36], 7321, { alpha: 0.64, rimAlpha: 0.28, specks: 9, elongateY: 0.64 });
        willowCloudStamp2d = makeSplashedInkStamp2D(160, [96, 130, 112], [128, 156, 136], 7907, { alpha: 0.42, rimAlpha: 0.15, specks: 8, elongateY: 0.72 });
        mobSmokeDark2d = makeSplashedInkStamp2D(128, [30, 34, 40], [54, 60, 70], 6619, { alpha: 0.50, rimAlpha: 0.20, specks: 8, elongateY: 0.92 });
        heroAuraStamp2d = makeRadialWashStamp2D(128, [
          [0, 'rgba(222, 217, 204, 0.32)'],
          [0.44, 'rgba(68, 118, 110, 0.18)'],
          [1, 'rgba(68, 118, 110, 0)'],
        ]);
        heroImmortalAuraStamp2d = (() => {
          const c = document.createElement('canvas');
          c.width = 64;
          c.height = 64;
          const gctx = c.getContext('2d');
          if (!gctx) return c;
          const grd = gctx.createRadialGradient(32, 32, 2, 32, 32, 31);
          grd.addColorStop(0.0, 'rgba(244, 240, 232, 0.48)');
          grd.addColorStop(0.45, 'rgba(244, 240, 232, 0.24)');
          grd.addColorStop(0.70, 'rgba(74, 168, 140, 0.40)');
          grd.addColorStop(0.88, 'rgba(74, 168, 140, 0.14)');
          grd.addColorStop(1.0, 'rgba(74, 168, 140, 0)');
          gctx.fillStyle = grd;
          gctx.beginPath();
          gctx.arc(32, 32, 31, 0, Math.PI * 2);
          gctx.fill();
          gctx.strokeStyle = 'rgba(74, 168, 140, 0.65)';
          gctx.lineWidth = 1.8;
          gctx.beginPath();
          gctx.arc(32, 32, 23, 0, Math.PI * 2);
          gctx.stroke();
          return c;
        })();
        softMobInkShadow2d = (() => {
          const c = document.createElement('canvas');
          c.width = 64;
          c.height = 64;
          const gctx = c.getContext('2d');
          if (!gctx) return c;
          const blobs = [
            { x: 32, y: 32, r: 29, a0: 0.44, a1: 0.16 },
            { x: 28, y: 33, r: 23, a0: 0.34, a1: 0.11 },
            { x: 36, y: 31, r: 21, a0: 0.28, a1: 0.08 },
            { x: 32, y: 32, r: 15, a0: 0.54, a1: 0.22 },
          ];
          for (let i = 0; i < blobs.length; i++) {
            const b = blobs[i];
            const grd = gctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, b.r);
            grd.addColorStop(0.0, `rgba(14, 18, 22, ${b.a0})`);
            grd.addColorStop(0.55, `rgba(21, 26, 31, ${b.a1})`);
            grd.addColorStop(1.0, 'rgba(21, 26, 31, 0)');
            gctx.fillStyle = grd;
            gctx.beginPath();
            gctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
            gctx.fill();
          }
          return c;
        })();
        demonAuraStamp2d = (() => {
          const c = document.createElement('canvas');
          c.width = 64;
          c.height = 64;
          const gctx = c.getContext('2d');
          if (!gctx) return c;
          const grd = gctx.createRadialGradient(32, 32, 8, 32, 32, 30);
          grd.addColorStop(0.0, 'rgba(18, 16, 18, 0.16)');
          grd.addColorStop(0.55, 'rgba(142, 42, 28, 0.20)');
          grd.addColorStop(0.78, 'rgba(156, 46, 30, 0.26)');
          grd.addColorStop(1.0, 'rgba(24, 16, 16, 0)');
          gctx.fillStyle = grd;
          gctx.beginPath();
          gctx.arc(32, 32, 30, 0, Math.PI * 2);
          gctx.fill();
          gctx.strokeStyle = 'rgba(164, 46, 30, 0.48)';
          gctx.lineWidth = 1.6;
          gctx.lineCap = 'round';
          for (let k = 0; k < 3; k++) {
            const a0 = k * ((Math.PI * 2) / 3) + 0.18;
            gctx.beginPath();
            gctx.arc(32, 32, 22, a0, a0 + 1.55);
            gctx.stroke();
          }
          return c;
        })();

        calligraphySanctumStamp2d = makeCalligraphySanctumStamp2D(384);
        calligraphyPillarsStamp2d = makeCalligraphyPillarsStamp2D(320);

        washStampJade2d = splashJadeStamp2d;
        washStampInk2d = splashInkStamp2d;
        washStampMist2d = cloudVeilStamp2d;
        washStampTomb2d = makeSplashedInkStamp2D(224, [72, 48, 46], [128, 62, 52], 8419, { alpha: 0.34, rimAlpha: 0.16, specks: 12 });
        washStampPurple2d = makeSplashedInkStamp2D(208, [104, 84, 130], [82, 72, 108], 9157, { alpha: 0.24, rimAlpha: 0.13, specks: 9 });
        washStampGold2d = makeRadialWashStamp2D(96, [
          [0, 'rgba(218, 192, 126, 0.38)'],
          [0.58, 'rgba(186, 152, 82, 0.14)'],
          [1, 'rgba(186, 152, 82, 0)'],
        ]);
        washStampRed2d = makeSplashedInkStamp2D(192, [182, 74, 56], [142, 48, 40], 9733, { alpha: 0.32, rimAlpha: 0.16, specks: 12 });
        orbStampGold2d = makeRadialWashStamp2D(32, [
          [0, 'rgba(238, 232, 212, 0.96)'],
          [0.42, 'rgba(198, 158, 76, 0.82)'],
          [1, 'rgba(208, 178, 108, 0)'],
        ]);
        orbStampJade2d = makeRadialWashStamp2D(32, [
          [0, 'rgba(232, 238, 232, 0.96)'],
          [0.42, 'rgba(72, 146, 126, 0.82)'],
          [1, 'rgba(116, 178, 160, 0)'],
        ]);
        lanternGlowStamp2d = makeRadialWashStamp2D(80, [
          [0, 'rgba(228, 196, 128, 0.46)'],
          [0.46, 'rgba(214, 174, 102, 0.20)'],
          [1, 'rgba(214, 174, 102, 0)'],
        ]);
        sunHaloStamp2d = makeRadialWashStamp2D(160, [
          [0, 'rgba(188, 86, 66, 0.30)'],
          [0.42, 'rgba(204, 152, 114, 0.14)'],
          [1, 'rgba(204, 152, 114, 0)'],
        ]);
        pondWashStamp2d = makeSplashedInkStamp2D(224, [62, 98, 106], [92, 128, 130], 4481, { alpha: 0.48, rimAlpha: 0.22, specks: 10 });
        baguaWashStamp2d = makeRadialWashStamp2D(128, [
          [0, 'rgba(196, 166, 102, 0.24)'],
          [0.56, 'rgba(60, 108, 100, 0.14)'],
          [1, 'rgba(60, 108, 100, 0)'],
        ]);

        // 预烘焙 4 种稀有冲天光柱纵渐变印章（零每帧 gradient 分配，锁定 60fps）
        const makeSkyPillarStamp = (coreRgba, midRgba, topRgba) => {
          const pc = document.createElement('canvas');
          pc.width = 48;
          pc.height = 192;
          const pctx = pc.getContext('2d');
          if (!pctx) return pc;
          const vGrad = pctx.createLinearGradient(0, 192, 0, 0);
          vGrad.addColorStop(0.0, coreRgba);
          vGrad.addColorStop(0.32, midRgba);
          vGrad.addColorStop(0.75, topRgba);
          vGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
          pctx.fillStyle = vGrad;
          pctx.fillRect(10, 0, 28, 192);
          pctx.globalCompositeOperation = 'destination-in';
          const hGrad = pctx.createLinearGradient(0, 0, 48, 0);
          hGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
          hGrad.addColorStop(0.28, 'rgba(0,0,0,0.68)');
          hGrad.addColorStop(0.50, 'rgba(0,0,0,1)');
          hGrad.addColorStop(0.72, 'rgba(0,0,0,0.68)');
          hGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
          pctx.fillStyle = hGrad;
          pctx.fillRect(0, 0, 48, 192);
          return pc;
        };
        pillarStampJade2d = makeSkyPillarStamp('rgba(106, 209, 181, 0.72)', 'rgba(46, 122, 104, 0.42)', 'rgba(46, 122, 104, 0.10)');
        pillarStampGold2d = makeSkyPillarStamp('rgba(247, 224, 148, 0.80)', 'rgba(201, 150, 44, 0.48)', 'rgba(201, 150, 44, 0.12)');
        pillarStampCinnabar2d = makeSkyPillarStamp('rgba(246, 206, 114, 0.86)', 'rgba(196, 58, 36, 0.56)', 'rgba(196, 58, 36, 0.14)');
        pillarStampChest2d = makeSkyPillarStamp('rgba(250, 226, 146, 0.84)', 'rgba(196, 58, 36, 0.48)', 'rgba(201, 150, 44, 0.12)');
        // 预烘焙 5 种妖兽流墨径向晕染底韵（零每帧 gradient 分配，柔化 2D 妖兽轮廓边缘）
        mobWashInk2d = makeRadialWashStamp2D(96, [
          [0.0, 'rgba(30, 34, 42, 0.34)'],
          [0.52, 'rgba(42, 46, 56, 0.16)'],
          [1.0, 'rgba(42, 46, 56, 0)'],
        ]);
        mobWashCrimson2d = makeRadialWashStamp2D(96, [
          [0.0, 'rgba(176, 52, 34, 0.32)'],
          [0.54, 'rgba(148, 42, 30, 0.14)'],
          [1.0, 'rgba(148, 42, 30, 0)'],
        ]);
        mobWashJade2d = makeRadialWashStamp2D(96, [
          [0.0, 'rgba(54, 98, 92, 0.32)'],
          [0.54, 'rgba(68, 108, 96, 0.14)'],
          [1.0, 'rgba(68, 108, 96, 0)'],
        ]);
        mobWashGold2d = makeRadialWashStamp2D(96, [
          [0.0, 'rgba(224, 178, 72, 0.36)'],
          [0.54, 'rgba(196, 146, 48, 0.15)'],
          [1.0, 'rgba(196, 146, 48, 0)'],
        ]);
        mobWashIce2d = makeRadialWashStamp2D(96, [
          [0.0, 'rgba(142, 208, 228, 0.38)'],
          [0.54, 'rgba(104, 174, 202, 0.16)'],
          [1.0, 'rgba(104, 174, 202, 0)'],
        ]);
      }
      cachedScreenGradKey2d = '';
    }

    function init2DFallback(targetCanvas) {
      if (!targetCanvas) return false;
      let ctx = null;
      try {
        ctx = inkify2D(targetCanvas.getContext('2d'));
      } catch (_) {
        ctx = null;
      }
      if (!ctx) return false;

      canvas = targetCanvas;
      ctx2d = ctx;
      renderer = null;
      scene = null;
      camera = null;
      mode2D = true;

      heroPos.x = 0;
      heroPos.z = 0;
      heroPos.y = terrainHeight(0, 0);
      heroVel.x = 0;
      heroVel.y = 0;
      heroVel.z = 0;
      cam2dX = 0;
      cam2dZ = 0;

      mobs.length = 0;
      allySwords.length = 0;
      cfgPartySig = '';
      slashFX2d.length = 0;
      rings2d.length = 0;
      rainSwords2d.length = 0;
      particles2d.length = 0;
      orbs2d.length = 0;
      dashGhosts2d.length = 0;
      spiritVfx2d.length = 0;
      fleetingStrikes2d.length = 0;

      init2DAssets(ctx);
      build2DWorldData();
      rebuildPartySwords();
      populateInitialMobs();
      // 默认纯独行修仙：coopPeers 保持空置，绝不在初始化时自动填充 DEFAULT_COOP_PEERS
      resize();
      attachWindowListeners();

      ready = true;
      if (stealthMode < 2 && !document.hidden) {
        lastFrameMs = 0;
        lastRenderMs = 0;
        rafId = requestAnimationFrame(loop);
      }
      return true;
    }

    function init(canvasOrId) {
      if (ready) {
        resize();
        return true;
      }
      if (typeof canvasOrId === 'string') {
        canvas = document.getElementById(canvasOrId);
      } else if (canvasOrId && canvasOrId.nodeType === 1) {
        canvas = canvasOrId;
      } else {
        canvas = document.getElementById('big-world-canvas');
      }
      if (!canvas) return false;

      // 优先尝试三档渐进式弹性 WebGL 初始化；绝不在 WebGL 探测完成前触碰 getContext('2d')
      if (THREE) {
        const resRenderer = createResilientWebGLRenderer(canvas);
        if (resRenderer) {
          try {
            renderer = resRenderer;
            mode2D = false;
            const initRect = canvas.getBoundingClientRect();
            const initW = initRect.width || root.innerWidth || 1280;
            renderer.setPixelRatio(calcOptimalPixelRatio(initW));
            if (THREE.sRGBEncoding !== undefined) {
              renderer.outputEncoding = THREE.sRGBEncoding;
            }

            scene = new THREE.Scene();
            scene.fog = new THREE.Fog('#ece5d6', camDist + 76, camDist + 226);
            camera = new THREE.PerspectiveCamera(26, 16 / 9, 0.5, 760);
            camPos.set(0, camDist * 0.78, camDist * 0.62);
            camLook.set(0, 0.55, 0);
            camera.position.copy(camPos);
            camera.lookAt(camLook);

            initSharedGeos();
            buildOpenWorld();
            initCombatFeelVfx3D();
            populateInitialMobs();
            // 默认纯独行修仙：coopPeers 保持空置，仅在组队显式调用 syncPeers(nonEmpty) 后渲染道友
            for (let i = 0; i < coopPeers.length; i++) ensurePeer3DMesh(coopPeers[i]);
            resize();
            attachWindowListeners();

            ready = true;
            if (stealthMode < 2 && !document.hidden) {
              lastFrameMs = 0;
              lastRenderMs = 0;
              rafId = requestAnimationFrame(loop);
            }
            return true;
          } catch (err) {
            console.warn('[WebGLBigWorld] 3D scene build failed, attempting 2D ink-wash fallback:', err);
            try { resRenderer.dispose(); } catch (_) {}
            renderer = null;
            scene = null;
            camera = null;
            targetLockSeal3d = null;
            targetLockSealMat = null;
            lockedReticleGroup = null;
            lockedReticleOuter = null;
            lockedReticleInner = null;
            lockedReticleTicks = null;
            hoverReticleMesh = null;
            windupRingPool3d.length = 0;
            slashMeshPool.length = 0;
            ringMeshPool.length = 0;
            particleMeshPool.length = 0;
            mobs.length = 0;
            allySwords.length = 0;
          }
        }
      }

      // 无 THREE 或全部 WebGL 尝试均失败：无缝切入 60fps 2D 国风水墨开放大世界引擎
      if (init2DFallback(canvas)) {
        return true;
      }

      ready = false;
      return false;
    }

    /* ----------------------------------------------------------------------
       9C. 高精 2D 国风水墨开放大世界渲染器（100% 玩法与地标对等）
       ---------------------------------------------------------------------- */
    function lerpRgbStr(r1, g1, b1, r2, g2, b2, t, alpha = 1) {
      const k = Math.max(0, Math.min(1, t));
      const r = Math.round(r1 + (r2 - r1) * k);
      const g = Math.round(g1 + (g2 - g1) * k);
      const b = Math.round(b1 + (b2 - b1) * k);
      return alpha < 0.999 ? `rgba(${r},${g},${b},${alpha.toFixed(3)})` : `rgb(${r},${g},${b})`;
    }

    function w2s2D(wx, wz, wy, ppu) {
      const dx = wx - cam2dX + shake2dX;
      const dz = wz - cam2dZ + shake2dY;
      const denom = Math.max(0.45, Math.min(2.1, 1.0 - dz * PERSP_K_2D));
      const persp = 1.0 / denom;
      return {
        x: width * 0.5 + dx * ppu * persp,
        y: height * HORIZON_Y_RATIO_2D + dz * ppu * Y_SQUASH_2D * persp - (wy || 0) * ppu * 0.92 * persp,
        scale: persp,
        dz,
      };
    }

    function getMistFade2D(dz) {
      if (dz >= -38) return 1.0;
      return Math.max(0.42, 1.0 - (-38 - dz) / 44);
    }

    function drawSoftInkShadow2D(ctx, cx, cy, w, h, alpha = 0.85) {
      const stamp = softRectShadowStamp2d || splashInkStamp2d;
      if (!stamp) return;
      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.drawImage(stamp, cx - w * 0.5, cy - h * 0.5, w, h);
      ctx.restore();
    }

    function fillSoftRoundRect2D(ctx, x, y, w, h, r) {
      const rr = Math.max(0, Math.min(r, Math.abs(w) * 0.45, Math.abs(h) * 0.45));
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.lineTo(x + w - rr, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      ctx.lineTo(x + w, y + h - rr);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      ctx.lineTo(x + rr, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      ctx.lineTo(x, y + rr);
      ctx.quadraticCurveTo(x, y, x + rr, y);
      ctx.closePath();
      ctx.fill();
    }

    /* 2D 高俯视青石古道 + 青云仙镇石板广场（连接仙镇四门与四大主秘境） */
    function drawRoads2D(ctx, ppu) {
      // 0. 青云仙镇中心青石坊市广场底板（柔晕水彩青石洗染，消除生硬多边形硬框）
      if (Math.abs(cam2dX) < 68 && Math.abs(cam2dZ) < 68) {
        ctx.save();
        const c0 = w2s2D(0, 0, 0, ppu);
        const plazaR = 20.5 * ppu * c0.scale;
        ctx.save();
        ctx.translate(c0.x, c0.y);
        ctx.scale(1, Y_SQUASH_2D);
        const pGrad = ctx.createRadialGradient(0, 0, plazaR * 0.12, 0, 0, plazaR);
        pGrad.addColorStop(0.0, 'rgba(208, 200, 184, 0.36)');
        pGrad.addColorStop(0.68, 'rgba(196, 188, 172, 0.28)');
        pGrad.addColorStop(0.88, 'rgba(176, 168, 152, 0.12)');
        pGrad.addColorStop(1.0, 'rgba(176, 168, 152, 0)');
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.arc(0, 0, plazaR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 青玉墨韵安全区结界圆环 (r = 20.2，与青云仙镇青石广场/围墙及 3D 地面疆界环严密对齐)
        const safeR = 20.2 * ppu * c0.scale;
        ctx.strokeStyle = 'rgba(37, 93, 79, 0.52)';
        ctx.lineWidth = Math.max(2.6, 4.0 * c0.scale);
        ctx.beginPath();
        ctx.ellipse(c0.x, c0.y, safeR, safeR * Y_SQUASH_2D, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.save();
        ctx.setLineDash([7, 5]);
        ctx.strokeStyle = 'rgba(196, 157, 76, 0.46)';
        ctx.lineWidth = Math.max(1.2, 1.8 * c0.scale);
        ctx.beginPath();
        ctx.ellipse(c0.x, c0.y, safeR * 0.965, safeR * 0.965 * Y_SQUASH_2D, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // 北门至升仙台柔墨青石阶梯神道（羽化圆角石阶 + 渗墨渐变）
        for (let s = 0; s < 5; s++) {
          const sz = -16.65 - s * 0.74;
          const spStep = w2s2D(0, sz, 0, ppu);
          const sw = ppu * 2.8 * spStep.scale;
          const sh = ppu * 0.42 * spStep.scale;
          drawSoftInkShadow2D(ctx, spStep.x, spStep.y + sh * 0.25, sw * 1.18, sh * 1.6, 0.45);
          const sg = ctx.createLinearGradient(spStep.x - sw * 0.5, spStep.y, spStep.x + sw * 0.5, spStep.y);
          if (s % 2 === 0) {
            sg.addColorStop(0, 'rgba(164, 158, 144, 0.55)');
            sg.addColorStop(0.5, 'rgba(222, 216, 200, 0.80)');
            sg.addColorStop(1, 'rgba(154, 148, 134, 0.55)');
          } else {
            sg.addColorStop(0, 'rgba(92, 96, 92, 0.46)');
            sg.addColorStop(0.5, 'rgba(142, 144, 136, 0.66)');
            sg.addColorStop(1, 'rgba(84, 88, 84, 0.46)');
          }
          ctx.fillStyle = sg;
          fillSoftRoundRect2D(ctx, spStep.x - sw * 0.5, spStep.y - sh * 0.5, sw, sh, sh * 0.35);
        }
        ctx.restore();
      }

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let r = 0; r < WORLD_ROADS.length; r++) {
        const rd = WORLD_ROADS[r];
        const ax = rd.from[0], az = rd.from[1];
        const bx = rd.to[0], bz = rd.to[1];
        const abx = bx - ax;
        const abz = bz - az;
        const len = Math.hypot(abx, abz) || 1;
        const dirX = abx / len;
        const dirZ = abz / len;
        const nrmX = -dirZ;
        const nrmZ = dirX;
        const steps = rd.isBranch ? 20 : 18;
        const pts = [];
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const env = Math.sin(u * Math.PI);
          const sway = Math.sin(u * rd.freq + rd.phase) * rd.amp * env;
          const wx = ax + abx * u + nrmX * sway;
          const wz = az + abz * u + nrmZ * sway;
          const p = w2s2D(wx, wz, terrainHeight(wx, wz), ppu);
          pts.push({ x: p.x, y: p.y, scale: p.scale, dz: p.dz, u });
        }

        const wMul = rd.isBranch ? 0.84 : 1.0;
        // 1. 路肩淡赭苔土晕
        ctx.strokeStyle = 'rgba(138, 134, 118, 0.28)';
        ctx.lineWidth = Math.max(7, ppu * 3.25 * wMul * pts[Math.floor(steps / 2)].scale);
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
          else ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.stroke();

        // 2. 古道底石墨灰带
        ctx.strokeStyle = 'rgba(92, 98, 92, 0.24)';
        ctx.lineWidth = Math.max(5, ppu * 2.35 * wMul * pts[Math.floor(steps / 2)].scale);
        ctx.stroke();

        // 3. 交错风化青石板（手绘有机破损石块，苔缝隐现）
        for (let i = 1; i < pts.length; i++) {
          const p0 = pts[i - 1];
          const p1 = pts[i];
          if (p1.dz > 88) continue;
          const mx = (p0.x + p1.x) * 0.5;
          const my = (p0.y + p1.y) * 0.5;
          if (mx < -120 || mx > width + 120 || my < -120 || my > height + 120) continue;
          const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
          const sc = ppu * p1.scale * wMul;
          const fade = getMistFade2D(p1.dz) * (1 - stealthLerp * 0.25);

          ctx.save();
          ctx.translate(mx, my);
          ctx.rotate(ang + (((i + r) % 3) - 1) * 0.04);
          ctx.globalAlpha = 0.54 * fade;
          const sw = sc * (0.86 + ((i + r) % 3) * 0.16);
          const sh = sc * (0.64 + ((i * 2 + r) % 2) * 0.14);
          // 柔和青苔石缝底
          ctx.fillStyle = 'rgba(66, 80, 74, 0.24)';
          ctx.fillRect(-sw * 0.52, -sh * 0.88, sw * 1.04, sh * 1.76);
          // 左右错落风化青石板
          ctx.fillStyle = (i + r) % 2 === 0 ? '#b7b1a3' : '#a6a79d';
          ctx.fillRect(-sw * 0.44, -sh * 0.78, sw * 0.88, sh * 0.68);
          ctx.fillStyle = (i + r) % 2 === 0 ? '#a8a99e' : '#bcb6a8';
          ctx.fillRect(-sw * 0.40, sh * 0.08, sw * 0.82, sh * 0.68);
          ctx.restore();
        }
      }

      // 4. 野外妖群据点淡墨苔圈（与 3D 地面据点一致）
      const camps = [
        [-11.8, -10.4], [12.2, -11.2], [14.0, 7.6],
        [-13.4, 11.8], [12.6, -20.4], [-14.2, -18.6],
      ];
      for (let i = 0; i < camps.length; i++) {
        const cp = w2s2D(camps[i][0], camps[i][1], 0, ppu);
        if (cp.dz > 72 || cp.x < -140 || cp.x > width + 140 || cp.y < -140 || cp.y > height + 140) continue;
        const rad = ppu * 3.1 * cp.scale;
        const fade = getMistFade2D(cp.dz);
        ctx.save();
        ctx.translate(cp.x, cp.y);
        ctx.scale(1, Y_SQUASH_2D);
        ctx.fillStyle = `rgba(116, 114, 102, ${(0.12 * fade).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, rad * 1.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(64, 78, 76, ${(0.16 * fade).toFixed(3)})`;
        ctx.lineWidth = Math.max(2.2, 3.2 * cp.scale);
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0.4 + i, 0.4 + i + Math.PI * 1.38);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    function ensureScreenGrads2D(ctx, bandH) {
      const dBucket = Math.round(dangerLerp * 16);
      const key = `${width}x${height}x${dBucket}`;
      if (cachedScreenGradKey2d === key && cachedSkyGrad2d && cachedMtnGrads2d.length === 3) return;
      cachedScreenGradKey2d = key;
      const dt = dBucket / 16;

      // 顶部古绢淡雅云天渐层（#dfd8c9 暖古绢 -> #d5cfc1 温润云雾，与 3D 天穹无缝统一）
      const sg = ctx.createLinearGradient(0, 0, 0, bandH * 1.38);
      sg.addColorStop(0, lerpRgbStr(223, 216, 201, 116, 80, 76, dt, 0.92));
      sg.addColorStop(0.48, lerpRgbStr(217, 211, 197, 164, 128, 118, dt, 0.64));
      sg.addColorStop(0.82, lerpRgbStr(213, 207, 193, 190, 160, 148, dt, 0.22));
      sg.addColorStop(1, 'rgba(213, 207, 193, 0)');
      cachedSkyGrad2d = sg;

      // 山腰云海断山柔雾渐层（柔和羽化山脚，融入古绢底色）
      const mg = ctx.createLinearGradient(0, bandH * 0.42, 0, bandH * 1.24);
      mg.addColorStop(0, 'rgba(213, 207, 193, 0)');
      mg.addColorStop(0.46, lerpRgbStr(215, 209, 195, 188, 158, 146, dt, 0.72));
      mg.addColorStop(0.74, lerpRgbStr(213, 207, 193, 188, 158, 146, dt, 0.42));
      mg.addColorStop(1, 'rgba(213, 207, 193, 0)');
      cachedHorizonMistGrad2d = mg;

      // 三层宋画淡墨青黛远山垂直渐变（清雅低对比：墨青 -> 淡花青 -> 山脚化入古绢云雾）
      const gFar = ctx.createLinearGradient(0, bandH * 0.08, 0, bandH * 0.96);
      gFar.addColorStop(0, lerpRgbStr(74, 92, 92, 96, 62, 58, dt, 0.50));
      gFar.addColorStop(0.42, lerpRgbStr(104, 126, 122, 124, 84, 78, dt, 0.34));
      gFar.addColorStop(0.80, lerpRgbStr(166, 176, 168, 164, 134, 124, dt, 0.14));
      gFar.addColorStop(1, 'rgba(213, 207, 193, 0)');

      const gMid = ctx.createLinearGradient(0, bandH * 0.20, 0, bandH * 1.02);
      gMid.addColorStop(0, lerpRgbStr(52, 70, 72, 78, 46, 44, dt, 0.66));
      gMid.addColorStop(0.36, lerpRgbStr(76, 104, 102, 106, 66, 60, dt, 0.48));
      gMid.addColorStop(0.72, lerpRgbStr(128, 148, 138, 144, 108, 98, dt, 0.20));
      gMid.addColorStop(1, 'rgba(213, 207, 193, 0)');

      const gNear = ctx.createLinearGradient(0, bandH * 0.34, 0, bandH * 1.06);
      gNear.addColorStop(0, lerpRgbStr(38, 52, 54, 62, 36, 36, dt, 0.74));
      gNear.addColorStop(0.32, lerpRgbStr(58, 86, 84, 88, 52, 48, dt, 0.54));
      gNear.addColorStop(0.68, lerpRgbStr(110, 134, 122, 132, 96, 88, dt, 0.18));
      gNear.addColorStop(1, 'rgba(213, 207, 193, 0)');

      cachedMtnGrads2d = [gFar, gMid, gNear];

      // 宋画古卷柔晕包边暗角（多层暖茶丝绢柔和收边，零每帧分配）
      const svg = ctx.createRadialGradient(
        width * 0.5, height * 0.5, Math.min(width, height) * 0.28,
        width * 0.5, height * 0.5, Math.max(width, height) * 0.73
      );
      svg.addColorStop(0, 'rgba(30, 28, 25, 0)');
      svg.addColorStop(0.56, 'rgba(30, 28, 25, 0.035)');
      svg.addColorStop(0.84, 'rgba(26, 24, 21, 0.13)');
      svg.addColorStop(1, 'rgba(20, 18, 16, 0.24)');
      cachedScrollVigGrad2d = svg;

      const vg = ctx.createRadialGradient(
        width * 0.5, height * 0.5, Math.min(width, height) * 0.30,
        width * 0.5, height * 0.5, Math.max(width, height) * 0.72
      );
      vg.addColorStop(0, 'rgba(130, 32, 24, 0)');
      vg.addColorStop(1, 'rgba(116, 28, 22, 0.30)');
      cachedDangerVigGrad2d = vg;
    }

    function drawBaguaArray2D(ctx, cx, cy, rx, ry, rot, col, pulse) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / Math.max(1, rx));

      // 1. 预烘焙一笔破墨禅意圆相印章（彻底取代生硬 CAD 同心圆与直线八卦）
      if (calligraphySanctumStamp2d) {
        ctx.save();
        ctx.rotate(rot * 0.25);
        ctx.globalAlpha = Math.min(0.95, 0.76 + pulse * 0.22);
        const s = rx * 1.48;
        ctx.drawImage(calligraphySanctumStamp2d, -s, -s, s * 2, s * 2);
        ctx.restore();
      }

      // 2. 柔光呼吸灵气底晕 + 缓缓游动的流派墨韵丝带
      if (baguaWashStamp2d) {
        ctx.globalAlpha = Math.min(0.92, 0.52 + pulse * 0.40);
        ctx.drawImage(baguaWashStamp2d, -rx * 0.95, -rx * 0.95, rx * 1.9, rx * 1.9);
      }

      ctx.rotate(rot * 0.65);
      ctx.lineCap = 'round';
      for (let k = 0; k < 2; k++) {
        ctx.save();
        ctx.rotate(k * Math.PI);
        ctx.strokeStyle = k === 0 ? col : '#c9973a';
        ctx.globalAlpha = 0.26 + Math.min(0.38, pulse * 0.34);
        ctx.lineWidth = Math.max(1.4, rx * 0.032);
        ctx.beginPath();
        ctx.moveTo(-rx * 0.64, -rx * 0.16);
        ctx.bezierCurveTo(-rx * 0.24, -rx * 0.74, rx * 0.38, -rx * 0.62, rx * 0.68, -rx * 0.08);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    }

    function drawRiverAndPond2D(ctx, ppu) {
      // 1. 蜿蜒墨溪：真 3/4 透视有机宽窄泼墨水彩溪流（远窄近宽 + 湿岸墨晕 + 岸石 + 流动留白水纹）
      const zMin = Math.max(-146, cam2dZ - 54);
      const zMax = Math.min(146, cam2dZ + 48);
      const samples = [];
      for (let z = zMin; z <= zMax + 0.01; z += 1.9) {
        const wx = streamCenterX(z);
        const p = w2s2D(wx, z, -0.35, ppu);
        if (p.dz > 72) continue;
        // 溪岸有机宽窄起伏（摒弃笔直平行色带）
        const wL = 2.42 + Math.sin(z * 0.21 + 0.7) * 0.68 + Math.cos(z * 0.49) * 0.30;
        const wR = 2.42 + Math.cos(z * 0.18 - 0.8) * 0.68 + Math.sin(z * 0.43) * 0.28;
        samples.push({
          x: p.x,
          y: p.y,
          scale: p.scale,
          dz: p.dz,
          z,
          hwL: wL * ppu * p.scale,
          hwR: wR * ppu * p.scale,
          nx: 1,
          ny: 0,
        });
      }

      if (samples.length >= 3) {
        for (let i = 0; i < samples.length; i++) {
          const prev = samples[Math.max(0, i - 1)];
          const next = samples[Math.min(samples.length - 1, i + 1)];
          const tx = next.x - prev.x;
          const ty = next.y - prev.y;
          const tLen = Math.hypot(tx, ty) || 1;
          // 屏幕法向量指向溪岸两侧
          samples[i].nx = ty / tLen;
          samples[i].ny = -tx / tLen;
        }
      }

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      function fillRiverRibbon(multL, multR, shiftRatio, fillCol) {
        if (samples.length < 3) return;
        const n = samples.length;
        ctx.fillStyle = fillCol;
        ctx.beginPath();
        // 左岸自北向南
        for (let i = 0; i < n; i++) {
          const s = samples[i];
          const off = -(s.hwL * multL) + (s.hwL + s.hwR) * 0.5 * shiftRatio;
          const lx = s.x + s.nx * off;
          const ly = s.y + s.ny * off;
          if (i === 0) {
            ctx.moveTo(lx, ly);
          } else {
            const p = samples[i - 1];
            const pOff = -(p.hwL * multL) + (p.hwL + p.hwR) * 0.5 * shiftRatio;
            const px = p.x + p.nx * pOff;
            const py = p.y + p.ny * pOff;
            ctx.quadraticCurveTo(px, py, (px + lx) * 0.5, (py + ly) * 0.5);
          }
        }
        const last = samples[n - 1];
        const lastOffR = (last.hwR * multR) + (last.hwL + last.hwR) * 0.5 * shiftRatio;
        ctx.lineTo(last.x + last.nx * lastOffR, last.y + last.ny * lastOffR);
        // 右岸自南向北闭合
        for (let i = n - 1; i >= 0; i--) {
          const s = samples[i];
          const off = (s.hwR * multR) + (s.hwL + s.hwR) * 0.5 * shiftRatio;
          const rx = s.x + s.nx * off;
          const ry = s.y + s.ny * off;
          if (i < n - 1) {
            const nxt = samples[i + 1];
            const nOff = (nxt.hwR * multR) + (nxt.hwL + nxt.hwR) * 0.5 * shiftRatio;
            const nx0 = nxt.x + nxt.nx * nOff;
            const ny0 = nxt.y + nxt.ny * nOff;
            ctx.quadraticCurveTo(nx0, ny0, (nx0 + rx) * 0.5, (ny0 + ry) * 0.5);
          }
        }
        ctx.closePath();
        ctx.fill();
      }

      // 多层湿画法泼墨溪流（焦墨湿岸 -> 退水浅滩透纸白 -> 花青积墨水脉 -> 深幽花青墨主泓）
      fillRiverRibbon(1.78, 1.78, 0.0, lerpRgbStr(24, 38, 44, 62, 46, 48, dangerLerp, 0.36));
      fillRiverRibbon(1.42, 1.42, 0.02, lerpRgbStr(232, 224, 206, 186, 164, 152, dangerLerp, 0.42));
      fillRiverRibbon(1.02, 1.02, -0.02, lerpRgbStr(28, 66, 82, 68, 58, 68, dangerLerp, 0.62));
      fillRiverRibbon(0.56, 0.62, 0.08, lerpRgbStr(26, 62, 74, 54, 54, 62, dangerLerp, 0.52));

      // 溪岸柔和泼墨苔石与湿晕（赋予水岸手绘宣纸渗化质感）
      if (samples.length >= 4 && splashInkStamp2d) {
        for (let i = 2; i < samples.length - 1; i += 3) {
          const s = samples[i];
          if (s.x < -180 || s.x > width + 180 || s.y < -140 || s.y > height + 140) continue;
          const fade = getMistFade2D(s.dz);
          const side = (i % 2 === 0) ? -1 : 1;
          const bankOff = side < 0 ? -s.hwL * 1.12 : s.hwR * 1.12;
          const bx = s.x + s.nx * bankOff;
          const by = s.y + s.ny * bankOff;
          const sr = ppu * (1.15 + (i % 3) * 0.42) * s.scale;
          ctx.save();
          ctx.globalAlpha = 0.26 * fade;
          ctx.drawImage(i % 6 === 0 && splashJadeStamp2d ? splashJadeStamp2d : splashInkStamp2d, bx - sr, by - sr * 0.62, sr * 2, sr * 1.24);
          ctx.restore();
        }
      }

      // 蜿蜒书法留白水纹（S 曲随波流动，近粗远细，零生硬白直线）
      for (let i = 1; i < samples.length - 3; i += 2) {
        const s0 = samples[i];
        if (s0.x < -140 || s0.x > width + 140 || s0.y < -100 || s0.y > height + 100) continue;
        const s1 = samples[i + 1];
        const s2 = samples[i + 2];
        const phase = s0.z * 0.34 - clockTime * 1.85;
        const wave = Math.sin(phase);
        if (wave <= 0.05) continue;
        const fade = getMistFade2D(s0.dz);
        const lane = Math.sin(s0.z * 0.62 + 1.1) * 0.42;
        const drift0 = lane * (s0.hwL + s0.hwR) * 0.5 + Math.cos(phase * 0.8) * s0.hwL * 0.14;
        const drift1 = (lane + 0.14 * Math.sin(phase + 1.2)) * (s1.hwL + s1.hwR) * 0.5;
        const drift2 = (lane - 0.10 * Math.cos(phase + 0.6)) * (s2.hwL + s2.hwR) * 0.5;
        const x0 = s0.x + s0.nx * drift0, y0 = s0.y + s0.ny * drift0;
        const x1 = s1.x + s1.nx * drift1, y1 = s1.y + s1.ny * drift1;
        const x2 = s2.x + s2.nx * drift2, y2 = s2.y + s2.ny * drift2;

        ctx.strokeStyle = `rgba(248, 245, 234, ${(wave * 0.46 * fade).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.9, ppu * 0.12 * s0.scale);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(x1, y1, x2, y2);
        ctx.stroke();

        // 伴随主水纹的纤细回澜飞白弧
        if (i % 4 === 1) {
          const edgeSide = lane >= 0 ? -0.66 : 0.66;
          const ex0 = s0.x + s0.nx * s0.hwR * edgeSide;
          const ey0 = s0.y + s0.ny * s0.hwR * edgeSide;
          const ex1 = s1.x + s1.nx * s1.hwR * (edgeSide * 0.88);
          const ey1 = s1.y + s1.ny * s1.hwR * (edgeSide * 0.88);
          ctx.strokeStyle = `rgba(232, 244, 240, ${(wave * 0.30 * fade).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.7, ppu * 0.08 * s0.scale);
          ctx.beginPath();
          ctx.moveTo(ex0, ey0);
          ctx.quadraticCurveTo((ex0 + ex1) * 0.5 + s0.nx * 3 * s0.scale, (ey0 + ey1) * 0.5, ex1, ey1);
          ctx.stroke();
        }
      }

      // 2. 墨溪寒潭 (-76, 14) 透视湿墨灵潭与留白水墨涟漪
      const pond = w2s2D(-76, 14, -0.42, ppu);
      if (pond.dz < 88 && pond.x > -360 && pond.x < width + 360 && pond.y > -340 && pond.y < height + 340) {
        const prx = ppu * 7.8 * pond.scale;
        const pry = prx * Y_SQUASH_2D;
        const pFade = getMistFade2D(pond.dz);

        ctx.save();
        ctx.translate(pond.x, pond.y);
        ctx.scale(1, pry / Math.max(1, prx));
        if (pondWashStamp2d) {
          ctx.globalAlpha = (0.90 - dangerLerp * 0.16) * pFade;
          ctx.drawImage(pondWashStamp2d, -prx, -prx, prx * 2, prx * 2);
        }
        // 深潭墨青潭心
        ctx.fillStyle = lerpRgbStr(24, 62, 74, 50, 48, 56, dangerLerp, 0.34 * pFade);
        ctx.beginPath();
        ctx.ellipse(-prx * 0.06, prx * 0.04, prx * 0.58, prx * 0.48, 0.25, 0, Math.PI * 2);
        ctx.fill();

        // 寒潭断续书法留白水墨涟漪
        for (let r = 0; r < 3; r++) {
          const ph = (clockTime * 0.34 + r * 0.333) % 1;
          const a = (1 - ph) * 0.48 * pFade;
          ctx.strokeStyle = `rgba(246, 245, 236, ${a.toFixed(3)})`;
          ctx.lineWidth = Math.max(0.9, 1.45 * pond.scale);
          ctx.beginPath();
          ctx.arc(0, 0, prx * (0.18 + ph * 0.68), r * 1.5 + clockTime * 0.22, r * 1.5 + clockTime * 0.22 + Math.PI * 1.38);
          ctx.stroke();
        }

        // 漂浮墨莲荷叶与素雅白莲（高俯视水墨生趣）
        const padCoords = [
          [-0.42, -0.24, 0.13, true], [-0.24, -0.38, 0.10, false],
          [ 0.36, -0.32, 0.12, true], [ 0.48, -0.14, 0.09, false],
          [-0.50,  0.22, 0.11, false], [-0.30,  0.40, 0.13, true],
          [ 0.24,  0.36, 0.11, false], [ 0.42,  0.18, 0.10, true],
        ];
        for (let lp = 0; lp < padCoords.length; lp++) {
          const pc = padCoords[lp];
          const bobX = Math.sin(clockTime * 1.1 + lp * 1.3) * prx * 0.015;
          const lx = pc[0] * prx + bobX;
          const ly = pc[1] * prx;
          const lr = pc[2] * prx;
          ctx.fillStyle = lp % 2 === 0 ? 'rgba(48, 92, 76, 0.80)' : 'rgba(66, 114, 94, 0.74)';
          ctx.beginPath();
          ctx.moveTo(lx, ly);
          ctx.arc(lx, ly, lr, 0.25 + lp, 0.25 + lp + Math.PI * 1.82);
          ctx.closePath();
          ctx.fill();
          if (pc[3]) {
            ctx.fillStyle = 'rgba(238, 228, 214, 0.88)';
            ctx.beginPath();
            ctx.arc(lx, ly - lr * 0.12, lr * 0.36, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(214, 168, 152, 0.72)';
            ctx.beginPath();
            ctx.arc(lx, ly - lr * 0.12, lr * 0.18, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // 3. 跨溪古风体积感青石拱桥 (z = 22.5) —— 3D 透视受光/背光石面 + 拱洞水影（零卡通细黑框）
      const bridgeZ = 22.5;
      const bridgeX = streamCenterX(bridgeZ);
      const bp = w2s2D(bridgeX, bridgeZ, 0.12, ppu);
      if (bp.dz < 72 && bp.x > -280 && bp.x < width + 280 && bp.y > -240 && bp.y < height + 240) {
        const bw = ppu * 8.2 * bp.scale;
        const bh = ppu * 2.95 * bp.scale;
        const bFade = getMistFade2D(bp.dz);
        const shimmer = Math.sin(clockTime * 2.6) * 1.8 * bp.scale;

        ctx.save();
        ctx.globalAlpha = bFade;
        ctx.translate(bp.x, bp.y);
        ctx.rotate(-0.12);

        // 3.1 水面拱桥倒影与深墨水影
        ctx.fillStyle = 'rgba(20, 42, 50, 0.28)';
        ctx.beginPath();
        ctx.moveTo(-bw * 0.48, bh * 0.28);
        ctx.quadraticCurveTo(0, bh * 0.96 + shimmer, bw * 0.48, bh * 0.28);
        ctx.quadraticCurveTo(0, bh * 0.56, -bw * 0.48, bh * 0.28);
        ctx.closePath();
        ctx.fill();

        // 桥墩浸水湿墨倒影
        ctx.fillStyle = 'rgba(26, 46, 54, 0.26)';
        ctx.beginPath();
        ctx.ellipse(-bw * 0.46, bh * 0.42, bw * 0.12, bh * 0.18, 0, 0, Math.PI * 2);
        ctx.ellipse(bw * 0.46, bh * 0.42, bw * 0.12, bh * 0.18, 0, 0, Math.PI * 2);
        ctx.fill();

        // 3.2 后侧青石护栏（远侧略淡，烘托 3D 进深）
        ctx.fillStyle = '#bab29f';
        ctx.beginPath();
        ctx.moveTo(-bw * 0.50, -bh * 0.34);
        ctx.quadraticCurveTo(0, -bh * 0.88, bw * 0.50, -bh * 0.34);
        ctx.lineTo(bw * 0.50, -bh * 0.14);
        ctx.quadraticCurveTo(0, -bh * 0.64, -bw * 0.50, -bh * 0.14);
        ctx.closePath();
        ctx.fill();

        // 后侧护栏受光顶石边
        ctx.fillStyle = '#ded6c4';
        ctx.beginPath();
        ctx.moveTo(-bw * 0.50, -bh * 0.38);
        ctx.quadraticCurveTo(0, -bh * 0.92, bw * 0.50, -bh * 0.38);
        ctx.lineTo(bw * 0.50, -bh * 0.30);
        ctx.quadraticCurveTo(0, -bh * 0.82, -bw * 0.50, -bh * 0.30);
        ctx.closePath();
        ctx.fill();

        // 后侧立体望柱（柔墨收分石柱 + 莲头）
        for (let k = -2; k <= 2; k++) {
          const t = k / 2.25;
          const px = t * bw * 0.45;
          const archLift = (1 - t * t) * bh * 0.26;
          const py = -bh * 0.36 - archLift;
          const pw = Math.max(2.2, bw * 0.022);
          const ph = bh * 0.21;
          const pg = ctx.createLinearGradient(px - pw, py, px + pw, py);
          pg.addColorStop(0, '#dad2bf');
          pg.addColorStop(0.55, '#b6ae9c');
          pg.addColorStop(1, '#7c7568');
          ctx.fillStyle = pg;
          fillSoftRoundRect2D(ctx, px - pw * 0.9, py - ph, pw * 1.8, ph, pw * 0.4);
          ctx.fillStyle = '#e7dfd0';
          ctx.beginPath();
          ctx.arc(px, py - ph, pw * 0.96, 0, Math.PI * 2);
          ctx.fill();
        }

        // 3.3 拱桥承重暗面拱腹（严密贴合桥洞内弧的幽深青黛阴影，建立强 3D 体积感）
        ctx.fillStyle = '#2d3d44';
        ctx.beginPath();
        ctx.moveTo(-bw * 0.37, bh * 0.44);
        ctx.quadraticCurveTo(0, -bh * 0.16, bw * 0.37, bh * 0.44);
        ctx.quadraticCurveTo(0, bh * 0.24, -bw * 0.37, bh * 0.44);
        ctx.closePath();
        ctx.fill();

        // 拱桥石砌侧壁（背光暖灰青石 + 柔和拱券石块明暗面）
        ctx.fillStyle = '#8f887a';
        ctx.beginPath();
        ctx.moveTo(-bw * 0.52, bh * 0.08);
        ctx.quadraticCurveTo(0, -bh * 0.36, bw * 0.52, bh * 0.08);
        ctx.lineTo(bw * 0.50, bh * 0.44);
        ctx.lineTo(bw * 0.36, bh * 0.44);
        ctx.quadraticCurveTo(0, -bh * 0.14, -bw * 0.36, bh * 0.44);
        ctx.lineTo(-bw * 0.50, bh * 0.44);
        ctx.closePath();
        ctx.fill();

        // 拱券石受光环边（无黑线，靠明暗切面塑形）
        ctx.fillStyle = '#b4ac9b';
        ctx.beginPath();
        ctx.moveTo(-bw * 0.39, bh * 0.42);
        ctx.quadraticCurveTo(0, -bh * 0.20, bw * 0.39, bh * 0.42);
        ctx.lineTo(bw * 0.34, bh * 0.42);
        ctx.quadraticCurveTo(0, -bh * 0.11, -bw * 0.34, bh * 0.42);
        ctx.closePath();
        ctx.fill();

        // 3.4 墨溪木拱桥：温润暗胡桃木桥面 + 木板横纹 + 烟朱木栏杆与桥顶暖灯
        ctx.fillStyle = '#4f3d30';
        ctx.beginPath();
        ctx.moveTo(-bw * 0.52, -bh * 0.24);
        ctx.quadraticCurveTo(0, -bh * 0.74, bw * 0.52, -bh * 0.24);
        ctx.lineTo(bw * 0.52, bh * 0.10);
        ctx.quadraticCurveTo(0, -bh * 0.36, -bw * 0.52, bh * 0.10);
        ctx.closePath();
        ctx.fill();

        // 桥顶受光老木亮脊
        ctx.fillStyle = 'rgba(156, 130, 102, 0.36)';
        ctx.beginPath();
        ctx.moveTo(-bw * 0.28, -bh * 0.40);
        ctx.quadraticCurveTo(0, -bh * 0.64, bw * 0.28, -bh * 0.40);
        ctx.lineTo(bw * 0.22, -bh * 0.18);
        ctx.quadraticCurveTo(0, -bh * 0.38, -bw * 0.22, -bh * 0.18);
        ctx.closePath();
        ctx.fill();

        // 木桥横踏板暗缝
        ctx.fillStyle = 'rgba(28, 22, 18, 0.32)';
        for (let s = -4; s <= 4; s++) {
          const t = s / 4.6;
          const sx = t * bw * 0.47;
          const lift = (1 - t * t) * bh * 0.24;
          const sw = bw * 0.022;
          ctx.beginPath();
          ctx.moveTo(sx - sw, -bh * 0.24 - lift);
          ctx.lineTo(sx + sw * 0.4, -bh * 0.24 - lift);
          ctx.lineTo(sx + sw * 0.7, bh * 0.06 - lift);
          ctx.lineTo(sx - sw * 0.5, bh * 0.06 - lift);
          ctx.closePath();
          ctx.fill();
        }

        // 3.5 前侧烟朱与胡桃木曲栏杆 + 雕花望柱与桥中暖灯
        ctx.fillStyle = 'rgba(32, 22, 18, 0.24)';
        ctx.beginPath();
        ctx.moveTo(-bw * 0.50, bh * 0.04);
        ctx.quadraticCurveTo(0, -bh * 0.42, bw * 0.50, bh * 0.04);
        ctx.lineTo(bw * 0.50, bh * 0.14);
        ctx.quadraticCurveTo(0, -bh * 0.32, -bw * 0.50, bh * 0.14);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#38251e';
        ctx.beginPath();
        ctx.moveTo(-bw * 0.51, -bh * 0.06);
        ctx.quadraticCurveTo(0, -bh * 0.54, bw * 0.51, -bh * 0.06);
        ctx.lineTo(bw * 0.51, bh * 0.09);
        ctx.quadraticCurveTo(0, -bh * 0.37, -bw * 0.51, bh * 0.09);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#6e2d22';
        ctx.beginPath();
        ctx.moveTo(-bw * 0.52, -bh * 0.13);
        ctx.quadraticCurveTo(0, -bh * 0.62, bw * 0.52, -bh * 0.13);
        ctx.lineTo(bw * 0.52, -bh * 0.04);
        ctx.quadraticCurveTo(0, -bh * 0.52, -bw * 0.52, -bh * 0.04);
        ctx.closePath();
        ctx.fill();

        // 前侧 5 座柔墨收分木望柱 + 中柱红灯笼
        for (let k = -2; k <= 2; k++) {
          const t = k / 2.25;
          const px = t * bw * 0.47;
          const archLift = (1 - t * t) * bh * 0.26;
          const py = bh * 0.06 - archLift;
          const pw = Math.max(2.4, bw * 0.024);
          const ph = bh * 0.28;
          const wg = ctx.createLinearGradient(px - pw, py, px + pw, py);
          if (k === -2 || k === 2) {
            wg.addColorStop(0, '#843c2e');
            wg.addColorStop(1, '#4c1f18');
          } else {
            wg.addColorStop(0, '#4c3a30');
            wg.addColorStop(1, '#241b16');
          }
          ctx.fillStyle = wg;
          fillSoftRoundRect2D(ctx, px - pw * 0.9, py - ph, pw * 1.8, ph, pw * 0.4);
          ctx.fillStyle = '#a88852';
          ctx.beginPath();
          ctx.arc(px, py - ph - pw * 0.35, pw * 0.98, 0, Math.PI * 2);
          ctx.fill();
          if (k === 0) {
            if (lanternGlowStamp2d) {
              ctx.save();
              ctx.globalAlpha = 0.72 * bFade;
              ctx.drawImage(lanternGlowStamp2d, px - pw * 5.2, py - ph - pw * 6.2, pw * 10.4, pw * 10.4);
              ctx.restore();
            }
            ctx.fillStyle = '#a83422';
            ctx.beginPath();
            ctx.arc(px, py - ph - pw * 1.4, pw * 1.25, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        ctx.restore();
      }
      ctx.restore();
    }

    /* 2D 秘境疆界淡墨虚环与广域水彩底晕（零每帧 gradient/canvas 分配） */
    function drawTerritoryFrontier2D(ctx, cx, cz, radius, washRgba, strokeRgba, ppu) {
      const p = w2s2D(cx, cz, 0.25, ppu);
      if (p.dz > 96 || p.x < -900 || p.x > width + 900 || p.y < -700 || p.y > height + 700) return;
      const rr = ppu * radius * p.scale;
      const fade = getMistFade2D(p.dz) * (1 - stealthLerp * 0.24);
      if (fade <= 0.02) return;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(1, Y_SQUASH_2D);
      ctx.globalAlpha = fade;
      if (washRgba) {
        ctx.fillStyle = washRgba;
        ctx.beginPath();
        ctx.arc(0, 0, rr * 1.04, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = strokeRgba;
      ctx.lineWidth = Math.max(1.8, ppu * 0.42 * p.scale);
      ctx.setLineDash([Math.max(8, rr * 0.085), Math.max(5, rr * 0.055)]);
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    function drawLandmarkGrounds2D(ctx, ppu) {
      // 0. 七大野外秘境广域宋画矿物水彩底晕与 r=34 断续湿墨疆界环
      drawTerritoryFrontier2D(ctx, 0,   -86, 34, 'rgba(96, 70, 62, 0.16)',  'rgba(92, 46, 38, 0.34)',  ppu);
      drawTerritoryFrontier2D(ctx, 72,  -14, 34, 'rgba(84, 132, 108, 0.17)', 'rgba(42, 92, 70, 0.34)',  ppu);
      drawTerritoryFrontier2D(ctx, -76,  14, 34, 'rgba(66, 114, 130, 0.17)', 'rgba(38, 82, 104, 0.34)', ppu);
      drawTerritoryFrontier2D(ctx, 16,   84, 34, 'rgba(104, 92, 132, 0.16)', 'rgba(76, 52, 108, 0.34)', ppu);
      drawTerritoryFrontier2D(ctx, 88,  -76, 34, 'rgba(148, 76, 56, 0.17)',  'rgba(122, 48, 34, 0.35)', ppu);
      drawTerritoryFrontier2D(ctx, -86, -74, 34, 'rgba(182, 206, 224, 0.22)','rgba(64, 100, 134, 0.35)', ppu);
      drawTerritoryFrontier2D(ctx, -74,  82, 34, 'rgba(68, 134, 116, 0.17)', 'rgba(38, 98, 84, 0.34)',  ppu);

      // 1. 试剑台 (0, 0)：青石太极剑印地雕盘 + 柔化庭院石栏角线 + 一笔破墨禅意圆相
      const sp = w2s2D(0, 0, 0, ppu);
      if (sp.dz < 72 && sp.x > -420 && sp.x < width + 420 && sp.y > -420 && sp.y < height + 420) {
        const sr = ppu * 7.2 * sp.scale;
        const fade = getMistFade2D(sp.dz);
        // 1A. 淡墨阴刻青石太极剑印地雕盘
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.scale(1, Y_SQUASH_2D);
        ctx.globalAlpha = 0.38 * fade;
        ctx.strokeStyle = '#33312c';
        ctx.lineWidth = Math.max(1.4, ppu * 0.12 * sp.scale);
        ctx.beginPath();
        ctx.arc(0, 0, sr * 0.90, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = Math.max(1.0, ppu * 0.08 * sp.scale);
        ctx.beginPath();
        ctx.arc(0, 0, sr * 0.56, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(34, 34, 31, 0.35)';
        ctx.beginPath();
        ctx.arc(0, 0, sr * 0.34, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.arc(0, sr * 0.17, sr * 0.17, Math.PI * 0.5, -Math.PI * 0.5, true);
        ctx.arc(0, -sr * 0.17, sr * 0.17, Math.PI * 0.5, -Math.PI * 0.5, false);
        ctx.closePath();
        ctx.fill();
        // 四角柔墨庭院石栏折角（柔晕投影 + 暖灰笔触 + 圆润石望柱头）
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const br = ppu * 6.55 * sp.scale;
        const bl = ppu * 2.55 * sp.scale;
        const postR = Math.max(1.8, ppu * 0.17 * sp.scale);
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          ctx.strokeStyle = 'rgba(32, 30, 27, 0.22)';
          ctx.lineWidth = Math.max(3.6, ppu * 0.34 * sp.scale);
          ctx.beginPath();
          ctx.moveTo(sx * (br - bl), sz * br);
          ctx.lineTo(sx * br, sz * br);
          ctx.lineTo(sx * br, sz * (br - bl));
          ctx.stroke();

          ctx.strokeStyle = 'rgba(148, 140, 126, 0.64)';
          ctx.lineWidth = Math.max(1.6, ppu * 0.14 * sp.scale);
          ctx.beginPath();
          ctx.moveTo(sx * (br - bl), sz * br);
          ctx.lineTo(sx * br, sz * br);
          ctx.lineTo(sx * br, sz * (br - bl));
          ctx.stroke();

          ctx.fillStyle = 'rgba(182, 174, 158, 0.78)';
          for (const [px, pz] of [[sx * br, sz * br], [sx * (br - bl), sz * br], [sx * br, sz * (br - bl)]]) {
            ctx.beginPath();
            ctx.arc(px, pz, postR, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();

        drawBaguaArray2D(ctx, sp.x, sp.y, sr, sr * Y_SQUASH_2D, clockTime * 0.22, cfgPalette.vfx || '#2b6b5c', arrayPulse);
      }

      // 2. 古剑冢 (0, -86)：焦墨暗赤泼墨古丘 + 飘逸赤墨游雾丝
      const tp = w2s2D(0, -86, 0.55, ppu);
      if (tp.dz < 88 && tp.x > -640 && tp.x < width + 640 && tp.y > -640 && tp.y < height + 640) {
        const tr = ppu * 20.5 * tp.scale;
        const fade = getMistFade2D(tp.dz);
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(tp.x, tp.y);
        ctx.scale(1, Y_SQUASH_2D);
        if (washStampTomb2d) {
          ctx.drawImage(washStampTomb2d, -tr, -tr, tr * 2, tr * 2);
        }
        if (splashInkStamp2d) {
          ctx.globalAlpha = 0.52 * fade;
          ctx.drawImage(splashInkStamp2d, -tr * 0.78, -tr * 0.72, tr * 1.56, tr * 1.44);
        }

        ctx.rotate(clockTime * 0.20);
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(168, 52, 40, ${((0.28 - stealthLerp * 0.14) * fade).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.6, ppu * 0.22 * tp.scale);
        for (let k = 0; k < 3; k++) {
          ctx.save();
          ctx.rotate((Math.PI * 2 * k) / 3);
          ctx.beginPath();
          ctx.moveTo(-tr * 0.44, -tr * 0.18);
          ctx.bezierCurveTo(-tr * 0.12, -tr * 0.58, tr * 0.34, -tr * 0.48, tr * 0.52, -tr * 0.06);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }

      // 3. 幽篁竹海 (72, -14)：石绿青翠多层泼墨晕染 + 青石汀步小径
      const bmp = w2s2D(72, -14, 0.45, ppu);
      if (bmp.dz < 88 && bmp.x > -660 && bmp.x < width + 660 && bmp.y > -660 && bmp.y < height + 660) {
        const br = ppu * 22.0 * bmp.scale;
        const fade = getMistFade2D(bmp.dz);
        ctx.save();
        ctx.translate(bmp.x, bmp.y);
        ctx.scale(1, Y_SQUASH_2D);
        if (splashJadeStamp2d) {
          ctx.globalAlpha = 0.88 * fade;
          ctx.drawImage(splashJadeStamp2d, -br, -br, br * 2, br * 2);
        }
        if (splashCyanStamp2d) {
          ctx.globalAlpha = 0.42 * fade;
          ctx.rotate(0.8);
          ctx.drawImage(splashCyanStamp2d, -br * 0.75, -br * 0.75, br * 1.5, br * 1.5);
        }
        ctx.restore();
        // 蜿蜒水墨青石汀步（柔晕底影 + 渐变圆润石面）
        const stepPts2d = [[-2.4, 1.1], [-3.5, 1.7], [-4.7, 2.0], [-5.9, 1.6], [-7.0, 0.9], [-8.1, 0.4]];
        ctx.save();
        ctx.globalAlpha = 0.85 * fade;
        for (let s = 0; s < stepPts2d.length; s++) {
          const stp = w2s2D(72.3 + stepPts2d[s][0], -13.8 + stepPts2d[s][1], 0.08, ppu);
          const rx = ppu * 0.54 * stp.scale;
          drawSoftInkShadow2D(ctx, stp.x, stp.y + rx * 0.14, rx * 2.5, rx * 1.45, 0.46);
          const stg = ctx.createRadialGradient(stp.x - rx * 0.2, stp.y - rx * 0.12, rx * 0.08, stp.x, stp.y, rx);
          if (s % 2 === 0) {
            stg.addColorStop(0, 'rgba(186, 178, 162, 0.92)');
            stg.addColorStop(0.75, 'rgba(142, 136, 124, 0.82)');
            stg.addColorStop(1, 'rgba(92, 88, 80, 0.35)');
          } else {
            stg.addColorStop(0, 'rgba(148, 142, 130, 0.90)');
            stg.addColorStop(0.75, 'rgba(108, 104, 96, 0.80)');
            stg.addColorStop(1, 'rgba(66, 64, 58, 0.32)');
          }
          ctx.fillStyle = stg;
          ctx.beginPath();
          ctx.ellipse(stp.x, stp.y, rx, rx * 0.56, 0.2 * s, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 3B. 墨溪寒潭 (-76, 14)：幽青冷墨晕染 + 浮水泼墨荷叶与清雅白莲
      const pondP = w2s2D(-76, 14, 0.2, ppu);
      if (pondP.dz < 88 && pondP.x > -640 && pondP.x < width + 640 && pondP.y > -640 && pondP.y < height + 640) {
        const fade = getMistFade2D(pondP.dz);
        if (splashCyanStamp2d) {
          const sr = ppu * 21.0 * pondP.scale;
          ctx.save();
          ctx.translate(pondP.x, pondP.y);
          ctx.scale(1, Y_SQUASH_2D);
          ctx.globalAlpha = 0.56 * fade;
          ctx.drawImage(splashCyanStamp2d, -sr, -sr, sr * 2, sr * 2);
          ctx.restore();
        }
        const padSpecs2d = [
          [-2.8, -1.6, 1.0, true], [-1.6, -2.5, 0.8, false], [2.4, -2.2, 0.95, true],
          [-3.4, 1.4, 0.9, false], [-2.1, 2.7, 1.1, true], [2.9, 1.3, 0.82, true], [0.2, -0.6, 0.88, true],
        ];
        ctx.save();
        ctx.globalAlpha = 0.90 * fade;
        for (let i = 0; i < padSpecs2d.length; i++) {
          const ps = padSpecs2d[i];
          const lp = w2s2D(-76 + ps[0], 14 + ps[1], 0.22, ppu);
          const rr = ppu * 0.72 * ps[2] * lp.scale;
          ctx.save();
          ctx.translate(lp.x, lp.y + Math.sin(clockTime * 1.5 + i) * 1.2);
          ctx.scale(1, Y_SQUASH_2D);
          ctx.fillStyle = i % 2 === 0 ? '#2f5848' : '#3d6d5a';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, rr, 0.3 + i, Math.PI * 2 - 0.3 + i);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(20, 34, 28, 0.52)';
          ctx.lineWidth = Math.max(0.8, lp.scale);
          ctx.stroke();
          if (ps[3]) {
            ctx.fillStyle = '#efe5d6';
            ctx.beginPath();
            ctx.arc(0, -rr * 0.12, rr * 0.30, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
        ctx.restore();
      }

      // 4. 太虚石阵 (16, 84)：玄紫破墨禅意法阵 + 同心淡墨环 + 中心缓缓自转太虚石罗盘
      const plp = w2s2D(16, 84, 0.42, ppu);
      if (plp.dz < 88 && plp.x > -640 && plp.x < width + 640 && plp.y > -640 && plp.y < height + 640) {
        const pr = ppu * 18.0 * plp.scale;
        const fade = getMistFade2D(plp.dz);
        ctx.save();
        ctx.translate(plp.x, plp.y);
        ctx.scale(1, Y_SQUASH_2D);
        ctx.rotate(clockTime * 0.09);
        if (calligraphyPillarsStamp2d) {
          ctx.globalAlpha = 0.88 * fade;
          ctx.drawImage(calligraphyPillarsStamp2d, -pr, -pr, pr * 2, pr * 2);
        }
        // 中央旋转雕石罗盘
        ctx.rotate(clockTime * 0.14);
        ctx.globalAlpha = 0.56 * fade;
        ctx.fillStyle = '#474250';
        ctx.beginPath();
        ctx.arc(0, 0, pr * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#d4b364';
        ctx.lineWidth = Math.max(1.2, ppu * 0.10 * plp.scale);
        ctx.beginPath();
        ctx.arc(0, 0, pr * 0.21, 0, Math.PI * 2);
        ctx.stroke();
        for (let k = 0; k < 8; k++) {
          const a = (Math.PI * 2 * k) / 8;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * pr * 0.11, Math.sin(a) * pr * 0.11);
          ctx.lineTo(Math.cos(a) * pr * 0.20, Math.sin(a) * pr * 0.20);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4B. 落霞赤谷 (88, -76)：朱砂余烬大地泼墨
      const crp = w2s2D(88, -76, 0.50, ppu);
      if (crp.dz < 88 && crp.x > -640 && crp.x < width + 640 && crp.y > -640 && crp.y < height + 640) {
        const cr = ppu * 21.0 * crp.scale;
        const fade = getMistFade2D(crp.dz);
        ctx.save();
        ctx.translate(crp.x, crp.y);
        ctx.scale(1, Y_SQUASH_2D);
        if (washStampRed2d) {
          ctx.globalAlpha = 0.84 * fade;
          ctx.drawImage(washStampRed2d, -cr, -cr, cr * 2, cr * 2);
        }
        ctx.strokeStyle = `rgba(210, 88, 48, ${(0.34 * fade).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.8, ppu * 0.24 * crp.scale);
        ctx.beginPath();
        ctx.arc(0, 0, cr * 0.42, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 4C. 玄霜雪峰 (-86, -74)：苍蓝冰霜雪域
      const frp = w2s2D(-86, -74, 0.65, ppu);
      if (frp.dz < 88 && frp.x > -640 && frp.x < width + 640 && frp.y > -640 && frp.y < height + 640) {
        const fr = ppu * 21.5 * frp.scale;
        const fade = getMistFade2D(frp.dz);
        ctx.save();
        ctx.translate(frp.x, frp.y);
        ctx.scale(1, Y_SQUASH_2D);
        ctx.fillStyle = `rgba(202, 222, 236, ${(0.48 * fade).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, fr * 0.80, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(116, 158, 192, ${(0.36 * fade).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.6, ppu * 0.18 * frp.scale);
        ctx.beginPath();
        ctx.arc(0, 0, fr * 0.56, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 4D. 青莲秘境 (-74, 82)：翡翠灵池
      const ltp = w2s2D(-74, 82, 0.36, ppu);
      if (ltp.dz < 88 && ltp.x > -640 && ltp.x < width + 640 && ltp.y > -640 && ltp.y < height + 640) {
        const lr = ppu * 21.0 * ltp.scale;
        const fade = getMistFade2D(ltp.dz);
        ctx.save();
        ctx.translate(ltp.x, ltp.y);
        ctx.scale(1, Y_SQUASH_2D);
        if (splashJadeStamp2d) {
          ctx.globalAlpha = 0.88 * fade;
          ctx.drawImage(splashJadeStamp2d, -lr, -lr, lr * 2, lr * 2);
        }
        ctx.fillStyle = `rgba(56, 122, 102, ${(0.34 * fade).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, lr * 0.52, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 5. 雅致淡墨地标题款（现代中文无衬线字体，透视缩放与淡雾渐隐）
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < LANDMARKS.length; i++) {
        const lm = LANDMARKS[i];
        const lp = w2s2D(lm.x, lm.z + (lm.id === 'sanctum' ? 9.6 : 8.8), 0, ppu);
        if (lp.dz > 88 || lp.x < -120 || lp.x > width + 120 || lp.y < -60 || lp.y > height + 60) continue;
        const fade = getMistFade2D(lp.dz);
        const fz = Math.max(12, Math.min(23, Math.round(ppu * 0.60 * lp.scale)));
        ctx.font = `italic 600 ${fz}px ${INK_CALLIGRAPHY_FONT}`;
        ctx.shadowColor = 'rgba(244, 239, 228, 0.85)';
        ctx.shadowBlur = 6;
        ctx.fillStyle = `rgba(38, 32, 26, ${(0.54 * fade).toFixed(3)})`;
        ctx.fillText(`· ${lm.name} ·`, lp.x, lp.y);
      }
      ctx.restore();
    }

    function drawProp2D(ctx, p, ppu) {
      const pos = w2s2D(p.x, p.z, p.y, ppu);
      if (pos.dz > 72 || pos.x < -240 || pos.x > width + 240 || pos.y < -280 || pos.y > height + 220) return;

      const ps = pos.scale;
      const ppuS = ppu * ps;
      const fade = getMistFade2D(pos.dz);

      if (p.kind === 'lantern') {
        const sc = ppuS * 0.114;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);
        // 泼墨底座柔影
        if (splashInkStamp2d) {
          ctx.save();
          ctx.globalAlpha = 0.34 * fade;
          ctx.drawImage(splashInkStamp2d, -16 * sc, -6 * sc, 32 * sc, 15 * sc);
          ctx.restore();
        }

        // 立体三阶受光古石底座与纤秀弧曲石柱（暖宣石受光面 / 中性青石 / 黛墨背光面，零硬黑线）
        ctx.fillStyle = '#c4baa6';
        ctx.beginPath();
        ctx.moveTo(-6.0 * sc, 1.2 * sc);
        ctx.quadraticCurveTo(-4.4 * sc, -1.6 * sc, -3.1 * sc, -3.0 * sc);
        ctx.quadraticCurveTo(-2.6 * sc, -8.5 * sc, -2.1 * sc, -13.8 * sc);
        ctx.quadraticCurveTo(0, -14.8 * sc, 2.2 * sc, -13.8 * sc);
        ctx.quadraticCurveTo(2.8 * sc, -8.5 * sc, 3.2 * sc, -3.0 * sc);
        ctx.quadraticCurveTo(4.6 * sc, -1.6 * sc, 6.0 * sc, 1.2 * sc);
        ctx.quadraticCurveTo(0, 2.8 * sc, -6.0 * sc, 1.2 * sc);
        ctx.closePath();
        ctx.fill();

        // 左侧受光暖宣石高光面
        ctx.fillStyle = 'rgba(246, 239, 224, 0.56)';
        ctx.beginPath();
        ctx.moveTo(-5.4 * sc, 0.8 * sc);
        ctx.quadraticCurveTo(-3.1 * sc, -6.4 * sc, -1.9 * sc, -13.6 * sc);
        ctx.lineTo(-0.2 * sc, -14.0 * sc);
        ctx.quadraticCurveTo(-0.8 * sc, -6.4 * sc, -1.0 * sc, 1.6 * sc);
        ctx.closePath();
        ctx.fill();

        // 右侧背光深青墨石影面
        ctx.fillStyle = 'rgba(46, 48, 52, 0.42)';
        ctx.beginPath();
        ctx.moveTo(0.3 * sc, -13.8 * sc);
        ctx.quadraticCurveTo(2.6 * sc, -6.8 * sc, 5.4 * sc, 0.9 * sc);
        ctx.quadraticCurveTo(2.0 * sc, 2.2 * sc, 0.3 * sc, 1.6 * sc);
        ctx.closePath();
        ctx.fill();

        // 暖光灯笼柔晕
        const glow = (0.82 + Math.sin(clockTime * 3.1 + p.phase) * 0.14) * fade;
        if (lanternGlowStamp2d) {
          ctx.save();
          ctx.globalAlpha = glow;
          ctx.drawImage(lanternGlowStamp2d, -26 * sc, -42 * sc, 52 * sc, 52 * sc);
          ctx.restore();
        }

        // 温润宣纸灯笼火窗（内芯亮金 + 外层琥珀暖光）
        ctx.fillStyle = 'rgba(248, 198, 102, 0.92)';
        ctx.beginPath();
        ctx.moveTo(-4.2 * sc, -13.6 * sc);
        ctx.quadraticCurveTo(-5.2 * sc, -17.4 * sc, -4.4 * sc, -21.0 * sc);
        ctx.quadraticCurveTo(0, -22.0 * sc, 4.4 * sc, -21.0 * sc);
        ctx.quadraticCurveTo(5.2 * sc, -17.4 * sc, 4.2 * sc, -13.6 * sc);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 246, 206, 0.92)';
        ctx.beginPath();
        ctx.ellipse(-0.5 * sc, -17.3 * sc, 2.4 * sc, 2.9 * sc, 0, 0, Math.PI * 2);
        ctx.fill();

        // 优雅起翘飞檐黛瓦顶（阴影底檐 + 柔曲翘角青黛瓦坡 + 宝珠顶）
        ctx.fillStyle = 'rgba(24, 38, 38, 0.88)';
        ctx.beginPath();
        ctx.moveTo(-13.6 * sc, -19.6 * sc);
        ctx.quadraticCurveTo(0, -22.8 * sc, 13.6 * sc, -19.6 * sc);
        ctx.quadraticCurveTo(0, -17.8 * sc, -13.6 * sc, -19.6 * sc);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(50, 74, 70, 0.94)';
        ctx.beginPath();
        ctx.moveTo(-14.0 * sc, -19.8 * sc);
        ctx.bezierCurveTo(-7.2 * sc, -21.4 * sc, -3.2 * sc, -25.6 * sc, 0, -29.6 * sc);
        ctx.bezierCurveTo(3.2 * sc, -25.6 * sc, 7.2 * sc, -21.4 * sc, 14.0 * sc, -19.8 * sc);
        ctx.quadraticCurveTo(0, -22.2 * sc, -14.0 * sc, -19.8 * sc);
        ctx.closePath();
        ctx.fill();

        // 左瓦坡受光石青高光面
        ctx.fillStyle = 'rgba(142, 178, 170, 0.38)';
        ctx.beginPath();
        ctx.moveTo(-12.2 * sc, -20.2 * sc);
        ctx.bezierCurveTo(-6.2 * sc, -22.0 * sc, -2.6 * sc, -25.4 * sc, 0, -29.0 * sc);
        ctx.quadraticCurveTo(-1.2 * sc, -24.0 * sc, -2.0 * sc, -21.0 * sc);
        ctx.closePath();
        ctx.fill();

        // 屋顶石珠
        ctx.fillStyle = '#c8b896';
        ctx.beginPath();
        ctx.arc(0, -30.5 * sc, 1.7 * sc, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'monolith') {
        const sc = ppuS * 0.98;
        const h = p.h * sc;
        const w = p.w * sc;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);
        // 泼墨雾底
        if (splashInkStamp2d) {
          ctx.save();
          ctx.globalAlpha = 0.56 * fade;
          ctx.drawImage(splashInkStamp2d, -w * 1.55, -w * 0.58, w * 3.1, w * 1.32);
          ctx.restore();
        }

        ctx.rotate(p.tilt);
        // 3 阶体积感风化剑峰石碑（中灰墨体 + 受光淡石脊 + 深黛暗影面，零细黑框）
        ctx.fillStyle = 'rgba(64, 62, 66, 0.92)';
        ctx.beginPath();
        ctx.moveTo(-w * 0.72, 2);
        ctx.bezierCurveTo(-w * 0.66, -h * 0.44, -w * 0.36, -h * 0.80, -w * 0.06, -h * 1.06);
        ctx.bezierCurveTo(w * 0.24, -h * 0.78, w * 0.56, -h * 0.42, w * 0.66, 2);
        ctx.quadraticCurveTo(0, w * 0.20, -w * 0.72, 2);
        ctx.closePath();
        ctx.fill();

        // 左受光暖石脊面
        ctx.fillStyle = 'rgba(176, 174, 166, 0.42)';
        ctx.beginPath();
        ctx.moveTo(-w * 0.56, -h * 0.08);
        ctx.bezierCurveTo(-w * 0.50, -h * 0.48, -w * 0.28, -h * 0.80, -w * 0.06, -h * 1.03);
        ctx.quadraticCurveTo(w * 0.06, -h * 0.52, -w * 0.02, -h * 0.04);
        ctx.closePath();
        ctx.fill();

        // 右背光深墨岩面
        ctx.fillStyle = 'rgba(26, 26, 32, 0.50)';
        ctx.beginPath();
        ctx.moveTo(-w * 0.02, -h * 0.98);
        ctx.bezierCurveTo(w * 0.24, -h * 0.72, w * 0.52, -h * 0.38, w * 0.62, 2);
        ctx.lineTo(w * 0.04, 2);
        ctx.quadraticCurveTo(w * 0.12, -h * 0.48, -w * 0.02, -h * 0.98);
        ctx.closePath();
        ctx.fill();

        // 暗赤灵脉发光裂纹（宽晕+亮芯）
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(196, 62, 42, 0.28)';
        ctx.lineWidth = Math.max(2.6, w * 0.18);
        ctx.beginPath();
        ctx.moveTo(-w * 0.08, -h * 0.84);
        ctx.quadraticCurveTo(w * 0.14, -h * 0.52, -w * 0.05, -h * 0.20);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(232, 92, 62, 0.72)';
        ctx.lineWidth = Math.max(1.0, w * 0.065);
        ctx.beginPath();
        ctx.moveTo(-w * 0.08, -h * 0.84);
        ctx.quadraticCurveTo(w * 0.14, -h * 0.52, -w * 0.05, -h * 0.20);
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'tomb_sword') {
        const sc = ppuS * p.sc * 0.98;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);
        if (splashInkStamp2d) {
          ctx.save();
          ctx.globalAlpha = 0.62 * fade;
          ctx.drawImage(splashInkStamp2d, -sc * 2.0, -sc * 0.76, sc * 4.0, sc * 1.65);
          ctx.restore();
        }
        // 层叠剑冢乱石基座（倾插剑锋深嵌于斧劈墨石冢中）
        ctx.fillStyle = '#292729';
        ctx.beginPath();
        ctx.moveTo(-sc * 1.32, sc * 0.24);
        ctx.lineTo(-sc * 0.85, -sc * 0.56);
        ctx.lineTo(-sc * 0.12, -sc * 0.34);
        ctx.lineTo(sc * 0.48, -sc * 0.64);
        ctx.lineTo(sc * 1.28, sc * 0.22);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#4e4a49';
        ctx.beginPath();
        ctx.moveTo(-sc * 0.96, sc * 0.22);
        ctx.lineTo(-sc * 0.52, -sc * 0.42);
        ctx.lineTo(sc * 0.18, -sc * 0.22);
        ctx.lineTo(sc * 0.68, sc * 0.24);
        ctx.closePath();
        ctx.fill();

        ctx.rotate(p.tilt);
        // 3D 斜面风化太古巨剑（左受光青白剑面 + 右暗墨剑面 + 亮脊）
        ctx.fillStyle = '#484a50';
        ctx.beginPath();
        ctx.moveTo(-sc * 0.34, 2);
        ctx.quadraticCurveTo(-sc * 0.46, -sc * 1.8, -sc * 0.50, -sc * 3.72);
        ctx.quadraticCurveTo(0, -sc * 3.88, sc * 0.50, -sc * 3.72);
        ctx.quadraticCurveTo(sc * 0.42, -sc * 1.8, sc * 0.34, 2);
        ctx.closePath();
        ctx.fill();

        // 左受光青石古刃面
        ctx.fillStyle = 'rgba(196, 206, 200, 0.44)';
        ctx.beginPath();
        ctx.moveTo(-sc * 0.32, 0);
        ctx.quadraticCurveTo(-sc * 0.44, -sc * 1.8, -sc * 0.48, -sc * 3.70);
        ctx.lineTo(0, -sc * 3.76);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();

        // 右暗面深墨
        ctx.fillStyle = 'rgba(24, 26, 32, 0.46)';
        ctx.beginPath();
        ctx.moveTo(0, -sc * 3.76);
        ctx.lineTo(sc * 0.48, -sc * 3.70);
        ctx.quadraticCurveTo(sc * 0.40, -sc * 1.8, sc * 0.32, 0);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();

        // 剑脊古银光棱
        ctx.strokeStyle = 'rgba(232, 236, 228, 0.45)';
        ctx.lineWidth = Math.max(1.0, sc * 0.06);
        ctx.beginPath();
        ctx.moveTo(0, -sc * 0.15);
        ctx.lineTo(0, -sc * 3.68);
        ctx.stroke();

        // 立体青铜飞翼古护手（亮顶+暗底）
        ctx.fillStyle = '#8b6634';
        ctx.beginPath();
        ctx.moveTo(-sc * 1.18, -sc * 3.60);
        ctx.quadraticCurveTo(-sc * 0.56, -sc * 4.22, 0, -sc * 4.04);
        ctx.quadraticCurveTo(sc * 0.56, -sc * 4.22, sc * 1.18, -sc * 3.60);
        ctx.quadraticCurveTo(0, -sc * 3.80, -sc * 1.18, -sc * 3.60);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(232, 194, 114, 0.58)';
        ctx.beginPath();
        ctx.moveTo(-sc * 1.04, -sc * 3.66);
        ctx.quadraticCurveTo(-sc * 0.48, -sc * 4.18, 0, -sc * 4.02);
        ctx.quadraticCurveTo(sc * 0.48, -sc * 4.12, sc * 0.92, -sc * 3.72);
        ctx.quadraticCurveTo(0, -sc * 3.92, -sc * 1.04, -sc * 3.66);
        ctx.closePath();
        ctx.fill();

        // 剑柄与双面古铜剑首
        ctx.strokeStyle = 'rgba(66, 52, 40, 0.94)';
        ctx.lineWidth = Math.max(2.6, sc * 0.30);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -sc * 4.02);
        ctx.quadraticCurveTo(sc * 0.05, -sc * 4.58, 0, -sc * 5.06);
        ctx.stroke();

        ctx.fillStyle = '#9e7434';
        ctx.beginPath();
        ctx.arc(0, -sc * 5.16, sc * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ebd088';
        ctx.beginPath();
        ctx.arc(-sc * 0.07, -sc * 5.22, sc * 0.11, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'bamboo') {
        const sway = Math.sin(clockTime * 1.55 + p.phase) * p.amp;
        const h = p.h * ppuS * 0.94;
        const bend1 = (p.lean + sway * 0.65) * h * 0.72;
        const bend2 = (p.lean + sway) * h * 1.68;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);
        // 竹根淡墨晕影
        ctx.fillStyle = 'rgba(26, 54, 44, 0.16)';
        ctx.beginPath();
        ctx.ellipse(0, 1, ppuS * 0.46, ppuS * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();

        // 书法 S 曲渐变粗细竹竿（受光青翠+背光黛绿）
        ctx.lineCap = 'round';
        const segs = 5;
        let px = 0, py = 0;
        for (let s = 1; s <= segs; s++) {
          const t0 = (s - 1) / segs;
          const t1 = s / segs;
          const x1 = 2 * (1 - t1) * t1 * bend1 + t1 * t1 * bend2;
          const y1 = -h * t1;
          const tm = (t0 + t1) * 0.5;
          const mx = 2 * (1 - tm) * tm * bend1 + tm * tm * bend2;
          const my = -h * tm;
          const lw = Math.max(1.0, ppuS * (0.16 - t1 * 0.08));
          ctx.strokeStyle = s % 2 === 0 ? 'rgba(43, 56, 50, 0.88)' : 'rgba(30, 40, 36, 0.92)';
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.quadraticCurveTo(mx, my, x1, y1);
          ctx.stroke();

          // 柔和受光淡墨竹青亮丝
          ctx.strokeStyle = 'rgba(116, 134, 124, 0.28)';
          ctx.lineWidth = Math.max(0.6, lw * 0.34);
          ctx.beginPath();
          ctx.moveTo(px - lw * 0.22, py);
          ctx.quadraticCurveTo(mx - lw * 0.22, my, x1 - lw * 0.22, y1);
          ctx.stroke();

          // 柔和竹节弧点
          if (s < segs) {
            ctx.strokeStyle = 'rgba(20, 28, 25, 0.72)';
            ctx.lineWidth = Math.max(0.9, lw * 0.52);
            ctx.beginPath();
            ctx.moveTo(x1 - lw * 0.85, y1 + 0.5);
            ctx.quadraticCurveTo(x1, y1 - 1.2 * ps, x1 + lw * 0.85, y1 + 0.5);
            ctx.stroke();
          }

          // 「个/介」字郑板桥水墨竹叶簇
          if (s >= 2) {
            const side = s % 2 === 0 ? 1 : -1;
            const leafCols = ['rgba(29, 36, 32, 0.90)', 'rgba(52, 66, 59, 0.82)', 'rgba(75, 92, 83, 0.64)'];
            for (let lf = 0; lf < 3; lf++) {
              const la = side * (0.34 + lf * 0.36) + sway * 2.1;
              const ll = ppuS * (0.96 + lf * 0.22) * (1.12 - t1 * 0.28);
              ctx.save();
              ctx.translate(x1, y1);
              ctx.rotate(la);
              ctx.fillStyle = leafCols[lf];
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.bezierCurveTo(side * ll * 0.28, -ll * 0.22, side * ll * 0.72, -ll * 0.14, side * ll, ll * 0.08);
              ctx.bezierCurveTo(side * ll * 0.66, ll * 0.12, side * ll * 0.26, ll * 0.12, 0, 0);
              ctx.fill();
              ctx.restore();
            }
          }
          px = x1;
          py = y1;
        }
        ctx.restore();
      } else if (p.kind === 'rock') {
        const rx = p.sx * ppuS * 0.98;
        const ry = p.sy * ppuS * 0.82;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);
        if (splashInkStamp2d) {
          ctx.save();
          ctx.globalAlpha = 0.40 * fade;
          ctx.drawImage(splashInkStamp2d, -rx * 1.4, -ry * 0.42, rx * 2.8, ry * 0.96);
          ctx.restore();
        }
        // 体积感三阶松烟泼墨太湖奇石（受光淡宣青 / 中调松烟黛 / 背光焦墨岩腹 + 斧劈皴墨脊）
        ctx.fillStyle = 'rgba(40, 52, 49, 0.94)';
        ctx.beginPath();
        ctx.moveTo(-rx, 2);
        ctx.bezierCurveTo(-rx * 0.94, -ry * 0.80, -rx * 0.42, -ry * 1.22, -rx * 0.08, -ry * 1.08);
        ctx.bezierCurveTo(rx * 0.36, -ry * 0.96, rx * 0.88, -ry * 0.58, rx, 2);
        ctx.quadraticCurveTo(0, ry * 0.18, -rx, 2);
        ctx.closePath();
        ctx.fill();

        // 受光顶脊面
        ctx.fillStyle = 'rgba(182, 198, 190, 0.38)';
        ctx.beginPath();
        ctx.moveTo(-rx * 0.74, -ry * 0.36);
        ctx.bezierCurveTo(-rx * 0.62, -ry * 0.92, -rx * 0.22, -ry * 1.16, rx * 0.12, -ry * 0.66);
        ctx.quadraticCurveTo(-rx * 0.24, -ry * 0.26, -rx * 0.74, -ry * 0.36);
        ctx.closePath();
        ctx.fill();

        // 背光焦墨岩腹
        ctx.fillStyle = 'rgba(18, 25, 25, 0.68)';
        ctx.beginPath();
        ctx.moveTo(rx * 0.08, -ry * 0.82);
        ctx.bezierCurveTo(rx * 0.52, -ry * 0.74, rx * 0.88, -ry * 0.42, rx * 0.96, 2);
        ctx.quadraticCurveTo(rx * 0.32, ry * 0.16, -rx * 0.06, 1);
        ctx.closePath();
        ctx.fill();

        // 焦墨勾勒石棱
        ctx.strokeStyle = 'rgba(20, 26, 25, 0.52)';
        ctx.lineWidth = Math.max(1.0, 1.3 * ps);
        ctx.beginPath();
        ctx.moveTo(-rx * 0.86, -ry * 0.22);
        ctx.bezierCurveTo(-rx * 0.56, -ry * 0.98, -rx * 0.14, -ry * 1.18, rx * 0.32, -ry * 0.86);
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'willow') {
        const sc = ppuS * 1.04;
        const sway = Math.sin(clockTime * 1.55 + p.phase) * 0.22;
        const lean = p.lean || 0.22;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);

        // 1. 溪畔柔墨树影与湿苔底晕
        if (splashJadeStamp2d) {
          ctx.save();
          ctx.globalAlpha = 0.40 * fade;
          ctx.drawImage(splashJadeStamp2d, -sc * 2.35, -sc * 0.68, sc * 4.7, sc * 1.65);
          ctx.restore();
        }
        if (splashInkStamp2d) {
          ctx.save();
          ctx.globalAlpha = 0.28 * fade;
          ctx.drawImage(splashInkStamp2d, -sc * 1.65, -sc * 0.42, sc * 3.3, sc * 1.05);
          ctx.restore();
        }

        // 2. 婀娜倾垂的渐变粗细水墨古柳干（体积实心墨笔，非单调褐色木棍！）
        const topX = lean * sc * 3.45;
        const topY = -sc * 3.55;
        ctx.fillStyle = '#3b332b';
        ctx.beginPath();
        ctx.moveTo(-sc * 0.36, sc * 0.08);
        ctx.bezierCurveTo(lean * sc * 1.6 - sc * 0.22, -sc * 1.15, lean * sc * 0.9 - sc * 0.14, -sc * 2.35, topX - sc * 0.11, topY);
        ctx.lineTo(topX + sc * 0.13, topY + sc * 0.06);
        ctx.bezierCurveTo(lean * sc * 1.3 + sc * 0.18, -sc * 2.25, lean * sc * 2.4 + sc * 0.24, -sc * 1.05, sc * 0.42, sc * 0.08);
        ctx.quadraticCurveTo(0, sc * 0.22, -sc * 0.36, sc * 0.08);
        ctx.closePath();
        ctx.fill();

        // 树干左侧受光枯苔赭灰面
        ctx.fillStyle = 'rgba(138, 126, 102, 0.48)';
        ctx.beginPath();
        ctx.moveTo(-sc * 0.28, 0);
        ctx.bezierCurveTo(lean * sc * 1.5 - sc * 0.16, -sc * 1.15, lean * sc * 0.9 - sc * 0.10, -sc * 2.35, topX - sc * 0.08, topY);
        ctx.lineTo(topX + sc * 0.01, topY + sc * 0.04);
        ctx.bezierCurveTo(lean * sc * 1.0, -sc * 2.25, lean * sc * 1.75, -sc * 1.10, -sc * 0.02, sc * 0.05);
        ctx.closePath();
        ctx.fill();

        // 舒展双股柳枝干
        ctx.strokeStyle = 'rgba(54, 46, 38, 0.84)';
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(2.0, sc * 0.15);
        ctx.beginPath();
        ctx.moveTo(topX * 0.72, topY * 0.78);
        ctx.quadraticCurveTo(topX - sc * 0.75, topY - sc * 0.22, topX - sc * 1.55, topY + sc * 0.22);
        ctx.moveTo(topX * 0.84, topY * 0.88);
        ctx.quadraticCurveTo(topX + sc * 0.82, topY - sc * 0.38, topX + sc * 1.62, topY + sc * 0.08);
        ctx.stroke();

        // 3. 后层轻盈泼墨柳云团（饱满烟柳水彩云冠，自然过渡至垂柳丝幕）
        const wCloud = willowCloudStamp2d || pineCloudJade2d;
        const canopyLayers = [
          { x: topX - sc * 1.48, y: topY + sc * 0.24, w: sc * 3.5, h: sc * 2.15, stamp: pineCloudJade2d, a: 0.56 },
          { x: topX + sc * 1.48, y: topY + sc * 0.14, w: sc * 3.6, h: sc * 2.20, stamp: wCloud, a: 0.66 },
          { x: topX - sc * 0.20, y: topY - sc * 0.42, w: sc * 4.5, h: sc * 2.55, stamp: wCloud, a: 0.74 },
          { x: topX + sc * 0.45, y: topY - sc * 0.64, w: sc * 3.3, h: sc * 1.95, stamp: pineCloudJade2d, a: 0.52 },
        ];
        for (let k = 0; k < canopyLayers.length; k++) {
          const cl = canopyLayers[k];
          if (cl.stamp) {
            ctx.save();
            ctx.globalAlpha = cl.a * fade;
            ctx.drawImage(cl.stamp, cl.x - cl.w * 0.5, cl.y - cl.h * 0.5, cl.w, cl.h);
            ctx.restore();
          }
        }

        // 4. 轻柔水墨垂柳丝幕（13 缕错落渐变透明柔弧柳蔓 + 拂风柳叶点染，彻底告别僵硬蜘蛛腿细线！）
        ctx.lineCap = 'round';
        for (let f = -6; f <= 6; f++) {
          const u = f / 6;
          const fx = topX + u * sc * 1.95;
          const fy = topY - sc * 0.32 + (u * u) * sc * 0.60;
          const len = sc * (2.20 + (1 - Math.abs(u)) * 1.08 + ((Math.abs(f * 3) % 3) * 0.22));
          const phaseW = Math.sin(clockTime * 1.75 + p.phase + f * 0.58);
          const windX = (sway + phaseW * 0.15 + lean * 0.42) * sc * 2.25;
          const cx1 = fx + u * sc * 0.38 + windX * 0.36;
          const cy1 = fy + len * 0.36;
          const cx2 = fx + u * sc * 0.48 + windX * 0.88;
          const cy2 = fy + len * 0.72;
          const ex = fx + u * sc * 0.30 + windX * 1.28;
          const ey = fy + len;

          // 外层淡烟绿柔墨柳帘晕
          ctx.strokeStyle = f % 2 === 0
            ? `rgba(82, 148, 112, ${(0.28 * fade).toFixed(3)})`
            : `rgba(116, 174, 134, ${(0.22 * fade).toFixed(3)})`;
          ctx.lineWidth = Math.max(3.0, sc * 0.28);
          ctx.beginPath();
          ctx.moveTo(fx, fy);
          ctx.bezierCurveTo(cx1, cy1, cx2, cy2, ex, ey);
          ctx.stroke();

          // 内层纤柔水墨青绿柳丝
          ctx.strokeStyle = f % 3 === 0
            ? `rgba(42, 98, 76, ${(0.40 * fade).toFixed(3)})`
            : `rgba(68, 134, 98, ${(0.34 * fade).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.95, sc * 0.08);
          ctx.beginPath();
          ctx.moveTo(fx, fy);
          ctx.bezierCurveTo(cx1, cy1, cx2, cy2, ex, ey);
          ctx.stroke();

          // 沿垂柳自然点染 4 簇写意柳叶滴墨
          const leafFill = f % 2 === 0 ? 'rgba(54, 118, 86, 0.44)' : 'rgba(104, 164, 124, 0.40)';
          ctx.fillStyle = leafFill;
          for (let lv = 1; lv <= 4; lv++) {
            const t = lv * 0.21;
            const mt = 1 - t;
            const lx = mt * mt * mt * fx + 3 * mt * mt * t * cx1 + 3 * mt * t * t * cx2 + t * t * t * ex;
            const ly = mt * mt * mt * fy + 3 * mt * mt * t * cy1 + 3 * mt * t * t * cy2 + t * t * t * ey;
            const lr = sc * (0.21 - t * 0.06);
            ctx.beginPath();
            ctx.ellipse(lx, ly, lr * 0.58, lr * 1.48, (windX * 0.012) + (lv % 2 === 0 ? 0.24 : -0.24), 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 5. 前层受光轻盈嫩绿云顶（点亮烟柳立体层次）
        if (wCloud) {
          ctx.save();
          ctx.globalAlpha = 0.56 * fade;
          ctx.drawImage(wCloud, topX - sc * 1.75, topY - sc * 1.25, sc * 3.5, sc * 1.95);
          ctx.restore();
        }
        ctx.restore();
      } else if (p.kind === 'pine') {
        const sc = ppuS * p.sc * 0.98;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);
        if (splashInkStamp2d) {
          ctx.save();
          ctx.globalAlpha = 0.38 * fade;
          ctx.drawImage(splashInkStamp2d, -sc * 2.2, -sc * 0.68, sc * 4.4, sc * 1.56);
          ctx.restore();
        }

        // 体积感遒劲 S 曲松烟苍松古干（实心焦墨树干 + 左受光枯灰皮 + 右浓墨背光）
        const topX = p.lean * sc * 2.7;
        const topY = -sc * 3.95;
        ctx.fillStyle = '#25211d';
        ctx.beginPath();
        ctx.moveTo(-sc * 0.34, sc * 0.06);
        ctx.bezierCurveTo(p.lean * sc * 2.5 - sc * 0.24, -sc * 1.25, -p.lean * sc * 0.7 - sc * 0.16, -sc * 2.45, topX - sc * 0.13, topY);
        ctx.lineTo(topX + sc * 0.14, topY + sc * 0.05);
        ctx.bezierCurveTo(-p.lean * sc * 0.4 + sc * 0.18, -sc * 2.40, p.lean * sc * 3.0 + sc * 0.24, -sc * 1.20, sc * 0.38, sc * 0.06);
        ctx.quadraticCurveTo(0, sc * 0.18, -sc * 0.34, sc * 0.06);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(134, 118, 96, 0.45)';
        ctx.beginPath();
        ctx.moveTo(-sc * 0.26, 0);
        ctx.bezierCurveTo(p.lean * sc * 2.4 - sc * 0.18, -sc * 1.25, -p.lean * sc * 0.65 - sc * 0.12, -sc * 2.45, topX - sc * 0.10, topY);
        ctx.lineTo(topX, topY + sc * 0.04);
        ctx.bezierCurveTo(-p.lean * sc * 0.55, -sc * 2.40, p.lean * sc * 2.55, -sc * 1.22, -sc * 0.02, sc * 0.04);
        ctx.closePath();
        ctx.fill();

        // 虬曲松枝
        ctx.strokeStyle = 'rgba(56, 48, 40, 0.90)';
        ctx.lineWidth = Math.max(2.0, sc * 0.18);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(topX * 0.55, topY * 0.68);
        ctx.quadraticCurveTo(topX - sc * 0.65, topY * 0.76, topX - sc * 1.42, topY + sc * 0.52);
        ctx.moveTo(topX * 0.76, topY * 0.82);
        ctx.quadraticCurveTo(topX + sc * 0.65, topY * 0.90, topX + sc * 1.36, topY + sc * 0.28);
        ctx.stroke();

        // 五层泼墨松云冠印章（浓墨底冠 + 石绿中冠 + 淡青受光顶冠）
        const clouds = [
          { x: topX - sc * 1.22, y: topY + sc * 0.46, w: sc * 3.3, h: sc * 2.00, stamp: pineCloudDark2d, a: 0.92 },
          { x: topX + sc * 1.16, y: topY + sc * 0.24, w: sc * 3.5, h: sc * 2.10, stamp: pineCloudJade2d, a: 0.90 },
          { x: topX - sc * 0.12, y: topY - sc * 0.28, w: sc * 4.2, h: sc * 2.40, stamp: pineCloudDark2d, a: 0.94 },
          { x: topX + sc * 0.28, y: topY - sc * 0.54, w: sc * 3.2, h: sc * 1.90, stamp: pineCloudJade2d, a: 0.86 },
          { x: topX - sc * 0.42, y: topY - sc * 0.66, w: sc * 2.4, h: sc * 1.35, stamp: willowCloudStamp2d || pineCloudJade2d, a: 0.48 },
        ];
        for (let k = 0; k < clouds.length; k++) {
          const cl = clouds[k];
          if (cl.stamp) {
            ctx.globalAlpha = cl.a * fade;
            ctx.drawImage(cl.stamp, cl.x - cl.w * 0.5, cl.y - cl.h * 0.5, cl.w, cl.h);
          }
        }
        ctx.globalAlpha = 1;
        ctx.restore();
      } else if (p.kind === 'pillar') {
        const sc = ppuS * 0.96;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);
        if (washStampPurple2d) {
          ctx.save();
          ctx.globalAlpha = 0.50 * fade;
          ctx.drawImage(washStampPurple2d, -sc * 1.75, -sc * 0.62, sc * 3.5, sc * 1.38);
          ctx.restore();
        }

        // 双阶柔墨圆角石座 + 收分「太虚符碑」方尖石柱 + 柔金符带
        const pw = sc * 0.72;
        const ph = sc * 4.65;
        drawSoftInkShadow2D(ctx, 0, sc * 0.14, pw * 3.8, sc * 1.15, 0.72);
        const pb1G = ctx.createLinearGradient(-pw * 1.38, 0, pw * 1.38, 0);
        pb1G.addColorStop(0, '#5a5364');
        pb1G.addColorStop(0.5, '#46414f');
        pb1G.addColorStop(1, '#2b2733');
        ctx.fillStyle = pb1G;
        fillSoftRoundRect2D(ctx, -pw * 1.38, -sc * 0.42, pw * 2.76, sc * 0.46, sc * 0.12);
        const pb2G = ctx.createLinearGradient(-pw * 1.12, 0, pw * 1.12, 0);
        pb2G.addColorStop(0, '#8d849a');
        pb2G.addColorStop(0.5, '#6e677a');
        pb2G.addColorStop(1, '#443f4e');
        ctx.fillStyle = pb2G;
        fillSoftRoundRect2D(ctx, -pw * 1.12, -sc * 0.72, pw * 2.24, sc * 0.34, sc * 0.10);

        const obG = ctx.createLinearGradient(-pw, -ph, pw, -sc * 0.68);
        obG.addColorStop(0, '#878096');
        obG.addColorStop(0.45, '#5e586a');
        obG.addColorStop(1, '#2d2838');
        ctx.fillStyle = obG;
        ctx.beginPath();
        ctx.moveTo(-pw * 0.92, -sc * 0.68);
        ctx.quadraticCurveTo(-pw * 0.72, -ph * 0.55, -pw * 0.48, -ph);
        ctx.quadraticCurveTo(0, -ph - sc * 0.62, pw * 0.48, -ph);
        ctx.quadraticCurveTo(pw * 0.72, -ph * 0.55, pw * 0.92, -sc * 0.68);
        ctx.closePath();
        ctx.fill();

        // 柔金渐变符带（无硬矩形）
        const rg1 = ctx.createLinearGradient(-pw * 0.78, 0, pw * 0.78, 0);
        rg1.addColorStop(0, 'rgba(178, 142, 70, 0.35)');
        rg1.addColorStop(0.45, 'rgba(222, 188, 106, 0.90)');
        rg1.addColorStop(1, 'rgba(136, 106, 48, 0.42)');
        ctx.fillStyle = rg1;
        fillSoftRoundRect2D(ctx, -pw * 0.76, -ph * 0.44, pw * 1.52, sc * 0.15, sc * 0.06);
        fillSoftRoundRect2D(ctx, -pw * 0.56, -ph * 0.80, pw * 1.12, sc * 0.14, sc * 0.06);

        // 顶部悬浮旋转发光金印环
        const haloY = -ph - sc * 1.05 + Math.sin(clockTime * 2.1 + p.phase) * sc * 0.18;
        const haloR = sc * 0.94;
        if (washStampGold2d) {
          ctx.drawImage(washStampGold2d, -haloR * 1.8, haloY - haloR * 1.8, haloR * 3.6, haloR * 3.6);
        }
        ctx.save();
        ctx.translate(0, haloY);
        ctx.rotate(Math.sin(clockTime * 1.5 + p.phase) * 0.25);
        ctx.strokeStyle = '#f2cc68';
        ctx.lineWidth = Math.max(1.4, 2.2 * ps);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.ellipse(0, 0, haloR, haloR * (0.34 + 0.18 * Math.abs(Math.cos(clockTime * 1.4 + p.phase))), 0, 0.2, Math.PI * 1.85);
        ctx.stroke();
        ctx.restore();
        ctx.restore();
      } else if (p.kind === 'shrine_gate') {
        // 四柱三间宋式青云牌坊（水墨渐染石柱 + 泼墨渐变飞檐黛瓦顶 + 柔晕金匾 + 双红灯笼）
        const sc = ppuS * 0.90;
        const isEW = p.dir === 'ew';
        const mSpan = sc * (isEW ? 1.15 : 1.68);
        const sSpan = sc * (isEW ? 2.10 : 3.15);
        const hMain = sc * 4.25;
        const hSide = sc * 3.15;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);
        drawSoftInkShadow2D(ctx, 0, sc * 0.14, sSpan * 2.85, sc * 1.35, 0.88);
        // 四根微收分水墨石柱与抱鼓石座
        for (const side of [-1, 1]) {
          // 侧柱
          const spx = side * sSpan;
          const spw = sc * 0.24;
          const sColG = ctx.createLinearGradient(spx - spw, 0, spx + spw, 0);
          sColG.addColorStop(0, '#c8c0b0');
          sColG.addColorStop(0.55, '#958e81');
          sColG.addColorStop(1, '#58534b');
          ctx.fillStyle = sColG;
          ctx.beginPath();
          ctx.moveTo(spx - spw * 0.56, 0);
          ctx.lineTo(spx - spw * 0.42, -hSide);
          ctx.lineTo(spx + spw * 0.42, -hSide);
          ctx.lineTo(spx + spw * 0.56, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = 'rgba(64, 60, 54, 0.88)';
          fillSoftRoundRect2D(ctx, spx - spw * 0.9, -sc * 0.32, spw * 1.8, sc * 0.36, sc * 0.10);

          // 主柱
          const mpx = side * mSpan;
          const mpw = sc * 0.30;
          const mColG = ctx.createLinearGradient(mpx - mpw, 0, mpx + mpw, 0);
          mColG.addColorStop(0, '#dcd4c3');
          mColG.addColorStop(0.5, '#a49c8e');
          mColG.addColorStop(1, '#5d584f');
          ctx.fillStyle = mColG;
          ctx.beginPath();
          ctx.moveTo(mpx - mpw * 0.58, 0);
          ctx.lineTo(mpx - mpw * 0.44, -hMain);
          ctx.lineTo(mpx + mpw * 0.44, -hMain);
          ctx.lineTo(mpx + mpw * 0.58, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = 'rgba(56, 52, 46, 0.90)';
          fillSoftRoundRect2D(ctx, mpx - mpw * 0.9, -sc * 0.38, mpw * 1.8, sc * 0.42, sc * 0.11);

          // 次间横梁与次楼湿墨渐变翘角黛瓦顶
          const sxMid = side * (mSpan + sSpan) * 0.5;
          const sW = (sSpan - mSpan) * 1.18;
          ctx.fillStyle = 'rgba(54, 41, 34, 0.90)';
          fillSoftRoundRect2D(ctx, sxMid - sW * 0.5, -hSide - sc * 0.08, sW, sc * 0.22, sc * 0.07);
          const sRoofG = ctx.createLinearGradient(0, -hSide - sc * 0.78, 0, -hSide - sc * 0.04);
          sRoofG.addColorStop(0.0, '#181c1b');
          sRoofG.addColorStop(0.45, '#525b57');
          sRoofG.addColorStop(0.85, '#252c2a');
          sRoofG.addColorStop(1.0, '#151918');
          ctx.fillStyle = sRoofG;
          ctx.beginPath();
          ctx.moveTo(sxMid - sW * 0.74, -hSide - sc * 0.05);
          ctx.quadraticCurveTo(sxMid, -hSide - sc * 0.78, sxMid + sW * 0.74, -hSide - sc * 0.05);
          ctx.quadraticCurveTo(sxMid, -hSide - sc * 0.22, sxMid - sW * 0.74, -hSide - sc * 0.05);
          ctx.closePath();
          ctx.fill();

          // 门楼下红灯笼与暖光晕
          if (lanternGlowStamp2d) {
            ctx.save();
            ctx.globalAlpha = 0.52 * fade;
            ctx.drawImage(lanternGlowStamp2d, side * mSpan * 0.74 - sc * 0.58, -hMain + sc * 0.54, sc * 1.16, sc * 1.16);
            ctx.restore();
          }
          ctx.fillStyle = '#9e2e1d';
          ctx.beginPath();
          ctx.ellipse(side * mSpan * 0.74, -hMain + sc * 1.12, sc * 0.16, sc * 0.22, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        // 中间主跨双层柔和额枋 + 柔墨金匾 + 主楼湿墨渐变歇山飞檐顶
        ctx.fillStyle = 'rgba(48, 37, 31, 0.90)';
        fillSoftRoundRect2D(ctx, -mSpan * 1.12, -hMain + sc * 0.62, mSpan * 2.24, sc * 0.21, sc * 0.07);
        const topLintG = ctx.createLinearGradient(0, -hMain - sc * 0.12, 0, -hMain + sc * 0.16);
        topLintG.addColorStop(0, '#7d3629');
        topLintG.addColorStop(1, '#4c1e17');
        ctx.fillStyle = topLintG;
        fillSoftRoundRect2D(ctx, -mSpan * 1.22, -hMain - sc * 0.12, mSpan * 2.44, sc * 0.26, sc * 0.08);
        ctx.fillStyle = 'rgba(24, 28, 26, 0.88)';
        fillSoftRoundRect2D(ctx, -mSpan * 0.48, -hMain + sc * 0.18, mSpan * 0.96, sc * 0.42, sc * 0.09);
        ctx.strokeStyle = 'rgba(186, 152, 82, 0.58)';
        ctx.lineWidth = Math.max(0.9, 1.1 * ps);
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(-mSpan * 0.46, -hMain + sc * 0.20, mSpan * 0.92, sc * 0.38, sc * 0.07) : ctx.rect(-mSpan * 0.46, -hMain + sc * 0.20, mSpan * 0.92, sc * 0.38);
        ctx.stroke();

        const mRoofG = ctx.createLinearGradient(0, -hMain - sc * 0.98, 0, -hMain - sc * 0.06);
        mRoofG.addColorStop(0.0, '#161a19');
        mRoofG.addColorStop(0.38, '#555e5a');
        mRoofG.addColorStop(0.75, '#2b3331');
        mRoofG.addColorStop(1.0, '#151918');
        ctx.fillStyle = mRoofG;
        ctx.beginPath();
        ctx.moveTo(-mSpan * 1.56, -hMain - sc * 0.07);
        ctx.quadraticCurveTo(-mSpan * 0.76, -hMain - sc * 0.58, -mSpan * 0.62, -hMain - sc * 0.96);
        ctx.lineTo(mSpan * 0.62, -hMain - sc * 0.96);
        ctx.quadraticCurveTo(mSpan * 0.76, -hMain - sc * 0.58, mSpan * 1.56, -hMain - sc * 0.07);
        ctx.quadraticCurveTo(0, -hMain - sc * 0.28, -mSpan * 1.56, -hMain - sc * 0.07);
        ctx.closePath();
        ctx.fill();
        // 柔和正脊淡金灰光
        ctx.strokeStyle = 'rgba(164, 148, 114, 0.65)';
        ctx.lineWidth = Math.max(1.1, 1.7 * ps);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-mSpan * 0.66, -hMain - sc * 0.98);
        ctx.lineTo(mSpan * 0.66, -hMain - sc * 0.98);
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'mile_stone') {
        const sc = ppuS * 0.62;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);
        ctx.fillStyle = 'rgba(34, 42, 40, 0.22)';
        ctx.beginPath();
        ctx.ellipse(0, 1, sc * 0.72, sc * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7c7b74';
        ctx.beginPath();
        ctx.moveTo(-sc * 0.44, 0);
        ctx.lineTo(-sc * 0.32, -sc * 1.65);
        ctx.quadraticCurveTo(0, -sc * 1.92, sc * 0.34, -sc * 1.62);
        ctx.lineTo(sc * 0.44, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(222, 218, 206, 0.44)';
        ctx.beginPath();
        ctx.moveTo(-sc * 0.38, -sc * 0.06);
        ctx.lineTo(-sc * 0.28, -sc * 1.60);
        ctx.lineTo(0, -sc * 1.78);
        ctx.lineTo(0, -sc * 0.04);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'town_pavilion') {
        // 宋式水墨重檐歇山飞檐亭阁（羽化落地墨影 + 渐染须弥座 + 暖宣柔棂格窗 + 湿墨晕染双檐 + 宣纸柔匾）
        const sc = ppuS * 0.92;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);
        drawSoftInkShadow2D(ctx, 0, sc * 0.16, sc * 7.8, sc * 2.55, 0.92);

        // 两阶渐染水墨须弥座台基 + 柔角石阶
        const plLowG = ctx.createLinearGradient(0, -sc * 0.36, 0, sc * 0.12);
        plLowG.addColorStop(0, '#6a655c');
        plLowG.addColorStop(0.6, '#4d4942');
        plLowG.addColorStop(1, 'rgba(34, 32, 29, 0.72)');
        ctx.fillStyle = plLowG;
        fillSoftRoundRect2D(ctx, -sc * 2.86, -sc * 0.35, sc * 5.72, sc * 0.44, sc * 0.14);

        const plTopG = ctx.createLinearGradient(-sc * 2.68, 0, sc * 2.68, 0);
        plTopG.addColorStop(0, '#7c766b');
        plTopG.addColorStop(0.45, '#aba394');
        plTopG.addColorStop(1, '#6f695f');
        ctx.fillStyle = plTopG;
        fillSoftRoundRect2D(ctx, -sc * 2.68, -sc * 0.62, sc * 5.36, sc * 0.30, sc * 0.10);

        const stepG = ctx.createLinearGradient(0, -sc * 0.48, 0, sc * 0.10);
        stepG.addColorStop(0, '#bcb4a4');
        stepG.addColorStop(0.55, '#968f82');
        stepG.addColorStop(1, 'rgba(72, 68, 62, 0.70)');
        ctx.fillStyle = stepG;
        fillSoftRoundRect2D(ctx, -sc * 0.86, -sc * 0.48, sc * 1.72, sc * 0.56, sc * 0.10);
        ctx.strokeStyle = 'rgba(40, 36, 32, 0.22)';
        ctx.lineWidth = Math.max(0.9, sc * 0.06);
        ctx.beginPath();
        ctx.moveTo(-sc * 0.76, -sc * 0.28); ctx.lineTo(sc * 0.76, -sc * 0.28);
        ctx.moveTo(-sc * 0.76, -sc * 0.10); ctx.lineTo(sc * 0.76, -sc * 0.10);
        ctx.stroke();

        // 宣纸暖光格窗内堂或传送阵台（无生硬矩形黑格子）
        if (!p.isWarp) {
          const wallG = ctx.createRadialGradient(0, -sc * 1.88, sc * 0.2, 0, -sc * 1.72, sc * 2.15);
          wallG.addColorStop(0, '#f2e9d4');
          wallG.addColorStop(0.65, '#dfd6c4');
          wallG.addColorStop(1, '#c4baa6');
          ctx.fillStyle = wallG;
          fillSoftRoundRect2D(ctx, -sc * 1.86, -sc * 2.68, sc * 3.72, sc * 2.08, sc * 0.08);
          // 柔和胡桃墨木裙板渐变
          const skG = ctx.createLinearGradient(0, -sc * 1.24, 0, -sc * 0.60);
          skG.addColorStop(0, 'rgba(66, 52, 42, 0.78)');
          skG.addColorStop(1, 'rgba(34, 26, 21, 0.92)');
          ctx.fillStyle = skG;
          fillSoftRoundRect2D(ctx, -sc * 1.86, -sc * 1.20, sc * 3.72, sc * 0.60, sc * 0.06);
          // 柔和半透明水墨窗棂（破除死板黑框）
          ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(38, 31, 26, 0.44)';
          ctx.lineWidth = Math.max(0.8, sc * 0.048);
          for (const gx of [-1.22, -0.64, 0, 0.64, 1.22]) {
            ctx.beginPath();
            ctx.moveTo(sc * gx, -sc * 2.52);
            ctx.lineTo(sc * gx, -sc * 1.22);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.moveTo(-sc * 1.72, -sc * 1.88);
          ctx.lineTo(sc * 1.72, -sc * 1.88);
          ctx.stroke();
        } else {
          const wdG = ctx.createRadialGradient(0, -sc * 0.68, sc * 0.2, 0, -sc * 0.64, sc * 1.8);
          wdG.addColorStop(0, '#6a665d');
          wdG.addColorStop(1, '#3d3a35');
          ctx.fillStyle = wdG;
          ctx.beginPath();
          ctx.ellipse(0, -sc * 0.64, sc * 1.75, sc * 0.62, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(86, 162, 212, 0.82)';
          ctx.lineWidth = Math.max(1.8, 2.4 * ps);
          ctx.beginPath();
          ctx.ellipse(0, -sc * 0.84, sc * 1.55, sc * 0.64, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // 四根微收分烟朱/胡桃墨木柱 + 美人靠柔墨木栏
        const isRedPillar = (p.name === '炼剑坊' || p.name === '藏宝楼');
        for (const px of [-2.25, -0.95, 0.95, 2.25]) {
          const cxp = sc * px;
          const colG = ctx.createLinearGradient(cxp - sc * 0.14, 0, cxp + sc * 0.14, 0);
          if (isRedPillar) {
            colG.addColorStop(0, '#883a2d');
            colG.addColorStop(0.55, '#6a2a20');
            colG.addColorStop(1, '#3e1812');
          } else {
            colG.addColorStop(0, '#46372e');
            colG.addColorStop(0.55, '#2d231d');
            colG.addColorStop(1, '#1a1410');
          }
          ctx.fillStyle = colG;
          ctx.beginPath();
          ctx.moveTo(cxp - sc * 0.14, -sc * 0.60);
          ctx.lineTo(cxp - sc * 0.11, -sc * 2.95);
          ctx.lineTo(cxp + sc * 0.11, -sc * 2.95);
          ctx.lineTo(cxp + sc * 0.14, -sc * 0.60);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(46, 36, 30, 0.86)';
        fillSoftRoundRect2D(ctx, -sc * 2.25, -sc * 1.32, sc * 1.32, sc * 0.09, sc * 0.04);
        fillSoftRoundRect2D(ctx, sc * 0.93, -sc * 1.32, sc * 1.32, sc * 0.09, sc * 0.04);

        // 下檐柔和斗拱檐带 + 一层湿墨晕染宋式飞檐顶（脊浓 -> 坡烟青 -> 檐湿墨）
        const brG = ctx.createLinearGradient(0, -sc * 3.08, 0, -sc * 2.88);
        brG.addColorStop(0, '#a89f8e');
        brG.addColorStop(1, '#d6cebd');
        ctx.fillStyle = brG;
        fillSoftRoundRect2D(ctx, -sc * 2.74, -sc * 3.06, sc * 5.48, sc * 0.17, sc * 0.06);

        const roof1G = ctx.createLinearGradient(0, -sc * 4.24, 0, -sc * 2.88);
        roof1G.addColorStop(0.00, '#161a19');
        roof1G.addColorStop(0.32, '#4d5653');
        roof1G.addColorStop(0.62, '#606864');
        roof1G.addColorStop(0.86, '#2b3230');
        roof1G.addColorStop(1.00, '#141817');
        ctx.fillStyle = roof1G;
        ctx.beginPath();
        ctx.moveTo(-sc * 3.68, -sc * 2.90);
        ctx.quadraticCurveTo(-sc * 2.05, -sc * 3.36, -sc * 1.45, -sc * 4.22);
        ctx.lineTo(sc * 1.45, -sc * 4.22);
        ctx.quadraticCurveTo(sc * 2.05, -sc * 3.36, sc * 3.68, -sc * 2.90);
        ctx.quadraticCurveTo(0, -sc * 3.16, -sc * 3.68, -sc * 2.90);
        ctx.closePath();
        ctx.fill();

        // 一层屋坡柔和微曲手绘瓦垄笔意（轻重浓淡变化，告别直尺放射线）
        ctx.lineCap = 'round';
        for (let t = -4; t <= 4; t++) {
          const u = t / 4.5;
          const a = 0.15 + (Math.abs(t) % 3) * 0.05;
          ctx.strokeStyle = t % 2 === 0 ? `rgba(182, 192, 184, ${a.toFixed(3)})` : `rgba(16, 20, 19, ${(a + 0.10).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.8, (1.0 + (Math.abs(t) % 2) * 0.4) * ps);
          ctx.beginPath();
          ctx.moveTo(u * sc * 1.35, -sc * 4.16);
          ctx.quadraticCurveTo(u * sc * 2.15 + Math.sin(t) * sc * 0.06, -sc * 3.58, u * sc * 3.22, -sc * 3.04);
          ctx.stroke();
        }

        // 二层重檐暖宣阁身 + 上檐湿墨渐变歇山顶 + 柔金正脊与主题宝顶
        const neckG = ctx.createLinearGradient(0, -sc * 4.58, 0, -sc * 4.12);
        neckG.addColorStop(0, '#c8beab');
        neckG.addColorStop(0.55, '#e8dfd0');
        neckG.addColorStop(1, '#cfc5b2');
        ctx.fillStyle = neckG;
        fillSoftRoundRect2D(ctx, -sc * 1.28, -sc * 4.56, sc * 2.56, sc * 0.44, sc * 0.08);

        const roof2G = ctx.createLinearGradient(0, -sc * 5.58, 0, -sc * 4.40);
        roof2G.addColorStop(0.00, '#141817');
        roof2G.addColorStop(0.36, '#4a5350');
        roof2G.addColorStop(0.68, '#5a635f');
        roof2G.addColorStop(1.00, '#171b1a');
        ctx.fillStyle = roof2G;
        ctx.beginPath();
        ctx.moveTo(-sc * 2.48, -sc * 4.40);
        ctx.quadraticCurveTo(-sc * 1.25, -sc * 4.78, -sc * 0.85, -sc * 5.56);
        ctx.lineTo(sc * 0.85, -sc * 5.56);
        ctx.quadraticCurveTo(sc * 1.25, -sc * 4.78, sc * 2.48, -sc * 4.40);
        ctx.quadraticCurveTo(0, -sc * 4.66, -sc * 2.48, -sc * 4.40);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(162, 146, 112, 0.68)';
        ctx.lineWidth = Math.max(1.1, 1.7 * ps);
        ctx.beginPath();
        ctx.moveTo(-sc * 0.90, -sc * 5.58);
        ctx.lineTo(sc * 0.90, -sc * 5.58);
        ctx.stroke();
        // 主题宝顶
        ctx.fillStyle = p.accent || '#c6922e';
        ctx.beginPath();
        ctx.arc(0, -sc * 5.82, sc * 0.21, 0, Math.PI * 2);
        ctx.fill();

        // 檐角悬挂四盏烟朱宫灯 + 暖琥珀柔晕
        const lSpots = [[-3.15, -2.54], [3.15, -2.54], [-1.95, -2.66], [1.95, -2.66]];
        for (let k = 0; k < lSpots.length; k++) {
          const lx = sc * lSpots[k][0], ly = sc * lSpots[k][1];
          if (lanternGlowStamp2d) {
            ctx.save();
            ctx.globalAlpha = 0.62 * fade;
            ctx.drawImage(lanternGlowStamp2d, lx - sc * 0.72, ly - sc * 0.72, sc * 1.44, sc * 1.44);
            ctx.restore();
          }
          ctx.fillStyle = '#9e2e1d';
          ctx.beginPath();
          ctx.ellipse(lx, ly, sc * 0.16, sc * 0.24, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(26, 28, 27, 0.86)';
          ctx.beginPath();
          ctx.ellipse(lx, ly - sc * 0.24, sc * 0.14, sc * 0.05, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // 宣纸柔晕卷匾（飘逸行草题款，告别僵硬方框）
        const fz = Math.max(11, Math.min(17, Math.round(sc * 0.64)));
        ctx.font = `italic 700 ${fz}px ${INK_CALLIGRAPHY_FONT}`;
        const tw = ctx.measureText(p.name || '').width;
        const bw = tw + 18;
        const bh = fz + 8;
        const pyPlaque = -sc * 6.65;
        const pqG = ctx.createRadialGradient(0, pyPlaque, 2, 0, pyPlaque, bw * 0.65);
        pqG.addColorStop(0, 'rgba(248, 243, 234, 0.94)');
        pqG.addColorStop(0.8, 'rgba(238, 232, 220, 0.84)');
        pqG.addColorStop(1, 'rgba(224, 216, 200, 0.52)');
        ctx.fillStyle = pqG;
        fillSoftRoundRect2D(ctx, -bw * 0.5, pyPlaque - bh * 0.5, bw, bh, bh * 0.36);
        ctx.strokeStyle = p.accent || '#2b6b5c';
        ctx.globalAlpha = 0.48 * fade;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.globalAlpha = fade;
        ctx.fillStyle = '#1b1a18';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.name || '', 0, pyPlaque);
        ctx.restore();
      } else if (p.kind === 'crimson_crag') {
        const sc = ppuS * 0.94;
        const h = (p.h || 3.4) * sc;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);
        // 斧劈皴层叠赤墨危崖（主峰 + 侧翼岩脊 + 赤霞受光棱面）
        ctx.fillStyle = p.idx % 2 === 0 ? '#4d231f' : '#291c1e';
        ctx.beginPath();
        ctx.moveTo(-sc * 1.28, 0);
        ctx.lineTo(-sc * 0.88, -h * 0.58);
        ctx.lineTo(-sc * 0.42, -h);
        ctx.lineTo(sc * 0.28, -h * 0.82);
        ctx.lineTo(sc * 0.72, -h * 0.44);
        ctx.lineTo(sc * 1.22, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(218, 98, 56, 0.36)';
        ctx.beginPath();
        ctx.moveTo(-sc * 0.42, -h);
        ctx.lineTo(-sc * 0.08, -h * 0.08);
        ctx.lineTo(-sc * 1.05, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'frost_spire') {
        const sc = ppuS * 0.94;
        const h = (p.h || 3.4) * sc;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);
        // 斧劈皴玄霜冷崖冰尖
        ctx.fillStyle = p.idx % 2 === 0 ? '#799cb8' : '#4a6884';
        ctx.beginPath();
        ctx.moveTo(-sc * 1.02, 0);
        ctx.lineTo(-sc * 0.62, -h * 0.55);
        ctx.lineTo(0, -h);
        ctx.lineTo(sc * 0.54, -h * 0.62);
        ctx.lineTo(sc * 0.96, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(232, 245, 255, 0.56)';
        ctx.beginPath();
        ctx.moveTo(-sc * 0.82, 0);
        ctx.lineTo(0, -h);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'bamboo_pavilion') {
        // 竹林茅草茶亭（羽化底影 + 渐变青苔圆基 + 修竹墨柱 + 渐染茅草圆锥顶 + 圆润石茶桌凳）
        const sc = ppuS * 0.96;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);
        drawSoftInkShadow2D(ctx, 0, sc * 0.18, sc * 6.4, sc * 2.2, 0.84);
        const bpBaseG = ctx.createRadialGradient(-sc * 0.4, -sc * 0.15, sc * 0.2, 0, 0, sc * 2.5);
        bpBaseG.addColorStop(0, '#9b9588');
        bpBaseG.addColorStop(0.7, '#726e64');
        bpBaseG.addColorStop(1, 'rgba(64, 62, 56, 0.72)');
        ctx.fillStyle = bpBaseG;
        ctx.beginPath();
        ctx.ellipse(0, 0, sc * 2.45, sc * 1.05, 0, 0, Math.PI * 2);
        ctx.fill();
        // 圆润石茶桌与石凳
        ctx.fillStyle = '#9b9487';
        fillSoftRoundRect2D(ctx, -sc * 0.24, -sc * 0.82, sc * 0.48, sc * 0.58, sc * 0.10);
        ctx.fillStyle = '#b6aea0';
        ctx.beginPath();
        ctx.ellipse(0, -sc * 0.86, sc * 0.62, sc * 0.26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8b8478';
        fillSoftRoundRect2D(ctx, -sc * 1.15, -sc * 0.48, sc * 0.34, sc * 0.38, sc * 0.10);
        fillSoftRoundRect2D(ctx, sc * 0.82, -sc * 0.48, sc * 0.34, sc * 0.38, sc * 0.10);
        // 纤细墨竹亭柱
        ctx.fillStyle = 'rgba(34, 45, 40, 0.92)';
        for (const px of [-1.85, -0.78, 0.78, 1.85]) {
          fillSoftRoundRect2D(ctx, sc * px - sc * 0.08, -sc * 2.68, sc * 0.16, sc * 2.45, sc * 0.06);
        }
        // 风化茅草渐变圆锥顶 + 疏密手绘枯草笔触
        const thG = ctx.createLinearGradient(0, -sc * 4.38, 0, -sc * 2.32);
        thG.addColorStop(0, '#4f4638');
        thG.addColorStop(0.45, '#86785e');
        thG.addColorStop(0.85, '#665a46');
        thG.addColorStop(1, '#363026');
        ctx.fillStyle = thG;
        ctx.beginPath();
        ctx.moveTo(-sc * 2.95, -sc * 2.52);
        ctx.quadraticCurveTo(-sc * 1.15, -sc * 3.45, 0, -sc * 4.35);
        ctx.quadraticCurveTo(sc * 1.15, -sc * 3.45, sc * 2.95, -sc * 2.52);
        ctx.quadraticCurveTo(0, -sc * 2.22, -sc * 2.95, -sc * 2.52);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(42, 36, 28, 0.36)';
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(0.8, 1.0 * ps);
        for (let k = -4; k <= 4; k++) {
          ctx.beginPath();
          ctx.moveTo(0, -sc * 4.26);
          ctx.quadraticCurveTo(k * sc * 0.32, -sc * 3.35, k * sc * 0.62, -sc * 2.48);
          ctx.stroke();
        }
        ctx.fillStyle = '#242e29';
        ctx.beginPath();
        ctx.arc(0, -sc * 4.42, sc * 0.17, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'tomb_stele') {
        // 古剑冢风化裂纹水墨古碑（羽化底影 + 渐变风化碑身 + 柔角碑首）
        const sc = ppuS * 0.92;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);
        drawSoftInkShadow2D(ctx, 0, sc * 0.08, sc * 2.4, sc * 0.92, 0.72);
        ctx.fillStyle = '#484542';
        fillSoftRoundRect2D(ctx, -sc * 0.78, -sc * 0.36, sc * 1.56, sc * 0.42, sc * 0.10);
        ctx.rotate(p.tilt || 0);
        const stG = ctx.createLinearGradient(-sc * 0.5, -sc * 2.85, sc * 0.5, -sc * 0.3);
        stG.addColorStop(0, '#8d877e');
        stG.addColorStop(0.55, '#64605a');
        stG.addColorStop(1, '#3b3936');
        ctx.fillStyle = stG;
        fillSoftRoundRect2D(ctx, -sc * 0.48, -sc * 2.85, sc * 0.96, sc * 2.55, sc * 0.16);
        ctx.strokeStyle = 'rgba(176, 56, 42, 0.72)';
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(1.1, sc * 0.08);
        ctx.beginPath();
        ctx.moveTo(-sc * 0.10, -sc * 2.55);
        ctx.quadraticCurveTo(sc * 0.16, -sc * 1.68, -sc * 0.06, -sc * 0.82);
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'pillar_arch') {
        // 太虚石阵柔墨石门框（羽化落地影 + 水墨渐染石柱与微弧横额）
        const sc = ppuS * 0.94;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);
        drawSoftInkShadow2D(ctx, 0, sc * 0.16, sc * 6.8, sc * 1.6, 0.82);
        for (const side of [-1, 1]) {
          const px = side * sc * 2.15;
          ctx.fillStyle = '#45404d';
          fillSoftRoundRect2D(ctx, px - sc * 0.62, -sc * 0.44, sc * 1.24, sc * 0.48, sc * 0.12);
          const apG = ctx.createLinearGradient(px - sc * 0.44, 0, px + sc * 0.44, 0);
          apG.addColorStop(0, '#837b90');
          apG.addColorStop(0.5, '#5d5767');
          apG.addColorStop(1, '#35313e');
          ctx.fillStyle = apG;
          fillSoftRoundRect2D(ctx, px - sc * 0.44, -sc * 4.55, sc * 0.88, sc * 4.18, sc * 0.12);
        }
        const lnG = ctx.createLinearGradient(0, -sc * 5.25, 0, -sc * 4.50);
        lnG.addColorStop(0, '#8d849a');
        lnG.addColorStop(1, '#585263');
        ctx.fillStyle = lnG;
        fillSoftRoundRect2D(ctx, -sc * 2.85, -sc * 5.20, sc * 5.70, sc * 0.68, sc * 0.14);
        ctx.fillStyle = '#3b3744';
        fillSoftRoundRect2D(ctx, -sc * 3.12, -sc * 5.48, sc * 6.24, sc * 0.30, sc * 0.11);
        ctx.fillStyle = 'rgba(210, 174, 96, 0.86)';
        fillSoftRoundRect2D(ctx, -sc * 1.72, -sc * 4.94, sc * 3.44, sc * 0.15, sc * 0.06);
        ctx.restore();
      } else if (p.kind === 'mountain_shrine') {
        // 秘境「山神石龛」（羽化墨影 + 粉墙水墨石龛 + 湿墨渐变翘角顶 + 飘拂朱红祈福丝带）
        const sc = ppuS * 0.92;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);
        drawSoftInkShadow2D(ctx, 0, sc * 0.10, sc * 3.2, sc * 1.15, 0.82);
        ctx.fillStyle = '#56524b';
        fillSoftRoundRect2D(ctx, -sc * 1.08, -sc * 0.36, sc * 2.16, sc * 0.40, sc * 0.11);
        const sbG = ctx.createLinearGradient(0, -sc * 1.90, 0, -sc * 0.34);
        sbG.addColorStop(0, '#969085');
        sbG.addColorStop(0.22, '#dcd5c6');
        sbG.addColorStop(0.75, '#c8c1b2');
        sbG.addColorStop(1, '#54544e');
        ctx.fillStyle = sbG;
        fillSoftRoundRect2D(ctx, -sc * 0.72, -sc * 1.88, sc * 1.44, sc * 1.54, sc * 0.12);
        ctx.fillStyle = 'rgba(30, 28, 26, 0.88)';
        fillSoftRoundRect2D(ctx, -sc * 0.36, -sc * 1.54, sc * 0.72, sc * 0.92, sc * 0.14);
        // 龛内暖琥珀灯火
        if (lanternGlowStamp2d) {
          ctx.save();
          ctx.globalAlpha = 0.66 * fade;
          ctx.drawImage(lanternGlowStamp2d, -sc * 0.62, -sc * 1.62, sc * 1.24, sc * 1.24);
          ctx.restore();
        }
        ctx.fillStyle = '#f0b650';
        ctx.beginPath();
        ctx.arc(0, -sc * 0.98, sc * 0.14, 0, Math.PI * 2);
        ctx.fill();
        // 湿墨渐变翘角墨瓦龛顶
        const srG = ctx.createLinearGradient(0, -sc * 2.75, 0, -sc * 1.80);
        srG.addColorStop(0, '#161a19');
        srG.addColorStop(0.45, '#545d59');
        srG.addColorStop(1, '#181c1b');
        ctx.fillStyle = srG;
        ctx.beginPath();
        ctx.moveTo(-sc * 1.34, -sc * 1.82);
        ctx.quadraticCurveTo(0, -sc * 2.76, sc * 1.34, -sc * 1.82);
        ctx.quadraticCurveTo(0, -sc * 2.02, -sc * 1.34, -sc * 1.82);
        ctx.closePath();
        ctx.fill();
        // 龛侧飘拂朱红祈福丝带
        const sway = Math.sin(clockTime * 2.4 + (p.phase || 0)) * sc * 0.22;
        ctx.strokeStyle = '#b43222';
        ctx.lineWidth = Math.max(1.8, sc * 0.14);
        ctx.lineCap = 'round';
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(side * sc * 0.96, -sc * 1.80);
          ctx.quadraticCurveTo(side * sc * 0.96 + sway * 0.6, -sc * 1.35, side * sc * 0.96 + sway, -sc * 0.85);
          ctx.stroke();
        }
        ctx.restore();
      } else if (p.kind === 'lotus_altar') {
        const sc = ppuS * 1.05;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);
        drawSoftInkShadow2D(ctx, 0, sc * 0.18, sc * 7.6, sc * 4.4, 0.70);
        ctx.fillStyle = '#d9d4c4';
        ctx.beginPath();
        ctx.ellipse(0, 0, sc * 3.1, sc * 1.85, 0, 0, Math.PI * 2);
        ctx.fill();
        for (let k = 0; k < 8; k++) {
          const a = (Math.PI * 2 * k) / 8;
          ctx.fillStyle = k % 2 === 0 ? '#5c9c87' : '#d8e6de';
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * sc * 3.2, Math.sin(a) * sc * 1.9 - sc * 0.35, sc * 0.95, sc * 0.48, a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (p.kind === 'town_wall') {
        // 江南宋式「粉墙黛瓦」围墙（羽化落地影 + 墙根潮墨渐染白墙 + 连续曲坡黛瓦脊帽，彻底消除方块城垛）
        const sc = ppuS;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);
        if (p.orient === 'ns') {
          const w = sc * 10.6;
          const h = sc * 1.28;
          drawSoftInkShadow2D(ctx, 0, sc * 0.14, w * 1.14, sc * 1.35, 0.85);
          const wallG = ctx.createLinearGradient(0, -h, 0, 0);
          wallG.addColorStop(0.00, '#8a877d');
          wallG.addColorStop(0.18, '#dcd6c7');
          wallG.addColorStop(0.68, '#d4cdbd');
          wallG.addColorStop(0.88, '#7a7b72');
          wallG.addColorStop(1.00, 'rgba(46, 49, 45, 0.88)');
          ctx.fillStyle = wallG;
          fillSoftRoundRect2D(ctx, -w * 0.5, -h, w, h, sc * 0.08);
          // 连续曲坡黛瓦脊帽（湿墨渐变 + 柔和起翘）
          const capG = ctx.createLinearGradient(0, -h - sc * 0.46, 0, -h + sc * 0.06);
          capG.addColorStop(0.00, '#161a19');
          capG.addColorStop(0.42, '#535c58');
          capG.addColorStop(0.82, '#272e2c');
          capG.addColorStop(1.00, '#151918');
          ctx.fillStyle = capG;
          ctx.beginPath();
          ctx.moveTo(-w * 0.53, -h + sc * 0.04);
          ctx.quadraticCurveTo(-w * 0.48, -h - sc * 0.34, -w * 0.44, -h - sc * 0.42);
          ctx.lineTo(w * 0.44, -h - sc * 0.42);
          ctx.quadraticCurveTo(w * 0.48, -h - sc * 0.34, w * 0.53, -h + sc * 0.04);
          ctx.quadraticCurveTo(0, -h - sc * 0.05, -w * 0.53, -h + sc * 0.04);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(164, 172, 166, 0.24)';
          ctx.lineWidth = Math.max(0.8, 1.1 * ps);
          ctx.beginPath();
          ctx.moveTo(-w * 0.44, -h - sc * 0.41);
          ctx.lineTo(w * 0.44, -h - sc * 0.41);
          ctx.stroke();
        } else {
          const w = sc * 0.86;
          const h = sc * 5.8 * Y_SQUASH_2D;
          drawSoftInkShadow2D(ctx, 0, sc * 0.14, sc * 2.1, h + sc * 1.4, 0.78);
          const wallEW = ctx.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
          wallEW.addColorStop(0, '#dcd5c6');
          wallEW.addColorStop(0.65, '#bdb7a8');
          wallEW.addColorStop(1, '#585a53');
          ctx.fillStyle = wallEW;
          fillSoftRoundRect2D(ctx, -w * 0.5, -h * 0.5 - sc * 0.95, w, h + sc * 0.95, sc * 0.14);
          const capEW = ctx.createLinearGradient(-w * 0.74, 0, w * 0.74, 0);
          capEW.addColorStop(0.0, '#181c1b');
          capEW.addColorStop(0.45, '#555e5a');
          capEW.addColorStop(1.0, '#161a19');
          ctx.fillStyle = capEW;
          fillSoftRoundRect2D(ctx, -w * 0.72, -h * 0.5 - sc * 1.18, w * 1.44, h + sc * 0.36, sc * 0.22);
        }
        ctx.restore();
      } else if (p.kind === 'watchtower') {
        // 宋式收分墨瓦观望角楼（羽化底影 + 收分青石渐染台基 + 柔腰瓦檐 + 暖宣格窗 + 湿墨飞檐顶）
        const sc = ppuS * 0.88;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);
        drawSoftInkShadow2D(ctx, 0, sc * 0.16, sc * 4.4, sc * 1.55, 0.88);
        // 收分梯形水墨石台基
        const wtBaseG = ctx.createLinearGradient(0, -sc * 1.92, 0, sc * 0.04);
        wtBaseG.addColorStop(0.0, '#787268');
        wtBaseG.addColorStop(0.45, '#999286');
        wtBaseG.addColorStop(0.85, '#64625a');
        wtBaseG.addColorStop(1.0, 'rgba(42, 42, 38, 0.84)');
        ctx.fillStyle = wtBaseG;
        ctx.beginPath();
        ctx.moveTo(-sc * 1.52, 0);
        ctx.lineTo(-sc * 1.24, -sc * 1.90);
        ctx.lineTo(sc * 1.24, -sc * 1.90);
        ctx.lineTo(sc * 1.52, 0);
        ctx.closePath();
        ctx.fill();
        // 中层柔曲瓦腰檐
        const wtMidG = ctx.createLinearGradient(0, -sc * 2.12, 0, -sc * 1.72);
        wtMidG.addColorStop(0, '#222826');
        wtMidG.addColorStop(0.5, '#525b57');
        wtMidG.addColorStop(1, '#181c1b');
        ctx.fillStyle = wtMidG;
        ctx.beginPath();
        ctx.moveTo(-sc * 1.58, -sc * 1.74);
        ctx.quadraticCurveTo(0, -sc * 2.18, sc * 1.58, -sc * 1.74);
        ctx.quadraticCurveTo(0, -sc * 1.88, -sc * 1.58, -sc * 1.74);
        ctx.closePath();
        ctx.fill();
        // 暖光宣纸阁身与淡墨细棂
        const wtRoomG = ctx.createRadialGradient(0, -sc * 2.62, sc * 0.15, 0, -sc * 2.62, sc * 1.35);
        wtRoomG.addColorStop(0, '#f2e9d4');
        wtRoomG.addColorStop(0.75, '#dfd6c4');
        wtRoomG.addColorStop(1, '#c5bba8');
        ctx.fillStyle = wtRoomG;
        fillSoftRoundRect2D(ctx, -sc * 1.04, -sc * 3.30, sc * 2.08, sc * 1.42, sc * 0.08);
        ctx.strokeStyle = 'rgba(40, 32, 26, 0.42)';
        ctx.lineWidth = Math.max(0.8, sc * 0.05);
        ctx.beginPath();
        ctx.moveTo(0, -sc * 3.22); ctx.lineTo(0, -sc * 1.94);
        ctx.moveTo(-sc * 0.96, -sc * 2.58); ctx.lineTo(sc * 0.96, -sc * 2.58);
        ctx.stroke();
        // 湿墨渐变黛瓦飞檐顶
        const wtRoofG = ctx.createLinearGradient(0, -sc * 4.55, 0, -sc * 3.22);
        wtRoofG.addColorStop(0.00, '#151918');
        wtRoofG.addColorStop(0.38, '#535c58');
        wtRoofG.addColorStop(0.78, '#28302e');
        wtRoofG.addColorStop(1.00, '#141817');
        ctx.fillStyle = wtRoofG;
        ctx.beginPath();
        ctx.moveTo(-sc * 1.98, -sc * 3.24);
        ctx.quadraticCurveTo(0, -sc * 4.86, sc * 1.98, -sc * 3.24);
        ctx.quadraticCurveTo(0, -sc * 3.55, -sc * 1.98, -sc * 3.24);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#c6922e';
        ctx.beginPath();
        ctx.arc(0, -sc * 4.46, sc * 0.19, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'ascend_terrace') {
        const sc = ppuS;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);
        drawSoftInkShadow2D(ctx, 0, sc * 0.35, sc * 12.2, sc * 7.6, 0.78);
        // 三阶八角水墨白玉升仙台（柔化淡墨边晕）
        const tiers = [
          { r: 5.0, y: 0, fillA: '#d5cebe', fillB: '#a8a193', edge: 'rgba(42, 49, 48, 0.52)' },
          { r: 3.75, y: -0.38, fillA: '#e4ddd0', fillB: '#beb6a6', edge: 'rgba(48, 57, 56, 0.48)' },
          { r: 2.5, y: -0.76, fillA: '#f2ece0', fillB: '#d2cab9', edge: 'rgba(181, 137, 50, 0.56)' },
        ];
        for (let ti = 0; ti < tiers.length; ti++) {
          const tr = tiers[ti];
          const rr = tr.r * sc;
          const ry = tr.y * sc;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (Math.PI * 2 * k) / 8 + Math.PI / 8;
            const px = Math.cos(a) * rr;
            const py = Math.sin(a) * rr * Y_SQUASH_2D + ry;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          const tg = ctx.createRadialGradient(-rr * 0.18, ry - rr * 0.12, rr * 0.1, 0, ry, rr);
          tg.addColorStop(0, tr.fillA);
          tg.addColorStop(1, tr.fillB);
          ctx.fillStyle = tg;
          ctx.fill();
          ctx.strokeStyle = tr.edge;
          ctx.lineWidth = Math.max(1.2, 1.7 * ps);
          ctx.stroke();
        }
        // 旋转金墨八卦环
        const baguaR = 2.05 * sc;
        drawBaguaArray2D(ctx, 0, -1.05 * sc, baguaR, baguaR * Y_SQUASH_2D, clockTime * (0.45 + worldStormFactor * 1.4), '#c89c3c', 0.45 + worldStormFactor * 0.55);

        // 宣纸柔晕「升仙台」匾额（飘逸行草题款）
        const fz = Math.max(12, Math.min(18, Math.round(sc * 0.68)));
        ctx.font = `italic 700 ${fz}px ${INK_CALLIGRAPHY_FONT}`;
        const lbl = '升仙台';
        const tw = ctx.measureText(lbl).width;
        const bw = tw + 24;
        const bh = fz + 10;
        const by = -sc * 4.55;
        const apG = ctx.createRadialGradient(0, by, 2, 0, by, bw * 0.65);
        apG.addColorStop(0, 'rgba(248, 243, 234, 0.94)');
        apG.addColorStop(0.8, 'rgba(238, 232, 220, 0.84)');
        apG.addColorStop(1, 'rgba(224, 216, 200, 0.50)');
        ctx.fillStyle = apG;
        fillSoftRoundRect2D(ctx, -bw * 0.5, by - bh * 0.5, bw, bh, bh * 0.36);
        ctx.strokeStyle = 'rgba(158, 48, 38, 0.52)';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.fillStyle = 'rgba(158, 48, 38, 0.85)';
        fillSoftRoundRect2D(ctx, -bw * 0.5 + 4, by - bh * 0.5 + 4, 3.2, bh - 8, 1.5);
        ctx.fillStyle = '#1b1a18';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lbl, 2, by);
        ctx.restore();
      } else if (p.kind === 'thunder_pillar') {
        const sc = ppuS;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);
        drawSoftInkShadow2D(ctx, 0, sc * 0.10, sc * 1.85, sc * 0.82, 0.72);
        // 镇雷石柱圆角水墨底座与收分玄墨柱身
        ctx.fillStyle = '#4a504e';
        fillSoftRoundRect2D(ctx, -sc * 0.46, -sc * 0.36, sc * 0.92, sc * 0.40, sc * 0.12);
        const tpG = ctx.createLinearGradient(-sc * 0.28, 0, sc * 0.28, 0);
        tpG.addColorStop(0, '#444b4d');
        tpG.addColorStop(0.5, '#25292b');
        tpG.addColorStop(1, '#141718');
        ctx.fillStyle = tpG;
        ctx.beginPath();
        ctx.moveTo(-sc * 0.30, -sc * 0.30);
        ctx.lineTo(-sc * 0.23, -sc * 3.35);
        ctx.lineTo(sc * 0.23, -sc * 3.35);
        ctx.lineTo(sc * 0.30, -sc * 0.30);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(196, 150, 60, 0.88)';
        fillSoftRoundRect2D(ctx, -sc * 0.32, -sc * 2.55, sc * 0.64, sc * 0.15, sc * 0.06);
        // 柱顶灵火盆 + 琥珀/碧玉灵焰
        ctx.fillStyle = '#3c4140';
        ctx.beginPath();
        ctx.moveTo(-sc * 0.24, -sc * 3.30);
        ctx.lineTo(-sc * 0.40, -sc * 3.58);
        ctx.lineTo(sc * 0.40, -sc * 3.58);
        ctx.lineTo(sc * 0.24, -sc * 3.30);
        ctx.closePath();
        ctx.fill();
        const flameCol = (p.idx % 2 === 0) ? '#f5b841' : '#4ad4a8';
        const pulse = 0.88 + Math.sin(clockTime * 4.2 + (p.idx || 0) * 1.5) * 0.15;
        ctx.fillStyle = flameCol;
        ctx.beginPath();
        ctx.arc(0, -sc * 3.85, sc * 0.26 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'region_stele') {
        // 秘境疆界入口「地界石碑」（二阶石座 + 收分墨石碑身 + 青苔碑帽 + 宣纸行草题额）
        const sc = ppuS * 0.96;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(pos.x, pos.y);
        drawSoftInkShadow2D(ctx, 0, sc * 0.10, sc * 2.8, sc * 1.1, 0.72);
        // 二阶石座
        ctx.fillStyle = '#3f3d3a';
        fillSoftRoundRect2D(ctx, -sc * 0.88, -sc * 0.34, sc * 1.76, sc * 0.40, sc * 0.08);
        ctx.fillStyle = '#5c5953';
        fillSoftRoundRect2D(ctx, -sc * 0.68, -sc * 0.56, sc * 1.36, sc * 0.26, sc * 0.06);
        // 收分风化墨石碑身
        ctx.fillStyle = '#55524d';
        ctx.beginPath();
        ctx.moveTo(-sc * 0.54, -sc * 0.54);
        ctx.lineTo(-sc * 0.42, -sc * 3.22);
        ctx.lineTo(sc * 0.42, -sc * 3.22);
        ctx.lineTo(sc * 0.54, -sc * 0.54);
        ctx.closePath();
        ctx.fill();
        // 秘境矿物色碑心铭条
        ctx.fillStyle = p.color || '#2b6b5c';
        fillSoftRoundRect2D(ctx, -sc * 0.08, -sc * 2.72, sc * 0.16, sc * 1.68, sc * 0.04);
        // 青苔檐带与石帽
        ctx.fillStyle = '#365044';
        fillSoftRoundRect2D(ctx, -sc * 0.56, -sc * 3.30, sc * 1.12, sc * 0.14, sc * 0.04);
        ctx.fillStyle = '#3c3a37';
        ctx.beginPath();
        ctx.moveTo(-sc * 0.62, -sc * 3.28);
        ctx.lineTo(0, -sc * 3.74);
        ctx.lineTo(sc * 0.62, -sc * 3.28);
        ctx.closePath();
        ctx.fill();
        // 浮空宣纸行草地界题额
        const fz = Math.max(11, Math.min(16, Math.round(sc * 0.62)));
        const subFz = Math.max(9, Math.min(12, Math.round(sc * 0.42)));
        ctx.font = `italic 700 ${fz}px ${INK_CALLIGRAPHY_FONT}`;
        const tw = ctx.measureText(p.name || '').width;
        const bw = Math.max(tw + 26, sc * 3.1);
        const bh = fz + subFz + 12;
        const by = -sc * 4.55;
        ctx.fillStyle = 'rgba(246, 241, 231, 0.90)';
        fillSoftRoundRect2D(ctx, -bw * 0.5, by - bh * 0.5, bw, bh, bh * 0.28);
        ctx.strokeStyle = p.color || '#2b6b5c';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.fillStyle = p.color || '#2b6b5c';
        fillSoftRoundRect2D(ctx, -bw * 0.5 + 4, by - bh * 0.5 + 4, 3.2, bh - 8, 1.5);
        ctx.fillStyle = '#1b1a18';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.name || '', 2, by - subFz * 0.48);
        ctx.font = `italic 600 ${subFz}px ${INK_CALLIGRAPHY_FONT}`;
        ctx.fillStyle = '#5a564f';
        ctx.fillText(p.tierTag || '', 2, by + fz * 0.48);
        ctx.restore();
      }
    }

    function drawExplorePoi2D(ctx, poi, ppu) {
      if (!poi || poi.isTownBuilding) return;
      const pos = w2s2D(poi.x, poi.z, terrainHeight(poi.x, poi.z), ppu);
      if (pos.dz > 44 || pos.x < -120 || pos.x > width + 120 || pos.y < -120 || pos.y > height + 120) return;
      const sc = ppu * pos.scale;
      const fade = getMistFade2D(pos.dz);
      ctx.save();
      ctx.globalAlpha = fade * (poi.ready ? 1.0 : 0.42);
      ctx.translate(pos.x, pos.y);
      // 地面光环
      if (poi.ready) {
        const pulse = 0.88 + Math.sin(clockTime * 3.6 + poi.x) * 0.14;
        ctx.strokeStyle = poi.color || '#d4a644';
        ctx.lineWidth = Math.max(1.5, 2.2 * pos.scale);
        ctx.beginPath();
        ctx.ellipse(0, 0, sc * 1.25 * pulse, sc * 0.72 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (poi.kind === 'stele') {
        ctx.fillStyle = '#5c6664';
        ctx.fillRect(-sc * 0.36, -sc * 1.9, sc * 0.72, sc * 1.9);
      } else if (poi.kind === 'spring') {
        ctx.fillStyle = '#4c96ad';
        ctx.beginPath();
        ctx.ellipse(0, -sc * 0.15, sc * 1.05, sc * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#a87a2a';
        ctx.fillRect(-sc * 0.58, -sc * 0.85, sc * 1.16, sc * 0.85);
        ctx.fillStyle = '#f2cc68';
        ctx.fillRect(-sc * 0.58, -sc * 0.55, sc * 1.16, sc * 0.16);
      }
      if (poi.ready) {
        const bob = Math.sin(clockTime * 3.2 + poi.z) * sc * 0.18;
        ctx.fillStyle = '#ffe58c';
        ctx.beginPath();
        ctx.arc(0, -sc * 2.15 + bob, sc * 0.24, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawFlyingSwordShape2D(ctx, len, shape, pal, withTassel, timeVal, customSpec = null) {
      const bladeCol = (pal && pal.blade) || '#f4faf7';
      const edgeCol = (pal && pal.edge) || '#2b6b5c';
      const guardCol = (pal && pal.guard) || '#c89738';
      const cm = customSpec ? getCustomSwordMetrics(customSpec) : null;
      const effLen = cm && cm.active ? len * cm.lenScale : len;
      const sh = cm && cm.active && cm.bladeStyle === 'longyuan'
        ? 'thunder'
        : cm && cm.active && cm.bladeStyle === 'zhongjian'
        ? 'heavy'
        : cm && cm.active && cm.guardStyle === 'bagua'
        ? 'bagua'
        : cm && cm.active && cm.guardStyle === 'lotus'
        ? 'lotus'
        : String(shape || 'classic');

      // 剑刃宽窄比例（朝 +X 指向剑尖；融合玩家自铸 blade_len / blade_width / curve）
      let bWidth = effLen * 0.132;
      if (sh === 'heavy') bWidth = effLen * 0.21;
      else if (sh === 'shield') bWidth = effLen * 0.185;
      else if (sh === 'lotus' || sh === 'talisman') bWidth = effLen * 0.112;
      if (cm && cm.active) {
        bWidth *= cm.widthScale;
      }
      const curveShift = cm && cm.active
        ? (cm.curve + (cm.bladeStyle === 'wanren' ? -0.18 : 0)) * effLen * 0.24
        : 0;
      const isTaixuFork = Boolean(cm && cm.active && cm.bladeStyle === 'taixu');
      len = effLen;

      // 1. 柔光水彩剑气外晕（双层柔晕，零生硬黑线轮廓）
      ctx.save();
      ctx.fillStyle = edgeCol;
      ctx.globalAlpha = 0.15;
      ctx.beginPath();
      ctx.moveTo(len * 0.68, curveShift);
      ctx.quadraticCurveTo(len * 0.36, -bWidth * 1.95 + curveShift * 0.45, -len * 0.22, -bWidth * 1.45);
      ctx.lineTo(-len * 0.26, 0);
      ctx.lineTo(-len * 0.22, bWidth * 1.45);
      ctx.quadraticCurveTo(len * 0.36, bWidth * 1.95 + curveShift * 0.45, len * 0.68, curveShift);
      ctx.closePath();
      ctx.fill();

      ctx.globalAlpha = 0.24;
      ctx.beginPath();
      ctx.moveTo(len * 0.63, curveShift);
      ctx.lineTo(len * 0.34, -bWidth * 1.38 + curveShift * 0.45);
      ctx.lineTo(-len * 0.20, -bWidth * 1.15);
      ctx.lineTo(-len * 0.20, bWidth * 1.15);
      ctx.lineTo(len * 0.34, bWidth * 1.38 + curveShift * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 2. 3D 立体双斜面剑刃（上半刃：受光银宣高光；下半刃：青黛/流派冷色阴影斜面）
      // 2A. 上半刃（受光亮面）
      ctx.fillStyle = bladeCol;
      ctx.beginPath();
      if (isTaixuFork) {
        ctx.moveTo(len * 0.62, curveShift - bWidth * 0.56);
        ctx.lineTo(len * 0.42, curveShift * 0.65);
        ctx.lineTo(len * 0.46, curveShift * 0.72 - bWidth * 0.85);
        ctx.lineTo(-len * 0.18, -bWidth * 0.92);
      } else {
        ctx.moveTo(len * 0.60, curveShift);
        if (sh === 'thunder') {
          ctx.lineTo(len * 0.38, -bWidth * 0.98 + curveShift * 0.58);
          ctx.lineTo(len * 0.23, -bWidth * 0.56 + curveShift * 0.36);
          ctx.lineTo(len * 0.08, -bWidth * 1.12 + curveShift * 0.18);
          ctx.lineTo(-len * 0.18, -bWidth * 0.92);
        } else {
          ctx.lineTo(len * 0.35, -bWidth + curveShift * 0.48);
          ctx.lineTo(-len * 0.18, -bWidth * 0.92);
        }
      }
      ctx.lineTo(-len * 0.18, 0);
      ctx.closePath();
      ctx.fill();

      // 上半刃冷玉边缘高光
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(len * 0.58, curveShift);
      ctx.lineTo(len * 0.33, -bWidth * 0.62 + curveShift * 0.48);
      ctx.lineTo(-len * 0.14, -bWidth * 0.50);
      ctx.lineTo(-len * 0.14, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 2B. 下半刃（3D 背光阴影斜面：基色 + 流派矿彩 + 深黛影）
      ctx.beginPath();
      if (isTaixuFork) {
        ctx.moveTo(len * 0.42, curveShift * 0.65);
        ctx.lineTo(-len * 0.18, 0);
        ctx.lineTo(-len * 0.18, bWidth * 0.92);
        ctx.lineTo(len * 0.46, curveShift * 0.72 + bWidth * 0.85);
        ctx.lineTo(len * 0.62, curveShift + bWidth * 0.56);
      } else {
        ctx.moveTo(len * 0.60, curveShift);
        ctx.lineTo(-len * 0.18, 0);
        if (sh === 'thunder') {
          ctx.lineTo(-len * 0.18, bWidth * 0.92);
          ctx.lineTo(len * 0.08, bWidth * 1.12 + curveShift * 0.18);
          ctx.lineTo(len * 0.23, bWidth * 0.56 + curveShift * 0.36);
          ctx.lineTo(len * 0.38, bWidth * 0.98 + curveShift * 0.58);
        } else {
          ctx.lineTo(-len * 0.18, bWidth * 0.92);
          ctx.lineTo(len * 0.35, bWidth + curveShift * 0.48);
        }
      }
      ctx.closePath();
      ctx.fillStyle = '#bccac6';
      ctx.fill();
      ctx.save();
      ctx.globalAlpha = 0.44;
      ctx.fillStyle = edgeCol;
      ctx.fill();
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = '#18242a';
      ctx.fill();
      ctx.restore();

      // 2C. 锐利剑脊寒芒与血槽灵光
      ctx.strokeStyle = edgeCol;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = Math.max(1.0, len * 0.028);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-len * 0.16, bWidth * 0.08);
      ctx.quadraticCurveTo(len * 0.22, curveShift * 0.36, len * 0.48, curveShift * 0.82);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 253, 246, 0.94)';
      ctx.globalAlpha = 1;
      ctx.lineWidth = Math.max(0.9, len * 0.024);
      ctx.beginPath();
      ctx.moveTo(-len * 0.16, -bWidth * 0.04);
      ctx.quadraticCurveTo(len * 0.24, curveShift * 0.38, len * 0.56, curveShift * 0.94);
      ctx.stroke();

      // 3. 立体雕塑流派护手（6 大造型 + 暗面底托 + 受光金棱 + 发光灵核）
      const gx = -len * 0.18;
      ctx.save();
      if (sh === 'heavy') {
        ctx.fillStyle = '#6c4d1e';
        ctx.fillRect(gx - len * 0.075, -bWidth * 1.82, len * 0.13, bWidth * 3.64);
        ctx.fillStyle = guardCol;
        ctx.fillRect(gx - len * 0.065, -bWidth * 1.72, len * 0.09, bWidth * 3.44);
        ctx.fillStyle = 'rgba(255, 240, 184, 0.58)';
        ctx.fillRect(gx - len * 0.05, -bWidth * 1.65, len * 0.04, bWidth * 1.65);
      } else if (sh === 'shield') {
        ctx.fillStyle = '#755320';
        ctx.beginPath();
        ctx.moveTo(gx + len * 0.07, -bWidth * 1.95);
        ctx.quadraticCurveTo(gx + len * 0.15, 0, gx + len * 0.07, bWidth * 1.95);
        ctx.lineTo(gx - len * 0.09, bWidth * 1.48);
        ctx.lineTo(gx - len * 0.09, -bWidth * 1.48);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = guardCol;
        ctx.beginPath();
        ctx.moveTo(gx + len * 0.06, -bWidth * 1.85);
        ctx.quadraticCurveTo(gx + len * 0.13, -bWidth * 0.2, gx + len * 0.05, bWidth * 1.2);
        ctx.lineTo(gx - len * 0.07, bWidth * 0.9);
        ctx.lineTo(gx - len * 0.07, -bWidth * 1.38);
        ctx.closePath();
        ctx.fill();
      } else if (sh === 'thunder') {
        ctx.fillStyle = guardCol;
        ctx.beginPath();
        ctx.moveTo(gx + len * 0.13, -bWidth * 2.15);
        ctx.lineTo(gx - len * 0.02, -bWidth * 0.72);
        ctx.lineTo(gx - len * 0.07, 0);
        ctx.lineTo(gx - len * 0.02, bWidth * 0.72);
        ctx.lineTo(gx + len * 0.13, bWidth * 2.15);
        ctx.lineTo(gx - len * 0.07, bWidth * 1.18);
        ctx.lineTo(gx - len * 0.07, -bWidth * 1.18);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 242, 186, 0.52)';
        ctx.beginPath();
        ctx.moveTo(gx + len * 0.11, -bWidth * 1.95);
        ctx.lineTo(gx - len * 0.05, -bWidth * 1.05);
        ctx.lineTo(gx - len * 0.05, 0);
        ctx.lineTo(gx, -bWidth * 0.65);
        ctx.closePath();
        ctx.fill();
      } else if (sh === 'bagua') {
        ctx.fillStyle = '#735320';
        ctx.beginPath();
        ctx.arc(gx, 0, bWidth * 1.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = guardCol;
        ctx.beginPath();
        ctx.arc(gx - bWidth * 0.10, -bWidth * 0.10, bWidth * 1.20, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 244, 198, 0.62)';
        ctx.lineWidth = Math.max(0.8, len * 0.02);
        ctx.beginPath();
        ctx.arc(gx, 0, bWidth * 0.78, -Math.PI * 0.85, Math.PI * 0.25);
        ctx.stroke();
      } else if (sh === 'talisman') {
        ctx.fillStyle = guardCol;
        ctx.beginPath();
        ctx.moveTo(gx + len * 0.06, -bWidth * 2.05);
        ctx.lineTo(gx - len * 0.06, -bWidth * 1.12);
        ctx.lineTo(gx - len * 0.06, bWidth * 1.12);
        ctx.lineTo(gx + len * 0.06, bWidth * 2.05);
        ctx.lineTo(gx - len * 0.01, 0);
        ctx.closePath();
        ctx.fill();
        // 凌空旋绕灵符
        const ty = Math.sin(timeVal * 5.0) * bWidth * 1.9;
        ctx.fillStyle = '#f5dc82';
        ctx.fillRect(len * 0.05, ty - 2.6, 7.5, 4.4);
        ctx.fillStyle = '#c83e2b';
        ctx.fillRect(len * 0.07, ty - 0.9, 4.2, 1.2);
      } else if (sh === 'lotus') {
        for (const s of [-1, 1]) {
          ctx.fillStyle = s < 0 ? guardCol : '#8f6724';
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.quadraticCurveTo(gx + len * 0.11, s * bWidth * 1.45, gx + len * 0.05, s * bWidth * 2.25);
          ctx.quadraticCurveTo(gx - len * 0.09, s * bWidth * 1.52, gx - len * 0.04, 0);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        // classic 云纹飞翼立体护手
        ctx.fillStyle = '#7e5a22';
        ctx.beginPath();
        ctx.moveTo(gx + len * 0.09, -bWidth * 1.98);
        ctx.quadraticCurveTo(gx - len * 0.04, -bWidth * 0.92, gx - len * 0.07, 0);
        ctx.quadraticCurveTo(gx - len * 0.04, bWidth * 0.92, gx + len * 0.09, bWidth * 1.98);
        ctx.lineTo(gx - len * 0.09, bWidth * 1.28);
        ctx.lineTo(gx - len * 0.09, -bWidth * 1.28);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = guardCol;
        ctx.beginPath();
        ctx.moveTo(gx + len * 0.08, -bWidth * 1.92);
        ctx.quadraticCurveTo(gx - len * 0.03, -bWidth * 0.88, gx - len * 0.05, 0);
        ctx.lineTo(gx - len * 0.08, 0);
        ctx.lineTo(gx - len * 0.08, -bWidth * 1.22);
        ctx.closePath();
        ctx.fill();
      }

      // 护手中心发光灵石核心
      ctx.fillStyle = edgeCol;
      ctx.beginPath();
      ctx.arc(gx - len * 0.01, 0, bWidth * 0.54, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff9e4';
      ctx.beginPath();
      ctx.arc(gx - len * 0.015, -bWidth * 0.10, bWidth * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 4. 立体缠丝剑柄与宝珠剑首
      ctx.fillStyle = '#382c22';
      ctx.beginPath();
      ctx.moveTo(gx - len * 0.05, -bWidth * 0.44);
      ctx.lineTo(gx - len * 0.24, -bWidth * 0.36);
      ctx.lineTo(gx - len * 0.24, bWidth * 0.36);
      ctx.lineTo(gx - len * 0.05, bWidth * 0.44);
      ctx.closePath();
      ctx.fill();

      // 剑柄受光高光棱
      ctx.fillStyle = '#6d5642';
      ctx.fillRect(gx - len * 0.23, -bWidth * 0.34, len * 0.17, bWidth * 0.28);

      // 剑首金珠（阴影+高光）
      ctx.fillStyle = '#8b6322';
      ctx.beginPath();
      ctx.arc(gx - len * 0.26, 0, bWidth * 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2d078';
      ctx.beginPath();
      ctx.arc(gx - len * 0.275, -bWidth * 0.14, bWidth * 0.34, 0, Math.PI * 2);
      ctx.fill();

      // 5. 飘逸双股朱砂墨绸剑穗（正弦波书法律动）
      if (withTassel) {
        const wag = Math.sin(timeVal * 7.6) * bWidth * 1.25;
        const wag2 = Math.cos(timeVal * 6.2) * bWidth * 1.65;
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(182, 42, 32, 0.36)';
        ctx.lineWidth = Math.max(3.2, len * 0.072);
        ctx.beginPath();
        ctx.moveTo(gx - len * 0.29, 0);
        ctx.bezierCurveTo(gx - len * 0.42, wag, gx - len * 0.52, -wag * 0.5 + wag2 * 0.5, gx - len * 0.66, wag2);
        ctx.stroke();

        ctx.strokeStyle = '#c8362a';
        ctx.lineWidth = Math.max(1.8, len * 0.044);
        ctx.beginPath();
        ctx.moveTo(gx - len * 0.29, 0);
        ctx.bezierCurveTo(gx - len * 0.42, wag, gx - len * 0.52, -wag * 0.5 + wag2 * 0.5, gx - len * 0.66, wag2);
        ctx.stroke();

        ctx.strokeStyle = '#f28b6e';
        ctx.lineWidth = Math.max(0.9, len * 0.020);
        ctx.beginPath();
        ctx.moveTo(gx - len * 0.29, -bWidth * 0.08);
        ctx.quadraticCurveTo(gx - len * 0.44, wag * 0.6 + 2.0, gx - len * 0.58, wag2 * 0.7 + 3.2);
        ctx.stroke();
      }
    }

    /* 仙风道骨 2D 剑修渲染器（主角与同屏共战道友共用：修长鹤氅、广袖、双肩拱形白青披帛、白玉发冠/斗笠、持剑与脚踏御剑） */
    function drawHero2D(ctx, ppu, alphaOverride = 1, customPos = null, customFacing = null, customYujian = null, peerOpts = null) {
      const isPeer = Boolean(peerOpts);
      const hx = isPeer ? peerOpts.x : (customPos ? customPos.x : heroPos.x);
      const hy = isPeer ? peerOpts.y : (customPos ? customPos.y : heroPos.y);
      const hz = isPeer ? peerOpts.z : (customPos ? customPos.z : heroPos.z);
      const facing = isPeer ? peerOpts.facing : (customFacing !== null ? customFacing : heroFacing);
      const isYujian = isPeer ? Boolean(peerOpts.isYujian) : (customYujian !== null ? Boolean(customYujian) : isHeroYujian());
      const mode = isPeer ? (peerOpts.actionMode || 'idle') : (customPos ? 'dash' : heroActionMode);
      const phaseOff = isPeer ? (peerOpts.phase || 0) : 0;
      const tAnim = clockTime + phaseOff;
      const stageVal = isPeer ? (peerOpts.realmStage || 2) : cfgRealmStage;
      const swShape = isPeer ? (peerOpts.swordShape || 'classic') : cfgSwordShape;
      const palUse = isPeer
        ? { blade: '#f5f2ea', edge: peerOpts.color || '#2b6b5c', guard: '#a6823c', vfx: peerOpts.color || '#2b6b5c' }
        : cfgPalette;

      const moveSpeedNow = isPeer ? Math.hypot(peerOpts.vx || 0, peerOpts.vz || 0) : Math.hypot(heroVel.x, heroVel.z);
      const speedRatio = Math.min(1.0, moveSpeedNow / 8.0);
      const isWalking = mode === 'walk';
      const isRiding = mode === 'yujian_ride';
      const isCasting = mode === 'cast';
      const isDashing = mode === 'dash';
      const isSlashing = mode === 'slash1' || mode === 'slash2' || mode === 'slash3';

      const castProg = isCasting && !isPeer ? Math.max(0, Math.min(1, 1 - castTimer / castDuration)) : 0;
      const slashProg = isSlashing
        ? (isPeer ? Math.max(0, Math.min(1, 1 - (peerOpts.slashTimer || 0) / (peerOpts.slashDuration || 0.28))) : Math.max(0, Math.min(1, 1 - slashTimer / slashDuration)))
        : 0;
      const comboForm = isPeer ? (peerOpts.slashCombo || 0) : activeComboForm;
      const swingSin = isPeer ? Math.sin((peerOpts.slashSwing || 0) * Math.PI) : (customPos ? 0 : Math.sin(slashSwing * Math.PI));

      // 悬停抬升高度（仙风御剑浮空微荡，步行轻盈迈步）
      const hoverLiftUnits = isCasting
        ? (0.54 + Math.sin(castProg * Math.PI) * 0.42 + Math.sin(tAnim * 7.2) * 0.08)
        : isRiding
        ? (0.64 + Math.sin(tAnim * 3.6) * 0.13)
        : isYujian
        ? (0.44 + Math.sin(tAnim * 2.8) * 0.11)
        : (isWalking ? Math.abs(Math.sin(tAnim * 9.8)) * speedRatio * 0.13 : Math.sin(tAnim * 2.3) * 0.04);

      const pos = w2s2D(hx, hz, hy, ppu);
      if (pos.dz > 46) return;
      const ps = pos.scale;
      const ppuS = ppu * ps;
      const vfxCol = palUse.vfx || cfgBladeColor || '#2b6b5c';
      const sc = ppuS * (isPeer ? 1.34 : 1.48);
      const bodyY = pos.y - hoverLiftUnits * ppuS * 0.85;
      const faceDir = Math.cos(facing) >= 0 ? 1 : -1;
      const stride = isWalking ? Math.sin(tAnim * 9.8) * Math.max(0.42, speedRatio) : 0;
      const strideCos = isWalking ? Math.cos(tAnim * 9.8) * Math.max(0.42, speedRatio) : 0;
      const windWave = Math.sin(tAnim * 4.8) * (0.20 + speedRatio * 0.52 + (isCasting ? 0.48 : 0));
      const windWave2 = Math.cos(tAnim * 3.9) * (0.18 + speedRatio * 0.44 + (isCasting ? 0.40 : 0));
      const velBack = -faceDir * (0.34 + speedRatio * 0.68 + (isDashing ? 0.60 : 0));

      ctx.save();
      const deadAlpha = (!isPeer && !customPos && heroDeadTimer > 0) ? 0.32 : 1.0;
      ctx.globalAlpha = alphaOverride * deadAlpha * (isPeer ? getMistFade2D(pos.dz) : 1.0);

      // 0. 御剑乘风流线型淡化水墨尾迹（曲线渐细贝塞尔流风带，彻底取代生硬等宽直线/矩形拖线）
      if (!isPeer && alphaOverride > 0.9 && heroTrail2d.length >= 3 && (isRiding || isDashing || speedRatio > 0.18)) {
        const nTrail = Math.min(heroTrail2d.length, 16);
        const speedFade = Math.min(1.0, Math.max(0.0, (speedRatio - 0.12) * 1.45) + (isDashing ? 0.5 : 0));
        if (speedFade > 0.03) {
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          const bands = isRiding || isDashing ? 2 : 1;
          for (let band = 0; band < bands; band++) {
            const yLift = isRiding ? (0.40 + band * 0.22) : 0.92;
            const waveAmp = (band === 0 ? 0.24 : 0.32);
            const wavePhase = band * 2.3;
            let startIdx = 0;
            for (let i = 0; i < nTrail; i++) {
              const pt = heroTrail2d[i];
              const t = i / (nTrail - 1);
              const sp = w2s2D(pt.x, pt.z, pt.y + yLift, ppu);
              const wv = Math.sin(tAnim * 6.2 - i * 0.68 + wavePhase) * (1 - t) * ppu * sp.scale * waveAmp;
              _trail2dPtsX[i] = sp.x + wv;
              _trail2dPtsY[i] = sp.y + wv * 0.28;
              _trail2dPtsS[i] = sp.scale;
              if (i > 0 && Math.hypot(_trail2dPtsX[i] - _trail2dPtsX[i - 1], _trail2dPtsY[i] - _trail2dPtsY[i - 1]) > sc * 5.5) {
                startIdx = i;
              }
            }
            const segBaseW = Math.max(1.4, ppuS * (isDashing ? 0.38 : (isRiding ? 0.28 : 0.17)) * (band === 0 ? 1.0 : 0.46));
            const maxA = (band === 0 ? (isDashing ? 0.42 : 0.30) : (isDashing ? 0.48 : 0.36)) * speedFade * alphaOverride;
            ctx.strokeStyle = band === 0 ? vfxCol : '#eff6f2';
            for (let i = startIdx + 1; i < nTrail - 1; i++) {
              const t = (i - startIdx) / Math.max(1, (nTrail - 1 - startIdx));
              // 首尾双向柔化：尾端平滑渐隐至 0，剑尾柔顺衔接不突兀
              const leadFeather = t > 0.86 ? Math.max(0.18, 1.0 - (t - 0.86) * 4.2) : 1.0;
              const fade = Math.pow(t, 1.85) * leadFeather;
              if (fade < 0.015) continue;
              const x0 = (_trail2dPtsX[i - 1] + _trail2dPtsX[i]) * 0.5;
              const y0 = (_trail2dPtsY[i - 1] + _trail2dPtsY[i]) * 0.5;
              const x1 = (_trail2dPtsX[i] + _trail2dPtsX[i + 1]) * 0.5;
              const y1 = (_trail2dPtsY[i] + _trail2dPtsY[i + 1]) * 0.5;
              ctx.globalAlpha = maxA * fade;
              ctx.lineWidth = Math.max(0.7, segBaseW * (0.10 + 0.90 * Math.pow(t, 1.15)) * leadFeather);
              ctx.beginPath();
              ctx.moveTo(x0, y0);
              ctx.quadraticCurveTo(_trail2dPtsX[i], _trail2dPtsY[i], x1, y1);
              ctx.stroke();
            }
          }
          ctx.restore();
        }
      } else if (isPeer && alphaOverride > 0.9 && (isRiding || speedRatio > 0.32)) {
        // 同屏道友御剑滑行柔化弯曲流风尾迹（两段渐细贝塞尔清风，无生硬直线）
        const pFade = Math.min(1.0, speedRatio * 1.15) * getMistFade2D(pos.dz) * alphaOverride;
        const backX = -Math.cos(facing);
        const backY = -Math.sin(facing) * Y_SQUASH_2D;
        const len = sc * (1.55 + speedRatio * 1.15);
        ctx.save();
        ctx.lineCap = 'round';
        for (let b = 0; b < 2; b++) {
          const wv = Math.sin(tAnim * 5.6 + b * 2.2) * sc * 0.22;
          const sx = pos.x + backX * sc * 0.32;
          const sy = bodyY + sc * (0.04 - b * 0.14);
          const mx = sx + backX * len * 0.52 - backY * wv;
          const my = sy + backY * len * 0.52 + backX * wv * 0.45;
          const ex = sx + backX * len + backY * wv * 0.7;
          const ey = sy + backY * len - backX * wv * 0.35;
          ctx.strokeStyle = b === 0 ? vfxCol : '#eff6f2';
          ctx.globalAlpha = pFade * (b === 0 ? 0.24 : 0.28);
          ctx.lineWidth = Math.max(1.0, sc * (b === 0 ? 0.12 : 0.06));
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(mx, my, (mx + ex) * 0.5, (my + ey) * 0.5);
          ctx.stroke();
          ctx.globalAlpha = pFade * (b === 0 ? 0.10 : 0.12);
          ctx.lineWidth = Math.max(0.6, sc * (b === 0 ? 0.05 : 0.028));
          ctx.beginPath();
          ctx.moveTo((mx + ex) * 0.5, (my + ey) * 0.5);
          ctx.quadraticCurveTo(ex - backX * len * 0.12, ey - backY * len * 0.12, ex, ey);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 1. 足下泼墨接触影与灵气微环
      if (alphaOverride > 0.9) {
        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.scale(1, Y_SQUASH_2D);
        const shadowScale = Math.max(0.70, 1.0 - hoverLiftUnits * 0.24);
        ctx.fillStyle = `rgba(20, 24, 24, ${(0.28 * shadowScale).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, ppuS * (isPeer ? 0.76 : 0.88) * shadowScale, ppuS * (isPeer ? 0.50 : 0.58) * shadowScale, 0, 0, Math.PI * 2);
        ctx.fill();

        if (!isPeer && isCasting) {
          const castRad = ppuS * (1.85 + Math.sin(castProg * Math.PI) * 2.35);
          const castAlpha = Math.sin(castProg * Math.PI);
          if (calligraphySanctumStamp2d) {
            ctx.save();
            ctx.rotate(tAnim * 1.9);
            ctx.globalAlpha = Math.min(0.92, castAlpha * 0.95);
            ctx.drawImage(calligraphySanctumStamp2d, -castRad, -castRad, castRad * 2, castRad * 2);
            ctx.restore();
          }
          ctx.strokeStyle = '#d9b55c';
          ctx.globalAlpha = castAlpha * 0.76;
          ctx.lineWidth = Math.max(1.8, 2.5 * ps);
          ctx.beginPath();
          ctx.arc(0, 0, castRad * 0.86, tAnim * 2.6, tAnim * 2.6 + Math.PI * 1.68);
          ctx.stroke();
        }

        // sw51 四大篇章足下灵环演化（第1篇章凡胎素墨清环 / 第2篇章流派灵环 / 第3篇章流派古金环 / 第4篇章金玉双环）
        const chNoFoot = isPeer ? resolveRealmChapterNo(stageVal) : currentChapterNo;
        const schoolTint2d = isPeer ? vfxCol : getRealmSchoolTintHex();
        if (heroImmortalAuraStamp2d) {
          const iaR = ppuS * (isPeer ? 1.16 : (chNoFoot <= 1 ? 1.24 : (chNoFoot === 2 ? 1.48 : (chNoFoot === 3 ? 1.60 : 1.72))));
          ctx.save();
          ctx.globalAlpha = isPeer ? 0.44 : (chNoFoot <= 1 ? 0.30 : (chNoFoot === 2 ? 0.64 : (chNoFoot === 3 ? 0.78 : 0.88)));
          ctx.drawImage(heroImmortalAuraStamp2d, -iaR, -iaR, iaR * 2, iaR * 2);
          ctx.restore();
        }
        ctx.lineCap = 'round';
        if (chNoFoot <= 1) {
          // 第1篇章（凡胎炼体）：清淡素雾细环，干净克制
          ctx.strokeStyle = 'rgba(116, 146, 138, 0.52)';
          ctx.globalAlpha = isPeer ? 0.22 : (0.28 + arrayPulse * 0.14);
          ctx.lineWidth = Math.max(1.0, 1.35 * ps);
          ctx.beginPath();
          ctx.arc(0, 0, ppuS * (isPeer ? 0.96 : 1.12), tAnim * 0.45, tAnim * 0.45 + Math.PI * 1.42);
          ctx.stroke();
        } else {
          // 第2~4篇章：流派矿石灵气脉冲足环
          const qiPulseR = ppuS * ((isPeer ? 1.06 : (chNoFoot >= 4 ? 1.42 : (chNoFoot === 3 ? 1.34 : 1.26))) + Math.sin(tAnim * 2.6) * 0.05);
          ctx.strokeStyle = chNoFoot >= 4 ? '#4eb494' : schoolTint2d;
          ctx.globalAlpha = isPeer ? 0.36 : (0.50 + Math.sin(tAnim * 2.6) * 0.10 + arrayPulse * 0.22);
          ctx.lineWidth = Math.max(1.5, 2.2 * ps);
          ctx.beginPath();
          ctx.arc(0, 0, qiPulseR, tAnim * 0.65, tAnim * 0.65 + Math.PI * 1.64);
          ctx.stroke();

          // 四方流派灵点
          ctx.fillStyle = chNoFoot >= 4 ? '#ecd078' : schoolTint2d;
          ctx.globalAlpha = isPeer ? 0.38 : 0.70;
          for (let k = 0; k < 4; k++) {
            const qa = tAnim * 0.55 + k * Math.PI * 0.5;
            ctx.beginPath();
            ctx.arc(Math.cos(qa) * qiPulseR, Math.sin(qa) * qiPulseR, Math.max(1.4, 2.1 * ps), 0, Math.PI * 2);
            ctx.fill();
          }

          // 第4篇章（化神合道）：外层古金玉韵反旋大灵环
          if (chNoFoot >= 4 && !isPeer) {
            const outerR = ppuS * (1.76 + Math.cos(tAnim * 2.0) * 0.05);
            ctx.strokeStyle = '#d8b45c';
            ctx.globalAlpha = 0.56 + Math.cos(tAnim * 2.0) * 0.10;
            ctx.lineWidth = Math.max(1.6, 2.2 * ps);
            ctx.beginPath();
            ctx.arc(0, 0, outerR, -tAnim * 0.42, -tAnim * 0.42 + Math.PI * 1.56);
            ctx.stroke();
          }
        }
        ctx.restore();

        // 第2~4篇章：周身徐徐升腾的细碎灵气墨尘（零分配）
        if (chNoFoot >= 2 && !isPeer) {
          const moteCount = chNoFoot === 2 ? 5 : (chNoFoot === 3 ? 6 : 8);
          ctx.save();
          ctx.fillStyle = chNoFoot >= 4 ? '#d8c272' : schoolTint2d;
          for (let i = 0; i < moteCount; i++) {
            const u = (tAnim * (0.34 + (i % 4) * 0.06) + i / moteCount) % 1.0;
            const ang = tAnim * 0.72 + (i * Math.PI * 2) / moteCount;
            const rad = ppuS * (0.86 + (i % 3) * 0.16) * (1.0 - u * 0.22);
            const mx = pos.x + Math.cos(ang) * rad;
            const my = pos.y - u * sc * 1.92 + Math.sin(ang) * rad * Y_SQUASH_2D * 0.32;
            const env = Math.sin(u * Math.PI);
            ctx.globalAlpha = alphaOverride * 0.62 * env;
            ctx.beginPath();
            ctx.arc(mx, my, Math.max(1.2, (1.7 + (i % 2) * 0.7) * ps * env), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // 2. 御剑阶段：足下横踏单柄本命飞剑（挥斩时飞剑离足化虹出击）
      const rideSwordUnderfoot = isYujian && !isSlashing;
      if (rideSwordUnderfoot) {
        ctx.save();
        ctx.translate(pos.x, bodyY + sc * 0.04);
        const rideTilt = isRiding ? (faceDir * 0.07) : 0;
        ctx.rotate(facing * 0.14 + rideTilt);
        if (alphaOverride > 0.9 && heroAuraStamp2d) {
          ctx.save();
          ctx.globalAlpha = isRiding ? 0.56 : 0.36;
          ctx.drawImage(heroAuraStamp2d, -sc * 1.38, -sc * 0.38, sc * 2.76, sc * 0.76);
          ctx.restore();
        }
        ctx.scale(faceDir, 0.70);
        drawFlyingSwordShape2D(ctx, sc * 2.08, swShape, palUse, true, tAnim, isPeer ? null : cfgCustomSword);
        ctx.restore();
      }

      // 3. 仙风道骨剑修本体（修长鹤氅比例 + 双肩拱形白青披帛 + 广袖飘逸）
      ctx.save();
      ctx.translate(pos.x, bodyY);

      const bodyTilt = isDashing
        ? faceDir * 0.22
        : isRiding
        ? faceDir * 0.10
        : isWalking
        ? faceDir * 0.06
        : isSlashing
        ? faceDir * (comboForm === 1 ? -0.09 : 0.12) * swingSin
        : 0;
      ctx.rotate(bodyTilt);

      // 3.0 sw51 第3~4篇章背后悬浮宋画剑轮光相 + 微缩灵剑环绕（第1~2篇章完全隐藏）
      const chNoBack = isPeer ? resolveRealmChapterNo(stageVal) : currentChapterNo;
      if (chNoBack >= 3 && alphaOverride > 0.65) {
        const haloCy = -sc * 1.26;
        const primaryStamp = getRealmHaloCanvas2D('primary');
        if (chNoBack >= 4) {
          const celStamp = getRealmHaloCanvas2D('celestial');
          if (celStamp) {
            const cr = sc * (1.26 + Math.cos(tAnim * 1.7) * 0.04);
            ctx.save();
            ctx.translate(0, haloCy);
            ctx.rotate(tAnim * 0.30);
            ctx.globalAlpha = alphaOverride * 0.82;
            ctx.drawImage(celStamp, -cr, -cr, cr * 2, cr * 2);
            ctx.restore();
          }
        }
        if (primaryStamp) {
          const pr = sc * ((chNoBack >= 4 ? 0.98 : 0.92) + Math.sin(tAnim * 2.0) * 0.03);
          ctx.save();
          ctx.translate(0, haloCy);
          ctx.rotate(-tAnim * 0.44);
          ctx.globalAlpha = alphaOverride * (chNoBack >= 4 ? 0.88 : 0.80);
          ctx.drawImage(primaryStamp, -pr, -pr, pr * 2, pr * 2);
          ctx.restore();
        }
        // 环绕微缩灵剑剪影（第3篇章 2 柄，第4篇章 4 柄）
        const nOrbitSw = chNoBack >= 4 ? 4 : 2;
        const orbitR2d = sc * (chNoBack >= 4 ? 1.08 : 0.88);
        const orbitSpd2d = chNoBack >= 4 ? 0.95 : 0.72;
        const swLen = sc * 0.44;
        const swW = Math.max(1.8, sc * 0.072);
        for (let i = 0; i < nOrbitSw; i++) {
          const a = tAnim * orbitSpd2d + (i * Math.PI * 2) / nOrbitSw;
          const sx = Math.cos(a) * orbitR2d;
          const sy = haloCy + Math.sin(a) * orbitR2d;
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(a + Math.PI * 0.5);
          // 柔和剑芒外晕
          ctx.fillStyle = chNoBack >= 4 ? 'rgba(138, 228, 198, 0.34)' : 'rgba(232, 198, 110, 0.34)';
          ctx.beginPath();
          ctx.ellipse(0, 0, swLen * 0.62, swW * 1.45, 0, 0, Math.PI * 2);
          ctx.fill();
          // 剑身菱脊剪影
          ctx.fillStyle = chNoBack >= 4 ? '#f2fcf7' : '#faf2d8';
          ctx.strokeStyle = '#2a2622';
          ctx.lineWidth = Math.max(0.7, 0.9 * ps);
          ctx.beginPath();
          ctx.moveTo(swLen * 0.56, 0);
          ctx.lineTo(-swLen * 0.30, -swW);
          ctx.lineTo(-swLen * 0.46, 0);
          ctx.lineTo(-swLen * 0.30, swW);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // 古金剑格
          ctx.strokeStyle = '#cfa03c';
          ctx.lineWidth = Math.max(1.2, swW * 0.55);
          ctx.beginPath();
          ctx.moveTo(-swLen * 0.24, -swW * 1.45);
          ctx.lineTo(-swLen * 0.24, swW * 1.45);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 3.1 背后拱形飘逸「披帛」仙绸（白绢+淡青晕染，绕肩凌空生姿）
      const piboLift = (isCasting ? -sc * 0.26 : 0) + windWave * sc * 0.10;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(246, 243, 234, 0.86)';
      ctx.lineWidth = Math.max(2.6, sc * 0.13);
      ctx.beginPath();
      ctx.moveTo(velBack * sc * 1.42, -sc * 0.36 + piboLift);
      ctx.bezierCurveTo(
        velBack * sc * 1.05, -sc * 1.35 + piboLift,
        -faceDir * sc * 0.52, -sc * 2.06 + windWave2 * sc * 0.08,
        0, -sc * 1.98 + windWave * sc * 0.06
      );
      ctx.bezierCurveTo(
        faceDir * sc * 0.56, -sc * 2.04 - windWave2 * sc * 0.08,
        faceDir * sc * 0.96 + velBack * sc * 0.25, -sc * 1.24 + piboLift * 0.6,
        faceDir * sc * 0.72 + velBack * sc * 0.65, -sc * 0.42 + windWave2 * sc * 0.14
      );
      ctx.stroke();

      // 披帛内缘淡青墨勾边
      ctx.strokeStyle = vfxCol;
      ctx.globalAlpha = alphaOverride * 0.42;
      ctx.lineWidth = Math.max(1.1, sc * 0.045);
      ctx.stroke();
      ctx.restore();

      // 3.2 轻盈踏云双履与窄裤脚（步行微摆，御剑稳立）
      const legSpreadL = isYujian ? -sc * 0.16 : (-sc * 0.12 + stride * sc * 0.24);
      const legSpreadR = isYujian ?  sc * 0.16 : ( sc * 0.12 - stride * sc * 0.24);
      const liftL = isWalking ? Math.max(0, strideCos) * sc * 0.11 : 0;
      const liftR = isWalking ? Math.max(0, -strideCos) * sc * 0.11 : 0;

      ctx.fillStyle = '#1b1d1e';
      ctx.beginPath();
      ctx.ellipse(legSpreadL + faceDir * sc * 0.03, -sc * 0.05 - liftL, sc * 0.12, sc * 0.06, 0, 0, Math.PI * 2);
      ctx.ellipse(legSpreadR + faceDir * sc * 0.03, -sc * 0.05 - liftR, sc * 0.12, sc * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3.3 后侧广袖（随风舒展）
      const backArmRot = isCasting
        ? -faceDir * 1.10
        : isRiding
        ? faceDir * 0.36
        : isWalking
        ? -stride * 0.45
        : 0;
      ctx.save();
      ctx.translate(-faceDir * sc * 0.18, -sc * 1.56);
      ctx.rotate(backArmRot);
      ctx.fillStyle = '#d7dfd9';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-faceDir * sc * 0.40, sc * 0.30, -faceDir * sc * 0.34, sc * 0.72);
      ctx.quadraticCurveTo(-faceDir * sc * 0.12, sc * 0.68, faceDir * sc * 0.04, sc * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 3.4 修长宣白鹤氅长袍（清瘦收腰 + 宽摆流韵 + 下摆水墨淡染）
      const hemSway = windWave * sc * 0.09 + velBack * sc * 0.14;
      ctx.fillStyle = '#f6f2e8';
      ctx.beginPath();
      ctx.moveTo(-sc * 0.26, -sc * 1.66);
      ctx.quadraticCurveTo(0, -sc * 1.74, sc * 0.26, -sc * 1.66);
      ctx.quadraticCurveTo(sc * 0.20, -sc * 1.24, sc * 0.17, -sc * 1.02);
      ctx.quadraticCurveTo(sc * 0.38 + hemSway * 0.6, -sc * 0.56, sc * 0.44 + hemSway, -sc * 0.14);
      ctx.quadraticCurveTo(0, -sc * 0.06, -sc * 0.44 + hemSway, -sc * 0.14);
      ctx.quadraticCurveTo(-sc * 0.38 + hemSway * 0.6, -sc * 0.56, -sc * 0.17, -sc * 1.02);
      ctx.quadraticCurveTo(-sc * 0.20, -sc * 1.24, -sc * 0.26, -sc * 1.66);
      ctx.closePath();
      ctx.fill();

      // 鹤氅暗面青灰水墨褶皱
      ctx.fillStyle = 'rgba(44, 62, 64, 0.22)';
      ctx.beginPath();
      ctx.moveTo(sc * 0.04, -sc * 1.62);
      ctx.lineTo(sc * 0.25, -sc * 1.64);
      ctx.quadraticCurveTo(sc * 0.19, -sc * 1.24, sc * 0.17, -sc * 1.02);
      ctx.quadraticCurveTo(sc * 0.36 + hemSway * 0.6, -sc * 0.56, sc * 0.42 + hemSway, -sc * 0.14);
      ctx.quadraticCurveTo(sc * 0.18 + hemSway * 0.4, -sc * 0.10, sc * 0.06 + hemSway * 0.2, -sc * 0.24);
      ctx.quadraticCurveTo(sc * 0.12, -sc * 0.62, sc * 0.05, -sc * 1.02);
      ctx.closePath();
      ctx.fill();

      // 袍摆水墨青黛染脚（渐隐山岚意境）
      ctx.fillStyle = 'rgba(34, 52, 54, 0.30)';
      ctx.beginPath();
      ctx.moveTo(-sc * 0.41 + hemSway * 0.85, -sc * 0.34);
      ctx.quadraticCurveTo(hemSway * 0.4, -sc * 0.44, sc * 0.41 + hemSway * 0.85, -sc * 0.34);
      ctx.lineTo(sc * 0.44 + hemSway, -sc * 0.14);
      ctx.quadraticCurveTo(hemSway * 0.5, -sc * 0.06, -sc * 0.44 + hemSway, -sc * 0.14);
      ctx.closePath();
      ctx.fill();

      // 细墨交领 + 素墨云肩 + 玉带垂绦
      ctx.strokeStyle = '#253236';
      ctx.lineWidth = Math.max(1.5, sc * 0.065);
      ctx.beginPath();
      ctx.moveTo(-sc * 0.20, -sc * 1.66);
      ctx.lineTo(faceDir * sc * 0.05, -sc * 1.18);
      ctx.moveTo(sc * 0.20, -sc * 1.66);
      ctx.lineTo(faceDir * sc * 0.02, -sc * 1.26);
      ctx.stroke();

      // 束腰墨带与垂落丝绦
      ctx.fillStyle = vfxCol;
      ctx.beginPath();
      ctx.moveTo(-sc * 0.19, -sc * 1.09);
      ctx.quadraticCurveTo(0, -sc * 1.02, sc * 0.19, -sc * 1.09);
      ctx.lineTo(sc * 0.18, -sc * 0.96);
      ctx.quadraticCurveTo(0, -sc * 0.89, -sc * 0.18, -sc * 0.96);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#e6c56e';
      ctx.beginPath();
      ctx.arc(faceDir * sc * 0.03, -sc * 1.00, sc * 0.052, 0, Math.PI * 2);
      ctx.fill();

      // 飘逸腰带垂绦
      ctx.strokeStyle = vfxCol;
      ctx.lineWidth = Math.max(1.5, sc * 0.06);
      ctx.beginPath();
      ctx.moveTo(faceDir * sc * 0.03, -sc * 0.96);
      ctx.quadraticCurveTo(
        velBack * sc * 0.45, -sc * 0.64 + windWave * sc * 0.08,
        velBack * sc * 0.72 + windWave2 * sc * 0.14, -sc * 0.24
      );
      ctx.stroke();

      // 3.5 飘逸墨发 + 清俊面庞 + 白玉仙冠（御剑/高境）或青竹斗笠（初境）
      ctx.fillStyle = '#191b1f';
      ctx.beginPath();
      ctx.moveTo(-faceDir * sc * 0.12, -sc * 1.84);
      ctx.bezierCurveTo(
        velBack * sc * 0.56, -sc * 1.62,
        velBack * sc * (0.86 + windWave * 0.20), -sc * 1.22,
        velBack * sc * (0.78 + windWave2 * 0.22), -sc * 0.88
      );
      ctx.quadraticCurveTo(velBack * sc * 0.30, -sc * 1.24, -faceDir * sc * 0.02, -sc * 1.66);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#efe0cb';
      ctx.beginPath();
      ctx.ellipse(0, -sc * 1.86, sc * 0.175, sc * 0.205, 0, 0, Math.PI * 2);
      ctx.fill();

      if (stageVal >= 2 || isYujian) {
        // 墨发发髻 + 白玉小冠 + 玉簪
        ctx.fillStyle = '#191b1f';
        ctx.beginPath();
        ctx.arc(0, -sc * 1.94, sc * 0.19, Math.PI * 0.94, Math.PI * 2.06);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(0, -sc * 2.12, sc * 0.105, sc * 0.125, 0, 0, Math.PI * 2);
        ctx.fill();

        // 白玉仙冠与横玉簪
        ctx.fillStyle = '#f2efe6';
        ctx.strokeStyle = '#384644';
        ctx.lineWidth = Math.max(0.9, sc * 0.032);
        ctx.beginPath();
        ctx.moveTo(-sc * 0.13, -sc * 2.08);
        ctx.lineTo(-sc * 0.09, -sc * 2.28);
        ctx.lineTo(sc * 0.09, -sc * 2.28);
        ctx.lineTo(sc * 0.13, -sc * 2.08);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#e7e2d4';
        ctx.lineWidth = Math.max(1.4, sc * 0.048);
        ctx.beginPath();
        ctx.moveTo(-sc * 0.26, -sc * 2.18);
        ctx.lineTo(sc * 0.26, -sc * 2.18);
        ctx.stroke();
      } else {
        // 清雅青竹斗笠 + 淡墨垂纱
        const hatY = -sc * 1.96;
        const hatW = sc * 0.86;
        const hatH = sc * 0.40;
        ctx.strokeStyle = 'rgba(38, 46, 48, 0.36)';
        ctx.lineWidth = Math.max(1.3, sc * 0.07);
        ctx.beginPath();
        ctx.moveTo(-faceDir * hatW * 0.58, hatY + sc * 0.03);
        ctx.quadraticCurveTo(
          velBack * sc * 0.85, hatY + sc * 0.30 + windWave * sc * 0.08,
          velBack * sc * 1.05, hatY + sc * 0.56 + windWave2 * sc * 0.10
        );
        ctx.stroke();

        ctx.fillStyle = 'rgba(28, 25, 21, 0.86)';
        ctx.beginPath();
        ctx.ellipse(0, hatY + sc * 0.02, hatW * 0.94, sc * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#c5aa78';
        ctx.beginPath();
        ctx.moveTo(-hatW, hatY);
        ctx.quadraticCurveTo(-hatW * 0.34, hatY - hatH * 0.34, 0, hatY - hatH);
        ctx.quadraticCurveTo(hatW * 0.34, hatY - hatH * 0.34, hatW, hatY);
        ctx.quadraticCurveTo(0, hatY + sc * 0.12, -hatW, hatY);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#e5d1a4';
        ctx.beginPath();
        ctx.moveTo(-hatW * 0.95, hatY);
        ctx.quadraticCurveTo(-hatW * 0.32, hatY - hatH * 0.34, 0, hatY - hatH);
        ctx.quadraticCurveTo(-hatW * 0.06, hatY + sc * 0.06, -hatW * 0.95, hatY);
        ctx.closePath();
        ctx.fill();
      }

      // 3.6 前侧广袖 + 执剑手 / 御剑剑诀
      const frontArmRot = isCasting
        ? -faceDir * 1.40
        : isSlashing
        ? faceDir * (comboForm === 1 ? (-1.20 + slashProg * 2.05) : (-0.72 + swingSin * 1.60))
        : isRiding
        ? -faceDir * 0.46
        : isWalking
        ? stride * 0.48
        : 0;

      ctx.save();
      ctx.translate(faceDir * sc * 0.18, -sc * 1.54);
      ctx.rotate(frontArmRot);

      // 垂逸宽仙袖
      ctx.fillStyle = '#f2ede1';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(faceDir * sc * 0.38, sc * 0.28, faceDir * sc * 0.30, sc * 0.70);
      ctx.quadraticCurveTo(faceDir * sc * 0.08, sc * 0.68, -faceDir * sc * 0.05, sc * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(34, 48, 50, 0.22)';
      ctx.lineWidth = Math.max(0.9, sc * 0.03);
      ctx.stroke();

      const handX = faceDir * sc * 0.26;
      const handY = sc * 0.54;
      ctx.fillStyle = '#efe0cb';
      ctx.beginPath();
      ctx.arc(handX, handY, sc * 0.075, 0, Math.PI * 2);
      ctx.fill();

      if (isYujian || isCasting) {
        ctx.fillStyle = isCasting ? '#e6c56e' : vfxCol;
        ctx.globalAlpha = alphaOverride * (isCasting ? 0.82 : 0.56);
        ctx.beginPath();
        ctx.arc(handX + faceDir * sc * 0.07, handY - sc * 0.04, sc * (isCasting ? 0.16 : 0.11), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = alphaOverride;
      }

      if (!isYujian) {
        ctx.save();
        ctx.translate(handX, handY);
        const heldAng = isCasting
          ? -Math.PI * 0.5
          : isSlashing
          ? (faceDir > 0
              ? (comboForm === 2 ? (slashProg * Math.PI * 2.0 - 0.8) : (-0.85 + swingSin * 2.05))
              : (comboForm === 2 ? (Math.PI - slashProg * Math.PI * 2.0 + 0.8) : (Math.PI + 0.85 - swingSin * 2.05)))
          : (faceDir > 0 ? (0.26 + stride * 0.14) : (Math.PI - 0.26 - stride * 0.14));
        ctx.rotate(heldAng);
        ctx.translate(sc * 0.36, 0);
        drawFlyingSwordShape2D(ctx, sc * 1.68, swShape, palUse, true, tAnim, isPeer ? null : cfgCustomSword);
        ctx.restore();
      }
      ctx.restore();

      // 3.7 御剑挥斩：单一主灵剑离足掠弧斩出
      if (isYujian && isSlashing) {
        ctx.save();
        const sweepAng = comboForm === 2
          ? (facing + slashProg * Math.PI * 2.0)
          : (facing + (comboForm === 1 ? 1.15 - slashProg * 2.3 : -1.15 + slashProg * 2.3));
        const orbitR = sc * 1.50;
        ctx.translate(Math.cos(sweepAng) * orbitR, -sc * 0.98 + Math.sin(sweepAng) * orbitR * Y_SQUASH_2D);
        ctx.rotate(sweepAng + (comboForm === 1 ? -Math.PI * 0.35 : Math.PI * 0.35));
        drawFlyingSwordShape2D(ctx, sc * 1.98, swShape, palUse, true, tAnim, isPeer ? null : cfgCustomSword);
        ctx.restore();
      }

      ctx.restore();

      // 4. 主角金玉护盾光环 + 水墨双框气血/护盾条（仅玩家本人且存活时显示，碧玉色低血转朱砂赤）
      if (!isPeer && !customPos && heroDeadTimer <= 0) {
        if (heroShield > 0.5 || heroShieldVfxTimer > 0.01) {
          ctx.save();
          const shPulse = 0.94 + Math.sin(tAnim * 5.2) * 0.06;
          const shR = sc * 1.16 * shPulse;
          ctx.translate(pos.x, bodyY - sc * 0.96);
          ctx.fillStyle = 'rgba(230, 197, 110, 0.14)';
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = tAnim * 0.9 + (k * Math.PI) / 3;
            const px = Math.cos(a) * shR;
            const py = Math.sin(a) * shR * 1.08;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(230, 197, 110, 0.82)';
          ctx.lineWidth = Math.max(1.6, 2.2 * ps);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(94, 194, 160, 0.52)';
          ctx.lineWidth = Math.max(1.0, 1.3 * ps);
          ctx.beginPath();
          ctx.ellipse(0, 0, shR * 0.88, shR * 0.96, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        if (heroHitFlash > 0.02) {
          ctx.save();
          ctx.strokeStyle = `rgba(158, 48, 38, ${(heroHitFlash * 1.8).toFixed(3)})`;
          ctx.lineWidth = Math.max(2.0, 3.0 * ps);
          ctx.beginPath();
          ctx.ellipse(pos.x, pos.y, sc * 0.95, sc * 0.56, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        const hRatio = heroMaxHp > 0 ? Math.max(0, Math.min(1, heroHp / heroMaxHp)) : 1;
        const shRatio = heroMaxShield > 0 ? Math.max(0, Math.min(1, heroShield / heroMaxShield)) : 0;
        const bw = Math.max(46, sc * 1.72);
        const bh = Math.max(5.0, 6.2 * ps);
        const bx = pos.x - bw * 0.5;
        const by = bodyY - sc * 2.52 - bh;
        ctx.save();
        ctx.fillStyle = '#1c1c1a';
        ctx.fillRect(bx - 2, by - 2, bw + 4, bh + (shRatio > 0.01 ? 7 : 4));
        ctx.fillStyle = '#efe9dc';
        ctx.fillRect(bx - 0.8, by - 0.8, bw + 1.6, bh + 1.6);
        ctx.strokeStyle = 'rgba(28, 28, 26, 0.32)';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(bx - 0.5, by - 0.5, bw + 1, bh + 1);
        ctx.fillStyle = hRatio < 0.35 ? '#9e3026' : '#255d4f';
        ctx.fillRect(bx, by, bw * hRatio, bh);
        if (shRatio > 0.01) {
          ctx.fillStyle = '#e6c56e';
          ctx.fillRect(bx, by + bh + 1.2, bw * shRatio, 2.8);
        }
        ctx.restore();
      }

      // 4B. 同屏共战道友：护盾光罩 / 回春光环 + 宣纸名牌 + 轻量血条/护盾条 + 施法技能浮标
      if (isPeer && peerOpts.name) {
        if ((peerOpts.shieldDomeTimer || 0) > 0 || (peerOpts.shield || 0) > 1) {
          ctx.save();
          const domeR = sc * (1.06 + Math.sin(tAnim * 5.0) * 0.05);
          ctx.fillStyle = 'rgba(230, 197, 110, 0.16)';
          ctx.strokeStyle = 'rgba(230, 197, 110, 0.78)';
          ctx.lineWidth = Math.max(1.4, 1.9 * ps);
          ctx.beginPath();
          ctx.ellipse(pos.x, bodyY - sc * 0.94, domeR, domeR * 1.06, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        if ((peerOpts.healGlowTimer || 0) > 0) {
          ctx.save();
          const hA = Math.min(1, peerOpts.healGlowTimer * 0.7);
          ctx.strokeStyle = `rgba(78, 199, 149, ${(0.75 * hA).toFixed(3)})`;
          ctx.lineWidth = Math.max(1.6, 2.2 * ps);
          ctx.beginPath();
          ctx.ellipse(pos.x, pos.y, sc * (1.02 + (1 - hA) * 0.45), sc * 0.62, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // 飘逸行草纯墨凌空题款（微斜笔意 + 双遍暖宣墨晕光环）
        const pName = String(peerOpts.name || '同道剑修').trim();
        const pRealm = String(peerOpts.realm || '').trim();
        const pSep = pRealm ? ' · ' : '';
        const peerFont = INK_CALLIGRAPHY_FONT;
        ctx.save();
        ctx.font = `italic 700 13.5px ${peerFont}`;
        const nw = ctx.measureText(pName).width;
        ctx.font = `italic 600 11.5px ${peerFont}`;
        const sw = pSep ? ctx.measureText(pSep).width : 0;
        const rw = pRealm ? ctx.measureText(pRealm).width : 0;
        const totalTw = nw + sw + rw;
        const bh = 17;
        const by = bodyY - sc * 2.66 - bh;
        const midY = by + bh * 0.5;

        ctx.save();
        ctx.translate(pos.x, midY);
        ctx.transform(1, 0, -0.07, 1, 0, 0);
        const relX = -totalTw * 0.5;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(244, 239, 228, 0.98)';
        ctx.shadowBlur = 9;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
        for (let pass = 0; pass < 2; pass++) {
          ctx.font = `italic 700 13.5px ${peerFont}`;
          ctx.fillStyle = '#141311';
          ctx.fillText(pName, relX, 0);
          if (pRealm) {
            ctx.font = `italic 600 11.5px ${peerFont}`;
            ctx.fillStyle = '#6e685e';
            ctx.fillText(pSep, relX + nw, 0);
            ctx.fillStyle = peerOpts.isLive ? '#265446' : '#4c4740';
            ctx.fillText(pRealm, relX + nw + sw, 0);
          }
        }
        ctx.restore();
        ctx.shadowBlur = 0;

        // 队友细墨画卷血条 + 金色护盾条
        const pbw = Math.max(36, sc * 1.28);
        const pbh = 3.0;
        const pbx = pos.x - pbw * 0.5;
        const pby = by + bh + 2;
        const pHpRatio = (peerOpts.maxHp || 100) > 0 ? Math.max(0, Math.min(1, (peerOpts.hp !== undefined ? peerOpts.hp : 100) / (peerOpts.maxHp || 100))) : 1;
        const pShRatio = (peerOpts.maxHp || 100) > 0 ? Math.max(0, Math.min(1, (peerOpts.shield || 0) / (peerOpts.maxHp || 100))) : 0;
        ctx.fillStyle = 'rgba(24, 23, 21, 0.80)';
        ctx.fillRect(pbx - 0.9, pby - 0.9, pbw + 1.8, pbh + (pShRatio > 0.01 ? 3.8 : 1.8));
        ctx.fillStyle = '#ebe4d5';
        ctx.fillRect(pbx, pby, pbw, pbh);
        ctx.fillStyle = pHpRatio < 0.35 ? '#9e2e1d' : '#2d6b56';
        ctx.fillRect(pbx, pby, pbw * pHpRatio, pbh);
        if (pShRatio > 0.01) {
          ctx.fillStyle = '#c8a85c';
          ctx.fillRect(pbx, pby + pbh + 0.6, pbw * pShRatio, 1.8);
        }

        // 队友主动释放技能飘逸行草浮标（宣纸淡墨晕染底韵 + 斜锋行草落墨，无僵硬黑框）
        if ((peerOpts.skillBannerTimer || 0) > 0 && peerOpts.lastSkill) {
          const prog = 1 - Math.max(0, Math.min(1, peerOpts.skillBannerTimer / 1.6));
          const fade = peerOpts.skillBannerTimer < 0.35 ? Math.max(0, peerOpts.skillBannerTimer / 0.35) : 1.0;
          ctx.save();
          ctx.globalAlpha = alphaOverride * fade;
          const callY = by - 14 - prog * 18;
          ctx.font = `italic 700 14.5px ${INK_CALLIGRAPHY_FONT}`;
          ctx.translate(pos.x, callY);
          ctx.transform(1, 0, -0.10, 1, 0, 0);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.shadowColor = 'rgba(246, 241, 230, 0.98)';
          ctx.shadowBlur = 10;
          ctx.fillStyle = peerOpts.color || '#1c1916';
          ctx.fillText(peerOpts.lastSkill, 0, 0);
          ctx.shadowColor = peerOpts.color || 'rgba(43, 107, 92, 0.45)';
          ctx.shadowBlur = 4;
          ctx.fillText(peerOpts.lastSkill, 0, 0);
          ctx.restore();
        }
        ctx.restore();
      }

      ctx.restore();
    }

    /* 2D 瞬时「飞剑掠影」墨气剑光（仅战斗协斩时掠过目标并消散，绝非常驻左右副剑） */
    function drawFleetingStrike2D(ctx, fs, ppu) {
      const p = Math.max(0, Math.min(1, fs.t));
      const ease = 1 - Math.pow(1 - p, 2);
      const wx = fs.sx + (fs.ex - fs.sx) * ease;
      const wy = fs.sy + (fs.ey - fs.sy) * ease;
      const wz = fs.sz + (fs.ez - fs.sz) * ease;
      const pos = w2s2D(wx, wz, wy, ppu);
      if (pos.dz > 44) return;
      const alpha = Math.sin(p * Math.PI) * 0.92;
      if (alpha <= 0.02) return;
      const ppuS = ppu * pos.scale;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pos.x, pos.y);
      ctx.rotate(fs.angle);

      const tailLen = ppuS * 3.1;
      const tailW = ppuS * 0.24;
      ctx.fillStyle = fs.color;
      ctx.globalAlpha = alpha * 0.34;
      ctx.beginPath();
      ctx.moveTo(0, -tailW);
      ctx.quadraticCurveTo(-tailLen * 0.55, -tailW * 0.5, -tailLen, 0);
      ctx.quadraticCurveTo(-tailLen * 0.55, tailW * 0.5, 0, tailW);
      ctx.closePath();
      ctx.fill();

      ctx.globalAlpha = alpha;
      drawFlyingSwordShape2D(
        ctx,
        ppuS * 2.0,
        fs.swordShape || 'classic',
        { blade: '#f5fbf8', edge: fs.color, guard: '#d4a242', vfx: fs.color },
        false,
        clockTime
      );
      ctx.restore();
    }

    function drawAllySword2D(ctx, a, ppu) {
      const pos = w2s2D(a.x, a.z, a.y, ppu);
      if (pos.dz > 25 || pos.x < -160 || pos.x > width + 160 || pos.y < -160 || pos.y > height + 160) return;

      const ps = pos.scale;
      const ppuS = ppu * ps;
      const fade = getMistFade2D(pos.dz);
      const baseAlpha = (a.isPartyAlly ? 0.96 : 0.78) * fade;

      ctx.save();
      ctx.globalAlpha = baseAlpha;
      ctx.translate(pos.x, pos.y);
      ctx.rotate(a.angle);

      // 飘逸尖锥形水墨剑气尾迹（取代生硬直线）
      const tailLen = ppuS * (a.swoopTimer > 0 ? 2.15 : 1.18);
      const tailW = ppuS * (a.swoopTimer > 0 ? 0.24 : 0.14);
      ctx.save();
      ctx.fillStyle = a.color || '#2b6b5c';
      ctx.globalAlpha = baseAlpha * 0.24;
      ctx.beginPath();
      ctx.moveTo(-ppuS * 0.22, -tailW);
      ctx.quadraticCurveTo(-tailLen * 0.55, -tailW * 0.55, -tailLen, 0);
      ctx.quadraticCurveTo(-tailLen * 0.55, tailW * 0.55, -ppuS * 0.22, tailW);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f8f5ec';
      ctx.globalAlpha = baseAlpha * 0.42;
      ctx.beginPath();
      ctx.moveTo(-ppuS * 0.22, -tailW * 0.36);
      ctx.lineTo(-tailLen * 0.68, 0);
      ctx.lineTo(-ppuS * 0.22, tailW * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      drawFlyingSwordShape2D(
        ctx,
        ppuS * (a.isPartyAlly ? 2.02 : 1.68),
        a.swordShape || 'classic',
        { blade: '#f5fbf8', edge: a.color || '#2b6b5c', guard: '#d4a242', vfx: a.color || '#2b6b5c' },
        true,
        clockTime + a.phase
      );
      ctx.restore();
    }

    function drawMob2D(ctx, m, ppu) {
      const pos = w2s2D(m.x, m.z, m.y, ppu);
      if (pos.dz > 44 || pos.x < -180 || pos.x > width + 180 || pos.y < -180 || pos.y > height + 180) return;

      const sp = normalizeCanonicalSpecies(m.species || 'split', Boolean(m.isBoss));
      const ps = pos.scale;
      const ppuS = ppu * ps;
      const sc = ppuS * (m.isBoss ? 1.96 : m.elite ? 1.50 : sp === 'mini' ? 0.86 : 1.26);
      const bobPx = (m.bob || 0) * ppuS * 0.62;
      const faceDir = Math.cos(m.facing || 0) >= 0 ? 1 : -1;
      const flash = m.hitFlash > 0.12;
      const frozen = mobFreezeTimer > 0;
      const fade = getMistFade2D(pos.dz);
      const sway = Math.sin(clockTime * 3.8 + m.phase) * sc * 0.16;
      const smokeShift = Math.cos(clockTime * 2.9 + m.phase) * sc * 0.14;

      ctx.save();
      ctx.globalAlpha = fade;

      // 1. 地面松烟湿墨接触影（普通怪零刺眼橙环；仅首领与精英保留克制朱砂破墨地印）
      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.scale(1, Y_SQUASH_2D);
      if (softMobInkShadow2d) {
        const shR = sc * (m.isBoss ? 1.55 : (m.elite ? 1.26 : 1.12)) * Math.max(0.74, 1.0 - (m.bob || 0) * 0.22);
        ctx.globalAlpha = 0.92 * fade;
        ctx.drawImage(softMobInkShadow2d, -shR, -shR, shR * 2, shR * 2);
      }
      if ((m.isBoss || m.elite) && demonAuraStamp2d) {
        const daR = sc * (m.isBoss ? 1.62 : 1.26);
        ctx.globalAlpha = (m.isBoss ? 0.78 : 0.46) * fade;
        ctx.drawImage(demonAuraStamp2d, -daR, -daR, daR * 2, daR * 2);
      }
      if (m.isBoss) {
        const sealPulse = 1.0 + Math.sin(clockTime * 2.8 + m.phase) * 0.08;
        ctx.strokeStyle = 'rgba(164, 48, 32, 0.62)';
        ctx.lineWidth = Math.max(1.8, 2.2 * ps);
        ctx.beginPath();
        for (let k = 0; k <= 36; k++) {
          const a = clockTime * 0.4 + (Math.PI * 2 * k) / 36;
          const waveR = sc * 1.48 * sealPulse * (1.0 + 0.06 * Math.sin(a * 6.0));
          const rx = Math.cos(a) * waveR;
          const ry = Math.sin(a) * waveR;
          if (k === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.closePath();
        ctx.stroke();
      }
      // 脚下悬停青玉淡环（2D 回退同步）
      if (m === hoveredMob && m !== manualLockedMob && !isPeacefulTownMode()) {
        const hR = sc * (m.isBoss ? 1.50 : (m.elite ? 1.28 : 1.14)) * (1.0 + Math.sin(clockTime * 5.0) * 0.05);
        ctx.save();
        ctx.strokeStyle = 'rgba(62, 168, 142, 0.62)';
        ctx.lineWidth = Math.max(1.4, 1.8 * ps);
        ctx.beginPath();
        ctx.arc(0, 0, hR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      // 主动点击锁敌旋转朱砂鎏金双环 + 四方墨尖标尺（2D 回退与 3D 严格同步，安全区自动隐藏）
      if (m === manualLockedMob && !isPeacefulTownMode()) {
        const hitBoost2d = Math.min(0.18, (m.hitFlash || 0) * 0.16);
        const lockR = sc * (m.isBoss ? 1.66 : (m.elite ? 1.38 : 1.22)) * (1.0 + Math.sin(clockTime * 4.2) * 0.06 + hitBoost2d);
        const rotOut = clockTime * 0.85;
        const rotIn = -clockTime * 1.25;
        ctx.save();
        ctx.lineCap = 'round';
        // 外圈 4 段旋转朱砂虚弧 (#c83b2b)
        ctx.strokeStyle = 'rgba(200, 59, 43, 0.92)';
        ctx.lineWidth = Math.max(2.2, (m.isBoss ? 3.2 : 2.4) * ps);
        for (let k = 0; k < 4; k++) {
          const a0 = rotOut + k * (Math.PI * 0.5) + 0.22;
          const a1 = a0 + (Math.PI * 0.5 - 0.44);
          ctx.beginPath();
          ctx.arc(0, 0, lockR, a0, a1);
          ctx.stroke();
        }
        // 内圈反向旋转鎏金双弧 (#e8c468)
        ctx.strokeStyle = 'rgba(232, 196, 104, 0.88)';
        ctx.lineWidth = Math.max(1.3, 1.7 * ps);
        for (let k = 0; k < 2; k++) {
          const a0 = rotIn + k * Math.PI + 0.18;
          const a1 = a0 + (Math.PI - 0.36);
          ctx.beginPath();
          ctx.arc(0, 0, lockR * 0.72, a0, a1);
          ctx.stroke();
        }
        // 四方内指朱砂墨尖
        ctx.strokeStyle = (m.hitFlash > 0.2) ? 'rgba(255, 226, 146, 0.96)' : 'rgba(200, 59, 43, 0.94)';
        ctx.lineWidth = Math.max(1.8, 2.2 * ps);
        for (let k = 0; k < 4; k++) {
          const ta = rotOut + k * (Math.PI * 0.5);
          const ca = Math.cos(ta);
          const sa = Math.sin(ta);
          ctx.beginPath();
          ctx.moveTo(ca * lockR * 1.02, sa * lockR * 1.02);
          ctx.lineTo(ca * lockR * 0.68, sa * lockR * 0.68);
          ctx.stroke();
        }
        ctx.restore();
      } else if (m === focusedCombatMob && !isPeacefulTownMode()) {
        const hitBoost2d = Math.min(0.24, (m.hitFlash || 0) * 0.22);
        const sealR = sc * (m.isBoss ? 1.56 : (m.elite ? 1.32 : 1.18)) * (1.0 + Math.sin(clockTime * 4.4) * 0.065 + hitBoost2d);
        const rotA = clockTime * 0.90;
        ctx.save();
        ctx.lineCap = 'round';
        // 4 段旋转朱砂水墨锁敌断弧
        ctx.strokeStyle = m.isBoss ? 'rgba(218, 92, 46, 0.88)' : 'rgba(192, 54, 38, 0.84)';
        ctx.lineWidth = Math.max(1.8, (m.isBoss ? 2.8 : 2.1) * ps);
        for (let k = 0; k < 4; k++) {
          const a0 = rotA + k * (Math.PI * 0.5) + 0.16;
          const a1 = a0 + Math.PI * 0.34;
          ctx.beginPath();
          ctx.arc(0, 0, sealR, a0, a1);
          ctx.stroke();
        }
        // 内圈反向慢旋细墨金呼吸环
        ctx.strokeStyle = 'rgba(218, 174, 82, 0.56)';
        ctx.lineWidth = Math.max(1.0, 1.35 * ps);
        ctx.beginPath();
        ctx.arc(0, 0, sealR * 0.76, -rotA * 0.65, -rotA * 0.65 + Math.PI * 1.48);
        ctx.stroke();
        // 四方指向中心的朱砂小印尖
        ctx.strokeStyle = (m.hitFlash > 0.2) ? 'rgba(246, 214, 128, 0.92)' : 'rgba(198, 62, 40, 0.82)';
        ctx.lineWidth = Math.max(1.4, 1.7 * ps);
        for (let k = 0; k < 4; k++) {
          const ta = rotA + k * (Math.PI * 0.5);
          const ca = Math.cos(ta);
          const sa = Math.sin(ta);
          ctx.beginPath();
          ctx.moveTo(ca * sealR * 0.92, sa * sealR * 0.92);
          ctx.lineTo(ca * sealR * 0.66, sa * sealR * 0.66);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.fillStyle = sp === 'treasure' ? 'rgba(164, 118, 28, 0.24)' : 'rgba(22, 16, 16, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 0, sc * 0.72, sc * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
      // 妖物出招蓄力预警朱砂墨环（外圈警戒界 + 内部随蓄力进度向外扩张的朱砂充能波）
      if (m.windupTimer > 0) {
        const windupDur = m.windupMax || ((m.isBoss || m.elite) ? 0.62 : 0.42);
        const wProg = 1 - Math.max(0, Math.min(1, m.windupTimer / windupDur));
        const maxRingR = sc * (m.isBoss ? 2.15 : (m.elite ? 1.55 : 1.28));
        const curRingR = maxRingR * (0.34 + wProg * 0.66);
        ctx.fillStyle = `rgba(204, 52, 34, ${(0.08 + wProg * 0.18).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, curRingR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(212, 54, 34, ${(0.56 + wProg * 0.40).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.8, (m.isBoss ? 3.2 : (m.elite ? 2.6 : 2.1) + wProg * 1.2) * ps);
        ctx.beginPath();
        ctx.arc(0, 0, maxRingR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(244, 128, 62, ${(0.48 + wProg * 0.48).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.4, (1.6 + wProg * 1.4) * ps);
        ctx.beginPath();
        ctx.arc(0, 0, curRingR, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      ctx.translate(pos.x, pos.y - bobPx);

      // 活墨呼吸缩放 + 受击横向挤压回弹 + 蓄力微蹲后蓄（零破坏水墨剪影）
      const breath2d = frozen ? 0 : Math.sin(clockTime * 3.1 + m.phase) * 0.042;
      const swayRot2d = frozen ? 0 : Math.sin(clockTime * 2.6 + m.phase) * 0.052;
      const recoilAmt2d = (m.hitRecoil || 0) * (m.hitRecoil || 0);
      const wMax2d = m.windupMax || ((m.isBoss || m.elite) ? 0.62 : 0.42);
      const wProg2d = m.windupTimer > 0 ? (1 - Math.max(0, Math.min(1, m.windupTimer / wMax2d))) : 0;
      const coilWave2d = m.windupTimer > 0 ? Math.sin(wProg2d * Math.PI) : 0;
      ctx.save();
      ctx.rotate(swayRot2d);
      ctx.scale(
        1.0 - breath2d * 0.48 + recoilAmt2d * 0.15 + coilWave2d * 0.065,
        1.0 + breath2d - recoilAmt2d * 0.11 - coilWave2d * 0.085
      );

      // 1A. 仅在缺少 InkBestiary 降级模式下绘制背晕与绕身妖烟，避免遮挡精绘妖物关节与剪影
      if (!root.InkBestiary) {
        const washStamp = sp === 'flame_fox' || sp === 'lotus_demon' || m.isBoss
          ? mobWashCrimson2d
          : sp === 'frost_wraith'
          ? mobWashIce2d
          : sp === 'treasure'
          ? mobWashGold2d
          : sp === 'ink_toad' || sp === 'serpent_demon'
          ? mobWashJade2d
          : mobWashInk2d;
        if (washStamp) {
          const wr = sc * (m.isBoss ? 1.52 : 1.18);
          ctx.save();
          ctx.globalAlpha = fade * 0.86;
          ctx.drawImage(washStamp, -wr, -sc * 0.78 - wr * 0.88, wr * 2, wr * 1.76);
          ctx.restore();
        }
        ctx.save();
        ctx.lineCap = 'round';
        const wispCol = sp === 'frost_wraith'
          ? 'rgba(130, 198, 222, 0.34)'
          : sp === 'treasure'
          ? 'rgba(218, 174, 68, 0.34)'
          : (sp === 'flame_fox' || sp === 'lotus_demon' || m.isBoss)
          ? 'rgba(142, 42, 30, 0.30)'
          : 'rgba(30, 34, 42, 0.28)';
        for (let wi = 0; wi < 2; wi++) {
          const wDir = wi === 0 ? -faceDir : faceDir;
          const wPh = clockTime * 3.1 + m.phase + wi * 2.35;
          const wy0 = -sc * (0.48 + wi * 0.26);
          const wCurl = Math.sin(wPh) * sc * 0.20;
          const wLift = Math.cos(wPh * 0.85) * sc * 0.14;
          ctx.strokeStyle = wispCol;
          ctx.lineWidth = Math.max(1.6, sc * (0.14 - wi * 0.03));
          ctx.beginPath();
          ctx.moveTo(wDir * sc * 0.24, wy0);
          ctx.bezierCurveTo(
            wDir * sc * 0.68, wy0 - sc * 0.22 + wCurl,
            wDir * sc * 1.06, wy0 - sc * 0.44 - wCurl * 0.7,
            wDir * sc * 1.38, wy0 - sc * 0.66 + wLift
          );
          ctx.stroke();
        }
        ctx.restore();
      }

      // 1B. 绘制与 3D 引擎完全同源的 256x256/320x320 手绘宣纸渗化泼墨妖兽画卷（零几何轮廓、零每帧分配）
      const paintedCanvas = root.InkBestiary
        ? root.InkBestiary.sample(m, sp, clockTime, frozen).canvas
        : getPaintedInkMobCanvas(sp, Boolean(m.elite), Boolean(m.isBoss));
      const bossScale = root.InkExpansion?.bosses[sp]?.scale || 1;
      const drawSz = sc * (m.isBoss ? 2.52 * bossScale : 2.34);
      const coilTilt2d = m.windupTimer > 0
        ? (wProg2d < 0.72 ? -(wProg2d / 0.72) * 0.20 : -0.20 + ((wProg2d - 0.72) / 0.28) * 0.34) * faceDir
        : 0;
      const actTilt2d = m.recoilTimer > 0
        ? -(m.recoilTimer / 0.24) * 0.22 * faceDir
        : (m.windupTimer > 0 ? coilTilt2d : (m.atkLunge > 0 ? (m.atkLunge / (m.isBoss ? 0.32 : 0.24)) * 0.24 * faceDir : 0));

      ctx.save();
      ctx.rotate(actTilt2d);
      ctx.scale(faceDir, 1);
      if (paintedCanvas) {
        ctx.drawImage(paintedCanvas, -drawSz * 0.5, -drawSz * 0.90, drawSz, drawSz);
      } else {
        ctx.fillStyle = 'rgba(26, 22, 22, 0.78)';
        ctx.beginPath();
        ctx.arc(0, -sc * 0.85, sc * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      // 受击暖宣朱砂柔墨闪晕（零每帧渐变分配）
      if (flash) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.62, m.hitFlash * 0.58) * fade;
        ctx.shadowColor = 'rgba(248, 236, 212, 0.95)';
        ctx.shadowBlur = Math.max(8, drawSz * 0.24);
        ctx.fillStyle = 'rgba(246, 226, 198, 0.55)';
        ctx.beginPath();
        ctx.arc(0, -drawSz * 0.44, drawSz * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // 玄甲魔将未破盾时的手绘朱砂符箓结界弧
      if (!m.isBoss && sp === 'shield' && (m.shieldHits || 0) > 0) {
        ctx.save();
        ctx.strokeStyle = (m.shieldHits >= 2) ? 'rgba(200, 58, 36, 0.76)' : 'rgba(232, 186, 82, 0.74)';
        ctx.lineWidth = Math.max(2.2, sc * 0.10);
        ctx.lineCap = 'round';
        ctx.shadowColor = 'rgba(200, 58, 36, 0.55)';
        ctx.shadowBlur = Math.max(4, sc * 0.24);
        ctx.beginPath();
        ctx.arc(sc * 0.14, -sc * 0.96, sc * 0.92, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // 结束活墨呼吸微弹性变换，保证血条与书法题款始终端正清晰
      ctx.restore();

      // 时停冰封印
      if (frozen) {
        ctx.strokeStyle = 'rgba(162, 114, 232, 0.72)';
        ctx.lineWidth = Math.max(1.4, 1.8 * ps);
        ctx.beginPath();
        ctx.arc(0, -sc * 0.80, sc * 1.04, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 细墨画卷妖物气血条 + 悬浮书法题款「名称 · 境界」（缓存位图零每帧分配）
      const hpRatio = m.maxHp > 0 ? Math.max(0, Math.min(1, m.hp / m.maxHp)) : 1;
      const isSpecialOrBoss = Boolean(m.isBoss || m.elite || m.specialKind || sp === 'treasure' || sp === 'shield' || sp === 'split' || sp === 'lotus_demon');
      const bw = Math.max(m.isBoss ? 52 : 34, sc * (m.isBoss ? 1.56 : 1.38));
      const bh = Math.max(m.isBoss ? 3.8 : 2.8, (m.isBoss ? 4.2 : 3.2) * ps);
      const by = -sc * (m.isBoss ? 2.32 * bossScale : (sp === 'shield' || sp === 'golem' || sp === 'sword_ghost' || m.elite ? 2.18 : 1.88));
      ctx.fillStyle = 'rgba(24, 23, 21, 0.78)';
      ctx.fillRect(-bw * 0.5 - 0.9, by - 0.9, bw + 1.8, bh + 1.8);
      ctx.fillStyle = '#ebe4d5';
      ctx.fillRect(-bw * 0.5, by, bw, bh);
      ctx.fillStyle = m.isBoss ? '#9e2e1d' : (isSpecialOrBoss ? '#8a6f42' : '#9e2e1d');
      ctx.fillRect(-bw * 0.5, by, bw * hpRatio, bh);

      const npName = getMobDisplayName(m);
      const npRealm = m.realmName || formatMobRealmLabel(m.realmStage || 0, Boolean(m.elite || m.isBoss));
      const npCanvas = getMobNameplateCanvas(npName, npRealm, isSpecialOrBoss);
      if (npCanvas) {
        const npH = Math.max(18, Math.min(28, (m.isBoss ? 25 : 21) * ps));
        const npW = npH * (256 / 44);
        ctx.drawImage(npCanvas, -npW * 0.5, by - npH - 1.5, npW, npH);
      } else {
        const label = npRealm ? `${npName} · ${npRealm}` : npName;
        ctx.save();
        ctx.font = `italic 700 13.5px ${INK_CALLIGRAPHY_FONT}`;
        ctx.translate(0, by - 4);
        ctx.transform(1, 0, -0.07, 1, 0, 0);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.shadowColor = 'rgba(244, 239, 228, 0.96)';
        ctx.shadowBlur = 8;
        ctx.fillStyle = '#141311';
        ctx.fillText(label, 0, 0);
        ctx.restore();
      }
      ctx.restore();
    }

    function drawSlashArc2D(ctx, s, ppu) {
      const pos = w2s2D(s.x, s.z, s.y + 0.95, ppu);
      if (pos.dz > 44) return;
      const p = Math.min(1, s.t);
      const alpha = Math.max(0, 1 - Math.max(0, (p - 0.50) / 0.50));
      if (alpha <= 0.02) return;

      const ppuS = ppu * pos.scale;
      const r = ppuS * (s.isSpin360 ? 3.95 : 3.65) * s.scale;
      const totalSpan = s.isSpin360 ? Math.PI * 1.92 : Math.PI * 1.08;
      const headT = Math.min(1.0, p * 1.58);
      const tailT = Math.max(0.0, (p - 0.15) * 1.38);
      if (headT <= tailT + 0.02) return;

      const startBase = s.angle - totalSpan * 0.5 * s.dir;
      const a0 = startBase + totalSpan * tailT * s.dir;
      const a1 = startBase + totalSpan * headT * s.dir;
      const segs = s.isSpin360 ? 30 : 20;
      const maxThick = ppuS * 0.64 * s.scale;

      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.scale(1, Y_SQUASH_2D);

      // 飘逸修长狂草泼墨剑气弧（纤锐长锋，薄墨晕边，无厚重条块感）
      function buildCrescent(thickMult, rOffset, wobbleAmp) {
        ctx.beginPath();
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const ang = a0 + (a1 - a0) * u;
          const taper = Math.pow(Math.sin(u * Math.PI), 0.92);
          const wob = Math.sin(u * 11.0 + s.angle * 3.0) * wobbleAmp * taper;
          const ro = r + rOffset + maxThick * 0.56 * taper * thickMult + wob;
          const x = Math.cos(ang) * ro;
          const y = Math.sin(ang) * ro;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        for (let i = segs; i >= 0; i--) {
          const u = i / segs;
          const ang = a0 + (a1 - a0) * u;
          const taper = Math.pow(Math.sin(u * Math.PI), 0.92);
          const wob = Math.cos(u * 9.0 - s.angle * 2.0) * wobbleAmp * 0.55 * taper;
          const ri = r + rOffset - maxThick * 0.42 * taper * thickMult + wob;
          ctx.lineTo(Math.cos(ang) * ri, Math.sin(ang) * ri);
        }
        ctx.closePath();
      }

      // 1. 外层薄墨水晕
      ctx.globalAlpha = alpha * 0.34;
      ctx.fillStyle = s.c2;
      buildCrescent(1.38, -maxThick * 0.04, ppuS * 0.14);
      ctx.fill();

      // 2. 中层流派泼墨主锋
      ctx.globalAlpha = alpha * 0.78;
      ctx.fillStyle = s.c1;
      buildCrescent(0.82, maxThick * 0.04, ppuS * 0.08);
      ctx.fill();

      // 3. 宣白飞白锐利锋芒丝
      ctx.globalAlpha = alpha * 0.84;
      ctx.fillStyle = '#fdfaf2';
      buildCrescent(0.24, maxThick * 0.12, ppuS * 0.03);
      ctx.fill();

      // 4. 顺剑锋外甩的清逸飞墨散点
      for (let d = 0; d < 6; d++) {
        const u = 0.18 + d * 0.13;
        const ang = a0 + (a1 - a0) * u;
        const distOut = r + maxThick * (0.72 + (d % 3) * 0.36 + p * 0.65);
        const dr = Math.max(1.2, ppuS * (0.075 + (d % 2) * 0.045) * alpha);
        ctx.fillStyle = d % 2 === 0 ? s.c2 : s.c1;
        ctx.globalAlpha = alpha * 0.58;
        ctx.beginPath();
        ctx.ellipse(Math.cos(ang) * distOut, Math.sin(ang) * distOut, dr * 1.5, dr * 0.72, ang, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    function drawSpiritVfx2D(ctx, sv, ppu) {
      const pos = w2s2D(sv.x, sv.z, sv.y + 0.1, ppu);
      if (pos.dz > 44) return;
      const ppuS = ppu * pos.scale;
      const prog = 1 - sv.life;
      const a = Math.max(0, sv.life);
      ctx.save();
      ctx.translate(pos.x, pos.y);

      if (sv.kind === 'lotus') {
        // 青莲剑灵：绽放碧玉青莲曼陀罗
        ctx.scale(1, Y_SQUASH_2D);
        ctx.rotate(clockTime * 0.8);
        const rad = ppuS * (3.0 + prog * 7.2);
        ctx.strokeStyle = `rgba(43, 128, 102, ${(a * 0.72).toFixed(3)})`;
        ctx.fillStyle = `rgba(124, 212, 184, ${(a * 0.22).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.2, 1.7 * pos.scale);
        for (let k = 0; k < 8; k++) {
          ctx.save();
          ctx.rotate((Math.PI * 2 * k) / 8);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(rad * 0.36, -rad * 0.42, 0, -rad);
          ctx.quadraticCurveTo(-rad * 0.36, -rad * 0.42, 0, 0);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      } else if (sv.kind === 'void') {
        // 太虚剑仙：紫韵时停太虚八卦大阵
        const rad = ppuS * (8.5 + Math.sin(prog * Math.PI) * 1.8);
        ctx.globalAlpha = a * 0.88;
        drawBaguaArray2D(ctx, 0, 0, rad, rad * Y_SQUASH_2D, -clockTime * 1.4, '#8b52cc', 0.85);
      } else if (sv.kind === 'primordial') {
        // 鸿蒙剑祖：金墨开天辟地裂空剑柱（多层半透明叠加，零 gradient 分配）
        const beamW = ppuS * (2.6 * a + 0.6);
        ctx.fillStyle = `rgba(242, 198, 88, ${(a * 0.24).toFixed(3)})`;
        ctx.fillRect(-beamW * 0.75, -height, beamW * 1.5, height + ppuS * 4);
        ctx.fillStyle = `rgba(242, 198, 88, ${(a * 0.56).toFixed(3)})`;
        ctx.fillRect(-beamW * 0.44, -height, beamW * 0.88, height + ppuS * 4);
        ctx.fillStyle = `rgba(255, 252, 240, ${(a * 0.84).toFixed(3)})`;
        ctx.fillRect(-beamW * 0.16, -height, beamW * 0.32, height + ppuS * 4);
      } else if (sv.kind === 'crimson') {
        // 赤霄剑魂：炽赤墨火法阵（预烘焙印章）
        ctx.scale(1, Y_SQUASH_2D);
        const rad = ppuS * (3.5 + prog * 6.5);
        if (washStampRed2d) {
          ctx.globalAlpha = Math.min(1, a * 1.15);
          ctx.drawImage(washStampRed2d, -rad, -rad, rad * 2, rad * 2);
        }
      } else {
        // 古胚震岳：青铜古纹震荡波
        ctx.scale(1, Y_SQUASH_2D);
        const rad = ppuS * (2.2 + prog * 6.8);
        ctx.strokeStyle = `rgba(168, 131, 68, ${(a * 0.74).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.8, 2.8 * pos.scale);
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawHorizonMountains2D(ctx) {
      // 暗黑/传奇全屏高俯视战区：移除 28% 顶部远山幕布，仅保留约 10% 的轻淡古绢卷首云雾柔边
      const bandH = Math.min(92, Math.max(54, height * 0.105));
      ensureScreenGrads2D(ctx, bandH);
      if (cachedSkyGrad2d) {
        ctx.save();
        ctx.globalAlpha = 0.42;
        ctx.fillStyle = cachedSkyGrad2d;
        ctx.fillRect(0, 0, width, bandH);
        ctx.restore();
      }
      if (cloudVeilStamp2d) {
        ctx.save();
        ctx.globalAlpha = 0.24 * (1 - stealthLerp * 0.45);
        for (let m = 0; m < 4; m++) {
          const mx = ((m * 0.30 * width - cam2dX * 0.7 + clockTime * (4.5 + m * 1.4)) % (width + 360)) - 180;
          ctx.drawImage(cloudVeilStamp2d, mx - 180, -34 + (m % 2) * 10, 360, 74);
        }
        ctx.restore();
      }
      // 远空墨鸿：4 只工笔水墨 V 翼飞鸟掠过上空云天（< 0.02ms，宋画诗意留白点睛）
      ctx.save();
      const birdAlpha = Math.max(0.16, 0.64 * (1 - stealthLerp * 0.55) * (1 - worldStormFactor * 0.45));
      ctx.strokeStyle = `rgba(28, 35, 33, ${birdAlpha.toFixed(3)})`;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 0; i < distantBirds2d.length; i++) {
        const b = distantBirds2d[i];
        const bx = (((b.nx + clockTime * b.vx) % 1.18) - 0.09) * width;
        const by = (b.ny + Math.sin(clockTime * 0.85 + b.phase) * b.bobAmp) * height;
        const flap = Math.sin(clockTime * b.flapSpd + b.phase);
        const span = 10.5 * b.sc;
        const wingTipY = -2.4 * b.sc + flap * 3.8 * b.sc;
        ctx.lineWidth = Math.max(1.1, 1.85 * b.sc);
        ctx.beginPath();
        ctx.moveTo(bx - span, by + wingTipY);
        ctx.quadraticCurveTo(bx - span * 0.42, by - 3.6 * b.sc + flap * 1.2 * b.sc, bx, by + 0.8 * b.sc);
        ctx.quadraticCurveTo(bx + span * 0.42, by - 3.6 * b.sc + flap * 1.2 * b.sc, bx + span, by + wingTipY);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawGroundDrop2D(ctx, d, ppu) {
      if (!d || d.hidden) return;
      const gp = w2s2D(d.x, d.z, d.groundY, ppu);
      if (gp.dz > 52) return;
      const ip = w2s2D(d.x, d.z, d.y + (d.settled ? (Math.sin(clockTime * 3.8 + d.phase) * 0.12 + 0.14) : 0.12), ppu);
      const sc = ppu * gp.scale;
      const style = d.style;

      ctx.save();
      // 1. 地面柔墨落影
      drawSoftInkShadow2D(ctx, gp.x, gp.y + sc * 0.08, sc * 0.95, sc * 0.56, d.settled ? 0.52 : 0.30);

      // 2. 良品/稀有地面符文阵环 + 稀有冲天光柱（预烘焙渐变印章，零每帧分配）
      if (d.state !== 'collecting') {
        if (d.isRare || d.tier >= 2) {
          const rRad = sc * (d.isRare ? style.ringScale * 0.85 : 0.55);
          ctx.save();
          ctx.translate(gp.x, gp.y);
          ctx.scale(1, Y_SQUASH_2D);
          ctx.strokeStyle = style.primary;
          ctx.globalAlpha = d.isRare ? 0.68 : 0.34;
          ctx.lineWidth = Math.max(1.2, 2.2 * gp.scale);
          ctx.beginPath();
          ctx.arc(0, 0, rRad, clockTime * 1.6 + d.phase, clockTime * 1.6 + d.phase + Math.PI * 1.55);
          ctx.stroke();
          if (d.isRare) {
            ctx.setLineDash([4, 4]);
            ctx.strokeStyle = style.secondary;
            ctx.globalAlpha = 0.56;
            ctx.beginPath();
            ctx.arc(0, 0, rRad * 0.74, -clockTime * 1.2 + d.phase, -clockTime * 1.2 + d.phase + Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }

        if (d.isRare) {
          const pStamp = style.stampKind === 'cinnabar'
            ? pillarStampCinnabar2d
            : style.stampKind === 'gold'
            ? pillarStampGold2d
            : pillarStampJade2d;
          if (pStamp) {
            const pw = sc * (d.tier >= 5 ? 1.55 : d.tier >= 4 ? 1.32 : 1.12);
            const ph = sc * (d.settled ? 13.8 * style.pillarScaleY : 5.8);
            ctx.save();
            ctx.globalAlpha = 0.85 + Math.sin(clockTime * 3.4 + d.phase) * 0.12;
            ctx.drawImage(pStamp, gp.x - pw * 0.5, gp.y - ph, pw, ph);
            ctx.restore();
          }
        }
      }

      // 3. 物理掉落物本体（阵图卷轴 / 菱形玉髓 / 灵囊）
      const sz = Math.max(4.5, sc * (d.isRare ? 0.42 : 0.30));
      ctx.save();
      ctx.translate(ip.x, ip.y);
      if (d.kind === 'scroll') {
        ctx.fillStyle = style.secondary;
        ctx.fillRect(-sz * 1.1, -sz * 0.42, sz * 2.2, sz * 0.84);
        ctx.fillStyle = style.primary;
        ctx.fillRect(-sz * 0.24, -sz * 0.48, sz * 0.48, sz * 0.96);
      } else if (d.isRare || d.kind === 'equip') {
        ctx.fillStyle = style.primary;
        ctx.beginPath();
        ctx.moveTo(0, -sz * 1.18);
        ctx.lineTo(sz * 0.82, 0);
        ctx.lineTo(0, sz * 1.18);
        ctx.lineTo(-sz * 0.82, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = style.secondary;
        ctx.lineWidth = Math.max(1.0, 1.6 * gp.scale);
        ctx.stroke();
      } else {
        ctx.fillStyle = style.primary;
        ctx.beginPath();
        ctx.arc(0, 0, sz * 0.82, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 4. 宣纸无框飘逸行草题款
      if ((d.isRare || d.tier >= 2) && d.state !== 'collecting') {
        const fontPx = Math.max(12, Math.round((d.isRare ? 16 : 13.5) * Math.min(1.25, Math.max(0.84, gp.scale))));
        const lblY = ip.y - sz * 1.45;
        ctx.save();
        ctx.font = `italic 700 ${fontPx}px ${INK_CALLIGRAPHY_FONT}`;
        ctx.translate(ip.x, lblY);
        ctx.transform(1, 0, -0.08, 1, 0, 0);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.shadowColor = style.haloCol || 'rgba(244, 239, 228, 0.98)';
        ctx.shadowBlur = 9;
        ctx.fillStyle = style.textCol;
        ctx.fillText(d.displayLabel, 0, 0);
        ctx.fillText(d.displayLabel, 0, 0);
        ctx.restore();
      }

      ctx.restore();
    }

    function drawBossChest2D(ctx, c, ppu) {
      if (!c) return;
      const gp = w2s2D(c.x, c.z, c.y, ppu);
      if (gp.dz > 56) return;
      const bp = w2s2D(c.x, c.z, c.y + c.dropHeight, ppu);
      const sc = ppu * gp.scale;
      const fadeOut = (c.state === 'open' && c.openAge >= 4.5) ? Math.max(0.02, 1.0 - (c.openAge - 4.5) / 1.0) : 1.0;

      ctx.save();
      ctx.globalAlpha = fadeOut;

      // 1. 旋转地面金印阵环 + 冲天鎏金朱砂天柱
      const rRad = sc * 1.75;
      ctx.save();
      ctx.translate(gp.x, gp.y);
      ctx.scale(1, Y_SQUASH_2D);
      ctx.strokeStyle = '#d49e35';
      ctx.globalAlpha = fadeOut * 0.78;
      ctx.lineWidth = Math.max(1.5, 2.8 * gp.scale);
      ctx.beginPath();
      ctx.arc(0, 0, rRad, clockTime * 1.35 + c.phase, clockTime * 1.35 + c.phase + Math.PI * 1.72);
      ctx.stroke();
      ctx.strokeStyle = '#c43a24';
      ctx.globalAlpha = fadeOut * 0.56;
      ctx.beginPath();
      ctx.arc(0, 0, rRad * 0.78, -clockTime * 1.1 + c.phase, -clockTime * 1.1 + c.phase + Math.PI * 1.45);
      ctx.stroke();
      ctx.restore();

      if (pillarStampChest2d) {
        const pScale = c.state === 'open' ? Math.max(0.1, 1.0 - c.openAge / 4.8) : 1.0;
        const pw = sc * 2.15;
        const ph = sc * 16.0 * pScale;
        ctx.save();
        ctx.globalAlpha = fadeOut * 0.82 * pScale;
        ctx.drawImage(pillarStampChest2d, gp.x - pw * 0.5, gp.y - ph, pw, ph);
        ctx.restore();
      }

      // 2. 落地柔影
      const shScale = Math.max(0.42, 1.0 - c.dropHeight * 0.08);
      drawSoftInkShadow2D(ctx, gp.x, gp.y + sc * 0.14, sc * 2.35 * shScale, sc * 1.25 * shScale, 0.62 * fadeOut);

      // 3. 漆金首领宝箱主体（暗漆木 #1d1815 + 青铜包边 #b88b3a + 朱砂封印 #a8321f + 可掀开拱盖）
      const cw = sc * 1.56;
      const ch = sc * 0.92;
      ctx.save();
      ctx.translate(bp.x, bp.y);

      // 箱体底座
      ctx.fillStyle = '#1d1815';
      ctx.fillRect(-cw * 0.5, -ch, cw, ch);
      ctx.strokeStyle = '#b88b3a';
      ctx.lineWidth = Math.max(1.4, 2.2 * gp.scale);
      ctx.strokeRect(-cw * 0.5, -ch, cw, ch);
      // 两侧鎏金束带
      ctx.fillStyle = '#b88b3a';
      ctx.fillRect(-cw * 0.36, -ch, cw * 0.09, ch);
      ctx.fillRect(cw * 0.27, -ch, cw * 0.09, ch);
      ctx.fillRect(-cw * 0.52, -ch * 0.92, cw * 1.04, ch * 0.12);

      // 箱内暖金灵光（开箱时绽放）
      const openEase = c.state === 'open' ? 1.0 : (c.state === 'opening' ? (1 - Math.pow(1 - c.openProgress, 3)) : 0);
      if (openEase > 0.02) {
        ctx.save();
        ctx.globalAlpha = fadeOut * Math.min(0.95, 0.45 + openEase * 0.55);
        ctx.fillStyle = '#f7d572';
        ctx.beginPath();
        ctx.ellipse(0, -ch * 0.98, cw * (0.42 + openEase * 0.14), ch * (0.28 + openEase * 0.24), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 拱形箱盖（随 openEase 向后上方掀开）
      ctx.save();
      ctx.translate(0, -ch);
      ctx.scale(1, Math.max(0.22, 1.0 - openEase * 0.72));
      ctx.translate(0, -openEase * ch * 0.46);
      ctx.fillStyle = '#241d19';
      ctx.beginPath();
      ctx.ellipse(0, 0, cw * 0.51, ch * 0.52, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#b88b3a';
      ctx.lineWidth = Math.max(1.4, 2.2 * gp.scale);
      ctx.stroke();
      ctx.restore();

      // 朱砂帝印锁扣
      ctx.fillStyle = '#a8321f';
      ctx.fillRect(-cw * 0.10, -ch * 0.88, cw * 0.20, ch * 0.34);
      ctx.strokeStyle = '#e8b84b';
      ctx.lineWidth = Math.max(1.0, 1.4 * gp.scale);
      ctx.strokeRect(-cw * 0.10, -ch * 0.88, cw * 0.20, ch * 0.34);
      ctx.restore();

      // 4. 未开启飘逸行草题款：首领宝箱 · 点击开启
      if (c.state === 'closed') {
        const fontPx = Math.max(13, Math.round(17 * Math.min(1.25, Math.max(0.86, gp.scale))));
        const bobY = Math.sin(clockTime * 3.2 + c.phase) * 3.5;
        const ty = bp.y - ch * 1.72 + bobY;
        ctx.save();
        ctx.font = `italic 700 ${fontPx}px ${INK_CALLIGRAPHY_FONT}`;
        ctx.translate(bp.x, ty);
        ctx.transform(1, 0, -0.08, 1, 0, 0);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.shadowColor = 'rgba(250, 232, 180, 0.98)';
        ctx.shadowBlur = 11;
        ctx.fillStyle = '#9e2314';
        ctx.fillText('首领宝箱 · 点击开启', 0, 0);
        ctx.fillText('首领宝箱 · 点击开启', 0, 0);
        ctx.restore();
      }

      ctx.restore();
    }

    function update2DEffects(dt) {
      // 主角飘逸水墨仙绸轨迹采样（零 GC 复用）
      heroTrailAcc2d += dt;
      if (heroTrailAcc2d >= 0.026) {
        heroTrailAcc2d = 0;
        if (heroTrail2d.length >= 14) {
          const oldest = heroTrail2d.shift();
          oldest.x = heroPos.x;
          oldest.y = heroPos.y;
          oldest.z = heroPos.z;
          heroTrail2d.push(oldest);
        } else {
          heroTrail2d.push({ x: heroPos.x, y: heroPos.y, z: heroPos.z });
        }
      }

      // 随行飘落墨瓣
      const isHot = dangerLerp > 0.45;
      for (let i = 0; i < petals2d.length; i++) {
        const pm = petals2d[i];
        pm.nx += (pm.vx + Math.sin(clockTime * 1.5 + pm.phase) * 0.012) * dt;
        pm.ny += (isHot ? -pm.vy : pm.vy) * dt;
        pm.rot += pm.spin * dt;
        if (pm.nx > 1.05) pm.nx -= 1.1;
        if (pm.nx < -0.05) pm.nx += 1.1;
        if (pm.ny > 1.05) pm.ny -= 1.1;
        if (pm.ny < -0.05) pm.ny += 1.1;
      }

      // 瞬步墨影残像
      for (let i = dashGhosts2d.length - 1; i >= 0; i--) {
        dashGhosts2d[i].life -= 3.2 * dt;
        if (dashGhosts2d[i].life <= 0) dashGhosts2d.splice(i, 1);
      }

      // 书法剑气弧
      for (let i = slashFX2d.length - 1; i >= 0; i--) {
        slashFX2d[i].t += slashFX2d[i].speed * dt;
        if (slashFX2d[i].t >= 1.0) slashFX2d.splice(i, 1);
      }

      // 地面扩散墨环
      for (let i = rings2d.length - 1; i >= 0; i--) {
        rings2d[i].life -= rings2d[i].decaySpeed * dt;
        if (rings2d[i].life <= 0) rings2d.splice(i, 1);
      }

      // 天降万剑
      for (let i = rainSwords2d.length - 1; i >= 0; i--) {
        const rs = rainSwords2d[i];
        rs.progress += 4.2 * dt;
        if (rs.progress >= 1.0 && !rs.hit) {
          rs.hit = true;
          spawn3DRing(rs.tx, rs.ty, rs.tz, 2.2, rs.color, 2.8);
          spawnParticles(rs.tx, rs.ty + 0.4, rs.tz, 4, rs.color, '#f2c258', 0.85, false);
        }
        if (rs.progress >= 1.45) rainSwords2d.splice(i, 1);
      }

      // 粒子
      for (let i = particles2d.length - 1; i >= 0; i--) {
        const p = particles2d[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy += p.g * dt;
        if (p.y < terrainHeight(p.x, p.z)) {
          p.y = terrainHeight(p.x, p.z);
          p.vy *= -0.25;
        }
        p.rot += p.spin * dt;
        p.life -= 1.55 * dt;
        if (p.life <= 0) particles2d.splice(i, 1);
      }

      // 灵珠磁吸飞回主角
      const orbLerp = 1 - Math.exp(-10.5 * dt);
      const orbDamp = Math.exp(-5.0 * dt);
      const tx = heroPos.x, ty = heroPos.y + 1.25, tz = heroPos.z;
      for (let i = orbs2d.length - 1; i >= 0; i--) {
        const o = orbs2d[i];
        if (o.delay > 0) {
          o.delay -= dt;
          o.x += o.vx * dt;
          o.y += o.vy * dt;
          o.z += o.vz * dt;
          o.vx *= orbDamp;
          o.vy *= orbDamp;
          o.vz *= orbDamp;
        } else {
          o.x += (tx - o.x) * orbLerp;
          o.y += (ty - o.y) * orbLerp;
          o.z += (tz - o.z) * orbLerp;
          const dx = o.x - tx, dy = o.y - ty, dz = o.z - tz;
          if (dx * dx + dy * dy + dz * dz < 0.30) {
            orbs2d.splice(i, 1);
          }
        }
      }

      // 5 阶剑灵绝技专属墨韵大招
      for (let i = spiritVfx2d.length - 1; i >= 0; i--) {
        spiritVfx2d[i].life -= spiritVfx2d[i].decay * dt;
        if (spiritVfx2d[i].life <= 0) spiritVfx2d.splice(i, 1);
      }

      // 瞬时「飞剑掠影」墨气剑光
      for (let i = fleetingStrikes2d.length - 1; i >= 0; i--) {
        fleetingStrikes2d[i].t += fleetingStrikes2d[i].speed * dt;
        if (fleetingStrikes2d[i].t >= 1.0) fleetingStrikes2d.splice(i, 1);
      }

      // 渡劫天雷闪电衰减
      for (let i = stormBolts2d.length - 1; i >= 0; i--) {
        stormBolts2d[i].life -= 3.6 * dt;
        if (stormBolts2d[i].life <= 0) stormBolts2d.splice(i, 1);
      }

      // 6大剑道流派 2D 战斗特效更新
      updateSchoolVfx2D(dt);

      // 平滑跟随相机
      const camLerp = 1 - Math.exp(-7.5 * dt);
      cam2dX += (heroPos.x + heroVel.x * 0.14 - cam2dX) * camLerp;
      cam2dZ += (heroPos.z + heroVel.z * 0.14 - cam2dZ) * camLerp;
      shake2dX = shakeAmt > 0.005 ? (Math.random() - 0.5) * shakeAmt * 0.8 : 0;
      shake2dY = shakeAmt > 0.005 ? (Math.random() - 0.5) * shakeAmt * 0.6 : 0;
    }

    function render2D() {
      if (!ctx2d || !width || !height) return;
      const ctx = ctx2d;
      const ppu = getPxPerUnit2D();

      ctx.save();
      ctx.setTransform(dpr2d, 0, 0, dpr2d, 0, 0);

      // 1. 古绢淡雅山海高原底色 + 预烘焙古绢纸筋肌理（与 3D 古绢 #d5cfc1 严格统一）
      const bgHex = lerpRgbStr(213, 207, 193, 184, 156, 144, dangerLerp * 0.72);
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, width, height);
      if (paperPattern2d && dangerLerp < 0.65) {
        ctx.save();
        ctx.globalAlpha = 0.42 * (1 - dangerLerp);
        ctx.fillStyle = paperPattern2d;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      // 2. 全域张大千泼墨青绿山水晕染（石青/石绿/浓墨/赭石水彩层次，透视缩放 + 零死板几何弧线）
      for (let i = 0; i < contourHills2d.length; i++) {
        const h = contourHills2d[i];
        const p = w2s2D(h.x, h.z, 0, ppu);
        if (p.dz > 46) continue;
        const rx = h.rx * ppu * p.scale;
        const ry = h.rz * ppu * Y_SQUASH_2D * p.scale;
        if (p.x + rx < -80 || p.x - rx > width + 80 || p.y + ry < -80 || p.y - ry > height + 80) continue;

        const stamp = h.washKind === 'cyan'
          ? splashCyanStamp2d
          : h.washKind === 'jade'
          ? splashJadeStamp2d
          : h.washKind === 'ochre'
          ? splashOchreStamp2d
          : splashInkStamp2d;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(h.rot);
        if (stamp) {
          ctx.globalAlpha = h.alpha * (1 - stealthLerp * 0.35) * getMistFade2D(p.dz);
          ctx.drawImage(stamp, -rx, -ry, rx * 2, ry * 2);
        }
        ctx.restore();
      }

      // 2B. 缓缓流淌于山海大地的飘逸流云雾纱带 + 预烘焙 256x256 远山烟云水彩缕（零每帧分配）
      const wcMist2d = getWatercolorMistCanvas();
      if (cloudVeilStamp2d || wcMist2d) {
        for (let i = 0; i < cloudVeils2d.length; i++) {
          const cv = cloudVeils2d[i];
          const driftX = Math.sin(clockTime * cv.speed * 0.38 + cv.phase) * 5.2;
          const driftZ = Math.cos(clockTime * cv.speed * 0.25 + cv.phase) * 1.4;
          const cp = w2s2D(cv.x + driftX, cv.z + driftZ, 0.2, ppu);
          if (cp.dz > 46) continue;
          const cw = cv.w * ppu * cp.scale;
          const ch = cv.h * ppu * cp.scale;
          if (cp.x + cw < -80 || cp.x - cw > width + 80 || cp.y + ch < -80 || cp.y - ch > height + 80) continue;
          ctx.save();
          ctx.translate(cp.x, cp.y);
          ctx.rotate(cv.tilt);
          const stamp2d = (wcMist2d && (i & 1) === 1) ? wcMist2d : (cloudVeilStamp2d || wcMist2d);
          ctx.globalAlpha = cv.alpha * 0.48 * (0.85 + 0.15 * Math.sin(clockTime * 0.7 + cv.phase));
          ctx.drawImage(stamp2d, -cw * 0.5, -ch * 0.5, cw, ch);
          ctx.restore();
        }
      }

      // 2C. 蜿蜒青石古道与野外妖群据点苔圈（连接试剑台与四大外区）
      drawRoads2D(ctx, ppu);

      // 3. 蜿蜒墨溪 + 寒潭灵波 + 墨莲 + 古风石拱桥
      drawRiverAndPond2D(ctx, ppu);

      // 4. 五大地标专属泼墨阵纹与题款
      drawLandmarkGrounds2D(ctx, ppu);

      // 4B. 预烘焙 128x128 生宣纤维与云母矿物微点覆盖层（globalAlpha = 0.22，零每帧分配）
      if (xuanFiberPattern2d) {
        ctx.save();
        ctx.globalAlpha = 0.22 * (1 - stealthLerp * 0.24);
        ctx.fillStyle = xuanFiberPattern2d;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      // 5. 地面扩散破墨涟漪 + 右键寻路落点墨晕（透视缩放）
      for (let i = 0; i < rings2d.length; i++) {
        const r = rings2d[i];
        const rp = w2s2D(r.x, r.z, r.y, ppu);
        if (rp.dz > 44) continue;
        const rad = (0.25 + (1 - r.life) * r.maxScale) * ppu * rp.scale;
        ctx.save();
        ctx.translate(rp.x, rp.y);
        ctx.scale(1, Y_SQUASH_2D);
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = Math.max(0, r.life * 0.68);
        ctx.lineWidth = Math.max(1.2, 3.0 * r.life * rp.scale);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0.15, Math.PI * 1.82);
        ctx.stroke();
        ctx.globalAlpha = Math.max(0, r.life * 0.32);
        ctx.lineWidth = Math.max(0.8, 1.5 * r.life * rp.scale);
        ctx.beginPath();
        ctx.arc(0, 0, rad * 0.84, 1.1, Math.PI * 2.45);
        ctx.stroke();
        ctx.restore();
      }
      if (moveTarget) {
        const mp = w2s2D(moveTarget.x, moveTarget.z, terrainHeight(moveTarget.x, moveTarget.z), ppu);
        if (mp.dz <= 44) {
          const pulse = 0.65 + Math.sin(clockTime * 7.0) * 0.35;
          ctx.save();
          ctx.translate(mp.x, mp.y);
          ctx.scale(1, Y_SQUASH_2D);
          ctx.strokeStyle = cfgPalette.vfx || '#2b6b5c';
          ctx.globalAlpha = 0.62 * pulse;
          ctx.lineWidth = Math.max(1.4, 1.9 * mp.scale);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, ppu * mp.scale * (0.45 + pulse * 0.35), clockTime * 1.5, clockTime * 1.5 + Math.PI * 1.55);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 5A. 2D 集合剑幡自动御剑寻路虚线 + 脉冲光环 + 飘扬金边墨玉剑幡
      if (rallyState.active) {
        ctx.save();
        // 从主角指向集合剑幡的墨青虚线导引路径
        const segs = 10;
        ctx.beginPath();
        let started = false;
        for (let k = 0; k <= segs; k++) {
          const t = k / segs;
          const px = heroPos.x + (rallyState.x - heroPos.x) * t;
          const pz = heroPos.z + (rallyState.z - heroPos.z) * t;
          const sp = w2s2D(px, pz, terrainHeight(px, pz) + 0.12, ppu);
          if (sp.dz > 56) continue;
          if (!started) { ctx.moveTo(sp.x, sp.y); started = true; }
          else ctx.lineTo(sp.x, sp.y);
        }
        if (started) {
          ctx.setLineDash([7, 6]);
          ctx.lineDashOffset = -clockTime * 32;
          ctx.strokeStyle = 'rgba(43, 107, 92, 0.72)';
          ctx.lineWidth = 2.2;
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.setLineDash([]);
        }

        const rBaseY = terrainHeight(rallyState.x, rallyState.z);
        const bp = w2s2D(rallyState.x, rallyState.z, rBaseY, ppu);
        if (bp.dz <= 58) {
          const bsc = ppu * bp.scale;
          const pulse = 0.90 + Math.sin(clockTime * 4.8) * 0.14;

          // 地面脉冲金玉双环
          ctx.save();
          ctx.translate(bp.x, bp.y);
          ctx.scale(1, Y_SQUASH_2D);
          ctx.strokeStyle = '#e2be5a';
          ctx.globalAlpha = 0.78;
          ctx.lineWidth = Math.max(1.8, 2.6 * bp.scale);
          ctx.beginPath();
          ctx.arc(0, 0, bsc * 1.55 * pulse, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#3ca386';
          ctx.globalAlpha = 0.58;
          ctx.lineWidth = Math.max(1.2, 1.8 * bp.scale);
          ctx.beginPath();
          ctx.arc(0, 0, bsc * 0.92, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          // 半透明通天光柱
          const beamW = Math.max(10, bsc * 1.15);
          const beamH = Math.max(96, bsc * 8.5);
          ctx.fillStyle = `rgba(94, 194, 160, ${(0.14 + 0.05 * Math.sin(clockTime * 3.4)).toFixed(3)})`;
          ctx.fillRect(bp.x - beamW * 0.5, bp.y - beamH, beamW, beamH);

          // 墨玉剑幡杆与飘扬金边锦幡
          const poleH = Math.max(36, bsc * 3.6);
          const topY = bp.y - poleH;
          ctx.strokeStyle = '#1e2e2a';
          ctx.lineWidth = Math.max(2.2, 3.0 * bp.scale);
          ctx.beginPath();
          ctx.moveTo(bp.x, bp.y);
          ctx.lineTo(bp.x, topY);
          ctx.stroke();

          ctx.fillStyle = '#e6c56e';
          ctx.beginPath();
          ctx.arc(bp.x, topY - 2, Math.max(2.8, 3.8 * bp.scale), 0, Math.PI * 2);
          ctx.fill();

          const flutter = Math.sin(clockTime * 5.6) * Math.max(3, bsc * 0.25);
          const flagW = Math.max(24, bsc * 1.8);
          const flagH = Math.max(12, bsc * 0.85);
          ctx.fillStyle = '#255d4f';
          ctx.strokeStyle = '#e2be5a';
          ctx.lineWidth = Math.max(1.4, 1.8 * bp.scale);
          ctx.beginPath();
          ctx.moveTo(bp.x + 1, topY + 2);
          ctx.quadraticCurveTo(bp.x + flagW * 0.55, topY + 2 + flutter, bp.x + flagW, topY + 5 - flutter * 0.6);
          ctx.lineTo(bp.x + flagW * 0.86, topY + flagH * 0.52);
          ctx.lineTo(bp.x + flagW, topY + flagH - flutter * 0.5);
          ctx.quadraticCurveTo(bp.x + flagW * 0.5, topY + flagH + flutter * 0.5, bp.x + 1, topY + flagH);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // 集合剑幡宣纸名牌（飘逸行草题款）
          const rLbl = `集合剑幡 · ${rallyState.name || '秘境'}`;
          ctx.font = `italic 700 12.5px ${INK_CALLIGRAPHY_FONT}`;
          const rtw = ctx.measureText(rLbl).width;
          const rbw = rtw + 16;
          const rbh = 19;
          const rbx = bp.x - rbw * 0.5;
          const rby = topY - rbh - 8;
          ctx.fillStyle = 'rgba(24, 32, 30, 0.88)';
          ctx.strokeStyle = '#e2be5a';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(rbx, rby, rbw, rbh, 6) : ctx.rect(rbx, rby, rbw, rbh);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f8f2e4';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(rLbl, bp.x, rby + rbh * 0.5 + 0.5);
        }
        ctx.restore();
      }

      // 5B. 剑灵地面级绝技（青莲/时停八卦/赤霄火阵/古胚震岳）+ 6大流派地面阵印
      renderSchoolVfxGround2D(ctx, ppu);
      for (let i = 0; i < spiritVfx2d.length; i++) {
        if (spiritVfx2d[i].kind !== 'primordial') {
          drawSpiritVfx2D(ctx, spiritVfx2d[i], ppu);
        }
      }

      // 5C. 阵法脚下淡墨虚影（2D 回退同步渲染于角色脚下）
      if (squadFormationState.active) {
        const fp = w2s2D(
          squadFormationState.cx,
          squadFormationState.cz,
          terrainHeight(squadFormationState.cx, squadFormationState.cz),
          ppu
        );
        if (fp.dz <= 48) {
          const rOuter = 5.72 * ppu * fp.scale;
          const rInner = 3.48 * ppu * fp.scale;
          const op = squadFormationState.opacity;
          const col = squadFormationState.color || '#3d5266';
          ctx.save();
          ctx.translate(fp.x, fp.y);
          ctx.scale(1, 0.52);

          // 淡墨柔晕阵底
          ctx.fillStyle = col;
          ctx.globalAlpha = op * 0.28;
          ctx.beginPath();
          ctx.arc(0, 0, rOuter, 0, Math.PI * 2);
          ctx.fill();

          // 外圈细墨环与八道剑针刻度
          ctx.save();
          ctx.rotate(squadFormationState.outerAngle);
          ctx.strokeStyle = col;
          ctx.globalAlpha = op;
          ctx.lineWidth = Math.max(1.2, 2.0 * fp.scale);
          ctx.beginPath();
          ctx.arc(0, 0, rOuter, 0, Math.PI * 2);
          ctx.stroke();

          ctx.globalAlpha = op * 0.85;
          ctx.lineWidth = Math.max(1.0, 1.4 * fp.scale);
          for (let k = 0; k < 8; k++) {
            const a = (k * Math.PI) / 4;
            const ca = Math.cos(a);
            const sa = Math.sin(a);
            ctx.beginPath();
            ctx.moveTo(ca * (rInner * 1.08), sa * (rInner * 1.08));
            ctx.lineTo(ca * (rOuter * 0.96), sa * (rOuter * 0.96));
            ctx.stroke();
          }
          ctx.restore();

          // 内圈反向慢转八角八卦环
          ctx.save();
          ctx.rotate(squadFormationState.innerAngle);
          ctx.strokeStyle = col;
          ctx.globalAlpha = op * 0.92;
          ctx.lineWidth = Math.max(1.1, 1.8 * fp.scale);
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (k * Math.PI) / 4;
            const px = Math.cos(a) * rInner;
            const py = Math.sin(a) * rInner;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.restore();

          ctx.restore();
        }
      }

      // 6. 瞬步墨影残像
      for (let i = 0; i < dashGhosts2d.length; i++) {
        const g = dashGhosts2d[i];
        drawHero2D(ctx, ppu, Math.max(0, g.life * 0.42), g, g.facing, g.isIncarnate);
      }

      // 7. 按 Z 深度排序绘制视野内的 2.5D 地标景物、探索点、妖群、同屏共战道友与主角（60fps 视野裁剪）
      drawList2d.length = 0;
      for (let i = 0; i < worldProps2d.length; i++) {
        const pr = worldProps2d[i];
        if (Math.abs(pr.x - cam2dX) > 60 || Math.abs(pr.z - cam2dZ) > 54) continue;
        drawList2d.push({ type: 'prop', sortZ: pr.z, ref: pr });
      }
      for (let i = 0; i < explorePois.length; i++) {
        const poi = explorePois[i];
        if (poi.isTownBuilding) continue;
        if (Math.abs(poi.x - cam2dX) > 60 || Math.abs(poi.z - cam2dZ) > 54) continue;
        drawList2d.push({ type: 'poi', sortZ: poi.z, ref: poi });
      }
      for (let i = 0; i < mobs.length; i++) {
        const m = mobs[i];
        if (Math.abs(m.x - cam2dX) > 60 || Math.abs(m.z - cam2dZ) > 54) continue;
        drawList2d.push({ type: 'mob', sortZ: m.z, ref: m });
      }
      for (let i = 0; i < coopPeers.length; i++) {
        drawList2d.push({ type: 'peer', sortZ: coopPeers[i].z, ref: coopPeers[i] });
      }
      for (let i = 0; i < groundDrops.length; i++) {
        const dr = groundDrops[i];
        if (dr.hidden) continue;
        if (Math.abs(dr.x - cam2dX) > 60 || Math.abs(dr.z - cam2dZ) > 54) continue;
        drawList2d.push({ type: 'drop', sortZ: dr.z, ref: dr });
      }
      for (let i = 0; i < bossChests.length; i++) {
        const ch = bossChests[i];
        if (Math.abs(ch.x - cam2dX) > 64 || Math.abs(ch.z - cam2dZ) > 58) continue;
        drawList2d.push({ type: 'chest', sortZ: ch.z, ref: ch });
      }
      drawList2d.push({ type: 'hero', sortZ: heroPos.z, ref: null });
      drawList2d.sort((a, b) => a.sortZ - b.sortZ);

      for (let i = 0; i < drawList2d.length; i++) {
        const item = drawList2d[i];
        if (item.type === 'prop') drawProp2D(ctx, item.ref, ppu);
        else if (item.type === 'poi') drawExplorePoi2D(ctx, item.ref, ppu);
        else if (item.type === 'mob') drawMob2D(ctx, item.ref, ppu);
        else if (item.type === 'peer') drawHero2D(ctx, ppu, 1.0, null, null, null, item.ref);
        else if (item.type === 'drop') drawGroundDrop2D(ctx, item.ref, ppu);
        else if (item.type === 'chest') drawBossChest2D(ctx, item.ref, ppu);
        else drawHero2D(ctx, ppu, 1.0, null, null, null, null);
      }

      // 7B. 战斗协斩瞬时「飞剑掠影」墨气剑光
      for (let i = 0; i < fleetingStrikes2d.length; i++) {
        drawFleetingStrike2D(ctx, fleetingStrikes2d[i], ppu);
      }

      // 8. 书法挥斩剑气弧
      for (let i = 0; i < slashFX2d.length; i++) {
        drawSlashArc2D(ctx, slashFX2d[i], ppu);
      }

      // 9. 万剑归宗天降飞剑（透视缩放）
      for (let i = 0; i < rainSwords2d.length; i++) {
        const rs = rainSwords2d[i];
        if (rs.progress < 0) continue;
        const p = Math.min(1.0, rs.progress);
        const ease = p * p;
        const cx = rs.sx + (rs.tx - rs.sx) * ease;
        const cy = rs.sy + (rs.ty - rs.sy) * ease;
        const cz = rs.sz + (rs.tz - rs.sz) * ease;
        const sp = w2s2D(cx, cz, cy, ppu);
        if (sp.dz > 44) continue;
        const tp = w2s2D(rs.tx, rs.tz, rs.ty, ppu);
        const fade = rs.progress > 1.0 ? Math.max(0, 1 - (rs.progress - 1.0) / 0.45) : 1.0;

        ctx.save();
        ctx.globalAlpha = fade;
        // 坠落流光尾迹（两段渐隐笔触，零 per-frame gradient 分配）
        if (p < 1.0) {
          const prevEase = Math.max(0, (p - 0.16) * (p - 0.16));
          const px = rs.sx + (rs.tx - rs.sx) * prevEase;
          const py = rs.sy + (rs.ty - rs.sy) * prevEase;
          const pz = rs.sz + (rs.tz - rs.sz) * prevEase;
          const pp = w2s2D(px, pz, py, ppu);
          const mx = (pp.x + sp.x) * 0.5;
          const my = (pp.y + sp.y) * 0.5;
          ctx.lineCap = 'round';
          ctx.strokeStyle = rs.color;
          ctx.globalAlpha = fade * 0.28;
          ctx.lineWidth = Math.max(2.0, 3.4 * sp.scale);
          ctx.beginPath();
          ctx.moveTo(pp.x, pp.y);
          ctx.lineTo(mx, my);
          ctx.stroke();
          ctx.globalAlpha = fade * 0.72;
          ctx.lineWidth = Math.max(1.4, 2.3 * sp.scale);
          ctx.beginPath();
          ctx.moveTo(mx, my);
          ctx.lineTo(sp.x, sp.y);
          ctx.stroke();
          ctx.globalAlpha = fade;
        }
        const ang = Math.atan2(tp.y - sp.y, tp.x - sp.x);
        ctx.translate(sp.x, sp.y);
        ctx.rotate(p < 0.99 ? ang : Math.PI * 0.44);
        drawFlyingSwordShape2D(
          ctx,
          ppu * sp.scale * 2.25 * rs.scale,
          cfgSwordShape,
          { blade: '#fdf8ec', edge: rs.color, guard: '#e2b548', vfx: rs.color },
          false,
          clockTime
        );
        ctx.restore();
      }

      // 9B. 鸿蒙开天剑柱 + 6大剑道流派前景战斗特效（雷链/星柱/金钟剑壁/陨星重剑/碧玉回春灵息）
      renderSchoolVfxForeground2D(ctx, ppu);
      for (let i = 0; i < spiritVfx2d.length; i++) {
        if (spiritVfx2d[i].kind === 'primordial') {
          drawSpiritVfx2D(ctx, spiritVfx2d[i], ppu);
        }
      }

      // 9C. 升仙台渡劫天雷闪电（黑云压境时直劈升仙台）
      for (let i = 0; i < stormBolts2d.length; i++) {
        const b = stormBolts2d[i];
        const a = Math.max(0, Math.min(1, b.life));
        if (a <= 0.02 || !b.pts || b.pts.length < 2) continue;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let k = 0; k < b.pts.length; k++) {
          const sp = w2s2D(b.pts[k].x, b.pts[k].z, b.pts[k].y, ppu);
          if (k === 0) ctx.moveTo(sp.x, sp.y);
          else ctx.lineTo(sp.x, sp.y);
        }
        ctx.strokeStyle = `rgba(108, 184, 255, ${(a * 0.55).toFixed(3)})`;
        ctx.lineWidth = 8.5;
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 248, 214, ${(a * 0.96).toFixed(3)})`;
        ctx.lineWidth = 2.8;
        ctx.stroke();
        ctx.restore();
      }

      // 10. 墨滴与花瓣粒子（透视缩放）
      for (let i = 0; i < particles2d.length; i++) {
        const pt = particles2d[i];
        const pp = w2s2D(pt.x, pt.z, pt.y, ppu);
        if (pp.dz > 44) continue;
        const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
        ctx.save();
        ctx.globalAlpha = alpha * 0.92;
        ctx.translate(pp.x, pp.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.color;
        if (pt.isPetal) {
          ctx.beginPath();
          ctx.ellipse(0, 0, pt.size * 4.4 * pp.scale, pt.size * 2.0 * pp.scale, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, pt.size * 2.6 * alpha * pp.scale, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 11. 发光金/玉灵珠磁吸飞入主角（预烘焙印章，透视缩放）
      for (let i = 0; i < orbs2d.length; i++) {
        const o = orbs2d[i];
        const op = w2s2D(o.x, o.z, o.y, ppu);
        if (op.dz > 44) continue;
        const stamp = o.color === '#4ab596' ? orbStampJade2d : orbStampGold2d;
        if (stamp) {
          const os = 21 * op.scale;
          ctx.drawImage(stamp, op.x - os * 0.5, op.y - os * 0.5, os, os);
        }
      }

      // 12. 顶部轻淡古绢卷首雾边（保留 100% 高俯视可玩战场画面）
      drawHorizonMountains2D(ctx);

      // 13. 随行飘落墨瓣（妖王/试炼模式转为上升火星）
      const petalPeace = ['#c7a49e', '#d6c4bc', '#7d9d90'];
      const petalDanger = ['#e0583c', '#d89b44', '#bc3828'];
      const isHot = dangerLerp > 0.45;
      for (let i = 0; i < petals2d.length; i++) {
        const pm = petals2d[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0.12, (0.52 - stealthLerp * 0.25) + 0.12 * Math.sin(clockTime * 2.2 + pm.phase));
        ctx.translate(pm.nx * width, pm.ny * height);
        ctx.rotate(pm.rot);
        ctx.fillStyle = isHot ? petalDanger[pm.colorIdx] : petalPeace[pm.colorIdx];
        ctx.beginPath();
        ctx.ellipse(0, 0, pm.size, pm.size * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 14. 古绢边缘柔晕暗角 + 妖王/试炼暮赤氛围暗角 + 绝技闪光 + 摸鱼淡雅护眼滤镜
      if (cachedScrollVigGrad2d) {
        ctx.fillStyle = cachedScrollVigGrad2d;
        ctx.fillRect(0, 0, width, height);
      }

      if (dangerLerp > 0.02 && cachedDangerVigGrad2d) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, dangerLerp * 0.94);
        ctx.fillStyle = cachedDangerVigGrad2d;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      if (worldStormFactor > 0.01) {
        ctx.save();
        ctx.fillStyle = `rgba(18, 24, 34, ${(worldStormFactor * 0.44).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      if (flashVal > 0.01) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.42, flashVal * 0.85);
        ctx.fillStyle = flashHex;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      if (stealthLerp > 0.02) {
        ctx.fillStyle = `rgba(235, 231, 222, ${(stealthLerp * 0.38).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      }

      ctx.restore();
    }

    /* ----------------------------------------------------------------------
       10. 主渲染与物理循环（3D WebGL 与 2D 水墨回退引擎共用物理、支持 3 档摸鱼节能）
       ---------------------------------------------------------------------- */
    function loop() {
      rafId = 0;
      if (!ready) return;
      if (!mode2D && (!renderer || !scene || !camera)) return;
      if (mode2D && !ctx2d) return;
      if (stealthMode >= 2 || document.hidden) {
        lastFrameMs = 0;
        return;
      }
      rafId = requestAnimationFrame(loop);

      const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      // 摸鱼档 (level=1)：限帧 ~24fps 省电降噪
      if (stealthMode === 1 && lastRenderMs && (now - lastRenderMs) < 41.6) {
        return;
      }
      lastRenderMs = now;

      if (!lastFrameMs) lastFrameMs = now;
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastFrameMs) / 1000));
      lastFrameMs = now;

      let dt = rawDt;
      if (hitstopSec > 0) {
        hitstopSec = Math.max(0, hitstopSec - rawDt);
        dt = rawDt * 0.08;
      }
      clockTime += dt;

      // 10.1 氛围、摸鱼滤镜与全局状态更新
      const targetDanger = (cfgBossMode || cfgTrialMode) ? 1.0 : 0.0;
      const targetStealth = stealthMode === 1 ? 1.0 : 0.0;
      const targetStorm = worldStormActive ? 1.0 : 0.0;
      const envLerp = 1 - Math.exp(-4.5 * dt);
      dangerLerp += (targetDanger - dangerLerp) * envLerp;
      stealthLerp += (targetStealth - stealthLerp) * envLerp;
      worldStormFactor += (targetStorm - worldStormFactor) * (1 - Math.exp(-2.8 * dt));
      flashVal = Math.max(0, flashVal - 1.35 * dt);
      arrayPulse = Math.max(0, arrayPulse - 1.45 * dt);
      shakeAmt = Math.max(0, shakeAmt - 2.4 * dt);

      if (worldStormActive || worldStormFactor > 0.35) {
        stormBoltTimer -= dt;
        if (stormBoltTimer <= 0) {
          stormBoltTimer = 0.45;
          spawnStormBoltAtAscension();
        }
      } else {
        stormBoltTimer = 0.08;
      }

      if (!mode2D) {
        _fogCol.copy(_fogPeace).lerp(_fogDanger, dangerLerp).lerp(_fogStealth, stealthLerp * 0.72).lerp(_fogStorm, worldStormFactor * 0.76);
        const dynFogNear = camDist + 76;
        const dynFogFar = dynFogNear + 150;
        if (scene && scene.fog) {
          scene.fog.color.copy(_fogCol);
          scene.fog.near = dynFogNear;
          scene.fog.far = dynFogFar;
        }
        if (_envFogRange) _envFogRange.set(dynFogNear, dynFogFar);
        if (_envMood) _envMood.set(dangerLerp, stealthLerp, worldStormFactor);

        if (skyMat) {
          skyMat.uniforms.uTime.value = clockTime;
          skyMat.uniforms.uDanger.value = dangerLerp;
          skyMat.uniforms.uStealth.value = stealthLerp;
          skyMat.uniforms.uStorm.value = worldStormFactor;
          skyMat.uniforms.uFlash.value = flashVal;
        }
        if (groundMat) {
          groundMat.uniforms.uTime.value = clockTime;
          groundMat.uniforms.uDanger.value = dangerLerp;
          groundMat.uniforms.uStealth.value = stealthLerp;
          groundMat.uniforms.uStorm.value = worldStormFactor;
        }
        if (baguaMat) {
          baguaMat.uniforms.uTime.value = clockTime;
          baguaMat.uniforms.uPulse.value = arrayPulse;
          if (baguaMesh) baguaMesh.rotation.z = clockTime * 0.28;
        }
        if (ascendBaguaMat) {
          ascendBaguaMat.uniforms.uTime.value = clockTime;
          ascendBaguaMat.uniforms.uPulse.value = 0.45 + worldStormFactor * 0.75;
          if (ascendBaguaMesh) ascendBaguaMesh.rotation.z = -clockTime * (0.45 + worldStormFactor * 1.45);
        }
        if (townSafeRingMesh) {
          townSafeRingMesh.rotation.y = clockTime * 0.06;
        }
        for (let i = 0; i < ascendBrazierOrbs.length; i++) {
          const bo = ascendBrazierOrbs[i];
          bo.mesh.position.y = bo.baseY + Math.sin(clockTime * 3.8 + bo.phase) * 0.12;
          bo.mesh.rotation.y = clockTime * 2.2 + bo.phase;
        }
        if (pondRippleMat) {
          pondRippleMat.uniforms.uTime.value = clockTime;
          pondRippleMat.uniforms.uStealth.value = stealthLerp;
        }
        if (tombMistMat) {
          tombMistMat.uniforms.uTime.value = clockTime;
          tombMistMat.uniforms.uStealth.value = stealthLerp;
        }
        for (let i = 0; i < horizonMats.length; i++) {
          horizonMats[i].uniforms.uTime.value = clockTime;
          horizonMats[i].uniforms.uDanger.value = dangerLerp;
          horizonMats[i].uniforms.uStealth.value = stealthLerp;
          horizonMats[i].uniforms.uStorm.value = worldStormFactor;
        }
        for (let i = 0; i < mistMats.length; i++) {
          mistMats[i].uniforms.uTime.value = clockTime;
        }

        // 扁平化同步所有水墨/飞剑 ShaderMaterial 的 uTime，同时清理已销毁项
        for (let i = worldShaderMats.length - 1; i >= 0; i--) {
          const sm = worldShaderMats[i];
          if (sm._bwDisposed) {
            worldShaderMats.splice(i, 1);
            continue;
          }
          if (sm.uniforms.uTime) sm.uniforms.uTime.value = clockTime;
          if (sm.uniforms.uFogColor) sm.uniforms.uFogColor.value.copy(_fogCol);
        }
      }

      // 10.1B 主角受击闪烁、战败倒计时与青云仙镇复活回血 + 实时境界安全区判定
      if (heroHitFlash > 0) heroHitFlash = Math.max(0, heroHitFlash - dt);
      if (lockedTargetTimer > 0) {
        lockedTargetTimer = Math.max(0, lockedTargetTimer - dt);
        if (lockedTargetTimer <= 0 && lockedTargetMob !== manualLockedMob) {
          lockedTargetMob = null;
        }
      }
      validateManualLockedMob();
      if (heroDeadTimer > 0) {
        heroDeadTimer = Math.max(0, heroDeadTimer - dt);
        if (heroDeadTimer <= 0) {
          // 战败后于青云仙镇广场 (0, 2.5) 满血复苏并绽放碧玉回春光环
          const rx = 0;
          const rz = 2.5;
          const ry = terrainHeight(rx, rz);
          heroPos.x = rx;
          heroPos.y = ry;
          heroPos.z = rz;
          heroVel.x = 0;
          heroVel.y = 0;
          heroVel.z = 0;
          heroHp = heroMaxHp;
          heroShield = 0;
          heroShieldTimer = 0;
          heroHitFlash = 0;
          lastHeroHitAt = -99;
          manualLockedMob = null;
          hoveredMob = null;
          lockedTargetMob = null;
          lockedTargetTimer = 0;
          lastHitMob = null;
          lastHitMobAt = -99;
          focusedCombatMob = null;
          if (!mode2D && heroRoot) {
            heroRoot.position.set(rx, ry, rz);
          } else {
            cam2dX = rx;
            cam2dZ = rz;
          }
          spawn3DRing(rx, ry, rz, 4.6, '#255d4f', 1.8);
          spawn3DRing(rx, ry + 0.06, rz, 3.0, '#6cd4b0', 2.4);
          spawnParticles(rx, ry + 1.0, rz, 14, '#6cd4b0', '#f0eadc', 1.05, true);
        }
      }

      const dangerState = computeDangerState();
      if (dangerState.inTown && heroDeadTimer <= 0 && heroHp < heroMaxHp) {
        heroHp = Math.min(heroMaxHp, heroHp + heroMaxHp * 0.18 * dt);
        heroRegenAcc += dt;
        if (heroRegenAcc >= 0.65) {
          heroRegenAcc = 0;
          spawnParticles(heroPos.x, heroPos.y + 0.85, heroPos.z, 3, '#6cd4b0', '#255d4f', 0.55, false);
        }
      } else if (
        heroDeadTimer <= 0 &&
        !dangerState.inTown &&
        dangerState.dangerLv <= 1 &&
        (clockTime - lastHeroHitAt) > 2.6 &&
        heroHp < heroMaxHp
      ) {
        // 适宜灵域脱战温和回气（+2.5%/s 最大生命）
        heroHp = Math.min(heroMaxHp, heroHp + heroMaxHp * 0.025 * dt);
        heroRegenAcc += dt;
        if (heroRegenAcc >= 1.25) {
          heroRegenAcc = 0;
          spawnParticles(heroPos.x, heroPos.y + 0.85, heroPos.z, 2, '#6cd4b0', '#255d4f', 0.45, false);
        }
      } else {
        heroRegenAcc = 0;
      }

      // 护盾倒计时衰减（超过 7.5~8s 未刷新后平滑消散）
      if (heroShieldTimer > 0) {
        heroShieldTimer = Math.max(0, heroShieldTimer - dt);
      } else if (heroShield > 0) {
        heroShield = Math.max(0, heroShield - Math.max(12, heroMaxShield * 0.38) * dt);
        if (heroShield < 0.5) heroShield = 0;
      }

      // 10.2 玩家直接御剑移动物理（WASD / 点击寻路 / 集合剑幡自动御剑 / 御风瞬步 / 自动巡山御剑）
      frameCounter = (frameCounter + 1) | 0;
      const manualLenNow = heroDeadTimer > 0 ? 0 : Math.hypot(inputVx, inputVz);
      if (manualLenNow > 0.04 && rallyState.active) {
        cancelRally();
      }
      if (heroDeadTimer <= 0 && (manualLenNow > 0.04 || moveTarget || rallyState.active || dashTimer > 0)) {
        manualFlightTimer = 1.4;
      } else if (manualFlightTimer > 0) {
        manualFlightTimer = Math.max(0, manualFlightTimer - dt);
      }

      const baseMoveSpeed = rallyState.active ? 13.8 : (isManualFlight() ? 11.4 : (cfgIsIncarnate ? 10.2 : 8.8));
      if (dashCooldown > 0) dashCooldown = Math.max(0, dashCooldown - dt);

      let wishX = 0;
      let wishZ = 0;
      let moveFactor = 0;
      let hasCombatFaceTarget = false;
      let combatFaceX = 0;
      let combatFaceZ = 0;
      const isManualMoveNow = manualLenNow > 0.04 || rallyState.active || Boolean(moveTarget) || dashTimer > 0;

      if (heroDeadTimer > 0) {
        wishX = 0;
        wishZ = 0;
        moveFactor = 0;
      } else if (dashTimer > 0) {
        dashTimer = Math.max(0, dashTimer - dt);
        wishX = dashDirX;
        wishZ = dashDirZ;
        moveFactor = 3.4;
        dashTrailAcc += dt;
        if (dashTrailAcc >= 0.045) {
          dashTrailAcc = 0;
          spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 1.85, cfgPalette.vfx || '#3ea88e', 3.6);
          if (mode2D) {
            dashGhosts2d.push({
              x: heroPos.x, y: heroPos.y, z: heroPos.z,
              facing: heroFacing, isIncarnate: cfgIsIncarnate,
              color: cfgPalette.vfx || '#3ea88e', life: 0.9,
            });
          }
        }
      } else {
        if (manualLenNow > 0.04) {
          wishX = inputVx / Math.max(1, manualLenNow);
          wishZ = inputVz / Math.max(1, manualLenNow);
          moveFactor = Math.min(1.0, manualLenNow);
        } else if (rallyState.active) {
          const rdx = rallyState.x - heroPos.x;
          const rdz = rallyState.z - heroPos.z;
          const rdist = Math.hypot(rdx, rdz);
          rallyState.dist = rdist;
          if (rdist <= 7.5) {
            completeRallyArrival();
          } else {
            wishX = rdx / rdist;
            wishZ = rdz / rdist;
            moveFactor = 1.0;
          }
        } else if (moveTarget) {
          const dx = moveTarget.x - heroPos.x;
          const dz = moveTarget.z - heroPos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.48) {
            moveTarget = null;
          } else {
            wishX = dx / dist;
            wishZ = dz / dist;
            moveFactor = Math.min(1.0, dist * 0.65);
          }
        } else if (autoRoam && mobs.length > 0) {
          // 自动巡山御剑：优先追击 38 单位内聚宝金蝉，否则锁定最近妖群；对敌稳立定势，彻底取消绕圈打转
          let targetMob = null;
          let bestScore = Infinity;
          for (let i = 0; i < mobs.length; i++) {
            const m = mobs[i];
            const d = Math.hypot(m.x - heroPos.x, m.z - heroPos.z);
            const score = (m.species === 'treasure' && d < 38) ? d * 0.42 : d;
            if (score < bestScore) {
              bestScore = score;
              targetMob = m;
            }
          }
          if (targetMob) {
            const dx = targetMob.x - heroPos.x;
            const dz = targetMob.z - heroPos.z;
            const dist = Math.hypot(dx, dz) || 1;
            if (dist <= 5.2) {
              hasCombatFaceTarget = true;
              combatFaceX = targetMob.x;
              combatFaceZ = targetMob.z;
            }
            if (dist > 3.9) {
              wishX = dx / dist;
              wishZ = dz / dist;
              moveFactor = 0.90;
            } else if (dist < 1.8) {
              wishX = -dx / dist;
              wishZ = -dz / dist;
              moveFactor = 0.28;
            } else {
              // 1.8 <= dist <= 3.9：稳立对峙（STAND FIRM）
              wishX = 0;
              wishZ = 0;
              moveFactor = 0;
            }
          }
        }
      }

      const targetVx = wishX * baseMoveSpeed * moveFactor;
      const targetVz = wishZ * baseMoveSpeed * moveFactor;
      const velBlend = 1 - Math.exp(-(dashTimer > 0 ? 28 : 13) * dt);
      heroVel.x += (targetVx - heroVel.x) * velBlend;
      heroVel.z += (targetVz - heroVel.z) * velBlend;

      heroPos.x += heroVel.x * dt;
      heroPos.z += heroVel.z * dt;

      // 限制在辽阔开放世界山海边界内 (WORLD_RADIUS = 148)
      const hRad = Math.hypot(heroPos.x, heroPos.z);
      if (hRad > WORLD_RADIUS) {
        const clampS = WORLD_RADIUS / hRad;
        heroPos.x *= clampS;
        heroPos.z *= clampS;
      }
      heroPos.y = terrainHeight(heroPos.x, heroPos.z) + getAscensionStepHeight(heroPos.x, heroPos.z);

      const moveSpeedNow = Math.hypot(heroVel.x, heroVel.z);
      if (isManualMoveNow) {
        // 手动走位 / 瞬步 / 集结：保留干脆流畅的朝向跟随
        if (moveSpeedNow > 0.35 && slashTimer <= 0 && slashSwing < 0.35) {
          const desiredFacing = Math.atan2(heroVel.z, heroVel.x);
          let diff = desiredFacing - heroFacing;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          heroFacing += diff * (1 - Math.exp(-13 * dt));
        }
      } else if (hasCombatFaceTarget && (autoRoam || slashTimer > 0)) {
        // 战斗站定 / 退步微调 / 挥剑期间：稳锁定朝向目标妖物，绝不被残余速度拽偏
        const desiredFacing = Math.atan2(combatFaceZ - heroPos.z, combatFaceX - heroPos.x);
        let diff = desiredFacing - heroFacing;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        heroFacing += diff * (1 - Math.exp(-14 * dt));
      } else if (moveSpeedNow > 0.35 && slashTimer <= 0 && slashSwing < 0.35) {
        const desiredFacing = Math.atan2(heroVel.z, heroVel.x);
        let diff = desiredFacing - heroFacing;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        heroFacing += diff * (1 - Math.exp(-13 * dt));
      }
      heroYaw = Math.atan2(Math.cos(heroFacing), Math.sin(heroFacing));

      // 10.3 完整剑修动作状态机（idle / walk / dash / slash1-3 / cast / yujian_ride）+ 足步尘墨与御剑流风
      if (autoSlashCd > 0) autoSlashCd = Math.max(0, autoSlashCd - dt);
      if (slashSwing > 0) slashSwing = Math.max(0, slashSwing - 3.2 * dt);
      if (slashTimer > 0) slashTimer = Math.max(0, slashTimer - dt);
      if (castTimer > 0) castTimer = Math.max(0, castTimer - dt);

      const isYujian = isHeroYujian();
      if (castTimer > 0) {
        heroActionMode = 'cast';
      } else if (slashTimer > 0) {
        heroActionMode = activeComboForm === 2 ? 'slash3' : (activeComboForm === 1 ? 'slash2' : 'slash1');
      } else if (dashTimer > 0) {
        heroActionMode = 'dash';
      } else if (moveSpeedNow > 0.35) {
        heroActionMode = isYujian ? 'yujian_ride' : 'walk';
      } else {
        heroActionMode = 'idle';
      }

      const slashProgress = slashTimer > 0 ? Math.max(0, Math.min(1, 1 - slashTimer / slashDuration)) : 0;
      const castProgress = castTimer > 0 ? Math.max(0, Math.min(1, 1 - castTimer / castDuration)) : 0;
      const dashProgress = dashTimer > 0 ? Math.max(0, Math.min(1, 1 - dashTimer / dashDuration)) : 0;
      const swingSin = Math.sin(slashSwing * Math.PI);

      // 步履墨尘（走路）与御剑清风尾尘（脚踏飞剑）
      if (heroActionMode === 'walk') {
        footstepAcc += dt;
        if (footstepAcc >= 0.24) {
          footstepAcc = 0;
          footstepSide = -footstepSide;
          const backX = -Math.cos(heroFacing);
          const backZ = -Math.sin(heroFacing);
          const sideX = -backZ * footstepSide * 0.24;
          const sideZ = backX * footstepSide * 0.24;
          spawnParticles(
            heroPos.x + backX * 0.28 + sideX,
            heroPos.y + 0.14,
            heroPos.z + backZ * 0.28 + sideZ,
            2,
            '#8d8678',
            '#556660',
            0.34,
            false
          );
        }
      } else if (heroActionMode === 'yujian_ride') {
        footstepAcc += dt;
        if (footstepAcc >= 0.085) {
          footstepAcc = 0;
          const backX = -Math.cos(heroFacing);
          const backZ = -Math.sin(heroFacing);
          spawnParticles(
            heroPos.x + backX * 0.85,
            heroPos.y + 0.38,
            heroPos.z + backZ * 0.85,
            2,
            cfgPalette.vfx || '#3e8c7a',
            '#d8e6de',
            0.44,
            false
          );
        }
      } else {
        footstepAcc = 0;
      }

      if (!mode2D && heroRoot) {
        const ink = getInkStage();
        const hasArticulatedAnim = Boolean(ink && typeof ink.animate3DSwordsman === 'function');
        const rootHover = hasArticulatedAnim
          ? 0
          : (heroActionMode === 'cast'
              ? 0.42 + Math.sin(castProgress * Math.PI) * 0.32
              : heroActionMode === 'yujian_ride'
              ? 0.48 + Math.sin(clockTime * 3.6) * 0.10
              : isYujian
              ? 0.26 + Math.sin(clockTime * 2.8) * 0.08
              : Math.abs(Math.sin(clockTime * 9.8)) * Math.min(1.0, moveSpeedNow / 7.5) * 0.12);

        heroRoot.position.set(heroPos.x, heroPos.y + rootHover, heroPos.z);
        heroRoot.rotation.y = heroYaw;

        if (heroCastCircleMesh && heroCastCircleMat) {
          if (castTimer > 0) {
            heroCastCircleMesh.visible = true;
            const cEnv = Math.sin(castProgress * Math.PI);
            const cScale = 0.65 + cEnv * 0.72;
            heroCastCircleMesh.scale.setScalar(cScale);
            heroCastCircleMesh.rotation.z = clockTime * 1.85;
            heroCastCircleMesh.position.y = 0.09 - rootHover;
            heroCastCircleMat.uniforms.uTime.value = clockTime;
            heroCastCircleMat.uniforms.uPulse.value = 0.5 + cEnv * 0.9;
          } else {
            heroCastCircleMesh.visible = false;
          }
        }
        if (heroShadowRing) {
          heroShadowRing.position.y = 0.06 - rootHover;
        }
        if (heroImmortalAuraMesh) {
          heroImmortalAuraMesh.position.y = 0.055 - rootHover;
        }
        updateHeroRealmHalo3D(clockTime, rootHover, isYujian);

        if (heroModel) {
          if (hasArticulatedAnim) {
            heroModel.rotation.set(0, 0, 0);
            ink.animate3DSwordsman(heroModel, {
              mode: heroActionMode,
              time: clockTime,
              speed: moveSpeedNow,
              slashProgress,
              slashCombo: activeComboForm,
              castProgress,
              dashProgress,
              isYujian,
            });
          } else {
            // 安全降级姿态动画（兼容旧版 webgl-ink-stage.js）
            const leanFwd = heroActionMode === 'dash'
              ? 0.34
              : heroActionMode === 'cast'
              ? -0.14
              : Math.min(0.24, (moveSpeedNow / 14.0) * 0.22);
            heroModel.rotation.x = leanFwd + (heroActionMode === 'slash2' ? -swingSin * 0.22 : swingSin * 0.24);
            heroModel.rotation.y = heroActionMode === 'slash3'
              ? ((-0.45 + slashProgress * 0.97) * swingSin)
              : (swingSin * (heroActionMode === 'slash2' ? -0.75 : 0.75));
            heroModel.rotation.z = heroActionMode === 'walk' ? Math.sin(clockTime * 9.8) * 0.06 : 0;
            const ud = heroModel.userData;
            if (ud && ud.rideSwordAnchor && ud._bwFallbackRide) {
              ud.rideSwordAnchor.visible = isYujian;
              if (isYujian) {
                ud.rideSwordAnchor.position.y = heroActionMode === 'yujian_ride' ? 0.12 : 0.22 + Math.sin(clockTime * 3.0) * 0.06;
                ud.rideSwordAnchor.rotation.y = (heroActionMode === 'slash1' || heroActionMode === 'slash2' || heroActionMode === 'slash3')
                  ? (slashProgress * Math.PI * 2.0)
                  : 0;
              }
            }
            if (ud && ud.embryo) {
              ud.embryo.position.y = 1.85 + Math.sin(clockTime * 3.0) * 0.14;
              ud.embryo.rotation.y = clockTime * 0.9;
            }
            if (ud && ud.qiHaloRing) {
              ud.qiHaloRing.rotation.z = clockTime * 2.1;
            }
          }
          const anims = heroModel.userData && heroModel.userData.animated;
          if (anims) {
            for (let i = 0; i < anims.length; i++) anims[i](clockTime);
          }
        }
      }

      // 10.4 瞬时「飞剑掠影」墨气剑光更新（战斗协斩时掠过目标即散，无左右常驻副剑）
      if (!mode2D) {
        for (let i = fleetingStrikes3d.length - 1; i >= 0; i--) {
          const fs = fleetingStrikes3d[i];
          fs.t += fs.speed * dt;
          if (fs.t >= 1.0) {
            scene.remove(fs.mesh);
            releaseRainSword(fs.mesh);
            fleetingStrikes3d.splice(i, 1);
            continue;
          }
          const ease = 1 - Math.pow(1 - fs.t, 2);
          fs.mesh.position.lerpVectors(fs.start, fs.end, ease);
          const scPulse = 0.62 * Math.sin(fs.t * Math.PI);
          fs.mesh.scale.setScalar(Math.max(0.08, scPulse));
        }
      }

      // 10.5 地标微动画、外围秘境距离裁剪 (dist < 72) 与野外探索点刷新/自动拾取
      for (let i = 0; i < explorePois.length; i++) {
        const poi = explorePois[i];
        if (poi.isTownBuilding) continue;
        if (!poi.ready && poi.cooldown > 0) {
          poi.cooldown -= dt;
          if (poi.cooldown <= 0) {
            poi.cooldown = 0;
            poi.ready = true;
          }
        }
        if (poi.ready) {
          const dp = Math.hypot(heroPos.x - poi.x, heroPos.z - poi.z);
          if (dp <= 3.2) {
            collectExplorePoi(poi);
          }
        }
      }

      if (!mode2D) {
        // 外围 7 大秘境按距离自动裁剪（仅渲染 88 单位内的秘境，稳锁 60fps）
        for (let i = 0; i < biomeGroups3d.length; i++) {
          const bg = biomeGroups3d[i];
          bg.group.visible = Math.hypot(bg.x - heroPos.x, bg.z - heroPos.z) < bg.radius;
        }
        if (townWarpRingMesh) {
          townWarpRingMesh.rotation.z = clockTime * 1.1;
        }
        for (let i = 0; i < explorePoiMeshes3d.length; i++) {
          const ep = explorePoiMeshes3d[i];
          const dPoi = Math.hypot(ep.poi.x - heroPos.x, ep.poi.z - heroPos.z);
          const vis = dPoi < 92;
          ep.group.visible = vis;
          if (vis) {
            ep.auraRing.visible = ep.poi.ready;
            ep.floatOrb.visible = ep.poi.ready;
            if (ep.poi.ready) {
              ep.auraRing.rotation.z = clockTime * 1.4 + ep.phase;
              ep.floatOrb.position.y = ep.baseOrbY + Math.sin(clockTime * 3.0 + ep.phase) * 0.22;
              ep.floatOrb.rotation.y = clockTime * 2.2 + ep.phase;
            }
          }
        }
        for (let i = 0; i < bambooStalks.length; i++) {
          const b = bambooStalks[i];
          if (b.group && !b.group.visible) continue;
          const sway = Math.sin(clockTime * 1.55 + b.phase) * b.amp;
          b.pivot.rotation.x = b.baseLeanX + sway;
          b.pivot.rotation.z = b.baseLeanZ + sway * 0.65;
        }
        for (let i = 0; i < willowFronds.length; i++) {
          const w = willowFronds[i];
          if (w.group && !w.group.visible) continue;
          w.pivot.rotation.z = Math.sin(clockTime * 1.9 + w.phase) * 0.14;
        }
        for (let i = 0; i < pillarRings.length; i++) {
          const pr = pillarRings[i];
          if (pr.group && !pr.group.visible) continue;
          pr.mesh.rotation.y = clockTime * 1.3 + pr.phase;
          pr.mesh.rotation.x = 0.45 + Math.sin(clockTime * 1.7 + pr.phase) * 0.25;
          pr.mesh.position.y = pr.baseY + Math.sin(clockTime * 2.1 + pr.phase) * 0.16;
        }
        if (pillarCompassDisc3d && pillarCompassDisc3d.parent && pillarCompassDisc3d.parent.visible) {
          pillarCompassDisc3d.rotation.z = clockTime * 0.22;
        }
        for (let i = 0; i < shrineRibbons3d.length; i++) {
          const sr = shrineRibbons3d[i];
          if (sr.group && !sr.group.visible) continue;
          sr.mesh.rotation.z = Math.sin(clockTime * 2.4 + sr.phase) * 0.18;
          sr.mesh.rotation.x = Math.cos(clockTime * 1.9 + sr.phase) * 0.12;
        }
        for (let i = 0; i < lotusPads3d.length; i++) {
          const lp = lotusPads3d[i];
          if (lp.group && !lp.group.visible) continue;
          const targetNode = lp.node || lp.group;
          targetNode.position.y = lp.baseY + Math.sin(clockTime * 1.5 + lp.phase) * 0.035;
          targetNode.rotation.y += 0.04 * dt;
        }
        // 中景飘逸水墨云纱缓缓流淌
        for (let i = 0; i < driftingVeils3d.length; i++) {
          const dv = driftingVeils3d[i];
          dv.mesh.position.x = dv.baseX + Math.sin(clockTime * dv.speed + dv.phase) * dv.driftAmp;
          dv.mesh.position.y = dv.baseY + Math.cos(clockTime * dv.speed * 0.7 + dv.phase) * 0.28;
        }
        // 远山烟云 256x256 水彩低空雾带平流（0.6~1.4 u/s 柔和横移 + 两端淡隐，零每帧分配）
        for (let i = 0; i < watercolorMistPlanes3d.length; i++) {
          const wm = watercolorMistPlanes3d[i];
          const u = ((clockTime * Math.abs(wm.speed) / wm.span) + wm.phase) % 1.0;
          const dir = wm.speed >= 0 ? 1 : -1;
          wm.mesh.position.x = wm.baseX + (u - 0.5) * wm.span * dir;
          wm.mesh.position.y = wm.baseY + Math.sin(clockTime * 0.45 + wm.phase * 6.283) * 0.22;
          const edgeEnv = Math.sin(u * Math.PI);
          wm.mat.opacity = wm.baseOpacity * (0.28 + 0.72 * edgeEnv) * (1.0 - stealthLerp * 0.35);
        }
        // 主角水墨仙绸丝带与人剑合一剑灵光环随风/移速律动
        const ribbonSpd = Math.min(2.2, moveSpeedNow * 0.18 + (dashTimer > 0 ? 1.4 : 0));
        for (let i = 0; i < heroRibbonMats.length; i++) {
          heroRibbonMats[i].uniforms.uTime.value = clockTime;
          heroRibbonMats[i].uniforms.uSpeed.value = ribbonSpd;
        }
        if (heroAuraGroup && heroAuraGroup.userData.spiritHalo) {
          heroAuraGroup.userData.spiritHalo.rotation.z = clockTime * 0.55;
        }
        // 主角世界空间流线型弯曲御剑拖尾更新（原位更新零分配）
        updateHeroFlightRibbon3D(dt, moveSpeedNow, isYujian);
      }

      // 10.6 无双妖群 AI、视野群聚补怪（MAX_MOBS=28）与远距裁剪（distH > 58 隐藏跳过）
      if (mobFreezeTimer > 0) mobFreezeTimer = Math.max(0, mobFreezeTimer - dt);
      if (mobSlowTimer > 0) mobSlowTimer = Math.max(0, mobSlowTimer - dt);
      const frozen = mobFreezeTimer > 0;
      const slowMult = mobSlowTimer > 0 ? 0.35 : 1.0;

      respawnTimer += dt;
      if (mobs.length < MAX_MOBS && respawnTimer >= nextRespawnInterval) {
        respawnTimer = 0;
        nextRespawnInterval = 4.5 + Math.random() * 2.0; // 4.5s~6.5s 舒缓补刷，留出斩杀后水墨消散与灵珠归鞘的停顿感
        let nearCount = 0;
        for (let i = 0; i < mobs.length; i++) {
          const d = Math.hypot(mobs[i].x - heroPos.x, mobs[i].z - heroPos.z);
          if (d <= 26.0) nearCount++;
        }
        if (nearCount < 5) {
          spawnPackNearHero(Math.min(2, 5 - nearCount));
        } else {
          const outerIdx = 1 + Math.floor(Math.random() * Math.max(1, LANDMARKS.length - 1));
          spawnWorldMob(outerIdx, null, false);
        }
      }

      const kbDamp = Math.exp(-7.5 * dt);
      for (let i = 0; i < mobs.length; i++) {
        const m = mobs[i];
        const sp = m.species || 'bamboo_puppet';
        const dxH = heroPos.x - m.x;
        const dzH = heroPos.z - m.z;
        const distH = Math.hypot(dxH, dzH) || 1;

        // 远距 60fps 裁剪：距主角 > 58 单位的妖物隐藏 3D 网格、跳过高频动画，每 4 帧做轻量巡逻
        if (distH > 58.0) {
          if (!mode2D && m.mesh) m.mesh.visible = false;
          if (((frameCounter + i) & 3) === 0 && !frozen) {
            const dt4 = dt * 4.0;
            m.patrolAng += m.patrolDir * 0.25 * dt4;
            const px = m.homeX + Math.cos(m.patrolAng) * m.patrolRad;
            const pz = m.homeZ + Math.sin(m.patrolAng) * m.patrolRad;
            const pdx = px - m.x;
            const pdz = pz - m.z;
            const pd = Math.hypot(pdx, pdz) || 1;
            if (pd > 0.4) {
              const step = Math.min(pd, m.speed * 0.42 * slowMult * dt4);
              m.x += (pdx / pd) * step;
              m.z += (pdz / pd) * step;
            }
            clampMobOutsideTown(m);
            clampHighTierMobBounds(m);
            m.y = terrainHeight(m.x, m.z);
          }
          continue;
        }

        if (!mode2D && m.mesh && !m.mesh.visible) m.mesh.visible = true;
        let lookX = m.x + dxH;
        let lookZ = m.z + dzH;

        const isHighTierMob = !m.isBoss && (m.reqStage || 0) >= 1;
        let highTierCanChase = true;
        if (isHighTierMob) {
          const heroROrig = Math.hypot(heroPos.x, heroPos.z);
          const heroDistBam = Math.hypot(heroPos.x - HIGH_TIER_BAMBOO_X, heroPos.z - HIGH_TIER_BAMBOO_Z);
          const heroDistHome = Math.hypot(heroPos.x - m.homeX, heroPos.z - m.homeZ);
          if (heroROrig < HIGH_TIER_ORIGIN_MIN_R || heroDistBam < HIGH_TIER_BAMBOO_MIN_R || heroDistHome > HIGH_TIER_LEASH_R) {
            highTierCanChase = false;
          }
        }

        if (m.recoilTimer > 0) m.recoilTimer = Math.max(0, m.recoilTimer - dt);
        if (m.hitRecoil > 0) m.hitRecoil = Math.max(0, m.hitRecoil - dt / 0.14);
        if (m.atkLunge > 0) m.atkLunge = Math.max(0, m.atkLunge - dt);

        if (!frozen && m.recoilTimer <= 0 && !(m.windupTimer > 0)) {
          if (sp === 'treasure' && distH < 15.5) {
            // 聚宝金蝉：靠近时疾窜逃离并洒落金砂微粒
            const fleeAng = Math.atan2(-dzH, -dxH) + Math.sin(clockTime * 2.6 + m.phase) * 0.65;
            const fx = Math.cos(fleeAng);
            const fz = Math.sin(fleeAng);
            m.x += fx * m.speed * slowMult * dt;
            m.z += fz * m.speed * slowMult * dt;
            lookX = m.x + fx * 2.0;
            lookZ = m.z + fz * 2.0;
            if (((frameCounter + i) & 15) === 0) {
              spawnParticles(m.x, m.y + 0.55, m.z, 1, '#ffe47a', '#d9a12b', 0.45, false);
            }
          } else if (distH < (m.isBoss ? 32.0 : 12.5) && sp !== 'treasure' && (m.isBoss || (!dangerState.inTown && highTierCanChase)) && heroDeadTimer <= 0) {
            // 12.5 单位内按 8 大妖种独特生态追击（Boss 32 单位内持续压迫追击；高阶妖物严守领地牵引）
            if (distH > (m.isBoss ? 3.2 : 2.3)) {
              const baseAng = Math.atan2(dzH, dxH);
              let moveAng = baseAng;
              let spdMult = 1.0;
              if (sp === 'bamboo_puppet') {
                // 百年枯槐树妖：稳重根须步进与枝干突袭
                spdMult = Math.sin(clockTime * 3.0 + m.phase) > 0.65 ? 1.55 : 0.78;
              } else if (sp === 'flame_fox') {
                // 九尾赤狐：高速蛇形侧翼包抄
                moveAng += Math.sin(clockTime * 5.2 + m.phase) * 0.64;
                spdMult = 1.12;
              } else if (sp === 'ink_toad') {
                // 吞雾巨蟾：随跳跃节奏冲跃
                spdMult = Math.abs(Math.sin(clockTime * 4.8 + m.phase)) > 0.25 ? 1.28 : 0.35;
              } else if (sp === 'spider_demon') {
                // 蚀骨玄蛛：疾速斜掠爬行
                moveAng += Math.sin(clockTime * 6.4 + m.phase) * 0.38;
                spdMult = 1.18;
              } else if (sp === 'boar_demon') {
                // 黑风妖彘：间歇蛮牛猛冲
                spdMult = Math.sin(clockTime * 2.8 + m.phase) > 0.55 ? 1.85 : 0.82;
              } else if (sp === 'serpent_demon') {
                // 寒渊玄蛟：S 形蜿蜒滑行
                moveAng += Math.sin(clockTime * 4.4 + m.phase) * 0.46;
                spdMult = 1.06;
              } else if (sp === 'golem') {
                spdMult = 0.85;
              }
              const mxDir = Math.cos(moveAng);
              const mzDir = Math.sin(moveAng);
              m.x += mxDir * m.speed * spdMult * slowMult * dt;
              m.z += mzDir * m.speed * spdMult * slowMult * dt;
              lookX = m.x + mxDir * 2.0;
              lookZ = m.z + mzDir * 2.0;
            } else {
              const tang = Math.atan2(dzH, dxH) + Math.PI * 0.5 * m.patrolDir;
              m.x += Math.cos(tang) * m.speed * 0.52 * slowMult * dt;
              m.z += Math.sin(tang) * m.speed * 0.52 * slowMult * dt;
            }
          } else {
            // 地标周边悠闲巡逻
            m.patrolAng += m.patrolDir * 0.28 * dt;
            const px = m.homeX + Math.cos(m.patrolAng) * m.patrolRad;
            const pz = m.homeZ + Math.sin(m.patrolAng) * m.patrolRad;
            const pdx = px - m.x;
            const pdz = pz - m.z;
            const pd = Math.hypot(pdx, pdz) || 1;
            if (pd > 0.3) {
              const step = Math.min(pd, m.speed * 0.45 * slowMult * dt);
              m.x += (pdx / pd) * step;
              m.z += (pdz / pd) * step;
              lookX = px;
              lookZ = pz;
            }
          }
        }

        // 妖物出招蓄力预警节奏（普通妖物 0.42s、精英/妖王 0.62s；闪避或击退脱离近战距离可规避伤害，总攻速公平不变）
        if (m.atkCd > 0) m.atkCd = Math.max(0, m.atkCd - dt);
        const allowAttackNow = !frozen && heroDeadTimer <= 0 && sp !== 'treasure' && (m.isBoss || (!dangerState.inTown && highTierCanChase));
        const windupDur = (m.isBoss || m.elite) ? 0.62 : 0.42;
        const inkWindupMax = m.isBoss ? 0.56 : 0.38;
        if (!allowAttackNow) {
          m.windupTimer = 0;
          m.atkWindup = 0;
        } else if (m.windupTimer > 0) {
          m.windupTimer = Math.max(0, m.windupTimer - dt);
          m.atkWindup = Math.min(inkWindupMax, m.windupTimer * (inkWindupMax / Math.max(0.01, m.windupMax || windupDur)));
          if (m.windupTimer <= 0) {
            m.atkWindup = 0;
            m.atkCd = m.isBoss ? 2.24 : (m.elite ? (1.88 + Math.random() * 0.62) : (2.06 + Math.random() * 0.68));
            m.atkLunge = m.isBoss ? 0.32 : 0.24;
            const hitReach = m.isBoss ? 5.6 : 3.85;
            if (m.hp > 0 && distH < hitReach) {
              m.vx += (dxH / distH) * (m.isBoss ? 3.2 : 4.4);
              m.vz += (dzH / distH) * (m.isBoss ? 3.2 : 4.4);
              let effDangerLv = 1;
              let hitPct = 0.014 + Math.random() * 0.008;
              if (m.isBoss) {
                const bStage = Number.isFinite(m.realmStage) ? m.realmStage : cfgBossRealmStage;
                const bDiff = cfgRealmStage - bStage;
                if (bDiff <= -1) {
                  effDangerLv = 3;
                  hitPct = 0.18 + Math.random() * 0.06; // 越境挑战 Boss 重压震击
                } else if (bDiff === 0) {
                  effDangerLv = 2;
                  hitPct = 0.09 + Math.random() * 0.04; // 同境 Boss 朱砂重击
                } else if (bDiff === 1) {
                  effDangerLv = 1;
                  hitPct = 0.05 + Math.random() * 0.02;
                } else {
                  effDangerLv = 1;
                  hitPct = 0.015 + Math.random() * 0.01; // 高境威压减伤
                }
                spawn3DRing(m.x, m.y + 0.10, m.z, 5.0, INK_CINNABAR, 2.3);
                spawnParticles(m.x, m.y + 0.65, m.z, 10, INK_CINNABAR, '#1a1715', 1.25, false);
              } else {
                const mobTierDiff = Math.max(dangerState.dangerDiff, (m.reqStage || 0) - cfgRealmStage);
                effDangerLv = mobTierDiff >= 2 ? 3 : mobTierDiff === 1 ? 2 : 1;
                if (effDangerLv === 1) {
                  hitPct = 0.014 + Math.random() * 0.008; // 适宜: 1.4%~2.2% 最大生命
                } else if (effDangerLv === 2) {
                  hitPct = 0.08 + Math.random() * 0.04; // 凶险: 8%~12% 最大生命
                } else {
                  hitPct = 0.26 + Math.random() * 0.08; // 绝境: 26%~34% 最大生命
                }
                if (m.elite) hitPct *= 1.12;
              }
              lastHeroHitAt = clockTime;
              let dmgTaken = Math.max(1, Math.round(heroMaxHp * hitPct));
              let shieldAbsorbed = 0;
              if (heroShield > 0) {
                shieldAbsorbed = Math.min(heroShield, dmgTaken);
                heroShield = Math.max(0, heroShield - shieldAbsorbed);
                dmgTaken = Math.max(0, dmgTaken - shieldAbsorbed);
                spawnParticles(heroPos.x, heroPos.y + 1.15, heroPos.z, 6, '#e6c56e', '#fff0bc', 1.0, false);
                spawn3DRing(heroPos.x, heroPos.y + 0.10, heroPos.z, 2.3, '#e6c56e', 3.4);
              }
              if (dmgTaken > 0) {
                heroHp = Math.max(0, heroHp - dmgTaken);
                heroHitFlash = m.isBoss ? 0.45 : 0.35;
                spawnParticles(heroPos.x, heroPos.y + 1.05, heroPos.z, m.isBoss ? 11 : 7, '#a93629', '#1c1816', m.isBoss ? 1.15 : 0.95, false);
              } else {
                heroHitFlash = Math.max(heroHitFlash, 0.08);
              }
              shakeAmt = Math.max(shakeAmt, m.isBoss ? 0.32 : (effDangerLv >= 3 ? 0.28 : 0.14));
              if (typeof cfgOnHeroHit === 'function') {
                try {
                  cfgOnHeroHit({
                    dmg: Math.round(dmgTaken),
                    absorbed: Math.round(shieldAbsorbed),
                    hp: Math.round(heroHp),
                    maxHp: Math.round(heroMaxHp),
                    shield: Math.round(heroShield),
                    maxShield: Math.round(heroMaxShield),
                    mobName: getMobDisplayName(m),
                    dangerLv: effDangerLv,
                  });
                } catch (_) {}
              }
              if (heroHp <= 0 && heroDeadTimer <= 0) {
                triggerHeroDeath(dangerState.curLandmark, effDangerLv >= 3 ? '绝境' : effDangerLv === 2 ? '凶险' : dangerState.dangerLabel);
              }
            }
          }
        } else if (distH < (m.isBoss ? 5.0 : 3.2) && m.atkCd <= 0 && m.recoilTimer <= 0) {
          m.windupMax = windupDur;
          m.windupTimer = windupDur;
          m.atkWindup = inkWindupMax;
        }

        // 击退惯性衰减 + 青云仙镇守护结界 (r >= 24.5) + 升仙台守护结界 (d >= 9.0) + 开放世界边界限制
        m.x += m.vx * dt;
        m.z += m.vz * dt;
        m.vx *= kbDamp;
        m.vz *= kbDamp;

        if (m.isBoss) {
          const rBoss = Math.hypot(m.x, m.z);
          if (rBoss > WORLD_RADIUS - 2.5) {
            const scB = (WORLD_RADIUS - 2.5) / rBoss;
            m.x *= scB;
            m.z *= scB;
          }
        } else {
          clampMobOutsideTown(m);
          clampHighTierMobBounds(m);
        }
        m.y = terrainHeight(m.x, m.z);
        m.facing = Math.atan2(lookZ - m.z, lookX - m.x);

        let bob = 0;
        if (!frozen) {
          if (sp === 'ink_toad') bob = Math.abs(Math.sin(clockTime * 4.8 + m.phase)) * 0.54;
          else if (sp === 'treasure') bob = Math.abs(Math.sin(clockTime * 7.8 + m.phase)) * 0.34;
          else if (sp === 'flame_fox') bob = Math.abs(Math.sin(clockTime * 6.8 + m.phase)) * 0.22;
          else if (sp === 'spider_demon') bob = Math.abs(Math.sin(clockTime * 11.0 + m.phase)) * 0.08;
          else if (sp === 'boar_demon') bob = Math.abs(Math.sin(clockTime * 6.2 + m.phase)) * 0.14;
          else if (sp === 'serpent_demon') bob = 0.06 + Math.sin(clockTime * 3.4 + m.phase) * 0.06;
          else if (sp === 'frost_wraith') bob = 0.24 + Math.sin(clockTime * 3.0 + m.phase) * 0.14;
          else if (sp === 'split' || sp === 'mini') bob = 0.26 + Math.sin(clockTime * 5.6 + m.phase) * 0.16;
          else if (sp === 'golem') bob = Math.abs(Math.sin(clockTime * 2.2 + m.phase)) * 0.08;
          else bob = Math.sin(clockTime * 3.6 + m.phase) * 0.09;
        }
        m.bob = bob;

        if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - 3.6 * dt);
        if (m.shieldFlash > 0) m.shieldFlash = Math.max(0, m.shieldFlash - 4.8 * dt);

        if (!mode2D && m.mesh) {
          const ud = m.mesh.userData;
          const wMax = m.windupMax || windupDur;
          const wProg = m.windupTimer > 0 ? (1 - Math.max(0, Math.min(1, m.windupTimer / wMax))) : 0;
          const coilWave = m.windupTimer > 0 ? Math.sin(wProg * Math.PI) : 0;
          const windupLift = m.windupTimer > 0 ? coilWave * (m.isBoss ? 0.22 : 0.12) : 0;
          const baseSc = ud.baseScale || (m.isBoss ? 2.05 : (m.elite ? 1.46 : (sp === 'mini' ? 0.82 : 1.18)));
          const recoilAmt = (m.hitRecoil || 0) * (m.hitRecoil || 0);

          // 精准对齐模型局部 +Z 朝向移动/战斗目标方向（InkMob3D 模型朝 +Z）
          const faceDx = lookX - m.x;
          const faceDz = lookZ - m.z;
          const faceYaw = (faceDx * faceDx + faceDz * faceDz) > 1e-5
            ? Math.atan2(faceDx, faceDz)
            : Math.atan2(Math.cos(m.facing || 0), Math.sin(m.facing || 0));

          m.mesh.position.set(m.x, m.y + bob + windupLift, m.z);
          m.mesh.rotation.set(0, faceYaw, 0);

          if (ud.volume) {
            // 立体墨兽：保持脚底湿墨接触影紧贴地面不漂浮，关节动作完全由 InkMob3D.animate 精准驱动
            if (!frozen) {
              const breath = Math.sin(clockTime * 3.1 + m.phase) * 0.024;
              const sy = baseSc * (1.0 + breath - recoilAmt * 0.09 - coilWave * 0.06);
              const sxz = baseSc * (1.0 - breath * 0.45 + recoilAmt * 0.12 + coilWave * 0.05);
              m.mesh.scale.set(sxz, sy, sxz);
            } else {
              m.mesh.scale.set(baseSc * (1.0 + recoilAmt * 0.12), baseSc * (1.0 - recoilAmt * 0.09), baseSc * (1.0 + recoilAmt * 0.12));
            }
            const groundOffsetY = -(bob + windupLift) / Math.max(0.45, baseSc);
            if (ud.contactShadow) {
              ud.contactShadow.position.y = groundOffsetY + 0.032;
              const shBase = m.isBoss ? 1.32 * ud.volume.ratio : (m.elite ? 1.14 : 1.04);
              ud.contactShadow.scale.setScalar(shBase * Math.max(0.72, 1.0 - (bob + windupLift) * 0.24));
            }
            if (ud.demonAura) {
              ud.demonAura.position.y = groundOffsetY + 0.048;
            }
            root.InkMob3D.animate(ud.volume, m, clockTime, frozen);
            if (m.isBoss) {
              const uniforms=ud.volume.material.uniforms;
              uniforms.uPlayer.value.set(heroPos.x,heroPos.y+1.05,heroPos.z);
              uniforms.uOcclusion.value=1;
            }
          } else {
            if (!frozen) {
              const breath = Math.sin(clockTime * 3.1 + m.phase) * 0.042;
              const sy = baseSc * (1.0 + breath - recoilAmt * 0.11 - coilWave * 0.085);
              const sxz = baseSc * (1.0 - breath * 0.52 + recoilAmt * 0.15 + coilWave * 0.065);
              m.mesh.scale.set(sxz, sy, sxz);
              const glideSway = Math.sin(clockTime * 2.7 + m.phase) * 0.068;
              m.mesh.rotation.z += glideSway;
              m.mesh.rotation.x += 0.045 + Math.cos(clockTime * 2.3 + m.phase) * 0.025;
            } else {
              m.mesh.scale.set(baseSc * (1.0 + recoilAmt * 0.15), baseSc * (1.0 - recoilAmt * 0.11), baseSc * (1.0 + recoilAmt * 0.15));
            }
            if (m.recoilTimer > 0) {
              m.mesh.rotation.x -= (m.recoilTimer / 0.24) * 0.24;
            } else if (m.windupTimer > 0) {
              const coilPitch = wProg < 0.72
                ? -(wProg / 0.72) * 0.24
                : -0.24 + ((wProg - 0.72) / 0.28) * 0.38;
              m.mesh.rotation.x += coilPitch;
            } else if (m.atkLunge > 0) {
              m.mesh.rotation.x += (m.atkLunge / (m.isBoss ? 0.32 : 0.24)) * 0.28;
            }
          }
          if (ud.inkBillboard && camera && _qInv) {
            _qInv.copy(m.mesh.quaternion).invert().multiply(camera.quaternion);
            ud.inkBillboard.quaternion.copy(_qInv);
            const faceSign = Math.cos(m.facing || 0) >= 0 ? 1.0 : -1.0;
            const swayTilt = frozen ? 0 : Math.sin(clockTime * 2.7 + m.phase) * 0.055;
            const coilTilt = m.windupTimer > 0
              ? (wProg < 0.72 ? -(wProg / 0.72) * 0.20 : -0.20 + ((wProg - 0.72) / 0.28) * 0.34)
              : 0;
            const actTilt = m.recoilTimer > 0
              ? -(m.recoilTimer / 0.24) * 0.22
              : (m.windupTimer > 0 ? coilTilt : (m.atkLunge > 0 ? (m.atkLunge / (m.isBoss ? 0.32 : 0.24)) * 0.24 : 0));
            ud.inkBillboard.rotateZ(swayTilt + actTilt * faceSign);
            if (ud.inkBillboardMat && ud.inkBillboardMat.uniforms && ud.inkBillboardMat.uniforms.uFlipX) {
              ud.inkBillboardMat.uniforms.uFlipX.value = faceSign;
              if (root.InkBestiary) {
                const pose = root.InkBestiary.sample(m, normalizeCanonicalSpecies(sp, Boolean(m.isBoss)), clockTime, frozen);
                ud.inkBillboardMat.uniforms.uMap.value = root.InkBestiary.texture(pose);
              }
            }
            if (ud.inkBackAura) {
              ud.inkBackAura.quaternion.copy(_qInv);
              ud.inkBackAura.position.x = Math.sin(clockTime * 1.55 + m.phase) * 0.12;
              ud.inkBackAura.position.y = 1.12 + Math.cos(clockTime * 1.85 + m.phase) * 0.07;
            }
          }
          if (ud.inkWisps && !frozen) {
            for (let wi = 0; wi < ud.inkWisps.length; wi++) {
              const iw = ud.inkWisps[wi];
              const ph = clockTime * 3.2 + m.phase + iw.phase;
              iw.pivot.position.y = iw.baseY + Math.sin(ph * 0.85) * 0.09;
              iw.pivot.rotation.y = iw.baseRotY + Math.sin(ph) * 0.24;
              iw.pivot.rotation.x = iw.baseRotX + Math.cos(ph * 0.78) * 0.14;
              iw.pivot.rotation.z = iw.baseRotZ + Math.sin(ph * 1.15) * 0.12;
            }
          }
          if (ud.hitFlashMesh) {
            ud.hitFlashMesh.visible = !ud.volume && m.hitFlash > 0.12;
            if (ud.hitFlashMesh.visible) {
              ud.hitFlashMesh.scale.setScalar(0.88 + m.hitFlash * 0.52);
            }
          }
          if (ud.telegraphRing) {
            // 由 4 槽预分配水墨朱砂预警环对象池统一渲染（零重复叠环）
            ud.telegraphRing.visible = false;
          }
          if (ud.foxTails && !frozen) {
            for (let ti = 0; ti < ud.foxTails.length; ti++) {
              const ft = ud.foxTails[ti];
              ft.pivot.rotation.y = ft.baseRotY + Math.sin(clockTime * 7.6 + m.phase + ti * 0.55) * 0.28;
              ft.pivot.rotation.x = ft.baseRotX + Math.cos(clockTime * 5.2 + m.phase + ti * 0.42) * 0.10;
            }
          }
          if (ud.spiderLegs && !frozen) {
            for (let li = 0; li < ud.spiderLegs.length; li++) {
              const sl = ud.spiderLegs[li];
              sl.pivot.rotation.y = sl.baseRotY + Math.sin(clockTime * 11.2 + m.phase + sl.phase) * 0.26;
              sl.pivot.rotation.z = sl.baseRotZ + Math.cos(clockTime * 11.2 + m.phase + sl.phase) * 0.14;
            }
          }
          if (ud.serpentSegs && !frozen) {
            for (let si = 0; si < ud.serpentSegs.length; si++) {
              const seg = ud.serpentSegs[si];
              const w = clockTime * 5.4 + m.phase - si * 1.15;
              seg.position.x = Math.sin(w) * (0.10 + si * 0.11);
              seg.rotation.y = Math.cos(w) * (0.20 + si * 0.06);
            }
          }
          if (ud.demonWings && !frozen) {
            const flap = Math.sin(clockTime * 8.4 + m.phase);
            const sweep = Math.cos(clockTime * 8.4 + m.phase);
            for (let wi = 0; wi < ud.demonWings.length; wi++) {
              const dw = ud.demonWings[wi];
              dw.pivot.rotation.z = dw.side * (0.16 + flap * 0.46);
              dw.pivot.rotation.y = -dw.side * (0.12 + sweep * 0.18);
            }
          }
          if (ud.golemFists && !frozen) {
            for (let fi = 0; fi < ud.golemFists.length; fi++) {
              const hf = ud.golemFists[fi];
              hf.mesh.position.y = hf.baseY + Math.sin(clockTime * 3.2 + m.phase + fi * 2.2) * 0.14;
              hf.mesh.position.z = hf.baseZ + Math.cos(clockTime * 2.6 + m.phase + fi * 1.8) * 0.10;
            }
          }
          if (ud.twinBlades && !frozen) {
            for (let bi = 0; bi < ud.twinBlades.length; bi++) {
              const tb = ud.twinBlades[bi];
              tb.mesh.position.y = tb.baseY + Math.sin(clockTime * 4.4 + m.phase + bi * 2.4) * 0.12;
              tb.mesh.rotation.z = -tb.side * (0.36 + Math.sin(clockTime * 3.6 + m.phase + bi) * 0.16);
            }
          }
          if (ud.bossHalo && !frozen) {
            ud.bossHalo.rotation.z = clockTime * 0.72 + m.phase;
          }
          if (ud.bossSeal && !frozen) {
            const bPulse = 1.0 + Math.sin(clockTime * 2.8 + m.phase) * 0.08;
            ud.bossSeal.scale.set(bPulse, 1, bPulse);
          }
          if (ud.tailPivot && !frozen) ud.tailPivot.rotation.y = Math.sin(clockTime * 8.2 + m.phase) * 0.52;
          if (ud.hoverFists && !frozen) {
            for (let fi = 0; fi < ud.hoverFists.length; fi++) {
              const hf = ud.hoverFists[fi];
              hf.mesh.position.y = hf.baseY + Math.sin(clockTime * 3.2 + m.phase + fi * 2.2) * 0.11;
              hf.mesh.position.z = hf.baseZ + Math.cos(clockTime * 2.6 + m.phase + fi * 1.8) * 0.07;
            }
          }
          if (ud.runeCore) {
            ud.runeCore.rotation.y = clockTime * 2.4 + m.phase;
          }
          if (ud.phantomBlade && !frozen) {
            ud.phantomBlade.position.y = 0.92 + Math.sin(clockTime * 4.2 + m.phase) * 0.10;
            ud.phantomBlade.rotation.z = -0.35 + Math.sin(clockTime * 3.4 + m.phase) * 0.18;
          }
          if (ud.coinRing) {
            ud.coinRing.rotation.y = clockTime * 3.6 + m.phase;
          }
          if (ud.shieldGroup && ud.shieldGroup.visible) {
            if (ud.shieldLayer1) ud.shieldLayer1.rotation.y = clockTime * 1.9 + m.phase;
            if (ud.shieldLayer2 && ud.shieldLayer2.visible) ud.shieldLayer2.rotation.z = -clockTime * 2.5 + m.phase;
            ud.shieldGroup.scale.setScalar(1.0 + m.shieldFlash * 0.18);
          }
          if (ud.talismanOrbit) {
            ud.talismanOrbit.rotation.y = clockTime * 3.4 + m.phase;
          }
          if (ud.inkMats) {
            for (let j = 0; j < ud.inkMats.length; j++) {
              if (ud.inkMats[j].uniforms && ud.inkMats[j].uniforms.uHitFlash) {
                ud.inkMats[j].uniforms.uHitFlash.value = m.hitFlash;
              }
            }
          }
          // 60fps 零分配水墨血条朝向相机更新（仅 36 单位内可见，零纹理/零分配）
          if (ud.hpBarGroup && ud.hpFillMesh) {
            if (distH < 36.0 && camera && _qInv) {
              ud.hpBarGroup.visible = true;
              _qInv.copy(m.mesh.quaternion).invert().multiply(camera.quaternion);
              ud.hpBarGroup.quaternion.copy(_qInv);
              const ratio = m.maxHp > 0 ? Math.max(0.001, Math.min(1, m.hp / m.maxHp)) : 1;
              ud.hpFillMesh.scale.x = ratio;
              ud.hpFillMesh.position.x = -(1 - ratio) * 0.67;
            } else {
              ud.hpBarGroup.visible = false;
            }
          }
        }
      }

      // 10.6A 脚下锁敌焦点判定 + 3D 锁敌印环 & 妖物蓄力预警环对象池更新（3D 与 2D 共享焦点）
      focusedCombatMob = resolveFocusedCombatMob();
      if (!mode2D) {
        updateCombatFeelVfx3D();
      }

      // 10.6B 同屏共战道友游走、对敌挥斩与动画更新（3D 与 2D 共享）
      updateCoopPeers(dt);

      // 10.6C 小队阵法脚下淡墨虚影质心实时跟随更新（3D 与 2D 共享，60fps 零每帧分配）
      updateSquadFormationAura(dt);

      // 10.6D 物理地面掉落抛物弹跳、冲天稀有光柱与首领漆金宝箱更新（3D 与 2D 共享）
      _sharedLootTimeUniform.value = clockTime;
      _sharedDemonTimeUniform.value = clockTime;
      updateGroundDrops(dt);
      updateBossChests(dt);

      // 2D 水墨回退引擎渲染分支
      if (mode2D) {
        update2DEffects(dt);
        render2D();
        return;
      }

      // 10.7 随行飘落水墨落瓣 (3D)
      const isHot = dangerLerp > 0.45;
      for (let i = 0; i < petalMotes.length; i++) {
        const pm = petalMotes[i];
        pm.mesh.position.x += (pm.vx + Math.sin(clockTime * 1.6 + pm.phase) * 0.4) * dt;
        pm.mesh.position.y += (isHot ? -pm.vy : pm.vy) * dt;
        pm.mesh.position.z += pm.vz * dt;
        pm.mesh.rotation.x += pm.spinX * dt;
        pm.mesh.rotation.y += pm.spinY * dt;
        pm.mesh.rotation.z += pm.spinZ * dt;

        // 保持在主角 28x28 视野盒内自然循环
        const dx = pm.mesh.position.x - heroPos.x;
        const dz = pm.mesh.position.z - heroPos.z;
        if (dx > 14) pm.mesh.position.x -= 28;
        else if (dx < -14) pm.mesh.position.x += 28;
        if (dz > 14) pm.mesh.position.z -= 28;
        else if (dz < -14) pm.mesh.position.z += 28;

        const minY = heroPos.y - 0.5;
        const maxY = heroPos.y + 9.5;
        if (!isHot && pm.mesh.position.y < minY) pm.mesh.position.y = maxY;
        else if (isHot && pm.mesh.position.y > maxY) pm.mesh.position.y = minY + 0.4;

        _tmpColor.copy(_petalPeaceCols[pm.colorIdx]).lerp(_petalDangerCols[pm.colorIdx], dangerLerp);
        pm.mat.color.copy(_tmpColor);
        pm.mat.opacity = (0.58 - stealthLerp * 0.28) + 0.16 * Math.sin(clockTime * 2.2 + pm.phase);
      }

      // 10.7B 远空墨鸿 (4 只高空水墨飞鸟剪影随风滑翔)
      if (distantBirds3d.length) {
        const camScale = camDist / 57.5;
        const bOpacity = Math.max(0.18, 0.72 * (1 - stealthLerp * 0.55) * (1 - worldStormFactor * 0.45));
        distantBirds3d[0].mat.opacity = bOpacity;
        for (let i = 0; i < distantBirds3d.length; i++) {
          const b = distantBirds3d[i];
          b.ox += b.speed * dt;
          if (b.ox > 22.0) b.ox -= 44.0;
          const flap = Math.sin(clockTime * b.flapSpd + b.phase) * 0.48;
          b.wingL.rotation.z = flap;
          b.wingR.rotation.z = -flap;
          b.group.position.set(
            heroPos.x + b.ox * camScale,
            heroPos.y + (b.yOff + Math.sin(clockTime * 0.9 + b.phase) * 0.28) * camScale,
            heroPos.z - (b.zOff + Math.cos(clockTime * 0.5 + b.phase) * 0.35) * camScale
          );
        }
      }

      // 10.8 战斗特效更新（3D 剑气弧 / 扩散墨环 / 天降万剑 / 粒子 / 灵珠）
      for (let i = slashFX.length - 1; i >= 0; i--) {
        const s = slashFX[i];
        s.t += s.speed * dt;
        s.mat.uniforms.uProgress.value = s.t;
        if (s.t >= 1.0) {
          scene.remove(s.mesh);
          releaseSlashMesh(s.mesh);
          releaseSlashMat(s.mat);
          slashFX.splice(i, 1);
        }
      }

      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.life -= r.decaySpeed * dt;
        if (r.life <= 0) {
          scene.remove(r.mesh);
          releaseRingMesh(r.mesh);
          releaseRingMat(r.mat);
          rings.splice(i, 1);
        } else {
          r.mesh.scale.setScalar(0.25 + (1.0 - r.life) * r.maxScale);
          if (r.mat.uniforms && r.mat.uniforms.uOpacity) {
            r.mat.uniforms.uOpacity.value = Math.max(0, r.life * 0.72);
          } else {
            r.mat.opacity = Math.max(0, r.life * 0.72);
          }
        }
      }

      for (let i = rainSwords.length - 1; i >= 0; i--) {
        const rs = rainSwords[i];
        rs.progress += 4.2 * dt;
        if (rs.progress < 0) continue;
        rs.mesh.visible = true;
        const p = Math.min(1.0, rs.progress);
        rs.mesh.position.lerpVectors(rs.start, rs.target, p * p);
        if (p >= 1.0 && !rs.hit) {
          rs.hit = true;
          spawn3DRing(rs.target.x, rs.target.y, rs.target.z, 2.2, rs.color, 2.8);
        }
        if (rs.progress >= 1.45) {
          scene.remove(rs.mesh);
          releaseRainSword(rs.mesh);
          rainSwords.splice(i, 1);
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.vy += p.g * dt;
        p.mesh.rotation.x += p.spin * dt;
        p.mesh.rotation.y += p.spin * dt;
        p.life -= 1.55 * dt;
        if (p.life <= 0) {
          scene.remove(p.mesh);
          releaseParticleMesh(p.mesh);
          particles.splice(i, 1);
        } else {
          p.mesh.scale.setScalar(p.baseScale * Math.min(1.0, p.life));
        }
      }

      // 3D 灵珠平滑吸附至移动中的主角身周
      _v3.set(heroPos.x, heroPos.y + 1.25, heroPos.z);
      const orbLerp = 1 - Math.exp(-10.5 * dt);
      const orbDamp = Math.exp(-5.0 * dt);
      for (let i = orbs.length - 1; i >= 0; i--) {
        const o = orbs[i];
        if (o.delay > 0) {
          o.delay -= dt;
          o.mesh.position.x += o.vx * dt;
          o.mesh.position.y += o.vy * dt;
          o.mesh.position.z += o.vz * dt;
          o.vx *= orbDamp;
          o.vy *= orbDamp;
          o.vz *= orbDamp;
        } else {
          o.mesh.position.lerp(_v3, orbLerp);
          if (o.mesh.position.distanceToSquared(_v3) < 0.25) {
            scene.remove(o.mesh);
            orbs.splice(i, 1);
          }
        }
      }

      // 10.8B 渡劫天雷闪电衰减清理 (3D)
      for (let i = stormBolts3d.length - 1; i >= 0; i--) {
        const sb = stormBolts3d[i];
        sb.life -= 3.8 * dt;
        if (sb.life <= 0) {
          scene.remove(sb.group);
          stormBolts3d.splice(i, 1);
        } else {
          sb.group.scale.set(0.5 + sb.life * 0.6, 1, 0.5 + sb.life * 0.6);
        }
      }

      // 10.8C 6大剑道流派 3D 战斗特效更新（雷链/阵印/星光定身柱/剑壁/陨星重剑/回春灵息）
      updateSchoolVfx3D(dt);

      // 10.9 经典暗黑/传奇高俯视等距跟随相机（~52°俯角，长焦无畸变，全屏开阔战区）
      if (skyDome) {
        skyDome.position.set(heroPos.x, heroPos.y, heroPos.z);
      }
      const camLerp = 1 - Math.exp(-7.8 * dt);
      const viewDist = cfgBossMode ? Math.max(camDist,72) : camDist;
      const shakeX = shakeAmt > 0.005 ? (Math.random() - 0.5) * shakeAmt * 0.9 : 0;
      const shakeY = shakeAmt > 0.005 ? (Math.random() - 0.5) * shakeAmt * 0.6 : 0;

      _v4.set(
        heroPos.x + heroVel.x * 0.10 + shakeX,
        heroPos.y + viewDist * 0.78 + shakeY,
        heroPos.z + viewDist * 0.62 + heroVel.z * 0.10
      );
      camPos.lerp(_v4, camLerp);
      camera.position.copy(camPos);

      _v4.set(heroPos.x + heroVel.x * 0.08, heroPos.y + 0.55, heroPos.z + heroVel.z * 0.08);
      camLook.lerp(_v4, 1 - Math.exp(-10.5 * dt));
      camera.lookAt(camLook);

      // 主角 3D 头顶水墨气血/护盾条精确面向相机 + 金玉护盾结界 + 集合剑幡动画
      if (heroHpBarGroup && heroHpFillMesh && heroHpFillMat && heroRoot && _qInv) {
        heroHpBarGroup.visible = heroDeadTimer <= 0;
        if (heroHpBarGroup.visible) {
          _qInv.copy(heroRoot.quaternion).invert().multiply(camera.quaternion);
          heroHpBarGroup.quaternion.copy(_qInv);
          const hRatio = heroMaxHp > 0 ? Math.max(0.001, Math.min(1, heroHp / heroMaxHp)) : 1;
          heroHpFillMesh.scale.x = hRatio;
          heroHpFillMesh.position.x = -(1 - hRatio) * 0.79;
          heroHpFillMat.color.set(hRatio < 0.35 ? INK_CINNABAR : '#3a4f49');
          if (heroShieldFillMesh) {
            const shRatio = heroMaxShield > 0 ? Math.max(0, Math.min(1, heroShield / heroMaxShield)) : 0;
            heroShieldFillMesh.visible = shRatio > 0.01;
            if (heroShieldFillMesh.visible) {
              heroShieldFillMesh.scale.x = shRatio;
              heroShieldFillMesh.position.x = -(1 - shRatio) * 0.79;
            }
          }
        }
      }
      if (heroShieldMesh) {
        const showHeroShield = (heroShield > 0.5 || heroShieldVfxTimer > 0.01) && heroDeadTimer <= 0;
        heroShieldMesh.visible = showHeroShield;
        if (showHeroShield) {
          heroShieldMesh.rotation.y = clockTime * 1.45;
          const vfxBoost = heroShieldVfxTimer > 0.01 ? Math.min(1, heroShieldVfxTimer / 0.5) : 0;
          heroShieldMesh.scale.setScalar((0.98 + vfxBoost * 0.14) + Math.sin(clockTime * 5.0) * 0.04);
          if (heroShieldMat) {
            const shR = heroMaxShield > 0 ? Math.min(1, heroShield / heroMaxShield) : 0;
            const opBase = Math.max(shR, vfxBoost * 0.95);
            heroShieldMat.color.set(heroShieldVfxTimer > 0.01 ? heroShieldVfxColor : '#dfc066');
            heroShieldMat.opacity = 0.16 + 0.18 * opBase + Math.sin(clockTime * 5.6) * 0.03;
          }
        }
      }
      if (rallyBeacon3d) {
        rallyBeacon3d.visible = Boolean(rallyState.active);
        if (rallyBeacon3d.visible) {
          rallyBeacon3d.position.set(rallyState.x, terrainHeight(rallyState.x, rallyState.z), rallyState.z);
          if (rallyPennantPivot) {
            rallyPennantPivot.rotation.y = Math.sin(clockTime * 5.2) * 0.28;
            rallyPennantPivot.rotation.z = Math.cos(clockTime * 4.1) * 0.06;
          }
          if (rallyBeaconRing) {
            const rp = 0.90 + Math.sin(clockTime * 4.6) * 0.16;
            rallyBeaconRing.scale.setScalar(rp);
            rallyBeaconRing.rotation.z = clockTime * 0.85;
          }
          if (rallyBeaconBeamMat) {
            rallyBeaconBeamMat.opacity = 0.15 + Math.sin(clockTime * 3.2) * 0.04;
          }
        }
      }
      if (heroModel && heroDeadTimer > 0) {
        heroModel.rotation.x = 1.15;
      }

      renderer.render(scene, camera);
    }

    return {
      WORLD_RADIUS,
      LANDMARKS,
      terrainHeight,
      init,
      resize,
      isReady: () => ready,
      is2DFallback: () => mode2D,
      syncConfig,
      syncHordeConfig: syncConfig,
      setMoveInput,
      moveToScreenPoint,
      aimAngleFromScreen,
      dash,
      setAutoRoam,
      zoomBy,
      slash,
      castFlyingSwordAt,
      pickMobAtScreen,
      isHoveringMobAtScreen,
      selectTargetMobAtScreen,
      cycleNearestTarget,
      clearLockedTarget,
      getLockedTargetInfo,
      moveTowardsLockedTarget,
      castElementalSpellAtLocked,
      cleaveAtScreenPoint,
      cleaveHorde,
      clearHordeWithWanJian,
      cleaveDirection,
      autoSlashNearest,
      interactAtScreenPoint,
      pickLootOrChestAtScreen,
      setHideJunkDrops,
      spawnGroundDrop,
      spawnBossChest,
      openNearestBossChest,
      teleportToLandmark,
      teleportToAscensionTerrace,
      flyToRegionRally,
      cancelRally,
      instantArriveRally,
      setWorldStorm,
      spawnSpiritBurst,
      triggerEmbryoAssist,
      triggerDragonPierce,
      tickSwordWheel,
      triggerPartyCoop,
      castUlt,
      castSpiritSkill,
      getNearestLandmark,
      getMinimapData,
      getWorldState,
      getHeroState,
      syncPeers,
      setStealthMode,
    };
  })();

  root.WebGLBigWorld = WebGLBigWorld;
})(window);
