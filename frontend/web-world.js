/* ==========================================================================
   SwordIdle · PC 网页山海大世界主控与摸鱼系统 (web-world.js · sw28)
   - 全屏 3D 水墨山海大世界交互：WASD/方向键移动 · 鼠标左键长按挥剑 · 右键寻路 ·
     滚轮缩放 · Shift 瞬步 · Space/Q/E 战斗热键 · R 御敌挂机 · 1–5 卷宗抽屉
   - 两级职场摸鱼隐身系统：
     Level 1 (M) 极简摸鱼模式（低调悬浮状态条 + 自动御敌 + 24fps 省电 + 自动静音）
     Level 2 (Esc) 全屏老板键伪装（0% GPU + 全局秒静音 + 后台静默挂机结算）
   - 实时 2D 水墨圆形小地图 + 右侧 5 栏折叠宣纸抽屉（修行/洞府/行囊/历练/设置）
   - 完整复用后端 /api/independent/* 契约、WebGLBigWorld、WebGLCeremonies 与 SwordSpiritArt
   ========================================================================== */
(function (root) {
  'use strict';

  const $ = (sel, p = document) => p.querySelector(sel);
  const $$ = (sel, p = document) => Array.from(p.querySelectorAll(sel));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));

  const fmtNum = (n) => {
    const v = Number(n || 0);
    if (!Number.isFinite(v)) return '0';
    if (v >= 1e8) return (v / 1e8).toFixed(2) + '亿';
    if (v >= 1e4) return (v / 1e4).toFixed(1) + '万';
    return Math.floor(v).toLocaleString('zh-CN');
  };

  function makeUuid() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID().replaceAll('-', '');
    }
    return (Date.now().toString(16) + Math.random().toString(16).slice(2) + Math.random().toString(16).slice(2)).slice(0, 32);
  }

  function readPrefBool(key, fallback) {
    try {
      const raw = root.localStorage?.getItem(key);
      if (raw === '0' || raw === 'false') return false;
      if (raw === '1' || raw === 'true') return true;
    } catch {}
    return fallback;
  }

  function writePrefBool(key, val) {
    try { root.localStorage?.setItem(key, val ? '1' : '0'); } catch {}
  }

  /* ==========================================================================
     1. 《山海剑录》原创修仙命名、像素图集与剑灵色系
     ========================================================================== */
  const LORE_REPLACEMENTS = [
    ['稻草人(精英)', '百年槐灵(精英)'],
    ['神秘稻草人', '千年枯槐妖王'],
    ['稻草人', '枯木剑傀'],
    ['钉耙猫(精英)', '赤爪山魈(精英)'],
    ['钉耙猫', '赤爪山魈'],
    ['多钩猫(精英)', '幽影灵狸(精英)'],
    ['多钩猫', '幽影灵狸'],
    ['蛤蟆(精英)', '玄冰墨蟾(精英)'],
    ['蛤蟆', '碧潭吞雾蟾'],
    ['毒蜘蛛(精英)', '千丝毒母(精英)'],
    ['毒蜘蛛', '蚀骨玄蛛'],
    ['食人花', '噬灵妖莲'],
    ['食人树叶', '噬灵莲瓣'],
    ['食人果实', '妖莲灵果'],
    ['森林雪人', '霜甲雪猿'],
    ['半兽勇士', '黑风妖将'],
    ['半兽战士', '黑风妖卒'],
    ['半兽人', '黑风小妖'],
    ['骷髅精灵', '幽冥剑骨王'],
    ['骷髅', '古冢剑骨'],
    ['僵尸', '阴煞尸傀'],
    ['野猪', '赤鬃妖彘'],
    ['沃玛', '赤炎古魔'],
    ['祖玛', '玄金古刹'],
    ['山间小路', '青竹山径'],
    ['临仙郊野', '青竹山径'],
    ['清溪村', '青溪剑庐'],
    ['金创药(小量)', '回春灵露'],
    ['金创药(中量)', '玉髓回春丹'],
    ['魔法药(小量)', '聚灵清露'],
    ['乌木剑', '玄铁灵剑'],
    ['青铜剑', '青霜古剑'],
    ['布衣(男)', '素麻道袍'],
    ['布衣(女)', '素纱道衣'],
    ['轻型盔甲', '云纹道袍'],
    ['大手镯', '青玉护腕'],
    ['铁手镯', '玄铁剑腕'],
    ['古铜戒指', '灵纹玉戒'],
    ['传统项链', '静心玉佩'],
    ['比奇', '青云'],
    ['盟重', '赤霄'],
  ];

  function loreText(raw) {
    let s = String(raw || '').replace(/(稻草人|蛤蟆|多钩猫|钉耙猫|毒蜘蛛|食人花)\d+/g, '$1');
    for (const [oldW, newW] of LORE_REPLACEMENTS) {
      if (s.includes(oldW)) s = s.split(oldW).join(newW);
    }
    if (s === '木剑') s = '青竹剑';
    else s = s.replace(/(^|[「\s])木剑($|[」\s])/g, '$1青竹剑$2');
    return s;
  }

  const XIANXIA_AREAS = [
    { id: '0:稻草人', name: '枯木剑傀', map: '青竹山径', lv: '炼体一层', mob_realm: '炼体境·一层', desc: '竹林灵气凝成的试剑木傀，适合初试剑锋' },
    { id: '0:稻草人(精英)', name: '百年槐灵(精英)', map: '青竹山径', lv: '炼体三层', mob_realm: '炼体境·三层', desc: '吞吐百年晨露的古槐精怪，掉落灵韵法宝' },
    { id: '0:蛤蟆', name: '碧潭吞雾蟾', map: '墨溪浅滩', lv: '炼体五层', mob_realm: '炼体境·五层', desc: '潜伏水墨碧潭的寒雾灵蟾，修为与灵金均衡' },
    { id: '0:多钩猫', name: '幽影灵狸', map: '幽篁竹海', lv: '炼体七层', mob_realm: '炼体境·七层', desc: '穿梭竹海的迅捷妖狸，淬炼剑意效率极高' },
    { id: '0:钉耙猫(精英)', name: '赤爪山魈(精英)', map: '幽篁深处', lv: '炼体九层', mob_realm: '炼体境·九层', desc: '盘踞古竹洞府的山林大妖，掉落稀有法宝' },
    { id: '0:毒蜘蛛', name: '蚀骨玄蛛', map: '寒烟古谷', lv: '炼气初阶', mob_realm: '炼气境·一层', desc: '织就墨丝寒网的幽谷妖蛛，丰厚修为助破境' },
  ];

  const XX_ELEMENT_ORDER = ['metal', 'wood', 'water', 'fire', 'earth'];
  const XX_ELEMENTS_FALLBACK = {
    metal: { id: 'metal', name: '金', title: '庚金剑脉', color: '#c99a2e', style: '破防暴击' },
    wood:  { id: 'wood',  name: '木', title: '青木剑脉', color: '#2f7d4f', style: '生机续航' },
    water: { id: 'water', name: '水', title: '玄水剑脉', color: '#2d689c', style: '寒滞控场' },
    fire:  { id: 'fire',  name: '火', title: '离火剑脉', color: '#c4452b', style: '烈焰灼烧' },
    earth: { id: 'earth', name: '土', title: '厚土剑脉', color: '#8b693c', style: '护盾减伤' },
  };
  const XX_ROOT_COMBOS = {
    'fire|wood':   { name: '借木生火', relation: 'generate', mult: '×1.30', desc: '木生火相生伤害 ×1.30，火系灼烧效果 +35%' },
    'earth|metal': { name: '厚土藏锋', relation: 'generate', mult: '×1.30', desc: '土生金相生伤害 ×1.30，护盾转化与破防 +30%' },
    'metal|water': { name: '金寒水冷', relation: 'generate', mult: '×1.30', desc: '金生水相生伤害 ×1.30，寒滞减攻效果 +25%' },
    'water|wood':  { name: '润物生根', relation: 'generate', mult: '×1.30', desc: '水生木相生伤害 ×1.30，木系吸血回春 +35%' },
    'earth|fire':  { name: '焚土成岩', relation: 'generate', mult: '×1.30', desc: '火生土相生伤害 ×1.30，护体承伤减免 +10%' },
    'metal|wood':  { name: '断木',     relation: 'counter',  mult: '×1.36', desc: '金克木相克伤害 ×1.36，暴击伤害 +18%' },
    'earth|wood':  { name: '盘根',     relation: 'counter',  mult: '×1.36', desc: '木克土相克伤害 ×1.36，普攻与剑诀吸血 +4%' },
    'earth|water': { name: '筑堤',     relation: 'counter',  mult: '×1.36', desc: '土克水相克伤害 ×1.36，受击获得 12% 护盾' },
    'fire|water':  { name: '灭焰',     relation: 'counter',  mult: '×1.36', desc: '水克火相克伤害 ×1.36，全部剑诀耗灵力 -12%' },
    'fire|metal':  { name: '熔金',     relation: 'counter',  mult: '×1.36', desc: '火克金相克伤害 ×1.36，无视目标护甲 +15%' },
  };
  function previewRootCombo(a, b) {
    if (!a || !b || a === b) return null;
    const k = [String(a), String(b)].sort().join('|');
    return XX_ROOT_COMBOS[k] || null;
  }
  const XX_SPELL_LAYER_LABEL = ['基础', '一层', '二层', '三层', '四层', '五层', '神通'];
  const XX_TOOL_SLOTS = [
    { key: 'mine', label: '矿镐', skill: '采矿' },
    { key: 'wood', label: '灵斧', skill: '伐木' },
    { key: 'herb', label: '药镰', skill: '采药' },
    { key: 'fish', label: '钓竿', skill: '垂钓' },
    { key: 'treasure', label: '罗盘', skill: '堪舆寻宝' },
  ];

  function mobSpriteUrl(name, species) {
    if (root.SongUiV2 && typeof root.SongUiV2.resolveMobArtUrl === 'function') {
      return root.SongUiV2.resolveMobArtUrl(name, species);
    }
    return './assets/mob-ink/mob_bamboo_puppet.png?v=mob1';
  }

  function itemIconUrl(slot, name, tierOrItem) {
    const s = String(slot || '');
    const n = String(name || '');
    if (root.SongUiV2 && typeof root.SongUiV2.resolveEquipArtUrl === 'function') {
      try {
        const url = root.SongUiV2.resolveEquipArtUrl(s || n, tierOrItem, n);
        if (url) return url;
      } catch {}
    }
    if (root.InkIcons && typeof root.InkIcons.artifactDataUri === 'function') {
      return root.InkIcons.artifactDataUri(s || n, '凡品');
    }
    return '';
  }

  function tierIndexToName(tierVal) {
    if (typeof tierVal === 'string' && tierVal.trim()) return tierVal.trim();
    const n = Number(tierVal || 0);
    return ['凡品', '良品', '灵品', '仙品', '神品'][Math.max(0, Math.min(4, n))] || '凡品';
  }

  function tierToIndex(item) {
    if (!item) return 0;
    if (item.aff_tier !== undefined && Number.isFinite(Number(item.aff_tier))) {
      return Math.max(0, Math.min(4, Number(item.aff_tier)));
    }
    if (item.quality !== undefined && Number.isFinite(Number(item.quality))) {
      return Math.max(0, Math.min(4, Number(item.quality)));
    }
    const t = String(item.tier || item.aff_tier_name || '');
    if (/神|传|圣/.test(t)) return 4;
    if (/仙|绝|珍/.test(t)) return 3;
    if (/灵|稀|玄/.test(t)) return 2;
    if (/良|精/.test(t)) return 1;
    return 0;
  }

  function artifactIconSvg(slot, tierOrItem, name, opts) {
    const s = String(slot || '');
    const t = typeof tierOrItem === 'object' && tierOrItem ? (tierOrItem.tier || tierOrItem.aff_tier_name || tierIndexToName(tierToIndex(tierOrItem))) : tierIndexToName(tierOrItem);
    const n = String(name || (typeof tierOrItem === 'object' && tierOrItem ? (tierOrItem.name || tierOrItem.item_name) : '') || '');
    if (root.SongUiV2 && typeof root.SongUiV2.equipArtHtml === 'function') {
      try {
        const html = root.SongUiV2.equipArtHtml(s, tierOrItem, n, Boolean(opts?.isEmpty));
        if (html) return html;
      } catch {}
    }
    if (root.InkIcons && typeof root.InkIcons.artifactSvg === 'function') {
      return root.InkIcons.artifactSvg(s, t, n);
    }
    // 兜底极简水墨 SVG（当 ink-icons.js 尚未就绪时亦绝不使用像素 PNG）
    let inner = '<path d="M24 6 L28 16 L26 34 L22 34 L20 16 Z" fill="#ece6d8" stroke="#1d1d1b" stroke-width="2" stroke-linejoin="round"/><path d="M16 34 Q24 31 32 34" stroke="#1d1d1b" stroke-width="2.2" stroke-linecap="round"/><path d="M24 34 V42" stroke="#1d1d1b" stroke-width="2.4" stroke-linecap="round"/>';
    if (/袍|衣|甲/.test(s)) inner = '<path d="M16 10 L10 18 L14 23 L16 20 V39 H32 V20 L34 23 L38 18 L32 10 L27 13 Q24 16 21 13 Z" fill="#ece6d8" stroke="#1d1d1b" stroke-width="2" stroke-linejoin="round"/><path d="M19 14 L26 24" stroke="#1d1d1b" stroke-width="1.6"/>';
    else if (/冠|盔|帽/.test(s)) inner = '<path d="M12 31 Q13 17 24 14 Q35 17 36 31 Z" fill="#ece6d8" stroke="#1d1d1b" stroke-width="2"/><path d="M10 31 H38" stroke="#1d1d1b" stroke-width="2.2" stroke-linecap="round"/><path d="M24 14 V9" stroke="#1d1d1b" stroke-width="2" stroke-linecap="round"/>';
    else if (/佩|链/.test(s)) inner = '<path d="M15 10 Q24 22 33 10" fill="none" stroke="#1d1d1b" stroke-width="1.8"/><circle cx="24" cy="28" r="9" fill="#ece6d8" stroke="#1d1d1b" stroke-width="2"/><circle cx="24" cy="28" r="3" fill="none" stroke="#1d1d1b" stroke-width="1.5"/>';
    else if (/腕|镯/.test(s)) inner = '<ellipse cx="24" cy="24" rx="13" ry="11" fill="none" stroke="#1d1d1b" stroke-width="3.2"/><ellipse cx="24" cy="24" rx="8.5" ry="7" fill="none" stroke="#1d1d1b" stroke-width="1.2" stroke-dasharray="3 2"/>';
    else if (/戒/.test(s)) inner = '<circle cx="24" cy="27" r="10" fill="none" stroke="#1d1d1b" stroke-width="2.6"/><polygon points="24,10 29,16 24,20 19,16" fill="#ece6d8" stroke="#1d1d1b" stroke-width="1.8"/>';
    else if (/带/.test(s)) inner = '<rect x="8" y="19" width="32" height="10" rx="4" fill="#ece6d8" stroke="#1d1d1b" stroke-width="2"/><rect x="20" y="17" width="8" height="14" rx="2" fill="#f4f0e8" stroke="#1d1d1b" stroke-width="1.8"/>';
    else if (/履|靴/.test(s)) inner = '<path d="M16 12 H26 V26 L37 30 Q39 36 34 37 H14 V12 Z" fill="#ece6d8" stroke="#1d1d1b" stroke-width="2" stroke-linejoin="round"/>';
    const dotCol = /神|传|圣/.test(t) ? '#9e3026' : /仙|绝|珍/.test(t) ? '#8a611c' : /灵|稀|玄/.test(t) ? '#2f5b82' : /良|精/.test(t) ? '#255d4f' : '#7d7970';
    return `<svg class="ink-art-svg" viewBox="0 0 48 48" aria-hidden="true">${inner}<circle cx="38" cy="10" r="3.2" fill="${dotCol}"/></svg>`;
  }

  const uiIcon = (kind, tone = 'ink') => root.InkIcons?.uiSvg?.(kind, tone) || '';
  const uiIcoBox = (kind, tone = 'ink', cls = '') => {
    const svg = uiIcon(kind, tone);
    return svg ? `<span class="v-ico${cls ? ' ' + cls : ''}" aria-hidden="true">${svg}</span>` : '';
  };

  function readBagItems(w = state.world, v = state.view) {
    if (Array.isArray(w?.bag?.items)) return w.bag.items;
    if (Array.isArray(v?.bag)) return v.bag;
    if (Array.isArray(w?.bag)) return w.bag;
    return [];
  }

  function readJunkSummary(w = state.world) {
    const js = w?.bag?.junk_summary || w?.junk_summary || null;
    if (js && typeof js === 'object') {
      return {
        count: Number(js.count || 0),
        gold_value: Number(js.gold_value || 0),
        spirit_value: Number(js.spirit_value || 0),
        by_tier: (js.by_tier && typeof js.by_tier === 'object') ? js.by_tier : {},
        auto_sort: js.auto_sort !== false,
      };
    }
    return { count: 0, gold_value: 0, spirit_value: 0, by_tier: {}, auto_sort: true };
  }

  function extractAffixList(item) {
    if (!item) return [];
    if (Array.isArray(item.affix_list) && item.affix_list.length) {
      return item.affix_list.map((a) => ({
        key: String(a.key || ''),
        label: String(a.label || ''),
        value: String(a.value || ''),
        tone: String(a.tone || 'ink'),
      }));
    }
    const list = [];
    const af = (item.affixes && typeof item.affixes === 'object') ? item.affixes : {};
    const atk = Number(af.atk ?? item.dc ?? item.atk ?? 0);
    const hp = Number(af.hp ?? item.hp ?? 0);
    const critRate = Number(af.crit_rate ?? 0);
    const critDmg = Number(af.crit_dmg ?? 0);
    const atkSpeed = Number(af.atk_speed ?? 0);
    const lifesteal = Number(af.lifesteal ?? 0);
    const expBonus = Number(af.exp_bonus ?? 0);
    if (atk > 0) list.push({ key: 'atk', label: '攻击', value: `+${fmtNum(atk)}`, tone: 'gold' });
    if (hp > 0) list.push({ key: 'hp', label: '气血', value: `+${fmtNum(hp)}`, tone: 'jade' });
    if (critRate > 0) list.push({ key: 'crit_rate', label: '暴击率', value: `+${critRate.toFixed(1)}%`, tone: 'red' });
    if (critDmg > 0) list.push({ key: 'crit_dmg', label: '爆伤', value: `+${Math.round(critDmg)}%`, tone: 'red' });
    if (atkSpeed > 0) list.push({ key: 'atk_speed', label: '攻速', value: `+${Math.round(atkSpeed)}%`, tone: 'jade' });
    if (lifesteal > 0) list.push({ key: 'lifesteal', label: '吸血', value: `+${lifesteal.toFixed(1)}%`, tone: 'red' });
    if (expBonus > 0) list.push({ key: 'exp_bonus', label: '悟道', value: `+${expBonus.toFixed(1)}%`, tone: 'gold' });
    if (!list.length && item.aff_summary) {
      list.push({ key: 'desc', label: '词条', value: loreText(item.aff_summary), tone: 'ink' });
    }
    return list;
  }

  const GIFT_ICON_MAP = {
    lotus_dew: './assets/pixel-atlas/items/potion_b.png',
    crimson_fruit: './assets/pixel-atlas/items/potion_r.png',
    sword_tea: './assets/pixel-atlas/items/scroll.png',
    star_jade: './assets/pixel-atlas/items/gem.png',
  };
  function giftIconUrl(giftId) {
    return GIFT_ICON_MAP[String(giftId || '')] || './assets/pixel-atlas/items/gem.png';
  }

  const HERO_ICON_MAP = {
    war_dps: './assets/npc-ink/ally_war_dps.png?v=npc1',
    war_tank: './assets/npc-ink/ally_war_tank.png?v=npc1',
    mage_dps: './assets/npc-ink/ally_mage_dps.png?v=npc1',
    mage_ctrl: './assets/npc-ink/ally_mage_ctrl.png?v=npc1',
    priest_dps: './assets/npc-ink/ally_priest_dps.png?v=npc1',
    priest_heal: './assets/npc-ink/ally_priest_heal.png?v=npc1',
  };
  function heroIconUrl(specId) {
    return HERO_ICON_MAP[String(specId || '')] || './assets/npc-ink/ally_war_dps.png?v=npc1';
  }
  function selfAvatarUrl(w) {
    const sid = window.SongUiV2?.resolveHeroSkinId?.(w) || 'bamboo';
    return `./assets/hero-ink/hero_${sid}.png?v=hero2`;
  }

  const EQUIP_SLOTS_8 = [
    { key: '武器', label: '武器', glyph: '剑', aliases: ['武器', '飞剑'] },
    { key: '道袍', label: '道袍', glyph: '袍', aliases: ['道袍', '衣服'] },
    { key: '剑冠', label: '剑冠', glyph: '冠', aliases: ['剑冠', '头盔'] },
    { key: '项链', label: '玉佩', glyph: '佩', aliases: ['项链', '玉佩'] },
    { key: '护腕', label: '护腕', glyph: '腕', aliases: ['护腕', '手镯'] },
    { key: '玉戒', label: '玉戒', glyph: '戒', aliases: ['玉戒', '戒指'] },
    { key: '腰带', label: '腰带', glyph: '带', aliases: ['腰带', '剑带'] },
    { key: '剑履', label: '剑履', glyph: '履', aliases: ['剑履', '靴子'] },
  ];

  const PAPERDOLL_LEFT_SLOTS = [
    EQUIP_SLOTS_8[0], // 武器
    EQUIP_SLOTS_8[1], // 道袍
    EQUIP_SLOTS_8[4], // 护腕
    EQUIP_SLOTS_8[7], // 剑履
  ];

  const PAPERDOLL_RIGHT_SLOTS = [
    EQUIP_SLOTS_8[2], // 剑冠
    EQUIP_SLOTS_8[3], // 玉佩
    EQUIP_SLOTS_8[6], // 腰带
    EQUIP_SLOTS_8[5], // 玉戒
  ];

  function cultivatorFigureFallbackSvg(realmStage = 0) {
    const st = Math.max(0, Math.min(6, Number(realmStage) || 0));
    const accent = st >= 5 ? '#9e3026' : st >= 3 ? '#8a611c' : st >= 1 ? '#255d4f' : '#57544d';
    const halo = st >= 2
      ? `<circle cx="70" cy="64" r="36" fill="none" stroke="${accent}" stroke-width="1" stroke-dasharray="4 4" opacity="0.34"/>`
      : '';
    return `
      <svg class="eq-figure-svg" viewBox="0 0 140 200" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <ellipse cx="70" cy="182" rx="44" ry="8" fill="#1c1c1a" opacity="0.10"/>
        <path d="M26 176 Q70 166 114 176" stroke="#1c1c1a" stroke-width="1.2" stroke-linecap="round" opacity="0.22"/>
        ${halo}
        <g opacity="0.88">
          <path d="M98 30 L103 44 L99 138 L94 138 L92 44 Z" fill="#eae4d8" stroke="#1c1c1a" stroke-width="1.7" stroke-linejoin="round"/>
          <path d="M97 38 V132" stroke="#1c1c1a" stroke-width="0.9" opacity="0.45"/>
          <path d="M88 136 Q96.5 132 105 136" stroke="${accent}" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M96.5 138 V152" stroke="#1c1c1a" stroke-width="2.4" stroke-linecap="round"/>
          <circle cx="96.5" cy="154" r="2.2" fill="${accent}"/>
        </g>
        <path d="M62 34 Q70 22 78 34 L75 40 H65 Z" fill="#1c1c1a"/>
        <path d="M58 31 H82" stroke="${accent}" stroke-width="1.6" stroke-linecap="round"/>
        <circle cx="70" cy="48" r="11" fill="#f4f0e8" stroke="#1c1c1a" stroke-width="1.9"/>
        <path d="M59 46 Q62 35 70 36 Q78 35 81 46 Q76 41 70 42 Q64 41 59 46 Z" fill="#1c1c1a"/>
        <path d="M58 62 L38 96 L48 112 L57 94 L46 172 Q70 180 94 172 L83 94 L92 112 L102 96 L82 62 L70 72 Z" fill="#f4f0e8" stroke="#1c1c1a" stroke-width="2" stroke-linejoin="round"/>
        <path d="M49 144 Q70 152 91 144 L94 172 Q70 180 46 172 Z" fill="#1c1c1a" opacity="0.16"/>
        <path d="M60 64 L76 96 M80 64 L68 82" stroke="#1c1c1a" stroke-width="1.9" stroke-linecap="round"/>
        <path d="M56 104 Q70 108 84 104" stroke="#1c1c1a" stroke-width="3" stroke-linecap="round"/>
        <rect x="66.5" y="101.5" width="7" height="6" rx="1.4" fill="${accent}"/>
        <path d="M68 108 Q64 134 59 156" stroke="${accent}" stroke-width="1.7" stroke-linecap="round" opacity="0.82"/>
        <path d="M72 108 Q76 130 80 148" stroke="#1c1c1a" stroke-width="1.3" stroke-linecap="round" opacity="0.58"/>
      </svg>
    `;
  }

  function normalizeWornMap(rawWorn) {
    const map = {};
    if (Array.isArray(rawWorn)) {
      for (const item of rawWorn) {
        if (!item || !(item.name || item.item_name)) continue;
        const k = String(item.slot_name || item.slot || '');
        if (k) map[k] = item;
      }
    } else if (rawWorn && typeof rawWorn === 'object') {
      for (const [k, item] of Object.entries(rawWorn)) {
        if (item && (item.name || item.item_name)) map[k] = item;
      }
    }
    return map;
  }

  function findWornBySlot(wornMap, slotDef) {
    for (const alias of slotDef.aliases) {
      if (wornMap[alias]) return wornMap[alias];
    }
    return null;
  }

  function findWornForItemSlot(wornMap, slotName) {
    const key = String(slotName || '');
    if (wornMap[key]) return wornMap[key];
    const def = EQUIP_SLOTS_8.find((s) => s.aliases.includes(key));
    return def ? findWornBySlot(wornMap, def) : null;
  }

  const SPIRIT_STAGES = [
    { tier: 1, sigil: '胚', name: '蒙尘剑胚', desc: '古剑初醒，灵识尚在沉眠，待主人以斩妖剑气唤醒。', quotes: ['剑胚初鸣，请主人御剑御敌！', '每一剑都在积蓄剑意，切莫停歇。', '以凡铁养灵识，终有一日剑气纵横。'] },
    { tier: 2, sigil: '莲', name: '青莲剑灵', desc: '竹青灵韵凝聚成形，化作青莲微光伴随主人吐纳斩妖。', quotes: ['主人这一剑，已有几分青莲意境！', '前方妖气微动，待我助主人一剑斩之。', '废旧法宝可化为剑灵养分，莫要浪费。'] },
    { tier: 3, sigil: '霄', name: '赤霄剑魂', desc: '朱砂剑火贯通剑脊，剑魂通灵，挥剑自带焚妖破甲之势。', quotes: ['剑意沸腾！区区山林妖邪安敢挡道！', '剑意将满，随时可唤出「万剑归宗」！', '主人修为精进，我的剑锋也愈发凌厉了。'] },
    { tier: 4, sigil: '虚', name: '太虚剑仙', desc: '灵智大开，一念化万剑，可随主人心意御剑千里之外。', quotes: ['一念起，万剑鸣，苍穹皆在剑下。', '此间灵脉清澈，正是破境好时机。', '与主人心意相通，山海何处不可去？'] },
    { tier: 5, sigil: '祖', name: '鸿蒙剑祖', desc: '水墨大道凝于一锋，剑即是道，道即是剑。', quotes: ['一剑开天门，万古独尊。', '山河为纸，剑气为墨，共书大道！', '凡尘妖孽，一剑足矣。'] },
  ];

  const SWORD_INTENTS = [
    { id: 'slay', name: '斩妖剑意', short: '斩妖', stat: '+暴击破甲', tone: 'red', desc: '强化暴击与破甲' },
    { id: 'guard', name: '护主剑意', short: '护主', stat: '+气血回灵', tone: 'jade', desc: '强化气血与回灵' },
    { id: 'fortune', name: '寻宝剑意', short: '寻宝', stat: '+极品掉率', tone: 'gold', desc: '提升极品法宝掉率' },
    { id: 'dao', name: '悟道剑意', short: '悟道', stat: '+修为破境', tone: 'blue', desc: '加速修为与破境' },
  ];

  const MORPH_PALETTES = {
    qing:  { name: '青霜', blade: '#dce8e4', edge: '#2b6b5c', guard: '#9b6a1e', vfx: '#2b6b5c', vfx2: '#63b59d' },
    flame: { name: '赤霄', blade: '#f5ded8', edge: '#a93629', guard: '#b36b1e', vfx: '#a93629', vfx2: '#e27d42' },
    frost: { name: '玄冰', blade: '#dceaf5', edge: '#2f5b82', guard: '#5a7f9c', vfx: '#2f5b82', vfx2: '#6faad8' },
    gold:  { name: '流金', blade: '#f6ecd4', edge: '#9b6a1e', guard: '#7c4f10', vfx: '#a8741e', vfx2: '#e2b552' },
    void:  { name: '太虚', blade: '#e7dff2', edge: '#6b3b94', guard: '#492569', vfx: '#6b3b94', vfx2: '#a472d4' },
  };

  /* sw50 · 炼气择派 · 剑道六流与凡胎默认流派表（含前端兜底，确保首帧即可渲染完整技能栏） */
  const SWORD_SCHOOL_DEFAULTS = {
    body_temper: {
      id: 'body_temper',
      archetype: 'mortal',
      archetype_name: '淬体',
      school_name: '凡胎淬剑',
      school_tag: '古胚蓄势 · 斩妖筑道',
      role: '凡胎',
      sword_shape: 'classic',
      sword_title: '引仙古剑',
      color: '#255d4f',
      vfx_style: 'ink_steel',
      atk_pct: 0, hp_pct: 0, team_dmg_pct: 0, team_dr_pct: 0, team_heal_pct: 0, team_ctrl: false,
      skills: {
        basic: { name: '淬锋剑斩', tag: '双击/Space', effect: 'steady', mult: 1.0, desc: '凝练古剑锋芒，稳健劈斩近前妖物' },
        skill: { name: '古胚震岳', tag: '震退群妖', effect: 'shockwave', mult: 3.0, cd_sec: 10, desc: '震荡古剑余威，击退并重创周围妖群' },
        ult:   { name: '万剑归宗', tag: '万剑齐发', effect: 'barrage', mult: 5.2, desc: '御使漫天墨剑齐落，横扫山海妖潮' },
      },
    },
    war_dps: {
      id: 'war_dps',
      archetype: 'warrior',
      archetype_name: '剑战',
      school_name: '破军重剑流',
      school_tag: '重锋破甲 · 斩杀爆发',
      role: '输出',
      sword_shape: 'heavy',
      sword_title: '巨阙重锋',
      color: '#a93629',
      vfx_style: 'heavy_crimson',
      atk_pct: 22, hp_pct: 10, team_dmg_pct: 8, team_dr_pct: 0, team_heal_pct: 0, team_ctrl: false,
      skills: {
        basic: { name: '裂岳重劈', tag: '破甲重击', effect: 'armor_break', mult: 1.18, desc: '重剑蓄势下劈，撕裂妖甲' },
        skill: { name: '裂地重斩', tag: '破甲爆发', effect: 'armor_break', mult: 3.6, cd_sec: 10, desc: '重剑裂地冲击，大幅削弱妖王护甲' },
        ult:   { name: '破军陨星剑', tag: '陨星斩杀', effect: 'execute', mult: 6.4, desc: '巨阙化陨星坠落，斩杀残血强敌' },
      },
    },
    war_tank: {
      id: 'war_tank',
      archetype: 'warrior',
      archetype_name: '剑战',
      school_name: '玄盾镇岳流',
      school_tag: '镇岳护盾 · 铜墙铁壁',
      role: '护盾',
      sword_shape: 'shield',
      sword_title: '镇岳盾剑',
      color: '#8a5a18',
      vfx_style: 'shield_gold',
      atk_pct: 6, hp_pct: 38, team_dmg_pct: 5, team_dr_pct: 30, team_heal_pct: 0, team_ctrl: false,
      skills: {
        basic: { name: '镇岳横扫', tag: '稳守反震', effect: 'guard_sweep', mult: 1.02, desc: '盾剑横扫逼退妖群，凝出护体剑气' },
        skill: { name: '玄盾金钟', tag: '护盾+30%', effect: 'shield', mult: 2.8, cd_sec: 10, desc: '唤起玄盾金钟护体，大幅减免伤害' },
        ult:   { name: '山河镇岳诀', tag: '不动如山', effect: 'fortress', mult: 5.0, desc: '镇岳巨剑压境，震慑群妖并铸金盾' },
      },
    },
    mage_dps: {
      id: 'mage_dps',
      archetype: 'mage',
      archetype_name: '剑法',
      school_name: '紫霄天雷流',
      school_tag: '九霄雷链 · 弹射清屏',
      role: '输出',
      sword_shape: 'thunder',
      sword_title: '紫霄灵剑',
      color: '#6b3b94',
      vfx_style: 'thunder_violet',
      atk_pct: 20, hp_pct: 6, team_dmg_pct: 10, team_dr_pct: 0, team_heal_pct: 0, team_ctrl: false,
      skills: {
        basic: { name: '奔雷剑弧', tag: '雷弧弹射', effect: 'chain_lightning', mult: 1.12, desc: '紫电剑弧劈出，引动细碎雷链溅射' },
        skill: { name: '紫霄雷链', tag: '连锁清场', effect: 'chain_lightning', mult: 3.5, cd_sec: 10, desc: '九霄紫电在妖群间弹射，瞬息清屏' },
        ult:   { name: '九霄天雷剑阵', tag: '天雷灭世', effect: 'thunderstorm', mult: 6.2, desc: '漫天紫霄神雷化剑齐坠，荡平妖潮' },
      },
    },
    mage_ctrl: {
      id: 'mage_ctrl',
      archetype: 'mage',
      archetype_name: '剑法',
      school_name: '太虚星阵流',
      school_tag: '八卦定身 · 全队增伤',
      role: '控场',
      sword_shape: 'bagua',
      sword_title: '八卦星剑',
      color: '#2f5b82',
      vfx_style: 'star_indigo',
      atk_pct: 10, hp_pct: 12, team_dmg_pct: 20, team_dr_pct: 8, team_heal_pct: 0, team_ctrl: true,
      skills: {
        basic: { name: '星纹剑印', tag: '减速易伤', effect: 'star_mark', mult: 1.06, desc: '星剑落印，牵制妖物并放大后续伤害' },
        skill: { name: '太虚定身阵', tag: '时空定身', effect: 'freeze', mult: 3.1, cd_sec: 10, desc: '展开八卦星阵定身群妖，全队增伤' },
        ult:   { name: '太虚周天剑域', tag: '群控增幅', effect: 'star_domain', mult: 5.5, desc: '周天星辰剑域镇压四方，群妖凝滞' },
      },
    },
    priest_dps: {
      id: 'priest_dps',
      archetype: 'priest',
      archetype_name: '剑牧',
      school_name: '赤霄诛邪流',
      school_tag: '朱砂道符 · 灼烧破魔',
      role: '输出',
      sword_shape: 'talisman',
      sword_title: '朱砂道符剑',
      color: '#c04028',
      vfx_style: 'talisman_flame',
      atk_pct: 16, hp_pct: 14, team_dmg_pct: 18, team_dr_pct: 0, team_heal_pct: 6, team_ctrl: false,
      skills: {
        basic: { name: '朱砂符剑', tag: '符火灼烧', effect: 'burn', mult: 1.10, desc: '道符附剑疾斩，灼烧妖邪并留破魔印' },
        skill: { name: '镇魔破甲符', tag: '破魔易伤', effect: 'hex_burn', mult: 3.4, cd_sec: 10, desc: '镇魔朱符轰然引爆，灼烧并破除妖防' },
        ult:   { name: '赤霄焚天剑箓', tag: '焚天诛邪', effect: 'crimson_seal', mult: 6.0, desc: '九道赤霄仙箓凌空降剑火，诛灭万邪' },
      },
    },
    priest_heal: {
      id: 'priest_heal',
      archetype: 'priest',
      archetype_name: '剑牧',
      school_name: '青莲济世流',
      school_tag: '灵泉群疗 · 护体续航',
      role: '治疗',
      sword_shape: 'lotus',
      sword_title: '青莲玉剑',
      color: '#2b6b5c',
      vfx_style: 'lotus_jade',
      atk_pct: 8, hp_pct: 24, team_dmg_pct: 12, team_dr_pct: 15, team_heal_pct: 28, team_ctrl: false,
      skills: {
        basic: { name: '青莲剑韵', tag: '清辉回春', effect: 'lifesteal', mult: 1.04, desc: '玉剑拂出青莲清辉，伤敌兼润气血' },
        skill: { name: '青莲灵泉', tag: '群疗回春', effect: 'heal', mult: 2.9, cd_sec: 10, desc: '青莲盛放洒落灵泉，回血护盾不断' },
        ult:   { name: '青莲净世剑海', tag: '净世愈伤', effect: 'lotus_sea', mult: 5.2, desc: '万瓣青莲化剑涤荡妖邪，全队回春' },
      },
    },
  };

  const SWORD_SCHOOL_ORDER = ['war_dps', 'war_tank', 'mage_dps', 'mage_ctrl', 'priest_dps', 'priest_heal'];

  function normalizeSchoolSpec(raw, fallbackId = 'body_temper') {
    const id = String(raw?.id || fallbackId || 'body_temper');
    const def = SWORD_SCHOOL_DEFAULTS[id] || SWORD_SCHOOL_DEFAULTS.body_temper;
    const rawSkills = (raw && typeof raw.skills === 'object') ? raw.skills : {};
    return {
      ...def,
      ...(raw && typeof raw === 'object' ? raw : {}),
      id,
      school_name: String(raw?.school_name || def.school_name || raw?.name || '凡胎淬剑'),
      school_tag: String(raw?.school_tag || def.school_tag || ''),
      role: String(raw?.role || def.role || '输出'),
      color: String(raw?.color || def.color || '#255d4f'),
      vfx_style: String(raw?.vfx_style || def.vfx_style || 'ink_steel'),
      sword_shape: String(raw?.sword_shape || def.sword_shape || 'classic'),
      sword_title: String(raw?.sword_title || def.sword_title || '引仙古剑'),
      skills: {
        basic: { ...def.skills.basic, ...(rawSkills.basic || {}) },
        skill: { ...def.skills.skill, ...(rawSkills.skill || {}) },
        ult:   { ...def.skills.ult, ...(rawSkills.ult || {}) },
      },
    };
  }

  function getActiveSchool(w = state.world) {
    if (w?.sword_school && typeof w.sword_school === 'object') {
      return normalizeSchoolSpec(w.sword_school, w.sword_school.id || w.class_talent?.current?.id || 'body_temper');
    }
    const cur = w?.class_talent?.current || null;
    if (cur && cur.id) {
      return normalizeSchoolSpec(cur, cur.id);
    }
    return normalizeSchoolSpec(null, 'body_temper');
  }

  function isSchoolUnlocked(w = state.world) {
    if (!w) return false;
    const ul = w.unlocks;
    if (ul && typeof ul === 'object') {
      if (ul.all_unlocked === true) return true;
      if (ul.sword_school !== undefined) return Boolean(ul.sword_school);
    }
    const ct = w.class_talent || {};
    if (ct.unlocked === true) return true;
    if (ct.current && ct.current.id) return true;
    const rStage = Number(w.sword_evolution?.realm_stage ?? w.ascension?.stage ?? 0);
    return rStage >= Number(ct.unlock_stage ?? 4);
  }

  function formatSchoolPassiveStats(spec) {
    const parts = [];
    if (Number(spec?.atk_pct || 0) > 0) parts.push(`攻+${spec.atk_pct}%`);
    if (Number(spec?.hp_pct || 0) > 0) parts.push(`血+${spec.hp_pct}%`);
    if (Number(spec?.team_dmg_pct || 0) > 0) parts.push(`队伤+${spec.team_dmg_pct}%`);
    if (Number(spec?.team_dr_pct || 0) > 0) parts.push(`减伤+${spec.team_dr_pct}%`);
    if (Number(spec?.team_heal_pct || 0) > 0) parts.push(`治疗+${spec.team_heal_pct}%`);
    if (spec?.team_ctrl) parts.push('群控定身');
    return parts.join(' · ') || '剑气均衡';
  }

  function buildSwordSvgInner(shape, pal) {
    const p = pal || MORPH_PALETTES.qing;
    if (shape === 'heavy') {
      return `
        <polygon points="80,8 99,36 96,112 64,112 61,36" fill="${p.blade}" stroke="${p.edge}" stroke-width="2.6" stroke-linejoin="round"/>
        <line x1="74" y1="28" x2="74" y2="105" stroke="${p.edge}" stroke-width="2" opacity="0.55"/>
        <line x1="86" y1="28" x2="86" y2="105" stroke="${p.edge}" stroke-width="2" opacity="0.55"/>
        <polygon points="44,108 62,102 98,102 116,108 106,122 54,122" fill="${p.guard}" stroke="#201c17" stroke-width="1.8"/>
        <rect x="73" y="121" width="14" height="24" rx="2.5" fill="#2c241d"/>
        <polygon points="80,154 70,145 90,145" fill="#a93629" stroke="#201c17" stroke-width="1.4"/>
      `;
    }
    if (shape === 'shield') {
      return `
        <polygon points="80,12 94,38 92,106 68,106 66,38" fill="${p.blade}" stroke="${p.edge}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M 38 96 Q 80 82 122 96 L 112 124 Q 80 138 48 124 Z" fill="${p.guard}" stroke="#201c17" stroke-width="2"/>
        <path d="M 52 102 Q 80 93 108 102 L 101 118 Q 80 128 59 118 Z" fill="#f6ecd4" opacity="0.72" stroke="#201c17" stroke-width="1.2"/>
        <circle cx="80" cy="111" r="7" fill="#a93629" stroke="#201c17" stroke-width="1.3"/>
        <rect x="75" y="128" width="10" height="20" rx="2" fill="#3a3026"/>
        <circle cx="80" cy="151" r="5" fill="#c99535" stroke="#201c17" stroke-width="1.2"/>
      `;
    }
    if (shape === 'thunder') {
      return `
        <ellipse cx="80" cy="64" rx="34" ry="11" fill="none" stroke="#8a52c2" stroke-width="1.8" stroke-dasharray="6 4" opacity="0.8"/>
        <polygon points="80,6 90,32 85,112 75,112 70,32" fill="${p.blade}" stroke="#6b3b94" stroke-width="2.2" stroke-linejoin="round"/>
        <polyline points="80,18 75,38 84,52 76,72 83,90 79,106" fill="none" stroke="#e2b552" stroke-width="2" stroke-linecap="round"/>
        <path d="M 48 112 L 80 99 L 112 112 L 98 119 L 80 113 L 62 119 Z" fill="#6b3b94" stroke="#201c17" stroke-width="1.4"/>
        <rect x="76" y="116" width="8" height="24" rx="2" fill="#2d2040"/>
        <circle cx="80" cy="145" r="5.5" fill="#e2b552" stroke="#201c17" stroke-width="1.2"/>
      `;
    }
    if (shape === 'bagua') {
      return `
        <circle cx="80" cy="110" r="22" fill="rgba(47,91,130,0.14)" stroke="#2f5b82" stroke-width="2" stroke-dasharray="5 3"/>
        <polygon points="80,8 90,34 86,108 74,108 70,34" fill="${p.blade}" stroke="#2f5b82" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="80" cy="40" r="3" fill="#fffdf8" stroke="#2f5b82" stroke-width="1.4"/>
        <circle cx="80" cy="60" r="3" fill="#fffdf8" stroke="#2f5b82" stroke-width="1.4"/>
        <circle cx="80" cy="80" r="3" fill="#fffdf8" stroke="#2f5b82" stroke-width="1.4"/>
        <circle cx="80" cy="110" r="11" fill="#fcf9f2" stroke="#201c17" stroke-width="1.6"/>
        <path d="M 80 99 A 11 11 0 0 1 80 121 A 5.5 5.5 0 0 1 80 110 A 5.5 5.5 0 0 0 80 99 Z" fill="#2f5b82"/>
        <rect x="76" y="121" width="8" height="22" rx="2" fill="#293848"/>
        <circle cx="80" cy="147" r="4.5" fill="#c99535" stroke="#201c17" stroke-width="1.2"/>
      `;
    }
    if (shape === 'talisman') {
      return `
        <polygon points="80,10 90,34 87,112 73,112 70,34" fill="#f7ebd8" stroke="#a93629" stroke-width="2.2" stroke-linejoin="round"/>
        <line x1="80" y1="18" x2="80" y2="108" stroke="#a93629" stroke-width="2" stroke-dasharray="6 4"/>
        <path d="M 54 111 Q 80 102 106 111 L 100 119 Q 80 114 60 119 Z" fill="#9b6a1e" stroke="#201c17" stroke-width="1.5"/>
        <rect x="76" y="118" width="8" height="23" rx="2" fill="#4a2c1c"/>
        <rect x="52" y="118" width="11" height="30" rx="1.5" fill="#f3d67a" stroke="#a93629" stroke-width="1.3" transform="rotate(8 57 133)"/>
        <path d="M 55 124 L 60 129 L 55 135 L 60 141" fill="none" stroke="#a93629" stroke-width="1.4"/>
        <rect x="97" y="118" width="11" height="28" rx="1.5" fill="#f3d67a" stroke="#a93629" stroke-width="1.3" transform="rotate(-10 102 132)"/>
        <path d="M 100 124 L 105 129 L 100 135 L 105 140" fill="none" stroke="#a93629" stroke-width="1.4"/>
        <circle cx="80" cy="145" r="5" fill="#a93629" stroke="#201c17" stroke-width="1.2"/>
      `;
    }
    if (shape === 'lotus') {
      return `
        <polygon points="80,9 90,34 86,108 74,108 70,34" fill="#eef7f3" stroke="#2b6b5c" stroke-width="2.1" stroke-linejoin="round"/>
        <line x1="80" y1="18" x2="80" y2="104" stroke="#63b59d" stroke-width="1.6"/>
        <path d="M 80 98 Q 62 96 50 114 Q 68 118 80 116 Q 92 118 110 114 Q 98 96 80 98 Z" fill="#63b59d" stroke="#1e5044" stroke-width="1.6"/>
        <path d="M 80 94 Q 70 106 80 118 Q 90 106 80 94 Z" fill="#fffdf8" stroke="#2b6b5c" stroke-width="1.4"/>
        <rect x="76.5" y="117" width="7" height="24" rx="2" fill="#2b6b5c"/>
        <circle cx="80" cy="144" r="5" fill="#e2b552" stroke="#1e5044" stroke-width="1.2"/>
        <path d="M 80 149 Q 92 155 86 159 M 80 149 Q 68 155 74 159" fill="none" stroke="#2b6b5c" stroke-width="1.8" stroke-linecap="round"/>
      `;
    }
    return `
      <polygon points="80,10 91,34 88,112 72,112 69,34" fill="${p.blade}"/>
      <polygon points="80,10 91,34 88,112 72,112 69,34" fill="none" stroke="${p.edge}" stroke-width="2.2" stroke-linejoin="round"/>
      <line x1="80" y1="16" x2="80" y2="110" stroke="#201c17" stroke-width="1.4" opacity="0.45"/>
      <path d="M 54 111 Q 80 103 106 111 L 100 120 Q 80 115 60 120 Z" fill="${p.guard}" stroke="#201c17" stroke-width="1.5"/>
      <rect x="75.5" y="118" width="9" height="24" rx="2" fill="#3a3026"/>
      <circle cx="80" cy="145" r="5" fill="#a93629" stroke="#201c17" stroke-width="1.3"/>
      <path d="M 80 150 Q 86 156 82 159" fill="none" stroke="#a93629" stroke-width="2" stroke-linecap="round"/>
    `;
  }

  const DRAWER_TABS = [
    { id: 'cultivate', title: '修行', seal: '修' },
    { id: 'dongfu',    title: '洞府', seal: '府' },
    { id: 'bag',       title: '行囊', seal: '囊' },
    { id: 'adventure', title: '历练', seal: '历' },
    { id: 'settings',  title: '设置', seal: '印' },
    { id: 'sect',      title: '宗门', seal: '宗' },
    { id: 'rank',      title: '排行榜', seal: '榜' },
    { id: 'messages',  title: '仙途消息', seal: '讯' },
  ];

  const DRAWER_ALIASES = {
    sword: 'cultivate',
    realm: 'cultivate',
    cave: 'dongfu',
    estate: 'dongfu',
    zones: 'adventure',
  };

  const DONGFU_ROLE_CYCLE = {
    herbs: 'alchemy',
    alchemy: 'craft',
    craft: 'scripture',
    scripture: 'herbs',
    farm: 'alchemy',
    array: 'herbs',
  };

  const DONGFU_ROLE_LABELS = {
    herbs: '种药',
    alchemy: '炼丹',
    craft: '工坊',
    scripture: '藏经',
    farm: '种药',
    array: '藏经',
  };

  const DONGFU_ARRAY_SHORT = {
    juling: '聚灵',
    shengjin: '生金',
    lingtian: '灵田',
    danhuo: '丹火',
    jianyi: '剑意',
  };

  const DONGFU_ARRAY_ICONS = {
    juling: ['array_juling', 'jade'],
    shengjin: ['array_shengjin', 'gold'],
    lingtian: ['array_cailing', 'jade'],
    danhuo: ['array_hufa', 'red'],
    jianyi: ['array_jianyi', 'red'],
  };

  const DONGFU_PILL_BADGES = {
    peiyuan: '攻+12 · 血+90',
    juling: '剑灵 + 灵金',
    jindan: '渡劫 100%',
  };

  function compactArrayBonus(slotObj) {
    const raw = String(slotObj?.effect_text || '').trim();
    const m = raw.match(/[+\-]\d+(?:\.\d+)?%[^\s，,。；;]*/);
    if (m) return m[0];
    const lv = Math.max(1, Number(slotObj?.level || 1));
    const id = String(slotObj?.array_id || '');
    if (id === 'juling') return `+${lv * 6}%修为`;
    if (id === 'shengjin') return `+${lv * 6}%灵金`;
    if (id === 'lingtian') return `+${lv * 8}%仙田`;
    if (id === 'danhuo') return `+${lv * 8}%炼丹`;
    if (id === 'jianyi') return `+${lv * 4}%攻血`;
    return raw ? raw.slice(0, 10) : `Lv.${lv}`;
  }

  const DONGFU_DEFAULT_PILLS = [
    { id: 'peiyuan', name: '培元丹', desc: '服用立得修为并永久增攻+12、气血+90', herb_cost: 15, gold_cost: 120 },
    { id: 'juling',  name: '聚灵丹', desc: '服用立得剑灵与灵金', herb_cost: 12, gold_cost: 100 },
    { id: 'jindan',  name: '护体金丹', desc: '服用后下次渡劫成率直达100%（同步境界护体金丹）', herb_cost: 25, gold_cost: 220 },
  ];

  const DONGFU_DEFAULT_ARRAYS = [
    { id: 'juling',   name: '聚灵阵',     tag: '修为', desc: '聚天地灵气，提升挂机修为与洞府灵脉产出', build_gold: 180, build_spirit: 15 },
    { id: 'shengjin', name: '生金阵',     tag: '灵金', desc: '引地脉灵金，持续生金并提升斩妖灵金掉落', build_gold: 180, build_spirit: 15 },
    { id: 'lingtian', name: '滋木灵田阵', tag: '仙田', desc: '滋养洞府灵田，大幅提升仙草生长与收获量', build_gold: 220, build_spirit: 18 },
    { id: 'danhuo',   name: '三昧丹火阵', tag: '炼药', desc: '温养丹炉真火，加快剑灵炼药成丹效率', build_gold: 240, build_spirit: 20 },
    { id: 'jianyi',   name: '剑意共鸣阵', tag: '战力', desc: '温养本命剑意，直接提升主角全局攻击与气血', build_gold: 300, build_spirit: 25 },
  ];

  const DONGFU_ARRAY_TONE_MAP = {
    juling: 'jade',
    shengjin: 'gold',
    lingtian: 'jade',
    danhuo: 'red',
    jianyi: 'blue',
  };

  const DONGFU_DEFAULT_HERBS = [
    { id: 'lingcao',  name: '灵叶草',   bonus_tag: '止血/破甲', cycle_sec: 45,  yield_qty: 2, svg_id: 'qingling' },
    { id: 'qinglian', name: '碧叶青莲', bonus_tag: '回春/聚灵', cycle_sec: 65,  yield_qty: 2, svg_id: 'jianlan' },
    { id: 'ninglu',   name: '凝露草',   bonus_tag: '聚气/聚灵', cycle_sec: 55,  yield_qty: 2, svg_id: 'qingling' },
    { id: 'chiyan',   name: '赤炎花',   bonus_tag: '破甲主材',  cycle_sec: 85,  yield_qty: 2, svg_id: 'zhusha' },
    { id: 'lingzhi',  name: '紫霄灵芝', bonus_tag: '回春/金刚', cycle_sec: 110, yield_qty: 1, svg_id: 'lingzhi' },
    { id: 'xuanbing', name: '寒髓冰花', bonus_tag: '金刚寒材',  cycle_sec: 150, yield_qty: 1, svg_id: 'binglian' },
  ];

  const DONGFU_HERB_SHORT_BONUS = {
    lingcao: '止血/破甲',
    qinglian: '回春/聚灵',
    ninglu: '聚气/聚灵',
    chiyan: '破甲主材',
    lingzhi: '回春/金刚',
    xuanbing: '金刚寒材',
  };

  const DONGFU_HERB_SVG_MAP = {
    lingcao: 'qingling',
    qinglian: 'jianlan',
    ninglu: 'qingling',
    chiyan: 'zhusha',
    lingzhi: 'lingzhi',
    xuanbing: 'binglian',
  };

  const DONGFU_COMBAT_PILLS_DEFAULT = [
    { id: 'hp_small',   name: '止血散',     type: 'hp',          desc: '回血 35%',        herbs: { lingcao: 2 },              craft_sec: 45 },
    { id: 'hp_mid',     name: '回春丹',     type: 'hp',          desc: '回血 65%',        herbs: { qinglian: 2, lingzhi: 1 }, craft_sec: 75 },
    { id: 'mp_spirit',  name: '聚气散',     type: 'mp',          desc: '剑意 +50%',       herbs: { ninglu: 2 },               craft_sec: 55 },
    { id: 'buff_atk',   name: '破甲丹',     type: 'buff',        desc: '攻+15% · 15分',   herbs: { chiyan: 2, lingcao: 2 },   craft_sec: 90 },
    { id: 'buff_def',   name: '金刚丹',     type: 'buff',        desc: '血+18% · 15分',   herbs: { lingzhi: 2, xuanbing: 1 }, craft_sec: 90 },
    { id: 'buff_exp',   name: '聚灵丹',     type: 'buff',        desc: '修+20% · 20分',   herbs: { qinglian: 2, ninglu: 2 },  craft_sec: 105 },
    { id: 'break_pill', name: '聚气晋阶丹', type: 'cultivation', desc: '+15分修为(10/日)', herbs: { lingcao: 3, ninglu: 2 },   craft_sec: 120 },
    { id: 'jindan',     name: '护体金丹',   type: 'tribulation', desc: '下次渡劫 100%',    herbs: { qinglian: 3, lingzhi: 2, xuanbing: 1 }, craft_sec: 240 },
  ];

  const COMBAT_PILL_SHORT_DESC = {
    hp_small: '回血 35%',
    hp_mid: '回血 65%',
    mp_spirit: '剑意 +50%',
    buff_atk: '攻+15% · 15分',
    buff_def: '血+18% · 15分',
    buff_exp: '修+20% · 20分',
    break_pill: '+15分修为(10/日)',
    jindan: '渡劫 100%',
  };

  const DONGFU_CRAFT_RECIPES_DEFAULT = [
    { id: 'xuantie',       name: '淬剑玄铁',   use_desc: '锻锋+3 · 剑灵+45',  cycle_sec: 60 },
    { id: 'recast_stone',  name: '装备重铸石', use_desc: '灵金+420 · 剑灵+120', cycle_sec: 120 },
    { id: 'ward_talisman', name: '护身灵符',   use_desc: '灵金+360 · 渡劫护符', cycle_sec: 90 },
    { id: 'array_jade',    name: '阵盘灵玉',   use_desc: '剑灵+160 · 灵识+45', cycle_sec: 150 },
  ];

  const CRAFT_SHORT_EFFECT = {
    xuantie: '锻锋+3 · 剑灵+45',
    recast_stone: '灵金+420 · 剑灵+120',
    ward_talisman: '灵金+360 · 渡劫护符',
    array_jade: '剑灵+160 · 灵识+45',
  };

  const DONGFU_SCRIPTURES_DEFAULT = [
    { id: 'basic_sword',   name: '基础剑理',   title: '《基础剑理》',   stat: 'atk_pct',        per_lv: 2.0, max_lv: 10, desc: '伤+2%/级' },
    { id: 'slayer_art',    name: '斩妖诀',     title: '《斩妖诀》',     stat: 'atk_pct',        per_lv: 3.0, max_lv: 10, desc: '伤+3%/级' },
    { id: 'turtle_breath', name: '龟息长生功', title: '《龟息长生功》', stat: 'hp_pct',         per_lv: 4.0, max_lv: 10, desc: '血+4%/级' },
    { id: 'spirit_gather', name: '聚灵心法',   title: '《聚灵心法》',   stat: 'exp_pct',        per_lv: 3.0, max_lv: 10, desc: '修+3%/级' },
    { id: 'armor_break',   name: '破甲剑经',   title: '《破甲剑经》',   stat: 'crit_pct',       per_lv: 1.5, max_lv: 10, desc: '暴+1.5%/级' },
    { id: 'herb_manual',   name: '百草丹经',   title: '《百草丹经》',   stat: 'life_speed_pct', per_lv: 5.0, max_lv: 10, desc: '速+5%/级' },
  ];

  const SCRIPTURE_STAT_LABELS = {
    atk_pct: '伤',
    hp_pct: '血',
    exp_pct: '修',
    crit_pct: '暴',
    life_speed_pct: '速',
  };

  const SQUAD_FORMATIONS_DEFAULT = [
    { id: 'liangyi', name: '两仪微尘阵', req_members: 2, bonus_text: '全队攻+10%' },
    { id: 'sancai',  name: '三才剑阵',   req_members: 3, bonus_text: '全队攻+16% 暴+5%' },
    { id: 'sixiang', name: '四象护天阵', req_members: 4, bonus_text: '全队血+22% 减伤+12%' },
    { id: 'wuxing',  name: '五行聚灵阵', req_members: 4, bonus_text: '全队修+22% 攻+14%' },
    { id: 'beidou',  name: '北斗七星阵', req_members: 5, bonus_text: '全队攻+25% 血+20% 修+18%' },
  ];

  function shortFormationBonus(text) {
    return String(text || '')
      .replace(/攻击\s*\+/g, '攻+')
      .replace(/气血\s*\+/g, '血+')
      .replace(/暴击\s*\+/g, '暴+')
      .replace(/修为\s*\+/g, '修+')
      .replace(/减伤\s*\+/g, '减伤+')
      .replace(/\s*·\s*/g, ' ')
      .trim();
  }

  const GUIDE_CONCISE_OBJECTIVES = {
    g1_solo: '① 出城斩妖 3 只',
    g2_bag: '② 行囊穿戴法器',
    g3_forge: '③ 修行淬炼剑锋',
    g4_dongfu: '④ 洞府种药炼丹',
    g5_squad: '⑤ 渡劫炼气择道统',
    g6_ascend: '⑥ 剑冢妖王 · 筑基',
  };

  const SPIRIT_REALMS_DEFAULT = [
    {
      id: 'bamboo_realm',
      name: '青竹灵境',
      rec_realm: '炼气境',
      boss_name: '青竹剑灵傀',
      boss_realm_name: '炼气境·五层',
      rec_power: 760,
      min_power: 340,
      drop_preview: '两仪微尘阵图 / 三才剑阵图 / 碧叶青莲',
    },
    {
      id: 'frost_realm',
      name: '寒渊灵境',
      rec_realm: '筑基境',
      boss_name: '玄霜阵魔',
      boss_realm_name: '筑基境·五层',
      rec_power: 1720,
      min_power: 770,
      drop_preview: '四象护天阵图 / 五行聚灵阵图 / 寒髓冰花',
    },
    {
      id: 'taixu_realm',
      name: '太虚灵境',
      rec_realm: '金丹境',
      boss_name: '太虚阵尊',
      boss_realm_name: '金丹境·五层',
      rec_power: 3580,
      min_power: 1610,
      drop_preview: '北斗七星阵图 / 装备重铸石 / 稀缺传世装',
    },
  ];

  const WORLD_MAP_REGIONS_META = [
    { id: 'sanctum',  name: '青云仙镇', short: '仙镇', ring: 0, reqStage: 0, tierLabel: '安全区',    ringTag: '安全区',    realm: '安全休整', realmSub: '安全区 · 休整净土',       x: 0,    z: 0,    territoryR: 23, isTown: true,  swatch: '#bfa774', gearTier: 0 },
    { id: 'bamboo',   name: '幽篁竹海', short: '竹海', ring: 1, reqStage: 0, tierLabel: '内环·炼体', ringTag: '内环·炼体', realm: '炼体境',   realmSub: '内环·炼体 · 青竹锻体套', x: 58,   z: -10,  territoryR: 32, isTown: false, swatch: '#2d6e58', spiritRealm: '青竹灵境', gearTier: 1, setId: 'bamboo',  setName: '青竹锻体套', setSeal: '竹', setColor: '#2d6e58' },
    { id: 'brook',    name: '碧溪浅滩', short: '浅滩', ring: 1, reqStage: 0, tierLabel: '内环·炼体', ringTag: '内环·炼体', realm: '炼体境',   realmSub: '内环·炼体 · 洄波苇荡',   x: -58,  z: 10,   territoryR: 32, isTown: false, swatch: '#357a82', gearTier: 1, setId: 'bamboo',  setName: '青竹锻体套', setSeal: '溪', setColor: '#357a82' },
    { id: 'grove',    name: '百草灵坡', short: '灵坡', ring: 1, reqStage: 0, tierLabel: '内环·炼体', ringTag: '内环·炼体', realm: '炼体境',   realmSub: '内环·炼体 · 药圃灵坡',   x: 8,    z: 58,   territoryR: 32, isTown: false, swatch: '#4d8552', gearTier: 1, setId: 'bamboo',  setName: '青竹锻体套', setSeal: '草', setColor: '#4d8552' },
    { id: 'foothill', name: '青石古道', short: '古道', ring: 1, reqStage: 0, tierLabel: '内环·炼体', ringTag: '内环·炼体', realm: '炼体境',   realmSub: '内环·炼体 · 松林古道',   x: -8,   z: -58,  territoryR: 32, isTown: false, swatch: '#707c58', gearTier: 1, setId: 'bamboo',  setName: '青竹锻体套', setSeal: '道', setColor: '#707c58' },
    { id: 'stream',   name: '墨溪寒潭', short: '寒潭', ring: 2, reqStage: 1, tierLabel: '中环·炼气', ringTag: '中环·炼气', realm: '炼气境',   realmSub: '中环·炼气 · 寒潭砺锋套', x: -126, z: 20,   territoryR: 38, isTown: false, swatch: '#2f6587', spiritRealm: '寒渊灵境', gearTier: 2, setId: 'stream',  setName: '寒潭砺锋套', setSeal: '潭', setColor: '#2f6587' },
    { id: 'tomb',     name: '古剑冢',   short: '剑冢', ring: 2, reqStage: 2, tierLabel: '中环·筑基', ringTag: '中环·筑基', realm: '筑基境',   realmSub: '中环·筑基 · 古冢剑意套', x: 0,    z: -130, territoryR: 38, isTown: false, swatch: '#a83226', gearTier: 3, setId: 'tomb',    setName: '古冢剑意套', setSeal: '冢', setColor: '#a83226' },
    { id: 'pillars',  name: '太虚石阵', short: '石阵', ring: 2, reqStage: 3, tierLabel: '中环·金丹', ringTag: '中环·金丹', realm: '金丹境',   realmSub: '中环·金丹 · 太虚镇灵套', x: 24,   z: 130,  territoryR: 38, isTown: false, swatch: '#6b3b94', spiritRealm: '太虚灵境', gearTier: 4, setId: 'pillars', setName: '太虚镇灵套', setSeal: '虚', setColor: '#6b3b94' },
    { id: 'crimson',  name: '落霞赤谷', short: '赤谷', ring: 3, reqStage: 4, tierLabel: '外环·元婴', ringTag: '外环·元婴', realm: '元婴境',   realmSub: '外环·元婴 · 赤霄焚天套', x: 156,  z: -126, territoryR: 42, isTown: false, swatch: '#b5442b', gearTier: 5, setId: 'crimson', setName: '赤霄焚天套', setSeal: '赤', setColor: '#b5442b' },
    { id: 'frost',    name: '玄霜雪峰', short: '雪峰', ring: 3, reqStage: 5, tierLabel: '外环·化神', ringTag: '外环·化神', realm: '化神境',   realmSub: '外环·化神 · 玄霜御极套', x: -156, z: -124, territoryR: 42, isTown: false, swatch: '#476b8c', gearTier: 6, setId: 'frost',   setName: '玄霜御极套', setSeal: '霜', setColor: '#476b8c' },
    { id: 'lotus',    name: '青莲秘境', short: '秘境', ring: 3, reqStage: 7, tierLabel: '外环·仙道', ringTag: '外环·仙道', realm: '渡劫·仙道', realmSub: '外环·仙道 · 青莲大道套', x: -134, z: 142,  territoryR: 42, isTown: false, swatch: '#3b7a67', gearTier: 7, setId: 'lotus',   setName: '青莲大道套', setSeal: '莲', setColor: '#3b7a67' },
  ];

  // 七阶装备代际与区域套装目录（与后端 EQUIP_SETS / 装备代际完全契合，缺省兜底）
  const GEAR_ERA_CATALOG = {
    1: { tier: 1, code: '一阶', era: '凡铁锻体装', biome_id: 'bamboo',  biome_name: '幽篁竹海', set_id: 'bamboo_body',     set_name: '青竹锻体套', seal: '竹', color: '#2b6b5c', bonus_2: '气血+12%', bonus_4: '攻击+15%' },
    2: { tier: 2, code: '二阶', era: '寒潭淬灵装', biome_id: 'stream',  biome_name: '墨溪寒潭', set_id: 'creek_edge',      set_name: '寒潭砺锋套', seal: '潭', color: '#2e567a', bonus_2: '攻击+14%', bonus_4: '暴击+6%' },
    3: { tier: 3, code: '三阶', era: '剑冢灵器装', biome_id: 'tomb',    biome_name: '古剑冢',   set_id: 'tomb_intent',     set_name: '古冢剑意套', seal: '冢', color: '#9e3026', bonus_2: '剑意+25%', bonus_4: '普攻+30%' },
    4: { tier: 4, code: '四阶', era: '太虚法宝装', biome_id: 'pillars', biome_name: '太虚石阵', set_id: 'void_array',      set_name: '太虚镇灵套', seal: '虚', color: '#64378c', bonus_2: '气血+22%', bonus_4: '全伤+24%' },
    5: { tier: 5, code: '五阶', era: '赤炎灵宝装', biome_id: 'crimson', biome_name: '落霞赤谷', set_id: 'crimson_burn',    set_name: '赤霄焚天套', seal: '赤', color: '#b04a2e', bonus_2: '暴伤+25%', bonus_4: '绝技+35%' },
    6: { tier: 6, code: '六阶', era: '玄霜古宝装', biome_id: 'frost',   biome_name: '玄霜雪峰', set_id: 'frost_sovereign', set_name: '玄霜御极套', seal: '霜', color: '#3e668a', bonus_2: '攻速+15%', bonus_4: '破甲+28%' },
    7: { tier: 7, code: '七阶', era: '青莲仙器装', biome_id: 'lotus',   biome_name: '青莲秘境', set_id: 'lotus_dao',       set_name: '青莲大道套', seal: '莲', color: '#226655', bonus_2: '全属性+20%', bonus_4: '万剑+45%' },
  };
  const GEAR_ERA_BY_SET = Object.values(GEAR_ERA_CATALOG).reduce((acc, e) => {
    acc[e.set_id] = e;
    acc[e.biome_id] = e;
    return acc;
  }, Object.create(null));
  const SLOT_ROLE_FALLBACK = {
    '武器': '主攻', '护腕': '主攻', '玉戒': '主攻',
    '道袍': '主防', '剑冠': '主防', '腰带': '主防',
    '玉佩': '灵效', '项链': '灵效', '剑履': '灵效',
  };

  function resolveItemGearMeta(item) {
    if (!item || typeof item !== 'object') {
      const d = GEAR_ERA_CATALOG[1];
      return { gear_tier: 1, gear_tier_code: d.code, gear_era_name: d.era, set_id: d.set_id, set_name: d.set_name, set_seal: d.seal, set_color: d.color, slot_role: '主攻', bonus_2_desc: d.bonus_2, bonus_4_desc: d.bonus_4 };
    }
    const rawSetId = String(item.set_id || '').trim().toLowerCase();
    const bySet = rawSetId && GEAR_ERA_BY_SET[rawSetId] ? GEAR_ERA_BY_SET[rawSetId] : null;
    let tierNum = Number(item.gear_tier || 0);
    if (!tierNum && bySet) tierNum = bySet.tier;
    if (!tierNum) {
      const sc = Number(item.score || 0);
      if (sc >= 60000) tierNum = 7;
      else if (sc >= 22000) tierNum = 6;
      else if (sc >= 8500) tierNum = 5;
      else if (sc >= 3000) tierNum = 4;
      else if (sc >= 1000) tierNum = 3;
      else if (sc >= 320) tierNum = 2;
      else tierNum = 1;
    }
    tierNum = Math.max(1, Math.min(7, Math.round(tierNum)));
    const cat = bySet || GEAR_ERA_CATALOG[tierNum] || GEAR_ERA_CATALOG[1];
    const slotKey = String(item.slot || '').trim();
    return {
      gear_tier: tierNum,
      gear_tier_code: String(item.gear_tier_code || cat.code),
      gear_era_name: String(item.gear_era_name || cat.era),
      set_id: String(item.set_id || cat.set_id),
      set_name: String(item.set_name || cat.set_name),
      set_seal: String(item.set_seal || cat.seal).slice(0, 1),
      set_color: String(item.set_color || cat.color),
      slot_role: String(item.slot_role || SLOT_ROLE_FALLBACK[slotKey] || '灵效'),
      bonus_2_desc: String(item.bonus_2_desc || cat.bonus_2),
      bonus_4_desc: String(item.bonus_4_desc || cat.bonus_4),
    };
  }

  function readEquipSets(w, wornMap) {
    const backendSets = Array.isArray(w?.equip_sets?.sets) ? w.equip_sets.sets : null;
    if (backendSets) {
      return backendSets
        .map((s) => {
          const cat = GEAR_ERA_BY_SET[String(s.id || '').toLowerCase()] || GEAR_ERA_CATALOG[Math.max(1, Math.min(7, Number(s.gear_tier || 1)))] || GEAR_ERA_CATALOG[1];
          const count = Math.max(0, Number(s.count || 0));
          return {
            id: String(s.id || cat.set_id),
            name: String(s.name || cat.set_name),
            seal: String(s.seal || cat.seal).slice(0, 1),
            color: String(s.color || cat.color),
            gear_tier: Math.max(1, Math.min(7, Number(s.gear_tier || cat.tier))),
            biome_id: String(s.biome_id || cat.biome_id),
            biome_name: String(s.biome_name || cat.biome_name),
            count,
            active_2: s.active_2 !== undefined ? Boolean(s.active_2) : count >= 2,
            active_4: s.active_4 !== undefined ? Boolean(s.active_4) : count >= 4,
            bonus_2_desc: String(s.bonus_2_desc || cat.bonus_2),
            bonus_4_desc: String(s.bonus_4_desc || cat.bonus_4),
          };
        })
        .filter((s) => s.count > 0)
        .sort((a, b) => (b.count - a.count) || (b.gear_tier - a.gear_tier));
    }
    const counts = new Map();
    for (const s of EQUIP_SLOTS_8) {
      const it = findWornBySlot(wornMap, s);
      if (!it) continue;
      const m = resolveItemGearMeta(it);
      const prev = counts.get(m.set_id) || {
        id: m.set_id,
        name: m.set_name,
        seal: m.set_seal,
        color: m.set_color,
        gear_tier: m.gear_tier,
        biome_id: GEAR_ERA_BY_SET[m.set_id]?.biome_id || 'bamboo',
        biome_name: GEAR_ERA_BY_SET[m.set_id]?.biome_name || '幽篁竹海',
        count: 0,
        bonus_2_desc: m.bonus_2_desc,
        bonus_4_desc: m.bonus_4_desc,
      };
      prev.count += 1;
      counts.set(m.set_id, prev);
    }
    return Array.from(counts.values())
      .map((s) => ({ ...s, active_2: s.count >= 2, active_4: s.count >= 4 }))
      .sort((a, b) => (b.count - a.count) || (b.gear_tier - a.gear_tier));
  }

  function resolveAreaGearDrop(areaObj, idx = 0) {
    const rawBiome = String(areaObj?.biome_id || '').trim().toLowerCase();
    const rawSet = String(areaObj?.set_id || '').trim().toLowerCase();
    const rawTier = Number(areaObj?.gear_tier || 0);
    let cat = (rawSet && GEAR_ERA_BY_SET[rawSet]) || (rawBiome && GEAR_ERA_BY_SET[rawBiome]) || (rawTier >= 1 && rawTier <= 7 ? GEAR_ERA_CATALOG[rawTier] : null);
    if (!cat) {
      const hay = `${areaObj?.map || ''} ${areaObj?.name || ''} ${areaObj?.id || ''}`;
      if (/青莲|秘境/.test(hay)) cat = GEAR_ERA_CATALOG[7];
      else if (/玄霜|雪峰|冰/.test(hay)) cat = GEAR_ERA_CATALOG[6];
      else if (/落霞|赤谷|赤霄|熔/.test(hay)) cat = GEAR_ERA_CATALOG[5];
      else if (/太虚|石阵/.test(hay)) cat = GEAR_ERA_CATALOG[4];
      else if (/剑冢|古冢|荒冢/.test(hay)) cat = GEAR_ERA_CATALOG[3];
      else if (/寒潭|墨溪|碧水/.test(hay)) cat = GEAR_ERA_CATALOG[2];
      else if (/竹|山径|青竹|碧溪|浅滩|百草|灵坡|青石古道|松林|稻草|蛤蟆/.test(hay) || rawBiome === 'brook' || rawBiome === 'grove' || rawBiome === 'foothill') cat = GEAR_ERA_CATALOG[1];
      else cat = GEAR_ERA_CATALOG[Math.max(1, Math.min(7, Math.floor(idx / 2) + 1))];
    }
    return {
      tier: rawTier || cat.tier,
      code: GEAR_ERA_CATALOG[rawTier || cat.tier]?.code || cat.code,
      biome_id: rawBiome || cat.biome_id,
      set_id: String(areaObj?.set_id || cat.set_id),
      set_name: String(areaObj?.set_name || cat.set_name),
      seal: cat.seal,
      color: cat.color,
    };
  }

  function renderEquippedSetsStripHtml(sets) {
    const activeCnt = sets.filter((s) => s.active_2 || s.active_4).length;
    if (!sets.length) {
      return `
        <div class="eq-sets-strip">
          <div class="eq-sets-head"><span>已激活套装</span><span class="eq-sets-empty">穿戴同域法器激活 2/4 件共鸣</span></div>
        </div>
      `;
    }
    return `
      <div class="eq-sets-strip" aria-label="已激活套装共鸣">
        <div class="eq-sets-head">
          <span>已激活套装</span>
          <span class="v-pill ${activeCnt > 0 ? 'is-jade' : ''}">${activeCnt > 0 ? `生效 ${activeCnt} 套` : '蓄势中'}</span>
        </div>
        <div class="eq-sets-list">
          ${sets.slice(0, 3).map((s) => {
            const activePill = s.active_4
              ? `<span class="eq-set-bonus">2件: ${esc(s.bonus_2_desc)}</span><span class="eq-set-bonus">4件: ${esc(s.bonus_4_desc)}</span>`
              : s.active_2
                ? `<span class="eq-set-bonus">${esc(s.bonus_2_desc)}</span><span class="eq-set-bonus is-muted">4件: ${esc(s.bonus_4_desc)}</span>`
                : `<span class="eq-set-bonus is-muted">2件: ${esc(s.bonus_2_desc)}</span>`;
            return `
              <div class="eq-set-row ${s.active_2 ? 'is-active' : ''}" style="--set-color:${esc(s.color)};">
                <span class="eq-set-chop-sm" aria-hidden="true">${esc(s.seal)}</span>
                <span class="eq-set-name">${esc(s.name)}</span>
                <span class="eq-set-cnt">${s.count}/4</span>
                ${activePill}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  function renderItemEraAndSetBoxHtml(item, sets) {
    const meta = resolveItemGearMeta(item);
    const matchSet = (sets || []).find((s) => s.id === meta.set_id) || null;
    const eqCnt = matchSet ? matchSet.count : 0;
    const b2 = matchSet?.bonus_2_desc || meta.bonus_2_desc;
    const b4 = matchSet?.bonus_4_desc || meta.bonus_4_desc;
    return `
      <div class="art-era-row">
        <span class="art-era-pill">${esc(meta.gear_tier_code)} · ${esc(meta.gear_era_name)}</span>
        <span class="art-role-pill">部位职责：${esc(meta.slot_role)}</span>
      </div>
      <div class="art-set-box" style="--set-color:${esc(meta.set_color)};">
        <div class="art-set-head">
          <span><span class="eq-set-chop-sm" style="margin-right:4px;">${esc(meta.set_seal)}</span>${esc(meta.set_name)}</span>
          <span class="eq-set-cnt">${eqCnt}/4</span>
        </div>
        <div class="art-set-line ${eqCnt >= 2 ? 'is-active' : ''}">
          <span class="art-set-pc">2件</span>
          <span>${esc(b2)}</span>
        </div>
        <div class="art-set-line ${eqCnt >= 4 ? 'is-active' : ''}">
          <span class="art-set-pc">4件</span>
          <span>${esc(b4)}</span>
        </div>
      </div>
    `;
  }

  const BIOME_MAP_PALETTES = {
    sanctum:  { rgb: '198, 174, 122', fillAlpha: 0.24, border: 'rgba(128, 96, 42, 0.56)', accent: '#7c5d27', hex: '#c6ae7a' },
    bamboo:   { rgb: '45, 110, 88',   fillAlpha: 0.25, border: 'rgba(36, 92, 72, 0.52)',  accent: '#2d6e58', hex: '#2d6e58' },
    brook:    { rgb: '53, 122, 130',  fillAlpha: 0.24, border: 'rgba(42, 100, 108, 0.52)', accent: '#357a82', hex: '#357a82' },
    grove:    { rgb: '77, 133, 82',   fillAlpha: 0.24, border: 'rgba(58, 106, 62, 0.52)',  accent: '#4d8552', hex: '#4d8552' },
    foothill: { rgb: '112, 124, 88',  fillAlpha: 0.23, border: 'rgba(86, 98, 66, 0.50)',   accent: '#707c58', hex: '#707c58' },
    stream:   { rgb: '47, 101, 135',  fillAlpha: 0.25, border: 'rgba(38, 84, 112, 0.52)',  accent: '#2f6587', hex: '#2f6587' },
    tomb:     { rgb: '168, 50, 38',   fillAlpha: 0.23, border: 'rgba(135, 42, 32, 0.50)',  accent: '#a83226', hex: '#a83226' },
    pillars:  { rgb: '107, 59, 148',  fillAlpha: 0.23, border: 'rgba(84, 48, 120, 0.50)',  accent: '#6b3b94', hex: '#6b3b94' },
    crimson:  { rgb: '181, 68, 43',   fillAlpha: 0.25, border: 'rgba(150, 54, 34, 0.52)',  accent: '#b5442b', hex: '#b5442b' },
    frost:    { rgb: '71, 107, 140',  fillAlpha: 0.25, border: 'rgba(56, 86, 114, 0.52)',  accent: '#476b8c', hex: '#476b8c' },
    lotus:    { rgb: '59, 122, 103',  fillAlpha: 0.25, border: 'rgba(42, 100, 82, 0.52)',  accent: '#3b7a67', hex: '#3b7a67' },
  };

  function resolveRegionCanonicalId(idOrName, lm = null) {
    const rawId = String(lm?.id || idOrName || '').trim().toLowerCase();
    const rawName = String(lm?.name || idOrName || '').trim();
    if (BIOME_MAP_PALETTES[rawId]) return rawId;
    if (rawId === 'town' || rawId === 'qingyun' || rawId === 'arena' || rawId === 'ascension_terrace') return 'sanctum';
    if (rawId === 'shallow' || rawId === 'bixi') return 'brook';
    if (rawId === 'herb' || rawId === 'herbs' || rawId === 'baicao') return 'grove';
    if (rawId === 'road' || rawId === 'path' || rawId === 'qingshi') return 'foothill';
    if (rawId === 'stones') return 'pillars';
    if (rawId === 'canyon' || rawId === 'valley' || rawId === 'chigu') return 'crimson';
    if (rawId === 'snow' || rawId === 'peak' || rawId === 'snowpeak') return 'frost';
    if (rawId === 'secret' || rawId === 'realm' || rawId === 'qinglian') return 'lotus';
    if (REGION_NAME_ID_MAP[rawName]) {
      const mapped = REGION_NAME_ID_MAP[rawName];
      return mapped === 'ascension_terrace' ? 'sanctum' : mapped;
    }
    if (lm && Math.hypot(Number(lm.x || 0), Number(lm.z || 0)) < 12) return 'sanctum';
    return 'sanctum';
  }

  function formatMinimapLocLabel(nameOrId, engineLm = null) {
    const rawName = String(engineLm?.name || nameOrId || getActiveHubName()).trim() || getActiveHubName();
    if (rawName === '升仙台' || nameOrId === 'ascension_terrace') return '升仙台 · 安全区';
    const cid = resolveRegionCanonicalId(nameOrId, engineLm);
    if (cid === 'sanctum') return `${getActiveHubName()} · 安全区`;
    const meta = WORLD_MAP_REGIONS_META.find((r) => r.id === cid);
    if (meta) return `${meta.name} · ${meta.tierLabel}`;
    const info = computeRegionDanger(nameOrId, getCurrentRealmStage(), engineLm);
    if (info.code === 'safe' || info.tier <= 0) return `${rawName} · 安全区`;
    const cn = TIER_CN[info.tier] || String(info.tier);
    return `${rawName} · ${cn}阶`;
  }

  function getRegionEntrySubtitle(nameOrId, engineLm = null) {
    const rawName = String(engineLm?.name || nameOrId || '青云仙镇').trim() || '青云仙镇';
    if (rawName === '升仙台' || nameOrId === 'ascension_terrace') return '渡劫破境 · 十境仙台';
    const cid = resolveRegionCanonicalId(nameOrId, engineLm);
    const meta = WORLD_MAP_REGIONS_META.find((r) => r.id === cid);
    if (meta) return meta.realmSub;
    const info = computeRegionDanger(nameOrId, getCurrentRealmStage(), engineLm);
    return info.short || '山海秘境';
  }

  const LOOT_PACING_HINT = '常规装 3–6分/件 · 稀缺珍品 30–60分/件';

  const DONGFU_DEFAULT_WINGS = [
    { id: 'library', name: '藏经阁', status: '探索中',   progress_pct: 38, short_benefit: '剑诀悟道 · 绝技增威' },
    { id: 'spring',  name: '灵泉池', status: '迷雾封锁', progress_pct: 16, short_benefit: '涤脉伐毛 · 渡劫抗性' },
    { id: 'forge',   name: '炼器坊', status: '待寻踪迹', progress_pct: 5,  short_benefit: '天火重铸 · 法宝升品' },
    { id: 'beast',   name: '灵兽园', status: '待寻踪迹', progress_pct: 0,  short_benefit: '驯养灵兽 · 随行护道' },
  ];

  const DONGFU_WING_BENEFITS = {
    library: '剑诀悟道 · 绝技增威',
    spring: '涤脉伐毛 · 渡劫抗性',
    forge: '天火重铸 · 法宝升品',
    beast: '驯养灵兽 · 随行护道',
    beasts: '驯养灵兽 · 随行护道',
  };

  function resolveDrawerId(tabId) {
    const raw = String(tabId || '');
    return DRAWER_ALIASES[raw] || raw;
  }

  const DEFAULT_LANDMARKS = [
    { id: 'sanctum',  name: '青云仙镇', short: '仙镇', x: 0,    z: 0,    territoryR: 23, ring: 0, reqStage: 0, type: 'town',     isTown: true },
    { id: 'bamboo',   name: '幽篁竹海', short: '竹海', x: 58,   z: -10,  territoryR: 32, ring: 1, reqStage: 0, type: 'bamboo',   isTown: false },
    { id: 'brook',    name: '碧溪浅滩', short: '浅滩', x: -58,  z: 10,   territoryR: 32, ring: 1, reqStage: 0, type: 'brook',    isTown: false },
    { id: 'grove',    name: '百草灵坡', short: '灵坡', x: 8,    z: 58,   territoryR: 32, ring: 1, reqStage: 0, type: 'grove',    isTown: false },
    { id: 'foothill', name: '青石古道', short: '古道', x: -8,   z: -58,  territoryR: 32, ring: 1, reqStage: 0, type: 'foothill', isTown: false },
    { id: 'stream',   name: '墨溪寒潭', short: '寒潭', x: -126, z: 20,   territoryR: 38, ring: 2, reqStage: 1, type: 'stream',   isTown: false },
    { id: 'tomb',     name: '古剑冢',   short: '剑冢', x: 0,    z: -130, territoryR: 38, ring: 2, reqStage: 2, type: 'tomb',     isTown: false },
    { id: 'pillars',  name: '太虚石阵', short: '石阵', x: 24,   z: 130,  territoryR: 38, ring: 2, reqStage: 3, type: 'pillars',  isTown: false },
    { id: 'crimson',  name: '落霞赤谷', short: '赤谷', x: 156,  z: -126, territoryR: 42, ring: 3, reqStage: 4, type: 'crimson',  isTown: false },
    { id: 'frost',    name: '玄霜雪峰', short: '雪峰', x: -156, z: -124, territoryR: 42, ring: 3, reqStage: 5, type: 'frost',    isTown: false },
    { id: 'lotus',    name: '青莲秘境', short: '秘境', x: -134, z: 142,  territoryR: 42, ring: 3, reqStage: 7, type: 'lotus',    isTown: false },
  ];

  const LANDMARK_SHORT_MAP = {
    town: '仙镇',
    qingyun: '仙镇',
    sanctum: '仙镇',
    arena: '仙镇',
    tomb: '剑冢',
    bamboo: '竹海',
    brook: '浅滩',
    grove: '灵坡',
    foothill: '古道',
    stream: '寒潭',
    pillars: '石阵',
    stones: '石阵',
    canyon: '赤谷',
    valley: '赤谷',
    crimson: '赤谷',
    chigu: '赤谷',
    snow: '雪峰',
    frost: '雪峰',
    peak: '雪峰',
    snowpeak: '雪峰',
    lotus: '秘境',
    secret: '秘境',
    realm: '秘境',
    qinglian: '秘境',
  };

  const LANDMARK_NAME_SHORT_MAP = {
    '青云仙镇': '仙镇',
    '墨溪渔村': '渔村',
    '试剑台': '仙镇',
    '升仙台': '仙台',
    '幽篁竹海': '竹海',
    '碧溪浅滩': '浅滩',
    '百草灵坡': '灵坡',
    '青石古道': '古道',
    '古剑冢': '剑冢',
    '墨溪寒潭': '寒潭',
    '太虚石阵': '石阵',
    '落霞赤谷': '赤谷',
    '玄霜雪峰': '雪峰',
    '青莲秘境': '秘境',
  };

  const TIER_CN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const REGION_TIERS = {
    sanctum:  { tier: 0, reqStage: 0, ring: 0, ringTag: '安全区',    isTown: true,  name: '青云仙镇' },
    town:     { tier: 0, reqStage: 0, ring: 0, ringTag: '安全区',    isTown: true,  name: '青云仙镇' },
    qingyun:  { tier: 0, reqStage: 0, ring: 0, ringTag: '安全区',    isTown: true,  name: '青云仙镇' },
    bamboo:   { tier: 1, reqStage: 0, ring: 1, ringTag: '内环·炼体', isTown: false, name: '幽篁竹海' },
    brook:    { tier: 1, reqStage: 0, ring: 1, ringTag: '内环·炼体', isTown: false, name: '碧溪浅滩' },
    grove:    { tier: 1, reqStage: 0, ring: 1, ringTag: '内环·炼体', isTown: false, name: '百草灵坡' },
    foothill: { tier: 1, reqStage: 0, ring: 1, ringTag: '内环·炼体', isTown: false, name: '青石古道' },
    stream:   { tier: 2, reqStage: 1, ring: 2, ringTag: '中环·炼气', isTown: false, name: '墨溪寒潭' },
    tomb:     { tier: 3, reqStage: 2, ring: 2, ringTag: '中环·筑基', isTown: false, name: '古剑冢' },
    pillars:  { tier: 4, reqStage: 3, ring: 2, ringTag: '中环·金丹', isTown: false, name: '太虚石阵' },
    stones:   { tier: 4, reqStage: 3, ring: 2, ringTag: '中环·金丹', isTown: false, name: '太虚石阵' },
    crimson:  { tier: 5, reqStage: 4, ring: 3, ringTag: '外环·元婴', isTown: false, name: '落霞赤谷' },
    canyon:   { tier: 5, reqStage: 4, ring: 3, ringTag: '外环·元婴', isTown: false, name: '落霞赤谷' },
    frost:    { tier: 6, reqStage: 5, ring: 3, ringTag: '外环·化神', isTown: false, name: '玄霜雪峰' },
    snow:     { tier: 6, reqStage: 5, ring: 3, ringTag: '外环·化神', isTown: false, name: '玄霜雪峰' },
    lotus:    { tier: 7, reqStage: 7, ring: 3, ringTag: '外环·仙道', isTown: false, name: '青莲秘境' },
    ascension_terrace: { tier: 0, reqStage: 0, ring: 0, ringTag: '安全区', isTown: true, name: '升仙台' },
  };
  const REGION_NAME_ID_MAP = {
    '青云仙镇': 'sanctum',
    '墨溪渔村': 'sanctum',
    '试剑台': 'sanctum',
    '升仙台': 'ascension_terrace',
    '幽篁竹海': 'bamboo',
    '碧溪浅滩': 'brook',
    '百草灵坡': 'grove',
    '青石古道': 'foothill',
    '墨溪寒潭': 'stream',
    '古剑冢': 'tomb',
    '太虚石阵': 'pillars',
    '落霞赤谷': 'crimson',
    '玄霜雪峰': 'frost',
    '青莲秘境': 'lotus',
  };

  function getCurrentRealmStage() {
    const w = state.world || {};
    return Math.max(0, Number(w.sword_evolution?.realm_stage ?? w.ascension?.stage ?? 0));
  }

  function isSafeHubName(name) {
    const s = String(name || '').trim();
    return s === '青云仙镇' || s === '墨溪渔村' || s === '试剑台';
  }

  function getWorldMapsMeta(w = state.world) {
    const stage = getCurrentRealmStage();
    const raw = w?.zone?.world_maps;
    if (Array.isArray(raw) && raw.length >= 2) {
      return raw.map((m) => ({
        id: String(m.id || ''),
        name: String(m.name || ''),
        subtitle: String(m.subtitle || ''),
        req_stage: Number(m.req_stage ?? 0),
        hub_name: String(m.hub_name || m.name || ''),
        resource_summary: String(m.resource_summary || ''),
        desc: String(m.desc || ''),
        unlocked: m.unlocked !== undefined ? Boolean(m.unlocked) : (stage >= Number(m.req_stage ?? 0)),
      }));
    }
    return [
      {
        id: 'fishing_village',
        name: '墨溪渔村',
        subtitle: '炼体·炼气',
        req_stage: 0,
        hub_name: '墨溪渔村',
        resource_summary: '基础灵草 · 玄铁矿 · 炼体炼气妖丹',
        desc: '墨溪水乡安全区与炼体、炼气新手历练圈',
        unlocked: true,
      },
      {
        id: 'qingyun_world',
        name: '青云仙镇',
        subtitle: '筑基+',
        req_stage: 2,
        hub_name: '青云仙镇',
        resource_summary: '高阶灵材 · 古剑冢秘宝 · 仙魔绝域',
        desc: '筑基及以上修士主城与高阶仙魔秘境',
        unlocked: stage >= 2,
      },
    ];
  }

  function getActiveWorldMapId(w = state.world) {
    const raw = String(w?.zone?.world_map || state.activeWorldMap || 'fishing_village');
    return raw === 'qingyun_world' ? 'qingyun_world' : 'fishing_village';
  }

  function getActiveHubName(w = state.world) {
    return getActiveWorldMapId(w) === 'qingyun_world' ? '青云仙镇' : '墨溪渔村';
  }

  function resolveAreaWorldMap(z, idx = 0) {
    if (z?.world_map === 'fishing_village' || z?.world_map === 'qingyun_world') {
      return z.world_map;
    }
    const reqStage = Number(z?.req_stage ?? z?.reqStage);
    if (Number.isFinite(reqStage)) {
      return reqStage >= 2 ? 'qingyun_world' : 'fishing_village';
    }
    const bid = typeof resolveBiomeIdForArea === 'function' ? resolveBiomeIdForArea(z) : '';
    if (['bamboo', 'brook', 'grove', 'foothill', 'stream'].includes(bid)) return 'fishing_village';
    if (['tomb', 'pillars', 'crimson', 'frost', 'lotus'].includes(bid)) return 'qingyun_world';
    return idx < 5 ? 'fishing_village' : 'qingyun_world';
  }

  function ensureDualWorldMapStyles() {
    if (document.getElementById('dual-world-map-styles')) return;
    const style = document.createElement('style');
    style.id = 'dual-world-map-styles';
    style.textContent = `
      .wm-dual-strip{display:inline-flex;align-items:center;gap:4px;margin-top:5px;padding:3px 4px;background:#f5efe3;border:1px solid rgba(43,107,92,.32);border-radius:999px;box-shadow:0 2px 6px rgba(24,26,24,.10);}
      .wm-dual-pill{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;border:1px solid transparent;background:transparent;color:#3d3a34;font-size:11px;font-weight:700;cursor:pointer;line-height:1.25;transition:background .15s,color .15s,border-color .15s;}
      .wm-dual-pill:hover{background:rgba(43,107,92,.09);color:#1f2421;}
      .wm-dual-pill.is-active{background:#2b6b5c;color:#faf6ec;border-color:#22564a;}
      .wm-dual-pill.is-locked{opacity:.68;color:#6b6458;}
      .wm-dual-sub{font-size:10px;font-weight:600;opacity:.86;}
      .wm-dual-lock{font-size:9px;padding:1px 4px;border-radius:3px;background:rgba(158,48,38,.12);color:#9e3026;font-weight:700;}
      .wm-modal-dual-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:7px 12px;margin:0 0 8px;background:#f4eee1;border:1px solid rgba(38,36,33,.14);border-radius:8px;}
      .wm-modal-dual-tabs{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}
      .wm-modal-dual-btn{display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:6px;border:1px solid rgba(38,36,33,.18);background:#fbf7ee;color:#2c2a26;font-size:11.5px;font-weight:700;cursor:pointer;}
      .wm-modal-dual-btn.is-active{background:#2b6b5c;color:#fbf7ee;border-color:#22564a;}
      .wm-modal-dual-btn.is-locked{opacity:.72;}
      .wm-modal-dual-res{font-size:11px;color:#5c564b;}
      .wm-dual-strip{display:inline-flex;align-items:center;gap:4px;padding:3px;border-radius:99px;background:rgba(250,246,236,.95);border:1px solid rgba(146,122,82,.55);box-shadow:0 2px 8px rgba(34,26,14,.1);pointer-events:auto;position:relative;z-index:30;width:fit-content;}
      .wm-dual-pill{display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:99px;border:none;background:transparent;color:#3d3428;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;pointer-events:auto;transition:background .15s,color .15s;}
      .wm-dual-pill.is-active{background:#255d4f;color:#faf6eb;}
      .wm-dual-pill.is-locked{opacity:.68;}
      .wm-dual-sub{font-size:10px;opacity:.82;white-space:nowrap;}
      .wm-dual-lock{font-size:9.5px;padding:0 4px;border-radius:3px;background:rgba(168,50,38,.14);color:#9a2a1f;}
      .adv-dual-tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0 8px;}
      .adv-dual-tab{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:7px 9px;border-radius:7px;border:1px solid rgba(38,36,33,.16);background:#faf5ea;color:#2c2a26;cursor:pointer;text-align:left;transition:border-color .15s,background .15s;}
      .adv-dual-tab.is-active{border-color:#2b6b5c;background:#eef5f2;box-shadow:inset 0 0 0 1px rgba(43,107,92,.25);}
      .adv-dual-tab.is-locked{opacity:.72;}
      .adv-dual-tab-top{display:flex;align-items:center;justify-content:space-between;width:100%;gap:4px;font-size:12px;font-weight:800;}
      .adv-dual-tab-sub{font-size:10px;color:#5d574c;line-height:1.3;}
      .adv-dual-banner{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 9px;margin-bottom:8px;background:#f4eee1;border:1px solid rgba(43,107,92,.22);border-radius:6px;font-size:11px;color:#3d3a34;}
    `;
    document.head.appendChild(style);
  }

  function renderTopWorldMapPillBar() {
    ensureDualWorldMapStyles();
    const host = $('.web-hero-pills');
    if (!host) return;
    let bar = $('#web-world-map-pills');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'web-world-map-pills';
      bar.className = 'wm-dual-strip';
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', '双界切换');
      const pillsRow = host.querySelector('.web-pills-row');
      if (pillsRow && pillsRow.nextSibling) {
        host.insertBefore(bar, pillsRow.nextSibling);
      } else {
        host.appendChild(bar);
      }
    }
    const activeId = getActiveWorldMapId();
    const maps = getWorldMapsMeta();
    const html = maps.map((m) => {
      const isAct = m.id === activeId;
      const locked = !m.unlocked;
      const shortSub = m.id === 'fishing_village' ? '炼体·炼气' : '筑基+';
      return `
        <button type="button"
          class="wm-dual-pill ${isAct ? 'is-active' : ''} ${locked ? 'is-locked' : ''}"
          data-world-map-switch="${esc(m.id)}"
          title="${esc(m.name)}（${esc(m.subtitle)}）· ${esc(m.resource_summary || m.desc)}${locked ? ' · 突破筑基解锁' : ''}">
          <span>${esc(m.name)}</span>
          <span class="wm-dual-sub">${shortSub}</span>
          ${locked ? '<span class="wm-dual-lock">锁</span>' : ''}
        </button>
      `;
    }).join('');
    if (bar._lastHtml !== html) {
      bar._lastHtml = html;
      bar.innerHTML = html;
    }
  }

  async function switchWorldMap(mapId) {
    const targetId = mapId === 'qingyun_world' ? 'qingyun_world' : 'fishing_village';
    const maps = getWorldMapsMeta();
    const target = maps.find((m) => m.id === targetId);
    if (target && !target.unlocked) {
      playSwordChime('normal');
      toast(`需突破至筑基境方可渡往【${target.name || '青云仙镇'}】`, true);
      return false;
    }
    if (targetId === getActiveWorldMapId()) {
      const hubName = target?.hub_name || getActiveHubName();
      BW()?.teleportToLandmark?.('sanctum');
      toast(`已位于【${hubName}】安全区`);
      return true;
    }
    const res = await doAction('world_map_switch', { map_id: targetId });
    if (res && res.ok === false) {
      if (res.error) toast(String(res.error), true);
      return false;
    }
    state.activeWorldMap = targetId;
    state.advMapFilter = targetId;
    const hubName = target?.hub_name || (targetId === 'qingyun_world' ? '青云仙镇' : '墨溪渔村');
    if (WORLD_MAP_REGIONS_META[0]) WORLD_MAP_REGIONS_META[0].name = hubName;
    if (state.autoRoam) setAutoRoam(false, false);
    BW()?.setWorldMap?.(targetId);
    BW()?.teleportToLandmark?.('sanctum');
    triggerWarpFlash();
    playSwordChime('dash');
    state.lastLandmarkName = hubName;
    setTextIfChanged('web-landmark-txt', hubName);
    setTextIfChanged('minimap-loc', formatMinimapLocLabel(hubName));
    renderTopWorldMapPillBar();
    renderMinimap();
    if (!$('#world-map-modal')?.hidden) renderWorldMapModal();
    if (state.drawerOpen) renderDrawer();
    toast(`御剑渡抵【${hubName}】`);
    return true;
  }

  function computeRegionDanger(regionIdOrName, realmStage = getCurrentRealmStage(), engineLm = null) {
    const key = REGION_TIERS[regionIdOrName]
      ? regionIdOrName
      : (REGION_NAME_ID_MAP[regionIdOrName] || '');
    const meta = REGION_TIERS[key] || { tier: 0, reqStage: 0, ring: 0, ringTag: '安全区', isTown: false, name: String(regionIdOrName || '青云仙镇') };
    const isTown = engineLm?.isTown !== undefined ? Boolean(engineLm.isTown) : meta.isTown;
    const tier = engineLm?.tier !== undefined ? Number(engineLm.tier) : meta.tier;
    const reqStage = engineLm?.reqStage !== undefined ? Number(engineLm.reqStage) : Number(meta.reqStage ?? Math.max(0, tier - 1));
    const name = String(engineLm?.name || meta.name || regionIdOrName || '青云仙镇');
    const ringTag = meta.ringTag || (isTown ? '安全区' : '');

    if (isTown || tier <= 0) {
      return { code: 'safe', pill: '安全区', short: '安全区', ringTag: '安全区', tier: 0, tierTag: name, name };
    }
    const cn = TIER_CN[tier] || String(tier);
    const diff = reqStage - realmStage;
    if (diff <= 0) {
      return { code: 'fair', pill: '适宜', short: `${cn}阶·适宜`, ringTag, tier, tierTag: `${cn}阶·${name}`, name };
    }
    if (diff === 1) {
      return { code: 'danger', pill: '⚠ 凶险', short: `${cn}阶·凶险`, ringTag, tier, tierTag: `${cn}阶·${name}`, name };
    }
    return { code: 'deadly', pill: '☠ 绝境', short: `${cn}阶·绝境`, ringTag, tier, tierTag: `${cn}阶·${name}`, name };
  }

  const PAGE_TITLES = {
    0: '墨鱼修仙',
    2: 'Q4 研发进度与集群监控报表 — 研发效能监控台',
  };

  /* ==========================================================================
     2. 2D 降级渡劫天雷特效（水墨升仙台 + 四镇雷石柱 + 黑云压境 + 分叉天雷）
     ========================================================================== */
  const TribulationFx2D = (() => {
    let canvas = null, ctx = null, w = 480, h = 640, dpr = 1;
    let rafId = 0, running = false, flashAlpha = 0, clock = 0, runePulse = 0;
    const bolts = [];
    const sparks = [];
    const rings = [];
    const clouds = [];

    function initClouds() {
      clouds.length = 0;
      const count = 14;
      for (let i = 0; i < count; i++) {
        const layer = i < 7 ? 0 : 1;
        clouds.push({
          x: (w / 7) * (i % 7) + (Math.random() - 0.5) * 60,
          y: layer === 0 ? (h * 0.04 + Math.random() * h * 0.11) : (h * 0.12 + Math.random() * h * 0.14),
          rx: (layer === 0 ? 110 : 88) + Math.random() * 85,
          ry: (layer === 0 ? 44 : 34) + Math.random() * 28,
          vx: (layer === 0 ? 0.24 : -0.36) * (0.7 + Math.random() * 0.6),
          alpha: layer === 0 ? 0.78 : 0.62,
        });
      }
    }

    function resize() {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      dpr = Math.min(2, root.devicePixelRatio || 1);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function getTerraceGeom() {
      const cx = w * 0.5;
      const baseY = h * 0.87;
      const s = Math.min(w * 0.42, 235);
      const topDeckY = baseY - 56;
      const pillars = [
        { x: cx - s * 0.84, y: baseY - 22, h: 74, w: 12 },
        { x: cx - s * 0.48, y: baseY - 40, h: 86, w: 13 },
        { x: cx + s * 0.48, y: baseY - 40, h: 86, w: 13 },
        { x: cx + s * 0.84, y: baseY - 22, h: 74, w: 12 },
      ];
      return { cx, baseY, s, topDeckY, pillars };
    }

    function start() {
      canvas = $('#trib-canvas');
      if (!canvas) return;
      ctx = canvas.getContext('2d');
      resize();
      bolts.length = 0;
      sparks.length = 0;
      rings.length = 0;
      flashAlpha = 0;
      clock = 0;
      runePulse = 0;
      initClouds();
      if (!running) {
        running = true;
        loop();
      }
    }

    function stop() {
      running = false;
      if (rafId) {
        root.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    function buildJaggedPath(sx, sy, ex, ey, segs, jitter) {
      const pts = [{ x: sx, y: sy }];
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        pts.push({
          x: sx + (ex - sx) * t + (Math.random() - 0.5) * jitter,
          y: sy + (ey - sy) * t + (Math.random() - 0.5) * (jitter * 0.25),
        });
      }
      pts.push({ x: ex, y: ey });
      return pts;
    }

    function strike(isGolden = false) {
      if (!ctx) return;
      flashAlpha = isGolden ? 0.72 : 0.52;
      runePulse = 1;
      const g = getTerraceGeom();
      const hitPillar = Math.random() < 0.45 ? g.pillars[Math.floor(Math.random() * g.pillars.length)] : null;
      const startX = w * (0.24 + Math.random() * 0.52);
      const startY = h * 0.04;
      const endX = hitPillar ? hitPillar.x : (g.cx + (Math.random() - 0.5) * 28);
      const endY = hitPillar ? (hitPillar.y - hitPillar.h) : (g.topDeckY - 6);
      const pts = buildJaggedPath(startX, startY, endX, endY, 12, 58);

      const branches = [];
      for (let b = 0; b < 3; b++) {
        const idx = 2 + Math.floor(Math.random() * (pts.length - 5));
        const src = pts[idx];
        const dir = (b % 2 === 0 ? -1 : 1) * (40 + Math.random() * 68);
        const drop = 55 + Math.random() * 95;
        branches.push(buildJaggedPath(src.x, src.y, src.x + dir, Math.min(g.baseY, src.y + drop), 5, 24));
      }
      if (hitPillar) {
        branches.push(buildJaggedPath(endX, endY, g.cx, g.topDeckY - 6, 6, 18));
      }

      bolts.push({
        pts,
        branches,
        life: 1,
        color: isGolden ? '#f7d882' : '#c6a2ff',
        core: '#ffffff',
      });
      rings.push({ x: g.cx, y: g.topDeckY, rx: 22, ry: 8, maxRx: g.s * 0.96, life: 1, color: isGolden ? '#f7d882' : '#c6a2ff' });
      rings.push({ x: endX, y: endY, rx: 10, ry: 4, maxRx: 78, life: 0.9, color: '#ffffff' });

      for (let i = 0; i < 26; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 2.2 + Math.random() * 4.8;
        sparks.push({
          x: endX, y: endY,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 1.5,
          r: 1.5 + Math.random() * 2.6,
          life: 1,
          c: i % 3 === 0 ? '#ffffff' : (isGolden ? '#f0c45a' : '#c6a2ff'),
        });
      }
    }

    function burstSuccess() {
      if (!ctx) return;
      flashAlpha = 0.78;
      runePulse = 1.3;
      const g = getTerraceGeom();
      rings.push({ x: g.cx, y: g.topDeckY, rx: 18, ry: 7, maxRx: g.s * 1.25, life: 1.2, color: '#f3cf74' });
      rings.push({ x: g.cx, y: g.topDeckY, rx: 10, ry: 4, maxRx: g.s * 0.95, life: 1.0, color: '#58c9aa' });
      for (let i = 0; i < 44; i++) {
        const a = (Math.PI * 2 * i) / 44;
        const sp = 2.6 + Math.random() * 5.0;
        sparks.push({
          x: g.cx, y: g.topDeckY - 24,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 1.2,
          r: 2 + Math.random() * 3.0,
          life: 1.25,
          c: i % 2 === 0 ? '#f3cf74' : '#58c9aa',
        });
      }
    }

    function drawOctagonTier(cx, cy, rx, ry, hTier, topCol, sideCol, strokeCol) {
      const k = 0.62;
      const ptsTop = [
        { x: cx - rx * k, y: cy - ry },
        { x: cx + rx * k, y: cy - ry },
        { x: cx + rx,     y: cy - ry * 0.2 },
        { x: cx + rx * k, y: cy + ry },
        { x: cx - rx * k, y: cy + ry },
        { x: cx - rx,     y: cy - ry * 0.2 },
      ];
      // Front skirt
      ctx.beginPath();
      ctx.moveTo(ptsTop[5].x, ptsTop[5].y);
      ctx.lineTo(ptsTop[4].x, ptsTop[4].y);
      ctx.lineTo(ptsTop[3].x, ptsTop[3].y);
      ctx.lineTo(ptsTop[2].x, ptsTop[2].y);
      ctx.lineTo(ptsTop[2].x, ptsTop[2].y + hTier);
      ctx.lineTo(ptsTop[3].x, ptsTop[3].y + hTier);
      ctx.lineTo(ptsTop[4].x, ptsTop[4].y + hTier);
      ctx.lineTo(ptsTop[5].x, ptsTop[5].y + hTier);
      ctx.closePath();
      ctx.fillStyle = sideCol;
      ctx.fill();
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Top stone deck
      ctx.beginPath();
      ptsTop.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = topCol;
      ctx.fill();
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    function drawAscensionTerrace() {
      const g = getTerraceGeom();
      const { cx, baseY, s, topDeckY, pillars } = g;

      ctx.save();
      // Subtle ink mist beneath terrace
      const mist = ctx.createRadialGradient(cx, baseY + 14, s * 0.15, cx, baseY + 14, s * 1.25);
      mist.addColorStop(0, 'rgba(18, 18, 22, 0.72)');
      mist.addColorStop(0.65, 'rgba(28, 26, 30, 0.32)');
      mist.addColorStop(1, 'rgba(18, 18, 22, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(cx - s * 1.35, baseY - 36, s * 2.7, 92);

      // 3-tier octagonal Sumi-e 升仙台
      drawOctagonTier(cx, baseY - 12, s * 1.00, 26, 22, '#2d2b29', '#191817', 'rgba(225, 218, 202, 0.34)');
      drawOctagonTier(cx, baseY - 34, s * 0.78, 21, 20, '#383532', '#201e1d', 'rgba(232, 225, 210, 0.42)');
      drawOctagonTier(cx, topDeckY,   s * 0.56, 16, 16, '#46423c', '#262422', 'rgba(242, 236, 220, 0.52)');

      // Central stone steps
      ctx.fillStyle = '#3c3935';
      ctx.strokeStyle = 'rgba(232, 225, 210, 0.42)';
      ctx.lineWidth = 1.1;
      for (let st = 0; st < 4; st++) {
        const sw = 28 + st * 7;
        const sy = topDeckY + 14 + st * 11;
        ctx.fillRect(cx - sw * 0.5, sy, sw, 8);
        ctx.strokeRect(cx - sw * 0.5, sy, sw, 8);
      }

      // Glowing Daoist rune seal on top deck
      const glowA = 0.24 + runePulse * 0.55 + Math.sin(clock * 0.08) * 0.06;
      ctx.save();
      ctx.translate(cx, topDeckY);
      ctx.scale(1, 0.30);
      ctx.strokeStyle = `rgba(240, 210, 132, ${Math.min(0.95, glowA)})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.40, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.28, clock * 0.015, clock * 0.015 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 4 镇雷石柱 (Thunder-Arresting Pillars)
      for (const pl of pillars) {
        const topY = pl.y - pl.h;
        ctx.fillStyle = '#252321';
        ctx.strokeStyle = 'rgba(236, 228, 210, 0.48)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(pl.x - pl.w * 0.62, pl.y);
        ctx.lineTo(pl.x - pl.w * 0.44, topY + 8);
        ctx.lineTo(pl.x + pl.w * 0.44, topY + 8);
        ctx.lineTo(pl.x + pl.w * 0.62, pl.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Carved pillar cap & rune bands
        ctx.fillStyle = '#3a3631';
        ctx.fillRect(pl.x - pl.w * 0.66, topY + 4, pl.w * 1.32, 6);
        ctx.strokeRect(pl.x - pl.w * 0.66, topY + 4, pl.w * 1.32, 6);
        ctx.fillStyle = runePulse > 0.15 ? '#f5d784' : 'rgba(202, 176, 255, 0.65)';
        ctx.beginPath();
        ctx.arc(pl.x, topY, 3.2 + runePulse * 1.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(218, 194, 255, ${0.22 + runePulse * 0.55})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(pl.x - pl.w * 0.45, topY + pl.h * 0.36);
        ctx.lineTo(pl.x + pl.w * 0.45, topY + pl.h * 0.36);
        ctx.moveTo(pl.x - pl.w * 0.50, topY + pl.h * 0.62);
        ctx.lineTo(pl.x + pl.w * 0.50, topY + pl.h * 0.62);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawBoltPath(pts, width, color, alpha) {
      if (!pts || pts.length < 2) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.restore();
    }

    function loop() {
      if (!running) return;
      rafId = root.requestAnimationFrame(loop);
      if (!ctx) return;
      clock += 1;
      runePulse *= 0.94;
      ctx.clearRect(0, 0, w, h);

      // 1. 黑云压境 · 暗墨雷穹底色
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
      skyGrad.addColorStop(0, 'rgba(8, 8, 12, 0.84)');
      skyGrad.addColorStop(0.36, 'rgba(18, 17, 24, 0.44)');
      skyGrad.addColorStop(1, 'rgba(12, 12, 15, 0.22)');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // 2. 翻涌重墨劫云（雷击时云底泛出紫金电光）
      for (const cl of clouds) {
        cl.x += cl.vx;
        if (cl.x < -cl.rx * 1.2) cl.x = w + cl.rx * 1.1;
        if (cl.x > w + cl.rx * 1.2) cl.x = -cl.rx * 1.1;
        const grd = ctx.createRadialGradient(cl.x, cl.y, cl.ry * 0.15, cl.x, cl.y, cl.rx);
        const lit = Math.min(1, flashAlpha * 0.85);
        grd.addColorStop(0, `rgba(${Math.round(14 + lit * 56)}, ${Math.round(13 + lit * 44)}, ${Math.round(18 + lit * 82)}, ${cl.alpha})`);
        grd.addColorStop(0.6, `rgba(16, 15, 20, ${cl.alpha * 0.58})`);
        grd.addColorStop(1, 'rgba(16, 15, 20, 0)');
        ctx.save();
        ctx.translate(cl.x, cl.y);
        ctx.scale(1, cl.ry / cl.rx);
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(0, 0, cl.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 3. 底部水墨三层八角「升仙台」与四尊「镇雷石柱」
      drawAscensionTerrace();

      // 4. 雷劫白闪
      if (flashAlpha > 0.01) {
        ctx.fillStyle = `rgba(246, 238, 255, ${flashAlpha * 0.40})`;
        ctx.fillRect(0, 0, w, h);
        flashAlpha *= 0.85;
      }

      // 5. 仙台冲击波纹
      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.rx += (rg.maxRx - rg.rx) * 0.14;
        rg.ry = rg.rx * 0.30;
        rg.life -= 0.04;
        if (rg.life <= 0) { rings.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.max(0, rg.life * 0.85);
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = 2.4 * rg.life;
        ctx.beginPath();
        ctx.ellipse(rg.x, rg.y, rg.rx, rg.ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 6. 多分叉紫金天雷
      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i];
        b.life -= 0.052;
        if (b.life <= 0) { bolts.splice(i, 1); continue; }
        const a = Math.min(1, b.life * 1.25);
        drawBoltPath(b.pts, 8.5 * b.life, b.color, a * 0.45);
        drawBoltPath(b.pts, 4.6 * b.life, b.color, a);
        drawBoltPath(b.pts, 2.0 * b.life, b.core, a);
        for (const br of b.branches) {
          drawBoltPath(br, 3.0 * b.life, b.color, a * 0.72);
          drawBoltPath(br, 1.2 * b.life, b.core, a * 0.8);
        }
      }

      // 7. 飞溅雷火火星
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.08;
        s.life -= 0.026;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.min(1, s.life);
        ctx.fillStyle = s.c;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * Math.min(1, s.life), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    return { start, stop, strike, burstSuccess, resize };
  })();

  /* ==========================================================================
     3. 核心状态
     ========================================================================== */
  const state = {
    session: null,
    view: null,
    world: null,
    accounts: [],
    busy: false,
    pollTimer: null,
    worldReady: false,

    // 右侧可折叠抽屉
    drawerOpen: false,
    drawerTab: 'cultivate',
    cultivateSeg: 'realm', // 'realm' | 'elements' | 'sword'
    baguaSelectedNode: '',
    baguaDetailOpen: false,
    coopRaidReportOpen: true,
    advHubView: 'hub',
    dongfuSeg: 'schedule',   // 'schedule' | 'gather' | 'craft' | 'furnace' (legacy auto-mapped)
    dongfuCraftSub: 'alchemy',
    furnaceCatFilter: 'all',
    furnaceRecipeId: '',
    furnaceCatalystId: '',
    furnaceUseUni: false,
    pcMsgTab: 'guide',
    chatChannel: 'nearby', // 'nearby' | 'world' | 'sect' | 'whisper'
    chatWhisperTarget: '青衫听雨',
    advSeg: 'hunt',        // 'hunt' | 'commission' | 'codex'
    gatherSkillFilter: 'herb', // 'herb' | 'wood' | 'mine' | 'fish'
    forgeSubFilter: 'all', // 'all' | 'smelt' | 'tool' | 'gear' | 'paste'
    bagSeg: 'equip',       // 'equip' | 'inv' | 'wh' | 'market' | 'mall'
    whFilter: 'all',       // 'all' | 'pill' | 'mat' | 'tool'
    selectedWornSlot: null,
    enhUseProtect: false,
    enhUseLucky: false,
    enhTransferFromId: '',
    meridianPickPrimary: 'metal',
    meridianPickSecondary: 'wood',
    meridianRepickOpen: false,
    selectedSpellSlotIdx: 0,
    schedulePopoverOpen: false,
    guide8Action: null,
    targetLockCasting: false,
    targetCastTimer: null,
    castInFlight: false,
    lockedTargetInfo: null,
    lockedCastStatus: '',
    localSpellCds: Object.create(null),
    localSeal: { element: null, expiresAt: 0 },
    mpCur: 50,
    mpMax: 50,
    dongfuSelectedHerb: 'lingcao',
    dongfuScoutReadyAt: 0,
    adventureSeg: 'tomb',
    adventureMode: null, // 'solo' | 'squad'
    squadTargetArea: '',
    selectedTombLayer: null,
    openAccordions: new Set(),

    // 老板键隐身监控台系统
    moyuMode: 0, // 0 = 正常大世界, 2 = 全屏老板键监控台伪装
    hudHidden: false,
    stealthFarmTimer: null,
    bossClockTimer: null,

    // PC 大世界键鼠控制（初始在青云仙镇静候，由玩家决定出城御敌）
    keys: new Set(),
    autoRoam: false,
    offlineBannerDismissed: false,
    heroHp: 0,
    heroMaxHp: 0,
    heroShield: 0,
    heroHurtTimer: null,
    lastPeerFloatAt: 0,
    lastDangerKey: '',
    lastTargetKey: '',
    lastMouseX: Math.round((root.innerWidth || 1280) * 0.5),
    lastMouseY: Math.round((root.innerHeight || 720) * 0.5),
    leftHolding: false,
    leftHoldTimer: null,
    leftWalking: false,
    cursorFollowWalk: false,
    longPressWalkTimer: null,
    cursorFollowTimer: null,
    lastCanvasClickAt: 0,
    lastCanvasClickX: 0,
    lastCanvasClickY: 0,
    combatEngageUntil: 0,
    rightHolding: false,
    lastRightDragAt: 0,
    slashClassTimer: null,
    warpFlashTimer: null,
    regionPopoverOpen: false,
    lastExploreId: '',
    lastExploreAt: 0,
    dashReadyAt: 0,
    dashCdMs: 1400,
    swordStudioDraft: null,
    swordStudioBusy: false,

    // 战斗 / 连斩 / 绝技 / 输入缓冲与三式剑韵
    localKills: 0,
    lastExp: 0,
    lastGold: 0,
    lastSpirit: 0,
    expSamples: [],
    soundOn: readPrefBool('swordidle_sound', false),
    showFloatText: readPrefBool('swordidle_float', true),
    floatLane: 0,
    floatHitIdx: 0,
    lootFeedLastGainEl: null,
    lootFeedLastGainAt: 0,
    lootFeedLastGainData: null,
    lootFeedKeyMap: Object.create(null),
    audioCtx: null,
    toastTimer: null,
    slashCooldown: 0,
    bufferedAction: null,
    bufferPumpRaf: 0,
    comboStep: 0,
    comboBeadTimer: null,
    guideQuickAction: '',
    nextRealmSummary: null,
    intentCharge: 0,
    lastUltAt: 0,
    combo: 0,
    comboTimer: null,
    pendingSweepSlain: 0,
    pendingSpecialKills: { treasure: 0, shield: 0, split: 0 },
    sweepTimer: null,
    lastSpecialSpawnNoticeAt: 0,
    spiritSpeakAt: 0,
    spiritSayTimer: null,
    spiritSkillReadyAt: 0,
    lastSpiritCastAt: 0,

    // 首领 / 试炼 / 渡劫 / 拔剑 / 铸剑
    seenBossOutcomeId: null,
    bossOutcomeBootstrapped: false,

    // 山海九州舆图交互式缩放与平移
    wmZoom: 1,
    wmPanX: 0,
    wmPanY: 0,
    wmFocusedRegion: '',
    wmRegionsCache: [],
    wmDrag: null,
    bossLocalDeadline: 0,
    bossTotalSec: 25,
    seenTrialOutcomeId: null,
    trialOutcomeBootstrapped: false,
    trialLocalDeadline: 0,
    trialTotalSec: 30,
    trialAutoFinishing: false,
    tribulating: false,
    tribPillEffTarget: 1,
    tribGuardianId: '',
    showGuardianReports: false,
    openTalentAfterTrib: false,
    drawProgress: 0,
    drawDone: false,
    introStoryScene: 0,
    introStoryDismissed: false,
    introFreshBubbleShown: false,
    forgeRaf: 0,
    forgePos: 50,
    forgeDir: 1,
    forgeRunning: false,
    forgeLastResult: null,

    // 抽屉子状态与缓存
    previewForm: null,
    lastOrbForm: '',
    codexTab: 'mobs',
    openStoryId: null,
    selectedBagItemId: null,
    lastGiftQuote: '',
    confirmReincarnate: false,
    hudCache: {},
    recPillSrc: '',
    lastLandmarkName: '',
    regionBannerHydrated: false,
    lastBannerRegion: '',
    lastBannerAt: 0,
    regionBannerTimer: null,
    pendingBannerRegion: '',
    pendingBannerSince: 0,
    lastDrawerRenderKey: '',
    guideCacheKey: '',
    guideTarget: 'adventure_solo',
    guideClaimStepId: null,
    prevUnlocks: null,
    artifactTooltipMap: Object.create(null),
    activeTooltipKey: null,
    lastMoveSentX: 0,
    lastMoveSentZ: 0,
    lastMoveSentAt: 0,

    // 地面掉落 / 隐杂物 / 稀世御敕横幅 / 首领宝箱
    hideJunkDrops: true,
    seenDropIds: new Set(),
    dropsBootstrapped: false,
    spawnedChestIds: new Set(),
    chestsBootstrapped: false,
    openingChestIds: new Set(),
    announcedRareDropIds: new Set(),
    rareDropQueue: [],
    rareDropTimer: null,
    rareDropHideTimer: null,
    rareDropActive: false,

    // 定时器
    autoSlashTimer: null,
    skillTickTimer: null,
    uiTickTimer: null,
    minimapTimer: null,
    moveSyncTimer: null,
    lastAssistAt: 0,
    lastDragonAt: 0,
    lastWheelAt: 0,
    lastPartyCoopAt: 0,
  };

  /* ==========================================================================
     4. WebGLBigWorld 安全适配器
     ========================================================================== */
  function BW() {
    return root.WebGLBigWorld || null;
  }

  function triggerSpiritBurstFx() {
    if (state.moyuMode > 0) return;
    if (isHeroInTownPeaceZone()) return;
    const bw = BW();
    if (bw && typeof bw.spawnSpiritBurst === 'function') {
      bw.spawnSpiritBurst();
    }
  }

  /* ==========================================================================
     5. 静音感知 WebAudio 音效合成
     ========================================================================== */
  function silenceAudioImmediately() {
    if (state.audioCtx && state.audioCtx.state === 'running') {
      try { state.audioCtx.suspend(); } catch {}
    }
  }

  function playSwordChime(mode = 'normal') {
    if (!state.soundOn || state.moyuMode > 0 || document.hidden) return;
    if (root.InkAudio && typeof root.InkAudio.play === 'function') {
      try { root.InkAudio.play(mode); } catch (_) {}
      return;
    }
    try {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      if (!state.audioCtx) state.audioCtx = new AC();
      if (state.audioCtx.state === 'suspended') state.audioCtx.resume();
      const ctx = state.audioCtx;
      const now = ctx.currentTime;

      if (mode === 'dash') {
        // 瞬步轻风破空声 + 淡淡清鸣
        const len = Math.max(1, Math.floor(ctx.sampleRate * 0.14));
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          const env = Math.sin((i / len) * Math.PI);
          ch[i] = (Math.random() * 2 - 1) * env * 0.65;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(620, now);
        bp.frequency.exponentialRampToValueAtTime(1950, now + 0.13);
        bp.Q.setValueAtTime(1.8, now);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.085, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(ctx.destination);
        src.start(now);

        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(840, now + 0.12);
        g.gain.setValueAtTime(0.032, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.14);
        return;
      }

      if (mode === 'coin') {
        [{ t: 0, f1: 1175, f2: 2350 }, { t: 0.068, f1: 1568, f2: 3136 }].forEach(({ t, f1, f2 }) => {
          const t0 = now + t;
          const o1 = ctx.createOscillator();
          const g1 = ctx.createGain();
          o1.type = 'sine';
          o1.frequency.setValueAtTime(f1, t0);
          o1.frequency.exponentialRampToValueAtTime(f1 * 1.03, t0 + 0.22);
          g1.gain.setValueAtTime(0.001, t0);
          g1.gain.linearRampToValueAtTime(0.055, t0 + 0.008);
          g1.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
          o1.connect(g1);
          g1.connect(ctx.destination);
          o1.start(t0);
          o1.stop(t0 + 0.25);

          const o2 = ctx.createOscillator();
          const g2 = ctx.createGain();
          o2.type = 'triangle';
          o2.frequency.setValueAtTime(f2, t0);
          g2.gain.setValueAtTime(0.001, t0);
          g2.gain.linearRampToValueAtTime(0.022, t0 + 0.006);
          g2.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
          o2.connect(g2);
          g2.connect(ctx.destination);
          o2.start(t0);
          o2.stop(t0 + 0.17);
        });
        return;
      }

      if (mode === 'shatter') {
        const len = Math.max(1, Math.floor(ctx.sampleRate * 0.15));
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.32));
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2400, now);
        bp.frequency.exponentialRampToValueAtTime(980, now + 0.14);
        bp.Q.setValueAtTime(2.4, now);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.10, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(ctx.destination);
        src.start(now);
        return;
      }

      if (mode === 'rare') {
        // 稀世珍宝降世：古琴泛音 + 编钟五声三和弦清越长鸣
        const notes = [
          { t: 0.00, f: 587.33, dur: 0.56, vol: 0.052 }, // D5
          { t: 0.065, f: 880.00, dur: 0.58, vol: 0.048 }, // A5
          { t: 0.130, f: 987.77, dur: 0.60, vol: 0.044 }, // B5
          { t: 0.195, f: 1174.66, dur: 0.72, vol: 0.056 }, // D6
          { t: 0.270, f: 1479.98, dur: 0.78, vol: 0.042 }, // F#6
        ];
        notes.forEach(({ t, f, dur, vol }) => {
          const t0 = now + t;
          const o1 = ctx.createOscillator();
          const g1 = ctx.createGain();
          o1.type = 'sine';
          o1.frequency.setValueAtTime(f, t0);
          g1.gain.setValueAtTime(0.001, t0);
          g1.gain.linearRampToValueAtTime(vol, t0 + 0.012);
          g1.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
          o1.connect(g1);
          g1.connect(ctx.destination);
          o1.start(t0);
          o1.stop(t0 + dur + 0.02);

          const o2 = ctx.createOscillator();
          const g2 = ctx.createGain();
          o2.type = 'triangle';
          o2.frequency.setValueAtTime(f * 2, t0);
          g2.gain.setValueAtTime(0.001, t0);
          g2.gain.linearRampToValueAtTime(vol * 0.36, t0 + 0.008);
          g2.gain.exponentialRampToValueAtTime(0.001, t0 + dur * 0.65);
          o2.connect(g2);
          g2.connect(ctx.destination);
          o2.start(t0);
          o2.stop(t0 + dur * 0.68);
        });
        return;
      }

      if (mode === 'chest') {
        // 首领宝箱开启：浑厚古铜开箱锣声 + 拾级鎏金编钟瀑布
        const gong = ctx.createOscillator();
        const gongGain = ctx.createGain();
        gong.type = 'triangle';
        gong.frequency.setValueAtTime(142, now);
        gong.frequency.exponentialRampToValueAtTime(112, now + 0.62);
        gongGain.gain.setValueAtTime(0.001, now);
        gongGain.gain.linearRampToValueAtTime(0.095, now + 0.014);
        gongGain.gain.exponentialRampToValueAtTime(0.001, now + 0.66);
        gong.connect(gongGain);
        gongGain.connect(ctx.destination);
        gong.start(now);
        gong.stop(now + 0.68);

        const gongBody = ctx.createOscillator();
        const bodyGain = ctx.createGain();
        gongBody.type = 'sine';
        gongBody.frequency.setValueAtTime(284, now);
        gongBody.frequency.exponentialRampToValueAtTime(246, now + 0.48);
        bodyGain.gain.setValueAtTime(0.001, now);
        bodyGain.gain.linearRampToValueAtTime(0.05, now + 0.012);
        bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
        gongBody.connect(bodyGain);
        bodyGain.connect(ctx.destination);
        gongBody.start(now);
        gongBody.stop(now + 0.54);

        const bells = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
        bells.forEach((f, idx) => {
          const t0 = now + 0.08 + idx * 0.055;
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = idx % 2 === 0 ? 'sine' : 'triangle';
          o.frequency.setValueAtTime(f, t0);
          g.gain.setValueAtTime(0.001, t0);
          g.gain.linearRampToValueAtTime(0.048, t0 + 0.01);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.48);
          o.connect(g);
          g.connect(ctx.destination);
          o.start(t0);
          o.stop(t0 + 0.50);
        });
        return;
      }

      if (mode === 'thunder') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.28);
        gain.gain.setValueAtTime(0.075, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.32);
        return;
      }

      const freqs = mode === 'victory'
        ? [523, 659, 784, 1046, 1318]
        : mode === 'ult'
          ? [523, 659, 784, 1046]
          : mode === 'crit'
            ? [680, 1020]
            : [520];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = (mode === 'ult' || mode === 'victory') ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.055);
        osc.frequency.exponentialRampToValueAtTime(f * (mode === 'normal' ? 0.55 : 1.25), now + idx * 0.055 + 0.18);
        gain.gain.setValueAtTime(mode === 'victory' ? 0.055 : mode === 'ult' ? 0.048 : 0.05, now + idx * 0.055);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.055);
        osc.stop(now + idx * 0.055 + 0.23);
      });
    } catch {}
  }

  /* ==========================================================================
     6. 通用提示、飘字与状态读写辅助
     ========================================================================== */
  function toast(msg, isErr = false) {
    if (!msg || state.moyuMode === 2) return;
    const el = $('#ink-toast');
    if (!el) return;
    el.textContent = loreText(msg);
    el.classList.toggle('is-err', !!isErr);
    el.classList.add('show');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
  }

  function readHideJunkDrops(w = state.world) {
    const v = w?.loot_pacing?.hide_junk_drops;
    if (typeof v === 'boolean') return v;
    return state.hideJunkDrops !== false;
  }

  function updateJunkDropToggleUi() {
    const hideJunk = readHideJunkDrops();
    const btn = $('#btn-toggle-junk-drops');
    if (btn) {
      btn.textContent = hideJunk ? '隐杂物' : '显杂物';
      btn.classList.toggle('is-active', hideJunk);
      btn.setAttribute('aria-pressed', hideJunk ? 'true' : 'false');
      btn.title = hideJunk
        ? '当前已隐藏地面杂物掉落，点击显示全部掉落'
        : '当前显示全部地面掉落，点击隐藏地面杂物掉落';
    }
    const bagBtns = $$('[data-bag-act="toggle_hide_junk_drops"]');
    for (const b of bagBtns) {
      b.textContent = hideJunk ? '隐杂物' : '显杂物';
      b.classList.toggle('is-active', hideJunk);
      b.setAttribute('aria-pressed', hideJunk ? 'true' : 'false');
    }
  }

  async function toggleHideJunkDrops() {
    const next = !readHideJunkDrops();
    state.hideJunkDrops = next;
    if (state.world?.loot_pacing) state.world.loot_pacing.hide_junk_drops = next;
    BW()?.setHideJunkDrops?.(next);
    updateJunkDropToggleUi();
    playSwordChime('normal');
    toast(next ? '已切换「隐杂物」：地面仅展示稀世珍品与首领宝箱' : '已切换「显杂物」：地面将展示全部掉落');
    await doAction('loot_filter_set', { hide_junk_drops: next }, true);
    updateJunkDropToggleUi();
  }

  function isDropRare(drop) {
    if (!drop || typeof drop !== 'object') return false;
    if (drop.is_rare === true || drop.is_scroll === true) return true;
    const kind = String(drop.kind || drop.type || '').toLowerCase();
    if (kind === 'formation_scroll' || kind === 'scroll' || kind === 'rare' || kind === 'boss_loot') return true;
    const tIdx = Number(drop.tier_idx ?? (typeof drop.tier === 'number' ? drop.tier : drop.rarity ?? -1));
    if (Number.isFinite(tIdx) && tIdx >= 3) return true;
    const tName = String(drop.tier_label || (typeof drop.tier === 'string' ? drop.tier : '') || drop.tier_name || drop.aff_tier_name || '');
    if (/稀有|珍品|宝品|绝世|传说|仙品|神品|阵图/.test(tName)) return true;
    return false;
  }

  function formatDropAffixSummary(drop) {
    if (!drop || typeof drop !== 'object') return '天降机缘 · 已收入行囊';
    const parts = [];
    const direct = String(drop.affix_summary || drop.summary || drop.desc || '').trim();
    if (direct) parts.push(loreText(direct));
    if (!parts.length && Array.isArray(drop.affixes) && drop.affixes.length) {
      const affStr = drop.affixes.slice(0, 3).map((a) => {
        if (typeof a === 'string') return loreText(a);
        if (a && typeof a === 'object') {
          const lbl = a.label || a.name || a.key || '';
          const val = a.value ?? a.val ?? '';
          return `${loreText(lbl)}${val !== '' ? ' ' + val : ''}`.trim();
        }
        return '';
      }).filter(Boolean).join(' · ');
      if (affStr) parts.push(affStr);
    }
    if (!parts.length) {
      const slot = drop.slot ? loreText(drop.slot) : '';
      const score = Number(drop.score || 0);
      if (slot && score > 0) parts.push(`${slot} · 评分 ${fmtNum(score)}`);
      else if (score > 0) parts.push(`评分 ${fmtNum(score)}`);
    }
    const src = String(drop.source || drop.from || '').trim();
    if (src) parts.push(`出自 ${loreText(src)}`);
    return parts.length ? parts.join(' · ') : '稀世机缘 · 已收纳入囊';
  }

  function flushRareDropBanner() {
    const el = $('#web-rare-drop-banner');
    if (!el) {
      state.rareDropQueue = [];
      state.rareDropActive = false;
      return;
    }
    if (state.rareDropActive) return;
    if (!state.rareDropQueue.length) {
      el.classList.remove('is-showing');
      el.hidden = true;
      return;
    }
    if (state.moyuMode === 2) {
      state.rareDropQueue = [];
      el.classList.remove('is-showing');
      el.hidden = true;
      return;
    }

    const drop = state.rareDropQueue.shift();
    state.rareDropActive = true;

    const nm = loreText(drop.name || drop.item_name || drop.title || '稀世珍宝');
    const tierNum = Number(drop.tier_idx ?? (typeof drop.tier === 'number' ? drop.tier : drop.rarity ?? -1));
    const tierName = String(
      drop.tier_label
      || (typeof drop.tier === 'string' ? drop.tier : '')
      || drop.tier_name
      || drop.aff_tier_name
      || ''
    ).trim();
    const kind = String(drop.kind || drop.type || '').toLowerCase();
    const isScroll = Boolean(drop.is_scroll || kind === 'formation_scroll' || kind === 'scroll' || /阵图|秘卷/.test(nm + tierName));
    const isImmortal = /仙品|神品|太虚|混沌/.test(tierName) || (Number.isFinite(tierNum) && tierNum >= 4);
    const isLegend = /传说|绝世|宝品/.test(tierName) || (Number.isFinite(tierNum) && tierNum === 3);
    const isEpic = /珍品|极品/.test(tierName);

    let seal = '珍';
    let prefix = '【奇珍降世】';
    let tierCls = 'is-tier-rare';
    let tagTxt = tierName || '稀有';
    if (isScroll) {
      seal = '阵';
      prefix = '【稀世阵图】';
      tierCls = 'is-scroll';
      tagTxt = tierName || '阵图';
    } else if (isImmortal) {
      seal = '仙';
      prefix = '【仙品降世】';
      tierCls = 'is-tier-immortal';
      tagTxt = tierName || '仙品';
    } else if (isLegend) {
      seal = '传';
      prefix = '【传世珍宝】';
      tierCls = 'is-tier-legend';
      tagTxt = tierName || '传说';
    } else if (isEpic) {
      seal = '珍';
      prefix = '【珍品现世】';
      tierCls = 'is-tier-epic';
      tagTxt = tierName || '珍品';
    }

    const sub = formatDropAffixSummary(drop);
    el.className = `rare-drop-banner ${tierCls}`;
    el.innerHTML = `
      <span class="rdb-shimmer" aria-hidden="true"></span>
      <span class="rdb-seal" aria-hidden="true">${esc(seal)}</span>
      <div class="rdb-body">
        <div class="rdb-title"><span class="rdb-prefix">${esc(prefix)}</span>${esc(nm)}</div>
        <div class="rdb-sub">${esc(sub)}</div>
      </div>
      <span class="rdb-tag">${esc(tagTxt)}</span>
    `;
    el.hidden = false;
    void el.offsetWidth;
    el.classList.add('is-showing');

    clearTimeout(state.rareDropTimer);
    clearTimeout(state.rareDropHideTimer);
    state.rareDropTimer = setTimeout(() => {
      el.classList.remove('is-showing');
      state.rareDropHideTimer = setTimeout(() => {
        el.hidden = true;
        state.rareDropActive = false;
        if (state.rareDropQueue.length) flushRareDropBanner();
      }, 240);
    }, 3800);
  }

  function showRareDropBanner(drop) {
    if (!drop || typeof drop !== 'object' || state.moyuMode === 2) return;
    const did = String(drop.drop_id || drop.id || '');
    if (did) {
      if (state.announcedRareDropIds.has(did)) return;
      state.announcedRareDropIds.add(did);
      if (state.announcedRareDropIds.size > 300) {
        state.announcedRareDropIds = new Set(Array.from(state.announcedRareDropIds).slice(-150));
      }
    }
    if (state.rareDropQueue.length >= 6) state.rareDropQueue.shift();
    state.rareDropQueue.push(drop);
    flushRareDropBanner();
  }

  function flyLootToBagBtn(drop) {
    if (state.moyuMode > 0 || state.hudHidden) return;
    const bagBtn = document.querySelector('[data-drawer="bag"]') || document.getElementById('btn-drawer-bag');
    if (!bagBtn) return;
    const dst = bagBtn.getBoundingClientRect();
    const sx = Number.isFinite(Number(drop?.screenX)) ? Number(drop.screenX) : Math.round((root.innerWidth || 1280) * 0.5);
    const sy = Number.isFinite(Number(drop?.screenY)) ? Number(drop.screenY) : Math.round((root.innerHeight || 720) * 0.48);
    const ex = dst.left + dst.width * 0.5;
    const ey = dst.top + dst.height * 0.5;
    const rare = isDropRare(drop);
    const orb = document.createElement('div');
    orb.className = `web-loot-fly-orb${rare ? ' is-rare' : ''}`;
    const col = drop?.color || (rare ? '#c84b31' : '#b8862d');
    orb.style.setProperty('--orb-col', col);
    orb.textContent = rare ? '★' : '✦';
    orb.style.left = `${sx}px`;
    orb.style.top = `${sy}px`;
    document.body.appendChild(orb);
    const dx = ex - sx;
    const dy = ey - sy;
    const mx = dx * 0.5 + (rare ? -36 : -22);
    const my = Math.min(dy * 0.45, -68);
    if (typeof orb.animate === 'function') {
      const anim = orb.animate(
        [
          { transform: 'translate(-50%, -50%) scale(1.15)', opacity: 1 },
          { transform: `translate(calc(-50% + ${mx}px), calc(-50% + ${my}px)) scale(0.95)`, opacity: 0.96, offset: 0.52 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.32)`, opacity: 0.25 },
        ],
        { duration: rare ? 620 : 480, easing: 'cubic-bezier(0.22, 0.72, 0.34, 1)', fill: 'forwards' }
      );
      anim.onfinish = () => {
        orb.remove();
        bagBtn.classList.remove('is-loot-pulse');
        void bagBtn.offsetWidth;
        bagBtn.classList.add('is-loot-pulse');
        setTimeout(() => bagBtn.classList.remove('is-loot-pulse'), 360);
      };
    } else {
      setTimeout(() => orb.remove(), 420);
    }
  }

  function handleGroundDropPickup(drop) {
    if (!drop) return;
    const rare = isDropRare(drop);
    playSwordChime(rare ? 'rare' : 'coin');
    flyLootToBagBtn(drop);
    const nm = loreText(drop.name || drop.item_name || '战利品');
    const tier = Math.max(0, Math.min(6, Number(drop.tier ?? drop.rarity_tier ?? (rare ? 3 : 1))));
    const dKey = 'drop_' + String(drop.drop_id || drop.id || nm);
    if (rare) {
      showRareDropBanner(drop);
    }
    pushLootFeed({
      kind: 'item',
      name: nm,
      tier,
      tierLabel: String(drop.tier_label || ''),
      count: Number(drop.count || drop.qty || 1),
      rare,
      verb: '获得',
      dedupeKey: dKey,
    });
  }

  async function handleBossChestOpen(chest) {
    const chestId = String(chest?.id || chest?.chest_id || '');
    if (!chestId || state.openingChestIds.has(chestId)) return;
    state.openingChestIds.add(chestId);
    playSwordChime('chest');
    triggerSpiritBurstFx();
    try {
      const res = await doAction('boss_chest_open', { chest_id: chestId }, true);
      if (!res) return;
      const opened = res.chest_opened || res.opened_chest || res.chest || res.boss_chest || chest;
      if (opened?.already_opened) {
        if (res.issue) toast(res.issue);
        return;
      }
      const lootItems = Array.isArray(opened?.drops) ? opened.drops
        : Array.isArray(opened?.items) ? opened.items
        : Array.isArray(res.drops) ? res.drops
        : (opened?.loot ? [opened.loot] : (res.loot ? [res.loot] : []));
      const parts = [];
      const goldVal = Number(opened?.bonus_gold ?? opened?.gold ?? res.gold ?? 0);
      const xianyuVal = Number(opened?.xianyu ?? res.xianyu ?? 0);
      if (goldVal > 0) parts.push(`灵金+${fmtNum(goldVal)}`);
      if (xianyuVal > 0) parts.push(`仙玉+${fmtNum(xianyuVal)}`);
      if (opened?.bonus_mat_name) parts.push(`${loreText(opened.bonus_mat_name)}×1`);
      if (opened?.bonus_pill_name) parts.push(`${loreText(opened.bonus_pill_name)}×1`);
      if (opened?.scroll_name) parts.push(loreText(opened.scroll_name));
      for (const it of lootItems) {
        const nm = loreText(it?.name || it?.item_name || '');
        if (nm && !parts.includes(nm)) parts.push(nm);
      }
      if (!parts.length && (opened?.summary || res.message || res.issue)) {
        parts.push(loreText(opened?.summary || res.message || res.issue));
      }
      const summaryTxt = parts.length ? parts.join(' · ') : '高阶秘宝已收入行囊';
      toast(`首领宝箱已启 · 获 ${summaryTxt}`);
      spiritSay(`首领宝箱大开！斩获 ${summaryTxt}`);
      pushLootFeed({
        kind: 'chest',
        exp: 0,
        gold: goldVal,
        xianyu: xianyuVal,
        summary: parts.join(' · '),
        rare: true,
      });
      const rareItem = lootItems.find((it) => isDropRare(it)) || lootItems[0];
      if (opened?.scroll_name) {
        showRareDropBanner({
          name: opened.scroll_name,
          kind: 'scroll',
          tier: 5,
          tier_label: '阵图',
          is_rare: true,
          affix_summary: summaryTxt,
          source: opened?.boss_name ? `${loreText(opened.boss_name)}首领宝箱` : '首领宝箱',
        });
      } else if (rareItem) {
        showRareDropBanner({
          ...rareItem,
          is_rare: true,
          affix_summary: rareItem.affix_summary || summaryTxt,
          source: opened?.boss_name ? `${loreText(opened.boss_name)}首领宝箱` : '首领宝箱',
        });
      } else {
        showRareDropBanner({
          name: opened?.boss_name ? `${loreText(opened.boss_name)}秘宝` : '首领宝箱秘藏',
          tier: Number(opened?.rarity_tier || 4),
          tier_label: Number(opened?.rarity_tier || 4) >= 4 ? '仙品' : '珍品',
          is_rare: true,
          affix_summary: summaryTxt,
          source: '首领宝箱',
        });
      }
    } finally {
      state.openingChestIds.delete(chestId);
    }
  }

  function syncGroundDropsAndChests(w, res) {
    if (!w) return;
    const bw = BW();
    if (typeof w.loot_pacing?.hide_junk_drops === 'boolean') {
      state.hideJunkDrops = w.loot_pacing.hide_junk_drops;
    }
    bw?.setHideJunkDrops?.(state.hideJunkDrops);

    // 1. 地面掉落去重与生成
    const drops = Array.isArray(w.recent_drops) ? w.recent_drops : [];
    if (!state.dropsBootstrapped) {
      state.dropsBootstrapped = true;
      for (const d of drops) {
        const did = String(d?.drop_id || d?.id || '');
        if (did) state.seenDropIds.add(did);
      }
    } else {
      const incoming = drops.slice();
      if (res?.ground_drop && typeof res.ground_drop === 'object') incoming.push(res.ground_drop);
      for (const d of incoming) {
        const did = String(d?.drop_id || d?.id || '');
        if (!did || state.seenDropIds.has(did)) continue;
        state.seenDropIds.add(did);
        bw?.spawnGroundDrop?.(d);
        const dropRare = isDropRare(d);
        pushLootFeed({
          kind: 'item',
          name: loreText(d.name || d.item_name || '战利品'),
          tier: Math.max(0, Math.min(6, Number(d.tier ?? d.rarity_tier ?? (dropRare ? 3 : 1)))),
          tierLabel: String(d.tier_label || ''),
          count: Number(d.count || d.qty || 1),
          rare: dropRare,
          verb: '掉落',
          dedupeKey: 'drop_' + did,
        });
        if (dropRare) {
          showRareDropBanner(d);
          playSwordChime('rare');
        }
      }
      if (state.seenDropIds.size > 400) {
        state.seenDropIds = new Set(Array.from(state.seenDropIds).slice(-200));
      }
    }

    // 2. 首领地面宝箱去重与生成
    const chestList = [];
    if (Array.isArray(w.pending_boss_chests)) chestList.push(...w.pending_boss_chests);
    if (res?.boss_chest && typeof res.boss_chest === 'object') chestList.push(res.boss_chest);
    if (res?.boss_result?.boss_chest && typeof res.boss_result.boss_chest === 'object') {
      chestList.push(res.boss_result.boss_chest);
    }
    let newlySpawned = false;
    for (const ch of chestList) {
      const cid = String(ch?.id || ch?.chest_id || '');
      if (!cid || ch?.opened || state.spawnedChestIds.has(cid)) continue;
      state.spawnedChestIds.add(cid);
      bw?.spawnBossChest?.(ch);
      if (state.chestsBootstrapped) newlySpawned = true;
    }
    if (!state.chestsBootstrapped) {
      state.chestsBootstrapped = true;
    } else if (newlySpawned) {
      if (state.drawerOpen && state.drawerTab === 'adventure') {
        closeDrawer();
      }
      playSwordChime('victory');
      toast('首领伏诛！地面已降落「首领宝箱」，点击或按 F 开启！');
    }
  }

  function isIncarnateMode() {
    return state.world?.combat_form?.mode === 'incarnate';
  }

  function activeSpiritFormId() {
    const fs = state.world?.flying_sword || {};
    if (fs.spirit_form && root.SwordSpiritArt?.FORMS?.[fs.spirit_form]) return fs.spirit_form;
    const t = Math.max(1, Math.min(5, Number(fs.tier || 1)));
    return ['embryo', 'lotus', 'crimson', 'void', 'primordial'][t - 1];
  }

  function realmByLevel(lv) {
    const n = Math.max(1, Number(lv) || 1);
    const cn = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八'];
    const realms = ['炼体', '炼气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫'];
    const layers = [9, 9, 9, 12, 15, 18, 18, 18, 18, 9];
    let rem = n;
    for (let i = 0; i < realms.length; i += 1) {
      if (rem <= layers[i] || i === realms.length - 1) {
        const sub = Math.max(0, Math.min(cn.length - 1, rem - 1));
        return realms[i] + cn[sub] + '层';
      }
      rem -= layers[i];
    }
    return '炼体一层';
  }

  function primarySkillId() {
    const w = state.world || {};
    if (Array.isArray(w.skills) && w.skills.length) {
      const s = w.skills.find((x) => x && x.id) || w.skills[0];
      if (s?.id !== undefined) return s.id;
    }
    const ms = w.mir_skills;
    if (Array.isArray(ms?.slots) && ms.slots[0]?.id) return ms.slots[0].id;
    return 'basic';
  }

  function readAbility() {
    const w = state.world || {};
    const v = state.view || {};
    const self = w.self || {};
    const ab = v.saved_ability || {};
    const lv = Number(self.level ?? v.level ?? 1);
    const dcMin = Number(ab.dc_min ?? ab.dc?.[0] ?? self.dc_min ?? self.dc?.[0] ?? Math.max(4, Math.floor(lv * 1.2)));
    const dcMax = Number(ab.dc_max ?? ab.dc?.[1] ?? self.dc_max ?? self.dc?.[1] ?? Math.max(8, Math.floor(lv * 2.1)));
    const acMin = Number(ab.ac_min ?? ab.ac?.[0] ?? self.ac_min ?? self.ac?.[0] ?? Math.max(2, Math.floor(lv * 0.7)));
    const acMax = Number(ab.ac_max ?? ab.ac?.[1] ?? self.ac_max ?? self.ac?.[1] ?? Math.max(5, Math.floor(lv * 1.3)));
    const maxHp = Number(self.max_hp || ab.max_hp || 100);
    const power = Number(self.power ?? ab.power ?? Math.round(dcMax * 12 + acMax * 6 + maxHp * 0.6));
    return { dcMin, dcMax, acMin, acMax, maxHp, power, lv };
  }

  function currentSpiritStage() {
    const fs = state.world?.flying_sword || {};
    const lv = Number(state.world?.self?.level ?? state.view?.level ?? 1);
    const tier = Math.max(1, Number(fs.tier || 0) || (lv >= 40 ? 5 : lv >= 30 ? 4 : lv >= 20 ? 3 : lv >= 10 ? 2 : 1));
    return SPIRIT_STAGES[Math.min(SPIRIT_STAGES.length - 1, tier - 1)];
  }

  const REALM_STAGE_NAMES_FALLBACK = [
    '炼体境', '炼气境', '筑基境', '金丹境', '元婴境',
    '化神境', '炼虚境', '合体境', '大乘境', '渡劫境',
  ];

  function inferBossRealmStage(boss) {
    if (!boss) return 1;
    if (boss.realm_stage !== undefined && boss.realm_stage !== null) {
      return Number(boss.realm_stage);
    }
    const layer = Math.max(1, Number(boss.layer || 1));
    return Math.min(9, layer);
  }

  function getBossRealmName(boss) {
    if (!boss) return '';
    if (boss.realm_name) return String(boss.realm_name);
    const st = inferBossRealmStage(boss);
    const base = REALM_STAGE_NAMES_FALLBACK[Math.max(0, Math.min(REALM_STAGE_NAMES_FALLBACK.length - 1, st))] || '高阶妖王';
    return `${base}·圆满`;
  }

  function getBossRealmCompare(boss, playerStage, isBanner = false) {
    const bStage = inferBossRealmStage(boss);
    const diff = Number(playerStage || 0) - bStage;
    const isCrush = Boolean(boss?.realm_crush) || diff >= 2;
    if (isCrush) {
      return {
        diff,
        cls: 'is-crush',
        label: isBanner ? '境界碾压' : '高境碾压 · 可秒杀',
      };
    }
    if (diff === 1) {
      return {
        diff,
        cls: 'is-over',
        label: isBanner ? '高境压制' : '高境压制',
      };
    }
    if (diff === 0) {
      return {
        diff,
        cls: 'is-equal',
        label: isBanner ? '同境死斗' : '同境死斗 · 30s+',
      };
    }
    return {
      diff,
      cls: 'is-under',
      label: isBanner ? '越境苦战' : '越境苦战 · 极险',
    };
  }

  function resolveAreaMobRealm(z, idx = 0) {
    if (!z) return '';
    if (z.mob_realm) return String(z.mob_realm);
    if (z.realm_name) return String(z.realm_name);
    if (typeof z.lv === 'string' && z.lv.trim()) return z.lv.trim();
    const st = Number(z.req_stage ?? Math.min(9, Math.floor(idx / 2)));
    return REALM_STAGE_NAMES_FALLBACK[Math.max(0, Math.min(REALM_STAGE_NAMES_FALLBACK.length - 1, st))] || '凡胎境';
  }

  function maybeSpawnRealmCrushFloat(res = null, force = false) {
    const activeBoss = state.world?.sword_tomb?.active_battle || null;
    const isCrush = Boolean(
      activeBoss?.realm_crush
      || res?.boss_result?.realm_crush
      || res?.ult_result?.realm_crush
    );
    if (!isCrush || state.moyuMode > 0) return false;
    const now = Date.now();
    if (!force && now - (state.lastRealmCrushFloatAt || 0) < 950) return false;
    state.lastRealmCrushFloatAt = now;
    spawnSpecialFloat('境界碾压!', 'is-realm-crush');
    return true;
  }

  function currentTarget() {
    const w = state.world || {};
    const zone = w.zone || {};
    const field = Array.isArray(zone.field) ? zone.field : [];
    const alive = field.find((m) => Number(m.hp ?? 1) > 0) || field[0];
    const targetObj = w.target || null;
    const areas = Array.isArray(zone.areas) ? zone.areas : XIANXIA_AREAS;
    const curAreaObj = areas.find((a) => String(a.id) === String(zone.area || '')) || null;
    if (alive) {
      const dispName = loreText(alive.name || alive.label || '稻草人');
      const realmName = String(
        alive.realm_name
        || targetObj?.realm_name
        || (alive.boss ? getBossRealmName(w.sword_tomb?.active_battle) : '')
        || curAreaObj?.mob_realm
        || ''
      );
      return {
        name: dispName,
        hp: Number(alive.hp ?? alive.max_hp ?? 100),
        maxHp: Number(alive.max_hp ?? alive.hp ?? 100),
        boss: !!alive.boss,
        elite: !!alive.elite || /精英/.test(dispName),
        id: alive.id,
        realmName,
        realmStage: alive.realm_stage ?? targetObj?.realm_stage ?? null,
      };
    }
    const rawArea = String(zone.area_name || zone.area || '稻草人').replace(/^\d+:/, '');
    const dispName = loreText(rawArea || '稻草人');
    const realmName = String(targetObj?.realm_name || curAreaObj?.mob_realm || '');
    return {
      name: dispName,
      hp: 100,
      maxHp: 100,
      boss: false,
      elite: /精英/.test(dispName),
      id: null,
      realmName,
      realmStage: targetObj?.realm_stage ?? null,
    };
  }

  function readEquipRecommend() {
    const w = state.world || {};
    const rawBag = readBagItems(w, state.view);
    if (w.equip_recommend && typeof w.equip_recommend === 'object') {
      return {
        count: Number(w.equip_recommend.count || 0),
        total_delta: Number(w.equip_recommend.total_delta || 0),
        best_item: w.equip_recommend.best_item || null,
        bag_count: Number(w.equip_recommend.bag_count ?? rawBag.length),
        bag_max: Number(w.equip_recommend.bag_max || 36),
      };
    }
    const wornMap = normalizeWornMap(w.equipment || state.view?.equipment || w.worn || {});
    const bestBySlot = new Map();
    for (const item of rawBag) {
      if (!item || !item.slot) continue;
      const wornCur = findWornForItemSlot(wornMap, item.slot);
      const delta = Number(item.score || 0) - Number(wornCur?.score || 0);
      if (delta > 0) {
        const prev = bestBySlot.get(item.slot);
        if (!prev || delta > prev.delta) bestBySlot.set(item.slot, { item, delta });
      }
    }
    let totalDelta = 0;
    let bestItem = null;
    let bestDelta = 0;
    for (const entry of bestBySlot.values()) {
      totalDelta += entry.delta;
      if (entry.delta > bestDelta) {
        bestDelta = entry.delta;
        bestItem = entry.item;
      }
    }
    return {
      count: bestBySlot.size,
      total_delta: totalDelta,
      best_item: bestItem,
      bag_count: rawBag.length,
      bag_max: 36,
    };
  }

  function isSquadActive(w = state.world) {
    if (!w) return false;
    return Boolean(w?.squad_idle?.squad_active === true || (w?.unlocks?.squad && w?.squad_idle?.mode === 'squad'));
  }

  function isFreshAccount(w = state.world) {
    if (!w) return false;
    const rStage = Number(w.sword_evolution?.realm_stage ?? w.ascension?.stage ?? 0);
    const totalKills = Number(w.zone?.total_kills ?? w.zone?.kills ?? w.zone?.session_kills ?? state.localKills ?? 0);
    return rStage === 0 && totalKills === 0;
  }

  function isAnyModalOpen() {
    if (state.tribulating) return true;
    const ids = [
      'auth-overlay', 'intro-dialogue-modal', 'world-map-modal', 'analytics-modal', 'sword-studio-modal', 'boss-result-modal',
      'talent-modal', 'forge-modal', 'adventure-modal', 'story-modal', 'codex-modal',
      'tomb-draw-overlay', 'tribulation-overlay',
    ];
    return ids.some((id) => {
      const el = $('#' + id);
      return el && !el.hidden;
    });
  }

  function closeTopmostModal() {
    const closeOrder = [
      'intro-dialogue-modal',
      'world-map-modal',
      'analytics-modal',
      'sword-studio-modal',
      'forge-modal',
      'adventure-modal',
      'story-modal',
      'codex-modal',
      'talent-modal',
      'boss-result-modal',
    ];
    for (const id of closeOrder) {
      const el = $('#' + id);
      if (el && !el.hidden) {
        if (id === 'intro-dialogue-modal') {
          completeIntroStory(true);
          return true;
        }
        if (id === 'forge-modal') stopForgeLoop();
        if (id === 'story-modal') state.openStoryId = null;
        el.hidden = true;
        return true;
      }
    }
    const authOv = $('#auth-overlay');
    if (authOv && !authOv.hidden && state.world && state.session?.authenticated !== false) {
      authOv.hidden = true;
      return true;
    }
    return false;
  }

  function setTextIfChanged(id, val) {
    const str = String(val ?? '');
    if (state.hudCache[id] === str) return;
    state.hudCache[id] = str;
    const el = $('#' + id);
    if (el) el.textContent = str;
  }

  function getSwordDisplayName() {
    const w = state.world || {};
    const fs = w.flying_sword || {};
    const eqWeapon = w.equipment?.['武器'] || null;
    if (fs.custom_sword?.custom_name) return String(fs.custom_sword.custom_name);
    if (fs.name) return String(fs.name);
    if (eqWeapon?.name) return String(eqWeapon.name);
    const rStage = Number(w.sword_evolution?.realm_stage ?? w.ascension?.stage ?? 0);
    return ['引仙古剑', '青锋灵剑', '寒霜灵剑', '玄脉古剑', '太虚灵剑', '青莲仙剑', '金芒神剑', '赤霄古剑', '鸿蒙道剑', '合道玄剑'][Math.max(0, Math.min(9, rStage))] || '引仙古剑';
  }

  function spiritSay(customText) {
    if (state.moyuMode > 0) return;
    const bubble = $('#spirit-bubble');
    if (!bubble) return;
    let text = customText;
    if (!text) {
      const w = state.world || {};
      if (isFreshAccount(w)) {
        text = '初临青云，拔剑问道。';
      } else {
        const ca = (root.CultivationAnalytics && typeof root.CultivationAnalytics.compute === 'function')
          ? root.CultivationAnalytics.compute(w)
          : null;
        const snap = readMinimapSnapshot();
        const inTown = Boolean(
          snap.heroInTown === true
          || (snap.heroInTown === null && (
            snap.landmark?.isTown
            || isSafeHubName(snap.nearestLandmark)
            || snap.nearestLandmark === '升仙台'
          ))
        );
        const pool = [];
        if (ca?.isAscensionReady) {
          pool.push('灵机圆满，当登升仙台。');
        }
        if (ca && ca.nextForgeEtaSec === 0) {
          pool.push('剑胚微鸣，正宜淬火。');
        }
        if (inTown) {
          pool.push('松风入镇，且整行囊。', '清茶一盏，静听剑鸣。', '镇外妖雾起，可出城试锋。');
        } else {
          pool.push('竹影摇曳，剑气随身。', '山风凛冽，步步为营。', '古剑饮霜，锋芒渐露。');
        }
        state.spiritWhisperIdx = ((state.spiritWhisperIdx || 0) + 1) % pool.length;
        text = pool[state.spiritWhisperIdx];
      }
    }
    bubble.textContent = text;
    bubble.classList.remove('is-faded', 'is-hidden', 'is-pop');
    void bubble.offsetWidth;
    bubble.classList.add('is-pop');
    clearTimeout(state.spiritSayTimer);
    state.spiritSayTimer = setTimeout(() => {
      bubble.classList.remove('is-pop');
      bubble.classList.add('is-faded');
    }, 3200);
  }

  const CHAT_CHANNEL_META = {
    nearby:  { label: '附近', tag: '近', placeholder: '附近传音，同城道友可见...', empty: '附近暂无人传音，开口招呼同城道友吧' },
    world:   { label: '全服', tag: '全', placeholder: '全服传音，山海各域皆闻...', empty: '全服暂静，发句传音寻同道组队吧' },
    sect:    { label: '宗门', tag: '宗', placeholder: '宗门传音，仅同门师兄弟可见...', empty: '宗门传音暂静，向同门问声好吧' },
    whisper: { label: '私聊', tag: '私', placeholder: '密语传音，仅双方可见...', empty: '暂无密语，选定道友或点击聊天名私聊' },
  };
  const DEFAULT_WHISPER_CANDIDATES = ['青衫听雨', '墨竹剑客', '云溪小道', '疏影横斜', '孤舟蓑笠', '问剑南山'];

  function renderTownChatBox(w, force = false) {
    const titleEl = $('#web-chat-online');
    const msgsEl = $('#web-chat-msgs');
    if (!titleEl || !msgsEl || !w) return;
    const ch = CHAT_CHANNEL_META[state.chatChannel] ? state.chatChannel : 'nearby';
    const chMeta = CHAT_CHANNEL_META[ch];
    const onlineCnt = Math.max(1, Number(w.online_count || (selectVisiblePeers(w).filter((p) => p.is_live).length + 1)));
    const nextTitle = `仙途传音 · 在线 ${onlineCnt} 人`;
    if (titleEl.textContent !== nextTitle) titleEl.textContent = nextTitle;

    // 同步 4 频道页签激活态
    const tabsEl = $('#web-chat-tabs');
    if (tabsEl) {
      tabsEl.querySelectorAll('[data-chat-channel]').forEach((btn) => {
        const active = btn.dataset.chatChannel === ch;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    }

    // 私聊对象选择器（在线实人 + 6 位常驻江湖同城道友 + 当前选中对象）
    const myName = String(w.hero?.name || w.player?.name || w.name || $('#hud-name')?.textContent || '').trim();
    const whisperRow = $('#web-chat-whisper-row');
    const whisperSel = $('#web-chat-whisper-select');
    if (whisperRow) whisperRow.hidden = ch !== 'whisper';
    if (whisperSel && ch === 'whisper') {
      const names = [];
      const seen = new Set();
      const pushName = (nm) => {
        const clean = String(nm || '').trim();
        if (!clean || clean === myName || seen.has(clean)) return;
        seen.add(clean);
        names.push(clean);
      };
      if (state.chatWhisperTarget) pushName(state.chatWhisperTarget);
      const rawPeers = Array.isArray(w.peers) ? w.peers : [];
      rawPeers.forEach((p) => { if (p && p.is_live && p.name) pushName(p.name); });
      DEFAULT_WHISPER_CANDIDATES.forEach(pushName);
      if (!state.chatWhisperTarget || !seen.has(state.chatWhisperTarget)) {
        state.chatWhisperTarget = names[0] || '青衫听雨';
      }
      const optSig = names.join('|') + '=>' + state.chatWhisperTarget;
      if (whisperSel.dataset.optSig !== optSig) {
        whisperSel.dataset.optSig = optSig;
        whisperSel.innerHTML = names.map((nm) =>
          `<option value="${esc(nm)}"${nm === state.chatWhisperTarget ? ' selected' : ''}>${esc(nm)}</option>`
        ).join('');
      }
    }

    // 同步输入框提示与宗门可用态
    const mySect = w.sect || {};
    const hasSect = Boolean(mySect.sect_id);
    const inp = $('#web-chat-input');
    if (inp) {
      let ph = chMeta.placeholder;
      if (ch === 'whisper' && state.chatWhisperTarget) ph = `私聊 ${state.chatWhisperTarget}...`;
      else if (ch === 'sect' && hasSect && mySect.sect_name) ph = `【${mySect.sect_name}】宗门传音...`;
      else if (ch === 'sect' && !hasSect) ph = '尚未拜入仙宗，请先加入宗门';
      if (inp.placeholder !== ph) inp.placeholder = ph;
    }

    const allChat = Array.isArray(w.world_chat) ? w.world_chat : [];
    const list = allChat.filter((m) => String(m?.channel || 'nearby') === ch).slice(-14);

    // 3D 主城人物头顶气泡仅同步附近/全服公开传音（绝不泄露宗门与私聊）
    const publicChat = allChat.filter((m) => {
      const mc = String(m?.channel || 'nearby');
      return mc === 'nearby' || mc === 'world';
    });
    const newestPub = publicChat.length ? publicChat[publicChat.length - 1] : null;
    const newestPubId = newestPub ? (newestPub.id || `${newestPub.ts}|${newestPub.text}`) : '';
    const prevPubId = state.hudCache.townChatLastPubId || '';
    state.hudCache.townChatLastPubId = newestPubId;
    if (prevPubId && newestPub && newestPubId !== prevPubId && newestPub.name && newestPub.text) {
      try { BW()?.showTownCrowdSpeech?.(newestPub.name, newestPub.text, newestPub.ts); } catch {}
    }

    const sig = `${ch}|${hasSect ? mySect.sect_id : ''}|${state.chatWhisperTarget || ''}|` + list.map((m) => m.id || `${m.ts}|${m.text}`).join(',');
    if (!force && state.hudCache.townChatSig === sig) return;
    state.hudCache.townChatSig = sig;

    if (ch === 'sect' && !hasSect) {
      msgsEl.innerHTML = `<div class="web-chat-empty is-sect-empty"><span>尚未拜入仙宗，暂无法使用宗门频道</span><button type="button" class="web-chat-sect-cta" data-open-sect-from-chat="1">前往宗门</button></div>`;
      return;
    }
    if (!list.length) {
      msgsEl.innerHTML = `<div class="web-chat-empty">${esc(chMeta.empty)}</div>`;
      return;
    }
    msgsEl.innerHTML = list.map((m) => {
      const mCh = String(m.channel || 'nearby');
      const sender = String(m.name || '道友');
      const target = String(m.target_name || '');
      const isMe = myName && sender === myName;
      let headHtml = '';
      if (mCh === 'whisper') {
        if (isMe && target) {
          headHtml = `<span class="web-chat-ch-badge is-whisper">私</span><span class="web-chat-whisper-dir">致 <button type="button" class="web-chat-sender" data-whisper-target="${esc(target)}" title="点击继续私聊">${esc(target)}</button></span>`;
        } else {
          headHtml = `<span class="web-chat-ch-badge is-whisper">私</span><button type="button" class="web-chat-sender" data-whisper-target="${esc(sender)}" title="点击回复私聊">${esc(sender)}</button><span class="web-chat-whisper-dir"> 密语</span>`;
        }
      } else {
        const tag = (CHAT_CHANNEL_META[mCh] || CHAT_CHANNEL_META.nearby).tag;
        const senderBtn = isMe
          ? `<b class="web-chat-self">${esc(sender)}</b>`
          : `<button type="button" class="web-chat-sender" data-whisper-target="${esc(sender)}" title="点击私聊 ${esc(sender)}">${esc(sender)}</button>`;
        headHtml = `<span class="web-chat-ch-badge is-${esc(mCh)}">${tag}</span>${senderBtn}`;
      }
      return `<div class="web-chat-line is-ch-${esc(mCh)}">${headHtml}：<span class="web-chat-txt">${esc(m.text || '')}</span></div>`;
    }).join('');
    msgsEl.scrollTop = msgsEl.scrollHeight;
  }

  function selectVisiblePeers(w) {
    const raw = Array.isArray(w?.peers) ? w.peers : [];
    if (!raw.length) return [];
    if (isSquadActive(w)) return raw;
    return raw.filter((p) => p && p.is_live);
  }

  const LOOT_TIER_SEALS = ['凡', '良', '优', '珍', '宝', '仙', '天'];

  function _renderGainChipsHtml(d) {
    const chips = [];
    if (d.exp > 0) chips.push(`<span class="wlf-chip is-exp">修为 <b>+${fmtNum(d.exp)}</b></span>`);
    if (d.gold > 0) chips.push(`<span class="wlf-chip is-gold">灵金 <b>+${fmtNum(d.gold)}</b></span>`);
    if (d.xianyu > 0) chips.push(`<span class="wlf-chip is-jade">仙玉 <b>+${fmtNum(d.xianyu)}</b></span>`);
    return chips.join('');
  }

  function _scheduleLootRowDismiss(row, ttlMs, dedupeKey) {
    if (row._fadeTimer) clearTimeout(row._fadeTimer);
    if (row._rmTimer) clearTimeout(row._rmTimer);
    row._fadeTimer = setTimeout(() => {
      row.classList.add('is-leaving');
    }, Math.max(800, ttlMs - 340));
    row._rmTimer = setTimeout(() => {
      if (state.lootFeedLastGainEl === row) {
        state.lootFeedLastGainEl = null;
        state.lootFeedLastGainData = null;
      }
      if (dedupeKey && state.lootFeedKeyMap[dedupeKey] === row) {
        delete state.lootFeedKeyMap[dedupeKey];
      }
      row.remove();
    }, ttlMs);
  }

  function pushLootFeed(entry) {
    if (!entry || state.moyuMode > 0 || state.hudHidden) return;
    const host = $('#web-loot-feed');
    if (!host) return;
    const now = Date.now();
    const kind = String(entry.kind || 'gain');

    // 1. 斩妖/挂机数值收获（修为+XX / 灵金+XX）：750ms 内自动平滑叠加，手感扎实不刷屏
    if (kind === 'gain') {
      const exp = Math.max(0, Math.round(Number(entry.exp || 0)));
      const gold = Math.max(0, Math.round(Number(entry.gold || 0)));
      const xianyu = Math.max(0, Math.round(Number(entry.xianyu || 0)));
      if (exp <= 0 && gold <= 0 && xianyu <= 0) return;

      const lastEl = state.lootFeedLastGainEl;
      if (lastEl && lastEl.isConnected && !lastEl.classList.contains('is-leaving') && (now - state.lootFeedLastGainAt) <= 750 && state.lootFeedLastGainData) {
        const d = state.lootFeedLastGainData;
        d.exp += exp;
        d.gold += gold;
        d.xianyu += xianyu;
        const chipsEl = lastEl.querySelector('.wlf-chips');
        if (chipsEl) chipsEl.innerHTML = _renderGainChipsHtml(d);
        lastEl.classList.remove('is-bump');
        void lastEl.offsetWidth;
        lastEl.classList.add('is-bump');
        state.lootFeedLastGainAt = now;
        _scheduleLootRowDismiss(lastEl, 4800, null);
        return;
      }

      const data = { exp, gold, xianyu };
      const tag = String(entry.tag || '斩').slice(0, 2);
      const row = document.createElement('div');
      row.className = 'wlf-row is-gain';
      row.innerHTML = `<span class="wlf-seal is-gain">${esc(tag)}</span><div class="wlf-chips">${_renderGainChipsHtml(data)}</div>`;
      host.prepend(row);
      state.lootFeedLastGainEl = row;
      state.lootFeedLastGainAt = now;
      state.lootFeedLastGainData = data;
      _scheduleLootRowDismiss(row, 4800, null);
    } else if (kind === 'item') {
      const name = String(entry.name || '').trim();
      if (!name) return;
      const tier = Math.max(0, Math.min(6, Number(entry.tier ?? 1)));
      const rare = Boolean(entry.rare || tier >= 3);
      const sealTxt = (String(entry.tierLabel || '').trim() || LOOT_TIER_SEALS[tier] || '物').slice(0, 2);
      const verb = String(entry.verb || '获得');
      const count = Math.max(1, Math.round(Number(entry.count || 1)));
      const dKey = String(entry.dedupeKey || '');

      // 若刚播报过同一件地面掉落，拾取入囊时原地升级为「已入囊 ✓」
      if (dKey && state.lootFeedKeyMap[dKey] && state.lootFeedKeyMap[dKey].isConnected) {
        const prev = state.lootFeedKeyMap[dKey];
        const verbEl = prev.querySelector('.wlf-verb');
        if (verbEl) verbEl.textContent = verb === '获得' ? '入囊 ✓' : verb;
        prev.classList.remove('is-leaving', 'is-bump');
        prev.classList.add('is-picked');
        void prev.offsetWidth;
        prev.classList.add('is-bump');
        _scheduleLootRowDismiss(prev, rare ? 6800 : 5200, dKey);
        return;
      }

      const row = document.createElement('div');
      row.className = `wlf-row is-item is-tier-${tier}${rare ? ' is-rare' : ''}`;
      row.innerHTML = `
        <span class="wlf-seal is-tier-${tier}">${esc(sealTxt)}</span>
        <div class="wlf-item-body">
          <span class="wlf-verb">${esc(verb)}</span>
          <b class="wlf-item-name is-tier-${tier}">${esc(name)}</b>
          ${count > 1 ? `<span class="wlf-qty">×${count}</span>` : ''}
        </div>
      `;
      host.prepend(row);
      if (dKey) state.lootFeedKeyMap[dKey] = row;
      _scheduleLootRowDismiss(row, rare ? 7200 : 5400, dKey || null);
    } else if (kind === 'chest' || kind === 'wave') {
      const summary = String(entry.summary || '').trim();
      if (!summary) return;
      const row = document.createElement('div');
      row.className = `wlf-row is-chest${entry.rare ? ' is-rare' : ''}`;
      row.innerHTML = `
        <span class="wlf-seal is-chest">${kind === 'chest' ? '箱' : '潮'}</span>
        <div class="wlf-item-body">
          <span class="wlf-verb">${kind === 'chest' ? '开启首领宝箱' : '清扫妖潮'}</span>
          <b class="wlf-chest-sum">${esc(summary)}</b>
        </div>
      `;
      host.prepend(row);
      _scheduleLootRowDismiss(row, 6400, null);
    }

    // 控制最多显示 5 条，保持左上视域利落不遮挡战斗
    const rows = $$('.wlf-row', host);
    while (rows.length > 5) {
      const old = rows.pop();
      if (state.lootFeedLastGainEl === old) {
        state.lootFeedLastGainEl = null;
        state.lootFeedLastGainData = null;
      }
      old.remove();
    }
  }

  function _parseFloatPayload(text, cls, meta) {
    const raw = String(text || '').trim();
    const cStr = String(cls || '');
    const m = meta && typeof meta === 'object' ? meta : null;
    const isCrit = Boolean(m?.crit || cStr.includes('crit') || raw.includes('暴击') || raw.includes('烈斩'));
    const isFinisher = Boolean(m?.isFinisher || m?.isKill || cStr.includes('finisher') || raw.includes('斩杀') || raw.includes('断浪') || raw.includes('横扫'));
    const isHeroDmg = Boolean(m?.isHeroDmg || cStr.includes('hero-dmg'));
    const isHeal = Boolean(m?.isHeal || cStr.includes('heal') || raw.includes('气血+') || raw.startsWith('✚'));
    const isShield = Boolean(m?.isShield || cStr.includes('shield') || raw.includes('护盾'));
    const element = String(m?.element || '').toLowerCase();

    if (m && typeof m.dmg === 'number' && m.dmg > 0) {
      return {
        num: fmtNum(Math.round(m.dmg)),
        seal: m.seal || (isFinisher ? (m.isKill ? '斩' : '绝') : (isCrit ? '暴' : '')),
        sub: String(m.tag || m.skillName || '').slice(0, 8),
        isCrit,
        isFinisher,
        isHeroDmg,
        isHeal,
        isShield,
        element,
        isPureText: false,
      };
    }

    if (isHeroDmg) {
      const numMatch = raw.match(/-?[\d,万亿.]+/);
      return {
        num: numMatch ? (numMatch[0].startsWith('-') ? numMatch[0] : '-' + numMatch[0]) : raw,
        seal: '',
        sub: '',
        isCrit: false,
        isFinisher: false,
        isHeroDmg: true,
        isHeal: false,
        isShield: false,
        element: '',
        isPureText: false,
      };
    }

    if (isHeal || isShield) {
      return {
        num: raw.replace(/[✚🛡]\s*/g, ''),
        seal: isShield ? '盾' : '愈',
        sub: '',
        isCrit: false,
        isFinisher: false,
        isHeroDmg: false,
        isHeal,
        isShield,
        element: '',
        isPureText: true,
      };
    }

    // 智能拆解旧格式文案，例如 "断浪 · -1,280!" / "烈斩暴击 -980 离火焚天" / "剑意暴击 380!" / "-240"
    const numMatch = raw.match(/-?\d[\d,.]*[万亿]?/);
    if (numMatch && !raw.includes('波妖潮') && !raw.includes('定身') && !raw.includes('秘境')) {
      const numStr = numMatch[0].replace(/^-/, '');
      let rest = raw.replace(numMatch[0], '').replace(/[·!！\-]/g, ' ').replace(/(剑意暴击|烈斩暴击|暴击)/g, '').trim();
      rest = rest.replace(/\s+/g, ' ').slice(0, 8);
      let seal = isCrit ? '暴' : '';
      if (raw.includes('断浪')) { seal = '断'; rest = rest.replace('断浪', '').trim(); }
      else if (raw.includes('横扫')) { seal = '扫'; }
      return {
        num: numStr,
        seal,
        sub: rest,
        isCrit,
        isFinisher,
        isHeroDmg: false,
        isHeal: false,
        isShield: false,
        element,
        isPureText: false,
      };
    }

    return {
      num: raw.replace(/[⚔⚡]/g, '').trim(),
      seal: raw.includes('斩杀') ? '斩' : (raw.includes('⚡') ? '合' : ''),
      sub: '',
      isCrit,
      isFinisher,
      isHeroDmg: false,
      isHeal: false,
      isShield: false,
      element,
      isPureText: true,
    };
  }

  function spawnFloat(text, cls = '', offsetX = 0, screenX = null, screenY = null, meta = null) {
    if (!state.showFloatText || state.moyuMode > 0 || state.hudHidden) return;
    const layer = $('#float-layer');
    if (!layer) return;
    const nums = $$('.float-num', layer);
    while (nums.length >= 10) nums.shift().remove();

    const parsed = _parseFloatPayload(text, cls, meta);
    if (!parsed.num) return;

    const div = document.createElement('div');
    const cStr = String(cls || '');
    const classes = ['float-num', 'is-v3-float'];
    if (cStr) classes.push(cStr);
    if (parsed.isCrit) classes.push('is-crit');
    if (parsed.isFinisher) classes.push('is-finisher');
    if (parsed.isHeroDmg) classes.push('is-hero-dmg');
    if (parsed.isHeal) classes.push('is-heal');
    if (parsed.isShield) classes.push('is-peer-shield');
    if (parsed.isPureText) classes.push('is-text-tag');
    if (parsed.element && ['metal', 'wood', 'water', 'fire', 'earth'].includes(parsed.element)) {
      classes.push(`is-el-${parsed.element}`);
    }
    div.className = classes.join(' ');

    const sealHtml = parsed.seal
      ? `<span class="flt-seal${parsed.isFinisher ? ' is-fin' : (parsed.isCrit ? ' is-crit' : (parsed.isHeal ? ' is-heal' : (parsed.isShield ? ' is-shield' : '')))}">${esc(parsed.seal)}</span>`
      : '';
    const subHtml = parsed.sub ? `<span class="flt-sub">${esc(parsed.sub)}</span>` : '';
    div.innerHTML = `<span class="flt-main">${sealHtml}<span class="flt-val">${esc(parsed.num)}</span></span>${subHtml}`;

    // 5 槽扇形散射，避免高频连击重叠糊成一团
    const slot = state.floatHitIdx % 5;
    state.floatHitIdx = (state.floatHitIdx + 1) % 5;
    const fanAngles = [-26, 22, -12, 30, 4];
    const fanY = [-6, -14, 2, -10, -18];
    const dx = parsed.isHeroDmg
      ? (-18 - Math.round(Math.random() * 18))
      : (fanAngles[slot] + Math.round((Math.random() - 0.5) * 14));
    const peak = parsed.isCrit || parsed.isFinisher
      ? (-56 - Math.round(Math.random() * 14))
      : (-40 - Math.round(Math.random() * 12));
    div.style.setProperty('--flt-dx', `${dx}px`);
    div.style.setProperty('--flt-peak', `${peak}px`);

    if (typeof screenX === 'number' && typeof screenY === 'number') {
      const jitterX = Math.round(fanAngles[slot] * 0.55 + (Math.random() - 0.5) * 14);
      const jitterY = fanY[slot] + Math.round((Math.random() - 0.5) * 8);
      div.style.left = Math.max(96, Math.min((root.innerWidth || 1280) - 96, screenX + jitterX)) + 'px';
      div.style.top = Math.max(96, Math.min((root.innerHeight || 720) - 128, screenY - 30 + jitterY)) + 'px';
    } else {
      const lane = state.floatLane % 3;
      state.floatLane = (state.floatLane + 1) % 3;
      div.style.top = (36 + lane * 4.2) + '%';
      const clampedOffset = Math.max(-52, Math.min(52, Number(offsetX || 0)));
      const jitter = Math.round(fanAngles[slot] * 0.7) + clampedOffset;
      div.style.left = `calc(50% + ${jitter}px)`;
    }
    layer.appendChild(div);
    setTimeout(() => div.remove(), (parsed.isCrit || parsed.isFinisher) ? 1050 : 880);
  }

  function spawnSpecialFloat(text, cls = 'is-special-gold') {
    if (!text || state.moyuMode > 0) return;
    const layer = $('#float-layer');
    if (!layer) return;
    $$('.float-special', layer).forEach((el) => el.remove());
    const div = document.createElement('div');
    div.className = 'float-special ' + cls;
    div.textContent = text;
    layer.appendChild(div);
    setTimeout(() => div.remove(), 1550);
  }

  function handleSpecialSpawnNotice(kind, label) {
    if (document.hidden || state.moyuMode > 0) return;
    const now = Date.now();
    if (now - state.lastSpecialSpawnNoticeAt < 1800) return;
    state.lastSpecialSpawnNoticeAt = now;
    const k = String(kind || '');
    if (k === 'treasure') {
      spawnSpecialFloat('🪙 聚宝灵蟾现身！速去截杀！', 'is-special-gold');
      playSwordChime('coin');
    } else if (k === 'shield') {
      spawnSpecialFloat('🛡️ 玄甲魔将降临！连斩破盾！', 'is-special-shield');
    } else if (k === 'split') {
      spawnSpecialFloat('🌀 裂魂墨影来袭！', 'is-special-split');
    } else if (label) {
      spawnSpecialFloat(`${label}现身！`, 'is-special-gold');
    }
  }

  function addCombo(delta) {
    if (!delta || delta <= 0) return;
    state.combo += delta;
    const badge = $('#combo-badge');
    const numEl = $('#combo-num');
    const lblEl = $('#combo-lbl');
    if (badge && numEl && lblEl) {
      badge.hidden = state.combo < 2 || state.moyuMode > 0;
      numEl.textContent = String(state.combo);
      lblEl.textContent = state.combo >= 50 ? '割草无双!' : state.combo >= 20 ? '剑气纵横' : '连斩';
      badge.classList.remove('is-pop');
      void badge.offsetWidth;
      badge.classList.add('is-pop');
    }
    clearTimeout(state.comboTimer);
    state.comboTimer = setTimeout(() => {
      state.combo = 0;
      const b = $('#combo-badge');
      if (b) b.hidden = true;
    }, 4500);
  }

  function queueWaveSweep(slain, specialSlain) {
    const addSlain = Math.max(0, Number(slain || 0));
    const addTreasure = Math.max(0, Number(specialSlain?.treasure || 0));
    const addShield = Math.max(0, Number(specialSlain?.shield || 0));
    const addSplit = Math.max(0, Number(specialSlain?.split || 0));
    if (addSlain <= 0 && addTreasure <= 0 && addShield <= 0 && addSplit <= 0) return;
    state.pendingSweepSlain = Math.min(10, state.pendingSweepSlain + addSlain);
    state.pendingSpecialKills.treasure += addTreasure;
    state.pendingSpecialKills.shield += addShield;
    state.pendingSpecialKills.split += addSplit;
    if (state.sweepTimer) return;
    state.sweepTimer = setTimeout(async () => {
      state.sweepTimer = null;
      const count = state.pendingSweepSlain;
      const specialKills = {
        treasure: state.pendingSpecialKills.treasure,
        shield: state.pendingSpecialKills.shield,
        split: state.pendingSpecialKills.split,
      };
      state.pendingSweepSlain = 0;
      state.pendingSpecialKills = { treasure: 0, shield: 0, split: 0 };
      const hasSpecial = specialKills.treasure > 0 || specialKills.shield > 0 || specialKills.split > 0;
      if ((count <= 0 && !hasSpecial) || !state.world?.epoch) return;
      const res = await doAction('wave_sweep', {
        slain: count,
        combo: state.combo,
        special_kills: specialKills,
      }, true);
      if (res?.sweep_result?.wave_cleared) {
        const wNo = Math.max(1, (res.sweep_result.wave_no || 2) - 1);
        pushLootFeed({ kind: 'wave', summary: `第 ${wNo} 波妖潮清扫 · 额外赏赐入账`, rare: true });
        playSwordChime('crit');
      }
      if (res?.sweep_result?.special_bonus_text) {
        spawnSpecialFloat(res.sweep_result.special_bonus_text, 'is-special-gold');
      }
    }, 320);
  }

  function isAccOpen(id) {
    return state.openAccordions.has(id);
  }

  function renderAccordion(id, titleHtml, metaHtml, bodyHtml, extraCls = '') {
    const open = isAccOpen(id);
    return `
      <div class="ink-accordion ${extraCls}" data-accordion="${esc(id)}">
        <button type="button" class="ink-acc-head" data-acc-toggle="${esc(id)}" aria-expanded="${open ? 'true' : 'false'}">
          <span class="acc-title">${titleHtml}</span>
          <span class="acc-meta">${metaHtml}<span class="acc-chev" aria-hidden="true">▾</span></span>
        </button>
        <div class="ink-acc-body" data-acc-body="${esc(id)}" ${open ? '' : 'hidden'}>
          ${bodyHtml}
        </div>
      </div>
    `;
  }

  /* ==========================================================================
     7. 后端 API 客户端与 Session 同步
     ========================================================================== */
  async function api(path, body) {
    const opts = { cache: 'no-store', credentials: 'same-origin' };
    if (body !== undefined) {
      opts.method = 'POST';
      opts.headers = { 'Content-Type': 'application/json', 'X-MirIdle-Request': '1' };
      opts.body = JSON.stringify(body);
    }
    const res = await fetch('/api/independent/' + path, opts);
    const data = await res.json().catch(() => ({ ok: false, error: '服务响应异常' }));
    if (!res.ok || !data.ok) {
      throw new Error(data.error || '操作暂未成功，请稍后再试');
    }
    return data;
  }

  async function doAction(action, args = {}, silent = false) {
    if (!state.world?.epoch) return null;
    if (state.busy && !silent) return null;
    state.busy = true;
    try {
      const payload = { ...args, action, epoch: state.world.epoch, operation_id: makeUuid() };
      const res = await api('world/action', payload);
      applySession(res);
      if (res?.boss_result?.realm_crush || res?.ult_result?.realm_crush) {
        maybeSpawnRealmCrushFloat(res, action === 'sword_ult');
      }
      if (!silent && res.issue) toast(res.issue);
      return res;
    } catch (err) {
      if (!silent) toast(err.message || '操作失败', true);
      return null;
    } finally {
      state.busy = false;
    }
  }

  function resetLocalRunState() {
    state.drawDone = false;
    state.drawProgress = 0;
    state.g1IntroAutoPrompted = false;
    state.introStoryScene = 0;
    state.introStoryDismissed = false;
    state.introFreshBubbleShown = false;
    state.g1IntroAutoPrompted = false;
    state.lastExp = 0;
    state.lastGold = 0;
    state.lastSpirit = 0;
    state.lootFeedLastGainEl = null;
    state.lootFeedLastGainData = null;
    state.lootFeedKeyMap = Object.create(null);
    const lfHost = $('#web-loot-feed');
    if (lfHost) lfHost.innerHTML = '';
    state.expSamples = [];
    state.localKills = 0;
    state.lastOrbForm = '';
    state.combo = 0;
    state.pendingSweepSlain = 0;
    state.pendingSpecialKills = { treasure: 0, shield: 0, split: 0 };
    state.lastSpecialSpawnNoticeAt = 0;
    state.intentCharge = 0;
    state.spiritSkillReadyAt = 0;
    state.dongfuScoutReadyAt = 0;
    state.lastGiftQuote = '';
    state.hudCache = {};
    state.lastDrawerRenderKey = '';
    state.guideCacheKey = '';
    state.guideClaimStepId = null;
    state.prevUnlocks = null;
    state.adventureMode = null;
    state.squadTargetArea = '';
    state.bossOutcomeBootstrapped = false;
    state.trialOutcomeBootstrapped = false;
    state.seenDropIds = new Set();
    state.dropsBootstrapped = false;
    state.spawnedChestIds = new Set();
    state.chestsBootstrapped = false;
    state.openingChestIds = new Set();
    state.announcedRareDropIds = new Set();
    state.rareDropQueue = [];
    state.rareDropActive = false;
    clearTimeout(state.rareDropTimer);
    clearTimeout(state.rareDropHideTimer);
    const rdb = $('#web-rare-drop-banner');
    if (rdb) {
      rdb.classList.remove('is-showing');
      rdb.hidden = true;
    }
    state.offlineBannerDismissed = false;
    stopContinuousTargetCast(true);
    state.localSpellCds = Object.create(null);
    state.localSeal = { element: null, expiresAt: 0 };
    state.heroHp = 0;
    state.heroMaxHp = 0;
    state.heroShield = 0;
    state.lastDangerKey = '';
    state.lastTargetKey = '';
    const ob = $('#web-offline-banner');
    if (ob) ob.hidden = true;
    const tb = $('#web-target-bar');
    if (tb) tb.hidden = true;
    const rp = $('#web-rally-pill');
    if (rp) rp.hidden = true;
    const nrc = $('#web-next-realm-card');
    if (nrc) nrc.hidden = true;
    const im = $('#intro-dialogue-modal');
    if (im) im.hidden = true;
    const am = $('#analytics-modal');
    if (am) am.hidden = true;
    const fl = $('#float-layer');
    if (fl) fl.innerHTML = '';
    const cb = $('#combo-badge');
    if (cb) cb.hidden = true;
  }

  const UNLOCK_FALLBACK_HINTS = {
    cultivate: '踏入炼体境开启【修行】',
    dongfu: '踏入炼体境开启【洞府】',
    dongfu_farm: '踏入炼体境开启【洞府采集】',
    dongfu_alchemy: '踏入炼体境开启【洞府炼丹】',
    dongfu_craft: '踏入炼体境开启【洞府锻造】',
    dongfu_library: '突破至炼气境开启【洞府制符】',
    sword_tomb: '突破至炼气境开启【剑冢妖王】',
    spirit_realms: '突破至筑基境开启【山海灵境】',
    sword_school: '突破至炼气境开启【剑道六流】',
    squad: '突破至炼气境开启【组队挂机】',
    spirit_bond: '突破至筑基境开启【剑灵伴身】',
    advanced: '突破至炼气境开启【剑冢妖王 · 无尽试炼】',
  };
  const UNLOCK_FALLBACK_TAGS = {
    cultivate: '炼体启',
    dongfu: '炼体启',
    dongfu_farm: '炼体启',
    dongfu_alchemy: '炼体启',
    dongfu_craft: '炼体启',
    dongfu_library: '炼气启',
    sword_tomb: '炼气启',
    spirit_realms: '筑基启',
    sword_school: '炼气启',
    squad: '炼气启',
    spirit_bond: '筑基启',
    advanced: '炼气启',
  };
  const UNLOCK_CELEBRATE_TEXT = {
    cultivate: '✨ 新玩法解锁：【修行】已开启，可淬炼本命飞剑与引雷破境！',
    dongfu: '✨ 新玩法解锁：【洞府】已开启，可开垦灵田与分化剑灵分魂！',
    dongfu_alchemy: '✨ 新玩法解锁：【洞府炼丹】已开启，可炼制止血散与增幅战丹！',
    dongfu_craft: '✨ 新玩法解锁：【洞府制作】已开启，可打造淬剑玄铁与护身灵符！',
    dongfu_library: '✨ 新玩法解锁：【藏经阁】已开启，挂机研经永久提升属性！',
    sword_tomb: '✨ 新玩法解锁：【剑冢妖王】已开启，挑战妖王破除封印！',
    spirit_realms: '✨ 新玩法解锁：【山海灵境】已开启，秘境寻得阵图与珍稀药种！',
    sword_school: '✨ 新玩法解锁：【剑道六流】已开启，择派传承专属三式剑技！',
    squad: '✨ 新玩法解锁：【组队挂机】已开启，五人剑队集结享 +20% 组队修为！',
    spirit_bond: '✨ 新玩法解锁：【剑灵伴身】已开启，人剑合一羁绊共鸣！',
    advanced: '✨ 新玩法解锁：【剑冢妖王 · 无尽试炼】已开启，可挑战高阶秘境！',
  };

  function readUnlocks() {
    const raw = state.world?.unlocks;
    if (!raw || typeof raw !== 'object') {
      return {
        adventure_solo: true,
        bag: true,
        settings: true,
        cultivate: true,
        dongfu: true,
        dongfu_farm: true,
        dongfu_alchemy: true,
        dongfu_craft: true,
        dongfu_library: true,
        sword_tomb: true,
        spirit_realms: true,
        sword_school: true,
        squad: true,
        spirit_bond: true,
        advanced: true,
        hints: {},
        short_tags: {},
        all_unlocked: true,
      };
    }
    const hints = (raw.hints && typeof raw.hints === 'object') ? raw.hints : {};
    const shortTags = (raw.short_tags && typeof raw.short_tags === 'object') ? raw.short_tags : {};
    const allUnl = raw.all_unlocked === true;
    const cultivate = allUnl || raw.cultivate !== false;
    const dongfu = allUnl || raw.dongfu !== false;
    const dongfu_farm = allUnl || (raw.dongfu_farm !== undefined ? Boolean(raw.dongfu_farm) : dongfu);
    const dongfu_alchemy = allUnl || (raw.dongfu_alchemy !== undefined ? Boolean(raw.dongfu_alchemy) : dongfu);
    const dongfu_craft = allUnl || (raw.dongfu_craft !== undefined ? Boolean(raw.dongfu_craft) : dongfu);
    const dongfu_library = allUnl || (raw.dongfu_library !== undefined ? Boolean(raw.dongfu_library) : dongfu);
    const squad = allUnl || raw.squad !== false;
    const advanced = allUnl || raw.advanced !== false;
    const sword_tomb = allUnl || (raw.sword_tomb !== undefined ? Boolean(raw.sword_tomb) : advanced);
    const spirit_realms = allUnl || (raw.spirit_realms !== undefined ? Boolean(raw.spirit_realms) : true);
    const sword_school = allUnl || (raw.sword_school !== undefined ? Boolean(raw.sword_school) : true);
    const spirit_bond = allUnl || (raw.spirit_bond !== undefined ? Boolean(raw.spirit_bond) : true);
    return {
      adventure_solo: raw.adventure_solo !== false,
      bag: raw.bag !== false,
      settings: raw.settings !== false,
      cultivate,
      dongfu,
      dongfu_farm,
      dongfu_alchemy,
      dongfu_craft,
      dongfu_library,
      sword_tomb,
      spirit_realms,
      sword_school,
      squad,
      spirit_bond,
      advanced,
      hints,
      short_tags: shortTags,
      all_unlocked: raw.all_unlocked !== undefined
        ? Boolean(raw.all_unlocked)
        : (cultivate && dongfu && dongfu_alchemy && dongfu_craft && dongfu_library && sword_tomb && spirit_realms && sword_school && squad && spirit_bond && advanced),
    };
  }

  function isFeatureUnlocked(featKey) {
    const u = readUnlocks();
    if (u.all_unlocked) return true;
    return u[featKey] !== false;
  }

  function getUnlockHint(featKey) {
    const u = readUnlocks();
    return String(u.hints?.[featKey] || UNLOCK_FALLBACK_HINTS[featKey] || '完成当前问道目标后解锁');
  }

  function getUnlockShortTag(featKey) {
    const u = readUnlocks();
    return String(u.short_tags?.[featKey] || UNLOCK_FALLBACK_TAGS[featKey] || '未解');
  }

  function detectNewUnlocks() {
    if (!state.world) return;
    const u = readUnlocks();
    const keys = [
      'cultivate', 'dongfu', 'dongfu_alchemy', 'dongfu_craft', 'dongfu_library',
      'sword_tomb', 'spirit_realms', 'sword_school', 'squad', 'spirit_bond', 'advanced',
    ];
    const cur = {};
    for (const k of keys) cur[k] = Boolean(u[k]);
    if (!state.prevUnlocks) {
      state.prevUnlocks = cur;
      return;
    }
    const newly = [];
    for (const key of keys) {
      if (state.prevUnlocks[key] === false && cur[key] === true) {
        newly.push(key);
      }
    }
    state.prevUnlocks = cur;
    if (newly.length) {
      playSwordChime('victory');
      triggerSpiritBurstFx();
      const first = newly[0];
      const msg = UNLOCK_CELEBRATE_TEXT[first] || '✨ 新玩法已开启！';
      toast(msg);
      spiritSay(msg.replace(/^✨\s*/, ''));
    }
  }

  function syncFeatureUnlockNav() {
    const u = readUnlocks();
    const defaultTitles = { cultivate: '修行 (1)', dongfu: '洞府 (2)' };
    for (const feat of ['cultivate', 'dongfu']) {
      const btn = $(`.web-drawer-tab[data-drawer="${feat}"]`);
      if (!btn) continue;
      const locked = !u.all_unlocked && !u[feat];
      btn.classList.toggle('is-feat-locked', locked);
      btn.setAttribute('aria-disabled', locked ? 'true' : 'false');
      const dqBtn = $(`.web-dq-tab[data-drawer="${feat}"]`);
      if (dqBtn) {
        dqBtn.classList.toggle('is-feat-locked', locked);
        dqBtn.setAttribute('aria-disabled', locked ? 'true' : 'false');
      }
      if (locked) {
        btn.dataset.lockTag = getUnlockShortTag(feat);
        btn.title = getUnlockHint(feat);
      } else {
        delete btn.dataset.lockTag;
        btn.title = defaultTitles[feat] || '';
      }
    }
  }

  function applySession(data) {
    if (!data) return;
    root.ScheduleModal?.configure?.({ getWorld: () => state.world, doAction, toast });
    root.HeroWardrobe?.configure?.({ doAction, toast });
    if (!root.__swHeroSkinListenerBound) {
      root.__swHeroSkinListenerBound = true;
      root.addEventListener('hero-skin-change', () => {
        state.armoryPreviewSkinId = '';
        if (state.activeDrawer === 'bag') renderDrawer(true);
      });
    }
    if (data.world) root.HeroWardrobe?.syncFromWorld?.(data.world);
    if (Array.isArray(data.accounts)) state.accounts = data.accounts;

    if (data.authenticated === false) {
      state.session = data;
      state.view = null;
      state.world = null;
      resetLocalRunState();
      closeDrawer();
      const tombOv = $('#tomb-draw-overlay');
      if (tombOv && !tombOv.hidden) {
        root.WebGLCeremonies?.stopTombDraw?.();
        tombOv.classList.remove('is-webgl-draw');
        tombOv.hidden = true;
      }
      if (state.moyuMode > 0) setMoyuMode(0);
      renderAuth(data.accounts || state.accounts || []);
      if (!state._moyuLoaderFinished) {
        state._moyuLoaderFinished = true;
        root.MoyuLoader?.finish?.();
      }
      return;
    }

    state.session = data;
    if (data.view) state.view = data.view;
    const prevExp = state.lastExp;
    const prevGold = state.lastGold;
    state.world = data.world || null;
    root.ItemInspector?.syncWorld?.(state.world);

    if (state.world) {
      const authOv = $('#auth-overlay');
      if (authOv) authOv.hidden = true;
      const self = state.world.self || {};
      const growth = state.world.growth || {};
      const expNow = Number(self.exp ?? state.view?.saved_ability?.exp ?? 0);
      const goldNow = Number(state.view?.currencies?.gold ?? growth.gold ?? self.gold ?? 0);

      const expGain = (prevExp > 0 && expNow > prevExp) ? (expNow - prevExp) : 0;
      const goldGain = (prevGold > 0 && goldNow > prevGold) ? (goldNow - prevGold) : 0;

      if (expGain > 0) {
        state.localKills += 1;
        state.expSamples.push({ t: Date.now(), g: expGain });
        const cutoff = Date.now() - 60000;
        state.expSamples = state.expSamples.filter((x) => x.t >= cutoff);
        if (!isHeroInTownPeaceZone()) chargeIntent(14);
      }
      if (expGain > 0 || goldGain > 0) {
        pushLootFeed({
          kind: 'gain',
          exp: expGain,
          gold: goldGain,
          tag: isHeroInTownPeaceZone() ? '获' : '斩',
        });
      }
      state.lastExp = expNow;
      state.lastGold = goldNow;

      // 剑灵绝技冷却同步
      const ask = state.world.spirit_bond?.active_skill || null;
      if (ask) {
        const readyIn = Number(ask.ready_in || 0);
        if (readyIn > 0) {
          state.spiritSkillReadyAt = Date.now() + readyIn * 1000;
        } else if (Date.now() - state.lastSpiritCastAt > 1200) {
          state.spiritSkillReadyAt = 0;
        }
      }

      // 洞府剑灵探路冷却同步
      const dfScoutCd = Number(state.world.dongfu?.exploration?.scout_cooldown_sec || 0);
      state.dongfuScoutReadyAt = dfScoutCd > 0 ? Date.now() + dfScoutCd * 1000 : 0;

      // 剑冢妖王战同步与结算
      const tomb = state.world.sword_tomb || null;
      if (tomb?.active_battle) {
        state.bossLocalDeadline = Date.now() + Number(tomb.active_battle.remain_sec || 0) * 1000;
        state.bossTotalSec = Math.max(1, Number(tomb.active_battle.time_limit || 90));
      } else {
        state.bossLocalDeadline = 0;
      }
      const out = tomb?.last_outcome || null;
      if (!state.bossOutcomeBootstrapped) {
        state.bossOutcomeBootstrapped = true;
        state.seenBossOutcomeId = out?.id || null;
      } else if (out?.id && out.id !== state.seenBossOutcomeId) {
        state.seenBossOutcomeId = out.id;
        if (state.moyuMode === 0) showBossResultModal(out);
      }

      // 30秒无尽割草试炼同步与结算
      const trial = state.world.endless_trial || null;
      if (trial?.active) {
        const tRem = Math.max(0, Number(trial.active.remain_sec ?? 0));
        state.trialLocalDeadline = Date.now() + tRem * 1000;
        state.trialTotalSec = Math.max(1, Number(trial.active.time_limit || 30));
        if (tRem > 0.35) state.trialAutoFinishing = false;
      } else {
        state.trialLocalDeadline = 0;
        state.trialAutoFinishing = false;
      }
      const tOut = data.trial_outcome || trial?.last_outcome || null;
      if (!state.trialOutcomeBootstrapped) {
        state.trialOutcomeBootstrapped = true;
        state.seenTrialOutcomeId = tOut?.id || null;
      } else if (tOut && (tOut.id ? tOut.id !== state.seenTrialOutcomeId : !!data.trial_outcome)) {
        state.seenTrialOutcomeId = tOut.id || ('trial_' + Date.now());
        if (state.moyuMode === 0) showTrialOutcomeModal(tOut);
      }

      // sw211: 新账号自动弹出全屏纯黑水墨序幕（服务端未读且本地未读，且当前未在播放）
      if (
        state.world.intro_story?.seen === false
        && !state.introStoryDismissed
        && !readIntroSeenLocal()
        && state.moyuMode === 0
      ) {
        if (!isIntroStoryOpen()) openIntroStory(0);
      }

      // sw211: 新存档自动触发碎剑谷拔剑仪式（严格等待全屏水墨序幕播毕/跳过后才弹出，绝不抢戏叠层）
      if (!isIntroStoryOpen() && state.world.sword_drawn === false && !state.drawDone && state.moyuMode === 0) {
        const ov = $('#tomb-draw-overlay');
        if (ov && ov.hidden) openTombDraw();
      }

      // sw214: 进入游戏后若仍处于「开始入门(g1_intro)」未确认状态且序幕/拔剑已完成，直接自动弹出操作与新手引导页
      const g8Entry = state.world.xx?.guide8;
      const g8EntryCur = g8Entry?.current_step;
      if (
        !state.g1IntroAutoPrompted
        && !isIntroStoryOpen()
        && state.world.sword_drawn !== false
        && state.moyuMode === 0
        && g8Entry?.active
        && !g8Entry?.dismissed
        && g8EntryCur?.id === 'g1_intro'
        && !g8EntryCur?.done
      ) {
        const tombOv = $('#tomb-draw-overlay');
        const authOv = $('#auth-overlay');
        if ((!tombOv || tombOv.hidden) && (!authOv || authOv.hidden)) {
          state.g1IntroAutoPrompted = true;
          openGuide8FocusOverlay('g1_intro');
        }
      }

      // 新号剑灵首句呼应初临青云剧情
      if (isFreshAccount(state.world) && !state.introFreshBubbleShown && state.moyuMode === 0) {
        state.introFreshBubbleShown = true;
        const initBubble = $('#spirit-bubble');
        if (initBubble) {
          initBubble.textContent = '初临青云，拔剑问道。';
          initBubble.classList.remove('is-faded', 'is-hidden');
        }
      }

      // 实时检测渐进功能解锁并播报水墨欢庆提示
      detectNewUnlocks();

      // 同步双界大世界地图（墨溪渔村 / 青云仙镇）
      const nextWorldMap = state.world.zone?.world_map || 'fishing_village';
      state.activeWorldMap = nextWorldMap;
      BW()?.setWorldMap?.(nextWorldMap);

      // 同步地面掉落、隐杂物过滤与首领宝箱
      syncGroundDropsAndChests(state.world, data);

      // 同步护城天女兽潮 3D 场景状态
      BW()?.syncMaidenEvent3D?.(state.world.xx?.maiden_event);
    }

    renderAuth();
    renderHud();
    renderTopWorldMapPillBar();
    syncOpenWorldEngine();
    if (state.drawerOpen) renderDrawer();
    if (!state._moyuLoaderFinished) {
      state._moyuLoaderFinished = true;
      root.MoyuLoader?.finish?.();
    }
  }

  /* ==========================================================================
     8. WebGLBigWorld 状态同步 & HUD / Moyu / Boss Key 遥测渲染
     ========================================================================== */
  function syncOpenWorldEngine() {
    const bw = BW();
    const w = state.world;
    if (!bw || !w) return;
    const zone = w.zone || {};
    const fs = w.flying_sword || {};
    const evo = w.sword_evolution || {};
    const party = w.party || { count: 1, max: 5, allies: [] };
    const tgt = currentTarget();
    const activeBoss = w.sword_tomb?.active_battle || null;
    const tombBosses = Array.isArray(w.sword_tomb?.bosses) ? w.sword_tomb.bosses : [];
    const matchedBoss = activeBoss ? (tombBosses.find((b) => b.id === activeBoss.boss_id) || null) : null;
    const bossRealmStage = activeBoss
      ? Number(activeBoss.realm_stage ?? matchedBoss?.realm_stage ?? inferBossRealmStage(activeBoss))
      : 2;
    const bossRealmName = activeBoss
      ? String(activeBoss.realm_name || matchedBoss?.realm_name || getBossRealmName(activeBoss))
      : '';
    const activeTrial = !activeBoss ? (w.endless_trial?.active || null) : null;
    const rStage = Number(evo.realm_stage ?? w.ascension?.stage ?? 0);
    const unlockedSkills = Array.isArray(evo.unlocked_skill_ids) ? evo.unlocked_skill_ids : [];
    const morphKey = fs.morph || 'qing';
    const pal = MORPH_PALETTES[morphKey] || MORPH_PALETTES.qing;
    const curSpec = w.class_talent?.current || null;
    const sch = getActiveSchool(w);
    const swordShape = curSpec?.sword_shape || sch.sword_shape || 'classic';
    const customSword = fs.custom_sword || null;

    const ab = readAbility();
    if (!state.heroMaxHp || state.heroMaxHp !== ab.maxHp) {
      const ratio = state.heroMaxHp > 0 && state.heroHp > 0 ? Math.min(1, state.heroHp / state.heroMaxHp) : 1;
      state.heroMaxHp = ab.maxHp;
      state.heroHp = Math.max(1, Math.round(ab.maxHp * ratio));
    }

    const zoneAreas = Array.isArray(zone.areas) ? zone.areas : XIANXIA_AREAS;
    const curAreaObj = zoneAreas.find((a) => String(a.id) === String(zone.area || '')) || null;
    const areaSpecies = state.world?.target?.species || curAreaObj?.species || '';

    const cfg = {
      spriteUrl: mobSpriteUrl(tgt.name, areaSpecies),
      areaId: zone.area,
      areaName: tgt.name,
      areaSpecies,
      realmStage: rStage,
      swordStage: rStage,
      stage: rStage,
      heroMaxHp: ab.maxHp,
      heroDmgRef: ab.dcMax,
      onHeroHit: handleHeroHit,
      onHeroDeath: handleHeroDeath,
      onSpecialSpawn: handleSpecialSpawnNotice,
      onRallyArrived: handleRallyArrived,
      onPeerSkill: handlePeerSkill,
      eliteWave: !!zone.elite_wave || tgt.elite || !!activeTrial,
      bossMode: !!activeBoss || !!tgt.boss,
      // The realm tier and the guardian's model index are different progressions.
      tombSpecies: activeBoss ? (activeBoss.species || window.InkExpansion?.form(
        Number(activeBoss.boss_form_stage ?? (Number(activeBoss.layer) + 1)),
        Number(activeBoss.hp) / Math.max(1, Number(activeBoss.max_hp)))) : '',
      bossLife: Number(activeBoss?.hp ?? tgt.hp) / Math.max(1,Number(activeBoss?.max_hp ?? tgt.maxHp)),
      bossRealmStage,
      bossRealmName,
      trialMode: !!activeTrial,
      baseHp: tgt.boss ? Math.max(40, Math.round(tgt.maxHp * 0.16)) : tgt.maxHp,
      arcUnlocked: unlockedSkills.includes('arc'),
      wheelEnabled: unlockedSkills.includes('wheel'),
      bladeColor: curSpec?.color || sch.color || pal.vfx,
      schoolId: sch.id,
      vfxStyle: sch.vfx_style,
      schoolColor: sch.color,
      partyAllies: isSquadActive(w) ? (party.allies || []) : [],
      activeFormation: (isSquadActive(w) && w.squad_formation)
        ? {
            id: String(w.squad_formation.selected_id || w.squad_formation.id || ''),
            name: String(w.squad_formation.selected_name || w.squad_formation.name || ''),
            activated: Boolean(w.squad_formation.activated),
            aura_style: String(w.squad_formation.aura_style || 'liangyi'),
            aura_color: String(w.squad_formation.aura_color || '#3d5266'),
          }
        : null,
      isIncarnate: isIncarnateMode(),
      swordShape,
      customSword,
      palette: { ...pal, edge: curSpec?.color || pal.edge, vfx: curSpec?.color || pal.vfx },
      autoRoam: state.autoRoam,
      hunting: !!zone.hunting || !!activeTrial,
      stealthMode: state.moyuMode,
      onExploreInteract: handleExploreInteract,
      hideJunkDrops: readHideJunkDrops(w),
      onPickupDrop: handleGroundDropPickup,
      onBossChestOpen: handleBossChestOpen,
    };

    if (typeof bw.syncConfig === 'function') bw.syncConfig(cfg);
    else if (typeof bw.syncHordeConfig === 'function') bw.syncHordeConfig(cfg);
    if (typeof bw.syncPeers === 'function') {
      bw.syncPeers(selectVisiblePeers(w));
    }
    renderTownChatBox(w);
    if (typeof bw.syncHeroVisual === 'function') {
      bw.syncHeroVisual({
        realmStage: rStage,
        swordStage: rStage,
        stage: rStage,
        isIncarnate: cfg.isIncarnate,
        swordShape,
        customSword,
        schoolId: sch.id,
        vfxStyle: sch.vfx_style,
        schoolColor: sch.color,
        palette: cfg.palette,
      });
    }
  }

  function setSkillTipHtml(id, html) {
    const el = document.getElementById(id);
    if (!el) return;
    if (state.hudCache['tip_' + id] === html) return;
    state.hudCache['tip_' + id] = html;
    el.innerHTML = html;
  }

  function updateComboBeads(comboForm = 0, isFinisher = false) {
    const wrap = $('#web-combo-beads');
    if (!wrap) return;
    const step = Math.max(0, Math.min(2, Number(comboForm) || 0));
    const beads = wrap.querySelectorAll('i');
    beads.forEach((b, idx) => {
      b.classList.toggle('is-lit', idx <= step);
    });
    wrap.classList.toggle('is-finisher', Boolean(isFinisher || step === 2));
    if (state.comboBeadTimer) clearTimeout(state.comboBeadTimer);
    state.comboBeadTimer = setTimeout(() => {
      wrap.querySelectorAll('i').forEach((b) => b.classList.remove('is-lit'));
      wrap.classList.remove('is-finisher');
      state.comboBeadTimer = null;
    }, 1600);
  }

  function renderCombatDock() {
    const sch = getActiveSchool(state.world);
    const row = $('#web-combat-row') || $('.web-combat-row');
    if (row) {
      if (row.dataset.vfxStyle !== sch.vfx_style) {
        row.dataset.vfxStyle = sch.vfx_style;
      }
      row.style.setProperty('--school-accent', sch.color);
    }
    const basicBtn = $('#btn-skill-basic');
    if (basicBtn) {
      if (basicBtn.dataset.schoolVfx !== sch.vfx_style) {
        basicBtn.dataset.schoolVfx = sch.vfx_style;
      }
      const b = sch.skills.basic;
      setTextIfChanged('web-basic-name', b.name || '淬锋剑斩');
      const multTxt = `${Math.round(Number(b.mult || 1.0) * 100)}%`;
      setSkillTipHtml('tip-skill-basic', `
        <div class="wst-head"><strong>${esc(b.name || '淬锋剑斩')}</strong><span class="wst-key">双击 / Space</span></div>
        <div class="wst-sub">${esc(sch.school_name)} · 普攻倍率 ${multTxt} · 三式连韵</div>
        <div class="wst-desc">${esc(b.desc || '凝练剑锋劈斩近前妖物，三式收招触发断浪斩。')}</div>
      `);
    }
    renderXxSpellStrip();
  }

  function countXxItem(w, itemId) {
    const xx = w?.xx || {};
    let total = 0;
    for (const it of (xx.inventory?.items || [])) {
      if (it && it.item_id === itemId) total += Number(it.qty || 0);
    }
    for (const it of (xx.warehouse?.items || [])) {
      if (it && it.item_id === itemId) total += Number(it.qty || 0);
    }
    return total;
  }

  function updateHeroMpHud(mpVal = null, maxMpVal = null) {
    const comb = state.world?.xx?.combat || null;
    const maxMp = Math.max(1, Number(maxMpVal ?? comb?.max_mp ?? state.mpMax ?? 50));
    const curMp = Math.max(0, Math.min(maxMp, Math.round(Number(mpVal ?? comb?.mp ?? state.mpCur ?? maxMp))));
    state.mpCur = curMp;
    state.mpMax = maxMp;
    setTextIfChanged('hud-mp-txt', `${fmtNum(curMp)}/${fmtNum(maxMp)}`);
    const badge = $('#hud-mp-badge');
    if (badge) {
      badge.classList.toggle('is-low', (curMp / maxMp) < 0.25);
    }
  }

  function syncLocalSpellCdsFromWorld(w = state.world) {
    const bar = w?.xx?.spell_bar;
    if (!Array.isArray(bar)) return;
    const now = Date.now();
    for (const sl of bar) {
      if (!sl || !sl.spell_id) continue;
      const srvRemMs = Math.max(0, Number(sl.cd_rem || 0) * 1000);
      if (srvRemMs > 0) {
        state.localSpellCds[sl.spell_id] = Math.max(Number(state.localSpellCds[sl.spell_id] || 0), now + srvRemMs);
      } else if (Number(state.localSpellCds[sl.spell_id] || 0) <= now) {
        delete state.localSpellCds[sl.spell_id];
      }
    }
    const srvSeal = w?.xx?.sword_elements?.last_seal || null;
    if (srvSeal && srvSeal.element && Number(srvSeal.ttl || 0) > 0) {
      const targetExp = now + Number(srvSeal.ttl) * 1000;
      if (state.localSeal.element !== srvSeal.element || targetExp > state.localSeal.expiresAt) {
        state.localSeal = { element: srvSeal.element, expiresAt: targetExp };
      }
    }
  }

  function inkElementSpellSvg(el) {
    switch (String(el || '')) {
      case 'metal':
        return '<svg viewBox="0 0 24 24" fill="none"><path d="M5 19L19 5M14 5H19V10" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.5 11.5L12.5 16.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="17.5" cy="6.5" r="1.3" fill="currentColor"/></svg>';
      case 'wood':
        return '<svg viewBox="0 0 24 24" fill="none"><path d="M12 20V5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/><path d="M12 14C7.6 13.4 5.8 9.8 6.8 6.4C10.2 6.8 12.2 9.4 12 14Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 16.5C15.8 15.8 18 12.8 17.5 9.6C14.5 10 12.5 12.4 12 16.5Z" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"/></svg>';
      case 'water':
        return '<svg viewBox="0 0 24 24" fill="none"><path d="M12 4.2C9.2 8.4 6.6 11.2 6.6 14.3A5.4 5.4 0 0 0 17.4 14.3C17.4 11.2 14.8 8.4 12 4.2Z" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/><path d="M9.6 15.2C10.2 16.6 11.6 17.3 13 17" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';
      case 'fire':
        return '<svg viewBox="0 0 24 24" fill="none"><path d="M12.4 3.8C13.8 7.4 17.6 9.5 17.6 14A5.6 5.6 0 0 1 6.4 14C6.4 11.1 8.1 8.8 9.8 7.2C9.7 9.1 10.6 10.3 11.6 10.6C11.1 8.1 11.4 5.9 12.4 3.8Z" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/><path d="M12 17.6C10.8 17.6 10 16.5 10.2 15.2C11.3 15.6 12.2 14.9 12.6 13.8C13.6 14.8 13.8 17.6 12 17.6Z" fill="currentColor" opacity="0.65"/></svg>';
      case 'earth':
        return '<svg viewBox="0 0 24 24" fill="none"><path d="M3.8 18.2L9.4 8.2L13.5 14.4L16.2 10.6L20.4 18.2H3.8Z" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/><path d="M6.4 20.6H17.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
      default:
        return '<svg viewBox="0 0 24 24" fill="none"><path d="M12 4V20M8 9L12 4L16 9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
  }

  function readSkillUnlocks() {
    const su = state.world?.xx?.skill_unlocks;
    if (su && typeof su === 'object') return su;
    const rStage = Number(state.world?.ascension?.stage ?? 0);
    const subL = Number(state.world?.ascension?.sub_layer ?? 1);
    return {
      basic_slash: true,
      element_spells: Boolean(state.world?.xx?.sword_elements?.chosen),
      spirit_skill_q: rStage >= 1 || subL >= 6,
      ult_wanjian_e: rStage >= 1,
      hints: {
        element_spells: '在【修行 → 本命剑脉】测定主/辅五行剑脉，习得飞剑五行法术！',
        spirit_skill_q: '突破至【炼体六层】即可领悟剑气绝技 (Q)！',
        ult_wanjian_e: '渡劫晋入【炼气境】即可领悟终极奥义【万剑归宗】(E)！',
      },
    };
  }

  function renderXxSpellStrip() {
    const strip = $('#web-xx-spell-strip');
    if (!strip) return;
    if (!readSkillUnlocks().element_spells) {
      strip.hidden = true;
      return;
    }
    const bar = state.world?.xx?.spell_bar;
    if (!Array.isArray(bar) || !bar.length) {
      strip.hidden = true;
      return;
    }
    const equipped = bar.filter((sl) => sl && sl.spell_id);
    if (!equipped.length) {
      strip.hidden = true;
      return;
    }
    const now = Date.now();
    const curMp = state.mpCur;
    const visibleSlots = equipped.slice(0, 6);
    strip.hidden = false;

    const structKey = visibleSlots.map((sl) =>
      `${sl.slot_idx}:${sl.spell_id}:${sl.name || ''}:${sl.mp || 0}:${sl.cd || 0}:${sl.element || ''}`
    ).join('|');

    if (state.hudCache.xxSpellStripStructKey !== structKey || strip.children.length !== visibleSlots.length) {
      state.hudCache.xxSpellStripStructKey = structKey;
      const EL_CHAR = { metal: '金', wood: '木', water: '水', fire: '火', earth: '土' };
      strip.innerHTML = visibleSlots.map((sl) => {
        const cdMs = Math.max(0, Number(state.localSpellCds[sl.spell_id] || 0) - now);
        const onCd = cdMs > 80;
        const lowMp = Number(sl.mp || 0) > curMp;
        const shortName = String(sl.name || '剑诀').slice(0, 2);
        const elChar = EL_CHAR[sl.element] || '剑';
        const mpVal = Number(sl.mp || 0);
        const col = sl.color || XX_ELEMENTS_FALLBACK[sl.element]?.color || '#255d4f';
        const cdLabel = onCd ? `${(cdMs / 1000).toFixed(1)}s` : '';
        const cdTotalMs = Math.max(500, Number(sl.cd || 0) * 1000);
        const cdPct = onCd ? Math.min(100, Math.max(0, Math.round((cdMs / cdTotalMs) * 100))) : 0;
        return `
          <button type="button"
            class="xx-hotbar-btn is-el-${esc(sl.element || 'metal')} ${onCd ? 'is-cd' : ''} ${lowMp ? 'is-nomp' : ''}"
            style="--el-col:${esc(col)};"
            data-xx-cast-slot="${sl.slot_idx}"
            data-xx-spell-id="${esc(sl.spell_id)}"
            aria-label="${esc(sl.name)}">
            <span class="xx-hb-seal" aria-hidden="true">${elChar}</span>
            <span class="xx-hb-mp" aria-hidden="true">${mpVal > 0 ? `${mpVal}` : '0'}</span>
            <span class="xx-hb-ico" aria-hidden="true">${inkElementSpellSvg(sl.element)}</span>
            <span class="xx-hb-name">${esc(shortName)}</span>
            <span class="xx-hb-cd-veil" aria-hidden="true" ${onCd ? '' : 'hidden'}>
              <span class="xx-hb-cd-fill" style="height:${cdPct}%"></span>
              <b class="web-cd-txt">${esc(cdLabel)}</b>
            </span>
            <div class="web-skill-hover-tip" role="tooltip">
              <div class="wst-head"><strong>${esc(sl.name)}</strong><span class="wst-key" style="background:${esc(col)}">${elChar}系</span></div>
              <div class="wst-sub">耗灵力 ${mpVal} · 冷却 ${sl.cd || 0}s · 飞剑槽 ${Number(sl.slot_idx || 0) + 1}</div>
              <div class="wst-desc">${esc(sl.desc || '点击立即向当前锁定妖兽御剑施法，触发五行剑印相生相克。')}</div>
            </div>
          </button>
        `;
      }).join('');
      return;
    }

    // In-place CD & MP patch (preserves :hover state on adjacent non-CD buttons!)
    for (let i = 0; i < visibleSlots.length; i += 1) {
      const sl = visibleSlots[i];
      const btn = strip.children[i];
      if (!btn) continue;
      const cdMs = Math.max(0, Number(state.localSpellCds[sl.spell_id] || 0) - now);
      const onCd = cdMs > 80;
      const lowMp = Number(sl.mp || 0) > curMp;
      if (btn.classList.contains('is-cd') !== onCd) btn.classList.toggle('is-cd', onCd);
      if (btn.classList.contains('is-nomp') !== lowMp) btn.classList.toggle('is-nomp', lowMp);
      const veil = btn.querySelector('.xx-hb-cd-veil');
      if (veil) {
        if (veil.hidden !== !onCd) veil.hidden = !onCd;
        if (onCd) {
          const cdTxt = `${(cdMs / 1000).toFixed(1)}s`;
          const txtEl = veil.querySelector('.web-cd-txt');
          if (txtEl && txtEl.textContent !== cdTxt) txtEl.textContent = cdTxt;
          const cdTotalMs = Math.max(500, Number(sl.cd || 0) * 1000);
          const pctStr = `${Math.min(100, Math.max(0, Math.round((cdMs / cdTotalMs) * 100)))}%`;
          const fillEl = veil.querySelector('.xx-hb-cd-fill');
          if (fillEl && fillEl.style.height !== pctStr) fillEl.style.height = pctStr;
        }
      }
    }
  }

  function renderIntentBar() {
    const sch = getActiveSchool(state.world);
    const ultSkill = sch.skills.ult;
    const fill = $('#intent-fill');
    const btn = $('#btn-ult');
    const lbl = $('#web-ult-name') || $('#ult-lbl');
    const pct = $('#web-ult-pct') || $('#ult-pct');
    const su = readSkillUnlocks();
    if (btn) {
      btn.hidden = !su.ult_wanjian_e;
      if (!su.ult_wanjian_e) return;
    }
    if (fill) fill.style.width = state.intentCharge + '%';
    if (btn) {
      const ready = state.intentCharge >= 100;
      btn.classList.toggle('is-ready', ready);
      if (lbl) lbl.textContent = ultSkill.name || '万剑归宗';
      if (pct) pct.textContent = ready ? '可放' : `${state.intentCharge}%`;
      const multTxt = `${Math.round(Number(ultSkill.mult || 5.2) * 100)}%`;
      setSkillTipHtml('tip-skill-ult', `
        <div class="wst-head"><strong>${esc(ultSkill.name || '万剑归宗')}</strong><span class="wst-key">E</span></div>
        <div class="wst-sub">${esc(sch.school_name)} · 倍率 ${multTxt} · 剑意 ${state.intentCharge}%</div>
        <div class="wst-desc">${esc(ultSkill.desc || '剑意满百即可倾泻万剑，横扫山海妖潮。')}</div>
      `);
    }
  }

  function chargeIntent(amount) {
    if (!readSkillUnlocks().ult_wanjian_e) return;
    state.intentCharge = Math.min(100, state.intentCharge + amount);
    renderIntentBar();
    if (isHeroInTownPeaceZone()) return;
    const inBossOrTrial = !!(state.world?.sword_tomb?.active_battle || state.world?.endless_trial?.active);
    const engaged = Boolean(state.autoRoam || inBossOrTrial || Date.now() < state.combatEngageUntil);
    if (engaged && state.intentCharge >= 100 && state.moyuMode === 0 && !isAnyModalOpen() && Date.now() - state.lastUltAt >= 1400) {
      void triggerWanJianUlt();
    }
  }

  function updateSpiritSkillButton() {
    const sch = getActiveSchool(state.world);
    const skDef = sch.skills.skill;
    const btn = $('#btn-spirit-skill');
    const nameEl = $('#web-skill-name') || $('#spirit-skill-name');
    const cdEl = $('#web-skill-cd') || $('#spirit-skill-cd');
    if (!btn) return;
    const su = readSkillUnlocks();
    if (!su.spirit_skill_q) {
      btn.hidden = true;
      return;
    }
    const ask = state.world?.spirit_bond?.active_skill || null;
    btn.hidden = false;
    const form = ask?.form || activeSpiritFormId();
    const remMs = Math.max(0, state.spiritSkillReadyAt - Date.now());
    const remSec = remMs / 1000;
    const cooling = !ask || remMs > 50 || (ask.ready === false && state.spiritSkillReadyAt === 0);
    const isReady = !cooling;

    const displayName = (sch.id !== 'body_temper' && skDef?.name)
      ? skDef.name
      : (ask?.name || skDef?.name || '古胚震岳');
    if (nameEl) nameEl.textContent = displayName;
    if (cdEl) cdEl.textContent = !ask ? '待启' : (isReady ? '就绪' : (remMs > 50 ? `${Math.ceil(remSec)}s` : '蓄力'));
    btn.disabled = !isReady;
    const descTxt = skDef?.desc || ask?.desc || '引动本命剑灵施展流派绝技。';
    const multTxt = `${Math.round(Number(skDef?.mult || 3.0) * 100)}%`;
    const cdTxt = `${Math.round(Number(ask?.cooldown_sec || skDef?.cd_sec || 10))}s`;
    setSkillTipHtml('tip-skill-spirit', `
      <div class="wst-head"><strong>${esc(displayName)}</strong><span class="wst-key">Q</span></div>
      <div class="wst-sub">${esc(sch.school_name)} · 倍率 ${multTxt} · 冷却 ${cdTxt}</div>
      <div class="wst-desc">${esc(descTxt)}</div>
    `);
    if (btn.classList.contains('is-ready') !== isReady) btn.classList.toggle('is-ready', isReady);
    if (btn.classList.contains('is-cd') !== !isReady) btn.classList.toggle('is-cd', !isReady);
    const formCls = 'is-form-' + form;
    if (!btn.classList.contains(formCls)) {
      btn.classList.remove('is-form-embryo', 'is-form-lotus', 'is-form-crimson', 'is-form-void', 'is-form-primordial');
      btn.classList.add(formCls);
    }
  }

  function updateAutoRoamButton() {
    const btn = $('#btn-auto-roam');
    if (!btn) return;
    btn.classList.toggle('is-active', !!state.autoRoam);
    btn.classList.toggle('is-on', !!state.autoRoam);
    btn.setAttribute('aria-pressed', state.autoRoam ? 'true' : 'false');
    const lblTxt = '御敌';
    const subTxt = state.autoRoam ? '开' : '关';
    const lblEl = $('#web-roam-lbl') || btn.querySelector('.web-act-main');
    if (lblEl && state.hudCache.roamTxt !== lblTxt) {
      state.hudCache.roamTxt = lblTxt;
      lblEl.textContent = lblTxt;
    }
    const subEl = $('#web-roam-sub');
    if (subEl && state.hudCache.roamSub !== subTxt) {
      state.hudCache.roamSub = subTxt;
      subEl.textContent = subTxt;
    }
    const keycap = btn.querySelector('.web-keycap');
    if (keycap && keycap.textContent !== 'R') {
      keycap.textContent = 'R';
    }
    setSkillTipHtml('tip-skill-roam', `
      <div class="wst-head"><strong>自动御敌挂机</strong><span class="wst-key">R</span></div>
      <div class="wst-sub">${state.autoRoam ? '当前：已开启 · 自动寻妖施法' : '当前：已关闭 · 手动御剑'}</div>
      <div class="wst-desc">野外自动寻敌挥剑，剑意满时自动施放绝技与万剑。</div>
    `);
    const bkRoamBtn = $('#btn-bk-roam');
    if (bkRoamBtn) {
      const on = !!state.autoRoam;
      bkRoamBtn.classList.toggle('is-active', on);
      bkRoamBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      bkRoamBtn.textContent = on ? '自动巡检中' : '待机中';
    }
  }

  function updateBossCountdown() {
    const banner = $('#boss-banner');
    const activeBattle = state.world?.sword_tomb?.active_battle || null;
    const trial = state.world?.endless_trial || null;
    const activeTrial = !activeBattle ? (trial?.active || null) : null;
    if (!banner) return;

    const badgeEl = $('#boss-badge');
    const nameEl = $('#boss-banner-name');
    const realmEl = $('#boss-banner-realm');
    const suppressEl = $('#boss-suppress-tag');
    const hpRow = $('#boss-hp-row');
    const hpFill = $('#boss-hp-fill');
    const hpTxt = $('#boss-hp-txt');
    const timerTxt = $('#boss-timer-txt');
    const timeFill = $('#boss-time-fill');
    const retreatBtn = $('#btn-boss-retreat');
    const healBtn = $('#btn-boss-hp-pill');
    const waveStrip = $('#boss-wave-strip');

    if (activeBattle) {
      banner.hidden = false;
      banner.classList.remove('is-trial');
      const domain = window.InkDomains?.byId[activeBattle.species];
      const wIdx = Number(activeBattle.wave_idx || 4);
      const wTot = Number(activeBattle.wave_total || 4);
      if (badgeEl) badgeEl.textContent = wTot > 1 ? `第${wIdx}/${wTot}轮` : (domain?.name || '剑冢妖王');
      const activeDisplayName = activeBattle.phase === 2
        ? (activeBattle.true_form_name || activeBattle.name)
        : (activeBattle.wave_name || activeBattle.name);
      if (nameEl) nameEl.textContent = `${activeDisplayName} · 第${activeBattle.layer}重`;
      if (waveStrip) {
        const wList = Array.isArray(activeBattle.waves_preview) && activeBattle.waves_preview.length
          ? activeBattle.waves_preview
          : [{ wave: 1, short: '小怪' }, { wave: 2, short: '精英' }, { wave: 3, short: '领主' }, { wave: 4, short: '妖王护法' }];
        waveStrip.hidden = false;
        const wKey = `${wIdx}/${wTot}`;
        if (waveStrip.dataset.wKey !== wKey) {
          waveStrip.dataset.wKey = wKey;
          waveStrip.innerHTML = wList.map((wv) => {
            const cls = wv.wave < wIdx ? 'is-done' : (wv.wave === wIdx ? 'is-cur' : '');
            return `<span class="boss-wave-pill ${cls}">${wv.wave < wIdx ? '✓' : wv.wave}.${esc(wv.short)}</span>`;
          }).join('');
        }
      }
      if (healBtn) {
        const pStock = Number(activeBattle.hp_pill_stock ?? 0);
        healBtn.hidden = false;
        healBtn.disabled = pStock <= 0;
        healBtn.textContent = pStock > 0 ? `回血丹(${pStock})` : '无回血丹';
      }
      const bosses = Array.isArray(state.world?.sword_tomb?.bosses) ? state.world.sword_tomb.bosses : [];
      const matched = bosses.find((b) => b.id === activeBattle.boss_id) || null;
      const bRealm = String(activeBattle.realm_name || matched?.realm_name || getBossRealmName(activeBattle));
      if (realmEl) {
        if (bRealm) {
          realmEl.textContent = bRealm;
          realmEl.hidden = false;
        } else {
          realmEl.hidden = true;
        }
      }
      if (suppressEl) {
        const cmp = getBossRealmCompare(
          { ...matched, ...activeBattle },
          getCurrentRealmStage(),
          true
        );
        suppressEl.textContent = cmp.label;
        suppressEl.className = `boss-suppress-tag ${cmp.cls}`;
        suppressEl.hidden = false;
      }
      const tgt = currentTarget();
      const bMaxHp = Math.max(1, Number(activeBattle.max_hp ?? state.world?.target?.max_hp ?? tgt.maxHp ?? activeBattle.hp ?? 1));
      const bHp = Math.max(0, Math.min(bMaxHp, Number(activeBattle.hp ?? state.world?.target?.hp ?? tgt.hp ?? bMaxHp)));
      const hpPct = Math.max(0, Math.min(100, (bHp / bMaxHp) * 100));
      if (hpRow) hpRow.hidden = false;
      if (hpFill) hpFill.style.width = hpPct.toFixed(1) + '%';
      if (hpTxt) hpTxt.textContent = `${fmtNum(bHp)} / ${fmtNum(bMaxHp)}`;
      if (retreatBtn) retreatBtn.textContent = '撤出';
      const remMs = Math.max(0, state.bossLocalDeadline - Date.now());
      const remSec = remMs / 1000;
      const total = Math.max(1, state.bossTotalSec || activeBattle.time_limit || 90);
      const pct = Math.max(0, Math.min(100, (remSec / total) * 100));
      if (timerTxt) timerTxt.textContent = remSec.toFixed(1) + 's';
      if (timeFill) timeFill.style.width = pct + '%';
      return;
    }

    if (activeTrial) {
      banner.hidden = false;
      banner.classList.add('is-trial');
      if (waveStrip) waveStrip.hidden = true;
      if (healBtn) healBtn.hidden = true;
      if (badgeEl) badgeEl.textContent = '无尽试炼';
      const kills = Number(activeTrial.kills || 0);
      const best = Math.max(kills, Number(trial?.best_kills || 0));
      if (nameEl) nameEl.textContent = `已斩 ${fmtNum(kills)} 只 · 纪录 ${fmtNum(best)}`;
      if (realmEl) realmEl.hidden = true;
      if (suppressEl) suppressEl.hidden = true;
      if (hpRow) hpRow.hidden = true;
      if (retreatBtn) retreatBtn.textContent = '提前结算';
      const remMs = Math.max(0, state.trialLocalDeadline - Date.now());
      const remSec = remMs / 1000;
      const total = Math.max(1, state.trialTotalSec || activeTrial.time_limit || 30);
      const pct = Math.max(0, Math.min(100, (remSec / total) * 100));
      if (timerTxt) timerTxt.textContent = remSec.toFixed(1) + 's';
      if (timeFill) timeFill.style.width = pct + '%';
      if (remSec <= 0.05 && state.trialLocalDeadline > 0 && !state.trialAutoFinishing) {
        void finishEndlessTrial(true);
      }
      return;
    }

    banner.hidden = true;
    banner.classList.remove('is-trial');
    if (realmEl) realmEl.hidden = true;
    if (suppressEl) suppressEl.hidden = true;
    if (hpRow) hpRow.hidden = true;
  }

  function renderHud() {
    const w = state.world;
    if (!w) return;
    const v = state.view || {};
    const self = w.self || {};
    const growth = w.growth || {};
    const ab = readAbility();
    const name = self.name || v.character || v.name || '无名剑修';
    const realm = w.ascension?.realm_name || realmByLevel(ab.lv);
    const gold = v.currencies?.gold ?? growth.gold ?? self.gold ?? 0;
    const xianyu = Number(w.currencies?.xianyu ?? w.xx?.xianyu ?? v.currencies?.xianyu ?? growth.xianyu ?? 0);
    const powerTxt = fmtNum(ab.power);
    const goldTxt = fmtNum(gold);

    // 1. 顶部左上剑修 HUD（严格双货币：灵金 + 仙玉）
    setTextIfChanged('hud-name', name);
    setTextIfChanged('hud-seal', (name || '剑').slice(0, 1));
    setTextIfChanged('hud-realm', realm);
    setTextIfChanged('hud-power', powerTxt);
    setTextIfChanged('hud-gold', goldTxt);
    setTextIfChanged('hud-jade', fmtNum(xianyu));

    // 水墨气血条同步
    const curMaxHp = Math.max(1, ab.maxHp);
    const curHp = state.heroMaxHp > 0
      ? Math.max(0, Math.min(curMaxHp, Math.round((state.heroHp / state.heroMaxHp) * curMaxHp)))
      : curMaxHp;
    state.heroMaxHp = curMaxHp;
    state.heroHp = curHp;
    updateHeroHpHud(curHp, curMaxHp);
    syncLocalSpellCdsFromWorld(w);
    updateHeroMpHud();

    // 修为条 + 主屏直显修炼速率与破境预计时间
    const evo = w.sword_evolution || {};
    const exp = Number(self.exp ?? state.view?.saved_ability?.exp ?? 0);
    const maxExp = Math.max(1, Number(self.max_exp ?? state.view?.saved_ability?.max_exp ?? 100));
    const pct = Math.max(0, Math.min(100, (exp / maxExp) * 100));
    const subLayer = Number(evo.sub_layer ?? w.ascension?.sub_layer ?? 1);
    const fillEl = $('#cult-fill');
    if (fillEl) fillEl.style.width = pct + '%';
    const cultPctText = subLayer >= 10 && exp >= maxExp
      ? '圆满'
      : `${fmtNum(exp)}/${fmtNum(maxExp)} · ${pct.toFixed(0)}%`;
    setTextIfChanged('cult-pct', cultPctText);

    const rateTxtEl = $('#hud-rate-txt') || $('#hud-exp-pace');
    if (rateTxtEl && root.CultivationAnalytics && typeof root.CultivationAnalytics.renderCompactLine === 'function') {
      const compactHtml = root.CultivationAnalytics.renderCompactLine(w);
      if (state.hudCache.hudRateHtml !== compactHtml) {
        state.hudCache.hudRateHtml = compactHtml;
        rateTxtEl.innerHTML = compactHtml;
      }
    }

    const peerFeedEl = $('#web-peer-feed');
    if (peerFeedEl) peerFeedEl.hidden = !isSquadActive(w);

    renderBottomCultBar();
    renderNextRealmCard();
    updateJunkDropToggleUi();

    // 左上剑修卡悬停全属性浮卷
    const heroTip = $('#web-hero-hover-tip');
    if (heroTip) {
      const caApi = root.CultivationAnalytics;
      const ca = caApi ? (typeof caApi.computeMetrics === 'function' ? caApi.computeMetrics(w) : caApi.compute?.(w)) : null;
      const expPerMin = Math.max(0, Math.round(Number(ca?.expPerMin ?? ((Number(w.zone?.exp_per_hour || 0)) / 60))));
      const critPct = Math.max(5, Math.min(95, Math.round(Number(self.crit_pct ?? v.saved_ability?.crit_pct ?? 32))));
      const sch = getActiveSchool(w);
      const sets = readEquipSets(w, w.worn || v.worn || {});
      const activeSets = sets.filter((s) => s.count >= 2);
      const topSet = activeSets[0] || sets.find((s) => s.count > 0) || null;
      const setSummary = activeSets.length
        ? activeSets.map((s) => `${s.name.replace(/套$/, '')} ${s.count}/4`).join(' · ')
        : (topSet ? `${topSet.name.replace(/套$/, '')} ${topSet.count}/4` : '未成套');
      const tipHtml = `
        <div class="web-hero-tip-head"><span>${esc(name)} · ${esc(realm)}</span><span>${esc(sch.school_name)}</span></div>
        <div class="web-hero-tip-grid">
          <div class="web-hero-tip-cell"><span>攻击</span><b>${fmtNum(ab.dcMin)}–${fmtNum(ab.dcMax)}</b></div>
          <div class="web-hero-tip-cell"><span>气血</span><b>${fmtNum(ab.maxHp)}</b></div>
          <div class="web-hero-tip-cell"><span>暴击</span><b>${critPct}%</b></div>
          <div class="web-hero-tip-cell"><span>速率</span><b>+${fmtNum(expPerMin)}/分</b></div>
        </div>
        <div class="web-hero-tip-sets"><span>套装共鸣</span><b>${esc(setSummary)}</b></div>
      `;
      if (state.hudCache.heroTipHtml !== tipHtml) {
        state.hudCache.heroTipHtml = tipHtml;
        heroTip.innerHTML = tipHtml;
      }
    }

    // 2. 老板键监控台遥测实时同步（仅在老板键激活时全量渲染，零多余开销）
    if (state.moyuMode === 2) {
      renderBossKey();
    }

    // 3. 阶段任务可领奖胶囊（左上统一问道目标条可见时一律静默隐藏，杜绝双框重叠）
    const st = w.stage_task || w.progression?.stage_task || null;
    const g8Now = w.xx?.guide8 || null;
    const guide8WillShow = Boolean(state.moyuMode === 0 && g8Now && g8Now.active && !g8Now.dismissed);
    const guideWillShow = guide8WillShow || Boolean(
      state.moyuMode === 0
      && !w.guide?.dismissed
      && ((w.chapter_charter && Array.isArray(w.chapter_charter.goals) && w.chapter_charter.goals.length)
        || (Array.isArray(w.guide?.steps) && w.guide.steps.length))
    );
    const strip = $('#quest-strip');
    if (strip) {
      const ready = Boolean(st && (st.title || st.name) && (st.ready || st.can_claim));
      strip.hidden = guideWillShow || !ready;
      if (ready && !guideWillShow) {
        if (state.hudCache.questReady !== true) {
          state.hudCache.questReady = true;
          strip.classList.add('is-ready');
        }
        setTextIfChanged('quest-tag', '可领奖');
        setTextIfChanged('quest-txt', loreText((st.title || st.name) + (st.progress_text ? ' · ' + st.progress_text : '')));
        setTextIfChanged('quest-cta', '领取 ›');
      } else if (state.hudCache.questReady !== false) {
        state.hudCache.questReady = false;
        strip.classList.remove('is-ready');
      }
    }

    // 4. 推荐新装提示（悬浮墨胶囊水墨 SVG 图标 + 行囊红点 + 一级摸鱼条一键换装）
    const rec = readEquipRecommend();
    const inBossOrTrial = Boolean(w.sword_tomb?.active_battle || w.endless_trial?.active);

    const recBtn = $('#btn-recommend-gear');
    if (recBtn) {
      const show = rec.count > 0 && !inBossOrTrial;
      recBtn.hidden = !show;
      if (show) {
        const bestSlot = rec.best_item?.slot || '武器';
        const bestTier = rec.best_item?.tier || rec.best_item?.aff_tier_name || rec.best_item?.aff_tier || '灵品';
        const bestName = rec.best_item?.name || '';
        const iconKey = `${bestSlot}|${bestTier}|${bestName}`;
        if (state.recPillSrc !== iconKey) {
          state.recPillSrc = iconKey;
          const icoHost = $('#rec-gear-ico');
          if (icoHost) icoHost.innerHTML = artifactIconSvg(bestSlot, bestTier, bestName);
        }
        setTextIfChanged('rec-gear-txt', `新装 ×${rec.count} +${fmtNum(rec.total_delta)}`);
      }
    }

    const navBadge = $('#bag-nav-badge');
    if (navBadge) {
      navBadge.hidden = rec.count <= 0;
      if (rec.count > 0) {
        const badgeTxt = rec.count > 99 ? '99+' : String(rec.count);
        if (state.hudCache.bagNavBadge !== badgeTxt) {
          state.hudCache.bagNavBadge = badgeTxt;
          navBadge.textContent = badgeTxt;
        }
      }
    }

    const df = w.dongfu || null;
    const dfBadge = $('#dongfu-nav-badge');
    if (dfBadge) {
      const dfItemCnt = Number(df?.total_pending_items || 0);
      const dfFallbackCnt = (Number(df?.pending_herbs || 0) >= 1 ? 1 : 0)
        + (Number(df?.pending_gold || 0) >= 1 ? 1 : 0)
        + (Number(df?.pending_exp || 0) >= 1 ? 1 : 0)
        + (Number(df?.pending_spirit || 0) >= 1 ? 1 : 0)
        + (Number(df?.pending_pills || 0) >= 1 ? 1 : 0);
      const pendingCount = dfItemCnt > 0 ? dfItemCnt : dfFallbackCnt;
      const dfUnlocked = isFeatureUnlocked('dongfu');
      dfBadge.hidden = !df || !dfUnlocked || pendingCount <= 0;
      if (df && dfUnlocked && pendingCount > 0) {
        const badgeTxt = pendingCount > 99 ? '99+' : String(pendingCount);
        if (state.hudCache.dongfuNavBadge !== badgeTxt) {
          state.hudCache.dongfuNavBadge = badgeTxt;
          dfBadge.textContent = badgeTxt;
        }
      }
    }

    syncFeatureUnlockNav();

    // 5. 山海奇遇胶囊（炼体境 rStage < 1 隐藏，避免新手号 HUD 杂乱）
    const rStage = Number(evo.realm_stage ?? w.ascension?.stage ?? w.xx?.breakthrough?.stage ?? 0);
    const advInfo = w.adventures || {};
    const advBtn = $('#btn-adventure-pill');
    const advCnt = $('#adv-pill-cnt');
    if (advBtn && advCnt) {
      const hasAdv = (Number(advInfo.charges || 0) > 0) || !!advInfo.active;
      advBtn.hidden = rStage < 1 || !hasAdv || inBossOrTrial;
      advCnt.textContent = advInfo.active ? '!' : String(advInfo.charges || 0);
      advBtn.title = `山海奇遇 · 今日奇遇 ${Number(advInfo.daily_done ?? advInfo.today_done ?? 0)}/${Number(advInfo.daily_max ?? advInfo.today_max ?? 12)}`;
    }

    // 6. 左下本命飞剑水墨徽章（全境界展示玩家自铸水墨飞剑 SVG + 淬剑强化角标，彻底替代纯文字“胚”）
    const forgeLv = Number(w.flying_sword?.forge_lv || 0);
    const swordName = getSwordDisplayName();
    const customSword = w.flying_sword?.custom_sword || null;
    const customKey = customSword
      ? `${customSword.blade_style || ''}|${customSword.guard_style || ''}|${customSword.pommel_style || ''}|${customSword.ink_finish || ''}|${customSword.blade_len || 1}|${customSword.blade_width || 1}|${customSword.curve || 0}|${customSword.custom_name || ''}`
      : '';
    const orbKey = `sword:${rStage}:${forgeLv}:${swordName}:${customKey}`;
    const orb = $('#spirit-orb');
    if (orb && state.lastOrbForm !== orbKey) {
      state.lastOrbForm = orbKey;
      orb.classList.remove('is-embryo', 'is-blade', 'is-sense');
      const swordSvg = (root.InkIcons && typeof root.InkIcons.customSwordSvg === 'function' && customSword)
        ? root.InkIcons.customSwordSvg(customSword, { mode: 'orb', label: swordName })
        : (root.InkIcons && typeof root.InkIcons.swordOrbSvg === 'function')
          ? root.InkIcons.swordOrbSvg(rStage, forgeLv, swordName, customSword)
          : '';
      const lvBadge = forgeLv > 0 ? `<span class="spirit-orb-lv">+${forgeLv}</span>` : '';
      if (swordSvg) {
        orb.innerHTML = swordSvg + lvBadge;
      } else {
        orb.textContent = '剑';
      }
      // 首次加载时立刻播报本命飞剑当前淬炼/剑意状态
      if (!state.swordBubbleInit) {
        state.swordBubbleInit = true;
        spiritSay();
      }
    }

    // 7. 双线新手成长引导卡、单线程日程胶囊 & 青云仙镇离线挂机结算卡
    renderSchedulePill();
    renderGuideCard();
    renderOfflineBanner();

    // 8. 技能 / 倒计时 / 自动御敌 / 丹药增益浮标
    renderActivePillBuffsHud(w);
    updateBossCountdown();
    renderCombatDock();
    updateSpiritSkillButton();
    renderIntentBar();
    updateAutoRoamButton();
  }

  function formatHerbsCostText(herbsObj, herbNameMap) {
    if (!herbsObj || typeof herbsObj !== 'object') return '灵草×2';
    const parts = Object.entries(herbsObj)
      .filter(([, qty]) => Number(qty) > 0)
      .map(([hid, qty]) => `${herbNameMap[hid] || hid}×${qty}`);
    return parts.length ? parts.join(' · ') : '灵草×2';
  }

  function readCombatPillsState(w = state.world) {
    const raw = w?.combat_pills || {};
    const dl = w?.dongfu_life || {};
    const herbCatalog = (Array.isArray(dl.herb_catalog) && dl.herb_catalog.length) ? dl.herb_catalog : DONGFU_DEFAULT_HERBS;
    const herbNameMap = Object.create(null);
    for (const h of herbCatalog) herbNameMap[h.id] = h.name;
    const bag = raw.bag || {};
    const catRaw = (Array.isArray(raw.catalog) && raw.catalog.length) ? raw.catalog : DONGFU_COMBAT_PILLS_DEFAULT;
    const recipes = catRaw.map((r) => {
      const id = String(r.id || '');
      const def = DONGFU_COMBAT_PILLS_DEFAULT.find((d) => d.id === id) || {};
      const herbsMap = (r.herbs && typeof r.herbs === 'object') ? r.herbs : (def.herbs || {});
      return {
        id,
        name: String(r.name || def.name || id),
        kind: String(r.type || r.kind || def.type || 'buff'),
        effect: String(COMBAT_PILL_SHORT_DESC[id] || def.desc || r.desc || r.effect || ''),
        herb_cost_text: formatHerbsCostText(herbsMap, herbNameMap),
        cycle_sec: Math.max(1, Number(r.craft_sec || r.cycle_sec || def.craft_sec || 60)),
        stock: Math.max(0, Number(bag[id] ?? r.stock ?? 0)),
      };
    });
    const rawBuffs = raw.active_buffs || {};
    const buffEntries = Array.isArray(rawBuffs) ? rawBuffs : Object.values(rawBuffs);
    const statLabel = { atk_pct: '攻', hp_pct: '血', exp_pct: '修' };
    const activeBuffs = buffEntries
      .filter((b) => b && (b.active === true || Number(b.remain_sec ?? b.remaining_sec ?? 0) > 0))
      .map((b) => {
        const remSec = Math.max(0, Number(b.remain_sec ?? b.remaining_sec ?? 0));
        const remMin = Math.max(1, Math.ceil(remSec / 60));
        const eff = b.stat && b.val ? `+${b.val}%${statLabel[b.stat] || ''}` : '';
        return {
          id: String(b.id || ''),
          name: String(b.name || b.id || ''),
          effect: eff,
          remaining_sec: Math.round(remSec),
          remaining_min: remMin,
        };
      })
      .filter((b) => b.remaining_sec > 0);
    const s = raw.strategy || {};
    const strategy = {
      auto_hp_enabled: s.auto_hp_enabled !== undefined ? Boolean(s.auto_hp_enabled) : true,
      hp_threshold_pct: Number(s.hp_threshold_pct ?? 50),
      hp_pill_id: String(s.hp_pill_id || 'hp_small'),
      auto_mp_enabled: s.auto_mp_enabled !== undefined ? Boolean(s.auto_mp_enabled) : false,
      mp_threshold_pct: Number(s.mp_threshold_pct ?? 30),
      mp_pill_id: String(s.mp_pill_id || 'mp_spirit'),
      auto_buff_atk: Boolean(s.auto_buff_atk),
      auto_buff_def: Boolean(s.auto_buff_def),
      auto_buff_exp: Boolean(s.auto_buff_exp),
    };
    return { recipes, active_buffs: activeBuffs, strategy, bag };
  }

  function renderActivePillBuffsHud(w = state.world) {
    const bar = $('#web-pill-buffs-bar');
    if (!bar) return;
    const cp = readCombatPillsState(w);
    const buffs = [...(cp.active_buffs || [])];
    const fb = w?.xx?.food_buffs || null;
    if (fb) {
      if (Number(fb.combat_xp_pct || 0) > 0 && Number(fb.combat_xp_rem_sec || 0) > 0) {
        buffs.push({
          id: 'food_combat_xp',
          name: `灵膳·剑艺+${fb.combat_xp_pct}%`,
          effect: `五行剑艺经验 +${fb.combat_xp_pct}%`,
          remaining_min: Math.max(1, Math.ceil(Number(fb.combat_xp_rem_sec) / 60)),
          isFood: true,
        });
      }
      if (Number(fb.cult_exp_pct || 0) > 0 && Number(fb.cult_exp_rem_sec || 0) > 0) {
        buffs.push({
          id: 'food_cult_exp',
          name: `灵膳·修为+${fb.cult_exp_pct}%`,
          effect: `修炼速率 +${fb.cult_exp_pct}%`,
          remaining_min: Math.max(1, Math.ceil(Number(fb.cult_exp_rem_sec) / 60)),
          isFood: true,
        });
      }
    }
    if (!buffs.length) {
      bar.hidden = true;
      if (state.hudCache.pillBuffsKey !== '') {
        state.hudCache.pillBuffsKey = '';
        bar.innerHTML = '';
      }
      return;
    }
    const key = buffs.map((b) => `${b.id}:${b.remaining_min}`).join(',');
    bar.hidden = false;
    if (state.hudCache.pillBuffsKey === key) return;
    state.hudCache.pillBuffsKey = key;
    bar.innerHTML = buffs.map((b) => `
      <span class="web-pill-buff-chip ${b.isFood ? 'is-food-buff' : ''}" title="${esc(b.name)} · ${esc(b.effect)}">
        <span class="web-pill-buff-dot" aria-hidden="true"></span>
        <span>${esc(b.name)}</span>
        <b>${b.remaining_min}分</b>
      </span>
    `).join('');
  }

  function updateHeroHpHud(hp, maxHp, shield = state.heroShield) {
    const safeMax = Math.max(1, Number(maxHp || state.heroMaxHp || 100));
    const safeHp = Math.max(0, Math.min(safeMax, Number(hp ?? safeMax)));
    const safeShield = Math.max(0, Number(shield || 0));
    const pct = Math.max(0, Math.min(100, (safeHp / safeMax) * 100));
    const shieldPct = safeShield > 0 ? Math.max(6, Math.min(100, (safeShield / safeMax) * 100)) : 0;
    const fill = $('#hud-hp-fill');
    const shieldFill = $('#hud-shield-fill');
    const shieldBadge = $('#hud-shield-badge');
    const row = $('#web-hp-row');
    if (fill) fill.style.width = pct.toFixed(1) + '%';
    if (shieldFill) shieldFill.style.width = shieldPct.toFixed(1) + '%';
    if (row) {
      row.classList.toggle('is-low-hp', pct < 35);
      row.classList.toggle('has-shield', safeShield > 0);
    }
    if (shieldBadge) {
      shieldBadge.hidden = safeShield <= 0;
      if (safeShield > 0) {
        setTextIfChanged('hud-shield-badge', `🛡 +${fmtNum(Math.round(safeShield))}`);
      }
    }
    setTextIfChanged('hud-hp-txt', `气血 ${fmtNum(safeHp)}/${fmtNum(safeMax)}`);
  }

  // sw217: 解析生活技能对应的主城专属工位 key（mine/wood/herb/fish/treasure/alchemy/forge/cook/talisman）
  function resolveLifeSkillKey(actionName, payload = {}, label = '', schedOverride = null) {
    const xx = state.world?.xx || {};
    const sched = schedOverride || xx.schedule || {};
    const mode = String(payload?.mode || sched.mode || '');
    const tid = String(payload?.target_id || payload?.recipe_id || sched.target_id || '').trim();
    if (actionName === 'xx_furnace_reforge_owned' || actionName === 'xx_catalyst_craft') return 'forge';
    if (tid) {
      const gNodes = Array.isArray(xx.gather_nodes) ? xx.gather_nodes : [];
      const gFound = gNodes.find((n) => n && String(n.id || '') === tid);
      if (gFound?.skill) return String(gFound.skill).toLowerCase();
      const recs = Array.isArray(xx.recipes) ? xx.recipes : [];
      const rFound = recs.find((r) => r && String(r.id || '') === tid);
      if (rFound?.skill) return String(rFound.skill).toLowerCase();
    }
    const hay = `${label || ''} ${sched.label || ''} ${tid}`.trim();
    if (/采矿|矿脉|原矿|玄铁|赤铜|秘银|星铁/.test(hay)) return 'mine';
    if (/伐木|灵松|古檀|青竹|木/.test(hay)) return 'wood';
    if (/采药|灵草|凝露|百草|药圃|花/.test(hay)) return 'herb';
    if (/垂钓|钓|锦鲤|灵鱼|鱼/.test(hay)) return 'fish';
    if (/寻宝|勘舆|玉髓|奇珍|遗宝/.test(hay)) return 'treasure';
    if (/炼丹|丹炉|聚气丹|回春|灵丹|丹/.test(hay)) return 'alchemy';
    if (/锻器|锻造|铸剑|铁锭|青铜|矿锭|开炉/.test(hay)) return 'forge';
    if (/灵膳|烹饪|药膳|炙|羹|汤|膳/.test(hay)) return 'cook';
    if (/炼金|制符|符箓|朱砂|灵墨|符/.test(hay)) return 'talisman';
    if (mode === 'gather') return 'herb';
    if (mode === 'craft') return 'alchemy';
    return '';
  }

  async function runTownLifeAction(actionName, payload, opts = {}) {
    const label = String(opts.label || '洞府百艺');
    const onDone = typeof opts.onDone === 'function' ? opts.onDone : null;
    const bw = BW();
    const skillKey = resolveLifeSkillKey(actionName, payload, label);
    const stationInfo = skillKey ? bw?.getTownLifeStation?.(skillKey) : null;
    const targetName = stationInfo ? `${getActiveHubName()}·${stationInfo.name}` : getActiveHubName();

    if (opts.queue || isHeroInTownPeaceZone()) {
      const res = await doAction(actionName, payload);
      if (res && onDone) onDone(res);
      // sw217: 即使已在主城内，也自动步行前往该生活技能对应的专属采集/工坊工位（避免全部站死在同一位置）
      if (!opts.queue && skillKey && bw && typeof bw.flyToTownStation === 'function') {
        const curMap = bw.getWorldMap?.() || state.activeWorldMap || 'fishing_village';
        state.lastRoutedLifeWorkKey = `${curMap}:${skillKey}`;
        bw.setActiveLifeWork?.({ active: true, skill: skillKey, label, mode: payload?.mode || 'gather' });
        const walk = bw.flyToTownStation(skillKey, { label: `${targetName} · ${label}`, silent: true });
        if (walk && walk.active && stationInfo) {
          toast(`正在前往【${stationInfo.name}（${stationInfo.sub}）】开始「${label}」`);
        }
      }
      return res;
    }
    const hubName = getActiveHubName();
    if (state.autoRoam) setAutoRoam(false, false);
    if (state.targetLockCasting) stopContinuousTargetCast(true);
    state.pendingTownLifeAction = {
      action: actionName,
      payload: payload || {},
      label,
      skillKey,
      stationName: stationInfo?.name || '',
      onDone,
    };
    closeDrawer();
    if (bw && skillKey && typeof bw.flyToTownStation === 'function') {
      const curMap = bw.getWorldMap?.() || state.activeWorldMap || 'fishing_village';
      state.lastRoutedLifeWorkKey = `${curMap}:${skillKey}`;
      const fly = bw.flyToTownStation(skillKey, { label: `${targetName} · ${label}` });
      if (fly) {
        playSwordChime('dash');
        toast(`正在御剑前往【${targetName}】，抵达工位后自动开始「${label}」（点顶部「瞬抵」可立即开始）`);
        spiritSay(`先回「${targetName}」专属工位，安稳开始「${label}」！`);
        return null;
      }
    }
    if (bw && typeof bw.flyToRegionRally === 'function') {
      const fly = bw.flyToRegionRally('sanctum', {
        label: `${hubName} · ${label}`,
        squadRally: false,
      });
      if (fly) {
        playSwordChime('dash');
        toast(`正在跑回【${hubName}】，入城后自动开始「${label}」（点顶部「瞬抵」可立即开始）`);
        spiritSay(`先回「${hubName}」安全区，入城后再安心「${label}」！`);
        return null;
      }
    }
    // Fallback if flight unavailable
    const pending = state.pendingTownLifeAction;
    state.pendingTownLifeAction = null;
    teleportToRegion('sanctum');
    const res = await doAction(pending.action, pending.payload);
    if (res && pending.onDone) pending.onDone(res);
    return res;
  }

  async function handleRallyArrived(info = {}) {
    const locName = loreText(info?.name || info?.label || state.lastLandmarkName || '秘境');
    const pendingLife = state.pendingTownLifeAction || null;
    const isTownArrival = Boolean(
      info?.isTown
      || info?.id === 'sanctum'
      || info?.id === 'town'
      || isSafeHubName(locName)
      || pendingLife
    );
    const displayLoc = isTownArrival ? getActiveHubName() : locName;
    state.lastLandmarkName = displayLoc;
    setTextIfChanged('web-landmark-txt', displayLoc);
    setTextIfChanged('minimap-loc', formatMinimapLocLabel(displayLoc));
    showRegionEntryBanner(displayLoc, null, true);
    const pill = $('#web-rally-pill');
    if (pill) pill.hidden = true;

    if (isTownArrival) {
      if (state.autoRoam) setAutoRoam(false, false);
      if (pendingLife) {
        state.pendingTownLifeAction = null;
        const res = await doAction(pendingLife.action, pendingLife.payload);
        if (res) {
          playSwordChime('victory');
          if (pendingLife.skillKey) {
            BW()?.setActiveLifeWork?.({ active: true, skill: pendingLife.skillKey, label: pendingLife.label, mode: pendingLife.payload?.mode || 'gather' });
          }
          if (typeof pendingLife.onDone === 'function') {
            try { pendingLife.onDone(res); } catch (_) {}
          }
          const stTxt = pendingLife.stationName ? `${displayLoc}·${pendingLife.stationName}` : displayLoc;
          toast(`已抵达【${stTxt}】· 开始「${pendingLife.label}」！`);
          spiritSay(`已抵达「${stTxt}」，安心开始「${pendingLife.label}」！`);
        }
      } else if (info?.stationSkill) {
        playSwordChime('normal');
        const stMeta = BW()?.getTownLifeStation?.(info.stationSkill);
        if (stMeta) toast(`已就位【${stMeta.name}（${stMeta.sub}）】`);
      } else {
        playSwordChime('normal');
        toast(`已返抵【${displayLoc}】安全区`);
      }
      return;
    }

    setAutoRoam(true, false);
    playSwordChime('victory');
    toast(`已抵达【${locName}】集合道标 · 开启斩妖挂机！`);
    spiritSay(`已抵达「${locName}」集合道标，飞剑出鞘斩妖！`);
  }

  function handlePeerSkill(info = {}) {
    if (!isSquadActive(state.world)) return;
    if (!info || state.moyuMode > 0 || state.drawerOpen || state.hudHidden || isAnyModalOpen()) return;
    if (isHeroInTownPeaceZone()) return;
    const now = Date.now();
    if (now - state.lastPeerFloatAt < 900) return;
    const effect = String(info.effect || info.type || '').toLowerCase();
    const amount = Math.round(Number(info.amount ?? info.value ?? 0));
    if (amount <= 0) return;
    const peerName = String(info.peerName || info.name || '同道');
    const skillName = String(info.skill || (effect === 'heal' ? '青莲回春' : '玄墨护盾'));
    if (effect === 'heal') {
      state.lastPeerFloatAt = now;
      spawnFloat(`✚ ${peerName}·${skillName} +${fmtNum(amount)}`, 'is-peer-heal', 26);
    } else if (effect === 'shield') {
      state.lastPeerFloatAt = now;
      spawnFloat(`🛡 ${peerName}·${skillName}`, 'is-peer-shield', -26);
    }
  }

  async function copyInviteText(text) {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'readonly');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      return true;
    } catch {}
    return false;
  }

  function handleHeroHit(info = {}) {
    const ab = readAbility();
    const maxHp = Math.max(1, Number(info?.maxHp || state.heroMaxHp || ab.maxHp || 100));
    const dmg = Math.max(1, Math.round(Number(info?.dmg ?? info?.damage ?? 0)));
    const nextHp = info?.hp !== undefined
      ? Math.max(0, Math.min(maxHp, Number(info.hp)))
      : Math.max(0, (state.heroHp || maxHp) - dmg);
    state.heroMaxHp = maxHp;
    state.heroHp = nextHp;
    updateHeroHpHud(nextHp, maxHp);

    if (state.moyuMode > 0) return;
    playSwordChime(Number(info?.absorbed || 0) > 0 && dmg <= 1 ? 'block' : 'hurt');
    const card = $('.web-hero-card');
    if (card) {
      card.classList.remove('is-hurt');
      void card.offsetWidth;
      card.classList.add('is-hurt');
      clearTimeout(state.heroHurtTimer);
      state.heroHurtTimer = setTimeout(() => card.classList.remove('is-hurt'), 260);
    }
    if (dmg > 0) {
      spawnFloat(`-${fmtNum(dmg)}`, 'is-hero-dmg', -24);
    }
  }

  function handleHeroDeath(info = {}) {
    const regionName = String(info?.regionName || info?.landmarkName || state.lastLandmarkName || '险境');
    const ab = readAbility();
    state.heroMaxHp = Math.max(1, ab.maxHp);
    state.heroHp = state.heroMaxHp;
    updateHeroHpHud(state.heroHp, state.heroMaxHp);
    setAutoRoam(false, false);
    triggerWarpFlash();
    playSwordChime('shatter');
    const hubNm = getActiveHubName();
    state.lastLandmarkName = hubNm;
    setTextIfChanged('web-landmark-txt', hubNm);
    setTextIfChanged('minimap-loc', formatMinimapLocLabel(hubNm));
    toast(`【重伤败退】${regionName} 过于凶险，已御剑退回青云仙镇疗伤！`, true);
    spiritSay(`${regionName}妖气滔天，主人险些陨落！已退回青云仙镇疗伤，待淬剑破境后再来斩之！`);
  }

  function dismissOfflineBanner(permanent = true) {
    if (permanent) state.offlineBannerDismissed = true;
    const el = $('#web-offline-banner');
    if (el) el.hidden = true;
  }

  function resolveBiomeIdForArea(areaObjOrId = null, fallbackName = '') {
    let areaObj = (areaObjOrId && typeof areaObjOrId === 'object') ? areaObjOrId : null;
    const areaIdStr = areaObj ? String(areaObj.id || '') : String(areaObjOrId || '');
    if (!areaObj && areaIdStr) {
      const areas = Array.isArray(state.world?.zone?.areas) ? state.world.zone.areas : [];
      areaObj = areas.find((a) => String(a.id) === areaIdStr) || null;
    }
    const directBiome = String(areaObj?.biome_id || '').trim().toLowerCase();
    if (directBiome && BIOME_MAP_PALETTES[directBiome]) return directBiome;

    const hay = `${areaIdStr} ${areaObj?.map || ''} ${areaObj?.name || ''} ${fallbackName || ''} ${loreText(areaObj?.name || fallbackName || areaIdStr)}`;
    if (/碧溪|浅滩|锦鲤|芦鹭/.test(hay)) return 'brook';
    if (/百草|灵坡|茶山獾|赤狐/.test(hay)) return 'grove';
    if (/青石古道|松林|玄蛛|妖彘/.test(hay)) return 'foothill';
    if (/鸿蒙|青莲|妖龙|剑墟|莲蝶|莲蓬|6:/.test(hay)) return 'lotus';
    if (/太虚|石阵|石魔|裂隙|岩羊|兜虫|5:/.test(hay)) return 'pillars';
    if (/焚天|赤炎|古魔|落霞|黑风|火纹蜥|焦尾蝎|赤羽鸢|4:|1:/.test(hay)) return 'crimson';
    if (/玄霜|雪峰|冰|阴煞|尸傀|踏雪狼|望月枭|玉兔|3:/.test(hay)) return 'frost';
    if (/古冢|剑骨|剑冢|衔骨鸦|引魂灯|2:/.test(hay)) return 'tomb';
    if (/墨溪|寒潭|蟾|蛤蟆|河将|玄蛇|寒烟/.test(hay)) return 'stream';
    if (/幽篁|青竹|稻草人|枯木|槐灵|多钩猫|钉耙猫|灵鹿|翠刃螳|0:/.test(hay)) return 'bamboo';
    return 'bamboo';
  }

  function resolveActiveWildRegionId() {
    const areaRaw = String(state.world?.zone?.area || '');
    const areas = Array.isArray(state.world?.zone?.areas) ? state.world.zone.areas : [];
    const curAreaObj = areas.find((a) => String(a.id) === areaRaw) || null;
    const areaName = loreText(String(state.world?.zone?.area_name || areaRaw).replace(/^\d+:/, ''));
    return resolveBiomeIdForArea(curAreaObj || areaRaw, areaName);
  }

  function renderOfflineBanner() {
    const el = $('#web-offline-banner');
    if (!el) return;
    const w = state.world;
    const inSpecial = Boolean(w?.sword_tomb?.active_battle || w?.endless_trial?.active);
    const snapHero = BW()?.getWorldState?.()?.hero || null;
    const inTownNow = snapHero ? (snapHero.inTown !== false) : true;
    const shouldShow = Boolean(
      w
      && !state.offlineBannerDismissed
      && !state.drawerOpen
      && !state.hudHidden
      && state.moyuMode === 0
      && !isAnyModalOpen()
      && !inSpecial
      && !state.autoRoam
      && inTownNow
      && w.sword_drawn !== false
    );
    if (!shouldShow) {
      el.hidden = true;
      return;
    }

    const ic = w.idle_combat || w.zone?.idle_reward || null;
    const rawArea = String(w.zone?.area_name || w.zone?.area || '青竹山径').replace(/^\d+:/, '');
    const areaName = loreText(rawArea || '青竹山径');
    const exp = Number(ic?.exp || 0);
    const gold = Number(ic?.gold || 0);
    const spirit = Number(ic?.spirit || 0);
    const mins = Number(ic?.minutes ?? Math.floor(Number(ic?.elapsed_sec || 0) / 60));
    const hasPending = exp > 0 || gold > 0 || spirit > 0;

    const claimBtn = $('#btn-off-claim');
    if (hasPending) {
      setTextIfChanged('off-sub-txt', `当前挂机：${areaName} · ${mins > 0 ? `已静修 ${mins} 分钟` : '挂机产出中'}`);
      setTextIfChanged('off-exp-val', `+${fmtNum(exp)}`);
      setTextIfChanged('off-gold-val', `+${fmtNum(gold)}`);
      setTextIfChanged('off-spirit-val', `+${fmtNum(spirit)}`);
      if (claimBtn) {
        claimBtn.dataset.hasPending = '1';
        claimBtn.textContent = '领取收益';
      }
    } else {
      const ca = root.CultivationAnalytics?.compute?.(w) || null;
      const ab = readAbility();
      const rStage = getCurrentRealmStage();
      const estExp = Math.max(240, Math.round((ca?.expPerMin || (24 + ab.lv * 4)) * 15));
      const estGold = Math.max(160, Math.round((160 + ab.lv * 28) * Math.pow(1.3, rStage)));
      const estSpirit = Math.max(36, 36 + rStage * 18);
      setTextIfChanged('off-sub-txt', `当前挂机：${areaName} · 挂机产出中（15分预估）`);
      setTextIfChanged('off-exp-val', `~+${fmtNum(estExp)}`);
      setTextIfChanged('off-gold-val', `~+${fmtNum(estGold)}`);
      setTextIfChanged('off-spirit-val', `~+${fmtNum(estSpirit)}`);
      if (claimBtn) {
        claimBtn.dataset.hasPending = '0';
        claimBtn.textContent = '领取收益';
      }
    }
    el.hidden = false;
  }

  function updateDangerPill(dangerInfo) {
    const pill = $('#web-danger-pill');
    if (!pill || !dangerInfo) return;
    const code = dangerInfo.code || 'safe';
    const label = dangerInfo.pill || '安全区';
    const key = `${code}|${label}`;
    if (state.lastDangerKey === key) return;
    state.lastDangerKey = key;
    pill.classList.remove('is-safe', 'is-fair', 'is-danger', 'is-deadly');
    pill.classList.add('is-' + code);
    pill.textContent = label;
  }

  function updateCombatHudFromWorld(snap) {
    if (!snap || !state.world) return;
    const ab = readAbility();
    const safeShield = Number.isFinite(snap.heroShield) ? Math.max(0, snap.heroShield) : 0;
    state.heroShield = safeShield;
    if (Number.isFinite(snap.heroMaxHp) && snap.heroMaxHp > 0 && Number.isFinite(snap.heroHp)) {
      state.heroMaxHp = snap.heroMaxHp;
      state.heroHp = snap.heroHp;
      updateHeroHpHud(snap.heroHp, snap.heroMaxHp, safeShield);
    } else if (!state.heroMaxHp) {
      state.heroMaxHp = ab.maxHp;
      state.heroHp = ab.maxHp;
      updateHeroHpHud(state.heroHp, state.heroMaxHp, safeShield);
    } else {
      updateHeroHpHud(state.heroHp, state.heroMaxHp, safeShield);
    }

    const rStage = getCurrentRealmStage();
    let dangerInfo = null;
    if (snap.heroDangerLv !== null) {
      const lv = snap.heroDangerLv;
      const code = lv <= 0 ? 'safe' : lv === 1 ? 'fair' : lv === 2 ? 'danger' : 'deadly';
      const pill = lv <= 0 ? '安全区' : lv === 1 ? '适宜' : lv === 2 ? '⚠ 凶险' : '☠ 绝境';
      const baseMeta = computeRegionDanger(snap.landmark?.id || snap.nearestLandmark || 'sanctum', rStage, snap.landmark);
      dangerInfo = { code, pill, tierTag: snap.landmark?.tierTag || baseMeta.tierTag || snap.nearestLandmark || '' };
    } else if (snap.regionDanger && typeof snap.regionDanger === 'object' && snap.regionDanger.code) {
      dangerInfo = {
        code: String(snap.regionDanger.code),
        pill: String(snap.regionDanger.pill || snap.regionDanger.label || '适宜'),
        tierTag: String(snap.regionDanger.tierTag || snap.nearestLandmark || ''),
      };
    } else {
      dangerInfo = computeRegionDanger(snap.landmark?.id || snap.nearestLandmark || 'sanctum', rStage, snap.landmark);
    }
    updateDangerPill(dangerInfo);

    // 顶部居中：御剑自动寻路 / 集合道标浮条 (#web-rally-pill)
    const rallyPill = $('#web-rally-pill');
    const inBossOrTrial = Boolean(state.world.sword_tomb?.active_battle || state.world.endless_trial?.active);
    if (rallyPill) {
      const r = snap.rallyState || null;
      const showRally = Boolean(
        r
        && r.active
        && !inBossOrTrial
        && !state.drawerOpen
        && !state.hudHidden
        && state.moyuMode === 0
      );
      if (!showRally) {
        rallyPill.hidden = true;
      } else {
        const rName = loreText(r.name || r.label || '目标秘境');
        const dist = Math.max(0, Math.round(Number(r.dist ?? r.distance ?? 0)));
        rallyPill.classList.toggle('is-squad', Boolean(r.squadRally));
        setTextIfChanged('web-rally-txt', `御剑寻路 → 【${rName}】 · 距 ${dist}丈`);
        rallyPill.hidden = false;
      }
    }

    // 顶部居中野外目标妖物血条（优先显示手动锁定目标，含五行徽章、剑印与解除按钮）
    const bar = $('#web-target-bar');
    if (!bar) return;
    const inTown = Boolean(
      snap.heroInTown === true
      || (snap.heroInTown === null && (
        snap.landmark?.isTown
        || dangerInfo.code === 'safe'
        || isSafeHubName(snap.nearestLandmark)
        || snap.nearestLandmark === '升仙台'
      ))
    );
    if (inTown && state.targetLockCasting) {
      stopContinuousTargetCast(true);
    }
    // sw217: 同步当前进行中的生活采集/工坊工位与在位粒子动效；若切入新生活项目或仍在野外/别处，自动归位至主城对应采集工位
    const liveSched = state.world?.xx?.schedule || null;
    const liveSchedMode = String(liveSched?.mode || '');
    const isLifeWorkActive = (liveSchedMode === 'gather' || liveSchedMode === 'craft');
    if (isLifeWorkActive) {
      const sLbl = String(liveSched?.label || '洞府百艺');
      const liveSkillKey = resolveLifeSkillKey('', {}, sLbl, liveSched);
      BW()?.setActiveLifeWork?.({ active: Boolean(liveSkillKey), skill: liveSkillKey, label: sLbl, mode: liveSchedMode });
      const curMap = BW()?.getWorldMap?.() || state.activeWorldMap || 'fishing_village';
      const routeKey = `${curMap}:${liveSkillKey}`;
      if (
        liveSkillKey
        && !inBossOrTrial
        && !snap.rallyState?.active
        && !state.pendingTownLifeAction
        && (!inTown || state.lastRoutedLifeWorkKey !== routeKey)
      ) {
        const nowMs = Date.now();
        if (nowMs - (state.lastAutoTownReturnAt || 0) > 2200) {
          state.lastAutoTownReturnAt = nowMs;
          state.lastRoutedLifeWorkKey = routeKey;
          if (state.autoRoam) setAutoRoam(false, false);
          const stInfo = BW()?.getTownLifeStation?.(liveSkillKey);
          const hubNm = getActiveHubName();
          const dstLbl = stInfo ? `${hubNm}·${stInfo.name} · ${sLbl}` : `${hubNm} · ${sLbl}`;
          BW()?.flyToTownStation?.(liveSkillKey, { label: dstLbl, silent: inTown });
        }
      }
    } else {
      state.lastRoutedLifeWorkKey = '';
      BW()?.setActiveLifeWork?.({ active: false });
    }
    const lockedNow = (!inTown && !inBossOrTrial) ? (BW()?.getLockedTargetInfo?.() || null) : null;
    if (lockedNow) state.lockedTargetInfo = lockedNow;
    else if (!state.targetLockCasting) state.lockedTargetInfo = null;
    const tm = lockedNow || snap.targetMob || null;
    const showTarget = Boolean(
      tm
      && !inBossOrTrial
      && !inTown
      && !state.drawerOpen
      && !state.hudHidden
      && state.moyuMode === 0
      && Number(tm.hp ?? tm.maxHp ?? 0) > 0
    );
    if (!showTarget) {
      bar.hidden = true;
      bar.classList.remove('is-locked');
      return;
    }

    renderTargetBarContent(tm, dangerInfo, snap.nearestLandmark);
  }

  function resolveAreaElementKey() {
    const aid = String(state.world?.zone?.area || '');
    const prev = state.world?.xx?.combat?.area_previews?.[aid];
    if (prev?.beast_element) return prev.beast_element;
    return 'wood';
  }

  function renderTargetBarContent(tm, dangerInfo = null, nearestLandmark = '') {
    const bar = $('#web-target-bar');
    if (!bar || !tm) return;
    const mMax = Math.max(1, Number(tm.maxHp || tm.hp || 100));
    const mHp = Math.max(0, Math.min(mMax, Number(tm.hp ?? mMax)));
    const mPct = Math.max(0, Math.min(100, (mHp / mMax) * 100));
    const curTgt = currentTarget();
    const mName = loreText(tm.name || tm.label || curTgt.name || '山海妖物');
    const mRealm = String(
      tm.realmName
      || tm.realm_name
      || state.world?.target?.realm_name
      || curTgt.realmName
      || ''
    ).trim();
    const isLocked = Boolean(tm.locked || state.targetLockCasting);
    const distNum = Number(tm.dist);
    const hasDist = Number.isFinite(distNum) && distNum < 999;

    const elKey = tm.element || resolveAreaElementKey();
    const elMeta = XX_ELEMENTS_FALLBACK[elKey] || XX_ELEMENTS_FALLBACK.wood;
    const elBadge = $('#target-mob-el');
    if (elBadge && elMeta) {
      elBadge.textContent = elMeta.name;
      elBadge.style.background = elMeta.color;
      elBadge.hidden = false;
    }

    setTextIfChanged('target-mob-name', mName);
    const realmEl = $('#target-mob-realm');
    if (realmEl) {
      if (mRealm) {
        setTextIfChanged('target-mob-realm', mRealm);
        realmEl.hidden = false;
      } else {
        realmEl.hidden = true;
      }
    }

    const lockPill = $('#target-lock-pill');
    const tierEl = $('#target-mob-tier');
    const unlockBtn = $('#btn-unlock-target');
    if (lockPill) {
      if (isLocked) {
        const pillText = (state.targetLockCasting && tm.inCastRange === false)
          ? `🎯 靠近中 ${hasDist ? `${distNum.toFixed(0)}m` : ''}`
          : (state.targetLockCasting ? '🎯 锁定施法中' : '🎯 已锁定');
        setTextIfChanged('target-lock-pill', pillText.trim());
        lockPill.classList.toggle('is-casting', Boolean(state.targetLockCasting));
        lockPill.hidden = false;
      } else if (hasDist) {
        setTextIfChanged('target-lock-pill', `距 ${distNum.toFixed(1)}m`);
        lockPill.classList.remove('is-casting');
        lockPill.hidden = false;
      } else {
        lockPill.hidden = true;
      }
    }
    if (tierEl) {
      const tierTag = tm.tierTag || dangerInfo?.tierTag || nearestLandmark || '山海野外';
      setTextIfChanged('target-mob-tier', tierTag);
      tierEl.hidden = isLocked;
      tierEl.classList.toggle('is-danger', dangerInfo?.code === 'danger');
      tierEl.classList.toggle('is-deadly', dangerInfo?.code === 'deadly');
    }
    if (unlockBtn) {
      unlockBtn.hidden = !isLocked;
    }

    setTextIfChanged('target-hp-txt', `${fmtNum(mHp)} / ${fmtNum(mMax)}`);
    const fill = $('#target-hp-fill');
    if (fill) fill.style.width = mPct.toFixed(1) + '%';

    // Live 五行剑印 & approaching status
    const now = Date.now();
    const sealRemSec = Math.max(0, (Number(state.localSeal.expiresAt || 0) - now) / 1000);
    const sealElKey = sealRemSec > 0.05 ? state.localSeal.element : null;
    const sealMeta = sealElKey ? (XX_ELEMENTS_FALLBACK[sealElKey] || null) : null;
    const sealRow = $('#target-seal-row');
    const sealBadge = $('#target-seal-badge');
    const statusEl = $('#target-cast-status');
    const statusTxt = isLocked ? String(state.lockedCastStatus || '') : '';
    if (sealBadge) {
      if (sealMeta) {
        setTextIfChanged('target-seal-badge', `${sealMeta.name}印 ${sealRemSec.toFixed(1)}s`);
        sealBadge.style.background = sealMeta.color;
        sealBadge.hidden = false;
      } else {
        sealBadge.hidden = true;
      }
    }
    if (statusEl) {
      if (statusTxt) {
        setTextIfChanged('target-cast-status', statusTxt);
        statusEl.hidden = false;
      } else {
        statusEl.hidden = true;
      }
    }
    if (sealRow) {
      sealRow.hidden = !sealMeta && !statusTxt;
    }

    bar.classList.toggle('is-locked', isLocked);
    bar.hidden = false;
  }

  const NEXT_REALM_UNLOCK_NOTES = {
    1: '灵剑出世',
    2: '疾电连斩',
    3: '无垢剑体',
    4: '引气御剑',
    5: '人剑合一',
    6: '结丹凝煞',
    7: '神念万剑',
    8: '剑域成形',
    9: '鸿蒙合道',
  };

  function warpToAscensionTerrace() {
    void triggerAscension();
  }

  function openAnalyticsModal() {
    const modal = $('#analytics-modal');
    const body = $('#analytics-modal-body');
    const w = state.world;
    if (!modal || !body || !w) {
      openDrawer('cultivate');
      return;
    }
    const v = state.view || {};
    const caApi = root.CultivationAnalytics;
    const ca = caApi ? (typeof caApi.computeMetrics === 'function' ? caApi.computeMetrics(w) : caApi.compute?.(w)) : null;
    const cardHtml = caApi && typeof caApi.renderCardHtml === 'function'
      ? caApi.renderCardHtml({ world: w, view: v })
      : '';
    body.innerHTML = `
      <div class="analytics-modal-head">
        <span class="analytics-modal-title">修炼进度与效率分析</span>
        <button type="button" class="analytics-modal-close" id="btn-close-analytics" aria-label="关闭效率分析">×</button>
      </div>
      ${cardHtml}
      ${ca?.smartTip ? `
        <div class="analytics-tip-bar">
          <span class="analytics-tip-tag ${ca.smartTipAlert ? 'is-alert' : ''}">${esc(ca.smartTipTag || '建议')}</span>
          <span>${esc(ca.smartTip)}</span>
        </div>
      ` : ''}
    `;
    modal.hidden = false;
    playSwordChime('normal');
  }

  function renderBottomCultBar() {
    const bar = $('#web-bottom-cult-bar');
    const w = state.world;
    if (!bar || !w) return;
    const ab = readAbility();
    const self = w.self || {};
    const asc = w.ascension || {};
    const nxt = asc.next || null;
    const prev = w.next_realm_preview || null;
    const evo = w.sword_evolution || {};
    const cc = w.chapter_charter || null;
    const caApi = root.CultivationAnalytics;
    const ca = caApi ? (typeof caApi.computeMetrics === 'function' ? caApi.computeMetrics(w) : caApi.compute?.(w)) : null;

    const subLayer = Math.max(1, Math.min(10, Number(prev?.current_layer ?? asc.sub_layer ?? evo.sub_layer ?? 1)));
    const reqSub = Math.max(1, Number(prev?.req_layer ?? nxt?.req_sub_layer ?? 10));
    const LAYER_CN = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
    const rawRealm = String(asc.major_name || cc?.realm_name || asc.realm_name || realmByLevel(ab.lv)).replace(/·.*$/, '').replace(/境$/, '');
    const realmTag = `${rawRealm}·${LAYER_CN[subLayer - 1] || subLayer}层`;

    const exp = Math.max(0, Number(self.exp ?? state.view?.saved_ability?.exp ?? 0));
    const maxExp = Math.max(1, Number(self.max_exp ?? state.view?.saved_ability?.max_exp ?? 100));
    const isMaxed = Boolean(prev?.is_max_realm ?? asc.maxed ?? (!nxt && !prev?.next_name));
    const canAscend = !isMaxed && Boolean(prev?.can_breakthrough ?? prev?.can_attempt ?? asc.can_attempt);
    const rawPct = Math.max(0, Math.min(100, (exp / maxExp) * 100));
    const pct = (isMaxed || canAscend) ? 100 : rawPct;
    const expPerMin = Math.max(0, Math.round(Number(ca?.expPerMin ?? ((Number(w.zone?.exp_per_hour || 0)) / 60))));
    const etaTxt = isMaxed ? '已登巅峰' : canAscend ? '圆满可渡劫' : String(ca?.nextLayerEtaText || '测算中');

    const nextName = isMaxed ? '合道圆满' : String(prev?.next_name || nxt?.name || '下境');
    const shortNext = nextName.replace(/境$/, '');
    const powerNow = Math.max(0, Math.round(Number(prev?.cur_power ?? ab.power ?? 0)));
    const reqPower = Math.max(0, Math.round(Number(prev?.req_power ?? nxt?.req_power ?? 0)));
    const powerOk = isMaxed || Boolean(prev?.power_ok ?? (powerNow >= reqPower));
    const tombCleared = Math.max(0, Number(prev?.cur_tomb ?? w.sword_tomb?.cleared ?? 0));
    const reqTomb = Math.max(0, Number(prev?.req_tomb ?? nxt?.req_tomb ?? 0));
    const tombOk = isMaxed || (reqTomb <= 0) || Boolean(prev?.tomb_ok ?? (tombCleared >= reqTomb));
    const forgeLv = Math.max(0, Number(prev?.cur_forge ?? w.flying_sword?.forge_lv ?? 0));

    // 常驻极简：仅展示百分比 / 圆满，详情悬停展开
    const barTxt = (isMaxed || canAscend) ? '圆满' : `${Math.round(pct)}%`;
    const btnTxt = isMaxed
      ? '圆满'
      : canAscend
        ? '渡劫破境 ›'
        : shortNext;

    setTextIfChanged('web-bbar-realm', realmTag);
    setTextIfChanged('web-bbar-text', barTxt);
    setTextIfChanged('web-bbar-ascend-btn', btnTxt);

    const fillEl = $('#web-bbar-fill');
    if (fillEl) {
      fillEl.style.width = pct.toFixed(1) + '%';
      fillEl.classList.toggle('is-empty', pct < 1.5);
      fillEl.classList.toggle('is-ready', canAscend);
      fillEl.classList.toggle('is-near', !canAscend && pct >= 85);
    }
    const trackEl = $('#web-bbar-track');
    if (trackEl) {
      trackEl.classList.toggle('is-high-fill', canAscend || pct >= 52);
    }
    const btnEl = $('#web-bbar-ascend-btn');
    if (btnEl) {
      btnEl.classList.toggle('is-ready', canAscend);
      btnEl.dataset.canAscend = canAscend ? '1' : '0';
    }
    bar.classList.toggle('is-ascend-ready', canAscend);

    // 悬停完整修为分析弹卷
    const tipEl = $('#web-bbar-hover-tip');
    if (tipEl) {
      const thirdCond = reqTomb > 0
        ? `冢${tombOk ? '✓' : `${tombCleared}/${reqTomb}`}`
        : `剑+${forgeLv}`;
      const tipHtml = isMaxed
        ? `<div class="web-bbar-tip-main">合道圆满 · 问鼎山海${expPerMin > 0 ? ` · <b>+${fmtNum(expPerMin)}/分</b>` : ''}</div><div class="web-bbar-tip-sub">点击修为条查看修炼效率详情</div>`
        : `
          <div class="web-bbar-tip-main">修为 ${fmtNum(exp)} / ${fmtNum(maxExp)} (${pct.toFixed(1)}%)${expPerMin > 0 ? ` · <b>+${fmtNum(expPerMin)}/分</b>` : ''} · ${esc(etaTxt)}</div>
          <div class="web-bbar-tip-sub">下境 <b>${esc(nextName)}</b>（层${subLayer}/${reqSub} · 战${powerOk ? '✓' : `${fmtNum(powerNow)}/${fmtNum(reqPower)}`} · ${thirdCond}）· 点击查效率</div>
        `;
      if (state.hudCache.bbarTipHtml !== tipHtml) {
        state.hudCache.bbarTipHtml = tipHtml;
        tipEl.innerHTML = tipHtml;
      }
    }
  }

  function renderNextRealmCard() {
    const legacyCard = $('#web-next-realm-card');
    if (legacyCard) legacyCard.hidden = true;
    const host = $('#guide-next-realm-sec');
    const w = state.world;
    if (!w) return;

    const ab = readAbility();
    const asc = w.ascension || {};
    const nxt = asc.next || null;
    const prev = w.next_realm_preview || null;
    const caApi = root.CultivationAnalytics;
    const ca = caApi ? (typeof caApi.computeMetrics === 'function' ? caApi.computeMetrics(w) : caApi.compute?.(w)) : null;

    const isMaxed = Boolean(prev?.is_max_realm ?? prev?.is_maxed ?? asc.maxed ?? (!nxt && !prev?.next_name));
    const nextName = isMaxed ? '合道圆满' : String(prev?.next_name || nxt?.name || '下境');
    const shortNext = nextName.replace(/境$/, '');
    const canBreak = !isMaxed && Boolean(prev?.can_breakthrough ?? prev?.can_attempt ?? asc.can_attempt);
    const successRate = Math.max(0, Math.min(100, Math.round(Number(prev?.success_rate_pct ?? prev?.success_rate ?? prev?.base_rate ?? asc.base_rate ?? 0))));
    const subLayer = Math.max(1, Math.min(10, Number(prev?.current_layer ?? prev?.sub_layer ?? asc.sub_layer ?? w.sword_evolution?.sub_layer ?? ca?.realmLayer ?? 1)));
    const reqSub = Math.max(1, Number(prev?.req_layer ?? prev?.req_sub_layer ?? nxt?.req_sub_layer ?? 10));
    const powerNow = Math.max(0, Math.round(Number(prev?.cur_power ?? prev?.power ?? ab.power ?? 0)));
    const reqPower = Math.max(0, Math.round(Number(prev?.req_power ?? nxt?.req_power ?? 0)));
    const tombCleared = Math.max(0, Number(prev?.cur_tomb ?? prev?.tomb_cleared ?? w.sword_tomb?.cleared ?? 0));
    const reqTomb = Math.max(0, Number(prev?.req_tomb ?? nxt?.req_tomb ?? 0));
    const forgeLv = Math.max(0, Number(prev?.cur_forge ?? prev?.forge_lv ?? w.flying_sword?.forge_lv ?? ca?.forgeLv ?? 0));
    const recForge = Math.max(1, Number(prev?.rec_forge ?? 1));

    const expPct = isMaxed || ca?.isAscensionReady
      ? 100
      : Math.max(0, Math.min(100, Math.round(Number(prev?.exp_pct ?? ca?.expPct ?? 0))));
    const expPerMin = Math.max(0, Math.round(Number(ca?.expPerMin ?? 0)));
    const nextLayerEta = isMaxed
      ? '已登巅峰'
      : ca?.isAscensionReady
        ? '圆满可破'
        : String(ca?.nextLayerEtaText || '测算中');
    const forgeReady = ca?.nextForgeEtaSec === 0;

    const hpGainPct = Number(
      prev?.hp_gain_pct
      ?? prev?.hp_pct_gain
      ?? (nxt?.bonus_hp ? Math.max(12, Math.round((Number(nxt.bonus_hp) / Math.max(120, ab.maxHp)) * 100)) : 28)
    );
    const atkGainPct = Number(
      prev?.atk_gain_pct
      ?? prev?.atk_pct_gain
      ?? (nxt?.bonus_atk ? Math.max(15, Math.round((Number(nxt.bonus_atk) / Math.max(18, ab.dcMax)) * 100)) : 32)
    );
    const nextStageNum = Number(prev?.next_stage ?? nxt?.stage ?? (Number(asc.stage ?? 0) + 1));
    const rawUnlockNote = String(
      NEXT_REALM_UNLOCK_NOTES[nextStageNum]
      || prev?.next_unlock_note
      || prev?.unlock_note
      || '剑元跃升'
    );
    const unlockNote = rawUnlockNote.split(/[·，。]/)[0] || rawUnlockNote;

    const layerOk = isMaxed || Boolean(prev?.layer_ok ?? (subLayer >= reqSub));
    const powerOk = isMaxed || Boolean(prev?.power_ok ?? (powerNow >= reqPower));
    const thirdOk = isMaxed || (reqTomb > 0 ? Boolean(prev?.tomb_ok ?? (tombCleared >= reqTomb)) : forgeLv >= recForge);

    state.nextRealmSummary = {
      isMaxed, nextName, shortNext, canBreak, subLayer, reqSub, expPct,
      powerNow, reqPower, tombCleared, reqTomb, forgeLv, layerOk, powerOk, thirdOk,
    };

    if (!host) return;

    const cacheKey = [
      isMaxed ? 1 : 0, nextName, canBreak ? 1 : 0, successRate,
      subLayer, reqSub, powerNow, reqPower, tombCleared, reqTomb, forgeLv,
      expPct, expPerMin, nextLayerEta, forgeReady ? 1 : 0,
      hpGainPct, atkGainPct, unlockNote,
    ].join('|');
    if (state.hudCache.nextRealmKey === cacheKey) return;
    state.hudCache.nextRealmKey = cacheKey;

    const statusPillHtml = isMaxed
      ? '<span class="gnr-status is-maxed">圆满</span>'
      : canBreak
        ? '<span class="gnr-status is-ready">可破境</span>'
        : `<span class="gnr-status">${expPct}%</span>`;

    const thirdBadgeHtml = reqTomb > 0
      ? `<div class="gnr-req-badge ${thirdOk ? 'is-ok' : ''}"><span class="gnr-req-k">${thirdOk ? '✓' : '○'} 冢</span><span class="gnr-req-v">${tombCleared}/${reqTomb}</span></div>`
      : `<div class="gnr-req-badge ${thirdOk ? 'is-ok' : ''}"><span class="gnr-req-k">${thirdOk ? '✓' : '○'} 剑</span><span class="gnr-req-v">+${forgeLv}</span></div>`;

    const benefitLineHtml = isMaxed
      ? '合道圆满 · 问鼎山海'
      : `血<b>+${hpGainPct}%</b> · 攻<b>+${atkGainPct}%</b> · ${esc(unlockNote)}`;

    host.innerHTML = `
      <div class="gnr-head">
        <span class="gnr-title">${isMaxed ? '合道圆满' : `下境 · ${esc(nextName)}`}</span>
        ${statusPillHtml}
      </div>
      <div class="gnr-bar-track"><div class="gnr-bar-fill ${canBreak ? 'is-ready' : ''}" style="width:${expPct}%"></div></div>
      <div class="gnr-meta-line">
        <span><b>+${fmtNum(expPerMin)}/分</b> · ${esc(nextLayerEta)}</span>
        ${forgeReady ? '<span class="gnr-forge-pill">可淬剑</span>' : ''}
      </div>
      <div class="gnr-req-grid">
        <div class="gnr-req-badge ${layerOk ? 'is-ok' : ''}"><span class="gnr-req-k">${layerOk ? '✓' : '○'} 层</span><span class="gnr-req-v">${subLayer}/${reqSub}</span></div>
        <div class="gnr-req-badge ${powerOk ? 'is-ok' : ''}"><span class="gnr-req-k">${powerOk ? '✓' : '○'} 战</span><span class="gnr-req-v">${fmtNum(powerNow)}/${fmtNum(reqPower)}</span></div>
        ${thirdBadgeHtml}
      </div>
      <div class="gnr-benefit" title="${esc(isMaxed ? '合道圆满' : `血+${hpGainPct}% · 攻+${atkGainPct}% · ${unlockNote}`)}">${benefitLineHtml}</div>
      <div class="gnr-acts">
        ${canBreak
          ? '<button type="button" class="gnr-btn is-ascend" data-wnr-act="ascend">登台渡劫</button>'
          : '<button type="button" class="gnr-btn" data-wnr-act="cultivate">修行淬剑</button>'}
      </div>
    `;
  }

  /* ==========================================================================
     初临青云 · 问道序章三幕水墨叙事卷 (#intro-dialogue-modal)
     ========================================================================== */
  function introSeenStorageKey() {
    const acc = state.session?.account_id || state.session?.account || state.world?.self?.name || 'default';
    return 'swordidle_intro_seen_' + String(acc);
  }

  function readIntroSeenLocal() {
    try {
      return root.localStorage?.getItem(introSeenStorageKey()) === '1';
    } catch {
      return false;
    }
  }

  function writeIntroSeenLocal() {
    try {
      root.localStorage?.setItem(introSeenStorageKey(), '1');
    } catch {}
  }

  function clearIntroSeenLocal() {
    try {
      root.localStorage?.removeItem(introSeenStorageKey());
      root.localStorage?.removeItem('swordidle_intro_seen_default');
    } catch {}
  }

  function isIntroStoryOpen() {
    const modal = $('#intro-dialogue-modal');
    return Boolean((modal && !modal.hidden) || root.InkIntroCinema?.isPlaying?.());
  }

  // sw211: 重开新号 / 新建账号统一开局体验（清旧弹层 -> 归位墨溪渔村 -> 先播全屏水墨序幕 -> 序幕毕无缝衔拔剑仪式）
  function launchFreshOpeningSequence({ forceIntro = true } = {}) {
    if (state.moyuMode !== 0 && typeof setMoyuMode === 'function') {
      try { setMoyuMode(0); } catch {}
    }
    try { closeDrawer(); } catch {}
    try { root.InkWiki?.close?.(); } catch {}
    ['#tomb-draw-overlay', '#guide8-focus-overlay', '#web-offline-banner', '#boss-outcome-modal', '#trial-outcome-modal', '#auth-overlay'].forEach((sel) => {
      const el = $(sel);
      if (el) el.hidden = true;
    });
    try { root.WebGLCeremonies?.stopTombDraw?.(); } catch {}
    if (forceIntro) {
      clearIntroSeenLocal();
      state.introStoryDismissed = false;
      state.introStoryScene = 0;
    }
    state.drawDone = false;
    state.drawProgress = 0;
    state.g1IntroAutoPrompted = false;
    try {
      if (typeof teleportToRegion === 'function') teleportToRegion('fishing_village');
    } catch {}
    const needsIntro = forceIntro || (state.world?.intro_story?.seen === false && !state.introStoryDismissed && !readIntroSeenLocal());
    if (needsIntro) {
      if (!isIntroStoryOpen()) openIntroStory(0);
    } else if (state.world?.sword_drawn === false && !state.drawDone) {
      const tombOv = $('#tomb-draw-overlay');
      if (tombOv && tombOv.hidden) openTombDraw();
    }
  }

  function introSwordOrbSvg(variant = 'remnant') {
    const stroke = variant === 'spirit' ? '#7fc3ae' : '#e6c88a';
    const accent = variant === 'spirit' ? '#c84532' : '#d6b06a';
    return `
      <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <circle cx="20" cy="20" r="17.5" stroke="${stroke}" stroke-opacity="0.34" stroke-width="1" stroke-dasharray="4 3"/>
        <circle cx="20" cy="20" r="13.5" stroke="#f4efe5" stroke-opacity="0.14" stroke-width="0.75"/>
        <polygon points="20,4.5 23.4,12 22.4,26.8 17.6,26.8 16.6,12" fill="#f4efe5" fill-opacity="0.92" stroke="${stroke}" stroke-width="1.25" stroke-linejoin="round"/>
        <line x1="20" y1="7.5" x2="20" y2="25.8" stroke="${stroke}" stroke-width="1" stroke-opacity="0.65"/>
        <path d="M12.5 26.8 Q20 23.6 27.5 26.8 L25.5 29.6 Q20 27.8 14.5 29.6 Z" fill="${accent}" stroke="#0e0d0c" stroke-width="1"/>
        <rect x="18.6" y="29.4" width="2.8" height="5.2" rx="0.8" fill="#2c2823" stroke="${stroke}" stroke-opacity="0.45" stroke-width="0.6"/>
        <circle cx="20" cy="35.7" r="1.9" fill="${accent}"/>
      </svg>
    `;
  }

  function renderIntroStoryModal() {
    const card = $('#intro-story-card');
    if (!card) return;
    const idx = Math.max(0, Math.min(2, Number(state.introStoryScene || 0)));
    const stepNum = idx + 1;
    const chapterChops = ['壹', '贰', '叁'];
    const titles = [
      '坠落青云 · 残剑初鸣',
      '剑灵苏醒 · 锻体问道',
      '问道三步 · 启程指引',
    ];

    let stageHtml = '';
    if (idx === 0) {
      stageHtml = `
        <div class="intro-story-speaker">
          <div class="intro-story-orb">${introSwordOrbSvg('remnant')}</div>
          <div class="intro-story-speaker-meta">
            <div class="intro-speaker-badge-row">
              <span class="intro-speaker-badge">残剑</span>
              <span class="intro-scene-sub">青云仙镇 · 青石古阶</span>
            </div>
          </div>
        </div>
        <div class="intro-story-lines">
          <p class="intro-story-p">「朔风裂云，你怀抱一截灵气枯竭的古剑胚，自天穹裂隙坠落于<strong>青云仙镇</strong>青石阶前。」</p>
          <p class="intro-story-p">「旧脉已断、凡胎重起，镇外妖雾翻涌，唯独掌中古剑尚留一缕微温。」</p>
        </div>
      `;
    } else if (idx === 1) {
      stageHtml = `
        <div class="intro-story-speaker">
          <div class="intro-story-orb is-spirit">${introSwordOrbSvg('spirit')}</div>
          <div class="intro-story-speaker-meta">
            <div class="intro-speaker-badge-row">
              <span class="intro-speaker-badge is-jade">剑灵</span>
              <span class="intro-scene-sub">本命古剑 · 灵韵初醒</span>
            </div>
          </div>
        </div>
        <div class="intro-story-lines">
          <p class="intro-story-p">「……醒了？此地乃山海边缘的<strong>青云仙镇</strong>，城内禁武安宁，可静气修整。」</p>
          <p class="intro-story-p">「你如今尚在<strong>炼体初境</strong>，尚未吐纳聚气。欲重铸剑脉、登临渡劫，须先在洞府采药炼丹、吐纳修心！」</p>
        </div>
      `;
    } else {
      stageHtml = `
        <div class="intro-story-speaker">
          <div class="intro-story-orb is-spirit">${introSwordOrbSvg('spirit')}</div>
          <div class="intro-story-speaker-meta">
            <div class="intro-speaker-badge-row">
              <span class="intro-speaker-badge is-jade">问道</span>
              <span class="intro-scene-sub">从凡胎锻体至合道飞升</span>
            </div>
          </div>
        </div>
        <div class="intro-story-stamps">
          <div class="intro-stamp-card">
            <span class="intro-stamp-num">壹</span>
            <div class="intro-stamp-body">
              <div class="intro-stamp-title">出城试剑</div>
              <div class="intro-stamp-desc">启「历练」赴<strong>青竹山径</strong>，双击或按空格斩妖积修为。</div>
            </div>
          </div>
          <div class="intro-stamp-card">
            <span class="intro-stamp-num is-jade">贰</span>
            <div class="intro-stamp-body">
              <div class="intro-stamp-title">锻体塑剑</div>
              <div class="intro-stamp-desc">历经<strong>炼体至筑基</strong>，觉醒双五行剑脉、锻造本命飞剑。</div>
            </div>
          </div>
          <div class="intro-stamp-card">
            <span class="intro-stamp-num is-cinnabar">叁</span>
            <div class="intro-stamp-body">
              <div class="intro-stamp-title">开府登仙</div>
              <div class="intro-stamp-desc">渐开洞府炼丹布阵，<strong>御剑破空</strong>共讨山海妖王。</div>
            </div>
          </div>
        </div>
      `;
    }

    const strokesHtml = [0, 1, 2].map((d) => {
      const cls = d === idx ? 'is-active' : (d < idx ? 'is-done' : '');
      return `<span class="intro-dot ${cls}"></span>`;
    }).join('');

    card.dataset.scene = String(idx);
    card.innerHTML = `
      <div class="intro-story-head">
        <div class="intro-story-head-left">
          <span class="intro-story-seal" aria-hidden="true">序</span>
          <div class="intro-story-title-wrap">
            <span class="intro-story-eyebrow">初临青云 · 问道序章</span>
            <h2 class="intro-story-title">${titles[idx]}</h2>
          </div>
        </div>
        <span class="intro-story-step-pill">第 ${chapterChops[idx]} 幕 · ${stepNum} / 3</span>
      </div>
      <div class="intro-story-stage">${stageHtml}</div>
      <div class="intro-story-foot">
        <div class="intro-story-dots" aria-hidden="true">${strokesHtml}</div>
        <div class="intro-story-acts">
          <button type="button" class="intro-skip-btn" data-intro-act="skip">跳过</button>
          ${idx < 2
            ? '<button type="button" class="intro-next-btn" data-intro-act="next" data-intro-next="1">继续 ›</button>'
            : '<button type="button" class="intro-start-btn" data-intro-act="finish" data-intro-finish="1">拔剑启程 · 踏入青云</button>'}
        </div>
      </div>
    `;
  }

  function openIntroStory(sceneIdx = 0) {
    // sw212: 全屏纯黑极致电影序幕 -> 自动渐变无缝拔剑 -> 直接消融入大世界（零对话框、零「下一步」）
    if (root.InkIntroCinema && typeof root.InkIntroCinema.play === 'function') {
      if (root.InkIntroCinema.isPlaying?.()) return;
      const needSwordCommit = Boolean(state.world?.sword_drawn === false && !state.drawDone);
      root.InkIntroCinema.play({
        withSwordDraw: true,
        onSwordDrawn: () => {
          const tombOv = $('#tomb-draw-overlay');
          if (tombOv) tombOv.hidden = true;
          if (needSwordCommit || (state.world?.sword_drawn === false && !state.drawDone)) {
            state.drawDone = true;
            if (state.world) state.world.sword_drawn = true;
            void doAction('sword_draw_complete', {}, true);
          }
        },
        onComplete: () => completeIntroStory(true),
      });
      return;
    }
    const modal = $('#intro-dialogue-modal');
    if (!modal) return;
    state.introStoryScene = Math.max(0, Math.min(2, Number(sceneIdx || 0)));
    renderIntroStoryModal();
    modal.hidden = false;
    playSwordChime('normal');
  }

  const GUIDE8_STEP_SCRIPTS = {
    g1_intro: {
      chop: '初 入 山 海',
      lore: '「引仙剑已出鞘，先天八卦初转。以洞府日程蓄材炼丹、以吐纳功法增幅修为、以八卦剑脉破敌斩妖，杂根凡胎亦可步步登仙。」',
      directive: '起步路线：<strong>① 洞府采药伐木</strong> → <strong>② 开炉炼丹破境</strong> → <strong>③ 点亮引仙剑八卦、出城斩妖</strong>。点击下方按钮正式开启八步新手问道指引（左上角引导栏随时可一键直达）。',
      cta: '踏入剑途 · 开启第一步指引',
      spotSelector: null,
      controlsHtml: `
        <div class="g8f-tour-grid">
          <div class="g8f-tour-item"><strong>御剑游走 · WASD / 右键点地</strong><span>自由穿梭墨溪渔村、青云仙镇与山海荒野，点击城中坊阁直达对应功能。</span></div>
          <div class="g8f-tour-item"><strong>斩妖挂机 · 左键点怪 / 空格 / R</strong><span>点击妖兽即刻挥剑，Q / E 释绝技，按 R 开启自动巡航御敌积修为。</span></div>
          <div class="g8f-tour-item"><strong>修行成长 · 1 修行 · 2 洞府 · 3 行囊</strong><span>修行点亮引仙剑八卦盘与吐纳功法；洞府排日程采药炼丹；行囊快捷服丹穿装。</span></div>
          <div class="g8f-tour-item"><strong>摸鱼与百科 · Esc 老板键 · 8 典籍</strong><span>随时 Esc 切极简摸鱼日程，遇不解玩法随时翻阅「典籍」查攻略。</span></div>
        </div>
      `,
    },
    g2_herb: {
      chop: '第 贰 步',
      lore: '「欲炼灵丹，先寻百草。洞府灵田中生有凝露草，正是炼体期聚气丹的根本灵材。」',
      directive: '点击下方按钮进入 <strong>【洞府 → 采集 → 采药】</strong>，点选凝露草旁的 <strong>「即刻开始」</strong> 采摘 2 株即可完成。',
      cta: '立即前往 · 洞府采药',
      spotSelector: '[data-xx-gather]',
    },
    g3_wood: {
      chop: '第 叁 步',
      lore: '「炼器锻剑与引火开炉皆需良木。青云后山灵松苍劲，伐取灵松木既可蓄材，亦能提升伐木技艺。」',
      directive: '点击下方按钮进入 <strong>【洞府 → 采集 → 伐木】</strong>，点选灵松木旁的 <strong>「即刻开始」</strong> 采伐 2 根即可完成。',
      cta: '立即前往 · 采伐灵松木',
      spotSelector: '[data-xx-gather]',
    },
    g4_deposit: {
      chop: '第 肆 步',
      lore: '「随身行囊主放丹药与法宝，洞府百格灵仓则自动收纳全部采集与锻造灵材，炼丹锻器可直接取用仓中灵物。」',
      directive: '采集所得灵草与灵松木已自动直入 <strong>【行囊 → 洞府灵仓】</strong>，点击下方按钮可随时前往查验并领取本步赏赐。',
      cta: '立即前往 · 查验灵仓',
      spotSelector: '[data-bag-seg="wh"]',
    },
    g5_alchemy: {
      chop: '第 伍 步',
      lore: '「草木既备，便可开炉炼丹。聚气丹乃炼体破境之钥，需以凝露草于三昧丹炉中凝火成丹。」',
      directive: '点击下方按钮进入 <strong>【洞府 → 炼丹】</strong>，点击聚气丹旁的 <strong>「炼1炉」</strong> 炼成 1 枚聚气丹。',
      cta: '立即前往 · 开炉炼丹',
      spotSelector: '[data-xx-craft]',
    },
    g6_meditate: {
      chop: '第 陆 步',
      lore: '「灵丹既成，当服丹化气、勤修吐纳功法。吐纳功法可为全玩法修为提供全局加成，丹气充盈便可破层登阶。」',
      directive: '点击下方按钮前往 <strong>行囊服用聚气丹</strong>，或在 <strong>【修行 → 功法 / 境界】</strong> 升级吐纳决并尝试突破下一层。',
      cta: '立即前往 · 服丹破境',
      spotSelector: '[data-xx-use], [data-xx-break], [data-xx-meditate]',
    },
    g7_meridian: {
      chop: '第 柒 步',
      lore: '「剑修之本，在于本命飞剑。以灵脉淬炼五行剑脉，方可唤醒金木水火土五系本命剑诀，悬剑克敌。」',
      directive: '点击下方按钮进入 <strong>【修行 → 飞剑剑脉】</strong>，点击任意一道五行剑脉的 <strong>「觉醒」</strong> 解锁首门本命剑诀。',
      cta: '立即前往 · 觉醒剑脉',
      spotSelector: '[data-xx-awaken], [data-xx-elem-awaken]',
    },
    g8_forge_hunt: {
      chop: '第 捌 步',
      lore: '「丹成脉开，当锻利刃、出城试锋！青云仙镇四野环绕新手历练区，正是挥剑扬名之处。」',
      directive: '点击下方按钮进入 <strong>【洞府 → 锻器】</strong> 锻造一件器物，或直接出城斩妖试锋，完成八步终章！',
      cta: '立即前往 · 锻剑试锋',
      spotSelector: '[data-xx-craft]',
    },
  };

  let _g8SpotlightTimer = null;
  function applyGuide8Spotlight(selector) {
    clearTimeout(_g8SpotlightTimer);
    document.querySelectorAll('.guide8-spotlight-pulse').forEach((el) => el.classList.remove('guide8-spotlight-pulse'));
    if (!selector) return;
    setTimeout(() => {
      const target = document.querySelector(selector);
      if (!target) return;
      target.classList.add('guide8-spotlight-pulse');
      try { target.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) {}
      _g8SpotlightTimer = setTimeout(() => {
        target.classList.remove('guide8-spotlight-pulse');
      }, 6500);
    }, 120);
  }

  function closeGuide8FocusOverlay() {
    const ov = $('#guide8-focus-overlay');
    if (ov) ov.hidden = true;
    state.guide8OverlayStepId = null;
  }

  function openGuide8FocusOverlay(stepId = null) {
    const g8 = state.world?.xx?.guide8 || null;
    if (!g8 || !g8.active || g8.dismissed) {
      closeGuide8FocusOverlay();
      return;
    }
    const steps = Array.isArray(g8.steps) ? g8.steps : [];
    const curStep = (stepId ? steps.find((s) => s && s.id === stepId) : null)
      || g8.current_step
      || steps.find((s) => s && !s.claimed)
      || steps[0];
    if (!curStep) {
      closeGuide8FocusOverlay();
      return;
    }
    const ov = $('#guide8-focus-overlay');
    const stage = $('#guide8-focus-stage');
    if (!ov || !stage) return;

    const script = GUIDE8_STEP_SCRIPTS[curStep.id] || {
      chop: `第 ${curStep.no || 1} 步`,
      lore: `「${curStep.desc || '循序渐进，问道青云。'}」`,
      directive: esc(curStep.desc || '请前往指定界面完成本步修行。'),
      cta: '立即前往操作',
      spotSelector: null,
    };
    const isIntroAck = curStep.id === 'g1_intro' && !curStep.done;
    const isClaimable = Boolean(curStep.can_claim);
    const ctaText = isIntroAck
      ? script.cta
      : (isClaimable
        ? `领取本步赏赐${curStep.reward_gold > 0 ? ` (+${curStep.reward_gold}灵金)` : ''} · 进入下一步`
        : script.cta);

    const dotsHtml = steps.map((s) => {
      const cls = s.claimed ? 'is-done' : (s.id === curStep.id ? 'is-cur' : '');
      return `<span class="g8f-dot ${cls}"></span>`;
    }).join('');

    state.guide8OverlayStepId = curStep.id;
    if (curStep.id === 'g1_intro') state.g1IntroAutoPrompted = true;
    stage.innerHTML = `
      <div class="g8f-top">
        <div class="g8f-eyebrow">
          <span class="g8f-seal">${esc(script.chop)}</span>
          <span class="g8f-chapter">新手问道 · ${curStep.no || 1} / ${g8.total || 8}</span>
        </div>
        <span class="g8f-reward">${curStep.reward_gold > 0 ? `赏 +${curStep.reward_gold} 灵金` : '入门启程'}</span>
      </div>
      <h2 class="g8f-title">${esc(curStep.id === 'g1_intro' ? '初入山海 · 操作与修行指引' : (curStep.title || '踏入剑途'))}</h2>
      <p class="g8f-lore">${esc(script.lore)}</p>
      ${script.controlsHtml || ''}
      <div class="g8f-directive">
        <span class="g8f-dir-lbl">${isClaimable ? '本步已成 · 领取赏赐' : '本步操作指引'}</span>
        <p class="g8f-dir-txt">${isClaimable ? `你已完成 <strong>「${esc(curStep.title)}」</strong>（${esc(curStep.progress_text || '达成')}），点击下方按钮领赏并开启下一步指引。` : script.directive}</p>
      </div>
      <div class="g8f-prog-row">
        <div class="g8f-dots" aria-hidden="true">${dotsHtml}</div>
        <span class="g8f-status">当前进度：${esc(curStep.progress_text || '0/1')} · 累计 ${fmtNum(g8.earned_reward || 0)}/${fmtNum(g8.total_reward || 500)} 灵金</span>
      </div>
      <div class="g8f-acts">
        <div class="g8f-sub-acts">
          <button type="button" class="g8f-link-btn" data-g8f-act="later">稍后再看</button>
          <button type="button" class="g8f-link-btn" data-g8f-act="skip">跳过全部指引</button>
        </div>
        <button type="button" class="g8f-cta-btn" data-g8f-act="${isIntroAck ? 'ack' : (isClaimable ? 'claim' : 'go')}" data-g8f-step="${esc(curStep.id)}">${esc(ctaText)}</button>
      </div>
    `;
    ov.hidden = false;
    playSwordChime('normal');
  }

  function openTownTourOverlay(pageIdx = 0) {
    const ov = $('#guide8-focus-overlay');
    const stage = $('#guide8-focus-stage');
    if (!ov || !stage) return;
    const idx = Math.max(0, Math.min(2, Number(pageIdx || 0)));
    const curStage = getCurrentRealmStage();
    const terraces = root.InkAscension.sites;
    const myTerrace = terraces.find((t) => curStage >= t.minStage && curStage <= t.maxStage) || terraces[0];

    const pages = [
      {
        chop: '城坊 · 壹',
        badge: '3倍扩建 · 青云十二坊',
        title: '青云仙镇 · 十二坊市全览',
        lore: '「青云仙镇已向四方扩建三倍（安全结界延展至 40 丈），内城试剑广场环列四阁，外城长街增设八座百艺与商贸坊阁，点击城中任意建筑即可直达对应功用！」',
        bodyHtml: `
          <div class="g8f-tour-grid">
            <div class="g8f-tour-item"><strong>青云交易行（东南坊）</strong><span>灵金购入灵草/矿石/朱砂/丹符，寄售余材换金</span></div>
            <div class="g8f-tour-item"><strong>百艺锻造坊 & 灵膳坊</strong><span>分别直达洞府【锻器】与【灵膳】工坊</span></div>
            <div class="g8f-tour-item"><strong>灵药百草园 & 青云灵仓</strong><span>直达【采药仙田】与【百格灵仓】</span></div>
            <div class="g8f-tour-item"><strong>剑令堂 · 藏经楼 · 演武台</strong><span>直达每日剑令悬赏、山海剑藏录与飞剑剑脉</span></div>
          </div>
        `,
        ctaLabel: '下一卷 · 青云交易行 ›',
        ctaAct: 'tour-next',
        ctaVal: '1',
      },
      {
        chop: '城坊 · 贰',
        badge: '坊市买卖 · 灵金流通',
        title: '青云交易行 · 买卖与寄售',
        lore: '「行走山海难免偶缺灵材或急需鉴宝符。步入东南街的【青云交易行】（或打开行囊→交易行分页），随时以灵金速购紧缺灵材，亦可一键寄售行囊多余灵物变现！」',
        bodyHtml: `
          <div class="g8f-directive">
            <span class="g8f-dir-lbl">坊市交易操作指引</span>
            <p class="g8f-dir-txt">1. <strong>坊市购入</strong>：消耗灵金采购灵草、灵松木、赤铜/精铁矿、朱砂、青铜锭、鉴宝符与护器符。<br>2. <strong>寄售变现</strong>：行囊内未锁定灵物可在交易行一键出售换取灵金；珍稀灵物可先点「锁定」防误售。</p>
          </div>
        `,
        ctaLabel: '立即前往 · 青云交易行',
        ctaAct: 'tour-market',
        ctaVal: 'market',
      },
      {
        chop: '升仙 · 叁',
        badge: '十境分域 · 天雷问道',
        title: '山海升仙台 · 十境接引谱',
        lore: '按当前境界登台，御剑过桥，点亮两仪阵眼。修为未满时可试演，渡劫境可重温终劫。',
        bodyHtml: `
          <div class="g8f-terrace-list" style="max-height:36vh;overflow-y:auto">
            ${terraces.map((t) => {
              const isMine = t.id === myTerrace.id;
              return `
                <div class="g8f-terrace-row ${isMine ? 'is-mine' : ''}">
                  <div class="g8f-terrace-info">
                    <strong>${esc(t.name)} ${isMine ? '<em>当前适用</em>' : ''}</strong>
                    <span>${esc(t.region)} · ${esc(t.sub)}</span>
                  </div>
                  <button type="button" class="g8f-mini-warp" data-g8f-act="tour-terrace" data-g8f-val="${esc(t.id)}" ${t.stage>curStage?'disabled':''}>${t.stage>curStage?'未至'+t.realm:'登台'}</button>
                </div>
              `;
            }).join('')}
          </div>
        `,
        ctaLabel: `前往当前阶位 · ${myTerrace.name}`,
        ctaAct: 'tour-terrace',
        ctaVal: myTerrace.id,
      },
    ];
    const p = pages[idx];
    const dotsHtml = [0, 1, 2].map((d) => `<span class="g8f-dot ${d === idx ? 'is-cur' : (d < idx ? 'is-done' : '')}"></span>`).join('');
    state.guide8OverlayStepId = null;
    stage.innerHTML = `
      <div class="g8f-top">
        <div class="g8f-eyebrow">
          <span class="g8f-seal">${esc(p.chop)}</span>
          <span class="g8f-chapter">${esc(p.badge)}</span>
        </div>
        <span class="g8f-reward">第 ${idx + 1} / 3 卷</span>
      </div>
      <h2 class="g8f-title">${esc(p.title)}</h2>
      <p class="g8f-lore">${esc(p.lore)}</p>
      ${p.bodyHtml}
      <div class="g8f-prog-row">
        <div class="g8f-dots" aria-hidden="true">${dotsHtml}</div>
        <span class="g8f-status">${idx < 2 ? '可点击下方切换或直接体验' : '当前与过往境界均可登台'}</span>
      </div>
      <div class="g8f-acts">
        <div class="g8f-sub-acts">
          ${idx > 0 ? `<button type="button" class="g8f-link-btn" data-g8f-act="tour-next" data-g8f-val="${idx - 1}">‹ 上一卷</button>` : ''}
          ${idx < 2 ? `<button type="button" class="g8f-link-btn" data-g8f-act="tour-next" data-g8f-val="${idx + 1}">翻阅下卷 ›</button>` : ''}
          <button type="button" class="g8f-link-btn" data-g8f-act="later">关闭</button>
        </div>
        <button type="button" class="g8f-cta-btn" data-g8f-act="${esc(p.ctaAct)}" data-g8f-val="${esc(p.ctaVal)}">${esc(p.ctaLabel)}</button>
      </div>
    `;
    ov.hidden = false;
    playSwordChime('normal');
  }

  function completeIntroStory(markBackend = true) {
    const modal = $('#intro-dialogue-modal');
    if (modal) modal.hidden = true;
    state.introStoryDismissed = true;
    writeIntroSeenLocal();
    const needsMark = Boolean(markBackend && state.world?.intro_story?.seen === false);
    if (state.world?.intro_story) state.world.intro_story.seen = true;
    if (needsMark) {
      void doAction('mark_intro_seen', { seen: true }, true);
    }
    if (state.world?.sword_drawn === false && !state.drawDone && state.moyuMode === 0) {
      const ov = $('#tomb-draw-overlay');
      if (ov && ov.hidden) openTombDraw();
    } else if (!opts.skipGuideModal && state.world?.xx?.guide8?.active && !state.world?.xx?.guide8?.dismissed && state.moyuMode === 0) {
      const g8Cur = state.world.xx.guide8.current_step;
      if (g8Cur && !g8Cur.done) {
        openGuide8FocusOverlay(g8Cur.id);
      } else {
        openGuide8FocusOverlay('g1_intro');
      }
    } else if (isFreshAccount(state.world)) {
      spiritSay('引仙剑已出鞘，先天八卦初转。');
    }
  }

  function handleCharterAction(actionRaw) {
    const act = String(actionRaw || '').trim();
    if (!act) return;
    if (act === 'claim_stage_task') {
      const st = state.world?.stage_task || state.world?.progression?.stage_task;
      if (st && (st.ready || st.can_claim) && st.id) {
        void doAction('stage_task_claim', { task_id: st.id }).then((res) => {
          if (res) {
            triggerSpiritBurstFx();
            playSwordChime('victory');
          }
        });
      }
      return;
    }
    if (act.startsWith('travel:')) {
      const biomeId = act.slice('travel:'.length).trim().toLowerCase();
      closeDrawer();
      dismissOfflineBanner(true);
      const areas = Array.isArray(state.world?.zone?.areas) ? state.world.zone.areas : [];
      const matchingArea = areas.find((a) => {
        if (a.unlocked === false) return false;
        const drop = resolveAreaGearDrop(a);
        return String(a.biome_id || '').toLowerCase() === biomeId || drop.biome_id === biomeId || drop.set_id === biomeId;
      });
      if (matchingArea) {
        void doAction('zone_area', { area: matchingArea.id }, true);
      }
      const bw = BW();
      if (bw && typeof bw.flyToRegionRally === 'function') {
        bw.flyToRegionRally(biomeId, { label: '', squadRally: false });
      } else {
        teleportToRegion(biomeId);
        setAutoRoam(true, false);
      }
      playSwordChime('dash');
      return;
    }
    if (act === 'ascend' || act === 'terrace') {
      if (!isFeatureUnlocked('cultivate')) {
        playSwordChime('normal');
        toast(getUnlockHint('cultivate'));
        return;
      }
      closeDrawer();
      dismissOfflineBanner(true);
      warpToAscensionTerrace();
      return;
    }
    if (act === 'school' || act === 'talent') {
      if (!isSchoolUnlocked(state.world)) {
        playSwordChime('normal');
        toast(getUnlockHint('sword_school'));
        return;
      }
      openTalentModal(false);
      return;
    }
    if (act === 'squad' || act === 'adventure_squad') {
      if (!isFeatureUnlocked('squad')) {
        playSwordChime('normal');
        toast(getUnlockHint('squad'));
        return;
      }
      state.adventureMode = 'squad';
      openDrawer('adventure');
      renderDrawer(true);
      return;
    }
    if (act === 'tomb' || act === 'boss' || act === 'adventure_solo' || act === 'adventure') {
      state.adventureMode = 'solo';
      openDrawer('adventure');
      renderDrawer(true);
      return;
    }
    if (act === 'forge' || act === 'sword' || act === 'cultivate') {
      openDrawer('cultivate');
      return;
    }
    if (act.startsWith('drawer:')) {
      const parts = act.split(':');
      const dId = parts[1] || 'cultivate';
      const sub = parts[2] || '';
      if (dId === 'adventure' && sub === 'squad') {
        if (!isFeatureUnlocked('squad')) {
          playSwordChime('normal');
          toast(getUnlockHint('squad'));
          return;
        }
        state.adventureMode = 'squad';
      } else if (dId === 'adventure') {
        state.adventureMode = 'solo';
      } else if (dId === 'dongfu' && sub && ['herbs', 'alchemy', 'craft', 'scripture'].includes(sub)) {
        state.dongfuSeg = sub;
      }
      openDrawer(dId);
      renderDrawer(true);
      return;
    }
    openDrawer(act);
  }

  function navigateGuide8Step(stepId) {
    const id = String(stepId || '');
    if (id === 'g1_intro') {
      void doAction('xx_guide8_ack', {}).then((res) => {
        if (res) {
          playSwordChime('victory');
          state.guideCacheKey = '';
          renderGuideCard();
        }
      });
      return;
    }
    if (id === 'g2_herb') {
      state.dongfuSeg = 'gather';
      state.gatherSkillFilter = 'herb';
      openDrawer('dongfu');
      renderDrawer(true);
      return;
    }
    if (id === 'g3_wood') {
      state.dongfuSeg = 'gather';
      state.gatherSkillFilter = 'wood';
      openDrawer('dongfu');
      renderDrawer(true);
      return;
    }
    if (id === 'g4_deposit') {
      state.bagSeg = 'wh';
      openDrawer('bag');
      renderDrawer(true);
      return;
    }
    if (id === 'g5_alchemy') {
      state.dongfuSeg = 'alchemy';
      openDrawer('dongfu');
      renderDrawer(true);
      return;
    }
    if (id === 'g6_meditate') {
      const xx = state.world?.xx || {};
      const hasPill = [...(xx.inventory?.items || []), ...(xx.warehouse?.items || [])].some((it) => it.cat === 'pill_cult' && Number(it.qty || 0) > 0);
      if (hasPill) {
        state.bagSeg = (xx.inventory?.items || []).some((it) => it.cat === 'pill_cult' && Number(it.qty || 0) > 0) ? 'inv' : 'wh';
        openDrawer('bag');
      } else {
        state.cultivateSeg = 'realm';
        openDrawer('cultivate');
      }
      renderDrawer(true);
      return;
    }
    if (id === 'g7_meridian') {
      state.cultivateSeg = 'elements';
      openDrawer('cultivate');
      renderDrawer(true);
      return;
    }
    if (id === 'g8_forge_hunt') {
      state.dongfuSeg = 'forge';
      openDrawer('dongfu');
      renderDrawer(true);
      return;
    }
    openDrawer('adventure');
  }

  function renderGuideCard() {
    const strip = $('#guide-strip');
    if (!strip) return;
    const w = state.world || {};
    const g8 = w.xx?.guide8 || null;
    const g = w.guide || null;
    const cc = w.chapter_charter || null;
    const sealEl = $('#guide-seal');
    const primaryEl = $('#guide-primary-txt');
    const quickBtn = $('#btn-guide-quick');

    // 最高优先级：《新手问道 · 八步入门》（xx.guide8）
    if (state.moyuMode === 0 && g8 && g8.active && !g8.dismissed) {
      const steps = Array.isArray(g8.steps) ? g8.steps : [];
      const curStep = g8.current_step || steps.find((s) => s && !s.claimed) || steps[0] || null;
      const anyClaimable = steps.some((s) => s && s.can_claim);
      const isIntroAck = Boolean(curStep && curStep.id === 'g1_intro' && !curStep.done);
      const key = JSON.stringify([
        'guide8',
        g8.completed_count,
        g8.earned_reward,
        g8.total_reward,
        curStep ? [curStep.id, curStep.no, curStep.progress_text, curStep.done ? 1 : 0, curStep.can_claim ? 1 : 0] : null,
        steps.map((s) => [s.id, s.done ? 1 : 0, s.claimed ? 1 : 0, s.can_claim ? 1 : 0, s.progress_text]),
      ]);
      strip.hidden = false;
      strip.classList.add('is-charter', 'is-guide8');
      strip.classList.toggle('is-claimable', anyClaimable || isIntroAck);
      strip.classList.remove('is-break-ready');
      if (state.guideCacheKey === key) return;
      state.guideCacheKey = key;

      if (curStep) {
        if (sealEl) sealEl.textContent = curStep.can_claim ? '领' : String(curStep.no || 1);
        if (primaryEl) {
          primaryEl.textContent = `${curStep.no}/${g8.total || 8} ${curStep.title} · ${curStep.progress_text || ''}`;
        }
        if (quickBtn) {
          if (isIntroAck) {
            quickBtn.textContent = '开始入门';
            quickBtn.classList.add('is-cinnabar');
            state.guide8Action = { kind: 'ack', step_id: curStep.id };
          } else if (curStep.can_claim) {
            quickBtn.textContent = curStep.reward_gold > 0 ? `领赏 +${curStep.reward_gold}金` : '领赏';
            quickBtn.classList.add('is-cinnabar');
            state.guide8Action = { kind: 'claim', step_id: curStep.id };
          } else {
            quickBtn.textContent = '前往';
            quickBtn.classList.remove('is-cinnabar');
            state.guide8Action = { kind: 'go', step_id: curStep.id };
          }
        }
        state.guideQuickAction = 'guide8_quick';
      }

      const cardTitleEl = $('#guide-card-title');
      if (cardTitleEl) cardTitleEl.textContent = '新手问道';
      const progEl = $('#guide-prog-txt');
      if (progEl) {
        progEl.hidden = false;
        progEl.textContent = `${g8.completed_count || 0}/${g8.total || 8}`;
      }
      const rewardEl = $('#guide-reward-pill');
      if (rewardEl) {
        rewardEl.hidden = false;
        rewardEl.textContent = `${fmtNum(g8.earned_reward || 0)}/${fmtNum(g8.total_reward || 500)}灵金`;
      }
      const claimBtn = $('#charter-claim-banner');
      if (claimBtn) claimBtn.hidden = true;
      const routesEl = $('#guide-routes');
      if (routesEl) routesEl.hidden = true;
      const legacyRow = $('#guide-legacy-row');
      if (legacyRow) legacyRow.hidden = true;
      const dotsEl = $('#guide-dots');
      if (dotsEl) dotsEl.hidden = true;
      const nextEl = $('#charter-next-unlock');
      if (nextEl) nextEl.hidden = true;

      const listEl = $('#charter-goals-list');
      if (listEl) {
        listEl.hidden = false;
        listEl.innerHTML = `
          <div class="xx-g8-list">
            ${steps.map((s) => {
              const isCur = curStep && curStep.id === s.id;
              const isIntro = s.id === 'g1_intro' && !s.done;
              let actHtml = '';
              if (s.claimed) {
                actHtml = '<span class="xx-g8-done-tag">已领 ✓</span>';
              } else if (isIntro) {
                actHtml = `<button type="button" class="xx-g8-btn is-claim" data-g8-ack="1">开始入门</button>`;
              } else if (s.can_claim) {
                actHtml = `<button type="button" class="xx-g8-btn is-claim" data-g8-claim="${esc(s.id)}">领赏${s.reward_gold > 0 ? `+${s.reward_gold}` : ''}</button>`;
              } else {
                actHtml = `<button type="button" class="xx-g8-btn" data-g8-go="${esc(s.id)}">前往</button>`;
              }
              return `
                <div class="xx-g8-row ${s.claimed ? 'is-claimed' : ''} ${isCur ? 'is-cur' : ''} ${s.can_claim ? 'is-claimable' : ''}" title="${esc(s.desc || '')}">
                  <span class="xx-g8-no">${s.claimed ? '✓' : s.no}</span>
                  <div class="xx-g8-info">
                    <div class="xx-g8-top">
                      <span class="xx-g8-title">${esc(s.title)}</span>
                      <span class="xx-g8-meta">${s.reward_gold > 0 ? `+${s.reward_gold}金` : '入门'} · ${esc(s.progress_text || '')}</span>
                    </div>
                    ${isCur && s.desc ? `<div class="xx-g8-desc">${esc(s.desc)}</div>` : ''}
                  </div>
                  ${actHtml}
                </div>
              `;
            }).join('')}
          </div>
          <div class="xx-g8-foot">
            <span>八步总赏 <b>${fmtNum(g8.earned_reward || 0)}/${fmtNum(g8.total_reward || 500)}</b> 灵金</span>
            <div style="display:inline-flex;gap:8px;align-items:center;">
              <button type="button" class="xx-g8-skip-btn" data-g8-tour="0">城坊导览</button>
              <button type="button" class="xx-g8-skip-btn" data-g8-focus="1">黑幕指引</button>
              <button type="button" class="xx-g8-skip-btn" data-g8-skip="1">跳过入门</button>
            </div>
          </div>
        `;
      }
      return;
    }

    strip.classList.remove('is-guide8');
    const dismissed = Boolean(g?.dismissed);
    if (state.moyuMode !== 0 || dismissed) {
      strip.hidden = true;
      state.guideCacheKey = 'hidden';
      return;
    }

    const nr = state.nextRealmSummary || null;

    // 优先使用新版「问道章程」统一目标条（常驻一行 + 悬停展开完整章程与下境突破）
    if (cc && typeof cc === 'object' && Array.isArray(cc.goals) && cc.goals.length) {
      const st = w.stage_task || w.progression?.stage_task || null;
      const stReady = Boolean(st && (st.title || st.name) && (st.ready || st.can_claim));
      const goals = cc.goals.slice(0, 3);
      const nu = cc.next_unlock || null;
      const canBreak = Boolean(nr?.canBreak);
      const key = JSON.stringify([
        'charter',
        cc.chapter_no,
        cc.chapter_name,
        stReady ? (st.id || st.title || '1') : '',
        canBreak ? 1 : 0,
        nr ? [nr.shortNext, nr.subLayer, nr.reqSub] : null,
        goals.map((it) => [it.kind, it.label, it.current, it.target, it.done ? 1 : 0, it.cta_label, it.action]),
        nu ? [nu.realm_name, nu.title] : null,
      ]);
      strip.hidden = false;
      strip.classList.add('is-charter');
      strip.classList.toggle('is-claimable', stReady);
      strip.classList.toggle('is-break-ready', !stReady && canBreak);
      if (state.guideCacheKey === key) return;
      state.guideCacheKey = key;

      // 计算常驻单行主目标（领奖 > 破境 > 首条未完成章程目标）
      const primaryGoal = goals.find((it) => !(it.done || Number(it.current || 0) >= Math.max(1, Number(it.target || 1)))) || goals[goals.length - 1];
      if (stReady) {
        if (sealEl) sealEl.textContent = '领';
        if (primaryEl) primaryEl.textContent = loreText(st.title || st.name || '阶段赏格已成');
        if (quickBtn) {
          quickBtn.textContent = '领取';
          quickBtn.classList.add('is-cinnabar');
        }
        state.guideQuickAction = 'claim_stage_task';
      } else if (canBreak) {
        if (sealEl) sealEl.textContent = '破';
        if (primaryEl) primaryEl.textContent = `晋升·${nr?.shortNext || '下境'} 可渡劫`;
        if (quickBtn) {
          quickBtn.textContent = '破境';
          quickBtn.classList.add('is-cinnabar');
        }
        state.guideQuickAction = 'ascend';
      } else {
        const gCur = Math.max(0, Number(primaryGoal?.current || 0));
        const gTgt = Math.max(1, Number(primaryGoal?.target || 1));
        const gDone = Boolean(primaryGoal?.done || gCur >= gTgt);
        const rawLbl = String(primaryGoal?.title || primaryGoal?.label || '问道修行').replace(/^【[^】]+】\s*/, '');
        const progSuffix = (!gDone && gTgt > 1) ? ` ${fmtNum(gCur)}/${fmtNum(gTgt)}` : '';
        if (sealEl) sealEl.textContent = (primaryGoal?.kind === 'milestone' || primaryGoal?.kind === '阶段终考') ? '破' : '章';
        if (primaryEl) primaryEl.textContent = `${rawLbl}${progSuffix}`;
        if (quickBtn) {
          quickBtn.textContent = String(primaryGoal?.cta_label || '前往').slice(0, 4);
          quickBtn.classList.toggle('is-cinnabar', primaryGoal?.kind === 'milestone' || primaryGoal?.kind === '阶段终考');
        }
        state.guideQuickAction = String(primaryGoal?.action || 'cultivate');
      }

      const cardTitleEl = $('#guide-card-title');
      if (cardTitleEl) cardTitleEl.textContent = String(cc.chapter_name || '问道章程');
      const progEl = $('#guide-prog-txt');
      if (progEl) progEl.hidden = true;
      const rewardEl = $('#guide-reward-pill');
      if (rewardEl) rewardEl.hidden = true;
      const routesEl = $('#guide-routes');
      if (routesEl) routesEl.hidden = true;
      const legacyRow = $('#guide-legacy-row');
      if (legacyRow) legacyRow.hidden = true;
      const dotsEl = $('#guide-dots');
      if (dotsEl) dotsEl.hidden = true;

      const claimBtn = $('#charter-claim-banner');
      if (claimBtn) {
        claimBtn.hidden = !stReady;
        if (stReady) {
          setTextIfChanged('charter-claim-txt', loreText(st.title || st.name || '阶段目标已成'));
        }
      }

      const KIND_MAP = {
        short: { chop: '短', cls: 'is-short' },
        mid: { chop: '中', cls: 'is-mid' },
        milestone: { chop: '破', cls: 'is-milestone' },
        '短目标': { chop: '短', cls: 'is-short' },
        '中目标': { chop: '中', cls: 'is-mid' },
        '阶段终考': { chop: '破', cls: 'is-milestone' },
      };
      const listEl = $('#charter-goals-list');
      if (listEl) {
        listEl.hidden = false;
        listEl.innerHTML = goals.map((goal) => {
          const km = KIND_MAP[String(goal.kind || 'short')] || KIND_MAP.short;
          const isMilestone = goal.kind === 'milestone' || goal.kind === '阶段终考';
          const cur = Math.max(0, Number(goal.current || 0));
          const tgt = Math.max(1, Number(goal.target || 1));
          const done = Boolean(goal.done || cur >= tgt);
          const pct = done ? 100 : Math.max(0, Math.min(100, Math.round((cur / tgt) * 100)));
          const lblTxt = String(goal.title || goal.label || '问道目标');
          const ctaLbl = String(goal.cta_label || (done ? '已成' : '前往'));
          const act = String(goal.action || '');
          const cntTxt = done ? '✓' : `${fmtNum(cur)}/${fmtNum(tgt)}`;
          return `
            <div class="charter-goal-row ${km.cls} ${done ? 'is-done' : ''}">
              <span class="charter-kind-chop ${km.cls}" aria-hidden="true">${km.chop}</span>
              <div class="charter-goal-body">
                <div class="charter-goal-top">
                  <span class="charter-goal-lbl" title="${esc(lblTxt)}">${esc(lblTxt)}</span>
                  <span class="charter-goal-cnt">${esc(cntTxt)}</span>
                </div>
                <div class="charter-mini-bar"><div class="charter-mini-fill" style="width:${pct}%"></div></div>
              </div>
              ${act ? `<button type="button" class="charter-goal-cta ${isMilestone ? 'is-milestone-cta' : ''}" data-charter-action="${esc(act)}">${esc(ctaLbl)}</button>` : ''}
            </div>
          `;
        }).join('');
      }

      const nextEl = $('#charter-next-unlock');
      if (nextEl) {
        if (nu && (nu.realm_name || nu.title)) {
          nextEl.hidden = false;
          nextEl.innerHTML = `下境解锁：<strong>${esc(nu.realm_name || '下境')}</strong> → ${esc(nu.title || nu.desc || '')}`;
          nextEl.title = String(nu.desc || nu.title || '');
        } else {
          nextEl.hidden = true;
        }
      }
      return;
    }

    // 兜底：兼容旧版六步问道指引
    strip.classList.remove('is-charter');
    const claimBtn = $('#charter-claim-banner');
    if (claimBtn) claimBtn.hidden = true;
    const listEl = $('#charter-goals-list');
    if (listEl) listEl.hidden = true;
    const nextEl = $('#charter-next-unlock');
    if (nextEl) nextEl.hidden = true;
    const legacyRow = $('#guide-legacy-row');
    if (legacyRow) legacyRow.hidden = false;
    const dotsElWrap = $('#guide-dots');
    if (dotsElWrap) dotsElWrap.hidden = false;
    const progElWrap = $('#guide-prog-txt');
    if (progElWrap) progElWrap.hidden = false;

    const steps = Array.isArray(g?.steps) ? g.steps : [];
    const shouldShow = Boolean(g && !dismissed && steps.length && state.moyuMode === 0);
    if (!shouldShow) {
      strip.hidden = true;
      state.guideCacheKey = 'hidden';
      return;
    }

    const total = Math.max(1, Number(g.total_steps || steps.length));
    const completed = Number(g.completed_count ?? steps.filter((s) => s && s.done).length);
    const claimableIdx = steps.findIndex((s) => s && s.can_claim);
    const firstUndoneIdx = steps.findIndex((s) => s && !s.done);
    const activeIdx = claimableIdx >= 0
      ? claimableIdx
      : (firstUndoneIdx >= 0 ? firstUndoneIdx : Math.max(0, Math.min(steps.length - 1, Number(g.active_step ?? steps.length - 1))));
    const curStep = steps[activeIdx] || steps[steps.length - 1];
    const allDone = completed >= total && claimableIdx < 0;
    const canClaim = Boolean(!allDone && curStep?.can_claim);
    const rewardGold = Math.max(0, Number(curStep?.reward_gold || 0));
    const stepNo = allDone ? total : Math.min(total, activeIdx + 1);
    const key = `${stepNo}/${total}|${completed}|${curStep?.id || ''}|${curStep?.done ? 1 : 0}|${canClaim ? 1 : 0}|${rewardGold}`;
    strip.hidden = false;
    strip.classList.toggle('is-claimable', canClaim);
    strip.classList.toggle('is-break-ready', !canClaim && Boolean(nr?.canBreak));
    if (state.guideCacheKey === key) return;
    state.guideCacheKey = key;

    const shortObj = GUIDE_CONCISE_OBJECTIVES[curStep?.id] || String(curStep?.title || '出城试剑').split('·')[0].trim();
    if (sealEl) sealEl.textContent = canClaim ? '领' : (nr?.canBreak ? '破' : '章');
    if (primaryEl) primaryEl.textContent = allDone ? '六步初成 · 剑指山海' : shortObj;
    if (quickBtn) {
      quickBtn.textContent = allDone ? '收起' : (canClaim ? '领取' : '前往');
      quickBtn.classList.toggle('is-cinnabar', canClaim);
    }
    state.guideQuickAction = 'legacy_go';

    const cardTitleEl = $('#guide-card-title');
    if (cardTitleEl) cardTitleEl.textContent = '问道指引';

    const progEl = $('#guide-prog-txt');
    if (progEl) progEl.textContent = `${stepNo}/${total}`;

    const rewardEl = $('#guide-reward-pill');
    if (rewardEl) {
      if (!allDone && rewardGold > 0) {
        rewardEl.hidden = false;
        rewardEl.textContent = `+${fmtNum(rewardGold)}金`;
      } else {
        rewardEl.hidden = true;
      }
    }

    const routesEl = $('#guide-routes');
    if (routesEl) routesEl.hidden = true;

    const titleEl = $('#guide-step-title');
    const descEl = $('#guide-step-desc');
    const goBtn = $('#btn-guide-go');
    if (descEl) descEl.hidden = true;
    if (allDone) {
      if (titleEl) titleEl.textContent = '✦ 六步初成 · 剑指山海';
      if (goBtn) {
        goBtn.textContent = '收起';
        goBtn.classList.remove('is-claimable');
      }
      state.guideTarget = 'dismiss';
      state.guideClaimStepId = null;
    } else if (canClaim) {
      if (titleEl) titleEl.textContent = shortObj;
      if (goBtn) {
        goBtn.textContent = '领赏';
        goBtn.classList.add('is-claimable');
      }
      state.guideTarget = 'claim';
      state.guideClaimStepId = curStep?.id || null;
    } else {
      if (titleEl) titleEl.textContent = shortObj;
      if (goBtn) {
        goBtn.textContent = '前往';
        goBtn.classList.remove('is-claimable');
      }
      state.guideTarget = curStep?.target || 'adventure_solo';
      state.guideClaimStepId = null;
    }

    const routeFocus = String(curStep?.route || '');
    $$('#guide-routes .web-guide-route').forEach((el) => {
      const r = el.dataset.guideRoute || '';
      const active = !allDone && (
        routeFocus === r
        || routeFocus === '双线加速'
        || (r === '境界路线' && /历练|组队|洞府|境界/.test(routeFocus))
      );
      el.classList.toggle('is-focus', active);
    });

    const dotsEl = $('#guide-dots');
    if (dotsEl) {
      dotsEl.innerHTML = steps.map((s, idx) => {
        const cls = (s?.done && !s?.can_claim) ? 'is-done' : (idx === activeIdx && !allDone ? 'is-cur' : '');
        return `<span class="web-guide-dot ${cls}"></span>`;
      }).join('');
    }
  }

  /* ==========================================================================
     9. 两级摸鱼隐身系统 (Level 0 / Level 1 / Level 2)
     ========================================================================== */
  function clearMovementInputs() {
    state.keys.clear();
    state.rightHolding = false;
    state.leftWalking = false;
    stopLeftHoldSlash();
    BW()?.setMoveInput?.(0, 0);
  }

  function stopStealthFarmHeartbeat() {
    if (state.stealthFarmTimer) {
      clearInterval(state.stealthFarmTimer);
      state.stealthFarmTimer = null;
    }
  }

  function formatBossClock(d = new Date()) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  function formatBossSec(sec) {
    const s = Math.max(0, Math.round(Number(sec || 0)));
    if (s <= 0) return '即将产出';
    if (s < 60) return `${s}秒`;
    const m = Math.floor(s / 60);
    const r = s % 60;
    return r > 0 ? `${m}分${r}秒` : `${m}分`;
  }

  function renderBossKey() {
    const ov = $('#boss-key-overlay');
    const w = state.world;
    setTextIfChanged('bk-sync-time', `同步于 ${formatBossClock()}`);
    if (!ov || !w) return;

    const v = state.view || {};
    const self = w.self || {};
    const growth = w.growth || {};
    const ab = readAbility();
    const asc = w.ascension || {};
    const prev = w.next_realm_preview || null;
    const caApi = root.CultivationAnalytics;
    const ca = caApi ? (typeof caApi.computeMetrics === 'function' ? caApi.computeMetrics(w) : caApi.compute?.(w)) : null;

    const heroName = self.name || v.character || v.name || '无名剑修';
    const realm = asc.realm_name || realmByLevel(ab.lv);
    const powerTxt = fmtNum(ab.power);
    const gold = Number(v.currencies?.gold ?? growth.gold ?? self.gold ?? 0);
    const goldTxt = fmtNum(gold);
    const spiritNow = Number(w.flying_sword?.spirit ?? 0);
    const forgeLv = Number(w.flying_sword?.forge_lv ?? 0);

    setTextIfChanged('bk-hero-name', heroName);

    // 1. 项目阶段（境界与修为）
    const isMaxed = Boolean(prev?.is_max_realm ?? prev?.is_maxed ?? asc.maxed ?? (!asc.next && !prev?.next_name));
    const nextName = isMaxed ? '合道圆满' : String(prev?.next_name || asc.next?.name || '下境');
    const exp = Number(self.exp ?? v.saved_ability?.exp ?? 0);
    const maxExp = Math.max(1, Number(self.max_exp ?? v.saved_ability?.max_exp ?? 100));
    const expPct = isMaxed || ca?.isAscensionReady
      ? 100
      : Math.max(0, Math.min(100, Math.round(Number(prev?.exp_pct ?? ca?.expPct ?? ((exp / maxExp) * 100)))));
    const etaText = isMaxed
      ? '已登巅峰'
      : ca?.isAscensionReady
        ? '圆满可破'
        : String(ca?.nextLayerEtaText || '测算中');

    setTextIfChanged('bk-realm', realm);
    setTextIfChanged('bk-power', powerTxt);
    setTextIfChanged(
      'bk-exp-meta',
      isMaxed ? `已登 ${nextName} · 100%` : `下境 ${nextName} · ${expPct}% · 预计 ${etaText}`
    );
    const expFill = $('#bk-exp-fill');
    if (expFill) expFill.style.width = `${expPct}%`;

    // 2. 挂机节点（区域与队伍）
    const rawArea = String(w.zone?.area_name || w.zone?.area || '青竹山径').replace(/^\d+:/, '');
    const areaName = loreText(rawArea || '青竹山径');
    const curTgt = currentTarget();
    const mobName = loreText(w.target?.name || curTgt?.name || '枯木剑傀');
    const squadOn = isSquadActive(w);
    const sf = w.squad_formation || {};
    const sfName = String(sf.selected_name || sf.name || '').trim();
    const sfActive = Boolean(sf.activated && sfName);
    const sfText = sfName
      ? `团队阵法：${sfName} · ${sfActive ? '已激活' : '未结阵'}`
      : '团队阵法：未结阵';
    const expPerMin = Math.max(0, Math.round(Number(ca?.expPerMin ?? (Number(w.zone?.exp_per_hour || 0) / 60))));
    const killsPerMin = Math.max(0, Number(ca?.killsPerMin ?? w.zone?.kills_per_min ?? 0));

    setTextIfChanged('bk-area', `${areaName} · ${mobName}`);
    setTextIfChanged('bk-mode', squadOn ? '模式：组队挂机(+20%)' : '模式：单人独行');
    setTextIfChanged('bk-formation', sfText);
    setTextIfChanged('bk-rate', `速率：+${fmtNum(expPerMin)}/分 · ${killsPerMin.toFixed(1)}只/分`);

    // 3. 资源与健康（血量/灵金/剑灵）
    const curMaxHp = Math.max(1, Number(state.heroMaxHp || ab.maxHp || 100));
    const curHp = Math.max(0, Math.min(curMaxHp, Number(state.heroHp || curMaxHp)));
    const hpPct = Math.max(0, Math.min(100, Math.round((curHp / curMaxHp) * 100)));
    setTextIfChanged('bk-hp', `系统健康：气血 ${fmtNum(curHp)}/${fmtNum(curMaxHp)}`);
    setTextIfChanged('bk-gold', `预算结余：灵金 ${goldTxt}`);
    setTextIfChanged('bk-sword', `算力储备：剑灵 ${fmtNum(spiritNow)} · 剑锋 +${forgeLv}`);
    const hpFill = $('#bk-hp-fill');
    if (hpFill) {
      hpFill.style.width = `${hpPct}%`;
      hpFill.classList.toggle('is-warn', hpPct < 45);
      hpFill.classList.toggle('is-health', hpPct >= 45);
    }

    // 4. 装备与收益（掉装节奏与累计）
    const totalKills = Number(w.zone?.kills ?? w.zone?.total_kills ?? state.localKills ?? 0);
    const bagItems = Array.isArray(w.bag?.items) ? w.bag.items : (Array.isArray(v.bag) ? v.bag : []);
    const bagCnt = Number(w.bag?.count ?? bagItems.length ?? 0);
    setTextIfChanged('bk-kills', `已斩妖总数 ${fmtNum(totalKills)} · 行囊 ${bagCnt}件`);

    const ic = w.idle_combat || w.zone?.idle_reward || {};
    const df = w.dongfu || {};
    const pendExp = Math.round(Number(ic.exp || 0) + Number(df.pending_exp || 0));
    const pendGold = Math.round(Number(ic.gold || 0) + Number(df.pending_gold || 0));
    const pendSpirit = Math.round(Number(ic.spirit || 0) + Number(df.pending_spirit || 0));
    const pendHerbs = Math.floor(Number(df.pending_herbs || 0));
    const pendPills = Math.floor(Number(df.pending_pills || 0));
    const pendParts = [];
    if (pendExp > 0) pendParts.push(`修为+${fmtNum(pendExp)}`);
    if (pendGold > 0) pendParts.push(`灵金+${fmtNum(pendGold)}`);
    if (pendSpirit > 0) pendParts.push(`剑灵+${fmtNum(pendSpirit)}`);
    if (pendHerbs > 0) pendParts.push(`灵草+${pendHerbs}`);
    if (pendPills > 0) pendParts.push(`丹药+${pendPills}`);
    setTextIfChanged(
      'bk-pending',
      `待领离线/洞府收益：${pendParts.length ? pendParts.join(' · ') : '实时入账中 · 暂无待领'}`
    );

    const lp = w.loot_pacing || {};
    const regLbl = String(lp.regular_interval_label || '3–6分');
    const rareLbl = String(lp.rare_interval_label || '30–60分');
    setTextIfChanged('bk-loot-pace', `掉装节拍：常规 ${regLbl} · 稀缺 ${rareLbl}`);
    if (lp.next_regular_sec !== undefined || lp.next_rare_sec !== undefined) {
      setTextIfChanged(
        'bk-drop-eta',
        `下件预计：常规 ${formatBossSec(lp.next_regular_sec)} · 稀缺 ${formatBossSec(lp.next_rare_sec)}`
      );
    }

    // 5. Left Column: 洞府四大生活队列实时进度表 (#bk-life-tbody, 4 rows)
    const life = readDongfuLife(w);
    const cp = readCombatPillsState(w);
    setTextIfChanged(
      'bk-life-summary',
      `运行中 ${life.active_count}/4 条 · 速率 ×${Number(life.life_speed_mult || 1).toFixed(2)}`
    );

    const hq = life.herbs_queue || {};
    const aq = life.alchemy_queue || {};
    const cq = life.craft_queue || {};
    const sq = life.scripture_queue || {};

    const herbEntry = life.herb_catalog.find((h) => h.id === hq.target_id) || life.herb_catalog[0] || {};
    const herbStock = Number(herbEntry.stock ?? 0);
    const herbSec = Math.max(1, Math.round(Number(hq.eff_cycle_sec || hq.cycle_sec || 45)));
    const herbProg = Math.max(0, Math.min(100, Math.round(Number(hq.progress_pct || 0))));
    const herbProduced = Math.max(0, Math.round(Number(hq.total_produced || 0)));

    const pillEntry = cp.recipes.find((r) => r.id === aq.target_id) || cp.recipes[0] || {};
    const pillStock = Number(pillEntry.stock ?? 0);
    const totalPillStock = cp.recipes.reduce((sum, r) => sum + Number(r.stock || 0), 0);
    const alchSec = Math.max(1, Math.round(Number(aq.eff_cycle_sec || aq.cycle_sec || 45)));
    const alchProg = Math.max(0, Math.min(100, Math.round(Number(aq.progress_pct || 0))));

    const craftEntry = life.craft_catalog.find((c) => c.id === cq.target_id) || life.craft_catalog[0] || {};
    const craftStock = Number(craftEntry.stock ?? 0);
    const totalCraftStock = life.craft_catalog.reduce((sum, c) => sum + Number(c.stock || 0), 0);
    const craftSec = Math.max(1, Math.round(Number(cq.eff_cycle_sec || cq.cycle_sec || 60)));
    const craftProg = Math.max(0, Math.min(100, Math.round(Number(cq.progress_pct || 0))));

    const scEntry = life.scripture_catalog.find((s) => s.id === sq.target_id) || life.scripture_catalog[0] || {};
    const scLv = Math.max(0, Number(sq.level ?? scEntry.level ?? 0));
    const scMaxLv = Math.max(1, Number(sq.max_lv ?? scEntry.max_lv ?? 10));
    const scProg = scLv >= scMaxLv ? 100 : Math.max(0, Math.min(100, Math.round(Number(sq.progress_pct ?? scEntry.progress_pct ?? 0))));
    const scBonusList = life.scripture_catalog.filter((s) => s.level > 0).map((s) => s.total_bonus_text);
    const scBonusSummary = scBonusList.length ? scBonusList.slice(0, 3).join(' · ') : (scEntry.total_bonus_text || '未研');

    const lifeRows = [
      {
        mod: '种药流水线',
        code: 'herbs_queue',
        target: String(hq.target_name || herbEntry.name || '灵叶草'),
        running: Boolean(hq.running),
        runLabel: hq.running ? '运行中' : '已暂停',
        cycleTxt: `${herbSec}s`,
        prog: herbProg,
        stockTxt: `已产 ${fmtNum(herbProduced)} · 库存 ${fmtNum(herbStock)} (总${fmtNum(life.total_herb_bag)})`,
      },
      {
        mod: '炼丹流水线',
        code: 'alchemy_queue',
        target: String(aq.target_name || pillEntry.name || '止血散'),
        running: Boolean(aq.running),
        runLabel: aq.running ? '运行中' : '已暂停',
        cycleTxt: `${alchSec}s`,
        prog: alchProg,
        stockTxt: `丹库 ${fmtNum(pillStock)} (总${fmtNum(totalPillStock)})`,
      },
      {
        mod: '制作工坊线',
        code: 'craft_queue',
        target: String(cq.target_name || craftEntry.name || '淬剑玄铁'),
        running: Boolean(cq.running),
        runLabel: cq.running ? '运行中' : '已暂停',
        cycleTxt: `${craftSec}s`,
        prog: craftProg,
        stockTxt: `库存 ${fmtNum(craftStock)} (总${fmtNum(totalCraftStock)})`,
      },
      {
        mod: '藏经阁研读',
        code: 'scripture_queue',
        target: `${String(sq.target_name || scEntry.title || '《基础剑理》')} Lv.${scLv}/${scMaxLv}`,
        running: Boolean(sq.running),
        runLabel: sq.running ? '研读中' : '已暂停',
        cycleTxt: scLv >= scMaxLv ? '圆满' : `${Math.max(1, Math.round(Number(sq.eff_cycle_sec || sq.cycle_sec || 900) / 60))}m`,
        prog: scProg,
        stockTxt: scBonusSummary,
      },
    ];

    const tbody = $('#bk-life-tbody');
    if (tbody) {
      const lifeHtml = lifeRows.map((r) => `
        <tr>
          <td><span class="bk-pipe-name">${esc(r.mod)}</span><span class="bk-pipe-sub">${esc(r.code)}</span></td>
          <td>${esc(r.target)}</td>
          <td><span class="${r.running ? 'bk-badge-ok' : 'bk-badge-idle'}">${esc(r.runLabel)}</span></td>
          <td>
            <div class="bk-prog-inline">
              <div class="bk-prog-mini"><span style="width:${r.prog}%"></span></div>
              <span>${esc(r.cycleTxt)} · ${r.prog}%</span>
            </div>
          </td>
          <td>${esc(r.stockTxt)}</td>
        </tr>
      `).join('');
      if (state.hudCache.bkLifeHtml !== lifeHtml) {
        state.hudCache.bkLifeHtml = lifeHtml;
        tbody.innerHTML = lifeHtml;
      }
    }

    // 6. Right Column Top: 自动补给策略（战斗丹策略 & 生效 Buff）
    const pillPanel = $('#bk-pill-panel');
    if (pillPanel) {
      const strat = cp.strategy || {};
      const hpRec = cp.recipes.find((r) => r.id === strat.hp_pill_id) || cp.recipes.find((r) => r.id === 'hp_small') || { name: '止血散', stock: 0 };
      const mpRec = cp.recipes.find((r) => r.id === strat.mp_pill_id) || cp.recipes.find((r) => r.id === 'mp_spirit') || { name: '聚灵散', stock: 0 };
      const hpRuleTxt = strat.auto_hp_enabled
        ? `血 < ${strat.hp_threshold_pct}% 自动${hpRec.name} (存${hpRec.stock})`
        : `已关闭 · ${hpRec.name} (存${hpRec.stock})`;
      const mpRuleTxt = strat.auto_mp_enabled
        ? `灵 < ${strat.mp_threshold_pct}% 自动${mpRec.name} (存${mpRec.stock})`
        : `已关闭 · ${mpRec.name} (存${mpRec.stock})`;
      const autoBuffFlags = [
        strat.auto_buff_atk ? '破甲' : '',
        strat.auto_buff_def ? '金刚' : '',
        strat.auto_buff_exp ? '聚灵' : '',
      ].filter(Boolean);
      const buffsHtml = (cp.active_buffs && cp.active_buffs.length)
        ? cp.active_buffs.map((b) => `<span class="bk-buff-chip">${esc(b.name)}${b.effect ? ' ' + esc(b.effect) : ''} · 剩 ${b.remaining_min}分</span>`).join('')
        : '<span class="bk-buff-chip is-empty">暂无生效增益</span>';
      const pillHtml = `
        <div class="bk-pill-rules">
          <div class="bk-rule-row">
            <span class="bk-rule-label">气血自动补给</span>
            <span class="bk-rule-val">${esc(hpRuleTxt)}</span>
          </div>
          <div class="bk-rule-row">
            <span class="bk-rule-label">灵力自动补给</span>
            <span class="bk-rule-val">${esc(mpRuleTxt)}</span>
          </div>
          <div class="bk-rule-row">
            <span class="bk-rule-label">自动增益丹策略</span>
            <span class="bk-rule-val">${esc(autoBuffFlags.length ? `自动续服：${autoBuffFlags.join(' / ')}` : '手动服用模式')}</span>
          </div>
          <div class="bk-buff-list">${buffsHtml}</div>
        </div>
      `;
      if (state.hudCache.bkPillHtml !== pillHtml) {
        state.hudCache.bkPillHtml = pillHtml;
        pillPanel.innerHTML = pillHtml;
      }
    }

    // 7. Right Column Bottom: 近期系统运行日志 (#bk-log-list)
    const rawLogs = (Array.isArray(w.logs) && w.logs.length)
      ? w.logs
      : (Array.isArray(w.events) ? w.events : []);
    const recentLogs = rawLogs.slice(-8).reverse();
    const nowSec = Math.floor(Date.now() / 1000);
    const logItems = recentLogs.length
      ? recentLogs.map((entry, idx) => {
        const msg = typeof entry === 'string'
          ? loreText(entry)
          : loreText(String(entry?.text || entry?.msg || entry?.message || JSON.stringify(entry)));
        const tsStr = (entry && typeof entry === 'object' && entry.ts)
          ? String(entry.ts)
          : formatBossClock(new Date((nowSec - idx * 14) * 1000));
        return `<li class="bk-log-item"><span class="bk-log-ts">${esc(tsStr)}</span><span class="bk-log-lvl">[INFO]</span><span class="bk-log-msg">${esc(msg)}</span></li>`;
      })
      : [`<li class="bk-log-item"><span class="bk-log-ts">${esc(formatBossClock())}</span><span class="bk-log-lvl">[INFO]</span><span class="bk-log-msg">挂机节点运行正常 · 当前位于 ${esc(areaName)}</span></li>`];

    setTextIfChanged('bk-log-count', `最近 ${recentLogs.length || 1} 条`);
    const logListEl = $('#bk-log-list');
    if (logListEl) {
      const logsHtml = logItems.join('');
      if (state.hudCache.bkLogsHtml !== logsHtml) {
        state.hudCache.bkLogsHtml = logsHtml;
        logListEl.innerHTML = logsHtml;
      }
    }

    // 8. Footer Telemetry & Auto-Roam button sync
    setTextIfChanged(
      'bk-footer-telemetry',
      `cluster: prod-shanhai-01 | stage: ${realm} | worker: ${state.autoRoam ? 'active' : 'standby'} | gpu_render: paused (0%) | audio: muted | Esc: 返回主视图`
    );
    updateAutoRoamButton();
  }

  function startStealthFarmHeartbeat() {
    stopStealthFarmHeartbeat();
    state.stealthFarmTimer = setInterval(async () => {
      if (state.moyuMode !== 2) {
        stopStealthFarmHeartbeat();
        return;
      }
      if (!state.world?.epoch || state.busy || state.session?.authenticated === false) return;
      if (!state.autoRoam && !state.world?.endless_trial?.active) return;
      const hunting = !!(state.world?.zone?.hunting || state.world?.endless_trial?.active);
      if (!hunting) return;
      if (state.world?.sword_tomb?.active_battle) return;
      await doAction('wave_sweep', {
        slain: 3,
        combo: state.combo,
        special_kills: { treasure: 0, shield: 0, split: 0 },
      }, true);
    }, 4000);
  }

  function setAutoRoam(enabled, showHint = false) {
    const next = !!enabled;
    const schedMode = String(state.world?.xx?.schedule?.mode || '');
    if (next && (schedMode === 'gather' || schedMode === 'craft') && !state.world?.sword_tomb?.active_battle && !state.world?.endless_trial?.active) {
      if (showHint && state.moyuMode === 0) {
        const lbl = String(state.world?.xx?.schedule?.label || '洞府采炼');
        toast(`主身正在「${lbl}」中，不可同时自动御敌（请先停止当前日程，或交由剑魂代劳）`, true);
      }
      state.autoRoam = false;
      BW()?.setAutoRoam?.(false);
      updateAutoRoamButton();
      return;
    }
    state.autoRoam = next;
    if (next) dismissOfflineBanner(true);
    BW()?.setAutoRoam?.(next);
    updateAutoRoamButton();
    if (next && state.world && !state.world.zone?.hunting) {
      void ensureAutoHuntingStarted();
    }
    if (showHint && state.moyuMode === 0) {
      toast(next ? '已开启自动御敌挂机 (R)' : '已切换为手动御剑 (WASD/单击)');
    }
  }

  function setMoyuMode(level) {
    // 仅支持 0 (正常大世界) 与 2 (全屏老板键监控台)；任何非 2 值（含历史 1）统一映射为 0
    const lv = level === 2 ? 2 : 0;
    state.moyuMode = lv;

    const bossOv = $('#boss-key-overlay');

    document.body.classList.remove('is-moyu-lite');
    document.body.classList.toggle('is-boss-key', lv === 2);

    if (bossOv) bossOv.hidden = lv !== 2;

    if (state.bossClockTimer) {
      clearInterval(state.bossClockTimer);
      state.bossClockTimer = null;
    }

    if (lv === 0) {
      stopStealthFarmHeartbeat();
      BW()?.setStealthMode?.(0);
      document.title = PAGE_TITLES[0];
      requestAnimationFrame(() => BW()?.resize?.());
    } else {
      // Boss Key Full Disguise -> 0% GPU + 全局静音 + 后台静默轮询实时刷新遥测
      dismissOfflineBanner(true);
      closeRegionPopover();
      closeDrawer();
      stopForgeLoop();
      stopContinuousTargetCast(true);
      clearMovementInputs();
      setAutoRoam(true, false);
      silenceAudioImmediately();
      BW()?.setStealthMode?.(2);
      startStealthFarmHeartbeat();
      document.title = PAGE_TITLES[2];
      renderBossKey();
      state.bossClockTimer = setInterval(() => {
        if (state.moyuMode !== 2) {
          clearInterval(state.bossClockTimer);
          state.bossClockTimer = null;
          return;
        }
        setTextIfChanged('bk-sync-time', `同步于 ${formatBossClock()}`);
      }, 1000);
    }

    const comboBadge = $('#combo-badge');
    if (comboBadge && lv > 0) comboBadge.hidden = true;
    renderHud();
  }

  function toggleHudHidden() {
    if (state.moyuMode > 0) return;
    state.hudHidden = !state.hudHidden;
    document.body.classList.toggle('is-hud-hidden', state.hudHidden);
    if (state.hudHidden) dismissOfflineBanner(true);
    const btn = $('#btn-toggle-hud');
    if (btn) btn.classList.toggle('is-active', state.hudHidden);
    if (!state.hudHidden) toast('已恢复界面 HUD');
  }

  /* ==========================================================================
     10. PC 大世界移动 / 瞬步 / 挥剑 / 绝技 / 万剑归宗
     ========================================================================== */
  function syncMoveVector() {
    if (state.moyuMode > 0 || isAnyModalOpen()) {
      BW()?.setMoveInput?.(0, 0);
      return;
    }
    let vx = 0;
    let vz = 0;
    if (state.keys.has('KeyW') || state.keys.has('ArrowUp')) vz -= 1;
    if (state.keys.has('KeyS') || state.keys.has('ArrowDown')) vz += 1;
    if (state.keys.has('KeyA') || state.keys.has('ArrowLeft')) vx -= 1;
    if (state.keys.has('KeyD') || state.keys.has('ArrowRight')) vx += 1;
    const len = Math.hypot(vx, vz);
    if (len > 1) {
      vx /= len;
      vz /= len;
    }
    if (len > 0) {
      state.leftWalking = false;
      state.combatEngageUntil = 0;
      if (state.autoRoam) setAutoRoam(false, false);
    }
    BW()?.setMoveInput?.(vx, vz);
  }

  function triggerDash() {
    if (state.moyuMode > 0 || isAnyModalOpen()) return;
    const now = Date.now();
    if (now < state.dashReadyAt) return;
    const bw = BW();
    const res = bw?.dash?.();
    if (res === false) return;
    state.dashReadyAt = now + state.dashCdMs;
    playSwordChime('dash');
  }

  async function ensureAutoHuntingStarted() {
    if (!state.world) return;
    const zone = state.world.zone || {};
    if (zone.hunting) return;
    const area = zone.area && String(zone.area).includes(':') ? zone.area : '0:稻草人';
    if (!zone.area || !String(zone.area).includes(':')) {
      await doAction('zone_area', { area }, true);
    }
    await doAction('zone_hunt', { skill_id: primarySkillId() }, true);
  }

  function processCleaveResult(cleave, dmg, crit, manual, screenX = null, screenY = null) {
    const res = cleave || { slain: 0, hitCount: 0 };
    const spSlain = res.specialSlain || null;
    const hasSpecialSlain = Boolean(
      spSlain && ((spSlain.treasure || 0) > 0 || (spSlain.shield || 0) > 0 || (spSlain.split || 0) > 0)
    );

    if (res.shieldBroken) {
      playSwordChime('shatter');
      spawnSpecialFloat('💥 玄甲破盾！', 'is-special-shield');
    }
    if ((spSlain?.treasure || 0) > 0) {
      playSwordChime('coin');
      spawnSpecialFloat('🪙 击破聚宝蟾！灵金暴击！', 'is-special-gold');
    }
    if ((spSlain?.shield || 0) > 0) {
      spawnSpecialFloat('🛡️ 斩灭玄甲魔将！剑灵大涨！', 'is-special-shield');
    }
    if ((spSlain?.split || 0) > 0) {
      spawnSpecialFloat('🌀 墨影分裂！连斩收割！', 'is-special-split');
    }

    if (res.slain > 0 || hasSpecialSlain) {
      if (res.slain > 0) addCombo(res.slain);
      if (!state.world?.sword_tomb?.active_battle) {
        queueWaveSweep(res.slain, spSlain);
      }
    }

    if (manual && state.moyuMode === 0) {
      if (res.isFinisher) {
        spawnFloat(`-${fmtNum(dmg)}`, 'is-finisher', 0, screenX, screenY, { dmg, crit: true, isFinisher: true, seal: '断', tag: '断浪' });
        playSwordChime('ult');
      } else if (res.slain >= 2) {
        spawnFloat(`-${fmtNum(dmg)}`, 'is-crit is-finisher', 0, screenX, screenY, { dmg, crit: true, isFinisher: true, seal: '扫', tag: `横扫×${res.slain}` });
        playSwordChime('crit');
      } else {
        spawnFloat(`-${fmtNum(dmg)}`, crit ? 'is-crit' : 'is-dmg', 0, screenX, screenY, { dmg, crit });
        playSwordChime(crit ? 'crit' : 'normal');
      }
      chargeIntent((crit ? 20 : 12) + Math.min(12, res.slain * 3));
      if (Date.now() - state.spiritSpeakAt > 7500 && Math.random() < 0.25) {
        state.spiritSpeakAt = Date.now();
        spiritSay();
      }
    }
    return res;
  }

  function flashSwordSlashing(durationMs = 220) {
    document.body.classList.add('is-sword-slashing');
    if (state.slashClassTimer) {
      clearTimeout(state.slashClassTimer);
      state.slashClassTimer = null;
    }
    state.slashClassTimer = setTimeout(() => {
      state.slashClassTimer = null;
      if (!state.leftHolding) {
        document.body.classList.remove('is-sword-slashing');
      }
    }, durationMs);
  }

  function isHeroInTownPeaceZone() {
    const w = state.world;
    if (w?.sword_tomb?.active_battle || w?.endless_trial?.active) return false;
    const snapHero = BW()?.getWorldState?.()?.hero || null;
    if (!snapHero) return true;
    return Boolean(snapHero.inTown);
  }

  function warnTownPeaceZone() {
    const now = Date.now();
    if (now - (state.lastTownPeaceHintAt || 0) < 2200) return;
    state.lastTownPeaceHintAt = now;
    const stage = getCurrentRealmStage();
    toast(stage === 0 ? '城内禁武 · 点左上「前往」或右击出城历练' : '城内禁武 · 出城或点左上地标传送历练');
  }

  function queueCombatBuffer(type, x = state.lastMouseX, y = state.lastMouseY) {
    const now = Date.now();
    state.bufferedAction = { type, x, y, expiresAt: now + 150 };
    if (state.bufferPumpRaf) return;
    const pump = () => {
      state.bufferPumpRaf = 0;
      const buf = state.bufferedAction;
      if (!buf) return;
      const t = Date.now();
      if (t > buf.expiresAt || state.moyuMode > 0 || isAnyModalOpen() || isHeroInTownPeaceZone()) {
        state.bufferedAction = null;
        return;
      }
      if (buf.type === 'slash' && t - state.slashCooldown >= 460) {
        state.bufferedAction = null;
        void performManualSlash(buf.x, buf.y);
        return;
      }
      if (buf.type === 'skill' && state.spiritSkillReadyAt <= t + 80) {
        state.bufferedAction = null;
        void triggerSpiritAssistCast();
        return;
      }
      if (buf.type === 'ult' && state.intentCharge >= 100 && t - state.lastUltAt >= 1400) {
        state.bufferedAction = null;
        void triggerWanJianUlt();
        return;
      }
      state.bufferPumpRaf = root.requestAnimationFrame(pump);
    };
    state.bufferPumpRaf = root.requestAnimationFrame(pump);
  }

  function mapAreaIdToRegionId(areaId = '', areaName = '') {
    return resolveBiomeIdForArea(areaId, areaName);
  }

  async function performManualSlash(screenX = state.lastMouseX, screenY = state.lastMouseY) {
    if (state.moyuMode > 0 || isAnyModalOpen()) return;
    if (isHeroInTownPeaceZone()) {
      warnTownPeaceZone();
      return;
    }
    const now = Date.now();
    if (now - state.slashCooldown < 460) {
      queueCombatBuffer('slash', screenX, screenY);
      return;
    }
    state.slashCooldown = now;
    state.leftWalking = false;
    state.combatEngageUntil = Math.max(state.combatEngageUntil, now + 2200);

    flashSwordSlashing(220);

    const ab = readAbility();
    const sch = getActiveSchool(state.world);
    const basicMult = Math.max(0.85, Number(sch.skills.basic?.mult || 1.0));
    const crit = Math.random() < 0.32;
    const dmg = Math.round(ab.dcMax * basicMult * (crit ? 1.9 : 1.0) * (0.85 + Math.random() * 0.3));
    const bw = BW();
    const pal = MORPH_PALETTES[state.world?.flying_sword?.morph || 'qing'] || MORPH_PALETTES.qing;
    const vfxColor = sch.color || pal.vfx;
    const schoolOpt = { schoolId: sch.id, vfxStyle: sch.vfx_style, skillName: sch.skills.basic?.name || '淬锋剑斩' };

    let cleave = null;
    if (bw && typeof bw.castFlyingSwordAt === 'function') {
      cleave = bw.castFlyingSwordAt(screenX, screenY, dmg, crit, vfxColor, pal.vfx2, schoolOpt);
    } else if (bw && typeof bw.cleaveAtScreenPoint === 'function') {
      cleave = bw.cleaveAtScreenPoint(screenX, screenY, dmg, crit, schoolOpt);
    } else if (bw && typeof bw.slash === 'function') {
      cleave = bw.slash(screenX, screenY, dmg, crit, schoolOpt);
    } else if (bw && typeof bw.cleaveHorde === 'function') {
      cleave = bw.cleaveHorde(dmg, crit, isIncarnateMode(), vfxColor, pal.vfx2, undefined, schoolOpt);
    }

    const comboForm = Number.isFinite(Number(cleave?.comboForm))
      ? Number(cleave.comboForm)
      : (state.comboStep % 3);
    state.comboStep = (comboForm + 1) % 3;
    updateComboBeads(comboForm, Boolean(cleave?.isFinisher || comboForm === 2));

    const res = processCleaveResult(cleave, dmg, crit, true, screenX, screenY);

    if (!state.world) return;
    if (state.world.sword_tomb?.active_battle) {
      maybeSpawnRealmCrushFloat(null, false);
    }
    const zone = state.world.zone || {};
    const curSchedMode = String(state.world.xx?.schedule?.mode || 'meditate');
    const inTownSafe = isSafeHubName(state.lastLandmarkName);
    if ((inTownSafe || curSchedMode !== 'hunt') && !state.world.sword_tomb?.active_battle && !state.world.endless_trial?.active) {
      return;
    }
    if (!zone.hunting) {
      await ensureAutoHuntingStarted();
    } else if (state.world.sword_tomb?.active_battle || res.slain === 0) {
      const tgt = currentTarget();
      if (tgt?.id) {
        void doAction('zone_target', { mob: String(tgt.id) }, true);
      }
    }
  }

  function stopLeftHoldSlash() {
    state.leftHolding = false;
    if (state.leftHoldTimer) {
      clearInterval(state.leftHoldTimer);
      state.leftHoldTimer = null;
    }
    if (state.slashClassTimer) {
      clearTimeout(state.slashClassTimer);
      state.slashClassTimer = null;
    }
    document.body.classList.remove('is-sword-slashing');
  }

  function stopContinuousTargetCast(clearEngineLock = false) {
    state.targetLockCasting = false;
    state.lockedCastStatus = '';
    if (state.targetCastTimer) {
      clearInterval(state.targetCastTimer);
      state.targetCastTimer = null;
    }
    if (clearEngineLock) {
      BW()?.clearLockedTarget?.();
      state.lockedTargetInfo = null;
      const bar = $('#web-target-bar');
      if (bar) {
        bar.hidden = true;
        bar.classList.remove('is-locked');
      }
    } else if (state.lockedTargetInfo) {
      renderTargetBarContent(state.lockedTargetInfo);
    }
  }

  async function performLockedSpellCast(slotIdx = null, preInfo = null) {
    if (state.castInFlight || state.moyuMode > 0 || isAnyModalOpen() || isHeroInTownPeaceZone()) return;
    const bw = BW();
    let info = preInfo || bw?.getLockedTargetInfo?.() || null;
    if (!info) {
      info = bw?.cycleNearestTarget?.() || null;
      if (!info) {
        if (slotIdx !== null && slotIdx !== undefined) {
          toast('附近暂无可锁定妖物，请先御剑接近妖物');
        }
        return;
      }
      state.lockedTargetInfo = info;
      if (!state.targetLockCasting) {
        startContinuousTargetCast(info, true);
      }
    }
    if (!info.inCastRange) {
      bw?.moveTowardsLockedTarget?.(9.5);
      state.lockedCastStatus = '御剑靠近中...';
      renderTargetBarContent(info);
      return;
    }
    state.lockedCastStatus = '';
    state.castInFlight = true;
    try {
      const payload = { target_name: info.name || '' };
      if (slotIdx !== null && slotIdx !== undefined) {
        payload.slot_idx = Number(slotIdx);
      }
      const res = await doAction('xx_cast_spell', payload, true);
      const cr = res?.cast_result || null;
      if (!cr) return;

      updateHeroMpHud(cr.mp, cr.max_mp);
      if (cr.spell_id && Number(cr.cd_sec || 0) > 0) {
        state.localSpellCds[cr.spell_id] = Date.now() + Number(cr.cd_sec) * 1000;
      }
      if (cr.seal_element && Number(cr.seal_ttl || 0) > 0) {
        state.localSeal = {
          element: cr.seal_element,
          expiresAt: Date.now() + Number(cr.seal_ttl) * 1000,
        };
      }

      const vis = bw?.castElementalSpellAtLocked?.({
        dmg: cr.dmg,
        crit: Boolean(cr.crit),
        element: cr.element,
        spellId: cr.spell_id,
        spellName: cr.spell_name,
        isBasic: Boolean(cr.is_basic),
        reaction: cr.reaction || '',
      }) || null;

      const isKillHit = Boolean(vis?.killed || cr.killed);
      playSwordChime(isKillHit ? 'kill' : (cr.reaction ? 'ult' : (cr.crit ? 'crit' : (cr.is_basic ? 'hit' : 'skill'))));
      chargeIntent(cr.is_basic ? 8 : 14);
      state.combatEngageUntil = Date.now() + 4500;

      const sx = typeof vis?.screenX === 'number' ? vis.screenX : null;
      const sy = typeof vis?.screenY === 'number' ? vis.screenY : null;
      spawnFloat(
        `-${fmtNum(cr.dmg)}`,
        cr.crit ? 'is-crit' : 'is-dmg',
        0,
        sx,
        sy,
        {
          dmg: Number(cr.dmg || 0),
          crit: Boolean(cr.crit),
          element: String(cr.element || ''),
          skillName: cr.is_basic ? '' : String(cr.spell_name || ''),
        }
      );
      if (isKillHit) {
        spawnFloat(
          '斩杀',
          'is-finisher',
          0,
          sx,
          sy !== null ? Math.max(44, sy - 38) : null,
          { isKill: true, isFinisher: true }
        );
      }
      if (cr.reaction) {
        spawnFloat(
          `⚡ ${cr.reaction}`,
          'is-exp',
          0,
          sx,
          sy !== null ? Math.max(54, sy - 24) : null
        );
      }
      if (vis?.killed || cr.killed) {
        addCombo(1);
      }

      const refreshed = bw?.getLockedTargetInfo?.() || null;
      state.lockedTargetInfo = refreshed;
      if (refreshed) {
        renderTargetBarContent(refreshed);
      }
      renderXxSpellStrip();
    } finally {
      state.castInFlight = false;
    }
  }

  function tickContinuousTargetCast() {
    if (!state.targetLockCasting) {
      stopContinuousTargetCast(false);
      return;
    }
    if (document.hidden || state.moyuMode > 0 || isHeroInTownPeaceZone()) {
      if (state.moyuMode > 0 || isHeroInTownPeaceZone()) {
        stopContinuousTargetCast(true);
      }
      return;
    }
    if (isAnyModalOpen()) return;
    const bw = BW();
    let info = bw?.getLockedTargetInfo?.() || null;
    if (!info) {
      if (state.autoRoam || state.world?.xx?.schedule?.mode === 'hunt') {
        info = bw?.cycleNearestTarget?.() || null;
      }
      if (!info) {
        stopContinuousTargetCast(false);
        return;
      }
    }
    state.lockedTargetInfo = info;
    if (!info.inCastRange) {
      bw?.moveTowardsLockedTarget?.(9.5);
      state.lockedCastStatus = '御剑靠近中...';
      renderTargetBarContent(info);
      return;
    }
    state.lockedCastStatus = '';
    void performLockedSpellCast(null, info);
  }

  function startContinuousTargetCast(pickedInfo, skipImmediateCast = false) {
    if (!pickedInfo || isHeroInTownPeaceZone() || state.moyuMode > 0) return;
    if (state.targetCastTimer) {
      clearInterval(state.targetCastTimer);
      state.targetCastTimer = null;
    }
    state.targetLockCasting = true;
    state.lockedTargetInfo = pickedInfo;
    state.combatEngageUntil = Date.now() + 6000;
    playSwordChime('normal');

    if (!pickedInfo.inCastRange) {
      BW()?.moveTowardsLockedTarget?.(9.5);
      state.lockedCastStatus = '御剑靠近中...';
      renderTargetBarContent(pickedInfo);
    } else {
      state.lockedCastStatus = '';
      renderTargetBarContent(pickedInfo);
      if (!skipImmediateCast) {
        void performLockedSpellCast(null, pickedInfo);
      }
    }

    state.targetCastTimer = setInterval(tickContinuousTargetCast, 850);
  }

  function triggerWarpFlash() {
    const el = $('#web-warp-flash');
    if (!el || state.moyuMode > 0) return;
    el.classList.remove('is-flashing');
    void el.offsetWidth;
    el.classList.add('is-flashing');
    if (state.warpFlashTimer) clearTimeout(state.warpFlashTimer);
    state.warpFlashTimer = setTimeout(() => {
      el.classList.remove('is-flashing');
      state.warpFlashTimer = null;
    }, 440);
  }

  function syncRegionPopoverActive() {
    const curName = state.lastLandmarkName || $('#web-landmark-txt')?.textContent?.trim() || '青云仙镇';
    const rStage = getCurrentRealmStage();
    const snap = readMinimapSnapshot();
    const liveLms = Array.isArray(snap.landmarks) ? snap.landmarks : [];
    $$('#web-region-grid .web-region-btn').forEach((btn) => {
      const rId = btn.dataset.regionId || '';
      const rName = btn.dataset.regionName || '';
      const isCur = rName === curName || (rName === '青云仙镇' && curName === '试剑台');
      btn.classList.toggle('is-current', isCur);
      const liveLm = liveLms.find((lm) => lm.id === rId || lm.name === rName) || null;
      const info = computeRegionDanger(rId || rName, rStage, liveLm);
      const sub = btn.querySelector('small');
      if (sub) {
        const ringTag = btn.dataset.ringTag || info.ringTag || '';
        sub.textContent = info.code === 'safe'
          ? '安全区 · 休整净土'
          : (ringTag ? `${ringTag} · ${info.pill}` : info.short);
        sub.className = 'web-region-tier is-' + info.code;
      }
    });
  }

  function flyToAscensionTerrace(siteId = null) {
    return triggerAscension({siteId});
  }

  async function triggerAscension({ useElixir = false, useJindan = false, siteId = null } = {}) {
    if (state.tribulating || !state.world || state.moyuMode > 0) return false;
    const w = state.world, asc = w.ascension || {};
    const site = root.InkAscension.resolve(siteId ?? asc.stage ?? getCurrentRealmStage());
    const basePal = MORPH_PALETTES[w.flying_sword?.morph || 'qing'] || MORPH_PALETTES.qing;
    const talent = w.class_talent?.current;
    if (site.stage > Number(asc.stage ?? 0)) {
      toast(`需达到${site.realm}境，再往${site.region}登台`);
      return false;
    }
    if (w.sword_tomb?.active_battle || w.endless_trial?.active) {
      toast('请先结束当前挑战再登台');
      return false;
    }
    closeDrawer();
    closeRegionPopover();
    dismissOfflineBanner(true);
    stopLeftHoldSlash();
    stopContinuousTargetCast(true);
    clearMovementInputs();
    if (state.autoRoam) setAutoRoam(false, false);
    // Remote entry is an instanced trip. A server map switch would cancel the current schedule.
    const bw = BW();
    if (bw?.getWorldMap?.() === site.worldMap) {
      if (!bw.teleportToAscensionTerrace(site.id)) {
        toast('请先离开当前战场再登台');
        return false;
      }
    }
    bw?.setStealthMode?.(2);
    state.tribulating = true;
    let result;
    try {
      const cands = Array.isArray(asc.guardian_candidates) ? asc.guardian_candidates : [];
      const chosenGuard = cands.find((c) => String(c.account_id) === String(state.tribGuardianId || '')) || null;
      const ownedTribEff = Number(asc.next?.trib_owned_eff ?? 0);
      const maxAffordEff = Math.max(1, Math.min(3, Math.floor(ownedTribEff + 1e-6)));
      const pillEffTarget = Math.max(1, Math.min(maxAffordEff, Number(state.tribPillEffTarget || 1)));
      result = await root.InkAscension.enter({
        site, asc, useElixir, useJindan: Boolean(useJindan || asc.dongfu_jindan_buff || w.dongfu?.jindan_buff || asc.jindan_active),
        pillEffTarget,
        guardianId: chosenGuard ? chosenGuard.account_id : '',
        guardianName: chosenGuard ? chosenGuard.name : '',
        guardianBonus: chosenGuard ? Number(chosenGuard.bonus_rate || 0) : 0,
        palette: { ...basePal, edge: talent?.color || basePal.edge },
        swordShape: talent?.sword_shape || 'classic',
        sound: playSwordChime,
        submit: async (stats) => {
          if (state.world?.ascension?.stage !== site.stage || !state.world.ascension.can_attempt)
            throw new Error('境界或渡劫条件已变化，请重新登台');
          const res = await doAction('ascension_start', stats, true);
          if (!res?.tribulation) throw new Error(res?.issue || '未收到渡劫结算，请返回查看当前境界');
          return res.tribulation;
        },
      });
    } catch (err) {
      console.warn('[升仙台]', err);
      toast('升仙台暂未开启，请重试', true);
    } finally {
      state.tribulating = false;
      bw?.setStealthMode?.(state.moyuMode || 0);
      renderHud();
      syncOpenWorldEngine();
      if (state.drawerOpen) renderDrawer();
    }
    if (result?.success) {
      spiritSay(result.is_sword_incarnation ? '人剑合一，剑灵化形出世！' : `恭贺主人渡过「${result.trib_name}」，晋入${result.to_realm}！`);
      if ((result.unlock_talent_choice || state.world?.class_talent?.pending_choice) && !state.world?.class_talent?.current?.id)
        setTimeout(() => openTalentModal(true), 120);
    }
    return true;
  }

  function closeSchedulePopover() {
    const pop = $('#web-schedule-popover');
    const pill = $('#web-schedule-pill');
    state.schedulePopoverOpen = false;
    if (pop) pop.hidden = true;
    if (pill) pill.setAttribute('aria-expanded', 'false');
  }

  function openSchedulePopover() {
    if (state.moyuMode > 0 || isAnyModalOpen()) return;
    closeRegionPopover();
    const pop = $('#web-schedule-popover');
    const pill = $('#web-schedule-pill');
    if (!pop) return;
    renderSchedulePill(true);
    pop.hidden = false;
    state.schedulePopoverOpen = true;
    if (pill) pill.setAttribute('aria-expanded', 'true');
  }

  function toggleSchedulePopover() {
    if (state.schedulePopoverOpen) closeSchedulePopover();
    else openSchedulePopover();
  }

  function renderSchedulePill(forcePop = false) {
    const pill = $('#web-schedule-pill');
    const pop = $('#web-schedule-popover');
    if (!pill) return;
    const sched = state.world?.xx?.schedule || null;
    if (!sched) {
      pill.hidden = true;
      if (pop) pop.hidden = true;
      return;
    }
    pill.hidden = false;
    const mode = String(sched.mode || 'meditate');
    const label = String(sched.label || '静室吐纳');
    const pct = Math.max(0, Math.min(100, Number(sched.progress_pct || 0)));
    const expHr = Number(sched.exp_per_hr || 0);
    const remCnt = Number(sched.remaining_count || 0);
    const sh = sched.shelved || null;
    const qLen = Array.isArray(sched.queue) ? sched.queue.length : 0;

    const dot = $('#web-sched-dot');
    if (dot) {
      dot.className = `web-sched-dot is-${mode}`;
    }
    setTextIfChanged('web-sched-lbl', label);
    const pctTxt = mode === 'meditate'
      ? `+${expHr.toFixed(0)}修/时`
      : (remCnt > 0 ? `${pct}%·余${remCnt}` : `${pct}%`);
    setTextIfChanged('web-sched-pct', pctTxt);
    pill.classList.toggle('has-shelved', Boolean(sh));

    if (!pop) return;
    const popKey = JSON.stringify([mode, label, pct, expHr, remCnt, sh ? [sh.label, sh.remaining_count] : null, qLen]);
    if (!forcePop && state.hudCache.schedPopKey === popKey) return;
    state.hudCache.schedPopKey = popKey;

    pop.innerHTML = `
      <div class="web-sched-pop-head">
        <strong>今日日程 · ${esc(label)}</strong>
        <span class="web-sched-exp-badge">+${expHr.toFixed(1)} 修/时</span>
      </div>
      <div class="web-sched-prog-row">
        <div class="web-sched-bar"><div class="web-sched-bar-fill is-${esc(mode)}" style="width:${pct}%"></div></div>
        <span>${pct}%${remCnt > 0 ? ` · 剩${remCnt}次` : ' · 持续'}</span>
      </div>
      ${sh ? `
        <div class="web-sched-shelved">
          <span>搁置：<b>${esc(sh.label || '任务')}</b>${sh.remaining_count > 0 ? ` (剩${sh.remaining_count}次)` : ''}</span>
        </div>
      ` : ''}
      ${qLen > 0 ? `<div class="web-sched-q-hint">队列待办：${qLen} 项（可在洞府管理）</div>` : ''}
      <div class="web-sched-pop-acts">
        <button type="button" class="btn-ink" data-xx-sched-quick="resume" ${sh ? '' : 'disabled'}>恢复搁置</button>
        <button type="button" class="btn-ink" data-xx-sched-quick="dongfu">前往洞府</button>
        <button type="button" class="btn-ink" data-xx-sched-quick="adventure">前往历练</button>
      </div>
    `;
  }

  function closeRegionPopover() {
    const pop = $('#web-region-popover');
    const pill = $('#web-landmark-pill');
    state.regionPopoverOpen = false;
    if (pop) pop.hidden = true;
    if (pill) pill.setAttribute('aria-expanded', 'false');
  }

  function openRegionPopover() {
    if (state.moyuMode > 0 || isAnyModalOpen()) return;
    closeSchedulePopover();
    const pop = $('#web-region-popover');
    const pill = $('#web-landmark-pill');
    if (!pop) return;
    syncRegionPopoverActive();
    pop.hidden = false;
    state.regionPopoverOpen = true;
    if (pill) pill.setAttribute('aria-expanded', 'true');
  }

  function toggleRegionPopover() {
    if (state.regionPopoverOpen) closeRegionPopover();
    else openRegionPopover();
  }

  function resolveLandmarkTarget(regionIdOrObj, fallbackName = '') {
    const snap = readMinimapSnapshot();
    const liveList = Array.isArray(snap.landmarks) && snap.landmarks.length ? snap.landmarks : DEFAULT_LANDMARKS;

    if (regionIdOrObj && typeof regionIdOrObj === 'object') {
      return {
        id: String(regionIdOrObj.id || 'town'),
        name: String(regionIdOrObj.name || fallbackName || '青云仙镇'),
        x: Number(regionIdOrObj.x || 0),
        z: Number(regionIdOrObj.z || 0),
      };
    }

    const reqId = String(regionIdOrObj || '').trim();
    const reqName = String(fallbackName || '').trim();

    let found = liveList.find((lm) => lm.id === reqId);
    if (!found && reqName) {
      found = liveList.find((lm) => lm.name === reqName);
    }
    if (!found && (reqId === 'town' || isSafeHubName(reqName))) {
      found = liveList.find((lm) => lm.id === 'sanctum' || lm.id === 'qingyun' || lm.name === '试剑台' || (Math.hypot(Number(lm.x || 0), Number(lm.z || 0)) < 6));
    }
    if (!found && reqName) {
      const shortKey = LANDMARK_NAME_SHORT_MAP[reqName];
      if (shortKey) {
        found = liveList.find((lm) =>
          String(lm.name || '').includes(shortKey)
          || LANDMARK_SHORT_MAP[lm.id] === shortKey
          || LANDMARK_NAME_SHORT_MAP[lm.name] === shortKey
        );
      }
    }
    if (!found) {
      found = DEFAULT_LANDMARKS.find((lm) => lm.id === reqId || lm.name === reqName) || DEFAULT_LANDMARKS[0];
    }
    return {
      id: String(found.id || reqId || 'town'),
      name: String(reqName || found.name || '青云仙镇'),
      x: Number(found.x || 0),
      z: Number(found.z || 0),
    };
  }

  function teleportToRegion(regionIdOrObj, fallbackName = '') {
    if (state.moyuMode > 0) return;
    const target = resolveLandmarkTarget(regionIdOrObj, fallbackName);
    const isTownTarget = target.id === 'sanctum' || target.id === 'town' || isSafeHubName(target.name);
    if (isTownTarget) {
      if (state.autoRoam) setAutoRoam(false, false);
      if (state.world?.xx?.schedule?.mode === 'hunt' || state.world?.zone?.hunting) {
        void doAction('zone_meditate', {}, true);
      }
    }
    const bw = BW();
    if (bw && typeof bw.teleportToLandmark === 'function') {
      bw.teleportToLandmark(target.id);
    } else if (bw && typeof bw.moveToWorldPoint === 'function') {
      if (state.autoRoam) setAutoRoam(false, false);
      bw.moveToWorldPoint(target.x, target.z);
    }
    triggerWarpFlash();
    playSwordChime('dash');
    state.lastLandmarkName = target.name;
    setTextIfChanged('web-landmark-txt', target.name);
    setTextIfChanged('minimap-loc', formatMinimapLocLabel(target.name));
    showRegionEntryBanner(target.name, null, true);
    closeRegionPopover();
    toast(`御剑瞬抵【${target.name}】`);
    renderMinimap();
  }

  function handleExploreInteract(poi) {
    if (!poi || typeof poi !== 'object') return;
    if (state.moyuMode > 0 || isAnyModalOpen()) return;

    const poiName = String(poi.name || poi.label || '山海奇境');
    if (poi.flyingTo) {
      if (state.autoRoam) setAutoRoam(false, false);
      playSwordChime('dash');
      toast(`御剑飞往【${poiName}】`);
      return;
    }

    const poiKey = String(poi.id || poiName);
    const now = Date.now();
    if (poiKey && poiKey === state.lastExploreId && now - state.lastExploreAt < 350) {
      return;
    }
    state.lastExploreId = poiKey;
    state.lastExploreAt = now;

    const drawer = String(poi.drawer || '');
    const kind = String(poi.kind || poi.type || '');

    if (poi.id === 'maiden_chest' || kind === 'maiden_chest') {
      playSwordChime('victory');
      void doAction('xx_maiden_pickup_chest', {}).then((res) => {
        if (res?.issue) toast(res.issue);
        else if (res) toast('已拾取护城天女遗落宝箱！');
      });
      return;
    }

    if (poi.id === 'maiden_shrine' || kind === 'maiden_shrine') {
      closeRegionPopover();
      state.advHubView = 'maiden';
      state.advSeg = 'hunt';
      if (!openDrawer('adventure')) return;
      renderDrawer(true);
      playSwordChime('crit');
      toast('步入【护城天女殿 · 兽潮战报】');
      return;
    }

    if (drawer === 'ascend' || kind === 'town_ascend' || kind === 'ascension_terrace' || poi.id === 'ascension_terrace') {
      const curStage = getCurrentRealmStage();
      if (curStage < poi.minStage) {
        toast(`${poiName} · ${poi.sub}，请先提升境界`);
        return;
      }
      void flyToAscensionTerrace(poi.id);
      return;
    }

    if (drawer === 'cultivate' || drawer === 'dongfu' || drawer === 'bag' || drawer === 'adventure' || drawer === 'settings') {
      closeRegionPopover();
      const subTab = String(poi.subTab || '');
      if (drawer === 'bag' && subTab) state.bagSeg = subTab;
      if (drawer === 'dongfu' && subTab) state.dongfuSeg = subTab;
      if (drawer === 'cultivate' && subTab) state.cultivateSeg = subTab;
      if (drawer === 'adventure' && subTab) state.advSeg = subTab;
      if (!openDrawer(drawer)) return;
      renderDrawer(true);
      playSwordChime('crit');
      toast(`步入【${poiName}】`);
      return;
    }

    if (drawer === 'warp' || kind === 'warp' || kind === 'teleporter') {
      playSwordChime('dash');
      toggleRegionPopover();
      return;
    }

    playSwordChime('victory');
    triggerSpiritBurstFx();

    const kindVerb = kind === 'spring'
      ? '饮下灵泉'
      : kind === 'stele'
        ? '参悟古碑'
        : '开启';
    const rewardText = kind === 'spring'
      ? '灵脉灌顶，修为与剑意大涨！'
      : kind === 'stele'
        ? '悟得古剑真意，修为暴涨！'
        : '斩获大量修为与灵金！';

    toast(`【秘境探索】${kindVerb}${poiName}！${rewardText}`);
    spiritSay(`【秘境探索】${kindVerb}${poiName}！${rewardText}`);
    spawnFloat(`秘境机缘 · ${poiName}!`, 'is-loot', 0);
    chargeIntent(kind === 'stele' ? 35 : 22);

    const specialKills = {
      treasure: kind === 'chest' ? 1 : 0,
      shield: kind === 'stele' ? 1 : 0,
      split: kind === 'spring' ? 1 : 0,
    };
    if (state.world?.epoch && !state.world?.sword_tomb?.active_battle) {
      void doAction('wave_sweep', {
        slain: 4,
        combo: Math.max(state.combo + 3, 5),
        special_kills: specialKills,
      }, true);
    }
  }

  function triggerUlt() {
    const su = readSkillUnlocks();
    if (!su.ult_wanjian_e) {
      toast(su.hints?.ult_wanjian_e || '渡劫晋入【炼气境】即可领悟终极奥义【万剑归宗】(E)！');
      return;
    }
    if (isHeroInTownPeaceZone()) {
      warnTownPeaceZone();
      return;
    }
    const sch = getActiveSchool(state.world);
    const ultName = sch.skills.ult?.name || '万剑归宗';
    if (state.intentCharge >= 100) {
      if (Date.now() - state.lastUltAt < 1400) {
        queueCombatBuffer('ult');
        return;
      }
      state.combatEngageUntil = Date.now() + 2600;
      void triggerWanJianUlt();
    } else {
      toast(`继续运剑积蓄剑意，满 100% 即可释放「${ultName}」(E)`);
    }
  }

  async function triggerWanJianUlt() {
    if (!readSkillUnlocks().ult_wanjian_e) return;
    if (isHeroInTownPeaceZone()) return;
    if (state.intentCharge < 100) return;
    if (Date.now() - state.lastUltAt < 1400) return;
    state.lastUltAt = Date.now();
    state.combatEngageUntil = Math.max(state.combatEngageUntil, Date.now() + 2600);
    state.intentCharge = 0;
    renderIntentBar();

    const sch = getActiveSchool(state.world);
    const ultNameInit = sch.skills.ult?.name || '万剑归宗';
    const pal = MORPH_PALETTES[state.world?.flying_sword?.morph || 'qing'] || MORPH_PALETTES.qing;
    const vfxColor = sch.color || pal.vfx;
    const ultOpt = { schoolId: sch.id, vfxStyle: sch.vfx_style, skillName: ultNameInit };
    const bw = BW();
    let clearedCnt = 0;
    if (bw && typeof bw.castUlt === 'function') {
      const ret = bw.castUlt(vfxColor, ultOpt);
      clearedCnt = typeof ret === 'number' ? ret : Number(ret?.slain || ret?.cleared || 0);
    } else if (bw && typeof bw.clearHordeWithWanJian === 'function') {
      clearedCnt = Number(bw.clearHordeWithWanJian(vfxColor, ultOpt) || 0);
    }

    if (clearedCnt > 0) {
      addCombo(clearedCnt);
      if (!state.world?.sword_tomb?.active_battle) {
        queueWaveSweep(clearedCnt);
      }
    }
    playSwordChime('ult');
    const activeBossBefore = state.world?.sword_tomb?.active_battle || null;
    const res = await doAction('sword_ult', {}, true);
    if (isHeroInTownPeaceZone()) return;
    const ur = res?.ult_result || {};
    const ultName = ur.ult_name || ultNameInit;
    const isBossCrush = Boolean(
      activeBossBefore?.realm_crush
      || state.world?.sword_tomb?.active_battle?.realm_crush
      || res?.boss_result?.realm_crush
      || ur.realm_crush
    );
    if (isBossCrush) {
      maybeSpawnRealmCrushFloat(res || { boss_result: { realm_crush: true } }, true);
    }
    const ab = readAbility();
    const realDmg = Number(ur.dmg || Math.round(ab.dcMax * (3.6 + Math.random() * 0.8)));
    spawnFloat(`-${fmtNum(realDmg)}`, 'is-crit is-finisher', 0, null, null, { dmg: realDmg, crit: true, isFinisher: true, seal: '绝', tag: ultName });
    const healAmt = Number(ur.heal_amt || 0);
    const shieldPct = Number(ur.shield_pct || 0);
    const freezeSec = Number(ur.freeze_sec || 0);
    setTimeout(() => {
      if (isHeroInTownPeaceZone()) return;
      if (shieldPct > 0) {
        spawnFloat(`${ultName} · 护盾+${shieldPct}%`, 'is-loot', -20);
      } else if (healAmt > 0) {
        spawnFloat(`${ultName} · 气血+${fmtNum(healAmt)}`, 'is-exp', -20);
      } else if (freezeSec > 0) {
        spawnFloat(`${ultName} · 定身${freezeSec}s`, 'is-exp', -20);
      } else if (ur.effect_note) {
        spawnFloat(String(ur.effect_note), 'is-loot', -20);
      } else {
        spawnFloat(
          isBossCrush ? '境界碾压!' : ur.is_boss ? '重创妖王!' : clearedCnt > 1 ? `清屏割草 ×${clearedCnt}!` : '剑意共鸣!',
          'is-loot',
          -20
        );
      }
    }, 180);
    spiritSay(ur.is_boss ? `「${ultName}」齐发，重创剑冢妖王！` : `「${ultName}」倾泻，山海妖潮灰飞烟灭！`);
  }

  async function triggerSpiritAssistCast() {
    if (state.tribulating) return;
    const su = readSkillUnlocks();
    if (!su.spirit_skill_q) {
      toast(su.hints?.spirit_skill_q || '突破至【炼体六层】即可领悟剑气绝技 (Q)！');
      return;
    }
    if (isHeroInTownPeaceZone()) {
      warnTownPeaceZone();
      return;
    }
    const ask = state.world?.spirit_bond?.active_skill || null;
    if (!ask) {
      toast('流派绝技尚未就绪');
      return;
    }
    if (state.spiritSkillReadyAt > Date.now() + 80) {
      if (state.spiritSkillReadyAt - Date.now() <= 220) {
        queueCombatBuffer('skill');
      }
      return;
    }

    state.lastSpiritCastAt = Date.now();
    state.combatEngageUntil = Math.max(state.combatEngageUntil, Date.now() + 2600);
    const cdFallback = Math.max(2, Number(ask.cooldown_sec || 10));
    state.spiritSkillReadyAt = Date.now() + cdFallback * 1000;
    updateSpiritSkillButton();

    const res = await doAction('spirit_assist_cast', {}, true);
    if (isHeroInTownPeaceZone()) {
      updateSpiritSkillButton();
      return;
    }
    if (!res?.spirit_skill_result) {
      const freshAsk = state.world?.spirit_bond?.active_skill || null;
      if (freshAsk) {
        const rIn = Number(freshAsk.ready_in || 0);
        state.spiritSkillReadyAt = rIn > 0 ? Date.now() + rIn * 1000 : 0;
      } else {
        state.spiritSkillReadyAt = 0;
      }
      updateSpiritSkillButton();
      if (res?.issue) toast(res.issue, true);
      return;
    }

    const sr = res.spirit_skill_result;
    const sch = getActiveSchool(state.world);
    const form = sr.form || ask.form || activeSpiritFormId();
    const skillName = sr.name || (sch.id !== 'body_temper' ? sch.skills.skill?.name : ask.name) || '古胚震岳';
    const pal = MORPH_PALETTES[state.world?.flying_sword?.morph || 'qing'] || MORPH_PALETTES.qing;
    const vfxColor = sch.color || pal.vfx;
    const skillOpt = {
      schoolId: sr.school_id || sch.id,
      vfxStyle: sr.vfx_style || sch.vfx_style,
      skillName,
    };
    const bw = BW();
    let vfxSlain = 0;
    if (bw && typeof bw.castSpiritSkill === 'function') {
      const vfx = bw.castSpiritSkill(form, vfxColor, Number(sr.freeze_sec || 0), skillOpt);
      vfxSlain = Number(vfx?.slain || 0);
    } else if (bw && typeof bw.triggerSpiritUltimate === 'function') {
      const vfx = bw.triggerSpiritUltimate(form, vfxColor, Number(sr.freeze_sec || 0), skillOpt);
      vfxSlain = Number(vfx?.slain || 0);
    }

    playSwordChime(form === 'primordial' || sr.killed ? 'victory' : 'ult');
    const dmg = Number(sr.dmg || 0);
    spawnFloat(`-${fmtNum(dmg)}`, 'is-crit', 0, null, null, { dmg, crit: true, seal: '技', tag: skillName });
    const shieldPct = Number(sr.shield_pct || 0);
    const healAmt = Number(sr.heal_amt || 0);
    const freezeSec = Number(sr.freeze_sec || 0);
    if (shieldPct > 0 || healAmt > 0 || freezeSec > 0 || sr.effect_note) {
      setTimeout(() => {
        if (isHeroInTownPeaceZone()) return;
        if (shieldPct > 0) {
          spawnFloat(`${skillName} · 护盾+${shieldPct}%`, 'is-loot', -18);
        } else if (healAmt > 0) {
          spawnFloat(`${skillName} · 气血+${fmtNum(healAmt)}`, 'is-exp', -18);
        } else if (freezeSec > 0) {
          spawnFloat(`${skillName} · 定身${freezeSec}s`, 'is-exp', -18);
        } else if (sr.effect_note) {
          spawnFloat(String(sr.effect_note), 'is-loot', -18);
        }
      }, 170);
    }
    const comboAdd = Math.max(1, Number(sr.cleared || 0), vfxSlain);
    addCombo(comboAdd);

    spiritSay(`${sch.school_name}绝技「${skillName}」已发！`);
    updateSpiritSkillButton();
  }

  /* ==========================================================================
     11. 宋画团扇山海舆图小地图 (离屏底图零开销缓存 + 实时动效层) & 扩容九州全图
     ========================================================================== */
  const MINIMAP_STREAM_POINTS = (() => {
    const pts = [];
    for (let z = -146; z <= 146; z += 7) {
      const x = -76 + Math.sin((z - 14.0) * 0.042) * 9.5 + Math.sin(z * 0.019) * 3.0;
      pts.push({ x, z });
    }
    return pts;
  })();

  let minimapBaseCanvas = null;
  let minimapBaseKey = '';
  let minimapMode = 'local'; // 'local' (近景随行) | 'world' (九州全览)

  function toggleMinimapZoomMode(nextMode = null) {
    minimapMode = (nextMode === 'local' || nextMode === 'world')
      ? nextMode
      : (minimapMode === 'local' ? 'world' : 'local');
    minimapBaseKey = '';
    const btn = $('#btn-minimap-zoom');
    if (btn) {
      btn.textContent = minimapMode === 'local' ? '近景' : '全览';
      btn.classList.toggle('is-world', minimapMode === 'world');
    }
    renderMinimap();
  }

  function showRegionEntryBanner(regionName, engineLm = null, immediate = false) {
    const name = String(regionName || '').trim();
    if (!name) return;
    const banner = $('#web-region-entry-banner');
    if (!banner) return;
    if (state.moyuMode > 0 || state.drawerOpen || state.hudHidden || isAnyModalOpen()) return;
    const bossEl = $('#boss-banner');
    if (bossEl && !bossEl.hidden) return;

    const now = Date.now();
    if (!immediate && name === state.lastBannerRegion && now - state.lastBannerAt < 4500) return;
    if (!immediate && now - state.lastBannerAt < 1400) return;

    state.lastBannerRegion = name;
    state.lastBannerAt = now;

    const titleEl = $('#wreb-title');
    const subEl = $('#wreb-sub');
    if (titleEl) titleEl.textContent = `踏入 · ${name}`;
    if (subEl) subEl.textContent = getRegionEntrySubtitle(name, engineLm);

    banner.hidden = false;
    banner.classList.remove('is-showing');
    void banner.offsetWidth;
    banner.classList.add('is-showing');

    clearTimeout(state.regionBannerTimer);
    state.regionBannerTimer = setTimeout(() => {
      banner.classList.remove('is-showing');
      banner.hidden = true;
    }, 2280);
  }

  function readMinimapSnapshot() {
    const bw = BW();
    const ws = bw?.getWorldState?.() || null;
    const mm = bw?.getMinimapData?.()
      || bw?.getMinimapState?.()
      || bw?.getState?.()
      || null;
    const raw = ws ? { ...(mm || {}), ...ws } : mm;

    if (!raw) {
      return {
        worldRadius: 236,
        townSafeRadius: 23,
        streamPoints: null,
        roads: null,
        player: { x: 0, z: 0, yaw: 0 },
        landmarks: DEFAULT_LANDMARKS,
        explorePois: [],
        mobs: [],
        allies: [],
        peers: [],
        moveTarget: null,
        nearestLandmark: '青云仙镇',
      };
    }

    const pRaw = raw.player || raw.hero || {};
    const hRaw = raw.hero || {};
    const player = {
      x: Number(pRaw.x ?? raw.px ?? 0),
      z: Number(pRaw.z ?? raw.pz ?? 0),
      yaw: Number(pRaw.rot ?? pRaw.yaw ?? pRaw.rotY ?? pRaw.angle ?? pRaw.heading ?? 0),
    };
    const landmarks = (Array.isArray(raw.landmarks) && raw.landmarks.length)
      ? raw.landmarks
      : DEFAULT_LANDMARKS;
    const explorePois = Array.isArray(raw.explorePois) ? raw.explorePois
      : Array.isArray(raw.pois) ? raw.pois : [];
    const mobs = Array.isArray(raw.mobs) ? raw.mobs
      : Array.isArray(raw.enemies) ? raw.enemies
        : Array.isArray(raw.horde) ? raw.horde : [];
    const allies = Array.isArray(raw.allies) ? raw.allies
      : Array.isArray(raw.party) ? raw.party : [];
    const peers = Array.isArray(raw.peers) ? raw.peers : [];
    const worldRadius = Math.max(20, Number(raw.worldRadius ?? raw.radius ?? raw.mapRadius ?? 236));
    const townSafeRadius = Number.isFinite(Number(raw.townSafeRadius))
      ? Math.max(8, Number(raw.townSafeRadius))
      : 23;
    const streamPoints = (Array.isArray(raw.streamPoints) && raw.streamPoints.length >= 2)
      ? raw.streamPoints
      : null;
    const roads = (Array.isArray(raw.roads) && raw.roads.length)
      ? raw.roads
      : null;
    const moveTarget = raw.moveTarget || raw.targetPos || null;

    let nearest = typeof raw.nearestLandmark === 'string'
      ? raw.nearestLandmark
      : (raw.nearestLandmark?.name || raw.landmark?.name || raw.landmark || '');
    if (!nearest && landmarks.length) {
      let bestDist = Infinity;
      for (const lm of landmarks) {
        const d = Math.hypot((lm.x || 0) - player.x, (lm.z || 0) - player.z);
        if (d < bestDist) {
          bestDist = d;
          nearest = lm.name || lm.short || '山海野径';
        }
      }
    }

    return {
      worldRadius,
      townSafeRadius,
      streamPoints,
      roads,
      player,
      landmarks,
      explorePois,
      mobs,
      allies,
      peers,
      moveTarget,
      nearestLandmark: nearest || '青云仙镇',
      landmark: raw.landmark || null,
      heroHp: Number.isFinite(Number(hRaw.hp ?? raw.heroHp)) ? Number(hRaw.hp ?? raw.heroHp) : NaN,
      heroMaxHp: Number.isFinite(Number(hRaw.maxHp ?? raw.heroMaxHp)) ? Number(hRaw.maxHp ?? raw.heroMaxHp) : NaN,
      heroShield: Number.isFinite(Number(hRaw.shield ?? raw.heroShield)) ? Number(hRaw.shield ?? raw.heroShield) : 0,
      heroInTown: hRaw.inTown !== undefined ? Boolean(hRaw.inTown) : null,
      heroDangerLv: Number.isFinite(Number(hRaw.dangerLv)) ? Number(hRaw.dangerLv) : null,
      heroDangerLabel: typeof hRaw.dangerLabel === 'string' ? hRaw.dangerLabel : '',
      targetMob: raw.targetMob || raw.lockedMob || null,
      regionDanger: raw.regionDanger || raw.danger || null,
      rallyState: raw.rallyState || raw.rally || null,
    };
  }

  function resolveStreamPoints(snap) {
    if (Array.isArray(snap.streamPoints) && snap.streamPoints.length >= 2) {
      return snap.streamPoints;
    }
    const ratio = snap.worldRadius / 148;
    return MINIMAP_STREAM_POINTS.map((p) => ({ x: p.x * ratio, z: p.z * ratio }));
  }

  function resolveRoadSegments(snap) {
    const lmById = Object.create(null);
    for (const lm of snap.landmarks) {
      const cid = resolveRegionCanonicalId(lm.id || lm.name, lm);
      lmById[cid] = lm;
      if (lm.id) lmById[lm.id] = lm;
    }
    const segs = [];
    if (Array.isArray(snap.roads) && snap.roads.length) {
      for (const rd of snap.roads) {
        if (!rd) continue;
        if (Array.isArray(rd.points) && rd.points.length >= 2) {
          segs.push({ points: rd.points, biome: rd.biome || '' });
          continue;
        }
        const fromPt = (rd.from && typeof rd.from === 'object')
          ? rd.from
          : (lmById[rd.from] || { x: 0, z: 0 });
        const toPt = (rd.to && typeof rd.to === 'object')
          ? rd.to
          : (lmById[rd.to] || null);
        if (fromPt && toPt) {
          segs.push({ from: fromPt, to: toPt, biome: rd.biome || resolveRegionCanonicalId(rd.to, toPt) });
        }
      }
    }
    if (segs.length) return segs;
    const townLm = lmById.sanctum || { x: 0, z: 0 };
    for (const lm of snap.landmarks) {
      const cid = resolveRegionCanonicalId(lm.id || lm.name, lm);
      if (cid === 'sanctum') continue;
      segs.push({ from: townLm, to: lm, biome: cid });
    }
    return segs;
  }

  function drawPaintedBiomeMotif(ctx, cid, x, y, s = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (cid === 'bamboo') {
      // 幽篁竹海：三株清翠修竹 + 竹节与轻叶
      ctx.strokeStyle = 'rgba(34, 96, 68, 0.84)';
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(-4.2, 5.2); ctx.quadraticCurveTo(-4.8, 0.2, -3.6, -5.6);
      ctx.moveTo(0.2, 5.6); ctx.quadraticCurveTo(0.6, 0.0, -0.2, -6.2);
      ctx.moveTo(4.4, 5.0); ctx.quadraticCurveTo(3.9, 0.8, 5.0, -4.4);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(34, 96, 68, 0.72)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-3.8, -2.8); ctx.lineTo(-7.2, -4.4);
      ctx.moveTo(-3.6, -1.2); ctx.lineTo(-1.0, -3.1);
      ctx.moveTo(0.0, -3.6); ctx.lineTo(3.4, -5.4);
      ctx.moveTo(4.6, -1.8); ctx.lineTo(7.4, -3.2);
      ctx.stroke();
    } else if (cid === 'brook') {
      // 碧溪浅滩：青碧水波 + 芦苇双穗
      ctx.fillStyle = 'rgba(53, 122, 130, 0.30)';
      ctx.beginPath();
      ctx.ellipse(0, 1.8, 7.4, 3.6, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(38, 102, 110, 0.84)';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(-5.8, 1.6); ctx.quadraticCurveTo(-2.6, 0.1, 0.2, 1.6); ctx.quadraticCurveTo(3.0, 3.0, 5.8, 1.4);
      ctx.moveTo(-4.0, 3.6); ctx.quadraticCurveTo(-4.6, -0.8, -3.2, -5.2);
      ctx.moveTo(3.8, 3.4); ctx.quadraticCurveTo(4.4, -0.6, 3.0, -4.6);
      ctx.stroke();
      ctx.fillStyle = 'rgba(136, 98, 52, 0.85)';
      ctx.beginPath();
      ctx.ellipse(-3.2, -4.6, 1.1, 2.2, 0.15, 0, Math.PI * 2);
      ctx.ellipse(3.0, -4.0, 1.0, 1.9, -0.15, 0, Math.PI * 2);
      ctx.fill();
    } else if (cid === 'grove') {
      // 百草灵坡：叠翠药坡 + 灵草嫩芽
      ctx.fillStyle = 'rgba(77, 133, 82, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 3.6, 7.6, 3.0, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(54, 108, 58, 0.86)';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(-6.2, 3.4); ctx.quadraticCurveTo(-1.0, 0.4, 6.2, 3.4);
      ctx.moveTo(-3.2, 2.0); ctx.lineTo(-3.2, -3.4);
      ctx.moveTo(0.2, 1.4); ctx.lineTo(0.2, -4.8);
      ctx.moveTo(3.4, 2.2); ctx.lineTo(3.4, -2.8);
      ctx.stroke();
      ctx.fillStyle = 'rgba(77, 133, 82, 0.88)';
      ctx.beginPath();
      ctx.ellipse(-4.6, -2.6, 1.8, 0.9, -0.45, 0, Math.PI * 2);
      ctx.ellipse(1.6, -3.8, 1.9, 0.95, 0.45, 0, Math.PI * 2);
      ctx.ellipse(4.6, -2.0, 1.6, 0.85, 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (cid === 'foothill') {
      // 青石古道：石阶曲径 + 苍松微影
      ctx.strokeStyle = 'rgba(84, 96, 66, 0.78)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-4.8, 5.2); ctx.quadraticCurveTo(0.4, 1.4, -1.0, -4.6);
      ctx.moveTo(3.6, 4.6); ctx.lineTo(3.6, -3.8);
      ctx.stroke();
      ctx.fillStyle = 'rgba(92, 106, 72, 0.82)';
      ctx.beginPath();
      ctx.moveTo(3.6, -5.6); ctx.lineTo(0.4, -1.2); ctx.lineTo(6.8, -1.2); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(128, 122, 106, 0.82)';
      ctx.fillRect(-5.4, 2.6, 2.8, 1.4);
      ctx.fillRect(-3.6, 0.0, 2.8, 1.4);
      ctx.fillRect(-2.4, -2.6, 2.6, 1.3);
    } else if (cid === 'stream') {
      // 墨溪寒潭：幽碧潭心 + 两重柔水涟漪
      ctx.fillStyle = 'rgba(46, 108, 138, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 0.4, 7.6, 4.4, -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(32, 82, 110, 0.78)';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.arc(0, 0.4, 4.4, 0.15, Math.PI - 0.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-5.8, -1.4); ctx.quadraticCurveTo(-2.4, -3.1, 0.4, -1.4); ctx.quadraticCurveTo(3.0, 0.1, 5.8, -1.4);
      ctx.stroke();
    } else if (cid === 'tomb') {
      // 古剑冢：墨丘斜插三柄残古剑
      ctx.fillStyle = 'rgba(84, 58, 48, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 4.4, 7.8, 2.8, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(136, 46, 36, 0.86)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(0, 4.0); ctx.lineTo(0, -5.8);
      ctx.moveTo(-2.4, -2.8); ctx.lineTo(2.4, -2.8);
      ctx.moveTo(-4.4, 4.2); ctx.lineTo(-6.2, -3.2);
      ctx.moveTo(-7.2, -1.0); ctx.lineTo(-4.2, -1.8);
      ctx.moveTo(4.2, 4.2); ctx.lineTo(6.0, -3.0);
      ctx.moveTo(4.0, -1.6); ctx.lineTo(7.0, -0.8);
      ctx.stroke();
    } else if (cid === 'pillars') {
      // 太虚石阵：淡紫八卦阵圈 + 五根太虚灵柱
      ctx.strokeStyle = 'rgba(92, 62, 134, 0.56)';
      ctx.lineWidth = 0.9;
      ctx.setLineDash([2, 1.8]);
      ctx.beginPath();
      ctx.arc(0, 0.4, 5.8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(92, 62, 134, 0.84)';
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI * 0.5 + (i * Math.PI * 2) / 5;
        const px = Math.cos(a) * 5.2;
        const py = 0.4 + Math.sin(a) * 4.4;
        ctx.fillRect(px - 1.1, py - 2.4, 2.2, 4.4);
      }
    } else if (cid === 'crimson') {
      // 落霞赤谷：重峦叠嶂赤岩双峰
      ctx.fillStyle = 'rgba(164, 62, 38, 0.72)';
      ctx.beginPath();
      ctx.moveTo(-7.4, 4.6); ctx.lineTo(-3.2, -4.8); ctx.lineTo(0.8, 1.2);
      ctx.lineTo(3.8, -3.4); ctx.lineTo(7.6, 4.6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(248, 224, 184, 0.74)';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(-4.6, -1.6); ctx.lineTo(-3.2, -4.8); ctx.lineTo(-1.4, -1.2);
      ctx.moveTo(2.4, -0.8); ctx.lineTo(3.8, -3.4); ctx.lineTo(5.2, -0.4);
      ctx.stroke();
    } else if (cid === 'frost') {
      // 玄霜雪峰：黛蓝冰峰 + 皓雪峰巅
      ctx.fillStyle = 'rgba(72, 110, 146, 0.78)';
      ctx.beginPath();
      ctx.moveTo(-7.6, 4.8); ctx.lineTo(-1.8, -5.6); ctx.lineTo(2.8, 2.0);
      ctx.lineTo(5.2, -2.4); ctx.lineTo(8.0, 4.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(252, 250, 245, 0.94)';
      ctx.beginPath();
      ctx.moveTo(-3.6, -2.0); ctx.lineTo(-1.8, -5.6); ctx.lineTo(0.0, -2.0);
      ctx.lineTo(-1.0, -1.3); ctx.lineTo(-1.8, -2.4); ctx.lineTo(-2.6, -1.3);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(4.0, -0.3); ctx.lineTo(5.2, -2.4); ctx.lineTo(6.4, -0.3);
      ctx.closePath();
      ctx.fill();
    } else if (cid === 'lotus') {
      // 青莲秘境：碧池清莲五瓣 + 金蕊
      ctx.fillStyle = 'rgba(42, 126, 104, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 2.2, 7.4, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(38, 122, 100, 0.84)';
      ctx.beginPath();
      ctx.moveTo(0, -5.6); ctx.quadraticCurveTo(3.0, -1.4, 0, 2.6); ctx.quadraticCurveTo(-3.0, -1.4, 0, -5.6);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-5.8, 0.8); ctx.quadraticCurveTo(-2.6, -2.6, 0, 2.4); ctx.quadraticCurveTo(-3.0, 2.6, -5.8, 0.8);
      ctx.moveTo(5.8, 0.8); ctx.quadraticCurveTo(2.6, -2.6, 0, 2.4); ctx.quadraticCurveTo(3.0, 2.6, 5.8, 0.8);
      ctx.fill();
      ctx.fillStyle = '#d4a23e';
      ctx.beginPath();
      ctx.arc(0, 0.2, 1.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const MINIMAP_WATER_POOLS = [
    { id: 'brook',     x: -76,  z: 12,  rx: 10.5, rz: 8.5,  color: 'rgba(66, 134, 132, 0.34)', stroke: 'rgba(46, 104, 102, 0.44)' },
    { id: 'stream',    x: -126, z: 20,  rx: 13.0, rz: 10.5, color: 'rgba(54, 118, 136, 0.40)', stroke: 'rgba(38, 92, 112, 0.50)' },
    { id: 'lotus',     x: -134, z: 142, rx: 14.5, rz: 12.0, color: 'rgba(52, 130, 108, 0.38)', stroke: 'rgba(36, 98, 82, 0.48)' },
    { id: 'east_reef', x: 150,  z: 138, rx: 16.5, rz: 13.5, color: 'rgba(48, 116, 132, 0.38)', stroke: 'rgba(34, 88, 104, 0.48)' },
  ];

  function drawInkScrollMapLayer(ctx, w, h, snap, realmStage, viewCenterX, viewCenterZ, scale, isLocal) {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const toPx = (wx, wz) => ({
      x: cx + (Number(wx || 0) - viewCenterX) * scale,
      y: cy + (Number(wz || 0) - viewCenterZ) * scale,
    });
    const sansStack = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif';

    // 1. 温润生宣底色 + 四角淡墨收边暗晕
    const bgGrad = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.14, cx, cy, Math.max(w, h) * 0.72);
    bgGrad.addColorStop(0, '#faf6ec');
    bgGrad.addColorStop(0.68, '#f1e9d7');
    bgGrad.addColorStop(1, '#e4d8c0');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // 极轻宣纸经纬虚格（堪舆图制图感，绝不喧宾夺主）
    const gridWorld = isLocal ? 40 : 80;
    const gridPx = gridWorld * scale;
    if (gridPx >= 18) {
      ctx.save();
      ctx.strokeStyle = 'rgba(84, 72, 54, 0.065)';
      ctx.lineWidth = 0.75;
      const startWx = Math.floor((viewCenterX - w / (2 * scale)) / gridWorld) * gridWorld;
      const endWx = viewCenterX + w / (2 * scale) + gridWorld;
      const startWz = Math.floor((viewCenterZ - h / (2 * scale)) / gridWorld) * gridWorld;
      const endWz = viewCenterZ + h / (2 * scale) + gridWorld;
      ctx.beginPath();
      for (let gx = startWx; gx <= endWx; gx += gridWorld) {
        const px = toPx(gx, 0).x;
        ctx.moveTo(px, 0);
        ctx.lineTo(px, h);
      }
      for (let gz = startWz; gz <= endWz; gz += gridWorld) {
        const py = toPx(0, gz).y;
        ctx.moveTo(0, py);
        ctx.lineTo(w, py);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 2. 世界疆界与同心三环轻墨虚线（r=82 内环新手圈 / r=158 中环 / r=worldRadius 外疆）
    const originPx = toPx(0, 0);
    ctx.save();
    const rings = [
      { r: 82, stroke: 'rgba(45, 110, 88, 0.24)', dash: [3, 3.5] },
      { r: 158, stroke: 'rgba(138, 97, 28, 0.22)', dash: [3.5, 4] },
      { r: snap.worldRadius, stroke: 'rgba(56, 48, 38, 0.26)', dash: [5, 4] },
    ];
    for (const rg of rings) {
      ctx.setLineDash(rg.dash);
      ctx.strokeStyle = rg.stroke;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(originPx.x, originPx.y, rg.r * scale, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 整理十一域数据
    const regions = [];
    let townRegion = null;
    for (const lm of snap.landmarks) {
      const cid = resolveRegionCanonicalId(lm.id || lm.name, lm);
      const meta = WORLD_MAP_REGIONS_META.find((r) => r.id === cid) || null;
      const pt = toPx(lm.x, lm.z);
      const terWorld = Number(lm.territoryR || meta?.territoryR || (cid === 'sanctum' ? snap.townSafeRadius : 34));
      const item = {
        lm, cid, meta,
        ring: Number(lm.ring ?? meta?.ring ?? (cid === 'sanctum' ? 0 : 2)),
        name: meta?.name || lm.name || '山海秘境',
        short: meta?.short || LANDMARK_SHORT_MAP[cid] || (meta?.name || lm.name || '').slice(0, 2),
        x: pt.x, y: pt.y,
        terR: Math.max(8, terWorld * scale),
        pal: BIOME_MAP_PALETTES[cid] || BIOME_MAP_PALETTES.sanctum,
      };
      if (cid === 'sanctum') townRegion = item;
      else regions.push(item);
    }

    // 3. 柔和矿物水墨晕染疆域（去除杂乱粗虚线圆，改用极淡宣纸色晕）
    for (const reg of regions) {
      if (reg.x < -reg.terR * 1.4 || reg.x > w + reg.terR * 1.4 || reg.y < -reg.terR * 1.4 || reg.y > h + reg.terR * 1.4) continue;
      const rWash = reg.terR * (isLocal ? 1.15 : 1.02);
      const grad = ctx.createRadialGradient(reg.x, reg.y, 1, reg.x, reg.y, rWash);
      grad.addColorStop(0, `rgba(${reg.pal.rgb}, ${(reg.pal.fillAlpha * 1.05).toFixed(3)})`);
      grad.addColorStop(0.65, `rgba(${reg.pal.rgb}, ${(reg.pal.fillAlpha * 0.45).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${reg.pal.rgb}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(reg.x, reg.y, rWash, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. 青绿水脉：墨溪长河 + 四大水域湖湾
    const streamPts = resolveStreamPoints(snap);
    if (streamPts.length >= 2) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < streamPts.length; i++) {
        const sp = toPx(streamPts[i].x, streamPts[i].z);
        if (i === 0) ctx.moveTo(sp.x, sp.y);
        else ctx.lineTo(sp.x, sp.y);
      }
      ctx.strokeStyle = 'rgba(66, 134, 146, 0.22)';
      ctx.lineWidth = isLocal ? 7.5 : 4.2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(46, 106, 126, 0.44)';
      ctx.lineWidth = isLocal ? 3.2 : 1.9;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(248, 245, 236, 0.56)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    }

    for (const wp of MINIMAP_WATER_POOLS) {
      const p = toPx(wp.x, wp.z);
      const rx = Math.max(4, wp.rx * scale);
      const ry = Math.max(3.4, wp.rz * scale);
      if (p.x < -rx - 4 || p.x > w + rx + 4 || p.y < -ry - 4 || p.y > h + ry + 4) continue;
      ctx.save();
      ctx.fillStyle = wp.color;
      ctx.strokeStyle = wp.stroke;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx, ry, -0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 留白水纹
      ctx.strokeStyle = 'rgba(250, 247, 238, 0.62)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(p.x - rx * 0.42, p.y - ry * 0.12);
      ctx.lineTo(p.x + rx * 0.36, p.y - ry * 0.12);
      ctx.moveTo(p.x - rx * 0.24, p.y + ry * 0.22);
      ctx.lineTo(p.x + rx * 0.44, p.y + ry * 0.22);
      ctx.stroke();
      ctx.restore();
    }

    // 5. 山海古道（暖赭淡墨虚线，清爽不杂乱）
    const roadSegs = resolveRoadSegments(snap);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < roadSegs.length; i++) {
      const seg = roadSegs[i];
      ctx.beginPath();
      if (seg.points) {
        for (let k = 0; k < seg.points.length; k++) {
          const p = toPx(seg.points[k].x, seg.points[k].z);
          if (k === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
      } else {
        const p0 = toPx(seg.from.x, seg.from.z);
        const p1 = toPx(seg.to.x, seg.to.z);
        const mx = (p0.x + p1.x) * 0.5;
        const my = (p0.y + p1.y) * 0.5;
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        const curveSign = (i % 2 === 0 ? 1 : -1) * Math.min(8, len * 0.12);
        ctx.moveTo(p0.x, p0.y);
        ctx.quadraticCurveTo(mx - (dy / len) * curveSign, my + (dx / len) * curveSign, p1.x, p1.y);
      }
      ctx.strokeStyle = 'rgba(148, 120, 78, 0.24)';
      ctx.lineWidth = isLocal ? 3.0 : 1.9;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(104, 82, 50, 0.34)';
      ctx.lineWidth = 0.85;
      ctx.setLineDash([2.5, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    // 6. 青云仙镇城郭（方城双垣 + 四门 + 十字坊街）
    const tx = townRegion ? townRegion.x : originPx.x;
    const ty = townRegion ? townRegion.y : originPx.y;
    const townR = Math.max(9, snap.townSafeRadius * scale);
    if (tx > -townR - 16 && tx < w + townR + 16 && ty > -townR - 16 && ty < h + townR + 16) {
      const wallHalf = Math.max(6.5, townR * 0.56);
      ctx.save();
      ctx.fillStyle = 'rgba(250, 246, 236, 0.90)';
      ctx.fillRect(tx - wallHalf, ty - wallHalf, wallHalf * 2, wallHalf * 2);
      ctx.strokeStyle = 'rgba(37, 93, 79, 0.76)';
      ctx.lineWidth = 1.25;
      ctx.strokeRect(tx - wallHalf, ty - wallHalf, wallHalf * 2, wallHalf * 2);
      if (wallHalf >= 11) {
        ctx.strokeStyle = 'rgba(37, 93, 79, 0.26)';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(tx - wallHalf + 2, ty);
        ctx.lineTo(tx + wallHalf - 2, ty);
        ctx.moveTo(tx, ty - wallHalf + 2);
        ctx.lineTo(tx, ty + wallHalf - 2);
        ctx.stroke();
      }
      // 城心太极微印
      ctx.fillStyle = '#255d4f';
      ctx.beginPath();
      ctx.arc(tx, ty, isLocal ? 2.8 : 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6B. 十境山海升仙台金菱印（当前适用阶位带古金脉冲环）
    const terraces = BW()?.ASCENSION_TERRACES || [];
    for (const tr of terraces) {
      if (tr.worldMap !== getActiveWorldMapId()) continue;
      const tp = toPx(tr.x, tr.z);
      if (tp.x < -8 || tp.x > w + 8 || tp.y < -8 || tp.y > h + 8) continue;
      const isCurTier = realmStage >= tr.minStage && realmStage <= tr.maxStage;
      const r = isLocal ? (isCurTier ? 4.4 : 3.4) : (isCurTier ? 3.5 : 2.6);
      ctx.save();
      ctx.translate(tp.x, tp.y);
      ctx.fillStyle = isCurTier ? '#d49a2a' : '#8e7346';
      ctx.strokeStyle = '#faf6ec';
      ctx.lineWidth = isCurTier ? 1.15 : 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 7. 地域山名印签（带碰撞避让，彻底告别文字叠压）
    const dangerDotColors = { safe: '#255d4f', fair: '#2b6e58', danger: '#b27a1c', deadly: '#9e3026' };
    const placedBoxes = [];
    const drawCleanLabel = (text, lx, ly, isTown, dangerCode) => {
      if (lx < 16 || lx > w - 16 || ly < 16 || ly > h - 14) return;
      ctx.save();
      ctx.font = `600 ${isTown ? (isLocal ? 10.5 : 8.8) : (isLocal ? 9.8 : 8.2)}px ${sansStack}`;
      const tw = ctx.measureText(text).width;
      const box = { x0: lx - tw * 0.5 - 5, y0: ly - 6, x1: lx + tw * 0.5 + 3, y1: ly + 6 };
      // 防重叠碰撞检测
      for (const b of placedBoxes) {
        if (!(box.x1 < b.x0 || box.x0 > b.x1 || box.y1 < b.y0 || box.y0 > b.y1)) {
          ctx.restore();
          return;
        }
      }
      placedBoxes.push(box);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3.0;
      ctx.strokeStyle = 'rgba(250, 246, 236, 0.94)';
      ctx.strokeText(text, lx, ly);
      ctx.fillStyle = isTown ? '#1d2d28' : '#2f2922';
      ctx.fillText(text, lx, ly);

      if (!isTown) {
        const dotX = lx - tw * 0.5 - 4.2;
        ctx.fillStyle = dangerDotColors[dangerCode] || '#2b6e58';
        ctx.strokeStyle = 'rgba(250, 246, 236, 0.94)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(dotX, ly, 2.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    };

    // 仙镇优先占位
    if (townRegion) {
      const wallHalf = Math.max(6.5, townR * 0.56);
      drawCleanLabel(isLocal ? '青云仙镇' : '仙镇', tx, ty + wallHalf + 7.5, true, 'safe');
    }
    // 近景显示全名，全览显示短名以防拥挤
    for (const reg of regions) {
      if (reg.x < 10 || reg.x > w - 10 || reg.y < 14 || reg.y > h - 12) continue;
      const danger = computeRegionDanger(reg.cid, realmStage, reg.lm);
      const lbl = isLocal ? reg.name : (reg.short || reg.name.slice(0, 2));
      drawCleanLabel(lbl, reg.x, reg.y + (isLocal ? 6 : 5), false, danger.code);
    }
  }

  function buildMinimapBaseCanvas(cssW, cssH, dpr, snap, realmStage) {
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (!minimapBaseCanvas) {
      minimapBaseCanvas = document.createElement('canvas');
    }
    minimapBaseCanvas.width = targetW;
    minimapBaseCanvas.height = targetH;
    const ctx = minimapBaseCanvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    const scale = (Math.min(cssW, cssH) * 0.455) / snap.worldRadius;
    drawInkScrollMapLayer(ctx, cssW, cssH, snap, realmStage, 0, 0, scale, false);
  }

  function renderMinimap() {
    if (state.moyuMode > 0 || document.hidden) return;
    const canvas = $('#web-minimap-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, root.devicePixelRatio || 1);
    const cssW = Math.round(canvas.clientWidth || 212);
    const cssH = Math.round(canvas.clientHeight || 172);
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const w = cssW;
    const h = cssH;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const snap = readMinimapSnapshot();
    const realmStage = getCurrentRealmStage();
    const isLocal = minimapMode === 'local';

    // 近景模式以主角为中心（视距半径 ~92m），全览模式居中展示九州全境
    const viewCenterX = isLocal ? snap.player.x : 0;
    const viewCenterZ = isLocal ? snap.player.z : 0;
    const scale = isLocal
      ? (Math.min(w, h) * 0.5) / 92
      : (Math.min(w, h) * 0.455) / snap.worldRadius;

    const toMap = (wx, wz) => ({
      x: cx + (Number(wx || 0) - viewCenterX) * scale,
      y: cy + (Number(wz || 0) - viewCenterZ) * scale,
    });

    ctx.clearRect(0, 0, w, h);

    // 1. 底图绘制（全览走离屏缓存，近景随主角实时平移绘制）
    if (isLocal) {
      drawInkScrollMapLayer(ctx, w, h, snap, realmStage, viewCenterX, viewCenterZ, scale, true);
    } else {
      const lmSig = snap.landmarks.map((l) => `${l.id || l.name}:${Math.round(l.x || 0)},${Math.round(l.z || 0)}`).join(';');
      const baseKey = `${w}x${h}|${dpr}|${Math.round(snap.worldRadius)}|${Math.round(snap.townSafeRadius * 10)}|${realmStage}|${snap.streamPoints ? snap.streamPoints.length : 0}|${lmSig}`;
      if (!minimapBaseCanvas || minimapBaseKey !== baseKey) {
        minimapBaseKey = baseKey;
        buildMinimapBaseCanvas(w, h, dpr, snap, realmStage);
      }
      if (minimapBaseCanvas) {
        ctx.drawImage(minimapBaseCanvas, 0, 0, w, h);
      }
    }

    const nowMs = Date.now();
    const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.0045);

    // 2. 野外探索机缘点（菱形微标：金=秘境宝箱，翠=灵泉/古剑碑）
    for (const poi of snap.explorePois) {
      if (poi.isTownBuilding || poi.ready === false || poi.collected || poi.claimed || poi.active === false) continue;
      const pp = toMap(Number(poi.x || 0), Number(poi.z || 0));
      if (pp.x < -6 || pp.x > w + 6 || pp.y < -6 || pp.y > h + 6) continue;
      const pKind = String(poi.kind || poi.type || '').toLowerCase();
      const isChest = pKind === 'chest' || pKind === 'treasure';
      const r = isLocal ? (isChest ? 4.0 : 3.4) : (isChest ? 3.2 : 2.7);
      ctx.save();
      ctx.translate(pp.x, pp.y);
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r, 0);
      ctx.closePath();
      ctx.fillStyle = isChest ? '#d29a32' : '#2b7a68';
      ctx.fill();
      ctx.strokeStyle = '#faf6ec';
      ctx.lineWidth = 0.95;
      ctx.stroke();
      ctx.restore();
    }

    // 3. 御剑寻路 / 集合道标虚线轨迹与呼吸到达环
    const pp = toMap(snap.player.x, snap.player.z);
    const activeTarget = (snap.moveTarget && Number.isFinite(snap.moveTarget.x) && Number.isFinite(snap.moveTarget.z))
      ? snap.moveTarget
      : (snap.rallyState?.active && Number.isFinite(snap.rallyState?.x) && Number.isFinite(snap.rallyState?.z)
        ? { x: snap.rallyState.x, z: snap.rallyState.z }
        : null);
    if (activeTarget) {
      const tp = toMap(activeTarget.x, activeTarget.z);
      ctx.save();
      ctx.strokeStyle = 'rgba(37, 93, 79, 0.72)';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([3.5, 2.5]);
      ctx.beginPath();
      ctx.moveTo(pp.x, pp.y);
      ctx.lineTo(tp.x, tp.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(37, 93, 79, ${(0.35 + pulse * 0.45).toFixed(3)})`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, 3.6 + pulse * 2.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. 队友与道友青墨点
    for (const ally of snap.allies) {
      const ap = toMap(Number(ally.x || 0), Number(ally.z || 0));
      if (ap.x < -6 || ap.x > w + 6 || ap.y < -6 || ap.y > h + 6) continue;
      ctx.fillStyle = '#255d4f';
      ctx.strokeStyle = '#faf6ec';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(ap.x, ap.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    for (const peer of snap.peers) {
      const kp = toMap(Number(peer.x || 0), Number(peer.z || 0));
      if (kp.x < -6 || kp.x > w + 6 || kp.y < -6 || kp.y > h + 6) continue;
      ctx.fillStyle = peer.color || '#255d4f';
      ctx.strokeStyle = '#faf6ec';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.arc(kp.x, kp.y, peer.isLive ? 3.0 : 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 5. 妖物与妖王印记（克制清晰，区分普怪 / 精英 / 妖王 / 当前锁敌）
    const lockedUid = snap.targetMob?.uid || snap.targetMob?.id || null;
    for (const mob of snap.mobs) {
      const mp = toMap(Number(mob.x || 0), Number(mob.z || 0));
      if (mp.x < -8 || mp.x > w + 8 || mp.y < -8 || mp.y > h + 8) continue;
      const kind = String(mob.specialKind || mob.kind || mob.special || '');
      const isBoss = !!(mob.boss || mob.isBoss);
      const isElite = !!(mob.elite || mob.isElite);
      const isLocked = lockedUid && (mob.uid === lockedUid || mob.id === lockedUid);

      if (kind === 'treasure') {
        ctx.fillStyle = '#d49d35';
        ctx.strokeStyle = '#faf6ec';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(mp.x, mp.y, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (isBoss) {
        ctx.fillStyle = 'rgba(158, 48, 38, 0.18)';
        ctx.beginPath();
        ctx.arc(mp.x, mp.y, (isLocal ? 7.2 : 5.4) + pulse * 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#9e3026';
        ctx.strokeStyle = '#ecd084';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(mp.x, mp.y, isLocal ? 4.3 : 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (isElite) {
        ctx.save();
        ctx.translate(mp.x, mp.y);
        const er = isLocal ? 3.1 : 2.4;
        ctx.fillStyle = '#b4532a';
        ctx.strokeStyle = '#faf6ec';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(0, -er);
        ctx.lineTo(er, 0);
        ctx.lineTo(0, er);
        ctx.lineTo(-er, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.fillStyle = 'rgba(158, 52, 42, 0.78)';
        ctx.strokeStyle = 'rgba(250, 246, 236, 0.85)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.arc(mp.x, mp.y, isLocal ? 2.35 : 1.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (isLocked) {
        ctx.save();
        ctx.strokeStyle = '#c83a28';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(mp.x, mp.y, (isBoss ? 7.0 : 5.2) + pulse * 1.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 6. 远行回城指引（近景模式下若仙镇在画幅外，边缘给出极简翠墨指归标）
    if (isLocal) {
      const homePx = toMap(0, 0);
      if (homePx.x < 8 || homePx.x > w - 8 || homePx.y < 8 || homePx.y > h - 8) {
        const ang = Math.atan2(homePx.y - cy, homePx.x - cx);
        const edgeX = Math.max(12, Math.min(w - 12, cx + Math.cos(ang) * (w * 0.44)));
        const edgeY = Math.max(14, Math.min(h - 14, cy + Math.sin(ang) * (h * 0.43)));
        ctx.save();
        ctx.translate(edgeX, edgeY);
        ctx.fillStyle = 'rgba(37, 93, 79, 0.88)';
        ctx.strokeStyle = '#faf6ec';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#faf6ec';
        ctx.font = '700 8px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('镇', 0, 0.5);
        ctx.restore();
      }
    }

    // 7. 玩家飞剑指针 + 极柔视野扇面
    const rot = Number.isFinite(snap.player.yaw) ? (snap.player.yaw + Math.PI * 0.5) : 0;
    ctx.save();
    ctx.translate(pp.x, pp.y);
    ctx.rotate(rot);
    if (isLocal) {
      const cone = ctx.createRadialGradient(0, 0, 2, 0, -14, 22);
      cone.addColorStop(0, 'rgba(37, 93, 79, 0.22)');
      cone.addColorStop(1, 'rgba(37, 93, 79, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 22, -Math.PI * 0.5 - 0.46, -Math.PI * 0.5 + 0.46);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#1f6452';
    ctx.strokeStyle = '#faf6ec';
    ctx.lineWidth = 1.3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -7.8);
    ctx.lineTo(2.4, -1.4);
    ctx.lineTo(4.6, 2.8);
    ctx.lineTo(1.5, 2.0);
    ctx.lineTo(0, 5.0);
    ctx.lineTo(-1.5, 2.0);
    ctx.lineTo(-4.6, 2.8);
    ctx.lineTo(-2.4, -1.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 8. 画幅内嵌顶部「北」朱砂微印 + 四角细金折线
    ctx.save();
    ctx.strokeStyle = 'rgba(138, 102, 42, 0.34)';
    ctx.lineWidth = 1;
    const arm = 7;
    const pad = 3.5;
    ctx.beginPath();
    // 四角折角
    ctx.moveTo(pad, pad + arm); ctx.lineTo(pad, pad); ctx.lineTo(pad + arm, pad);
    ctx.moveTo(w - pad - arm, pad); ctx.lineTo(w - pad, pad); ctx.lineTo(w - pad, pad + arm);
    ctx.moveTo(pad, h - pad - arm); ctx.lineTo(pad, h - pad); ctx.lineTo(pad + arm, h - pad);
    ctx.moveTo(w - pad - arm, h - pad); ctx.lineTo(w - pad, h - pad); ctx.lineTo(w - pad, h - pad - arm);
    ctx.stroke();

    // 顶部「北」微印
    ctx.fillStyle = 'rgba(250, 246, 236, 0.88)';
    ctx.strokeStyle = 'rgba(158, 48, 38, 0.45)';
    ctx.lineWidth = 0.8;
    ctx.fillRect(cx - 7, 3, 14, 12);
    ctx.strokeRect(cx - 7, 3, 14, 12);
    ctx.fillStyle = '#9e3026';
    ctx.font = '700 8.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('北', cx, 9.4);
    ctx.restore();

    // 坐标微章更新
    const pxInt = Math.round(snap.player.x || 0);
    const pzInt = Math.round(snap.player.z || 0);
    const dirX = pxInt === 0 ? '' : (pxInt > 0 ? `东${pxInt}` : `西${Math.abs(pxInt)}`);
    const dirZ = pzInt === 0 ? '' : (pzInt > 0 ? `南${pzInt}` : `北${Math.abs(pzInt)}`);
    const coordTxt = (!dirX && !dirZ) ? '中枢 · 0, 0' : `${dirX || '中'} · ${dirZ || '中'}`;
    setTextIfChanged('minimap-coords', coordTxt);

    // 更新地标胶囊、小地图「当前区域 · 阶位」与跨区诗意横幅
    if (snap.nearestLandmark) {
      if (!state.regionBannerHydrated) {
        state.regionBannerHydrated = true;
        state.lastLandmarkName = snap.nearestLandmark;
        state.lastBannerRegion = snap.nearestLandmark;
        setTextIfChanged('web-landmark-txt', snap.nearestLandmark);
        setTextIfChanged('minimap-loc', formatMinimapLocLabel(snap.nearestLandmark, snap.landmark));
      } else if (snap.nearestLandmark !== state.lastLandmarkName) {
        state.lastLandmarkName = snap.nearestLandmark;
        setTextIfChanged('web-landmark-txt', snap.nearestLandmark);
        setTextIfChanged('minimap-loc', formatMinimapLocLabel(snap.nearestLandmark, snap.landmark));
        if (state.regionPopoverOpen) syncRegionPopoverActive();
        state.pendingBannerRegion = snap.nearestLandmark;
        state.pendingBannerSince = nowMs;
      } else if (state.pendingBannerRegion && state.pendingBannerRegion === snap.nearestLandmark && nowMs - state.pendingBannerSince >= 360) {
        const announceName = state.pendingBannerRegion;
        state.pendingBannerRegion = '';
        showRegionEntryBanner(announceName, snap.landmark, false);
      }
    }
    updateCombatHudFromWorld(snap);
  }

  function handleMinimapClick(e) {
    if (e) e.stopPropagation();
    if (state.moyuMode > 0) return;
    openWorldMapModal();
  }

  const WM_SVG_W = 820;
  const WM_SVG_H = 500;
  const WM_ZOOM_MIN = 1.0;
  const WM_ZOOM_MAX = 2.6;

  function closeWorldMapModal() {
    const modal = $('#world-map-modal');
    if (modal) modal.hidden = true;
    state.wmDrag = null;
  }

  function getWorldMapViewportMetrics() {
    const wrap = $('#wm-canvas-wrap') || $('#world-map-card .wm-canvas-wrap');
    const rect = wrap?.getBoundingClientRect?.();
    const wrapW = Math.max(240, Number(rect?.width || 960));
    const wrapH = Math.max(180, Number(rect?.height || 440));
    const svgScale = Math.min(wrapW / WM_SVG_W, wrapH / WM_SVG_H);
    const renderW = WM_SVG_W * svgScale;
    const renderH = WM_SVG_H * svgScale;
    return { wrap, wrapW, wrapH, svgScale, renderW, renderH };
  }

  function clampWorldMapPan(zoom, panX, panY) {
    if (zoom <= 1.001) return { panX: 0, panY: 0 };
    const { wrapW, wrapH, renderW, renderH } = getWorldMapViewportMetrics();
    const maxX = Math.max(0, Math.max(wrapW, renderW) * (zoom - 1) * 0.5);
    const maxY = Math.max(0, Math.max(wrapH, renderH) * (zoom - 1) * 0.5);
    return {
      panX: Math.max(-maxX, Math.min(maxX, Number(panX) || 0)),
      panY: Math.max(-maxY, Math.min(maxY, Number(panY) || 0)),
    };
  }

  function applyWorldMapTransform(smooth = true) {
    const stage = $('#wm-zoom-stage');
    const pctEl = $('#wm-zoom-pct');
    const wrap = $('#wm-canvas-wrap') || $('#world-map-card .wm-canvas-wrap');
    state.wmZoom = Math.max(WM_ZOOM_MIN, Math.min(WM_ZOOM_MAX, Number(state.wmZoom) || WM_ZOOM_MIN));
    const clamped = clampWorldMapPan(state.wmZoom, state.wmPanX, state.wmPanY);
    state.wmPanX = clamped.panX;
    state.wmPanY = clamped.panY;
    if (stage) {
      stage.classList.toggle('is-smooth', Boolean(smooth));
      stage.style.transform = `translate3d(${state.wmPanX.toFixed(1)}px, ${state.wmPanY.toFixed(1)}px, 0) scale(${state.wmZoom.toFixed(3)})`;
    }
    if (pctEl) {
      pctEl.textContent = `${Math.round(state.wmZoom * 100)}%`;
    }
    if (wrap) {
      wrap.classList.toggle('is-zoomed', state.wmZoom > 1.01);
    }
  }

  function setWorldMapZoom(nextZoom, { panX, panY, smooth = true, clearFocus = false } = {}) {
    const prevZoom = state.wmZoom || 1;
    const clampedZ = Math.max(WM_ZOOM_MIN, Math.min(WM_ZOOM_MAX, Number(nextZoom) || WM_ZOOM_MIN));
    const nx = panX !== undefined
      ? panX
      : (clampedZ <= 1.001 ? 0 : state.wmPanX * (clampedZ / Math.max(0.01, prevZoom)));
    const ny = panY !== undefined
      ? panY
      : (clampedZ <= 1.001 ? 0 : state.wmPanY * (clampedZ / Math.max(0.01, prevZoom)));
    state.wmZoom = clampedZ;
    state.wmPanX = nx;
    state.wmPanY = ny;
    if (clearFocus || clampedZ <= 1.01) {
      state.wmFocusedRegion = '';
      $$('#world-map-card .wm-legend-item.is-focused').forEach((el) => el.classList.remove('is-focused'));
    }
    applyWorldMapTransform(smooth);
  }

  function focusWorldMapRegion(regionId) {
    const reg = (state.wmRegionsCache || []).find((r) => r.id === regionId);
    if (!reg) return;
    const { svgScale } = getWorldMapViewportMetrics();
    const targetZoom = 1.85;
    const ox = (reg.sx - WM_SVG_W * 0.5) * svgScale;
    const oy = (reg.sy - WM_SVG_H * 0.5) * svgScale;
    state.wmFocusedRegion = reg.id;
    $$('#world-map-card .wm-legend-item').forEach((el) => {
      el.classList.toggle('is-focused', el.dataset.wmFocus === reg.id);
    });
    setWorldMapZoom(targetZoom, {
      panX: -ox * targetZoom,
      panY: -oy * targetZoom,
      smooth: true,
      clearFocus: false,
    });
    playSwordChime('normal');
  }

  function openWorldMapModal() {
    const modal = $('#world-map-modal');
    if (!modal) return;
    closeRegionPopover();
    state.wmZoom = WM_ZOOM_MIN;
    state.wmPanX = 0;
    state.wmPanY = 0;
    state.wmFocusedRegion = '';
    state.wmDrag = null;
    renderWorldMapModal();
    modal.hidden = false;
    applyWorldMapTransform(false);
    playSwordChime('normal');
  }

  function buildWorldMapMotifSvg(id) {
    if (id === 'sanctum') {
      return `
        <rect x="-15" y="-15" width="30" height="30" rx="1" fill="#faf5ea" fill-opacity="0.92" stroke="#255d4f" stroke-width="1.6"/>
        <rect x="-11" y="-11" width="22" height="22" rx="1" fill="none" stroke="#255d4f" stroke-opacity="0.45" stroke-width="0.9"/>
        <rect x="-2.5" y="-17.5" width="5" height="3.2" fill="#255d4f"/>
        <rect x="-2.5" y="14.3" width="5" height="3.2" fill="#255d4f"/>
        <rect x="-17.5" y="-2.5" width="3.2" height="5" fill="#255d4f"/>
        <rect x="14.3" y="-2.5" width="3.2" height="5" fill="#255d4f"/>
        <path d="M-9 -1 L0 -8 L9 -1 Z" fill="#1d1b18"/>
        <rect x="-6.5" y="-1" width="13" height="7" fill="#efe6d4" stroke="#1d1b18" stroke-width="1"/>
        <circle cx="0" cy="2.5" r="2.2" fill="#8a611c"/>
      `;
    }
    if (id === 'bamboo') {
      return `
        <path d="M-8 10 Q-9 0 -7 -11 M0 11 Q1 -1 -0.5 -12 M8 9 Q7 1 9 -9" fill="none" stroke="#286d50" stroke-width="2" stroke-linecap="round"/>
        <path d="M-7 -5 L-14 -8 M-7 -1 L-2 -5 M0 -7 L7 -10 M8 -3 L14 -6" fill="none" stroke="#3a8060" stroke-width="1.4" stroke-linecap="round"/>
      `;
    }
    if (id === 'brook') {
      return `
        <ellipse cx="0" cy="3" rx="14" ry="6.2" fill="#357a82" fill-opacity="0.26" stroke="#2c676e" stroke-width="1.1"/>
        <path d="M-10 3 Q-4 0 1 3 T10 2.5" fill="none" stroke="#2c676e" stroke-width="1.25" stroke-linecap="round"/>
        <path d="M-7 6 Q-8 -2 -6 -10 M7 5 Q8 -2 6 -9" fill="none" stroke="#357a82" stroke-width="1.5" stroke-linecap="round"/>
        <ellipse cx="-6" cy="-9" rx="1.8" ry="3.4" fill="#8b6238"/>
        <ellipse cx="6" cy="-8" rx="1.7" ry="3.0" fill="#8b6238"/>
      `;
    }
    if (id === 'grove') {
      return `
        <path d="M-14 8 Q0 -1 14 8 Z" fill="#4d8552" fill-opacity="0.34" stroke="#3d6e41" stroke-width="1.05"/>
        <path d="M-6 5 L-6 -7 M0 3 L0 -10 M6 5 L6 -6" fill="none" stroke="#3d6e41" stroke-width="1.6" stroke-linecap="round"/>
        <ellipse cx="-9" cy="-5" rx="3.4" ry="1.6" transform="rotate(-24 -9 -5)" fill="#4d8552"/>
        <ellipse cx="3" cy="-8" rx="3.6" ry="1.7" transform="rotate(24 3 -8)" fill="#4d8552"/>
        <ellipse cx="9" cy="-4" rx="3.1" ry="1.5" transform="rotate(22 9 -4)" fill="#5c9661"/>
      `;
    }
    if (id === 'foothill') {
      return `
        <path d="M-9 10 Q1 2 -2 -9" fill="none" stroke="#707c58" stroke-width="2" stroke-dasharray="3.2 2.2" stroke-linecap="round"/>
        <path d="M7 9 L7 -8" stroke="#535d40" stroke-width="1.8" stroke-linecap="round"/>
        <polygon points="7,-12 1,-3 13,-3" fill="#707c58" fill-opacity="0.88"/>
        <polygon points="7,-7 2,1 12,1" fill="#5e6b48" fill-opacity="0.82"/>
      `;
    }
    if (id === 'stream') {
      return `
        <ellipse cx="0" cy="1" rx="16" ry="8.5" fill="#367292" fill-opacity="0.28" stroke="#2b5d7a" stroke-width="1.2"/>
        <path d="M-11 -2 Q-4 -6 1 -2 T11 -2" fill="none" stroke="#2b5d7a" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M-8 3 Q-2 0 4 3 T10 3" fill="none" stroke="#faf5ea" stroke-opacity="0.8" stroke-width="1.1" stroke-linecap="round"/>
      `;
    }
    if (id === 'tomb') {
      return `
        <path d="M-15 9 Q0 1 15 9 Z" fill="#6b4f44" fill-opacity="0.42"/>
        <path d="M0 7 L0 -12 M-4.5 -6.5 L4.5 -6.5" stroke="#8f3427" stroke-width="2" stroke-linecap="round"/>
        <path d="M-8 8 L-11 -6 M-13 -2.5 L-7.5 -4" stroke="#5f3b32" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M8 8 L11 -6 M7.5 -4 L13 -2.5" stroke="#5f3b32" stroke-width="1.6" stroke-linecap="round"/>
      `;
    }
    if (id === 'pillars') {
      return `
        <circle cx="0" cy="1" r="12" fill="none" stroke="#684894" stroke-opacity="0.55" stroke-width="1.1" stroke-dasharray="3.5 2.5"/>
        <circle cx="0" cy="1" r="4.5" fill="none" stroke="#684894" stroke-opacity="0.45" stroke-width="0.9"/>
        <rect x="-1.8" y="-14" width="3.6" height="8" rx="0.6" fill="#5a3d82"/>
        <rect x="9.2" y="-5.5" width="3.6" height="8" rx="0.6" fill="#5a3d82"/>
        <rect x="5.4" y="6.8" width="3.6" height="7.5" rx="0.6" fill="#5a3d82"/>
        <rect x="-9.0" y="6.8" width="3.6" height="7.5" rx="0.6" fill="#5a3d82"/>
        <rect x="-12.8" y="-5.5" width="3.6" height="8" rx="0.6" fill="#5a3d82"/>
      `;
    }
    if (id === 'crimson') {
      return `
        <polygon points="-16,10 -7,-11 1,2 8,-8 16,10" fill="#a84329" fill-opacity="0.82"/>
        <path d="M-10 -4 L-7 -11 L-3 -3 M5 -2 L8 -8 L11 -1" fill="none" stroke="#f7e2be" stroke-width="1.3" stroke-linecap="round"/>
      `;
    }
    if (id === 'frost') {
      return `
        <polygon points="-16,10 -4,-12 5,3 11,-6 17,10" fill="#4f789e" fill-opacity="0.84"/>
        <polygon points="-8,-4 -4,-12 0,-4 -2,-2.2 -4,-4.8 -6,-2.2" fill="#fbf9f4"/>
        <polygon points="8.5,-1.5 11,-6 13.5,-1.5" fill="#fbf9f4"/>
      `;
    }
    if (id === 'lotus') {
      return `
        <ellipse cx="0" cy="4.5" rx="15" ry="6.5" fill="#2c806c" fill-opacity="0.26"/>
        <path d="M0 -11 Q6 -2 0 5 Q-6 -2 0 -11 Z" fill="#2c806c" fill-opacity="0.88"/>
        <path d="M-12 2 Q-5 -5 0 4.5 Q-6 5.5 -12 2 Z" fill="#3a947d" fill-opacity="0.82"/>
        <path d="M12 2 Q5 -5 0 4.5 Q6 5.5 12 2 Z" fill="#3a947d" fill-opacity="0.82"/>
        <circle cx="0" cy="0.5" r="2.5" fill="#d4a03a"/>
      `;
    }
    return '';
  }

  // 山海九州舆图 · 手工精排宋画堪舆坐标（严格保持方位与同心层次，彻底杜绝任何图标与名牌重叠）
  const WM_LAYOUT_POS = {
    sanctum:   { sx: 410, sy: 252, lblPos: 'below' },
    // 内环 · 炼体新手四境（错落排布，避开南北主轴中环节点）
    foothill:  { sx: 332, sy: 158, lblPos: 'left'  },
    bamboo:    { sx: 556, sy: 224, lblPos: 'right' },
    brook:     { sx: 274, sy: 276, lblPos: 'below' },
    grove:     { sx: 478, sy: 342, lblPos: 'right' },
    // 中环 · 炼气/筑基/金丹三境
    tomb:      { sx: 432, sy: 74,  lblPos: 'right' },
    stream:    { sx: 136, sy: 248, lblPos: 'below' },
    pillars:   { sx: 382, sy: 426, lblPos: 'below' },
    // 外环 · 元婴/化神/仙道秘境 + 东海古剑礁
    frost:     { sx: 152, sy: 102, lblPos: 'below' },
    crimson:   { sx: 676, sy: 104, lblPos: 'below' },
    lotus:     { sx: 170, sy: 398, lblPos: 'below' },
    east_reef: { sx: 672, sy: 394, lblPos: 'below' },
  };

  function renderWorldMapModal() {
    const card = $('#world-map-card');
    if (!card) return;
    const snap = readMinimapSnapshot();
    const w = state.world || {};
    const realmStage = getCurrentRealmStage();
    const squadActive = isSquadActive(w);
    const worldR = Math.max(40, Number(snap.worldRadius || 236));
    const curCid = resolveRegionCanonicalId(snap.landmark?.id || snap.nearestLandmark, snap.landmark);

    const W = WM_SVG_W;
    const H = WM_SVG_H;
    const CX = 410;
    const CY = 252;

    const engLmById = Object.create(null);
    for (const lm of (snap.landmarks || [])) {
      const cid = resolveRegionCanonicalId(lm.id || lm.name, lm);
      engLmById[cid] = lm;
      if (lm && lm.id) engLmById[lm.id] = lm;
    }

    const regions = WORLD_MAP_REGIONS_META.map((r) => {
      const eng = engLmById[r.id] || null;
      const rx = eng?.x !== undefined ? Number(eng.x) : r.x;
      const rz = eng?.z !== undefined ? Number(eng.z) : r.z;
      const layout = WM_LAYOUT_POS[r.id] || {
        sx: CX + (rx / worldR) * 310,
        sy: CY + (rz / worldR) * 190,
        lblPos: 'below',
      };
      const danger = computeRegionDanger(r.id, realmStage, eng);
      const pal = BIOME_MAP_PALETTES[r.id] || BIOME_MAP_PALETTES.sanctum;
      return {
        ...r,
        x: rx,
        z: rz,
        sx: layout.sx,
        sy: layout.sy,
        lblPos: layout.lblPos || 'below',
        danger,
        pal,
        isCurrent: r.id === curCid,
      };
    });
    const regById = Object.create(null);
    for (const r of regions) regById[r.id] = r;

    // 玩家与同道坐标映射到堪舆画卷（按最近地标平滑插值，始终贴合所在区域）
    const worldToMap = (wx, wz) => {
      let best = regions[0];
      let bestD = Infinity;
      for (const r of regions) {
        const d = Math.hypot((wx || 0) - r.x, (wz || 0) - r.z);
        if (d < bestD) { bestD = d; best = r; }
      }
      if (best && bestD < 46) {
        const dx = ((wx || 0) - best.x) * 0.85;
        const dz = ((wz || 0) - best.z) * 0.72;
        return {
          x: Math.max(40, Math.min(W - 40, best.sx + dx)),
          y: Math.max(40, Math.min(H - 40, best.sy + dz)),
        };
      }
      return {
        x: Math.max(40, Math.min(W - 40, CX + ((wx || 0) / worldR) * 310)),
        y: Math.max(40, Math.min(H - 40, CY + ((wz || 0) / worldR) * 190)),
      };
    };

    const pPt = worldToMap(snap.player?.x || 0, snap.player?.z || 0);
    const px = pPt.x;
    const py = pPt.y;
    const peers = selectVisiblePeers(w);

    // 层次分明的蜿蜒山海古道（仙镇 -> 内环 -> 中环 -> 外环，绝不横穿文字）
    const roadPairs = [
      ['sanctum', 'foothill'], ['sanctum', 'bamboo'], ['sanctum', 'brook'], ['sanctum', 'grove'],
      ['foothill', 'tomb'], ['foothill', 'frost'],
      ['brook', 'stream'], ['brook', 'lotus'],
      ['grove', 'pillars'],
      ['bamboo', 'crimson'], ['bamboo', 'east_reef'],
    ];
    const roadPaths = roadPairs.map(([aId, bId], i) => {
      const a = regById[aId] || WM_LAYOUT_POS[aId];
      const b = regById[bId] || WM_LAYOUT_POS[bId];
      if (!a || !b) return '';
      const mx = (a.sx + b.sx) * 0.5;
      const my = (a.sy + b.sy) * 0.5;
      const dx = b.sx - a.sx;
      const dy = b.sy - a.sy;
      const len = Math.max(1, Math.hypot(dx, dy));
      const bend = (i % 2 === 0 ? 1 : -1) * Math.min(16, len * 0.10);
      return `M${a.sx} ${a.sy} Q${(mx - (dy / len) * bend).toFixed(1)} ${(my + (dx / len) * bend).toFixed(1)} ${b.sx} ${b.sy}`;
    }).filter(Boolean);

    // 蜿蜒墨溪青绿河道（串联雪峰西麓 -> 寒潭 -> 青莲秘境）
    const streamPathD = 'M116 42 C104 114 148 176 136 248 C124 316 154 358 170 408 C178 434 166 458 158 474';

    const terracePins = root.InkAscension.sites.map(t=>({...t,label:t.realm+'仙台'}));

    const dangerColors = {
      safe: '#255d4f',
      fair: '#2b6b58',
      danger: '#a66b18',
      deadly: '#a63428',
    };

    const compactTier = (r) => {
      if (r.isTown) return '安全区';
      const raw = String(r.tierLabel || r.ringTag || '').replace(/^.*·\s*/, '').trim();
      return raw || '历练';
    };

    const svgHtml = `
      <svg class="world-map-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="山海九州宋画堪舆全图">
        <defs>
          <radialGradient id="wm-paper-grad" cx="50%" cy="48%" r="68%">
            <stop offset="0%" stop-color="#fcf9f1"/>
            <stop offset="68%" stop-color="#f3ecdc"/>
            <stop offset="100%" stop-color="#e5dac2"/>
          </radialGradient>
          ${regions.map((r) => `
            <radialGradient id="wm-zone-${esc(r.id)}" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stop-color="${esc(r.pal.hex)}" stop-opacity="${r.isTown ? '0.16' : '0.20'}"/>
              <stop offset="62%" stop-color="${esc(r.pal.hex)}" stop-opacity="0.07"/>
              <stop offset="100%" stop-color="${esc(r.pal.hex)}" stop-opacity="0"/>
            </radialGradient>
          `).join('')}
        </defs>

        <rect x="0" y="0" width="${W}" height="${H}" fill="url(#wm-paper-grad)"/>

        <!-- 宋画双框栏线 -->
        <rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="none" stroke="#1d1b18" stroke-opacity="0.22" stroke-width="1.1"/>
        <rect x="15" y="15" width="${W - 30}" height="${H - 30}" fill="none" stroke="#8a611c" stroke-opacity="0.20" stroke-width="0.8"/>

        <!-- 远岫淡墨山影（北峰与南岭，留白通透） -->
        <path d="M16 98 Q104 42 204 86 T410 56 T620 82 T804 52 L804 128 L16 128 Z" fill="#3a3329" fill-opacity="0.042"/>
        <path d="M16 436 Q152 384 304 418 T572 392 T804 424 L804 484 L16 484 Z" fill="#3a3329" fill-opacity="0.045"/>

        <!-- 极轻同心两道淡墨弧（示意内环/中环，不喧宾夺主） -->
        <ellipse cx="${CX}" cy="${CY}" rx="154" ry="102" fill="none" stroke="#2d6e58" stroke-opacity="0.16" stroke-width="0.95" stroke-dasharray="4 6"/>
        <ellipse cx="${CX}" cy="${CY}" rx="276" ry="176" fill="none" stroke="#8a611c" stroke-opacity="0.16" stroke-width="0.95" stroke-dasharray="5 7"/>

        <!-- 柔雅矿物色水墨晕染（彻底去除 11 个杂乱虚线圆） -->
        ${regions.map((r) => `
          <ellipse cx="${r.sx}" cy="${r.sy}" rx="${r.isTown ? 58 : 48}" ry="${r.isTown ? 42 : 34}" fill="url(#wm-zone-${esc(r.id)})"/>
        `).join('')}

        <!-- 蜿蜒墨溪青绿河道与东海湾 -->
        <path d="${streamPathD}" fill="none" stroke="#5393a8" stroke-opacity="0.20" stroke-width="11" stroke-linecap="round"/>
        <path d="${streamPathD}" fill="none" stroke="#2d6c85" stroke-opacity="0.44" stroke-width="4.0" stroke-linecap="round"/>
        <path d="${streamPathD}" fill="none" stroke="#fbf7ee" stroke-opacity="0.62" stroke-width="1.1" stroke-linecap="round"/>
        <ellipse cx="672" cy="394" rx="34" ry="19" fill="#3a7c8c" fill-opacity="0.15"/>

        <!-- 层次分明的山海石道 -->
        ${roadPaths.map((d) => `
          <path d="${d}" fill="none" stroke="#a08354" stroke-opacity="0.22" stroke-width="3.2" stroke-linecap="round"/>
          <path d="${d}" fill="none" stroke="#785d34" stroke-opacity="0.28" stroke-width="0.95" stroke-dasharray="3.5 4.5" stroke-linecap="round"/>
        `).join('')}

        <!-- 极简四向方位微印 -->
        <text x="${CX}" y="31" text-anchor="middle" font-size="11" fill="#8f2c22" font-weight="700" letter-spacing="2">北</text>
        <text x="${CX}" y="${H - 21}" text-anchor="middle" font-size="10.5" fill="#6b6152" font-weight="700" letter-spacing="2">南</text>
        <text x="27" y="${CY + 4}" text-anchor="start" font-size="10.5" fill="#6b6152" font-weight="700">西</text>
        <text x="${W - 27}" y="${CY + 4}" text-anchor="end" font-size="10.5" fill="#6b6152" font-weight="700">东</text>

        <!-- 东南角「东海古剑礁」观景小印 -->
        <g transform="translate(672,394)" opacity="0.82">
          <path d="M-12 6 L-5 -8 L2 2 L8 -6 L14 6 Z" fill="#2c4e59" fill-opacity="0.72"/>
          <path d="M-2 -11 L3 4" stroke="#9e3026" stroke-width="1.6" stroke-linecap="round"/>
          <text x="0" y="20" text-anchor="middle" font-size="9.5" fill="#3a5962" font-weight="600">东海古剑礁</text>
        </g>

        <!-- 十境升仙台 -->
        ${terracePins.map((t) => {
          const isMine = realmStage >= t.minStage && realmStage <= t.maxStage;
          return `
            <g class="wm-terrace-pin ${isMine ? 'is-mine' : ''}" data-wm-terrace="${esc(t.id)}" transform="translate(${t.sx},${t.sy})" style="cursor:pointer;">
              ${isMine ? '<circle cx="0" cy="0" r="10" fill="#d49a2a" fill-opacity="0.16" stroke="#c48a20" stroke-width="1" stroke-dasharray="2.5 2"/>' : ''}
              <polygon points="0,-5.8 5.8,0 0,5.8 -5.8,0" fill="${isMine ? '#d49a2a' : '#f7f1e2'}" stroke="#8a611c" stroke-width="1.25"/>
              <circle cx="0" cy="0" r="1.6" fill="${isMine ? '#faf6ec' : '#8a611c'}"/>
              <text x="9" y="3.2" font-size="9" fill="${isMine ? '#8a5612' : '#7b6848'}" font-weight="700">${esc(t.label)}</text>
            </g>
          `;
        }).join('')}

        <!-- 十一域水墨地景与清爽无重叠印签（点击即可御剑直达） -->
        ${regions.map((r) => {
          const col = dangerColors[r.danger.code] || '#255d4f';
          const tierTxt = compactTier(r);
          const subTxt = r.isTown ? '十二坊 · 安全' : `${tierTxt} · ${r.danger.pill}`;
          const pw = r.isTown ? 78 : 76;
          let lx = 0;
          let ly = 16;
          if (r.lblPos === 'right') { lx = pw * 0.5 + 18; ly = -11; }
          else if (r.lblPos === 'left') { lx = -(pw * 0.5 + 18); ly = -11; }
          else if (r.lblPos === 'above') { lx = 0; ly = -38; }
          else { lx = 0; ly = r.isTown ? 20 : 15; }
          return `
            <g class="wm-node ${r.isCurrent ? 'is-current' : ''}" data-wm-warp="${esc(r.id)}" transform="translate(${r.sx},${r.sy})" style="cursor:pointer;">
              ${buildWorldMapMotifSvg(r.id)}
              <g transform="translate(${lx.toFixed(1)},${ly.toFixed(1)})">
                <rect x="${(-pw / 2).toFixed(1)}" y="0" width="${pw}" height="24" rx="3" fill="#fbf7ee" fill-opacity="0.94" stroke="${r.isCurrent ? '#9e3026' : '#3a3126'}" stroke-opacity="${r.isCurrent ? '0.78' : '0.24'}" stroke-width="${r.isCurrent ? '1.35' : '0.9'}"/>
                <circle cx="${(-pw / 2 + 8).toFixed(1)}" cy="9.5" r="2.6" fill="${col}"/>
                <text x="4" y="10.8" text-anchor="middle" font-size="${r.isTown ? 10.5 : 10}" fill="#1d1a15" font-weight="700">${esc(r.name)}</text>
                <text x="0" y="20.4" text-anchor="middle" font-size="8.0" fill="${col}" font-weight="600">${esc(subTxt)}</text>
              </g>
            </g>
          `;
        }).join('')}

        <!-- 活跃同道队标 -->
        ${peers.map((p) => {
          const pt = worldToMap(p.x, p.z);
          const nm = String(p.name || '同').slice(0, 1);
          return `
            <g class="wm-peer-pin" transform="translate(${pt.x.toFixed(1)},${pt.y.toFixed(1)})">
              <circle cx="0" cy="0" r="6.5" fill="#255d4f" stroke="#faf5ea" stroke-width="1.5"/>
              <text x="0" y="3.0" text-anchor="middle" font-size="8.5" fill="#faf5ea" font-weight="700">${esc(nm)}</text>
            </g>
          `;
        }).join('')}

        <!-- 玩家实时朱砂坐标印（你） -->
        <g class="wm-player-pin" transform="translate(${px.toFixed(1)},${py.toFixed(1)})">
          <circle class="wm-player-pulse" cx="0" cy="0" r="13" fill="#9e3026" fill-opacity="0.16" stroke="#9e3026" stroke-width="1.1" stroke-dasharray="3 2"/>
          <circle cx="0" cy="0" r="7.5" fill="#9e3026" stroke="#fbf7ee" stroke-width="1.8"/>
          <text x="0" y="3.2" text-anchor="middle" font-size="9.5" fill="#fbf7ee" font-weight="800">你</text>
        </g>
      </svg>
    `;

    state.wmRegionsCache = regions.map((r) => ({
      id: r.id,
      name: r.name,
      sx: r.sx,
      sy: r.sy,
    }));

    const wmMaps = getWorldMapsMeta(w);
    const wmActiveMapId = getActiveWorldMapId(w);
    const wmActiveMapObj = wmMaps.find((m) => m.id === wmActiveMapId) || wmMaps[0];
    const wmDualBarHtml = `
      <div class="wm-modal-dual-bar" role="group" aria-label="双界切换">
        <div class="wm-modal-dual-tabs">
          ${wmMaps.map((m) => `
            <button type="button"
              class="wm-modal-dual-btn ${m.id === wmActiveMapId ? 'is-active' : ''} ${m.unlocked ? '' : 'is-locked'}"
              data-world-map-switch="${esc(m.id)}"
              title="${esc(m.desc || '')}">
              <span>${esc(m.name)}（${esc(m.subtitle)}）</span>
              ${m.unlocked ? '' : '<span class="wm-dual-lock">筑基解锁</span>'}
            </button>
          `).join('')}
        </div>
        <span class="wm-modal-dual-res">特产：${esc(wmActiveMapObj?.resource_summary || '')}</span>
      </div>
    `;

    card.innerHTML = `
      <div class="wm-head">
        <div class="wm-title-wrap">
          <span class="wm-seal" aria-hidden="true">图</span>
          <div>
            <h2 class="wm-title">山海九州舆图</h2>
            <div class="wm-sub"><b>${esc(formatMinimapLocLabel(snap.nearestLandmark || getActiveHubName(w), snap.landmark))}</b> · ${squadActive ? `剑队(${peers.length + 1})` : '独行'} · (${Math.round(snap.player?.x || 0)}, ${Math.round(snap.player?.z || 0)})</div>
          </div>
        </div>
        <button type="button" class="wm-close-btn" data-wm-close="1" aria-label="关闭山海九州舆图">×</button>
      </div>
      ${wmDualBarHtml}

      <div class="wm-canvas-wrap" id="wm-canvas-wrap">
        <div class="wm-zoom-toolbar" aria-label="舆图缩放控制">
          <div class="wm-zoom-btns">
            <button type="button" class="wm-zoom-btn" data-wm-zoom="out" title="缩小舆图 (−35%)" aria-label="缩小舆图">−</button>
            <button type="button" class="wm-zoom-btn is-pct" id="wm-zoom-pct" data-wm-zoom="reset" title="复原 100%" aria-label="复原 100%">${Math.round((state.wmZoom || 1) * 100)}%</button>
            <button type="button" class="wm-zoom-btn" data-wm-zoom="in" title="放大舆图 (+35%)" aria-label="放大舆图">+</button>
          </div>
          <div class="wm-zoom-hint">滚轮缩放 · 拖拽平移 · 点下方域卡聚焦</div>
        </div>
        <div class="wm-zoom-stage is-smooth" id="wm-zoom-stage">
          ${svgHtml}
        </div>
      </div>

      <div class="wm-legend-grid" aria-label="山海十一域疆域一览">
        ${regions.map((r) => `
          <div class="wm-legend-item is-${esc(r.danger.code)}${r.isCurrent ? ' is-current' : ''}${state.wmFocusedRegion === r.id ? ' is-focused' : ''}" data-wm-focus="${esc(r.id)}" role="button" tabindex="0" title="点击聚焦【${esc(r.name)}】">
            <div class="wm-legend-top">
              <span class="wm-legend-swatch" style="background:${esc(r.swatch)}" aria-hidden="true"></span>
              <span class="wm-legend-name">${esc(r.name)}</span>
            </div>
            <div class="wm-legend-foot">
              <span class="wm-legend-realm">${esc(r.realm)}</span>
              <span class="wm-legend-badge is-${esc(r.danger.code)}">${esc(r.isTown ? '安全区' : r.danger.pill)}</span>
            </div>
            ${!r.isTown && r.setName ? `
              <div class="wm-legend-set" title="专属掉落：${esc(r.tierLabel)} · ${esc(r.setName)}">
                <span class="area-set-drop-chop" style="background:${esc(r.setColor || r.swatch)}">${esc(r.setSeal || '')}</span>
                <span>${esc(r.tierLabel)} · ${esc(r.setName)}</span>
              </div>
            ` : `
              <div class="wm-legend-set is-town-note">安全净土 · 休整补给</div>
            `}
          </div>
        `).join('')}
      </div>

      <div class="wm-foot">
        <p class="wm-foot-note">九州十一域宋画堪舆全图 · 点击任意疆域或升仙台即可御剑直达，滚轮缩放拖拽观览</p>
        <button type="button" class="btn-ink is-primary wm-go-adv-btn" data-world-map-go="adventure">历练</button>
      </div>
    `;
  }

  /* ==========================================================================
     12. 右侧可折叠宣纸抽屉（sw28 五栏聚合：1修行 / 2洞府 / 3行囊 / 4历练 / 5设置）
     ========================================================================== */
  function openDrawer(tabId) {
    const resolved = resolveDrawerId(tabId);
    const valid = DRAWER_TABS.find((t) => t.id === resolved);
    if (!valid) return false;
    if ((valid.id === 'cultivate' || valid.id === 'dongfu') && !isFeatureUnlocked(valid.id)) {
      playSwordChime('normal');
      toast(getUnlockHint(valid.id));
      return false;
    }
    dismissOfflineBanner(true);
    closeRegionPopover();
    closeSchedulePopover();
    if (state.moyuMode > 0) setMoyuMode(0);
    state.drawerTab = valid.id;
    state.drawerOpen = true;
    document.body.classList.add('is-drawer-open');

    const drawer = $('#web-drawer');
    if (drawer) {
      drawer.hidden = false;
      drawer.classList.add('is-open');
    }
    const drawerBackdrop = $('#web-drawer-backdrop');
    if (drawerBackdrop) drawerBackdrop.hidden = false;
    const titleEl = $('#web-drawer-title');
    if (titleEl) titleEl.textContent = valid.title;
    const sealEl = drawer?.querySelector('.web-drawer-seal');
    if (sealEl) sealEl.textContent = valid.seal;

    $$('.web-drawer-tab, .web-dq-tab').forEach((btn) => {
      const active = btn.dataset.drawer === valid.id;
      btn.classList.toggle('is-active', active);
      if (btn.classList.contains('web-dq-tab')) btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    state.lastDrawerRenderKey = '';
    hideArtifactTooltip();
    renderDrawer(true);
    return true;
  }

  function closeDrawer() {
    state.drawerOpen = false;
    state.lastDrawerRenderKey = '';
    hideArtifactTooltip();
    document.body.classList.remove('is-drawer-open');
    const drawer = $('#web-drawer');
    if (drawer) {
      drawer.classList.remove('is-open');
      drawer.hidden = true;
    }
    const drawerBackdrop = $('#web-drawer-backdrop');
    if (drawerBackdrop) drawerBackdrop.hidden = true;
    $$('.web-drawer-tab, .web-dq-tab').forEach((btn) => {
      btn.classList.remove('is-active');
      if (btn.classList.contains('web-dq-tab')) btn.setAttribute('aria-selected', 'false');
    });
  }

  function toggleDrawer(tabId) {
    const resolved = resolveDrawerId(tabId);
    if (state.drawerOpen && state.drawerTab === resolved) {
      closeDrawer();
    } else {
      openDrawer(resolved);
    }
  }

  function computeDrawerRenderKey(tab) {
    const w = state.world || {};
    const v = state.view || {};
    const ab = readAbility();
    const gold = v.currencies?.gold ?? w.growth?.gold ?? w.self?.gold ?? 0;
    const xianyu = Number(w.currencies?.xianyu ?? w.xx?.xianyu ?? v.currencies?.xianyu ?? 0);
    const accKey = Array.from(state.openAccordions).sort().join(',');
    if (tab === 'bag') {
      const worn = w.equipment || v.equipment || w.worn || {};
      const bagItems = readBagItems(w, v);
      const js = readJunkSummary(w);
      const st = w.player?.stats || w.hero || w.self || {};
      const asc = w.ascension || {};
      const xx = w.xx || {};
      const mc = xx.monthly_card || {};
      const mall = xx.mall || {};
      const resn = xx.enhance_resonance || {};
      return [
        'bag', state.bagSeg, state.whFilter, state.marketCatFilter || 'all', state.selectedWornSlot || '',
        state.selectedInvKey || '', state.selectedWhKey || '',
        state.enhUseProtect ? 1 : 0, state.enhUseLucky ? 1 : 0, state.enhTransferFromId || '',
        ab.power, ab.dcMin, ab.dcMax, ab.maxHp, gold,
        Number(xx.xianyu || 0), Number(xx.commissions?.wh_extra_slots || 0),
        mc.active ? 1 : 0, Number(mc.days_left || 0), mc.daily_claimed ? 1 : 0,
        resn.active_tier || 0, resn.min_lv || 0, resn.worn_count || 0,
        (mall.items || []).map((m) => `${m.id}:${m.bought || 0}:${m.can_buy ? 1 : 0}`).join(','),
        (mall.recharge_packs || []).map((p) => `${p.id}:${p.first_double ? 1 : 0}`).join(','),
        st.crit_rate || 0, st.crit_dmg || 0, st.atk_speed || 0,
        asc.stage || 0, asc.sub_layer || 1, asc.realm_name || '',
        w.class_talent?.current?.sword_title || '',
        state.selectedBagItemId || '',
        w.mir_skills?.idle_config?.auto_equip || '',
        w.flying_sword?.recycle_to_sword ? 1 : 0,
        js.count, js.gold_value, js.spirit_value, js.auto_sort ? 1 : 0,
        Object.keys(worn).map((k) => `${k}:${worn[k]?.id || worn[k]?.name || ''}:${worn[k]?.score || 0}:${worn[k]?.enhance_lv || 0}:${worn[k]?.enhance_blessing || 0}:${worn[k]?.durability ?? ''}:${worn[k]?.appraised ? 1 : 0}`).join(';'),
        bagItems.map((it) => `${it?.id || ''}:${it?.score || 0}:${it?.enhance_lv || 0}:${it?.enhance_blessing || 0}:${it?.appraised ? 1 : 0}`).join(';'),
        xx.inventory?.used || 0, (xx.inventory?.items || []).map((i) => `${i.key}:${i.qty}`).join(','),
        xx.warehouse?.used || 0, xx.warehouse?.max || 100, (xx.warehouse?.items || []).map((i) => `${i.key}:${i.qty}:${i.locked ? 1 : 0}`).join(','),
        JSON.stringify(xx.life_skills ? Object.fromEntries(Object.entries(xx.life_skills).map(([k, val]) => [k, val?.tool || ''])) : {}),
      ].join('|');
    }
    if (tab === 'cultivate') {
      const fs = w.flying_sword || {};
      const asc = w.ascension || {};
      const xx = w.xx || {};
      return [
        'cultivate', state.cultivateSeg, state.meridianPickPrimary, state.meridianPickSecondary,
        state.meridianRepickOpen ? 1 : 0, state.selectedSpellSlotIdx,
        accKey, ab.power, gold, xianyu,
        w.self?.exp || 0, asc.stage || 0, asc.sub_layer || 0, asc.can_attempt ? 1 : 0,
        asc.jindan_active ? 1 : 0, asc.base_rate || 0,
        fs.forge_lv || 0, fs.spirit || 0, fs.intent || '', fs.morph || '', fs.spirit_form || '',
        fs.guard_core ? `${fs.guard_core.id}:${fs.guard_core.star || 0}` : 'none',
        Number(fs.core_essence || 0),
        Array.isArray(fs.core_bag) ? fs.core_bag.map((c) => `${c.id}:${c.star || 0}`).join(',') : '',
        JSON.stringify(fs.rare_core_mats || {}),
        JSON.stringify(xx.mat_recycle_preview || {}),
        fs.name || '', fs.custom_sword ? `${fs.custom_sword.blade_style}:${fs.custom_sword.guard_style}:${fs.custom_sword.pommel_style}:${fs.custom_sword.ink_finish}:${fs.custom_sword.blade_len}:${fs.custom_sword.blade_width}:${fs.custom_sword.curve}:${fs.custom_sword.custom_name}:${fs.custom_sword.temper_hits}` : '',
        (fs.runes || []).map((r) => `${r?.name || ''}:${r?.unlocked ? 1 : 0}`).join(','),
        w.class_talent?.current?.id || '', w.spirit_bond?.affinity || 0,
        w.stage_task?.current || 0, w.stage_task?.ready ? 1 : 0,
        state.previewForm || '', state.confirmReincarnate ? 1 : 0, state.lastGiftQuote || '',
        w.dongfu?.pills?.jindan || 0,
        JSON.stringify(xx.breakthrough || {}),
        JSON.stringify(xx.sword_elements || {}),
        JSON.stringify(xx.bagua || {}),
        state.baguaSelectedNode || '',
        state.baguaDetailOpen ? 1 : 0,
        JSON.stringify(xx.spell_bar || []),
        JSON.stringify(xx.sword_forge || {}),
        xx.craft_quality_pref || 'low',
        xx.schedule?.mode || '', xx.schedule?.exp_per_hr || 0,
      ].join('|');
    }
    if (tab === 'dongfu') {
      const df = w.dongfu || {};
      const xx = w.xx || {};
      return [
        'dongfu', state.dongfuSeg, state.dongfuCraftSub, state.gatherSkillFilter, state.forgeSubFilter, state.talismanSubFilter || 'jewelry',
        state.furnaceCatFilter, state.furnaceRecipeId, state.furnaceCatalystId, state.furnaceUseUni ? 1 : 0,
        accKey, gold, w.flying_sword?.spirit || 0,
        Number(xx.universal_crystal_qty || 0),
        (xx.catalysts_owned || []).map((c) => `${c.id}:${c.qty}`).join(','),
        df.level || 1, df.pending_gold || 0,
        JSON.stringify(xx.schedule || {}),
        JSON.stringify(xx.life_skills || {}),
        JSON.stringify(xx.food_buffs || {}),
        xx.craft_quality_pref || 'low',
        JSON.stringify(xx.soul_worker || {}),
        JSON.stringify(xx.workshops || {}),
        (xx.gather_nodes || []).map((n) => `${n.id}:${n.unlocked ? 1 : 0}:${n.eff_cycle_sec}`).join(','),
        (xx.craft_recipes || []).map((r) => `${r.id}:${r.can_craft ? 1 : 0}:${(r.ingredients || []).map((i) => i.owned).join('/')}`).join(','),
      ].join('|');
    }
    if (tab === 'adventure') {
      const sq = w.squad_idle || {};
      const sf = w.squad_formation || {};
      const sr = w.spirit_realms || [];
      const ul = readUnlocks();
      const xx = w.xx || {};
      return [
        'adventure', state.advSeg, state.adventureSeg, state.adventureMode || sq.mode || 'solo', state.squadTargetArea || sq.target_area || '',
        state.selectedTombLayer || 0, accKey, ab.power, getCurrentRealmStage(),
        ul.squad ? 1 : 0, ul.advanced ? 1 : 0, ul.short_tags?.squad || '', ul.hints?.advanced || '',
        w.zone?.area || '', sq.mode || 'solo', sq.room_code || '', sq.target_area || '', sq.synergy_exp_pct || 0,
        sq.member_count || 1, JSON.stringify((sq.members || []).map((m) => m.account_id)), (sq.open_rooms || []).length,
        sf.selected_id || '', sf.activated ? 1 : 0,
        (sf.missing_members || []).join(','), (sf.learned || []).join(','),
        JSON.stringify(sf.scrolls || {}),
        JSON.stringify(sr),
        w.sword_tomb?.cleared || 0, w.sword_tomb?.active_battle?.boss_id || '',
        w.endless_trial?.best_kills || 0, w.endless_trial?.active ? 1 : 0,
        w.adventures?.charges || 0, w.adventures?.active ? 1 : 0,
        w.codex?.unlocked_count || 0, (w.party?.allies || []).map((a) => a.id).join(','),
        xx.schedule?.mode || '', xx.schedule?.target_id || '',
        JSON.stringify(xx.combat || {}),
        JSON.stringify(xx.commissions || {}),
        JSON.stringify(xx.codex || {}),
        JSON.stringify(xx.coop_raids || {}),
        JSON.stringify(xx.bagua?.coop_profile || {}),
        state.coopRaidReportOpen ? 1 : 0,
        state.advHubView || 'hub',
      ].join('|');
    }
    if (tab === 'settings') {
      return [
        'settings', ab.power, w.self?.name || '', w.ascension?.realm_name || '',
        state.soundOn ? 1 : 0, state.showFloatText ? 1 : 0, w.guide?.dismissed ? 1 : 0,
        w.xx?.offline_mode || 'wander',
      ].join('|');
    }
    if (tab === 'sect') {
      const sc = w.sect || {};
      const ms = sc.my_sect || {};
      return [
        'sect', state.sectView || 'mine', sc.joined ? 1 : 0, sc.sect_id || '',
        sc.contrib || 0, sc.total_contrib || 0, sc.donate_count_today || 0,
        ms.exp || 0, ms.level || 0, ms.salary_claimed ? 1 : 0, ms.member_count || 0,
        JSON.stringify((ms.halls || []).map((h) => h.lv)),
        JSON.stringify((sc.techs || []).map((t) => t.lv)),
        (sc.sects_catalog || []).length,
        Number(w.self?.gold ?? w.growth?.gold ?? 0),
      ].join('|');
    }
    if (tab === 'rank') {
      const lb = w.leaderboards || {};
      const curTab = state.lbTab || 'realm';
      const bd = lb[curTab] || {};
      return [
        'rank', curTab, lb.updated_at || '', lb.total_players || 0,
        bd.my_rank || 0, bd.total || 0,
        JSON.stringify((bd.rows || []).slice(0, 6).map((r) => [r.rank, r.name || r.item_name || '', r.power || r.realm_stage || r.life_total || r.total_power || r.score || 0])),
      ].join('|');
    }
    if (tab === 'messages') {
      const xx = w.xx || {};
      return [
        'messages', state.pcMsgTab || 'guide',
        (w.logs || []).length, (w.logs || [])[(w.logs || []).length - 1] || '',
        (xx.divine_hall || []).length, (xx.divine_hall || [])[0]?.unique_name || '',
        (w.world_chat || []).length, (w.world_chat || [])[(w.world_chat || []).length - 1]?.id || '',
        xx.guide8?.current_step?.id || '', xx.guide8?.current_step?.can_claim ? 1 : 0,
        xx.breakthrough?.can_break_layer ? 1 : 0, xx.breakthrough?.can_tribulation ? 1 : 0,
        Number(xx.bagua?.points_avail || 0),
      ].join('|');
    }
    return tab + '|' + Date.now();
  }

  function renderDrawer(force = false) {
    if (!state.drawerOpen || !state.world) return;
    const body = $('#web-drawer-body');
    if (!body) return;
    const tab = resolveDrawerId(state.drawerTab);
    const key = computeDrawerRenderKey(tab);
    if (!force && state.lastDrawerRenderKey === key) return;
    state.lastDrawerRenderKey = key;

    if (tab === 'cultivate') renderCultivateDrawer(body);
    else if (tab === 'dongfu') renderDongfuDrawer(body);
    else if (tab === 'bag') renderBagDrawer(body);
    else if (tab === 'adventure') renderAdventureDrawer(body);
    else if (tab === 'settings') renderSettingsDrawer(body);
    else if (tab === 'sect') renderSectDrawer(body);
    else if (tab === 'rank') renderRankDrawer(body);
    else if (tab === 'messages') renderMessagesDrawer(body);
  }

  function renderCultivateDrawer(body) {
    const w = state.world;
    const v = state.view || {};
    const self = w.self || {};
    const growth = w.growth || {};
    const ab = readAbility();
    const asc = w.ascension || {};
    const nxt = asc.next || null;
    const fs = w.flying_sword || {};
    const evo = w.sword_evolution || {};
    const xx = w.xx || {};
    const bt = xx.breakthrough || {};
    const se = xx.sword_elements || {};
    const sf = xx.sword_forge || {};
    const sched = xx.schedule || {};

    const gold = Number(v.currencies?.gold ?? growth.gold ?? self.gold ?? 0);
    const lingfu = Number(growth.lingfu ?? v.currencies?.lingfu ?? self.lingfu ?? 0);
    const rStage = Number(bt.stage ?? evo.realm_stage ?? asc.stage ?? 0);
    const subNow = Number(bt.sub_layer ?? asc.sub_layer ?? evo.sub_layer ?? 1);
    const maxLayer = Number(bt.max_layer ?? evo.max_layer ?? 9);
    const realmLabel = String(bt.realm_name || asc.realm_name || realmByLevel(ab.lv));
    const seg = ['realm', 'gongfa', 'elements', 'sword'].includes(state.cultivateSeg) ? state.cultivateSeg : 'realm';
    state.cultivateSeg = seg;
    const bgData = xx.bagua || {};
    const bgHasAlert = !bgData.polarity || Number(bgData.points_avail || 0) > 0;
    const sectTechs = Array.isArray(w.sect?.techs) ? w.sect.techs : [];
    const gfHasAlert = Boolean(bt.cult_art_can_up) || sectTechs.some((t) => Boolean(t.can_learn));

    const segBarHtml = `
      <div class="web-seg-bar is-4 cult-seg-bar" role="tablist" aria-label="修行分页">
        <button type="button" class="web-seg-btn ${seg === 'realm' ? 'is-active' : ''}" data-cult-seg="realm" role="tab" aria-selected="${seg === 'realm'}"><span>境界</span>${bt.can_break_layer || bt.can_tribulation ? '<i class="cult-tab-dot is-jade" aria-hidden="true"></i>' : ''}</button>
        <button type="button" class="web-seg-btn ${seg === 'gongfa' ? 'is-active' : ''}" data-cult-seg="gongfa" role="tab" aria-selected="${seg === 'gongfa'}"><span>功法</span>${gfHasAlert ? '<i class="cult-tab-dot is-jade" aria-hidden="true"></i>' : ''}</button>
        <button type="button" class="web-seg-btn ${seg === 'elements' ? 'is-active' : ''}" data-cult-seg="elements" role="tab" aria-selected="${seg === 'elements'}"><span>八卦</span>${bgHasAlert ? '<i class="cult-tab-dot is-crimson" aria-hidden="true"></i>' : ''}</button>
        <button type="button" class="web-seg-btn ${seg === 'sword' ? 'is-active' : ''}" data-cult-seg="sword" role="tab" aria-selected="${seg === 'sword'}"><span>锻剑</span></button>
      </div>
    `;

    // ==================== TAB 1: 境界破境 ====================
    if (seg === 'realm') {
      const curExp = Math.max(0, Number(bt.exp ?? self.exp ?? 0));
      const maxExp = Math.max(1, Number(bt.max_exp ?? self.max_exp ?? 60));
      const expPct = Math.max(0, Math.min(100, Math.round((curExp / maxExp) * 100)));
      const expReady = Boolean(bt.exp_ready || curExp >= maxExp);
      const isMajor = Boolean(bt.is_major_bottleneck || subNow >= maxLayer);
      const nextStepLabel = isMajor
        ? (nxt ? String(nxt.name || '下一大境') : '合道圆满')
        : `${realmLabel.split('·')[0]}·${subNow + 1}层`;

      const pillName = String(bt.need_pill_name || '炼体晋阶丹');
      const needEff = Number(bt.need_efficacy ?? 1);
      const ownedEff = Number(bt.owned_efficacy ?? 0);
      const breakdown = Array.isArray(bt.pill_breakdown) ? bt.pill_breakdown : [];
      const canBreakLayer = Boolean(bt.can_break_layer);

      const df = w.dongfu || null;
      const jindanStock = Number(w.combat_pills?.bag?.jindan || 0) + Number(df?.pills?.jindan || 0);
      const jindanProtected = Boolean(asc.jindan_active || asc.dongfu_jindan_buff || df?.jindan_active || Number(asc.base_rate || 0) >= 100);
      const tribPlan = asc.plan || null;
      const gSelf = asc.guardian_self || { listed: false, success_count: 0, fail_count: 0, title: '', unread_count: 0, reports: [], next_title: '护法新锐（1次）' };
      const gCands = Array.isArray(asc.guardian_candidates) ? asc.guardian_candidates : [];
      const selGuard = gCands.find((c) => String(c.account_id) === String(state.tribGuardianId || '')) || null;
      if (state.tribGuardianId && !selGuard) state.tribGuardianId = '';
      const maxAffordPillEff = Math.max(1, Math.min(3, Math.floor(ownedEff + 1e-6)));
      const selPillEff = Math.max(1, Math.min(maxAffordPillEff, Number(state.tribPillEffTarget || 1)));
      const extraPillBonus = Math.min(24, Math.round(Math.max(0, selPillEff - 1) * 12));
      const guardBonus = selGuard ? Number(selGuard.bonus_rate || 0) : 0;
      const ascRate = jindanProtected ? 100 : Math.max(0, Math.min(98, Number(asc.base_rate || 75) + extraPillBonus + guardBonus));
      const tribPrepHtml = (isMajor && tribPlan) ? `
        <div class="xx-break-box" style="margin-top:8px;border-top:1px dashed rgba(34,30,24,0.16);padding-top:8px;">
          <div class="xx-break-row" style="margin-bottom:6px;">
            <span class="xx-break-lbl">渡劫丹投入</span>
            <span class="v-pill is-jade" style="font-size:11px;">最低 1 效起渡 · 3 效封顶（自渡最高 ${tribPlan.max_self_rate}%）</span>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
            ${[1, 2, 3].map((eff) => {
              const afford = ownedEff + 1e-6 >= eff;
              const active = selPillEff === eff;
              const bTxt = eff === 1 ? '基础' : `+${(eff - 1) * 12}%`;
              return `<button type="button" class="btn-ink ${active ? 'is-primary' : ''}" style="flex:1;min-width:80px;padding:5px 6px;font-size:12px;" data-trib-pill-eff="${eff}" ${afford ? '' : 'disabled'}>${eff} 效力 (${bTxt})</button>`;
            }).join('')}
          </div>
          <div class="xx-break-row" style="margin-bottom:6px;">
            <span class="xx-break-lbl">道友护道</span>
            <span style="font-size:11.5px;color:var(--ink-3);">${selGuard ? `已邀「${esc(selGuard.name)}」+${guardBonus}%` : (gCands.length ? `可选 ${gCands.length} 位已挂牌道友` : '暂无其他挂牌道友，可多备渡劫丹自渡')}</span>
          </div>
          <select data-trib-guardian="1" style="width:100%;max-width:100%;padding:6px 8px;border:1px solid var(--line-strong);border-radius:4px;background:var(--paper-solid,#f7f3ea);color:var(--ink);font-size:12px;margin-bottom:8px;">
            <option value="">不邀护道（单人多备丹药自渡 · +0%）</option>
            ${gCands.map((c) => `
              <option value="${esc(c.account_id)}" ${selGuard && selGuard.account_id === c.account_id ? 'selected' : ''}>
                ${esc(c.name)} · ${esc(c.realm_name)} · ${esc(c.status_label)} · ${esc(c.title)} (+${c.bonus_rate}%)
              </option>
            `).join('')}
          </select>
          <details style="font-size:12px;color:var(--ink-2);background:rgba(36,90,78,0.05);border:1px solid rgba(36,90,78,0.16);border-radius:4px;padding:6px 8px;">
            <summary style="cursor:pointer;font-weight:700;color:var(--ink);">成率构成与失败因素明示（当前预计 ${ascRate}%）</summary>
            <div style="margin-top:6px;display:flex;flex-direction:column;gap:4px;">
              ${(tribPlan.factors || []).map((f) => `<div style="display:flex;justify-content:space-between;gap:8px;${f.warn ? 'color:#a83226;' : ''}"><span>${esc(f.label)}：<small style="color:var(--ink-3);">${esc(f.note)}</small></span><strong style="flex-shrink:0;">${esc(f.value)}</strong></div>`).join('')}
            </div>
            <div style="margin-top:6px;padding-top:6px;border-top:1px dashed rgba(34,30,24,0.14);color:#8a2c22;line-height:1.45;">
              <strong>可能导致渡劫失败的因素：</strong>
              ${(tribPlan.fail_risks || []).map((r) => `<div>${esc(r)}</div>`).join('')}
            </div>
          </details>
        </div>
      ` : '';
      const guardianBarHtml = `
        <div class="xx-break-box" style="margin-top:8px;border-top:1px dashed rgba(34,30,24,0.16);padding-top:8px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div style="font-size:12px;color:var(--ink-2);">
              <strong>道友护道挂牌</strong>
              ${gSelf.title ? `<span class="v-pill is-gold" style="margin-left:4px;font-size:11px;">${esc(gSelf.title)}</span>` : ''}
              <small style="display:block;color:var(--ink-3);margin-top:2px;">成功 ${gSelf.success_count} · 失败 ${gSelf.fail_count} · 下阶称号：${esc(gSelf.next_title || '')}</small>
            </div>
            <div style="display:flex;gap:6px;align-items:center;">
              <button type="button" class="btn-ink ${gSelf.listed ? 'is-primary' : ''}" style="padding:5px 10px;font-size:12px;" data-guardian-toggle="1">
                ${gSelf.listed ? '已挂牌护道 ✓' : '开启挂牌护道'}
              </button>
              ${(gSelf.reports && gSelf.reports.length) ? `
                <button type="button" class="btn-ink" style="padding:5px 9px;font-size:12px;" data-guardian-reports-toggle="1">
                  战报(${gSelf.reports.length})${gSelf.unread_count > 0 ? ` · 新${gSelf.unread_count}` : ''}
                </button>
              ` : ''}
            </div>
          </div>
          ${state.showGuardianReports && gSelf.reports && gSelf.reports.length ? `
            <div style="margin-top:7px;display:flex;flex-direction:column;gap:5px;max-height:160px;overflow-y:auto;">
              ${gSelf.reports.map((rep) => `
                <div style="font-size:11.5px;padding:5px 7px;border-radius:4px;border:1px solid ${rep.success ? 'rgba(36,98,78,0.24)' : 'rgba(168,50,38,0.26)'};background:${rep.success ? 'rgba(36,98,78,0.06)' : 'rgba(168,50,38,0.06)'};color:var(--ink);">
                  <div style="display:flex;justify-content:space-between;gap:6px;margin-bottom:2px;">
                    <strong>${rep.success ? '✓ 护道成功' : '✕ 护道惜败（无赏）'}</strong>
                    <span style="color:var(--ink-3);">${esc(rep.time_str || '')}</span>
                  </div>
                  <div>${esc(rep.message || '')}</div>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>
      `;
      const isMeditating = sched.mode === 'meditate';
      const expPerHr = Number(sched.exp_per_hr || 0);
      const realmNames = Array.isArray(w.realms) && w.realms.length === 10
        ? w.realms.map((r) => String(r.name || '').replace(/境$/, ''))
        : ['炼体', '炼气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫'];

      const ringHtml = root.SongUiV2?.realmRingSvg
        ? root.SongUiV2.realmRingSvg(expPct, expReady, `${expPct}%`, expReady ? (isMajor ? '圆满破境' : '修为已满') : `${subNow}/${maxLayer}层`)
        : `<div class="cult-zen-ink-bar" aria-label="修为进度"><div class="cult-zen-ink-fill ${expReady ? 'is-ready' : ''}" style="width:${expPct}%"></div><span class="cult-zen-ink-pct">${expReady ? '已满' : `${expPct}%`}</span></div>`;

      body.innerHTML = `
        ${segBarHtml}

        <section class="web-core-card xx-card cult-hero-banner-card">
          <div class="cult-zen-realm-pair">
            <div class="cult-zen-realm-col">
              <span class="cult-zen-k">当前境界</span>
              <strong class="cult-zen-v">${esc(realmLabel)}</strong>
            </div>
            <span class="cult-zen-arrow" aria-hidden="true">⟶</span>
            <div class="cult-zen-realm-col is-next">
              <span class="cult-zen-k">${isMajor ? `大境渡劫 · 成率 ${ascRate}%` : `小层晋阶 (${subNow}/${maxLayer})`}</span>
              <strong class="cult-zen-v ${expReady ? 'is-ready' : ''}">${esc(nextStepLabel)}</strong>
            </div>
          </div>

          <div class="v2-realm-hero">
            ${ringHtml}
            <div class="v2-realm-exp-caption">
              ${expReady
                ? (isMajor ? `<b>修为圆满</b> · 可渡劫破境` : '<b>修为已满</b> · 请服丹晋阶')
                : `修为 <b>${fmtNum(curExp)}</b> / ${fmtNum(maxExp)}`}
            </div>
          </div>

          <div class="xx-break-box">
            <div class="xx-break-row">
              <span class="xx-break-lbl">所需丹药</span>
              <strong>${esc(pillName)}</strong>
              <span class="xx-eff-pill ${ownedEff + 1e-6 >= needEff ? 'is-ok' : 'is-lack'}">
                效力 ${ownedEff.toFixed(1)} / ${needEff.toFixed(1)}
              </span>
            </div>

            ${breakdown.length ? `
              <div class="xx-pill-chips">
                ${breakdown.map((p) => `
                  <button type="button" class="xx-pill-chip is-q-${esc(p.quality)}" data-xx-break-layer="${esc(p.quality)}" ${canBreakLayer && !isMajor ? '' : 'disabled'} title="点击优先消耗此品质丹药晋阶（单颗效力 ${p.unit_efficacy}）">
                    ${esc(p.quality_name)} ×${p.qty} <em>(${p.unit_efficacy}效)</em>
                  </button>
                `).join('')}
              </div>
            ` : `
              <div class="xx-break-hint">
                <span>缺「${esc(pillName)}」</span>
                <button type="button" class="xx-mini-link" data-xx-jump-dongfu="alchemy">去炼丹 ›</button>
              </div>
            `}

            <div class="xx-break-acts">
              ${!isMajor ? `
                <button type="button" class="btn-ink ${canBreakLayer ? 'is-primary is-ascend-ready' : ''}" style="flex:1;" data-xx-break-layer="" ${canBreakLayer ? '' : 'disabled'}>
                  ${canBreakLayer ? `服丹晋阶 · 升至 ${subNow + 1}层` : (!expReady ? '修为未满' : '丹药效力不足')}
                </button>
              ` : `
                <button type="button" class="btn-ink ${asc.can_attempt && bt.can_tribulation ? 'is-primary is-ascend-ready' : ''}" style="flex:1;" data-rl-act="ascension_start" ${asc.can_attempt && bt.can_tribulation ? '' : 'disabled'}>
                  ${asc.can_attempt && bt.can_tribulation
                    ? `渡劫破境 · 成率 ${ascRate}%`
                    : (!expReady ? '本层修为未满' : (!(ownedEff + 1e-6 >= needEff) ? `缺「${esc(pillName)}」` : (!asc.next?.tomb_ok ? `需镇压剑冢第${asc.next?.req_tomb || 1}重` : '战力/剑识不足')))}
                </button>
              `}
              <button type="button" class="btn-ink" data-go-terrace="1">${esc(root.InkAscension.resolve(asc.stage).name)} · 登台</button>
            </div>
          </div>
          ${tribPrepHtml}
          ${guardianBarHtml}
        </section>

        <section class="web-core-card xx-card">
          <div class="v-card-head">
            <div class="v-card-title">${uiIcoBox('evolution', 'gold')}<span>仙途十境</span></div>
            <span class="v-pill">${rStage + 1}/10境</span>
          </div>
          <div class="v2-realm-ladder" aria-label="仙途十境">
            ${realmNames.map((nm, idx) => `
              <div class="v2-ladder-bead ${idx < rStage ? 'is-done' : idx === rStage ? 'is-cur' : ''}">
                <span class="v2-ladder-dot" aria-hidden="true"></span>
                <span class="v2-ladder-lbl">${esc(nm)}</span>
              </div>
            `).join('')}
          </div>
          <div class="gf-sect-hint">
            <span>吐纳功法、宗门心法与晋升悟技已整合至【功法】页</span>
            <button type="button" class="btn-ink btn-xs is-primary" data-cult-seg="gongfa">前往功法 ›</button>
          </div>
        </section>
      `;
      return;
    }

    // ==================== TAB 2: 功法（吐纳诀 · 宗门心法 · 晋升悟技） ====================
    if (seg === 'gongfa') {
      const expPerHr = Number(sched.exp_per_hr || 0);
      const artLv = Number(bt.cult_art_lv || 1);
      const artMaxLv = Number(bt.cult_art_max_lv || (20 + rStage * 10));
      const artPct = Math.min(100, Number(bt.cult_art_pct || 0));
      const artBonusPct = Number(bt.cult_art_bonus_pct ?? Math.min(80, Math.max(0, artLv - 1) * 4));
      const artUpGold = Number(bt.cult_art_up_gold || Math.round(120 * Math.pow(1.35, Math.max(0, artLv - 1))));
      const artManuals = Number(bt.cult_art_manuals || 0);
      const artMaxed = artLv >= artMaxLv;
      const canUpGold = !artMaxed && gold >= artUpGold;
      const canUpManual = !artMaxed && artManuals > 0;
      const sc = w.sect || {};
      const contrib = Number(sc.contrib || 0);
      const allStore = [
        ...(Array.isArray(xx.inventory?.items) ? xx.inventory.items : []),
        ...(Array.isArray(xx.warehouse?.items) ? xx.warehouse.items : []),
      ];
      const cultPill = allStore.find((it) => it && it.cat === 'pill_cult' && Number(it.qty || 0) > 0) || null;
      const milestones = Array.isArray(bt.skill_milestones) ? bt.skill_milestones : [];

      body.innerHTML = `
        ${segBarHtml}

        <section class="web-core-card xx-card gf-section">
          <div class="v-card-head">
            <div class="v-card-title">${uiIcoBox('realm', 'jade')}<span>本命修心主功法</span></div>
            <span class="v-pill is-jade">+${expPerHr >= 100 ? fmtNum(expPerHr) : expPerHr.toFixed(1).replace(/\.0$/, '')} 修/时</span>
          </div>

          <div class="gf-card is-hero">
            <div class="gf-icon-col">
              <div class="gf-seal-box is-jade" aria-hidden="true">
                吐
                <span class="gf-lv-badge">Lv.${artLv}</span>
              </div>
              <span class="v-pill is-gold" style="font-size:9.5px;padding:1px 5px;">${esc(bt.cult_art_tier || '黄阶')}</span>
            </div>
            <div class="gf-body-col">
              <div class="gf-head">
                <strong class="gf-title">${esc(bt.cult_art_name || '青云吐纳诀')}</strong>
                <span class="v-pill is-jade">效率 +${artBonusPct}%</span>
              </div>
              <div class="gf-desc">斩妖、采炼、挂机与参悟残卷皆可精进，每级永久提升全玩法修为获取速率 +4%（当前上限 Lv.${artMaxLv}）。</div>
              <div class="gf-prog-row">
                <div class="v-prog-bar"><div class="v-prog-fill is-jade" style="width:${artPct}%"></div></div>
                <span class="gf-prog-txt">熟练 ${artPct}%</span>
              </div>
              <div class="gf-foot">
                <span class="gf-meta-txt">修为丹余 ${Number(bt.daily_cult_pill_quota ?? 50).toFixed(1).replace(/\.0$/, '')}/${Number(bt.daily_cult_pill_max ?? 150).toFixed(0)}</span>
                <div class="gf-acts">
                  ${cultPill ? `<button type="button" class="btn-ink btn-xs" data-xx-use-item="${esc(cultPill.item_id)}" data-xx-item-qual="${esc(cultPill.quality || 'common')}">服${esc(cultPill.name)}(${cultPill.qty})</button>` : ''}
                  ${canUpManual ? `<button type="button" class="btn-ink btn-xs is-primary" data-xx-cult-art-up="manual">残卷顿悟(×${artManuals})</button>` : ''}
                  <button type="button" class="btn-ink btn-xs ${canUpGold ? 'is-primary' : ''}" data-xx-cult-art-up="gold" ${canUpGold ? '' : 'disabled'}>
                    ${artMaxed ? '已达本境上限' : `参悟升级 (${fmtNum(artUpGold)}金)`}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section class="web-core-card xx-card gf-section">
          <div class="v-card-head">
            <div class="v-card-title">${uiIcoBox('rune', 'gold')}<span>宗门镇宗主修 & 基础心法</span></div>
            <div style="display:inline-flex;align-items:center;gap:5px;">
              <span class="v-pill is-gold">本宗贡献 ${fmtNum(contrib)}</span>
              <button type="button" class="btn-ink btn-xs" data-go-sect="1">宗门赚贡 ›</button>
            </div>
          </div>
          <div class="gf-list">
            ${(() => {
              const mySc = w.sect?.my_sect?.school || null;
              if (!mySc) {
                return `
                  <div class="gf-sect-hint" style="margin:0 0 6px;">
                    <span>拜入或自创宗门后，可解锁该宗门专属【镇宗主修功法】（换宗自动切换生效流派）</span>
                    <button type="button" class="btn-ink btn-xs is-primary" data-go-sect="1">择宗拜师 ›</button>
                  </div>
                `;
              }
              const lv = Number(mySc.lv || 0);
              const maxLv = Number(mySc.max_lv || 10);
              const maxed = lv >= maxLv;
              const canLearn = Boolean(mySc.can_learn);
              const pct = Math.min(100, Math.round((lv / Math.max(1, maxLv)) * 100));
              return `
                <div class="gf-card is-done" style="border-color:rgba(43,111,91,0.48);">
                  <div class="gf-icon-col">
                    <div class="gf-seal-box is-${esc(mySc.tone || 'jade')}" aria-hidden="true">
                      ${esc(mySc.glyph || '宗')}
                      <span class="gf-lv-badge">Lv.${lv}</span>
                    </div>
                  </div>
                  <div class="gf-body-col">
                    <div class="gf-head">
                      <strong class="gf-title">${esc(mySc.name)} <small style="font-weight:600;color:#2b6f5b;">[本宗镇宗主修]</small></strong>
                      <span class="v-pill is-jade">${esc(mySc.tag || '独门传承')}</span>
                    </div>
                    <div class="gf-desc">${esc(mySc.active_bonus_text || mySc.summary || '')} · ${esc(mySc.desc || '')}</div>
                    <div class="gf-prog-row">
                      <div class="v-prog-bar"><div class="v-prog-fill is-jade" style="width:${pct}%"></div></div>
                      <span class="gf-prog-txt">${lv}/${maxLv}级</span>
                    </div>
                    <div class="gf-foot">
                      <span class="gf-meta-txt">${maxed ? '镇宗功法圆满 · 本宗生效' : `每级 ${esc(mySc.summary || '')}`}</span>
                      <button type="button" class="btn-ink btn-xs ${canLearn ? 'is-primary' : ''}" data-sect-learn-school="1" ${canLearn ? '' : 'disabled'}>
                        ${maxed ? '已臻圆满' : `研习晋升 (${fmtNum(mySc.cost_contrib || 0)}贡)`}
                      </button>
                    </div>
                  </div>
                </div>
              `;
            })()}
            ${sectTechs.map((t) => {
              const lv = Number(t.lv || 0);
              const maxLv = Number(t.max_lv || 10);
              const maxed = lv >= maxLv;
              const canLearn = Boolean(t.can_learn);
              const pct = Math.min(100, Math.round((lv / Math.max(1, maxLv)) * 100));
              return `
                <div class="gf-card ${lv > 0 ? 'is-done' : ''}">
                  <div class="gf-icon-col">
                    <div class="gf-seal-box is-${esc(t.tone || 'jade')}" aria-hidden="true">
                      ${esc(t.glyph || '诀')}
                      <span class="gf-lv-badge">Lv.${lv}</span>
                    </div>
                  </div>
                  <div class="gf-body-col">
                    <div class="gf-head">
                      <strong class="gf-title">${esc(t.name)}</strong>
                      <span class="v-pill is-jade">已生效 +${Number(t.bonus_pct || 0)}%</span>
                    </div>
                    <div class="gf-desc">${esc(t.desc || '')}</div>
                    <div class="gf-prog-row">
                      <div class="v-prog-bar"><div class="v-prog-fill is-gold" style="width:${pct}%"></div></div>
                      <span class="gf-prog-txt">${lv}/${maxLv}级</span>
                    </div>
                    <div class="gf-foot">
                      <span class="gf-meta-txt">${maxed ? '心法圆满 · 永久加持' : `下级 +${Number(t.per_lv_pct || 2)}%`}</span>
                      <button type="button" class="btn-ink btn-xs ${canLearn ? 'is-primary' : ''}" data-sect-learn-tech="${esc(t.id)}" ${canLearn ? '' : 'disabled'}>
                        ${maxed ? '已臻圆满' : `研习晋升 (${fmtNum(t.cost_contrib || 0)}贡)`}
                      </button>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </section>

        <section class="web-core-card xx-card gf-section">
          <div class="v-card-head">
            <div class="v-card-title">${uiIcoBox('sword', 'jade')}<span>晋升悟技（随境渐悟）</span></div>
            <span class="v-pill">${milestones.filter((m) => m.unlocked).length}/${milestones.length} 已悟</span>
          </div>
          <div class="gf-list">
            ${milestones.map((m) => `
              <div class="gf-card ${m.unlocked ? 'is-done' : 'is-locked'}">
                <div class="gf-icon-col">
                  <div class="gf-seal-box ${m.unlocked ? `is-${esc(m.tone || 'jade')}` : 'is-muted'}" aria-hidden="true">
                    ${esc(m.glyph || m.key || '技')}
                    <span class="gf-lv-badge">${esc(m.key || '')}</span>
                  </div>
                </div>
                <div class="gf-body-col">
                  <div class="gf-head">
                    <strong class="gf-title">${esc(m.name)}</strong>
                    <span class="v-pill ${m.unlocked ? 'is-jade' : ''}">${m.unlocked ? '✓ 已领悟' : esc(m.req)}</span>
                  </div>
                  <div class="gf-desc">${esc(m.desc || `达到「${m.req}」即可自动领悟此剑道神通。`)}</div>
                  ${!m.unlocked && m.id === 'elements' ? `
                    <div class="gf-foot">
                      <span class="gf-meta-txt">需测定五行灵脉</span>
                      <button type="button" class="btn-ink btn-xs is-primary" data-cult-seg="elements">前往八卦 ›</button>
                    </div>
                  ` : ''}
                </div>
              </div>
            `).join('')}
          </div>
        </section>
      `;
      return;
    }

    // ==================== TAB 2: 太极八卦剑盘 (sw72) ====================
    if (seg === 'elements') {
      const metaMap = se.elements_meta || XX_ELEMENTS_FALLBACK;
      const bg = xx.bagua || { points_avail: 0, points_total: 1, points_spent: 0, polarity: null, polarity_label: '未定两仪', xiang: null, xiang_label: '未定四象流派', cross_unlocked: false, bonuses: {}, nodes: [] };
      const bgNodes = Array.isArray(bg.nodes) ? bg.nodes : [];
      const nodeMap = Object.create(null);
      for (const n of bgNodes) nodeMap[n.id] = n;

      // Default selected node: first unlockable node, or yang_white if polarity not chosen, else taiji_core
      let selId = state.baguaSelectedNode;
      if (!selId || !nodeMap[selId]) {
        const firstCan = bgNodes.find((n) => n.can_unlock && n.ring > 0);
        selId = firstCan ? firstCan.id : (!bg.polarity && nodeMap.yang_white ? 'yang_white' : 'taiji_core');
        state.baguaSelectedNode = selId;
      }
      const selNode = nodeMap[selId] || bgNodes[0] || null;

      const baguaSvg = window.InkBagua.render(bgNodes, selId);
      const RING_NAMES = ['太极本胚', '一环·两仪', '二环·四象', '三环·八脉', '四环·重卦', '脉窍·基础点', '地支·基础点'];
      const STAT_LABELS = {
        atk_pct: '攻', hp_pct: '血', def_pct: '防',
        crit_pct: '暴', crit_dmg_pct: '爆伤', spell_pct: '剑威',
        cult_pct: '吐纳', drop_pct: '掉率',
      };
      const fmtStats = (stObj, mult = 1) => {
        const parts = [];
        for (const [k, v] of Object.entries(stObj || {})) {
          const val = +(Number(v || 0) * mult).toFixed(1);
          if (val > 0 && STAT_LABELS[k]) parts.push(`${STAT_LABELS[k]}+${val}%`);
        }
        return parts;
      };
      const totalBonusChips = fmtStats(bg.bonuses, 1);

      // 6-Step Ergonomic Flow Stepper state (核心环 + 基础脉窍 + 外圈地支)
      const stepDefs = [
        { ring: 1, label: '①两仪', done: Boolean(bg.polarity) },
        { ring: 2, label: '②四象', done: Boolean(bg.xiang) },
        { ring: 3, label: '③八脉', done: bgNodes.some((n) => n.ring === 3 && n.unlocked) },
        { ring: 4, label: '④重卦', done: bgNodes.some((n) => n.ring === 4 && n.unlocked) },
        { ring: 5, label: '⑤脉窍', done: bgNodes.some((n) => n.ring === 5 && n.unlocked) },
        { ring: 6, label: '⑥地支', done: bgNodes.some((n) => n.ring === 6 && n.unlocked) },
      ];
      const activeStepRing = !bg.polarity ? 1 : (!bg.xiang ? 2 : (!stepDefs[2].done ? 3 : (!stepDefs[4].done ? 5 : 4)));

      // Concise 1-line summary helper (strip verbose lore brackets)
      const shortNodeSummary = (n) => {
        if (!n) return '';
        if (!n.can_unlock && n.lock_reason) return String(n.lock_reason);
        const raw = String(n.desc || '').replace(/【[^】]+】\s*/g, '').split('。')[0];
        return raw.length > 26 ? `${raw.slice(0, 25)}…` : raw;
      };
      const shortSpellTag = (sp) => {
        if (sp.passive) return '悬停看详';
        return `威×${Number(sp.mult || 1).toFixed(1)} · ${sp.mp_actual || 0}灵 · ${sp.cd}s`;
      };

      // Flying Sword Spell Bar
      const maxSlots = Math.max(6, Number(se.max_slots || 6));
      const activeSlots = Array.isArray(se.active_slots) ? se.active_slots : [];
      const spellsCatalog = Array.isArray(se.spells_catalog) ? se.spells_catalog : [];
      const spellMap = Object.create(null);
      for (const spItem of spellsCatalog) spellMap[spItem.id] = spItem;
      const selSlot = Math.max(0, Math.min(maxSlots - 1, Number(state.selectedSpellSlotIdx || 0)));
      state.selectedSpellSlotIdx = selSlot;
      const filledCount = activeSlots.filter(Boolean).length;
      const detailOpen = Boolean(state.baguaDetailOpen);
      const selYaoBars = window.InkBagua.byId[selNode?.id]?.bits;
      const summaryMeta = [
        bg.polarity_label && bg.polarity ? bg.polarity_label : '',
        bg.xiang_label && bg.xiang ? bg.xiang_label : '',
        bg.cross_unlocked ? '合体·阴阳已合' : '合体境启阴阳合并',
      ].filter(Boolean).join(' · ');

      body.innerHTML = `
        ${segBarHtml}

        <section class="web-core-card xx-card bagua-card">
          <div class="v-card-head">
            <div class="v-card-title">${uiIcoBox('rune', 'gold')}<span>太极八卦剑盘</span></div>
            <div style="display:inline-flex;align-items:center;gap:5px;">
              <span class="v-pill ${Number(bg.points_avail || 0) > 0 ? 'is-jade' : ''}">卦点 <b>${bg.points_avail || 0}</b></span>
              <button type="button" class="ink-help-btn" data-help-topic="bagua" title="查看太极八卦说明">?</button>
            </div>
          </div>

          <div class="bagua-flow-stepper" role="navigation" aria-label="八卦修行流程">
            ${stepDefs.map((st, idx) => {
              const hasCan = bgNodes.some((n) => n.ring === st.ring && n.can_unlock);
              const isCur = st.ring === activeStepRing || (selNode && selNode.ring === st.ring);
              return `${idx > 0 ? '<span class="bg-flow-arr" aria-hidden="true">→</span>' : ''}<button type="button" class="bg-flow-step ${st.done ? 'is-done' : ''} ${isCur ? 'is-cur' : ''} ${hasCan ? 'is-avail' : ''}" data-bagua-step="${st.ring}">${esc(st.label)}</button>`;
            }).join('')}
          </div>

          <div class="bagua-summary-line">
            ${totalBonusChips.length ? `<span class="bagua-sum-stats">${totalBonusChips.map((c) => `<b>${esc(c)}</b>`).join(' · ')}</span>` : '<span class="bagua-sum-stats">未激活加成</span>'}
            ${summaryMeta ? `<span class="bagua-sum-meta">${esc(summaryMeta)}</span>` : ''}
          </div>

          <div class="bagua-wheel-wrap">${baguaSvg}</div>
          ${renderBaguaCoopStripHtml(bg.coop_profile)}

          ${selNode ? (() => {
            const hoverDesc = [selNode.name, selNode.poem, selNode.desc, selNode.coop_desc ? `团队职能(${selNode.role_tag || ''})：${selNode.coop_desc}` : '', !selNode.can_unlock && selNode.lock_reason ? `条件：${selNode.lock_reason}` : ''].filter(Boolean).join('\n');
            return `
            <div class="bagua-dock" title="${esc(hoverDesc)}">
              <div class="bagua-dock-row1">
                <span class="bagua-dock-glyph" data-bagua-detail-toggle="1" style="background:${esc(selNode.color || '#8a611c')};cursor:pointer;">
                  ${selYaoBars ? `<svg width="16" height="14" viewBox="-10 -9 20 18">${window.InkBagua.bars(selYaoBars, 16, 13, '#fffaf0')}</svg>` : esc(selNode.glyph || '卦')}
                </span>
                <div class="bagua-dock-title" data-bagua-detail-toggle="1" style="cursor:pointer;">
                  <div class="bagua-dock-name-line">
                    <strong>${esc(selNode.name)}</strong>
                    <span class="v-pill ${selNode.node_tier === 'minor' ? '' : 'is-gold'}" style="font-size:9.5px;padding:1px 5px;">${selNode.node_tier === 'minor' ? '基础卦点' : '核心点位'}</span>
                    <span class="bagua-dock-ring">${esc(RING_NAMES[selNode.ring] || '')}${selNode.max_lv > 1 ? ` · Lv.${selNode.lv}/${selNode.max_lv}` : ''}</span>
                    ${selNode.unlocked && selNode.maxed ? '<span class="bagua-seal-stamp">圆满</span>' : ''}
                  </div>
                  <div class="bagua-dock-chips">
                    ${fmtStats(selNode.stats, Math.max(1, selNode.lv || 1)).map((s) => `<span class="bagua-bon-chip">${esc(s)}</span>`).join('')}
                    ${selNode.role_tag ? `<span class="v-pill is-red" style="font-size:9.5px;padding:1px 5px;">团队·${esc(selNode.role_tag)}</span>` : ''}
                  </div>
                </div>
              </div>
              <div class="bagua-dock-row2">
                <button type="button" class="bagua-detail-btn" data-bagua-detail-toggle="1" aria-expanded="${detailOpen}">${detailOpen ? '收起详情 ▴' : '查看详情 ▾'}</button>
                ${selNode.can_unlock ? `
                  <button type="button" class="btn-ink is-primary bagua-dock-cta" data-bagua-unlock="${esc(selNode.id)}">
                    ${selNode.lv > 0 ? '升层 · 1卦点' : '点亮 · 1卦点'}
                  </button>
                ` : `
                  <span class="bagua-dock-status">${selNode.unlocked && selNode.maxed ? '已圆满' : '未解锁'}</span>
                `}
              </div>
              ${renderBaguaNodeCoopHtml(selNode)}
              ${detailOpen ? `
                <div class="bagua-dock-drawer">
                  ${selNode.poem ? `<div class="bagua-insp-poem">${esc(selNode.poem)}</div>` : ''}
                  <div class="bagua-insp-desc">${esc(selNode.desc || '')}</div>
                  ${selNode.soul_hint ? `<span class="bagua-soul-chip">剑魂：${esc(selNode.soul_hint)}</span>` : ''}
                </div>
              ` : ''}
            </div>
          ` : ''}
        </section>

        ${se.chosen ? `
          <section class="web-core-card xx-card xx-spell-card">
            <div class="v-card-head">
              <div class="v-card-title">${uiIcoBox('bolt', 'jade')}<span>本命飞剑剑诀栏 (${filledCount}/${maxSlots})</span></div>
              <button type="button" class="btn-ink is-primary btn-xs" data-xx-spell-auto="1">一键推荐</button>
            </div>
            <div class="xx-spell-slots is-six-tablets">
              ${Array.from({ length: maxSlots }, (_, idx) => {
                const sid = activeSlots[idx] || null;
                const spItem = sid ? spellMap[sid] : null;
                const em = spItem ? (metaMap[spItem.element] || XX_ELEMENTS_FALLBACK[spItem.element]) : null;
                const isSel = idx === selSlot;
                const col = em?.color || '#a83226';
                return `
                  <div class="xx-spell-slot is-tablet ${isSel ? 'is-selected' : ''} ${spItem ? 'is-filled' : ''}" style="--slot-accent:${esc(col)};" data-xx-select-slot="${idx}">
                    <span class="xx-slot-idx">${idx + 1}</span>
                    ${spItem ? `
                      <svg class="xx-tablet-sword" width="18" height="26" viewBox="0 0 18 26" aria-hidden="true">
                        <path d="M9 1.5 L11.8 6 L11.2 17 L6.8 17 L6.2 6 Z" fill="${esc(col)}" opacity="0.22" stroke="${esc(col)}" stroke-width="1.1" />
                        <path d="M5 17 L13 17 M9 17 L9 23.5" stroke="${esc(col)}" stroke-width="1.4" stroke-linecap="round" />
                      </svg>
                      <strong style="color:${esc(col)}">${esc(spItem.name)}</strong>
                      <small>${spItem.cd}s</small>
                      <button type="button" class="xx-slot-clear" data-xx-spell-clear="${idx}" title="卸下">×</button>
                    ` : `
                      <svg class="xx-tablet-empty-sword" width="20" height="34" viewBox="0 0 20 34" aria-hidden="true">
                        <path d="M10 2 L12.5 8 L12 22 L8 22 L7.5 8 Z M5 22 L15 22 M10 22 L10 31" fill="none" stroke="#b5a484" stroke-width="1" opacity="0.45" />
                      </svg>
                    `}
                  </div>
                `;
              }).join('')}
            </div>
            ${spellsCatalog.length ? `
              <div class="xx-spell-list is-compact" style="margin-top:8px;">
                ${spellsCatalog.map((spItem) => {
                  const em = metaMap[spItem.element] || XX_ELEMENTS_FALLBACK[spItem.element] || { name: '剑', color: '#1c1a17' };
                  const layerTxt = XX_SPELL_LAYER_LABEL[spItem.layer] || `${spItem.layer}层`;
                  const isBasic = Number(spItem.layer || 0) === 0;
                  const isPassive = Boolean(spItem.passive);
                  return `
                    <div class="xx-spell-row is-one-line ${spItem.equipped ? 'is-equipped' : ''}" title="${esc(spItem.desc || '')}">
                      <div class="xx-spell-inline">
                        <span class="xx-el-tag" style="background:${esc(em.color)}">${esc(em.name)}</span>
                        <strong>${esc(spItem.name)}</strong>
                        <span class="xx-layer-tag">${esc(layerTxt)}${isPassive ? '·被动' : ''}</span>
                        ${!isBasic && spItem.rank > 0 ? `<span class="v-pill is-jade">${spItem.rank}阶</span>` : ''}
                        <span class="xx-spell-tag-brief">${esc(shortSpellTag(spItem))}</span>
                      </div>
                      <div class="xx-spell-acts">
                        ${!isBasic && Number(spItem.rank || 0) < 5 ? `
                          <button type="button" class="btn-ink ${spItem.can_learn ? 'is-primary' : ''} btn-xs" data-xx-spell-unlock="${esc(spItem.id)}" ${spItem.can_learn ? '' : 'disabled'}>
                            ${Number(spItem.rank || 0) === 0 ? `习得·${spItem.cost_pts}点` : '升阶·1点'}
                          </button>
                        ` : ''}
                        ${spItem.unlocked && !isPassive ? `
                          <button type="button" class="btn-ink ${spItem.equipped ? '' : 'is-primary'} btn-xs" data-xx-spell-equip="${esc(spItem.id)}">
                            ${spItem.equipped ? '✓ 已装' : `装槽${selSlot + 1}`}
                          </button>
                        ` : ''}
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : ''}
          </section>
        ` : ''}
      `;
      return;
    }

    // ==================== TAB 3: 本命锻剑 ====================
    const customSword = fs.custom_sword || null;
    const swordTitle = customSword?.custom_name || fs.name || getSwordDisplayName();
    const forgeLv = Number(sf.lv ?? fs.forge_lv ?? 0);
    const needIngotName = String(sf.need_ingot_name || '青铜锭');
    const ownedIngot = Number(sf.owned_ingot_qty ?? 0);
    const needIngot = Number(sf.need_ingot_qty ?? 1);
    const needGold = Number(sf.need_gold ?? 60);
    const canForgeXx = Boolean(sf.can_forge);
    const curIntent = fs.intent || 'slay';
    const INTENT_COMPACT = [
      { id: 'slay', label: '斩妖' },
      { id: 'guard', label: '护体' },
      { id: 'fortune', label: '寻宝' },
      { id: 'dao', label: '悟道+15%' },
    ];
    const bond = w.spirit_bond || null;
    const bondUnlocked = isFeatureUnlocked('spirit_bond');

    let bondHtml = '';
    if (bond && bondUnlocked) {
      const bondAff = Number(bond.affinity || 0);
      const bondNext = Math.max(1, Number(bond.next_affinity || 40));
      const bondPct = bondAff >= bondNext ? 100 : Math.min(100, Math.round((bondAff / bondNext) * 100));
      const bondGifts = Array.isArray(bond.gifts) ? bond.gifts : [];
      bondHtml = `
        <section class="web-core-card xx-card">
          <div class="v-card-head">
            <div class="v-card-title">${uiIcoBox('soul', 'jade')}<span>剑灵伴身 · 羁绊 Lv.${bond.affinity_lv || 1}</span></div>
            <span class="v-pill is-jade">攻+${bond.atk_bonus_pct || 0}%</span>
          </div>
          <div class="v-prog-bar" style="margin-bottom:6px;"><div class="v-prog-fill is-jade" style="width:${bondPct}%"></div></div>
          <div class="gift-grid">
            ${bondGifts.map((g) => {
              const cnt = Number(g.count || 0);
              const costUnit = (g.cost_type === 'lingfu' || g.cost_type === 'jade') ? '灵' : '金';
              return `
                <button type="button" class="gift-btn ${cnt > 0 ? 'has-stock' : ''}" data-gift-id="${esc(g.id)}">
                  <div class="gift-btn-head" style="align-items:center;gap:5px;">
                    <img class="px-ico-xs" src="${esc(giftIconUrl(g.id))}" alt="" style="width:18px;height:18px;image-rendering:pixelated;flex-shrink:0;">
                    <strong style="flex:1;min-width:0;text-align:left;">${esc(g.name)}</strong>
                  </div>
                  <span class="gift-btn-desc">+${g.aff || 0}好 · +${g.spirit || 0}灵</span>
                  <span class="gift-cost-pill">${cnt > 0 ? `×${cnt}` : `${fmtNum(g.cost || 0)}${costUnit}`}</span>
                </button>
              `;
            }).join('')}
          </div>
        </section>
      `;
    }

    const swRankTitle = sf.rank_title || '凡阶剑胚';
    const swTemperExp = Number(sf.temper_exp || 0);
    const swTemperNeed = Math.max(1, Number(sf.temper_need || 100));
    const swTemperPct = Math.min(100, Number(sf.temper_pct || 0));
    const swBaguaAmp = Number(sf.bagua_amp_pct ?? (forgeLv * 5));
    const swSoulEff = Number(sf.soul_eff_pct ?? Math.min(150, 75 + forgeLv * 3));
    const swQualPref = String(xx.craft_quality_pref || 'low');

    const swQuest = xx.soul_worker || {};
    const showSoulQuestBanner = Boolean(swQuest.realm_unlocked && !swQuest.unlocked && swQuest.current_quest);
    const soulQuestBannerHtml = (() => {
      if (!showSoulQuestBanner) return '';
      const cq = swQuest.current_quest;
      const qStage = Number(swQuest.quest_stage || 0);
      const qTotal = Number(swQuest.quest_total || 3);
      const stepsLbl = ['一阶·凝胚', '二阶·聚脉', '三阶·化魂'];
      const matChips = (cq.materials || []).map((m) =>
        `<span class="v-pill ${m.have >= m.need ? 'is-jade' : 'is-red'}" style="font-size:10.5px;">${esc(m.name)} ${m.have}/${m.need}</span>`
      ).join('');
      const lvOk = Number(cq.cur_forge_lv || 0) >= Number(cq.req_forge_lv || 0);
      const goldOk = Number(w.gold ?? w.self?.gold ?? 0) >= Number(cq.cost_gold || 0);
      return `
        <section class="v2-soul-forge-card" id="web-sword-soul-quest-card">
          <div class="v2-soul-forge-head">
            <div class="v2-soul-forge-title">
              <span class="v2-soul-forge-chop" aria-hidden="true">魂</span>
              <span>引仙剑已可铸魂 · 筑基启灵</span>
            </div>
            <span class="v-pill is-red">进度 ${qStage}/${qTotal}</span>
          </div>
          <div class="v2-soul-forge-steps">
            ${stepsLbl.map((lbl, idx) => `<span class="v2-soul-forge-step ${idx < qStage ? 'is-done' : idx === qStage ? 'is-cur' : ''}">${idx < qStage ? '✓ ' : ''}${lbl}</span>`).join('')}
          </div>
          <div class="v2-soul-forge-desc">
            <strong>${esc(cq.title)}</strong>：${esc(cq.desc)}（赏引仙剑灵韵 +${cq.reward_temper_xp}；三阶完成后永久唤醒唯一剑魂代劳百艺，任务面板自动隐藏）
          </div>
          <div class="v2-soul-forge-mats">
            <span class="v-pill ${lvOk ? 'is-jade' : 'is-red'}" style="font-size:10.5px;">引仙剑 +${cq.cur_forge_lv}/${cq.req_forge_lv}</span>
            <span class="v-pill ${goldOk ? 'is-gold' : 'is-red'}" style="font-size:10.5px;">灵金 ${fmtNum(cq.cost_gold)}</span>
            ${matChips}
          </div>
          <div class="v2-soul-forge-acts">
            <button type="button" class="btn-ink is-primary" style="flex:1;padding:6px 10px;font-size:12px;" data-xx-soul-quest-submit="1" ${cq.can_submit ? '' : 'disabled'}>
              ${cq.can_submit ? `立即提交铸魂（第 ${qStage + 1}/${qTotal} 阶）` : '材料或剑阶未齐'}
            </button>
            <button type="button" class="btn-ink" style="padding:6px 10px;font-size:11.5px;" data-jump-soul-quest="1">洞府铸魂 ›</button>
          </div>
        </section>
      `;
    })();

    body.innerHTML = `
      ${segBarHtml}
      ${soulQuestBannerHtml}
      <section class="web-core-card cult-zen-altar xx-card">
        <div class="cult-zen-sword-stage v2-sword-stage-wrap">
          <div class="cult-zen-sword-head">
            <strong class="cult-zen-sword-name">${esc(swordTitle)} <em>+${forgeLv}</em> <span class="v-pill is-gold">${esc(swRankTitle)}</span></strong>
            <div style="display:inline-flex;gap:4px;">
              <button type="button" class="cult-zen-mini-btn" data-open-sword-studio="1" title="自定义本命剑形制与名称">塑形</button>
              <button type="button" class="cult-zen-mini-btn" data-open-forge="1" title="手打淬火">淬火</button>
            </div>
          </div>
          <div class="cult-zen-sword-svg" title="${esc(swordTitle)} +${forgeLv}">
            ${customSwordSvgHtml(customSword, 'card', swordTitle)}
          </div>
          ${root.SongUiV2?.swordPedestalSvg ? root.SongUiV2.swordPedestalSvg() : ''}
        </div>

        <div class="bagua-bonus-strip" style="margin:6px 0;">
          <span class="bagua-bon-chip">八卦盘全属性 <b>×${(1 + swBaguaAmp / 100).toFixed(2)}</b> (+5%/级)</span>
          <span class="bagua-soul-chip">剑魂代劳效率 <b>${swSoulEff}%</b> (+3%/级)</span>
        </div>

        ${(() => {
          const feedMats = Array.isArray(sf.feedable_mats) ? sf.feedable_mats : [];
          const mr = xx.mat_recycle_preview || {};
          const t1 = Number(mr.t1_count || 0);
          const t2 = Number(mr.t2_count || 0);
          const allIdle = Number(mr.all_count ?? (t1 + t2));
          return `
            <div class="sf-furnace-box" id="web-sword-furnace">
              <div class="sf-furnace-head">
                <span>引仙剑 · 万材熔炉淬炼（可投全部基础材）</span>
                <b class="web-num-gold">${fmtNum(swTemperExp)} / ${fmtNum(swTemperNeed)} (${swTemperPct}%)</b>
              </div>
              <div class="v-prog-bar" style="margin:0;"><div class="v-prog-fill is-gold" style="width:${swTemperPct}%"></div></div>
              <div class="xx-cq-row" style="margin:0;">
                ${[
                  { id: 'low', lbl: '优先低品' },
                  { id: 'high', lbl: '优先高品' },
                  { id: 'common', lbl: '凡品' },
                  { id: 'uncommon', lbl: '良品' },
                  { id: 'rare', lbl: '珍品' },
                  { id: 'epic', lbl: '宝品' },
                  { id: 'legendary', lbl: '仙品' },
                ].map((opt) => `<button type="button" class="xx-cq-chip is-q-${opt.id} ${swQualPref === opt.id ? 'is-active' : ''}" data-xx-craft-qual="${opt.id}">${opt.lbl}</button>`).join('')}
              </div>
              <div class="sf-mat-list">
                ${feedMats.length ? feedMats.map((m) => `
                  <div class="sf-mat-row ${m.cat === 'ingot' ? 'is-ingot' : ''}">
                    <div class="sf-mat-info">
                      <div class="sf-mat-top">
                        <span class="sf-mat-tag">${esc(m.tier)}阶·${esc(m.cat_label)}</span>
                        <strong class="sf-mat-name">${esc(m.name)}</strong>
                        <span class="sf-mat-sub">×${fmtNum(m.qty)}</span>
                      </div>
                      <div class="sf-mat-sub">每份灵韵 +${m.unit_temper} · 剑魂 +${m.unit_spirit}（${esc(m.sample_qual_name)}优先）</div>
                    </div>
                    <div class="sf-mat-acts">
                      <button type="button" class="btn-ink btn-xs" data-xx-sword-feed="${esc(m.item_id)}" data-feed-qty="1">+1</button>
                      ${m.qty >= 10 ? `<button type="button" class="btn-ink btn-xs" data-xx-sword-feed="${esc(m.item_id)}" data-feed-qty="10">+10</button>` : ''}
                      <button type="button" class="btn-ink btn-xs is-primary" data-xx-sword-feed="${esc(m.item_id)}" data-feed-qty="all">全投</button>
                    </div>
                  </div>
                `).join('') : `
                  <div style="font-size:11px;color:#787064;text-align:center;padding:8px 0;">
                    当前品质筛选下暂无可入炉基础材（矿锭/原矿/灵木/灵草/灵鱼/妖兽基础材/丹渣皆可淬剑）
                    <button type="button" class="xx-mini-link" data-xx-jump-dongfu="gather" style="margin-left:6px;">去洞府采集 ›</button>
                  </div>
                `}
              </div>
              <div class="sf-batch-bar">
                <div class="sf-batch-head">
                  <span>一键万材归炉（自动融行囊闲材升剑阶 · 附赠丹髓）</span>
                  <span>保护矿锭/朱砂/符纸/妖皇材</span>
                </div>
                <div class="sf-batch-btns">
                  <button type="button" class="btn-ink btn-xs ${t1 > 0 ? 'is-primary' : ''}" data-recycle-mats="1" ${t1 > 0 ? '' : 'disabled'}>
                    归炉一阶(${t1}) · +${fmtNum(mr.t1_temper || 0)}韵
                  </button>
                  <button type="button" class="btn-ink btn-xs" data-recycle-mats="2" ${(t1 + t2) > 0 ? '' : 'disabled'}>
                    一二阶(${t1 + t2}) · +${fmtNum((mr.t1_temper || 0) + (mr.t2_temper || 0))}韵
                  </button>
                  <button type="button" class="btn-ink btn-xs" data-recycle-mats="5" ${allIdle > 0 ? '' : 'disabled'}>
                    全部闲材(${allIdle}) · +${fmtNum(mr.all_temper || 0)}韵
                  </button>
                </div>
              </div>
            </div>
          `;
        })()}

        ${(() => {
          const gc = fs.guard_core || null;
          const coreBag = Array.isArray(fs.core_bag) ? fs.core_bag : [];
          const essence = Number(fs.core_essence || 0);
          const rmats = fs.rare_core_mats || {};
          const rareMatTotal = Number(rmats.core_taichu_marrow || 0) + Number(rmats.core_chaos_star || 0) + Number(rmats.core_thunder_crystal || 0);
          const upCost = gc?.upgrade_cost || null;
          const canUp = Boolean(gc && upCost && !upCost.maxed && essence >= Number(upCost.essence || 0) && gold >= Number(upCost.gold || 0) && (!upCost.rare_mat_required || rareMatTotal > 0));
          const lowCnt = coreBag.filter((c) => Number(c.rarity || 1) <= 2).length;
          return `
            <div class="sword-guard-card" id="web-sword-guard-card">
              <div class="sword-guard-head">
                <div class="sword-guard-title">
                  <span class="sword-guard-chop" aria-hidden="true">格</span>
                  <span>引仙剑 · 剑格（内丹核心槽）</span>
                </div>
                <span class="v-pill is-gold">丹髓 ${fmtNum(essence)}</span>
              </div>
              <div class="sword-guard-slot ${gc ? 'is-filled' : ''}" style="--core-color:${esc(gc?.color || '#6b655a')};">
                <div class="sword-guard-orb" aria-hidden="true">${gc ? esc((gc.rarity_label || '丹').slice(0, 1)) : '空'}</div>
                <div class="sword-guard-info">
                  ${gc ? `
                    <div class="sword-guard-name-row">
                      <strong>${esc(gc.name)}</strong>
                      <span class="sword-core-tag">${esc(gc.rarity_label || '内丹')}${Number(gc.star || 0) > 0 ? ` +${gc.star}★` : ''}</span>
                    </div>
                    <div class="sword-guard-stats">${esc(gc.stat_summary || '')}</div>
                    ${gc.effect_name ? `<div class="sword-guard-effect"><strong>【${esc(gc.effect_name)}】</strong>${esc(gc.effect_desc || '')}</div>` : `<div class="sword-guard-stats" style="color:#787064;">${esc(gc.effect_desc || '')}</div>`}
                  ` : `
                    <div class="sword-guard-name-row"><strong>空剑格 · 待镶嵌内丹</strong></div>
                    <div class="sword-guard-stats">斩杀野外妖兽与剑冢四轮妖王均会掉落妖兽/妖王内丹；妖王与特殊内丹附带专属战斗特效。</div>
                  `}
                </div>
              </div>
              ${gc ? `
                <div class="sword-guard-acts">
                  ${upCost && !upCost.maxed ? `
                    <button type="button" class="btn-ink ${canUp ? 'is-primary' : ''}" style="flex:1;padding:5px 8px;font-size:11.5px;" data-core-upgrade="1" ${canUp ? '' : 'disabled'}>
                      淬炼升星 (+${upCost.next_star}★ · ${upCost.essence}丹髓 · ${fmtNum(upCost.gold)}金${upCost.rare_mat_required ? ' · 需1极稀核心材' : ''})
                    </button>
                  ` : `<span class="v-pill is-gold" style="flex:1;text-align:center;">已淬炼至 +5★ 圆满</span>`}
                  <button type="button" class="btn-ink" style="padding:5px 9px;font-size:11.5px;" data-core-unequip="1">卸下</button>
                </div>
              ` : ''}
              <div class="sword-rare-mats-row">
                <span class="v-pill ${Number(rmats.core_taichu_marrow || 0) > 0 ? 'is-red' : ''}" style="font-size:10px;">太初剑髓 ×${Number(rmats.core_taichu_marrow || 0)}</span>
                <span class="v-pill ${Number(rmats.core_chaos_star || 0) > 0 ? 'is-red' : ''}" style="font-size:10px;">混沌星核 ×${Number(rmats.core_chaos_star || 0)}</span>
                <span class="v-pill ${Number(rmats.core_thunder_crystal || 0) > 0 ? 'is-red' : ''}" style="font-size:10px;">天劫雷晶 ×${Number(rmats.core_thunder_crystal || 0)}</span>
              </div>
              <div class="sword-core-bag-head">
                <span>内丹匣（${coreBag.length}/36）</span>
                ${lowCnt > 0 ? `<button type="button" class="btn-ink btn-xs" data-core-salvage-low="2">一键融凡/灵丹(${lowCnt})</button>` : ''}
              </div>
              <div class="sword-core-list">
                ${coreBag.length ? coreBag.slice(0, 18).map((c) => `
                  <div class="sword-core-row" style="--core-color:${esc(c.color || '#6b655a')};">
                    <div class="sword-core-row-meta">
                      <strong><span class="sword-core-tag" style="margin-right:4px;">${esc(c.rarity_label || '丹')}</span>${esc(c.name)}${Number(c.star || 0) > 0 ? ` +${c.star}★` : ''}</strong>
                      <small>${esc(c.stat_summary || '')}${c.effect_name ? ` · <b>【${esc(c.effect_name)}】</b>` : ''}</small>
                    </div>
                    <div class="sword-core-row-acts">
                      <button type="button" class="btn-ink btn-xs is-primary" data-core-equip="${esc(c.id)}">镶嵌</button>
                      <button type="button" class="btn-ink btn-xs" data-core-salvage="${esc(c.id)}">融丹</button>
                    </div>
                  </div>
                `).join('') : `<div style="font-size:11px;color:#7c7468;text-align:center;padding:8px 0;">暂未收录内丹，斩杀野外妖兽或挑战四轮剑冢妖王即可掉落！</div>`}
              </div>
            </div>
          `;
        })()}
      </section>
    `;
  }

  function updateDongfuScoutButton() {
    const btn = $('#btn-dongfu-scout');
    if (!btn) return;
    const remMs = Math.max(0, state.dongfuScoutReadyAt - Date.now());
    const remSec = Math.ceil(remMs / 1000);
    if (remSec > 0) {
      btn.disabled = true;
      btn.textContent = `探查冷却 ${remSec}s`;
    } else {
      btn.disabled = false;
      const total = Number(state.world?.dongfu?.exploration?.total_scouts || 0);
      btn.textContent = `剑灵探查 · 已探${fmtNum(total)}次`;
    }
  }

  function readDongfuLife(w = state.world) {
    const dl = w?.dongfu_life || {};
    const hq = dl.herbs_queue || { target_id: 'lingcao', target_name: '灵叶草', running: false, cycle_sec: 45, eff_cycle_sec: 45, progress_pct: 0, total_produced: 0 };
    const aq = dl.alchemy_queue || { target_id: 'hp_small', target_name: '止血散', running: false, cycle_sec: 45, eff_cycle_sec: 45, progress_pct: 0, total_produced: 0 };
    const cq = dl.craft_queue || { target_id: 'xuantie', target_name: '淬剑玄铁', running: false, cycle_sec: 60, eff_cycle_sec: 60, progress_pct: 0, total_produced: 0 };
    const sq = dl.scripture_queue || { target_id: 'basic_sword', target_name: '《基础剑理》', running: false, level: 0, max_lv: 10, cycle_sec: 900, eff_cycle_sec: 900, progress_pct: 0 };
    const herbBag = dl.herb_bag || {};
    const herbCatalog = (Array.isArray(dl.herb_catalog) && dl.herb_catalog.length ? dl.herb_catalog : DONGFU_DEFAULT_HERBS).slice(0, 6).map((h) => {
      const id = String(h.id || 'lingcao');
      const def = DONGFU_DEFAULT_HERBS.find((d) => d.id === id) || {};
      return {
        id,
        name: String(h.name || def.name || id),
        bonus_tag: String(DONGFU_HERB_SHORT_BONUS[id] || h.desc?.slice(0, 8) || def.bonus_tag || '灵草'),
        cycle_sec: Math.max(1, Number(h.cycle_sec || def.cycle_sec || 45)),
        yield_qty: Math.max(1, Number(h.yield_qty || def.yield_qty || 1)),
        stock: Math.max(0, Number(herbBag[id] ?? 0)),
        svg_id: DONGFU_HERB_SVG_MAP[id] || def.svg_id || 'qingling',
      };
    });
    const craftBag = dl.craft_bag || {};
    const craftCatalog = (Array.isArray(dl.craft_catalog) && dl.craft_catalog.length ? dl.craft_catalog : DONGFU_CRAFT_RECIPES_DEFAULT).slice(0, 4).map((c) => {
      const id = String(c.id || '');
      const def = DONGFU_CRAFT_RECIPES_DEFAULT.find((d) => d.id === id) || {};
      return {
        id,
        name: String(c.name || def.name || id),
        effect: String(CRAFT_SHORT_EFFECT[id] || def.use_desc || c.use_desc || c.desc || ''),
        cycle_sec: Math.max(1, Number(c.cycle_sec || def.cycle_sec || 60)),
        stock: Math.max(0, Number(craftBag[id] ?? 0)),
      };
    });
    const slvs = dl.scripture_levels || {};
    const scriptureCatalog = (Array.isArray(dl.scripture_catalog) && dl.scripture_catalog.length ? dl.scripture_catalog : DONGFU_SCRIPTURES_DEFAULT).slice(0, 6).map((s) => {
      const id = String(s.id || '');
      const def = DONGFU_SCRIPTURES_DEFAULT.find((d) => d.id === id) || {};
      const lv = Math.max(0, Number(s.level ?? slvs[id] ?? 0));
      const maxLv = Math.max(1, Number(s.max_lv || def.max_lv || 10));
      const perLv = Number(s.per_lv ?? def.per_lv ?? 2);
      const statKey = String(s.stat || def.stat || 'atk_pct');
      const label = SCRIPTURE_STAT_LABELS[statKey] || '益';
      const totalVal = Number((lv * perLv).toFixed(1));
      const isStudying = Boolean(sq.running && sq.target_id === id);
      const progPct = lv >= maxLv ? 100 : (sq.target_id === id ? Math.max(0, Math.min(100, Math.round(Number(sq.progress_pct || 0)))) : 0);
      return {
        id,
        name: String(s.name || def.name || id),
        title: String(s.title || def.title || `《${s.name || id}》`),
        level: lv,
        max_lv: maxLv,
        per_lv_text: `${label}+${perLv}%/级`,
        total_bonus_text: lv > 0 ? `${label}+${totalVal}%` : '未研',
        progress_pct: progPct,
        is_studying: isStudying,
      };
    });
    const totalHerbBag = herbCatalog.reduce((acc, h) => acc + h.stock, 0);
    const activeCount = [hq, aq, cq, sq].filter((q) => Boolean(q?.running)).length;
    return {
      herbs_queue: hq,
      alchemy_queue: aq,
      craft_queue: cq,
      scripture_queue: sq,
      herb_catalog: herbCatalog,
      craft_catalog: craftCatalog,
      scripture_catalog: scriptureCatalog,
      total_herb_bag: totalHerbBag,
      active_count: activeCount,
      life_speed_mult: Number(dl.life_speed_mult || 1),
    };
  }

  function renderDongfuDrawer(body) {
    if (document.activeElement?.matches?.('[data-xx-ing-qual]')) return;
    const w = state.world;
    const xx = w.xx || {};
    const sched = xx.schedule || { mode: 'meditate', label: '静室吐纳', progress_pct: 0, remaining_count: 0, exp_per_hr: 0, shelved: null, queue: [] };
    const lifeSkills = xx.life_skills || {};
    const gatherNodes = Array.isArray(xx.gather_nodes) ? xx.gather_nodes : [];
    const craftRecipes = Array.isArray(xx.craft_recipes) ? xx.craft_recipes : [];
    const swInfo = xx.soul_worker || { unlocked: false, realm_unlocked: false, mode: 'idle', label: '归鞘静候', progress_pct: 0 };
    const soulQuestActive = Boolean(swInfo.realm_unlocked && !swInfo.unlocked && swInfo.current_quest);

    // 兼容所有旧跳转（alchemy/forge/cook/talisman -> 四司；soul_quest -> 日程；herbs/farm -> 五艺）
    const rawSeg = String(state.dongfuSeg || 'schedule');
    let page = 'schedule';
    if (['schedule', 'gather', 'craft', 'furnace'].includes(rawSeg)) {
      page = rawSeg;
    } else if (['alchemy', 'forge', 'cook', 'talisman'].includes(rawSeg)) {
      page = 'craft';
      state.dongfuCraftSub = rawSeg;
    } else if (rawSeg === 'soul_quest') {
      page = 'schedule';
    } else if (['herbs', 'farm', 'array', 'explore'].includes(rawSeg)) {
      page = 'gather';
    } else if (rawSeg === 'scripture') {
      page = 'craft';
      state.dongfuCraftSub = 'talisman';
    }
    state.dongfuSeg = page;
    const craftSub = ['alchemy', 'forge', 'cook', 'talisman'].includes(state.dongfuCraftSub) ? state.dongfuCraftSub : 'alchemy';
    state.dongfuCraftSub = craftSub;

    const schedMode = String(sched.mode || 'meditate');
    const schedPct = Math.max(0, Math.min(100, Number(sched.progress_pct || 0)));
    const schedRem = Number(sched.remaining_count || 0);
    const shelved = sched.shelved || null;
    const queue = Array.isArray(sched.queue) ? sched.queue : [];
    const catsOwned = Array.isArray(xx.catalysts_owned) ? xx.catalysts_owned : [];
    const uniQty = Number(xx.universal_crystal_qty || 0);

    const renderItemArt = (itemId, itemName, station, size = 'lg') => {
      if (root.SongUiV2?.itemArtHtml) {
        return root.SongUiV2.itemArtHtml(itemId, itemName, { size, station });
      }
      return root.SongUiV2?.craftEmblemSvg ? root.SongUiV2.craftEmblemSvg(station, itemName, itemId) : '';
    };

    const renderSkillHeader = (skKey) => {
      const sk = lifeSkills[skKey] || { name: skKey, lv: 1, xp: 0, next_xp: 100, speed_bonus_pct: 0, tool_name: null };
      const xpPct = Math.min(100, Math.round((Number(sk.xp || 0) / Math.max(1, Number(sk.next_xp || 100))) * 100));
      return `
        <div class="xx-skill-bar">
          <div class="xx-skill-top">
            <strong>${esc(sk.name)} Lv.${sk.lv || 1}</strong>
            <span class="xx-muted-txt">${fmtNum(sk.xp || 0)}/${fmtNum(sk.next_xp || 100)} · 提速 +${sk.speed_bonus_pct || 0}%</span>
          </div>
          <div class="v-prog-bar"><div class="v-prog-fill is-jade" style="width:${xpPct}%"></div></div>
          ${['herb', 'wood', 'mine', 'fish', 'treasure'].includes(skKey) ? `
            <div class="xx-skill-tool-line">
              <span>当前工具：<b>${esc(sk.tool_name ? `${sk.tool_tier_label ? `${sk.tool_tier_label}·` : ''}${sk.tool_name}` : '徒手采集')}</b>${Number(sk.tool_qual_bonus_pct || 0) > 0 ? ` · <em style="font-style:normal;color:var(--v2-jade);font-weight:700;">高品+${sk.tool_qual_bonus_pct}%</em>` : ''}</span>
              <button type="button" class="xx-mini-link" data-xx-jump-bag="equip">换工具 ›</button>
            </div>
          ` : ''}
        </div>
      `;
    };

    const renderRecipeCard = (r, btn1Lbl, btn5Lbl, btnContLbl) => {
      const isActive = schedMode === 'craft' && sched.target_id === r.id;
      const locked = !r.unlocked;
      const canNow = Boolean(r.unlocked && r.can_craft);
      const isSoulHere = swInfo.mode === 'craft' && swInfo.target_id === r.id;
      const secStr = `${Number(r.eff_cycle_sec || 3).toFixed(1).replace(/\.0$/, '')}s`;
      const gp = r.gear_preview && typeof r.gear_preview === 'object' ? r.gear_preview : null;
      const gpLo = gp?.tiers?.[0];
      const gpHi = gp?.tiers?.[gp.tiers.length - 2] || gp?.tiers?.[gp.tiers.length - 1];
      return `
        <div class="df-item-card ${isActive ? 'is-active' : ''} ${locked ? 'is-locked' : ''}" data-xx-recipe-id="${esc(r.id)}" title="${esc(r.desc || '')}">
          <div class="df-item-left" data-inspect-recipe="${esc(r.id)}" title="点击查看成器属性详情">
            ${renderItemArt(r.output_id || r.output_item_id || r.id, r.name, r.station, 'lg')}
            <span class="df-item-tier">${locked ? `Lv.${r.req_lv}` : secStr}</span>
          </div>
          <div class="df-item-right">
            <div class="df-item-head">
              <strong class="df-item-title">${esc(r.name)}${r.output_qty > 1 ? ` ×${r.output_qty}` : ''}</strong>
              <div class="df-item-badges">
                ${gp ? `<button type="button" class="v-pill is-gold" style="font-size:10px;cursor:pointer;border:none;" data-inspect-recipe="${esc(r.id)}">${esc(gp.slot)}·查属性</button>` : ''}
                ${locked
                  ? `<span class="v-pill is-red" style="font-size:10px;">需Lv.${r.req_lv}</span>`
                  : (r.station === 'alchemy'
                    ? `<span class="v-pill is-jade" style="font-size:10px;">成丹 ${r.success_rate_pct || 70}%</span>`
                    : `<span class="v-pill is-gold" style="font-size:10px;">+${r.xp || 4}艺</span>`)}
                ${isActive ? '<span class="v-pill is-jade" style="font-size:10px;">炼制中</span>' : ''}
              </div>
            </div>
            ${gp && gpLo && gpHi ? `<div style="font-size:10.5px;color:#554a3d;line-height:1.3;">${esc(gp.tier_code)} ${esc(gp.set_name || '')} · 攻+${gpLo.atk}~${gpHi.atk} 防+${gpLo.def}~${gpHi.def} 血+${gpLo.hp}~${gpHi.hp}</div>` : ''}
            <div class="df-ing-row">
              ${(r.ingredients || []).map((ing) => {
                const byQ = ing.by_quality || {};
                const curSel = ing.has_override ? String(ing.selected_qual || 'auto') : 'auto';
                const qOpts = [
                  { id: 'auto', lbl: '全局', cnt: Number(ing.owned_total || 0), ok: true },
                  { id: 'common', lbl: '凡', cnt: Number(byQ.common || 0), ok: Number(byQ.common || 0) >= Number(ing.need || 1) },
                  { id: 'uncommon', lbl: '良', cnt: Number(byQ.uncommon || 0), ok: Number(byQ.uncommon || 0) >= Number(ing.need || 1) },
                  { id: 'rare', lbl: '珍', cnt: Number(byQ.rare || 0), ok: Number(byQ.rare || 0) >= Number(ing.need || 1) },
                  { id: 'epic', lbl: '宝', cnt: Number(byQ.epic || 0), ok: Number(byQ.epic || 0) >= Number(ing.need || 1) },
                  { id: 'legendary', lbl: '仙', cnt: Number(byQ.legendary || 0), ok: Number(byQ.legendary || 0) >= Number(ing.need || 1) },
                ];
                return `
                  <span class="xx-ing-chip ${Number(ing.owned) >= Number(ing.need) ? 'is-ok' : 'is-lack'}">
                    ${renderItemArt(ing.item_id, ing.name, r.station, 'xs')}
                    <span>${esc(ing.name)} ${fmtNum(ing.owned)}/${fmtNum(ing.need)}</span>
                    <select class="xx-ing-qual-sel ${ing.has_override ? 'is-custom' : ''}" data-xx-ing-qual="${esc(ing.item_id)}" data-xx-ing-need="${Number(ing.need || 1)}" title="单独指定投料品质">
                      ${qOpts.map((o) => `<option value="${o.id}" ${curSel === o.id ? 'selected' : ''} ${(!o.ok && curSel !== o.id) ? 'disabled' : ''}>${o.id === 'auto' ? '全局' : `${o.lbl}(${o.cnt})`}</option>`).join('')}
                    </select>
                  </span>
                `;
              }).join('')}
            </div>
            <div class="df-item-acts">
              <button type="button" class="btn-ink is-main ${canNow ? 'is-primary' : ''}" data-xx-craft="${esc(r.id)}" data-xx-count="1" ${canNow ? '' : 'disabled'}>${isActive ? '炼制中…' : btn1Lbl}</button>
              ${btn5Lbl ? `<button type="button" class="btn-ink btn-xs" data-xx-craft="${esc(r.id)}" data-xx-count="5" ${canNow ? '' : 'disabled'}>×5</button>` : ''}
              <button type="button" class="btn-ink btn-xs" data-xx-craft="${esc(r.id)}" data-xx-count="0" ${canNow ? '' : 'disabled'}>${isActive ? '进行中' : btnContLbl}</button>
              ${swInfo.unlocked ? `<button type="button" class="btn-ink btn-xs xx-soul-btn ${isSoulHere ? 'is-active' : ''}" data-xx-soul-craft="${esc(r.id)}" ${canNow || isSoulHere ? '' : 'disabled'}>${isSoulHere ? '魂代中' : '遣魂'}</button>` : ''}
              <button type="button" class="btn-ink btn-xs" data-xx-craft="${esc(r.id)}" data-xx-count="5" data-xx-queue="1" ${locked ? 'disabled' : ''}>+队</button>
            </div>
          </div>
        </div>
      `;
    };

    const craftQualPref = String(xx.craft_quality_pref || 'low');
    const CRAFT_QUAL_HINTS = {
      low: '自动优先消耗低品材料，节省高品珍材',
      high: '自动优先消耗高品材料，冲刺宝品/仙品',
      common: '仅用凡品材料（稳产凡~良品）',
      uncommon: '仅用良品材料（成品质级显著提升）',
      rare: '仅用珍品材料（主产珍~宝品，成率+8%）',
      epic: '仅用宝品材料（主产宝~仙品，成率+12%）',
      legendary: '仅用仙品材料（极高概率仙品，成率+16%）',
    };
    const allowLockedCraft = Boolean(xx.allow_consume_locked);
    const renderCraftQualBar = () => `
      <div class="xx-craft-qual-bar" role="group" aria-label="投料品质选择">
        <div class="xx-cq-head">
          <strong>投料品质</strong>
          <button type="button" class="xx-lock-craft-btn ${allowLockedCraft ? 'is-allow' : ''}" data-xx-toggle-locked-craft="1">${allowLockedCraft ? '已允许耗锁定' : '保护锁定材料 ✓'}</button>
        </div>
        <div class="xx-cq-hint" style="margin-bottom:4px;">${esc(CRAFT_QUAL_HINTS[craftQualPref] || '')}</div>
        <div class="xx-cq-row">
          ${[
            { id: 'low', lbl: '优先低品' },
            { id: 'high', lbl: '优先高品' },
            { id: 'common', lbl: '凡品' },
            { id: 'uncommon', lbl: '良品' },
            { id: 'rare', lbl: '珍品' },
            { id: 'epic', lbl: '宝品' },
            { id: 'legendary', lbl: '仙品' },
          ].map((opt) => `<button type="button" class="xx-cq-chip is-q-${opt.id} ${craftQualPref === opt.id ? 'is-active' : ''}" data-xx-craft-qual="${opt.id}">${opt.lbl}</button>`).join('')}
        </div>
      </div>
    `;

    const renderWorkshopCard = (wid) => {
      const ws = (xx.workshops || {})[wid];
      if (!ws) return '';
      const mats = Array.isArray(ws.next_materials) ? ws.next_materials : [];
      const curGold = Number(w.gold ?? w.currencies?.gold ?? 0);
      const goldOk = curGold >= Number(ws.next_gold || 0);
      return `
        <div class="v2-ws-card">
          <div class="v2-ws-head">
            <div class="v2-ws-title">
              <span class="xx-tier-badge t${Number(ws.tier || 1)}">${esc(ws.tier_label || '初建')}</span>
              <strong>${esc(ws.display_name || ws.base_name)}</strong>
              <span class="v2-ws-lv">Lv.${Number(ws.lv || 0)}/${Number(ws.max_lv || 10)}</span>
            </div>
            <div class="v2-ws-bonuses">
              <span class="v-pill is-jade">提速+${Number(ws.speed_pct || 0)}%</span>
              <span class="v-pill is-gold">高品+${Number(ws.qual_pct || 0)}%</span>
              ${Number(ws.success_pct || 0) > 0 ? `<span class="v-pill is-jade">成丹+${Number(ws.success_pct)}%</span>` : ''}
            </div>
          </div>
          ${ws.is_max ? '<div class="v2-ws-max">✦ 已温养至五阶圆满，造化通神！</div>' : `
            <div class="v2-ws-foot">
              <div class="v2-ws-mats">
                <span class="v2-ws-mat ${goldOk ? 'is-ok' : 'is-lack'}">${fmtNum(ws.next_gold || 0)}金</span>
                ${mats.map((m) => `<span class="v2-ws-mat ${m.ok ? 'is-ok' : 'is-lack'}">${esc(m.name)} ${m.have}/${m.need}</span>`).join('')}
              </div>
              <button type="button" class="btn-ink btn-xs ${ws.can_upgrade ? 'is-primary' : ''}" data-xx-workshop-up="${esc(wid)}" ${ws.can_upgrade ? '' : 'disabled'}>温养升阶</button>
            </div>
          `}
        </div>
      `;
    };

    const topNavHtml = `
      <div class="web-seg-bar is-4 cult-seg-bar" role="tablist" aria-label="洞府分页">
        <button type="button" class="web-seg-btn ${page === 'schedule' ? 'is-active' : ''}" role="tab" aria-selected="${page === 'schedule'}" data-df-page="schedule"><span>日程</span>${soulQuestActive ? '<i class="cult-tab-dot is-crimson" aria-hidden="true"></i>' : ''}</button>
        <button type="button" class="web-seg-btn ${page === 'gather' ? 'is-active' : ''}" role="tab" aria-selected="${page === 'gather'}" data-df-page="gather"><span>五艺</span></button>
        <button type="button" class="web-seg-btn ${page === 'craft' ? 'is-active' : ''}" role="tab" aria-selected="${page === 'craft'}" data-df-page="craft"><span>四司</span></button>
        <button type="button" class="web-seg-btn ${page === 'furnace' ? 'is-active' : ''}" role="tab" aria-selected="${page === 'furnace'}" data-df-page="furnace"><span>开炉</span>${catsOwned.length ? '<i class="cult-tab-dot is-jade" aria-hidden="true"></i>' : ''}</button>
      </div>
    `;

    // ==================== PAGE 1: 日程 ====================
    if (page === 'schedule') {
      const soulQuestHtml = soulQuestActive ? (() => {
        const cq = swInfo.current_quest;
        const qStage = Number(swInfo.quest_stage || 0);
        const qTotal = Number(swInfo.quest_total || 3);
        const stepsLbl = ['一阶·凝胚', '二阶·聚脉', '三阶·化魂'];
        const matChips = (cq.materials || []).map((m) =>
          `<span class="v-pill ${m.have >= m.need ? 'is-jade' : 'is-red'}" style="font-size:11px;">${esc(m.name)} ${m.have}/${m.need}</span>`
        ).join('');
        const lvOk = Number(cq.cur_forge_lv || 0) >= Number(cq.req_forge_lv || 0);
        const goldOk = Number(w.gold ?? w.self?.gold ?? 0) >= Number(cq.cost_gold || 0);
        return `
          <section class="web-core-card v2-soul-forge-card">
            <div class="v2-soul-forge-head">
              <div class="v2-soul-forge-title">
                <span class="v2-soul-forge-chop" aria-hidden="true">魂</span>
                <span>引仙剑铸魂 · 筑基一次性核心任务</span>
              </div>
              <span class="v-pill is-red">进度 ${qStage}/${qTotal}</span>
            </div>
            <div class="v2-soul-forge-steps">
              ${stepsLbl.map((lbl, idx) => `<span class="v2-soul-forge-step ${idx < qStage ? 'is-done' : idx === qStage ? 'is-cur' : ''}">${idx < qStage ? '✓ ' : ''}${lbl}</span>`).join('')}
            </div>
            <div class="v2-soul-forge-desc">
              <strong>${esc(cq.title)}</strong>：${esc(cq.desc)}（三阶全部完成后永久唤醒唯一剑魂，后台代劳五艺与四司）
            </div>
            <div class="v2-soul-forge-mats">
              <span class="v-pill ${lvOk ? 'is-jade' : 'is-red'}" style="font-size:11px;">引仙剑 +${cq.cur_forge_lv}/${cq.req_forge_lv}</span>
              <span class="v-pill ${goldOk ? 'is-gold' : 'is-red'}" style="font-size:11px;">灵金 ${fmtNum(cq.cost_gold)}</span>
              ${matChips}
            </div>
            <div class="v2-soul-forge-acts">
              <button type="button" class="btn-ink is-primary" style="width:100%;padding:8px 12px;font-size:12.5px;" data-xx-soul-quest-submit="1" ${cq.can_submit ? '' : 'disabled'}>
                ${cq.can_submit ? `提交祭剑铸魂（第 ${qStage + 1}/${qTotal} 阶）` : '所需材料或引仙剑阶位不足'}
              </button>
            </div>
          </section>
        `;
      })() : '';

      body.innerHTML = `
        ${topNavHtml}
        <section class="web-core-card xx-sched-card is-clickable-sched" data-open-schedule-modal="1">
          <div class="v-card-head">
            <div class="v-card-title">
              <span class="web-sched-dot is-${esc(schedMode)}" aria-hidden="true"></span>
              <span>今日日程 · ${esc(sched.label || '静室吐纳')}</span>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="v-pill is-jade">+${Number(sched.exp_per_hr || 0).toFixed(1)} 修/时</span>
              <button type="button" class="v2-sched-open-btn" data-open-schedule-modal="1">排程${queue.length ? ` ${queue.length}/${Number(sched.queue_max || 12)}` : '管理'}</button>
            </div>
          </div>
          <div class="xx-sched-bar-row">
            <div class="v-prog-bar" style="flex:1;"><div class="v-prog-fill is-jade" style="width:${schedPct}%"></div></div>
            <span class="xx-muted-txt">${schedPct}% · ${Number(sched.remaining_sec || 0) > 0 ? `剩${root.ScheduleModal?.fmtDur ? root.ScheduleModal.fmtDur(sched.remaining_sec) : `${Math.ceil(Number(sched.remaining_sec) / 60)}分`}` : (schedRem > 0 ? `剩${schedRem}次` : '持续')}</span>
            ${schedMode !== 'meditate'
              ? `<button type="button" class="btn-ink btn-xs" data-xx-sched-stop="1">停止切吐纳</button>`
              : '<span class="v-pill">1.0×吐纳</span>'}
          </div>
          ${(() => {
            const sw = swInfo;
            if (!sw.unlocked) {
              return `<div class="xx-soul-strip is-locked"><div class="xx-soul-strip-l"><span class="xx-soul-tag">唯一剑魂</span><span>${soulQuestActive ? '已达筑基境，完成下方「引仙剑铸魂」即可唤醒剑魂代劳百艺' : '筑基境开启「引仙剑铸魂」任务，完成后唤醒代劳百艺'}</span></div></div>`;
            }
            const busy = sw.mode && sw.mode !== 'idle';
            const swPct = Math.max(0, Math.min(100, Number(sw.progress_pct || 0)));
            const swToolTxt = (busy && sw.mode === 'gather' && sw.tool_name)
              ? ` · 已享${sw.tool_tier_label ? `${sw.tool_tier_label}·` : ''}${sw.tool_name} (+${Number(sw.tool_speed_pct || 0)}%速 / +${Number(sw.tool_qual_bonus_pct || 0)}%品)`
              : '';
            return `<div class="xx-soul-strip">
              <div class="xx-soul-strip-top">
                <div class="xx-soul-strip-l"><span class="xx-soul-tag">剑魂代劳</span><span>${busy ? `<b>${esc(sw.label)}</b> · ${swPct}%${esc(swToolTxt)}` : '待命 · 于「五艺 / 四司」点「遣魂」后台采炼（自动共享工具加成）'}</span></div>
                ${busy ? `<button type="button" class="btn-ink btn-xs" data-xx-soul-stop="1">召回</button>` : ''}
              </div>
              ${busy ? `<div class="xx-soul-prog-track"><div class="xx-soul-prog-fill" style="width:${swPct}%"></div></div>` : ''}
            </div>`;
          })()}
          ${shelved ? `
            <div class="xx-shelved-row">
              <span>已搁置：<b>${esc(shelved.label || '任务')}</b>${shelved.remaining_count > 0 ? ` (剩${shelved.remaining_count}次)` : ''}</span>
              <button type="button" class="btn-ink is-primary btn-xs" data-xx-sched-resume="1">恢复搁置</button>
            </div>
          ` : ''}
          ${queue.length ? `
            <div class="xx-queue-list">
              <span class="xx-queue-lbl">排程 (${queue.length}/${Number(sched.queue_max || 12)})：</span>
              ${queue.map((qItem, idx) => {
                const qDur = Number(qItem.duration_sec || 0);
                const qTag = qDur > 0 ? `·${root.ScheduleModal?.fmtDur ? root.ScheduleModal.fmtDur(qDur) : `${Math.ceil(qDur / 60)}分`}` : (qItem.count > 0 ? `×${qItem.count}` : '');
                return `
                  <span class="xx-queue-chip">
                    ${idx + 1}. ${esc(qItem.label || qItem.target_id)}${esc(qTag)}
                    <button type="button" class="xx-queue-del" data-xx-sched-qdel="${idx}" title="移除">×</button>
                  </span>
                `;
              }).join('')}
            </div>
          ` : '<div style="font-size:11.5px;color:#786f62;margin-top:6px;">排程队列为空，可前往「五艺」或「四司」将采炼任务加入队列自动轮作。</div>'}
        </section>
        ${(() => {
          const hint = sched.auto_hint || {};
          const headline = hint.headline || '按当前境界、灵仓库存与百艺短板，一键生成「采集→炼制→斩妖」全自动作息。';
          return `
            <section class="web-core-card v2-auto-quick-card">
              <div class="v-card-head">
                <div class="v-card-title"><span>智能作息排期</span></div>
                <button type="button" class="btn-ink btn-xs is-primary" data-open-schedule-smart="1">推演与自定义 ›</button>
              </div>
              <div class="v2-auto-quick-diag">${esc(headline)}</div>
              <div class="v2-auto-quick-grid">
                <button type="button" class="v2-auto-quick-btn" data-xx-auto-quick="2" data-xx-auto-tail="0">
                  <strong>2小时 · 午休小憩</strong>
                  <small>一键启程</small>
                </button>
                <button type="button" class="v2-auto-quick-btn is-hot" data-xx-auto-quick="8" data-xx-auto-tail="1">
                  <strong>8小时 · 上班/安睡</strong>
                  <small>尾项持续挂机</small>
                </button>
                <button type="button" class="v2-auto-quick-btn" data-xx-auto-quick="12" data-xx-auto-tail="1">
                  <strong>12小时 · 全天挂机</strong>
                  <small>采炼斩妖闭环</small>
                </button>
              </div>
            </section>
          `;
        })()}
        ${soulQuestHtml}
        <section class="web-core-card">
          <div class="v-card-head">
            <div class="v-card-title"><span>洞府快捷入口</span></div>
            <span class="v-pill">分工清晰</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:7px;">
            <button type="button" class="btn-ink is-primary" style="padding:7px;" data-df-page="gather">五艺采集</button>
            <button type="button" class="btn-ink" style="padding:7px;" data-df-page="craft">四司炼制</button>
            <button type="button" class="btn-ink" style="padding:7px;" data-df-page="furnace">天材开炉</button>
          </div>
        </section>
      `;
      return;
    }

    // ==================== PAGE 2: 五艺（采药/伐木/采矿/垂钓/寻宝） ====================
    if (page === 'gather') {
      const gSkill = ['herb', 'wood', 'mine', 'fish', 'treasure'].includes(state.gatherSkillFilter) ? state.gatherSkillFilter : 'herb';
      state.gatherSkillFilter = gSkill;
      const gTabs = [
        { id: 'herb', label: '采药' },
        { id: 'wood', label: '伐木' },
        { id: 'mine', label: '采矿' },
        { id: 'fish', label: '垂钓' },
        { id: 'treasure', label: '寻宝' },
      ];
      const nodes = gatherNodes.filter((n) => n.skill === gSkill);
      body.innerHTML = `
        ${topNavHtml}
        <section class="web-core-card xx-card">
          <div class="xx-filter-chips" role="tablist" aria-label="五艺采集筛选">
            ${gTabs.map((t) => {
              const sk = lifeSkills[t.id] || { lv: 1 };
              return `<button type="button" class="xx-filter-chip ${gSkill === t.id ? 'is-active' : ''}" data-xx-gather-filter="${t.id}">${t.label} <em>Lv.${sk.lv || 1}</em></button>`;
            }).join('')}
          </div>
          ${renderSkillHeader(gSkill)}
          <div class="df-item-list">
            ${nodes.length ? nodes.map((n) => {
              const isActive = schedMode === 'gather' && sched.target_id === n.id;
              const locked = !n.unlocked;
              const isSoulHere = swInfo.mode === 'gather' && swInfo.target_id === n.id;
              const secStr = `${Number(n.eff_cycle_sec || n.cycle_sec || 3).toFixed(1).replace(/\.0$/, '')}s`;
              return `
                <div class="df-item-card ${isActive ? 'is-active' : ''} ${locked ? 'is-locked' : ''}">
                  <div class="df-item-left">
                    ${renderItemArt(n.item_id || n.id, n.item_name || n.name, n.skill, 'lg')}
                    <span class="df-item-tier">${locked ? `Lv.${n.req_lv}` : secStr}</span>
                  </div>
                  <div class="df-item-right">
                    <div class="df-item-head">
                      <strong class="df-item-title">${esc(n.name || n.item_name)}</strong>
                      <div class="df-item-badges">
                        ${locked ? `<span class="v-pill is-red" style="font-size:10px;">需Lv.${n.req_lv}</span>` : `<span class="v-pill is-jade" style="font-size:10px;">+${n.xp || 2}艺</span>`}
                        ${isActive ? '<span class="v-pill is-jade" style="font-size:10px;">采集中</span>' : ''}
                      </div>
                    </div>
                    <div class="df-item-sub">
                      <span>产出：<b>${esc(n.item_name)}</b></span>
                      ${n.skill === 'mine' ? '<span class="v-pill is-gold" style="font-size:10px;">伴生朱砂</span>' : ''}
                      ${n.desc ? `<span>· ${esc(n.desc)}</span>` : ''}
                    </div>
                    <div class="df-item-acts">
                      <button type="button" class="btn-ink is-main ${!locked && !isActive ? 'is-primary' : ''}" data-xx-gather="${esc(n.id)}" data-xx-count="0" ${locked ? 'disabled' : ''}>${isActive ? '采集中…' : '持续采集'}</button>
                      <button type="button" class="btn-ink btn-xs" data-xx-gather="${esc(n.id)}" data-xx-count="5" ${locked ? 'disabled' : ''}>×5</button>
                      ${swInfo.unlocked ? `<button type="button" class="btn-ink btn-xs xx-soul-btn ${isSoulHere ? 'is-active' : ''}" data-xx-soul-gather="${esc(n.id)}" ${locked ? 'disabled' : ''}>${isSoulHere ? '魂代中' : '遣魂'}</button>` : ''}
                      <button type="button" class="btn-ink btn-xs" data-xx-gather="${esc(n.id)}" data-xx-count="10" data-xx-queue="1" ${locked ? 'disabled' : ''}>+队</button>
                    </div>
                  </div>
                </div>
              `;
            }).join('') : '<div class="bag-empty-hint">暂无可用采集节点</div>'}
          </div>
        </section>
      `;
      return;
    }

    // ==================== PAGE 3: 四司（炼丹/锻器/灵膳/炼金） ====================
    if (page === 'craft') {
      let stationBody = '';
      if (craftSub === 'alchemy') {
        const recipes = craftRecipes.filter((r) => r.station === 'alchemy');
        stationBody = `
          ${renderSkillHeader('alchemy')}
          ${renderWorkshopCard('alchemy')}
          ${renderCraftQualBar()}
          <div class="df-item-list">
            ${recipes.length ? recipes.map((r) => renderRecipeCard(r, '炼1炉', '×5', '持续')).join('') : '<div class="bag-empty-hint">暂无可炼丹方</div>'}
          </div>
        `;
      } else if (craftSub === 'forge') {
        const fSub = ['all', 'smelt', 'tool', 'gear', 'paste'].includes(state.forgeSubFilter) ? state.forgeSubFilter : 'all';
        state.forgeSubFilter = fSub;
        const forgeAll = craftRecipes.filter((r) => r.station === 'smelt' || r.station === 'forge');
        const filtered = forgeAll.filter((r) => {
          if (fSub === 'all') return true;
          if (fSub === 'smelt') return r.station === 'smelt';
          if (fSub === 'tool') return r.station === 'forge' && (/^(pick|axe|sickle|rod|compass)_/.test(String(r.output_id || '')) || /^(forge_(pick|axe|sickle|rod)|tal_compass)_/.test(String(r.id || '')));
          if (fSub === 'gear') return Boolean(r.is_gear);
          if (fSub === 'paste') return r.station === 'forge' && (String(r.output_id || '').startsWith('sand_') || String(r.output_id || '').startsWith('repair_paste_'));
          return true;
        });
        const subTabs = [
          { id: 'all', label: '全部' },
          { id: 'smelt', label: '熔炉矿锭' },
          { id: 'tool', label: '采集工具' },
          { id: 'gear', label: '剑器防具' },
          { id: 'paste', label: '砂膏转化' },
        ];
        stationBody = `
          ${renderSkillHeader('forge')}
          ${renderWorkshopCard('forge')}
          ${renderCraftQualBar()}
          <div class="xx-filter-chips" role="tablist" aria-label="锻器分类">
            ${subTabs.map((t) => `<button type="button" class="xx-filter-chip ${fSub === t.id ? 'is-active' : ''}" data-xx-forge-filter="${t.id}">${t.label}</button>`).join('')}
          </div>
          <div class="df-item-list">
            ${filtered.length ? filtered.map((r) => renderRecipeCard(r, '锻1次', '', '持续')).join('') : '<div class="bag-empty-hint">当前分类暂无配方</div>'}
          </div>
        `;
      } else if (craftSub === 'cook') {
        const recipes = craftRecipes.filter((r) => r.station === 'cook');
        const fb = xx.food_buffs || {};
        const activeFoodChips = [];
        if (Number(fb.combat_xp_pct || 0) > 0 && Number(fb.combat_xp_rem_sec || 0) > 0) {
          activeFoodChips.push(`剑艺经验 +${fb.combat_xp_pct}%（余 ${Math.max(1, Math.ceil(Number(fb.combat_xp_rem_sec) / 60))} 分）`);
        }
        if (Number(fb.cult_exp_pct || 0) > 0 && Number(fb.cult_exp_rem_sec || 0) > 0) {
          activeFoodChips.push(`修为速率 +${fb.cult_exp_pct}%（余 ${Math.max(1, Math.ceil(Number(fb.cult_exp_rem_sec) / 60))} 分）`);
        }
        stationBody = `
          ${renderSkillHeader('cook')}
          ${renderWorkshopCard('cook')}
          ${renderCraftQualBar()}
          <div class="xx-food-buff-banner ${activeFoodChips.length ? 'is-active' : ''}">
            ${activeFoodChips.length
              ? `<strong>灵膳增益生效中：</strong><span>${esc(activeFoodChips.join(' · '))}</span>`
              : '<span>剑厨灵膳高额回血，并可获 30 分钟剑艺/修为增益（烹制后于行囊服用）</span>'}
          </div>
          <div class="df-item-list">
            ${recipes.length ? recipes.map((r) => renderRecipeCard(r, '烹1份', '×5', '持续')).join('') : '<div class="bag-empty-hint">暂无可用灵膳配方</div>'}
          </div>
        `;
      } else {
        const tSub = ['jewelry', 'talisman'].includes(state.talismanSubFilter) ? state.talismanSubFilter : 'jewelry';
        state.talismanSubFilter = tSub;
        const allTal = craftRecipes.filter((r) => r.station === 'talisman');
        const recipes = allTal.filter((r) => (tSub === 'jewelry' ? Boolean(r.is_gear) : !r.is_gear));
        stationBody = `
          ${renderSkillHeader('talisman')}
          ${renderWorkshopCard('talisman')}
          ${renderCraftQualBar()}
          <div class="xx-filter-chips" role="tablist" aria-label="炼金分类">
            <button type="button" class="xx-filter-chip ${tSub === 'jewelry' ? 'is-active' : ''}" data-xx-talisman-filter="jewelry">灵饰首饰</button>
            <button type="button" class="xx-filter-chip ${tSub === 'talisman' ? 'is-active' : ''}" data-xx-talisman-filter="talisman">灵符</button>
          </div>
          <div class="df-item-list">
            ${recipes.length ? recipes.map((r) => renderRecipeCard(r, tSub === 'jewelry' ? '炼1件' : '制1张', tSub === 'jewelry' ? '' : '×5', '持续')).join('') : '<div class="bag-empty-hint">当前分类暂无配方</div>'}
          </div>
        `;
      }

      body.innerHTML = `
        ${topNavHtml}
        <section class="web-core-card xx-card">
          <div class="v2-df-nav is-4" style="grid-template-columns:repeat(4,minmax(0,1fr));" role="tablist" aria-label="四司工坊">
            ${[
              { id: 'alchemy', label: '炼丹司' },
              { id: 'forge', label: '锻器司' },
              { id: 'cook', label: '灵膳司' },
              { id: 'talisman', label: '炼金司' },
            ].map((t) => `
              <button type="button" class="v2-df-tab ${craftSub === t.id ? 'is-active' : ''}" data-df-craft-sub="${t.id}" role="tab" aria-selected="${craftSub === t.id}">
                ${root.SongUiV2?.dongfuTabSvg ? root.SongUiV2.dongfuTabSvg(t.id) : ''}
                <span class="v2-df-tab-lbl">${t.label}</span>
              </button>
            `).join('')}
          </div>
          ${stationBody}
        </section>
      `;
      return;
    }

    // ==================== PAGE 4: 开炉（天材地宝·开炉灵引精铸专页） ====================
    const fCat = ['all', 'forge', 'talisman', 'alchemy', 'cook'].includes(state.furnaceCatFilter) ? state.furnaceCatFilter : 'all';
    state.furnaceCatFilter = fCat;
    const unlockedRecs = craftRecipes.filter((r) => r.unlocked !== false);
    const filteredRecs = unlockedRecs.filter((r) => {
      if (fCat === 'all') return true;
      if (fCat === 'forge') return r.station === 'forge' || r.station === 'smelt';
      return r.station === fCat;
    });
    if (!filteredRecs.some((r) => r.id === state.furnaceRecipeId)) {
      state.furnaceRecipeId = filteredRecs[0]?.id || '';
    }
    if (state.furnaceCatalystId && !catsOwned.some((c) => c.id === state.furnaceCatalystId)) {
      state.furnaceCatalystId = '';
    }
    const selRec = filteredRecs.find((r) => r.id === state.furnaceRecipeId) || null;
    const selCat = catsOwned.find((c) => c.id === state.furnaceCatalystId) || null;
    const selGp = selRec?.gear_preview || null;
    const selOutcome = !selCat
      ? { txt: '本炉预估：单炉秒出（无额外升阶加成，按底料品质最高出【仙品】；想冲【天地级】请放宝/仙品灵引）', cls: '' }
      : (selCat.tier === 'legendary'
        ? { txt: '本炉预估：保底【仙品】；底料平均 ≥ 珍品（或混元晶代料）时 100% 必成【天地级】并铭刻法号登全服榜！', cls: 'is-heavenly' }
        : (selCat.tier === 'epic'
          ? { txt: '本炉预估：成品 100% 必升 +1 阶，且 16%~24% 概率直冲【天地级】铭刻法号！', cls: 'is-heavenly' }
          : { txt: '本炉预估：72%~78% 概率让成品品质 +1 阶（最高冲【仙品】）', cls: '' }));

    body.innerHTML = `
      ${topNavHtml}
      <section class="web-core-card xx-card" id="web-catalyst-furnace">
        <div class="v-card-head">
          <div class="v-card-title"><span class="divine-furnace-chop" aria-hidden="true">炉</span><span>天材地宝 · 开炉精铸成品</span></div>
          <span class="v-pill is-gold">太虚混元晶 ×${uniQty}</span>
        </div>

        <div class="df-furnace-compare">
          <div class="df-cmp-col">
            <strong>四司制作（日常批量）</strong>
            自动挂机持续量产丹药与法器，只用基础底料，最高成【仙品】。
          </div>
          <div class="df-cmp-col is-highlight">
            <strong>开炉精铸（冲顶成品 · 非升材料）</strong>
            单炉秒出<b>一件成品</b>，额外投入 1 件<b>天材地宝灵引</b>可让成品强制升阶：珍品概率+1阶，宝品必+1阶且可冲【天地级】，<b>仙品灵引+珍品以上精材 100% 必成【天地级】铭刻法号</b>！
          </div>
        </div>

        <div class="df-step-head">
          <span>一、选择要打造的成品图谱（按工坊筛选）</span>
          ${selRec ? `<button type="button" class="btn-ink btn-xs" data-inspect-recipe="${esc(selRec.id)}">查看「${esc(selRec.name)}」属性</button>` : '<span style="font-size:10.5px;color:#74695a;">请先选择图谱</span>'}
        </div>
        <div class="xx-filter-chips" style="margin-bottom:6px;">
          ${[
            { id: 'all', lbl: '全部' },
            { id: 'forge', lbl: '锻器' },
            { id: 'talisman', lbl: '炼金' },
            { id: 'alchemy', lbl: '炼丹' },
            { id: 'cook', lbl: '灵膳' },
          ].map((c) => `<button type="button" class="xx-filter-chip ${fCat === c.id ? 'is-active' : ''}" data-furnace-cat="${c.id}">${c.lbl}</button>`).join('')}
        </div>
        <div class="df-pick-grid">
          ${filteredRecs.length ? filteredRecs.slice(0, 28).map((r) => `
            <button type="button" class="df-pick-card ${state.furnaceRecipeId === r.id ? 'is-selected' : ''}" data-furnace-rec="${esc(r.id)}">
              ${renderItemArt(r.output_id || r.output_item_id || r.id, r.name, r.station, 'sm')}
              <div class="df-pick-meta">
                <strong>${esc(r.name)}</strong>
                <small>Lv.${r.req_lv || 1} · ${r.can_craft ? '底料齐备 ✓' : '缺部分底料'}</small>
              </div>
            </button>
          `).join('') : '<div style="font-size:11.5px;color:#787064;padding:8px;">当前分类暂无已解锁图谱</div>'}
        </div>

        <div class="df-step-head">
          <span>二、选择灵引（提升本炉成品的品阶）</span>
          <span style="font-size:10.5px;color:#74695a;">${selCat ? `已放：[${esc(selCat.tier_label)}] ${esc(selCat.name)}` : '未放灵引（无升阶）'}</span>
        </div>
        <div class="df-cat-grid">
          <button type="button" class="df-pick-card ${!state.furnaceCatalystId ? 'is-selected' : ''}" data-furnace-catalyst="">
            <span class="sect-chop is-sm is-ink">常</span>
            <div class="df-pick-meta">
              <strong>不放灵引（常规秒铸）</strong>
              <small>不耗天材地宝，无升阶加成，按底料正常出货</small>
            </div>
          </button>
          ${catsOwned.map((c) => `
            <button type="button" class="df-pick-card ${state.furnaceCatalystId === c.id ? 'is-selected' : ''}" data-furnace-catalyst="${esc(c.id)}">
              ${renderItemArt(c.id, c.name, 'forge', 'sm')}
              <div class="df-pick-meta">
                <strong>[${esc(c.tier_label)}] ${esc(c.name)} ×${c.qty}</strong>
                <small>${esc(c.desc || '提升成品品阶')}</small>
              </div>
            </button>
          `).join('')}
        </div>
        ${!catsOwned.length ? '<div style="font-size:11px;color:#787064;margin-top:5px;">暂未持有天材地宝灵引（寻宝、剑冢妖王与奇遇可获取珍/宝/仙品灵引）。</div>' : ''}

        ${selRec ? `
          <div class="df-furnace-preview">
            <div class="df-fp-head">
              <span>本炉成器预估 · ${esc(selRec.name)}</span>
              <button type="button" class="btn-ink btn-xs" data-inspect-recipe="${esc(selRec.id)}">各阶属性详情 ›</button>
            </div>
            ${selGp && selGp.tiers?.length ? `
              <div class="df-fp-gear-row">
                <span><b>${esc(selGp.slot)}</b> · ${esc(selGp.tier_code)} ${esc(selGp.set_name || '')}</span>
                <span>攻+${selGp.tiers[0].atk}~${selGp.tiers[selGp.tiers.length - 1].atk} · 防+${selGp.tiers[0].def}~${selGp.tiers[selGp.tiers.length - 1].def} · 血+${selGp.tiers[0].hp}~${selGp.tiers[selGp.tiers.length - 1].hp}</span>
              </div>
            ` : `<div class="df-fp-line">${esc(selRec.desc || '开炉单次秒出成品。')}</div>`}
            <div class="df-fp-outcome ${selOutcome.cls}">${selOutcome.txt}</div>
          </div>
        ` : ''}

        <div style="margin-top:10px;padding-top:9px;border-top:1px dashed rgba(36,31,24,0.16);display:flex;flex-direction:column;gap:8px;">
          <label class="divine-furnace-check">
            <input type="checkbox" id="web-cat-use-uni" ${state.furnaceUseUni && uniQty > 0 ? 'checked' : ''} ${uniQty > 0 ? '' : 'disabled'}>
            <span>缺底料时用「太虚混元晶」直接顶替缺料（余 ${uniQty} · 自动按最高仙级精材计算，非升级材料）</span>
          </label>
          <button type="button" class="btn-ink is-primary" style="width:100%;padding:8px 12px;font-size:12.5px;" data-catalyst-craft="1" ${selRec ? '' : 'disabled'}>
            🔥 立即开炉精铸${selRec ? `「${esc(selRec.name)}」` : ''}
          </button>
          <div class="gf-sect-hint" style="margin-top:2px;">
            <span>全服仙品/天地级神兵榜与天地铭名已移至【消息 → 全服】</span>
            <button type="button" class="btn-ink btn-xs" data-pc-open-msg="server">前往全服榜 ›</button>
          </div>
        </div>
      </section>
    `;
  }

  function hideArtifactTooltip() {
    const tip = $('#artifact-tooltip');
    if (tip) tip.hidden = true;
    state.activeTooltipKey = null;
  }

  function positionArtifactTooltip(clientX, clientY, anchorEl) {
    const tip = $('#artifact-tooltip');
    if (!tip || tip.hidden) return;
    const vw = root.innerWidth || 1280;
    const vh = root.innerHeight || 800;
    const tipW = tip.offsetWidth || 256;
    const tipH = tip.offsetHeight || 160;

    let x = 0;
    let y = 0;
    const drawer = $('#web-drawer');
    if (drawer && !drawer.hidden) {
      const dRect = drawer.getBoundingClientRect();
      // 优先贴在右侧抽屉左外侧，绝不遮挡物品格也不溢出右边界
      if (dRect.left - tipW - 14 >= 12) {
        x = dRect.left - tipW - 12;
        const baseY = Number.isFinite(clientY) ? clientY - 28 : (anchorEl ? anchorEl.getBoundingClientRect().top : 120);
        y = baseY;
      } else {
        x = (Number.isFinite(clientX) ? clientX : dRect.left) - tipW - 14;
        y = (Number.isFinite(clientY) ? clientY : 120) - 24;
      }
    } else if (Number.isFinite(clientX) && Number.isFinite(clientY)) {
      x = clientX + 14;
      y = clientY - 18;
    } else if (anchorEl) {
      const r = anchorEl.getBoundingClientRect();
      x = r.left - tipW - 10;
      y = r.top;
    }

    x = Math.max(12, Math.min(vw - tipW - 12, x));
    y = Math.max(12, Math.min(vh - tipH - 12, y));
    tip.style.left = Math.round(x) + 'px';
    tip.style.top = Math.round(y) + 'px';
  }

  function showArtifactTooltip(tipKey, clientX, clientY, anchorEl) {
    const entry = state.artifactTooltipMap[tipKey];
    const tip = $('#artifact-tooltip');
    if (!tip || !entry || !entry.item) {
      hideArtifactTooltip();
      return;
    }
    if (state.activeTooltipKey !== tipKey || tip.hidden) {
      state.activeTooltipKey = tipKey;
      const item = entry.item;
      const nm = loreText(item.name || item.item_name || '法器');
      const slotLbl = loreText(item.slot || entry.slotLabel || '法器');
      const tIdx = tierToIndex(item);
      const tName = item.tier || item.aff_tier_name || tierIndexToName(tIdx);
      const score = Number(item.score || 0);
      const wornCur = entry.wornCur || null;
      const delta = entry.isWorn
        ? null
        : (item.score_delta !== undefined ? Number(item.score_delta) : (score - Number(wornCur?.score || 0)));
      const deltaHtml = delta === null
        ? '<span class="art-tip-delta eq">已佩戴</span>'
        : delta > 0
          ? `<span class="art-tip-delta up">+${fmtNum(delta)}</span>`
          : delta < 0
            ? `<span class="art-tip-delta down">${fmtNum(delta)}</span>`
            : '<span class="art-tip-delta eq">持平</span>';
      const affixes = extractAffixList(item);
      const wornMapTip = normalizeWornMap(state.world?.equipment || state.view?.equipment || state.world?.worn || {});
      const setsTip = readEquipSets(state.world, wornMapTip);

      tip.innerHTML = `
        <div class="art-tip-head">
          <div class="art-tip-ico">${artifactIconSvg(item.slot || entry.slotLabel, item, nm)}</div>
          <div class="art-tip-meta">
            <div class="art-tip-name">${esc(nm)}${item.appraised ? ' <span class="xx-appraised-badge">✨ 已鉴宝</span>' : ''}</div>
            <div class="art-tip-sub">
              <span class="art-tip-tier t${tIdx}">${esc(tName)}</span>
              <span>${esc(slotLbl)}</span>
              <span>评<b class="web-num-gold">${fmtNum(score)}</b></span>
              ${deltaHtml}
            </div>
          </div>
        </div>
        ${item.appraised && item.appraise_affix?.label ? `<div class="xx-appraise-affix-line">✨ 鉴宝灵纹：<b>${esc(item.appraise_affix.label)}</b></div>` : ''}
        ${renderItemEraAndSetBoxHtml(item, setsTip)}
        <div class="web-affix-grid" style="margin-top:6px;">
          ${affixes.length
            ? affixes.map((a) => `<div class="web-affix-row"><span>${esc(a.label)}</span><b class="tone-${esc(a.tone)}">${esc(a.value)}</b></div>`).join('')
            : '<div class="web-affix-row" style="grid-column:1/-1;"><span>灵韵</span><b>基础法器</b></div>'}
        </div>
        <div class="art-tip-foot">
          <span>${entry.isWorn ? '当前护身法器' : (wornCur ? `对比：${esc(loreText(wornCur.name || ''))}` : '当前槽位空缺')}</span>
          <span>${entry.isWorn ? '8槽共振' : '点选可穿戴/熔炼'}</span>
        </div>
      `;
      tip.hidden = false;
    }
    positionArtifactTooltip(clientX, clientY, anchorEl);
  }

  function calcEnhancePreview(item, useLucky = false) {
    const lv = Math.max(0, Number(item?.enhance_lv || 0));
    const blessing = Math.max(0, Math.min(100, Number(item?.enhance_blessing || 0)));
    const meta = item ? resolveItemGearMeta(item) : null;
    const gt = Math.max(1, Math.min(7, Number(item?.gear_tier || meta?.gear_tier || 1)));
    const isMax = lv >= 15;
    const goldNeed = Math.round(120 * Math.pow(1.58, lv) * (1 + (gt - 1) * 0.65));
    const sandNeed = 1 + Math.floor(lv / 3);
    const sandId = gt <= 1 ? 'sand_t1' : (gt === 2 ? 'sand_t2' : 'sand_t3');
    const sandName = gt <= 1 ? '淬火砂' : (gt === 2 ? '精钢砂' : '玄晶砂');
    const baseRate = blessing >= 100
      ? 100
      : (lv < 3 ? 100 : lv === 3 ? 90 : lv === 4 ? 75 : lv === 5 ? 65 : lv === 6 ? 55 : lv === 7 ? 50 : Math.max(30, 45 - (lv - 8) * 3));
    const finalRate = Math.min(100, baseRate + (useLucky && blessing < 100 ? 12 : 0));
    return { lv, nextLv: lv + 1, isMax, blessing, gt, goldNeed, sandNeed, sandId, sandName, baseRate, finalRate };
  }

  function renderEnhanceResonanceBarHtml(res, eqCount) {
    const r = (res && typeof res === 'object') ? res : {};
    const activeTier = Number(r.active_tier || 0);
    const minLv = Number(r.min_lv || 0);
    const nextTier = Number(r.next_tier || 0);
    const allStatPct = Number(r.all_stat_pct || 0);
    const bossDmgPct = Number(r.boss_dmg_pct || 0);
    const wornCnt = Number(r.worn_count ?? eqCount ?? 0);
    return `
      <div class="v2-enh-resonance-bar ${activeTier > 0 ? 'is-active' : ''}" aria-label="全身强化共鸣">
        <div class="v2-enh-res-main">
          <span class="v2-enh-res-title">全身共鸣 <b>+${activeTier}</b></span>
          <span class="v2-enh-res-sub">需穿齐6件（已穿${wornCnt}件）· 当前最低 +${minLv}</span>
        </div>
        <div class="v2-enh-res-pills">
          <span class="v-pill ${allStatPct > 0 ? 'is-gold' : ''}">全属性+${allStatPct}%</span>
          ${bossDmgPct > 0 ? `<span class="v-pill is-jade">首领伤+${bossDmgPct}%</span>` : ''}
          <span class="v2-enh-res-next">${nextTier > 0 ? `下阶 +${nextTier}` : '已达顶阶'}</span>
        </div>
      </div>
    `;
  }

  function renderEnhancePanelHtml(targetItem, slotOrId, curGold, w, wornMap, bag) {
    if (!targetItem) return '';
    const prev = calcEnhancePreview(targetItem, state.enhUseLucky);
    const sandOwned = countXxItem(w, prev.sandId);
    const protectOwned = countXxItem(w, 'tal_protect');
    const luckyOwned = countXxItem(w, 'tal_lucky') || countXxItem(w, 'lucky_charm');
    const goldLack = curGold < prev.goldNeed;
    const sandLack = sandOwned < prev.sandNeed;

    const targetId = String(targetItem.id || slotOrId);
    const donors = [];
    const seenIds = new Set([targetId]);
    for (const s of EQUIP_SLOTS_8) {
      const it = findWornBySlot(wornMap, s);
      if (!it || it === targetItem) continue;
      const dId = String(it.id || s.key);
      if (seenIds.has(dId)) continue;
      const dLv = Number(it.enhance_lv || 0);
      if (dLv > prev.lv) {
        seenIds.add(dId);
        donors.push({ id: dId, lv: dLv, name: loreText(it.name || it.item_name || s.label), src: '已穿' });
      }
    }
    for (const it of (bag || [])) {
      if (!it || it === targetItem) continue;
      const dId = String(it.id || '');
      if (!dId || seenIds.has(dId)) continue;
      const dLv = Number(it.enhance_lv || 0);
      if (dLv > prev.lv) {
        seenIds.add(dId);
        donors.push({ id: dId, lv: dLv, name: loreText(it.name || it.item_name || '法器'), src: '行囊' });
      }
    }
    donors.sort((a, b) => b.lv - a.lv);
    const activeFromId = donors.some((d) => d.id === state.enhTransferFromId)
      ? state.enhTransferFromId
      : (donors[0]?.id || '');

    return `
      <div class="v2-enh-panel">
        <div class="v2-enh-head">
          <span class="v2-enh-step">${prev.isMax ? '强化已满级 <b>+15</b>' : `强化 <b>+${prev.lv} → +${prev.nextLv}</b>`}</span>
          <span class="v2-enh-rate ${prev.blessing >= 100 ? 'is-pity' : (prev.finalRate >= 80 ? 'is-high' : '')}">
            成功率 <b>${prev.finalRate}%</b>${prev.blessing >= 100 ? ' · 保底必成' : (state.enhUseLucky ? ' (含幸运+12%)' : '')}
          </span>
        </div>
        ${!prev.isMax ? `
          <div class="v2-enh-costs">
            <span class="v2-enh-cost-item ${goldLack ? 'is-lack' : ''}">灵金 <b>${fmtNum(prev.goldNeed)}</b><small>（持${fmtNum(curGold)}）</small></span>
            <span class="v2-enh-cost-item ${sandLack ? 'is-lack' : ''}">${root.SongUiV2?.itemArtHtml ? root.SongUiV2.itemArtHtml(prev.sandId, prev.sandName, { size: 'xs' }) : ''}${esc(prev.sandName)} <b>×${prev.sandNeed}</b><small>（持${fmtNum(sandOwned)}）</small></span>
          </div>
          <div class="v2-blessing-bar" aria-label="强化祝福值保底进度">
            <div class="v2-blessing-meta">
              <span>祝福值保底</span>
              <b>${prev.blessing >= 100 ? '100/100 · 下次必成' : `${prev.blessing}/100`}</b>
            </div>
            <div class="v2-blessing-track">
              <div class="v2-blessing-fill ${prev.blessing >= 100 ? 'is-full' : ''}" style="width:${prev.blessing}%"></div>
            </div>
          </div>
          <div class="v2-enh-toggles">
            <button type="button" class="v2-enh-toggle ${state.enhUseProtect ? 'is-active' : ''}" data-toggle-enh-protect="1" aria-pressed="${state.enhUseProtect ? 'true' : 'false'}">
              <span class="v2-enh-chk">${state.enhUseProtect ? '✓' : ''}</span>${root.SongUiV2?.itemArtHtml ? root.SongUiV2.itemArtHtml('tal_protect', '护器符', { size: 'xs' }) : ''}护器符 (防掉级) <small>×${fmtNum(protectOwned)}</small>
            </button>
            <button type="button" class="v2-enh-toggle ${state.enhUseLucky ? 'is-active' : ''}" data-toggle-enh-lucky="1" aria-pressed="${state.enhUseLucky ? 'true' : 'false'}">
              <span class="v2-enh-chk">${state.enhUseLucky ? '✓' : ''}</span>${root.SongUiV2?.itemArtHtml ? root.SongUiV2.itemArtHtml('tal_lucky', '天工幸运符', { size: 'xs' }) : ''}幸运符 (+12%成率) <small>×${fmtNum(luckyOwned)}</small>
            </button>
          </div>
        ` : ''}
        <div class="v2-enh-act-row">
          <button type="button" class="btn-ink is-primary btn-xs v2-enh-submit-btn" data-xx-gear-enhance="${esc(slotOrId)}" ${prev.isMax ? 'disabled' : ''}>
            ${prev.isMax ? '已达满级 +15' : `强化装备 (+${prev.nextLv})`}
          </button>
        </div>
        ${donors.length ? `
          <div class="v2-enh-transfer-row">
            <select class="v2-enh-transfer-sel" data-enh-transfer-select="1" aria-label="选择强化传承来源">
              ${donors.map((d) => `<option value="${esc(d.id)}" ${d.id === activeFromId ? 'selected' : ''}>[${d.src}] ${esc(d.name)} +${d.lv}</option>`).join('')}
            </select>
            <button type="button" class="btn-ink btn-xs" data-xx-gear-transfer="1" data-transfer-to="${esc(targetId)}" data-transfer-from="${esc(activeFromId)}">强化传承</button>
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderBagDrawer(body) {
    const w = state.world;
    const v = state.view || {};
    const fs = w.flying_sword || {};
    const asc = w.ascension || {};
    const evo = w.sword_evolution || {};
    const ab = readAbility();
    const wornMap = normalizeWornMap(w.equipment || v.equipment || w.worn || {});
    const bag = readBagItems(w, v);
    const junk = readJunkSummary(w);
    const autoEqOn = w.mir_skills?.idle_config?.auto_equip !== 'off';
    const recycleOn = Boolean(fs.recycle_to_sword);
    const rec = readEquipRecommend();
    const xx = w.xx || {};
    const inv = xx.inventory || { used: 0, max: 28, items: [] };
    const wh = xx.warehouse || { used: 0, max: 100, items: [] };
    const lifeSkills = xx.life_skills || {};
    const curGold = Number(v.currencies?.gold ?? w.currencies?.gold ?? w.growth?.gold ?? w.self?.gold ?? w.gold ?? 0);
    const xianyu = Number(xx.xianyu || 0);

    const seg = ['equip', 'inv', 'wh', 'market', 'mall'].includes(state.bagSeg) ? state.bagSeg : 'equip';
    state.bagSeg = seg;
    const appraiseTalCount = countXxItem(w, 'tal_appraise');

    const segBarHtml = `
      <div class="web-seg-bar is-5" role="tablist" aria-label="行囊与仙玉阁分页">
        <button type="button" class="web-seg-btn ${seg === 'equip' ? 'is-active' : ''}" data-bag-seg="equip" role="tab" aria-selected="${seg === 'equip'}">装备</button>
        <button type="button" class="web-seg-btn ${seg === 'inv' ? 'is-active' : ''}" data-bag-seg="inv" role="tab" aria-selected="${seg === 'inv'}">行囊 ${inv.used || 0}/${inv.max || 28}</button>
        <button type="button" class="web-seg-btn ${seg === 'wh' ? 'is-active' : ''}" data-bag-seg="wh" role="tab" aria-selected="${seg === 'wh'}">灵仓 ${wh.used || 0}/${wh.max || 100}</button>
        <button type="button" class="web-seg-btn ${seg === 'market' ? 'is-active' : ''}" data-bag-seg="market" role="tab" aria-selected="${seg === 'market'}">交易</button>
        <button type="button" class="web-seg-btn ${seg === 'mall' ? 'is-active' : ''}" data-bag-seg="mall" role="tab" aria-selected="${seg === 'mall'}">仙玉阁<span class="v2-seg-xy-badge">${fmtNum(xianyu)}</span></button>
      </div>
    `;

    const tipMap = Object.create(null);

    if (state.selectedBagItemId !== null) {
      const stillInBag = bag.some((it) => String(it?.id) === String(state.selectedBagItemId));
      if (!stillInBag) state.selectedBagItemId = null;
    }
    const selectedItem = state.selectedBagItemId !== null
      ? bag.find((it) => String(it?.id) === String(state.selectedBagItemId)) || null
      : null;

    const renderGearBagSection = () => {
      let inspectorHtml = '';
      if (selectedItem) {
        const tier = tierToIndex(selectedItem);
        const tName = selectedItem.tier || selectedItem.aff_tier_name || tierIndexToName(tier);
        const nm = loreText(selectedItem.name || selectedItem.item_name || '灵物');
        const slotLbl = loreText(selectedItem.slot || '法器');
        const wornCur = findWornForItemSlot(wornMap, selectedItem.slot);
        const score = Number(selectedItem.score || 0);
        const delta = selectedItem.score_delta !== undefined
          ? Number(selectedItem.score_delta)
          : (score - Number(wornCur?.score || 0));
        const isUp = selectedItem.is_upgrade !== undefined ? !!selectedItem.is_upgrade : delta > 0;
        const ms = Number(selectedItem.melt_spirit || 24);
        const affixes = extractAffixList(selectedItem);
        const enhLv = Number(selectedItem.enhance_lv || 0);
        const equipSets = readEquipSets(w, wornMap);

        inspectorHtml = `
          <div class="bag-inspector tier-${tier}" style="margin:7px 0 8px;">
            <div class="bag-insp-top">
              <div class="bag-insp-ico tier-${tier}">
                <span class="web-art-svg-wrap">${artifactIconSvg(selectedItem.slot, selectedItem, nm)}</span>
              </div>
              <div class="bag-insp-info">
                <div class="bag-insp-head">
                  <strong class="bag-insp-name">${esc(nm)}${enhLv > 0 ? ` +${enhLv}` : ''}${selectedItem.appraised ? ' <span class="xx-appraised-badge">✨ 已鉴宝</span>' : ''}</strong>
                  <span class="bag-insp-delta ${isUp ? 'up' : 'down'}">${isUp ? `+${fmtNum(delta)}` : delta === 0 ? '持平' : `${fmtNum(delta)}`}</span>
                </div>
                <div class="bag-insp-stats">
                  <span class="lc-badge t${tier}">${esc(tName)}</span>
                  ${esc(slotLbl)} · 评<b class="web-num-gold">${fmtNum(score)}</b>
                </div>
              </div>
            </div>
            ${selectedItem.appraised && selectedItem.appraise_affix?.label ? `<div class="xx-appraise-affix-line">✨ 鉴宝灵纹：<b>${esc(selectedItem.appraise_affix.label)}</b></div>` : ''}
            ${renderItemEraAndSetBoxHtml(selectedItem, equipSets)}
            ${affixes.length ? `
              <div class="web-affix-grid" style="margin:6px 0 7px;">
                ${affixes.map((a) => `<div class="web-affix-row"><span>${esc(a.label)}</span><b class="tone-${esc(a.tone)}">${esc(a.value)}</b></div>`).join('')}
              </div>
            ` : ''}
            ${renderEnhancePanelHtml(selectedItem, String(selectedItem.id), curGold, w, wornMap, bag)}
            <div class="bag-insp-actions">
              <button type="button" class="btn-ink ${isUp ? 'is-primary' : ''}" data-equip-bag-item="${esc(selectedItem.id)}">装备</button>
              ${!selectedItem.appraised ? `<button type="button" class="btn-ink" data-xx-appraise="${esc(selectedItem.id)}" ${appraiseTalCount > 0 ? '' : 'disabled'} title="消耗1张鉴宝符激发五行灵纹">鉴宝 (${appraiseTalCount})</button>` : ''}
              <button type="button" class="btn-ink" data-xx-gear-decompose="${esc(selectedItem.id)}">分解闲置</button>
              <button type="button" class="btn-ink" data-melt-bag-item="${esc(selectedItem.id)}">融剑 +${ms}灵</button>
            </div>
          </div>
        `;
      }

      return `
        <section class="web-core-card bag-vault-card xx-card">
          <div class="v-card-head">
            <div class="v-card-title">${uiIcoBox('forge', 'ink')}<span>待穿装备 (${bag.length})</span></div>
            <div class="bag-head-right">
              <button type="button" class="bag-junk-drop-toggle ${readHideJunkDrops(w) ? 'is-active' : ''}" data-bag-act="toggle_hide_junk_drops" aria-pressed="${readHideJunkDrops(w) ? 'true' : 'false'}">${readHideJunkDrops(w) ? '隐杂物' : '显杂物'}</button>
            </div>
          </div>
          <div class="bag-action-bar">
            <button type="button" class="btn-ink is-primary bag-act-primary" data-bag-act="bag_equip_recommended" ${rec.count > 0 ? '' : 'disabled'}>一键换装${rec.count > 0 ? `×${rec.count}` : ''}</button>
            <button type="button" class="bag-act-chip" data-bag-act="bag_melt_inferior">熔炼低品</button>
            <button type="button" class="bag-act-chip ${recycleOn ? 'is-active' : ''}" data-sw-act="sword_toggle_recycle">自动熔</button>
            <button type="button" class="bag-act-chip ${autoEqOn ? 'is-active' : ''}" data-bag-act="toggle_auto_eq">自动换</button>
            <button type="button" class="bag-act-chip" data-bag-act="bag_sort">整理</button>
          </div>
          ${inspectorHtml}
          <div class="bag-socket-grid">
            ${bag.length ? bag.map((item) => {
              const nm = loreText(item.name || item.item_name || '灵物');
              const tier = tierToIndex(item);
              const tName = item.tier || item.aff_tier_name || tierIndexToName(tier);
              const sealChar = String(tName || '凡').slice(0, 1);
              const score = Number(item.score || 0);
              const wornCur = findWornForItemSlot(wornMap, item.slot);
              const delta = item.score_delta !== undefined ? Number(item.score_delta) : (score - Number(wornCur?.score || 0));
              const isUp = item.is_upgrade !== undefined ? !!item.is_upgrade : delta > 0;
              const sel = String(item.id) === String(state.selectedBagItemId);
              const cnt = Number(item.count || item.qty || 1);
              const tipKey = 'bag:' + String(item.id);
              const meta = resolveItemGearMeta(item);
              tipMap[tipKey] = { item, wornCur, isWorn: false, slotLabel: loreText(item.slot || '法器') };
              return `
                <button type="button" class="bag-socket tier-${tier} ${sel ? 'is-selected' : ''} ${isUp ? 'is-upgrade' : ''}" data-gear-tier="${meta.gear_tier}" data-select-bag-item="${esc(item.id)}" data-art-tip="${esc(tipKey)}" aria-label="${esc(nm)}">
                  <span class="eq-seal">${esc(sealChar)}</span>
                  <span class="eq-era-badge">${esc(meta.gear_tier_code)}</span>
                  <span class="eq-set-chop" style="--set-color:${esc(meta.set_color)};" title="${esc(meta.set_name)}">${esc(meta.set_seal)}</span>
                  ${isUp ? '<span class="bag-up-tri" aria-label="可提升">▲</span>' : ''}
                  <span class="eq-art">${artifactIconSvg(item.slot, item, nm)}</span>
                  <span class="eq-score-pill">${score > 0 ? fmtNum(score) : (cnt > 1 ? '×' + cnt : esc(tName.slice(0, 2)))}</span>
                </button>
              `;
            }).join('') : '<div class="bag-empty-hint">暂无待穿装备 · 斩妖或洞府锻造获取</div>'}
          </div>
        </section>
      `;
    };

    // ==================== TAB 1: 穿戴装备 ====================
    if (seg === 'equip') {
      const pStats = w.player?.stats || w.hero || w.self || {};
      const critRate = Number(pStats.crit_rate ?? 8);
      const critDmg = Number(pStats.crit_dmg ?? 150);
      const atkSpeed = Number(pStats.atk_speed ?? fs.speed_bonus ?? 0);
      const rStage = Number(evo.realm_stage ?? asc.stage ?? 0);
      const subNow = Number(asc.sub_layer ?? evo.sub_layer ?? 1);
      const LAYER_CN = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
      const baseRealmName = asc.realm_name || realmByLevel(ab.lv);
      const realmBadge = /[层阶]$/.test(baseRealmName)
        ? baseRealmName
        : `${baseRealmName}·${LAYER_CN[Math.max(0, Math.min(9, subNow - 1))] || subNow}层`;
      const swordTitle = w.class_talent?.current?.sword_title || '引仙古剑';
      const figureSvg = root.SongUiV2?.heroPortraitHtml
        ? root.SongUiV2.heroPortraitHtml(w, state.armoryPreviewSkinId)
        : (root.InkIcons?.cultivatorFigureSvg?.(rStage, swordTitle) || cultivatorFigureFallbackSvg(rStage));
      const eqCount = EQUIP_SLOTS_8.reduce((acc, s) => acc + (findWornBySlot(wornMap, s) ? 1 : 0), 0);
      const totalEqPower = EQUIP_SLOTS_8.reduce((acc, s) => acc + Number(findWornBySlot(wornMap, s)?.score || 0), 0);
      const equipSets = readEquipSets(w, wornMap);

      const renderEquipSocket = (s) => {
        const item = findWornBySlot(wornMap, s);
        const tier = item ? tierToIndex(item) : 0;
        const tName = item ? (item.tier || item.aff_tier_name || tierIndexToName(tier)) : '凡品';
        const sealChar = String(tName || '凡').slice(0, 1);
        const nm = item ? loreText(item.name || item.item_name) : s.label;
        const meta = item ? resolveItemGearMeta(item) : null;
        const tipKey = 'worn:' + s.key;
        const enhLv = Number(item?.enhance_lv || 0);
        const isSelWorn = Boolean(item && state.selectedWornSlot === s.key);
        if (item) {
          tipMap[tipKey] = { item, wornCur: null, isWorn: true, slotLabel: s.label };
        }
        return `
          <div class="eq-socket ${item ? `tier-${tier}` : 'is-empty'} ${isSelWorn ? 'is-selected' : ''}" ${meta ? `data-gear-tier="${meta.gear_tier}"` : ''} ${item ? `tabindex="0" data-select-worn-slot="${esc(s.key)}" data-art-tip="${esc(tipKey)}"` : ''} aria-label="${esc(s.label)}${item ? `：${esc(nm)}` : '（空）'}">
            ${item ? `<span class="eq-seal">${esc(sealChar)}</span>` : ''}
            ${enhLv > 0 ? `<span class="eq-era-badge">+${enhLv}</span>` : (meta ? `<span class="eq-era-badge">${esc(meta.gear_tier_code)}</span>` : '')}
            ${meta ? `<span class="eq-set-chop" style="--set-color:${esc(meta.set_color)};" title="${esc(meta.set_name)}">${esc(meta.set_seal)}</span>` : ''}
            <span class="eq-glyph" aria-hidden="true">${esc(s.glyph)}</span>
            <span class="eq-art">${artifactIconSvg(item?.slot || s.key, item || '', nm, { isEmpty: !item })}</span>
            <span class="eq-score-pill">${item ? fmtNum(item.score || 0) : esc(s.label)}</span>
          </div>
        `;
      };

      const selWornSlotDef = EQUIP_SLOTS_8.find((s) => s.key === state.selectedWornSlot) || null;
      const selWornItem = selWornSlotDef ? findWornBySlot(wornMap, selWornSlotDef) : null;
      const selWornKey = selWornItem ? (Object.keys(wornMap).find((k) => wornMap[k] === selWornItem) || selWornSlotDef.key) : '';
      let wornActionHtml = '';
      if (selWornItem) {
        const enhLv = Number(selWornItem.enhance_lv || 0);
        const maxDur = Number(selWornItem.max_durability ?? 100);
        const curDur = Number(selWornItem.durability ?? maxDur);
        wornActionHtml = `
          <div class="xx-worn-inspector">
            <div class="xx-worn-insp-head">
              <strong>${esc(loreText(selWornItem.name || selWornItem.item_name))} ${enhLv > 0 ? `+${enhLv}` : ''}${selWornItem.appraised ? ' <span class="xx-appraised-badge">✨ 已鉴宝</span>' : ''}</strong>
              <span class="xx-muted-txt">耐久 ${curDur}/${maxDur}</span>
            </div>
            ${selWornItem.appraised && selWornItem.appraise_affix?.label ? `<div class="xx-appraise-affix-line">✨ 鉴宝灵纹：<b>${esc(selWornItem.appraise_affix.label)}</b></div>` : ''}
            ${renderEnhancePanelHtml(selWornItem, selWornKey, curGold, w, wornMap, bag)}
            <div class="xx-node-acts" style="margin-top:6px;">
              ${!selWornItem.appraised ? `<button type="button" class="btn-ink btn-xs" data-xx-appraise="${esc(selWornKey)}" ${appraiseTalCount > 0 ? '' : 'disabled'} title="消耗1张鉴宝符激发五行灵纹">鉴宝 (${appraiseTalCount})</button>` : ''}
              <button type="button" class="btn-ink btn-xs" data-xx-gear-repair="${esc(selWornKey)}" ${curDur >= maxDur ? 'disabled' : ''}>维修</button>
            </div>
          </div>
        `;
      }

      body.innerHTML = `
        ${segBarHtml}
        <section class="web-core-card equip-stage-card xx-card">
          <div class="v-card-head">
            <div class="v-card-title">${uiIcoBox('forge', 'ink')}<span>法器装备</span></div>
            <div style="display:inline-flex;gap:5px;align-items:center;">
              <span class="v-pill is-jade" data-bag-seg="mall" style="cursor:pointer;" title="前往仙玉阁">仙玉 ${fmtNum(xianyu)}</span>
              <span class="v-pill is-gold">已穿 ${eqCount}/8 · 评分 ${fmtNum(totalEqPower)}</span>
            </div>
          </div>
          ${renderEnhanceResonanceBarHtml(xx.enhance_resonance, eqCount)}
          ${renderEquippedSetsStripHtml(equipSets)}
          <div class="eq-paperdoll" aria-label="剑修法相八方装备台">
            <div class="eq-col">${PAPERDOLL_LEFT_SLOTS.map(renderEquipSocket).join('')}</div>
            <div class="eq-figure-stage">
              <div class="eq-figure-wrap" aria-hidden="true">${figureSvg}</div>
              <div class="eq-pedestal">
                <span class="eq-pedestal-realm">${esc(realmBadge)}</span>
                <span class="eq-pedestal-power">战力 <b>${fmtNum(ab.power)}</b></span>
              </div>
            </div>
            <div class="eq-col">${PAPERDOLL_RIGHT_SLOTS.map(renderEquipSocket).join('')}</div>
          </div>
          ${wornActionHtml || ''}
          ${(() => {
            const sb = w.ability?.stat_breakdown || w.self?.stat_breakdown || null;
            if (!sb) return '';
            return `<div class="xx-muted-txt" style="font-size:11px;padding:4px 8px;margin-bottom:6px;background:rgba(44,39,34,.04);border-radius:6px;">
              属性拆解：攻(根基${fmtNum(sb.base_atk)}+飞剑${fmtNum(sb.sword_atk)}+法器${fmtNum(sb.gear_atk)}${sb.atk_pct > 0 ? ` · +${sb.atk_pct}%` : ''}) ｜ 血(根基${fmtNum(sb.base_hp)}+法器${fmtNum(sb.gear_hp)}${sb.hp_pct > 0 ? ` · +${sb.hp_pct}%` : ''}) ｜ 防(根基${fmtNum(sb.base_def)}+法器${fmtNum(sb.gear_def)})
            </div>`;
          })()}
          <div class="eq-stat-strip" aria-label="法器聚合战斗属性">
            <div class="eq-stat-cell"><span>攻</span><b class="is-gold">${fmtNum(ab.dcMax)}</b></div>
            <div class="eq-stat-cell"><span>血</span><b class="is-jade">${fmtNum(ab.maxHp)}</b></div>
            <div class="eq-stat-cell"><span>暴</span><b class="is-red">${critRate.toFixed(0)}%</b></div>
            <div class="eq-stat-cell"><span>伤</span><b class="is-red">${Math.round(critDmg)}%</b></div>
            <div class="eq-stat-cell"><span>速</span><b class="is-jade">+${Math.round(atkSpeed)}%</b></div>
          </div>
        </section>

        <section class="web-core-card xx-card">
          <div class="v-card-head">
            <div class="v-card-title">${uiIcoBox('craft', 'jade')}<span>五艺采集工具</span></div>
            <span class="v-pill">洞府提速</span>
          </div>
          <div class="v2-tool-grid">
            ${XX_TOOL_SLOTS.map((ts) => {
              const sk = lifeSkills[ts.key] || {};
              const icoSvg = root.SongUiV2?.toolEmblemSvg ? root.SongUiV2.toolEmblemSvg(ts.key, sk.tool || sk.tool_id || sk.tool_name) : '';
              const hasTool = Boolean(sk.tool || sk.tool_name);
              const tTier = Number(sk.tool_tier || 0);
              const tSpd = Number(sk.tool_speed_pct ?? sk.speed_bonus_pct ?? 0);
              const tQb = Number(sk.tool_qual_bonus_pct || 0);
              return `
                <div class="v2-tool-tile ${hasTool ? 'is-equipped' : ''}" data-tool-skill="${esc(ts.key)}">
                  ${hasTool && sk.tool_tier_label ? `<span class="v2-tool-tier-pill t${tTier || 1}">${esc(sk.tool_tier_label)}</span>` : ''}
                  ${icoSvg}
                  <strong>${esc(sk.tool_name || ts.label)}</strong>
                  <small>${hasTool ? `+${tSpd}%速` : '未装备'}</small>
                  ${hasTool && tQb > 0 ? `<span class="v2-tool-qbonus">高品+${tQb}%</span>` : ''}
                </div>
              `;
            }).join('')}
          </div>
        </section>

        ${renderGearBagSection()}
      `;
      state.artifactTooltipMap = tipMap;
      return;
    }

    // sw209: 统一行囊 & 灵仓方格格子视图 + 底部粘性快捷操作栏（单击选中，再点/双击可用物快捷使用）
    const renderStorageGridAndDockPc = (itemsList, bucket) => {
      const selProp = bucket === 'inventory' ? 'selectedInvKey' : 'selectedWhKey';
      const itemKey = (it) => String(it.key || `${it.item_id}:${it.quality || 'common'}`);
      const qShort = (it) => (it.is_tool && it.tier_label ? it.tier_label : String(it.quality_name || '凡').slice(0, 1));
      let selItem = itemsList.find((it) => itemKey(it) === String(state[selProp] || '')) || null;
      if (!selItem && state[selProp]) state[selProp] = '';

      const gridHtml = itemsList.length ? `
        <div class="xx-slot-grid">
          ${itemsList.map((it) => {
            const k = itemKey(it);
            const isSel = selItem && itemKey(selItem) === k;
            const flagHtml = it.locked
              ? '<span class="xx-slot-flag is-lock" title="已锁定">🔒</span>'
              : (it.cat === 'pill_cult' && Number(it.realm_decay_pct ?? 100) < 100
                ? `<span class="xx-slot-flag is-decay">衰${Number(it.realm_decay_pct)}%</span>`
                : ((it.usable || it.is_tool) ? '<span class="xx-slot-flag is-usable" aria-hidden="true"></span>' : ''));
            return `
              <button type="button" class="xx-slot-cell is-q-${esc(it.quality)} ${it.locked ? 'is-locked-item' : ''} ${isSel ? 'is-selected' : ''}"
                data-xx-slot-pick="${bucket}"
                data-xx-slot-key="${esc(k)}"
                data-xx-slot-item="${esc(it.item_id)}"
                data-xx-slot-qual="${esc(it.quality || 'common')}"
                data-xx-slot-usable="${it.usable ? '1' : '0'}"
                data-xx-slot-tool="${it.is_tool ? '1' : '0'}"
                data-xx-slot-tool-slot="${esc(it.tool_slot || '')}"
                data-xx-slot-cat="${esc(it.cat || '')}"
                data-inspect-item="${esc(it.item_id)}"
                data-inspect-qual="${esc(it.quality || 'common')}">
                <span class="xx-slot-q xx-q-badge is-q-${esc(it.quality)}">${esc(qShort(it))}</span>
                ${flagHtml}
                <span class="xx-slot-art">
                  ${root.SongUiV2?.itemArtHtml ? root.SongUiV2.itemArtHtml(it.item_id, it.name, { size: 'sm', quality: it.quality }) : ''}
                  <span class="xx-slot-qty">×${fmtNum(it.qty)}</span>
                </span>
                <span class="xx-slot-name">${esc(it.name)}</span>
              </button>
            `;
          }).join('')}
        </div>
      ` : `<div class="bag-empty-hint">${bucket === 'inventory' ? '随身行囊空空如也 · 采集/斩妖所得将暂存于此' : '灵仓当前分类暂无物品'}</div>`;

      if (!selItem) {
        return `
          ${gridHtml}
          <div class="xx-slot-dock is-empty">
            <span class="xx-dock-hint">点击格子选中操作 · 再次点击可用物品直接快捷使用 · 悬停看详</span>
            ${bucket === 'inventory'
              ? `<button type="button" class="btn-ink btn-xs is-primary" data-xx-deposit-all="1" ${itemsList.length ? '' : 'disabled'}>全部存仓</button>`
              : `<button type="button" class="btn-ink btn-xs" data-xx-sell-batch-low="1">批量售劣丹</button>`}
          </div>
        `;
      }

      const useLbl = selItem.cat === 'food' ? '服用灵膳' : (selItem.cat === 'manual' ? '研读' : ((selItem.cat === 'treasure' || selItem.cat === 'exotic') ? '淬剑' : '服用'));
      const totalGold = Number(selItem.sell_price || 0) * Number(selItem.qty || 1);
      return `
        ${gridHtml}
        <div class="xx-slot-dock">
          <div class="xx-dock-top">
            <div class="xx-dock-ident">
              ${root.SongUiV2?.itemArtHtml ? root.SongUiV2.itemArtHtml(selItem.item_id, selItem.name, { size: 'sm', quality: selItem.quality }) : ''}
              <div class="xx-dock-meta">
                <div class="xx-dock-title">
                  ${selItem.is_tool && selItem.tier_label ? `<span class="xx-tier-badge t${Number(selItem.tier || 1)}">${esc(selItem.tier_label)}</span>` : ''}
                  <span class="xx-q-badge is-q-${esc(selItem.quality)}">${esc(selItem.quality_name || '凡品')}</span>
                  <span>${esc(selItem.name)}</span>
                </div>
                <div class="xx-dock-sub">持有 ×${fmtNum(selItem.qty)} · 单价 ${fmtNum(selItem.sell_price)}金${selItem.locked ? ' · 已锁定' : ''}${selItem.cat === 'pill_cult' && Number(selItem.realm_decay_pct ?? 100) < 100 ? ` · 药效${Number(selItem.realm_decay_pct)}%` : ''}</div>
              </div>
            </div>
            <div class="xx-dock-top-acts">
              <button type="button" class="btn-ink btn-xs" data-inspect-open="1" data-inspect-item="${esc(selItem.item_id)}" data-inspect-qual="${esc(selItem.quality || 'common')}">详情</button>
              <button type="button" class="btn-ink btn-xs" data-xx-slot-clear="${bucket}" aria-label="取消选中">×</button>
            </div>
          </div>
          <div class="xx-dock-btns">
            ${selItem.usable ? (selItem.cat === 'chest'
              ? `<button type="button" class="btn-ink is-primary" data-xx-bag-use="${esc(selItem.item_id)}|${esc(selItem.quality)}" data-xx-use-talisman="1">鉴宝开×${Number(selItem.appraise_need || 2)}</button><button type="button" class="btn-ink" data-xx-bag-use="${esc(selItem.item_id)}|${esc(selItem.quality)}">徒手开</button>`
              : `<button type="button" class="btn-ink is-primary" data-xx-bag-use="${esc(selItem.item_id)}|${esc(selItem.quality)}" data-xx-use-qty="1">${useLbl}</button>${selItem.cat === 'pill_cult' && Number(selItem.qty || 0) >= 5 ? `<button type="button" class="btn-ink" data-xx-bag-use="${esc(selItem.item_id)}|${esc(selItem.quality)}" data-xx-use-qty="5">连服×5</button>` : ''}`) : ''}
            ${selItem.is_tool ? `<button type="button" class="btn-ink is-primary" data-xx-equip-tool="${esc(selItem.tool_slot || '')}|${esc(selItem.item_id)}|${esc(selItem.quality || 'common')}">装备工具</button>` : ''}
            ${bucket === 'warehouse' ? `<button type="button" class="btn-ink" data-xx-bag-withdraw="${esc(selItem.item_id)}|${esc(selItem.quality)}|1">取1</button>${Number(selItem.qty || 0) >= 5 ? `<button type="button" class="btn-ink" data-xx-bag-withdraw="${esc(selItem.item_id)}|${esc(selItem.quality)}|5">取5</button>` : ''}<button type="button" class="btn-ink" data-xx-bag-lock="${esc(selItem.key)}">${selItem.locked ? '解锁' : '锁定'}</button>` : ''}
            <button type="button" class="btn-ink" data-xx-bag-sell="${bucket}|${esc(selItem.item_id)}|${esc(selItem.quality)}|1" ${selItem.locked ? 'disabled' : ''}>售1(${fmtNum(selItem.sell_price)}金)</button>
            ${Number(selItem.qty || 1) > 1 ? `<button type="button" class="btn-ink" data-xx-bag-sell="${bucket}|${esc(selItem.item_id)}|${esc(selItem.quality)}|${Number(selItem.qty)}" ${selItem.locked ? 'disabled' : ''}>全售(${fmtNum(totalGold)}金)</button>` : ''}
          </div>
        </div>
      `;
    };

    // ==================== TAB 2: 28格行囊 ====================
    if (seg === 'inv') {
      const items = Array.isArray(inv.items) ? inv.items : [];
      body.innerHTML = `
        ${segBarHtml}
        <section class="web-core-card xx-card">
          <div class="v-card-head">
            <div class="v-card-title">${uiIcoBox('junk', 'gold')}<span>随身行囊</span></div>
            <div style="display:inline-flex;gap:5px;align-items:center;">
              <span class="v-pill is-jade" data-bag-seg="mall" style="cursor:pointer;" title="前往仙玉阁">仙玉 ${fmtNum(xianyu)}</span>
              <span class="v-pill is-gold">${inv.used || 0} / ${inv.max || 28} 格</span>
            </div>
          </div>
          <div class="xx-storage-bar">
            <button type="button" class="btn-ink is-primary" style="flex:1;" data-xx-deposit-all="1" ${items.length ? '' : 'disabled'}>
              全部存入洞府灵仓 (${items.length}类)
            </button>
          </div>
          ${renderStorageGridAndDockPc(items, 'inventory')}
        </section>

        ${junk.count > 0 ? `
          <div class="web-junk-bar" id="web-junk-bin">
            <div class="web-junk-bar-l">
              ${uiIcoBox('junk', 'gold', 'is-sm')}
              <span>废宝 <b>${fmtNum(junk.count)}</b>件</span>
              <b class="web-num-gold">+${fmtNum(junk.gold_value)}金</b>
            </div>
            <div class="web-junk-bar-r">
              <button type="button" class="btn-ink web-junk-reclaim-btn" data-bag-act="bag_reclaim_junk">熔炼</button>
            </div>
          </div>
        ` : ''}

        ${renderGearBagSection()}
      `;
      state.artifactTooltipMap = tipMap;
      return;
    }

    // ==================== TAB 3: 100格洞府灵仓 ====================
    const wf = ['all', 'pill', 'mat', 'tool'].includes(state.whFilter) ? state.whFilter : 'all';
    state.whFilter = wf;
    const allWh = Array.isArray(wh.items) ? wh.items : [];
    const filteredWh = allWh.filter((it) => {
      if (wf === 'all') return true;
      if (wf === 'pill') return String(it.cat || '').startsWith('pill_') || it.cat === 'food';
      if (wf === 'tool') return it.cat === 'tool' || it.cat === 'talisman';
      return !String(it.cat || '').startsWith('pill_') && it.cat !== 'food' && it.cat !== 'tool' && it.cat !== 'talisman';
    });
    const invCount = Array.isArray(inv.items) ? inv.items.length : 0;
    const whMaxCap = Number(wh.max || 100);

    body.innerHTML = `
      ${segBarHtml}
      <section class="web-core-card xx-card">
        <div class="v-card-head">
          <div class="v-card-title">${uiIcoBox('array_juling', 'jade')}<span>洞府灵仓 (加工自动取料)</span></div>
          <span class="v-pill is-jade">${wh.used || 0} / ${whMaxCap} 格${whMaxCap > 100 ? ` (+${whMaxCap - 100})` : ''}</span>
        </div>

        <div class="xx-storage-bar">
          ${invCount > 0 ? `<button type="button" class="btn-ink is-primary btn-xs" data-xx-deposit-all="1">一键存入行囊(${invCount}类)</button>` : ''}
          <button type="button" class="btn-ink btn-xs" data-xx-sell-batch-low="1">批量售劣丹</button>
        </div>

        <div class="xx-filter-chips" role="tablist" aria-label="灵仓筛选">
          ${[
            { id: 'all', label: '全部' },
            { id: 'pill', label: '丹药灵膳' },
            { id: 'mat', label: '矿草材' },
            { id: 'tool', label: '工具符' },
          ].map((t) => `<button type="button" class="xx-filter-chip ${wf === t.id ? 'is-active' : ''}" data-xx-wh-filter="${t.id}">${t.label}</button>`).join('')}
        </div>

        ${renderStorageGridAndDockPc(filteredWh, 'warehouse')}
      </section>
    `;
    if (seg === 'market') {
      const mGoods = Array.isArray(xx.market_goods) ? xx.market_goods : [];
      const mCat = ['all', 'mat', 'talisman', 'upgrade'].includes(state.marketCatFilter) ? state.marketCatFilter : 'all';
      state.marketCatFilter = mCat;
      const filteredGoods = mCat === 'all' ? mGoods : mGoods.filter((g) => (g.group || 'mat') === mCat);
      const sellableInv = (inv.items || []).filter((it) => !it.locked && Number(it.qty || 0) > 0);
      body.innerHTML = `
        ${segBarHtml}
        <section class="web-core-card xx-card">
          <div class="v-card-head">
            <div class="v-card-title">青云交易行 · 灵金坊市</div>
            <div style="display:inline-flex;gap:6px;align-items:center;">
              <span class="v-pill is-gold">灵金 ${fmtNum(curGold)}</span>
              <span class="v-pill is-jade" data-bag-seg="mall" style="cursor:pointer;" title="前往仙玉阁">仙玉 ${fmtNum(xianyu)}</span>
              <button type="button" class="btn-ink btn-xs" data-open-town-tour="1">城坊导览</button>
            </div>
          </div>
          <div class="xx-filter-row" role="tablist" aria-label="交易行分类" style="margin-bottom:4px;">
            <button type="button" class="xx-filter-chip ${mCat === 'all' ? 'is-active' : ''}" data-xx-market-cat="all">全部 (${mGoods.length})</button>
            <button type="button" class="xx-filter-chip ${mCat === 'mat' ? 'is-active' : ''}" data-xx-market-cat="mat">灵材矿石</button>
            <button type="button" class="xx-filter-chip ${mCat === 'talisman' ? 'is-active' : ''}" data-xx-market-cat="talisman">丹符灵膳</button>
            <button type="button" class="xx-filter-chip ${mCat === 'upgrade' ? 'is-active' : ''}" data-xx-market-cat="upgrade">强化扩容</button>
          </div>
          <div class="xx-market-grid">
            ${filteredGoods.length ? filteredGoods.map((g) => {
              const p1 = Number(g.price || 0);
              const p5 = p1 * 5;
              const grp = g.group || 'mat';
              const isExpand = Boolean(g.wh_expand);
              const isSingle = Boolean(g.single_buy || isExpand);
              const maxEx = Number(g.max_extra || 100);
              const curEx = Number(g.owned || 0);
              const maxed = isExpand && curEx >= maxEx;
              const dispName = g.display_name || g.name;
              const ownLabel = isExpand ? `+${curEx}/${maxEx}格` : `有 ${fmtNum(curEx)}`;
              const glyph = g.glyph || (dispName || '物').slice(0, 1);
              return `
                <div class="xx-shop-cell ${grp === 'upgrade' ? 'is-upgrade' : ''}" title="${esc(g.desc || dispName)}">
                  <div class="xx-shop-cell-top">
                    <span class="xx-shop-cell-cat">${esc(g.cat || '灵材')}</span>
                    <span class="xx-shop-cell-own">${ownLabel}</span>
                  </div>
                  <div class="xx-shop-cell-mid">
                    ${root.SongUiV2?.itemArtHtml ? root.SongUiV2.itemArtHtml(g.item_id || g.id, dispName, { size: 'md' }) : `<span class="xx-shop-glyph is-${esc(grp)}" aria-hidden="true">${esc(glyph)}</span>`}
                    <div class="xx-shop-cell-meta">
                      <span class="xx-shop-cell-name">${esc(dispName)}</span>
                      <span class="xx-shop-cell-desc">${esc(g.desc || '')}</span>
                    </div>
                  </div>
                  <div class="xx-shop-cell-foot">
                    <span class="xx-shop-price">${fmtNum(p1)} 金</span>
                    <div class="xx-shop-acts">
                      ${isSingle ? `
                        <button type="button" class="btn-ink ${(!maxed && curGold >= p1) ? 'is-primary' : ''} btn-xs" data-xx-market-buy="${esc(g.id)}" data-xx-qty="1" ${(!maxed && curGold >= p1) ? '' : 'disabled'}>${maxed ? '已满' : '购入'}</button>
                      ` : `
                        <button type="button" class="btn-ink ${curGold >= p1 ? 'is-primary' : ''} btn-xs" data-xx-market-buy="${esc(g.id)}" data-xx-qty="1" ${curGold >= p1 ? '' : 'disabled'}>买1</button>
                        <button type="button" class="btn-ink btn-xs" data-xx-market-buy="${esc(g.id)}" data-xx-qty="5" ${curGold >= p5 ? '' : 'disabled'}>×5</button>
                      `}
                    </div>
                  </div>
                </div>
              `;
            }).join('') : '<div class="bag-empty-hint" style="grid-column:1/-1;">该分类暂无货品</div>'}
          </div>
        </section>
        <section class="web-core-card xx-card">
          <div class="v-card-head">
            <div class="v-card-title">行囊寄售 · 变现灵金</div>
            <span class="v-pill">${sellableInv.length} 类可售</span>
          </div>
          <div class="xx-sell-grid">
            ${sellableInv.length ? sellableInv.slice(0, 12).map((it) => `
              <div class="xx-sell-cell is-q-${esc(it.quality)}">
                <div class="xx-sell-cell-top">
                  <span class="xx-q-badge is-q-${esc(it.quality)}">${esc(it.quality_name || '凡品')}</span>
                  <strong>${esc(it.name)}</strong>
                  <span class="xx-qty">×${fmtNum(it.qty)}</span>
                </div>
                <div class="xx-sell-cell-foot">
                  <span class="xx-shop-price">${fmtNum(it.sell_price)}金/件</span>
                  <div class="xx-shop-acts">
                    <button type="button" class="btn-ink btn-xs" data-xx-bag-sell="inventory|${esc(it.item_id)}|${esc(it.quality)}|1">售1</button>
                    <button type="button" class="btn-ink is-primary btn-xs" data-xx-bag-sell="inventory|${esc(it.item_id)}|${esc(it.quality)}|${it.qty}">全售</button>
                  </div>
                </div>
              </div>
            `).join('') : '<div class="bag-empty-hint" style="grid-column:1/-1;">随身行囊暂无未锁定可售物品</div>'}
          </div>
        </section>
      `;
    }
    if (seg === 'mall') {
      const mc = xx.monthly_card || { active: false, days_left: 0, daily_claimed: false };
      const mall = xx.mall || { items: [], recharge_packs: [] };
      const mallItems = Array.isArray(mall.items) ? mall.items : [];
      const packs = Array.isArray(mall.recharge_packs) ? mall.recharge_packs : [];
      const monthlyItem = mallItems.find((it) => String(it.id || '').includes('monthly'));
      const monthlyBuyId = monthlyItem ? monthlyItem.id : 'monthly_card';
      const limitTypeLabel = (lt) => {
        if (lt === 'daily') return '日限';
        if (lt === 'weekly') return '周限';
        if (lt === 'once' || lt === 'permanent') return '限购';
        return '';
      };

      body.innerHTML = `
        ${segBarHtml}
        <section class="web-core-card xx-card v2-mall-hero-card">
          <div class="v-card-head">
            <div class="v-card-title">${uiIcoBox('array_juling', 'gold')}<span>青云仙玉阁</span></div>
            <div style="display:inline-flex;gap:6px;align-items:center;">
              <span class="v-pill is-jade">仙玉 ${fmtNum(xianyu)}</span>
              <span class="v-pill is-gold">灵金 ${fmtNum(curGold)}</span>
            </div>
          </div>
          <div class="v2-mall-mc-bar ${mc.active ? 'is-active' : ''}">
            <div class="v2-mall-mc-info">
              <strong>青云仙籍月卡</strong>
              <span>${mc.active ? `已开通 · 剩余 <b>${Number(mc.days_left || 0)}</b> 天` : '开通即享每日领 30 仙玉与多项仙途礼遇'}</span>
            </div>
            <div class="v2-mall-mc-act">
              ${mc.active
                ? (mc.daily_claimed
                  ? '<span class="v-pill is-jade">今日已领</span>'
                  : '<button type="button" class="btn-ink is-primary btn-xs" data-xx-monthly-claim="1">每日领30仙玉</button>')
                : `<button type="button" class="btn-ink is-primary btn-xs" data-xx-mall-buy="${esc(monthlyBuyId)}">开通青云仙籍月卡</button>`}
            </div>
          </div>
        </section>

        <section class="web-core-card xx-card">
          <div class="v-card-head">
            <div class="v-card-title">${uiIcoBox('junk', 'gold')}<span>仙玉充值</span></div>
            <span class="v-pill">首充双倍</span>
          </div>
          <div class="v2-recharge-grid">
            ${packs.length ? packs.map((p) => `
              <button type="button" class="v2-recharge-card ${p.first_double ? 'is-first-double' : ''}" data-xx-recharge-sim="${esc(p.id)}">
                ${p.first_double ? '<span class="v2-seal v2-recharge-badge">首充×2</span>' : ''}
                <div class="v2-recharge-xy">${fmtNum(p.xianyu)} <small>仙玉</small></div>
                <div class="v2-recharge-price">¥${esc(p.rmb)}</div>
              </button>
            `).join('') : '<div class="bag-empty-hint" style="grid-column:1/-1;">仙玉匣暂未开放</div>'}
          </div>
          <div class="v2-mall-redeem-row">
            <input type="text" id="web-mall-redeem-input" class="v2-mall-redeem-input" placeholder="输入仙玉兑换码…" maxlength="32" autocomplete="off" />
            <button type="button" class="btn-ink is-primary btn-xs" data-xx-redeem-code="1">兑换</button>
          </div>
        </section>

        <section class="web-core-card xx-card">
          <div class="v-card-head">
            <div class="v-card-title">${uiIcoBox('forge', 'ink')}<span>稀缺珍宝阁</span></div>
            <span class="v-pill is-jade">${mallItems.length} 件珍宝</span>
          </div>
          <div class="v2-mall-grid">
            ${mallItems.length ? mallItems.map((item) => {
              const cost = Number(item.cost_xianyu || 0);
              const lim = Number(item.limit || 0);
              const bought = Number(item.bought || 0);
              const canBuy = item.can_buy !== undefined
                ? Boolean(item.can_buy)
                : (xianyu >= cost && (lim <= 0 || bought < lim));
              const ltPrefix = limitTypeLabel(item.limit_type);
              const limTxt = lim > 0 ? `${ltPrefix ? `${ltPrefix} ` : ''}已购 ${bought}/${lim}` : '不限购';
              return `
                <div class="v2-mall-card ${canBuy ? '' : 'is-soldout'}">
                  <div class="v2-mall-card-top">
                    <span class="v2-mall-head-ico">${root.SongUiV2?.itemArtHtml ? root.SongUiV2.itemArtHtml(item.id, item.name, { size: 'sm' }) : ''}<strong class="v2-mall-name">${esc(item.name || '珍宝')}</strong></span>
                    ${item.tag ? `<span class="v2-mall-tag">${esc(item.tag)}</span>` : ''}
                  </div>
                  <div class="v2-mall-desc">${esc(item.desc || '')}</div>
                  <div class="v2-mall-card-foot">
                    <span class="v2-mall-limit">${esc(limTxt)}</span>
                    <button type="button" class="btn-ink ${canBuy ? 'is-primary' : ''} btn-xs" data-xx-mall-buy="${esc(item.id)}" ${canBuy ? '' : 'disabled'}>${fmtNum(cost)} 仙玉</button>
                  </div>
                </div>
              `;
            }).join('') : '<div class="bag-empty-hint" style="grid-column:1/-1;">珍宝阁暂无上架商品</div>'}
          </div>
        </section>
      `;
    }
    state.artifactTooltipMap = tipMap;
  }

  function getCoopRaidRoleList() {
    return [
      { id: 'tank', short: '坦', label: '坦·护盾', mateName: '玄岳镇山卫' },
      { id: 'healer', short: '奶', label: '奶·治疗', mateName: '素心回春医' },
      { id: 'buffer', short: '拐', label: '拐·增益', mateName: '太虚衍阵师' },
      { id: 'aoe', short: '群', label: '群·清杂', mateName: '沧溟群剑客' },
      { id: 'burst', short: '爆', label: '爆·斩杀', mateName: '赤霄破罡剑' },
    ];
  }

  function formatCoopMetrics(metrics) {
    if (!metrics || typeof metrics !== 'object') return [];
    const out = [];
    const pushPct = (val, label) => {
      const n = Number(val || 0);
      if (n > 0) out.push(`${label}+${Math.round(n * 10) / 10}%`);
    };
    const pushVal = (val, label) => {
      const n = Number(val || 0);
      if (n > 0) out.push(`${label}+${Math.round(n * 10) / 10}`);
    };
    pushPct(metrics.break_armor_pct, '破罡');
    pushPct(metrics.execute_pct, '斩杀');
    pushVal(metrics.aoe_cleave, '群斩');
    pushPct(metrics.team_atk_pct, '增益');
    pushPct(metrics.team_haste_pct, '提速');
    pushPct(metrics.team_heal_pct, '群疗');
    pushPct(metrics.team_shield_pct, '护盾');
    pushVal(metrics.taunt_power, '嘲讽');
    return out;
  }

  function renderBaguaCoopStripHtml(coopProfile) {
    const cp = (coopProfile && typeof coopProfile === 'object') ? coopProfile : null;
    if (!cp) return '';
    const roleId = String(cp.primary_role || 'burst');
    const roleName = String(cp.role_name || '未定职能');
    const metricsList = formatCoopMetrics(cp.metrics);
    const metricsHtml = metricsList.length
      ? metricsList.map((m) => `<b>${esc(m)}</b>`).join(' · ')
      : esc(cp.role_desc || '点亮八卦节点激活团队协作加成');
    return `
      <div class="v2-coop-role-strip" aria-label="当前组队定位">
        <span class="v2-coop-role-lbl">当前组队定位</span>
        <span class="v2-coop-role-badge is-role-${esc(roleId)}">${esc(roleName)}</span>
        <span class="v2-coop-role-metrics">${metricsHtml}</span>
      </div>
    `;
  }

  function renderBaguaNodeCoopHtml(node) {
    if (!node) return '';
    const roleTag = String(node.role_tag || '').trim();
    const coopDesc = String(node.coop_desc || '').trim();
    if (!roleTag && !coopDesc) return '';
    const tagClsMap = {
      '爆发': 'is-tag-burst',
      '群攻': 'is-tag-aoe',
      '增益': 'is-tag-buffer',
      '治疗': 'is-tag-healer',
      '护盾': 'is-tag-tank',
      '合璧': 'is-tag-synergy',
    };
    const tagCls = tagClsMap[roleTag] || '';
    return `
      <div class="v2-node-coop-row">
        ${roleTag ? `<span class="v2-node-role-badge ${tagCls}">[团队职能 · ${esc(roleTag)}]</span>` : ''}
        ${coopDesc ? `<span class="v2-node-coop-desc">${esc(coopDesc)}</span>` : ''}
      </div>
    `;
  }

  function renderCoopRaidCardHtml(w) {
    const rolesDef = getCoopRaidRoleList();
    const roleById = Object.create(null);
    for (const r of rolesDef) roleById[r.id] = r;

    const coopProfile = w?.xx?.bagua?.coop_profile || {};
    const playerRole = roleById[coopProfile.primary_role] ? String(coopProfile.primary_role) : 'burst';
    const playerRoleLabel = String(coopProfile.role_name || roleById[playerRole]?.label || '爆·斩杀');
    const selfShortName = String(w?.self?.name || '本尊').slice(0, 6);

    const cr = w?.xx?.coop_raids || {};
    const dailyLeft = Number(cr.daily_left ?? 3);
    const dailyMax = Math.max(1, Number(cr.daily_max ?? 3));
    const rawSquad = Array.isArray(cr.squad_roles) && cr.squad_roles.length === 4
      ? cr.squad_roles
      : ['tank', 'healer', 'buffer', 'aoe'];
    const squadRoles = rawSquad.map((r, i) => (roleById[r] ? String(r) : ['tank', 'healer', 'buffer', 'aoe'][i]));

    const coveredSet = new Set([playerRole, ...squadRoles]);
    const missingList = rolesDef.filter((r) => !coveredSet.has(r.id)).map((r) => r.short);

    const fallbackRaids = [
      {
        id: 'bamboo_king', name: '青竹妖王阵', req_realm: '炼气期', unlocked: true,
        boss_name: '青竹妖王', boss_hp: 12000,
        mechanics: ['点名重击·需坦嘲讽', '竹海群妖·需群攻清杂', '妖气反噬·需奶群疗'],
        reward_desc: '灵金 · 阵图残卷 · 八卦灵石',
      },
      {
        id: 'blood_abyss', name: '血煞幽渊阵', req_realm: '筑基期', unlocked: false,
        boss_name: '血煞魔君', boss_hp: 48000,
        mechanics: ['血煞狂暴·需拐增益破防', '全屏血浪·需护盾群疗', '残血噬魂·需爆发斩杀'],
        reward_desc: '高阶灵金 · 稀有法宝胚 · 聚灵丹材',
      },
      {
        id: 'taixu_shadow', name: '太虚剑尊残影', req_realm: '金丹期', unlocked: false,
        boss_name: '太虚剑尊残影', boss_hp: 160000,
        mechanics: ['太虚剑雨·五职缺一不可', '破罡护体·需爆发破盾', '剑阵合击·全队协同'],
        reward_desc: '仙品剑材 · 珍稀阵图 · 太虚灵液',
      },
    ];
    const raids = (Array.isArray(cr.raids) && cr.raids.length) ? cr.raids : fallbackRaids;
    const report = (cr.last_report && typeof cr.last_report === 'object') ? cr.last_report : null;
    const reportOpen = state.coopRaidReportOpen !== false;

    let reportHtml = '';
    if (report) {
      const isWin = Boolean(report.victory);
      const members = Array.isArray(report.members) ? report.members : [];
      const highlights = Array.isArray(report.highlights) ? report.highlights : [];
      const maxTotal = Math.max(1, ...members.map((m) => (
        Number(m.dmg || 0) + Number(m.heal || 0) + Number(m.shield || 0) + Number(m.buff_contrib || 0)
      )));
      const rw = report.rewards || {};
      const rwParts = [];
      if (Number(rw.gold || 0) > 0) rwParts.push(`灵金 +${fmtNum(rw.gold)}`);
      if (Array.isArray(rw.items) && rw.items.length) {
        rwParts.push(...rw.items.map((it) => (it && typeof it === 'object') ? `${it.name || it.item_id || '奇珍'}×${it.qty || 1}` : String(it)));
      }
      const ROLE_CN_FALLBACK = { burst: '爆发', aoe: '群攻', buff: '增益', heal: '治疗', tank: '护盾', balanced: '均衡' };
      const missingRep = (Array.isArray(report.missing_roles) ? report.missing_roles.filter(Boolean) : [])
        .map((r) => roleById[r]?.label || ROLE_CN_FALLBACK[r] || r);
      reportHtml = `
        <div class="v2-raid-report">
          <button type="button" class="v2-raid-report-head" data-raid-report-toggle="1" aria-expanded="${reportOpen ? 'true' : 'false'}">
            <span class="v2-raid-report-head-l">
              <span class="v2-raid-seal ${isWin ? 'is-win' : 'is-lose'}">${isWin ? '破阵告捷' : '阵溃退守'}</span>
              <strong>最新五人协作战报 · ${esc(report.raid_name || '山海协作秘境')}</strong>
              <span class="v2-raid-boss-meta">共 ${Number(report.rounds || 0)} 回合</span>
            </span>
            <span class="v2-raid-report-chev">${reportOpen ? '收起 ▴' : '展开 ▾'}</span>
          </button>
          ${reportOpen ? `
            <div class="v2-raid-report-body">
              <div class="v2-raid-report-summary">
                <span>首领：<b>${esc(report.boss_name || '')}</b>${!isWin && Number(report.boss_hp_max || 0) > 0 ? `（余血 ${fmtNum(report.boss_hp_left || 0)}/${fmtNum(report.boss_hp_max)}）` : ''}</span>
                ${missingRep.length ? `<span class="v2-raid-cov-status is-warn">缺职：${esc(missingRep.join('、'))}</span>` : '<span class="v2-raid-cov-status is-ok">五职齐备</span>'}
              </div>
              ${rwParts.length ? `<div class="v2-raid-rewards">战利：${esc(rwParts.join(' · '))}</div>` : ''}
              ${members.length ? `
                <div class="v2-raid-members">
                  ${members.map((m) => {
                    const dmg = Math.max(0, Number(m.dmg || 0));
                    const heal = Math.max(0, Number(m.heal || 0));
                    const shield = Math.max(0, Number(m.shield || 0));
                    const buff = Math.max(0, Number(m.buff_contrib || 0));
                    const dmgPct = Math.round((dmg / maxTotal) * 100);
                    const healPct = Math.round((heal / maxTotal) * 100);
                    const shieldPct = Math.round((shield / maxTotal) * 100);
                    const buffPct = Math.round((buff / maxTotal) * 100);
                    const rLabel = String(m.role_name || roleById[m.role]?.label || m.role || '');
                    return `
                      <div class="v2-raid-member-row ${m.alive === false ? 'is-fallen' : ''}">
                        <div class="v2-raid-member-top">
                          <span class="v2-raid-member-name">
                            <span>${esc(m.name || '道友')}</span>
                            ${rLabel ? `<span class="v2-raid-member-role">${esc(rLabel)}</span>` : ''}
                            ${m.alive === false ? '<span class="v2-raid-member-fallen">重伤</span>' : ''}
                          </span>
                          <span class="v2-raid-member-nums">
                            ${dmg > 0 ? `<span>输出<b>${fmtNum(dmg)}</b></span>` : ''}
                            ${heal > 0 ? `<span>治疗<b>${fmtNum(heal)}</b></span>` : ''}
                            ${shield > 0 ? `<span>护盾<b>${fmtNum(shield)}</b></span>` : ''}
                            ${buff > 0 ? `<span>增益<b>${fmtNum(buff)}</b></span>` : ''}
                          </span>
                        </div>
                        <div class="v2-raid-contrib-bars" aria-hidden="true">
                          ${dmgPct > 0 ? `<span class="v2-raid-bar-seg is-dmg" style="width:${dmgPct}%"></span>` : ''}
                          ${healPct > 0 ? `<span class="v2-raid-bar-seg is-heal" style="width:${healPct}%"></span>` : ''}
                          ${shieldPct > 0 ? `<span class="v2-raid-bar-seg is-shield" style="width:${shieldPct}%"></span>` : ''}
                          ${buffPct > 0 ? `<span class="v2-raid-bar-seg is-buff" style="width:${buffPct}%"></span>` : ''}
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              ` : ''}
              ${highlights.length ? `
                <ul class="v2-raid-highlights">
                  ${highlights.map((h) => `<li>${esc(h)}</li>`).join('')}
                </ul>
              ` : ''}
            </div>
          ` : ''}
        </div>
      `;
    }

    return `
      <section class="web-core-card v2-raid-card" id="coop-raid-card">
        <div class="v-card-head">
          <div class="v-card-title">${uiIcoBox('soul', 'gold')}<span>山海协作秘境 · 五职配合本</span></div>
          <span class="v-pill ${dailyLeft > 0 ? 'is-jade' : 'is-red'}">今日余 ${dailyLeft}/${dailyMax}</span>
        </div>
        <div style="font-size:11px;color:#23574a;background:rgba(38,100,86,0.08);border:1px solid rgba(38,100,86,0.22);border-radius:5px;padding:5px 8px;margin-bottom:7px;">
          协作秘境专属：可自由搭配<b>系统同道助战</b>补齐五职（野外猎妖需玩家自行组队）
        </div>

        <div class="v2-raid-coverage" aria-label="五职覆盖灯条">
          ${rolesDef.map((r) => {
            const ok = coveredSet.has(r.id);
            return `<span class="v2-raid-cov-pill ${ok ? 'is-covered' : 'is-missing'}">${ok ? '✓' : '✗'}${esc(r.short)}</span>`;
          }).join('')}
          <span class="v2-raid-cov-status ${missingList.length ? 'is-warn' : 'is-ok'}">
            ${missingList.length ? `缺：${esc(missingList.join('·'))}` : '五职齐备 · 阵势圆满'}
          </span>
          ${missingList.length ? `<button type="button" class="btn-ink btn-xs" data-raid-autofill="1">一键补齐</button>` : ''}
        </div>

        <div class="v2-raid-squad-grid" aria-label="五人协作编队">
          <div class="v2-raid-slot is-self">
            <div class="v2-raid-slot-top">
              <span class="v2-raid-slot-name">${esc(selfShortName)}</span>
              <span class="v2-raid-slot-tag">本尊</span>
            </div>
            <span class="v2-raid-self-role" title="由八卦剑盘自动判定">${esc(playerRoleLabel)}</span>
          </div>
          ${squadRoles.map((roleId, idx) => {
            const def = roleById[roleId] || rolesDef[idx] || rolesDef[0];
            return `
              <div class="v2-raid-slot">
                <div class="v2-raid-slot-top">
                  <span class="v2-raid-slot-name">队友${idx + 1}</span>
                </div>
                <select class="v2-raid-mate-sel" data-raid-mate-idx="${idx}" aria-label="队友${idx + 1}职能">
                  ${rolesDef.map((opt) => `<option value="${esc(opt.id)}" ${opt.id === def.id ? 'selected' : ''}>${esc(opt.label)}</option>`).join('')}
                </select>
              </div>
            `;
          }).join('')}
        </div>

        <div class="v2-raid-list">
          ${raids.map((r) => {
            const unlocked = r.unlocked !== false;
            const canGo = unlocked && dailyLeft > 0;
            const mechs = Array.isArray(r.mechanics) ? r.mechanics : [];
            return `
              <div class="v2-raid-item ${unlocked ? '' : 'is-locked'}">
                <div class="v2-raid-item-head">
                  <div class="v2-raid-item-title">
                    <strong>${esc(r.name || r.id)}</strong>
                    <span class="v2-raid-boss-meta">${esc(r.boss_name || '')}${Number(r.boss_hp || 0) > 0 ? ` · 血${fmtNum(r.boss_hp)}` : ''}</span>
                  </div>
                  ${r.req_realm ? `<span class="v-pill ${unlocked ? 'is-jade' : ''}">${esc(r.req_realm)}</span>` : ''}
                </div>
                ${mechs.length ? `
                  <div class="v2-raid-mech-pills">
                    ${mechs.map((m) => `<span class="v2-raid-mech-pill">${esc(m)}</span>`).join('')}
                  </div>
                ` : ''}
                <div class="v2-raid-item-foot">
                  <span class="v2-raid-reward">赏：${esc(r.reward_desc || '灵金 · 稀世秘宝')}</span>
                  <button type="button" class="btn-ink btn-xs ${canGo ? 'is-primary' : ''} v2-raid-go-btn" data-xx-raid-go="${esc(r.id)}" ${canGo ? '' : 'disabled'}>
                    ${!unlocked ? `需${esc(r.req_realm || '破境')}` : dailyLeft <= 0 ? '今日已尽' : '五人启阵挑战'}
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        ${reportHtml}
      </section>
    `;
  }

  function renderCombatAiCardHtml(w) {
    const cai = w?.xx?.combat_ai || {};
    const preset = String(cai.preset || 'balanced');
    const hpPct = Number(cai.hp_pct ?? 65);
    const mpPct = Number(cai.mp_pct ?? 30);
    const danGuard = cai.dan_poison_guard !== false;
    const spellMode = String(cai.spell_mode || 'auto');
    const autoUlt = cai.auto_ult !== false;
    const presetLabels = { balanced: '稳健续航', aggressive: '极速输出', frugal: '省药挂机' };
    return `
      <section class="web-core-card xx-card v2-cai-card" id="combat-ai-card">
        <div class="v-card-head">
          <div class="v-card-title">
            ${uiIcoBox('bolt', 'jade', 'is-sm')}
            <span>挂机策略 · 吃药与施法</span>
          </div>
          <span class="v-pill is-jade">${esc(presetLabels[preset] || '自定义')}</span>
        </div>
        <div class="v2-cai-presets" role="group" aria-label="挂机策略预设">
          ${[
            { id: 'balanced', label: '稳健续航' },
            { id: 'aggressive', label: '极速输出' },
            { id: 'frugal', label: '省药挂机' },
          ].map((p) => `
            <button type="button" class="v2-cai-preset-btn ${preset === p.id ? 'is-active' : ''}" data-cai-preset="${p.id}">${p.label}</button>
          `).join('')}
        </div>
        <div class="v2-cai-row">
          <span class="v2-cai-lbl">自动回血阈值</span>
          <div class="v2-cai-chips">
            ${[0, 50, 65, 80].map((v) => `
              <button type="button" class="v2-cai-chip ${hpPct === v ? 'is-active' : ''}" data-cai-field="hp_pct" data-cai-val="${v}">${v === 0 ? '关(0)' : `${v}%`}</button>
            `).join('')}
          </div>
        </div>
        <div class="v2-cai-row">
          <span class="v2-cai-lbl">自动回灵阈值</span>
          <div class="v2-cai-chips">
            ${[0, 30, 50].map((v) => `
              <button type="button" class="v2-cai-chip ${mpPct === v ? 'is-active' : ''}" data-cai-field="mp_pct" data-cai-val="${v}">${v === 0 ? '关(0)' : `${v}%`}</button>
            `).join('')}
          </div>
        </div>
        <div class="v2-cai-row">
          <span class="v2-cai-lbl">施法策略</span>
          <div class="v2-cai-chips">
            ${[
              { id: 'auto', label: '全自动' },
              { id: 'elite_only', label: '仅精英首领' },
              { id: 'manual', label: '手动' },
            ].map((m) => `
              <button type="button" class="v2-cai-chip ${spellMode === m.id ? 'is-active' : ''}" data-cai-field="spell_mode" data-cai-val="${m.id}">${m.label}</button>
            `).join('')}
          </div>
        </div>
        <div class="v2-cai-toggles">
          <button type="button" class="v2-cai-toggle ${autoUlt ? 'is-on' : ''}" data-cai-toggle="auto_ult" aria-pressed="${autoUlt ? 'true' : 'false'}">
            <span class="v2-cai-dot" aria-hidden="true"></span>
            <span>自动绝技/万剑</span>
          </button>
        </div>
      </section>
    `;
  }

  function renderMaidenEventCardHtml(w) {
    const ev = w?.xx?.maiden_event || {};
    const active = Boolean(ev.active);
    const phase = String(ev.phase || 'idle');
    const remSec = Math.max(0, Math.floor(Number(ev.remaining_sec || 0)));
    const remMm = String(Math.floor(remSec / 60)).padStart(2, '0');
    const remSs = String(remSec % 60).padStart(2, '0');
    const scheduleLabel = ev.next_window_label || '每日 12:00 / 20:00 · 10分钟双倍修为';
    const defaultGates = [
      { id: 'east', name: '东·青龙门', defenders: 0, is_boss_gate: false, is_player_gate: false },
      { id: 'south', name: '南·朱雀门', defenders: 0, is_boss_gate: false, is_player_gate: false },
      { id: 'west', name: '西·白虎门', defenders: 0, is_boss_gate: false, is_player_gate: false },
      { id: 'north', name: '北·玄武门', defenders: 0, is_boss_gate: false, is_player_gate: false },
    ];
    const gates = (Array.isArray(ev.gates) && ev.gates.length) ? ev.gates : defaultGates;
    const playerGate = String(ev.player_gate || '');
    const doubleExp = Boolean(ev.double_exp_active);
    const boss = ev.boss && ev.boss.name ? ev.boss : null;
    const bossHp = Math.max(0, Number(boss?.hp || 0));
    const bossMax = Math.max(1, Number(boss?.max_hp || 1));
    const bossPct = Math.min(100, Math.round((bossHp / bossMax) * 100));
    const lb = Array.isArray(ev.leaderboard) ? ev.leaderboard.slice(0, 10) : [];
    const rollWinners = Array.isArray(ev.roll_winners) ? ev.roll_winners : [];
    const baseClaimed = Boolean(ev.base_claimed);
    const chestsAvail = Number(ev.chests_available || 0);
    const chestsPicked = Number(ev.chests_picked || 0);
    const chestsMax = Math.max(1, Number(ev.chests_max || 3));
    const lastDrops = Array.isArray(ev.last_drops) ? ev.last_drops : [];
    const phaseLabel = phase === 'boss' ? '首领降临' : phase === 'wave' ? '兽潮激战' : phase === 'reward' ? '战后领赏' : '休整待启';

    return `
      <section class="web-core-card xx-card v2-maiden-card" id="maiden-event-card">
        <div class="v-card-head">
          <div class="v-card-title">
            ${uiIcoBox('tomb', 'red', 'is-sm')}
            <span>护城天女 · 兽潮</span>
          </div>
          <span class="v-pill ${active ? 'is-red' : 'is-gold'}">${esc(phaseLabel)}${active ? ` · ${remMm}:${remSs}` : ''}</span>
        </div>

        <div class="v2-maiden-banner">
          <span>${esc(scheduleLabel)}</span>
          ${doubleExp ? '<span class="v2-maiden-double">双倍修为生效中 ×2</span>' : (active ? `<span class="v2-maiden-timer">余 ${remMm}:${remSs}</span>` : '')}
        </div>

        ${!active && phase === 'idle' ? `
          <button type="button" class="btn-ink is-primary" style="width:100%;" data-maiden-drill="1">开启10分钟演武兽潮</button>
        ` : ''}

        <div class="v2-maiden-gates" role="group" aria-label="四座主城门驻守">
          ${gates.map((g) => {
            const isMine = Boolean(g.is_player_gate || (playerGate && g.id === playerGate));
            const isBoss = Boolean(g.is_boss_gate);
            return `
              <button type="button" class="v2-maiden-gate ${isMine ? 'is-mine' : ''} ${isBoss ? 'is-boss' : ''}" data-maiden-gate="${esc(g.id)}">
                <div class="v2-maiden-gate-top">
                  <span class="v2-maiden-gate-name">${esc(g.name)}</span>
                  ${isBoss ? '<span class="v2-maiden-boss-tag">Boss降临</span>' : (isMine ? '<span class="v2-maiden-mine-tag">驻守中</span>' : '')}
                </div>
                <span class="v2-maiden-gate-meta">守军 ${fmtNum(g.defenders || 0)} 人</span>
              </button>
            `;
          }).join('')}
        </div>

        ${(active || phase !== 'idle') ? `
          ${boss ? `
            <div class="v2-maiden-boss-box">
              <div class="v2-maiden-boss-head">
                <span>${esc(boss.name)} · ${esc(boss.gate_name || '主城门')}</span>
                <span>${boss.defeated ? '已击退' : `${fmtNum(bossHp)}/${fmtNum(bossMax)}`}</span>
              </div>
              <div class="v-prog-bar"><div class="v-prog-fill is-red" style="width:${boss.defeated ? 0 : bossPct}%"></div></div>
            </div>
          ` : ''}

          <div class="v2-maiden-acts">
            <button type="button" class="btn-ink is-primary" data-maiden-strike="1" ${active ? '' : 'disabled'}>御剑击退兽潮</button>
            ${(!boss || (!boss.defeated && phase === 'wave')) ? `
              <button type="button" class="btn-ink" data-maiden-summon-boss="1" ${active ? '' : 'disabled'}>提前引出世界Boss</button>
            ` : `
              <button type="button" class="btn-ink ${baseClaimed ? '' : 'is-primary'}" data-maiden-claim-base="1" ${baseClaimed ? 'disabled' : ''}>${baseClaimed ? '已领基础守城赏' : '领取基础守城赏'}</button>
            `}
            ${(!boss || (!boss.defeated && phase === 'wave')) ? `
              <button type="button" class="btn-ink ${baseClaimed ? '' : 'is-primary'}" data-maiden-claim-base="1" ${baseClaimed ? 'disabled' : ''}>${baseClaimed ? '已领基础守城赏' : '领取基础守城赏'}</button>
            ` : ''}
            <button type="button" class="btn-ink ${(chestsAvail > 0 && chestsPicked < chestsMax) ? 'is-primary' : ''}" data-maiden-chest="1" ${(chestsAvail > 0 && chestsPicked < chestsMax) ? '' : 'disabled'}>
              地面宝箱拾取 (已拾 ${chestsPicked}/${chestsMax})
            </button>
          </div>

          ${lb.length ? `
            <div class="v2-maiden-lb">
              <div class="v2-maiden-lb-title">守城输出榜 Top ${lb.length}</div>
              ${lb.map((row, idx) => `
                <div class="v2-maiden-lb-row ${row.is_self ? 'is-self' : ''}">
                  <span>#${idx + 1} ${esc(row.name)}${row.is_self ? ' (你)' : ''}</span>
                  <span>${fmtNum(row.dmg || 0)} · ${Number(row.share_pct || 0).toFixed(1)}%</span>
                </div>
              `).join('')}
            </div>
          ` : ''}

          ${rollWinners.length ? `
            <div class="v2-maiden-rolls">
              ${rollWinners.map((rw) => `
                <div>秘宝 Roll 归属：<b>${esc(rw.name)}</b> 获「${esc(rw.item_name)}」(占比 ${Number(rw.share_pct || 0).toFixed(1)}%)</div>
              `).join('')}
            </div>
          ` : ''}

          ${lastDrops.length ? `
            <div class="v2-maiden-drops">
              ${lastDrops.map((d) => `<span class="v2-maiden-drop-chip">${esc(d)}</span>`).join('')}
            </div>
          ` : ''}
        ` : ''}
      </section>
    `;
  }

  function renderAdventureDrawer(body) {
    if (document.activeElement?.classList?.contains('v2-raid-mate-sel')) return;
    if (document.activeElement?.id === 'web-squad-join-code') return;
    const w = state.world;
    let hubView = String(state.advHubView || 'hub');
    if (hubView === 'squad') {
      hubView = 'hunt';
      state.advHubView = 'hunt';
      state.adventureMode = 'squad';
    }
    const hubTitleMap = {
      hunt: '山海猎妖 · 单刷与组队',
      commission: '青云剑令 · 每日委托',
      qi_yu: '山海奇遇',
      maiden: '守护天女 · 兽潮来袭',
      coop_raid: '山海协作秘境 · 五职配合本',
      tomb: '剑冢妖王 · 五重镇守',
      endless: '无尽试炼 · 30秒冲层',
      codex: '山海剑藏录',
    };
    const advBackBarHtml = `
      <div class="v2-adv-subbar">
        <button type="button" class="v2-adv-back-btn" data-adv-back-hub="1">← 返回历练总览</button>
        <span class="v2-adv-subbar-title">${esc(hubTitleMap[hubView] || '山海历练')}</span>
      </div>
    `;
    if (hubView === 'hub' && root.SongUiV2?.renderAdventureHubHtml) {
      body.innerHTML = root.SongUiV2.renderAdventureHubHtml(w, true);
      return;
    }
    if (hubView === 'maiden') {
      body.innerHTML = `${advBackBarHtml}
        <section class="web-core-card xx-card" style="text-align:center;padding:24px 16px;">
          <div class="v-card-title" style="justify-content:center;margin-bottom:8px;">
            <strong>守护天女 · 暂未开放</strong>
          </div>
          <div class="xx-muted-txt" style="line-height:1.6;">
            青云仙镇四门大世界实景兽潮御敌与护城天女玩法正在精修打磨中，敬请期待后续版本开启！
          </div>
        </section>`;
      return;
    }
    if (hubView === 'coop_raid') {
      body.innerHTML = `${advBackBarHtml}${renderCoopRaidCardHtml(w)}`;
      return;
    }
    const ab = readAbility();
    const curArea = String(w.zone?.area || '');
    const tomb = w.sword_tomb || {};
    const bosses = Array.isArray(tomb.bosses) ? tomb.bosses : [];
    const activeBattle = tomb.active_battle || null;
    const tierNames = ['凡品', '精良', '稀有', '绝世', '传说'];

    const areaList = (Array.isArray(w.zone?.areas) && w.zone.areas.length) ? w.zone.areas : XIANXIA_AREAS;
    const curAreaObj = areaList.find((z) => String(z.id) === curArea) || areaList[0] || null;
    const curAreaName = loreText(curAreaObj?.name || w.zone?.area_name || curArea.replace(/^\d+:/, '') || '枯木剑傀');

    // 当前剑冢选中层（优先激战中 -> 玩家手动点选 -> 下一个首通 -> 最后一层）
    const defaultBoss = bosses.find((b) => activeBattle && activeBattle.boss_id === b.id)
      || bosses.find((b) => b.unlocked && !b.cleared)
      || bosses[bosses.length - 1]
      || null;
    const selBoss = (state.selectedTombLayer
      ? bosses.find((b) => Number(b.layer) === Number(state.selectedTombLayer))
      : null) || defaultBoss;

    // 奇遇、试炼、图鉴、五人剑阵
    const advInfo = w.adventures || {};
    const trialInfo = w.endless_trial || {};
    const codex = w.codex || null;
    const cxUnlocked = Number(codex?.unlocked_count || 0);
    const cxTotal = Math.max(1, Number(codex?.total_count || 32));
    const cxBonus = Number(codex?.bonus_pct || 0);
    const cxClaimable = (Array.isArray(codex?.milestones) ? codex.milestones : []).filter((m) => m.unlocked && !m.claimed).length;

    const party = w.party || { count: 1, max: 5, allies: [], roster: [], tags: [], squad_power: 0, offline_bonus_pct: 0 };
    const allies = Array.isArray(party.allies) ? party.allies : [];
    const roster = Array.isArray(party.roster) ? party.roster : [];
    const selfSpec = w.class_talent?.current || null;
    const emptySlots = Math.max(0, 4 - allies.length);
    const partyPower = Number(party.squad_power || ab.power);

    const extraMetaParts = [];
    if (cxClaimable > 0) extraMetaParts.push(`<span class="acc-ready-pill">图鉴×${cxClaimable}</span>`);
    extraMetaParts.push(`${party.count || 1}/${party.max || 5}人 · 图鉴${cxUnlocked}/${cxTotal}`);

    const extraBodyHtml = `
      ${codex ? `
        <div class="web-acc-sec">
          <div class="v-row-item" style="margin:0;">
            <span class="v-row-l">
              ${uiIcoBox('check', 'jade', 'is-sm')}
              <span>山海图鉴</span>
              <span class="v-pill is-jade">${cxUnlocked}/${cxTotal} · +${cxBonus}%</span>
            </span>
            <button type="button" class="btn-ink ${cxClaimable > 0 ? 'is-primary' : ''}" style="padding:4px 10px;font-size:11px;" data-open-codex="1">
              图鉴${cxClaimable > 0 ? ` (${cxClaimable})` : ''}
            </button>
          </div>
        </div>
      ` : ''}

      <div class="web-acc-sec">
        <div class="web-acc-sec-title">
          <span>五人剑阵 ${party.count || 1}/${party.max || 5}</span>
          <span class="web-core-sub">战<b class="web-num-gold">${fmtNum(partyPower)}</b> · 离线<b class="web-num-jade">+${party.offline_bonus_pct || 0}%</b></span>
        </div>

        <div class="party-slots" style="margin-bottom:7px;">
          <div class="party-slot is-self">
            <span class="party-slot-ico v2-npc-avatar-frame is-slot is-self"><img class="v2-npc-avatar is-self-crop" src="${esc(selfAvatarUrl(w))}" alt="主角" loading="lazy" decoding="async"></span>
            <strong>${esc((w.self?.name || '主角').slice(0, 6))}</strong>
            <small>${esc(window.SongUiV2?.selfBaguaShort?.(w) || '太极·主角')}</small>
          </div>
          ${allies.map((a) => {
            const bg = window.SongUiV2?.allyBaguaMeta?.(a.spec_id) || { gua: 'qian', short: '乾·输出' };
            return `
            <div class="party-slot">
              <button type="button" class="party-kick-btn" data-party-kick="${esc(a.id)}" title="离队">×</button>
              <span class="party-slot-ico v2-npc-avatar-frame is-slot is-gua-${esc(bg.gua)}"><img class="v2-npc-avatar" src="${esc(heroIconUrl(a.spec_id))}" alt="${esc(a.name)}" loading="lazy" decoding="async"></span>
              <strong>${esc(a.name.slice(0, 4))}</strong>
              <small>${esc(bg.short)}</small>
            </div>
          `;
          }).join('')}
          ${Array.from({ length: emptySlots }, () => `<div class="party-slot is-empty">+ 空位</div>`).join('')}
        </div>

        ${(party.tags && party.tags.length) ? `
          <div class="synergy-tags" style="margin-bottom:7px;">
            ${party.tags.map((t) => `<span class="synergy-tag">${esc(String(t || '').replace(/战法牧齐备/g, '攻守疗齐备'))}</span>`).join('')}
          </div>
        ` : ''}

        <div class="web-cta-row" style="margin-bottom:7px;">
          <button type="button" class="btn-ink is-primary" style="padding:5px 10px;font-size:11px;" data-party-trinity="1">一键三才剑阵</button>
          <button type="button" class="btn-ink" style="padding:5px 10px;font-size:11px;" data-jump-drawer="dongfu">洞府总收 ›</button>
        </div>

        <div class="roster-list">
          ${roster.map((r) => {
            const bg = window.SongUiV2?.allyBaguaMeta?.(r.spec_id) || { gua: 'qian', label: '☰ 乾 · 输出' };
            return `
            <div class="roster-row">
              <span class="v2-npc-avatar-frame is-roster is-gua-${esc(bg.gua)}"><img class="v2-npc-avatar" src="${esc(heroIconUrl(r.spec_id))}" alt="${esc(r.name)}" loading="lazy" decoding="async"></span>
              <div class="roster-row-info">
                <strong>${esc(r.name)} <span class="v2-bagua-role-tag is-gua-${esc(bg.gua)}">${esc(bg.label)}</span></strong>
              </div>
              ${r.recruited
                ? `<button type="button" class="btn-ink" style="padding:3px 9px;font-size:11px;" data-party-kick="${esc(r.id)}">离队</button>`
                : `<button type="button" class="btn-ink is-primary" style="padding:3px 9px;font-size:11px;" data-party-recruit="${esc(r.id)}" ${allies.length >= 4 ? 'disabled' : ''}>入队</button>`}
            </div>
          `;
          }).join('')}
        </div>
      </div>
    `;

    // 剑冢当前选中妖王卡 HTML
    const playerStage = getCurrentRealmStage();
    let bossHeroHtml = '';
    if (selBoss) {
      const isFighting = Boolean(activeBattle && activeBattle.boss_id === selBoss.id);
      const otherBossBusy = Boolean(activeBattle && activeBattle.boss_id !== selBoss.id);
      const trialBusy = Boolean(trialInfo.active);
      const canFight = isFighting || (selBoss.unlocked && selBoss.lv_ok && !trialBusy && !otherBossBusy);
      const lootTierIdx = Math.min(4, Number(selBoss.guaranteed_tier || 2));
      const lootTierTxt = tierNames[lootTierIdx] || '稀有';
      const recPwr = Math.max(1, Number(selBoss.rec_power || 100));
      const pwrRatio = Math.max(0, Math.min(100, Math.round((ab.power / recPwr) * 100)));
      const pwrReady = ab.power >= recPwr;
      const bossRealmTxt = getBossRealmName(selBoss);
      const bossCmp = getBossRealmCompare(selBoss, playerStage, false);
      const trueFormName = String(selBoss.true_form_name || '').trim();
      const entryHall = window.InkDomains?.byId[selBoss.species_p1];
      const finalHall = window.InkDomains?.byId[selBoss.species_p2];
      bossHeroHtml = `
        <div class="v-boss-hero">
          <div class="v-boss-top">
            <div class="v-boss-portrait is-sumie-svg">
              ${bossPortraitSvg(selBoss.name)}
            </div>
            <div class="v-boss-meta">
              <div class="v-boss-name-row">
                <strong>第${selBoss.layer}重 · ${esc(selBoss.name)}</strong>
                <span class="v-pill ${selBoss.cleared ? 'is-jade' : canFight ? 'is-red' : ''}">
                  ${selBoss.cleared ? `已破×${selBoss.kills || 1}` : !selBoss.unlocked ? '未解' : '首通'}
                </span>
              </div>
              <div class="v-boss-realm-row">
                ${bossRealmTxt ? `<span class="boss-realm-chip">${esc(bossRealmTxt)}</span>` : ''}
                <span class="boss-cmp-pill ${bossCmp.cls}">${esc(bossCmp.label)}</span>
              </div>
              ${trueFormName ? `
                <div class="boss-true-form-pill" title="妖王气血跌破半数将显化真身二阶段">
                  <span class="boss-tf-label">半血真身</span>
                  <strong class="boss-tf-name">${esc(trueFormName)}</strong>
                </div>
              ` : ''}
              <div style="display:flex;flex-wrap:wrap;gap:4px;">
                <span class="tomb-chip">血 ${fmtNum(selBoss.hp)}</span>
                <span class="tomb-chip">${selBoss.time_limit || 90}s</span>
                <span class="tomb-chip is-rarity-${lootTierIdx}">${lootTierTxt}+</span>
              </div>
            </div>
          </div>

          ${entryHall && finalHall ? `<div class="xx-muted-txt">四轮攻坚 · 小怪→精英→领主→${esc(selBoss.name)}及护法（每轮均掉奖 + T4/T5妖材）</div>` : ''}
          ${selBoss.king_core_preview?.name ? `
            <div class="boss-king-core-box">
              <strong>专属王丹 · ${esc(selBoss.king_core_preview.name)}</strong>（天品剑格核心）：【${esc(selBoss.king_core_preview.effect_name)}】${esc(selBoss.king_core_preview.effect_desc)}
            </div>
          ` : ''}
          <div class="v-prog-wrap" style="margin-bottom:0;">
            <div class="v-prog-head">
              <span class="v-prog-head-l">战力对比</span>
              <span class="v-prog-head-r">
                <b class="${pwrReady ? 'web-num-jade' : 'web-num-red'}">${fmtNum(ab.power)}</b> / 建议 ${fmtNum(recPwr)}
              </span>
            </div>
            <div class="v-prog-bar"><div class="v-prog-fill ${pwrReady ? 'is-jade' : 'is-red'}" style="width:${pwrRatio}%"></div></div>
          </div>

          <button type="button" class="btn-ink ${isFighting || canFight ? 'is-primary' : ''}" style="width:100%;padding:6px 10px;font-size:12px;" data-boss-id="${esc(selBoss.id)}" ${canFight ? '' : 'disabled'}>
            ${isFighting ? '激战中 · 切回战场' : trialBusy ? '无尽试炼激战中 · 不可同开' : otherBossBusy ? `剑冢第${activeBattle.layer}重激战中` : !selBoss.unlocked ? '未解锁' : !selBoss.lv_ok ? `需 Lv.${selBoss.req_lv}` : `挑战妖王 · 第${selBoss.layer}重`}
          </button>
        </div>
      `;
    }

    const unlocks = readUnlocks();
    const squadUnlocked = unlocks.all_unlocked || unlocks.squad;
    const advUnlocked = unlocks.all_unlocked || unlocks.advanced;
    const tombUnlocked = unlocks.all_unlocked || unlocks.sword_tomb;
    const spiritRealmsUnlocked = unlocks.all_unlocked || unlocks.spirit_realms;
    const squadIdle = w.squad_idle || {};
    const squadActive = isSquadActive(w);
    const advMode = state.adventureMode || (squadActive ? 'squad' : 'solo');
    const unlockedAreas = areaList.filter((z) => z.unlocked !== false);
    const defaultSquadArea = (
      unlockedAreas.find((z) => String(z.id) === String(state.squadTargetArea || ''))?.id
      || unlockedAreas.find((z) => String(z.id) === String(squadIdle.target_area || ''))?.id
      || unlockedAreas.find((z) => String(z.id) === curArea)?.id
      || unlockedAreas[0]?.id
      || curArea
    );
    const selectedSquadAreaObj = unlockedAreas.find((z) => String(z.id) === String(defaultSquadArea)) || unlockedAreas[0] || areaList[0];
    const selectedSquadAreaName = loreText(selectedSquadAreaObj?.name || String(defaultSquadArea).replace(/^\d+:/, '') || '幽篁竹海');
    const roomCode = String(squadIdle.room_code || `青云-${String(state.session?.account_id || '8848').slice(-4).toUpperCase()}`);
    const squadMembers = Array.isArray(squadIdle.members) ? squadIdle.members : [];
    const squadMemberCount = Number(squadIdle.member_count || (squadMembers.length || 1));
    const squadOpenRooms = Array.isArray(squadIdle.open_rooms) ? squadIdle.open_rooms : [];
    const squadBonusPct = Number(squadIdle.synergy_exp_pct ?? 0);
    const selfShortName = String(w.self?.name || '你').slice(0, 6);

    // 团队阵法（Upgrade 3）
    const sfRaw = w.squad_formation || {};
    const sfCatalogRaw = (Array.isArray(sfRaw.catalog) && sfRaw.catalog.length) ? sfRaw.catalog : SQUAD_FORMATIONS_DEFAULT;
    const learnedIds = new Set(Array.isArray(sfRaw.learned) ? sfRaw.learned.map(String) : []);
    const sfCatalog = sfCatalogRaw.map((f) => {
      const id = String(f.id || '');
      const def = SQUAD_FORMATIONS_DEFAULT.find((d) => d.id === id) || {};
      return {
        id,
        name: String(f.name || def.name || id),
        req_members: Number(f.req_members || def.req_members || 2),
        bonus_text: String(f.bonus_text || def.bonus_text || ''),
        drop_source: String(f.drop_source || '山海灵境 / 剑冢妖王'),
        learned: learnedIds.has(id),
      };
    });
    const scrollBag = (sfRaw.scrolls && typeof sfRaw.scrolls === 'object' && !Array.isArray(sfRaw.scrolls)) ? sfRaw.scrolls : {};
    const formationScrolls = sfCatalog
      .filter((f) => Number(scrollBag[f.id] || 0) > 0 && !f.learned)
      .map((f) => ({
        id: f.id,
        name: `${f.name}图`,
        count: Number(scrollBag[f.id] || 0),
        bonus_text: f.bonus_text,
      }));
    const selFormId = String(sfRaw.selected_id || '');
    const selFormObj = sfCatalog.find((f) => f.id === selFormId) || null;
    const missingMembers = Array.isArray(sfRaw.missing_members) ? sfRaw.missing_members.map(String).filter(Boolean) : [];
    const formActivated = Boolean(sfRaw.activated) && Boolean(selFormId) && missingMembers.length === 0;
    const activeBonusSummary = shortFormationBonus(selFormObj?.bonus_text || '');

    const squadFormationHtml = `
      <div class="sq-form-card" id="squad-formation-card">
        <div class="sq-form-head">
          <strong class="sq-form-title">${uiIcoBox('array_juling', 'jade', 'is-sm')}<span>团队阵法</span></strong>
          <span class="v-pill ${formActivated ? 'is-jade' : (selFormId ? 'is-red' : '')}">
            ${formActivated ? '已启' : (selFormId ? '未启' : '未结阵')}
          </span>
        </div>

        ${formationScrolls.length ? `
          <div class="sq-scrolls-list" aria-label="未研习阵法图卷">
            ${formationScrolls.map((sc) => `
              <div class="sq-scroll-row">
                <div class="sq-scroll-meta">
                  <strong>${esc(sc.name)} ×${sc.count}</strong>
                  ${sc.bonus_text ? `<small>${esc(shortFormationBonus(sc.bonus_text))}</small>` : ''}
                </div>
                <button type="button" class="btn-ink is-primary btn-xs" data-learn-formation="${esc(sc.id)}">研习</button>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div class="sq-form-pills" role="radiogroup" aria-label="选择团队阵法">
          <button type="button" class="sq-form-pill ${!selFormId ? 'is-selected' : ''}" data-set-formation="" aria-pressed="${!selFormId ? 'true' : 'false'}">无阵法</button>
          ${sfCatalog.map((f) => {
            const isSel = selFormId === f.id;
            return `
              <button type="button"
                class="sq-form-pill ${isSel ? 'is-selected' : ''} ${f.learned ? '' : 'is-unlearned'}"
                data-set-formation="${esc(f.id)}"
                data-formation-learned="${f.learned ? '1' : '0'}"
                data-formation-name="${esc(f.name)}"
                aria-pressed="${isSel ? 'true' : 'false'}"
                title="${esc(f.name)} · ${esc(shortFormationBonus(f.bonus_text))}${f.learned ? '' : `（${esc(f.drop_source)}）`}">
                <span>${esc(f.name)}</span>
                ${f.learned ? '' : '<small>未习</small>'}
              </button>
            `;
          }).join('')}
        </div>

        ${selFormId ? (
          formActivated
            ? `<div class="sq-form-alert is-active" role="status"><strong>已启 · ${esc(activeBonusSummary || '全队生效')}</strong></div>`
            : `<div class="sq-form-alert is-missing" role="alert"><strong>未启 · ${missingMembers.length ? `缺：${esc(missingMembers.join('、'))}` : '阵员未齐'}</strong></div>`
        ) : ''}
      </div>
    `;

    // 山海灵境 · 秘境寻图（Upgrade 4 · Scheme A）
    const srListRaw = Array.isArray(w.spirit_realms) && w.spirit_realms.length ? w.spirit_realms : SPIRIT_REALMS_DEFAULT;
    const spiritRealms = srListRaw.slice(0, 3).map((r, idx) => {
      const id = String(r.id || SPIRIT_REALMS_DEFAULT[idx]?.id || `realm_${idx}`);
      const def = SPIRIT_REALMS_DEFAULT.find((d) => d.id === id) || SPIRIT_REALMS_DEFAULT[idx] || {};
      const previewStr = String(r.drop_preview || def.drop_preview || '稀有阵法图 / 珍稀药种 / 极品图纸');
      const drops = previewStr.split('/').map((s) => s.trim()).filter(Boolean);
      const recPower = Math.max(1, Number(r.rec_power ?? def.rec_power ?? 8000));
      const minPower = Math.max(1, Number(r.min_power ?? def.min_power ?? 2000));
      const cdRem = Math.max(0, Math.ceil(Number(r.cooldown_remain_sec ?? 0)));
      const effPower = Number(r.effective_power ?? ab.power);
      const canChallenge = r.can_challenge !== undefined ? Boolean(r.can_challenge) : (cdRem <= 0 && effPower >= minPower);
      return {
        id,
        name: String(r.name || def.name || id),
        rec_realm: String(r.rec_realm || def.rec_realm || ''),
        boss_name: String(r.boss_name || def.boss_name || '灵境妖王'),
        boss_realm_name: String(r.boss_realm_name || def.boss_realm_name || r.rec_realm || def.rec_realm || ''),
        rec_power: recPower,
        min_power: minPower,
        drops,
        cooldown_sec: cdRem,
        cleared: Number(r.cleared_count ?? 0),
        can_challenge: canChallenge,
        recommended_met: r.recommended_met !== undefined ? Boolean(r.recommended_met) : effPower >= recPower,
      };
    });
    const spiritRealmIco = root.InkIcons?.uiSvg?.('spirit_realm', 'jade') || uiIcoBox('adventure', 'jade');

    const spiritRealmsCardHtml = `
      <!-- 卡：山海灵境 · 秘境寻图（Scheme A） -->
      <section class="web-core-card spirit-realms-card" id="spirit-realms-card">
        <div class="v-card-head">
          <div class="v-card-title">
            <span class="v-ico" aria-hidden="true">${spiritRealmIco}</span>
            <span>山海灵境</span>
          </div>
          <span class="v-pill is-jade">阵图 · 药种</span>
        </div>
        <div class="sr-list">
          ${spiritRealms.map((sr) => {
            const disabled = !sr.can_challenge;
            return `
              <div class="sr-item ${sr.can_challenge ? '' : 'is-locked'}">
                <div class="sr-item-top">
                  <div class="sr-item-title">
                    <span class="sr-item-ico" aria-hidden="true">${spiritRealmIco}</span>
                    <div>
                      <strong>${esc(sr.name)}${sr.rec_realm ? ` · ${esc(sr.rec_realm)}` : ''}</strong>
                      <small class="sr-boss-line">镇守：${esc(sr.boss_name)}${sr.boss_realm_name ? ` <span class="sr-boss-realm">${esc(sr.boss_realm_name)}</span>` : ''}</small>
                    </div>
                  </div>
                  <span class="v-pill ${sr.recommended_met ? 'is-jade' : 'is-red'}">荐战 ${fmtNum(sr.rec_power)}</span>
                </div>
                <div class="sr-drop-tags" aria-label="秘境珍品掉落预览">
                  ${sr.drops.map((tag) => `<span class="sr-drop-tag">${esc(tag)}</span>`).join('')}
                </div>
                <div class="sr-item-foot">
                  <span class="sr-stat-txt">${sr.cleared > 0 ? `已破 ${sr.cleared} 次` : `最低战力 ${fmtNum(sr.min_power)}`}</span>
                  <button type="button" class="btn-ink ${disabled ? '' : 'is-primary'} sr-go-btn" data-spirit-realm-id="${esc(sr.id)}" data-spirit-realm-name="${esc(sr.name)}" ${disabled ? 'disabled' : ''}>
                    ${sr.cooldown_sec > 0 ? `调息 ${sr.cooldown_sec}s` : !sr.can_challenge ? `需战 ${fmtNum(sr.min_power)}` : '挑战'}
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </section>
    `;

    const advSeg = (hubView === 'commission' || hubView === 'codex') ? hubView : 'hunt';
    state.advSeg = advSeg;
    const xxComm = w.xx?.commissions || { activity: 0, max_activity: 90, merit: 0, items: [], chests: [], shop: [] };
    const xxCodex = w.xx?.codex || { items: [], mobs: [], spells: [], counts: { items: 0, items_total: 1, mobs: 0, mobs_total: 1, spells: 0, spells_total: 1 }, gather_speed_pct: 0, alchemy_bonus_pct: 0, mob_dmg_pct: 0 };
    const advSegBarHtml = advBackBarHtml;

    // ==================== TAB 2: 青云剑令 ====================
    if (advSeg === 'commission') {
      const actVal = Number(xxComm.activity || 0);
      const actMax = Math.max(90, Number(xxComm.max_activity || 90));
      const actPct = Math.max(0, Math.min(100, Math.round((actVal / actMax) * 100)));
      const commItems = Array.isArray(xxComm.items) ? xxComm.items : [];
      const chests = Array.isArray(xxComm.chests) ? xxComm.chests : [];

      body.innerHTML = `
        ${advSegBarHtml}
        <section class="web-core-card xx-card">
          <div class="v-card-head">
            <div class="v-card-title">${uiIcoBox('adventure', 'gold')}<span>青云剑令 · 今日活跃</span></div>
            <button type="button" class="btn-ink btn-xs is-primary" data-go-market-tab="upgrade">交易行购砂/扩容 ›</button>
          </div>
          <div class="xx-exp-head">
            <span>今日活跃度 <b>${actVal}</b> / ${actMax}</span>
            <span class="xx-muted-txt">${esc(xxComm.day || '今日')}</span>
          </div>
          <div class="v-prog-bar" style="margin:3px 0 6px;"><div class="v-prog-fill is-jade" style="width:${actPct}%"></div></div>
          <div class="xx-chest-row">
            ${chests.map((ch) => {
              const st = ch.claimed ? 'claimed' : (ch.can_claim ? 'ready' : 'locked');
              const chestSvg = root.SongUiV2?.chestSvg ? root.SongUiV2.chestSvg(st) : '';
              return `
                <button type="button"
                  class="xx-chest-btn ${ch.claimed ? 'is-claimed' : ch.can_claim ? 'is-ready' : ''}"
                  data-xx-comm-chest="${ch.at}"
                  ${ch.can_claim ? '' : 'disabled'}
                  title="${esc(ch.label)}：${esc(ch.reward_text || '')}">
                  ${chestSvg}
                  <strong>${ch.at} 活跃匣</strong>
                  <small>${ch.claimed ? '已领取' : ch.can_claim ? '点击开启' : esc(ch.reward_text || '')}</small>
                </button>
              `;
            }).join('')}
          </div>
        </section>

        <section class="web-core-card xx-card">
          <div class="v-card-head">
            <div class="v-card-title">${uiIcoBox('check', 'jade')}<span>每日剑令委托</span></div>
            <span class="v-pill">${commItems.filter((c) => c.claimed).length}/${commItems.length} 完成</span>
          </div>
          <div class="xx-node-list">
            ${commItems.map((c) => {
              const cpct = Math.min(100, Math.round((Number(c.current || 0) / Math.max(1, Number(c.target || 1))) * 100));
              return `
                <div class="xx-comm-card ${c.claimed ? 'is-claimed' : c.can_claim ? 'is-ready' : ''}">
                  <div class="xx-recipe-head">
                    <div class="xx-recipe-title">
                      <strong>${esc(c.title)}</strong>
                      <span class="v-pill">${c.current}/${c.target}</span>
                    </div>
                    <button type="button" class="btn-ink ${c.can_claim ? 'is-primary' : ''} btn-xs" data-xx-comm-claim="${esc(c.id)}" ${c.can_claim ? '' : 'disabled'}>
                      ${c.claimed ? '已领赏' : c.can_claim ? '领赏' : '进行中'}
                    </button>
                  </div>
                  <div class="xx-recipe-desc">${esc(c.desc)} · 赏：活跃+${c.activity} · 灵金+${fmtNum(c.gold)}</div>
                  <div class="v-prog-bar"><div class="v-prog-fill is-jade" style="width:${cpct}%"></div></div>
                </div>
              `;
            }).join('')}
          </div>
        </section>
      `;
      return;
    }

    // ==================== TAB 3: 山海剑藏录 ====================
    if (advSeg === 'codex') {
      const cnt = xxCodex.counts || {};
      const itemNameMap = Object.assign(Object.create(null), xxCodex.item_names || {});
      for (const n of (w.xx?.gather_nodes || [])) if (!itemNameMap[n.item_id]) itemNameMap[n.item_id] = n.item_name;
      for (const r of (w.xx?.craft_recipes || [])) if (!itemNameMap[r.output_id]) itemNameMap[r.output_id] = r.name.replace(/^(炼制|熔炼|锻造|烹制|绘制)/, '');
      for (const it of [...(w.xx?.inventory?.items || []), ...(w.xx?.warehouse?.items || [])]) if (!itemNameMap[it.item_id]) itemNameMap[it.item_id] = it.name;
      const fallbackItemNames = {
        pill_hp_t1: '止血散', pill_mp_t1: '回气散', pill_break_t0: '炼体晋阶丹', pill_cult_t1: '引气丹',
        spirit_grass: '灵草', pine_wood: '灵松木', copper_ore: '赤铜矿', tin_ore: '白锡矿', iron_ore: '精铁矿',
        bronze_ingot: '青铜锭', iron_ingot: '铁锭', beast_meat: '兽肉', spirit_fish_t1: '灵鲫鱼',
        tal_appraise: '鉴宝符', tal_protect: '护器符', sand_t1: '淬火砂',
      };
      const spellNameMap = Object.assign(Object.create(null), xxCodex.spell_names || {});
      for (const sp of (w.xx?.sword_elements?.spells_catalog || [])) if (!spellNameMap[sp.id]) spellNameMap[sp.id] = sp.name;
      const fallbackSpellNames = {
        metal_basic: '庚金剑斩', wood_basic: '青木剑斩', water_basic: '玄水剑斩', fire_basic: '离火剑斩', earth_basic: '厚土剑斩',
      };
      const discoveredItems = Array.isArray(xxCodex.items) ? xxCodex.items : [];
      const slainMobs = Array.isArray(xxCodex.mobs) ? xxCodex.mobs : [];
      const learnedSpells = Array.isArray(xxCodex.spells) ? xxCodex.spells : [];

      body.innerHTML = `
        ${advSegBarHtml}
        <section class="web-core-card xx-card">
          <div class="v-card-head">
            <div class="v-card-title">${uiIcoBox('check', 'jade')}<span>山海剑藏录 · 永久精通加成</span></div>
            <span class="v-pill is-jade">全图鉴生效</span>
          </div>
          <div class="xx-codex-bonuses">
            <div class="xx-codex-bon-cell"><span>采掘速度</span><b class="web-num-jade">+${Number(xxCodex.gather_speed_pct || 0).toFixed(1)}%</b></div>
            <div class="xx-codex-bon-cell"><span>炼丹成率</span><b class="web-num-gold">+${Number(xxCodex.alchemy_bonus_pct || 0).toFixed(1)}%</b></div>
            <div class="xx-codex-bon-cell"><span>对妖伤害</span><b class="web-num-red">+${Number(xxCodex.mob_dmg_pct || 0).toFixed(1)}%</b></div>
          </div>
        </section>

        <section class="web-core-card xx-card">
          <div class="v-card-head">
            <div class="v-card-title">${uiIcoBox('junk', 'gold')}<span>已收录奇珍灵材</span></div>
            <span class="v-pill is-gold">${cnt.items ?? discoveredItems.length} / ${cnt.items_total ?? 40}</span>
          </div>
          <div class="xx-codex-grid">
            ${discoveredItems.length
              ? discoveredItems.map((iid) => `<span class="xx-codex-chip is-item">${esc(itemNameMap[iid] || fallbackItemNames[iid] || iid)}</span>`).join('')
              : '<span class="xx-muted-txt">采集灵草矿石或炼丹后自动收录</span>'}
          </div>
        </section>

        <section class="web-core-card xx-card">
          <div class="v-card-head">
            <div class="v-card-title">${uiIcoBox('tomb', 'red')}<span>已斩山海妖兽</span></div>
            <span class="v-pill is-red">${cnt.mobs ?? slainMobs.length} / ${cnt.mobs_total ?? 15}</span>
          </div>
          <div class="xx-codex-grid">
            ${slainMobs.length
              ? slainMobs.map((mid) => `<span class="xx-codex-chip is-mob">${esc((xxCodex.mob_names && xxCodex.mob_names[mid]) || loreText(String(mid).replace(/^\d+:/, '')))}</span>`).join('')
              : '<span class="xx-muted-txt">出城斩杀山海妖兽后自动收录，每收录 1 种永久对妖伤害 +1%</span>'}
          </div>
        </section>

        <section class="web-core-card xx-card">
          <div class="v-card-head">
            <div class="v-card-title">${uiIcoBox('bolt', 'jade')}<span>已悟飞剑剑诀</span></div>
            <span class="v-pill is-jade">${cnt.spells ?? learnedSpells.length} / ${cnt.spells_total ?? 40}</span>
          </div>
          <div class="xx-codex-grid">
            ${learnedSpells.length
              ? learnedSpells.map((sid) => `<span class="xx-codex-chip is-spell">${esc(spellNameMap[sid] || fallbackSpellNames[sid] || sid)}</span>`).join('')
              : '<span class="xx-muted-txt">测定本命剑脉并领悟飞剑剑诀后自动收录</span>'}
          </div>
        </section>
      `;
      return;
    }

    // ==================== TAB 1: 山海猎妖 ====================
    const worldMapsMeta = getWorldMapsMeta(w);
    const activeWorldMapId = getActiveWorldMapId(w);
    const advMapFilter = (state.advMapFilter === 'fishing_village' || state.advMapFilter === 'qingyun_world')
      ? state.advMapFilter
      : activeWorldMapId;
    state.advMapFilter = advMapFilter;
    const advMapObj = worldMapsMeta.find((m) => m.id === advMapFilter) || worldMapsMeta[0];
    const mapFilteredAreas = areaList.filter((z, idx) => resolveAreaWorldMap(z, idx) === advMapFilter);
    const mapAreaPool = mapFilteredAreas.length ? mapFilteredAreas : areaList;
    const mapUnlockedAreas = mapAreaPool.filter((z) => z.unlocked !== false);
    const nextLockedArea = mapAreaPool.find((z) => z.unlocked === false) || null;
    const visibleAreas = nextLockedArea ? [...mapUnlockedAreas, nextLockedArea] : mapUnlockedAreas;

    const advDualTabsHtml = `
      <div class="adv-dual-tabs" role="tablist" aria-label="双界猎场分域">
        ${worldMapsMeta.map((m) => {
          const isSel = m.id === advMapFilter;
          const isHere = m.id === activeWorldMapId;
          const cnt = areaList.filter((z, idx) => resolveAreaWorldMap(z, idx) === m.id).length;
          return `
            <button type="button"
              class="adv-dual-tab ${isSel ? 'is-active' : ''} ${m.unlocked ? '' : 'is-locked'}"
              data-adv-map-tab="${esc(m.id)}"
              role="tab"
              aria-selected="${isSel ? 'true' : 'false'}">
              <span class="adv-dual-tab-top">
                <span>${esc(m.name)} · ${esc(m.subtitle)}</span>
                ${!m.unlocked
                  ? '<span class="wm-dual-lock">筑基</span>'
                  : (isHere ? '<span class="v-pill is-jade" style="font-size:9px;padding:1px 5px;">当前</span>' : `<span style="font-size:10px;color:#6c665a;">${cnt}域</span>`)}
              </span>
              <span class="adv-dual-tab-sub">${esc(m.resource_summary || m.desc)}</span>
            </button>
          `;
        }).join('')}
      </div>
      ${advMapFilter !== activeWorldMapId ? `
        <div class="adv-dual-banner">
          <span>正在预览 <b>${esc(advMapObj?.name || '')}</b>（${esc(advMapObj?.subtitle || '')}）</span>
          <button type="button" class="btn-ink ${advMapObj?.unlocked ? 'is-primary' : ''} btn-xs" data-world-map-switch="${esc(advMapFilter)}" ${advMapObj?.unlocked ? '' : 'disabled'}>
            ${advMapObj?.unlocked ? '渡往此界' : '需筑基解锁'}
          </button>
        </div>
      ` : ''}
    `;
    const xxComb = w.xx?.combat || {};
    const areaPreviews = xxComb.area_previews || {};
    const mind = xxComb.mind || { preset: 'balanced', strategy: 'combo', hp_pill_pct: 35, mp_pill_pct: 30, rest_hp_pct: 65, retreat_hp_pct: 20 };
    const isHuntSched = w.xx?.schedule?.mode === 'hunt';
    const schedTarget = String(w.xx?.schedule?.target_id || '');
    const poisonVal = Number(xxComb.dan_poison || 0);
    const poisonState = String(xxComb.dan_poison_state || '清澄');

    const mindPresetMap = { steady: '稳剑守元', balanced: '衡道均衡', frugal: '省丹苦修' };
    const mindOpen = Boolean(state.advMindOpen);

    const mindCardHtml = `
      <section class="web-core-card xx-mind-card" id="xx-mind-card" style="padding:8px 10px;">
        <button type="button" class="v2-mind-bar" data-v2-mind-toggle="1" aria-expanded="${mindOpen ? 'true' : 'false'}">
          <span class="v2-mind-bar-l">
            ${uiIcoBox('shield', 'jade', 'is-sm')}
            <strong>御剑心法 · ${esc(mindPresetMap[mind.preset] || '衡道均衡')}</strong>
          </span>
          <span class="v2-mind-bar-chev">${mindOpen ? '收起 ▴' : '调心 ▾'}</span>
        </button>
        ${mindOpen ? `
          <div class="v2-mind-drawer">
            <div class="xx-combat-vitals">
              <span>气血 <b>${fmtNum(xxComb.hp ?? ab.maxHp)}/${fmtNum(xxComb.max_hp ?? ab.maxHp)}</b></span>
              <span>灵力 <b>${fmtNum(xxComb.mp ?? 50)}/${fmtNum(xxComb.max_mp ?? 50)}</b></span>
              ${xxComb.resting_in_hunt ? '<span class="v-pill is-gold">调息中</span>' : ''}
            </div>
            <div class="xx-mind-row">
              <span class="xx-mind-lbl">心法</span>
              <div class="xx-mind-pills">
                ${[
                  { id: 'steady', name: '稳剑守元' },
                  { id: 'balanced', name: '衡道均衡' },
                  { id: 'frugal', name: '省丹苦修' },
                ].map((p) => `<button type="button" class="xx-filter-chip ${mind.preset === p.id ? 'is-active' : ''}" data-xx-mind-preset="${p.id}">${p.name}</button>`).join('')}
              </div>
            </div>
            <div class="xx-mind-row">
              <span class="xx-mind-lbl">剑策</span>
              <div class="xx-mind-pills">
                ${[
                  { id: 'combo', name: '相生连斩' },
                  { id: 'primary', name: '主脉专精' },
                  { id: 'sustain', name: '护体续航' },
                ].map((s) => `<button type="button" class="xx-filter-chip ${mind.strategy === s.id ? 'is-active' : ''}" data-xx-mind-strategy="${s.id}">${s.name}</button>`).join('')}
              </div>
            </div>
            <div class="xx-mind-selects">
              <label>血丹&lt;<select data-xx-mind-field="hp_pill_pct">${[15, 22, 30, 35, 45, 50, 60].map((v) => `<option value="${v}" ${Number(mind.hp_pill_pct) === v ? 'selected' : ''}>${v}%</option>`).join('')}</select></label>
              <label>意丹&lt;<select data-xx-mind-field="mp_pill_pct">${[10, 15, 20, 30, 40, 50].map((v) => `<option value="${v}" ${Number(mind.mp_pill_pct) === v ? 'selected' : ''}>${v}%</option>`).join('')}</select></label>
              <label>调息&lt;<select data-xx-mind-field="rest_hp_pct">${[45, 55, 65, 75, 85].map((v) => `<option value="${v}" ${Number(mind.rest_hp_pct) === v ? 'selected' : ''}>${v}%</option>`).join('')}</select></label>
              <label>撤退&lt;<select data-xx-mind-field="retreat_hp_pct">${[10, 15, 20, 25, 30, 40].map((v) => `<option value="${v}" ${Number(mind.retreat_hp_pct) === v ? 'selected' : ''}>${v}%</option>`).join('')}</select></label>
            </div>
          </div>
        ` : ''}
      </section>
    `;

    const resolveAreaRingMeta = (z, idx = 0) => {
      let ringNum = Number(z?.ring);
      if (!Number.isFinite(ringNum) || ringNum < 1) {
        const bid = resolveBiomeIdForArea(z);
        const reg = WORLD_MAP_REGIONS_META.find((r) => r.id === bid);
        ringNum = Number(reg?.ring || (idx < 4 ? 1 : idx < 7 ? 2 : 3));
      }
      if (ringNum === 1) return { ring: 1, label: '近城内环', cls: 'is-ring-1' };
      if (ringNum === 2) return { ring: 2, label: '中环历练', cls: 'is-ring-2' };
      return { ring: 3, label: '外环绝域', cls: 'is-ring-3' };
    };

    const huntTopModeBarHtml = `
      <div class="hunt-mode-seg" role="tablist" aria-label="山海猎妖模式">
        <button type="button" class="hunt-mode-btn ${advMode === 'solo' ? 'is-active' : ''}" data-adv-mode="solo" role="tab" aria-selected="${advMode === 'solo' ? 'true' : 'false'}">
          <span>单刷猎妖</span>
          ${!squadActive && w.zone?.hunting ? '<span class="hunt-mode-pill">进行中</span>' : ''}
        </button>
        <button type="button" class="hunt-mode-btn ${advMode === 'squad' ? 'is-active' : ''}" data-adv-mode="squad" role="tab" aria-selected="${advMode === 'squad' ? 'true' : 'false'}">
          <span>组队猎妖</span>
          <span class="hunt-mode-pill">${squadActive ? `${squadMemberCount}/5人` : '玩家组队'}</span>
        </button>
      </div>
    `;

    const realSquadDisplayMembers = squadMembers.length
      ? squadMembers
      : [{ account_id: 'self', name: selfShortName, realm: String(w.ascension?.realm_name || '炼体·一层'), power: ab.power, is_leader: true, is_self: true }];
    const realSquadEmptyCnt = Math.max(0, 5 - realSquadDisplayMembers.length);

    const huntModeBodyHtml = advMode === 'squad'
      ? `
        <div class="squad-board">
          <div class="real-squad-rule-tip">
            <span>⚔️ 野外组队仅限真实玩家自行结队，无系统助战</span>
            <button type="button" class="btn-ink btn-xs" data-adv-hub-enter="coop_raid">去协作秘境用助战 ›</button>
          </div>

          <div class="squad-room-bar">
            <div class="squad-room-left">
              <span class="squad-room-code">剑队口令 #${esc(roomCode)}</span>
              <button type="button" class="squad-copy-btn" data-copy-room="${esc(roomCode)}">复制口令</button>
              <button type="button" class="squad-copy-btn" data-squad-create="1">新建</button>
              ${squadActive ? `<button type="button" class="squad-copy-btn" data-squad-leave="1">离队</button>` : ''}
            </div>
            <span class="v-pill ${squadBonusPct > 0 ? 'is-jade' : ''}">${squadBonusPct > 0 ? `+${squadBonusPct}% 组队修为` : '2人起+10%~25%修'}</span>
          </div>

          <div class="real-squad-join-bar">
            <input type="text" id="web-squad-join-code" maxlength="12" placeholder="输入同道剑队口令加入（如：青云-XXXX）">
            <button type="button" class="btn-ink btn-xs is-primary" data-squad-join-input="1">加入剑队</button>
          </div>

          <div class="real-squad-slots" aria-label="真实玩家五人剑队席位">
            ${realSquadDisplayMembers.map((m) => `
              <div class="real-squad-slot ${m.is_self ? 'is-self' : ''}">
                <strong>${m.is_leader ? '👑' : ''}${esc(String(m.name || '道友').slice(0, 5))}</strong>
                <small>${esc(String(m.realm || '').replace(/境·/, ''))}</small>
                <small>${m.is_self ? '本尊' : `战${fmtNum(m.power || 0)}`}</small>
              </div>
            `).join('')}
            ${Array.from({ length: realSquadEmptyCnt }, () => `
              <div class="real-squad-slot is-empty">
                <strong>+ 虚位</strong>
                <small>待玩家加入</small>
                <small>无AI助战</small>
              </div>
            `).join('')}
          </div>

          ${squadOpenRooms.filter((rm) => !rm.is_mine).length ? `
            <div class="real-squad-rooms" aria-label="全服公开玩家剑队">
              ${squadOpenRooms.filter((rm) => !rm.is_mine).slice(0, 4).map((rm) => `
                <div class="real-squad-room-row">
                  <div class="real-squad-room-meta">
                    <strong>#${esc(rm.room_code)} · ${esc(rm.leader_name)}的剑队 (${rm.member_count}/${rm.max_members})</strong>
                    <small>目标：${esc(rm.area_name || '山海秘境')}</small>
                  </div>
                  <button type="button" class="btn-ink btn-xs is-primary" data-squad-join-code="${esc(rm.room_code)}" ${rm.member_count >= rm.max_members ? 'disabled' : ''}>
                    ${rm.member_count >= rm.max_members ? '已满' : '加入'}
                  </button>
                </div>
              `).join('')}
            </div>
          ` : ''}

          ${squadFormationHtml}

          <div class="squad-area-grid" role="radiogroup" aria-label="选择组队集结秘境">
            ${mapUnlockedAreas.map((z, idx) => {
              const dispName = loreText(z.name || String(z.id || '').replace(/^\d+:/, ''));
              const dispMap = loreText(z.map || dispName);
              const mobRealm = resolveAreaMobRealm(z, idx);
              const ringMeta = resolveAreaRingMeta(z, idx);
              const expPerKill = Number(z.exp || z.exp_gain || 0);
              const isSel = String(z.id) === String(defaultSquadArea);
              const drop = resolveAreaGearDrop(z, idx);
              return `
                <button type="button" class="squad-area-chip ${isSel ? 'is-selected' : ''}" data-squad-area="${esc(z.id)}" data-squad-name="${esc(dispName)}" aria-pressed="${isSel ? 'true' : 'false'}">
                  <div class="squad-area-chip-top">
                    <span class="squad-area-chip-name">${esc(dispMap)}</span>
                    <span class="area-ring-tag ${ringMeta.cls}">${ringMeta.label}</span>
                  </div>
                  <div class="squad-area-chip-mob">${esc(dispName)}${mobRealm ? ` · ${esc(mobRealm)}` : ''}${expPerKill > 0 ? ` · +${fmtNum(Math.round(expPerKill * (1 + squadBonusPct / 100)))}修` : ''}</div>
                  <div class="area-set-drop" style="--set-color:${esc(drop.color)};margin-top:3px;">
                    <span class="area-set-drop-chop">${esc(drop.seal)}</span>
                    <span>${esc(drop.code)} · ${esc(drop.set_name)}</span>
                  </div>
                </button>
              `;
            }).join('')}
          </div>

          <button type="button" class="btn-ink is-primary squad-rally-cta" data-squad-rally="1" data-rally-area="${esc(defaultSquadArea)}" data-rally-name="${esc(selectedSquadAreaName)}">
            ${squadMemberCount >= 2 ? `剑队集结出征（${squadMemberCount}/5人 · +${squadBonusPct}%修）` : `建队前往「${esc(selectedSquadAreaName)}」（1/5 等同道加入）`}
          </button>
        </div>
      `
      : `
        <div class="v2-region-grid">
          ${visibleAreas.map((z, idx) => {
            const dispName = loreText(z.name || String(z.id || '').replace(/^\d+:/, ''));
            const dispMap = loreText(z.map || '山海秘境');
            const mobRealm = resolveAreaMobRealm(z, idx);
            const unlocked = z.unlocked !== false;
            const active = !activeBattle && !squadActive && ((isHuntSched && schedTarget === z.id) || (!isHuntSched && curArea === z.id));
            const prev = unlocked ? areaPreviews[z.id] : null;
            const riskLbl = prev ? String(prev.risk_level || '安稳') : '未解';
            const riskCls = riskLbl === '凶险' ? 'is-red' : riskLbl === '可控' ? 'is-gold' : 'is-jade';
            const artSvg = root.SongUiV2?.regionLandscapeSvg ? root.SongUiV2.regionLandscapeSvg(idx) : '';
            return `
              <div class="v2-region-card ${active ? 'is-active' : ''} ${unlocked ? '' : 'is-locked'}">
                ${artSvg}
                <div class="v2-region-head">
                  <span class="v2-region-name">${esc(dispMap)}</span>
                  <span class="v2-risk-seal ${riskCls}">${esc(riskLbl.slice(0, 2))}</span>
                </div>
                <div class="v2-region-meta">
                  ${esc(dispName)}${mobRealm ? ` · ${esc(mobRealm.replace(/境·/, ''))}` : ''}
                </div>
                <div class="v2-region-foot">
                  <span class="v2-region-rate">${prev ? `+${fmtNum(prev.exp_per_hr)}修/时` : '破境解锁'}</span>
                  <button type="button" class="btn-ink ${active ? '' : 'is-primary'} btn-xs" data-go-area="${esc(z.id)}" data-go-name="${esc(dispName)}" ${unlocked ? '' : 'disabled'}>
                    ${!unlocked ? '未解' : (isHuntSched && schedTarget === z.id ? '狩猎中' : '前往')}
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;

    const tPool = tomb.tomb_tokens || null;
    const tombRewMax = Number(tPool?.max_tokens ?? tomb.daily_reward_max ?? 9);
    const tombRewLeft = tPool ? Number(tPool.tokens ?? 0) : Math.max(0, tombRewMax - Number(tomb.daily_reward_used ?? 0));

    if (hubView === 'tomb') {
      body.innerHTML = `
        ${advBackBarHtml}
        <section class="web-core-card">
          <div class="v-card-head">
            <div class="v-card-title">
              ${uiIcoBox('tomb', 'red')}
              <span>剑冢妖王</span>
            </div>
            <span class="v-pill ${tombRewLeft > 0 ? 'is-jade' : 'is-gold'}">战令 ${tombRewLeft}/${tombRewMax}</span>
          </div>
          <div class="v-row-item" style="margin:0 0 6px;">
            <span class="v-row-l"><span>封印进度 ${tomb.cleared || 0}/${tomb.total || 5} 重 · 每8h回1令（3日不打不亏）</span></span>
            <span class="v-pill is-red">永久剑攻 +${tomb.atk_bonus_pct || 0}%</span>
          </div>
          ${trialInfo.active ? `
            <div class="boss-king-core-box" style="margin:0 0 8px;display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;border-color:rgba(168,50,38,0.45);background:rgba(168,50,38,0.08);color:#7c1f17;">
              <span>⚔️ 正处于「无尽试炼」独立战线，不可同时挑战妖王</span>
              <span style="display:inline-flex;gap:5px;">
                <button type="button" class="btn-ink btn-xs is-primary" data-return-battle="1">切回试炼</button>
                <button type="button" class="btn-ink btn-xs" data-finish-trial="1">结束试炼</button>
              </span>
            </div>
          ` : ''}
          ${tombRewLeft <= 0 ? `<div class="xx-muted-txt" style="margin-bottom:8px;color:#7a4b16;">剑冢战令暂空（每 8 小时自动回复 1 枚，最多囤积 ${tombRewMax} 枚），当前挑战仅作试剑历练与破重。</div>` : ''}
          ${bosses.length ? `
            <div class="v-stepper" role="tablist" aria-label="剑冢五重封印">
              ${bosses.map((b) => {
                const isCur = b.unlocked && !b.cleared;
                const isSel = selBoss && Number(selBoss.layer) === Number(b.layer);
                const cls = `${b.cleared ? 'is-done' : isCur ? 'is-cur' : ''} ${isSel ? 'is-selected' : ''}`;
                return `
                  <button type="button" class="v-step ${cls}" data-select-tomb-layer="${b.layer}">
                    <span class="v-step-node">${b.cleared ? '✓' : b.unlocked ? '⚔' : b.layer}</span>
                    <span class="v-step-lbl">${b.layer}重</span>
                  </button>
                `;
              }).join('')}
            </div>
            ${bossHeroHtml}
          ` : '<div class="v-tile is-locked" style="align-items:center;"><span class="v-tile-stat is-muted">剑冢封印同步中</span></div>'}
        </section>
      `;
      return;
    }

    if (hubView === 'qi_yu') {
      body.innerHTML = `
        ${advBackBarHtml}
        <section class="web-core-card xx-card">
          <div class="v-card-head">
            <div class="v-card-title">${uiIcoBox('adventure', 'gold')}<span>山海奇遇</span></div>
            <span class="v-pill is-gold">奇遇令 ${advInfo.charges || 0}/${advInfo.max_charges || 5}</span>
          </div>
          <div class="v-row-item" style="margin-bottom:6px;">
            <span class="v-row-l"><span>今日已探奇遇</span></span>
            <strong class="web-num-gold">${fmtNum(advInfo.daily_done ?? advInfo.today_done ?? 0)} / ${fmtNum(advInfo.daily_max ?? advInfo.today_max ?? 10)}</strong>
          </div>
          <div class="v-row-item" style="margin-bottom:10px;">
            <span class="v-row-l"><span>累计历练奇遇</span></span>
            <strong>${fmtNum(advInfo.done || 0)} 桩</strong>
          </div>
          <div class="xx-muted-txt" style="margin-bottom:10px;">每小时自然凝结 1~2 枚奇遇令（每日上限 10 桩），探索水墨机缘赢取灵金、丹药与珍稀锻材。</div>
          <button type="button" class="btn-ink ${(advInfo.charges || 0) > 0 || advInfo.active ? 'is-primary' : ''}" style="width:100%;padding:8px 12px;" data-open-adventure="1" ${(advInfo.charges || 0) > 0 || advInfo.active ? '' : 'disabled'}>
            ${advInfo.active ? '继续当前奇遇' : (advInfo.charges || 0) > 0 ? '开启山海奇遇' : '奇遇令回复中'}
          </button>
        </section>
      `;
      return;
    }

    if (hubView === 'endless') {
      const blockedByBoss = Boolean(activeBattle);
      body.innerHTML = `
        ${advBackBarHtml}
        <section class="web-core-card xx-card">
          <div class="v-card-head">
            <div class="v-card-title">${uiIcoBox('trial', 'red')}<span>无尽试炼 · 30秒冲层</span></div>
            <span class="v-pill is-jade">永久剑攻 +${trialInfo.bonus_pct || 0}%</span>
          </div>
          ${blockedByBoss ? `
            <div class="boss-king-core-box" style="margin:0 0 8px;display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;border-color:rgba(168,50,38,0.45);background:rgba(168,50,38,0.08);color:#7c1f17;">
              <span>⚔️ 正处于剑冢第 ${activeBattle.layer} 重「${esc(activeBattle.name)}」独立战线，不可同时开启试炼</span>
              <span style="display:inline-flex;gap:5px;">
                <button type="button" class="btn-ink btn-xs is-primary" data-return-battle="1">切回剑冢</button>
                <button type="button" class="btn-ink btn-xs" data-retreat-boss="1">撤出妖王</button>
              </span>
            </div>
          ` : ''}
          <div class="v-row-item" style="margin-bottom:6px;">
            <span class="v-row-l"><span>历史最高斩杀</span></span>
            <strong class="web-num-red">${fmtNum(trialInfo.best_kills || 0)} 斩</strong>
          </div>
          <div class="v-row-item" style="margin-bottom:10px;">
            <span class="v-row-l"><span>累计试炼场次</span></span>
            <strong>${fmtNum(trialInfo.runs || 0)} 次</strong>
          </div>
          <div class="xx-muted-txt" style="margin-bottom:10px;">限时 30 秒迎战无尽妖潮，检验群攻清场极限，斩杀纪录越高永久剑攻增幅越强。</div>
          <button type="button" class="btn-ink ${blockedByBoss ? '' : 'is-primary'}" style="width:100%;padding:8px 12px;" data-start-trial="1" ${blockedByBoss ? 'disabled' : ''}>
            ${blockedByBoss ? '剑冢妖王激战中 · 不可同开' : (trialInfo.active ? '继续无尽试炼' : '开启 30秒 无尽试炼')}
          </button>
        </section>
      `;
      return;
    }

    // 默认 hubView === 'hunt'：山海猎妖（顶部 单刷/组队 + 双界地图 + 挂机策略 + 御剑心法）
    body.innerHTML = `
      ${advBackBarHtml}
      <section class="web-core-card xx-card">
        <div class="v-card-head">
          <div class="v-card-title">
            ${uiIcoBox('map', 'jade')}
            <span>山海猎妖 · ${advMode === 'squad' ? '玩家组队' : '单刷历练'}</span>
          </div>
          <span class="v-pill is-jade">${activeBattle ? `剑冢第${activeBattle.layer}重` : (squadActive ? `组队 ${squadMemberCount}/5` : esc(curAreaName))}</span>
        </div>
        ${huntTopModeBarHtml}
        ${advDualTabsHtml}
        ${huntModeBodyHtml}
      </section>
      ${renderCombatAiCardHtml(w)}
      ${mindCardHtml}
    `;
  }

  function renderSettingsDrawer(body) {
    const focusId = document.activeElement?.id || '';
    if (focusId === 'settings-rename-input' || focusId === 'settings-bind-email' || focusId === 'settings-bind-pw') return;
    const w = state.world;
    const v = state.view || {};
    const self = w.self || {};
    const ab = readAbility();
    const name = self.name || v.character || v.name || '无名剑修';
    const realm = w.ascension?.realm_name || realmByLevel(ab.lv);
    const accId = state.session?.account_id || state.session?.account || '';
    const boundEmail = String(state.session?.email || '');
    const isBound = Boolean(state.session?.bound && boundEmail);
    const offMode = String(w.xx?.offline_mode || 'wander');
    const offMeta = w.xx?.offline_modes_meta || {
      wander:   { id: 'wander',   name: '离线游历采掘', desc: '按当前日程推进，空闲时自动采掘灵草与灵金' },
      rest:     { id: 'rest',     name: '静候休整',     desc: '离线静候休整，自动恢复气血与剑意，不推进日程' },
    };
    const offModesList = ['wander', 'meditate', 'rest'].map((id) => offMeta[id] || { id, name: id, desc: '' });

    const activeOffObj = offModesList.find((m) => m.id === offMode) || offModesList[0];
    const shortOffLabel = { wander: '游历采掘', meditate: '闭关吐纳', rest: '静候养神' };

    body.innerHTML = `
      <section class="web-core-card">
        <div class="v-card-head">
          <div class="v-card-title">
            ${uiIcoBox('settings', 'ink')}
            <span>设置与道履</span>
          </div>
          <span class="v-pill">${accId ? esc(String(accId).slice(0, 8)) : '本地存档'}</span>
        </div>

        <div class="v2-zen-profile">
          <div class="v2-zen-seal-circle">${esc(String(name).slice(0, 1))}</div>
          <div class="v2-zen-id-meta">
            <div class="v2-zen-id-top">
              <strong>${esc(name)}</strong>
              <span class="realm-pill">${esc(realm)}</span>
            </div>
            <div class="v2-zen-id-sub">战力 <b class="web-num-gold">${fmtNum(ab.power)}</b></div>
          </div>
          <span class="v2-seal">一剑</span>
        </div>

        <div class="settings-rename-row" style="margin-bottom:8px;">
          <input type="text" id="settings-rename-input" class="settings-input" value="${esc(name)}" placeholder="新道号" maxlength="12">
          <button type="button" class="btn-ink is-primary" data-set-act="rename">改名</button>
        </div>

        <div class="v2-bind-box">
          <div class="v2-bind-head">
            <span class="v2-bind-title">账号与游客绑定</span>
            <span class="v2-bind-badge ${isBound ? 'is-bound' : ''}">${isBound ? '已绑定邮箱' : '游客存档'}</span>
          </div>
          ${isBound ? `
            <div class="v2-bind-desc">当前存档已永久绑定至邮箱，随时可用邮箱 + 密码跨设备登录：</div>
            <div class="v2-bind-email-val">${esc(boundEmail)}</div>
          ` : `
            <div class="v2-bind-desc">绑定邮箱即可保留全部修为、法宝与洞府进度（免验证码，即时生效）。</div>
            <div class="v2-bind-form">
              <input type="email" id="settings-bind-email" class="settings-input" placeholder="输入绑定邮箱（免验证码）" maxlength="120" autocomplete="email">
              <div class="v2-bind-row">
                <input type="password" id="settings-bind-pw" class="settings-input" placeholder="设置登录密码（至少6位）" minlength="6" maxlength="64" autocomplete="new-password">
                <button type="button" class="btn-ink is-primary" data-set-act="bind_guest">立即绑定</button>
              </div>
            </div>
          `}
        </div>

        <hero-wardrobe></hero-wardrobe>

        <div class="v2-zen-sec-title">离线策略（最高 24 时结算）</div>
        <div class="v2-zen-seg-3" role="radiogroup" aria-label="离线挂机策略">
          ${offModesList.map((m) => `
            <button type="button" class="v2-zen-seg-opt ${offMode === m.id ? 'is-active' : ''}" data-xx-offline-mode="${esc(m.id)}" aria-pressed="${offMode === m.id ? 'true' : 'false'}">
              ${esc(shortOffLabel[m.id] || m.name)}
            </button>
          `).join('')}
        </div>
        <div class="v2-zen-seg-desc">${esc(activeOffObj.desc || '')}</div>

        ${root.InkWeather?.settings()||''}
        <div class="v2-zen-sec-title">视图与轻量模式</div>
        <div class="web-mode-switch-box">
          <div class="web-mode-switch-meta">
            <strong>轻量手机竖屏版</strong>
            <small>小屏、平板或办公摸鱼更省电，进度互通，随时可切回大世界</small>
          </div>
          <a class="web-mode-switch-cta" href="./?mode=mobile" data-switch-mode="mobile">切轻量版</a>
        </div>

        <div class="v2-zen-sec-title">清心设置</div>
        <div class="v2-zen-rows">
          <div class="v2-zen-row">
            <span>剑鸣音效</span>
            <button type="button" class="settings-switch ${state.soundOn ? 'is-on' : ''}" data-set-act="toggle_sound" aria-pressed="${state.soundOn ? 'true' : 'false'}">
              <span>${state.soundOn ? '开' : '关'}</span>
            </button>
          </div>
          <div class="v2-zen-row">
            <span>战斗飘字</span>
            <button type="button" class="settings-switch ${state.showFloatText ? 'is-on' : ''}" data-set-act="toggle_float" aria-pressed="${state.showFloatText ? 'true' : 'false'}">
              <span>${state.showFloatText ? '开' : '关'}</span>
            </button>
          </div>
        </div>

        <div class="v2-zen-sec-title">存档与重温</div>
        <div class="v2-zen-pills">
          <button type="button" class="v2-zen-pill-btn" data-set-act="logout">切换账号</button>
          <button type="button" class="v2-zen-pill-btn" data-set-act="replay_intro">重温序章</button>
          <button type="button" class="v2-zen-pill-btn" data-set-act="replay_guide">新手引导</button>
          <button type="button" class="v2-zen-pill-btn" data-set-act="replay_draw">重温拔剑</button>
          <a class="v2-zen-pill-btn" href="./?mode=mobile" data-switch-mode="mobile">轻量手机版</a>
          <button type="button" class="v2-zen-pill-btn is-danger" data-set-act="fresh_reset">${state.confirmFreshReset ? '确认重开(清进度)' : '重开新号'}</button>
        </div>
      </section>

      <section class="web-core-card">
        <div class="v-card-head">
          <div class="v-card-title">
            ${uiIcoBox('check', 'ink')}
            <span>快捷键</span>
          </div>
          <span class="v-pill is-red">Esc 解锁/老板键</span>
        </div>

        <div class="v-key-grid">
          <div class="v-key-item"><kbd>左键点怪</kbd><span>锁敌连放</span></div>
          <div class="v-key-item"><kbd>Tab</kbd><span>切换锁定</span></div>
          <div class="v-key-item"><kbd>WASD</kbd><span>御剑移动</span></div>
          <div class="v-key-item"><kbd>右键/点地</kbd><span>寻路走位</span></div>
          <div class="v-key-item"><kbd>空格</kbd><span>挥剑斩妖</span></div>
          <div class="v-key-item"><kbd>Q / E</kbd><span>绝技/万剑</span></div>
          <div class="v-key-item"><kbd>R</kbd><span>自动御敌</span></div>
          <div class="v-key-item"><kbd>1 ~ 7</kbd><span>切换卷宗</span></div>
          <div class="v-key-item"><kbd>H</kbd><span>隐/显UI</span></div>
          <div class="v-key-item is-accent"><kbd>Esc</kbd><span>解锁/老板键</span></div>
        </div>
      </section>
    `;
  }

  function renderSectDrawer(body) {
    const focusId = document.activeElement?.id || '';
    if (
      focusId === 'web-sect-create-name'
      || focusId === 'web-sect-create-motto'
      || focusId.startsWith('web-sect-cfg-')
    ) return;
    const w = state.world || {};
    const sc = w.sect || {};
    const mySect = sc.my_sect || null;
    const joined = Boolean(sc.joined && mySect);
    const contrib = Number(sc.contrib || 0);
    const totalContrib = Number(sc.total_contrib || 0);
    const bonuses = sc.bonuses || {};
    const catalog = Array.isArray(sc.sects_catalog) ? sc.sects_catalog : [];
    const schoolsCatalog = Array.isArray(sc.schools_catalog) ? sc.schools_catalog : [];
    const realmOptions = Array.isArray(sc.realm_options) ? sc.realm_options : [{ stage: 0, name: '不限境界' }];
    const gold = Number(state.view?.currencies?.gold ?? w.growth?.gold ?? w.self?.gold ?? 0);
    const createCost = Number(sc.create_gold_cost || 5000);
    const viewMode = (joined && state.sectView === 'catalog') ? 'catalog' : (joined ? 'mine' : 'catalog');
    state.sectView = viewMode;
    if (!state.sectCreateSchool && schoolsCatalog.length) state.sectCreateSchool = schoolsCatalog[0].id;

    const gongfaHintHtml = `
      <div class="gf-sect-hint">
        <span>镇宗主修功法与宗门基础心法（本宗贡献 ${fmtNum(contrib)}）已整合至【修行 → 功法】研习</span>
        <button type="button" class="btn-ink btn-xs is-primary" data-go-gongfa="1">前往功法 ›</button>
      </div>
    `;

    if (joined && viewMode === 'mine') {
      const halls = Array.isArray(mySect.halls) ? mySect.halls : [];
      const members = Array.isArray(mySect.members) ? mySect.members : [];
      const apps = Array.isArray(mySect.applications) ? mySect.applications : [];
      const mySchool = mySect.school || null;
      const isMaster = Boolean(mySect.is_master || mySect.is_founder);
      const canManage = Boolean(mySect.can_manage || isMaster);
      const soleMaster = isMaster && !mySect.is_preset && members.length <= 1;
      const leaveLbl = state.confirmSectLeave
        ? (soleMaster ? '确认解散归隐' : '确认退宗(清贡献)')
        : (soleMaster ? '解散归隐' : '退宗归隐');

      body.innerHTML = `
        <section class="web-core-card">
          <div class="v-card-head">
            <div class="v-card-title">
              <span class="sect-chop is-sm is-${esc(mySect.tone || 'jade')}" aria-hidden="true">${esc(mySect.glyph || '宗')}</span>
              <span>${esc(mySect.name)} · Lv.${Number(mySect.level || 1)}</span>
            </div>
            <div style="display:flex;gap:4px;">
              <button type="button" class="btn-ink btn-xs" data-sect-view="catalog">诸宗名录</button>
              <button type="button" class="btn-ink btn-xs is-danger" data-sect-leave="1">退宗</button>
            </div>
          </div>

          <div class="sect-hero-banner">
            <div class="sect-chop is-${esc(mySect.tone || 'jade')}">${esc(mySect.glyph || '宗')}</div>
            <div class="sect-hero-meta">
              <div class="sect-hero-top">
                <strong>${esc(mySect.name)}</strong>
                <span class="v-pill ${isMaster ? 'is-red' : 'is-jade'}">${esc(mySect.my_rank || '外门弟子')}</span>
                <span class="v-pill">${Number(mySect.member_count || 0)}/${Number(mySect.max_members || 60)}人</span>
              </div>
              <div class="sect-hero-motto">「${esc(mySect.motto || '剑心通明，共证长生')}」</div>
              <div class="sect-hero-stats">
                <span class="v-pill is-gold">宗门底蕴 ${fmtNum(mySect.exp || 0)}</span>
                <span class="v-pill">本宗贡献 ${fmtNum(contrib)} (累${fmtNum(totalContrib)})</span>
                <span class="v-pill">${esc(mySect.min_realm_name || '不限境界')} · ${mySect.require_approval ? '需审批' : '自由加入'}</span>
              </div>
            </div>
          </div>

          ${mySchool ? `
            <div class="sect-school-banner">
              <div class="sect-school-left">
                <span class="sect-chop is-sm is-${esc(mySchool.tone || 'jade')}">${esc(mySchool.glyph || '诀')}</span>
                <div class="sect-school-meta">
                  <strong>镇宗主修 · ${esc(mySchool.name)} Lv.${Number(mySchool.lv || 0)}/${Number(mySchool.max_lv || 10)}</strong>
                  <small>${esc(mySchool.active_bonus_text || mySchool.summary || '')}</small>
                </div>
              </div>
              <button type="button" class="btn-ink btn-xs is-primary" data-go-gongfa="1">去研习 ›</button>
            </div>
          ` : ''}

          <div class="sect-bonus-strip">
            <span>当前总加持：修炼 +${Number(bonuses.cult_exp_pct || 0)}%</span>
            <span>· 攻击 +${Number(bonuses.atk_pct || 0)}%</span>
            <span>· 气血 +${Number(bonuses.hp_pct || 0)}%</span>
            <span>· 防御 +${Number(bonuses.def_pct || 0)}%</span>
            <span>· 百艺 +${Number(bonuses.life_speed_pct || 0)}%</span>
          </div>

          ${canManage ? `
            <div class="sect-gov-box">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <strong style="font-size:12px;color:#241e16;">宗门治理 · ${isMaster ? '宗主权限' : '副宗主权限'}${apps.length ? `（${apps.length} 份待审拜山帖）` : ''}</strong>
                ${isMaster ? `<button type="button" class="btn-ink btn-xs" data-sect-toggle-gov="1">${state.sectGovOpen ? '收起规制 ▴' : '设置门槛与主修 ▾'}</button>` : ''}
              </div>
              ${apps.length ? `
                <div style="display:flex;flex-direction:column;gap:5px;">
                  ${apps.map((a) => `
                    <div class="sect-app-row">
                      <div>
                        <strong>${esc(a.name || '散修')}</strong>
                        <span style="color:#6d6355;font-size:10.5px;margin-left:5px;">${esc(a.realm_name || '')} · 战 ${fmtNum(a.power || 0)}</span>
                      </div>
                      <div style="display:flex;gap:4px;">
                        <button type="button" class="btn-ink btn-xs is-primary" data-sect-app-ok="${esc(a.account_id)}">准入</button>
                        <button type="button" class="btn-ink btn-xs" data-sect-app-no="${esc(a.account_id)}">婉拒</button>
                      </div>
                    </div>
                  `).join('')}
                </div>
              ` : `<div style="font-size:11px;color:#74695a;">当前暂无待审拜山帖。可在下方同门录直接任免职务、禅让或逐出弟子。</div>`}
              ${isMaster && state.sectGovOpen ? `
                <div class="sect-gov-grid">
                  <label class="sect-gov-field">
                    <span>最低入宗境界</span>
                    <select id="web-sect-cfg-realm">
                      ${realmOptions.map((r) => `<option value="${r.stage}" ${Number(mySect.min_realm_stage || 0) === Number(r.stage) ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}
                    </select>
                  </label>
                  <label class="sect-gov-field">
                    <span>最低入宗战力</span>
                    <select id="web-sect-cfg-power">
                      ${[0, 3000, 10000, 30000, 80000, 200000].map((pw) => `<option value="${pw}" ${Number(mySect.min_power || 0) === pw ? 'selected' : ''}>${pw === 0 ? '不限战力' : `战力 ≥ ${fmtNum(pw)}`}</option>`).join('')}
                    </select>
                  </label>
                  <label class="sect-gov-field">
                    <span>招收审批方式</span>
                    <select id="web-sect-cfg-approval">
                      <option value="0" ${!mySect.require_approval ? 'selected' : ''}>达标即可自由加入</option>
                      <option value="1" ${mySect.require_approval ? 'selected' : ''}>需宗主/副宗主审批</option>
                    </select>
                  </label>
                  <label class="sect-gov-field">
                    <span>镇宗主修（改换耗 ${Number(mySect.school_switch_exp || 500)} 底蕴）</span>
                    <select id="web-sect-cfg-school">
                      ${schoolsCatalog.map((scItem) => `<option value="${esc(scItem.id)}" ${mySchool?.id === scItem.id ? 'selected' : ''}>${esc(scItem.name)} (${esc(scItem.tag)})</option>`).join('')}
                    </select>
                  </label>
                </div>
                <div style="display:flex;gap:6px;align-items:center;">
                  <input type="text" id="web-sect-cfg-motto" maxlength="32" value="${esc(mySect.motto || '')}" placeholder="宗门宗旨宣言" style="flex:1;padding:5px 7px;border-radius:5px;border:1px solid rgba(160,140,108,0.48);background:#fffdf8;font-size:11.5px;">
                  <button type="button" class="btn-ink btn-xs is-primary" data-sect-save-gov="1">保存规制</button>
                </div>
              ` : ''}
            </div>
          ` : ''}

          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0;padding:7px 9px;border-radius:6px;background:rgba(250,245,233,0.92);border:1px solid rgba(155,108,30,0.32);">
            <div style="font-size:11.5px;min-width:0;">
              <strong>每日宗门俸禄</strong>
              <div style="font-size:10.5px;color:#665c4f;">灵金 +${fmtNum(mySect.salary_gold || 0)} · 贡献 +${fmtNum(mySect.salary_contrib || 0)}</div>
            </div>
            <button type="button" class="btn-ink btn-xs ${mySect.salary_claimed ? '' : 'is-primary'}" data-sect-salary="1" ${mySect.salary_claimed ? 'disabled' : ''}>
              ${mySect.salary_claimed ? '今日已领' : '领取俸禄'}
            </button>
          </div>

          <div class="v2-zen-sec-title" style="margin-top:2px;">灵金捐献（每档每日限 1 次）</div>
          <div class="sect-donate-row is-2col">
            <button type="button" class="sect-donate-btn ${sc.donate_gold_sm_done ? 'is-done' : ''}" data-sect-donate="gold_sm" ${sc.donate_gold_sm_done ? 'disabled' : ''}>
              <strong>500 灵金</strong>
              <small>${sc.donate_gold_sm_done ? '今日已捐' : '底蕴/贡献 +50'}</small>
            </button>
            <button type="button" class="sect-donate-btn ${sc.donate_gold_lg_done ? 'is-done' : ''}" data-sect-donate="gold_lg" ${sc.donate_gold_lg_done ? 'disabled' : ''}>
              <strong>2,000 灵金</strong>
              <small>${sc.donate_gold_lg_done ? '今日已捐' : '底蕴/贡献 +220'}</small>
            </button>
          </div>

          ${sc.collect_order ? (() => {
            const co = sc.collect_order;
            const qList = Array.isArray(co.qualities) ? co.qualities.filter((q) => Number(q.owned || 0) > 0 || q.quality === 'common') : [];
            const sectItemArt = root.SongUiV2?.itemArtHtml
              ? root.SongUiV2.itemArtHtml(co.item_id, co.item_name, { size: 'sm', station: co.cat })
              : (root.SongUiV2?.craftEmblemSvg ? root.SongUiV2.craftEmblemSvg(co.cat, co.item_name, co.item_id) : '');
            return `
              <div class="v2-zen-sec-title" style="margin-top:2px;">宗门征集令（不限次 · 交一次刷新一次 · 按品质加倍贡献）</div>
              <div class="sect-collect-box">
                <div class="sect-collect-head">
                  <div class="sect-collect-item">
                    ${sectItemArt}
                    <div class="sect-collect-meta">
                      <strong>征集「${esc(co.item_name)}」×${co.qty}</strong>
                      <small>${co.tier}阶·${esc(co.cat_label)} · 未锁定持有 ${fmtNum(co.total_owned || 0)}</small>
                    </div>
                  </div>
                  <div style="display:flex;gap:4px;flex-shrink:0;">
                    <button type="button" class="btn-ink btn-xs ${co.can_submit_any ? 'is-primary' : ''}" data-sect-collect-submit="auto" ${co.can_submit_any ? '' : 'disabled'}>交低品</button>
                    <button type="button" class="btn-ink btn-xs" data-sect-collect-reroll="1" ${Number(co.reroll_left || 0) > 0 ? '' : 'disabled'}>换一批(${Number(co.reroll_left || 0)})</button>
                  </div>
                </div>
                <div class="sect-collect-quals">
                  ${qList.map((q) => `
                    <button type="button" class="sect-qual-chip ${q.can_submit ? 'is-ready' : ''}" data-sect-collect-submit="${esc(q.quality)}" ${q.can_submit ? '' : 'disabled'}>
                      <span style="color:${esc(q.color || '#333')}">${esc(q.quality_name)}</span>
                      <span>${q.owned}/${co.qty}</span>
                      <small>+${q.contrib}贡</small>
                    </button>
                  `).join('')}
                </div>
              </div>
            `;
          })() : ''}

          <div class="v2-zen-sec-title">宗门灵殿（全宗共建共享）</div>
          <div class="sect-grid-2">
            ${halls.map((h) => {
              const maxed = Number(h.lv || 1) >= Number(h.max_lv || 10);
              const canUp = Boolean(h.can_upgrade);
              return `
                <div class="sect-hall-card">
                  <div class="sect-item-head">
                    <span class="sect-chop is-sm is-${esc(h.tone || 'jade')}">${esc(h.glyph || '殿')}</span>
                    <div class="sect-item-meta">
                      <strong>${esc(h.name)} Lv.${Number(h.lv || 1)}/${Number(h.max_lv || 10)}</strong>
                      <small>当前 +${Number(h.bonus_pct || 0)}%</small>
                    </div>
                  </div>
                  <div class="sect-item-desc">${esc(h.desc || '')}</div>
                  <button type="button" class="btn-ink btn-xs ${canUp ? 'is-primary' : ''}" data-sect-up-hall="${esc(h.id)}" ${canUp ? '' : 'disabled'}>
                    ${maxed ? '灵殿满级' : `修缮升级（${fmtNum(h.upgrade_exp || 0)} 底蕴）`}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
          ${gongfaHintHtml}
        </section>

        <section class="web-core-card">
          <div class="v-card-head">
            <div class="v-card-title"><span>同门弟子录${canManage ? ' · 任免与禅让' : ''}</span></div>
            <span class="v-pill">共 ${members.length} 人</span>
          </div>
          <div class="sect-member-list">
            ${members.length ? members.map((m) => {
              const mId = String(m.account_id || '');
              const mRole = String(m.role || 'member');
              const roleTone = mRole === 'master' ? 'is-red' : (mRole === 'vice' ? 'is-gold' : (mRole === 'elder' ? 'is-jade' : ''));
              const canKick = !m.is_self && ((isMaster) || (mySect.my_role === 'vice' && (mRole === 'elder' || mRole === 'member')));
              const confirmKick = state.confirmSectKickId === mId;
              const confirmTrans = state.confirmSectTransferId === mId;
              return `
                <div class="sect-member-row-v2">
                  <div class="sect-member-main">
                    <div class="sect-member-left">
                      <span class="v-pill ${roleTone}" style="font-size:10px;padding:1px 5px;">${esc(m.rank || '外门弟子')}</span>
                      <strong>${esc(m.name || '道友')}${m.is_self ? ' (我)' : ''}</strong>
                      <span style="color:#6d6457;font-size:10.5px;">${esc(m.realm_name || '')}</span>
                    </div>
                    <div class="sect-member-right">
                      <span>战 ${fmtNum(m.power || 0)}</span>
                      <span>贡 ${fmtNum(m.total_contrib || 0)}</span>
                    </div>
                  </div>
                  ${(isMaster && !m.is_self) || canKick ? `
                    <div class="sect-mem-ops">
                      ${isMaster && !m.is_self ? `
                        ${mRole !== 'vice' ? `<button type="button" class="btn-ink btn-xs" data-sect-role="vice" data-sect-target="${esc(mId)}">升副宗</button>` : ''}
                        ${mRole !== 'elder' ? `<button type="button" class="btn-ink btn-xs" data-sect-role="elder" data-sect-target="${esc(mId)}">任长老</button>` : ''}
                        ${mRole !== 'member' ? `<button type="button" class="btn-ink btn-xs" data-sect-role="member" data-sect-target="${esc(mId)}">降弟子</button>` : ''}
                        <button type="button" class="btn-ink btn-xs ${confirmTrans ? 'is-danger' : ''}" data-sect-transfer="${esc(mId)}">${confirmTrans ? '确认禅让宗主' : '禅让宗主'}</button>
                      ` : ''}
                      ${canKick ? `<button type="button" class="btn-ink btn-xs is-danger" data-sect-kick="${esc(mId)}">${confirmKick ? '确认逐出' : '逐出'}</button>` : ''}
                    </div>
                  ` : ''}
                </div>
              `;
            }).join('') : '<div class="lb-empty">暂无同门记录</div>'}
          </div>
        </section>
      `;
      return;
    }

    body.innerHTML = `
      <section class="web-core-card">
        <div class="v-card-head">
          <div class="v-card-title">
            <span class="sect-chop is-sm is-jade" aria-hidden="true">宗</span>
            <span>山海仙门 · 择宗拜师（点击宗名看功法与门槛）</span>
          </div>
          ${joined ? `<button type="button" class="btn-ink btn-xs is-primary" data-sect-view="mine">返回本宗</button>` : `<span class="v-pill">散修自由身</span>`}
        </div>

        <div class="sect-catalog-grid">
          ${catalog.map((s) => {
            const expanded = state.sectPreviewId === s.id;
            const scInfo = s.school || {};
            const hallsSum = Array.isArray(s.halls_summary) ? s.halls_summary : [];
            let btnHtml = '';
            if (s.is_mine) {
              btnHtml = `<button type="button" class="btn-ink btn-xs" disabled>已在本宗</button>`;
            } else if (s.my_applied) {
              btnHtml = `<button type="button" class="btn-ink btn-xs is-danger" data-sect-cancel-apply="${esc(s.id)}">撤回申请</button>`;
            } else if (!s.meets_req) {
              btnHtml = `<button type="button" class="btn-ink btn-xs" disabled title="${esc(s.req_fail_reason || '未达门槛')}">未达门槛</button>`;
            } else {
              btnHtml = `<button type="button" class="btn-ink btn-xs is-primary" data-sect-join="${esc(s.id)}">${s.require_approval ? '申请拜入' : '拜入宗门'}</button>`;
            }
            return `
              <div class="sect-cat-wrap ${s.is_mine ? 'is-mine' : ''}">
                <div class="sect-cat-card">
                  <span class="sect-chop is-sm is-${esc(s.tone || 'jade')}">${esc(s.glyph || '宗')}</span>
                  <div class="sect-cat-info sect-cat-clickable" data-sect-preview="${esc(s.id)}">
                    <div class="sect-cat-top">
                      <strong>${esc(s.name)} ${expanded ? '▴' : '▾'}</strong>
                      <span class="v-pill">Lv.${Number(s.level || 1)}</span>
                      <span class="v-pill is-jade">${esc(scInfo.name || s.tag || '仙门')}</span>
                      ${s.require_approval ? `<span class="v-pill is-gold">需审批</span>` : ''}
                    </div>
                    <div class="sect-cat-sub">${esc(scInfo.summary || s.motto || '')}</div>
                    <div class="sect-cat-sub">弟子 ${Number(s.member_count || 0)}/${Number(s.max_members || 60)} · 门槛 ${esc(s.min_realm_name || '不限')}${s.min_power > 0 ? ` / 战≥${fmtNum(s.min_power)}` : ''}</div>
                  </div>
                  ${btnHtml}
                </div>
                ${expanded ? `
                  <div class="sect-cat-detail">
                    <div class="sect-cat-detail-school">
                      <span class="sect-chop is-sm is-${esc(scInfo.tone || 'jade')}">${esc(scInfo.glyph || '诀')}</span>
                      <div>
                        <strong>镇宗主修：${esc(scInfo.name || '宗门绝学')}（${esc(scInfo.tag || '')}）</strong>
                        <div>${esc(scInfo.summary || '')} · ${esc(scInfo.desc || '')}</div>
                      </div>
                    </div>
                    <div class="sect-cat-detail-halls">
                      ${hallsSum.map((h) => `<span class="v-pill">${esc(h.name)} Lv.${h.lv} (+${h.bonus_pct}%)</span>`).join('')}
                    </div>
                    <div class="sect-cat-detail-meta">
                      <span>宗主：${esc(s.founder_name || '创派祖师')}</span>
                      <span>· 门槛：${esc(s.min_realm_name || '不限境界')}${s.min_power > 0 ? ` / 战力≥${fmtNum(s.min_power)}` : ''}</span>
                      <span>· 方式：${s.require_approval ? '需宗主/副宗主审批' : '达标直接加入'}</span>
                    </div>
                    <div style="color:#6d6150;">「${esc(s.motto || '')}」${!s.meets_req && s.req_fail_reason ? ` · <strong style="color:#a82d20;">${esc(s.req_fail_reason)}</strong>` : ''}</div>
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>

        <div class="sect-create-box">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <strong style="font-size:12.5px;color:#1e1a15;">开宗立派 · 自创仙门（择定本宗镇宗主修）</strong>
            <span class="v-pill ${gold >= createCost ? 'is-gold' : 'is-red'}">需 ${fmtNum(createCost)} 灵金</span>
          </div>
          <div class="sect-school-picker">
            ${schoolsCatalog.map((scItem) => `
              <button type="button" class="sect-school-pick-btn ${state.sectCreateSchool === scItem.id ? 'is-active' : ''}" data-sect-pick-school="${esc(scItem.id)}">
                <strong>${esc(scItem.name)} · ${esc(scItem.tag)}</strong>
                <small>${esc(scItem.summary)}</small>
              </button>
            `).join('')}
          </div>
          <div class="sect-create-row">
            <input type="text" id="web-sect-create-name" maxlength="8" placeholder="输入宗门名号（2~8字，如：太白剑宗）">
          </div>
          <div class="sect-create-row">
            <input type="text" id="web-sect-create-motto" maxlength="32" placeholder="宗门宗旨（可选）">
            <button type="button" class="btn-ink btn-xs is-primary" data-sect-create="1" ${gold >= createCost ? '' : 'disabled'}>开宗立派</button>
          </div>
        </div>
        ${gongfaHintHtml}
      </section>
    `;
  }

  function renderMessagesDrawer(body) {
    const w = state.world || {};
    const xx = w.xx || {};
    const curTab = ['guide', 'logs', 'server', 'chat'].includes(state.pcMsgTab) ? state.pcMsgTab : 'guide';
    state.pcMsgTab = curTab;
    const bt = xx.breakthrough || {};
    const g8 = xx.guide8 || null;
    const curStep = g8?.current_step || null;
    const logs = Array.isArray(w.logs) ? w.logs.slice(-24).reverse() : [];
    const hall = Array.isArray(xx.divine_hall) ? xx.divine_hall : [];
    const myHeavenly = [
      ...(Array.isArray(w.bag) ? w.bag : []),
      ...Object.values(w.worn || {}),
    ].filter((it) => it && it.quality === 'heavenly');
    const chatList = Array.isArray(w.world_chat) ? w.world_chat.slice(-24) : [];

    const classifyLog = (txt) => {
      if (/渡劫|破境|晋升|突破|吐纳诀/.test(txt)) return ['突破', 'is-red'];
      if (/掉落|神兵|天地级|仙品|内丹|宝箱|奇珍/.test(txt)) return ['奇珍', 'is-gold'];
      if (/铸剑|熔炉|归炉|淬炼|本命/.test(txt)) return ['铸剑', 'is-gold'];
      if (/宗门|俸禄|捐献|研习|护道/.test(txt)) return ['宗门', ''];
      return ['动态', 'is-ink'];
    };

    let paneHtml = '';
    if (curTab === 'guide') {
      const bgPts = Number(xx.bagua?.points_avail || 0);
      const todos = [
        {
          label: bt.can_tribulation ? '渡劫破境就绪' : (bt.can_break_layer ? '服丹晋阶就绪' : '境界破境'),
          val: bt.can_tribulation || bt.can_break_layer ? '立即破境 ›' : `${bt.realm_name || '炼体'} ›`,
          hot: Boolean(bt.can_break_layer || bt.can_tribulation),
          jump: 'cultivate:realm',
        },
        {
          label: '太极八卦剑盘',
          val: bgPts > 0 ? `余 ${bgPts} 卦点 ›` : '查看卦盘 ›',
          hot: bgPts > 0 || !xx.bagua?.polarity,
          jump: 'cultivate:elements',
        },
        {
          label: '功法与宗门心法',
          val: bt.cult_art_can_up ? '可参悟升级 ›' : '查看功法 ›',
          hot: Boolean(bt.cult_art_can_up),
          jump: 'cultivate:gongfa',
        },
        {
          label: '洞府采炼日程',
          val: `${String(xx.schedule?.label || '静室吐纳').slice(0, 7)} ›`,
          hot: false,
          jump: 'dongfu:schedule',
        },
      ];
      paneHtml = `
        <section class="web-core-card">
          <div class="v-card-head">
            <div class="v-card-title"><span>问道引导与当前目标</span></div>
            <span class="v-pill is-jade">${g8 && g8.active ? `八步入门 ${g8.completed_count || 0}/8` : '自由问道'}</span>
          </div>
          ${g8 && g8.active && curStep ? `
            <div class="gf-card is-hero" style="margin-bottom:8px;">
              <div class="gf-icon-col">
                <div class="gf-seal-box is-jade" aria-hidden="true">引<span class="gf-lv-badge">${(g8.completed_count || 0) + 1}/8</span></div>
              </div>
              <div class="gf-body-col">
                <div class="gf-head">
                  <strong class="gf-title">${esc(curStep.title || '问道指引')}</strong>
                  ${curStep.reward_text ? `<span class="v-pill is-gold">${esc(curStep.reward_text)}</span>` : ''}
                </div>
                <div class="gf-desc">${esc(curStep.desc || '循序渐进掌握洞府采炼、御剑斩妖与破境之道。')}</div>
                <div class="gf-foot">
                  <span class="gf-meta-txt">${curStep.can_claim ? '目标已达成，可领赏' : '进行中'}</span>
                  <button type="button" class="btn-ink btn-xs is-primary" data-pc-msg-guide-go="1">${curStep.can_claim ? '立即领赏' : '前往指引 ›'}</button>
                </div>
              </div>
            </div>
          ` : '<div style="font-size:11.5px;color:#6c6152;margin-bottom:8px;">新手八步引导已完成，当前可自由御剑历练、参悟功法与开炉精铸。</div>'}
          <div class="msg-todo-grid">
            ${todos.map((t) => `
              <button type="button" class="msg-todo-card ${t.hot ? 'is-hot' : ''}" data-pc-msg-jump="${esc(t.jump)}">
                <strong>${esc(t.label)}</strong>
                <span style="color:${t.hot ? '#a83226' : '#255d4f'};font-weight:800;">${esc(t.val)}</span>
              </button>
            `).join('')}
          </div>
        </section>
      `;
    } else if (curTab === 'logs') {
      paneHtml = `
        <section class="web-core-card">
          <div class="v-card-head">
            <div class="v-card-title"><span>近期个人修行动态</span></div>
            <span class="v-pill">${logs.length} 条</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:5px;max-height:480px;overflow-y:auto;">
            ${logs.length ? logs.map((line) => {
              const s = String(line || '');
              const [tag, cls] = classifyLog(s);
              return `<div class="msg-log-item"><span class="msg-log-tag ${cls}">${tag}</span><span>${esc(s)}</span></div>`;
            }).join('') : '<div class="lb-empty">初临青云，静候剑缘。</div>'}
          </div>
        </section>
      `;
    } else if (curTab === 'server') {
      paneHtml = `
        <section class="web-core-card">
          <div class="v-card-head">
            <div class="v-card-title"><span>全服仙讯 · 山海神兵出世录</span></div>
            <span class="v-pill is-gold">共 ${hall.length} 件</span>
          </div>
          ${myHeavenly.length ? `
            <div style="margin-bottom:8px;padding:7px 9px;border-radius:6px;background:rgba(168,32,26,0.08);border:1px solid rgba(168,32,26,0.24);font-size:11.5px;">
              <strong style="color:#8f2419;">我的天地级神兵（可镌刻全服唯一名号）：</strong>
              ${myHeavenly.map((it) => `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:5px;">
                  <span>【天地级】<b>${esc(it.name)}</b>（评分 ${fmtNum(it.score)}）</span>
                  <button type="button" class="btn-ink btn-xs is-primary" data-rename-divine="${esc(it.id)}" data-cur-name="${esc(it.name)}">铭名</button>
                </div>
              `).join('')}
            </div>
          ` : ''}
          <div class="divine-hall-list">
            ${hall.length ? hall.map((h, i) => `
              <div class="divine-hall-row ${h.quality === 'heavenly' ? 'is-heavenly' : ''}">
                <div class="divine-hall-meta">
                  <strong>#${i + 1} 【${esc(h.tier)}】${esc(h.unique_name)} <small style="color:#8a611c;">(${esc(h.slot)})</small></strong>
                  <small>铸造者法号：<b>${esc(h.crafted_by)}</b> · 攻${h.atk}/防${h.def}/血${h.hp}</small>
                </div>
                <span class="v-pill ${h.quality === 'heavenly' ? 'is-red' : 'is-gold'}">${fmtNum(h.score)}</span>
              </div>
            `).join('') : '<div class="lb-empty">尚无道友铸成仙品或天地级神兵，可前往【洞府 → 开炉】投入灵引冲刺天地级！</div>'}
          </div>
        </section>
      `;
    } else {
      paneHtml = `
        <section class="web-core-card">
          <div class="v-card-head">
            <div class="v-card-title"><span>同城传音 · 在线 ${Math.max(1, Number(w.online_count || 1))} 人</span></div>
            <div style="display:flex;gap:4px;">
              <button type="button" class="btn-ink btn-xs" data-world-emote="bow">拱手</button>
              <button type="button" class="btn-ink btn-xs" data-world-emote="greet">问好</button>
              <button type="button" class="btn-ink btn-xs" data-world-emote="duel">切磋</button>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:5px;max-height:380px;overflow-y:auto;margin-bottom:8px;">
            ${chatList.length ? chatList.map((m) => `
              <div class="msg-log-item"><span class="msg-log-tag">传音</span><span><b>${esc(m.name || '道友')}</b>：${esc(m.text || '')}</span></div>
            `).join('') : '<div class="lb-empty">暂无人传音，可拱手问好或于左下传音框发言。</div>'}
          </div>
          <div style="font-size:11px;color:#786f62;text-align:center;">可直接点击上方互动，或在左下角「同城传音」栏实时发言。</div>
        </section>
      `;
    }

    body.innerHTML = `
      <div class="msg-tabs-4" role="tablist" aria-label="仙途消息频道">
        <button type="button" class="msg-tab-btn ${curTab === 'guide' ? 'is-active' : ''}" data-pc-msg-tab="guide" role="tab" aria-selected="${curTab === 'guide'}">引导</button>
        <button type="button" class="msg-tab-btn ${curTab === 'logs' ? 'is-active' : ''}" data-pc-msg-tab="logs" role="tab" aria-selected="${curTab === 'logs'}">动态</button>
        <button type="button" class="msg-tab-btn ${curTab === 'server' ? 'is-active' : ''}" data-pc-msg-tab="server" role="tab" aria-selected="${curTab === 'server'}">全服</button>
        <button type="button" class="msg-tab-btn ${curTab === 'chat' ? 'is-active' : ''}" data-pc-msg-tab="chat" role="tab" aria-selected="${curTab === 'chat'}">传音</button>
      </div>
      ${paneHtml}
    `;
  }

  function renderRankDrawer(body) {
    const w = state.world || {};
    const lb = w.leaderboards || {};
    const tabs = [
      { id: 'realm',  label: '境界榜' },
      { id: 'power',  label: '战力榜' },
      { id: 'divine', label: '神兵榜' },
      { id: 'life',   label: '百艺榜' },
      { id: 'sect',   label: '宗门榜' },
    ];
    const curTab = tabs.some((t) => t.id === state.lbTab) ? state.lbTab : 'realm';
    state.lbTab = curTab;
    const board = lb[curTab] || { rows: [], my_rank: 0, total: 0 };
    const rows = Array.isArray(board.rows) ? board.rows : [];

    const renderRow = (r) => {
      const rank = Number(r.rank || 0);
      const medalCls = rank === 1 ? 'is-top1' : rank === 2 ? 'is-top2' : rank === 3 ? 'is-top3' : '';
      if (curTab === 'divine') {
        const tierLabel = r.tier_cn || (r.tier === 'tiandi' ? '天地级' : '仙品');
        return `
          <div class="lb-row">
            <span class="lb-rank-medal ${medalCls}">${rank}</span>
            <div class="lb-row-main">
              <div class="lb-row-top">
                <strong>${esc(r.item_name || '无名神兵')}</strong>
                <span class="v-pill ${r.tier === 'tiandi' ? 'is-red' : 'is-gold'}" style="font-size:10px;">${esc(tierLabel)}</span>
              </div>
              <div class="lb-row-sub">铭刻法号：${esc(r.maker_name || '佚名')} · ${esc(r.stat_line || r.cat_cn || '精铸器物')}</div>
            </div>
            <div class="lb-row-val">
              <strong>${fmtNum(r.score || 0)}</strong>
              <small>器韵评分</small>
            </div>
          </div>
        `;
      }
      if (curTab === 'sect') {
        return `
          <div class="lb-row ${r.is_self ? 'is-self' : ''}">
            <span class="lb-rank-medal ${medalCls}">${rank}</span>
            <span class="sect-chop is-sm is-${esc(r.tone || 'jade')}">${esc(r.glyph || '宗')}</span>
            <div class="lb-row-main">
              <div class="lb-row-top">
                <strong>${esc(r.name || '仙门')}</strong>
                <span class="v-pill" style="font-size:10px;">Lv.${Number(r.level || 1)}</span>
                ${r.is_self ? '<span class="v-pill is-jade" style="font-size:10px;">本宗</span>' : ''}
              </div>
              <div class="lb-row-sub">宗主 ${esc(r.founder_name || '祖师')} · 弟子 ${Number(r.member_count || 0)}人 · 底蕴 ${fmtNum(r.exp || 0)}</div>
            </div>
            <div class="lb-row-val">
              <strong>${fmtNum(r.total_power || 0)}</strong>
              <small>全宗战力</small>
            </div>
          </div>
        `;
      }
      const primaryVal = curTab === 'realm'
        ? esc(r.realm_name || '炼体·一层')
        : curTab === 'life'
          ? `总级 ${Number(r.life_total || 9)}`
          : fmtNum(r.power || 0);
      const subVal = curTab === 'realm'
        ? `战力 ${fmtNum(r.power || 0)}`
        : curTab === 'life'
          ? esc(r.best_skill || '九艺修习')
          : esc(r.realm_name || '');
      return `
        <div class="lb-row ${r.is_self ? 'is-self' : ''}">
          <span class="lb-rank-medal ${medalCls}">${rank}</span>
          <div class="lb-row-main">
            <div class="lb-row-top">
              <strong>${esc(r.name || '无名剑修')}</strong>
              ${r.is_self ? '<span class="v-pill is-jade" style="font-size:10px;">我</span>' : ''}
              ${r.online ? '<span class="v-pill" style="font-size:9.5px;color:#266456;">在线</span>' : ''}
            </div>
            <div class="lb-row-sub">${esc(r.sect_name || '散修')} · 飞剑 +${Number(r.forge_lv || 0)}</div>
          </div>
          <div class="lb-row-val">
            <strong>${primaryVal}</strong>
            <small>${subVal}</small>
          </div>
        </div>
      `;
    };

    body.innerHTML = `
      <section class="web-core-card">
        <div class="v-card-head">
          <div class="v-card-title">
            <span class="sect-chop is-sm is-gold" aria-hidden="true">榜</span>
            <span>全服 · 山海金榜</span>
          </div>
          <button type="button" class="btn-ink btn-xs" data-lb-refresh="1">刷新榜单</button>
        </div>

        <div class="lb-tab-row" role="tablist" aria-label="全服排行榜分页">
          ${tabs.map((t) => `
            <button type="button" class="lb-tab-btn ${curTab === t.id ? 'is-active' : ''}" data-lb-tab="${t.id}" role="tab" aria-selected="${curTab === t.id ? 'true' : 'false'}">${t.label}</button>
          `).join('')}
        </div>

        <div class="lb-meta-bar">
          <span>
            ${curTab === 'divine'
              ? `收录仙品/天地级神兵 <b>${Number(board.total || 0)}</b> 件`
              : `我的排名：<b>${Number(board.my_rank || 0) > 0 ? `第 ${board.my_rank} 名` : '未上榜'}</b> / 共 ${Number(board.total || 0)} ${curTab === 'sect' ? '宗' : '位修士'}`}
          </span>
          <span>更新 ${esc(lb.updated_at || '--:--:--')}</span>
        </div>

        <div class="lb-list">
          ${rows.length ? rows.map(renderRow).join('') : `<div class="lb-empty">${curTab === 'divine' ? '尚无仙品/天地级神兵出世，去洞府灵引精铸抢占首铭！' : '暂无上榜数据，点击刷新试试'}</div>`}
        </div>
      </section>
    `;
  }

  /* ==========================================================================
     13. 全套弹卷与 3D 仪式（登录 / 拔剑 / 渡劫 / 天赋 / 铸剑 / 奇遇 / 身世 / 图鉴 / 战报）
     ========================================================================== */
  function renderAuth(accountsArg) {
    const overlay = $('#auth-overlay');
    if (!overlay) return;
    const sess = state.session;
    const isLoggedOut = sess?.authenticated === false || !state.world;
    if (!isLoggedOut && sess?.state !== 'selection') {
      overlay.hidden = true;
      return;
    }
    overlay.hidden = false;

    const list = Array.isArray(accountsArg)
      ? accountsArg
      : (Array.isArray(sess?.accounts) ? sess.accounts : state.accounts);
    if (Array.isArray(list)) state.accounts = list;

    const listEl = $('#auth-accounts-list');
    if (listEl) {
      if (list.length) {
        listEl.innerHTML = `
          <div class="auth-acc-heading">已有存档 · 点击即刻续修</div>
          <div class="auth-acc-grid">
            ${list.map((acc) => {
              const id = acc.id || acc.account_id || acc.username || acc.name || '';
              const name = acc.name || acc.username || acc.hero_name || '无名剑修';
              const realm = acc.realm || acc.realm_name || (acc.level ? realmByLevel(acc.level) : '凡胎一层');
              const power = Number(acc.power || 0);
              return `
                <button type="button" class="auth-acc-chip" data-auth-pick-account="${esc(id)}">
                  <span class="auth-acc-seal">${esc(String(name).slice(0, 1))}</span>
                  <span class="auth-acc-meta">
                    <strong>${esc(name)}</strong>
                    <small>${esc(realm)}${power > 0 ? ' · 战' + fmtNum(power) : ''}</small>
                  </span>
                  <span class="auth-acc-go">载入 ›</span>
                </button>
              `;
            }).join('')}
          </div>
        `;
      } else {
        listEl.innerHTML = '<div class="auth-acc-empty">尚无历史存档，输入道号或直接开启凡胎一层新号</div>';
      }
    }

    const resumeBtn = $('#btn-auth-resume');
    if (resumeBtn) resumeBtn.hidden = isLoggedOut;

    const body = $('#auth-body');
    if (!body) return;
    if (sess?.state === 'selection') {
      const chars = Array.isArray(sess.characters) ? sess.characters : [];
      body.innerHTML =
        '<p style="font-size:12px;color:var(--ink-2);margin:10px 0 8px;">选择角色续修</p>' +
        chars.map((c) => {
          const name = typeof c === 'string' ? c : (c.name || c.character);
          const lv = typeof c === 'object' ? ('Lv.' + (c.level || 1)) : '';
          return `<button class="btn-ink is-red" style="width:100%;margin-bottom:6px;" data-enter-char="${esc(name)}">踏入仙途 · ${esc(name)} ${esc(lv)}</button>`;
        }).join('');
    } else {
      body.innerHTML = '';
    }
  }

  function showBossResultModal(outcome) {
    const modal = $('#boss-result-modal');
    const body = $('#boss-result-body');
    if (!modal || !body || !outcome) return;
    if (outcome.victory) {
      if (state.drawerOpen && state.drawerTab === 'adventure') {
        closeDrawer();
      }
      const hasGroundChest = Boolean(
        outcome.boss_chest
        || (Array.isArray(state.world?.pending_boss_chests) && state.world.pending_boss_chests.some((c) => c && !c.opened))
      );
      playSwordChime('victory');
      triggerSpiritBurstFx();
      spiritSay(outcome.first_clear ? `恭喜主人首通剑冢第 ${outcome.layer} 重！` : `妖王「${outcome.boss_name}」已伏诛！`);
      body.innerHTML = `
        <span class="modal-seal">${outcome.first_clear ? '首通封碑 · 妖王伏诛' : '镇压成功 · 妖王伏诛'}</span>
        <h3>${esc(outcome.boss_name)}</h3>
        <p>${outcome.first_clear
          ? `剑冢第 ${outcome.layer} 重封印已破，永久激活「剑道攻击 +8%」战威加持！`
          : `再次斩灭剑冢第 ${outcome.layer} 重妖王，收获海量灵材与高阶法宝！`}${hasGroundChest ? '<br>地面已降落鎏金「首领宝箱」，收剑后点击宝箱或按 <b>F</b> 即可开启！' : ''}</p>
        <div class="modal-reward-grid">
          <div class="modal-rew-box">灵金<b>+${fmtNum(outcome.gold)}</b></div>
          <div class="modal-rew-box">剑灵修为<b>+${fmtNum(outcome.spirit)}</b></div>
          <div class="modal-rew-box">仙玉<b>+${fmtNum(outcome.xianyu || 0)}</b></div>
          <div class="modal-rew-box">必掉法宝<b>${esc(outcome.loot_tier || '')}·${esc(outcome.loot_name || '')}</b></div>
        </div>
        ${(outcome.dropped_boss_core || outcome.dropped_ultra_mat || (Array.isArray(outcome.boss_mats_dropped) && outcome.boss_mats_dropped.length)) ? `
          <div class="trial-drop-list" style="margin:6px 0 8px;">
            ${outcome.dropped_boss_core ? `<div class="trial-drop-row"><span>💎 剑格内丹</span><b>${esc(outcome.dropped_boss_core.rarity_label)}·${esc(outcome.dropped_boss_core.name)}${outcome.dropped_boss_core.effect_name ? `【${esc(outcome.dropped_boss_core.effect_name)}】` : ''}</b></div>` : ''}
            ${outcome.dropped_ultra_mat ? `<div class="trial-drop-row"><span>🌟 极稀核心材料</span><b style="color:#a83226;">${esc(outcome.dropped_ultra_mat.name)} ×1</b></div>` : ''}
            ${Array.isArray(outcome.boss_mats_dropped) && outcome.boss_mats_dropped.length ? `<div class="trial-drop-row"><span>🦴 T4/T5 妖王材料</span><b>${outcome.boss_mats_dropped.map((m) => `${esc(m.name)}×${m.qty}`).join('、')}</b></div>` : ''}
          </div>
        ` : ''}
        <button type="button" class="btn-ink is-red" style="width:100%;" id="btn-close-boss-modal">${hasGroundChest ? '收剑开启地面宝箱' : '收剑查看战利品'}</button>
      `;
    } else {
      body.innerHTML = `
        <span class="modal-seal is-fail">时限已至 · 暂退剑冢</span>
        <h3>${esc(outcome.boss_name)}</h3>
        <p>妖王尚余 ${fmtNum(outcome.remain_hp)} / ${fmtNum(outcome.max_hp)} 气血。<br>建议先铸剑换装、或在蓄满「万剑归宗」后再入剑冢一举斩之！</p>
        <button type="button" class="btn-ink is-jade" style="width:100%;" id="btn-close-boss-modal">退回修整</button>
      `;
    }
    modal.hidden = false;
  }

  function showTrialOutcomeModal(outcome) {
    const modal = $('#boss-result-modal');
    const body = $('#boss-result-body');
    if (!modal || !body || !outcome) return;
    playSwordChime('victory');
    triggerSpiritBurstFx();
    const kills = Number(outcome.kills || 0);
    const best = Number(outcome.best_kills || kills);
    const isRecord = !!outcome.is_record;
    spiritSay(isRecord
      ? `破纪录了！30秒狂斩 ${kills} 只妖物，主人剑威盖世！`
      : `无尽试炼圆满收剑，共斩灭 ${kills} 只妖物！`);

    const dropsHtml = (outcome.loot_name || outcome.gift_name) ? `
      <div class="trial-drop-list">
        ${outcome.loot_name ? `<div class="trial-drop-row"><span>⚔️ 试炼掉落法宝</span><b>${esc(loreText(outcome.loot_name))}</b></div>` : ''}
        ${outcome.gift_name ? `<div class="trial-drop-row"><span>❀ 剑灵珍礼馈赠</span><b>${esc(outcome.gift_name)}</b></div>` : ''}
      </div>
    ` : '';

    body.innerHTML = `
      <span class="modal-seal">${isRecord ? '🏆 刷新历史新纪录！' : '🔥 无尽试炼战报'}</span>
      <h3>30秒狂斩 ${fmtNum(kills)} 只妖物</h3>
      <p>${isRecord
        ? `五人剑阵无双割草！历史最高纪录刷新至 <b>${fmtNum(best)} 只</b>，试炼永久攻击加成随之提升！`
        : `与众道友并肩血战 30 秒满载而归！（历史最高纪录：${fmtNum(best)} 只）`}</p>
      <div class="modal-reward-grid">
        <div class="modal-rew-box">灵金<b>+${fmtNum(outcome.gold || 0)}</b></div>
        <div class="modal-rew-box">剑灵修为<b>+${fmtNum(outcome.spirit || 0)}</b></div>
        <div class="modal-rew-box">仙玉<b>+${fmtNum(outcome.xianyu || 0)}</b></div>
        <div class="modal-rew-box">主角修为<b>+${fmtNum(outcome.exp || 0)}</b></div>
      </div>
      ${dropsHtml}
      <div class="btn-row" style="margin-top:0;">
        <button type="button" class="btn-ink is-red" id="btn-trial-again">🔥 再来一局</button>
        <button type="button" class="btn-ink is-jade" id="btn-close-boss-modal">收剑归位</button>
      </div>
    `;
    modal.hidden = false;
  }

  function showOfflineReportModal(rep) {
    const modal = $('#boss-result-modal');
    const body = $('#boss-result-body');
    if (!modal || !body || !rep) return;
    playSwordChime('victory');
    triggerSpiritBurstFx();
    const allies = Array.isArray(rep.allies) ? rep.allies : [];
    const maxBonus = Number(rep.max_offline_bonus_pct ?? state.world?.party?.max_offline_bonus_pct ?? 78);
    body.innerHTML = `
      <span class="modal-seal">${rep.trinity ? '三才剑阵 · 离线大丰收' : `${rep.party_count || 1}人剑阵 · 离线战报`}</span>
      <h3>离线历练 ${rep.minutes || 15} 分钟归来</h3>
      <p>${rep.trinity
        ? `战法牧铁三角默契配合，离线效率额外 +${rep.offline_bonus_pct || 0}%！全队同步精进！`
        : allies.length
          ? `${rep.party_count} 人剑阵协同挂机（离线加成 +${rep.offline_bonus_pct || 0}%），凑齐战法牧可激活三才剑阵 +30%！`
          : `独自挂机悟道归来；前往「历练」组满 5 人战法牧小队，离线收益最高 +${maxBonus}%！`}</p>
      <div class="modal-reward-grid">
        <div class="modal-rew-box">主角修为<b>+${fmtNum(rep.exp)}</b></div>
        <div class="modal-rew-box">灵金收益<b>+${fmtNum(rep.gold)}</b></div>
        <div class="modal-rew-box">剑灵修为<b>+${fmtNum(rep.spirit)}</b></div>
        <div class="modal-rew-box">${rep.sense ? '灵识蕴养' : '小队人数'}<b>${rep.sense ? '+' + fmtNum(rep.sense) : (rep.party_count || 1) + ' / 5 人'}</b></div>
      </div>
      ${allies.length ? `
        <div class="offline-ally-list">
          ${allies.map((a) => `
            <div class="offline-ally-row">
              <span>${esc(a.name)} <small style="color:var(--ink-3);">(${esc(a.role)})</small></span>
              <b>${esc(a.realm)} · 战${fmtNum(a.power)}</b>
            </div>
          `).join('')}
        </div>
      ` : ''}
      <button type="button" class="btn-ink is-red" style="width:100%;" id="btn-close-boss-modal">收入剑匣</button>
    `;
    modal.hidden = false;
  }

  async function startEndlessTrial() {
    if (state.world?.endless_trial?.active) {
      closeDrawer();
      return;
    }
    const activeBoss = state.world?.sword_tomb?.active_battle;
    if (activeBoss) {
      toast(`当前正处于剑冢第 ${activeBoss.layer} 重「${activeBoss.name}」独立战线，请先击败或撤出妖王后再开无尽试炼！`, true);
      return;
    }
    const res = await doAction('endless_trial_start', {});
    if (res) {
      state.trialAutoFinishing = false;
      playSwordChime('ult');
      triggerSpiritBurstFx();
      spiritSay('无尽妖潮狂涌而来！30秒内与五人剑阵全力割草刷纪录！');
      closeDrawer();
    }
  }

  async function finishEndlessTrial(isAuto = false) {
    if (state.trialAutoFinishing) return;
    state.trialAutoFinishing = true;
    const res = await doAction('endless_trial_finish', {}, isAuto);
    const out = res?.trial_outcome || state.world?.endless_trial?.last_outcome || null;
    if (out && (out.id ? out.id !== state.seenTrialOutcomeId : !!res?.trial_outcome)) {
      state.seenTrialOutcomeId = out.id || ('trial_' + Date.now());
      if (state.moyuMode === 0) showTrialOutcomeModal(out);
    }
    if (!res && isAuto) {
      setTimeout(() => { state.trialAutoFinishing = false; }, 1500);
    } else {
      state.trialAutoFinishing = false;
    }
  }

  function openCodexModal(tab) {
    const modal = $('#codex-modal');
    const body = $('#codex-modal-body');
    const w = state.world;
    const codex = w?.codex || null;
    if (!modal || !body || !codex) return;

    const validTabs = ['mobs', 'swords', 'adventures'];
    const curTab = validTabs.includes(tab) ? tab : (validTabs.includes(state.codexTab) ? state.codexTab : 'mobs');
    state.codexTab = curTab;

    const unlocked = Number(codex.unlocked_count || 0);
    const total = Math.max(1, Number(codex.total_count || 32));
    const bonusPct = Number(codex.bonus_pct || 0);
    const pct = Math.min(100, Math.round((unlocked / total) * 100));
    const mobs = Array.isArray(codex.mobs) ? codex.mobs : [];
    const swords = Array.isArray(codex.swords) ? codex.swords : [];
    const adventures = Array.isArray(codex.adventures) ? codex.adventures : [];
    const milestones = Array.isArray(codex.milestones) ? codex.milestones : [];

    const mobsUnl = mobs.filter((x) => x.unlocked).length;
    const swordsUnl = swords.filter((x) => x.unlocked).length;
    const advUnl = adventures.filter((x) => x.unlocked).length;
    const pal = MORPH_PALETTES[w.flying_sword?.morph || 'qing'] || MORPH_PALETTES.qing;

    let gridHtml = '';
    if (curTab === 'mobs') {
      gridHtml = mobs.map((m) => {
        const nm = loreText(m.name || '山海妖物');
        return `
          <div class="codex-item ${m.unlocked ? 'is-unlocked' : 'is-locked'}">
            <span class="codex-corner">${m.unlocked ? '✓' : '🔒'}</span>
            <div class="codex-thumb"><img src="${esc(mobSpriteUrl(nm, m.species || m.id))}" alt="${esc(nm)}"></div>
            <div class="codex-item-meta">
              <strong>${esc(nm)}</strong>
              <small>${esc(loreText(m.sub || m.tag || '山海妖物'))}</small>
            </div>
          </div>
        `;
      }).join('');
    } else if (curTab === 'swords') {
      gridHtml = swords.map((s) => `
        <div class="codex-item ${s.unlocked ? 'is-unlocked' : 'is-locked'}">
          <span class="codex-corner">${s.unlocked ? '✓' : '🔒'}</span>
          <div class="codex-thumb is-sword">
            <svg viewBox="0 0 160 160" aria-hidden="true">${buildSwordSvgInner(s.sword_shape || s.shape || 'classic', pal)}</svg>
          </div>
          <div class="codex-item-meta">
            <strong>${esc(s.name || '本命飞剑')}</strong>
            <small>${esc(s.sub || s.tag || '飞剑谱')}</small>
          </div>
        </div>
      `).join('');
    } else {
      gridHtml = adventures.map((a) => `
        <div class="codex-item is-adv ${a.unlocked ? 'is-unlocked' : 'is-locked'}">
          <div class="codex-adv-top"><strong>📜 ${esc(a.name || '山海奇遇')}</strong></div>
          <div class="codex-adv-foot">
            <span class="codex-adv-tag">${esc(a.tag || '山海机缘')}</span>
            <span class="codex-adv-st ${a.unlocked ? 'is-done' : 'is-locked'}">${a.unlocked ? '✓ 已偶遇' : '🔒 未偶遇'}</span>
          </div>
        </div>
      `).join('');
    }

    body.innerHTML = `
      <div class="codex-modal-head">
        <span class="modal-seal">📚 山海万象 · 收集图鉴</span>
        <h3>《山海图鉴》 ${unlocked} / ${total} · 永久攻血 +${bonusPct}%</h3>
        <div class="cult-track" style="margin-top:6px;"><div class="codex-prog-fill" style="width:${pct}%"></div></div>
      </div>
      <div class="codex-milestone-grid">
        ${milestones.map((ms) => {
          const need = Number(ms.need || 0);
          const diff = Math.max(1, need - unlocked);
          const cls = ms.claimed ? 'is-claimed' : ms.unlocked ? 'is-claimable' : '';
          return `
            <div class="codex-ms-pill ${cls}" title="${esc(ms.reward_text || '')}">
              <div class="codex-ms-top">
                <strong>收录 ${need} 条</strong>
                ${ms.claimed
                  ? `<span class="codex-ms-state is-claimed">✓ 已领</span>`
                  : ms.unlocked
                    ? `<button type="button" class="codex-ms-btn" data-claim-codex="${esc(ms.id)}">🎁 领赏</button>`
                    : `<span class="codex-ms-state is-locked">🔒 差${diff}</span>`}
              </div>
              <small class="codex-ms-rew">${esc(ms.reward_text || '')}</small>
            </div>
          `;
        }).join('')}
      </div>
      <div class="codex-tabs">
        <button type="button" class="codex-tab-btn ${curTab === 'mobs' ? 'is-active' : ''}" data-codex-tab="mobs">妖兽录 ${mobsUnl}/${mobs.length}</button>
        <button type="button" class="codex-tab-btn ${curTab === 'swords' ? 'is-active' : ''}" data-codex-tab="swords">飞剑谱 ${swordsUnl}/${swords.length}</button>
        <button type="button" class="codex-tab-btn ${curTab === 'adventures' ? 'is-active' : ''}" data-codex-tab="adventures">奇遇录 ${advUnl}/${adventures.length}</button>
      </div>
      <div class="codex-scroll"><div class="codex-grid">${gridHtml}</div></div>
      <button type="button" class="btn-ink is-jade" style="width:100%;flex-shrink:0;" id="btn-close-codex">合上图鉴</button>
    `;
    modal.hidden = false;
  }

  function openTalentModal(fromTrib = false) {
    const modal = $('#talent-modal');
    const body = $('#talent-modal-body');
    const w = state.world;
    if (!modal || !body || !w) return;
    if (!fromTrib && !isSchoolUnlocked(w)) {
      toast('突破至【炼气境】方可引气择派！');
      return;
    }
    const ct = w.class_talent || {};
    const rawSpecs = Array.isArray(ct.specs) && ct.specs.length
      ? ct.specs
      : SWORD_SCHOOL_ORDER.map((id) => SWORD_SCHOOL_DEFAULTS[id]);
    const specs = rawSpecs.map((s) => normalizeSchoolSpec(s, s?.id || 'war_dps'));
    const curId = ct.current?.id || '';
    const pal = MORPH_PALETTES[w.flying_sword?.morph || 'qing'] || MORPH_PALETTES.qing;

    body.innerHTML = `
      <div class="talent-modal-head school-modal-head">
        <span class="modal-seal">${fromTrib ? '炼气破境 · 引气入剑' : '剑道传承 · 六流择派'}</span>
        <h3>炼气择派 · 剑道六流</h3>
        <p>引气入剑，择一脉剑道传承；普攻、绝技、万剑随流派各显神通</p>
      </div>
      <div class="talent-grid school-grid">
        ${specs.map((s) => {
          const picked = s.id === curId;
          const svgPal = { ...pal, edge: s.color || pal.edge };
          const svg = `<svg viewBox="0 0 160 160" aria-hidden="true">${buildSwordSvgInner(s.sword_shape, svgPal)}</svg>`;
          const statLine = formatSchoolPassiveStats(s);
          return `
            <button type="button" class="talent-card school-card ${picked ? 'is-picked' : ''}" data-pick-spec="${esc(s.id)}" style="--school-accent:${esc(s.color)};">
              <div class="school-card-top">
                <div class="talent-sword-preview school-sword-preview">${svg}</div>
                <div class="school-title-box">
                  <div class="school-name-row">
                    <strong>${esc(s.school_name)}</strong>
                    <span class="school-role-badge is-${esc(s.archetype)}">${esc(s.role === '增益控制' ? '控场' : s.role === '增益治疗' ? '治疗' : s.role)}</span>
                  </div>
                  <div class="school-tag-line">${esc(s.school_tag)}</div>
                  <div class="school-stat-line">${esc(statLine)}</div>
                </div>
              </div>
              <div class="school-kit-list">
                <div class="school-kit-row">
                  <span class="kit-key">普</span>
                  <b class="kit-name">${esc(s.skills.basic.name)}</b>
                  <span class="kit-tag">${esc(s.skills.basic.tag)}</span>
                </div>
                <div class="school-kit-row">
                  <span class="kit-key">技</span>
                  <b class="kit-name">${esc(s.skills.skill.name)}</b>
                  <span class="kit-tag">${esc(s.skills.skill.tag)}</span>
                </div>
                <div class="school-kit-row">
                  <span class="kit-key is-ult">剑</span>
                  <b class="kit-name">${esc(s.skills.ult.name)}</b>
                  <span class="kit-tag">${esc(s.skills.ult.tag)}</span>
                </div>
              </div>
              <div class="school-card-cta ${picked ? 'is-current' : ''}">${picked ? '当前流派' : '拜入此流'}</div>
            </button>
          `;
        }).join('')}
      </div>
      <button type="button" class="btn-ink" style="width:100%;" id="btn-close-talent-modal">${curId ? '暂保持当前流派' : '稍后再择'}</button>
    `;
    modal.hidden = false;
  }

  function openStoryModal(chapterId) {
    const modal = $('#story-modal');
    const body = $('#story-modal-body');
    const stories = state.world?.spirit_bond?.stories || [];
    const ch = stories.find((s) => s.id === chapterId);
    if (!modal || !body || !ch) return;
    state.openStoryId = ch.id;
    body.innerHTML = `
      <div class="story-modal-head">
        <span class="modal-seal">❀ 剑灵身世录 · 羁绊卷轴</span>
        <h3>${esc(ch.title)}</h3>
      </div>
      <div class="story-scroll-paper">${esc(ch.text || '')}</div>
      ${ch.reward_text ? `<div class="story-reward-bar">章节赏赐：${esc(ch.reward_text)}</div>` : ''}
      <div class="btn-row" style="margin-top:0;">
        ${ch.claimed
          ? `<button type="button" class="btn-ink is-jade" disabled>✓ 已领赏赐</button>`
          : `<button type="button" class="btn-ink is-red" data-claim-story="${esc(ch.id)}">🎁 领取赏赐</button>`}
        <button type="button" class="btn-ink" id="btn-close-story">合卷</button>
      </div>
    `;
    modal.hidden = false;
  }

  function stopForgeLoop() {
    state.forgeRunning = false;
    if (state.forgeRaf) {
      root.cancelAnimationFrame(state.forgeRaf);
      state.forgeRaf = 0;
    }
  }

  function renderForgeModal() {
    const modal = $('#forge-modal');
    const body = $('#forge-modal-body');
    const w = state.world;
    if (!modal || !body || !w) return;
    const fs = w.flying_sword || {};
    const cost = Number(fs.forge_cost ?? (180 + (fs.forge_lv || 0) * 120));
    const rw = fs.forge_rewards || {};
    const rNorm = rw.normal || { spirit: 65, lingfu: 0 };
    const rGreat = rw.great || { spirit: 95, lingfu: 3 };
    const rPerf = rw.perfect || { spirit: 130, lingfu: 10 };
    const gold = Number(state.view?.currencies?.gold ?? w.growth?.gold ?? 0);
    const canAfford = gold >= cost;
    const last = state.forgeLastResult;

    body.innerHTML = `
      <span class="modal-seal">铸剑炉 · 淬火打铁</span>
      <h3>引仙剑 铸+${fs.forge_lv || 0} → +${(fs.forge_lv || 0) + 1}</h3>
      <p>看准准星滑入<b>朱砂红心</b>时落锤，触发「神匠暴击」双倍剑灵并返还灵金！（消耗 ${fmtNum(cost)} 金 · 现有 ${fmtNum(gold)} 金）</p>
      <div class="forge-anvil-box">
        <div class="forge-gauge">
          <div class="forge-zone-great"></div>
          <div class="forge-zone-perfect"></div>
          <div class="forge-pointer" id="forge-pointer" style="left:${state.forgePos.toFixed(1)}%;"></div>
        </div>
        <div class="forge-legend">
          <span>普通 (+${fmtNum(rNorm.spirit)}灵)</span>
          <span style="color:var(--jade-deep);">良匠 (+${fmtNum(rGreat.spirit)}灵${rGreat.lingfu ? ` · 返${fmtNum(rGreat.lingfu * 20)}金` : ''})</span>
          <b>🔥 神匠 (+${fmtNum(rPerf.spirit)}灵${rPerf.lingfu ? ` · 返${fmtNum(rPerf.lingfu * 20)}金` : ''})</b>
        </div>
        ${last ? `
          <div class="forge-result-banner ${last.grade === 'perfect' ? 'is-perfect' : ''}">
            ${last.grade === 'perfect'
              ? `🔥 神匠暴击！铸剑 +${last.forge_lv} · 剑灵 +${last.spirit_gain} · 返灵金 +${last.gold_bonus || 0}`
              : last.grade === 'great'
                ? `✨ 良匠成锋！铸剑 +${last.forge_lv} · 剑灵 +${last.spirit_gain} · 返灵金 +${last.gold_bonus || 0}`
                : `🔨 淬火成功！铸剑 +${last.forge_lv} · 剑灵 +${last.spirit_gain}`}
          </div>
        ` : ''}
      </div>
      <div class="btn-row" style="margin-top:0;">
        <button type="button" class="btn-ink is-red" id="btn-forge-strike" ${canAfford ? '' : 'disabled'}>${canAfford ? '🔨 落锤淬火！' : '灵金不足'}</button>
        <button type="button" class="btn-ink" id="btn-close-forge">收炉离开</button>
      </div>
    `;
    modal.hidden = false;
  }

  function startForgeLoop() {
    stopForgeLoop();
    state.forgeRunning = true;
    const step = () => {
      if (!state.forgeRunning) return;
      state.forgePos += state.forgeDir * 1.95;
      if (state.forgePos >= 96) { state.forgePos = 96; state.forgeDir = -1; }
      if (state.forgePos <= 4) { state.forgePos = 4; state.forgeDir = 1; }
      const ptr = $('#forge-pointer');
      if (ptr) ptr.style.left = state.forgePos.toFixed(1) + '%';
      state.forgeRaf = root.requestAnimationFrame(step);
    };
    state.forgeRaf = root.requestAnimationFrame(step);
  }

  /* ==========================================================================
     本命铸剑台 · 自由塑形工坊 + 剑冢妖王水墨头像 (sw38)
     ========================================================================== */
  const SWORD_STUDIO_BLADES = [
    { id: 'qingfeng',  label: '青锋直剑' },
    { id: 'zhongjian', label: '玄铁重剑' },
    { id: 'wanren',    label: '流云弯刃' },
    { id: 'longyuan',  label: '龙渊古剑' },
    { id: 'taixu',     label: '太虚分影' },
  ];
  const SWORD_STUDIO_GUARDS = [
    { id: 'cloud', label: '祥云' },
    { id: 'lotus', label: '青莲' },
    { id: 'bagua', label: '八卦' },
    { id: 'wing',  label: '玄鹤' },
    { id: 'ring',  label: '古环' },
  ];
  const SWORD_STUDIO_POMMELS = [
    { id: 'tassel', label: '长穗' },
    { id: 'ring',   label: '剑环' },
    { id: 'jade',   label: '白玉' },
    { id: 'bead',   label: '玄坠' },
  ];
  const SWORD_STUDIO_FINISHES = [
    { id: 'songyan',  label: '松烟', dot: '#232320' },
    { id: 'qingcui',  label: '竹青', dot: '#255d4f' },
    { id: 'zhusha',   label: '朱砂', dot: '#9e3026' },
    { id: 'gilt',     label: '鎏金', dot: '#8a611c' },
    { id: 'xuanbing', label: '玄冰', dot: '#2f5b82' },
  ];

  function normalizeCustomSword(raw) {
    const src = (raw && typeof raw === 'object') ? raw : {};
    const clamp = (v, lo, hi, def) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.round(Math.max(lo, Math.min(hi, n)) * 100) / 100 : def;
    };
    return {
      blade_style: SWORD_STUDIO_BLADES.some((x) => x.id === src.blade_style) ? src.blade_style : 'qingfeng',
      guard_style: SWORD_STUDIO_GUARDS.some((x) => x.id === src.guard_style) ? src.guard_style : 'cloud',
      pommel_style: SWORD_STUDIO_POMMELS.some((x) => x.id === src.pommel_style) ? src.pommel_style : 'tassel',
      ink_finish: SWORD_STUDIO_FINISHES.some((x) => x.id === src.ink_finish) ? src.ink_finish : 'songyan',
      blade_len: clamp(src.blade_len, 0.78, 1.28, 1.0),
      blade_width: clamp(src.blade_width, 0.72, 1.35, 1.0),
      curve: clamp(src.curve, -0.35, 0.35, 0.0),
      custom_name: String(src.custom_name || '').trim().slice(0, 8),
      temper_hits: Math.max(0, Math.floor(Number(src.temper_hits || 0))),
    };
  }

  function customSwordSvgHtml(spec, mode = 'blueprint', label = '') {
    const cfg = normalizeCustomSword(spec);
    if (root.InkIcons && typeof root.InkIcons.customSwordSvg === 'function') {
      return root.InkIcons.customSwordSvg(cfg, { mode, label: label || cfg.custom_name || '本命飞剑' });
    }
    const w = mode === 'card' ? 160 : 240;
    const h = mode === 'card' ? 44 : 96;
    const cy = h * 0.5;
    return `<svg class="ink-custom-sword-svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" fill="none" aria-label="${esc(label || '本命飞剑')}">
      <path d="M20 ${cy} H${w - 18}" stroke="#171614" stroke-width="2.6" stroke-linecap="round"/>
      <polygon points="${w * 0.34},${cy - 6} ${w - 22},${cy - 4} ${w - 12},${cy} ${w - 22},${cy + 4} ${w * 0.34},${cy + 6}" fill="#232320"/>
      <rect x="${w * 0.31}" y="${cy - 11}" width="5" height="22" rx="2" fill="#8a611c" stroke="#171614" stroke-width="1.2"/>
    </svg>`;
  }

  function bossPortraitSvg(bossName) {
    const nm = String(bossName || '剑冢妖王');
    if (root.InkIcons && typeof root.InkIcons.monsterSvg === 'function') {
      return root.InkIcons.monsterSvg(nm, 44);
    }
    const tombIco = root.InkIcons?.uiSvg?.('tomb', 'red');
    if (tombIco) {
      return `<div class="sumie-boss-medallion" aria-label="${esc(nm)}">${tombIco}</div>`;
    }
    return `<svg class="sumie-boss-svg" viewBox="0 0 44 44" width="44" height="44" fill="none" role="img" aria-label="${esc(nm)}">
      <circle cx="22" cy="22" r="19" fill="#efe9db" stroke="#171614" stroke-width="1.4"/>
      <circle cx="22" cy="22" r="16" stroke="#9e3026" stroke-width="0.7" stroke-dasharray="3 2.5" stroke-opacity="0.65"/>
      <path d="M12 31 C13 21 17 14 22 12 C27 14 31 21 32 31 Z" fill="#171614" fill-opacity="0.86"/>
      <path d="M16 15 L13 9 L19 13 M28 15 L31 9 L25 13" stroke="#171614" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="18.5" cy="21" r="1.6" fill="#9e3026"/>
      <circle cx="25.5" cy="21" r="1.6" fill="#9e3026"/>
      <path d="M9 33 Q22 29 35 33" stroke="#171614" stroke-width="1.4" stroke-linecap="round"/>
    </svg>`;
  }

  function refreshSwordStudioBlueprint() {
    const draft = state.swordStudioDraft;
    if (!draft) return;
    const wrap = $('#sw-blueprint-svg-wrap');
    if (wrap) {
      wrap.innerHTML = customSwordSvgHtml(draft, 'blueprint', draft.custom_name || '本命飞剑');
    }
    const lenVal = $('#sw-val-len');
    if (lenVal) lenVal.textContent = `${Math.round(draft.blade_len * 100)}%`;
    const widVal = $('#sw-val-width');
    if (widVal) widVal.textContent = `${Math.round(draft.blade_width * 100)}%`;
    const crvVal = $('#sw-val-curve');
    if (crvVal) {
      const deg = Math.round(draft.curve * 100);
      crvVal.textContent = `${deg > 0 ? '+' : ''}${deg}°`;
    }
    const tag = $('#sw-temper-tag');
    if (tag) tag.textContent = `已锤炼 ${draft.temper_hits} 锤`;
  }

  function renderSwordStudio() {
    const modal = $('#sword-studio-modal');
    const card = $('#sword-studio-card');
    if (!modal || !card || !state.swordStudioDraft) return;
    const d = state.swordStudioDraft;
    const deg = Math.round(d.curve * 100);
    const chipRow = (label, field, items) => `
      <div class="sw-opt-row">
        <span class="sw-opt-lbl">${label}</span>
        <div class="sw-chip-group">
          ${items.map((it) => `
            <button type="button" class="sw-chip ${d[field] === it.id ? 'is-active' : ''}" data-sw-field="${field}" data-sw-val="${it.id}">
              ${it.dot ? `<i class="sw-tone-dot" style="background:${it.dot};"></i>` : ''}
              <span>${esc(it.label)}</span>
            </button>
          `).join('')}
        </div>
      </div>
    `;

    card.innerHTML = `
      <div class="sw-studio-head">
        <div class="sw-studio-title">
          <span class="sw-studio-seal" aria-hidden="true">铸</span>
          <strong>本命铸剑台</strong>
          <small>自由塑形</small>
        </div>
        <button type="button" class="sw-studio-close" id="btn-close-sword-studio" aria-label="关闭本命铸剑台">×</button>
      </div>

      <div class="sw-blueprint-stage" id="sw-blueprint-stage">
        <div class="sw-blueprint-svg-wrap" id="sw-blueprint-svg-wrap">
          ${customSwordSvgHtml(d, 'blueprint', d.custom_name || '本命飞剑')}
        </div>
        <div class="sw-temper-sparks" aria-hidden="true">
          <span></span><span></span><span></span><span></span><span></span><span></span>
        </div>
        <span class="sw-temper-tag" id="sw-temper-tag">已锤炼 ${d.temper_hits} 锤</span>
      </div>

      <div class="sw-opts-panel">
        ${chipRow('剑身', 'blade_style', SWORD_STUDIO_BLADES)}
        ${chipRow('剑格', 'guard_style', SWORD_STUDIO_GUARDS)}
        ${chipRow('剑首', 'pommel_style', SWORD_STUDIO_POMMELS)}
        ${chipRow('墨色', 'ink_finish', SWORD_STUDIO_FINISHES)}
      </div>

      <div class="sw-sliders-panel">
        <label class="sw-slider-row">
          <span class="sw-slider-lbl">剑身修长</span>
          <input type="range" class="sw-range" data-sw-range="blade_len" min="0.78" max="1.28" step="0.02" value="${d.blade_len}">
          <b class="sw-slider-val" id="sw-val-len">${Math.round(d.blade_len * 100)}%</b>
        </label>
        <label class="sw-slider-row">
          <span class="sw-slider-lbl">剑刃宽厚</span>
          <input type="range" class="sw-range" data-sw-range="blade_width" min="0.72" max="1.35" step="0.02" value="${d.blade_width}">
          <b class="sw-slider-val" id="sw-val-width">${Math.round(d.blade_width * 100)}%</b>
        </label>
        <label class="sw-slider-row">
          <span class="sw-slider-lbl">剑弧曲度</span>
          <input type="range" class="sw-range" data-sw-range="curve" min="-0.35" max="0.35" step="0.02" value="${d.curve}">
          <b class="sw-slider-val" id="sw-val-curve">${deg > 0 ? '+' : ''}${deg}°</b>
        </label>
      </div>

      <div class="sw-name-row">
        <label class="sw-opt-lbl" for="sw-custom-name-input">铭刻剑名</label>
        <input type="text" id="sw-custom-name-input" class="sw-name-input" maxlength="8" placeholder="自定义剑名（如：青萍、太阿）" value="${esc(d.custom_name)}">
      </div>

      <div class="sw-studio-actions">
        <button type="button" class="btn-ink sw-temper-btn" id="btn-sw-temper">落锤锻打</button>
        <button type="button" class="btn-ink is-primary sw-save-btn" id="btn-sw-save">定型铭刻保存</button>
      </div>
    `;
    modal.hidden = false;
  }

  function openSwordStudio() {
    const cs = state.world?.flying_sword?.custom_sword || null;
    state.swordStudioDraft = normalizeCustomSword(cs);
    if (!state.swordStudioDraft.custom_name && state.world?.flying_sword?.name && state.world.flying_sword.name !== '引仙剑') {
      state.swordStudioDraft.custom_name = String(state.world.flying_sword.name).slice(0, 8);
    }
    playSwordChime('normal');
    renderSwordStudio();
  }

  function closeSwordStudio() {
    const modal = $('#sword-studio-modal');
    if (modal) modal.hidden = true;
  }

  function pulseSwordStudioTemperFx() {
    const stage = $('#sw-blueprint-stage');
    if (!stage) return;
    stage.classList.remove('is-tempering');
    void stage.offsetWidth;
    stage.classList.add('is-tempering');
    setTimeout(() => stage.classList.remove('is-tempering'), 460);
  }

  function openForgeModal() {
    state.forgeLastResult = null;
    state.forgePos = 15;
    state.forgeDir = 1;
    renderForgeModal();
    startForgeLoop();
  }

  async function handleForgeStrike() {
    if (!state.forgeRunning) return;
    stopForgeLoop();
    const p = state.forgePos;
    const grade = (p >= 42 && p <= 58) ? 'perfect' : (p >= 26 && p <= 74) ? 'great' : 'normal';
    playSwordChime(grade === 'perfect' ? 'victory' : grade === 'great' ? 'crit' : 'normal');
    const res = await doAction('sword_forge', { forge_grade: grade }, true);
    if (res?.forge_result) {
      state.forgeLastResult = res.forge_result;
      triggerSpiritBurstFx();
      renderForgeModal();
      setTimeout(() => {
        const modal = $('#forge-modal');
        if (modal && !modal.hidden) startForgeLoop();
      }, 480);
    } else {
      startForgeLoop();
    }
  }

  function renderAdventureModal(adv, outcome = null) {
    const modal = $('#adventure-modal');
    const body = $('#adventure-modal-body');
    if (!modal || !body) return;
    const charges = Number(state.world?.adventures?.charges || 0);
    if (outcome) {
      body.innerHTML = `
        <div style="text-align:center;">
          <span class="modal-seal">山海奇遇 · 机缘圆满</span>
          <h3>${esc(outcome.title)}</h3>
        </div>
        <div class="adv-story">
          <div style="font-size:11.5px;color:var(--ink-3);margin-bottom:4px;">你的抉择：${esc(outcome.choice_label)}</div>
          <strong style="color:var(--red-deep);font-size:13.5px;">🎁 收获：${esc(outcome.summary)}</strong>
        </div>
        <div class="btn-row" style="margin-top:0;">
          ${charges > 0 ? `<button type="button" class="btn-ink is-red" id="btn-adv-next">📜 再寻一桩 (余${charges}令)</button>` : ''}
          <button type="button" class="btn-ink is-jade" id="btn-close-adv">收卷启程</button>
        </div>
      `;
      modal.hidden = false;
      return;
    }
    if (!adv) return;
    body.innerHTML = `
      <div style="text-align:center;">
        <span class="modal-seal">${esc(adv.tag || '山海奇遇')}</span>
        <h3>📜 ${esc(adv.title)}</h3>
      </div>
      <div class="adv-story">${esc(adv.desc)}</div>
      <div class="adv-choices">
        ${(adv.choices || []).map((c, idx) => `
          <button type="button" class="adv-choice-btn" data-adv-id="${esc(adv.id)}" data-adv-choice="${idx}">
            <strong>${esc(c.label)}</strong>
            <small>${esc(c.hint || '')}</small>
          </button>
        `).join('')}
      </div>
      <button type="button" class="btn-ink" style="width:100%;" id="btn-close-adv">暂存卷轴，稍后抉择</button>
    `;
    modal.hidden = false;
  }

  async function triggerAndOpenAdventure() {
    const existing = state.world?.adventures?.active;
    if (existing) {
      renderAdventureModal(existing);
      return;
    }
    const res = await doAction('adventure_trigger', {}, true);
    if (res?.adventure) {
      playSwordChime('crit');
      renderAdventureModal(res.adventure);
    }
  }

  function openTombDraw() {
    const ov = $('#tomb-draw-overlay');
    if (!ov) return;
    state.drawProgress = 0;
    state.drawDone = false;
    const sw = $('#draw-sword-g');
    const cr = $('#draw-crack-path');
    const fill = $('#draw-pct-fill');
    const txt = $('#draw-pct-txt');
    const btn = $('#btn-pull-sword');
    if (sw) sw.style.transform = 'translateY(0px)';
    if (cr) cr.style.opacity = '0.2';
    if (fill) fill.style.width = '0%';
    if (txt) txt.textContent = '剑意共鸣 0%（连点下方按钮拔出古剑）';
    if (btn) { btn.disabled = false; btn.textContent = '✊ 聚气拔剑'; }
    ov.hidden = false;
    let use3D = false;
    try {
      use3D = Boolean(
        root.WebGLCeremonies
        && typeof root.WebGLCeremonies.startTombDraw === 'function'
        && root.WebGLCeremonies.startTombDraw($('#tomb-draw-canvas'))
      );
    } catch {
      use3D = false;
    }
    ov.classList.toggle('is-webgl-draw', use3D);
    if (use3D) root.WebGLCeremonies.updateTombDraw?.(0);
  }

  async function handleTombPull() {
    if (state.drawDone) return;
    state.drawProgress = Math.min(100, state.drawProgress + 28);
    root.WebGLCeremonies?.updateTombDraw?.(state.drawProgress);
    root.WebGLCeremonies?.pulseTombPull?.();
    const sw = $('#draw-sword-g');
    const cr = $('#draw-crack-path');
    const fill = $('#draw-pct-fill');
    const txt = $('#draw-pct-txt');
    const stg = $('#draw-stage');
    const btn = $('#btn-pull-sword');
    const lift = Math.round((state.drawProgress / 100) * 52);
    if (sw) sw.style.transform = `translateY(-${lift}px)`;
    if (cr) cr.style.opacity = String(0.2 + (state.drawProgress / 100) * 0.8);
    if (fill) fill.style.width = state.drawProgress + '%';
    if (stg) {
      stg.classList.remove('is-shake');
      void stg.offsetWidth;
      stg.classList.add('is-shake');
    }
    playSwordChime(state.drawProgress >= 100 ? 'victory' : 'crit');
    if (state.drawProgress < 100) {
      if (txt) txt.textContent = `石碑震颤 · 拔剑进度 ${state.drawProgress}%，再聚一鼓剑气！`;
      return;
    }
    state.drawDone = true;
    if (sw) sw.style.transform = 'translateY(-76px) scale(1.06)';
    if (txt) txt.textContent = '✨ 嗡——古剑胚破石出鞘，山海仙途由此开启！';
    if (btn) { btn.disabled = true; btn.textContent = '⚔️ 古剑已出鞘！'; }
    await doAction('sword_draw_complete', {});
    setTimeout(() => {
      root.WebGLCeremonies?.stopTombDraw?.();
      const ov = $('#tomb-draw-overlay');
      if (ov) {
        ov.classList.remove('is-webgl-draw');
        ov.hidden = true;
      }
      triggerSpiritBurstFx();
      spiritSay('嗡……感谢主人唤醒沉睡千年的剑胚！');
    }, 650);
  }

  function playTribulationSequence(trib) {
    const overlay = $('#tribulation-overlay');
    if (!overlay || !trib) return;
    state.tribulating = true;
    dismissOfflineBanner(true);
    closeDrawer();
    BW()?.teleportToAscensionTerrace?.();
    BW()?.setWorldStorm?.(true);
    const totalBolts = Math.max(3, Math.min(9, Number(trib.bolts || 3)));
    const titleEl = $('#trib-title');
    const subEl = $('#trib-sub');
    const pillEl = $('#trib-pill');
    const dotsEl = $('#trib-bolt-dots');
    const statusEl = $('#trib-status-txt');
    const sealEl = $('#trib-seal-stamp');
    const resCard = $('#trib-result-card');
    const stageEl = $('#trib-stage');
    const centerEl = $('#trib-center');
    const progBox = $('#trib-progress-box');
    const mortalSvg = $('#trib-mortal-svg');
    const swordSvg = $('#trib-sword-svg');
    const isIncarnateTrib = !!trib.is_sword_incarnation;

    if (pillEl) {
      pillEl.textContent = isIncarnateTrib
        ? '升仙台 · 以身化剑大劫'
        : trib.used_elixir ? '升仙台 · 护体金丹护法' : '升仙台 · 九重天雷破境';
    }
    if (titleEl) titleEl.textContent = trib.trib_name || '玄雷天劫';
    if (subEl) subEl.textContent = `${trib.from_realm} → ${trib.to_realm} · 渡劫成率 ${trib.rate}%`;
    if (sealEl) { sealEl.hidden = true; sealEl.classList.remove('is-fail'); }
    if (resCard) resCard.hidden = true;
    if (progBox) progBox.hidden = false;
    if (mortalSvg && swordSvg) {
      mortalSvg.classList.remove('is-dissolving');
      swordSvg.classList.remove('is-reborn');
      mortalSvg.hidden = !isIncarnateTrib;
      swordSvg.hidden = isIncarnateTrib;
    }
    if (dotsEl) {
      dotsEl.innerHTML = Array.from({ length: totalBolts }, (_, i) => `<span class="trib-dot" data-bolt="${i}"></span>`).join('');
    }
    if (statusEl) {
      statusEl.textContent = isIncarnateTrib
        ? '劫云压顶！小剑修提剑迎雷，准备以身化剑…'
        : '劫云汇聚，引仙剑阵全开…';
    }

    overlay.hidden = false;
    const swordShape = state.world?.class_talent?.current?.sword_shape || 'classic';
    const basePal = MORPH_PALETTES[state.world?.flying_sword?.morph || 'qing'] || MORPH_PALETTES.qing;
    const palette = { ...basePal, edge: state.world?.class_talent?.current?.color || basePal.edge };

    let use3D = false;
    try {
      use3D = Boolean(
        root.WebGLCeremonies
        && typeof root.WebGLCeremonies.startTribulation === 'function'
        && root.WebGLCeremonies.startTribulation($('#trib-canvas'), { swordShape, palette })
      );
    } catch {
      use3D = false;
    }
    overlay.classList.toggle('is-webgl-trib', use3D);
    if (!use3D) TribulationFx2D.start();

    const strikeQuotes = isIncarnateTrib
      ? [
          '小剑修昂首拔剑，以血肉之躯硬抗天雷！',
          '本命古剑共鸣震颤，剑光包裹周身！',
          '凡胎渐化清风，灵识与剑灵开始相融！',
          '万道墨金剑芒汇聚，人剑即将彻底合一！',
        ]
      : [
          '玄雷劈落，本命剑锋寸步不退！',
          '紫电纵横，剑灵共振护住心脉！',
          '天威如狱，以剑破障气势更盛！',
          '雷海翻涌，剑意直刺九霄云穹！',
        ];

    let step = 0;
    const intervalMs = totalBolts >= 7 ? 320 : 420;
    const nextBolt = () => {
      if (!state.tribulating) return;
      if (step < totalBolts) {
        const isLast = step === totalBolts - 1;
        if (use3D) root.WebGLCeremonies?.strikeTribulation?.(step, totalBolts, isLast);
        else TribulationFx2D.strike(isLast && trib.success);
        playSwordChime('thunder');
        if (stageEl) {
          stageEl.classList.remove('is-shake');
          void stageEl.offsetWidth;
          stageEl.classList.add('is-shake');
        }
        if (centerEl) {
          centerEl.classList.remove('is-hit');
          void centerEl.offsetWidth;
          centerEl.classList.add('is-hit');
          setTimeout(() => centerEl.classList.remove('is-hit'), 200);
        }
        if (isIncarnateTrib && isLast && trib.success && mortalSvg && swordSvg) {
          mortalSvg.classList.add('is-dissolving');
          setTimeout(() => {
            mortalSvg.hidden = true;
            swordSvg.hidden = false;
            swordSvg.classList.add('is-reborn');
            if (!use3D) TribulationFx2D.burstSuccess();
          }, 260);
        }
        const dot = dotsEl?.querySelector(`[data-bolt="${step}"]`);
        if (dot) dot.classList.add(isLast && !trib.success ? 'is-fail' : 'is-struck');
        if (statusEl) {
          statusEl.textContent = isIncarnateTrib && isLast && trib.success
            ? '肉身化作万千剑光融入引仙剑——以身化剑！'
            : `第 ${step + 1} / ${totalBolts} 道天雷 · ${strikeQuotes[step % strikeQuotes.length]}`;
        }
        step += 1;
        setTimeout(nextBolt, isIncarnateTrib && isLast ? 560 : intervalMs);
        return;
      }

      if (use3D) root.WebGLCeremonies?.finishTribulation?.(Boolean(trib.success));
      if (trib.success) {
        if (!use3D) TribulationFx2D.burstSuccess();
        playSwordChime('victory');
        if (sealEl) {
          sealEl.textContent = isIncarnateTrib ? '以身化剑' : '破境成功';
          sealEl.classList.remove('is-fail');
          sealEl.hidden = false;
        }
        if (statusEl) {
          statusEl.textContent = isIncarnateTrib
            ? '人剑合一！从此以本命飞剑之躯凌空割草、剑挑山海！'
            : `云开雾散！恭喜晋入【${trib.to_realm}】！`;
        }
        const powerJump = Math.max(0, Number(trib.power_after || 0) - Number(trib.power_before || 0));
        const toStage = Number(trib.to_stage ?? state.world?.ascension?.stage ?? 0);
        const allowSchoolChoice = Boolean(
          toStage === 4
          && (trib.unlock_talent_choice || state.world?.class_talent?.pending_choice)
          && !state.world?.class_talent?.current?.id
        );
        state.openTalentAfterTrib = allowSchoolChoice;
        if (resCard) {
          resCard.innerHTML = `
            <h4>${isIncarnateTrib ? '⚔️ 剑灵出世 · 人剑合一 · ' : '✨ 破境飞升 · '}${esc(trib.to_realm)}</h4>
            <p>${esc(trib.desc || '')}</p>
            <div class="modal-reward-grid">
              <div class="modal-rew-box">战力飞跃<b>+${fmtNum(powerJump)}</b></div>
              <div class="modal-rew-box">永久加成<b>攻+${trib.bonus_atk} · 血+${trib.bonus_hp}</b></div>
              <div class="modal-rew-box">剑灵灌顶<b>+${fmtNum(trib.reward_spirit)}</b></div>
              <div class="modal-rew-box">${isIncarnateTrib ? '形态蜕变' : '天道赏赐'}<b>${isIncarnateTrib ? '人剑合一·剑灵出世' : '+' + fmtNum(trib.reward_xianyu || 0) + ' 仙玉'}</b></div>
            </div>
            <button type="button" class="btn-ink is-red" style="width:100%;" id="btn-close-trib">${allowSchoolChoice ? '引气入剑 · 炼气择派' : '收剑出关'}</button>
          `;
          resCard.hidden = false;
        }
        spiritSay(isIncarnateTrib ? '人剑合一！主人与我终成一体，纵横山海！' : `恭贺主人渡过「${trib.trib_name}」，晋入${trib.to_realm}！`);
      } else {
        playSwordChime('normal');
        if (sealEl) {
          sealEl.textContent = '心境磨砺';
          sealEl.classList.add('is-fail');
          sealEl.hidden = false;
        }
        if (statusEl) statusEl.textContent = '最后一道天雷震散灵气，修为与境界丝毫无损！';
        if (resCard) {
          const failSpirit = Number(trib.reward_spirit ?? 45);
          resCard.innerHTML = `
            <h4>⚡ 天雷洗心 · 积势再破</h4>
            <p>本次渡劫虽未竟全功，但本命剑在雷火中淬炼更韧，剑灵修为 +${fmtNum(failSpirit)}，下次渡劫保底成功率已累计 <b>+${trib.pity_bonus || 15}%</b>！</p>
            <button type="button" class="btn-ink is-jade" style="width:100%;" id="btn-close-trib">稳固心境，择机再渡</button>
          `;
          resCard.hidden = false;
        }
      }
    };

    setTimeout(nextBolt, 350);
  }

  /* ==========================================================================
     14. 全局键鼠事件与抽屉/弹卷事件绑定
     ========================================================================== */
  const MOVE_KEY_CODES = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  ]);
  const DRAWER_KEY_MAP = {
    Digit1: 'cultivate',
    Digit2: 'dongfu',
    Digit3: 'bag',
    Digit4: 'adventure',
    Digit5: 'settings',
    Digit6: 'sect',
    Digit7: 'rank',
  };

  function installBrowserGestureShield() {
    if (installBrowserGestureShield._installed) return;
    installBrowserGestureShield._installed = true;

    const isTextInput = (el) => Boolean(
      el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
    );
    const isEditable = (el) => Boolean(
      el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
    );

    // 1. 屏蔽全局右键菜单（阻止 Edge/Chrome 右键拖拽手势与菜单弹窗，保留输入框粘贴等操作）
    document.addEventListener('contextmenu', (e) => {
      if (!isTextInput(e.target)) e.preventDefault();
    }, { capture: true });

    // 2. 屏蔽全局拖拽幽灵影（SVG / 图标 / UI 按钮误拖）
    document.addEventListener('dragstart', (e) => {
      e.preventDefault();
    }, { capture: true });

    // 3. 屏蔽鼠标中键自动滚动与侧键前进/后退 + 全局 auxclick
    document.addEventListener('mousedown', (e) => {
      if (e.button === 1 || e.button === 3 || e.button === 4) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, { capture: true });
    document.addEventListener('auxclick', (e) => {
      e.preventDefault();
    }, { capture: true });

    // 4. 屏蔽 Ctrl/Meta + 滚轮缩放 & 触控板双指水平后退/前进滑动
    document.addEventListener('wheel', (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        return;
      }
      if (!isEditable(e.target) && Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        e.preventDefault();
      }
    }, { passive: false, capture: true });

    // 5. 屏蔽 Safari 双指手势缩放/旋转
    const blockGesture = (e) => e.preventDefault();
    document.addEventListener('gesturestart', blockGesture, { passive: false });
    document.addEventListener('gesturechange', blockGesture, { passive: false });
    document.addEventListener('gestureend', blockGesture, { passive: false });

    // 6. 屏蔽多指捏合缩放
    const blockMultiTouch = (e) => {
      if (e.touches && e.touches.length >= 2) e.preventDefault();
    };
    document.addEventListener('touchstart', blockMultiTouch, { passive: false });
    document.addEventListener('touchmove', blockMultiTouch, { passive: false });

    // 7. 屏蔽浏览器导航/缩放快捷键（输入框外）
    document.addEventListener('keydown', (e) => {
      if (isEditable(e.target)) return;
      const code = e.code || '';
      const key = e.key || '';
      if (code === 'BrowserBack' || code === 'BrowserForward' || key === 'BrowserBack' || key === 'BrowserForward') {
        e.preventDefault();
        return;
      }
      if (e.altKey && (code === 'ArrowLeft' || code === 'ArrowRight' || key === 'ArrowLeft' || key === 'ArrowRight')) {
        e.preventDefault();
        return;
      }
      if (code === 'Backspace' || key === 'Backspace') {
        e.preventDefault();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (
        code === 'Equal' || code === 'Minus' || code === 'Digit0'
        || code === 'NumpadAdd' || code === 'NumpadSubtract' || code === 'Numpad0'
        || key === '+' || key === '=' || key === '-' || key === '_' || key === '0'
      )) {
        e.preventDefault();
      }
    }, { capture: true });
  }

  function bindCanvasControls() {
    root.MoyuLoader?.setProgress?.(88, '凝聚山海大世界…');
    const canvas = $('#web-world-canvas');
    if (!canvas) return;

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    const clearLongPressWalkTimer = () => {
      if (state.longPressWalkTimer) {
        clearTimeout(state.longPressWalkTimer);
        state.longPressWalkTimer = null;
      }
    };

    const stopCursorFollowWalk = (stopHeroNow = false) => {
      clearLongPressWalkTimer();
      const wasActive = Boolean(state.cursorFollowWalk);
      state.cursorFollowWalk = false;
      if (state.cursorFollowTimer) {
        clearInterval(state.cursorFollowTimer);
        state.cursorFollowTimer = null;
      }
      if (canvas.style.cursor === 'move') canvas.style.cursor = '';
      if (wasActive && stopHeroNow) {
        BW()?.clearMoveTarget?.();
      }
    };

    const startCursorFollowWalk = () => {
      if (state.moyuMode > 0 || isAnyModalOpen() || document.hidden) return;
      if (state.cursorFollowWalk) return;
      state.cursorFollowWalk = true;
      if (state.autoRoam) setAutoRoam(false, false);
      if (state.targetLockCasting) stopContinuousTargetCast(false);
      BW()?.moveToScreenPoint?.(state.lastMouseX, state.lastMouseY, true);
      if (state.cursorFollowTimer) clearInterval(state.cursorFollowTimer);
      state.cursorFollowTimer = setInterval(() => {
        if (!state.cursorFollowWalk || document.hidden || state.moyuMode > 0 || isAnyModalOpen() || state.drawerOpen) {
          stopCursorFollowWalk(false);
          return;
        }
        BW()?.moveToScreenPoint?.(state.lastMouseX, state.lastMouseY, true);
      }, 85);
    };

    const scheduleLongPressWalk = () => {
      clearLongPressWalkTimer();
      state.longPressWalkTimer = setTimeout(() => {
        state.longPressWalkTimer = null;
        if (state.leftWalking && state.moyuMode === 0 && !isAnyModalOpen() && !state.drawerOpen) {
          startCursorFollowWalk();
        }
      }, 340);
    };

    canvas.addEventListener('pointermove', (e) => {
      state.lastMouseX = e.clientX;
      state.lastMouseY = e.clientY;
      if (state.cursorFollowWalk || (state.rightHolding && (e.buttons & 2)) || (state.leftWalking && (e.buttons & 1))) {
        if (state.moyuMode === 0 && !isAnyModalOpen()) {
          const now = Date.now();
          if (now - state.lastRightDragAt >= 45) {
            state.lastRightDragAt = now;
            if (state.autoRoam) setAutoRoam(false, false);
            BW()?.moveToScreenPoint?.(e.clientX, e.clientY, true);
          }
        }
      } else if (!state.rightHolding && !state.leftWalking && state.moyuMode === 0 && !isAnyModalOpen() && !isHeroInTownPeaceZone()) {
        const overMob = BW()?.isHoveringMobAtScreen?.(e.clientX, e.clientY);
        canvas.style.cursor = overMob ? 'crosshair' : '';
      } else if (canvas.style.cursor) {
        canvas.style.cursor = '';
      }
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (state.moyuMode > 0 || isAnyModalOpen()) return;
      state.lastMouseX = e.clientX;
      state.lastMouseY = e.clientY;

      if (e.button === 2) {
        e.preventDefault();
        if (state.cursorFollowWalk) {
          stopCursorFollowWalk(true);
          return;
        }
        state.rightHolding = true;
        state.combatEngageUntil = 0;
        if (state.targetLockCasting) stopContinuousTargetCast(false);
        state.lastRightDragAt = Date.now();
        if (state.autoRoam) setAutoRoam(false, false);
        BW()?.moveToScreenPoint?.(e.clientX, e.clientY);
        return;
      }

      if (e.button === 0) {
        const wasCursorFollow = Boolean(state.cursorFollowWalk);
        if (wasCursorFollow) {
          stopCursorFollowWalk(false);
        }
        // 0. 优先检测地面首领宝箱 / 可见地面掉落物点击（绝不误触发移步、POI 或双击挥剑）
        const hitLootOrChest = BW()?.pickLootOrChestAtScreen?.(e.clientX, e.clientY);
        if (hitLootOrChest) {
          e.preventDefault();
          return;
        }
        const hitPoi = BW()?.interactAtScreenPoint?.(e.clientX, e.clientY);
        if (hitPoi) {
          handleExploreInteract(hitPoi);
          return;
        }
        const now = Date.now();
        // 1. 青云仙镇禁武安全区：单击停止随鼠御行 / 短按点地移步 / 长按 0.34s 锁定随鼠御行
        if (isHeroInTownPeaceZone()) {
          if (wasCursorFollow) {
            BW()?.clearMoveTarget?.();
            return;
          }
          state.leftWalking = true;
          state.combatEngageUntil = 0;
          state.lastRightDragAt = now;
          if (state.autoRoam) setAutoRoam(false, false);
          BW()?.moveToScreenPoint?.(e.clientX, e.clientY);
          scheduleLongPressWalk();
          return;
        }
        // 1.5. 野外单点妖物：即时锁定目标 + 持续释放五行飞剑剑诀（无需长按或双击！）
        const picked = BW()?.selectTargetMobAtScreen?.(e.clientX, e.clientY);
        if (picked) {
          e.preventDefault();
          state.leftWalking = false;
          stopLeftHoldSlash();
          startContinuousTargetCast(picked);
          return;
        }
        if (wasCursorFollow) {
          BW()?.clearMoveTarget?.();
          return;
        }
        // 2. 野外空地双击(<=340ms 且 <48px) 或 战斗连击窗口内快速连点 -> 挥剑攻击施法！
        const clickDist = Math.hypot(e.clientX - state.lastCanvasClickX, e.clientY - state.lastCanvasClickY);
        const isDoubleClick = (now - state.lastCanvasClickAt <= 340) && (clickDist < 48);
        const isRapidFollowup = (now < state.combatEngageUntil) && (now - state.lastCanvasClickAt <= 550);
        if (isDoubleClick || isRapidFollowup) {
          state.leftWalking = false;
          state.combatEngageUntil = now + 2200;
          state.lastCanvasClickAt = now;
          state.lastCanvasClickX = e.clientX;
          state.lastCanvasClickY = e.clientY;
          stopLeftHoldSlash();
          state.leftHolding = true;
          document.body.classList.add('is-sword-slashing');
          void performManualSlash(e.clientX, e.clientY);
          state.leftHoldTimer = setInterval(() => {
            if (!state.leftHolding || document.hidden || state.moyuMode > 0 || isAnyModalOpen() || isHeroInTownPeaceZone()) {
              stopLeftHoldSlash();
              return;
            }
            state.combatEngageUntil = Date.now() + 2200;
            void performManualSlash(state.lastMouseX, state.lastMouseY);
          }, 480);
          return;
        }
        // 3. 野外空地单点/拖拽：短按点地移步；长按 0.34s 自动锁定「随鼠御行」（松手无需按住，移鼠标即走）
        if (state.targetLockCasting) stopContinuousTargetCast(false);
        state.lastCanvasClickAt = now;
        state.lastCanvasClickX = e.clientX;
        state.lastCanvasClickY = e.clientY;
        state.leftWalking = true;
        state.combatEngageUntil = 0;
        state.lastRightDragAt = now;
        if (state.autoRoam) setAutoRoam(false, false);
        BW()?.moveToScreenPoint?.(e.clientX, e.clientY);
        scheduleLongPressWalk();
      }
    });

    const endMouse = () => {
      clearLongPressWalkTimer();
      state.rightHolding = false;
      state.leftWalking = false;
      stopLeftHoldSlash();
    };
    root.addEventListener('pointerup', endMouse);
    root.addEventListener('pointercancel', endMouse);
    root.addEventListener('blur', () => stopCursorFollowWalk(false));
    document.addEventListener('keydown', (e) => {
      if (state.cursorFollowWalk && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Escape'].includes(e.code)) {
        stopCursorFollowWalk(false);
      }
    });

    canvas.addEventListener('wheel', (e) => {
      if (state.moyuMode > 0 || isAnyModalOpen()) return;
      e.preventDefault();
      BW()?.zoomBy?.(e.deltaY);
    }, { passive: false });
  }

  function bindKeyboardControls() {
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tgt = e.target;
      const inEditable = Boolean(
        tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.tagName === 'SELECT' || tgt.isContentEditable)
      );

      // Escape 具有最高优先级：退出老板键 -> 关弹卷 -> 关抽屉 -> 秒切全屏老板键
      if (e.code === 'Escape') {
        if (e.repeat) return;
        e.preventDefault();
        dismissOfflineBanner(true);
        if (state.moyuMode === 2) {
          setMoyuMode(0);
          return;
        }
        if (inEditable) {
          tgt.blur?.();
          return;
        }
        if (closeTopmostModal()) return;
        if (state.regionPopoverOpen) {
          closeRegionPopover();
          return;
        }
        if (state.drawerOpen && !state.hudHidden && !document.body.classList.contains('is-hud-hidden')) {
          closeDrawer();
          return;
        }
        if ((state.targetLockCasting || BW()?.getLockedTargetInfo?.()) && !isHeroInTownPeaceZone()) {
          stopContinuousTargetCast(true);
          playSwordChime('normal');
          return;
        }
        setMoyuMode(2);
        return;
      }

      if (inEditable) return;

      if (state.moyuMode > 0) return;

      // Tab：在野外循环切换锁定最近妖物并持续施放飞剑剑诀
      if (e.code === 'Tab' && !inEditable) {
        if (isAnyModalOpen()) return;
        e.preventDefault();
        if (isHeroInTownPeaceZone()) {
          warnTownPeaceZone();
          return;
        }
        const picked = BW()?.cycleNearestTarget?.();
        if (picked) {
          startContinuousTargetCast(picked);
        } else {
          toast('附近暂无可锁定妖物');
        }
        return;
      }

      // H：隐藏/显示界面 HUD
      if (e.code === 'KeyH') {
        if (e.repeat || isAnyModalOpen()) return;
        e.preventDefault();
        toggleHudHidden();
        return;
      }

      if (isAnyModalOpen()) return;

      // WASD / 方向键自由移动
      if (MOVE_KEY_CODES.has(e.code)) {
        e.preventDefault();
        if (!state.keys.has(e.code)) {
          state.keys.add(e.code);
          syncMoveVector();
        }
        return;
      }

      // Shift：已精简瞬步，保持按键无害静默（零报错）
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        return;
      }

      // Space：朝鼠标方向挥剑
      if (e.code === 'Space') {
        e.preventDefault();
        void performManualSlash(state.lastMouseX, state.lastMouseY);
        return;
      }

      if (e.repeat) return;

      // Q：剑灵绝技
      if (e.code === 'KeyQ') {
        e.preventDefault();
        void triggerSpiritAssistCast();
        return;
      }

      // E：万剑归宗
      if (e.code === 'KeyE') {
        e.preventDefault();
        triggerUlt();
        return;
      }

      // R：开关自动御敌挂机
      if (e.code === 'KeyR') {
        e.preventDefault();
        setAutoRoam(!state.autoRoam, true);
        return;
      }

      // F：开启附近地面首领宝箱
      if (e.code === 'KeyF') {
        e.preventDefault();
        const openedByWorld = BW()?.openNearestBossChest?.();
        if (!openedByWorld) {
          const pending = Array.isArray(state.world?.pending_boss_chests) ? state.world.pending_boss_chests : [];
          const nextChest = pending.find((c) => c && !c.opened && (c.id || c.chest_id));
          if (nextChest) void handleBossChestOpen(nextChest);
        }
        return;
      }

      // C：打开/切换人物修行面板；B：打开/切换行囊背包面板
      if (e.code === 'KeyC') {
        e.preventDefault();
        if (state.hudHidden || document.body.classList.contains('is-hud-hidden')) return;
        toggleDrawer('cult');
        return;
      }
      if (e.code === 'KeyB') {
        e.preventDefault();
        if (state.hudHidden || document.body.classList.contains('is-hud-hidden')) return;
        toggleDrawer('bag');
        return;
      }

      // 1–5：切换右侧宣纸抽屉（隐藏 HUD 模式下忽略抽屉热键）
      const drawerId = DRAWER_KEY_MAP[e.code];
      if (drawerId) {
        e.preventDefault();
        if (state.hudHidden || document.body.classList.contains('is-hud-hidden')) return;
        toggleDrawer(drawerId);
      }
    });

    document.addEventListener('keyup', (e) => {
      if (MOVE_KEY_CODES.has(e.code) && state.keys.has(e.code)) {
        state.keys.delete(e.code);
        syncMoveVector();
      }
    });

    root.addEventListener('blur', () => {
      clearMovementInputs();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearMovementInputs();
    });
  }

  function bindUiEvents() {
    // 右上老板键与界面控制工具条
    $('#hud-jade-chip')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.bagSeg = 'mall';
      openDrawer('bag');
      playSwordChime('normal');
    });
    $('#btn-boss-key')?.addEventListener('click', () => setMoyuMode(2));
    $('#btn-toggle-junk-drops')?.addEventListener('click', () => void toggleHideJunkDrops());
    $('#btn-toggle-hud')?.addEventListener('click', () => toggleHudHidden());

    // 老板键监控台顶部与底部操作按钮（静默操作，无游戏弹窗）
    $('#btn-bk-exit')?.addEventListener('click', () => setMoyuMode(0));
    $('#btn-exit-boss-key')?.addEventListener('click', () => setMoyuMode(0));
    $('#btn-bk-roam')?.addEventListener('click', () => {
      const next = !state.autoRoam;
      setAutoRoam(next, false);
      setTextIfChanged('bk-harvest-feedback', next ? '巡检状态已切换：自动巡检中' : '巡检状态已切换：待机中');
      renderBossKey();
    });
    $('#btn-bk-harvest')?.addEventListener('click', async () => {
      const btn = $('#btn-bk-harvest');
      if (btn) btn.disabled = true;
      setTextIfChanged('bk-sync-pill', '同步中…');
      try {
        const ic = state.world?.idle_combat || state.world?.zone?.idle_reward || null;
        const hasIdle = Boolean(ic && (Number(ic.exp || 0) > 0 || Number(ic.gold || 0) > 0 || Number(ic.spirit || 0) > 0));
        if (hasIdle) {
          await doAction('claim_idle_combat', {}, true);
        }
        await doAction('dongfu_harvest_all', {}, true);
        setTextIfChanged('bk-sync-pill', '已同步收益');
        setTextIfChanged('bk-harvest-feedback', `收益与洞府产出已静默入账 · ${formatBossClock()}`);
      } catch {
        setTextIfChanged('bk-sync-pill', '同步完成');
        setTextIfChanged('bk-harvest-feedback', `节点遥测已刷新 · ${formatBossClock()}`);
      } finally {
        if (btn) btn.disabled = false;
        renderBossKey();
      }
    });

    // 地标胶囊 -> 展开/收起山海八域御剑传送浮窗
    $('#web-landmark-pill')?.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleRegionPopover();
    });

    // 单线程日程胶囊 -> 展开/收起日程快切浮窗
    $('#web-schedule-pill')?.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleSchedulePopover();
    });
    $('#web-schedule-popover')?.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-xx-sched-quick]');
      if (!btn || btn.disabled) return;
      e.stopPropagation();
      const act = btn.dataset.xxSchedQuick;
      closeSchedulePopover();
      if (act === 'meditate') {
        const res = await doAction('xx_schedule_set', { mode: 'meditate', target_id: '', count: 0 });
        if (res) playSwordChime('normal');
      } else if (act === 'resume') {
        const res = await doAction('xx_schedule_resume', {});
        if (res) playSwordChime('crit');
      } else if (act === 'dongfu') {
        openDrawer('dongfu');
      } else if (act === 'adventure') {
        openDrawer('adventure');
      }
    });

    // 按当前境界赴对应升仙台
    $('#btn-warp-terrace')?.addEventListener('click', (e) => {
      e.stopPropagation();
      flyToAscensionTerrace();
    });

    // 青云仙镇离线挂机结算浮卡操作
    $('#btn-off-close')?.addEventListener('click', () => {
      dismissOfflineBanner(true);
    });
    $('#btn-off-claim')?.addEventListener('click', async () => {
      const btn = $('#btn-off-claim');
      const hasPending = btn?.dataset.hasPending === '1';
      if (hasPending) {
        const res = await doAction('claim_idle_combat', {}, true);
        dismissOfflineBanner(true);
        if (res?.offline_report) {
          showOfflineReportModal(res.offline_report);
        } else if (res) {
          triggerSpiritBurstFx();
          playSwordChime('victory');
          toast(res.issue || '离线挂机收益已悉数入囊！');
        }
      } else {
        dismissOfflineBanner(true);
        playSwordChime('normal');
        toast('挂机灵气持续积蓄中，随时可出城御敌！');
      }
    });
    $('#btn-off-roam')?.addEventListener('click', () => {
      dismissOfflineBanner(true);
      const targetRegionId = resolveActiveWildRegionId();
      teleportToRegion(targetRegionId);
      setAutoRoam(true, false);
      toast('御剑出城御敌，自动斩妖挂机已开启 (R)');
    });

    // 八域传送按钮点击 -> 御剑瞬抵
    $('#web-region-grid')?.addEventListener('click', (e) => {
      const btn = e.target?.closest?.('.web-region-btn');
      if (!btn) return;
      e.stopPropagation();
      dismissOfflineBanner(true);
      teleportToRegion(btn.dataset.regionId || '', btn.dataset.regionName || '');
    });

    // 点击浮窗外部自动收起八域传送浮窗 & 日程快切浮窗
    document.addEventListener('pointerdown', (e) => {
      if (state.regionPopoverOpen) {
        const pop = $('#web-region-popover');
        const pill = $('#web-landmark-pill');
        if (!pop?.contains(e.target) && !pill?.contains(e.target)) {
          closeRegionPopover();
        }
      }
      if (state.schedulePopoverOpen) {
        const spop = $('#web-schedule-popover');
        const spill = $('#web-schedule-pill');
        if (!spop?.contains(e.target) && !spill?.contains(e.target)) {
          closeSchedulePopover();
        }
      }
    });

    // 点击右上水墨堪舆小地图、「全图」印签或地标文字 -> 打开「山海九州全图」；近景/全览按钮或滚轮切换视距
    const mmCanvasEl = $('#web-minimap-canvas');
    mmCanvasEl?.addEventListener('click', handleMinimapClick);
    mmCanvasEl?.addEventListener('wheel', (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggleMinimapZoomMode(e.deltaY > 0 ? 'world' : 'local');
    }, { passive: false });
    $('#btn-minimap-zoom')?.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMinimapZoomMode();
    });
    $('#btn-open-world-map')?.addEventListener('click', handleMinimapClick);
    $('#btn-minimap-min')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const shell = $('.web-minimap-shell');
      if (!shell) return;
      state.userToggledMinimap = true;
      const minimized = shell.classList.toggle('is-minimized');
      document.body.classList.toggle('is-minimap-min', minimized);
      const btn = $('#btn-minimap-min');
      if (btn) btn.textContent = minimized ? '+' : '−';
    });
    $('#btn-town-chat-toggle')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const box = $('#web-town-chat-box');
      if (!box) return;
      state.userToggledChat = true;
      const collapsed = box.classList.toggle('is-collapsed');
      const btn = $('#btn-town-chat-toggle');
      if (btn) btn.textContent = collapsed ? '+' : '−';
    });
    $('#web-town-chat-box')?.addEventListener('click', (e) => {
      const chBtn = e.target.closest('[data-chat-channel]');
      if (chBtn) {
        const nextCh = chBtn.dataset.chatChannel || 'nearby';
        if (CHAT_CHANNEL_META[nextCh]) {
          state.chatChannel = nextCh;
          if (state.world) renderTownChatBox(state.world, true);
          playSwordChime('normal');
        }
        return;
      }
      const wTargetBtn = e.target.closest('[data-whisper-target]');
      if (wTargetBtn) {
        const nm = String(wTargetBtn.dataset.whisperTarget || '').trim();
        if (nm) {
          state.chatWhisperTarget = nm;
          state.chatChannel = 'whisper';
          if (state.world) renderTownChatBox(state.world, true);
          $('#web-chat-input')?.focus();
          playSwordChime('normal');
        }
        return;
      }
      const openSectBtn = e.target.closest('[data-open-sect-from-chat]');
      if (openSectBtn) {
        openDrawer('sect');
        return;
      }
    });
    $('#web-chat-whisper-select')?.addEventListener('change', (e) => {
      state.chatWhisperTarget = String(e.target.value || '').trim() || '青衫听雨';
      if (state.world) renderTownChatBox(state.world, true);
    });
    $('#web-chat-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const inp = $('#web-chat-input');
      const text = String(inp?.value || '').trim();
      if (!text) return;
      const channel = CHAT_CHANNEL_META[state.chatChannel] ? state.chatChannel : 'nearby';
      if (channel === 'sect' && !state.world?.sect?.sect_id) {
        toast('尚未拜入仙宗，请先前往【宗门】加入仙宗', true);
        return;
      }
      const target_name = channel === 'whisper' ? String(state.chatWhisperTarget || '').trim() : '';
      if (channel === 'whisper' && !target_name) {
        toast('请先选择私聊对象', true);
        return;
      }
      if (inp) inp.value = '';
      const payload = { channel, text };
      if (channel === 'whisper') payload.target_name = target_name;
      const res = await doAction('world_say', payload);
      if (res && res.world_chat && state.world) {
        state.world.world_chat = res.world_chat;
        renderTownChatBox(state.world, true);
      }
      setTimeout(() => { try { state._triggerLivePresence?.(); } catch {} }, 3200);
    });
    $('#minimap-loc')?.addEventListener('click', handleMinimapClick);
    $('#minimap-loc')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleMinimapClick(e);
      }
    });

    // 山海九州总览图弹窗交互（缩放 / 拖拽平移 / 域卡聚焦 / 关闭 / 前往历练）
    const wmModalEl = $('#world-map-modal');
    wmModalEl?.addEventListener('click', (e) => {
      if (e.target === wmModalEl || e.target.closest('[data-wm-close]')) {
        closeWorldMapModal();
        return;
      }
      const zoomBtn = e.target.closest('[data-wm-zoom]');
      if (zoomBtn) {
        const zAct = zoomBtn.dataset.wmZoom;
        if (zAct === 'in') setWorldMapZoom((state.wmZoom || 1) + 0.35, { smooth: true });
        else if (zAct === 'out') setWorldMapZoom((state.wmZoom || 1) - 0.35, { smooth: true });
        else if (zAct === 'reset') setWorldMapZoom(WM_ZOOM_MIN, { panX: 0, panY: 0, smooth: true, clearFocus: true });
        playSwordChime('normal');
        return;
      }
      const wmWarp = e.target.closest('[data-wm-warp]');
      if (wmWarp) {
        const rid = wmWarp.dataset.wmWarp;
        closeWorldMapModal();
        if (rid) teleportToRegion(rid);
        return;
      }
      const wmTerrace = e.target.closest('[data-wm-terrace]');
      if (wmTerrace) {
        const tid = wmTerrace.dataset.wmTerrace;
        closeWorldMapModal();
        if (tid) flyToAscensionTerrace(tid);
        return;
      }
      const focusCard = e.target.closest('[data-wm-focus]');
      if (focusCard) {
        focusWorldMapRegion(focusCard.dataset.wmFocus);
        return;
      }
      if (e.target.closest('[data-world-map-go]')) {
        closeWorldMapModal();
        openDrawer('adventure');
        playSwordChime('normal');
      }
    });
    document.addEventListener('click', (e) => {
      const mapSwitchBtn = e.target.closest('[data-world-map-switch]');
      if (mapSwitchBtn) {
        e.stopPropagation();
        const mid = mapSwitchBtn.dataset.worldMapSwitch;
        if (mapSwitchBtn.closest('#world-map-modal')) closeWorldMapModal();
        if (mid) void switchWorldMap(mid);
        return;
      }
      const advMapTab = e.target.closest('[data-adv-map-tab]');
      if (advMapTab) {
        state.advMapFilter = advMapTab.dataset.advMapTab;
        if (state.drawerOpen) renderDrawer();
      }
    });
    wmModalEl?.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const wmWarp = e.target.closest('[data-wm-warp]');
      if (wmWarp) {
        const rid = wmWarp.dataset.wmWarp;
        closeWorldMapModal();
        if (rid) teleportToRegion(rid);
        return;
      }
      const wmTerrace = e.target.closest('[data-wm-terrace]');
      if (wmTerrace) {
        const tid = wmTerrace.dataset.wmTerrace;
        closeWorldMapModal();
        if (tid) flyToAscensionTerrace(tid);
        return;
      }
      const focusCard = e.target.closest('[data-wm-focus]');
      if (focusCard) {
        e.preventDefault();
        focusWorldMapRegion(focusCard.dataset.wmFocus);
      }
    });
    wmModalEl?.addEventListener('wheel', (e) => {
      const wrap = e.target.closest('.wm-canvas-wrap');
      if (!wrap) return;
      e.preventDefault();
      e.stopPropagation();
      const step = e.deltaY < 0 ? 0.22 : -0.22;
      setWorldMapZoom((state.wmZoom || 1) + step, { smooth: false });
    }, { passive: false });
    wmModalEl?.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const wrap = e.target.closest('.wm-canvas-wrap');
      if (!wrap || e.target.closest('.wm-zoom-toolbar')) return;
      if ((state.wmZoom || 1) <= 1.01) return;
      state.wmDrag = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        origPanX: state.wmPanX || 0,
        origPanY: state.wmPanY || 0,
        wrap,
      };
      wrap.classList.add('is-dragging');
      try { wrap.setPointerCapture?.(e.pointerId); } catch {}
    });
    wmModalEl?.addEventListener('pointermove', (e) => {
      const d = state.wmDrag;
      if (!d || e.pointerId !== d.pointerId) return;
      state.wmPanX = d.origPanX + (e.clientX - d.startX);
      state.wmPanY = d.origPanY + (e.clientY - d.startY);
      applyWorldMapTransform(false);
    });
    const endWmDrag = (e) => {
      const d = state.wmDrag;
      if (!d || (e && e.pointerId !== undefined && e.pointerId !== d.pointerId)) return;
      d.wrap?.classList.remove('is-dragging');
      try { d.wrap?.releasePointerCapture?.(d.pointerId); } catch {}
      state.wmDrag = null;
    };
    wmModalEl?.addEventListener('pointerup', endWmDrag);
    wmModalEl?.addEventListener('pointercancel', endWmDrag);

    // 底部独立战斗技能排
    $('#btn-skill-basic')?.addEventListener('click', () => {
      void performManualSlash(state.lastMouseX, state.lastMouseY);
    });
    $('#btn-spirit-skill')?.addEventListener('click', () => void triggerSpiritAssistCast());
    $('#btn-ult')?.addEventListener('click', () => triggerUlt());
    $('#btn-auto-roam')?.addEventListener('click', () => setAutoRoam(!state.autoRoam, true));
    $('#web-xx-spell-strip')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-xx-cast-slot]');
      if (!btn) return;
      e.stopPropagation();
      void performLockedSpellCast(Number(btn.dataset.xxCastSlot || 0));
    });
    $('#btn-unlock-target')?.addEventListener('click', (e) => {
      e.stopPropagation();
      stopContinuousTargetCast(true);
      playSwordChime('normal');
    });

    // 顶部御剑自动寻路道标浮条：瞬移 / 取消
    $('#btn-rally-instant')?.addEventListener('click', () => {
      BW()?.instantArriveRally?.();
      triggerWarpFlash();
      playSwordChime('dash');
    });
    $('#btn-rally-cancel')?.addEventListener('click', () => {
      BW()?.cancelRally?.();
      const pill = $('#web-rally-pill');
      if (pill) pill.hidden = true;
      toast('已取消御剑寻路');
    });

    // 六步渐进问道指引卡交互
    $('#btn-guide-intro')?.addEventListener('click', () => {
      openIntroStory(0);
    });
    $('#btn-guide-dismiss')?.addEventListener('click', async () => {
      const g8 = state.world?.xx?.guide8 || null;
      if (g8 && g8.active && !g8.dismissed) {
        const res = await doAction('xx_guide8_skip', { dismissed: true });
        if (res) {
          state.guideCacheKey = '';
          renderGuideCard();
        }
        return;
      }
      const res = await doAction('guide_dismiss', { dismissed: true });
      if (res) toast('已收起引导，可在「5 设置 → 新手引导」随时开启');
    });
    $('#btn-guide-go')?.addEventListener('click', async () => {
      const GUIDE_STEP_TARGET_MAP = {
        g1_solo: 'adventure_solo',
        g2_bag: 'bag',
        g3_forge: 'cultivate',
        g4_dongfu: 'dongfu',
        g5_squad: 'adventure_squad',
        g6_ascend: 'ascend',
      };
      const rawTgt = state.guideTarget || 'adventure_solo';
      const tgt = GUIDE_STEP_TARGET_MAP[rawTgt] || rawTgt;
      if (tgt === 'claim' && state.guideClaimStepId) {
        const res = await doAction('guide_claim_step', { step_id: state.guideClaimStepId });
        if (res) {
          playSwordChime('victory');
          triggerSpiritBurstFx();
          state.guideCacheKey = '';
          renderGuideCard();
          if (!res.issue && res.message) toast(res.message);
        }
        return;
      }
      if (tgt === 'dismiss') {
        await doAction('guide_dismiss', { dismissed: true });
        return;
      }
      if (tgt === 'adventure_solo') {
        state.adventureMode = 'solo';
        openDrawer('adventure');
        renderDrawer(true);
        return;
      }
      if (tgt === 'adventure_squad') {
        if (!isFeatureUnlocked('squad')) {
          playSwordChime('normal');
          toast(getUnlockHint('squad'));
          return;
        }
        state.adventureMode = 'squad';
        openDrawer('adventure');
        renderDrawer(true);
        return;
      }
      if (tgt === 'ascend') {
        if (!isFeatureUnlocked('cultivate')) {
          playSwordChime('normal');
          toast(getUnlockHint('cultivate'));
          return;
        }
        closeDrawer();
        dismissOfflineBanner(true);
        flyToAscensionTerrace();
        return;
      }
      if (tgt === 'dao') {
        closeDrawer();
        dismissOfflineBanner(true);
        if (isHeroInTownPeaceZone()) {
          const targetRegionId = resolveActiveWildRegionId();
          const bw = BW();
          if (bw && typeof bw.flyToRegionRally === 'function') {
            bw.flyToRegionRally(targetRegionId, { label: '', squadRally: false });
          } else {
            teleportToRegion(targetRegionId);
            setAutoRoam(true, false);
          }
        } else {
          void performManualSlash(Math.round((root.innerWidth || 1280) * 0.5), Math.round((root.innerHeight || 720) * 0.5));
        }
        return;
      }
      openDrawer(tgt);
    });

    // 底部冠顶修为渡劫条交互
    $('#web-bbar-track')?.addEventListener('click', () => {
      openAnalyticsModal();
    });
    $('#web-bbar-ascend-btn')?.addEventListener('click', () => {
      const btn = $('#web-bbar-ascend-btn');
      if (btn?.dataset.canAscend === '1' || state.world?.ascension?.can_attempt) {
        warpToAscensionTerrace();
      } else if (isFeatureUnlocked('cultivate')) {
        openDrawer('cultivate');
      } else {
        playSwordChime('normal');
        toast(getUnlockHint('cultivate'));
      }
    });

    // 统一问道目标条：主行快捷按钮 + 悬停弹卷内所有目标/下境/效率操作委托
    $('#btn-guide-analytics')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openAnalyticsModal();
    });
    $('#guide-strip')?.addEventListener('click', async (e) => {
      const quickBtn = e.target.closest('#btn-guide-quick');
      if (quickBtn) {
        e.stopPropagation();
        const qa = state.guideQuickAction || '';
        if (qa === 'guide8_quick' && state.guide8Action) {
          const ga = state.guide8Action;
          if (ga.kind === 'ack') {
            openGuide8FocusOverlay('g1_intro');
          } else if (ga.kind === 'claim' && ga.step_id) {
            const res = await doAction('xx_guide8_claim', { step_id: ga.step_id });
            if (res) {
              playSwordChime('victory');
              triggerSpiritBurstFx();
              state.guideCacheKey = '';
              renderGuideCard();
              const nextStep = state.world?.xx?.guide8?.current_step;
              if (nextStep && state.world?.xx?.guide8?.active && !state.world?.xx?.guide8?.dismissed) {
                openGuide8FocusOverlay(nextStep.id);
              }
            }
          } else {
            openGuide8FocusOverlay(ga.step_id);
          }
          return;
        }
        if (qa === 'legacy_go') {
          $('#btn-guide-go')?.click();
        } else if (qa) {
          handleCharterAction(qa);
        }
        return;
      }
      const g8Ack = e.target.closest('[data-g8-ack]');
      if (g8Ack) {
        e.stopPropagation();
        openGuide8FocusOverlay('g1_intro');
        return;
      }
      const g8Tour = e.target.closest('[data-g8-tour]');
      if (g8Tour) {
        e.stopPropagation();
        openTownTourOverlay(Number(g8Tour.dataset.g8Tour || 0));
        return;
      }
      const g8Focus = e.target.closest('[data-g8-focus]');
      if (g8Focus) {
        e.stopPropagation();
        openGuide8FocusOverlay();
        return;
      }
      const g8Claim = e.target.closest('[data-g8-claim]');
      if (g8Claim) {
        e.stopPropagation();
        const res = await doAction('xx_guide8_claim', { step_id: g8Claim.dataset.g8Claim });
        if (res) {
          playSwordChime('victory');
          triggerSpiritBurstFx();
          state.guideCacheKey = '';
          renderGuideCard();
          const nextStep = state.world?.xx?.guide8?.current_step;
          if (nextStep && state.world?.xx?.guide8?.active && !state.world?.xx?.guide8?.dismissed) {
            openGuide8FocusOverlay(nextStep.id);
          }
        }
        return;
      }
      const g8Go = e.target.closest('[data-g8-go]');
      if (g8Go) {
        e.stopPropagation();
        openGuide8FocusOverlay(g8Go.dataset.g8Go);
        return;
      }
      const g8Skip = e.target.closest('[data-g8-skip]');
      if (g8Skip) {
        e.stopPropagation();
        const res = await doAction('xx_guide8_skip', { dismissed: true });
        if (res) { state.guideCacheKey = ''; renderGuideCard(); }
        return;
      }
      const wnrBtn = e.target.closest('[data-wnr-act]');
      if (wnrBtn) {
        e.stopPropagation();
        const act = wnrBtn.dataset.wnrAct;
        if (act === 'ascend') warpToAscensionTerrace();
        else if (act === 'cultivate') openDrawer('cultivate');
        else if (act === 'analytics') openAnalyticsModal();
        return;
      }
      const claimBanner = e.target.closest('#charter-claim-banner');
      if (claimBanner) {
        handleCharterAction('claim_stage_task');
        return;
      }
      const actBtn = e.target.closest('[data-charter-action]');
      if (actBtn) {
        handleCharterAction(actBtn.dataset.charterAction);
      }
    });

    $('#btn-recommend-gear')?.addEventListener('click', async () => {
      const res = await doAction('bag_equip_recommended', {});
      if (res) {
        triggerSpiritBurstFx();
        playSwordChime('victory');
        spiritSay('推荐新装已穿戴妥当，战力大增！');
      }
    });

    // 左上直显效率条（若存在）& 右下下境突破详情卡交互
    $('#btn-hud-analytics')?.addEventListener('click', () => {
      openAnalyticsModal();
    });

    $('#web-next-realm-card')?.addEventListener('click', (e) => {
      const actBtn = e.target.closest('[data-wnr-act]');
      if (!actBtn) return;
      const act = actBtn.dataset.wnrAct;
      if (act === 'ascend') {
        warpToAscensionTerrace();
      } else if (act === 'cultivate') {
        openDrawer('cultivate');
      } else if (act === 'analytics') {
        openAnalyticsModal();
      }
    });

    $('#analytics-modal')?.addEventListener('click', (e) => {
      if (e.target === $('#analytics-modal') || e.target.closest('#btn-close-analytics')) {
        $('#analytics-modal').hidden = true;
      }
    });

    // 新手问道 · 黑幕单步水墨指引覆层交互
    $('#guide8-focus-overlay')?.addEventListener('click', async (e) => {
      if (e.target === $('#guide8-focus-overlay')) {
        closeGuide8FocusOverlay();
        return;
      }
      const btn = e.target.closest('[data-g8f-act]');
      if (!btn) return;
      e.stopPropagation();
      const act = btn.dataset.g8fAct;
      const stepId = btn.dataset.g8fStep || state.guide8OverlayStepId;
      if (act === 'later') {
        closeGuide8FocusOverlay();
        return;
      }
      if (act === 'skip') {
        closeGuide8FocusOverlay();
        const res = await doAction('xx_guide8_skip', { dismissed: true });
        if (res) { state.guideCacheKey = ''; renderGuideCard(); }
        return;
      }
      if (act === 'ack') {
        const res = await doAction('xx_guide8_ack', {});
        if (res) {
          playSwordChime('victory');
          state.guideCacheKey = '';
          renderGuideCard();
          const nextStep = state.world?.xx?.guide8?.current_step;
          if (nextStep && nextStep.id !== 'g1_intro') {
            openGuide8FocusOverlay(nextStep.id);
          } else {
            closeGuide8FocusOverlay();
          }
        }
        return;
      }
      if (act === 'claim' && stepId) {
        const res = await doAction('xx_guide8_claim', { step_id: stepId });
        if (res) {
          playSwordChime('victory');
          triggerSpiritBurstFx();
          state.guideCacheKey = '';
          renderGuideCard();
          const nextStep = state.world?.xx?.guide8?.current_step;
          if (nextStep && state.world?.xx?.guide8?.active && !state.world?.xx?.guide8?.dismissed) {
            openGuide8FocusOverlay(nextStep.id);
          } else {
            closeGuide8FocusOverlay();
          }
        }
        return;
      }
      if (act === 'go' && stepId) {
        closeGuide8FocusOverlay();
        navigateGuide8Step(stepId);
        const script = GUIDE8_STEP_SCRIPTS[stepId];
        if (script?.spotSelector) applyGuide8Spotlight(script.spotSelector);
        return;
      }
      if (act === 'tour-next') {
        openTownTourOverlay(Number(btn.dataset.g8fVal || 0));
        return;
      }
      if (act === 'tour-market') {
        closeGuide8FocusOverlay();
        state.bagSeg = 'market';
        openDrawer('bag');
        renderDrawer(true);
        return;
      }
      if (act === 'tour-terrace') {
        closeGuide8FocusOverlay();
        flyToAscensionTerrace(btn.dataset.g8fVal || null);
        return;
      }
    });

    $('#intro-dialogue-modal')?.addEventListener('click', (e) => {
      if (e.target === $('#intro-dialogue-modal')) {
        completeIntroStory(true);
        return;
      }
      const actBtn = e.target.closest('[data-intro-act]');
      if (!actBtn) return;
      const act = actBtn.dataset.introAct;
      if (act === 'next') {
        state.introStoryScene = Math.min(2, Number(state.introStoryScene || 0) + 1);
        renderIntroStoryModal();
        playSwordChime('normal');
      } else if (act === 'skip' || act === 'finish') {
        playSwordChime(act === 'finish' ? 'victory' : 'normal');
        completeIntroStory(true);
      }
    });

    // 本命飞剑徽章互动（播报剑意状态并触发剑气共鸣）
    $('#spirit-companion')?.addEventListener('click', () => {
      triggerSpiritBurstFx();
      playSwordChime('crit');
      spiritSay();
    });

    // 山海奇遇胶囊 & 阶段任务胶囊 & 妖王撤退
    $('#btn-adventure-pill')?.addEventListener('click', () => void triggerAndOpenAdventure());
    $('#quest-strip')?.addEventListener('click', async () => {
      const st = state.world?.stage_task || state.world?.progression?.stage_task;
      if (st && (st.ready || st.can_claim) && st.id) {
        const res = await doAction('stage_task_claim', { task_id: st.id });
        if (res) {
          triggerSpiritBurstFx();
          playSwordChime('victory');
        }
      } else {
        openDrawer('cultivate');
      }
    });
    $('#btn-boss-hp-pill')?.addEventListener('click', async () => {
      const res = await doAction('boss_use_hp_pill', {});
      if (res) {
        playSwordChime('normal');
        if (res.issue) toast(res.issue);
      }
    });
    $('#btn-boss-retreat')?.addEventListener('click', async () => {
      if (state.world?.sword_tomb?.active_battle) {
        await doAction('boss_retreat', {});
      } else if (state.world?.endless_trial?.active) {
        await finishEndlessTrial(false);
      }
    });

    // 右侧宣纸抽屉切换 & 关闭 & 宽卷展开 & 响应式适配 & 轻量手机版切换 (sw150)
    $$('.web-drawer-tab').forEach((btn) => {
      btn.addEventListener('click', () => toggleDrawer(btn.dataset.drawer));
    });
    $$('.web-dq-tab, .web-chat-emo[data-drawer]').forEach((btn) => {
      btn.addEventListener('click', () => openDrawer(btn.dataset.drawer));
    });
    $('#btn-close-drawer')?.addEventListener('click', () => closeDrawer());
    $('#web-drawer-backdrop')?.addEventListener('click', () => closeDrawer());

    const setDrawerWide = (wide) => {
      const isWide = Boolean(wide);
      document.body.classList.toggle('is-drawer-wide', isWide);
      const expBtn = $('#btn-drawer-expand');
      if (expBtn) {
        expBtn.classList.toggle('is-wide', isWide);
        expBtn.setAttribute('aria-pressed', isWide ? 'true' : 'false');
        expBtn.textContent = isWide ? '收窄' : '展宽';
      }
      try { localStorage.setItem('swordidle_drawer_wide', isWide ? '1' : '0'); } catch (_) {}
    };
    $('#btn-drawer-expand')?.addEventListener('click', () => {
      setDrawerWide(!document.body.classList.contains('is-drawer-wide'));
    });

    // 记录显式进入大世界模式（?mode=web），以及点击切轻量手机版时持久化偏好
    try {
      const pMode = new URLSearchParams(location.search).get('mode');
      if (pMode === 'web') localStorage.setItem('swordidle_ui_mode', 'web');
    } catch (_) {}

    document.addEventListener('click', (e) => {
      const swBtn = e.target.closest('[data-switch-mode="mobile"]');
      if (!swBtn) return;
      e.preventDefault();
      try { localStorage.setItem('swordidle_ui_mode', 'mobile'); } catch (_) {}
      location.href = './?mode=mobile';
    });

    // 触屏端点击问道目标条支持点开/收起详情（手机无悬停态）
    $('#guide-compact-bar')?.addEventListener('click', (e) => {
      if (e.target.closest('#btn-guide-quick')) return;
      if ((window.innerWidth || 1280) <= 960) {
        $('#guide-strip')?.classList.toggle('is-tap-open');
      }
    });
    document.addEventListener('pointerdown', (e) => {
      const gs = $('#guide-strip');
      if (gs && gs.classList.contains('is-tap-open') && !e.target.closest('#guide-strip')) {
        gs.classList.remove('is-tap-open');
      }
    }, { passive: true });

    let _respResizeTimer = 0;
    const syncResponsiveViewport = () => {
      const vw = window.innerWidth || 1280;
      const isCompact = vw <= 960;
      document.body.classList.toggle('is-compact-viewport', isCompact);
      if (!state.userToggledMinimap) {
        const shell = $('.web-minimap-shell');
        const mBtn = $('#btn-minimap-min');
        if (shell) {
          shell.classList.toggle('is-minimized', isCompact);
          document.body.classList.toggle('is-minimap-min', isCompact);
          if (mBtn) mBtn.textContent = isCompact ? '+' : '−';
        }
      }
      if (!state.userToggledChat) {
        const box = $('#web-town-chat-box');
        const cBtn = $('#btn-town-chat-toggle');
        if (box) {
          box.classList.toggle('is-collapsed', isCompact);
          if (cBtn) cBtn.textContent = isCompact ? '+' : '−';
        }
      }
    };
    syncResponsiveViewport();
    const onViewportResize = () => {
      if (_respResizeTimer) clearTimeout(_respResizeTimer);
      _respResizeTimer = setTimeout(() => {
        syncResponsiveViewport();
        try { root.WebGLBigWorld?.resize?.(); } catch (_) {}
      }, 120);
    };
    window.addEventListener('resize', onViewportResize, { passive: true });
    window.addEventListener('orientationchange', onViewportResize, { passive: true });

    // 右侧抽屉法器多词条悬浮浮窗事件委托（支持悬停 / 移动跟随 / 键盘聚焦，自动避让视口边缘）
    const drawerEl = $('#web-drawer');
    const drawerBodyEl = $('#web-drawer-body');
    if (drawerEl) {
      drawerEl.addEventListener('mouseover', (e) => {
        const el = e.target.closest('[data-art-tip]');
        if (!el) return;
        showArtifactTooltip(el.dataset.artTip, e.clientX, e.clientY, el);
      });
      drawerEl.addEventListener('mousemove', (e) => {
        if (!state.activeTooltipKey) return;
        const el = e.target.closest('[data-art-tip]');
        if (!el) {
          hideArtifactTooltip();
          return;
        }
        positionArtifactTooltip(e.clientX, e.clientY, el);
      });
      drawerEl.addEventListener('mouseout', (e) => {
        const fromEl = e.target.closest('[data-art-tip]');
        if (!fromEl) return;
        const toEl = e.relatedTarget?.closest?.('[data-art-tip]') || null;
        if (toEl !== fromEl) hideArtifactTooltip();
      });
      drawerEl.addEventListener('focusin', (e) => {
        const el = e.target.closest('[data-art-tip]');
        if (el) showArtifactTooltip(el.dataset.artTip, NaN, NaN, el);
      });
      drawerEl.addEventListener('focusout', (e) => {
        if (e.target.closest('[data-art-tip]')) hideArtifactTooltip();
      });
    }
    if (drawerBodyEl) {
      drawerBodyEl.addEventListener('scroll', hideArtifactTooltip, { passive: true });
    }

    // 抽屉内下拉框即时同步（协作秘境编队 + 战斗心法阈值 + 兼容旧吃药策略 + 强化传承来源）
    $('#web-drawer')?.addEventListener('change', async (e) => {
      const tribGuardSel = e.target.closest('[data-trib-guardian]');
      if (tribGuardSel) {
        state.tribGuardianId = String(tribGuardSel.value || '');
        renderDrawer(true);
        return;
      }
      const enhTrSel = e.target.closest('[data-enh-transfer-select]');
      if (enhTrSel) {
        state.enhTransferFromId = String(enhTrSel.value || '');
        const row = enhTrSel.closest('.v2-enh-transfer-row');
        const trBtn = row?.querySelector('[data-xx-gear-transfer]');
        if (trBtn) trBtn.dataset.transferFrom = state.enhTransferFromId;
        return;
      }
      const ingSel = e.target.closest('[data-xx-ing-qual]');
      if (ingSel) {
        const item_id = ingSel.dataset.xxIngQual || '';
        const need = Number(ingSel.dataset.xxIngNeed || 1);
        const pref = ingSel.value || 'auto';
        ingSel.blur?.();
        const res = await doAction('xx_craft_item_qual_set', { item_id, pref, need });
        if (res) playSwordChime('normal');
        renderDrawer(true);
        return;
      }
      const raidSel = e.target.closest('[data-raid-mate-idx]');
      if (raidSel) {
        const card = $('#coop-raid-card');
        const sels = card ? Array.from(card.querySelectorAll('[data-raid-mate-idx]')) : [];
        const roles = sels.length === 4
          ? sels.map((el) => String(el.value || 'tank'))
          : ['tank', 'healer', 'buffer', 'aoe'];
        const res = await doAction('xx_raid_set_squad', { roles });
        if (res) {
          playSwordChime('normal');
          renderDrawer(true);
        }
        return;
      }
      const mindCtrl = e.target.closest('[data-xx-mind-field]');
      if (mindCtrl) {
        const field = mindCtrl.dataset.xxMindField;
        const val = Number(mindCtrl.value || 30);
        const res = await doAction('xx_mind_set', { [field]: val });
        if (res) playSwordChime('normal');
        return;
      }
      const ctrl = e.target.closest('[data-pill-strategy]');
      if (!ctrl) return;
      const card = $('#pill-strategy-card');
      if (!card) return;
      const res = await doAction('pill_strategy_set', {
        auto_hp_enabled: Boolean(card.querySelector('[data-pill-strategy="auto_hp_enabled"]')?.checked),
        hp_threshold_pct: Number(card.querySelector('[data-pill-strategy="hp_threshold_pct"]')?.value || 50),
        hp_pill_id: String(card.querySelector('[data-pill-strategy="hp_pill_id"]')?.value || 'hp_small'),
        auto_mp_enabled: Boolean(card.querySelector('[data-pill-strategy="auto_mp_enabled"]')?.checked),
        mp_threshold_pct: Number(card.querySelector('[data-pill-strategy="mp_threshold_pct"]')?.value || 30),
        mp_pill_id: String(card.querySelector('[data-pill-strategy="mp_pill_id"]')?.value || 'mp_spirit'),
        auto_buff_atk: Boolean(card.querySelector('[data-pill-strategy="auto_buff_atk"]')?.checked),
        auto_buff_def: Boolean(card.querySelector('[data-pill-strategy="auto_buff_def"]')?.checked),
        auto_buff_exp: Boolean(card.querySelector('[data-pill-strategy="auto_buff_exp"]')?.checked),
      });
      if (res) {
        playSwordChime('normal');
      }
    });

    // 抽屉内部统一事件委托（含手风琴折叠 + 5大聚合面板全部操作）
    $('#web-drawer')?.addEventListener('click', async (e) => {
      // 跨抽屉快速跳转（例如修行/历练 -> 洞府）
      const jumpTarget = e.target.closest('[data-jump-drawer]')?.dataset.jumpDrawer;
      if (jumpTarget) {
        playSwordChime('normal');
        openDrawer(jumpTarget);
        return;
      }

      // 修行破境卡 -> 直抵升仙台
      if (e.target.closest('[data-go-terrace]')) {
        closeDrawer();
        flyToAscensionTerrace();
        return;
      }

      // === sw62 修行 / 洞府 / 行囊 / 历练全套新分页与 xx_* 动作 ===
      const cultSegBtn = e.target.closest('[data-cult-seg]');
      if (cultSegBtn) {
        const nextSeg = cultSegBtn.dataset.cultSeg;
        if (['realm', 'gongfa', 'elements', 'sword'].includes(nextSeg) && state.cultivateSeg !== nextSeg) {
          state.cultivateSeg = nextSeg;
          state.meridianRepickOpen = false;
          playSwordChime('normal');
          renderDrawer(true);
        }
        return;
      }
      if (e.target.closest('[data-go-gongfa]')) {
        state.cultivateSeg = 'gongfa';
        openDrawer('cultivate');
        playSwordChime('normal');
        return;
      }
      if (e.target.closest('[data-go-sect]')) {
        openDrawer('sect');
        playSwordChime('normal');
        return;
      }
      const cultArtUpBtn = e.target.closest('[data-xx-cult-art-up]');
      if (cultArtUpBtn && !cultArtUpBtn.disabled) {
        const mode = String(cultArtUpBtn.dataset.xxCultArtUp || 'gold');
        const res = await doAction('xx_cult_art_upgrade', { use_manual: mode === 'manual' });
        if (res) { triggerSpiritBurstFx(); playSwordChime('victory'); state.lastDrawerRenderKey = ''; renderDrawer(true); }
        return;
      }
      const quickUseBtn = e.target.closest('[data-xx-use-item]');
      if (quickUseBtn && !quickUseBtn.disabled) {
        const item_id = String(quickUseBtn.dataset.xxUseItem || '');
        const quality = String(quickUseBtn.dataset.xxItemQual || 'common');
        if (item_id) {
          const res = await doAction('xx_bag_use', { item_id, quality, qty: 1 });
          if (res) { triggerSpiritBurstFx(); playSwordChime('victory'); state.lastDrawerRenderKey = ''; renderDrawer(true); }
        }
        return;
      }
      const armorySkinBtn = e.target.closest('[data-armory-skin]');
      if (armorySkinBtn) {
        const sid = String(armorySkinBtn.dataset.armorySkin || '');
        if (sid) {
          const ownedArr = Array.isArray(state.world?.xx?.wardrobe?.owned) ? state.world.xx.wardrobe.owned : (root.HeroWardrobe?.owned || ['bamboo']);
          const ownedSet = new Set(['bamboo', ...ownedArr]);
          if (ownedSet.has(sid)) {
            state.armoryPreviewSkinId = '';
            root.HeroWardrobe?.select?.(sid);
            playSwordChime('normal');
            renderDrawer(true);
            const res = await doAction('xx_wardrobe_equip', { skin_id: sid });
            if (res?.world) root.HeroWardrobe?.syncFromWorld?.(res.world);
            renderDrawer(true);
          } else {
            state.armoryPreviewSkinId = sid;
            playSwordChime('normal');
            renderDrawer(true);
            toast('预览该款水墨立绘 · 前往「设置 → 剑修衣橱」可购置穿戴');
          }
        }
        return;
      }
      const bagSegBtn = e.target.closest('[data-bag-seg]');
      if (bagSegBtn) {
        const nextSeg = bagSegBtn.dataset.bagSeg;
        if (['equip', 'inv', 'wh', 'market', 'mall'].includes(nextSeg) && state.bagSeg !== nextSeg) {
          state.bagSeg = nextSeg;
          playSwordChime('normal');
          renderDrawer(true);
        }
        return;
      }
      const jumpDf = e.target.closest('[data-xx-jump-dongfu]')?.dataset.xxJumpDongfu;
      if (jumpDf) {
        state.dongfuSeg = jumpDf;
        playSwordChime('normal');
        openDrawer('dongfu');
        renderDrawer(true);
        return;
      }
      const jumpBag = e.target.closest('[data-xx-jump-bag]')?.dataset.xxJumpBag;
      if (jumpBag) {
        state.bagSeg = jumpBag;
        playSwordChime('normal');
        openDrawer('bag');
        renderDrawer(true);
        return;
      }

      // 手动服晋阶丹破小层
      const breakLayerBtn = e.target.closest('[data-xx-break-layer]');
      if (breakLayerBtn && !breakLayerBtn.disabled) {
        const pq = breakLayerBtn.dataset.xxBreakLayer || '';
        const res = await doAction('xx_break_layer', pq ? { pill_quality: pq } : {});
        if (res) {
          triggerSpiritBurstFx();
          playSwordChime('victory');
        }
        return;
      }

      // 单线程日程：吐纳 / 停止 / 恢复搁置 / 删队列
      const schedSetBtn = e.target.closest('[data-xx-sched-set]');
      if (schedSetBtn && !schedSetBtn.disabled) {
        const mode = schedSetBtn.dataset.xxSchedSet || 'meditate';
        const res = await doAction('xx_schedule_set', { mode, target_id: '', count: 0 });
        if (res) playSwordChime('normal');
        return;
      }
      if (e.target.closest('[data-xx-sched-stop]')) {
        const res = await doAction('xx_schedule_stop', {});
        if (res) playSwordChime('normal');
        return;
      }
      if (e.target.closest('[data-xx-sched-resume]')) {
        const res = await doAction('xx_schedule_resume', {});
        if (res) playSwordChime('crit');
        return;
      }
      const qDelBtn = e.target.closest('[data-xx-sched-qdel]');
      if (qDelBtn) {
        const res = await doAction('xx_schedule_queue_del', { index: Number(qDelBtn.dataset.xxSchedQdel || 0) });
        if (res) playSwordChime('normal');
        return;
      }
      const autoQuickBtn = e.target.closest('[data-xx-auto-quick]');
      if (autoQuickBtn) {
        const hrs = Number(autoQuickBtn.dataset.xxAutoQuick || 8);
        const tail = autoQuickBtn.dataset.xxAutoTail === '1';
        const res = await doAction('xx_schedule_auto_apply', {
          goal: 'smart',
          hours: hrs,
          tail_continue: tail,
          apply_mode: 'replace_start',
        });
        if (res) {
          playSwordChime('normal');
          root.ScheduleModal?.refresh?.();
        }
        return;
      }
      if (e.target.closest('[data-open-schedule-smart]')) {
        root.ScheduleModal?.open?.('smart');
        return;
      }
      if (e.target.closest('[data-open-schedule-modal]') && !e.target.closest('[data-xx-soul-stop]')) {
        root.ScheduleModal?.open?.();
        return;
      }

      // 五行剑脉测定 & 6槽法术栏 & 精研
      const pickP = e.target.closest('[data-xx-pick-primary]');
      if (pickP) {
        const el = pickP.dataset.xxPickPrimary;
        state.meridianPickPrimary = el;
        if (state.meridianPickSecondary === el) {
          state.meridianPickSecondary = XX_ELEMENT_ORDER.find((x) => x !== el) || 'wood';
        }
        playSwordChime('normal');
        renderDrawer(true);
        return;
      }
      const pickS = e.target.closest('[data-xx-pick-secondary]');
      if (pickS && !pickS.disabled) {
        state.meridianPickSecondary = pickS.dataset.xxPickSecondary;
        playSwordChime('normal');
        renderDrawer(true);
        return;
      }
      // 太极八卦剑盘：四步流线跳选 / 详情展开 / 选中节点 / 点亮参悟 (V2)
      const bgStepBtn = e.target.closest('[data-bagua-step]');
      if (bgStepBtn) {
        const ringNum = Number(bgStepBtn.getAttribute('data-bagua-step') || 1);
        const nodes = Array.isArray(state.world?.xx?.bagua?.nodes) ? state.world.xx.bagua.nodes : [];
        const pick = nodes.find((n) => Number(n.ring) === ringNum && n.can_unlock)
          || nodes.find((n) => Number(n.ring) === ringNum && n.unlocked)
          || nodes.find((n) => Number(n.ring) === ringNum);
        if (pick) {
          state.baguaSelectedNode = pick.id;
          playSwordChime('normal');
          renderDrawer(true);
        }
        return;
      }
      if (e.target.closest('[data-bagua-detail-toggle]')) {
        state.baguaDetailOpen = !state.baguaDetailOpen;
        renderDrawer(true);
        return;
      }
      if (e.target.closest('[data-v2-mind-toggle]')) {
        state.advMindOpen = !state.advMindOpen;
        renderDrawer(true);
        return;
      }
      const bgSel = e.target.closest('[data-bagua-select], [data-bagua-jump]');
      if (bgSel) {
        const nid = bgSel.dataset.baguaSelect || bgSel.dataset.baguaJump;
        if (nid) {
          state.baguaSelectedNode = nid;
          playSwordChime('normal');
          renderDrawer(true);
        }
        return;
      }
      const bgUnlock = e.target.closest('[data-bagua-unlock]');
      if (bgUnlock && !bgUnlock.disabled) {
        const nid = bgUnlock.getAttribute('data-bagua-unlock');
        const res = await doAction('xx_bagua_unlock', { node_id: nid });
        if (res) {
          state.baguaSelectedNode = nid;
          triggerSpiritBurstFx();
          playSwordChime('victory');
          renderDrawer(true);
        }
        return;
      }
      if (e.target.closest('[data-xx-meridian-submit]')) {
        const res = await doAction('xx_meridian_set', {
          primary: state.meridianPickPrimary,
          secondary: state.meridianPickSecondary,
        });
        if (res) {
          state.meridianRepickOpen = false;
          triggerSpiritBurstFx();
          playSwordChime('victory');
          renderDrawer(true);
        }
        return;
      }
      if (e.target.closest('[data-xx-meridian-repick]')) {
        const se = state.world?.xx?.sword_elements || {};
        state.meridianPickPrimary = se.primary || 'metal';
        state.meridianPickSecondary = se.secondary || 'wood';
        state.meridianRepickOpen = true;
        playSwordChime('normal');
        renderDrawer(true);
        return;
      }
      if (e.target.closest('[data-xx-meridian-cancel]')) {
        state.meridianRepickOpen = false;
        renderDrawer(true);
        return;
      }
      const clearSlotBtn = e.target.closest('[data-xx-spell-clear]');
      if (clearSlotBtn) {
        e.stopPropagation();
        const res = await doAction('xx_spell_equip', { slot_idx: Number(clearSlotBtn.dataset.xxSpellClear || 0), spell_id: null });
        if (res) playSwordChime('normal');
        return;
      }
      const selSlotEl = e.target.closest('[data-xx-select-slot]');
      if (selSlotEl) {
        state.selectedSpellSlotIdx = Number(selSlotEl.dataset.xxSelectSlot || 0);
        playSwordChime('normal');
        renderDrawer(true);
        return;
      }
      if (e.target.closest('[data-xx-spell-auto]')) {
        const res = await doAction('xx_spell_auto_setup', {});
        if (res) { triggerSpiritBurstFx(); playSwordChime('victory'); }
        return;
      }
      const unlockSpBtn = e.target.closest('[data-xx-spell-unlock]');
      if (unlockSpBtn && !unlockSpBtn.disabled) {
        const res = await doAction('xx_spell_unlock', { spell_id: unlockSpBtn.dataset.xxSpellUnlock });
        if (res) { triggerSpiritBurstFx(); playSwordChime('victory'); }
        return;
      }
      const equipSpBtn = e.target.closest('[data-xx-spell-equip]');
      if (equipSpBtn && !equipSpBtn.disabled) {
        const res = await doAction('xx_spell_equip', {
          slot_idx: Number(state.selectedSpellSlotIdx || 0),
          spell_id: equipSpBtn.dataset.xxSpellEquip,
        });
        if (res) playSwordChime('crit');
        return;
      }
      const refineSpBtn = e.target.closest('[data-xx-spell-refine]');
      if (refineSpBtn && !refineSpBtn.disabled) {
        const [el, stat] = String(refineSpBtn.dataset.xxSpellRefine || '').split(':');
        const res = await doAction('xx_spell_refine', { element: el, stat });
        if (res) { triggerSpiritBurstFx(); playSwordChime('crit'); }
        return;
      }

      // 全基础材万材熔炉淬剑
      const xxSwordFeedBtn = e.target.closest('[data-xx-sword-feed]');
      if (xxSwordFeedBtn && !xxSwordFeedBtn.disabled) {
        const iid = String(xxSwordFeedBtn.dataset.xxSwordFeed || '');
        const qty = String(xxSwordFeedBtn.dataset.feedQty || '1');
        if (iid) {
          const res = await doAction('xx_sword_feed_mat', { item_id: iid, qty: qty === 'all' ? 'all' : Number(qty) || 1 });
          if (res) { triggerSpiritBurstFx(); playSwordChime('victory'); renderDrawer(true); }
        }
        return;
      }

      // 矿锭锻剑（兼容旧入口）
      const xxSwordForgeBtn = e.target.closest('[data-xx-sword-forge]');
      if (xxSwordForgeBtn && !xxSwordForgeBtn.disabled) {
        const res = await doAction('xx_sword_forge_xx', {});
        if (res) { triggerSpiritBurstFx(); playSwordChime('victory'); }
        return;
      }

      // 洞府筛选 & 采集 / 加工日程
      const gFilterBtn = e.target.closest('[data-xx-gather-filter]');
      if (gFilterBtn) {
        state.gatherSkillFilter = gFilterBtn.dataset.xxGatherFilter || 'herb';
        playSwordChime('normal');
        renderDrawer(true);
        return;
      }
      const cqBtn = e.target.closest('[data-xx-craft-qual]');
      if (cqBtn) {
        const pref = cqBtn.dataset.xxCraftQual || 'low';
        if (state.world?.xx) {
          state.world.xx.craft_quality_pref = pref;
          state.world.xx.craft_item_qual_prefs = {};
        }
        playSwordChime('normal');
        renderDrawer(true);
        const res = await doAction('xx_craft_quality_set', { pref });
        if (res) renderDrawer(true);
        return;
      }
      if (e.target.closest('[data-xx-toggle-locked-craft]')) {
        const allow = !Boolean(state.world?.xx?.allow_consume_locked);
        const res = await doAction('xx_craft_locked_pref_set', { allow });
        if (res) {
          playSwordChime('normal');
          renderDrawer(true);
        }
        return;
      }
      const wsUpBtn = e.target.closest('[data-xx-workshop-up]');
      if (wsUpBtn && !wsUpBtn.disabled) {
        const res = await doAction('xx_workshop_upgrade', { workshop_id: wsUpBtn.dataset.xxWorkshopUp });
        if (res) { playSwordChime('victory'); renderDrawer(true); }
        return;
      }
      const swGatherBtn = e.target.closest('[data-xx-soul-gather]');
      if (swGatherBtn && !swGatherBtn.disabled) {
        const res = await doAction('xx_soul_worker_set', { mode: 'gather', target_id: swGatherBtn.dataset.xxSoulGather });
        if (res) { playSwordChime('victory'); renderDrawer(true); }
        return;
      }
      const swCraftBtn = e.target.closest('[data-xx-soul-craft]');
      if (swCraftBtn && !swCraftBtn.disabled) {
        const res = await doAction('xx_soul_worker_set', { mode: 'craft', target_id: swCraftBtn.dataset.xxSoulCraft });
        if (res) { playSwordChime('victory'); renderDrawer(true); }
        return;
      }
      if (e.target.closest('[data-xx-soul-stop]')) {
        const res = await doAction('xx_soul_worker_set', { mode: 'idle', target_id: '' });
        if (res) { playSwordChime('normal'); renderDrawer(true); }
        return;
      }
      const swQuestBtn = e.target.closest('[data-xx-soul-quest-submit]');
      if (swQuestBtn && !swQuestBtn.disabled) {
        const res = await doAction('xx_soul_quest_submit', {});
        if (res) { triggerSpiritBurstFx(); playSwordChime('victory'); renderDrawer(true); }
        return;
      }
      const tFilterBtn = e.target.closest('[data-xx-talisman-filter]');
      if (tFilterBtn) {
        state.talismanSubFilter = tFilterBtn.dataset.xxTalismanFilter === 'talisman' ? 'talisman' : 'jewelry';
        playSwordChime('normal');
        renderDrawer(true);
        return;
      }
      const fFilterBtn = e.target.closest('[data-xx-forge-filter]');
      if (fFilterBtn) {
        state.forgeSubFilter = fFilterBtn.dataset.xxForgeFilter || 'all';
        playSwordChime('normal');
        renderDrawer(true);
        return;
      }
      const whFilterBtn = e.target.closest('[data-xx-wh-filter]');
      if (whFilterBtn) {
        state.whFilter = whFilterBtn.dataset.xxWhFilter || 'all';
        playSwordChime('normal');
        renderDrawer(true);
        return;
      }
      const gatherBtn = e.target.closest('[data-xx-gather]');
      if (gatherBtn && !gatherBtn.disabled) {
        const res = await doAction('xx_schedule_set', {
          mode: 'gather',
          target_id: gatherBtn.dataset.xxGather,
          count: Number(gatherBtn.dataset.xxCount || 0),
          queue: gatherBtn.dataset.xxQueue === '1',
        });
        if (res) playSwordChime('normal');
        return;
      }
      const craftBtn = e.target.closest('[data-xx-craft]');
      if (craftBtn && !craftBtn.disabled) {
        const res = await doAction('xx_schedule_set', {
          mode: 'craft',
          target_id: craftBtn.dataset.xxCraft,
          count: Number(craftBtn.dataset.xxCount || 0),
          queue: craftBtn.dataset.xxQueue === '1',
        });
        if (res) playSwordChime('normal');
        return;
      }

      // 行囊 / 灵仓 / 工具 / 装备强化维修分解
      const selWorn = e.target.closest('[data-select-worn-slot]');
      if (selWorn) {
        const sk = selWorn.dataset.selectWornSlot;
        state.selectedWornSlot = state.selectedWornSlot === sk ? null : sk;
        playSwordChime('normal');
        renderDrawer(true);
        return;
      }
      const togProtBtn = e.target.closest('[data-toggle-enh-protect]');
      if (togProtBtn) {
        state.enhUseProtect = !state.enhUseProtect;
        playSwordChime('normal');
        renderDrawer(true);
        return;
      }
      const togLuckyBtn = e.target.closest('[data-toggle-enh-lucky]');
      if (togLuckyBtn) {
        state.enhUseLucky = !state.enhUseLucky;
        playSwordChime('normal');
        renderDrawer(true);
        return;
      }
      const enhBtn = e.target.closest('[data-xx-gear-enhance]');
      if (enhBtn && !enhBtn.disabled) {
        const res = await doAction('xx_gear_enhance', {
          slot_or_id: enhBtn.dataset.xxGearEnhance,
          use_protect: Boolean(state.enhUseProtect),
          use_lucky: Boolean(state.enhUseLucky),
        });
        if (res) { triggerSpiritBurstFx(); playSwordChime('crit'); }
        return;
      }
      const transferBtn = e.target.closest('[data-xx-gear-transfer]');
      if (transferBtn && !transferBtn.disabled) {
        const row = transferBtn.closest('.v2-enh-transfer-row');
        const selEl = row?.querySelector('[data-enh-transfer-select]');
        const fromId = String(selEl?.value || transferBtn.dataset.transferFrom || '').trim();
        const toId = String(transferBtn.dataset.transferTo || '').trim();
        if (!fromId || !toId) {
          toast('请选择强化传承来源装备', true);
          return;
        }
        const res = await doAction('xx_gear_transfer', { from_id: fromId, to_id: toId });
        if (res) {
          state.enhTransferFromId = '';
          triggerSpiritBurstFx();
          playSwordChime('victory');
        }
        return;
      }
      const rechBtn = e.target.closest('[data-xx-recharge-sim]');
      if (rechBtn && !rechBtn.disabled) {
        const res = await doAction('xx_recharge_sim', { pack_id: rechBtn.dataset.xxRechargeSim });
        if (res) { triggerSpiritBurstFx(); playSwordChime('victory'); }
        return;
      }
      const redeemBtn = e.target.closest('[data-xx-redeem-code]');
      if (redeemBtn && !redeemBtn.disabled) {
        const inp = $('#web-mall-redeem-input');
        const code = String(inp?.value || '').trim();
        if (!code) {
          toast('请输入仙玉兑换码', true);
          inp?.focus();
          return;
        }
        const res = await doAction('xx_redeem_code', { code });
        if (res) {
          if (inp) inp.value = '';
          triggerSpiritBurstFx();
          playSwordChime('victory');
        }
        return;
      }
      const mallBuyBtn = e.target.closest('[data-xx-mall-buy]');
      if (mallBuyBtn && !mallBuyBtn.disabled) {
        const res = await doAction('xx_mall_buy', { item_id: mallBuyBtn.dataset.xxMallBuy });
        if (res) { triggerSpiritBurstFx(); playSwordChime('victory'); }
        return;
      }
      const monthlyBtn = e.target.closest('[data-xx-monthly-claim]');
      if (monthlyBtn && !monthlyBtn.disabled) {
        const res = await doAction('xx_monthly_claim', {});
        if (res) { triggerSpiritBurstFx(); playSwordChime('victory'); }
        return;
      }
      const repBtn = e.target.closest('[data-xx-gear-repair]');
      if (repBtn && !repBtn.disabled) {
        const res = await doAction('xx_gear_repair', { slot_or_id: repBtn.dataset.xxGearRepair });
        if (res) playSwordChime('normal');
        return;
      }
      const decBtn = e.target.closest('[data-xx-gear-decompose]');
      if (decBtn && !decBtn.disabled) {
        const res = await doAction('xx_gear_decompose', { item_id: decBtn.dataset.xxGearDecompose });
        if (res) { state.selectedBagItemId = null; playSwordChime('normal'); }
        return;
      }
      const appraiseBtn = e.target.closest('[data-xx-appraise]');
      if (appraiseBtn && !appraiseBtn.disabled) {
        const res = await doAction('xx_item_appraise', { slot_or_id: appraiseBtn.dataset.xxAppraise });
        if (res) { triggerSpiritBurstFx(); playSwordChime('victory'); }
        return;
      }
      const slotClearBtn = e.target.closest('[data-xx-slot-clear]');
      if (slotClearBtn) {
        const b = slotClearBtn.dataset.xxSlotClear;
        if (b === 'inventory') state.selectedInvKey = '';
        else state.selectedWhKey = '';
        renderDrawer(true);
        return;
      }
      const slotPickBtn = e.target.closest('[data-xx-slot-pick]');
      if (slotPickBtn) {
        const bucket = slotPickBtn.dataset.xxSlotPick || 'inventory';
        const key = slotPickBtn.dataset.xxSlotKey || '';
        const selProp = bucket === 'inventory' ? 'selectedInvKey' : 'selectedWhKey';
        if (state[selProp] === key) {
          // 选中后再次点击：若为可用丹膳/秘籍或工具则直接快捷使用/装备，否则取消选中
          const item_id = slotPickBtn.dataset.xxSlotItem || '';
          const quality = slotPickBtn.dataset.xxSlotQual || 'common';
          const cat = slotPickBtn.dataset.xxSlotCat || '';
          if (slotPickBtn.dataset.xxSlotUsable === '1' && cat !== 'chest') {
            const res = await doAction('xx_bag_use', { item_id, quality, qty: 1, use_talisman: false });
            if (res) { triggerSpiritBurstFx(); playSwordChime('victory'); }
            return;
          }
          if (slotPickBtn.dataset.xxSlotTool === '1') {
            const tool_slot = slotPickBtn.dataset.xxSlotToolSlot || '';
            const res = await doAction('xx_equip_tool', { tool_slot, item_id, quality });
            if (res) { triggerSpiritBurstFx(); playSwordChime('crit'); }
            return;
          }
          state[selProp] = '';
          renderDrawer(true);
          return;
        }
        state[selProp] = key;
        playSwordChime('normal');
        renderDrawer(true);
        return;
      }
      const depBtn = e.target.closest('[data-xx-deposit-all]');
      if (depBtn && !depBtn.disabled) {
        const res = await doAction('xx_bag_deposit_all', {});
        if (res) { state.selectedInvKey = ''; triggerSpiritBurstFx(); playSwordChime('victory'); }
        return;
      }
      const useXxBtn = e.target.closest('[data-xx-bag-use]');
      if (useXxBtn && !useXxBtn.disabled) {
        const [item_id, quality] = String(useXxBtn.dataset.xxBagUse || '').split('|');
        const use_talisman = useXxBtn.dataset.xxUseTalisman === '1';
        const qty = Math.max(1, Number(useXxBtn.dataset.xxUseQty || 1));
        const res = await doAction('xx_bag_use', { item_id, quality, qty, use_talisman });
        if (res) { triggerSpiritBurstFx(); playSwordChime('victory'); }
        return;
      }
      const eqToolBtn = e.target.closest('[data-xx-equip-tool]');
      if (eqToolBtn && !eqToolBtn.disabled) {
        const [tool_slot, item_id, quality] = String(eqToolBtn.dataset.xxEquipTool || '').split('|');
        const res = await doAction('xx_equip_tool', { tool_slot, item_id, quality: quality || '' });
        if (res) { triggerSpiritBurstFx(); playSwordChime('crit'); }
        return;
      }
      const wdBtn = e.target.closest('[data-xx-bag-withdraw]');
      if (wdBtn && !wdBtn.disabled) {
        const [item_id, quality, qtyStr] = String(wdBtn.dataset.xxBagWithdraw || '').split('|');
        const res = await doAction('xx_bag_withdraw', { item_id, quality, qty: Number(qtyStr || 1) });
        if (res) playSwordChime('normal');
        return;
      }
      const lockBtn = e.target.closest('[data-xx-bag-lock]');
      if (lockBtn) {
        const res = await doAction('xx_bag_lock', { source: 'warehouse', key: lockBtn.dataset.xxBagLock });
        if (res) playSwordChime('normal');
        return;
      }
      const sellBtn = e.target.closest('[data-xx-bag-sell]');
      if (sellBtn && !sellBtn.disabled) {
        const [source, item_id, quality, qtyStr] = String(sellBtn.dataset.xxBagSell || '').split('|');
        const res = await doAction('xx_bag_sell', { source, item_id, quality, qty: Number(qtyStr || 1) });
        if (res) playSwordChime('normal');
        return;
      }
      if (e.target.closest('[data-xx-sell-batch-low]')) {
        const res = await doAction('xx_bag_sell', { source: 'warehouse', batch_low: true });
        if (res) playSwordChime('crit');
        return;
      }

      // 战斗心法预设 & 策略
      const presetBtn = e.target.closest('[data-xx-mind-preset]');
      if (presetBtn) {
        const res = await doAction('xx_mind_set', { preset: presetBtn.dataset.xxMindPreset });
        if (res) playSwordChime('normal');
        return;
      }
      const stratBtn = e.target.closest('[data-xx-mind-strategy]');
      if (stratBtn) {
        const res = await doAction('xx_mind_set', { strategy: stratBtn.dataset.xxMindStrategy });
        if (res) playSwordChime('normal');
        return;
      }

      // 历练 3 分页切换（山海猎妖 | 青云剑令 | 山海剑藏录）
      const advSegBtn = e.target.closest('[data-adv-seg]');
      if (advSegBtn) {
        const nextSeg = advSegBtn.dataset.advSeg;
        if (['hunt', 'commission', 'codex'].includes(nextSeg) && state.advSeg !== nextSeg) {
          state.advSeg = nextSeg;
          playSwordChime('normal');
          renderDrawer(true);
        }
        return;
      }
      const commClaimBtn = e.target.closest('[data-xx-comm-claim]');
      if (commClaimBtn && !commClaimBtn.disabled) {
        const res = await doAction('xx_commission_claim', { commission_id: commClaimBtn.dataset.xxCommClaim });
        if (res) { triggerSpiritBurstFx(); playSwordChime('victory'); }
        return;
      }
      const commChestBtn = e.target.closest('[data-xx-comm-chest]');
      if (commChestBtn && !commChestBtn.disabled) {
        const res = await doAction('xx_commission_claim', { chest_at: Number(commChestBtn.dataset.xxCommChest || 30) });
        if (res) { triggerSpiritBurstFx(); playSwordChime('victory'); }
        return;
      }
      const marketCatBtn = e.target.closest('[data-xx-market-cat]');
      if (marketCatBtn) {
        state.marketCatFilter = marketCatBtn.dataset.xxMarketCat || 'all';
        playSwordChime('normal');
        renderDrawer(true);
        return;
      }
      const goMarketBtn = e.target.closest('[data-go-market-tab]');
      if (goMarketBtn) {
        state.bagSeg = 'market';
        state.marketCatFilter = goMarketBtn.dataset.goMarketTab || 'all';
        openDrawer('bag');
        playSwordChime('normal');
        return;
      }
      const marketBuyBtn = e.target.closest('[data-xx-market-buy]');
      if (marketBuyBtn && !marketBuyBtn.disabled) {
        const res = await doAction('xx_market_buy', {
          good_id: marketBuyBtn.dataset.xxMarketBuy,
          qty: Number(marketBuyBtn.dataset.xxQty || 1),
        });
        if (res) { playSwordChime('crit'); renderDrawer(true); }
        return;
      }
      const townTourBtn = e.target.closest('[data-open-town-tour]');
      if (townTourBtn) {
        openTownTourOverlay(Number(townTourBtn.dataset.openTownTour || 0));
        return;
      }
      const offModeBtn = e.target.closest('[data-xx-offline-mode]');
      if (offModeBtn) {
        const mode = offModeBtn.dataset.xxOfflineMode || 'wander';
        const res = await doAction('xx_offline_mode_set', { mode });
        if (res) playSwordChime('normal');
        return;
      }

      if (e.target.closest('[data-jump-soul-quest]')) {
        state.dongfuSeg = 'soul_quest';
        openDrawer('dongfu');
        playSwordChime('normal');
        return;
      }
      // 洞府百艺分页切换（含筑基一次性「铸魂」分页）
      const dfSegBtn = e.target.closest('[data-df-seg]');
      if (dfSegBtn) {
        const nextSeg = dfSegBtn.dataset.dfSeg;
        if (['gather', 'alchemy', 'forge', 'cook', 'talisman', 'soul_quest', 'herbs', 'craft', 'scripture'].includes(nextSeg) && state.dongfuSeg !== nextSeg) {
          state.dongfuSeg = nextSeg;
          playSwordChime('normal');
          renderDrawer(true);
        }
        return;
      }

      // 洞府种药：手动择种灵草（绝不自动切换离开玩家选择）
      const selectHerbBtn = e.target.closest('[data-df-select-herb]');
      if (selectHerbBtn) {
        const herbId = selectHerbBtn.dataset.dfSelectHerb || 'qingling';
        if (state.dongfuSelectedHerb !== herbId) {
          state.dongfuSelectedHerb = herbId;
          playSwordChime('normal');
          renderDrawer(true);
        }
        return;
      }

      // 洞府生活队列：启动/切换持续培育、炼丹、制作、研经
      const lifeSetBtn = e.target.closest('[data-life-queue-set]');
      if (lifeSetBtn && !lifeSetBtn.disabled) {
        const skill = lifeSetBtn.dataset.lifeQueueSet || 'herbs';
        const targetId = lifeSetBtn.dataset.lifeTarget || '';
        const res = await doAction('life_queue_set', {
          skill,
          target_id: targetId,
          running: true,
        });
        if (res) playSwordChime('normal');
        return;
      }

      // 洞府生活队列：暂停
      const lifeStopBtn = e.target.closest('[data-life-queue-stop]');
      if (lifeStopBtn) {
        const skill = lifeStopBtn.dataset.lifeQueueStop || state.dongfuSeg || 'herbs';
        const res = await doAction('life_queue_stop', { skill });
        if (res) playSwordChime('normal');
        return;
      }

      // 炼丹：试服一颗战斗消耗丹
      const pillConsumeBtn = e.target.closest('[data-pill-consume]');
      if (pillConsumeBtn && !pillConsumeBtn.disabled) {
        const pillId = pillConsumeBtn.dataset.pillConsume || '';
        const res = await doAction('pill_consume', { pill_id: pillId });
        if (res) {
          triggerSpiritBurstFx();
          playSwordChime('victory');
        }
        return;
      }

      // 制作：使用手作灵物
      const craftUseBtn = e.target.closest('[data-craft-use]');
      if (craftUseBtn && !craftUseBtn.disabled) {
        const itemId = craftUseBtn.dataset.craftUse || '';
        const res = await doAction('craft_use_item', { item_id: itemId });
        if (res) {
          triggerSpiritBurstFx();
          playSwordChime('victory');
        }
        return;
      }

      // 团队阵法：研习 Boss 掉落的阵法图卷
      const learnFormBtn = e.target.closest('[data-learn-formation]');
      if (learnFormBtn && !learnFormBtn.disabled) {
        const formationId = learnFormBtn.dataset.learnFormation || '';
        const res = await doAction('formation_learn', { formation_id: formationId });
        if (res) {
          triggerSpiritBurstFx();
          playSwordChime('victory');
        }
        return;
      }

      // 团队阵法：切换出战阵法
      const setFormBtn = e.target.closest('[data-set-formation]');
      if (setFormBtn) {
        const formationId = String(setFormBtn.dataset.setFormation ?? '');
        const isLearned = setFormBtn.dataset.formationLearned !== '0';
        const formName = setFormBtn.dataset.formationName || formationId;
        if (formationId && !isLearned) {
          playSwordChime('normal');
          toast(`尚未习得【${formName}】，挑战【山海灵境】或妖王获取阵图后研习！`);
          return;
        }
        const res = await doAction('squad_set_formation', { formation_id: formationId });
        if (res) {
          playSwordChime('normal');
          syncOpenWorldEngine();
        }
        return;
      }

      // 山海协作秘境：战报展开/收起 & 五人启阵挑战
      if (e.target.closest('[data-adv-back-hub]')) {
        state.advHubView = 'hub';
        playSwordChime('normal');
        renderDrawer(true);
        return;
      }
      const advHubBtn = e.target.closest('[data-adv-hub-enter]');
      if (advHubBtn) {
        const vid = advHubBtn.dataset.advHubEnter || 'hunt';
        if (advHubBtn.dataset.advHubSoon === '1') {
          toast('「守护天女」大世界实景兽潮正在打磨中，暂未开放，敬请期待！', true);
          return;
        }
        if (advHubBtn.dataset.advHubUnlocked !== '1') {
          toast(`需突破至【${advHubBtn.dataset.advHubReq || '更高境界'}】方可开通此历练玩法`, true);
          return;
        }
        state.advHubView = vid;
        if (vid === 'commission') state.advSeg = 'commission';
        else if (vid === 'codex') state.advSeg = 'codex';
        else state.advSeg = 'hunt';
        playSwordChime('normal');
        renderDrawer(true);
        return;
      }
      if (e.target.closest('[data-raid-autofill]')) {
        const pRole = String(state.world?.xx?.bagua?.coop_profile?.primary_role || 'burst');
        const allRoles = ['tank', 'healer', 'buffer', 'aoe', 'burst'];
        const fill = allRoles.filter((r) => r !== pRole).slice(0, 4);
        while (fill.length < 4) fill.push('burst');
        const res = await doAction('xx_raid_set_squad', { roles: fill });
        if (res) playSwordChime('normal');
        return;
      }

      if (e.target.closest('[data-raid-report-toggle]')) {
        state.coopRaidReportOpen = !(state.coopRaidReportOpen !== false);
        playSwordChime('normal');
        renderDrawer(true);
        return;
      }
      const raidGoBtn = e.target.closest('[data-xx-raid-go]');
      if (raidGoBtn && !raidGoBtn.disabled) {
        const raid_id = raidGoBtn.dataset.xxRaidGo || '';
        const res = await doAction('xx_raid_challenge', { raid_id });
        if (res) {
          state.coopRaidReportOpen = true;
          const rep = res.raid_report || res.report || res.last_report || state.world?.xx?.coop_raids?.last_report || null;
          if (rep && root.RaidArena && typeof root.RaidArena.open === 'function') {
            root.RaidArena.open(rep);
          }
          if (rep?.victory) {
            triggerSpiritBurstFx();
            playSwordChime('victory');
          } else {
            playSwordChime('normal');
          }
          renderDrawer(true);
        }
        return;
      }

      // 山海灵境：挑战秘境寻图
      const srBtn = e.target.closest('[data-spirit-realm-id]');
      if (srBtn && !srBtn.disabled) {
        const realmId = srBtn.dataset.spiritRealmId || '';
        const realmName = srBtn.dataset.spiritRealmName || realmId;
        const res = await doAction('spirit_realm_challenge', { realm_id: realmId });
        if (res) {
          const srRes = res.spirit_realm_result || {};
          if (srRes.victory !== false) {
            triggerSpiritBurstFx();
            playSwordChime('victory');
            const droppedScroll = res.dropped_scroll || srRes.dropped_scroll || null;
            if (droppedScroll) {
              const scName = droppedScroll.scroll_name || droppedScroll.name || '稀有阵法图';
              spiritSay(`大喜！在「${realmName}」斩获稀有阵图「${scName}」，速去组队阵法研习！`);
            }
          } else {
            playSwordChime('normal');
          }
        }
        return;
      }

      // 仙田：点击已开垦地块（换种 / 收获 / 生长提示）
      const plotBtn = e.target.closest('[data-df-plot-idx]');
      if (plotBtn) {
        const plotIdx = Number(plotBtn.dataset.dfPlotIdx || 0);
        const curCropId = String(plotBtn.dataset.dfPlotCrop || '');
        const curCropName = String(plotBtn.dataset.dfPlotName || '灵草');
        const isReady = plotBtn.dataset.dfPlotReady === '1';
        const pct = Math.round(Number(plotBtn.dataset.dfPlotPct || 0));
        const selHerb = String(state.dongfuSelectedHerb || 'qingling');
        const catalog = state.world?.dongfu?.farm?.herb_catalog || DONGFU_DEFAULT_HERBS;
        const selObj = catalog.find((h) => h.id === selHerb) || DONGFU_DEFAULT_HERBS[0];
        const selName = selObj ? selObj.name : selHerb;
        if (selHerb && selHerb !== curCropId) {
          const res = await doAction('dongfu_plot_plant', { plot_idx: plotIdx, crop_id: selHerb });
          if (res) {
            triggerSpiritBurstFx();
            playSwordChime('normal');
            if (!res.issue) toast(res.message || `已改种【${selName}】`);
          }
        } else if (isReady) {
          const res = await doAction('dongfu_plot_harvest', { plot_idx: plotIdx });
          if (res) {
            triggerSpiritBurstFx();
            playSwordChime('victory');
            const gained = Number(res.herbs_gained ?? res.harvest_result?.herbs_gained ?? res.harvest_result?.herbs ?? 0);
            if (!res.issue) toast(res.message || (gained > 0 ? `收获灵草 +${fmtNum(gained)}` : `已收获【${curCropName}】！`));
          }
        } else {
          playSwordChime('normal');
          toast(`【${curCropName}】生长中 (${pct}%)，点上方种子可随时换种！`);
        }
        return;
      }

      // 仙田：点击荒地开垦
      const unlockPlotBtn = e.target.closest('[data-df-unlock-plot]');
      if (unlockPlotBtn) {
        const plotIdx = Number(unlockPlotBtn.dataset.dfUnlockPlot || 0);
        const res = await doAction('dongfu_plot_unlock', { plot_idx: plotIdx });
        if (res) {
          triggerSpiritBurstFx();
          playSwordChime('crit');
          if (!res.issue) toast(res.message || `已开垦第 ${plotIdx + 1} 号灵田！`);
        }
        return;
      }

      // === 洞府全部 12 项后端操作 ===
      const assignSoulBtn = e.target.closest('[data-df-assign-soul]');
      if (assignSoulBtn) {
        const soulId = assignSoulBtn.dataset.dfAssignSoul;
        const nextRole = assignSoulBtn.dataset.dfNextRole || 'farm';
        const res = await doAction('dongfu_assign_soul', { soul_id: soulId, role: nextRole });
        if (res) {
          playSwordChime('normal');
          if (!res.issue) toast(res.message || `已委派至【${DONGFU_ROLE_LABELS[nextRole] || nextRole}】`);
        }
        return;
      }

      const deployBtn = e.target.closest('[data-df-deploy-slot]');
      if (deployBtn && !deployBtn.disabled) {
        const slot = Number(deployBtn.dataset.dfDeploySlot || 0);
        const arrayId = deployBtn.dataset.dfDeployId || '';
        const res = await doAction('dongfu_deploy_array', { slot, array_id: arrayId });
        if (res) {
          triggerSpiritBurstFx();
          playSwordChime('crit');
          if (!res.issue && res.message) toast(res.message);
        }
        return;
      }

      const upgradeArrBtn = e.target.closest('[data-df-upgrade-array]');
      if (upgradeArrBtn && !upgradeArrBtn.disabled) {
        const slot = Number(upgradeArrBtn.dataset.dfUpgradeArray || 0);
        const res = await doAction('dongfu_upgrade_array', { slot });
        if (res) {
          triggerSpiritBurstFx();
          playSwordChime('crit');
          if (!res.issue && res.message) toast(res.message);
        }
        return;
      }

      const removeArrBtn = e.target.closest('[data-df-remove-array]');
      if (removeArrBtn) {
        const slot = Number(removeArrBtn.dataset.dfRemoveArray || 0);
        const res = await doAction('dongfu_remove_array', { slot });
        if (res) {
          playSwordChime('normal');
          if (!res.issue && res.message) toast(res.message);
        }
        return;
      }

      const recipeBtn = e.target.closest('[data-df-recipe]');
      if (recipeBtn) {
        const pillId = recipeBtn.dataset.dfRecipe || 'peiyuan';
        const res = await doAction('dongfu_set_recipe', { pill_id: pillId });
        if (res) {
          playSwordChime('normal');
          if (!res.issue && res.message) toast(res.message);
        }
        return;
      }

      const brewBtn = e.target.closest('[data-df-brew-pill]');
      if (brewBtn && !brewBtn.disabled) {
        const pillId = brewBtn.dataset.dfBrewPill || 'peiyuan';
        const res = await doAction('dongfu_brew_pill', { pill_id: pillId });
        if (res) {
          triggerSpiritBurstFx();
          playSwordChime('crit');
          if (!res.issue && res.message) toast(res.message);
        }
        return;
      }

      const usePillBtn = e.target.closest('[data-df-use-pill]');
      if (usePillBtn && !usePillBtn.disabled) {
        const pillId = usePillBtn.dataset.dfUsePill || 'peiyuan';
        const res = await doAction('dongfu_use_pill', { pill_id: pillId });
        if (res) {
          triggerSpiritBurstFx();
          playSwordChime('victory');
          if (!res.issue && res.message) toast(res.message);
          if (pillId === 'jindan') spiritSay('护体金丹已服下，下次渡劫成率直达 100%！');
        }
        return;
      }

      const dfActBtn = e.target.closest('[data-df-act]');
      if (dfActBtn && !dfActBtn.disabled) {
        const dfAct = dfActBtn.dataset.dfAct;
        if (dfAct === 'harvest_all') {
          const res = await doAction('dongfu_harvest_all', {});
          if (res) {
            triggerSpiritBurstFx();
            playSwordChime('victory');
            spawnFloat('剑灵总收 · 满载而归!', 'is-loot', 0);
            spiritSay(res.message || '洞府灵草、灵阵产出与离线挂机收益已悉数收入囊中！');
            if (!res.issue) toast(res.message || '剑灵总收完成！');
          }
        } else if (dfAct === 'split_soul') {
          const res = await doAction('dongfu_split_soul', {});
          if (res) {
            triggerSpiritBurstFx();
            playSwordChime('victory');
            spiritSay('一缕剑意化作分魂出世，已听候主人差遣！');
            if (!res.issue && res.message) toast(res.message);
          }
        } else if (dfAct === 'plot_harvest_all') {
          const res = await doAction('dongfu_plot_harvest', { plot_idx: -1 });
          if (res) {
            triggerSpiritBurstFx();
            playSwordChime('victory');
            const gained = Number(res.herbs_gained ?? res.harvest_result?.herbs_gained ?? res.harvest_result?.herbs ?? 0);
            if (!res.issue) toast(res.message || (gained > 0 ? `收获灵草 +${fmtNum(gained)}` : '灵田成熟灵草已尽数收获！'));
          }
        } else if (dfAct === 'upgrade_farm') {
          const res = await doAction('dongfu_upgrade_farm', {});
          if (res) {
            triggerSpiritBurstFx();
            playSwordChime('crit');
            if (!res.issue && res.message) toast(res.message);
          }
        } else if (dfAct === 'upgrade_alchemy') {
          const res = await doAction('dongfu_upgrade_alchemy', {});
          if (res) {
            triggerSpiritBurstFx();
            playSwordChime('crit');
            if (!res.issue && res.message) toast(res.message);
          }
        } else if (dfAct === 'scout') {
          const res = await doAction('dongfu_scout', {});
          if (res) {
            const cd = Number(res.world?.dongfu?.exploration?.scout_cooldown_sec || 15);
            state.dongfuScoutReadyAt = Date.now() + cd * 1000;
            triggerSpiritBurstFx();
            playSwordChime('crit');
            updateDongfuScoutButton();
            if (!res.issue && res.message) toast(res.message);
          }
        }
        return;
      }

      // 剑冢 5 重步进条选择妖王层
      const tombLayerBtn = e.target.closest('[data-select-tomb-layer]');
      if (tombLayerBtn) {
        const layer = Number(tombLayerBtn.dataset.selectTombLayer || 0);
        if (layer > 0 && state.selectedTombLayer !== layer) {
          state.selectedTombLayer = layer;
          playSwordChime('normal');
          renderDrawer(true);
        }
        return;
      }

      // 未解锁高阶玩法预览条提示
      const lockedFeatEl = e.target.closest('[data-locked-feat]');
      if (lockedFeatEl) {
        const fk = lockedFeatEl.dataset.lockedFeat || 'advanced';
        playSwordChime('normal');
        toast(getUnlockHint(fk));
        return;
      }

      // 4 历练：山海猎妖顶部 单刷 / 组队 切换（玩家自主组队，无系统助战）
      const advModeBtn = e.target.closest('[data-adv-mode]');
      if (advModeBtn) {
        const nextMode = advModeBtn.dataset.advMode === 'squad' ? 'squad' : 'solo';
        state.adventureMode = nextMode;
        playSwordChime('normal');
        const res = await doAction('squad_set_mode', { mode: nextMode }, true);
        if (res || true) {
          state.lastDrawerRenderKey = '';
          renderDrawer(true);
        }
        return;
      }

      if (e.target.closest('[data-squad-create]')) {
        const res = await doAction('squad_create_room', {});
        if (res) {
          state.adventureMode = 'squad';
          playSwordChime('crit');
          state.lastDrawerRenderKey = '';
          renderDrawer(true);
        }
        return;
      }

      if (e.target.closest('[data-squad-leave]')) {
        const res = await doAction('squad_leave_room', {});
        if (res) {
          state.adventureMode = 'solo';
          playSwordChime('normal');
          state.lastDrawerRenderKey = '';
          renderDrawer(true);
        }
        return;
      }

      if (e.target.closest('[data-squad-join-input]')) {
        const inp = $('#web-squad-join-code');
        const code = (inp?.value || '').trim();
        if (!code) {
          toast('请输入同道分享的剑队口令', true);
          inp?.focus();
          return;
        }
        const res = await doAction('squad_join_room', { room_code: code });
        if (res) {
          state.adventureMode = 'squad';
          playSwordChime('victory');
          state.lastDrawerRenderKey = '';
          renderDrawer(true);
        }
        return;
      }

      const joinRoomBtn = e.target.closest('[data-squad-join-code]');
      if (joinRoomBtn) {
        const code = joinRoomBtn.dataset.squadJoinCode || '';
        const res = await doAction('squad_join_room', { room_code: code });
        if (res) {
          state.adventureMode = 'squad';
          playSwordChime('victory');
          state.lastDrawerRenderKey = '';
          renderDrawer(true);
        }
        return;
      }

      // 组队挂机：复制约战口令
      const copyRoomBtn = e.target.closest('[data-copy-room]');
      if (copyRoomBtn) {
        const code = copyRoomBtn.dataset.copyRoom || '';
        await copyInviteText(`墨鱼修仙·剑队口令 #${code}`);
        playSwordChime('normal');
        toast('已复制组队口令，发到群里约同道挂机！');
        return;
      }

      // 组队挂机：选择目标秘境
      const squadAreaBtn = e.target.closest('[data-squad-area]');
      if (squadAreaBtn) {
        const nextArea = squadAreaBtn.dataset.squadArea || '';
        if (nextArea && state.squadTargetArea !== nextArea) {
          state.squadTargetArea = nextArea;
          playSwordChime('normal');
          renderDrawer(true);
        }
        return;
      }

      // 组队挂机：全队集结 · 御剑跑图开挂
      const squadRallyBtn = e.target.closest('[data-squad-rally]');
      if (squadRallyBtn && !squadRallyBtn.disabled) {
        const area = squadRallyBtn.dataset.rallyArea || state.squadTargetArea || state.world?.zone?.area || '0:稻草人';
        const name = squadRallyBtn.dataset.rallyName || loreText(String(area).replace(/^\d+:/, ''));
        state.adventureMode = 'squad';
        state.squadTargetArea = area;
        const res = await doAction('squad_rally', { area, mode: 'squad' });
        if (!res) return;
        await doAction('zone_hunt', { skill_id: primarySkillId() }, true);
        const regionId = mapAreaIdToRegionId(area, name);
        dismissOfflineBanner(true);
        closeDrawer();
        const bw = BW();
        if (bw && typeof bw.flyToRegionRally === 'function') {
          bw.flyToRegionRally(regionId, { label: name, squadRally: true });
          playSwordChime('dash');
          toast(`全队集结 → 御剑寻路前往【${name}】！`);
          spiritSay(`五人剑队已结阵出城，正飞往「${name}」集合道标！`);
        } else {
          teleportToRegion(regionId, name);
          setAutoRoam(true, false);
          toast(`全队已集结【${name}】· 开启组队斩妖挂机！`);
        }
        return;
      }

      // 秘境挑战分段切换（剑冢首领 | 无尽妖潮）
      const segBtn = e.target.closest('[data-adv-seg]');
      if (segBtn) {
        const nextSeg = segBtn.dataset.advSeg === 'trial' ? 'trial' : 'tomb';
        if (state.adventureSeg !== nextSeg) {
          state.adventureSeg = nextSeg;
          playSwordChime('normal');
          renderDrawer();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }

      // 修行抽屉内一键施放剑灵绝技
      const castSpiritBtn = e.target.closest('[data-cast-spirit-skill]');
      if (castSpiritBtn && !castSpiritBtn.disabled) {
        await triggerSpiritAssistCast();
        if (state.drawerOpen) renderDrawer();
        return;
      }

      // 手风琴折叠
      const accBtn = e.target.closest('[data-acc-toggle]');
      if (accBtn) {
        const id = accBtn.dataset.accToggle;
        if (!id) return;
        const nextOpen = !state.openAccordions.has(id);
        if (nextOpen) state.openAccordions.add(id);
        else state.openAccordions.delete(id);
        const wrap = accBtn.closest('[data-accordion]') || $('#web-drawer');
        const toggleEl = wrap.querySelector(`[data-acc-toggle="${id}"]`);
        const bodyEl = wrap.querySelector(`[data-acc-body="${id}"]`);
        if (toggleEl) toggleEl.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
        if (bodyEl) bodyEl.hidden = !nextOpen;
        return;
      }

      // === 养剑 ===
      const giftId = e.target.closest('[data-gift-id]')?.dataset.giftId;
      if (giftId) {
        const res = await doAction('spirit_gift', { gift_id: giftId }, true);
        if (res?.gift_result) {
          const gr = res.gift_result;
          if (gr.quote) { state.lastGiftQuote = gr.quote; spiritSay(gr.quote); }
          triggerSpiritBurstFx();
          playSwordChime('crit');
          toast(`赠予「${gr.gift_name}」：好感 +${gr.aff_gain} · 剑灵 +${gr.spirit_gain}`);
          renderDrawer();
    root.ScheduleModal?.refresh?.();
        } else if (res?.issue) {
          toast(res.issue, true);
        }
        return;
      }
      const storyId = e.target.closest('[data-read-story]')?.dataset.readStory;
      if (storyId) { playSwordChime('normal'); openStoryModal(storyId); return; }
      if (e.target.closest('[data-open-talent]')) { openTalentModal(false); return; }
      if (e.target.closest('[data-open-forge]')) { openForgeModal(); return; }
      if (e.target.closest('[data-open-sword-studio]')) { openSwordStudio(); return; }
      const coreEquipId = e.target.closest('[data-core-equip]')?.dataset.coreEquip;
      if (coreEquipId) {
        const res = await doAction('sword_core_equip', { core_id: coreEquipId });
        if (res) { playSwordChime('crit'); renderDrawer(true); }
        return;
      }
      if (e.target.closest('[data-core-unequip]')) {
        const res = await doAction('sword_core_unequip', {});
        if (res) { playSwordChime('normal'); renderDrawer(true); }
        return;
      }
      if (e.target.closest('[data-core-upgrade]')) {
        const res = await doAction('sword_core_upgrade', {});
        if (res) { playSwordChime('victory'); triggerSpiritBurstFx(); renderDrawer(true); }
        return;
      }
      const coreSalvageId = e.target.closest('[data-core-salvage]')?.dataset.coreSalvage;
      if (coreSalvageId) {
        const res = await doAction('sword_core_salvage', { core_id: coreSalvageId });
        if (res) { playSwordChime('normal'); renderDrawer(true); }
        return;
      }
      const coreSalvageLow = e.target.closest('[data-core-salvage-low]')?.dataset.coreSalvageLow;
      if (coreSalvageLow) {
        const res = await doAction('sword_core_salvage', { max_rarity: Number(coreSalvageLow) || 2 });
        if (res) { playSwordChime('normal'); renderDrawer(true); }
        return;
      }
      const recycleTier = e.target.closest('[data-recycle-mats]')?.dataset.recycleMats;
      if (recycleTier) {
        const res = await doAction('sword_recycle_mats', { max_tier: Number(recycleTier) || 1 });
        if (res) { playSwordChime('crit'); renderDrawer(true); }
        return;
      }
      const dfPageBtn = e.target.closest('[data-df-page]');
      if (dfPageBtn) {
        const nextP = dfPageBtn.dataset.dfPage;
        if (nextP && ['schedule', 'gather', 'craft', 'furnace'].includes(nextP) && state.dongfuSeg !== nextP) {
          state.dongfuSeg = nextP;
          playSwordChime('normal');
          state.lastDrawerRenderKey = '';
          renderDrawer(true);
        }
        return;
      }
      const dfCraftSubBtn = e.target.closest('[data-df-craft-sub]');
      if (dfCraftSubBtn) {
        const nextS = dfCraftSubBtn.dataset.dfCraftSub;
        if (nextS && ['alchemy', 'forge', 'cook', 'talisman'].includes(nextS) && state.dongfuCraftSub !== nextS) {
          state.dongfuCraftSub = nextS;
          state.dongfuSeg = 'craft';
          playSwordChime('normal');
          state.lastDrawerRenderKey = '';
          renderDrawer(true);
        }
        return;
      }
      const fCatBtn = e.target.closest('[data-furnace-cat]');
      if (fCatBtn) {
        state.furnaceCatFilter = fCatBtn.dataset.furnaceCat || 'all';
        playSwordChime('normal');
        state.lastDrawerRenderKey = '';
        renderDrawer(true);
        return;
      }
      const fRecBtn = e.target.closest('[data-furnace-rec]');
      if (fRecBtn) {
        state.furnaceRecipeId = fRecBtn.dataset.furnaceRec || '';
        playSwordChime('normal');
        state.lastDrawerRenderKey = '';
        renderDrawer(true);
        return;
      }
      const fCatalystBtn = e.target.closest('[data-furnace-catalyst]');
      if (fCatalystBtn) {
        state.furnaceCatalystId = fCatalystBtn.dataset.furnaceCatalyst || '';
        playSwordChime('normal');
        state.lastDrawerRenderKey = '';
        renderDrawer(true);
        return;
      }
      const pcMsgTabBtn = e.target.closest('[data-pc-msg-tab]');
      if (pcMsgTabBtn) {
        const nextM = pcMsgTabBtn.dataset.pcMsgTab || 'guide';
        if (['guide', 'logs', 'server', 'chat'].includes(nextM) && state.pcMsgTab !== nextM) {
          state.pcMsgTab = nextM;
          playSwordChime('normal');
          state.lastDrawerRenderKey = '';
          renderDrawer(true);
        }
        return;
      }
      const pcOpenMsgBtn = e.target.closest('[data-pc-open-msg]');
      if (pcOpenMsgBtn) {
        state.pcMsgTab = pcOpenMsgBtn.dataset.pcOpenMsg || 'server';
        openDrawer('messages');
        playSwordChime('normal');
        return;
      }
      const pcMsgJumpBtn = e.target.closest('[data-pc-msg-jump]');
      if (pcMsgJumpBtn) {
        const [dKey, sKey] = String(pcMsgJumpBtn.dataset.pcMsgJump || '').split(':');
        if (dKey === 'cultivate') {
          if (sKey) state.cultivateSeg = sKey;
          openDrawer('cultivate');
        } else if (dKey === 'dongfu') {
          if (sKey) state.dongfuSeg = sKey;
          openDrawer('dongfu');
        }
        playSwordChime('normal');
        return;
      }
      if (e.target.closest('[data-pc-msg-guide-go]')) {
        $('#btn-guide-quick')?.click();
        return;
      }
      if (e.target.closest('[data-catalyst-craft]')) {
        const recId = state.furnaceRecipeId || '';
        const catId = state.furnaceCatalystId || '';
        const useUni = Boolean($('#web-cat-use-uni')?.checked);
        state.furnaceUseUni = useUni;
        if (!recId) { toast('请先择定一件炼制图谱', true); return; }
        const res = await doAction('xx_catalyst_craft', { recipe_id: recId, catalyst_id: catId, use_universal: useUni });
        if (res) { playSwordChime('victory'); triggerSpiritBurstFx(); state.lastDrawerRenderKey = ''; renderDrawer(true); }
        return;
      }
      const renDivBtn = e.target.closest('[data-rename-divine]');
      if (renDivBtn) {
        const itemId = renDivBtn.dataset.renameDivine || '';
        const curNm = renDivBtn.dataset.curName || '';
        const nextNm = window.prompt('为天地级神兵镌刻全服唯一名号（2~12字）：', curNm);
        if (nextNm && nextNm.trim() && nextNm.trim() !== curNm) {
          const res = await doAction('divine_weapon_rename', { item_id: itemId, name: nextNm.trim() });
          if (res) { playSwordChime('victory'); renderDrawer(true); }
        }
        return;
      }
      if (e.target.closest('[data-replay-draw]')) { closeDrawer(); openTombDraw(); return; }
      if (e.target.closest('[data-reincarnate]')) {
        if (!state.confirmReincarnate) {
          state.confirmReincarnate = true;
          renderDrawer();
    root.ScheduleModal?.refresh?.();
          setTimeout(() => { state.confirmReincarnate = false; }, 5000);
          return;
        }
        state.confirmReincarnate = false;
        clearIntroSeenLocal();
        resetLocalRunState();
        const ok = await doAction('reincarnate_new', {});
        if (ok) {
          playSwordChime('ult');
          launchFreshOpeningSequence({ forceIntro: true });
        }
        return;
      }
      const formMode = e.target.closest('[data-form-mode]')?.dataset.formMode;
      if (formMode) {
        const ok = await doAction('combat_form_toggle', { mode: formMode });
        if (ok) { triggerSpiritBurstFx(); playSwordChime('ult'); }
        return;
      }
      const preview = e.target.closest('[data-sp-preview]')?.dataset.spPreview;
      if (preview) { state.previewForm = preview; renderDrawer(); return; }
      const spMorph = e.target.closest('[data-sp-morph]')?.dataset.spMorph;
      if (spMorph) {
        const ok = await doAction('spirit_morph', { form: spMorph });
        if (ok) { state.previewForm = null; triggerSpiritBurstFx(); playSwordChime('ult'); }
        return;
      }
      const swAct = e.target.closest('[data-sw-act]')?.dataset.swAct;
      if (swAct) {
        const args = swAct === 'sword_feed' ? { mode: 'gold' }
          : swAct === 'sword_refine' ? { locks: [], target_id: 0 }
          : {};
        const ok = await doAction(swAct, args);
        if (ok) { triggerSpiritBurstFx(); playSwordChime('crit'); }
        return;
      }
      const morph = e.target.closest('[data-sw-morph]')?.dataset.swMorph;
      if (morph) { await doAction('sword_morph', { morph }); return; }
      const intent = e.target.closest('[data-sw-intent]')?.dataset.swIntent;
      if (intent) { await doAction('sword_intent', { intent }); return; }

      // === 剑匣 ===
      if (e.target.closest('[data-open-codex]')) {
        playSwordChime('normal');
        openCodexModal(state.codexTab || 'mobs');
        return;
      }
      const selItem = e.target.closest('[data-select-bag-item]')?.dataset.selectBagItem;
      if (selItem !== undefined) {
        state.selectedBagItemId = String(state.selectedBagItemId) === String(selItem) ? null : selItem;
        playSwordChime('normal');
        renderDrawer();
    root.ScheduleModal?.refresh?.();
        return;
      }
      const equipId = e.target.closest('[data-equip-bag-item]')?.dataset.equipBagItem;
      if (equipId) {
        const res = await doAction('bag_equip_item', { item_id: equipId });
        if (res) { state.selectedBagItemId = null; triggerSpiritBurstFx(); playSwordChime('crit'); }
        return;
      }
      const meltId = e.target.closest('[data-melt-bag-item]')?.dataset.meltBagItem;
      if (meltId) {
        const res = await doAction('bag_melt_item', { item_id: meltId });
        if (res) { state.selectedBagItemId = null; triggerSpiritBurstFx(); playSwordChime('normal'); }
        return;
      }
      const bagAct = e.target.closest('[data-bag-act]')?.dataset.bagAct;
      if (bagAct) {
        if (bagAct === 'toggle_auto_eq') {
          const cfg = state.world?.mir_skills?.idle_config || {};
          const cur = cfg.auto_equip !== 'off';
          await doAction('mir_idle_config', {
            move_mode: cfg.move_mode || 'chase',
            dodge_mode: cfg.dodge_mode || 'smart',
            skill_mode: cfg.skill_mode || 'auto',
            target_mode: cfg.target_mode || 'nearest',
            auto_equip: cur ? 'off' : 'on',
          });
        } else if (bagAct === 'bag_equip_recommended') {
          const res = await doAction('bag_equip_recommended', {});
          if (res) { state.selectedBagItemId = null; triggerSpiritBurstFx(); playSwordChime('victory'); }
        } else if (bagAct === 'bag_melt_inferior') {
          const res = await doAction('bag_melt_inferior', {});
          if (res) { state.selectedBagItemId = null; triggerSpiritBurstFx(); playSwordChime('crit'); }
        } else if (bagAct === 'bag_reclaim_junk') {
          const res = await doAction('bag_reclaim_junk', {});
          if (res) {
            triggerSpiritBurstFx();
            playSwordChime('victory');
            if (!res.issue && res.message) toast(res.message);
          }
        } else if (bagAct === 'bag_toggle_auto_sort') {
          const res = await doAction('bag_toggle_auto_sort', {});
          if (res) {
            playSwordChime('normal');
            if (!res.issue && res.message) toast(res.message);
          }
        } else if (bagAct === 'toggle_hide_junk_drops') {
          await toggleHideJunkDrops();
        } else {
          await doAction(bagAct, {});
        }
        return;
      }

      // === 破境 & 护道 ===
      const tribEffBtn = e.target.closest('[data-trib-pill-eff]');
      if (tribEffBtn) {
        state.tribPillEffTarget = Math.max(1, Math.min(3, Number(tribEffBtn.dataset.tribPillEff || 1)));
        playSwordChime('normal');
        renderDrawer(true);
        return;
      }
      if (e.target.closest('[data-guardian-toggle]')) {
        const curListed = Boolean(state.world?.ascension?.guardian_self?.listed);
        const res = await doAction('guardian_toggle', { listed: !curListed }, true);
        if (res?.issue) toast(res.issue);
        renderDrawer(true);
        return;
      }
      if (e.target.closest('[data-guardian-reports-toggle]')) {
        state.showGuardianReports = !state.showGuardianReports;
        if (state.showGuardianReports && Number(state.world?.ascension?.guardian_self?.unread_count || 0) > 0) {
          await doAction('guardian_reports_read', {}, false);
        }
        renderDrawer(true);
        return;
      }
      const rlAct = e.target.closest('[data-rl-act]')?.dataset.rlAct;
      if (rlAct) {
        if (rlAct === 'ascension_start' || rlAct === 'ascension_elixir') {
          await triggerAscension({ useElixir: rlAct === 'ascension_elixir' });
        } else if (rlAct === 'stage_task_claim') {
          const st = state.world?.stage_task || state.world?.progression?.stage_task;
          if (st?.id) {
            const res = await doAction('stage_task_claim', { task_id: st.id });
            if (res) { triggerSpiritBurstFx(); playSwordChime('victory'); }
          }
        } else if (rlAct === 'claim_idle_combat') {
          const res = await doAction('claim_idle_combat', {}, true);
          if (res?.offline_report) showOfflineReportModal(res.offline_report);
          else if (res?.issue) toast(res.issue);
        } else {
          await doAction(rlAct, {});
        }
        return;
      }

      // === 历练 ===
      const caiPresetBtn = e.target.closest('[data-cai-preset]');
      if (caiPresetBtn) {
        const preset = caiPresetBtn.dataset.caiPreset;
        const res = await doAction('xx_combat_ai_set', { preset });
        if (res) { playSwordChime('normal'); renderDrawer(true); }
        return;
      }
      const caiFieldBtn = e.target.closest('[data-cai-field]');
      if (caiFieldBtn) {
        const field = caiFieldBtn.dataset.caiField;
        const rawVal = caiFieldBtn.dataset.caiVal;
        const val = (field === 'hp_pct' || field === 'mp_pct') ? Number(rawVal) : rawVal;
        const res = await doAction('xx_combat_ai_set', { [field]: val });
        if (res) { playSwordChime('normal'); renderDrawer(true); }
        return;
      }
      const caiToggleBtn = e.target.closest('[data-cai-toggle]');
      if (caiToggleBtn) {
        const field = caiToggleBtn.dataset.caiToggle;
        const cur = state.world?.xx?.combat_ai?.[field] !== false;
        const res = await doAction('xx_combat_ai_set', { [field]: !cur });
        if (res) { playSwordChime('normal'); renderDrawer(true); }
        return;
      }
      if (e.target.closest('[data-maiden-drill]')) {
        const res = await doAction('xx_maiden_start_drill', {});
        if (res) { playSwordChime('ult'); toast('已开启10分钟演武兽潮，双倍修为生效中！'); renderDrawer(true); }
        return;
      }
      const maidenGateBtn = e.target.closest('[data-maiden-gate]');
      if (maidenGateBtn) {
        const gate = maidenGateBtn.dataset.maidenGate;
        const res = await doAction('xx_maiden_join_gate', { gate });
        if (res) { playSwordChime('crit'); renderDrawer(true); }
        return;
      }
      if (e.target.closest('[data-maiden-strike]')) {
        const res = await doAction('xx_maiden_strike', {});
        if (res) { playSwordChime('crit'); renderDrawer(true); }
        return;
      }
      if (e.target.closest('[data-maiden-summon-boss]')) {
        const res = await doAction('xx_maiden_summon_boss', {});
        if (res) { playSwordChime('ult'); toast('世界Boss已降临主城门！'); renderDrawer(true); }
        return;
      }
      if (e.target.closest('[data-maiden-claim-base]')) {
        const res = await doAction('xx_maiden_claim_base', {});
        if (res) { playSwordChime('victory'); toast('已领取基础守城赏！'); renderDrawer(true); }
        return;
      }
      if (e.target.closest('[data-maiden-chest]')) {
        const res = await doAction('xx_maiden_pickup_chest', {});
        if (res) { playSwordChime('victory'); toast('已拾取护城天女地面宝箱！'); renderDrawer(true); }
        return;
      }
      if (e.target.closest('[data-return-battle]')) { closeDrawer(); playSwordChime('normal'); return; }
      if (e.target.closest('[data-retreat-boss]')) { await doAction('boss_retreat', {}); renderDrawer(true); return; }
      if (e.target.closest('[data-finish-trial]')) { await finishEndlessTrial(false); renderDrawer(true); return; }
      if (e.target.closest('[data-start-trial]')) { await startEndlessTrial(); return; }
      if (e.target.closest('[data-open-adventure]')) { await triggerAndOpenAdventure(); return; }
      if (e.target.closest('[data-party-trinity]')) {
        const res = await doAction('party_quick_trinity', {});
        if (res) { triggerSpiritBurstFx(); playSwordChime('victory'); }
        return;
      }
      if (e.target.closest('[data-party-offline]')) {
        const res = await doAction('claim_idle_combat', {}, true);
        if (res?.offline_report) showOfflineReportModal(res.offline_report);
        else if (res?.issue) toast(res.issue);
        return;
      }
      const recruitId = e.target.closest('[data-party-recruit]')?.dataset.partyRecruit;
      if (recruitId) {
        const res = await doAction('party_recruit', { ally_id: recruitId });
        if (res) playSwordChime('crit');
        return;
      }
      const kickId = e.target.closest('[data-party-kick]')?.dataset.partyKick;
      if (kickId) { await doAction('party_dismiss', { ally_id: kickId }); return; }
      const bossBtn = e.target.closest('[data-boss-id]');
      if (bossBtn && !bossBtn.disabled) {
        const bossId = bossBtn.dataset.bossId;
        const activeBoss = state.world?.sword_tomb?.active_battle || null;
        if (activeBoss && activeBoss.boss_id === bossId) {
          closeDrawer();
          return;
        }
        if (state.world?.endless_trial?.active) {
          toast('当前正处于「无尽试炼」独立战线，请先结束试炼后再挑战剑冢妖王！', true);
          return;
        }
        if (activeBoss) {
          toast(`当前正处于剑冢第 ${activeBoss.layer} 重「${activeBoss.name}」独立战线，请先击败或撤出！`, true);
          return;
        }
        const res = await doAction('boss_challenge', { boss_id: bossId });
        if (res) {
          playSwordChime('ult');
          spiritSay('剑冢妖王现身！快挥剑与万剑归宗合力斩之！');
          closeDrawer();
        }
        return;
      }
      const goBtn = e.target.closest('[data-go-area]');
      if (goBtn && !goBtn.disabled) {
        const area = goBtn.dataset.goArea;
        const name = goBtn.dataset.goName || loreText(area.replace(/^\d+:/, ''));
        if (state.adventureMode === 'solo' || state.world?.squad_idle?.mode === 'squad') {
          await doAction('squad_set_mode', { mode: 'solo', area }, true);
        }
        const resSched = await doAction('xx_schedule_set', { mode: 'hunt', target_id: area, count: 0 });
        if (!resSched) return;
        await doAction('zone_area', { area }, true);
        const regionId = mapAreaIdToRegionId(area, name);
        dismissOfflineBanner(true);
        closeDrawer();
        const bw = BW();
        const isSquadRally = state.world?.squad_idle?.mode === 'squad';
        if (bw && typeof bw.flyToRegionRally === 'function') {
          bw.flyToRegionRally(regionId, { label: name, squadRally: isSquadRally });
          playSwordChime('dash');
          toast(`御剑寻路 → 【${name}】开启狩猎日程！`);
          spiritSay(`已锁定「${name}」道标，御剑飞往狩猎！`);
        } else {
          teleportToRegion(regionId, name);
          setAutoRoam(true, false);
          toast('已御剑飞抵【' + name + '】· 开始狩猎历练！');
          spiritSay('已抵达「' + name + '」，前方妖气涌动，主人小心！');
        }
        return;
      }

      // === 宗门与排行榜 (sw159) ===
      const sectViewBtn = e.target.closest('[data-sect-view]');
      if (sectViewBtn) {
        state.sectView = sectViewBtn.dataset.sectView || 'mine';
        state.lastDrawerRenderKey = '';
        renderDrawer(true);
        return;
      }
      const sectPreviewEl = e.target.closest('[data-sect-preview]');
      if (sectPreviewEl) {
        const pid = sectPreviewEl.dataset.sectPreview || '';
        state.sectPreviewId = (state.sectPreviewId === pid) ? '' : pid;
        state.lastDrawerRenderKey = '';
        renderDrawer(true);
        return;
      }
      const sectPickSchoolBtn = e.target.closest('[data-sect-pick-school]');
      if (sectPickSchoolBtn) {
        state.sectCreateSchool = sectPickSchoolBtn.dataset.sectPickSchool || 'qingyun_sword';
        state.lastDrawerRenderKey = '';
        renderDrawer(true);
        return;
      }
      if (e.target.closest('[data-sect-toggle-gov]')) {
        state.sectGovOpen = !state.sectGovOpen;
        state.lastDrawerRenderKey = '';
        renderDrawer(true);
        return;
      }
      if (e.target.closest('[data-sect-save-gov]')) {
        const min_realm_stage = Number($('#web-sect-cfg-realm')?.value || 0);
        const min_power = Number($('#web-sect-cfg-power')?.value || 0);
        const require_approval = String($('#web-sect-cfg-approval')?.value || '0') === '1';
        const school_id = String($('#web-sect-cfg-school')?.value || '');
        const motto = String($('#web-sect-cfg-motto')?.value || '').trim();
        const res = await doAction('sect_update_settings', { min_realm_stage, min_power, require_approval, school_id, motto });
        if (res) {
          state.sectGovOpen = false;
          playSwordChime('victory');
          state.lastDrawerRenderKey = '';
          renderDrawer(true);
        }
        return;
      }
      const sectAppOkBtn = e.target.closest('[data-sect-app-ok]');
      if (sectAppOkBtn) {
        const res = await doAction('sect_review_app', { target_id: sectAppOkBtn.dataset.sectAppOk, approve: true });
        if (res) { playSwordChime('victory'); state.lastDrawerRenderKey = ''; renderDrawer(true); }
        return;
      }
      const sectAppNoBtn = e.target.closest('[data-sect-app-no]');
      if (sectAppNoBtn) {
        const res = await doAction('sect_review_app', { target_id: sectAppNoBtn.dataset.sectAppNo, approve: false });
        if (res) { playSwordChime('normal'); state.lastDrawerRenderKey = ''; renderDrawer(true); }
        return;
      }
      const sectCancelAppBtn = e.target.closest('[data-sect-cancel-apply]');
      if (sectCancelAppBtn) {
        const res = await doAction('sect_cancel_apply', { sect_id: sectCancelAppBtn.dataset.sectCancelApply });
        if (res) { playSwordChime('normal'); state.lastDrawerRenderKey = ''; renderDrawer(true); }
        return;
      }
      const sectRoleBtn = e.target.closest('[data-sect-role]');
      if (sectRoleBtn) {
        const res = await doAction('sect_set_role', { target_id: sectRoleBtn.dataset.sectTarget, role: sectRoleBtn.dataset.sectRole });
        if (res) { playSwordChime('crit'); state.lastDrawerRenderKey = ''; renderDrawer(true); }
        return;
      }
      const sectTransferBtn = e.target.closest('[data-sect-transfer]');
      if (sectTransferBtn) {
        const tid = sectTransferBtn.dataset.sectTransfer || '';
        if (state.confirmSectTransferId !== tid) {
          state.confirmSectTransferId = tid;
          clearTimeout(state.confirmSectTransferTimer);
          state.confirmSectTransferTimer = setTimeout(() => {
            state.confirmSectTransferId = '';
            if (state.drawerTab === 'sect') { state.lastDrawerRenderKey = ''; renderDrawer(true); }
          }, 6000);
          state.lastDrawerRenderKey = '';
          renderDrawer(true);
          toast('再次点击确认禅让宗主：禅让后你将卸任转为护法长老！');
          return;
        }
        state.confirmSectTransferId = '';
        clearTimeout(state.confirmSectTransferTimer);
        const res = await doAction('sect_transfer_master', { target_id: tid });
        if (res) { playSwordChime('victory'); state.lastDrawerRenderKey = ''; renderDrawer(true); }
        return;
      }
      const sectKickBtn = e.target.closest('[data-sect-kick]');
      if (sectKickBtn) {
        const tid = sectKickBtn.dataset.sectKick || '';
        if (state.confirmSectKickId !== tid) {
          state.confirmSectKickId = tid;
          clearTimeout(state.confirmSectKickTimer);
          state.confirmSectKickTimer = setTimeout(() => {
            state.confirmSectKickId = '';
            if (state.drawerTab === 'sect') { state.lastDrawerRenderKey = ''; renderDrawer(true); }
          }, 6000);
          state.lastDrawerRenderKey = '';
          renderDrawer(true);
          toast('再次点击确认将该同门逐出宗门');
          return;
        }
        state.confirmSectKickId = '';
        clearTimeout(state.confirmSectKickTimer);
        const res = await doAction('sect_kick', { target_id: tid });
        if (res) { playSwordChime('normal'); state.lastDrawerRenderKey = ''; renderDrawer(true); }
        return;
      }
      if (e.target.closest('[data-sect-learn-school]')) {
        const res = await doAction('sect_learn_school', {});
        if (res) { playSwordChime('victory'); state.lastDrawerRenderKey = ''; renderDrawer(true); }
        return;
      }
      const sectJoinBtn = e.target.closest('[data-sect-join]');
      if (sectJoinBtn) {
        const res = await doAction('sect_join', { sect_id: sectJoinBtn.dataset.sectJoin });
        if (res) {
          if (state.world?.sect?.joined) state.sectView = 'mine';
          playSwordChime('victory');
          state.lastDrawerRenderKey = '';
          renderDrawer(true);
        }
        return;
      }
      if (e.target.closest('[data-sect-create]')) {
        const nameEl = $('#web-sect-create-name');
        const mottoEl = $('#web-sect-create-motto');
        const name = (nameEl?.value || '').trim();
        const motto = (mottoEl?.value || '').trim();
        if (name.length < 2 || name.length > 8) {
          toast('宗门名号须为 2~8 个字', true);
          nameEl?.focus();
          return;
        }
        const res = await doAction('sect_create', { name, motto, school_id: state.sectCreateSchool || 'qingyun_sword' });
        if (res) {
          state.sectView = 'mine';
          playSwordChime('victory');
          state.lastDrawerRenderKey = '';
          renderDrawer(true);
        }
        return;
      }
      if (e.target.closest('[data-sect-leave]')) {
        if (!state.confirmSectLeave) {
          state.confirmSectLeave = true;
          clearTimeout(state.confirmSectLeaveTimer);
          state.confirmSectLeaveTimer = setTimeout(() => {
            state.confirmSectLeave = false;
            if (state.drawerTab === 'sect') { state.lastDrawerRenderKey = ''; renderDrawer(true); }
          }, 6000);
          state.lastDrawerRenderKey = '';
          renderDrawer(true);
          toast('再次点击确认退宗归隐：本宗贡献与职务将清零（宗主有同门时须先禅让）');
          return;
        }
        state.confirmSectLeave = false;
        clearTimeout(state.confirmSectLeaveTimer);
        const res = await doAction('sect_leave', {});
        if (res) {
          state.sectView = 'catalog';
          playSwordChime('normal');
          state.lastDrawerRenderKey = '';
          renderDrawer(true);
        }
        return;
      }
      const sectDonateBtn = e.target.closest('[data-sect-donate]');
      if (sectDonateBtn) {
        const res = await doAction('sect_donate', { kind: sectDonateBtn.dataset.sectDonate || 'gold_sm' });
        if (res) {
          playSwordChime('crit');
          state.lastDrawerRenderKey = '';
          renderDrawer(true);
        }
        return;
      }
      if (e.target.closest('[data-sect-salary]')) {
        const res = await doAction('sect_salary_claim', {});
        if (res) {
          playSwordChime('victory');
          state.lastDrawerRenderKey = '';
          renderDrawer(true);
        }
        return;
      }
      const sectHallBtn = e.target.closest('[data-sect-up-hall]');
      if (sectHallBtn) {
        const res = await doAction('sect_upgrade_hall', { hall_id: sectHallBtn.dataset.sectUpHall });
        if (res) {
          playSwordChime('victory');
          state.lastDrawerRenderKey = '';
          renderDrawer(true);
        }
        return;
      }
      const sectTechBtn = e.target.closest('[data-sect-learn-tech]');
      if (sectTechBtn) {
        const res = await doAction('sect_learn_tech', { tech_id: sectTechBtn.dataset.sectLearnTech });
        if (res) {
          playSwordChime('crit');
          state.lastDrawerRenderKey = '';
          renderDrawer(true);
        }
        return;
      }
      const lbTabBtn = e.target.closest('[data-lb-tab]');
      if (lbTabBtn) {
        state.lbTab = lbTabBtn.dataset.lbTab || 'realm';
        playSwordChime('normal');
        state.lastDrawerRenderKey = '';
        renderDrawer(true);
        return;
      }
      if (e.target.closest('[data-lb-refresh]')) {
        const res = await doAction('leaderboard_refresh', {});
        if (res) {
          playSwordChime('normal');
          state.lastDrawerRenderKey = '';
          renderDrawer(true);
        }
        return;
      }

      // === 设置 ===
      const setBtn = e.target.closest('[data-set-act]');
      if (setBtn) {
        const act = setBtn.dataset.setAct;
        if (act === 'rename') {
          const input = $('#settings-rename-input');
          const newName = (input?.value || '').trim();
          if (!newName) { toast('请输入有效道号', true); input?.focus(); return; }
          const res = await doAction('rename_hero', { name: newName });
          if (res) { playSwordChime('crit'); renderDrawer(); }
        } else if (act === 'bind_guest') {
          const emailEl = $('#settings-bind-email');
          const pwEl = $('#settings-bind-pw');
          const email = (emailEl?.value || '').trim();
          const password = pwEl?.value || '';
          if (!email) { toast('请输入要绑定的邮箱', true); emailEl?.focus(); return; }
          if (password.length < 6) { toast('请设置至少 6 位登录密码', true); pwEl?.focus(); return; }
          setBtn.disabled = true;
          try {
            const res = await api('bind_guest', { email, password });
            applySession(res);
            playSwordChime('crit');
            renderDrawer();
    root.ScheduleModal?.refresh?.();
            toast('游客存档绑定成功！已升级为正式邮箱账号');
          } catch (err) {
            toast(err.message, true);
          } finally {
            setBtn.disabled = false;
          }
        } else if (act === 'fresh_reset') {
          if (!state.confirmFreshReset) {
            state.confirmFreshReset = true;
            clearTimeout(state.confirmFreshResetTimer);
            state.confirmFreshResetTimer = setTimeout(() => {
              state.confirmFreshReset = false;
              if (state.drawerTab === 'settings') renderDrawer(true);
            }, 6000);
            renderDrawer(true);
            toast('再点一次确认重开：将清空当前进度，从开篇水墨序幕与碎剑谷拔剑重新体验');
            return;
          }
          state.confirmFreshReset = false;
          clearTimeout(state.confirmFreshResetTimer);
          clearIntroSeenLocal();
          resetLocalRunState();
          const res = await doAction('reincarnate_new', {});
          if (res) {
            playSwordChime('ult');
            launchFreshOpeningSequence({ forceIntro: true });
          }
        } else if (act === 'logout') {
          setBtn.disabled = true;
          try {
            const res = await api('logout', {});
            applySession(res);
            if (res?.authenticated !== false) {
              renderAuth(res?.accounts || state.accounts || []);
              const ov = $('#auth-overlay');
              if (ov) ov.hidden = false;
            }
            toast('已退出当前账号');
          } catch (err) {
            toast(err.message, true);
          } finally {
            setBtn.disabled = false;
          }
        } else if (act === 'toggle_sound') {
          state.soundOn = !state.soundOn;
          writePrefBool('swordidle_sound', state.soundOn);
          if (!state.soundOn) silenceAudioImmediately();
          else playSwordChime('normal');
          renderDrawer();
    root.ScheduleModal?.refresh?.();
          toast(state.soundOn ? '已开启剑鸣音效' : '已静音');
        } else if (act === 'toggle_float') {
          state.showFloatText = !state.showFloatText;
          writePrefBool('swordidle_float', state.showFloatText);
          if (!state.showFloatText) {
            const fl = $('#float-layer');
            if (fl) fl.innerHTML = '';
          }
          renderDrawer();
    root.ScheduleModal?.refresh?.();
          toast(state.showFloatText ? '已开启战斗飘字' : '已关闭战斗飘字');
        } else if (act === 'replay_intro') {
          closeDrawer();
          openIntroStory(0);
        } else if (act === 'replay_guide') {
          await doAction('xx_guide8_skip', { dismissed: false }, true);
          const res = await doAction('guide_dismiss', { dismissed: false });
          if (res) {
            state.guideCacheKey = '';
            renderGuideCard();
            closeDrawer();
            openGuide8FocusOverlay('g1_intro');
            toast('已重新展开新手操作与问道指引');
          }
        } else if (act === 'replay_draw') {
          closeDrawer();
          openTombDraw();
        }
      }
    });

    // === 弹卷与仪式事件 ===
    $('#btn-pull-sword')?.addEventListener('click', () => void handleTombPull());
    $('#draw-stele-wrap')?.addEventListener('click', () => void handleTombPull());

    $('#forge-modal')?.addEventListener('click', async (e) => {
      if (e.target.closest('#btn-close-forge') || e.target === $('#forge-modal')) {
        stopForgeLoop();
        $('#forge-modal').hidden = true;
        return;
      }
      if (e.target.closest('#btn-forge-strike')) {
        await handleForgeStrike();
      }
    });

    const studioModal = $('#sword-studio-modal');
    studioModal?.addEventListener('click', async (e) => {
      if (e.target.closest('#btn-close-sword-studio') || e.target === studioModal) {
        closeSwordStudio();
        return;
      }
      const chip = e.target.closest('[data-sw-field]');
      if (chip && state.swordStudioDraft) {
        const field = chip.dataset.swField;
        const val = chip.dataset.swVal;
        if (field && val) {
          state.swordStudioDraft[field] = val;
          const group = chip.closest('.sw-chip-group');
          if (group) {
            group.querySelectorAll('.sw-chip').forEach((b) => b.classList.toggle('is-active', b === chip));
          }
          playSwordChime('normal');
          refreshSwordStudioBlueprint();
        }
        return;
      }
      if (e.target.closest('#btn-sw-temper') && state.swordStudioDraft && !state.swordStudioBusy) {
        state.swordStudioBusy = true;
        try {
          playSwordChime('crit');
          pulseSwordStudioTemperFx();
          const nameInput = $('#sw-custom-name-input');
          if (nameInput) state.swordStudioDraft.custom_name = nameInput.value.trim().slice(0, 8);
          const payload = {
            blade_style: state.swordStudioDraft.blade_style,
            guard_style: state.swordStudioDraft.guard_style,
            pommel_style: state.swordStudioDraft.pommel_style,
            ink_finish: state.swordStudioDraft.ink_finish,
            blade_len: state.swordStudioDraft.blade_len,
            blade_width: state.swordStudioDraft.blade_width,
            curve: state.swordStudioDraft.curve,
            custom_name: state.swordStudioDraft.custom_name,
            temper_hit: true,
          };
          const res = await doAction('sword_customize', payload, true);
          const updated = res?.custom_sword || state.world?.flying_sword?.custom_sword || null;
          if (updated) {
            state.swordStudioDraft.temper_hits = Number(updated.temper_hits || (state.swordStudioDraft.temper_hits + 1));
          } else {
            state.swordStudioDraft.temper_hits += 1;
          }
          refreshSwordStudioBlueprint();
          state.lastOrbForm = '';
          renderHud();
          syncOpenWorldEngine();
          if (state.drawerOpen && state.drawerTab === 'cultivate') renderDrawer(true);
          if (res?.issue) toast(res.issue);
        } finally {
          state.swordStudioBusy = false;
        }
        return;
      }
      if (e.target.closest('#btn-sw-save') && state.swordStudioDraft && !state.swordStudioBusy) {
        state.swordStudioBusy = true;
        try {
          const nameInput = $('#sw-custom-name-input');
          if (nameInput) state.swordStudioDraft.custom_name = nameInput.value.trim().slice(0, 8);
          const payload = {
            blade_style: state.swordStudioDraft.blade_style,
            guard_style: state.swordStudioDraft.guard_style,
            pommel_style: state.swordStudioDraft.pommel_style,
            ink_finish: state.swordStudioDraft.ink_finish,
            blade_len: state.swordStudioDraft.blade_len,
            blade_width: state.swordStudioDraft.blade_width,
            curve: state.swordStudioDraft.curve,
            custom_name: state.swordStudioDraft.custom_name,
          };
          const res = await doAction('sword_customize', payload);
          if (res) {
            playSwordChime('victory');
            closeSwordStudio();
            state.lastOrbForm = '';
            renderHud();
            syncOpenWorldEngine();
            if (state.drawerOpen) renderDrawer(true);
            spiritSay(`本命飞剑「${getSwordDisplayName()}」已重塑定型！`);
          }
        } finally {
          state.swordStudioBusy = false;
        }
      }
    });

    studioModal?.addEventListener('input', (e) => {
      if (!state.swordStudioDraft) return;
      const range = e.target.closest('[data-sw-range]');
      if (range) {
        const key = range.dataset.swRange;
        const num = parseFloat(range.value);
        if (key && Number.isFinite(num)) {
          state.swordStudioDraft[key] = num;
          refreshSwordStudioBlueprint();
        }
        return;
      }
      if (e.target.id === 'sw-custom-name-input') {
        state.swordStudioDraft.custom_name = String(e.target.value || '').trim().slice(0, 8);
      }
    });

    $('#adventure-modal')?.addEventListener('click', async (e) => {
      if (e.target.closest('#btn-close-adv') || e.target === $('#adventure-modal')) {
        $('#adventure-modal').hidden = true;
        return;
      }
      if (e.target.closest('#btn-adv-next')) {
        await triggerAndOpenAdventure();
        return;
      }
      const chBtn = e.target.closest('[data-adv-choice]');
      if (!chBtn) return;
      const advId = chBtn.dataset.advId || '';
      const choice = Number(chBtn.dataset.advChoice || 0);
      const res = await doAction('adventure_choose', { adventure_id: advId, choice }, true);
      if (res?.adventure_outcome) {
        triggerSpiritBurstFx();
        playSwordChime('victory');
        renderAdventureModal(null, res.adventure_outcome);
      } else if (res?.issue) {
        toast(res.issue);
      }
    });

    $('#story-modal')?.addEventListener('click', async (e) => {
      if (e.target.closest('#btn-close-story') || e.target === $('#story-modal')) {
        state.openStoryId = null;
        $('#story-modal').hidden = true;
        return;
      }
      const claimBtn = e.target.closest('[data-claim-story]');
      if (!claimBtn) return;
      const chapterId = claimBtn.dataset.claimStory || '';
      const res = await doAction('spirit_story_claim', { chapter_id: chapterId }, true);
      if (res?.story_reward) {
        const sr = res.story_reward;
        triggerSpiritBurstFx();
        playSwordChime('victory');
        toast(`领取「${sr.title}」赏赐：${sr.reward_text}`);
        spiritSay(`与主人共忆「${sr.title}」，剑心愈明！`);
        openStoryModal(chapterId);
      } else if (res?.issue) {
        toast(res.issue, true);
      }
    });

    $('#boss-result-modal')?.addEventListener('click', async (e) => {
      if (e.target.closest('#btn-trial-again')) {
        $('#boss-result-modal').hidden = true;
        await startEndlessTrial();
        return;
      }
      if (e.target.closest('#btn-close-boss-modal') || e.target === $('#boss-result-modal')) {
        $('#boss-result-modal').hidden = true;
      }
    });

    $('#codex-modal')?.addEventListener('click', async (e) => {
      if (e.target.closest('#btn-close-codex') || e.target === $('#codex-modal')) {
        $('#codex-modal').hidden = true;
        return;
      }
      const tabBtn = e.target.closest('[data-codex-tab]');
      if (tabBtn) {
        playSwordChime('normal');
        openCodexModal(tabBtn.dataset.codexTab || 'mobs');
        return;
      }
      const claimBtn = e.target.closest('[data-claim-codex]');
      if (!claimBtn) return;
      const msId = claimBtn.dataset.claimCodex || '';
      const res = await doAction('codex_claim_milestone', { milestone_id: msId }, true);
      if (res?.codex_reward) {
        triggerSpiritBurstFx();
        playSwordChime('victory');
        toast(`领取图鉴里程碑赏赐：${res.codex_reward.reward_text || '灵材已入袋'}`);
        openCodexModal(state.codexTab);
      } else if (res?.issue) {
        toast(res.issue, true);
      }
    });

    $('#talent-modal')?.addEventListener('click', async (e) => {
      if (e.target.closest('#btn-close-talent-modal') || e.target === $('#talent-modal')) {
        $('#talent-modal').hidden = true;
        return;
      }
      const card = e.target.closest('[data-pick-spec]');
      if (!card) return;
      const res = await doAction('select_class_spec', { spec_id: card.dataset.pickSpec });
      if (res) {
        $('#talent-modal').hidden = true;
        triggerSpiritBurstFx();
        playSwordChime('victory');
        renderHud();
        syncOpenWorldEngine();
        if (state.drawerOpen) renderDrawer();
      }
    });

    $('#tribulation-overlay')?.addEventListener('click', (e) => {
      if (e.target.closest('#btn-close-trib')) {
        const shouldOpenTalent = state.openTalentAfterTrib;
        state.openTalentAfterTrib = false;
        state.tribulating = false;
        root.WebGLCeremonies?.stopTribulation?.();
        TribulationFx2D.stop();
        BW()?.setWorldStorm?.(false);
        const ov = $('#tribulation-overlay');
        if (ov) {
          ov.classList.remove('is-webgl-trib');
          ov.hidden = true;
        }
        renderHud();
        syncOpenWorldEngine();
        if (state.drawerOpen) renderDrawer();
        if (shouldOpenTalent) {
          setTimeout(() => openTalentModal(true), 120);
        }
      }
    });

    // 登录 / 注册 / 切换存档 / 新号测试
    $('#auth-overlay')?.addEventListener('click', async (e) => {
      const modeTab = e.target.closest('[data-auth-mode]');
      if (modeTab) {
        const mode = modeTab.dataset.authMode || 'email_login';
        $$('#auth-overlay [data-auth-mode]').forEach((b) => {
          const active = b.dataset.authMode === mode;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        $$('#auth-overlay [data-auth-pane]').forEach((p) => {
          p.hidden = p.dataset.authPane !== mode;
        });
        return;
      }

      const freshBtn = e.target.closest('#btn-auth-fresh');
      if (freshBtn) {
        freshBtn.disabled = true;
        const origTxt = freshBtn.textContent;
        freshBtn.textContent = '正在重塑凡胎…';
        try {
          clearIntroSeenLocal();
          resetLocalRunState();
          const res = await api('guest', { fresh: true });
          const ov = $('#auth-overlay');
          if (ov) ov.hidden = true;
          applySession(res);
          launchFreshOpeningSequence({ forceIntro: true });
          toast('已开启全新凡胎一层存档！');
        } catch (err) {
          toast(err.message, true);
        } finally {
          freshBtn.disabled = false;
          freshBtn.textContent = origTxt;
        }
        return;
      }

      const pickBtn = e.target.closest('[data-auth-pick-account]');
      if (pickBtn) {
        const accountId = pickBtn.dataset.authPickAccount;
        if (!accountId) return;
        pickBtn.disabled = true;
        try {
          resetLocalRunState();
          const res = await api('login', { account_id: accountId });
          const ov = $('#auth-overlay');
          if (ov) ov.hidden = true;
          applySession(res);
          toast('已载入存档，续写仙途！');
        } catch (err) {
          toast(err.message, true);
          pickBtn.disabled = false;
        }
        return;
      }

      if (e.target.closest('#btn-auth-resume')) {
        const ov = $('#auth-overlay');
        if (ov && state.world) ov.hidden = true;
        return;
      }

      const enterBtn = e.target.closest('[data-enter-char]');
      if (enterBtn) {
        try { applySession(await api('enter', { character: enterBtn.dataset.enterChar })); }
        catch (err) { toast(err.message, true); }
        return;
      }

      if (e.target.closest('#btn-logout-sel')) {
        try { applySession(await api('logout', {})); }
        catch (err) { toast(err.message, true); }
      }
    });

    $('#auth-overlay')?.addEventListener('submit', async (e) => {
      const emailLoginForm = e.target.closest('#ink-email-login-form');
      if (emailLoginForm) {
        e.preventDefault();
        const emailEl = $('#auth-login-email');
        const pwEl = $('#auth-login-pw');
        const email = (emailEl?.value || '').trim();
        const password = pwEl?.value || '';
        if (!email || !password) { toast('请输入邮箱与密码', true); return; }
        const btn = $('#btn-auth-email-login');
        if (btn) btn.disabled = true;
        try {
          resetLocalRunState();
          const res = await api('email_login', { email, password });
          if (pwEl) pwEl.value = '';
          const ov = $('#auth-overlay');
          if (ov) ov.hidden = true;
          applySession(res);
          toast('邮箱登录成功，续写山海仙途！');
        } catch (err) {
          toast(err.message, true);
        } finally {
          if (btn) btn.disabled = false;
        }
        return;
      }

      const regForm = e.target.closest('#ink-register-form');
      if (regForm) {
        e.preventDefault();
        const emailEl = $('#auth-reg-email');
        const pwEl = $('#auth-reg-pw');
        const nameEl = $('#auth-reg-name');
        const email = (emailEl?.value || '').trim();
        const password = pwEl?.value || '';
        const username = (nameEl?.value || '').trim();
        if (!email || password.length < 6) { toast('请输入有效邮箱及至少 6 位密码', true); return; }
        const btn = $('#btn-auth-register');
        if (btn) btn.disabled = true;
        try {
          clearIntroSeenLocal();
          resetLocalRunState();
          const res = await api('register', { email, password, username });
          if (pwEl) pwEl.value = '';
          const ov = $('#auth-overlay');
          if (ov) ov.hidden = true;
          applySession(res);
          if (res?.world?.intro_story?.seen === false || res?.world?.sword_drawn === false) {
            launchFreshOpeningSequence({ forceIntro: res?.world?.intro_story?.seen === false });
          }
          toast('注册成功（免验证码直通），欢迎踏入山海仙途！');
        } catch (err) {
          toast(err.message, true);
        } finally {
          if (btn) btn.disabled = false;
        }
        return;
      }

      const form = e.target.closest('#ink-login-form');
      if (!form) return;
      e.preventDefault();
      const input = $('#auth-username');
      const username = (input?.value || '').trim();
      if (!username) {
        toast('请输入道号', true);
        input?.focus();
        return;
      }
      const loginBtn = $('#btn-auth-login');
      if (loginBtn) loginBtn.disabled = true;
      try {
        resetLocalRunState();
        const res = await api('login', { username });
        if (input) input.value = '';
        const ov = $('#auth-overlay');
        if (ov) ov.hidden = true;
        applySession(res);
        if (res?.world?.intro_story?.seen === false || res?.world?.sword_drawn === false) {
          launchFreshOpeningSequence({ forceIntro: res?.world?.intro_story?.seen === false });
        }
        toast(`欢迎「${username}」踏入山海仙途！`);
      } catch (err) {
        toast(err.message, true);
      } finally {
        if (loginBtn) loginBtn.disabled = false;
      }
    });

    // 掉落法宝对比卡操作（若触发）
    $('#loot-compare-card')?.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-loot-act]');
      if (!btn) return;
      const act = btn.dataset.lootAct;
      const itemId = btn.dataset.lootId || '';
      const res = await doAction(act, { item_id: itemId });
      if (res) {
        triggerSpiritBurstFx();
        playSwordChime(act === 'loot_equip' ? 'crit' : 'normal');
      }
    });
  }

  /* ==========================================================================
     15. 平滑轮询 + 大世界御敌自动演武 + 小地图定时器
     ========================================================================== */
  async function poll() {
    const authVisible = Boolean($('#auth-overlay') && !$('#auth-overlay').hidden);
    // 摸鱼与老板键隐身期间继续低频轮询，保证玩家静默收益实时刷新
    if (!state.busy && !state.tribulating && !authVisible && state.session?.authenticated !== false) {
      if (!document.hidden || state.moyuMode > 0) {
        try { applySession(await api('session')); } catch {}
      }
    }
    const fast = Boolean(state.world?.sword_tomb?.active_battle || state.world?.endless_trial?.active);
    const delay = state.moyuMode === 2
      ? 4500
      : fast
        ? 2000
        : state.world?.zone?.hunting
          ? 2800
          : 4500;
    state.pollTimer = setTimeout(poll, delay);
  }

  function startRuntimeLoops() {
    // 1. 御敌挂机自动挥剑与自动施法（非老板键模式下由 3D 引擎同步挥斩；安全区或手动走路时严禁误触自动挥剑！）
    state.autoSlashTimer = setInterval(() => {
      if (document.hidden || state.tribulating || state.moyuMode === 2 || !state.world) return;
      if (isHeroInTownPeaceZone()) return;
      if (state.targetLockCasting) return;
      const bw = BW();
      const inBossOrTrial = !!(state.world.sword_tomb?.active_battle || state.world.endless_trial?.active);
      const snapHero = bw?.getWorldState?.()?.hero || null;
      const isManualWalk = Boolean(state.leftWalking || state.rightHolding || state.cursorFollowWalk || state.keys.size > 0 || snapHero?.isWalking);
      if (!state.autoRoam && isManualWalk) return;
      if (!state.autoRoam && Date.now() > state.combatEngageUntil && !inBossOrTrial) return;
      const active = !!(state.world.zone?.hunting || inBossOrTrial || state.autoRoam || Date.now() <= state.combatEngageUntil);
      if (!active) return;

      const ab = readAbility();
      const sch = getActiveSchool(state.world);
      const basicMult = Math.max(0.85, Number(sch.skills.basic?.mult || 1.0));
      const crit = Math.random() < 0.22;
      const dmg = Math.round(ab.dcMax * basicMult * (crit ? 1.85 : 1.0) * (0.85 + Math.random() * 0.3));
      const pal = MORPH_PALETTES[state.world?.flying_sword?.morph || 'qing'] || MORPH_PALETTES.qing;
      const vfxColor = sch.color || pal.vfx;
      const schoolOpt = { schoolId: sch.id, vfxStyle: sch.vfx_style, skillName: sch.skills.basic?.name || '淬锋剑斩' };

      let cleave = null;
      if (bw && typeof bw.autoSlashNearest === 'function') {
        cleave = bw.autoSlashNearest(dmg, crit, schoolOpt);
      } else if (bw && typeof bw.cleaveHorde === 'function') {
        cleave = bw.cleaveHorde(dmg, crit, isIncarnateMode(), vfxColor, pal.vfx2, undefined, schoolOpt);
      }
      if (cleave) {
        processCleaveResult(cleave, dmg, crit, false);
      }
      chargeIntent(10);

      // 御敌挂机自动施放流派绝技 (Q)
      const ask = state.world?.spirit_bond?.active_skill || null;
      if (
        state.autoRoam
        && state.moyuMode === 0
        && !isAnyModalOpen()
        && ask?.ready
        && state.spiritSkillReadyAt <= Date.now()
        && Date.now() - state.lastSpiritCastAt >= 2500
      ) {
        void triggerSpiritAssistCast();
      }
    }, 920);

    // 2. 剑胚助战 / 游龙穿刺 / 回旋剑轮 / 五人小队协同（安全区或手动走路时严禁触发任何剑气技能特效）
    state.skillTickTimer = setInterval(() => {
      if (document.hidden || state.tribulating || state.moyuMode === 2 || !state.world) return;
      if (isHeroInTownPeaceZone()) return;
      const bw = BW();
      if (!bw) return;
      const now = Date.now();
      const inBossOrTrial = !!(state.world.sword_tomb?.active_battle || state.world.endless_trial?.active);
      const snapHero = bw.getWorldState?.()?.hero || null;
      const isManualWalk = Boolean(state.leftWalking || state.rightHolding || state.cursorFollowWalk || state.keys.size > 0 || snapHero?.isWalking);
      if (!state.autoRoam && isManualWalk) return;
      if (!state.autoRoam && now > state.combatEngageUntil && !inBossOrTrial) return;
      const evo = state.world.sword_evolution || {};
      const rStage = Number(evo.realm_stage ?? 0);
      const unlocked = Array.isArray(evo.unlocked_skill_ids) ? evo.unlocked_skill_ids : [];
      const pal = MORPH_PALETTES[state.world?.flying_sword?.morph || 'qing'] || MORPH_PALETTES.qing;
      const ab = readAbility();
      const isBoss = !!state.world.sword_tomb?.active_battle;

      if (rStage === 0 && typeof bw.triggerEmbryoAssist === 'function') {
        const iv = Number(evo.embryo_assist?.interval_ms || 3800);
        if (now - state.lastAssistAt >= iv) {
          state.lastAssistAt = now;
          const pct = Number(evo.embryo_assist?.power_pct || 65) / 100;
          const dmg = Math.max(8, Math.round(ab.dcMax * pct));
          const res = bw.triggerEmbryoAssist(dmg, '#8a6f47');
          if (res?.slain > 0) {
            addCombo(res.slain);
            if (!isBoss) queueWaveSweep(res.slain);
          }
        }
      }

      if (unlocked.includes('dragon') && typeof bw.triggerDragonPierce === 'function' && now - state.lastDragonAt >= 2800) {
        state.lastDragonAt = now;
        const dmg = Math.max(14, Math.round(ab.dcMax * 1.15));
        const res = bw.triggerDragonPierce(dmg, pal.vfx);
        if (res?.slain > 0) {
          addCombo(res.slain);
          if (!isBoss) queueWaveSweep(res.slain);
        }
      }

      if (unlocked.includes('wheel') && typeof bw.tickSwordWheel === 'function' && now - state.lastWheelAt >= 850) {
        state.lastWheelAt = now;
        const dmg = Math.max(10, Math.round(ab.dcMax * 0.72));
        const res = bw.tickSwordWheel(dmg, pal.vfx);
        if (res?.slain > 0) {
          addCombo(res.slain);
          if (!isBoss) queueWaveSweep(res.slain);
        }
      }

      if (isSquadActive(state.world) && (state.world.party?.allies?.length || 0) > 0 && typeof bw.triggerPartyCoop === 'function' && now - state.lastPartyCoopAt >= 2600) {
        state.lastPartyCoopAt = now;
        const coop = bw.triggerPartyCoop(Math.max(12, Math.round(ab.dcMax * 0.95)));
        if (coop?.label && state.moyuMode === 0) {
          spawnFloat(coop.label, 'is-exp', Math.round((Math.random() - 0.5) * 34));
        }
        if (coop?.slain > 0) {
          addCombo(coop.slain);
          if (!isBoss) queueWaveSweep(coop.slain);
        }
      }
    }, 480);

    // 3. 高频倒计时 & 技能冷却刷新 (150ms)
    state.uiTickTimer = setInterval(() => {
      if (document.hidden || state.moyuMode === 2) return;
      if (state.world?.sword_tomb?.active_battle || state.world?.endless_trial?.active) {
        updateBossCountdown();
      }
      if (state.world?.spirit_bond?.active_skill) {
        updateSpiritSkillButton();
      }
      if (state.world?.xx?.spell_bar) {
        renderXxSpellStrip();
      }
      if (state.lockedTargetInfo && !state.drawerOpen && !state.hudHidden && state.moyuMode === 0) {
        const liveLocked = BW()?.getLockedTargetInfo?.() || null;
        if (liveLocked) {
          state.lockedTargetInfo = liveLocked;
          renderTargetBarContent(liveLocked);
        }
      }
      if (state.dongfuScoutReadyAt > 0) {
        if (state.drawerOpen && state.drawerTab === 'dongfu' && state.dongfuSeg === 'explore') {
          updateDongfuScoutButton();
        }
        if (Date.now() >= state.dongfuScoutReadyAt + 120) state.dongfuScoutReadyAt = 0;
      }
    }, 150);

    // 4. 实时 2D 水墨小地图刷新 (140ms，隐身/切页自动跳过)
    state.minimapTimer = setInterval(renderMinimap, 140);

    // 5. 同屏在线玩家实时同步（移动 >= 0.4 或每 6s 保活心跳上报 world_move，确保所有在线道友互见）
    const sendLivePresence = async (force = false) => {
      if (document.hidden || state.moyuMode === 2 || state.busy || !state.world?.epoch) return;
      const bw = BW();
      const hs = bw?.getHeroState?.();
      if (!hs || !Number.isFinite(hs.x) || !Number.isFinite(hs.z)) return;
      const nowMs = Date.now();
      const moved = Math.hypot(hs.x - (state.lastMoveSentX || 0), hs.z - (state.lastMoveSentZ || 0));
      const stale = (nowMs - (state.lastMoveSentAt || 0)) >= 5800;
      if (!force && moved < 0.4 && !stale) return;
      state.lastMoveSentX = hs.x;
      state.lastMoveSentZ = hs.z;
      state.lastMoveSentAt = nowMs;
      try {
        const res = await api('world/action', {
          action: 'world_move',
          epoch: state.world.epoch,
          operation_id: makeUuid(),
          x: Math.round(hs.x * 100) / 100,
          z: Math.round(hs.z * 100) / 100,
          facing: Math.round((hs.facing || 0) * 100) / 100,
          slashing: Boolean(hs.slashing),
          world_map: bw?.getWorldMap?.() || state.world?.world_map || 'fishing_village',
        });
        const nextPeers = Array.isArray(res?.peers) ? res.peers : (Array.isArray(res?.world?.peers) ? res.world.peers : null);
        if (nextPeers) {
          state.world.peers = nextPeers;
          bw?.syncPeers?.(selectVisiblePeers(state.world));
        }
        const nextChat = Array.isArray(res?.world_chat) ? res.world_chat : (Array.isArray(res?.world?.world_chat) ? res.world.world_chat : null);
        const nextOnline = Number(res?.online_count || res?.world?.online_count || 0);
        if (nextOnline > 0) state.world.online_count = nextOnline;
        if (nextChat) {
          state.world.world_chat = nextChat;
          renderTownChatBox(state.world);
        }
      } catch {}
    };
    state._triggerLivePresence = () => { void sendLivePresence(true); };
    setTimeout(() => { void sendLivePresence(true); }, 900);
    state.moveSyncTimer = setInterval(() => { void sendLivePresence(false); }, 2000);
  }

  /* ==========================================================================
     16. 启动入口
     ========================================================================== */
  async function boot() {
    installBrowserGestureShield();
    renderCombatDock();
    updateAutoRoamButton();
    bindCanvasControls();
    bindKeyboardControls();
    bindUiEvents();

    root.MoyuLoader?.setProgress?.(88, '凝聚山海大世界…');
    const canvas = $('#web-world-canvas');
    const bw = BW();
    if (bw && typeof bw.init === 'function') {
      try {
        state.worldReady = Boolean(bw.init(canvas));
        bw.setAutoRoam?.(state.autoRoam);
        bw.setStealthMode?.(0);
        if (typeof bw.syncConfig === 'function') {
          bw.syncConfig({
            onExploreInteract: handleExploreInteract,
            onHeroHit: handleHeroHit,
            onHeroDeath: handleHeroDeath,
            hideJunkDrops: state.hideJunkDrops,
            onPickupDrop: handleGroundDropPickup,
            onBossChestOpen: handleBossChestOpen,
          });
        } else if (typeof bw.syncHordeConfig === 'function') {
          bw.syncHordeConfig({
            onExploreInteract: handleExploreInteract,
            onHeroHit: handleHeroHit,
            onHeroDeath: handleHeroDeath,
            hideJunkDrops: state.hideJunkDrops,
            onPickupDrop: handleGroundDropPickup,
            onBossChestOpen: handleBossChestOpen,
          });
        }
      } catch (err) {
        console.warn('[WebWorld] WebGLBigWorld.init failed:', err);
      }
    }

    const PC_HELP_TOPICS = {
      realm: {
        title: '境界破境与吐纳说明',
        items: [
          '<b>行中修</b>：静室吐纳获 1.0× 修为（且增长功法熟练，每小时 1% 顿悟），猎妖 0.8×、采集 0.5×、炼制 0.4×。',
          '<b>手动晋阶</b>：小层修为满后需服晋阶丹突破（普通=1效，劣丹=0.5效）；大境界满层需渡天劫，溢出修为保留。',
          '<b>每日丹额</b>：每日补充 50 剂修为丹额度，上限累积 150 剂。',
        ],
      },
      bagua: {
        title: '太极八卦剑盘规则',
        items: [
          '<b>核心点位</b>：两仪、四象、先天八卦（Lv.1-6）与十二重卦（Lv.1-3）为带流派/剑诀/共斗机制的核心卦位。',
          '<b>基础卦点</b>：环线 16 枚脉窍珠点与外圈 12 枚地支消息卦（均 Lv.1-6）为纯基础伤害/属性强化点位，前中期持续深耕。',
          '<b>单仪深修 · 合体合并</b>：炼体至炼虚专修单仪（元婴境可兼修同仪副四象）；突破至【合体境】开启太极鱼眼，方可阴阳合并跨修对立卦脉与四大至尊重卦。',
          '<b>卦点来源</b>：初始赠 1 点，每突破 1 个境界小层累进 +1 卦点（全十境共 135 卦点）。',
        ],
      },
    };
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-help-topic]');
      if (btn) {
        e.stopPropagation();
        const modal = $('#ink-help-modal');
        const body = $('#ink-help-body');
        const spec = PC_HELP_TOPICS[btn.getAttribute('data-help-topic')] || PC_HELP_TOPICS.realm;
        if (modal && body && spec) {
          body.innerHTML = `
            <div class="ink-help-head">
              <h3>${esc(spec.title)}</h3>
              <button type="button" class="icon-btn-sm" data-help-close="1" aria-label="关闭说明">×</button>
            </div>
            <ul class="ink-help-list">${spec.items.map((it) => `<li>${it}</li>`).join('')}</ul>
            <button type="button" class="btn-ink is-primary" style="width:100%;" data-help-close="1">明白了</button>
          `;
          modal.hidden = false;
        }
        return;
      }
      if (e.target.closest('[data-help-close]') || e.target?.id === 'ink-help-modal') {
        const modal = $('#ink-help-modal');
        if (modal) modal.hidden = true;
      }
    });

    root.addEventListener('resize', () => {
      if (state.moyuMode < 2) BW()?.resize?.();
    });

    try {
      applySession(await api('session'));
    } catch {
      renderAuth();
    } finally {
      if (!state._moyuLoaderFinished) {
        state._moyuLoaderFinished = true;
        root.MoyuLoader?.finish?.();
      }
    }

    renderMinimap();
    poll();
    startRuntimeLoops();
    const initBubble = $('#spirit-bubble');
    if (initBubble) {
      state.spiritSayTimer = setTimeout(() => initBubble.classList.add('is-faded'), 3200);
    }
  }

  // 导出少量调试与外部回调接口（供控制台或大世界扩展使用）
  root.SwordWebWorld = {
    setMoyuMode,
    setAutoRoam,
    openDrawer,
    closeDrawer,
    toggleDrawer,
    showRareDropBanner,
    toggleHideJunkDrops,
    getState: () => state,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
