/* ==========================================================================
   SwordIdle · 水墨 SVG 法器图谱库 (ink-icons.js)
   宋韵生宣手绘水墨 SVG 图标库：
   - 8 类仙侠法器工笔写意水墨 SVG（武器/道袍/剑冠/玉佩/护腕/玉戒/腰带/剑履）
   - 书法轻重变宽笔锋 + 淡墨宣染层 + 宣白留白高光 + 品阶朱砂/矿色微印
   - 零外部依赖、零像素风、支持内联 SVG 与缓存 Data URI
   ========================================================================== */
(function (root) {
  'use strict';

  const INK_DARK = '#1f1d1a';
  const INK_MID = '#3c3a36';
  const INK_WASH = '#2b3331';
  const PAPER_LIT = '#f6f1e6';
  const INK_CINNABAR = '#a8321f';

  /* --------------------------------------------------------------------------
     sw40 泼墨辅助：墨阶去饱和 / 不规则泼墨团 / 飞白散墨点 / 枯笔扫锋（全部确定性、仅构建时调用、结果随 SVG 缓存）
     -------------------------------------------------------------------------- */
  function inkMixHex(hex, k) {
    const s = String(hex || '').replace('#', '').trim();
    if (s.length !== 6) return hex;
    const r = parseInt(s.slice(0, 2), 16), g = parseInt(s.slice(2, 4), 16), b = parseInt(s.slice(4, 6), 16);
    if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) return hex;
    const kk = Math.max(0, Math.min(1, Number(k) || 0));
    const L = 0.299 * r + 0.587 * g + 0.114 * b;
    const to = [L * 1.018, L, L * 0.952];
    const out = [r, g, b].map((v, i) => Math.max(0, Math.min(255, Math.round(v + (to[i] - v) * kk))));
    return '#' + out.map((v) => v.toString(16).padStart(2, '0')).join('');
  }

  function inkSeed(str) {
    const t = String(str || '');
    let h = 2166136261;
    for (let i = 0; i < t.length; i++) {
      h ^= t.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return (h % 1000) / 97 + 0.37;
  }

  function f2(v) {
    const n = Number(v);
    return Number.isFinite(n) ? (Math.round(n * 100) / 100).toString() : '0';
  }

  /* 不规则泼墨团：极坐标多频扰动 + 中点二次贝塞尔平滑闭合 */
  function inkBlotPath(cx, cy, r, seed, squash = 1.0) {
    const sd = Number.isFinite(Number(seed)) ? Number(seed) : 1.3;
    const n = 14;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n;
      const rr = r * (1.0 + 0.15 * Math.sin(a * 3.0 + sd) + 0.08 * Math.sin(a * 5.0 - sd * 1.7) + 0.05 * Math.cos(a * 8.0 + sd * 2.3));
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * squash]);
    }
    const mid = (p, q) => [(p[0] + q[0]) * 0.5, (p[1] + q[1]) * 0.5];
    const m0 = mid(pts[n - 1], pts[0]);
    let d = `M${f2(m0[0])} ${f2(m0[1])}`;
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const m = mid(p, pts[(i + 1) % n]);
      d += `Q${f2(p[0])} ${f2(p[1])} ${f2(m[0])} ${f2(m[1])}`;
    }
    return d + 'Z';
  }

  /* 泼墨团背景：淡墨团身 + 湿墨晕边（墨晕边）+ 边缘飞溅墨点 */
  function inkBlotBackdrop(cx, cy, r, seed, color, opacity, opts = {}) {
    const col = color || INK_WASH;
    const op = Math.max(0, Math.min(1, Number(opacity) || 0.1));
    const squash = opts.squash || 1.0;
    const d = inkBlotPath(cx, cy, r, seed, squash);
    const parts = [
      `<path d="${d}" fill="${col}" fill-opacity="${f2(op)}"/>`,
      `<path d="${d}" stroke="${col}" stroke-width="${f2(Math.max(0.5, r * 0.045))}" stroke-opacity="${f2(Math.min(0.5, op * 1.25))}" stroke-linejoin="round"/>`,
    ];
    const specks = opts.specks === undefined ? 4 : opts.specks;
    for (let k = 0; k < specks; k++) {
      const a = seed * 1.9 + k * 2.399;
      const dist = r * (1.12 + 0.16 * Math.sin(seed + k * 1.7));
      const sr = Math.max(0.35, r * (0.035 + 0.025 * Math.abs(Math.sin(seed * 0.7 + k))));
      parts.push(`<circle cx="${f2(cx + Math.cos(a) * dist)}" cy="${f2(cy + Math.sin(a) * dist * squash)}" r="${f2(sr)}" fill="${col}" fill-opacity="${f2(Math.min(0.6, op * 2.4))}"/>`);
    }
    return parts.join('');
  }

  /* 枯笔扫锋：两端尖细、中段饱满的填充笔触 + 两缕断续飞白丝 */
  function drySwipe(x0, y0, x1, y1, w, color, opacity) {
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.max(0.001, Math.hypot(dx, dy));
    const nx = -dy / len, ny = dx / len;
    const P = (t, off) => [x0 + dx * t + nx * off, y0 + dy * t + ny * off];
    const a = P(0, 0), b1 = P(0.30, w * 0.62), c1 = P(0.72, w * 0.42), e = P(1, w * 0.04);
    const c2 = P(0.70, -w * 0.38), b2 = P(0.26, -w * 0.46);
    const col = color || INK_DARK;
    const op = Math.max(0, Math.min(1, Number(opacity) || 0.3));
    const s1a = P(0.18, w * 0.18), s1b = P(0.94, w * 0.10);
    const s2a = P(0.30, -w * 0.20), s2b = P(0.86, -w * 0.12);
    return [
      `<path d="M${f2(a[0])} ${f2(a[1])}C${f2(b1[0])} ${f2(b1[1])} ${f2(c1[0])} ${f2(c1[1])} ${f2(e[0])} ${f2(e[1])}C${f2(c2[0])} ${f2(c2[1])} ${f2(b2[0])} ${f2(b2[1])} ${f2(a[0])} ${f2(a[1])}Z" fill="${col}" fill-opacity="${f2(op)}"/>`,
      `<path d="M${f2(s1a[0])} ${f2(s1a[1])}L${f2(s1b[0])} ${f2(s1b[1])}M${f2(s2a[0])} ${f2(s2a[1])}L${f2(s2b[0])} ${f2(s2b[1])}" stroke="${PAPER_LIT}" stroke-width="${f2(Math.max(0.3, w * 0.12))}" stroke-linecap="round" stroke-dasharray="${f2(len * 0.16)} ${f2(len * 0.07)} ${f2(len * 0.05)} ${f2(len * 0.09)}" stroke-opacity="0.7"/>`,
    ].join('');
  }

  /* sw43 书法变宽弧笔：两头出锋、中段蓄墨饱满的写意曲线填充笔触（确定性、零 NaN） */
  function brushArc(x0, y0, cx, cy, x1, y1, w, color, opacity) {
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (!Number.isFinite(len) || len < 0.01) return '';
    const nx = -dy / len, ny = dx / len;
    const hw = Math.max(0.2, Number(w) || 1.2);
    const ux = cx + nx * hw * 0.68, uy = cy + ny * hw * 0.68;
    const lx = cx - nx * hw * 0.54, ly = cy - ny * hw * 0.54;
    const col = color || INK_DARK;
    const op = Math.max(0, Math.min(1, Number(opacity) || 0.85));
    return `<path d="M${f2(x0)} ${f2(y0)}Q${f2(ux)} ${f2(uy)} ${f2(x1)} ${f2(y1)}Q${f2(lx)} ${f2(ly)} ${f2(x0)} ${f2(y0)}Z" fill="${col}" fill-opacity="${f2(op)}"/>`;
  }

  /* sw43 宋画朱砂落款小印（药 / 丹 / 道）：微红印泥 + 细双框 + 宋体印字 */
  function artistSealChop(x, y, char, size = 11.5) {
    const s = Math.max(8, Number(size) || 11.5);
    const inset = 1.4;
    const tx = x + s * 0.5;
    const ty = y + s * 0.76;
    const fs = Math.max(6.2, s * 0.68);
    const ch = escapeAttr(String(char || '印').slice(0, 1));
    return [
      `<rect x="${f2(x)}" y="${f2(y)}" width="${f2(s)}" height="${f2(s)}" rx="1.4" fill="${INK_CINNABAR}" fill-opacity="0.14" stroke="${INK_CINNABAR}" stroke-width="0.95" stroke-opacity="0.86"/>`,
      `<rect x="${f2(x + inset)}" y="${f2(y + inset)}" width="${f2(s - inset * 2)}" height="${f2(s - inset * 2)}" rx="0.6" stroke="${INK_CINNABAR}" stroke-width="0.45" stroke-opacity="0.48"/>`,
      `<text x="${f2(tx)}" y="${f2(ty)}" text-anchor="middle" font-size="${f2(fs)}" font-weight="700" fill="${INK_CINNABAR}" fill-opacity="0.90" font-family="Songti SC, STSong, SimSun, serif">${ch}</text>`,
    ].join('');
  }

  const TIER_PALETTE = {
    '凡品': { accent: '#5c5852', wash: '#78736a', seal: '凡', sealOpacity: 0.58 },
    '良品': { accent: '#475866', wash: '#647888', seal: '良', sealOpacity: 0.72 },
    '珍品': { accent: '#255d4f', wash: '#3f7f6f', seal: '珍', sealOpacity: 0.84 },
    '宝品': { accent: '#2e5077', wash: '#4e749f', seal: '宝', sealOpacity: 0.88 },
    '仙品': { accent: '#8a611c', wash: '#b2873a', seal: '仙', sealOpacity: 0.92 },
    '神品': { accent: '#9e3026', wash: '#c05044', seal: '神', sealOpacity: 0.96 },
  };

  const DEFAULT_TIER = TIER_PALETTE['凡品'];

  const SLOT_ALIASES = {
    '武器': '武器',
    '剑': '武器',
    '飞剑': '武器',
    '法剑': '武器',
    'weapon': '武器',
    'sword': '武器',

    '道袍': '道袍',
    '法袍': '道袍',
    '鹤氅': '道袍',
    '衣服': '道袍',
    '甲': '道袍',
    'robe': '道袍',
    'armor': '道袍',

    '剑冠': '剑冠',
    '玉冠': '剑冠',
    '道冠': '剑冠',
    '头冠': '剑冠',
    '头盔': '剑冠',
    'crown': '剑冠',
    'helm': '剑冠',
    'helmet': '剑冠',

    '玉佩': '玉佩',
    '项链': '玉佩',
    '佩饰': '玉佩',
    '饰品': '玉佩',
    'pendant': '玉佩',
    'necklace': '玉佩',
    'jade': '玉佩',

    '护腕': '护腕',
    '手腕': '护腕',
    '臂甲': '护腕',
    'bracer': '护腕',
    'wrist': '护腕',

    '玉戒': '玉戒',
    '戒指': '玉戒',
    '灵戒': '玉戒',
    '指环': '玉戒',
    'ring': '玉戒',

    '腰带': '腰带',
    '束带': '腰带',
    '玉带': '腰带',
    'belt': '腰带',
    'sash': '腰带',

    '剑履': '剑履',
    '云履': '剑履',
    '仙履': '剑履',
    '靴子': '剑履',
    '鞋': '剑履',
    'boots': '剑履',
    'shoes': '剑履',
  };

  const SLOT_LABELS = {
    '武器': '武器',
    '道袍': '道袍',
    '剑冠': '剑冠',
    '玉佩': '玉佩',
    '护腕': '护腕',
    '玉戒': '玉戒',
    '腰带': '腰带',
    '剑履': '剑履',
  };

  function normalizeSlot(slot) {
    const raw = String(slot || '').trim();
    if (!raw) return '武器';
    const low = raw.toLowerCase();
    return SLOT_ALIASES[raw] || SLOT_ALIASES[low] || '武器';
  }

  function resolveTier(tier) {
    const raw = String(tier || '').trim();
    if (TIER_PALETTE[raw]) return TIER_PALETTE[raw];
    const low = raw.toLowerCase();
    if (low === 'common' || low === 'fan') return TIER_PALETTE['凡品'];
    if (low === 'uncommon' || low === 'liang') return TIER_PALETTE['良品'];
    if (low === 'rare' || low === 'zhen') return TIER_PALETTE['珍品'];
    if (low === 'epic' || low === 'bao') return TIER_PALETTE['宝品'];
    if (low === 'legendary' || low === 'xian') return TIER_PALETTE['仙品'];
    if (low === 'mythic' || low === 'shen') return TIER_PALETTE['神品'];
    return DEFAULT_TIER;
  }

  function escapeAttr(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  /* 角落微印：极克制的宋画品阶朱/矿印点，一眼辨识品阶且不破坏水墨留白 */
  function tierSealMark(tp, showSeal) {
    if (!showSeal) return '';
    return [
      `<rect x="37.2" y="37.2" width="7.2" height="7.2" rx="1.6" fill="${tp.accent}" fill-opacity="${(tp.sealOpacity * 0.16).toFixed(2)}" stroke="${tp.accent}" stroke-width="1.15" stroke-opacity="${tp.sealOpacity.toFixed(2)}"/>`,
      `<circle cx="40.8" cy="40.8" r="1.45" fill="${tp.accent}" fill-opacity="${tp.sealOpacity.toFixed(2)}"/>`,
    ].join('');
  }

  /* 1. 武器：古风灵剑（飞白剑气弧 + 菱脊墨刃 + 留白剑脊 + 云纹护手 + 缠丝柄 + 飘逸剑穗） */
  function drawSword(tp) {
    return [
      // 淡墨飞白剑气弧（水墨气韵）
      `<path d="M8.5 27.5C11.2 16.5 20.8 9.2 33.8 8.4C24.5 11.4 16.2 17.8 11.6 26.8C10.5 29.0 8.0 29.5 8.5 27.5Z" fill="${tp.wash}" fill-opacity="0.18"/>`,
      `<path d="M10.4 24.4C14.2 15.8 22.0 10.6 31.8 9.6" stroke="${INK_WASH}" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.34"/>`,
      // 剑身主墨影（宽根微收腰、锋锐叶刃）
      `<path d="M18.2 27.6L35.4 10.4L41.4 6.6L37.6 12.6L20.4 29.8Z" fill="${INK_DARK}"/>`,
      // 剑身向光半刃淡墨晕染
      `<path d="M18.2 27.6L35.4 10.4L41.4 6.6L19.3 28.7Z" fill="${INK_MID}" fill-opacity="0.62"/>`,
      // 剑脊宣白留白寒芒（工笔双锋脊线）
      `<path d="M20.4 27.6L38.4 9.6" stroke="${PAPER_LIT}" stroke-width="1.25" stroke-linecap="round"/>`,
      `<path d="M35.6 10.6L40.4 7.3" stroke="${PAPER_LIT}" stroke-width="0.8" stroke-linecap="round" stroke-opacity="0.85"/>`,
      // 吞口与云纹飞翼护手
      `<path d="M14.2 23.4C15.8 25.0 17.0 26.4 18.8 28.0C20.5 29.7 22.0 31.2 24.4 33.6C25.5 34.7 24.0 36.2 22.3 34.9C20.6 33.6 19.6 32.0 18.0 30.4C16.3 28.7 14.4 27.6 13.0 25.8C11.9 24.4 13.1 22.4 14.2 23.4Z" fill="${INK_DARK}"/>`,
      `<path d="M13.6 24.6C12.2 23.2 14.0 21.0 16.0 22.8M23.4 34.4C24.8 35.8 26.8 34.0 25.0 32.0" stroke="${INK_DARK}" stroke-width="1.45" stroke-linecap="round"/>`,
      // 护手核心矿色灵珠
      `<circle cx="19.1" cy="28.9" r="1.75" fill="${tp.accent}"/>`,
      `<circle cx="18.7" cy="28.4" r="0.55" fill="${PAPER_LIT}"/>`,
      // 缠丝剑柄与圆润剑首
      `<path d="M17.3 30.7L10.4 37.6" stroke="${INK_DARK}" stroke-width="3.2" stroke-linecap="round"/>`,
      `<path d="M15.8 31.0L17.0 32.2M13.8 33.0L15.0 34.2M11.8 35.0L13.0 36.2" stroke="${PAPER_LIT}" stroke-width="0.85" stroke-linecap="round" stroke-opacity="0.88"/>`,
      `<circle cx="9.4" cy="38.6" r="2.1" fill="${INK_DARK}"/>`,
      `<circle cx="9.4" cy="38.6" r="0.85" fill="${PAPER_LIT}"/>`,
      // 飘逸品阶水墨剑穗
      `<path d="M10.4 39.8C12.6 41.6 15.6 42.4 18.8 40.8C17.2 42.8 14.4 44.2 11.2 42.6C10.2 42.0 9.6 40.6 10.4 39.8Z" fill="${tp.accent}" fill-opacity="0.88"/>`,
      `<path d="M12.2 41.2C14.8 42.6 17.6 42.0 20.6 41.8" stroke="${tp.accent}" stroke-width="1.05" stroke-linecap="round" stroke-opacity="0.72"/>`,
    ].join('');
  }

  /* 2. 道袍：鹤氅仙袍（宽袖交领右衽 + 云肩 + 袍摆水墨渐染 + 玉带飘裾） */
  function drawRobe(tp) {
    return [
      // 背后淡墨云岚衬底
      `<path d="M10.5 39.2C15.2 35.2 20.5 34.6 24.0 35.8C27.5 34.6 32.8 35.2 37.5 39.2C32.5 42.2 15.5 42.2 10.5 39.2Z" fill="${tp.wash}" fill-opacity="0.16"/>`,
      // 广袖鹤氅整体轮廓（宣白素底 + 水墨描锋）
      `<path d="M18.6 9.6L11.2 14.4L5.6 25.0L11.8 29.8L15.8 23.8L12.0 39.4C17.6 41.4 30.4 41.4 36.0 39.4L32.2 23.8L36.2 29.8L42.4 25.0L36.8 14.4L29.4 9.6L24.0 15.0Z" fill="${PAPER_LIT}" fill-opacity="0.78" stroke="${INK_DARK}" stroke-width="1.75" stroke-linejoin="round"/>`,
      // 下摆与广袖水墨渐染层（远山淡墨浸润）
      `<path d="M13.6 32.4C18.2 30.8 21.8 33.4 26.2 31.8C29.8 30.6 32.6 31.8 34.4 32.6L35.9 39.1C30.2 41.0 17.8 41.0 12.1 39.1Z" fill="${INK_WASH}" fill-opacity="0.28"/>`,
      `<path d="M6.4 24.8L11.8 29.3L14.2 25.8L9.6 21.4Z" fill="${INK_WASH}" fill-opacity="0.22"/>`,
      `<path d="M41.6 24.8L36.2 29.3L33.8 25.8L38.4 21.4Z" fill="${INK_WASH}" fill-opacity="0.22"/>`,
      // 云肩装饰（轻雅青黛披肩）
      `<path d="M18.6 9.8C15.4 11.4 12.8 13.6 11.4 15.8C14.8 16.0 17.6 15.2 20.6 13.4M29.4 9.8C32.6 11.4 35.2 13.6 36.6 15.8C33.2 16.0 30.4 15.2 27.4 13.4" stroke="${tp.accent}" stroke-width="1.25" stroke-linecap="round" stroke-opacity="0.78"/>`,
      // 交领右衽工笔浓墨领缘
      `<path d="M18.8 9.8L26.8 22.8" stroke="${INK_DARK}" stroke-width="2.0" stroke-linecap="round"/>`,
      `<path d="M29.2 9.8L22.8 17.6" stroke="${INK_DARK}" stroke-width="1.7" stroke-linecap="round"/>`,
      `<path d="M19.8 10.6L26.0 20.8" stroke="${PAPER_LIT}" stroke-width="0.7" stroke-linecap="round" stroke-opacity="0.9"/>`,
      // 束腰玉带与双垂飘带
      `<path d="M15.8 23.8C20.2 25.0 27.8 25.0 32.2 23.8" stroke="${INK_DARK}" stroke-width="2.4" stroke-linecap="round"/>`,
      `<rect x="22.1" y="22.5" width="3.8" height="3.2" rx="0.8" fill="${tp.accent}"/>`,
      `<path d="M22.8 25.6C21.8 30.4 20.8 34.4 19.6 37.8" stroke="${tp.accent}" stroke-width="1.35" stroke-linecap="round" stroke-opacity="0.86"/>`,
      `<path d="M25.4 25.6C26.4 30.0 27.4 33.4 28.4 36.6" stroke="${INK_MID}" stroke-width="1.15" stroke-linecap="round" stroke-opacity="0.74"/>`,
      // 衣褶行笔游丝
      `<path d="M16.2 28.6L14.4 37.4M31.8 28.6L33.4 37.4" stroke="${INK_DARK}" stroke-width="0.9" stroke-linecap="round" stroke-opacity="0.45"/>`,
    ].join('');
  }

  /* 3. 剑冠：白玉莲冠（破墨月晕 + 五瓣玉莲冠 + 横贯玉簪 + 灵珠垂饰） */
  function drawCrown(tp) {
    return [
      // 淡墨破墨月晕（仙气光轮）
      `<path d="M10.4 26.8C9.0 19.2 14.0 11.4 21.8 10.0C29.8 8.6 37.4 14.0 38.4 22.0C39.2 27.6 36.4 32.8 31.8 35.4" stroke="${tp.wash}" stroke-width="2.0" stroke-linecap="round" stroke-opacity="0.22"/>`,
      // 横贯玉簪（左侧云首、右侧锐锋）
      `<path d="M6.4 23.4L41.8 21.2" stroke="${INK_DARK}" stroke-width="2.1" stroke-linecap="round"/>`,
      `<path d="M7.6 23.2L40.4 21.3" stroke="${tp.accent}" stroke-width="1.05" stroke-linecap="round" stroke-opacity="0.82"/>`,
      `<circle cx="6.2" cy="23.4" r="2.1" fill="${tp.accent}"/>`,
      `<circle cx="5.8" cy="22.9" r="0.65" fill="${PAPER_LIT}"/>`,
      // 后层双莲瓣（淡墨渲染）
      `<path d="M14.2 31.8C10.6 27.2 9.8 21.4 12.2 16.4C15.6 18.8 17.8 22.8 18.8 29.8Z" fill="${INK_WASH}" fill-opacity="0.24" stroke="${INK_DARK}" stroke-width="1.45" stroke-linejoin="round"/>`,
      `<path d="M33.8 31.8C37.4 27.2 38.2 21.4 35.8 16.4C32.4 18.8 30.2 22.8 29.2 29.8Z" fill="${INK_WASH}" fill-opacity="0.24" stroke="${INK_DARK}" stroke-width="1.45" stroke-linejoin="round"/>`,
      // 中层双莲瓣
      `<path d="M16.8 31.6C14.8 25.0 15.6 18.4 18.6 13.8C21.2 17.6 22.4 23.4 22.2 31.2Z" fill="${PAPER_LIT}" fill-opacity="0.88" stroke="${INK_DARK}" stroke-width="1.55" stroke-linejoin="round"/>`,
      `<path d="M31.2 31.6C33.2 25.0 32.4 18.4 29.4 13.8C26.8 17.6 25.6 23.4 25.8 31.2Z" fill="${PAPER_LIT}" fill-opacity="0.88" stroke="${INK_DARK}" stroke-width="1.55" stroke-linejoin="round"/>`,
      // 中央主玉莲瓣（最高峻秀雅）
      `<path d="M24.0 9.0C28.0 14.6 28.8 23.4 26.8 31.8H21.2C19.2 23.4 20.0 14.6 24.0 9.0Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.75" stroke-linejoin="round"/>`,
      `<path d="M24.0 12.4L24.0 27.6" stroke="${tp.wash}" stroke-width="1.0" stroke-linecap="round" stroke-opacity="0.52"/>`,
      // 冠座金墨抹额带 + 中心灵珠
      `<path d="M13.2 31.8C18.4 33.8 29.6 33.8 34.8 31.8L33.4 35.6C28.4 37.2 19.6 37.2 14.6 35.6Z" fill="${INK_DARK}"/>`,
      `<path d="M15.0 33.6C19.8 35.0 28.2 35.0 33.0 33.6" stroke="${PAPER_LIT}" stroke-width="0.8" stroke-linecap="round" stroke-opacity="0.72"/>`,
      `<circle cx="24.0" cy="33.4" r="2.2" fill="${tp.accent}" stroke="${PAPER_LIT}" stroke-width="0.85"/>`,
      // 冠下灵丝微垂
      `<path d="M24.0 36.6V40.8" stroke="${tp.accent}" stroke-width="1.2" stroke-linecap="round" stroke-opacity="0.78"/>`,
      `<circle cx="24.0" cy="41.4" r="1.05" fill="${tp.accent}"/>`,
    ].join('');
  }

  /* 4. 玉佩/项链：云纹太极玉璧（盘长丝结 + 镂空玉璧 + 云雷纹 + 飘逸流苏） */
  function drawPendant(tp) {
    return [
      // 顶部悬绳与如意结
      `<path d="M24.0 5.4V10.6" stroke="${INK_DARK}" stroke-width="1.5" stroke-linecap="round"/>`,
      `<path d="M20.4 10.0C20.4 8.2 22.8 8.2 24.0 10.0C25.2 8.2 27.6 8.2 27.6 10.0C27.6 11.8 25.2 12.2 24.0 10.8C22.8 12.2 20.4 11.8 20.4 10.0Z" fill="${tp.accent}" fill-opacity="0.22" stroke="${tp.accent}" stroke-width="1.35" stroke-linejoin="round"/>`,
      // 玉璧水墨矿彩渲染本体（外圆内孔）
      `<path fill-rule="evenodd" d="M24.0 12.4A10.8 10.8 0 1 0 24.0 34.0A10.8 10.8 0 1 0 24.0 12.4ZM24.0 19.2A4.0 4.0 0 1 1 24.0 27.2A4.0 4.0 0 1 1 24.0 19.2Z" fill="${tp.wash}" fill-opacity="0.26"/>`,
      `<circle cx="24.0" cy="23.2" r="10.8" stroke="${INK_DARK}" stroke-width="1.85"/>`,
      `<circle cx="24.0" cy="23.2" r="4.0" stroke="${INK_DARK}" stroke-width="1.45"/>`,
      // 玉璧表面工笔云卷纹与宣白高光
      `<path d="M16.8 19.8C18.4 16.6 22.2 15.2 25.8 16.0C27.2 16.3 28.0 17.4 27.2 18.2" stroke="${INK_DARK}" stroke-width="1.15" stroke-linecap="round" stroke-opacity="0.72"/>`,
      `<path d="M31.2 26.6C29.6 29.8 25.8 31.2 22.2 30.4C20.8 30.1 20.0 29.0 20.8 28.2" stroke="${INK_DARK}" stroke-width="1.15" stroke-linecap="round" stroke-opacity="0.72"/>`,
      `<path d="M15.4 23.2C15.4 19.4 17.8 16.4 21.2 15.2" stroke="${PAPER_LIT}" stroke-width="1.0" stroke-linecap="round" stroke-opacity="0.82"/>`,
      // 承珠与三缕轻盈流苏
      `<circle cx="24.0" cy="35.6" r="1.85" fill="${tp.accent}" stroke="${INK_DARK}" stroke-width="0.9"/>`,
      `<path d="M23.0 37.4C21.8 40.0 20.6 41.8 19.2 43.2" stroke="${tp.accent}" stroke-width="1.3" stroke-linecap="round" stroke-opacity="0.86"/>`,
      `<path d="M24.0 37.6C24.2 40.4 24.6 42.2 25.2 43.8" stroke="${INK_DARK}" stroke-width="1.35" stroke-linecap="round" stroke-opacity="0.82"/>`,
      `<path d="M25.2 37.4C26.8 39.8 28.2 41.2 29.6 42.4" stroke="${tp.accent}" stroke-width="1.15" stroke-linecap="round" stroke-opacity="0.76"/>`,
    ].join('');
  }

  /* 5. 护腕：墨云护腕（弧形束臂护甲 + 卷云雕纹 + 绕腕灵气游丝） */
  function drawBracer(tp) {
    return [
      // 绕腕淡墨灵气游丝
      `<path d="M7.8 24.4C11.2 14.4 24.4 9.6 38.4 14.2" stroke="${tp.wash}" stroke-width="1.5" stroke-linecap="round" stroke-opacity="0.28"/>`,
      `<path d="M9.6 36.2C18.4 40.8 31.8 37.8 39.6 28.2" stroke="${tp.wash}" stroke-width="1.4" stroke-linecap="round" stroke-opacity="0.26"/>`,
      // 护腕立体弧面主体
      `<path d="M11.6 26.8C16.8 18.6 23.4 13.6 31.8 11.4C35.8 13.6 38.4 17.8 38.6 22.8C32.4 28.6 26.2 33.4 18.2 36.8C14.0 35.0 11.8 31.4 11.6 26.8Z" fill="${PAPER_LIT}" fill-opacity="0.84" stroke="${INK_DARK}" stroke-width="1.8" stroke-linejoin="round"/>`,
      // 护腕背光面水墨晕染
      `<path d="M15.2 32.8C22.4 29.4 29.4 24.4 37.8 18.4C38.4 20.0 38.6 21.4 38.4 22.8C32.4 28.6 26.2 33.4 18.2 36.8C16.8 36.0 15.8 34.6 15.2 32.8Z" fill="${INK_WASH}" fill-opacity="0.34"/>`,
      // 前后腕口浓墨镶边
      `<path d="M11.8 26.8C12.2 31.2 14.4 34.8 18.2 36.6" stroke="${INK_DARK}" stroke-width="2.4" stroke-linecap="round"/>`,
      `<path d="M31.8 11.6C35.4 13.8 38.0 17.8 38.4 22.4" stroke="${INK_DARK}" stroke-width="2.4" stroke-linecap="round"/>`,
      // 护腕内侧束带暗扣
      `<path d="M15.8 22.6C18.2 25.0 20.4 27.6 22.0 31.0" stroke="${INK_MID}" stroke-width="1.15" stroke-linecap="round" stroke-opacity="0.58"/>`,
      // 经典工笔如意云纹雕饰
      `<path d="M20.4 26.2C21.8 23.4 24.8 22.4 26.6 23.8C28.0 24.8 27.4 26.8 25.8 26.6C24.8 26.4 24.6 25.2 25.4 24.6" stroke="${INK_DARK}" stroke-width="1.45" stroke-linecap="round"/>`,
      `<path d="M26.2 20.8C28.0 18.4 30.8 17.8 32.2 19.2" stroke="${tp.accent}" stroke-width="1.35" stroke-linecap="round"/>`,
      // 腕口矿色灵石扣
      `<circle cx="17.2" cy="29.6" r="2.0" fill="${tp.accent}" stroke="${PAPER_LIT}" stroke-width="0.75"/>`,
      // 上缘宣白高光
      `<path d="M14.6 24.2C19.0 18.2 24.4 14.4 30.4 12.8" stroke="${PAPER_LIT}" stroke-width="1.1" stroke-linecap="round" stroke-opacity="0.9"/>`,
    ].join('');
  }

  /* 6. 玉戒：灵珠玉戒（透视书法指环 + 云爪托座 + 矿彩灵珠 + 袅袅仙气） */
  function drawRing(tp) {
    return [
      // 灵珠上方袅袅飞白仙气
      `<path d="M24.2 12.6C22.4 10.2 25.8 8.6 24.6 6.2" stroke="${tp.wash}" stroke-width="1.25" stroke-linecap="round" stroke-opacity="0.58"/>`,
      `<path d="M28.2 13.8C30.4 12.0 31.2 9.8 30.2 8.2" stroke="${INK_WASH}" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.34"/>`,
      // 戒身淡墨投影晕染
      `<ellipse cx="24.0" cy="36.8" rx="11.2" ry="2.6" fill="${INK_WASH}" fill-opacity="0.14"/>`,
      // 立体玉戒环后弧与内圈
      `<path d="M10.4 27.8C10.4 22.0 16.4 18.0 24.0 18.0C31.6 18.0 37.6 22.0 37.6 27.8" stroke="${INK_DARK}" stroke-width="2.1" stroke-linecap="round"/>`,
      `<path d="M13.2 27.8C13.2 23.6 18.0 20.6 24.0 20.6C30.0 20.6 34.8 23.6 34.8 27.8" stroke="${INK_MID}" stroke-width="1.15" stroke-opacity="0.52"/>`,
      // 玉戒环前弧（书法顿挫厚重立体感）
      `<path d="M10.2 27.4C10.2 34.2 16.4 38.4 24.0 38.4C31.6 38.4 37.8 34.2 37.8 27.4C36.6 31.4 31.0 34.2 24.0 34.2C17.0 34.2 11.4 31.4 10.2 27.4Z" fill="${INK_DARK}"/>`,
      // 前弧淡墨水韵与宣白高光
      `<path d="M13.6 32.4C16.8 34.8 20.6 35.8 25.0 35.8" stroke="${PAPER_LIT}" stroke-width="1.05" stroke-linecap="round" stroke-opacity="0.72"/>`,
      // 云纹镶爪托座
      `<path d="M17.8 19.6C19.0 17.0 21.2 16.0 24.0 16.0C26.8 16.0 29.0 17.0 30.2 19.6" stroke="${INK_DARK}" stroke-width="2.0" stroke-linecap="round"/>`,
      // 居中矿彩灵珠
      `<circle cx="24.0" cy="17.8" r="5.0" fill="${tp.wash}" fill-opacity="0.32" stroke="${INK_DARK}" stroke-width="1.75"/>`,
      `<circle cx="24.0" cy="17.8" r="3.2" fill="${tp.accent}" fill-opacity="0.86"/>`,
      `<path d="M21.8 16.4C22.4 15.2 23.8 14.8 25.0 15.2" stroke="${PAPER_LIT}" stroke-width="1.25" stroke-linecap="round"/>`,
    ].join('');
  }

  /* 7. 腰带：玉扣束带（流云锦缎带身 + 方玉带扣 + 双垂书法飘带） */
  function drawBelt(tp) {
    return [
      // 双垂飘带（左长右逸、收锋锐利）
      `<path d="M21.2 24.8C19.6 30.8 16.8 36.4 13.0 40.6C15.8 40.4 18.6 38.6 20.8 35.4C22.0 33.4 23.0 29.2 23.6 25.2Z" fill="${INK_WASH}" fill-opacity="0.34" stroke="${INK_DARK}" stroke-width="1.45" stroke-linejoin="round"/>`,
      `<path d="M26.8 24.8C28.4 30.4 31.2 35.4 35.2 39.2C32.4 39.2 29.8 37.6 27.6 34.6C26.4 32.8 25.4 29.0 24.8 25.2Z" fill="${tp.wash}" fill-opacity="0.30" stroke="${INK_DARK}" stroke-width="1.45" stroke-linejoin="round"/>`,
      // 飘带中心宣白轻笔
      `<path d="M21.8 27.2C20.2 31.8 18.2 35.6 15.6 38.4" stroke="${PAPER_LIT}" stroke-width="0.85" stroke-linecap="round" stroke-opacity="0.72"/>`,
      // 曲线绸缎主腰带
      `<path d="M6.4 15.8C12.2 19.6 17.8 21.0 24.0 21.0C30.2 21.0 35.8 19.6 41.6 15.8L40.4 22.8C34.8 26.0 29.6 27.2 24.0 27.2C18.4 27.2 13.2 26.0 7.6 22.8Z" fill="${PAPER_LIT}" fill-opacity="0.86" stroke="${INK_DARK}" stroke-width="1.75" stroke-linejoin="round"/>`,
      // 腰带折痕与淡墨层次
      `<path d="M7.6 20.4C13.2 23.6 18.4 24.6 24.0 24.6C29.6 24.6 34.8 23.6 40.4 20.4L40.4 22.8C34.8 26.0 29.6 27.2 24.0 27.2C18.4 27.2 13.2 26.0 7.6 22.8Z" fill="${INK_WASH}" fill-opacity="0.28"/>`,
      `<path d="M9.6 18.4C13.6 20.6 16.6 21.6 18.2 22.0M38.4 18.4C34.4 20.6 31.4 21.6 29.8 22.0" stroke="${INK_MID}" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.55"/>`,
      // 居中雕花玉带扣
      `<rect x="18.2" y="18.2" width="11.6" height="9.8" rx="2.4" fill="${INK_DARK}"/>`,
      `<rect x="20.0" y="20.0" width="8.0" height="6.2" rx="1.4" fill="${PAPER_LIT}" stroke="${tp.accent}" stroke-width="1.15"/>`,
      `<rect x="22.1" y="21.6" width="3.8" height="3.0" rx="0.7" fill="${tp.accent}"/>`,
    ].join('');
  }

  /* 8. 剑履：踏云履（翘头仙履 + 淡墨重影 + 脚下祥云游墨） */
  function drawBoots(tp) {
    return [
      // 淡墨后靴远影（双履层次）
      `<path d="M22.2 11.4H31.0L30.2 22.8C33.8 23.8 37.8 24.2 40.8 22.4C41.8 25.2 39.8 28.6 35.8 29.6H21.2Z" fill="${INK_WASH}" fill-opacity="0.16" stroke="${INK_WASH}" stroke-width="1.05" stroke-opacity="0.34" stroke-linejoin="round"/>`,
      // 前景主翘头踏云履
      `<path d="M12.2 12.6H22.2L21.4 25.4C26.0 27.0 31.6 27.8 36.8 25.0C38.6 28.2 36.2 33.4 30.8 34.4H11.6C10.8 28.2 11.4 19.8 12.2 12.6Z" fill="${PAPER_LIT}" fill-opacity="0.90" stroke="${INK_DARK}" stroke-width="1.8" stroke-linejoin="round"/>`,
      // 靴身下部水墨渐染
      `<path d="M11.6 28.6C18.6 29.8 27.6 30.6 36.2 26.8C36.6 29.8 34.4 33.6 30.8 34.4H11.6Z" fill="${INK_WASH}" fill-opacity="0.32"/>`,
      // 靴口云领与矿彩镶边
      `<path d="M11.4 14.8C14.8 16.4 19.6 16.4 23.0 14.8L22.6 11.6C19.2 13.0 15.2 13.0 11.8 11.6Z" fill="${INK_DARK}"/>`,
      `<path d="M12.6 15.8C15.6 17.0 19.0 17.0 22.0 15.8" stroke="${tp.accent}" stroke-width="1.3" stroke-linecap="round"/>`,
      // 翘头如意云纹刺绣
      `<path d="M26.2 30.2C28.4 28.4 31.4 28.2 33.2 29.4C34.2 28.2 34.8 26.8 35.8 25.6" stroke="${tp.accent}" stroke-width="1.35" stroke-linecap="round"/>`,
      // 稳重墨色鞋底与宣白滚边
      `<path d="M11.2 34.6H31.2C33.8 34.4 36.0 32.8 37.2 30.6" stroke="${INK_DARK}" stroke-width="2.2" stroke-linecap="round"/>`,
      // 脚下踏云墨雾（轻灵仙韵）
      `<path d="M7.6 39.2C11.4 37.2 15.2 37.8 18.2 39.2C21.8 37.2 26.8 37.6 30.2 39.4C34.0 37.6 38.4 37.8 41.2 39.2" stroke="${tp.wash}" stroke-width="1.55" stroke-linecap="round" stroke-opacity="0.54"/>`,
      `<path d="M11.8 41.8C16.8 40.4 22.4 40.6 27.6 41.8" stroke="${INK_WASH}" stroke-width="1.05" stroke-linecap="round" stroke-opacity="0.34"/>`,
    ].join('');
  }

  const DRAWERS = {
    '武器': drawSword,
    '道袍': drawRobe,
    '剑冠': drawCrown,
    '玉佩': drawPendant,
    '护腕': drawBracer,
    '玉戒': drawRing,
    '腰带': drawBelt,
    '剑履': drawBoots,
  };

  function artifactSvg(slot, tier = '', name = '') {
    const canon = normalizeSlot(slot);
    const tp = resolveTier(tier);
    const drawer = DRAWERS[canon] || drawSword;
    const label = escapeAttr(name || (tier ? `${tier}${canon}` : canon));
    const showSeal = Boolean(String(tier || '').trim());
    const inner = drawer(tp) + tierSealMark(tp, showSeal);
    return `<svg class="ink-art-svg" viewBox="0 0 48 48" width="48" height="48" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}">${inner}</svg>`;
  }

  const dataUriCache = Object.create(null);

  function artifactDataUri(slot, tier = '') {
    const canon = normalizeSlot(slot);
    const tierKey = String(tier || '').trim();
    const key = `${canon}|${tierKey}`;
    if (!dataUriCache[key]) {
      const svg = artifactSvg(canon, tierKey);
      dataUriCache[key] = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    }
    return dataUriCache[key];
  }

  function slotLabel(slot) {
    const canon = normalizeSlot(slot);
    return SLOT_LABELS[canon] || canon;
  }

  function tierColor(tier) {
    return resolveTier(tier).accent;
  }

  /* ==========================================================================
     参数化水墨本命剑 SVG 铸剑引擎 customSwordSvg(spec = {}, opts = {})
     支持 5 剑刃形制 × 5 护手形制 × 4 剑首形制 × 5 墨彩胎质 × 3 连续几何滑杆
     输出 3 种模式：
     - 'blueprint' (240×96)：铸剑图谱（建筑尺寸线 + 剑气水墨投影 + 留白剑脊 + 血槽铭纹 + 落款朱印）
     - 'orb'       (48×48) ：左下角本命剑印圆徽（-45° 斜势出鞘 + 飞白剑气弯弧）
     - 'card'      (160×44)：修行面板紧凑横式剑影
     ========================================================================== */
  const CUSTOM_SWORD_FINISHES = {
    songyan:  { dark: '#1d1b18', light: '#d6d0c4', accent: '#5c5852', wash: '#6e6961', seal: '烟', label: '松烟墨' },
    qingcui:  { dark: '#1d3830', light: '#d8e6df', accent: '#255d4f', wash: '#3f7c6c', seal: '翠', label: '青翠黛' },
    zhusha:   { dark: '#3a1917', light: '#edd9d1', accent: '#9e3026', wash: '#b84b3e', seal: '朱', label: '朱砂焰' },
    gilt:     { dark: '#2b2419', light: '#ede2c7', accent: '#8a611c', wash: '#b3893b', seal: '金', label: '鎏金宣' },
    xuanbing: { dark: '#1c2c3d', light: '#dae4ee', accent: '#2e5077', wash: '#4e759e', seal: '冰', label: '玄冰霜' },
  };

  function clampNum(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function fmtN(v) {
    return (Math.round(v * 100) / 100).toString();
  }

  function ptsToPolyPath(pts, close) {
    if (!pts.length) return '';
    let d = `M${fmtN(pts[0][0])} ${fmtN(pts[0][1])}`;
    for (let i = 1; i < pts.length; i++) {
      d += `L${fmtN(pts[i][0])} ${fmtN(pts[i][1])}`;
    }
    return close ? `${d}Z` : d;
  }

  function normalizeCustomSwordSpec(spec) {
    const s = (spec && typeof spec === 'object') ? spec : {};
    const bladeStyle = ['qingfeng', 'zhongjian', 'wanren', 'longyuan', 'taixu'].includes(s.blade_style)
      ? s.blade_style : 'qingfeng';
    const guardStyle = ['cloud', 'lotus', 'bagua', 'wing', 'ring'].includes(s.guard_style)
      ? s.guard_style : 'cloud';
    const pommelStyle = ['tassel', 'ring', 'jade', 'bead'].includes(s.pommel_style)
      ? s.pommel_style : 'tassel';
    const inkFinish = CUSTOM_SWORD_FINISHES[s.ink_finish] ? s.ink_finish : 'songyan';
    const bladeLen = clampNum(s.blade_len, 0.78, 1.28, 1.0);
    const bladeWidth = clampNum(s.blade_width, 0.72, 1.35, 1.0);
    const curve = clampNum(s.curve, -0.35, 0.35, 0.0);
    const customSeal = typeof s.seal === 'string' && s.seal.trim() ? s.seal.trim().slice(0, 1) : '';
    return {
      blade_style: bladeStyle,
      guard_style: guardStyle,
      pommel_style: pommelStyle,
      ink_finish: inkFinish,
      blade_len: bladeLen,
      blade_width: bladeWidth,
      curve,
      name: typeof s.name === 'string' ? s.name.trim() : '',
      seal: customSeal,
    };
  }

  function buildCustomSwordParts(cfg, isOrb) {
    const fin = CUSTOM_SWORD_FINISHES[cfg.ink_finish] || CUSTOM_SWORD_FINISHES.songyan;
    const L = 104 * cfg.blade_len;
    const styleWidthMul = cfg.blade_style === 'zhongjian' ? 1.42
      : cfg.blade_style === 'qingfeng' ? 0.84
      : cfg.blade_style === 'taixu' ? 1.12
      : cfg.blade_style === 'wanren' ? 1.04
      : 1.02;
    const W = 7.2 * cfg.blade_width * styleWidthMul;
    const effCurve = cfg.blade_style === 'wanren'
      ? clampNum(cfg.curve - 0.22, -0.52, 0.35, -0.22)
      : cfg.curve;

    // 剑脊曲线中心线：从护手 (0,0) 平滑延展至剑尖
    const spineY = (t) => effCurve * L * 0.24 * Math.pow(Math.max(0, t), 1.55);
    const spineX = (t) => t * L;

    // 计算各形制在参数 t∈[0,1] 处的上下半刃宽
    function halfWidths(t) {
      const st = cfg.blade_style;
      if (st === 'qingfeng') {
        // 青锋直剑：修长收腰、八面菱脊、柳叶锐锋
        const taper = t < 0.78
          ? (1.0 - t * 0.22 - Math.sin(t * Math.PI) * 0.07)
          : Math.max(0, (1.0 - t) / 0.22) * 0.82;
        const hw = W * taper;
        return [hw, hw];
      }
      if (st === 'zhongjian') {
        // 重剑巨刃：宽厚霸气、吞口阶肩、平阔剑腹、凿锋重尖
        const shoulder = t < 0.12 ? (1.14 - t * 0.8) : 1.0;
        const body = t < 0.80
          ? shoulder * (1.02 - t * 0.08)
          : Math.max(0, Math.pow((1.0 - t) / 0.20, 0.78)) * 0.96;
        const hw = W * body;
        return [hw, hw];
      }
      if (st === 'wanren') {
        // 弯刃流云：背挺刃阔、弦月弧腹、上挑锋锐
        const tipFade = t < 0.74 ? 1.0 : Math.max(0, Math.pow((1.0 - t) / 0.26, 0.85));
        const backW = W * (0.46 - t * 0.10) * tipFade;
        const bellyW = W * (0.86 + Math.sin(t * Math.PI * 0.88) * 0.34) * tipFade;
        return [backW, bellyW];
      }
      if (st === 'longyuan') {
        // 龙渊古剑：蛇焰锯齿波刃（古法火纹龙脊）
        const env = t < 0.82
          ? (1.0 - t * 0.18)
          : Math.max(0, (1.0 - t) / 0.18) * 0.85;
        const waveEnv = Math.sin(Math.min(1, t / 0.84) * Math.PI);
        const waveTop = Math.sin(t * Math.PI * 7.0) * 0.26 * waveEnv;
        const waveBot = Math.sin(t * Math.PI * 7.0 + Math.PI * 0.55) * 0.26 * waveEnv;
        return [W * Math.max(0.05, env * (0.94 + waveTop)), W * Math.max(0.05, env * (0.94 + waveBot))];
      }
      // taixu: 太虚灵剑（宽肩收腰、后段双叉分锋）
      const env = t < 0.72
        ? (1.08 - Math.sin(t * Math.PI * 1.1) * 0.14 - t * 0.08)
        : (0.94 * (1.0 - (t - 0.72) / 0.28 * 0.34));
      const hw = W * env;
      return [hw, hw];
    }

    const steps = cfg.blade_style === 'longyuan' ? 28 : 16;
    const upperPts = [];
    const lowerPts = [];
    const spinePts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const sx = spineX(t);
      const sy = spineY(t);
      const [wu, wl] = halfWidths(t);
      spinePts.push([sx, sy]);
      upperPts.push([sx, sy - wu]);
      lowerPts.push([sx, sy + wl]);
    }

    const bladeParts = [];
    const strokeMain = isOrb ? 2.4 : 1.55;

    // 剑身下方淡墨剑气投影（在 blueprint 与 card 中烘托悬浮气场）
    const auraPts = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const sx = spineX(t) + 3;
      const sy = spineY(t) + W * 1.15 + 4.5 + Math.sin(t * Math.PI) * 3.2;
      auraPts.push([sx, sy]);
    }
    const auraBack = [];
    for (let i = 12; i >= 0; i--) {
      const t = i / 12;
      const sx = spineX(t) - 2;
      const sy = spineY(t) + W * 0.45 + 2.5 - Math.sin(t * Math.PI) * 1.2;
      auraBack.push([sx, sy]);
    }
    if (!isOrb) {
      bladeParts.push(
        `<path d="${ptsToPolyPath(auraPts.concat(auraBack), true)}" fill="${fin.wash}" fill-opacity="0.14"/>`
      );
      bladeParts.push(
        `<path d="${ptsToPolyPath(auraPts.slice(1, 11), false)}" stroke="${fin.accent}" stroke-width="1.35" stroke-linecap="round" stroke-opacity="0.22"/>`
      );
    }

    if (cfg.blade_style === 'taixu') {
      // 太虚双叉灵剑：主身至 t=0.72 后分出上下双针叉锋，中段镂空符槽
      const splitIdx = Math.round(steps * 0.72);
      const tipX = spineX(1.0);
      const tipY = spineY(1.0);
      const notchX = spineX(0.76);
      const notchY = spineY(0.76);
      const prongGap = W * 0.62;
      const upOutline = upperPts.slice(0, splitIdx + 1)
        .concat([[tipX, tipY - prongGap * 0.72], [spineX(0.92), spineY(0.92) - prongGap * 0.14], [notchX, notchY]]);
      const loOutline = lowerPts.slice(0, splitIdx + 1)
        .concat([[tipX, tipY + prongGap * 0.72], [spineX(0.92), spineY(0.92) + prongGap * 0.14], [notchX, notchY]]);
      const fullPoly = upperPts.slice(0, splitIdx + 1)
        .concat([[tipX, tipY - prongGap * 0.72], [spineX(0.92), spineY(0.92) - prongGap * 0.14], [notchX, notchY]])
        .concat([[spineX(0.92), spineY(0.92) + prongGap * 0.14], [tipX, tipY + prongGap * 0.72]])
        .concat(lowerPts.slice(0, splitIdx + 1).reverse());

      // 上半受光淡宣刃面 + 下半浓墨刃面
      const spineToNotch = spinePts.slice(0, splitIdx + 1).concat([[notchX, notchY]]);
      bladeParts.push(
        `<path d="${ptsToPolyPath(upOutline.concat(spineToNotch.slice().reverse()), true)}" fill="${fin.light}"/>`,
        `<path d="${ptsToPolyPath(loOutline.concat(spineToNotch.slice().reverse()), true)}" fill="${fin.dark}" fill-opacity="0.90"/>`,
        `<path d="${ptsToPolyPath(fullPoly, true)}" stroke="${fin.dark}" stroke-width="${strokeMain}" stroke-linejoin="round"/>`
      );
      // 镂空太虚符槽（t=0.18..0.56，以宣纸留白开孔 + 三枚矿色灵篆点）
      const slotTop = [];
      const slotBot = [];
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        const t = 0.18 + u * 0.38;
        const sx = spineX(t);
        const sy = spineY(t);
        const sh = W * 0.30 * Math.sin(u * Math.PI);
        slotTop.push([sx, sy - sh]);
        slotBot.push([sx, sy + sh]);
      }
      bladeParts.push(
        `<path d="${ptsToPolyPath(slotTop.concat(slotBot.reverse()), true)}" fill="${PAPER_LIT}" stroke="${fin.dark}" stroke-width="${isOrb ? 1.6 : 1.05}"/>`
      );
      for (const rt of [0.28, 0.37, 0.46]) {
        bladeParts.push(
          `<circle cx="${fmtN(spineX(rt))}" cy="${fmtN(spineY(rt))}" r="${fmtN(Math.max(1.2, W * 0.14))}" fill="${fin.accent}"/>`
        );
      }
      // 双叉锋宣白高光线
      bladeParts.push(
        `<path d="M${fmtN(spineX(0.05))} ${fmtN(spineY(0.05))} L${fmtN(spineX(0.17))} ${fmtN(spineY(0.17))}" stroke="${PAPER_LIT}" stroke-width="${isOrb ? 2.1 : 1.35}" stroke-linecap="round"/>`,
        `<path d="M${fmtN(spineX(0.58))} ${fmtN(spineY(0.58))} L${fmtN(spineX(0.74))} ${fmtN(spineY(0.74))}" stroke="${PAPER_LIT}" stroke-width="${isOrb ? 2.1 : 1.35}" stroke-linecap="round"/>`,
        `<path d="M${fmtN(spineX(0.75))} ${fmtN(spineY(0.75) - W * 0.38)} L${fmtN(tipX - 2)} ${fmtN(tipY - prongGap * 0.64)}" stroke="${PAPER_LIT}" stroke-width="${isOrb ? 1.8 : 1.1}" stroke-linecap="round" stroke-opacity="0.92"/>`
      );
    } else {
      // 标准单锋双斜面水墨剑身（青锋 / 重剑 / 弯刃 / 龙渊）
      const upperHalf = upperPts.concat(spinePts.slice().reverse());
      const lowerHalf = spinePts.concat(lowerPts.slice().reverse());
      const fullContour = upperPts.concat(lowerPts.slice(0, -1).reverse());

      bladeParts.push(
        `<path d="${ptsToPolyPath(upperHalf, true)}" fill="${fin.light}"/>`,
        `<path d="${ptsToPolyPath(lowerHalf, true)}" fill="${fin.dark}" fill-opacity="0.90"/>`,
        // 下半刃近脊微带矿色韵染
        `<path d="${ptsToPolyPath(lowerHalf, true)}" fill="${fin.accent}" fill-opacity="0.18"/>`,
        `<path d="${ptsToPolyPath(fullContour, true)}" stroke="${fin.dark}" stroke-width="${strokeMain}" stroke-linejoin="round"/>`
      );

      // 宣白剑脊留白寒芒
      const ridgePts = spinePts.slice(1, spinePts.length - 1);
      bladeParts.push(
        `<path d="${ptsToPolyPath(ridgePts, false)}" stroke="${PAPER_LIT}" stroke-width="${isOrb ? 2.4 : 1.55}" stroke-linecap="round" stroke-opacity="0.92"/>`
      );

      // 各形制专属血槽与铭纹细节
      if (cfg.blade_style === 'zhongjian') {
        // 重剑宽血槽 + 阶肩双铭刻
        const fTop = [];
        const fBot = [];
        for (let i = 0; i <= 10; i++) {
          const t = 0.08 + (i / 10) * 0.64;
          const sx = spineX(t);
          const sy = spineY(t);
          const fh = W * 0.24 * (1 - (i / 10) * 0.28);
          fTop.push([sx, sy - fh]);
          fBot.push([sx, sy + fh]);
        }
        bladeParts.push(
          `<path d="${ptsToPolyPath(fTop.concat(fBot.reverse()), true)}" fill="${fin.dark}" fill-opacity="0.46" stroke="${fin.accent}" stroke-width="${isOrb ? 1.2 : 0.8}" stroke-opacity="0.82"/>`
        );
        // 吞口锻打斜脊刻痕
        const nx = spineX(0.12);
        const ny = spineY(0.12);
        bladeParts.push(
          `<path d="M${fmtN(nx)} ${fmtN(ny - W * 0.92)} L${fmtN(nx + 4)} ${fmtN(ny)} L${fmtN(nx)} ${fmtN(ny + W * 0.92)}" stroke="${fin.accent}" stroke-width="${isOrb ? 1.6 : 1.05}" stroke-linecap="round" stroke-linejoin="round"/>`
        );
      } else if (cfg.blade_style === 'wanren') {
        // 弯刃水墨烧刃波纹 (hamon)
        const hamonPts = [];
        for (let i = 1; i <= 12; i++) {
          const t = i / 13;
          const sx = spineX(t);
          const sy = spineY(t) + W * (0.42 + Math.sin(t * Math.PI * 5.0) * 0.14);
          hamonPts.push([sx, sy]);
        }
        bladeParts.push(
          `<path d="${ptsToPolyPath(hamonPts, false)}" stroke="${fin.light}" stroke-width="${isOrb ? 1.4 : 0.95}" stroke-linecap="round" stroke-opacity="0.62"/>`
        );
      } else if (cfg.blade_style === 'longyuan') {
        // 龙渊古剑：蜿蜒龙脊血槽 + 吞口龙睛点
        const dragonSpine = [];
        for (let i = 1; i <= 18; i++) {
          const t = 0.07 + (i / 18) * 0.72;
          const sx = spineX(t);
          const sy = spineY(t) + Math.sin(t * Math.PI * 7.0) * W * 0.14;
          dragonSpine.push([sx, sy]);
        }
        bladeParts.push(
          `<path d="${ptsToPolyPath(dragonSpine, false)}" stroke="${fin.accent}" stroke-width="${isOrb ? 1.8 : 1.15}" stroke-linecap="round" stroke-opacity="0.85"/>`,
          `<circle cx="${fmtN(spineX(0.09))}" cy="${fmtN(spineY(0.09))}" r="${fmtN(Math.max(1.4, W * 0.18))}" fill="${fin.accent}" stroke="${PAPER_LIT}" stroke-width="0.65"/>`
        );
      } else {
        // 青锋直剑：纤细双血槽与七星剑铭微点
        const fullerPts = [];
        for (let i = 0; i <= 8; i++) {
          const t = 0.08 + (i / 8) * 0.56;
          fullerPts.push([spineX(t), spineY(t) + W * 0.20]);
        }
        bladeParts.push(
          `<path d="${ptsToPolyPath(fullerPts, false)}" stroke="${fin.accent}" stroke-width="${isOrb ? 1.3 : 0.85}" stroke-linecap="round" stroke-opacity="0.72"/>`,
          `<circle cx="${fmtN(spineX(0.11))}" cy="${fmtN(spineY(0.11) - W * 0.24)}" r="${fmtN(Math.max(0.95, W * 0.11))}" fill="${fin.accent}" fill-opacity="0.88"/>`,
          `<circle cx="${fmtN(spineX(0.17))}" cy="${fmtN(spineY(0.17) - W * 0.20)}" r="${fmtN(Math.max(0.85, W * 0.09))}" fill="${fin.accent}" fill-opacity="0.75"/>`
        );
      }
    }

    // =========================================================================
    // 剑格 / 护手 (5 种形制，居中于 x=0, y=0)
    // =========================================================================
    const gH = Math.max(11.5, W * 1.85);
    const guardParts = [];
    if (cfg.guard_style === 'cloud') {
      // 如意云翼护手
      guardParts.push(
        `<path d="M-4.5 ${fmtN(-gH * 0.62)} C-9.5 ${fmtN(-gH * 0.92)} -3.5 ${fmtN(-gH * 1.18)} 2.5 ${fmtN(-gH * 0.96)} C7.5 ${fmtN(-gH * 0.78)} 6.8 ${fmtN(-gH * 0.36)} 3.8 ${fmtN(-gH * 0.16)} L5.8 0 L3.8 ${fmtN(gH * 0.16)} C6.8 ${fmtN(gH * 0.36)} 7.5 ${fmtN(gH * 0.78)} 2.5 ${fmtN(gH * 0.96)} C-3.5 ${fmtN(gH * 1.18)} -9.5 ${fmtN(gH * 0.92)} -4.5 ${fmtN(gH * 0.62)} C-2.5 ${fmtN(gH * 0.42)} -4.0 ${fmtN(gH * 0.18)} -5.0 0 C-4.0 ${fmtN(-gH * 0.18)} -2.5 ${fmtN(-gH * 0.42)} -4.5 ${fmtN(-gH * 0.62)}Z" fill="${fin.dark}" stroke="${fin.dark}" stroke-width="${isOrb ? 1.4 : 1.0}" stroke-linejoin="round"/>`,
        `<path d="M-3.0 ${fmtN(-gH * 0.80)} C0.5 ${fmtN(-gH * 0.95)} 4.0 ${fmtN(-gH * 0.72)} 2.2 ${fmtN(-gH * 0.40)} M-3.0 ${fmtN(gH * 0.80)} C0.5 ${fmtN(gH * 0.95)} 4.0 ${fmtN(gH * 0.72)} 2.2 ${fmtN(gH * 0.40)}" stroke="${PAPER_LIT}" stroke-width="${isOrb ? 1.3 : 0.9}" stroke-linecap="round" stroke-opacity="0.80"/>`,
        `<circle cx="0" cy="0" r="${fmtN(Math.max(2.6, W * 0.34))}" fill="${fin.accent}" stroke="${PAPER_LIT}" stroke-width="${isOrb ? 1.1 : 0.8}"/>`
      );
    } else if (cfg.guard_style === 'lotus') {
      // 三瓣玉莲护手
      guardParts.push(
        // 上下侧莲瓣
        `<path d="M-3.5 0 C-5.5 ${fmtN(-gH * 0.56)} -1.5 ${fmtN(-gH * 1.05)} 4.5 ${fmtN(-gH * 0.94)} C7.5 ${fmtN(-gH * 0.62)} 5.2 ${fmtN(-gH * 0.22)} 1.5 0Z" fill="${fin.light}" stroke="${fin.dark}" stroke-width="${isOrb ? 1.8 : 1.35}" stroke-linejoin="round"/>`,
        `<path d="M-3.5 0 C-5.5 ${fmtN(gH * 0.56)} -1.5 ${fmtN(gH * 1.05)} 4.5 ${fmtN(gH * 0.94)} C7.5 ${fmtN(gH * 0.62)} 5.2 ${fmtN(gH * 0.22)} 1.5 0Z" fill="${fin.light}" stroke="${fin.dark}" stroke-width="${isOrb ? 1.8 : 1.35}" stroke-linejoin="round"/>`,
        // 中央前托玉莲心瓣
        `<path d="M-4.5 ${fmtN(-gH * 0.36)} C2.0 ${fmtN(-gH * 0.44)} 8.8 ${fmtN(-gH * 0.20)} 11.2 0 C8.8 ${fmtN(gH * 0.20)} 2.0 ${fmtN(gH * 0.44)} -4.5 ${fmtN(gH * 0.36)}Z" fill="${fin.dark}" stroke="${fin.dark}" stroke-width="0.9"/>`,
        `<path d="M-1.5 ${fmtN(-gH * 0.16)} C2.8 ${fmtN(-gH * 0.20)} 6.8 ${fmtN(-gH * 0.08)} 8.2 0 C6.8 ${fmtN(gH * 0.08)} 2.8 ${fmtN(gH * 0.20)} -1.5 ${fmtN(gH * 0.16)}Z" fill="${fin.accent}"/>`,
        `<circle cx="0.6" cy="0" r="${fmtN(Math.max(1.5, W * 0.18))}" fill="${PAPER_LIT}"/>`
      );
    } else if (cfg.guard_style === 'bagua') {
      // 八角八卦玄盘护手
      const rx = Math.max(6.4, W * 0.88);
      const ry = Math.max(10.8, gH * 0.92);
      const oct = [];
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4 + Math.PI / 8;
        oct.push([Math.cos(a) * rx, Math.sin(a) * ry]);
      }
      guardParts.push(
        `<path d="${ptsToPolyPath(oct, true)}" fill="${fin.light}" stroke="${fin.dark}" stroke-width="${isOrb ? 2.1 : 1.5}" stroke-linejoin="round"/>`,
        `<ellipse cx="0" cy="0" rx="${fmtN(rx * 0.62)}" ry="${fmtN(ry * 0.64)}" fill="${fin.dark}" fill-opacity="0.16" stroke="${fin.dark}" stroke-width="${isOrb ? 1.2 : 0.85}"/>`
      );
      // 卦象短刻线
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        const x1 = Math.cos(a) * rx * 0.72;
        const y1 = Math.sin(a) * ry * 0.74;
        const x2 = Math.cos(a) * rx * 0.88;
        const y2 = Math.sin(a) * ry * 0.90;
        guardParts.push(
          `<path d="M${fmtN(x1)} ${fmtN(y1)} L${fmtN(x2)} ${fmtN(y2)}" stroke="${fin.dark}" stroke-width="${isOrb ? 1.2 : 0.85}" stroke-linecap="round"/>`
        );
      }
      guardParts.push(
        `<circle cx="0" cy="0" r="${fmtN(Math.max(2.3, W * 0.30))}" fill="${fin.accent}"/>`,
        `<circle cx="-0.6" cy="-0.6" r="${fmtN(Math.max(0.85, W * 0.11))}" fill="${PAPER_LIT}"/>`
      );
    } else if (cfg.guard_style === 'wing') {
      // 鹤翼飞锋护手
      guardParts.push(
        `<path d="M-5.2 0 L-1.5 ${fmtN(-gH * 0.46)} L11.5 ${fmtN(-gH * 1.12)} L5.4 ${fmtN(-gH * 0.42)} L9.0 ${fmtN(-gH * 0.24)} L3.8 0 L9.0 ${fmtN(gH * 0.24)} L5.4 ${fmtN(gH * 0.42)} L11.5 ${fmtN(gH * 1.12)} L-1.5 ${fmtN(gH * 0.46)}Z" fill="${fin.dark}" stroke="${fin.dark}" stroke-width="${isOrb ? 1.4 : 1.0}" stroke-linejoin="round"/>`,
        `<path d="M0.4 ${fmtN(-gH * 0.34)} L9.2 ${fmtN(-gH * 0.94)} M0.4 ${fmtN(gH * 0.34)} L9.2 ${fmtN(gH * 0.94)}" stroke="${PAPER_LIT}" stroke-width="${isOrb ? 1.3 : 0.9}" stroke-linecap="round" stroke-opacity="0.82"/>`,
        `<polygon points="${fmtN(5.2)},0 0,${fmtN(-3.2)} ${fmtN(-3.4)},0 0,${fmtN(3.2)}" fill="${fin.accent}"/>`
      );
    } else {
      // ring: 古朴玄铁圆环护手
      const rx = Math.max(5.2, W * 0.68);
      const ry = Math.max(9.8, gH * 0.86);
      guardParts.push(
        `<ellipse cx="0" cy="0" rx="${fmtN(rx)}" ry="${fmtN(ry)}" stroke="${fin.dark}" stroke-width="${isOrb ? 3.2 : 2.35}"/>`,
        `<ellipse cx="-0.6" cy="-0.5" rx="${fmtN(rx * 0.82)}" ry="${fmtN(ry * 0.84)}" stroke="${PAPER_LIT}" stroke-width="${isOrb ? 1.0 : 0.7}" stroke-opacity="0.68"/>`,
        `<rect x="-3.4" y="${fmtN(-W * 0.56)}" width="6.8" height="${fmtN(W * 1.12)}" rx="1.6" fill="${fin.dark}" stroke="${fin.accent}" stroke-width="${isOrb ? 1.2 : 0.85}"/>`
      );
    }

    // =========================================================================
    // 缠丝剑柄与 4 种剑首 (x = -30..0)
    // =========================================================================
    const hiltLen = 30;
    const hiltW = Math.max(2.9, Math.min(4.6, W * 0.46));
    const hiltParts = [
      // 吞口金属箍
      `<rect x="-5.5" y="${fmtN(-hiltW * 1.15)}" width="4.2" height="${fmtN(hiltW * 2.3)}" rx="1.0" fill="${fin.accent}"/>`,
      // 剑柄主干（墨色微收腰）
      `<path d="M-5.2 ${fmtN(-hiltW)} L${fmtN(-hiltLen)} ${fmtN(-hiltW * 0.84)} L${fmtN(-hiltLen)} ${fmtN(hiltW * 0.84)} L-5.2 ${fmtN(hiltW)}Z" fill="${fin.dark}"/>`,
    ];
    // 交错缠丝菱格纹
    for (let x = -9; x >= -26; x -= 4.2) {
      hiltParts.push(
        `<path d="M${fmtN(x)} ${fmtN(-hiltW * 0.78)} L${fmtN(x - 2.6)} ${fmtN(hiltW * 0.78)}" stroke="${PAPER_LIT}" stroke-width="${isOrb ? 1.25 : 0.85}" stroke-linecap="round" stroke-opacity="0.82"/>`,
        `<path d="M${fmtN(x - 2.6)} ${fmtN(-hiltW * 0.78)} L${fmtN(x)} ${fmtN(hiltW * 0.78)}" stroke="${fin.accent}" stroke-width="${isOrb ? 0.95 : 0.65}" stroke-linecap="round" stroke-opacity="0.72"/>`
      );
    }

    // 剑首 4 形制
    const px = -hiltLen;
    let tailMinX = px - 9;
    let tailMaxY = hiltW + 6;
    if (cfg.pommel_style === 'tassel') {
      tailMinX = isOrb ? px - 14 : px - 22;
      tailMaxY = isOrb ? 14 : 18;
      hiltParts.push(
        `<circle cx="${fmtN(px - 2.6)}" cy="0" r="${fmtN(hiltW * 1.15)}" fill="${fin.dark}" stroke="${PAPER_LIT}" stroke-width="${isOrb ? 1.0 : 0.7}"/>`,
        `<circle cx="${fmtN(px - 2.6)}" cy="0" r="${fmtN(hiltW * 0.45)}" fill="${fin.accent}"/>`,
        // 飘逸书法丝绸剑穗（三缕主次墨彩流苏）
        `<path d="M${fmtN(px - 5.2)} 0.6 C${fmtN(px - 10.5)} 3.2 ${fmtN(px - 14.5)} 9.4 ${fmtN(px - 21.5)} 12.2 C${fmtN(px - 16.0)} 13.8 ${fmtN(px - 11.2)} 10.6 ${fmtN(px - 6.8)} 5.0Z" fill="${fin.accent}" fill-opacity="0.86"/>`,
        `<path d="M${fmtN(px - 5.2)} 0.2 C${fmtN(px - 12.0)} 1.2 ${fmtN(px - 16.8)} 5.6 ${fmtN(px - 22.8)} 6.8" stroke="${fin.accent}" stroke-width="${isOrb ? 1.8 : 1.25}" stroke-linecap="round" stroke-opacity="0.82"/>`,
        `<path d="M${fmtN(px - 4.8)} 1.6 C${fmtN(px - 9.0)} 6.8 ${fmtN(px - 11.4)} 12.8 ${fmtN(px - 15.6)} 15.8" stroke="${fin.dark}" stroke-width="${isOrb ? 1.3 : 0.95}" stroke-linecap="round" stroke-opacity="0.56"/>`
      );
    } else if (cfg.pommel_style === 'ring') {
      tailMinX = px - 14;
      hiltParts.push(
        `<circle cx="${fmtN(px - 6.8)}" cy="0" r="6.0" stroke="${fin.dark}" stroke-width="${isOrb ? 2.8 : 2.15}"/>`,
        `<circle cx="${fmtN(px - 6.8)}" cy="0" r="4.5" stroke="${PAPER_LIT}" stroke-width="${isOrb ? 0.9 : 0.65}" stroke-opacity="0.62"/>`,
        `<circle cx="${fmtN(px - 1.2)}" cy="0" r="2.1" fill="${fin.accent}"/>`
      );
    } else if (cfg.pommel_style === 'jade') {
      tailMinX = px - 13;
      hiltParts.push(
        `<circle cx="${fmtN(px - 5.2)}" cy="0" r="5.6" fill="${fin.wash}" fill-opacity="0.22"/>`,
        `<circle cx="${fmtN(px - 5.2)}" cy="0" r="4.6" fill="${PAPER_LIT}" stroke="${fin.dark}" stroke-width="${isOrb ? 1.7 : 1.25}"/>`,
        `<path d="M${fmtN(px - 7.6)} -1.8 C${fmtN(px - 6.2)} -3.4 ${fmtN(px - 3.8)} -3.2 ${fmtN(px - 2.8)} -1.6" stroke="${fin.accent}" stroke-width="${isOrb ? 1.3 : 0.95}" stroke-linecap="round"/>`,
        `<circle cx="${fmtN(px - 6.2)}" cy="-1.2" r="1.05" fill="#ffffff"/>`
      );
    } else {
      // bead: 玄铁八角镇重剑首
      tailMinX = px - 13;
      hiltParts.push(
        `<polygon points="${fmtN(px - 10.8)},-2.4 ${fmtN(px - 8.2)},-5.0 ${fmtN(px - 3.2)},-5.0 ${fmtN(px - 0.6)},-2.4 ${fmtN(px - 0.6)},2.4 ${fmtN(px - 3.2)},5.0 ${fmtN(px - 8.2)},5.0 ${fmtN(px - 10.8)},2.4" fill="${fin.dark}" stroke="${fin.dark}" stroke-width="0.9"/>`,
        `<path d="M${fmtN(px - 8.8)} -2.0 L${fmtN(px - 3.4)} -2.0 L${fmtN(px - 2.2)} 0" stroke="${fin.light}" stroke-width="${isOrb ? 1.3 : 0.9}" stroke-linecap="round" stroke-opacity="0.72"/>`,
        `<circle cx="${fmtN(px - 5.7)}" cy="0" r="1.8" fill="${fin.accent}"/>`
      );
    }

    // 计算精准包围盒以供所有模式无裁切自动居中
    let minY = -gH - 2;
    let maxY = Math.max(gH + 2, tailMaxY);
    for (let i = 0; i < upperPts.length; i++) {
      if (upperPts[i][1] - 2 < minY) minY = upperPts[i][1] - 2;
      if (lowerPts[i][1] + 2 > maxY) maxY = lowerPts[i][1] + 2;
    }

    return {
      fin,
      L,
      W,
      minX: tailMinX,
      maxX: L + 3,
      minY,
      maxY,
      tipX: spineX(1.0),
      tipY: spineY(1.0),
      swordMarkup: hiltParts.join('') + bladeParts.join('') + guardParts.join(''),
    };
  }

  function customSwordSvg(spec = {}, opts = {}) {
    const cfg = normalizeCustomSwordSpec(spec);
    const o = (opts && typeof opts === 'object') ? opts : {};
    const mode = o.mode === 'orb' || o.mode === 'card' ? o.mode : 'blueprint';
    const isOrb = mode === 'orb';
    const built = buildCustomSwordParts(cfg, isOrb);
    const { fin, L, W, minX, maxX, minY, maxY, tipX, tipY, swordMarkup } = built;
    const spanX = Math.max(40, maxX - minX);
    const spanY = Math.max(24, maxY - minY);
    const midX = (minX + maxX) * 0.5;
    const midY = (minY + maxY) * 0.5;
    const aria = escapeAttr(o.label || cfg.name || `自定义灵剑 · ${fin.label}`);

    if (mode === 'orb') {
      // 左下角 48×48 圆形本命剑徽章（-45° 斜势出鞘 + 书法飞白剑气弯弧）
      const s = Math.min(36.2 / spanX, 24.0 / spanY);
      return [
        `<svg class="ink-sword-orb-svg ink-custom-sword-orb" viewBox="0 0 48 48" width="38" height="38" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${aria}">`,
        // sw40 泼墨团底 + 枯笔扫锋
        inkBlotBackdrop(25.0, 24.6, 15.2, inkSeed(cfg.ink_finish + cfg.blade_style), INK_WASH, 0.075, { specks: 4 }),
        drySwipe(9.6, 38.6, 38.4, 33.6, 3.2, INK_DARK, 0.18),
        // 书法飞白剑气弯弧
        `<path d="M8.4 29.8C10.2 16.4 21.0 8.0 35.6 8.4C24.8 11.4 15.6 18.8 11.6 28.6C10.6 31.0 8.0 31.6 8.4 29.8Z" fill="${fin.wash}" fill-opacity="0.24"/>`,
        `<path d="M11.0 26.4C14.6 16.6 22.8 11.0 33.6 10.0" stroke="${fin.accent}" stroke-width="1.05" stroke-linecap="round" stroke-opacity="0.52"/>`,
        `<circle cx="24" cy="24" r="18.6" stroke="${fin.accent}" stroke-width="0.85" stroke-dasharray="5 3.6" stroke-opacity="0.38"/>`,
        `<g transform="translate(24 24) rotate(-45) scale(${fmtN(s)}) translate(${fmtN(-midX)} ${fmtN(-midY)})">${swordMarkup}</g>`,
        `</svg>`,
      ].join('');
    }

    if (mode === 'card') {
      // 修行卡紧凑横式剑图 (160×44)
      const s = Math.min(136 / spanX, 34 / spanY);
      const tx = 80 - midX * s;
      const ty = 22 - midY * s;
      return [
        `<svg class="ink-custom-sword-svg ink-custom-sword-card" viewBox="0 0 160 44" width="160" height="44" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${aria}">`,
        `<path d="M12 29 C46 21 104 19 148 15 C118 22 68 27 16 32Z" fill="${fin.wash}" fill-opacity="0.14"/>`,
        `<path d="M8 22H152" stroke="${fin.dark}" stroke-width="0.5" stroke-dasharray="2.5 3.5" stroke-opacity="0.16"/>`,
        `<g transform="translate(${fmtN(tx)} ${fmtN(ty)}) scale(${fmtN(s)})">${swordMarkup}</g>`,
        `</svg>`,
      ].join('');
    }

    // 默认 'blueprint' 模式：240×96 博物馆级水墨铸剑图谱
    const s = Math.min(188 / spanX, 60 / spanY);
    const tx = 115 - midX * s;
    const ty = 50 - midY * s;
    const guardScrX = tx;
    const tipScrX = tx + tipX * s;
    const tipScrY = ty + tipY * s;
    const dimY = 14.5;
    const calX = Math.max(18, Math.min(200, guardScrX + Math.min(28, L * 0.24) * s));
    const calHalf = W * s;
    const sealChar = escapeAttr(cfg.seal || fin.seal || '剑');
    const lenRatio = `${Math.round(cfg.blade_len * 100)}%`;

    return [
      `<svg class="ink-custom-sword-svg ink-custom-sword-blueprint" viewBox="0 0 240 96" width="240" height="96" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${aria}">`,
      // 四角工笔图谱角标与淡宣中轴参考线
      `<path d="M8 16V8H16M224 8H232V16M8 80V88H16M224 88H232V80" stroke="${fin.dark}" stroke-width="0.9" stroke-opacity="0.28"/>`,
      `<path d="M14 ${fmtN(ty)}H226" stroke="${fin.dark}" stroke-width="0.55" stroke-dasharray="3 3.5" stroke-opacity="0.18"/>`,
      `<path d="M${fmtN(guardScrX)} 12V84" stroke="${fin.dark}" stroke-width="0.55" stroke-dasharray="2.2 3.2" stroke-opacity="0.20"/>`,
      // 顶部刃长建筑尺寸标尺线（随 blade_len 动态联动）
      `<path d="M${fmtN(guardScrX)} ${fmtN(dimY)}H${fmtN(tipScrX)}" stroke="${fin.accent}" stroke-width="0.7" stroke-opacity="0.46"/>`,
      `<path d="M${fmtN(guardScrX)} ${fmtN(dimY - 3)}V${fmtN(dimY + 3)}M${fmtN(tipScrX)} ${fmtN(dimY - 3)}V${fmtN(dimY + 3)}" stroke="${fin.accent}" stroke-width="0.85" stroke-opacity="0.55"/>`,
      `<path d="M${fmtN(tipScrX)} ${fmtN(dimY + 4)}V${fmtN(tipScrY - 4)}" stroke="${fin.dark}" stroke-width="0.5" stroke-dasharray="1.8 2.6" stroke-opacity="0.22"/>`,
      `<text x="${fmtN((guardScrX + tipScrX) * 0.5)}" y="11.2" text-anchor="middle" font-size="7.2" fill="${fin.accent}" fill-opacity="0.72" font-family="serif">刃长 ${lenRatio}</text>`,
      // 剑身刃宽游标刻度（随 blade_width 动态联动）
      `<path d="M${fmtN(calX)} ${fmtN(ty - calHalf - 6)}V${fmtN(ty - calHalf - 1.5)}M${fmtN(calX)} ${fmtN(ty + calHalf + 1.5)}V${fmtN(ty + calHalf + 6)}" stroke="${fin.accent}" stroke-width="0.75" stroke-opacity="0.46"/>`,
      `<path d="M${fmtN(calX - 2.4)} ${fmtN(ty - calHalf - 2)}H${fmtN(calX + 2.4)}M${fmtN(calX - 2.4)} ${fmtN(ty + calHalf + 2)}H${fmtN(calX + 2.4)}" stroke="${fin.accent}" stroke-width="0.75" stroke-opacity="0.52"/>`,
      // 水墨剑气宽笔底晕
      `<path d="M22 68 C74 58 148 54 214 46 C172 60 102 68 28 74Z" fill="${fin.wash}" fill-opacity="0.11"/>`,
      // 参数化本命灵剑主体
      `<g transform="translate(${fmtN(tx)} ${fmtN(ty)}) scale(${fmtN(s)})">${swordMarkup}</g>`,
      // 右下角金石落款印章
      `<rect x="211" y="69" width="17" height="17" rx="2.2" fill="${fin.accent}" fill-opacity="0.12" stroke="${fin.accent}" stroke-width="1.25" stroke-opacity="0.88"/>`,
      `<rect x="213.2" y="71.2" width="12.6" height="12.6" rx="1.2" stroke="${fin.accent}" stroke-width="0.55" stroke-opacity="0.55"/>`,
      `<text x="219.5" y="81.2" text-anchor="middle" font-size="10.2" font-weight="700" fill="${fin.accent}" fill-opacity="0.92" font-family="Songti SC, STSong, SimSun, serif">${sealChar}</text>`,
      `</svg>`,
    ].join('');
  }

  /* 伴身本命飞剑水墨徽章 SVG（按境界 0..6 阶演化：古剑出鞘 → 青霜灵剑 → 太虚凝剑 → 化形仙剑）
     彻底替代纯文字“胚/剑/识”，以工笔写意飞剑 + 飞白剑弧 + 剑穗呈现剑道意境；
     若传入 customSword，则直接委托 customSwordSvg(..., { mode: 'orb' }) 呈现玩家自铸飞剑！ */
  function swordOrbSvg(realmStage = 0, forgeLv = 0, label = '', customSword = null) {
    if (customSword && typeof customSword === 'object') {
      const aria = label || (forgeLv > 0 ? `本命飞剑 +${forgeLv}` : '本命飞剑');
      return customSwordSvg(customSword, { mode: 'orb', label: aria });
    }
    const st = Math.max(0, Math.min(6, Math.floor(Number(realmStage) || 0)));
    const paletteRaw = [
      { accent: '#2b3331', wash: '#5c6460', gem: '#6f6a5e' }, // 0 凡胎 · 墨铁古剑
      { accent: '#255d4f', wash: '#3f7f6f', gem: '#255d4f' }, // 1 炼体 · 青霜灵剑
      { accent: '#2e5077', wash: '#4e749f', gem: '#2e5077' }, // 2 炼气 · 太虚灵剑
      { accent: '#255d4f', wash: '#3f7f6f', gem: '#8a611c' }, // 3 筑基 · 青莲御剑
      { accent: '#8a611c', wash: '#b2873a', gem: '#8a611c' }, // 4 凝丹 · 金芒仙剑
      { accent: '#7a2f27', wash: '#b24b3e', gem: '#9e3026' }, // 5 元婴 · 赤霄神剑
      { accent: '#1f1d1a', wash: '#8a611c', gem: '#9e3026' }, // 6 化神 · 鸿蒙道剑
    ][st];
    // sw40 墨分五色：法器矿色向松烟墨收 30%，保留境界辨识
    const palette = { accent: inkMixHex(paletteRaw.accent, 0.3), wash: inkMixHex(paletteRaw.wash, 0.3), gem: inkMixHex(paletteRaw.gem, 0.22) };
    const aria = escapeAttr(label || (forgeLv > 0 ? `本命飞剑 +${forgeLv}` : '本命飞剑'));
    const halo = st >= 2
      ? `<circle cx="24" cy="24" r="18.2" stroke="${palette.accent}" stroke-width="0.9" stroke-dasharray="5 3.5" stroke-opacity="0.42"/>`
      : '';
    const extraAura = st >= 3
      ? `<path d="M10.5 34.5C15.5 39.2 26.8 40.4 35.8 33.8" stroke="${palette.wash}" stroke-width="1.25" stroke-linecap="round" stroke-opacity="0.45"/>`
      : '';
    return [
      `<svg class="ink-sword-orb-svg" viewBox="0 0 48 48" width="38" height="38" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${aria}">`,
      // sw40 泼墨团底 + 枯笔扫锋
      inkBlotBackdrop(25.0, 24.6, 15.2, 2.1 + st * 0.73, INK_WASH, 0.075, { specks: 4 }),
      drySwipe(9.6, 38.6, 38.4, 33.6, 3.2, INK_DARK, 0.20),
      // 淡墨飞白剑气弯弧
      `<path d="M8.8 29.5C10.5 16.5 21.2 8.2 35.4 8.6C24.8 11.4 15.8 18.6 11.8 28.4C10.8 30.8 8.4 31.4 8.8 29.5Z" fill="${palette.wash}" fill-opacity="0.22"/>`,
      `<path d="M11.2 26.2C14.8 16.6 22.8 11.2 33.2 10.2" stroke="${palette.accent}" stroke-width="1.0" stroke-linecap="round" stroke-opacity="0.44"/>`,
      halo,
      extraAura,
      // 菱脊水墨剑身（斜指向右上，凌厉出鞘势）
      `<path d="M38.2 9.4L34.4 17.8L21.4 30.8L17.2 26.6L30.2 13.6L38.2 9.4Z" fill="${INK_DARK}" fill-opacity="0.92" stroke="${INK_DARK}" stroke-width="1.15" stroke-linejoin="round"/>`,
      // 宣白留白剑脊与锋刃高光
      `<path d="M36.0 11.6L20.0 27.6" stroke="${PAPER_LIT}" stroke-width="1.35" stroke-linecap="round" stroke-opacity="0.92"/>`,
      `<path d="M35.2 13.8L29.6 19.4" stroke="${palette.accent}" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.72"/>`,
      // 云纹剑格（护手）
      `<path d="M14.4 23.6C16.2 24.4 18.4 26.4 20.4 28.4C22.2 30.2 23.6 31.8 24.4 33.6C22.4 33.4 20.6 32.0 18.6 30.0C16.6 28.0 15.0 26.0 14.4 23.6Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.35" stroke-linejoin="round"/>`,
      // 剑格灵晶
      `<circle cx="19.4" cy="28.6" r="2.0" fill="${palette.gem}" stroke="${INK_DARK}" stroke-width="0.8"/>`,
      // 缠丝剑柄与圆首
      `<path d="M17.2 30.8L11.6 36.4" stroke="${INK_DARK}" stroke-width="3.0" stroke-linecap="round"/>`,
      `<path d="M16.6 31.4L12.2 35.8" stroke="${PAPER_LIT}" stroke-width="0.9" stroke-dasharray="1.6 1.8" stroke-linecap="round" stroke-opacity="0.85"/>`,
      `<circle cx="10.8" cy="37.2" r="2.0" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.2"/>`,
      // 飘逸墨韵剑穗
      `<path d="M10.4 38.8C11.4 41.2 13.8 42.2 16.6 41.4" stroke="${palette.gem}" stroke-width="1.3" stroke-linecap="round" stroke-opacity="0.88"/>`,
      `<path d="M9.6 39.2C8.8 41.6 9.8 43.2 12.2 43.4" stroke="${INK_MID}" stroke-width="1.0" stroke-linecap="round" stroke-opacity="0.58"/>`,
      `</svg>`,
    ].join('');
  }

  /* ==========================================================================
     极简水墨 UI 图标库 uiSvg(kind, tone = 'ink')
     28×28 视图、默认 20×20 渲染：浓墨书法骨线 + 矿色淡彩微点/晕染，按 kind|tone 缓存
     ========================================================================== */
  // sw40：功能矿色整体降饱和 ~25%，朱砂仅留给 red（印章 / 警示）
  const UI_TONES = {
    ink: '#1f1d1a',
    jade: inkMixHex('#255d4f', 0.25),
    gold: inkMixHex('#8a611c', 0.25),
    red: INK_CINNABAR,
    blue: inkMixHex('#2e5077', 0.25),
    muted: '#6f6b63',
  };

  const UI_DRAWERS = {
    // 1. 境界/渡劫：三重飞檐宝塔 + 天劫电弧与莲座印
    realm(ink, c) {
      return [
        `<path d="M9.0 12.0C9.0 8.6 11.2 6.2 14.0 6.2C16.8 6.2 19.0 8.6 19.0 12.0Z" fill="${c}" fill-opacity="0.16"/>`,
        `<path d="M14.0 3.6V6.4M9.2 10.8C11.4 9.8 12.8 8.4 14.0 6.6C15.2 8.4 16.6 9.8 18.8 10.8" stroke="${ink}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<path d="M7.2 15.8C9.8 14.8 11.8 13.4 14.0 12.2C16.2 13.4 18.2 14.8 20.8 15.8" stroke="${ink}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<path d="M5.2 20.8C8.2 19.6 11.2 18.4 14.0 17.4C16.8 18.4 19.8 19.6 22.8 20.8" stroke="${ink}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<path d="M10.6 11.0V13.8M17.4 11.0V13.8M9.2 16.0V18.8M18.8 16.0V18.8M7.6 23.6C10.6 22.2 17.4 22.2 20.4 23.6" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>`,
        `<path d="M21.4 4.8L19.4 7.6H21.4L19.8 10.4" stroke="${c}" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<circle cx="14.0" cy="21.2" r="1.45" fill="${c}"/>`,
      ].join('');
    },

    // 2. 淬剑/锻造：重锤铁砧 + 淬火灵焰与火星
    forge(ink, c) {
      return [
        `<path d="M17.8 4.2C20.2 6.8 20.4 9.8 18.4 12.0C17.2 13.2 15.6 12.6 15.8 10.8C14.2 11.8 13.8 9.2 15.4 7.2C16.2 6.2 17.0 5.2 17.8 4.2Z" fill="${c}" fill-opacity="0.22" stroke="${c}" stroke-width="1.35" stroke-linejoin="round"/>`,
        `<path d="M5.6 9.8L9.6 5.8L13.0 9.2L9.0 13.2Z" fill="${ink}"/>`,
        `<path d="M10.8 11.2L14.2 14.6" stroke="${ink}" stroke-width="1.9" stroke-linecap="round"/>`,
        `<path d="M4.2 17.2H23.2L20.4 20.4H18.4L20.2 23.8H8.6L10.4 20.4H7.6C5.6 20.4 4.2 19.0 4.2 17.2Z" fill="${PAPER_LIT}" stroke="${ink}" stroke-width="1.7" stroke-linejoin="round"/>`,
        `<path d="M14.2 17.2H18.4" stroke="${c}" stroke-width="1.35" stroke-linecap="round"/>`,
        `<circle cx="22.4" cy="11.2" r="1.25" fill="${c}"/>`,
      ].join('');
    },

    // 3. 剑意：飞白斩月剑气弧
    intent(ink, c) {
      return [
        `<path d="M5.2 21.8C6.6 12.8 13.6 6.4 23.4 5.4C17.2 8.2 11.6 13.6 8.4 21.6C7.6 23.2 5.0 23.2 5.2 21.8Z" fill="${c}" fill-opacity="0.24"/>`,
        `<path d="M5.2 22.2C7.4 13.0 14.4 6.6 23.6 5.4C18.6 9.6 14.0 15.4 10.8 22.8C9.0 22.0 6.8 22.0 5.2 22.2Z" fill="${ink}"/>`,
        `<path d="M8.6 18.6C11.4 13.0 15.6 9.2 20.8 7.2" stroke="${PAPER_LIT}" stroke-width="1.2" stroke-linecap="round"/>`,
        `<path d="M14.4 22.8C17.4 18.8 20.4 16.0 24.0 14.4" stroke="${c}" stroke-width="1.5" stroke-linecap="round"/>`,
        `<circle cx="21.6" cy="20.4" r="1.6" fill="${c}"/>`,
      ].join('');
    },

    // 4. 剑篆/符箓：古道灵符简 + 雷纹朱印
    rune(ink, c) {
      return [
        `<path d="M9.6 3.6H18.4L20.0 5.4V24.4H8.0V5.4Z" fill="${PAPER_LIT}" stroke="${ink}" stroke-width="1.7" stroke-linejoin="round"/>`,
        `<rect x="9.6" y="5.6" width="8.8" height="3.2" rx="0.8" fill="${c}" fill-opacity="0.22"/>`,
        `<path d="M11.2 7.2H16.8M14.0 9.4V11.2L11.2 13.2L16.6 15.2L11.6 17.6L16.2 19.2" stroke="${ink}" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<rect x="11.8" y="20.2" width="4.4" height="2.8" rx="0.6" fill="${c}"/>`,
      ].join('');
    },

    // 5. 飞剑化形/进化：展翼飞剑破云直上
    evolution(ink, c) {
      return [
        `<path d="M12.2 14.8C8.4 13.8 5.2 11.4 3.6 8.2C7.0 8.8 10.0 10.4 12.4 12.6M15.8 14.8C19.6 13.8 22.8 11.4 24.4 8.2C21.0 8.8 18.0 10.4 15.6 12.6" fill="${c}" fill-opacity="0.20" stroke="${ink}" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<path d="M14.0 3.2L16.2 7.6V17.4H11.8V7.6Z" fill="${ink}"/>`,
        `<path d="M14.0 5.8V16.2" stroke="${PAPER_LIT}" stroke-width="1.05" stroke-linecap="round"/>`,
        `<path d="M9.6 17.6H18.4M14.0 17.6V23.2" stroke="${ink}" stroke-width="1.8" stroke-linecap="round"/>`,
        `<path d="M5.4 23.2C7.2 21.4 9.6 21.4 11.0 22.8M17.0 22.8C18.4 21.4 20.8 21.4 22.6 23.2" stroke="${c}" stroke-width="1.45" stroke-linecap="round"/>`,
        `<circle cx="14.0" cy="17.6" r="1.5" fill="${c}"/>`,
      ].join('');
    },

    // 6. 聚灵阵：八角八卦阵框 + 向心聚灵涡
    array_juling(ink, c) {
      return [
        `<polygon points="10.2,4.0 17.8,4.0 24.0,10.2 24.0,17.8 17.8,24.0 10.2,24.0 4.0,17.8 4.0,10.2" fill="${c}" fill-opacity="0.12" stroke="${ink}" stroke-width="1.65" stroke-linejoin="round"/>`,
        `<path d="M12.2 6.8H15.8M12.2 21.2H15.8M6.8 12.2V15.8M21.2 12.2V15.8" stroke="${ink}" stroke-width="1.35" stroke-linecap="round"/>`,
        `<path d="M14.0 9.6C16.8 9.6 18.6 11.8 18.2 14.4C17.8 16.8 15.6 18.2 13.2 17.8C11.2 17.4 10.0 15.6 10.6 13.8C11.0 12.4 12.4 11.8 13.6 12.2" stroke="${c}" stroke-width="1.5" stroke-linecap="round"/>`,
        `<circle cx="14.0" cy="14.0" r="1.65" fill="${c}"/>`,
      ].join('');
    },

    // 7. 生金阵：外圆内方古金泉 + 四极阵枢
    array_shengjin(ink, c) {
      return [
        `<path fill-rule="evenodd" d="M14.0 5.2A8.8 8.8 0 1 0 14.0 22.8A8.8 8.8 0 1 0 14.0 5.2ZM10.8 10.8H17.2V17.2H10.8Z" fill="${c}" fill-opacity="0.22"/>`,
        `<circle cx="14.0" cy="14.0" r="8.8" stroke="${ink}" stroke-width="1.75"/>`,
        `<rect x="10.8" y="10.8" width="6.4" height="6.4" stroke="${ink}" stroke-width="1.65" stroke-linejoin="round"/>`,
        `<path d="M14.0 2.8V5.2M14.0 22.8V25.2M2.8 14.0H5.2M22.8 14.0H25.2" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>`,
        `<circle cx="14.0" cy="14.0" r="1.2" fill="${c}"/>`,
      ].join('');
    },

    // 8. 剑意阵：环光双墨剑交锋
    array_jianyi(ink, c) {
      return [
        `<path d="M7.2 6.8C10.8 4.0 17.2 4.0 20.8 6.8M20.8 21.2C17.2 24.0 10.8 24.0 7.2 21.2" stroke="${c}" stroke-width="1.45" stroke-linecap="round" stroke-opacity="0.76"/>`,
        `<path d="M6.8 6.8L20.4 20.4M21.2 6.8L7.6 20.4" stroke="${ink}" stroke-width="1.95" stroke-linecap="round"/>`,
        `<path d="M17.2 20.8L20.8 17.2M7.2 17.2L10.8 20.8" stroke="${ink}" stroke-width="1.65" stroke-linecap="round"/>`,
        `<path d="M6.8 6.8L10.2 7.8M21.2 6.8L17.8 7.8" stroke="${ink}" stroke-width="1.35" stroke-linecap="round"/>`,
        `<circle cx="14.0" cy="13.6" r="2.1" fill="${PAPER_LIT}" stroke="${c}" stroke-width="1.5"/>`,
        `<circle cx="14.0" cy="13.6" r="0.9" fill="${c}"/>`,
      ].join('');
    },

    // 9. 采灵阵：阵环之内青叶灵草吐露
    array_cailing(ink, c) {
      return [
        `<path d="M5.4 18.8C3.8 14.6 5.0 9.4 8.8 6.6M22.6 18.8C24.2 14.6 23.0 9.4 19.2 6.6" stroke="${ink}" stroke-width="1.5" stroke-linecap="round" stroke-opacity="0.72"/>`,
        `<path d="M7.8 22.4C11.2 21.0 16.8 21.0 20.2 22.4M14.0 21.4V10.6" stroke="${ink}" stroke-width="1.7" stroke-linecap="round"/>`,
        `<path d="M14.0 17.6C10.4 17.2 8.2 14.8 8.4 11.6C11.4 11.8 13.6 14.2 14.0 17.6Z" fill="${c}" fill-opacity="0.28" stroke="${ink}" stroke-width="1.55" stroke-linejoin="round"/>`,
        `<path d="M14.0 16.0C17.6 15.6 19.8 13.2 19.6 10.0C16.6 10.2 14.4 12.6 14.0 16.0Z" fill="${c}" fill-opacity="0.28" stroke="${ink}" stroke-width="1.55" stroke-linejoin="round"/>`,
        `<circle cx="14.0" cy="7.6" r="2.0" fill="${c}"/>`,
        `<circle cx="13.5" cy="7.1" r="0.6" fill="${PAPER_LIT}"/>`,
      ].join('');
    },

    // 10. 护法阵：六棱玄墨护盾 + 镇印菱符
    array_hufa(ink, c) {
      return [
        `<path d="M14.0 3.6L22.2 7.4V15.4C22.2 19.8 18.6 22.8 14.0 24.6C9.4 22.8 5.8 19.8 5.8 15.4V7.4Z" fill="${c}" fill-opacity="0.16" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>`,
        `<path d="M14.0 6.8V20.6M9.6 11.4L14.0 9.2L18.4 11.4M10.2 15.8L14.0 18.0L17.8 15.8" stroke="${ink}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<polygon points="14.0,11.0 16.4,13.4 14.0,15.8 11.6,13.4" fill="${c}"/>`,
      ].join('');
    },

    // 11. 剑灵：灵气浮影环绕悬空小灵剑
    soul(ink, c) {
      return [
        `<path d="M7.2 22.6C5.6 18.8 7.0 14.4 10.4 12.2C7.8 15.6 8.2 19.4 11.2 21.4C14.8 23.6 20.6 22.0 22.2 17.6C23.0 15.2 22.2 12.6 20.6 10.8" fill="${c}" fill-opacity="0.16" stroke="${c}" stroke-width="1.45" stroke-linecap="round"/>`,
        `<path d="M19.8 5.4L17.6 10.8L12.0 16.4L9.6 14.0L15.2 8.4Z" fill="${ink}"/>`,
        `<path d="M18.2 7.0L11.4 13.8" stroke="${PAPER_LIT}" stroke-width="1.05" stroke-linecap="round"/>`,
        `<path d="M8.6 13.0L13.0 17.4M10.4 15.6L7.6 18.4" stroke="${ink}" stroke-width="1.7" stroke-linecap="round"/>`,
        `<circle cx="20.4" cy="16.4" r="1.7" fill="${c}"/>`,
      ].join('');
    },

    // 12. 灵田：层叠梯田垄纹 + 双株灵芽
    farm(ink, c) {
      return [
        `<path d="M5.0 18.6C10.0 17.0 18.0 17.0 23.0 18.6L21.4 23.6C16.8 22.4 11.2 22.4 6.6 23.6Z" fill="${c}" fill-opacity="0.15"/>`,
        `<path d="M4.2 18.2C9.2 16.4 18.8 16.4 23.8 18.2M4.8 21.2C9.8 19.6 18.2 19.6 23.2 21.2M6.8 24.0C11.0 22.8 17.0 22.8 21.2 24.0" stroke="${ink}" stroke-width="1.65" stroke-linecap="round"/>`,
        `<path d="M10.2 16.8V10.6M10.2 13.2C8.0 12.8 6.8 11.2 7.2 9.4C9.0 9.6 10.0 11.2 10.2 13.2Z" stroke="${ink}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<path d="M17.8 16.8V9.2M17.8 12.4C20.0 12.0 21.2 10.4 20.8 8.6C19.0 8.8 18.0 10.4 17.8 12.4Z" stroke="${ink}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<circle cx="10.2" cy="8.4" r="1.65" fill="${c}"/>`,
        `<circle cx="17.8" cy="7.0" r="1.8" fill="${c}"/>`,
      ].join('');
    },

    // 13. 炼丹：三足古鼎丹炉 + 袅袅丹雾
    alchemy(ink, c) {
      return [
        `<path d="M11.6 8.4C10.6 6.8 12.6 5.6 11.8 3.8M16.4 8.2C15.6 6.6 17.4 5.4 16.6 3.6" stroke="${c}" stroke-width="1.4" stroke-linecap="round"/>`,
        `<path d="M7.6 11.6C5.6 11.6 5.4 14.4 7.4 14.8M20.4 11.6C22.4 11.6 22.6 14.4 20.6 14.8" stroke="${ink}" stroke-width="1.55" stroke-linecap="round"/>`,
        `<path d="M8.4 11.2H19.6C20.6 15.8 18.4 19.8 14.0 19.8C9.6 19.8 7.4 15.8 8.4 11.2Z" fill="${c}" fill-opacity="0.18" stroke="${ink}" stroke-width="1.75" stroke-linejoin="round"/>`,
        `<path d="M7.4 11.2H20.6M10.2 19.4L8.6 24.0M14.0 19.8V24.2M17.8 19.4L19.4 24.0" stroke="${ink}" stroke-width="1.75" stroke-linecap="round"/>`,
        `<circle cx="14.0" cy="15.4" r="1.85" fill="${c}"/>`,
      ].join('');
    },

    // 14. 金丹：浑圆仙丹 + 灵晕环轨与月牙光
    pill(ink, c) {
      return [
        `<path d="M5.4 18.4C4.2 15.4 6.8 11.4 11.4 9.0M22.6 9.6C23.8 12.6 21.2 16.6 16.6 19.0" stroke="${c}" stroke-width="1.35" stroke-linecap="round" stroke-opacity="0.78"/>`,
        `<circle cx="14.0" cy="14.0" r="7.4" fill="${c}" fill-opacity="0.24" stroke="${ink}" stroke-width="1.8"/>`,
        `<circle cx="14.6" cy="14.6" r="3.4" fill="${c}" fill-opacity="0.42"/>`,
        `<path d="M9.8 12.2C10.4 10.2 12.0 9.0 14.0 8.8" stroke="${PAPER_LIT}" stroke-width="1.7" stroke-linecap="round"/>`,
        `<circle cx="19.8" cy="7.2" r="1.2" fill="${c}"/>`,
      ].join('');
    },

    // 15. 锁印：古风宫殿横锁 + 中央封印
    lock(ink, c) {
      return [
        `<path d="M9.6 12.2V8.8C9.6 6.2 11.6 4.4 14.0 4.4C16.4 4.4 18.4 6.2 18.4 8.8V12.2" stroke="${ink}" stroke-width="1.8" stroke-linecap="round"/>`,
        `<path d="M5.8 12.2H22.2V22.0C22.2 22.8 21.6 23.4 20.8 23.4H7.2C6.4 23.4 5.8 22.8 5.8 22.0Z" fill="${c}" fill-opacity="0.16" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>`,
        `<path d="M8.6 12.2V23.4M19.4 12.2V23.4M14.0 17.6V20.4" stroke="${ink}" stroke-width="1.45" stroke-linecap="round"/>`,
        `<circle cx="14.0" cy="16.4" r="1.75" fill="${c}"/>`,
      ].join('');
    },

    // 16. 剑冢：荒古石冢斜插残巨剑
    tomb(ink, c) {
      return [
        `<path d="M6.6 23.6C7.0 18.2 9.4 14.8 13.6 14.6C17.8 14.8 20.4 18.2 21.0 23.6Z" fill="${c}" fill-opacity="0.15" stroke="${ink}" stroke-width="1.75" stroke-linejoin="round"/>`,
        `<path d="M4.2 23.6H23.8" stroke="${ink}" stroke-width="1.75" stroke-linecap="round"/>`,
        `<path d="M19.8 4.4L17.4 10.2L12.6 18.4L10.4 16.8L15.4 8.6Z" fill="${ink}"/>`,
        `<path d="M18.2 6.8L12.4 16.2" stroke="${PAPER_LIT}" stroke-width="1.0" stroke-linecap="round"/>`,
        `<path d="M15.8 6.4L21.4 9.8M18.6 8.1L21.0 4.2" stroke="${ink}" stroke-width="1.8" stroke-linecap="round"/>`,
        `<circle cx="18.6" cy="8.1" r="1.45" fill="${c}"/>`,
        `<path d="M5.4 19.6C7.0 18.6 8.6 18.6 10.0 19.4" stroke="${c}" stroke-width="1.25" stroke-linecap="round"/>`,
      ].join('');
    },

    // 17. 试炼/剑雨：三道斜落飞剑骤雨
    trial(ink, c) {
      return [
        `<path d="M19.2 4.2L11.0 18.6" stroke="${ink}" stroke-width="2.1" stroke-linecap="round"/>`,
        `<path d="M16.2 5.4L20.4 7.8" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>`,
        `<path d="M11.6 4.8L5.6 15.2M23.4 9.6L16.6 21.2" stroke="${ink}" stroke-width="1.7" stroke-linecap="round"/>`,
        `<path d="M9.4 5.8L12.4 7.4M21.0 10.4L24.0 12.2M5.8 22.8C9.8 21.0 16.8 21.0 21.4 23.0" stroke="${c}" stroke-width="1.45" stroke-linecap="round"/>`,
        `<circle cx="10.4" cy="19.6" r="1.45" fill="${c}"/>`,
      ].join('');
    },

    // 18. 奇遇：展卷山海手卷 + 朱印
    adventure(ink, c) {
      return [
        `<rect x="6.4" y="6.8" width="15.2" height="14.4" fill="${PAPER_LIT}" stroke="${ink}" stroke-width="1.65" stroke-linejoin="round"/>`,
        `<rect x="3.8" y="5.0" width="3.0" height="18.0" rx="1.4" fill="${ink}"/>`,
        `<rect x="21.2" y="5.0" width="3.0" height="18.0" rx="1.4" fill="${ink}"/>`,
        `<path d="M7.6 17.2L10.8 12.6L13.6 15.6L16.6 11.8L20.2 17.2Z" fill="${c}" fill-opacity="0.22"/>`,
        `<path d="M7.8 17.2L10.8 12.6L13.6 15.6L16.6 11.8L20.0 17.2" stroke="${ink}" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<rect x="17.0" y="8.4" width="2.8" height="2.8" rx="0.5" fill="${c}"/>`,
      ].join('');
    },

    // 19. 地图/行旅：三折山水堪舆图
    map(ink, c) {
      return [
        `<path d="M4.2 7.2L10.6 5.0L17.4 7.4L23.8 5.2V20.8L17.4 23.0L10.6 20.6L4.2 22.8Z" fill="${PAPER_LIT}" stroke="${ink}" stroke-width="1.7" stroke-linejoin="round"/>`,
        `<path d="M10.6 5.0L17.4 7.4V23.0L10.6 20.6Z" fill="${c}" fill-opacity="0.14"/>`,
        `<path d="M10.6 5.4V20.4M17.4 7.6V22.6" stroke="${ink}" stroke-width="1.2" stroke-opacity="0.55"/>`,
        `<path d="M6.4 17.4C8.4 14.6 12.0 15.8 14.0 13.6C15.8 11.6 18.6 13.4 21.4 11.2" stroke="${c}" stroke-width="1.45" stroke-linecap="round"/>`,
        `<circle cx="19.8" cy="11.8" r="1.6" fill="${c}"/>`,
      ].join('');
    },

    // 20. 熔炼/分解：宽口熔炉漏斗 + 滴落灵液
    junk(ink, c) {
      return [
        `<path d="M5.2 6.8H22.8L16.6 15.0V19.6L11.4 17.8V15.0Z" fill="${c}" fill-opacity="0.18" stroke="${ink}" stroke-width="1.75" stroke-linejoin="round"/>`,
        `<path d="M4.6 6.8H23.4" stroke="${ink}" stroke-width="1.9" stroke-linecap="round"/>`,
        `<path d="M10.2 10.6H17.8" stroke="${ink}" stroke-width="1.3" stroke-linecap="round" stroke-opacity="0.65"/>`,
        `<path d="M14.0 20.4C15.2 22.0 15.6 23.4 14.0 24.4C12.4 23.4 12.8 22.0 14.0 20.4Z" fill="${c}"/>`,
        `<path d="M7.6 21.8C8.8 23.2 10.6 23.8 12.0 23.8M20.4 21.8C19.2 23.2 17.4 23.8 16.0 23.8" stroke="${c}" stroke-width="1.4" stroke-linecap="round"/>`,
      ].join('');
    },

    // 21. 闪电/瞬发：锐利狂草天雷电
    bolt(ink, c) {
      return [
        `<path d="M16.8 4.4L8.8 15.4H14.6L12.6 24.2L20.6 13.2H14.8Z" fill="${c}" fill-opacity="0.22"/>`,
        `<path d="M16.0 3.6L7.6 14.8H13.6L11.6 24.4L20.4 12.8H14.4Z" fill="${ink}" stroke="${ink}" stroke-width="1.2" stroke-linejoin="round"/>`,
        `<path d="M14.8 7.0L10.6 13.4H14.8L13.4 20.4" stroke="${c}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>`,
      ].join('');
    },

    // 22. 勾选/达成：顿挫毛笔朱墨勾
    check(ink, c) {
      return [
        `<path d="M7.2 20.8C11.6 22.2 17.2 21.6 21.6 18.8" stroke="${c}" stroke-width="1.5" stroke-linecap="round" stroke-opacity="0.45"/>`,
        `<path d="M5.4 14.8L11.2 20.4L22.6 7.8" stroke="${ink}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<path d="M11.2 20.4L22.6 7.8" stroke="${c}" stroke-width="1.15" stroke-linecap="round" stroke-opacity="0.72"/>`,
        `<circle cx="22.8" cy="7.6" r="1.4" fill="${c}"/>`,
      ].join('');
    },

    // 23. 设置：极简六齿墨轮
    settings(ink, c) {
      return [
        `<path d="M14.0 4.4V7.2M14.0 20.8V23.6M22.3 9.2L19.9 10.6M8.1 17.4L5.7 18.8M22.3 18.8L19.9 17.4M8.1 10.6L5.7 9.2" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>`,
        `<circle cx="14.0" cy="14.0" r="6.4" fill="${c}" fill-opacity="0.14" stroke="${ink}" stroke-width="1.8"/>`,
        `<circle cx="14.0" cy="14.0" r="2.8" fill="${PAPER_LIT}" stroke="${ink}" stroke-width="1.45"/>`,
        `<circle cx="14.0" cy="14.0" r="1.25" fill="${c}"/>`,
      ].join('');
    },

    // 24. 工坊：古石铁砧与悬落重锤水墨图
    craft(ink, c) {
      return [
        drySwipe(4.2, 23.6, 23.8, 22.8, 2.2, ink, 0.16),
        // 挥锤弧影与锻锤
        `<path d="M13.6 5.2C17.2 5.4 20.2 7.4 21.6 10.4" stroke="${c}" stroke-width="1.15" stroke-linecap="round" stroke-dasharray="2.2 2.0" stroke-opacity="0.62"/>`,
        `<path d="M5.4 8.8L9.8 4.6L13.4 8.2L9.0 12.4Z" fill="${ink}" stroke="${ink}" stroke-width="1.05" stroke-linejoin="round"/>`,
        `<path d="M7.2 8.6L9.8 6.1" stroke="${PAPER_LIT}" stroke-width="0.9" stroke-linecap="round" stroke-opacity="0.82"/>`,
        `<path d="M11.2 10.4L15.4 14.6" stroke="${ink}" stroke-width="2.1" stroke-linecap="round"/>`,
        // 稳重铁砧本体
        `<path d="M4.2 16.8H23.6L20.4 20.0H18.4L20.4 23.6H8.6L10.6 20.0H7.8C5.6 20.0 4.2 18.6 4.2 16.8Z" fill="${PAPER_LIT}" stroke="${ink}" stroke-width="1.7" stroke-linejoin="round"/>`,
        `<path d="M10.6 20.0H18.4L19.8 23.2H9.2Z" fill="${c}" fill-opacity="0.22"/>`,
        `<path d="M13.4 16.8H19.4" stroke="${c}" stroke-width="1.4" stroke-linecap="round"/>`,
        `<circle cx="19.6" cy="12.6" r="1.15" fill="${c}"/>`,
        `<circle cx="22.4" cy="14.2" r="0.8" fill="${ink}" fill-opacity="0.65"/>`,
      ].join('');
    },

    // 25. 藏经阁：古卷竹简水墨图
    scripture(ink, c) {
      return [
        // 展开竹简底影与四片竖简
        `<rect x="5.2" y="5.0" width="17.6" height="18.0" rx="1.2" fill="${c}" fill-opacity="0.10"/>`,
        `<rect x="5.4" y="4.8" width="3.8" height="18.4" rx="0.9" fill="${PAPER_LIT}" stroke="${ink}" stroke-width="1.45"/>`,
        `<rect x="10.0" y="4.8" width="3.8" height="18.4" rx="0.9" fill="${PAPER_LIT}" stroke="${ink}" stroke-width="1.45"/>`,
        `<rect x="14.6" y="4.8" width="3.8" height="18.4" rx="0.9" fill="${PAPER_LIT}" stroke="${ink}" stroke-width="1.45"/>`,
        `<rect x="19.2" y="4.8" width="3.6" height="18.4" rx="0.9" fill="${PAPER_LIT}" stroke="${ink}" stroke-width="1.45"/>`,
        // 上下双道编简丝绳
        `<path d="M4.2 8.8H23.8M4.2 19.2H23.8" stroke="${ink}" stroke-width="1.35" stroke-linecap="round"/>`,
        // 简上纵行墨迹笔意
        `<path d="M7.3 11.2V16.8M11.9 10.8V16.2M16.5 11.4V17.0M21.0 11.0V14.8" stroke="${ink}" stroke-width="1.05" stroke-linecap="round" stroke-opacity="0.72"/>`,
        // 卷尾微印
        `<rect x="19.6" y="15.8" width="2.8" height="2.8" rx="0.5" fill="${c}"/>`,
      ].join('');
    },

    // 26. 阵法：八卦阵法图水墨徽
    formation(ink, c) {
      return [
        // 外环八卦八边形阵框
        `<polygon points="10.0,3.6 18.0,3.6 24.4,10.0 24.4,18.0 18.0,24.4 10.0,24.4 3.6,18.0 3.6,10.0" fill="${c}" fill-opacity="0.10" stroke="${ink}" stroke-width="1.6" stroke-linejoin="round"/>`,
        // 四正四隅卦爻短刻
        `<path d="M12.2 6.0H15.8M12.2 22.0H15.8M6.0 12.2V15.8M22.0 12.2V15.8M7.6 8.6L9.2 7.0M20.4 8.6L18.8 7.0M7.6 19.4L9.2 21.0M20.4 19.4L18.8 21.0" stroke="${ink}" stroke-width="1.2" stroke-linecap="round" stroke-opacity="0.78"/>`,
        // 内圈太极阴阳墨徽
        `<circle cx="14.0" cy="14.0" r="5.4" fill="${PAPER_LIT}" stroke="${ink}" stroke-width="1.5"/>`,
        `<path d="M14.0 8.6A5.4 5.4 0 0 1 14.0 19.4A2.7 2.7 0 0 1 14.0 14.0A2.7 2.7 0 0 0 14.0 8.6Z" fill="${ink}"/>`,
        `<circle cx="14.0" cy="11.3" r="0.95" fill="${PAPER_LIT}"/>`,
        `<circle cx="14.0" cy="16.7" r="0.95" fill="${c}"/>`,
      ].join('');
    },

    // 27. 山海灵境：云崖秘境门水墨图
    spirit_realm(ink, c) {
      return [
        // 远山云崖双峰轮廓
        `<path d="M3.6 22.2L8.4 9.6L11.6 13.6L14.0 7.2L16.4 13.6L19.6 9.6L24.4 22.2Z" fill="${c}" fill-opacity="0.14"/>`,
        `<path d="M3.8 21.6L8.4 9.8L11.2 13.4M24.2 21.6L19.6 9.8L16.8 13.4" stroke="${ink}" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/>`,
        // 居中秘境石拱门
        `<path d="M9.6 22.4V14.2C9.6 11.4 11.5 9.4 14.0 9.4C16.5 9.4 18.4 11.4 18.4 14.2V22.4" fill="${PAPER_LIT}" fill-opacity="0.88" stroke="${ink}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<path d="M11.6 21.8V14.6C11.6 12.8 12.6 11.6 14.0 11.6C15.4 11.6 16.4 12.8 16.4 14.6V21.8" stroke="${c}" stroke-width="1.05" stroke-opacity="0.68"/>`,
        // 门内灵枢与崖畔流云
        `<circle cx="14.0" cy="15.8" r="1.55" fill="${c}"/>`,
        `<path d="M4.2 22.8C7.6 21.6 10.6 21.8 13.6 22.8C16.6 21.6 20.2 21.6 23.8 22.8" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>`,
        `<path d="M11.8 5.2C13.2 4.2 14.8 4.2 16.2 5.2" stroke="${c}" stroke-width="1.2" stroke-linecap="round" stroke-opacity="0.72"/>`,
      ].join('');
    },

    // 28. 丹策/药囊：葫芦丹瓶水墨徽
    pill_strategy(ink, c) {
      return [
        // 葫芦口袅袅药气
        `<path d="M14.2 6.0C13.0 4.6 15.2 3.8 14.4 2.6" stroke="${c}" stroke-width="1.2" stroke-linecap="round" stroke-opacity="0.75"/>`,
        // 葫芦塞与双腹轮廓
        `<path d="M12.2 6.4H15.8" stroke="${ink}" stroke-width="1.8" stroke-linecap="round"/>`,
        `<path d="M14.0 6.8C16.6 6.8 18.0 8.8 17.2 11.2C16.6 12.6 15.8 13.2 16.8 14.4C19.6 16.2 20.2 20.4 17.8 22.8C16.2 24.4 11.8 24.4 10.2 22.8C7.8 20.4 8.4 16.2 11.2 14.4C12.2 13.2 11.4 12.6 10.8 11.2C10.0 8.8 11.4 6.8 14.0 6.8Z" fill="${PAPER_LIT}" stroke="${ink}" stroke-width="1.7" stroke-linejoin="round"/>`,
        // 下腹淡墨晕染与宣白高光
        `<path d="M10.4 19.6C12.4 21.0 15.6 21.0 17.6 19.6C18.0 21.0 17.4 22.4 16.2 23.2C14.8 24.0 13.2 24.0 11.8 23.2C10.6 22.4 10.0 21.0 10.4 19.6Z" fill="${c}" fill-opacity="0.24"/>`,
        `<path d="M10.6 17.6C11.0 16.2 11.8 15.4 12.8 15.0" stroke="${ink}" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.42"/>`,
        // 束腰丝绦与飘结
        `<path d="M11.2 13.6H16.8" stroke="${c}" stroke-width="1.65" stroke-linecap="round"/>`,
        `<path d="M16.4 13.6C18.6 14.4 19.8 15.8 20.6 17.4M16.2 14.0C17.4 15.6 17.8 17.2 17.6 18.6" stroke="${c}" stroke-width="1.2" stroke-linecap="round" stroke-opacity="0.85"/>`,
        `<circle cx="14.0" cy="18.6" r="1.4" fill="${c}"/>`,
      ].join('');
    },
  };

  const uiSvgCache = Object.create(null);

  function uiSvg(kind, tone = 'ink') {
    const k = String(kind || '').trim();
    const t = Object.prototype.hasOwnProperty.call(UI_TONES, tone) ? tone : 'ink';
    const drawer = UI_DRAWERS[k] || UI_DRAWERS.intent;
    const cacheKey = `${UI_DRAWERS[k] ? k : 'intent'}|${t}`;
    if (!uiSvgCache[cacheKey]) {
      const accent = UI_TONES[t];
      const ink = t === 'muted' ? '#4f4b44' : INK_DARK;
      const kindKey = UI_DRAWERS[k] ? k : 'intent';
      const blot = inkBlotBackdrop(14.2, 14.6, 10.4, inkSeed(kindKey), t === 'ink' || t === 'muted' ? INK_WASH : accent, 0.06, { specks: 2 });
      uiSvgCache[cacheKey] = `<svg class="ink-ui-svg" viewBox="0 0 28 28" width="20" height="20" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${blot}${drawer(ink, accent)}</svg>`;
    }
    return uiSvgCache[cacheKey];
  }

  /* ==========================================================================
     剑修法相 · 宋韵写意水墨全身立绘 SVG cultivatorFigureSvg(realmStage, swordName)
     viewBox="0 0 120 196" · 专为三栏法器纸娃娃舞台正中打造：
     - 纯水墨宣白写意 + 境界矿色微染（0 凡胎戴竹编斗笠，1..6 阶高束发髻白玉莲冠）
     - 淡墨太极道轮光晕 + 仙气披帛 + 背后斜悬本命飞剑与飞白剑气弧 + 鹤氅广袖 + 脚下云岚
     - 按 realmStage 0..6 缓存，零重复渲染开销
     ========================================================================== */
  const CULTIVATOR_STAGES = [
    { name: '凡胎', accent: '#4a5452', wash: '#6e7672', gem: '#6f6a5e', haloOp: 0.16, hat: true },
    { name: '炼体', accent: '#255d4f', wash: '#3f7f6f', gem: '#255d4f', haloOp: 0.18, hat: false },
    { name: '炼气', accent: '#2e5077', wash: '#4e749f', gem: '#2e5077', haloOp: 0.20, hat: false },
    { name: '筑基', accent: '#255d4f', wash: '#3f7f6f', gem: '#8a611c', haloOp: 0.22, hat: false },
    { name: '凝丹', accent: '#8a611c', wash: '#b2873a', gem: '#8a611c', haloOp: 0.24, hat: false },
    { name: '元婴', accent: '#9e3026', wash: '#c05044', gem: '#9e3026', haloOp: 0.26, hat: false },
    { name: '化神', accent: '#9e3026', wash: '#8a611c', gem: '#9e3026', haloOp: 0.28, hat: false },
  ].map((p) => ({
    // sw40 墨分五色：法相矿色向松烟墨收 30%（宝石点睛仅收 18%）
    ...p,
    accent: inkMixHex(p.accent, 0.3),
    wash: inkMixHex(p.wash, 0.3),
    gem: inkMixHex(p.gem, 0.18),
  }));

  const cultivatorInnerCache = Object.create(null);
  const cultivatorFullCache = Object.create(null);

  function buildCultivatorInner(st) {
    const p = CULTIVATOR_STAGES[st] || CULTIVATOR_STAGES[0];
    const haloSoft = (p.haloOp * 0.44).toFixed(2);
    const haloMid = p.haloOp.toFixed(2);
    const haloAccent = Math.min(0.42, p.haloOp + 0.08).toFixed(2);

    // 高阶外环道枢刻度与浮墨星芒
    const highRealmHalo = st >= 3
      ? [
          `<circle cx="60" cy="56" r="42.5" stroke="${p.accent}" stroke-width="0.85" stroke-dasharray="3.5 5.5" stroke-opacity="${haloMid}"/>`,
          st >= 5
            ? `<path d="M60 10.5V14.5M60 97.5V101.5M14.5 56H18.5M101.5 56H105.5" stroke="${p.accent}" stroke-width="1.15" stroke-linecap="round" stroke-opacity="${haloAccent}"/>`
            : '',
          st >= 4
            ? `<circle cx="96" cy="36" r="1.4" fill="${p.gem}" fill-opacity="0.58"/><circle cx="24" cy="40" r="1.2" fill="${p.accent}" fill-opacity="0.46"/><circle cx="92" cy="76" r="1.1" fill="${p.wash}" fill-opacity="0.52"/>`
            : '',
        ].join('')
      : '';

    // 冠饰：0 阶竹编斗笠；1..6 阶高束墨髻 + 白玉莲冠 + 横贯玉簪
    const headGear = p.hat
      ? [
          // 竹编斗笠背影与笠檐
          `<path d="M26.5 34.8C36.8 24.4 48.2 19.2 60.0 18.8C71.8 19.2 83.2 24.4 93.5 34.8C81.8 39.2 70.6 40.6 60.0 40.6C49.4 40.6 38.2 39.2 26.5 34.8Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.45" stroke-linejoin="round"/>`,
          // 斗笠水墨笠面晕染与竹篾编纹
          `<path d="M32.0 34.2C43.5 37.4 76.5 37.4 88.0 34.2C81.0 26.4 70.8 21.4 60.0 20.6C49.2 21.4 39.0 26.4 32.0 34.2Z" fill="${INK_WASH}" fill-opacity="0.16"/>`,
          `<path d="M37.5 31.2C46.8 33.8 73.2 33.8 82.5 31.2M45.2 26.6C52.4 28.4 67.6 28.4 74.8 26.6" stroke="${INK_MID}" stroke-width="0.75" stroke-linecap="round" stroke-opacity="0.46"/>`,
          `<path d="M60.0 18.8L44.0 37.2M60.0 18.8L60.0 38.4M60.0 18.8L76.0 37.2" stroke="${INK_MID}" stroke-width="0.65" stroke-opacity="0.34"/>`,
          // 笠顶墨结与随风垂带
          `<circle cx="60.0" cy="18.6" r="2.2" fill="${INK_DARK}"/>`,
          `<path d="M51.5 39.6C49.2 44.4 48.0 48.8 47.4 53.2M68.2 39.6C70.4 43.8 72.2 47.6 73.6 51.8" stroke="${p.accent}" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.62"/>`,
        ].join('')
      : [
          // 高束墨玉发髻
          `<path d="M55.2 28.6C54.6 24.4 56.6 21.2 60.0 21.0C63.4 21.2 65.4 24.4 64.8 28.6Z" fill="${INK_DARK}"/>`,
          // 横贯白玉发簪
          `<path d="M47.6 26.8L72.6 25.4" stroke="${INK_DARK}" stroke-width="1.35" stroke-linecap="round"/>`,
          `<path d="M49.0 26.7L71.2 25.5" stroke="${p.accent}" stroke-width="0.75" stroke-linecap="round" stroke-opacity="0.82"/>`,
          `<circle cx="47.4" cy="26.8" r="1.4" fill="${p.gem}"/>`,
          // 三瓣白玉莲冠
          `<path d="M54.6 30.0C53.2 26.6 53.8 23.6 55.6 22.0C57.0 24.0 57.6 26.6 57.4 29.8Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="0.95" stroke-linejoin="round"/>`,
          `<path d="M65.4 30.0C66.8 26.6 66.2 23.6 64.4 22.0C63.0 24.0 62.4 26.6 62.6 29.8Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="0.95" stroke-linejoin="round"/>`,
          `<path d="M60.0 19.6C62.2 22.4 62.6 26.4 61.6 30.0H58.4C57.4 26.4 57.8 22.4 60.0 19.6Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.05" stroke-linejoin="round"/>`,
          // 抹额冠带与中心灵珠
          `<path d="M53.2 30.0C56.8 31.4 63.2 31.4 66.8 30.0" stroke="${INK_DARK}" stroke-width="1.6" stroke-linecap="round"/>`,
          `<circle cx="60.0" cy="29.4" r="1.45" fill="${p.gem}" stroke="${PAPER_LIT}" stroke-width="0.55"/>`,
          st >= 5 ? `<circle cx="59.4" cy="34.8" r="0.85" fill="${p.gem}" fill-opacity="0.85"/>` : '',
        ].join('');

    return [
      // 1. 淡墨太极道轮光晕（隐约悬于肩背之后）
      `<circle cx="60" cy="56" r="34" fill="${p.wash}" fill-opacity="${haloSoft}"/>`,
      `<path d="M26.5 46.5C30.4 27.6 47.6 17.2 66.4 19.8C86.2 22.6 98.4 39.6 95.8 59.6C93.2 78.6 76.2 92.0 56.8 91.2C41.2 90.6 28.4 79.4 24.8 64.6" stroke="${INK_WASH}" stroke-width="2.1" stroke-linecap="round" stroke-opacity="${haloMid}"/>`,
      `<path d="M32.4 39.2C41.2 25.4 59.4 20.6 74.6 27.8C88.8 34.6 94.4 51.8 88.2 66.8" stroke="${p.accent}" stroke-width="1.05" stroke-linecap="round" stroke-opacity="${haloAccent}"/>`,
      // 极淡太极S气韵笔意
      `<path d="M60.0 24.5C70.2 27.2 71.2 42.4 60.0 54.5C48.8 66.6 50.0 82.4 60.2 87.2" stroke="${INK_WASH}" stroke-width="1.15" stroke-linecap="round" stroke-opacity="${(p.haloOp * 0.55).toFixed(2)}"/>`,
      highRealmHalo,

      // 2. 斜悬本命飞剑（背后自左下穿至右上，露锋芒剑尖与云纹剑柄）+ 飞白剑气弧
      `<path d="M16.5 119.5C21.2 74.0 49.0 34.0 103.5 19.5C74.0 35.5 42.5 67.5 25.0 116.5C22.2 124.2 15.8 125.5 16.5 119.5Z" fill="${p.wash}" fill-opacity="0.16"/>`,
      `<path d="M21.0 107.0C30.5 68.5 57.0 37.5 99.5 23.0" stroke="${p.accent}" stroke-width="1.05" stroke-linecap="round" stroke-opacity="0.44"/>`,
      // 剑身长刃（菱脊墨刃 + 向光淡墨 + 宣白寒芒脊线）
      `<path d="M27.4 113.2L97.6 31.8L106.8 21.8L101.4 35.4L31.4 116.6Z" fill="${INK_DARK}" fill-opacity="0.94"/>`,
      `<path d="M27.4 113.2L97.6 31.8L106.8 21.8L29.4 114.9Z" fill="${INK_MID}" fill-opacity="0.58"/>`,
      `<path d="M31.6 112.4L103.8 25.4" stroke="${PAPER_LIT}" stroke-width="1.3" stroke-linecap="round" stroke-opacity="0.92"/>`,
      `<path d="M84.0 49.4L104.2 24.8" stroke="${p.accent}" stroke-width="0.9" stroke-linecap="round" stroke-opacity="0.66"/>`,
      // 飞剑云纹护手、灵珠、缠丝柄与飘逸剑穗（左下露出）
      `<path d="M23.4 108.8C25.8 110.2 28.6 112.6 31.2 115.0C33.4 117.2 35.0 119.4 35.8 121.6C33.2 121.4 30.8 119.8 28.4 117.4C25.8 114.8 24.0 112.0 23.4 108.8Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.25" stroke-linejoin="round"/>`,
      `<circle cx="29.4" cy="115.2" r="2.0" fill="${p.gem}" stroke="${INK_DARK}" stroke-width="0.75"/>`,
      `<path d="M27.2 117.6L16.6 129.6" stroke="${INK_DARK}" stroke-width="3.0" stroke-linecap="round"/>`,
      `<path d="M26.0 119.0L17.8 128.2" stroke="${PAPER_LIT}" stroke-width="0.85" stroke-dasharray="1.6 2.0" stroke-linecap="round" stroke-opacity="0.85"/>`,
      `<circle cx="15.4" cy="131.0" r="2.1" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.15"/>`,
      `<path d="M14.8 133.0C13.6 138.2 11.4 142.8 8.4 146.2" stroke="${p.gem}" stroke-width="1.35" stroke-linecap="round" stroke-opacity="0.86"/>`,
      `<path d="M15.8 133.2C16.2 138.6 15.0 143.8 12.6 147.8" stroke="${INK_MID}" stroke-width="1.0" stroke-linecap="round" stroke-opacity="0.58"/>`,

      // 3. 仙气披帛（绕肩浮空、两翼垂逸）
      `<path d="M36.5 64.5C24.5 54.0 20.0 43.0 28.5 39.5C37.5 35.8 49.5 46.2 60.0 48.0C70.5 46.2 83.0 36.2 92.2 40.5C100.4 44.4 95.8 55.2 84.0 65.2" stroke="${INK_MID}" stroke-width="1.1" stroke-linecap="round" stroke-opacity="0.45"/>`,
      `<path d="M29.0 44.0C21.2 58.0 17.8 78.0 20.4 98.5C22.2 112.0 17.4 123.5 12.2 131.5C16.8 129.0 22.8 121.5 25.0 109.0C27.2 96.0 24.4 76.0 31.8 60.0Z" fill="${p.wash}" fill-opacity="0.13" stroke="${INK_MID}" stroke-width="0.95" stroke-opacity="0.42" stroke-linejoin="round"/>`,
      `<path d="M91.5 44.8C99.0 59.5 102.2 80.5 99.6 101.5C98.0 115.0 102.6 126.0 108.0 133.5C103.0 131.0 97.2 123.0 94.8 110.5C92.6 98.0 95.2 77.5 88.2 61.5Z" fill="${p.wash}" fill-opacity="0.13" stroke="${INK_MID}" stroke-width="0.95" stroke-opacity="0.42" stroke-linejoin="round"/>`,
      `<path d="M23.0 62.0C20.2 81.5 22.2 103.0 16.5 124.5M97.2 62.5C99.8 82.0 97.8 103.5 103.5 125.0" stroke="${p.accent}" stroke-width="0.85" stroke-linecap="round" stroke-opacity="0.48"/>`,

      // 4. 脚下水墨山岚云雾（底层）
      `<path d="M10.5 184.0C22.5 174.5 39.5 175.8 54.0 178.5C69.5 174.8 89.0 173.8 109.5 184.0C94.5 191.5 25.5 191.5 10.5 184.0Z" fill="${INK_WASH}" fill-opacity="0.13"/>`,
      `<path d="M21.0 186.5C36.0 179.8 53.0 183.2 68.5 180.4C82.5 177.8 94.5 181.2 102.0 186.8C86.0 192.2 35.0 192.2 21.0 186.5Z" fill="${p.wash}" fill-opacity="0.18"/>`,
      `<path d="M15.0 184.6C27.0 179.2 39.5 180.6 49.5 183.8M71.5 183.4C82.5 179.4 94.5 180.2 105.0 184.6" stroke="${INK_WASH}" stroke-width="1.05" stroke-linecap="round" stroke-opacity="0.32"/>`,

      // 5. 剑履（微侧三七步态）
      `<path d="M46.5 171.5H56.2L55.6 179.2C52.4 180.6 46.8 180.8 43.2 178.8C42.2 176.6 44.4 174.2 46.5 171.5Z" fill="${INK_DARK}"/>`,
      `<path d="M44.2 178.4C47.4 179.8 52.0 179.8 55.2 178.6" stroke="${PAPER_LIT}" stroke-width="0.8" stroke-linecap="round" stroke-opacity="0.72"/>`,
      `<path d="M63.8 171.5H73.2C75.2 174.2 77.6 176.6 76.6 178.8C73.0 180.8 67.4 180.6 64.4 179.2Z" fill="${INK_DARK}"/>`,
      `<path d="M64.8 178.6C68.0 179.8 72.6 179.8 75.8 178.4" stroke="${PAPER_LIT}" stroke-width="0.8" stroke-linecap="round" stroke-opacity="0.72"/>`,

      // 6. 中衣下裳（宣白素裾 + 下摆水墨晕染渐深）
      `<path d="M47.2 95.5L36.2 173.8C48.5 177.2 71.5 177.2 83.8 173.8L72.8 95.5Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.45" stroke-linejoin="round"/>`,
      `<path d="M39.4 149.0C49.5 146.2 58.5 151.0 69.5 147.6C74.5 146.2 78.2 147.4 80.6 149.2L83.6 173.5C71.2 176.8 48.8 176.8 36.4 173.5Z" fill="${INK_WASH}" fill-opacity="0.24"/>`,
      `<path d="M37.4 162.4C49.0 159.8 63.0 163.4 82.4 161.4L83.6 173.5C71.2 176.8 48.8 176.8 36.4 173.5Z" fill="${INK_DARK}" fill-opacity="0.30"/>`,
      `<path d="M38.2 167.0C51.0 165.4 67.5 167.8 82.8 166.4L83.6 173.5C71.2 176.8 48.8 176.8 36.4 173.5Z" fill="${p.wash}" fill-opacity="0.16"/>`,
      // 下裳行笔褶纹
      `<path d="M51.4 106.0L46.4 172.0M60.0 108.0L59.4 173.5M68.6 106.0L73.6 172.0" stroke="${INK_MID}" stroke-width="0.85" stroke-linecap="round" stroke-opacity="0.42"/>`,

      // 7. 飘逸长发（垂落肩背之后）
      `<path d="M51.0 43.0C47.2 53.0 46.8 66.5 48.8 78.5M69.2 43.0C73.2 52.5 74.5 65.5 72.2 77.5" stroke="${INK_DARK}" stroke-width="2.0" stroke-linecap="round" stroke-opacity="0.78"/>`,

      // 8. 广袖鹤氅外袍（宣白鹤氅 + 广袖垂摆 + 下摆浓淡墨染 + 交领右衽）
      // 颈部
      `<path d="M56.2 46.5H63.8V54.8L60.0 58.4L56.2 54.8Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.1" stroke-linejoin="round"/>`,
      // 左广袖（垂逸负手）
      `<path d="M44.6 55.8C36.6 59.8 29.8 72.2 25.4 91.6C23.8 98.8 26.8 112.4 33.4 123.6C38.6 116.8 42.4 106.8 45.6 95.8L48.6 86.2Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.45" stroke-linejoin="round"/>`,
      `<path d="M25.8 96.0C28.8 106.2 31.6 115.6 33.6 122.8C37.6 117.2 40.8 109.2 43.4 100.4C37.2 100.8 30.8 99.4 25.8 96.0Z" fill="${INK_WASH}" fill-opacity="0.28"/>`,
      `<path d="M27.4 99.8C31.0 109.0 32.8 116.0 34.0 120.8" stroke="${p.accent}" stroke-width="1.0" stroke-linecap="round" stroke-opacity="0.58"/>`,
      // 右广袖（微抬袖口作御剑剑诀姿）
      `<path d="M75.4 55.8C83.2 60.0 89.6 71.2 93.8 88.6C95.4 95.4 92.8 109.8 86.4 120.8C81.2 114.2 77.4 104.2 74.2 93.8L71.2 84.8Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.45" stroke-linejoin="round"/>`,
      `<path d="M93.4 93.8C90.6 103.8 88.0 113.2 86.0 120.0C82.0 114.4 79.0 106.6 76.4 98.0C82.6 98.4 88.8 97.0 93.4 93.8Z" fill="${INK_WASH}" fill-opacity="0.28"/>`,
      `<path d="M91.8 97.6C88.4 106.8 86.8 113.8 85.6 118.4" stroke="${p.accent}" stroke-width="1.0" stroke-linecap="round" stroke-opacity="0.58"/>`,

      // 鹤氅主体上身与分裾大襟
      `<path d="M54.2 52.6L43.2 56.6L46.8 92.5L35.4 159.0C42.2 162.8 49.0 163.8 54.6 161.4L58.4 103.0L61.6 103.0L65.4 161.4C71.0 163.8 77.8 162.8 84.6 159.0L73.2 92.5L76.8 56.6L65.8 52.6L60.0 60.4Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.5" stroke-linejoin="round"/>`,
      // 鹤氅大襟下摆淡墨渐染
      `<path d="M38.2 142.0C44.4 140.4 50.6 142.8 55.6 141.6L54.6 161.0C49.0 163.4 42.4 162.4 35.8 158.8Z" fill="${INK_WASH}" fill-opacity="0.24"/>`,
      `<path d="M81.8 142.0C75.6 140.4 69.4 142.8 64.4 141.6L65.4 161.0C71.0 163.4 77.6 162.4 84.2 158.8Z" fill="${INK_WASH}" fill-opacity="0.24"/>`,
      // 轻雅云肩矿色暗纹
      `<path d="M53.6 53.2C49.2 55.8 45.8 58.6 43.8 61.6C48.2 61.6 52.0 60.2 55.6 57.6M66.4 53.2C70.8 55.8 74.2 58.6 76.2 61.6C71.8 61.6 68.0 60.2 64.4 57.6" stroke="${p.accent}" stroke-width="1.15" stroke-linecap="round" stroke-opacity="0.72"/>`,
      // 交领右衽浓墨领缘与素白细线
      `<path d="M53.8 53.0L66.4 84.8" stroke="${INK_DARK}" stroke-width="2.1" stroke-linecap="round"/>`,
      `<path d="M66.2 53.0L57.6 69.4" stroke="${INK_DARK}" stroke-width="1.75" stroke-linecap="round"/>`,
      `<path d="M55.0 54.4L64.8 79.4" stroke="${p.accent}" stroke-width="0.9" stroke-linecap="round" stroke-opacity="0.76"/>`,
      // 胸前微抬御剑手势（极简水墨写意袖中剑指）
      `<path d="M67.2 76.8C64.4 75.8 62.0 76.2 60.4 77.8C62.4 78.6 64.8 78.8 67.4 78.4" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round"/>`,
      `<path d="M60.8 77.6L58.4 74.6M61.6 78.2L59.4 75.4" stroke="${INK_DARK}" stroke-width="0.9" stroke-linecap="round"/>`,

      // 9. 束腰玉带 + 双垂飘带 + 悬腰玉佩与流苏
      `<path d="M46.4 90.4C54.2 92.8 65.8 92.8 73.6 90.4L73.2 95.8C65.6 97.8 54.4 97.8 46.8 95.8Z" fill="${INK_DARK}"/>`,
      `<path d="M47.6 93.0C54.8 94.8 65.2 94.8 72.4 93.0" stroke="${p.accent}" stroke-width="1.35" stroke-linecap="round" stroke-opacity="0.86"/>`,
      // 中央方玉带扣
      `<rect x="56.4" y="89.8" width="7.2" height="6.4" rx="1.4" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.15"/>`,
      `<rect x="58.4" y="91.5" width="3.2" height="3.0" rx="0.6" fill="${p.gem}"/>`,
      // 双垂书法飘带
      `<path d="M57.6 96.4C55.8 113.0 53.2 130.0 49.4 146.5" stroke="${p.accent}" stroke-width="1.55" stroke-linecap="round" stroke-opacity="0.84"/>`,
      `<path d="M62.4 96.4C64.4 114.5 67.2 133.0 71.2 150.5" stroke="${INK_MID}" stroke-width="1.3" stroke-linecap="round" stroke-opacity="0.72"/>`,
      // 悬腰玉璧佩饰与细密流苏
      `<path d="M49.6 96.2V104.0" stroke="${INK_DARK}" stroke-width="1.05" stroke-linecap="round"/>`,
      `<circle cx="49.6" cy="108.0" r="3.8" fill="${p.wash}" fill-opacity="0.34" stroke="${INK_DARK}" stroke-width="1.15"/>`,
      `<circle cx="49.6" cy="108.0" r="1.35" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="0.7"/>`,
      `<path d="M48.8 112.0C47.8 117.2 46.8 122.2 45.8 126.4M49.8 112.2C49.8 117.8 50.0 123.0 50.4 127.6M50.8 112.0C51.8 116.8 52.8 121.0 53.8 124.8" stroke="${p.gem}" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.82"/>`,

      // 10. 仙风面容与鬓发（微侧三七面，宋画淡雅留白）
      `<path d="M52.8 34.4C52.6 40.4 55.2 46.6 59.6 47.4C64.2 46.6 67.0 40.4 66.8 34.4C66.6 30.0 63.8 27.6 59.8 27.6C55.8 27.6 53.0 30.0 52.8 34.4Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.25"/>`,
      // 额前墨发与两鬓垂丝
      `<path d="M52.4 35.8C52.0 30.6 55.2 27.0 59.8 27.0C64.4 27.0 67.6 30.6 67.2 35.8C65.4 32.0 63.0 30.4 59.8 30.2C56.6 30.4 54.2 32.0 52.4 35.8Z" fill="${INK_DARK}"/>`,
      `<path d="M52.6 36.2C51.2 42.6 50.4 49.4 49.6 56.4M67.0 36.2C68.6 42.4 69.8 48.8 70.8 55.2" stroke="${INK_DARK}" stroke-width="1.5" stroke-linecap="round"/>`,
      // 极克制宋画眉目意韵（宁静远眺）
      `<path d="M55.2 37.8C56.2 37.3 57.4 37.3 58.2 37.7M61.2 37.7C62.2 37.3 63.4 37.3 64.2 37.8" stroke="${INK_DARK}" stroke-width="0.85" stroke-linecap="round" stroke-opacity="0.72"/>`,
      `<path d="M56.2 39.4H57.6M61.8 39.4H63.2" stroke="${INK_DARK}" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.76"/>`,

      // 11. 冠饰（斗笠或白玉莲冠）
      headGear,

      // 12. 前景轻岚一笔（托起袍裾，人景相融）
      `<path d="M24.0 183.2C37.5 178.4 51.0 181.6 64.0 180.0C76.5 178.4 88.5 180.8 97.5 183.8" stroke="${PAPER_LIT}" stroke-width="1.6" stroke-linecap="round" stroke-opacity="0.65"/>`,
      `<path d="M32.0 186.6C48.5 183.8 72.5 183.8 88.0 186.6" stroke="${p.accent}" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.34"/>`,
    ].join('');
  }

  function cultivatorFigureSvg(realmStage = 0, swordName = '') {
    const st = Math.max(0, Math.min(6, Math.floor(Number(realmStage) || 0)));
    const sw = String(swordName || '').trim();
    if (!cultivatorInnerCache[st]) {
      // sw43 法相背后淡墨双晕 + 飞白写意弧笔 + 足下枯笔扫地 + 宋画朱砂微印「道」
      cultivatorInnerCache[st] = inkBlotBackdrop(60, 92, 46, 1.7 + st * 0.61, INK_WASH, 0.055, { specks: 5, squash: 1.18 })
        + brushArc(16, 128, 34, 62, 92, 22, 2.2, INK_WASH, 0.16)
        + drySwipe(18, 186, 104, 180, 6.4, INK_DARK, 0.17)
        + buildCultivatorInner(st)
        + artistSealChop(101, 166, '道', 10.5);
    }
    if (!sw) {
      if (!cultivatorFullCache[st]) {
        const label = escapeAttr(`${CULTIVATOR_STAGES[st].name}剑修法相`);
        cultivatorFullCache[st] = `<svg class="ink-cultivator-svg" viewBox="0 0 120 196" width="120" height="196" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}">${cultivatorInnerCache[st]}</svg>`;
      }
      return cultivatorFullCache[st];
    }
    const label = escapeAttr(`${CULTIVATOR_STAGES[st].name}剑修法相 · ${sw}`);
    return `<svg class="ink-cultivator-svg" viewBox="0 0 120 196" width="120" height="196" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}">${cultivatorInnerCache[st]}</svg>`;
  }

  /* ==========================================================================
     洞府六大灵草 + 荒地杂草 · 宋韵工笔写意植物水墨 SVG herbSvg(cropId, stage)
     viewBox="0 0 48 48" · 6 种药材廓形与矿色各具风骨，一眼可辨：
     - qingling（青灵草） / zhusha（朱砂灵果） / lingzhi（紫霄灵芝）
     - binglian（玄冰玉莲） / jianlan（九叶剑兰） / hongmeng（鸿蒙仙芽）
     - overgrown（荒地杂草 + 古石横锁）
     支持 stage: 'mature'（成熟繁茂 + 灵气微芒）| 'growing'（幼芽微缩 + 滴露水珠）
     按 cropId|stage 缓存，零重复渲染开销
     ========================================================================== */
  const HERB_META = {
    qingling: { label: '青灵草', moteColor: '#255d4f' },
    zhusha: { label: '朱砂灵果', moteColor: '#9e3026' },
    lingzhi: { label: '紫霄灵芝', moteColor: '#4a3a72' },
    binglian: { label: '玄冰玉莲', moteColor: '#2e5077' },
    jianlan: { label: '九叶剑兰', moteColor: '#8a611c' },
    hongmeng: { label: '鸿蒙仙芽', moteColor: '#8a611c' },
    overgrown: { label: '荒地杂草', moteColor: '#6f6b63' },
  };

  const HERB_DRAWERS = {
    // 1. 青灵草：三叶飘逸翡翠墨草拱弧舒展 + 墨土丘 + 宣白晶莹露珠
    qingling() {
      const jade = '#255d4f';
      return [
        // 淡翡翠墨气晕染
        `<ellipse cx="24.0" cy="26.0" rx="14.5" ry="12.0" fill="${jade}" fill-opacity="0.09"/>`,
        // 墨土小丘与细笔根土
        `<path d="M10.8 40.4C15.4 37.6 32.6 37.6 37.2 40.4C32.4 42.4 15.6 42.4 10.8 40.4Z" fill="${INK_WASH}" fill-opacity="0.26"/>`,
        `<path d="M11.6 40.2C16.8 38.2 31.2 38.2 36.4 40.2" stroke="${INK_DARK}" stroke-width="1.35" stroke-linecap="round"/>`,
        // 左拱书法长草叶（柔婉撇锋）
        `<path d="M22.4 39.2C18.6 30.8 14.4 23.0 8.6 17.6C13.6 19.6 18.4 24.4 22.8 33.4L23.8 39.2Z" fill="${jade}" fill-opacity="0.34" stroke="${INK_DARK}" stroke-width="1.35" stroke-linejoin="round"/>`,
        `<path d="M21.8 36.8C18.4 29.8 14.8 23.8 10.8 19.6" stroke="${jade}" stroke-width="1.0" stroke-linecap="round" stroke-opacity="0.82"/>`,
        // 右拱书法长草叶（舒展捺锋）
        `<path d="M25.6 39.2C29.4 31.6 34.0 25.0 39.6 20.4C35.2 22.2 30.8 26.6 26.2 34.4L24.6 39.2Z" fill="${jade}" fill-opacity="0.32" stroke="${INK_DARK}" stroke-width="1.35" stroke-linejoin="round"/>`,
        `<path d="M26.2 37.0C29.6 30.8 33.4 25.6 37.4 22.2" stroke="${jade}" stroke-width="1.0" stroke-linecap="round" stroke-opacity="0.78"/>`,
        // 中央修长主草叶（S 形写意中锋，傲然拱秀）
        `<path d="M23.2 39.4C22.4 29.2 23.4 17.8 29.6 8.6C27.2 17.2 26.8 27.6 25.2 39.4Z" fill="${jade}" fill-opacity="0.48" stroke="${INK_DARK}" stroke-width="1.45" stroke-linejoin="round"/>`,
        `<path d="M24.2 37.4C24.2 28.0 25.0 19.2 28.4 11.4" stroke="${PAPER_LIT}" stroke-width="0.9" stroke-linecap="round" stroke-opacity="0.86"/>`,
        // 嫩芽小副叶点缀层次
        `<path d="M22.2 38.8C19.8 34.6 17.0 31.6 14.2 30.4C17.4 30.4 20.4 32.8 23.0 37.4Z" fill="${jade}" fill-opacity="0.52" stroke="${INK_DARK}" stroke-width="1.05" stroke-linejoin="round"/>`,
        `<path d="M25.8 38.8C28.4 35.2 31.0 32.8 33.6 32.0C30.8 31.8 28.0 33.8 25.2 37.6Z" fill="${jade}" fill-opacity="0.44" stroke="${INK_DARK}" stroke-width="1.05" stroke-linejoin="round"/>`,
        // 叶梢晶莹宣白灵露珠
        `<path d="M30.8 14.6C32.4 16.8 32.8 18.6 30.8 19.8C28.8 18.6 29.2 16.8 30.8 14.6Z" fill="${PAPER_LIT}" stroke="${jade}" stroke-width="1.15" stroke-linejoin="round"/>`,
        `<circle cx="30.2" cy="17.6" r="0.7" fill="${jade}" fill-opacity="0.65"/>`,
        `<circle cx="30.4" cy="16.9" r="0.45" fill="${PAPER_LIT}"/>`,
      ].join('');
    },

    // 2. 朱砂灵果：虬曲古墨盆景枝 + 细墨叶 + 三颗悬垂朱砂灵果（宣白月牙高光）
    zhusha() {
      const red = '#9e3026';
      const leaf = '#354a3e';
      return [
        // 淡朱墨晕染底气
        `<circle cx="24.0" cy="24.5" r="14.0" fill="${red}" fill-opacity="0.07"/>`,
        // 苔石土基
        `<path d="M11.6 40.4C16.2 37.8 31.8 37.8 36.4 40.4C32.0 42.2 16.0 42.2 11.6 40.4Z" fill="${INK_WASH}" fill-opacity="0.28"/>`,
        `<path d="M12.4 40.2C17.4 38.4 30.6 38.4 35.6 40.2" stroke="${INK_DARK}" stroke-width="1.35" stroke-linecap="round"/>`,
        // 虬曲苍劲老梅式古枝干
        `<path d="M19.8 40.0C19.6 35.4 23.4 32.6 24.4 28.4C25.4 24.2 21.8 21.8 22.8 17.6C23.6 14.2 27.6 12.6 32.4 12.0" stroke="${INK_DARK}" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<path d="M22.8 25.4C19.0 24.2 15.6 22.4 11.6 21.8" stroke="${INK_DARK}" stroke-width="1.8" stroke-linecap="round"/>`,
        `<path d="M24.2 19.8C27.8 18.8 31.4 17.8 36.2 18.6" stroke="${INK_DARK}" stroke-width="1.7" stroke-linecap="round"/>`,
        `<path d="M23.2 17.8C21.0 14.6 18.6 12.6 15.8 11.2" stroke="${INK_DARK}" stroke-width="1.35" stroke-linecap="round"/>`,
        // 雅致墨叶簇生枝节
        `<path d="M16.2 23.4C13.6 20.6 12.6 17.6 14.2 15.4C16.4 17.0 17.6 19.8 16.2 23.4Z" fill="${leaf}" fill-opacity="0.52" stroke="${INK_DARK}" stroke-width="1.05" stroke-linejoin="round"/>`,
        `<path d="M26.6 14.6C27.8 11.4 30.2 9.2 33.0 8.8C32.2 11.6 29.8 13.8 26.6 14.6Z" fill="${leaf}" fill-opacity="0.54" stroke="${INK_DARK}" stroke-width="1.05" stroke-linejoin="round"/>`,
        `<path d="M20.2 14.4C18.6 11.4 18.4 8.6 20.2 6.8C21.8 9.0 21.8 11.8 20.2 14.4Z" fill="${leaf}" fill-opacity="0.46" stroke="${INK_DARK}" stroke-width="1.0" stroke-linejoin="round"/>`,
        `<path d="M31.6 18.2C33.8 15.6 36.8 14.2 39.4 14.8C37.6 17.0 34.8 18.4 31.6 18.2Z" fill="${leaf}" fill-opacity="0.50" stroke="${INK_DARK}" stroke-width="1.05" stroke-linejoin="round"/>`,
        // 细果柄 + 三颗浑圆朱砂灵果（错落悬垂）
        `<path d="M14.4 22.6L13.8 26.4M24.6 14.8L24.8 17.8M33.6 18.4L34.0 22.2" stroke="${INK_DARK}" stroke-width="1.15" stroke-linecap="round"/>`,
        // 灵果一（左下）
        `<circle cx="13.8" cy="29.8" r="4.1" fill="${red}" stroke="${INK_DARK}" stroke-width="1.25"/>`,
        `<path d="M11.6 28.4C12.0 27.2 13.0 26.6 14.2 26.8" stroke="${PAPER_LIT}" stroke-width="1.2" stroke-linecap="round"/>`,
        `<circle cx="13.8" cy="25.8" r="0.85" fill="${INK_DARK}"/>`,
        // 灵果二（中上）
        `<circle cx="24.8" cy="21.4" r="4.3" fill="${red}" stroke="${INK_DARK}" stroke-width="1.25"/>`,
        `<path d="M22.5 19.9C23.0 18.6 24.0 18.0 25.3 18.2" stroke="${PAPER_LIT}" stroke-width="1.25" stroke-linecap="round"/>`,
        `<circle cx="24.8" cy="17.2" r="0.85" fill="${INK_DARK}"/>`,
        // 灵果三（右中）
        `<circle cx="34.0" cy="25.8" r="4.4" fill="${red}" stroke="${INK_DARK}" stroke-width="1.25"/>`,
        `<path d="M31.6 24.3C32.2 23.0 33.2 22.4 34.5 22.6" stroke="${PAPER_LIT}" stroke-width="1.25" stroke-linecap="round"/>`,
        `<circle cx="34.0" cy="21.5" r="0.85" fill="${INK_DARK}"/>`,
      ].join('');
    },

    // 3. 紫霄灵芝：层叠如意瑞云菌盖（紫黛渲染 + 墨线勾勒）+ 袅袅紫霄灵烟
    lingzhi() {
      const violet = '#4a3a72';
      return [
        // 紫气淡染背景
        `<ellipse cx="24.0" cy="24.0" rx="15.0" ry="12.5" fill="${violet}" fill-opacity="0.10"/>`,
        // 袅袅上升灵气游丝
        `<path d="M17.2 13.6C15.6 11.2 18.4 9.0 17.0 6.4M24.8 11.4C23.4 8.8 26.6 7.0 25.2 4.6M31.8 14.8C30.6 12.6 33.2 10.8 32.0 8.6" stroke="${violet}" stroke-width="1.15" stroke-linecap="round" stroke-opacity="0.62"/>`,
        // 灵苔石基
        `<path d="M11.0 40.4C15.8 37.8 32.2 37.8 37.0 40.4C32.2 42.4 15.8 42.4 11.0 40.4Z" fill="${INK_WASH}" fill-opacity="0.26"/>`,
        `<path d="M11.8 40.2C17.0 38.4 31.0 38.4 36.2 40.2" stroke="${INK_DARK}" stroke-width="1.35" stroke-linecap="round"/>`,
        // 三枝漆亮虬曲芝茎
        `<path d="M23.4 39.8C22.2 33.6 21.2 27.8 22.6 21.8" stroke="${INK_DARK}" stroke-width="2.8" stroke-linecap="round"/>`,
        `<path d="M24.4 39.8C27.2 35.8 29.8 32.4 31.4 28.4" stroke="${INK_DARK}" stroke-width="2.1" stroke-linecap="round"/>`,
        `<path d="M21.8 39.6C18.6 36.8 15.8 34.4 14.4 31.6" stroke="${INK_DARK}" stroke-width="1.8" stroke-linecap="round"/>`,
        `<path d="M22.6 36.2C21.8 31.8 21.6 27.6 22.4 23.6" stroke="${PAPER_LIT}" stroke-width="0.7" stroke-linecap="round" stroke-opacity="0.65"/>`,
        // 下层左小灵芝云盖
        `<path d="M7.6 31.4C7.8 28.2 11.2 26.6 14.4 27.2C17.6 26.6 20.6 28.4 20.4 31.4C17.8 33.2 10.6 33.2 7.6 31.4Z" fill="${violet}" fill-opacity="0.42" stroke="${INK_DARK}" stroke-width="1.3" stroke-linejoin="round"/>`,
        `<path d="M9.8 30.2C12.2 28.8 16.0 28.8 18.4 30.2" stroke="${PAPER_LIT}" stroke-width="0.85" stroke-linecap="round" stroke-opacity="0.78"/>`,
        // 中层右灵芝如意盖
        `<path d="M23.0 28.6C22.6 24.4 27.0 22.2 31.4 23.0C35.8 22.2 40.4 24.4 39.8 28.6C36.6 30.8 26.6 30.8 23.0 28.6Z" fill="${violet}" fill-opacity="0.48" stroke="${INK_DARK}" stroke-width="1.35" stroke-linejoin="round"/>`,
        `<path d="M25.6 26.6C28.8 24.8 34.0 24.8 37.2 26.6" stroke="${PAPER_LIT}" stroke-width="0.9" stroke-linecap="round" stroke-opacity="0.80"/>`,
        `<path d="M28.0 28.4C30.2 27.4 32.8 27.4 34.8 28.4" stroke="${INK_DARK}" stroke-width="0.9" stroke-linecap="round" stroke-opacity="0.62"/>`,
        // 顶层主紫霄如意灵芝华盖（云卷三重环纹）
        `<path d="M10.4 21.4C9.6 16.2 14.2 13.0 19.2 14.2C20.8 11.8 25.4 11.8 27.0 14.2C32.0 13.0 36.4 16.2 35.6 21.4C31.2 24.2 14.8 24.2 10.4 21.4Z" fill="${violet}" fill-opacity="0.56" stroke="${INK_DARK}" stroke-width="1.5" stroke-linejoin="round"/>`,
        // 顶盖内层浅紫与宣白卷云轮纹
        `<path d="M14.2 19.6C16.8 16.6 21.0 15.8 23.0 16.8C25.0 15.8 29.2 16.6 31.8 19.6" stroke="${PAPER_LIT}" stroke-width="1.15" stroke-linecap="round" stroke-opacity="0.86"/>`,
        `<path d="M17.2 21.4C20.4 19.6 25.6 19.6 28.8 21.4" stroke="${INK_DARK}" stroke-width="1.0" stroke-linecap="round" stroke-opacity="0.68"/>`,
        `<path d="M13.0 21.8C17.6 23.2 28.4 23.2 33.0 21.8" stroke="${violet}" stroke-width="1.1" stroke-linecap="round" stroke-opacity="0.72"/>`,
      ].join('');
    },

    // 4. 玄冰玉莲：淡靛青与宣白多瓣玉莲绽放 + 同心水墨涟漪与荷盘
    binglian() {
      const ice = '#2e5077';
      return [
        // 淡冰青灵光晕
        `<circle cx="24.0" cy="23.5" r="14.5" fill="${ice}" fill-opacity="0.09"/>`,
        // 水面同心墨韵涟漪
        `<ellipse cx="24.0" cy="38.2" rx="16.8" ry="4.0" fill="${ice}" fill-opacity="0.11" stroke="${ice}" stroke-width="1.05" stroke-opacity="0.48"/>`,
        `<path d="M11.6 41.0C16.8 42.6 31.2 42.6 36.4 41.0" stroke="${INK_WASH}" stroke-width="1.05" stroke-linecap="round" stroke-opacity="0.44"/>`,
        // 承水墨荷叶盘
        `<path d="M8.8 34.4C14.2 31.6 33.8 31.6 39.2 34.4C35.8 37.8 12.2 37.8 8.8 34.4Z" fill="${ice}" fill-opacity="0.24" stroke="${INK_DARK}" stroke-width="1.3" stroke-linejoin="round"/>`,
        // 外层舒展双侧莲瓣（淡靛染底）
        `<path d="M17.8 33.2C11.4 32.0 7.2 27.6 7.4 22.0C12.2 22.4 16.4 25.6 19.6 31.8Z" fill="${ice}" fill-opacity="0.32" stroke="${INK_DARK}" stroke-width="1.3" stroke-linejoin="round"/>`,
        `<path d="M30.2 33.2C36.6 32.0 40.8 27.6 40.6 22.0C35.8 22.4 31.6 25.6 28.4 31.8Z" fill="${ice}" fill-opacity="0.32" stroke="${INK_DARK}" stroke-width="1.3" stroke-linejoin="round"/>`,
        // 中后层双玉莲瓣（半透靛白）
        `<path d="M20.2 32.4C14.6 27.8 12.8 21.0 15.2 14.8C19.6 17.6 22.0 23.0 22.6 31.4Z" fill="${ice}" fill-opacity="0.22" stroke="${INK_DARK}" stroke-width="1.3" stroke-linejoin="round"/>`,
        `<path d="M27.8 32.4C33.4 27.8 35.2 21.0 32.8 14.8C28.4 17.6 26.0 23.0 25.4 31.4Z" fill="${ice}" fill-opacity="0.22" stroke="${INK_DARK}" stroke-width="1.3" stroke-linejoin="round"/>`,
        // 前层左右宣白玉瓣
        `<path d="M22.2 33.4C16.2 30.8 13.8 25.6 15.4 19.8C19.4 21.4 22.2 25.6 23.4 32.8Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.35" stroke-linejoin="round"/>`,
        `<path d="M25.8 33.4C31.8 30.8 34.2 25.6 32.6 19.8C28.6 21.4 25.8 25.6 24.6 32.8Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.35" stroke-linejoin="round"/>`,
        // 中央主玉莲心瓣（宣白冷玉 + 冰青脉络）
        `<path d="M24.0 10.6C28.2 16.4 29.0 25.4 26.2 33.6H21.8C19.0 25.4 19.8 16.4 24.0 10.6Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.45" stroke-linejoin="round"/>`,
        `<path d="M24.0 14.4V29.6" stroke="${ice}" stroke-width="1.0" stroke-linecap="round" stroke-opacity="0.62"/>`,
        `<path d="M18.0 23.6C19.6 25.8 21.0 28.4 21.8 31.0M30.0 23.6C28.4 25.8 27.0 28.4 26.2 31.0" stroke="${ice}" stroke-width="0.85" stroke-linecap="round" stroke-opacity="0.52"/>`,
        // 玉莲心微露玄冰灵蕊
        `<circle cx="24.0" cy="26.2" r="1.65" fill="${ice}" fill-opacity="0.78"/>`,
        `<circle cx="24.0" cy="26.2" r="0.65" fill="${PAPER_LIT}"/>`,
      ].join('');
    },

    // 5. 九叶剑兰：直立锋锐剑形兰叶如利刃林立 + 古金墨色剑兰花苞锋尖
    jianlan() {
      const jade = '#255d4f';
      const gold = '#8a611c';
      return [
        // 凌厉剑意竖光晕
        `<ellipse cx="24.0" cy="23.0" rx="12.5" ry="15.0" fill="${jade}" fill-opacity="0.08"/>`,
        // 峭石墨基
        `<path d="M12.2 40.4L16.4 37.8H31.6L35.8 40.4C31.4 42.2 16.6 42.2 12.2 40.4Z" fill="${INK_WASH}" fill-opacity="0.30" stroke="${INK_DARK}" stroke-width="1.25" stroke-linejoin="round"/>`,
        // 外侧锐利剑叶（左右斜展如出鞘副剑）
        `<path d="M21.4 38.8L9.6 18.2L15.4 24.8L22.8 38.8Z" fill="${jade}" fill-opacity="0.36" stroke="${INK_DARK}" stroke-width="1.25" stroke-linejoin="round"/>`,
        `<path d="M26.6 38.8L38.4 18.2L32.6 24.8L25.2 38.8Z" fill="${jade}" fill-opacity="0.36" stroke="${INK_DARK}" stroke-width="1.25" stroke-linejoin="round"/>`,
        // 次内侧高耸双剑叶（直刺青冥）
        `<path d="M22.4 39.0L15.8 11.4L20.4 19.6L24.0 39.0Z" fill="${INK_DARK}" fill-opacity="0.82" stroke="${INK_DARK}" stroke-width="1.15" stroke-linejoin="round"/>`,
        `<path d="M25.6 39.0L32.2 11.4L27.6 19.6L24.0 39.0Z" fill="${INK_DARK}" fill-opacity="0.82" stroke="${INK_DARK}" stroke-width="1.15" stroke-linejoin="round"/>`,
        // 下侧护剑短锋叶
        `<path d="M20.6 39.0L11.4 29.4L17.4 32.8L22.0 39.0Z" fill="${jade}" fill-opacity="0.48" stroke="${INK_DARK}" stroke-width="1.05" stroke-linejoin="round"/>`,
        `<path d="M27.4 39.0L36.6 29.4L30.6 32.8L26.0 39.0Z" fill="${jade}" fill-opacity="0.48" stroke="${INK_DARK}" stroke-width="1.05" stroke-linejoin="round"/>`,
        // 中央主剑兰叶（最峭拔如菱脊古剑 + 宣白中锋脊线）
        `<path d="M24.0 6.8L26.8 16.4L25.6 39.2H22.4L21.2 16.4Z" fill="${jade}" fill-opacity="0.62" stroke="${INK_DARK}" stroke-width="1.4" stroke-linejoin="round"/>`,
        `<path d="M24.0 9.6V37.6" stroke="${PAPER_LIT}" stroke-width="1.0" stroke-linecap="round" stroke-opacity="0.90"/>`,
        // 古金墨剑兰锋尖与金兰花苞
        `<path d="M24.0 6.8L25.5 11.2L24.0 10.2L22.5 11.2Z" fill="${gold}"/>`,
        `<path d="M15.8 11.4L18.2 14.8L16.2 15.2Z" fill="${gold}"/>`,
        `<path d="M32.2 11.4L29.8 14.8L31.8 15.2Z" fill="${gold}"/>`,
        // 两朵凝金小剑兰花苞点缀叶侧
        `<path d="M17.2 21.8C15.6 20.6 15.6 18.6 17.2 17.2C18.8 18.6 18.8 20.6 17.2 21.8Z" fill="${gold}" stroke="${INK_DARK}" stroke-width="0.9"/>`,
        `<path d="M30.8 21.8C29.2 20.6 29.2 18.6 30.8 17.2C32.4 18.6 32.4 20.6 30.8 21.8Z" fill="${gold}" stroke="${INK_DARK}" stroke-width="0.9"/>`,
        `<circle cx="17.2" cy="19.5" r="0.65" fill="${PAPER_LIT}"/>`,
        `<circle cx="30.8" cy="19.5" r="0.65" fill="${PAPER_LIT}"/>`,
      ].join('');
    },

    // 6. 鸿蒙仙芽：浓墨古金双叶仙芽 + 虚线古金鸿蒙光轮 + 悬空先天金种
    hongmeng() {
      const gold = '#8a611c';
      const goldLit = '#c48e32';
      return [
        // 鸿蒙古金虚线仙光轮（极具辨识度的神品环晕）
        `<circle cx="24.0" cy="23.2" r="14.2" fill="${gold}" fill-opacity="0.10"/>`,
        `<circle cx="24.0" cy="23.2" r="17.4" stroke="${gold}" stroke-width="1.2" stroke-dasharray="2.6 2.8" stroke-opacity="0.78"/>`,
        `<circle cx="24.0" cy="23.2" r="13.8" stroke="${goldLit}" stroke-width="0.8" stroke-opacity="0.42"/>`,
        // 四极星芒微刻
        `<path d="M24.0 3.6V5.6M24.0 40.8V42.6M4.4 23.2H6.4M41.6 23.2H43.6" stroke="${gold}" stroke-width="1.15" stroke-linecap="round" stroke-opacity="0.72"/>`,
        // 鸿蒙灵土云座
        `<path d="M13.2 40.2C17.2 37.8 30.8 37.8 34.8 40.2C30.8 42.0 17.2 42.0 13.2 40.2Z" fill="${gold}" fill-opacity="0.22" stroke="${INK_DARK}" stroke-width="1.2" stroke-linejoin="round"/>`,
        // 苍古墨金仙茎
        `<path d="M24.0 39.4V22.4" stroke="${INK_DARK}" stroke-width="2.2" stroke-linecap="round"/>`,
        `<path d="M24.0 37.8V24.0" stroke="${goldLit}" stroke-width="0.9" stroke-linecap="round" stroke-opacity="0.85"/>`,
        // 对称舒展鸿蒙仙双叶（左玄墨金脉、右古金墨骨）
        `<path d="M23.8 28.4C16.8 28.2 11.4 23.6 10.6 17.0C16.6 16.4 22.0 20.4 23.8 28.4Z" fill="${gold}" fill-opacity="0.34" stroke="${INK_DARK}" stroke-width="1.45" stroke-linejoin="round"/>`,
        `<path d="M24.2 28.4C31.2 28.2 36.6 23.6 37.4 17.0C31.4 16.4 26.0 20.4 24.2 28.4Z" fill="${gold}" fill-opacity="0.34" stroke="${INK_DARK}" stroke-width="1.45" stroke-linejoin="round"/>`,
        // 双叶内金脉与宣白流光
        `<path d="M22.4 26.4C18.6 24.0 15.6 21.4 13.2 18.8M25.6 26.4C29.4 24.0 32.4 21.4 34.8 18.8" stroke="${gold}" stroke-width="1.15" stroke-linecap="round"/>`,
        `<path d="M14.2 18.8C16.8 18.8 19.2 20.2 21.0 22.4M33.8 18.8C31.2 18.8 28.8 20.2 27.0 22.4" stroke="${PAPER_LIT}" stroke-width="0.85" stroke-linecap="round" stroke-opacity="0.84"/>`,
        // 嫩芽双卷须
        `<path d="M23.8 23.6C21.8 20.6 20.4 18.6 19.6 16.4M24.2 23.6C26.2 20.6 27.6 18.6 28.4 16.4" stroke="${INK_DARK}" stroke-width="1.15" stroke-linecap="round"/>`,
        // 悬于双叶之间的鸿蒙先天灵珠
        `<circle cx="24.0" cy="14.2" r="3.4" fill="${goldLit}" fill-opacity="0.45" stroke="${gold}" stroke-width="1.25"/>`,
        `<circle cx="24.0" cy="14.2" r="1.7" fill="${gold}"/>`,
        `<circle cx="23.2" cy="13.4" r="0.65" fill="${PAPER_LIT}"/>`,
      ].join('');
    },

    // 7. 荒地杂草：交错淡墨荒荆杂草 + 正中古石横锁（指示未开垦荒田）
    overgrown() {
      const weed = '#6f6b63';
      const weedDark = '#4e4a43';
      return [
        // 荒土淡墨基底
        `<path d="M9.0 40.4C15.0 37.8 33.0 37.8 39.0 40.4C33.6 42.4 14.4 42.4 9.0 40.4Z" fill="${weed}" fill-opacity="0.22"/>`,
        // 交错纠结荒草丛与枯荆棘
        `<path d="M12.4 39.6C10.2 31.8 8.6 24.4 7.4 17.8M15.8 39.4C14.2 31.2 15.6 23.0 12.2 13.8M35.6 39.6C37.8 31.8 39.4 24.4 40.6 17.8M32.2 39.4C33.8 31.2 32.4 23.0 35.8 13.8" stroke="${weed}" stroke-width="1.35" stroke-linecap="round"/>`,
        `<path d="M10.0 33.6C14.8 28.2 19.4 21.8 25.4 11.8M38.0 33.6C33.2 28.2 28.6 21.8 22.6 11.8" stroke="${weedDark}" stroke-width="1.1" stroke-linecap="round" stroke-opacity="0.72"/>`,
        `<path d="M8.6 27.6C13.6 29.8 18.0 33.8 20.8 39.2M39.4 27.6C34.4 29.8 30.0 33.8 27.2 39.2" stroke="${weed}" stroke-width="1.2" stroke-linecap="round"/>`,
        // 细小棘刺笔意
        `<path d="M9.8 22.4L12.0 21.2M38.2 22.4L36.0 21.2M13.6 17.8L15.4 16.4M34.4 17.8L32.6 16.4" stroke="${weedDark}" stroke-width="1.0" stroke-linecap="round" stroke-opacity="0.75"/>`,
        // 正中古风石质横锁（清晰可辨未开垦封印）
        `<path d="M19.8 22.8V18.8C19.8 16.2 21.6 14.4 24.0 14.4C26.4 14.4 28.2 16.2 28.2 18.8V22.8" stroke="${INK_MID}" stroke-width="2.0" stroke-linecap="round"/>`,
        `<rect x="15.8" y="22.4" width="16.4" height="11.4" rx="1.8" fill="#ece5d5" stroke="${INK_MID}" stroke-width="1.65" stroke-linejoin="round"/>`,
        `<path d="M19.0 22.6V33.6M29.0 22.6V33.6" stroke="${weed}" stroke-width="1.15" stroke-opacity="0.78"/>`,
        `<circle cx="24.0" cy="27.0" r="1.7" fill="${INK_MID}"/>`,
        `<path d="M24.0 28.5V31.0" stroke="${INK_MID}" stroke-width="1.45" stroke-linecap="round"/>`,
      ].join('');
    },
  };

  function matureMotes(color) {
    return [
      `<circle cx="10.4" cy="11.8" r="1.15" fill="${color}" fill-opacity="0.58"/>`,
      `<circle cx="37.8" cy="10.8" r="1.25" fill="${color}" fill-opacity="0.62"/>`,
      `<path d="M36.8 14.6L37.4 16.2L39.0 16.8L37.4 17.4L36.8 19.0L36.2 17.4L34.6 16.8L36.2 16.2Z" fill="${color}" fill-opacity="0.54"/>`,
      `<circle cx="12.2" cy="16.6" r="0.75" fill="${PAPER_LIT}" stroke="${color}" stroke-width="0.65" stroke-opacity="0.72"/>`,
    ].join('');
  }

  function growingDroplet() {
    return [
      // 柔和墨水润露珠 + 落地小水纹（幼苗灌溉中意象）
      `<path d="M35.2 12.6C37.2 15.4 37.8 17.6 35.2 19.2C32.6 17.6 33.2 15.4 35.2 12.6Z" fill="#2e5077" fill-opacity="0.26" stroke="#2e5077" stroke-width="1.15" stroke-linejoin="round"/>`,
      `<path d="M34.4 15.8C34.2 16.8 34.4 17.5 35.0 18.0" stroke="${PAPER_LIT}" stroke-width="0.9" stroke-linecap="round"/>`,
      `<path d="M16.2 41.8C20.2 43.2 27.8 43.2 31.8 41.8" stroke="#2e5077" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.45"/>`,
    ].join('');
  }

  const herbSvgCache = Object.create(null);

  function herbSvg(cropId, stage = 'mature') {
    const raw = String(cropId || '').trim().toLowerCase();
    const canon = HERB_DRAWERS[raw] ? raw : 'qingling';
    const st = String(stage || 'mature').trim().toLowerCase() === 'growing' ? 'growing' : 'mature';
    const cacheKey = `${canon}|${st}`;
    if (!herbSvgCache[cacheKey]) {
      const meta = HERB_META[canon];
      const baseDrawing = HERB_DRAWERS[canon]();
      let inner;
      if (canon === 'overgrown') {
        inner = st === 'growing'
          ? `<g transform="translate(24 40) scale(0.72) translate(-24 -40)">${baseDrawing}</g>`
          : baseDrawing;
      } else if (st === 'growing') {
        inner = `<g transform="translate(24 40) scale(0.72) translate(-24 -40)">${baseDrawing}</g>${growingDroplet()}`;
      } else {
        inner = baseDrawing + matureMotes(meta.moteColor);
      }
      const aria = escapeAttr(st === 'growing' && canon !== 'overgrown' ? `${meta.label}（生长中）` : meta.label);
      herbSvgCache[cacheKey] = `<svg class="ink-herb-svg" viewBox="0 0 48 48" width="48" height="48" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${aria}">${inner}</svg>`;
    }
    return herbSvgCache[cacheKey];
  }

  /* ==========================================================================
     洞府四境水墨横卷画屏 SVG dongfuSceneSvg(tabKind, stateObj = {})
     viewBox="0 0 320 88" · 暖生宣底色 #f3ede0 + 远山淡墨层染 + 书法工笔矿色点睛：
     - farm（九宫仙田画卷）
     - alchemy（三昧丹炉画卷）
     - arrays（六合灵阵画卷，支持 stateObj.slotTones 动态点亮六方阵眼）
     - explore（洞府秘境画卷，四座生活殿阁山水长卷）
     ========================================================================== */
  const SCENE_PAPER = '#f3ede0';

  const ARRAY_SLOT_TONES = {
    jade: { color: '#255d4f', wash: '#3f7f6f' },
    gold: { color: '#8a611c', wash: '#c48e32' },
    red: { color: '#9e3026', wash: '#c05044' },
    blue: { color: '#2e5077', wash: '#4e749f' },
    purple: { color: '#4a3a72', wash: '#6c5899' },
    ink: { color: '#1f1d1a', wash: '#4a4640' },
  };

  function sceneScrollFrame() {
    return [
      `<rect x="0" y="0" width="320" height="88" fill="${SCENE_PAPER}"/>`,
      // 生宣上下水墨暗界线与微微留白边韵
      `<path d="M8 4.5H312M8 83.5H312" stroke="${INK_WASH}" stroke-width="0.65" stroke-opacity="0.16"/>`,
    ].join('');
  }

  // 1. 九宫仙田画卷（sw43 宋画册页精修）：三叠淡墨远岫 + 边角虬松探枝 + 曲溪拱桥水纹 + 远飞墨禽 + 仙田灵芽 + 朱砂落款「药」
  function buildFarmScene() {
    const jade = inkMixHex('#255d4f', 0.22);
    const gold = inkMixHex('#8a611c', 0.20);
    const blue = inkMixHex('#2e5077', 0.24);
    return [
      sceneScrollFrame(),
      // 三叠退远水墨烟山（三层递进透明度 + 山脊皴法干笔）
      `<path d="M0 42C24 22 48 14 78 26C106 10 138 8 168 24C198 10 232 12 262 26C284 16 304 16 320 26V58H0Z" fill="${INK_WASH}" fill-opacity="0.06"/>`,
      `<path d="M0 49C30 30 58 26 88 38C118 20 150 22 180 36C212 20 246 24 278 36C296 28 310 30 320 36V66H0Z" fill="${INK_WASH}" fill-opacity="0.11"/>`,
      `<path d="M0 55C34 40 72 42 112 46C150 34 192 38 236 46C270 36 298 40 320 44V74H0Z" fill="${INK_WASH}" fill-opacity="0.17"/>`,
      // 山脊皴笔轻勾与山腰宣白烟岚
      `<path d="M58 22C74 16 86 20 98 28M124 18C144 12 162 16 180 28M220 24C244 16 266 20 288 31" stroke="${INK_WASH}" stroke-width="0.85" stroke-linecap="round" stroke-opacity="0.28"/>`,
      `<path d="M12 43C54 36 98 43 148 38C196 34 248 42 308 36" stroke="${PAPER_LIT}" stroke-width="4.4" stroke-linecap="round" stroke-opacity="0.74"/>`,
      drySwipe(46, 39, 176, 36, 2.4, PAPER_LIT, 0.56),
      // 远空三两轻墨飞禽（递减墨韵）
      `<path d="M98 18.5C100.8 15.6 103.6 15.8 105.4 18.0C107.6 15.6 111.0 15.6 113.8 17.8" stroke="${INK_DARK}" stroke-width="1.15" stroke-linecap="round" stroke-opacity="0.82"/>`,
      `<path d="M121 13.8C123.2 11.6 125.6 11.8 127.0 13.5C128.6 11.6 131.2 11.6 133.4 13.4" stroke="${INK_DARK}" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.62"/>`,
      `<path d="M142 18.2C143.8 16.4 145.6 16.6 146.8 18.0C148.0 16.4 150.2 16.4 152.0 17.8" stroke="${INK_MID}" stroke-width="0.8" stroke-linecap="round" stroke-opacity="0.46"/>`,
      `<path d="M214 15.2C216.2 13.0 218.6 13.2 220.0 14.8C221.6 13.0 224.2 13.0 226.4 14.6" stroke="${INK_MID}" stroke-width="0.85" stroke-linecap="round" stroke-opacity="0.52"/>`,
      // 中前景层叠梯田土坡（墨青淡染）
      `<path d="M0 59C48 49 102 51 152 59C198 53 256 51 320 61V88H0Z" fill="${jade}" fill-opacity="0.13"/>`,
      `<path d="M0 67C54 59 106 61 158 69C214 61 268 63 320 71V88H0Z" fill="${INK_WASH}" fill-opacity="0.11"/>`,
      // 梯田曲垄墨线（左侧九宫梯田韵律）
      `<path d="M8 61C44 54 86 56 126 63M6 69C44 62 84 64 122 71M8 77C42 71 82 73 118 79" stroke="${INK_MID}" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.48"/>`,
      `<path d="M40 57L32 80M70 57L66 80M98 59L96 80" stroke="${INK_MID}" stroke-width="0.65" stroke-linecap="round" stroke-opacity="0.30"/>`,
      // 右侧仙田垄纹
      `<path d="M188 64C226 57 268 58 312 66M184 73C224 67 268 68 314 75M194 81C234 76 274 77 312 82" stroke="${INK_MID}" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.46"/>`,
      // 蜿蜒灵溪 + 笔锋石拱小桥 + 溪面细墨水波纹
      `<path d="M150 42C142 50 156 56 144 65C134 72 144 79 130 88H168C176 78 164 71 172 63C180 55 164 49 162 42Z" fill="${blue}" fill-opacity="0.20"/>`,
      `<path d="M152 44C146 51 158 57 148 65C139 72 148 79 136 87M162 44C163 50 175 56 167 64C159 72 170 78 161 87" stroke="${jade}" stroke-width="1.05" stroke-linecap="round" stroke-opacity="0.62"/>`,
      // 曲溪笔意水纹涟漪
      `<path d="M148 68C152 67.2 156 68.4 160 67.4M143 74.5C148 73.4 155 75.2 161 73.8M139 81.0C146 79.8 153 81.8 160 80.2" stroke="${PAPER_LIT}" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.82"/>`,
      `<path d="M145 77.6C149 76.8 154 78.0 158 77.2" stroke="${blue}" stroke-width="0.75" stroke-linecap="round" stroke-opacity="0.48"/>`,
      // 拱桥石影与写意笔锋桥拱（横跨灵溪中段）
      `<path d="M137 60.5C146 53.5 162 53.5 171 60.5L168 62.6C160 57.6 148 57.6 140 62.6Z" fill="${INK_WASH}" fill-opacity="0.26"/>`,
      brushArc(135, 60.6, 154, 51.8, 173, 60.6, 2.2, INK_DARK, 0.88),
      `<path d="M138 59.0C146 53.6 162 53.6 170 59.0" stroke="${PAPER_LIT}" stroke-width="0.8" stroke-linecap="round" stroke-opacity="0.76"/>`,
      `<path d="M143 56.6V54.0M154 54.4V51.8M165 56.6V54.0M142 54.2C149 51.4 159 51.4 166 54.2" stroke="${INK_DARK}" stroke-width="0.75" stroke-linecap="round" stroke-opacity="0.72"/>`,
      // 左前景古雅竹篱笆
      `<path d="M10 74.5C34 71.5 58 71.5 82 74.0M10 79.2C34 76.5 58 76.5 82 78.6" stroke="${INK_DARK}" stroke-width="1.0" stroke-linecap="round" stroke-opacity="0.68"/>`,
      `<path d="M16 70.5V82.8M32 69.5V81.8M48 69.2V81.5M64 69.8V82.0M78 70.8V82.4" stroke="${INK_DARK}" stroke-width="1.25" stroke-linecap="round" stroke-opacity="0.72"/>`,
      // 左侧边角虬松探枝（南宋马远「一角」画意，从左上框优雅斜探入画）
      `<path d="M0 15C10 17 18 22 28 21C38 20 46 15 56 17C62 18 66 21 71 23" stroke="${INK_DARK}" stroke-width="2.2" stroke-linecap="round"/>`,
      brushArc(0, 14.5, 22, 22.5, 48, 16.2, 2.6, INK_DARK, 0.90),
      `<path d="M22 20.5C28 24.5 34 28.0 42 29.5M42 17.5C47 13.5 52 10.5 59 9.5" stroke="${INK_DARK}" stroke-width="1.25" stroke-linecap="round"/>`,
      // 虬松墨青松针云团（错落三簇 + 细针笔意）
      `<path d="M14 14C20 8.5 32 8.5 38 13.5C33 17.0 20 17.2 14 14Z" fill="${jade}" fill-opacity="0.44" stroke="${INK_DARK}" stroke-width="0.9" stroke-linejoin="round"/>`,
      `<path d="M44 12C50 7.2 61 7.4 67 12.2C61 15.6 50 15.6 44 12Z" fill="${jade}" fill-opacity="0.40" stroke="${INK_DARK}" stroke-width="0.85" stroke-linejoin="round"/>`,
      `<path d="M28 28.5C33 24.8 43 24.8 48 28.8C43 31.6 33 31.6 28 28.5Z" fill="${jade}" fill-opacity="0.38" stroke="${INK_DARK}" stroke-width="0.85" stroke-linejoin="round"/>`,
      `<path d="M56 22.2C61 19.2 69 19.4 74 22.6C69 25.0 61 25.0 56 22.2Z" fill="${INK_WASH}" fill-opacity="0.34" stroke="${INK_DARK}" stroke-width="0.8" stroke-linejoin="round"/>`,
      // 田间星罗棋布灵芽（左田与右田）
      `<path d="M46 65C44 62 43 60 44 58M46 65C48 62 49 60 48 58M80 65C78 62 77 60 78 58M80 65C82 62 83 60 82 58" stroke="${jade}" stroke-width="1.1" stroke-linecap="round"/>`,
      `<circle cx="46" cy="57.4" r="0.95" fill="${gold}"/><circle cx="80" cy="57.4" r="0.95" fill="${jade}"/>`,
      // 右侧发光灵芽簇 + 悬空袖珍剑灵浇灌灵露
      `<circle cx="246" cy="65" r="10.5" fill="${jade}" fill-opacity="0.13"/>`,
      `<path d="M236 69C234 64.5 232.5 62 233.5 59.5M236 69C238 64.5 239.5 62 238.5 59.5M248 68C246 62.5 244.8 59.5 246.2 56.5M248 68C250.2 62.5 251.6 59.5 250.2 56.5M260 69.5C258.2 65.2 257.0 62.8 258.2 60.4M260 69.5C262.0 65.2 263.2 62.8 262.0 60.4" stroke="${jade}" stroke-width="1.25" stroke-linecap="round"/>`,
      `<circle cx="236" cy="59.0" r="1.15" fill="${gold}"/><circle cx="248" cy="55.6" r="1.45" fill="${gold}"/><circle cx="260" cy="59.8" r="1.1" fill="${jade}"/>`,
      // 袖珍浮空剑灵洒下润芽灵露
      brushArc(234, 46, 252, 34, 268, 42, 1.4, jade, 0.42),
      `<path d="M267 31.2L252.5 41.4L249.8 39.2L264.2 29.2L271.2 26.8Z" fill="${INK_DARK}"/>`,
      `<path d="M268.2 28.4L252.2 39.6" stroke="${PAPER_LIT}" stroke-width="0.95" stroke-linecap="round"/>`,
      `<path d="M248.4 37.4L253.8 43.0M250.4 40.8L246.8 43.4" stroke="${INK_DARK}" stroke-width="1.35" stroke-linecap="round"/>`,
      `<circle cx="251.2" cy="40.2" r="1.15" fill="${gold}"/>`,
      `<circle cx="246.5" cy="48.0" r="1.05" fill="${gold}" fill-opacity="0.80"/>`,
      `<circle cx="253.0" cy="51.2" r="0.9" fill="${jade}" fill-opacity="0.74"/>`,
      // 右上角宋画朱砂落款小印「药」
      artistSealChop(298, 9.5, '药', 11.5),
    ].join('');
  }

  // 2. 三昧丹炉画卷（sw43 宋画册页精修）：淡墨古木卷架背景 + 三足古铜墨鼎 + 升腾墨烟游带 + 浮动朱砂火星 + 朱砂落款「丹」
  function buildAlchemyScene() {
    const red = INK_CINNABAR;
    const gold = inkMixHex('#8a611c', 0.16);
    const flameGold = '#c48e32';
    const jade = inkMixHex('#255d4f', 0.24);
    return [
      sceneScrollFrame(),
      // 远景丹室山影与淡墨木质古卷架剪影（左右映衬、虚实相生）
      `<path d="M0 54C34 32 64 30 98 46C128 38 192 38 222 46C256 30 286 32 320 54V88H0Z" fill="${INK_WASH}" fill-opacity="0.06"/>`,
      // 左侧淡墨古木博古卷架（静谧水墨虚景）
      `<g opacity="0.22">`,
      `<path d="M18 16V76M74 16V76M14 20H78M18 35H74M18 50H74M46 20V50" stroke="${INK_DARK}" stroke-width="1.4" stroke-linecap="round"/>`,
      `<rect x="22" y="25" width="20" height="4.2" rx="1.8" fill="${INK_WASH}"/>`,
      `<rect x="24" y="30" width="18" height="3.8" rx="1.6" fill="${INK_MID}"/>`,
      `<rect x="50" y="27" width="20" height="4.2" rx="1.8" fill="${INK_WASH}"/>`,
      `<circle cx="30" cy="44" r="4.2" fill="${INK_WASH}"/>`,
      `<rect x="52" y="40" width="16" height="8.5" rx="1.2" fill="${INK_MID}"/>`,
      `</g>`,
      // 右侧淡墨卷轴药柜剪影
      `<g opacity="0.20">`,
      `<path d="M242 18V76M296 18V76M238 22H300M242 38H296M242 52H296M269 22V52" stroke="${INK_DARK}" stroke-width="1.35" stroke-linecap="round"/>`,
      `<rect x="246" y="27" width="19" height="4.0" rx="1.6" fill="${INK_WASH}"/>`,
      `<rect x="247" y="32" width="17" height="3.8" rx="1.5" fill="${INK_MID}"/>`,
      `<circle cx="282" cy="32" r="4.0" fill="${INK_WASH}"/>`,
      `<rect x="274" y="42" width="18" height="4.2" rx="1.6" fill="${INK_WASH}"/>`,
      `</g>`,
      // 地面干笔基线与石台投影
      drySwipe(24, 78, 296, 78, 2.2, INK_DARK, 0.22),
      `<ellipse cx="160" cy="78.5" rx="56" ry="5.0" fill="${INK_WASH}" fill-opacity="0.14"/>`,
      // 升腾袅袅墨烟丝带（4 道贝塞尔书法回旋烟带，绕顶飘散）
      `<path d="M148 34C135 27 146 18 130 11C124 8.5 118 9.0 113 11.5C120 11.2 125 11.8 131 15.2C141 21.0 135 28.0 146 35.2Z" fill="${INK_WASH}" fill-opacity="0.18"/>`,
      `<path d="M172 34C185 27 174 18 190 11C196 8.5 202 9.0 207 11.5C200 11.2 195 11.8 189 15.2C179 21.0 185 28.0 174 35.2Z" fill="${INK_WASH}" fill-opacity="0.18"/>`,
      `<path d="M153 31C143 24 152 16 144 8.5" stroke="${INK_MID}" stroke-width="1.15" stroke-linecap="round" stroke-opacity="0.40"/>`,
      `<path d="M167 31C177 24 168 16 176 8.5" stroke="${INK_MID}" stroke-width="1.15" stroke-linecap="round" stroke-opacity="0.40"/>`,
      `<path d="M144 38C128 32 126 22 114 17M176 38C192 32 194 22 206 17" stroke="${gold}" stroke-width="0.85" stroke-linecap="round" stroke-opacity="0.34"/>`,
      // 悬空金丹淡晕
      `<circle cx="160" cy="16.5" r="13.2" fill="${flameGold}" fill-opacity="0.13"/>`,
      `<circle cx="160" cy="16.5" r="9.4" stroke="${gold}" stroke-width="0.75" stroke-dasharray="2.4 2.4" stroke-opacity="0.52"/>`,
      // 正中八角炼丹石台
      `<path d="M116 71.5L129 66.5H191L204 71.5L195 79.5H125Z" fill="#e6dcc6" stroke="${INK_DARK}" stroke-width="1.35" stroke-linejoin="round"/>`,
      `<path d="M116 71.5H204M135 71.5V79.2M160 71.5V79.2M185 71.5V79.2" stroke="${INK_MID}" stroke-width="0.9" stroke-opacity="0.56"/>`,
      // 炉底炽盛三昧真火
      `<path d="M142 71.0C140 64.0 146 60.5 148 56.5C150 60.5 153 58.0 160 51.5C167 58.0 170 60.5 172 56.5C174 60.5 180 64.0 178 71.0Z" fill="${red}" fill-opacity="0.78"/>`,
      `<path d="M148 71.0C148 65.5 153 62.5 160 56.8C167 62.5 172 65.5 172 71.0Z" fill="${flameGold}" fill-opacity="0.88"/>`,
      `<path d="M154.5 71.0C155.0 67.4 157.4 64.8 160.0 62.5C162.6 64.8 165.0 67.4 165.5 71.0Z" fill="${PAPER_LIT}" fill-opacity="0.86"/>`,
      // 宋制三足青铜古鼎（三兽足 + 夔龙双耳 + 饱满古鼎腹 + 云雷纹带 + 博山穹盖）
      `<path d="M145 59.0C142 63.2 140.5 67.0 139.0 71.2M160 60.8V71.6M175 59.0C178 63.2 179.5 67.0 181.0 71.2" stroke="${INK_DARK}" stroke-width="2.8" stroke-linecap="round"/>`,
      `<path d="M137.4 71.2H141.4M158.0 71.6H162.0M178.6 71.2H182.6" stroke="${INK_DARK}" stroke-width="1.6" stroke-linecap="round"/>`,
      // 双夔龙卷云立耳
      `<path d="M137.5 41.2C129.5 39.2 128.5 49.0 135.8 50.6M182.5 41.2C190.5 39.2 191.5 49.0 184.2 50.6" stroke="${INK_DARK}" stroke-width="2.0" stroke-linecap="round"/>`,
      `<path d="M135.5 43.2C132.2 43.0 131.8 47.4 134.8 48.2M184.5 43.2C187.8 43.0 188.2 47.4 185.2 48.2" stroke="${gold}" stroke-width="0.9" stroke-linecap="round" stroke-opacity="0.72"/>`,
      // 鼎腹主体（古铜松烟墨晕 + 宣白高光肩线 + 古纹环带）
      `<path d="M137.5 40.0H182.5C185.8 53.0 177.2 62.6 160.0 62.6C142.8 62.6 134.2 53.0 137.5 40.0Z" fill="#272420" fill-opacity="0.90" stroke="${INK_DARK}" stroke-width="1.6" stroke-linejoin="round"/>`,
      `<path d="M140.8 43.0C147.0 44.6 154.0 45.0 160.0 45.0" stroke="${PAPER_LIT}" stroke-width="0.85" stroke-linecap="round" stroke-opacity="0.36"/>`,
      `<path d="M139.6 46.8C149.0 49.2 171.0 49.2 180.4 46.8M141.4 53.0C150.2 55.0 169.8 55.0 178.6 53.0" stroke="${flameGold}" stroke-width="1.05" stroke-linecap="round" stroke-opacity="0.76"/>`,
      // 鼎腹云雷纹短刻与中央火印
      `<path d="M144.5 49.8H150.5M169.5 49.8H175.5" stroke="${flameGold}" stroke-width="0.85" stroke-dasharray="1.8 1.5" stroke-opacity="0.64"/>`,
      `<circle cx="160.0" cy="50.2" r="4.1" fill="${gold}" fill-opacity="0.34" stroke="${flameGold}" stroke-width="1.0"/>`,
      `<circle cx="160.0" cy="50.2" r="1.5" fill="${red}"/>`,
      // 宽沿鼎口与博山穹盖
      `<path d="M134.8 39.8H185.2" stroke="${INK_DARK}" stroke-width="2.2" stroke-linecap="round"/>`,
      `<path d="M141.0 38.2C144.6 32.0 151.8 29.4 160.0 29.4C168.2 29.4 175.4 32.0 179.0 38.2Z" fill="#3a352e" stroke="${INK_DARK}" stroke-width="1.4" stroke-linejoin="round"/>`,
      `<path d="M147.0 35.8C152.2 33.0 167.8 33.0 173.0 35.8" stroke="${PAPER_LIT}" stroke-width="0.85" stroke-linecap="round" stroke-opacity="0.54"/>`,
      `<circle cx="160.0" cy="27.8" r="2.1" fill="${flameGold}" stroke="${INK_DARK}" stroke-width="0.95"/>`,
      // 悬空金丹宝珠
      `<circle cx="160.0" cy="16.5" r="4.8" fill="${flameGold}" fill-opacity="0.88" stroke="${red}" stroke-width="1.15"/>`,
      `<circle cx="160.0" cy="16.5" r="2.4" fill="${red}" fill-opacity="0.45"/>`,
      `<path d="M157.4 15.0C158.0 13.5 159.4 12.9 160.8 13.2" stroke="${PAPER_LIT}" stroke-width="1.25" stroke-linecap="round"/>`,
      // 炉周漂浮朱砂与鎏金火星（动态跃升感）
      `<circle cx="131.5" cy="58.0" r="1.15" fill="${red}" fill-opacity="0.82"/>`,
      `<circle cx="189.0" cy="55.5" r="1.05" fill="${red}" fill-opacity="0.78"/>`,
      `<circle cx="126.0" cy="43.5" r="0.9" fill="${flameGold}" fill-opacity="0.84"/>`,
      `<circle cx="193.5" cy="40.0" r="1.0" fill="${red}" fill-opacity="0.72"/>`,
      `<circle cx="143.5" cy="23.5" r="1.15" fill="${red}" fill-opacity="0.76"/>`,
      `<circle cx="177.0" cy="21.0" r="1.1" fill="${flameGold}" fill-opacity="0.86"/>`,
      `<circle cx="136.0" cy="31.0" r="0.85" fill="${flameGold}" fill-opacity="0.74"/>`,
      `<circle cx="184.5" cy="29.5" r="0.85" fill="${red}" fill-opacity="0.68"/>`,
      // 左侧近景案几：丹药双葫芦 + 青灵药束
      `<path d="M24 68.8H102M32 68.8V77.2M94 68.8V77.2" stroke="${INK_MID}" stroke-width="1.25" stroke-linecap="round"/>`,
      `<path d="M50.0 48.4C52.6 48.4 54.0 50.6 53.2 53.0C52.6 54.8 51.6 55.4 52.8 56.8C55.6 58.8 56.2 63.6 53.8 66.4C52.2 68.2 47.8 68.2 46.2 66.4C43.8 63.6 44.4 58.8 47.2 56.8C48.4 55.4 47.4 54.8 46.8 53.0C46.0 50.6 47.4 48.4 50.0 48.4Z" fill="#e6dcc6" stroke="${INK_DARK}" stroke-width="1.25" stroke-linejoin="round"/>`,
      `<path d="M47.4 56.0H52.6M52.4 56.0C54.6 57.0 55.6 58.4 56.4 59.8" stroke="${red}" stroke-width="1.15" stroke-linecap="round"/>`,
      `<path d="M68.0 54.8H72.0L73.2 59.0C74.6 61.8 74.0 66.4 71.8 68.0H68.2C66.0 66.4 65.4 61.8 66.8 59.0Z" fill="${jade}" fill-opacity="0.26" stroke="${INK_DARK}" stroke-width="1.2" stroke-linejoin="round"/>`,
      `<path d="M67.2 54.6H72.8" stroke="${INK_DARK}" stroke-width="1.25" stroke-linecap="round"/>`,
      `<path d="M84 67.8C82 61.2 81 56.2 83 52.4M85.5 67.8C87 62.2 89.5 58.2 92 55.4M84.5 67.8C84.5 62.2 85.8 56.8 87.2 52.8" stroke="${jade}" stroke-width="1.15" stroke-linecap="round"/>`,
      `<path d="M82.4 64.4H88.2" stroke="${gold}" stroke-width="1.25" stroke-linecap="round"/>`,
      // 右侧近景案几：展卷丹方古籍 + 束带卷筒
      `<path d="M218 68.8H296M226 68.8V77.2M288 68.8V77.2" stroke="${INK_MID}" stroke-width="1.25" stroke-linecap="round"/>`,
      `<rect x="229" y="55.8" width="37" height="12.4" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.2" stroke-linejoin="round"/>`,
      `<rect x="226.2" y="54.5" width="3.0" height="15.0" rx="1.1" fill="${INK_DARK}"/>`,
      `<rect x="265.6" y="54.5" width="3.0" height="15.0" rx="1.1" fill="${INK_DARK}"/>`,
      `<path d="M234 59.0V65.0M239 59.0V64.2M244 59.0V65.4M249 59.0V63.6M254 59.0V65.0" stroke="${INK_MID}" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.68"/>`,
      `<rect x="257.8" y="61.4" width="4.0" height="4.0" rx="0.5" fill="${red}" fill-opacity="0.82"/>`,
      `<ellipse cx="279" cy="63.8" rx="5.2" ry="4.4" fill="#e6dcc6" stroke="${INK_DARK}" stroke-width="1.15"/>`,
      `<circle cx="279" cy="63.8" r="1.7" stroke="${INK_MID}" stroke-width="0.85"/>`,
      // 右上角宋画朱砂落款小印「丹」
      artistSealChop(298, 9.5, '丹', 11.5),
    ].join('');
  }

  // 3. 六合灵阵画卷：远山宣卷 + 中央太极阴阳墨环 + 几何灵脉连线 + 六方六边形阵眼（支持 slotTones）
  const ARRAY_NODE_POS = [
    { x: 102, y: 20 }, // 0 乾位（左上）
    { x: 218, y: 20 }, // 1 兑位（右上）
    { x: 266, y: 44 }, // 2 震位（右极）
    { x: 218, y: 68 }, // 3 巽位（右下）
    { x: 102, y: 68 }, // 4 坎位（左下）
    { x: 54, y: 44 },  // 5 艮位（左极）
  ];

  function hexPoints(cx, cy, r) {
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
    }
    return pts.join(' ');
  }

  function arrayNodeRune(idx, cx, cy, color) {
    switch (idx) {
      case 0: // 聚灵涡
        return `<circle cx="${cx}" cy="${cy}" r="3.4" stroke="${color}" stroke-width="1.15" stroke-dasharray="4 2"/><circle cx="${cx}" cy="${cy}" r="1.35" fill="${color}"/>`;
      case 1: // 生金方孔泉
        return `<rect x="${(cx - 2.6).toFixed(1)}" y="${(cy - 2.6).toFixed(1)}" width="5.2" height="5.2" stroke="${color}" stroke-width="1.15"/><circle cx="${cx}" cy="${cy}" r="1.1" fill="${color}"/>`;
      case 2: // 剑意交锋
        return `<path d="M${cx - 3.2} ${cy - 3.2}L${cx + 3.2} ${cy + 3.2}M${cx + 3.2} ${cy - 3.2}L${cx - 3.2} ${cy + 3.2}" stroke="${color}" stroke-width="1.25" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="1.15" fill="${PAPER_LIT}" stroke="${color}" stroke-width="0.9"/>`;
      case 3: // 采灵星菱
        return `<polygon points="${cx},${cy - 3.8} ${cx + 3.4},${cy} ${cx},${cy + 3.8} ${cx - 3.4},${cy}" fill="${color}" fill-opacity="0.32" stroke="${color}" stroke-width="1.1"/>`;
      case 4: // 护法盾印
        return `<path d="M${cx} ${cy - 3.8}L${cx + 3.4} ${cy - 1.6}V${cy + 1.4}L${cx} ${cy + 3.8}L${cx - 3.4} ${cy + 1.4}V${cy - 1.6}Z" fill="${color}" fill-opacity="0.28" stroke="${color}" stroke-width="1.1"/>`;
      default: // 六合卦符
        return `<path d="M${cx - 3.4} ${cy - 2.2}H${cx + 3.4}M${cx - 3.4} ${cy}H${cx - 0.8}M${cx + 0.8} ${cy}H${cx + 3.4}M${cx - 3.4} ${cy + 2.2}H${cx + 3.4}" stroke="${color}" stroke-width="1.15" stroke-linecap="round"/>`;
    }
  }

  function buildArraysScene(slotTones) {
    const litCount = slotTones.filter(Boolean).length;
    const parts = [
      sceneScrollFrame(),
      // 远山淡墨云岫护持阵图两侧
      `<path d="M0 64C22 38 44 36 68 54C88 64 114 70 160 72C206 70 232 64 252 54C276 36 298 38 320 64V88H0Z" fill="${INK_WASH}" fill-opacity="0.08"/>`,
      `<path d="M8 52C26 36 46 38 66 50M254 50C274 38 294 36 312 52" stroke="${INK_WASH}" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.26"/>`,
      // 阵图外环虚椭圆灵脉场
      `<ellipse cx="160" cy="44" rx="118" ry="34" stroke="${INK_WASH}" stroke-width="0.8" stroke-dasharray="4 4" stroke-opacity="0.26"/>`,
      `<ellipse cx="160" cy="44" rx="82" ry="27" stroke="${INK_WASH}" stroke-width="0.7" stroke-opacity="0.18"/>`,
      // 六方阵眼外周六边形连脉
      `<polygon points="102,20 218,20 266,44 218,68 102,68 54,44" stroke="${INK_MID}" stroke-width="0.95" stroke-dasharray="3.5 3.5" stroke-opacity="0.34"/>`,
    ];

    // 中心到六方节点的几何灵脉线（点亮则呈矿色实线，未点亮为浅墨虚线）
    for (let i = 0; i < 6; i++) {
      const n = ARRAY_NODE_POS[i];
      const tone = slotTones[i];
      if (tone) {
        parts.push(`<line x1="160" y1="44" x2="${n.x}" y2="${n.y}" stroke="${tone.wash}" stroke-width="2.4" stroke-opacity="0.22"/>`);
        parts.push(`<line x1="160" y1="44" x2="${n.x}" y2="${n.y}" stroke="${tone.color}" stroke-width="1.2" stroke-opacity="0.82"/>`);
      } else {
        parts.push(`<line x1="160" y1="44" x2="${n.x}" y2="${n.y}" stroke="${INK_MID}" stroke-width="0.95" stroke-dasharray="2.6 3.4" stroke-opacity="0.36"/>`);
      }
    }

    // 中央八卦刻度环与太极阴阳墨图
    parts.push(`<circle cx="160" cy="44" r="26.5" fill="${SCENE_PAPER}" fill-opacity="0.72" stroke="${INK_MID}" stroke-width="0.9" stroke-dasharray="2 3" stroke-opacity="0.45"/>`);
    if (litCount > 0) {
      parts.push(`<circle cx="160" cy="44" r="23.0" stroke="#8a611c" stroke-width="0.95" stroke-opacity="${Math.min(0.68, 0.24 + litCount * 0.08).toFixed(2)}"/>`);
    }
    // 八方极简卦爻短刻
    parts.push(`<path d="M156.5 14.5H163.5M156.5 73.5H163.5M130.5 40.5V47.5M189.5 40.5V47.5M138.0 23.0L142.0 19.8M182.0 23.0L178.0 19.8M138.0 65.0L142.0 68.2M182.0 65.0L178.0 68.2" stroke="${INK_DARK}" stroke-width="1.2" stroke-linecap="round" stroke-opacity="0.62"/>`);
    // 太极阴阳主体（r=17.5）
    parts.push(`<circle cx="160" cy="44" r="17.5" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.6"/>`);
    parts.push(`<path d="M160 26.5A17.5 17.5 0 0 1 160 61.5A8.75 8.75 0 0 1 160 44A8.75 8.75 0 0 0 160 26.5Z" fill="${INK_DARK}" fill-opacity="0.90"/>`);
    parts.push(`<circle cx="160" cy="35.25" r="2.4" fill="${PAPER_LIT}"/>`);
    parts.push(`<circle cx="160" cy="52.75" r="2.4" fill="${INK_DARK}"/>`);

    // 绘制 6 个六边形灵阵阵眼
    for (let i = 0; i < 6; i++) {
      const n = ARRAY_NODE_POS[i];
      const tone = slotTones[i];
      if (tone) {
        parts.push(`<circle cx="${n.x}" cy="${n.y}" r="13.8" fill="${tone.wash}" fill-opacity="0.18"/>`);
        parts.push(`<polygon points="${hexPoints(n.x, n.y, 10.6)}" fill="${PAPER_LIT}" stroke="${tone.color}" stroke-width="1.5" stroke-linejoin="round"/>`);
        parts.push(`<polygon points="${hexPoints(n.x, n.y, 8.2)}" fill="${tone.wash}" fill-opacity="0.18" stroke="${INK_DARK}" stroke-width="0.75" stroke-opacity="0.55" stroke-linejoin="round"/>`);
        parts.push(arrayNodeRune(i, n.x, n.y, tone.color));
      } else {
        parts.push(`<polygon points="${hexPoints(n.x, n.y, 9.6)}" fill="${SCENE_PAPER}" fill-opacity="0.88" stroke="#6f6b63" stroke-width="1.15" stroke-dasharray="2.8 2.2" stroke-linejoin="round"/>`);
        parts.push(`<circle cx="${n.x}" cy="${n.y}" r="1.8" stroke="#6f6b63" stroke-width="0.95" stroke-opacity="0.65"/>`);
      }
    }

    return parts.join('');
  }

  // 4. 洞府秘境画卷：绵延水墨云山显露四大秘境建筑（藏经阁 / 灵泉池 / 炼器坊 / 灵兽园）
  function buildExploreScene() {
    const jade = '#255d4f';
    const blue = '#2e5077';
    const gold = '#8a611c';
    const red = '#9e3026';
    return [
      sceneScrollFrame(),
      // 连绵云山远岫淡墨三叠
      `<path d="M0 54C28 24 54 20 82 38C108 18 138 14 166 36C194 20 226 18 256 36C282 22 302 22 320 38V88H0Z" fill="${INK_WASH}" fill-opacity="0.09"/>`,
      `<path d="M0 62C34 42 68 44 102 52C136 34 168 38 202 52C238 38 276 40 320 56V88H0Z" fill="${INK_WASH}" fill-opacity="0.14"/>`,
      `<path d="M18 40C42 24 62 24 84 40M118 32C140 18 160 20 182 36M212 34C236 22 258 24 284 38" stroke="${INK_WASH}" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.28"/>`,

      // ① 左侧：藏经阁（三重飞檐古楼塔 + 崖畔孤松 + 窗灯微金）
      `<path d="M16 74C28 62 56 62 72 74V84H16Z" fill="${INK_WASH}" fill-opacity="0.22"/>`,
      // 塔身与飞檐三层
      `<rect x="35.5" y="47" width="17" height="22" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.25"/>`,
      `<rect x="38.5" y="34" width="11" height="13" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.2"/>`,
      `<path d="M44 18V24M33 34C38 31 41 28 44 24C47 28 50 31 55 34Z" fill="${INK_DARK}"/>`,
      `<path d="M29 47C36 44 40 41 44 38C48 41 52 44 59 47Z" fill="${INK_DARK}"/>`,
      `<path d="M26 59C34 56.5 40 54.5 44 52.5C48 54.5 54 56.5 62 59Z" fill="${INK_DARK}"/>`,
      `<rect x="42.2" y="38.5" width="3.6" height="4.8" rx="0.6" fill="${gold}" fill-opacity="0.86"/>`,
      `<rect x="41.8" y="61.0" width="4.4" height="6.8" rx="0.6" fill="${gold}" fill-opacity="0.72"/>`,
      // 藏经阁旁青松
      `<path d="M24 72V56M19 60C22 57 26 57 29 60M20 56C22.5 53.5 25.5 53.5 28 56" stroke="${jade}" stroke-width="1.35" stroke-linecap="round"/>`,

      // ② 中左：灵泉池（峭壁飞瀑直泻 + 拱桥 + 翡翠蒸腾温泉池）
      `<path d="M98 66C106 42 118 32 134 32C146 32 152 44 158 66Z" fill="${INK_WASH}" fill-opacity="0.20"/>`,
      // 飞瀑白练
      `<path d="M127 33C125 44 126 54 124 66H134C133 54 134 44 132 33Z" fill="${PAPER_LIT}" fill-opacity="0.90"/>`,
      `<path d="M128.5 35C127.5 45 128.5 55 127.2 64M131.2 35C130.6 46 131.6 55 130.8 64" stroke="${blue}" stroke-width="1.05" stroke-linecap="round" stroke-opacity="0.72"/>`,
      // 翡翠灵泉池与同心波纹
      `<ellipse cx="131" cy="72.5" rx="25" ry="7.8" fill="${jade}" fill-opacity="0.24" stroke="${jade}" stroke-width="1.15" stroke-opacity="0.74"/>`,
      `<ellipse cx="131" cy="72.5" rx="14" ry="3.8" stroke="${PAPER_LIT}" stroke-width="1.0" stroke-opacity="0.82"/>`,
      // 小拱桥横跨灵泉边缘
      `<path d="M111 67.5C119 61.5 131 61.5 139 67.5" stroke="${INK_DARK}" stroke-width="1.4" stroke-linecap="round"/>`,
      // 泉面袅袅雾气
      `<path d="M116 62C114 58 117 55 115 51M146 62C144 58 147 55 145 51" stroke="${PAPER_LIT}" stroke-width="1.3" stroke-linecap="round" stroke-opacity="0.84"/>`,

      // ③ 中右：炼器坊（山麓重檐锻造殿阁 + 朱金炉火 + 袅袅锻烟火星）
      // 升腾墨烟与赤金火星
      `<path d="M214 39C212 31 220 26 218 18C217 14 222 11 226 9" stroke="${INK_WASH}" stroke-width="2.2" stroke-linecap="round" stroke-opacity="0.32"/>`,
      `<path d="M216 37C215 31 221 27 220 20" stroke="${INK_MID}" stroke-width="1.05" stroke-linecap="round" stroke-opacity="0.48"/>`,
      `<circle cx="212" cy="24" r="1.1" fill="${red}" fill-opacity="0.78"/><circle cx="223" cy="17" r="1.0" fill="#c48e32"/>`,
      // 炼器坊建筑本体与翘角屋檐
      `<rect x="186" y="51" width="38" height="20" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.3"/>`,
      `<path d="M179 51.5C188 47.5 196 43.5 205 39.5C214 43.5 222 47.5 231 51.5Z" fill="${INK_DARK}"/>`,
      `<rect x="211" y="38.5" width="5.5" height="9" fill="${INK_DARK}"/>`,
      // 殿门炽红炉火辉光
      `<path d="M198.5 71V60.5C198.5 57.5 201.4 55.8 205 55.8C208.6 55.8 211.5 57.5 211.5 60.5V71Z" fill="${red}" fill-opacity="0.84"/>`,
      `<path d="M201.5 71C202.0 66.2 203.4 63.6 205.0 61.5C206.6 63.6 208.0 66.2 208.5 71Z" fill="#c48e32"/>`,
      `<path d="M189 56V69M221 56V69" stroke="${INK_MID}" stroke-width="1.0" stroke-opacity="0.62"/>`,

      // ④ 右侧：灵兽园（虬枝苍松高台 + 栖鹤与展翼仙鹤）
      `<path d="M248 73C262 63 292 62 312 73V84H248Z" fill="${jade}" fill-opacity="0.16"/>`,
      // 古松虬干与针叶云盖
      `<path d="M294 74C293 62 296 52 288 43C282 37 272 36 264 38" stroke="${INK_DARK}" stroke-width="2.1" stroke-linecap="round"/>`,
      `<path d="M262 38C268 33 279 32 287 36C293 32 303 33 308 38C302 42 292 42 286 40C279 42 269 42 262 38Z" fill="${jade}" fill-opacity="0.46" stroke="${INK_DARK}" stroke-width="1.15" stroke-linejoin="round"/>`,
      // 栖于松台之仙鹤
      `<path d="M273 66V59.5M276 66V59.5" stroke="${INK_DARK}" stroke-width="1.05" stroke-linecap="round"/>`,
      `<path d="M268 58.2C271 55.2 277.5 55.4 281.5 58.5C277.8 60.8 271.5 60.8 268 58.2Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.15" stroke-linejoin="round"/>`,
      `<path d="M279.5 57.4L282.5 52.8L286.0 53.2" stroke="${INK_DARK}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>`,
      `<circle cx="282.8" cy="52.0" r="0.95" fill="${red}"/>`,
      // 空中展翼仙鹤
      `<path d="M250 26C255 20.5 261.5 21.0 265 25.0C269 20.5 275.5 20.2 281 24.4" stroke="${INK_DARK}" stroke-width="1.35" stroke-linecap="round"/>`,
      `<circle cx="265.2" cy="24.2" r="0.85" fill="${red}"/>`,

      // 串联四境的宣白轻云雾带与山径虚线
      `<path d="M12 75C46 69 78 76 112 72M152 74C174 69 196 74 224 72M236 74C258 68 286 73 308 71" stroke="${PAPER_LIT}" stroke-width="3.2" stroke-linecap="round" stroke-opacity="0.72"/>`,
      `<path d="M70 74C86 72 96 74 106 72M158 73C170 72 178 72 186 71M226 72C236 72 244 73 254 72" stroke="${INK_MID}" stroke-width="0.9" stroke-dasharray="2.5 2.5" stroke-linecap="round" stroke-opacity="0.45"/>`,
    ].join('');
  }

  // 5. 灵松伐木画卷：远黛青峰 + 苍松竹林 + 伐木古斧与原木垛 + 林间白岚 + 朱砂落款「木」
  function buildWoodScene() {
    const pine = inkMixHex('#255d4f', 0.18);
    const bark = inkMixHex('#5c4430', 0.20);
    const gold = inkMixHex('#9b7338', 0.18);
    return [
      sceneScrollFrame(),
      `<path d="M0 48C32 28 68 24 108 38C144 22 188 26 228 40C264 26 296 30 320 38V74H0Z" fill="${INK_WASH}" fill-opacity="0.09"/>`,
      `<path d="M10 46C64 38 122 44 186 38C236 34 282 40 312 36" stroke="${PAPER_LIT}" stroke-width="4.2" stroke-linecap="round" stroke-opacity="0.72"/>`,
      // 左侧苍松双株
      `<path d="M46 76Q44 52 50 30M72 76Q75 54 70 36" stroke="${bark}" stroke-width="3.2" stroke-linecap="round"/>`,
      `<path d="M26 38Q48 22 70 34Q48 44 26 38ZM34 26Q52 14 68 24Q50 32 34 26ZM54 44Q72 30 92 42Q72 50 54 44Z" fill="${pine}" fill-opacity="0.82"/>`,
      // 中景木垛与伐木石斧
      `<circle cx="144" cy="70" r="6.2" fill="${gold}" fill-opacity="0.65" stroke="${bark}" stroke-width="1.3"/>`,
      `<circle cx="156" cy="70" r="6.2" fill="${gold}" fill-opacity="0.72" stroke="${bark}" stroke-width="1.3"/>`,
      `<circle cx="150" cy="60" r="6.0" fill="${gold}" fill-opacity="0.78" stroke="${bark}" stroke-width="1.3"/>`,
      `<path d="M174 74L192 46" stroke="${bark}" stroke-width="2.6" stroke-linecap="round"/>`,
      `<path d="M184 44C194 40 202 44 205 53C197 56 189 55 184 51Z" fill="${INK_DARK}" fill-opacity="0.82" stroke="${INK_DARK}" stroke-width="1.1"/>`,
      // 右侧修竹三竿
      `<path d="M236 78L240 20M250 78L247 26M262 78L267 24" stroke="${pine}" stroke-width="1.8" stroke-linecap="round" stroke-opacity="0.76"/>`,
      `<path d="M240 32L228 28M240 44L252 40M247 36L260 32M267 38L280 34" stroke="${pine}" stroke-width="1.3" stroke-linecap="round" stroke-opacity="0.68"/>`,
      `<path d="M16 77C92 73 212 73 306 77" stroke="${INK_MID}" stroke-width="1.1" stroke-opacity="0.32"/>`,
      artistSealChop(294, 24, '木', 15),
    ].join('');
  }

  // 6. 玄岩采矿画卷：斧劈峭壁 + 矿洞拱门 + 矿镐与星火朱砂晶簇 + 朱砂落款「矿」
  function buildMineScene() {
    const rock = inkMixHex('#3c4a4e', 0.22);
    const ore = inkMixHex('#b87832', 0.16);
    const cin = INK_CINNABAR;
    return [
      sceneScrollFrame(),
      // 峭壁岩层
      `<path d="M0 78L16 32L52 18L94 34L126 22L168 38L212 16L258 30L292 20L320 42V78Z" fill="${rock}" fill-opacity="0.14"/>`,
      `<path d="M14 78L34 40L72 28L108 46L134 78Z" fill="${rock}" fill-opacity="0.28" stroke="${INK_DARK}" stroke-width="1.1" stroke-opacity="0.45"/>`,
      // 拱形矿洞口
      `<path d="M128 78V48C128 32 184 32 184 48V78Z" fill="${INK_DARK}" fill-opacity="0.76"/>`,
      `<path d="M124 78V46C124 27 188 27 188 46V78" stroke="${rock}" stroke-width="3.2" fill="none"/>`,
      // 灵矿晶簇与朱砂星点
      `<polygon points="104,76 112,56 120,76" fill="${ore}" fill-opacity="0.88" stroke="${INK_DARK}" stroke-width="1"/>`,
      `<polygon points="114,76 122,62 128,76" fill="${cin}" fill-opacity="0.82" stroke="${INK_DARK}" stroke-width="0.9"/>`,
      `<polygon points="196,76 206,52 216,76" fill="${ore}" fill-opacity="0.85" stroke="${INK_DARK}" stroke-width="1"/>`,
      `<polygon points="210,76 220,60 228,76" fill="${cin}" fill-opacity="0.75" stroke="${INK_DARK}" stroke-width="0.9"/>`,
      // 矿镐交叉
      `<path d="M236 74L262 42" stroke="#5a432e" stroke-width="2.4" stroke-linecap="round"/>`,
      `<path d="M248 36C260 36 270 42 276 52" stroke="${INK_DARK}" stroke-width="3" stroke-linecap="round"/>`,
      // 洞口星火微芒
      `<circle cx="152" cy="54" r="2.2" fill="#f2cf7c"/><circle cx="164" cy="48" r="1.5" fill="#e87a58"/>`,
      artistSealChop(294, 24, '矿', 15),
    ].join('');
  }

  // 7. 碧溪垂钓画卷：远山孤舟 + 垂柳细丝 + 钓竿涟漪 + 跃水锦鲤 + 朱砂落款「渔」
  function buildFishScene() {
    const water = inkMixHex('#2f6e7c', 0.22);
    const willow = inkMixHex('#2d6b56', 0.22);
    const koi = INK_CINNABAR;
    return [
      sceneScrollFrame(),
      `<path d="M0 44C36 28 76 24 118 36C164 22 214 26 264 38C288 32 308 32 320 36V52H0Z" fill="${INK_WASH}" fill-opacity="0.08"/>`,
      // 青绿水波
      `<rect x="0" y="50" width="320" height="34" fill="${water}" fill-opacity="0.14"/>`,
      `<path d="M12 58Q68 54 128 58T248 58T312 56M24 68Q84 64 148 68T272 68" stroke="${water}" stroke-width="1.15" stroke-opacity="0.46" stroke-linecap="round"/>`,
      // 左侧垂柳枝条
      `<path d="M0 14Q34 18 62 34M22 20Q20 42 18 54M38 24Q36 44 34 56M52 30Q50 46 48 56" stroke="${willow}" stroke-width="1.35" stroke-linecap="round" stroke-opacity="0.72"/>`,
      // 一叶乌篷扁舟与钓竿
      `<path d="M98 60Q126 68 158 60L150 54H106Z" fill="${INK_DARK}" fill-opacity="0.80"/>`,
      `<path d="M124 54Q128 42 136 48Q134 54 124 54Z" fill="#5e4b38"/>`,
      `<path d="M138 48Q174 28 202 32" stroke="#5e4b38" stroke-width="1.4" stroke-linecap="round"/>`,
      `<path d="M202 32Q204 52 202 64" stroke="${INK_MID}" stroke-width="0.75" stroke-dasharray="2 2"/>`,
      // 水面涟漪与跃起朱砂锦鲤
      `<ellipse cx="202" cy="65" rx="18" ry="4.5" stroke="${water}" stroke-width="1.1" stroke-opacity="0.62"/>`,
      `<ellipse cx="202" cy="65" rx="9" ry="2.2" stroke="${PAPER_LIT}" stroke-width="1.1" stroke-opacity="0.85"/>`,
      `<path d="M224 62C230 48 244 46 250 56C244 58 234 62 224 62Z" fill="${koi}" fill-opacity="0.86"/>`,
      `<path d="M250 56L258 51L256 60Z" fill="${koi}" fill-opacity="0.72"/>`,
      artistSealChop(294, 24, '渔', 15),
    ].join('');
  }

  // 8. 洞府锻器画卷：赤焰铸炉 + 古石铁砧 + 炽红剑胚与锻锤火星 + 朱砂落款「锻」
  function buildForgeScene() {
    const iron = inkMixHex('#2c3034', 0.14);
    const fire = '#c84b2c';
    const ember = '#e6a23c';
    return [
      sceneScrollFrame(),
      // 炉火热气与石壁暗影
      `<circle cx="96" cy="52" r="34" fill="${ember}" fill-opacity="0.14"/>`,
      `<path d="M58 76V36C58 22 134 22 134 36V76Z" fill="${iron}" fill-opacity="0.78"/>`,
      `<path d="M74 76V50C74 38 118 38 118 50V76Z" fill="${fire}" fill-opacity="0.82"/>`,
      `<path d="M84 76Q96 48 108 76Z" fill="${ember}" fill-opacity="0.92"/>`,
      // 右中铁砧与炽红长剑胚
      `<path d="M160 76H226L218 62H234L228 54H162L152 60H168Z" fill="${iron}" fill-opacity="0.86"/>`,
      `<polygon points="154,53 230,50 242,52 230,55 154,55" fill="#e86d3a" stroke="#f6d57a" stroke-width="0.9"/>`,
      // 悬空重锤与飞溅火星
      `<path d="M202 22L186 44" stroke="#5b422d" stroke-width="2.6" stroke-linecap="round"/>`,
      `<rect x="192" y="16" width="22" height="11" rx="2" transform="rotate(34 203 21)" fill="${iron}"/>`,
      `<circle cx="182" cy="44" r="2.0" fill="${ember}"/><circle cx="174" cy="36" r="1.5" fill="${fire}"/><circle cx="196" cy="38" r="1.6" fill="#fae296"/><circle cx="216" cy="40" r="1.4" fill="${ember}"/>`,
      artistSealChop(294, 24, '锻', 15),
    ].join('');
  }

  // 9. 剑厨灵膳画卷：青瓷灵灶 + 蒸腾药香白雾 + 竹案鲜鱼灵蔬 + 朱砂落款「膳」
  function buildCookScene() {
    const jade = inkMixHex('#2b6b5c', 0.20);
    const warm = '#c98838';
    const cin = INK_CINNABAR;
    return [
      sceneScrollFrame(),
      // 袅袅仙膳蒸汽
      `<path d="M112 38C106 28 118 22 112 12M132 36C126 24 140 18 134 10M152 38C146 28 158 20 152 12" stroke="${INK_WASH}" stroke-width="2.2" stroke-linecap="round" stroke-opacity="0.28"/>`,
      // 青瓷灵釜与暖灶火
      `<path d="M84 52C84 72 178 72 178 52Z" fill="${jade}" fill-opacity="0.82" stroke="${INK_DARK}" stroke-width="1.3"/>`,
      `<ellipse cx="131" cy="52" rx="47" ry="7.5" fill="#d9e6df" stroke="${INK_DARK}" stroke-width="1.2"/>`,
      `<path d="M104 75Q131 62 158 75Z" fill="${cin}" fill-opacity="0.72"/>`,
      `<path d="M116 75Q131 66 146 75Z" fill="${warm}" fill-opacity="0.88"/>`,
      // 右侧竹案与玉碗灵鱼
      `<rect x="196" y="64" width="76" height="6" rx="2" fill="#7a5a3a" fill-opacity="0.76"/>`,
      `<path d="M206 64C206 54 234 54 234 64Z" fill="#f3ecdc" stroke="${jade}" stroke-width="1.2"/>`,
      `<path d="M242 62C248 55 262 55 268 62Z" fill="${cin}" fill-opacity="0.78"/>`,
      `<circle cx="220" cy="56" r="2.2" fill="${jade}"/>`,
      artistSealChop(294, 24, '膳', 15),
    ].join('');
  }

  // 10. 朱砂制符画卷：紫檀符案 + 悬空金篆灵符 + 狼毫朱砂笔与灵光 + 朱砂落款「符」
  function buildTalismanScene() {
    const gold = '#b8832c';
    const cin = INK_CINNABAR;
    return [
      sceneScrollFrame(),
      // 灵符光晕
      `<circle cx="156" cy="44" r="30" fill="${gold}" fill-opacity="0.14"/>`,
      // 悬空三道黄纸朱砂符
      `<rect x="138" y="14" width="36" height="58" rx="2" fill="#f5e3b0" stroke="${gold}" stroke-width="1.4"/>`,
      `<path d="M156 22V62M146 30H166M148 40Q156 35 164 40Q156 46 148 52H165" stroke="${cin}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
      `<rect x="94" y="24" width="26" height="44" rx="2" transform="rotate(-10 107 46)" fill="#f2e6c4" fill-opacity="0.82" stroke="${gold}" stroke-width="1.1"/>`,
      `<path d="M104 32L108 58M99 42L113 40" stroke="${cin}" stroke-width="1.2" stroke-linecap="round" stroke-opacity="0.75"/>`,
      // 右侧狼毫朱砂笔与砚台
      `<path d="M192 56L242 22" stroke="#4c3826" stroke-width="3" stroke-linecap="round"/>`,
      `<path d="M184 62L194 54L190 64Z" fill="${cin}"/>`,
      `<ellipse cx="224" cy="68" rx="24" ry="7" fill="${INK_DARK}" fill-opacity="0.78"/>`,
      `<ellipse cx="224" cy="67" rx="14" ry="3.5" fill="${cin}" fill-opacity="0.72"/>`,
      artistSealChop(294, 24, '符', 15),
    ].join('');
  }

  const SCENE_LABELS = {
    farm: '九宫仙田 · 采药画卷',
    herb: '九宫仙田 · 采药画卷',
    wood: '苍松幽篁 · 伐木画卷',
    mine: '玄岩灵脉 · 采矿画卷',
    fish: '碧溪孤舟 · 垂钓画卷',
    alchemy: '三昧丹炉 · 炼丹画卷',
    forge: '赤焰铸台 · 锻器画卷',
    cook: '青瓷仙灶 · 灵膳画卷',
    talisman: '朱砂符案 · 制符画卷',
    arrays: '六合灵阵水墨画卷',
    explore: '洞府秘境水墨画卷',
  };

  const sceneCache = Object.create(null);

  function dongfuSceneSvg(tabKind, stateObj = {}) {
    const raw = String(tabKind || '').trim().toLowerCase();
    const mapped = (raw === 'herbs' || raw === 'herb') ? 'farm' : raw;
    const canon = SCENE_LABELS[mapped] ? mapped : 'farm';

    let cacheKey = canon;
    let normalizedTones = null;

    if (canon === 'arrays') {
      const src = stateObj && Array.isArray(stateObj.slotTones) ? stateObj.slotTones : [];
      const keys = [];
      normalizedTones = [];
      for (let i = 0; i < 6; i++) {
        const tk = String(src[i] || '').trim().toLowerCase();
        if (tk && ARRAY_SLOT_TONES[tk]) {
          keys.push(tk);
          normalizedTones.push(ARRAY_SLOT_TONES[tk]);
        } else {
          keys.push('');
          normalizedTones.push(null);
        }
      }
      cacheKey = `arrays|${keys.join(',')}`;
    }

    if (!sceneCache[cacheKey]) {
      let inner;
      if (canon === 'alchemy') {
        inner = buildAlchemyScene();
      } else if (canon === 'wood') {
        inner = buildWoodScene();
      } else if (canon === 'mine') {
        inner = buildMineScene();
      } else if (canon === 'fish') {
        inner = buildFishScene();
      } else if (canon === 'forge') {
        inner = buildForgeScene();
      } else if (canon === 'cook') {
        inner = buildCookScene();
      } else if (canon === 'talisman') {
        inner = buildTalismanScene();
      } else if (canon === 'arrays') {
        inner = buildArraysScene(normalizedTones);
      } else if (canon === 'explore') {
        inner = buildExploreScene();
      } else {
        inner = buildFarmScene();
      }
      const aria = escapeAttr(SCENE_LABELS[canon]);
      sceneCache[cacheKey] = `<svg class="ink-df-scene-svg" viewBox="0 0 320 88" width="320" height="88" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${aria}">${inner}</svg>`;
    }
    return sceneCache[cacheKey];
  }

  /* ==========================================================================
     洞府四大生活殿阁水墨图标 SVG wingSvg(wingId)
     viewBox="0 0 40 40" · 宋韵写意工笔建筑与器物徽章：
     - library（藏经阁）：飞檐宝阁 + 展开剑谱古卷
     - spring（灵泉池）：飞瀑山崖 + 蒸腾翡翠温泉涟漪
     - forge（炼器坊）：古石铁砧 + 锻锤 + 赤金炉火火星
     - beast（灵兽园）：苍松虬枝 + 展翼仙鹤
     按 wingId 缓存，零重复渲染开销
     ========================================================================== */
  const WING_LABELS = {
    library: '藏经阁',
    spring: '灵泉池',
    forge: '炼器坊',
    beast: '灵兽园',
  };

  const WING_DRAWERS = {
    // 1. 藏经阁：重檐飞翘古阁 + 展开古剑谱手卷
    library() {
      const blue = '#2e5077';
      const gold = '#8a611c';
      const red = '#9e3026';
      return [
        `<circle cx="20" cy="20" r="16" fill="${blue}" fill-opacity="0.09"/>`,
        // 上部双层飞檐宝阁
        `<path d="M20 4.5V8.2M12.2 13.8C15.6 12.2 17.8 10.4 20.0 8.2C22.2 10.4 24.4 12.2 27.8 13.8Z" fill="${INK_DARK}"/>`,
        `<path d="M8.8 20.4C13.2 18.6 16.6 16.8 20.0 14.8C23.4 16.8 26.8 18.6 31.2 20.4Z" fill="${INK_DARK}"/>`,
        `<rect x="14.2" y="13.8" width="11.6" height="5.6" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.2"/>`,
        `<rect x="12.2" y="20.2" width="15.6" height="6.2" fill="${blue}" fill-opacity="0.16" stroke="${INK_DARK}" stroke-width="1.2"/>`,
        `<circle cx="20.0" cy="16.6" r="1.4" fill="${gold}"/>`,
        // 下部前景展开剑谱古卷
        `<rect x="8.8" y="24.2" width="22.4" height="10.4" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.35" stroke-linejoin="round"/>`,
        `<rect x="5.8" y="22.8" width="3.2" height="13.2" rx="1.3" fill="${INK_DARK}"/>`,
        `<rect x="31.0" y="22.8" width="3.2" height="13.2" rx="1.3" fill="${INK_DARK}"/>`,
        // 卷中微缩剑意行文与朱印
        `<path d="M12.6 26.8V32.0M16.0 26.8V31.4M19.4 26.8V32.2M22.8 26.8V31.0" stroke="${INK_MID}" stroke-width="1.1" stroke-linecap="round"/>`,
        `<rect x="25.6" y="28.6" width="3.4" height="3.4" rx="0.5" fill="${red}"/>`,
      ].join('');
    },

    // 2. 灵泉池：墨崖飞瀑直落 + 翡翠灵泉同心涟漪 + 袅袅热雾
    spring() {
      const jade = '#255d4f';
      const blue = '#2e5077';
      return [
        `<circle cx="20" cy="20" r="16" fill="${jade}" fill-opacity="0.09"/>`,
        // 两侧墨山峭壁
        `<path d="M5.5 26.5C8.5 14.5 12.2 8.5 16.8 8.2L15.4 26.5Z" fill="${INK_WASH}" fill-opacity="0.28" stroke="${INK_DARK}" stroke-width="1.25" stroke-linejoin="round"/>`,
        `<path d="M34.5 26.5C31.8 15.8 28.4 10.5 23.8 10.2L25.0 26.5Z" fill="${INK_WASH}" fill-opacity="0.24" stroke="${INK_DARK}" stroke-width="1.25" stroke-linejoin="round"/>`,
        // 中央垂落白练飞瀑
        `<path d="M16.2 9.2H23.8C23.0 16.0 23.6 21.5 24.4 27.6H15.6C16.4 21.5 17.0 16.0 16.2 9.2Z" fill="${PAPER_LIT}"/>`,
        `<path d="M18.4 9.6C18.0 15.6 18.6 21.2 17.8 26.8M21.4 9.6C21.0 16.0 21.8 21.4 21.2 26.8" stroke="${blue}" stroke-width="1.35" stroke-linecap="round"/>`,
        // 蒸腾热雾细线
        `<path d="M11.0 24.2C9.6 21.6 11.8 19.6 10.4 17.0M29.4 24.2C28.0 21.6 30.2 19.6 28.8 17.0" stroke="${jade}" stroke-width="1.1" stroke-linecap="round" stroke-opacity="0.72"/>`,
        // 翡翠灵泉池与同心涟漪
        `<ellipse cx="20.0" cy="30.6" rx="14.6" ry="5.0" fill="${jade}" fill-opacity="0.24" stroke="${INK_DARK}" stroke-width="1.35"/>`,
        `<ellipse cx="20.0" cy="30.6" rx="9.2" ry="2.6" stroke="${jade}" stroke-width="1.15"/>`,
        `<path d="M16.4 30.6C18.6 29.8 21.4 29.8 23.6 30.6" stroke="${PAPER_LIT}" stroke-width="1.1" stroke-linecap="round"/>`,
      ].join('');
    },

    // 3. 炼器坊：古石铁砧 + 悬势锻锤 + 赤金淬火灵焰与火星
    forge() {
      const red = '#9e3026';
      const flameGold = '#c48e32';
      return [
        `<circle cx="20" cy="20" r="16" fill="${red}" fill-opacity="0.08"/>`,
        // 赤金炉火与跳动火星
        `<path d="M26.4 7.0C29.8 10.4 30.2 14.8 27.6 17.8C26.0 19.6 23.6 18.8 23.8 16.4C21.6 17.8 21.0 14.0 23.2 11.0C24.4 9.4 25.4 8.2 26.4 7.0Z" fill="${red}" fill-opacity="0.28" stroke="${red}" stroke-width="1.3" stroke-linejoin="round"/>`,
        `<path d="M26.2 11.4C27.6 13.4 27.6 15.8 26.0 17.2C24.8 15.8 25.0 13.4 26.2 11.4Z" fill="${flameGold}"/>`,
        `<circle cx="32.4" cy="14.8" r="1.4" fill="${red}"/><circle cx="30.8" cy="19.6" r="1.1" fill="${flameGold}"/>`,
        // 书法重锻锤
        `<path d="M8.4 13.4L13.8 8.0L18.4 12.6L13.0 18.0Z" fill="${INK_DARK}" stroke="${INK_DARK}" stroke-width="1.1" stroke-linejoin="round"/>`,
        `<path d="M10.4 13.2L13.8 9.8" stroke="${PAPER_LIT}" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.82"/>`,
        `<path d="M15.4 15.4L20.8 20.8" stroke="${INK_DARK}" stroke-width="2.4" stroke-linecap="round"/>`,
        // 厚重古石铁砧
        `<path d="M6.0 24.0H32.6L28.6 28.6H26.2L28.8 33.8H12.2L14.8 28.6H10.6C7.8 28.6 6.0 26.8 6.0 24.0Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.55" stroke-linejoin="round"/>`,
        `<path d="M14.8 28.6H26.2L28.2 33.4H12.8Z" fill="${INK_WASH}" fill-opacity="0.26"/>`,
        `<path d="M18.6 24.0H26.2" stroke="${red}" stroke-width="1.45" stroke-linecap="round"/>`,
      ].join('');
    },

    // 4. 灵兽园：展翼仙鹤翔临苍松虬枝（丹顶朱点）
    beast() {
      const jade = '#255d4f';
      const red = '#9e3026';
      return [
        `<circle cx="20" cy="20" r="16" fill="${jade}" fill-opacity="0.08"/>`,
        // 下方虬曲松枝与翡翠松针簇
        `<path d="M5.5 33.4C12.8 30.8 20.6 29.8 31.8 32.0" stroke="${INK_DARK}" stroke-width="2.0" stroke-linecap="round"/>`,
        `<path d="M14.6 30.8C17.2 28.6 19.6 27.6 22.8 27.6" stroke="${INK_DARK}" stroke-width="1.35" stroke-linecap="round"/>`,
        `<path d="M8.0 30.4C10.2 27.6 13.6 27.2 16.0 29.4M18.6 27.2C21.2 24.6 24.8 24.6 27.0 27.0M26.2 30.6C28.8 28.2 32.2 28.2 34.6 30.4" stroke="${jade}" stroke-width="1.65" stroke-linecap="round"/>`,
        // 展翼水墨仙鹤（宣白羽身 + 浓墨翅梢 + 丹顶朱点）
        // 后翼高扬
        `<path d="M19.8 18.8C15.6 12.6 10.6 9.0 5.4 8.2C8.6 12.8 12.4 16.8 17.6 20.6Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.35" stroke-linejoin="round"/>`,
        `<path d="M6.8 9.2L11.2 12.6M8.8 12.2L13.2 15.0" stroke="${INK_DARK}" stroke-width="1.15" stroke-linecap="round"/>`,
        // 前翼舒展
        `<path d="M21.8 18.6C25.8 13.0 30.2 9.6 35.0 9.6C31.8 14.0 27.6 17.8 22.8 21.2Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.35" stroke-linejoin="round"/>`,
        `<path d="M33.4 10.6L29.0 13.8M31.2 13.6L26.8 16.2" stroke="${INK_DARK}" stroke-width="1.15" stroke-linecap="round"/>`,
        // 鹤身与尾墨羽
        `<path d="M13.2 22.8C16.8 19.6 22.4 19.2 26.2 21.6C23.0 24.4 17.4 25.0 13.2 22.8Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.35" stroke-linejoin="round"/>`,
        `<path d="M13.2 22.8L9.6 25.2L14.4 24.2Z" fill="${INK_DARK}"/>`,
        // 修长鹤颈、喙与丹顶
        `<path d="M25.0 20.8C27.2 18.2 28.4 15.6 29.0 13.6L33.4 14.2" stroke="${INK_DARK}" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<circle cx="29.4" cy="12.8" r="1.35" fill="${red}"/>`,
        // 纤长鹤足微垂欲栖松枝
        `<path d="M19.8 24.0L18.4 28.2M22.0 24.0L21.4 27.8" stroke="${INK_DARK}" stroke-width="1.05" stroke-linecap="round"/>`,
      ].join('');
    },
  };

  const wingSvgCache = Object.create(null);

  function wingSvg(wingId) {
    const raw = String(wingId || '').trim().toLowerCase();
    const canon = WING_DRAWERS[raw] ? raw : 'library';
    if (!wingSvgCache[canon]) {
      const aria = escapeAttr(WING_LABELS[canon]);
      wingSvgCache[canon] = `<svg class="ink-wing-svg" viewBox="0 0 40 40" width="40" height="40" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${aria}">${WING_DRAWERS[canon]()}</svg>`;
    }
    return wingSvgCache[canon];
  }

  /* ==========================================================================
     山海经水墨妖王/妖兽徽章 SVG monsterSvg(nameOrKind = '', size = 48)
     单色松烟焦墨 + 宣白留白 + 克制朱/青目点，彻底取代违和亮绿像素精灵
     支持 11 大妖谱原型：
     - fox    (九尾赤狐/幽影灵狸)
     - toad   (碧潭吞雾蟾/玄冰墨蟾/聚宝蟾)
     - spider (蚀骨玄蛛/千丝毒母/毒蝎)
     - boar   (赤鬃妖彘/赤爪山魈/黑风妖卒)
     - lotus  (噬灵妖莲/血莲/鬼藤)
     - tree   (枯槐/木精妖灵)
     - ghost  (剑骨/白骨剑魂)
     - demon  (魔将/赤炎妖王)
     - frost  (寒渊/霜尸冰灵)
     - dragon (古龙/蛟蟒大妖)
     - beast  (默认山海异兽/石傀)
     ========================================================================== */
  function resolveMonsterKind(nameOrKind) {
    const raw = String(nameOrKind || '').trim();
    if (!raw) return 'beast';
    if (/狐|狸|fox/i.test(raw)) return 'fox';
    if (/蟾|蛙|蛤|toad|frog/i.test(raw)) return 'toad';
    if (/蛛|蝎|毒母|spider|scorpion/i.test(raw)) return 'spider';
    if (/彘|山魈|猪|妖卒|boar|mandrill|orc/i.test(raw)) return 'boar';
    if (/莲|花|藤|lotus|flower|vine/i.test(raw)) return 'lotus';
    if (/枯槐|槐|树|木|草|精|tree|ent/i.test(raw)) return 'tree';
    if (/剑骨|白骨|骨|剑魂|剑灵|残魂|鬼|幽|魂|ghost|skeleton|bone/i.test(raw)) return 'ghost';
    if (/龙|蛟|蟒|蛇|鲲|dragon|wyrm|serpent/i.test(raw)) return 'dragon';
    if (/寒|冰|霜|雪|尸|渊|冻|frost|ice|corpse|wraith/i.test(raw)) return 'frost';
    if (/魔|炎|火|赤|焚|修罗|demon|flame|crimson/i.test(raw)) return 'demon';
    return 'beast';
  }

  const MONSTER_DRAWERS = {
    // 1. 枯槐/妖木：变宽笔锋虬枝 + 飞白树皮皴 + 鬼藤垂锋 + 树洞暗朱妖瞳
    tree() {
      return [
        `<circle cx="24" cy="24" r="18.5" fill="${INK_WASH}" fill-opacity="0.10"/>`,
        `<path d="M8.5 38.5C14.5 36.2 33.5 36.2 39.5 38.5C34.5 41.8 13.5 41.8 8.5 38.5Z" fill="${INK_DARK}" fill-opacity="0.18"/>`,
        // 顶部淡墨枯枝烟岚
        brushArc(8.0, 14.0, 24.0, 4.2, 40.5, 13.5, 1.9, INK_WASH, 0.24),
        // 虬曲盘根与裂皮主干
        `<path d="M12.0 39.2C15.8 35.8 17.6 31.4 17.4 25.8C17.2 21.0 14.4 17.8 9.2 14.8C12.8 14.6 15.8 16.0 18.8 18.8C18.6 13.8 16.4 10.2 13.4 7.4C17.2 8.8 20.2 11.8 21.8 16.0C23.2 11.4 25.8 8.2 30.2 6.8C27.4 10.2 26.2 13.8 26.6 18.0C29.8 15.4 33.4 13.8 38.4 13.2C34.2 16.4 31.0 19.6 29.8 24.4C29.0 29.6 31.2 35.0 36.4 39.2C32.0 38.4 28.8 36.4 26.8 33.4C25.6 36.2 24.8 38.4 24.0 40.4C22.8 38.0 21.8 35.8 20.8 33.2C18.6 36.4 15.8 38.4 12.0 39.2Z" fill="${INK_DARK}"/>`,
        // 干笔飞白树皮皴纹
        `<path d="M20.2 20.4C19.8 25.2 19.4 29.8 17.6 34.0M27.6 22.0C27.2 26.4 28.2 30.8 30.4 34.4" stroke="${PAPER_LIT}" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.52"/>`,
        // 动态收锋垂挂鬼藤与枯枝爪
        brushArc(11.0, 15.2, 7.6, 21.8, 6.8, 29.0, 1.5, INK_MID, 0.85),
        brushArc(36.2, 14.2, 39.8, 21.0, 40.4, 28.4, 1.5, INK_MID, 0.85),
        brushArc(15.6, 9.6, 12.0, 13.0, 9.6, 18.0, 1.15, INK_DARK, 0.80),
        // 树洞幽邃裂口与朱砂妖瞳
        `<path d="M21.4 21.8C22.4 20.2 25.6 20.2 26.6 21.8C27.2 23.8 26.0 26.8 24.0 27.6C22.0 26.8 20.8 23.8 21.4 21.8Z" fill="${PAPER_LIT}" fill-opacity="0.88"/>`,
        `<path d="M22.2 23.8C23.2 22.8 24.8 22.8 25.8 23.8C24.8 24.8 23.2 24.8 22.2 23.8Z" fill="#9e3026"/>`,
        `<circle cx="24.0" cy="23.8" r="0.8" fill="${PAPER_LIT}"/>`,
      ].join('');
    },

    // 2. 剑骨/白骨剑魂：写意交叉剑锋 + 破墨残袍幽影 + 游魂烟带 + 鬼火微瞳
    ghost() {
      return [
        `<circle cx="24" cy="24" r="18.2" fill="${INK_WASH}" fill-opacity="0.11"/>`,
        // 背后交叉残剑与飞白剑气孤弧
        brushArc(7.2, 18.0, 24.0, 4.4, 40.8, 18.0, 1.8, INK_WASH, 0.24),
        `<path d="M9.0 9.6L14.2 12.2L37.4 35.4L34.8 38.0L11.6 14.8Z" fill="${INK_MID}" fill-opacity="0.72"/>`,
        `<path d="M39.0 9.6L33.8 12.2L10.6 35.4L13.2 38.0L36.4 14.8Z" fill="${INK_MID}" fill-opacity="0.72"/>`,
        brushArc(10.2, 33.4, 12.8, 36.2, 15.4, 38.4, 1.9, INK_DARK, 0.92),
        brushArc(37.8, 33.4, 35.2, 36.2, 32.6, 38.4, 1.9, INK_DARK, 0.92),
        // 破墨残袍幽影与两侧游丝残烟
        brushArc(11.6, 26.0, 6.8, 32.4, 9.2, 39.8, 1.4, INK_WASH, 0.56),
        brushArc(36.4, 26.0, 41.2, 32.4, 38.8, 39.8, 1.4, INK_WASH, 0.56),
        `<path d="M24.0 8.2C17.2 8.8 13.0 14.4 13.2 22.4C13.4 28.4 11.4 34.4 9.6 39.2C14.0 37.8 17.6 39.4 21.0 41.2C22.8 38.8 25.2 38.8 27.0 41.2C30.4 39.4 34.0 37.8 38.4 39.2C36.6 34.4 34.6 28.4 34.8 22.4C35.0 14.4 30.8 8.8 24.0 8.2Z" fill="${INK_DARK}"/>`,
        // 宣白枯骨面容
        `<path d="M18.4 18.6C18.4 14.6 20.8 12.4 24.0 12.4C27.2 12.4 29.6 14.6 29.6 18.6C29.6 21.8 28.0 24.4 26.6 25.6V28.4H21.4V25.6C20.0 24.4 18.4 21.8 18.4 18.6Z" fill="${PAPER_LIT}"/>`,
        `<path d="M19.8 19.0L22.8 20.2L20.4 21.6Z" fill="${INK_DARK}"/>`,
        `<path d="M28.2 19.0L25.2 20.2L27.6 21.6Z" fill="${INK_DARK}"/>`,
        `<circle cx="21.2" cy="20.2" r="0.85" fill="#9e3026"/>`,
        `<circle cx="26.8" cy="20.2" r="0.85" fill="#9e3026"/>`,
        `<path d="M22.2 26.2V28.4M24.0 26.0V28.4M25.8 26.2V28.4" stroke="${INK_DARK}" stroke-width="1.0" stroke-linecap="round"/>`,
        `<path d="M15.8 29.8C18.4 32.6 21.4 34.2 24.0 34.2C26.6 34.2 29.6 32.6 32.2 29.8" stroke="${PAPER_LIT}" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.54"/>`,
      ].join('');
    },

    // 3. 魔将/赤炎妖王：狂草焰云墨势 + 双锋尖角假面 + 獠牙 + 眉心朱印
    demon() {
      return [
        // 背后翻涌焦墨妖焰晕与狂草撇锋
        `<path d="M10.4 32.2C6.8 24.2 9.4 13.8 17.6 9.8C15.2 13.8 16.0 16.8 18.2 18.4C19.6 12.0 23.0 7.6 27.6 6.4C26.0 11.4 27.4 14.6 30.2 16.6C32.4 13.6 34.8 11.8 37.8 11.6C39.6 18.8 39.2 27.4 35.4 34.2C30.4 39.6 16.2 39.6 10.4 32.2Z" fill="${INK_WASH}" fill-opacity="0.16"/>`,
        brushArc(7.2, 26.0, 5.4, 15.0, 12.4, 6.2, 1.8, INK_DARK, 0.34),
        brushArc(40.8, 26.0, 42.6, 15.0, 35.6, 6.2, 1.8, INK_DARK, 0.34),
        // 弯曲尖角与威严魔面轮廓
        `<path d="M15.4 15.8C11.2 13.0 9.6 8.8 11.4 5.4C13.6 8.4 16.2 10.6 19.6 12.2C22.4 11.4 25.6 11.4 28.4 12.2C31.8 10.6 34.4 8.4 36.6 5.4C38.4 8.8 36.8 13.0 32.6 15.8C35.2 20.0 35.6 26.2 32.8 31.8C30.2 36.8 26.8 39.8 24.0 40.8C21.2 39.8 17.8 36.8 15.2 31.8C12.4 26.2 12.8 20.0 15.4 15.8Z" fill="${INK_DARK}"/>`,
        // 宣白变宽眉弓锋线
        brushArc(15.2, 19.6, 19.4, 17.6, 23.4, 21.6, 1.35, PAPER_LIT, 0.92),
        brushArc(32.8, 19.6, 28.6, 17.6, 24.6, 21.6, 1.35, PAPER_LIT, 0.92),
        `<path d="M16.8 23.0L22.2 24.4L18.4 26.0Z" fill="#9e3026"/>`,
        `<path d="M31.2 23.0L25.8 24.4L29.6 26.0Z" fill="#9e3026"/>`,
        `<circle cx="19.4" cy="24.3" r="0.7" fill="${PAPER_LIT}"/>`,
        `<circle cx="28.6" cy="24.3" r="0.7" fill="${PAPER_LIT}"/>`,
        `<polygon points="24.0,14.8 25.6,17.6 24.0,20.4 22.4,17.6" fill="#9e3026"/>`,
        `<path d="M18.2 32.6L19.6 29.2L21.4 32.8M29.8 32.6L28.4 29.2L26.6 32.8" fill="${PAPER_LIT}"/>`,
        `<path d="M19.2 33.4C22.0 34.4 26.0 34.4 28.8 33.4" stroke="${PAPER_LIT}" stroke-width="1.05" stroke-linecap="round" stroke-opacity="0.75"/>`,
      ].join('');
    },

    // 4. 寒渊/霜尸冰灵：玄冰棘冠 + 寒雾游笔丝带 + 冰青冷瞳
    frost() {
      const ice = inkMixHex('#2e5077', 0.3);
      return [
        `<circle cx="24" cy="24" r="18.2" fill="${ice}" fill-opacity="0.11"/>`,
        // 环绕寒雾游丝笔意
        brushArc(6.4, 30.8, 14.0, 12.0, 38.4, 15.2, 1.7, ice, 0.24),
        `<path d="M24.0 5.4L26.8 14.4L24.0 16.6L21.2 14.4Z" fill="${INK_DARK}"/>`,
        `<path d="M14.2 8.6L19.6 15.6L16.4 17.8L13.0 14.0Z" fill="${INK_MID}"/>`,
        `<path d="M33.8 8.6L28.4 15.6L31.6 17.8L35.0 14.0Z" fill="${INK_MID}"/>`,
        `<path d="M14.6 21.0C15.2 15.6 19.2 13.0 24.0 13.0C28.8 13.0 32.8 15.6 33.4 21.0C34.2 27.6 36.2 33.4 38.6 37.8C34.0 36.4 30.8 38.0 27.8 40.6C25.8 38.2 22.2 38.2 20.2 40.6C17.2 38.0 14.0 36.4 9.4 37.8C11.8 33.4 13.8 27.6 14.6 21.0Z" fill="${INK_DARK}"/>`,
        `<path d="M18.6 20.4C19.4 16.8 21.4 15.6 24.0 15.6C26.6 15.6 28.6 16.8 29.4 20.4C28.6 24.6 26.6 27.2 24.0 27.8C21.4 27.2 19.4 24.6 18.6 20.4Z" fill="${PAPER_LIT}" fill-opacity="0.90"/>`,
        `<path d="M20.2 21.2H22.8L21.4 22.8ZM27.8 21.2H25.2L26.6 22.8Z" fill="${ice}"/>`,
        `<path d="M8.0 24.6L11.6 23.0L9.8 27.2Z M40.0 24.6L36.4 23.0L38.2 27.2Z" fill="${ice}" fill-opacity="0.72"/>`,
        `<path d="M15.8 32.0C19.6 30.2 28.4 30.2 32.2 32.0" stroke="${PAPER_LIT}" stroke-width="1.0" stroke-linecap="round" stroke-opacity="0.54"/>`,
      ].join('');
    },

    // 5. 古龙/蛟蟒：盘旋苍龙墨势 + 变宽长须 + 墨云游带 + 宣白龙珠
    dragon() {
      return [
        // 淡墨云海游笔回环
        brushArc(7.6, 33.0, 24.0, 41.2, 40.4, 31.8, 2.4, INK_WASH, 0.22),
        brushArc(11.0, 12.2, 26.0, 4.0, 39.2, 13.4, 1.5, INK_WASH, 0.18),
        // 盘曲 S 形苍龙身躯
        `<path d="M35.8 36.2C28.2 38.4 18.2 37.6 14.2 32.8C10.8 28.8 13.8 23.8 20.2 22.8C26.8 21.8 31.8 19.2 30.4 14.8C29.4 11.4 25.0 10.2 20.8 11.8L16.4 13.6L19.8 16.4C17.4 17.6 14.4 17.6 11.8 15.8C13.6 12.2 16.8 9.2 21.6 8.2C28.6 6.8 35.6 10.6 35.8 16.4C36.0 22.2 30.4 25.4 23.4 26.8C18.8 27.6 17.6 30.0 19.6 32.2C22.4 35.0 29.8 35.2 35.8 33.2Z" fill="${INK_DARK}"/>`,
        // 变宽笔锋龙角与飘逸收锋龙须
        brushArc(20.6, 9.2, 19.2, 7.2, 17.8, 4.8, 1.35, INK_DARK, 0.94),
        brushArc(23.0, 8.8, 22.6, 6.8, 22.0, 4.6, 1.25, INK_DARK, 0.92),
        brushArc(14.0, 15.6, 9.8, 17.6, 6.6, 22.8, 1.45, INK_DARK, 0.88),
        `<path d="M26.6 25.0C21.8 26.0 18.2 27.6 16.6 29.8" stroke="${PAPER_LIT}" stroke-width="1.05" stroke-linecap="round" stroke-opacity="0.66"/>`,
        `<circle cx="17.8" cy="12.2" r="1.05" fill="#9e3026"/>`,
        `<circle cx="11.4" cy="24.2" r="3.1" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.35"/>`,
        `<circle cx="10.6" cy="23.4" r="0.9" fill="#9e3026" fill-opacity="0.76"/>`,
      ].join('');
    },

    // 6. 默认山海异兽/石傀：斧劈皴兽首 + 笔锋鬃角 + 饕餮卷云眉纹 + 幽朱双瞳
    beast() {
      return [
        `<circle cx="24" cy="24" r="18.0" fill="${INK_WASH}" fill-opacity="0.11"/>`,
        // 两侧斧劈皴气势墨弧
        brushArc(6.2, 22.0, 8.8, 12.2, 17.6, 8.2, 1.7, INK_WASH, 0.28),
        brushArc(41.8, 22.0, 39.2, 12.2, 30.4, 8.2, 1.7, INK_WASH, 0.28),
        // 雄浑斧劈皴兽首与岩肩
        `<path d="M8.8 36.8L11.2 23.8L8.4 15.2L15.4 16.4L19.6 9.8L24.0 13.6L28.4 9.8L32.6 16.4L39.6 15.2L36.8 23.8L39.2 36.8C34.2 39.2 13.8 39.2 8.8 36.8Z" fill="${INK_DARK}"/>`,
        // 宣白变宽饕餮卷云眉纹与鼻脊
        brushArc(13.4, 20.4, 17.6, 17.2, 22.0, 20.8, 1.35, PAPER_LIT, 0.90),
        brushArc(34.6, 20.4, 30.4, 17.2, 26.0, 20.8, 1.35, PAPER_LIT, 0.90),
        `<path d="M24.0 17.8V28.4" stroke="${PAPER_LIT}" stroke-width="1.1" stroke-linecap="round" stroke-opacity="0.72"/>`,
        `<circle cx="18.2" cy="23.6" r="1.65" fill="#9e3026"/>`,
        `<circle cx="29.8" cy="23.6" r="1.65" fill="#9e3026"/>`,
        `<circle cx="17.8" cy="23.1" r="0.55" fill="${PAPER_LIT}"/>`,
        `<circle cx="29.4" cy="23.1" r="0.55" fill="${PAPER_LIT}"/>`,
        `<path d="M16.8 32.0L18.6 29.0L20.4 32.0H27.6L29.4 29.0L31.2 32.0" stroke="${PAPER_LIT}" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.82"/>`,
      ].join('');
    },

    // 7. 九尾赤狐/幽影灵狸：舒展扇形九尾墨毫 + 灵巧尖耳伏身剪影 + 飞白尾锋 + 丹朱狐瞳
    fox() {
      return [
        `<circle cx="24" cy="24" r="18.2" fill="${INK_WASH}" fill-opacity="0.11"/>`,
        // 扇形舒展多尾泼墨弧笔（五道主尾向右上、正上与右侧奔逸甩锋）
        brushArc(22.0, 32.0, 34.0, 34.0, 42.4, 24.4, 3.1, INK_MID, 0.72),
        brushArc(21.4, 31.0, 36.2, 26.4, 41.6, 14.8, 3.4, INK_DARK, 0.84),
        brushArc(20.6, 30.2, 31.6, 16.4, 34.6, 6.4, 3.5, INK_DARK, 0.88),
        brushArc(19.8, 30.0, 23.4, 14.2, 23.8, 5.6, 3.2, INK_MID, 0.78),
        brushArc(18.8, 30.6, 14.4, 16.8, 12.2, 8.8, 2.8, INK_WASH, 0.68),
        // 尾梢朱砂轻染与宣白飞白毛锋
        `<path d="M34.6 6.4C33.4 9.6 32.2 11.4 30.6 13.0M41.6 14.8C39.2 17.6 37.2 19.4 34.8 20.6M23.8 5.6C23.4 9.0 23.0 11.0 22.4 13.0" stroke="${INK_CINNABAR}" stroke-width="1.35" stroke-linecap="round" stroke-opacity="0.72"/>`,
        `<path d="M26.6 25.0C30.8 20.4 34.8 16.2 38.2 14.2M24.2 24.4C27.0 18.6 29.6 13.4 32.2 9.2" stroke="${PAPER_LIT}" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.62"/>`,
        // 灵动伏跃狐身与昂扬尖耳狐首
        `<path d="M12.6 38.4C15.2 35.6 17.4 31.4 17.8 26.8C15.2 26.0 11.8 24.8 8.6 23.4C10.8 20.4 13.4 18.6 16.2 17.6C15.2 14.2 15.4 11.2 17.0 9.4C18.8 11.4 20.0 13.8 20.6 16.4C22.4 13.4 24.4 11.2 26.8 10.4C26.6 13.8 25.8 16.8 24.4 19.4C27.2 22.0 28.4 26.2 27.6 31.4C27.2 34.6 28.6 37.0 31.2 38.6C26.4 38.8 22.6 38.0 20.4 36.2C18.4 38.0 15.6 38.8 12.6 38.4Z" fill="${INK_DARK}"/>`,
        // 胸颈宣白绒毛笔触与丹朱斜挑狐眼
        `<path d="M17.2 26.6C19.8 27.8 22.2 27.6 24.2 25.8" stroke="${PAPER_LIT}" stroke-width="1.25" stroke-linecap="round" stroke-opacity="0.82"/>`,
        `<path d="M13.6 21.4L18.2 20.2L16.4 22.8Z" fill="#9e3026"/>`,
        `<circle cx="16.2" cy="21.3" r="0.65" fill="${PAPER_LIT}"/>`,
        // 细锐狐须游笔
        brushArc(11.4, 24.4, 8.6, 25.4, 6.2, 27.2, 0.85, INK_DARK, 0.72),
      ].join('');
    },

    // 8. 碧潭吞雾蟾/玄冰墨蟾：敦实阔腮水墨巨蟾 + 鼓突琥珀朱瞳 + 升腾墨雾水泡
    toad() {
      const amber = '#b87828';
      return [
        `<circle cx="24" cy="24" r="18.2" fill="${INK_WASH}" fill-opacity="0.12"/>`,
        // 潭面墨雾水波纹与升腾寒雾气泡
        brushArc(6.2, 37.8, 24.0, 42.4, 41.8, 37.6, 2.2, INK_WASH, 0.30),
        `<circle cx="11.8" cy="13.2" r="2.6" fill="${PAPER_LIT}" fill-opacity="0.72" stroke="${INK_MID}" stroke-width="1.15"/>`,
        `<circle cx="11.0" cy="12.4" r="0.7" fill="${PAPER_LIT}"/>`,
        `<circle cx="36.2" cy="11.4" r="3.2" fill="${PAPER_LIT}" fill-opacity="0.74" stroke="${INK_MID}" stroke-width="1.2"/>`,
        `<circle cx="35.2" cy="10.4" r="0.85" fill="${PAPER_LIT}"/>`,
        `<circle cx="24.4" cy="8.6" r="1.9" fill="${PAPER_LIT}" fill-opacity="0.68" stroke="${INK_WASH}" stroke-width="1.0"/>`,
        // 蹲伏宽厚墨蟾身躯与外撑后腿
        `<path d="M7.6 35.6C6.4 31.2 8.2 25.6 12.2 22.8C11.4 18.8 14.2 15.6 18.2 16.4C20.2 17.0 21.8 18.2 24.0 18.2C26.2 18.2 27.8 17.0 29.8 16.4C33.8 15.6 36.6 18.8 35.8 22.8C39.8 25.6 41.6 31.2 40.4 35.6C37.6 37.2 34.4 36.4 32.6 35.0C28.8 37.6 19.2 37.6 15.4 35.0C13.6 36.4 10.4 37.2 7.6 35.6Z" fill="${INK_DARK}"/>`,
        // 蟾背宣白墨瘤点与阔口吞雾弧线
        `<circle cx="20.6" cy="24.2" r="1.0" fill="${PAPER_LIT}" fill-opacity="0.58"/>`,
        `<circle cx="27.4" cy="24.2" r="1.0" fill="${PAPER_LIT}" fill-opacity="0.58"/>`,
        `<circle cx="24.0" cy="22.4" r="1.15" fill="${PAPER_LIT}" fill-opacity="0.64"/>`,
        `<path d="M13.6 29.8C18.6 32.8 29.4 32.8 34.4 29.8" stroke="${PAPER_LIT}" stroke-width="1.45" stroke-linecap="round" stroke-opacity="0.86"/>`,
        `<path d="M16.4 34.2C20.4 35.6 27.6 35.6 31.6 34.2" stroke="${PAPER_LIT}" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.48"/>`,
        // 鼓突琥珀朱砂双巨瞳
        `<circle cx="16.4" cy="19.6" r="3.2" fill="${amber}" stroke="${INK_DARK}" stroke-width="1.1"/>`,
        `<circle cx="31.6" cy="19.6" r="3.2" fill="${amber}" stroke="${INK_DARK}" stroke-width="1.1"/>`,
        `<circle cx="16.4" cy="19.6" r="1.55" fill="#9e3026"/>`,
        `<circle cx="31.6" cy="19.6" r="1.55" fill="#9e3026"/>`,
        `<circle cx="15.7" cy="18.9" r="0.65" fill="${PAPER_LIT}"/>`,
        `<circle cx="30.9" cy="18.9" r="0.65" fill="${PAPER_LIT}"/>`,
      ].join('');
    },

    // 9. 蚀骨玄蛛/千丝毒母：外张八足凌厉笔锋 + 鼓腹朱砂沙漏背印 + 蛛网墨丝
    spider() {
      return [
        `<circle cx="24" cy="24" r="18.2" fill="${INK_WASH}" fill-opacity="0.11"/>`,
        // 背景若隐若现寒丝蛛网弧线
        `<path d="M10.0 10.0C17.0 14.0 31.0 14.0 38.0 10.0M8.0 24.0C16.0 21.0 32.0 21.0 40.0 24.0M24.0 6.0V12.4" stroke="${INK_WASH}" stroke-width="0.8" stroke-linecap="round" stroke-opacity="0.28"/>`,
        // 八条关节外张焦墨蛛足（左四右四，折膝锐锋）
        `<path d="M20.4 26.8L11.8 18.6L6.6 10.6M19.8 28.6L9.8 24.2L5.6 19.6M19.8 30.6L9.8 31.8L6.4 37.8M21.0 32.4L13.6 37.4L11.4 42.2" stroke="${INK_DARK}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<path d="M27.6 26.8L36.2 18.6L41.4 10.6M28.2 28.6L38.2 24.2L42.4 19.6M28.2 30.6L38.2 31.8L41.6 37.8M27.0 32.4L34.4 37.4L36.6 42.2" stroke="${INK_DARK}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>`,
        // 饱胀黑曜蛛腹 + 头胸部 + 毒螯
        `<ellipse cx="24.0" cy="18.8" rx="7.8" ry="9.2" fill="${INK_DARK}"/>`,
        `<circle cx="24.0" cy="30.6" r="4.6" fill="${INK_DARK}"/>`,
        `<path d="M21.0 34.4L19.6 38.8L22.4 35.6ZM27.0 34.4L28.4 38.8L25.6 35.6Z" fill="${INK_DARK}"/>`,
        `<path d="M20.2 37.2L19.8 38.6M27.8 37.2L28.2 38.6" stroke="${PAPER_LIT}" stroke-width="0.9" stroke-linecap="round"/>`,
        // 蛛腹背脊醒目朱砂沙漏毒印
        `<polygon points="21.0,14.2 27.0,14.2 24.0,18.8 27.0,23.4 21.0,23.4 24.0,18.8" fill="#9e3026"/>`,
        `<circle cx="24.0" cy="16.2" r="0.65" fill="${PAPER_LIT}" fill-opacity="0.85"/>`,
        `<circle cx="24.0" cy="21.4" r="0.65" fill="${PAPER_LIT}" fill-opacity="0.85"/>`,
        // 4 枚朱砂小蛛眼
        `<circle cx="22.4" cy="31.8" r="0.95" fill="#9e3026"/>`,
        `<circle cx="25.6" cy="31.8" r="0.95" fill="#9e3026"/>`,
        `<circle cx="20.6" cy="30.8" r="0.65" fill="#9e3026"/>`,
        `<circle cx="27.4" cy="30.8" r="0.65" fill="#9e3026"/>`,
      ].join('');
    },

    // 10. 赤鬃妖彘/赤爪山魈/黑风妖卒：重肩冲锋墨势 + 脊背锯齿鬃刺 + 上弯双象牙巨獠牙
    boar() {
      return [
        `<circle cx="24" cy="24" r="18.2" fill="${INK_WASH}" fill-opacity="0.12"/>`,
        // 疾冲墨尘与背鬃狂草扫锋
        brushArc(28.0, 10.2, 37.6, 12.6, 42.6, 20.6, 2.2, INK_WASH, 0.34),
        brushArc(30.4, 34.4, 37.4, 36.2, 42.4, 34.8, 1.8, INK_DARK, 0.28),
        // 弓背雄浑重肩猛兽剪影 + 锯齿背脊鬃毛
        `<path d="M9.6 29.6C9.2 24.2 12.0 19.6 15.8 17.6L14.2 12.6L19.0 14.8L22.2 9.4L25.4 13.4L29.6 9.8L31.0 15.0L35.8 13.8L34.6 19.4C37.6 22.8 39.0 27.6 37.8 33.4L34.4 39.2L30.8 39.0L31.4 33.8C27.2 34.8 22.2 34.8 18.6 33.6L17.4 39.0L13.6 38.8L14.4 32.8C11.6 32.2 10.0 31.2 9.6 29.6Z" fill="${INK_DARK}"/>`,
        // 宣白飞白肩肌线条
        `<path d="M21.4 18.4C25.4 19.6 29.0 22.2 31.4 26.2M26.2 16.4C29.4 18.2 32.2 20.8 33.8 24.0" stroke="${PAPER_LIT}" stroke-width="1.0" stroke-linecap="round" stroke-opacity="0.54"/>`,
        // 醒目上弯双象牙巨獠牙（前长后副，宣白衬焦墨轮廓）
        `<path d="M12.4 29.4C8.4 28.4 6.2 24.6 7.0 19.4C8.8 22.4 10.8 24.6 14.2 26.2Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.25" stroke-linejoin="round"/>`,
        `<path d="M15.8 30.8C13.2 29.4 11.4 26.4 12.2 22.6C14.0 25.0 15.6 26.8 17.8 28.0Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.15" stroke-linejoin="round"/>`,
        // 凶戾赤朱怒瞳与鼻息
        `<path d="M15.4 21.6L20.4 23.0L17.2 24.8Z" fill="#9e3026"/>`,
        `<circle cx="17.6" cy="23.0" r="0.65" fill="${PAPER_LIT}"/>`,
        `<circle cx="11.4" cy="26.4" r="0.85" fill="${PAPER_LIT}" fill-opacity="0.72"/>`,
      ].join('');
    },

    // 11. 噬灵妖莲/血莲/鬼藤：暗墨六瓣怒放妖莲 + 棘刺盘藤 + 莲心赤红妖瞳
    lotus() {
      return [
        `<circle cx="24" cy="24" r="18.2" fill="${INK_WASH}" fill-opacity="0.11"/>`,
        // 底部缠绕棘刺墨藤
        brushArc(7.4, 38.4, 15.8, 41.6, 24.0, 36.2, 2.0, INK_DARK, 0.78),
        brushArc(40.6, 38.4, 32.2, 41.6, 24.0, 36.2, 2.0, INK_DARK, 0.78),
        // 外层舒展大妖莲瓣（左、右、上三主瓣）
        `<path d="M24.0 7.0C28.8 12.2 30.0 19.8 27.6 28.4H20.4C18.0 19.8 19.2 12.2 24.0 7.0Z" fill="${INK_DARK}"/>`,
        `<path d="M7.2 19.6C13.2 16.4 19.8 18.0 23.4 26.8L18.4 33.4C11.4 30.8 7.6 25.8 7.2 19.6Z" fill="${INK_DARK}"/>`,
        `<path d="M40.8 19.6C34.8 16.4 28.2 18.0 24.6 26.8L29.6 33.4C36.6 30.8 40.4 25.8 40.8 19.6Z" fill="${INK_DARK}"/>`,
        // 中层斜展尖瓣 + 下层托瓣（层次丰富的六瓣妖莲剪影）
        `<path d="M12.6 10.8C17.8 12.6 21.4 17.6 22.4 26.2L17.0 27.6C13.2 22.4 11.6 16.6 12.6 10.8Z" fill="${INK_MID}"/>`,
        `<path d="M35.4 10.8C30.2 12.6 26.6 17.6 25.6 26.2L31.0 27.6C34.8 22.4 36.4 16.6 35.4 10.8Z" fill="${INK_MID}"/>`,
        `<path d="M14.2 35.4C17.8 32.0 21.0 30.8 24.0 31.6C27.0 30.8 30.2 32.0 33.8 35.4C29.4 38.2 18.6 38.2 14.2 35.4Z" fill="${INK_DARK}"/>`,
        // 花瓣宣白飞白叶脉与瓣尖微朱
        `<path d="M24.0 10.6V21.0M10.4 21.6L18.6 27.2M37.6 21.6L29.4 27.2" stroke="${PAPER_LIT}" stroke-width="0.95" stroke-linecap="round" stroke-opacity="0.58"/>`,
        `<path d="M24.0 7.0L25.4 11.0L24.0 12.4L22.6 11.0Z" fill="#9e3026" fill-opacity="0.84"/>`,
        // 莲心怒睁赤红妖瞳（宣白杏眼 + 朱砂虹膜 + 竖直墨瞳仁）
        `<path d="M16.8 26.4C19.4 22.4 28.6 22.4 31.2 26.4C28.6 30.4 19.4 30.4 16.8 26.4Z" fill="${PAPER_LIT}" stroke="${INK_DARK}" stroke-width="1.25" stroke-linejoin="round"/>`,
        `<circle cx="24.0" cy="26.4" r="3.1" fill="#9e3026"/>`,
        `<ellipse cx="24.0" cy="26.4" rx="0.95" ry="2.55" fill="${INK_DARK}"/>`,
        `<circle cx="23.0" cy="25.4" r="0.7" fill="${PAPER_LIT}"/>`,
      ].join('');
    },
  };

  const monsterSvgCache = Object.create(null);

  function monsterSvg(nameOrKind = '', size = 48) {
    const kind = resolveMonsterKind(nameOrKind);
    const sz = Math.max(16, Math.min(160, Math.round(Number(size) || 48)));
    const labelText = String(nameOrKind || '').trim() || '山海妖兽';
    const key = `${kind}|${sz}|${labelText}`;
    if (!monsterSvgCache[key]) {
      const aria = escapeAttr(labelText);
      // sw43：双层淡墨烟雾晕环（外圈湿墨淡渗 + 内圈烟墨气场）+ 书法孤弧气势 + 枯笔扫地 + 朱砂点睛
      const rawInner = (MONSTER_DRAWERS[kind] || MONSTER_DRAWERS.beast)();
      const seed = inkSeed(kind);
      let replaced = false;
      const auraHalo = (r, col, op) =>
        inkBlotBackdrop(24, 24.4, r * 1.04, seed + 0.85, col, Math.min(0.11, op * 0.72), { specks: 3 })
        + inkBlotBackdrop(24, 24.4, r * 0.80, seed, col, Math.min(0.20, op * 1.32), { specks: 4 })
        + brushArc(6.2, 34.4, 14.5, 42.4, 38.6, 36.8, 1.5, col, Math.min(0.32, op * 2.1));
      const inner = drySwipe(7.2, 42.6, 41.2, 40.0, 3.1, INK_DARK, 0.17) + rawInner
        .replace(/<circle cx="24" cy="24" r="(1[0-9](?:\.[0-9]+)?)" fill="([^"]+)" fill-opacity="([0-9.]+)"\/>/, (m, r, col, op) => {
          replaced = true;
          return auraHalo(Number(r), col, Number(op));
        })
        .replace(/#9e3026/g, INK_CINNABAR);
      const innerFinal = replaced ? inner : auraHalo(17.5, INK_WASH, 0.12) + inner;
      monsterSvgCache[key] = `<svg class="ink-monster-svg ink-monster-${kind}" viewBox="0 0 48 48" width="${sz}" height="${sz}" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${aria}">${innerFinal}</svg>`;
    }
    return monsterSvgCache[key];
  }

  root.InkIcons = {
    artifactSvg,
    artifactDataUri,
    customSwordSvg,
    monsterSvg,
    swordOrbSvg,
    cultivatorFigureSvg,
    herbSvg,
    dongfuSceneSvg,
    wingSvg,
    uiSvg,
    slotLabel,
    tierColor,
    normalizeSlot,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = root.InkIcons;
  }
})(typeof window !== 'undefined' ? window : globalThis);
