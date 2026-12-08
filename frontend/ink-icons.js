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

  /* 伴身本命飞剑水墨徽章 SVG（按境界 0..6 阶演化：古剑出鞘 → 青霜灵剑 → 太虚凝剑 → 化形仙剑）
     彻底替代纯文字“胚/剑/识”，以工笔写意飞剑 + 飞白剑弧 + 剑穗呈现剑道意境 */
  function swordOrbSvg(realmStage = 0, forgeLv = 0, label = '') {
    const st = Math.max(0, Math.min(6, Number(realmStage) || 0));
    const palette = [
      { accent: '#2b3331', wash: '#5c6460', gem: '#6f6a5e' }, // 0 凡胎 · 墨铁古剑
      { accent: '#255d4f', wash: '#3f7f6f', gem: '#255d4f' }, // 1 炼体 · 青霜灵剑
      { accent: '#2e5077', wash: '#4e749f', gem: '#2e5077' }, // 2 炼气 · 太虚灵剑
      { accent: '#255d4f', wash: '#3f7f6f', gem: '#8a611c' }, // 3 筑基 · 青莲御剑
      { accent: '#8a611c', wash: '#b2873a', gem: '#8a611c' }, // 4 凝丹 · 金芒仙剑
      { accent: '#7a2f27', wash: '#b24b3e', gem: '#9e3026' }, // 5 元婴 · 赤霄神剑
      { accent: '#1f1d1a', wash: '#8a611c', gem: '#9e3026' }, // 6 化神 · 鸿蒙道剑
    ][st];
    const aria = escapeAttr(label || (forgeLv > 0 ? `本命飞剑 +${forgeLv}` : '本命飞剑'));
    const halo = st >= 2
      ? `<circle cx="24" cy="24" r="18.2" stroke="${palette.accent}" stroke-width="0.9" stroke-dasharray="5 3.5" stroke-opacity="0.42"/>`
      : '';
    const extraAura = st >= 3
      ? `<path d="M10.5 34.5C15.5 39.2 26.8 40.4 35.8 33.8" stroke="${palette.wash}" stroke-width="1.25" stroke-linecap="round" stroke-opacity="0.45"/>`
      : '';
    return [
      `<svg class="ink-sword-orb-svg" viewBox="0 0 48 48" width="38" height="38" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${aria}">`,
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

  root.InkIcons = {
    artifactSvg,
    artifactDataUri,
    swordOrbSvg,
    slotLabel,
    tierColor,
    normalizeSlot,
  };
})(window);
