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

  /* ==========================================================================
     极简水墨 UI 图标库 uiSvg(kind, tone = 'ink')
     28×28 视图、默认 20×20 渲染：浓墨书法骨线 + 矿色淡彩微点/晕染，按 kind|tone 缓存
     ========================================================================== */
  const UI_TONES = {
    ink: '#1f1d1a',
    jade: '#255d4f',
    gold: '#8a611c',
    red: '#9e3026',
    blue: '#2e5077',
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
      uiSvgCache[cacheKey] = `<svg class="ink-ui-svg" viewBox="0 0 28 28" width="20" height="20" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${drawer(ink, accent)}</svg>`;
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
  ];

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
      cultivatorInnerCache[st] = buildCultivatorInner(st);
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

  root.InkIcons = {
    artifactSvg,
    artifactDataUri,
    swordOrbSvg,
    cultivatorFigureSvg,
    uiSvg,
    slotLabel,
    tierColor,
    normalizeSlot,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = root.InkIcons;
  }
})(typeof window !== 'undefined' ? window : globalThis);
