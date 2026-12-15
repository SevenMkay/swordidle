(function (root) {
  'use strict';

  const $ = (sel, p = document) => p.querySelector(sel);
  const $$ = (sel, p = document) => Array.from(p.querySelectorAll(sel));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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

  /* ==========================================================================
     1. 《山海剑录》原创修仙妖兽与法宝雅称重塑（彻底去除所有传奇命名）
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
    { id: '0:稻草人', name: '枯木剑傀', map: '青竹山径', lv: '炼体初阶', mob_realm: '炼体境一层', desc: '竹林灵气凝成的试剑木傀，适合初试剑锋' },
    { id: '0:稻草人(精英)', name: '百年槐灵(精英)', map: '青竹山径', lv: '炼体中阶', mob_realm: '炼体境五层', desc: '吞吐百年晨露的古槐精怪，掉落灵韵法宝' },
    { id: '0:蛤蟆', name: '碧潭吞雾蟾', map: '墨溪浅滩', lv: '炼体高阶', mob_realm: '炼体境八层', desc: '潜伏水墨碧潭的寒雾灵蟾，修为与灵金均衡' },
    { id: '0:多钩猫', name: '幽影灵狸', map: '幽篁竹海', lv: '炼气初阶', mob_realm: '炼气境二层', desc: '穿梭竹海的迅捷妖狸，淬炼剑意效率极高' },
    { id: '0:钉耙猫(精英)', name: '赤爪山魈(精英)', map: '幽篁深处', lv: '炼气中阶', mob_realm: '炼气境六层', desc: '盘踞古竹洞府的山林大妖，掉落稀有法宝' },
    { id: '0:毒蜘蛛', name: '蚀骨玄蛛', map: '寒烟古谷', lv: '筑基前夕', mob_realm: '筑基境一层', desc: '织就墨丝寒网的幽谷妖蛛，丰厚修为助破境' },
  ];

  const XX_ELEMENT_ORDER = ['metal', 'wood', 'water', 'fire', 'earth'];
  const XX_ELEMENTS_META = {
    metal: { id: 'metal', name: '金', title: '庚金剑脉', color: '#b8861e', style: '破防暴击' },
    wood:  { id: 'wood',  name: '木', title: '青木剑脉', color: '#2b6b5c', style: '生机续航' },
    water: { id: 'water', name: '水', title: '玄水剑脉', color: '#2d689c', style: '寒滞控场' },
    fire:  { id: 'fire',  name: '火', title: '离火剑脉', color: '#b53b28', style: '烈焰灼烧' },
    earth: { id: 'earth', name: '土', title: '厚土剑脉', color: '#866236', style: '护盾减伤' },
  };
  const XX_ROOT_COMBOS = {
    'fire:wood':   { name: '借木生火', relation: 'generate', desc: '木生火相生伤害 ×1.30，火系灼烧 +35%' },
    'earth:metal': { name: '厚土藏锋', relation: 'generate', desc: '土生金相生伤害 ×1.30，护盾与破防 +30%' },
    'metal:water': { name: '金寒水冷', relation: 'generate', desc: '金生水相生伤害 ×1.30，寒滞减攻 +25%' },
    'water:wood':  { name: '润物生根', relation: 'generate', desc: '水生木相生伤害 ×1.30，木系吸血回春 +35%' },
    'earth:fire':  { name: '焚土成岩', relation: 'generate', desc: '火生土相生伤害 ×1.30，护体减伤 +10%' },
    'metal:wood':  { name: '断木',     relation: 'counter',  desc: '金克木相克伤害 ×1.36，暴击伤害 +18%' },
    'earth:wood':  { name: '盘根',     relation: 'counter',  desc: '木克土相克伤害 ×1.36，剑诀吸血 +4%' },
    'earth:water': { name: '筑堤',     relation: 'counter',  desc: '土克水相克伤害 ×1.36，受击获 12% 护盾' },
    'fire:water':  { name: '灭焰',     relation: 'counter',  desc: '水克火相克伤害 ×1.36，剑诀耗意 -12%' },
    'fire:metal':  { name: '熔金',     relation: 'counter',  desc: '火克金相克伤害 ×1.36，无视护甲 +15%' },
  };
  function xxGetRootCombo(elA, elB) {
    if (!elA || !elB || elA === elB) return null;
    const key = [String(elA), String(elB)].sort().join(':');
    return XX_ROOT_COMBOS[key] || null;
  }

  function mobSpriteUrl(name, species) {
    if (window.SongUiV2 && typeof window.SongUiV2.resolveMobArtUrl === 'function') {
      return window.SongUiV2.resolveMobArtUrl(name, species);
    }
    return './assets/mob-ink/mob_bamboo_puppet.png?v=mob1';
  }

  const TIER_NAMES = ['凡品', '良品', '珍品', '宝品', '仙品', '神品'];
  const TIER_SEALS = ['凡', '良', '珍', '宝', '仙', '神'];
  const TIER_DOT_COLORS = ['#7c786e', '#255d4f', '#2e567a', '#64378c', '#8a611c', '#9e3026'];

  function resolveItemTier(itemOrTier) {
    if (itemOrTier && typeof itemOrTier === 'object') {
      const rawName = String(itemOrTier.tier || itemOrTier.aff_tier_name || '');
      const nameIdx = TIER_NAMES.indexOf(rawName);
      if (nameIdx >= 0) return { idx: nameIdx, name: TIER_NAMES[nameIdx], seal: TIER_SEALS[nameIdx] };
      const numIdx = Number(itemOrTier.aff_tier ?? itemOrTier.quality ?? itemOrTier.tier ?? 0);
      const idx = Math.max(0, Math.min(5, Number.isFinite(numIdx) ? numIdx : 0));
      return { idx, name: TIER_NAMES[idx], seal: TIER_SEALS[idx] };
    }
    if (typeof itemOrTier === 'string') {
      const nameIdx = TIER_NAMES.indexOf(itemOrTier);
      if (nameIdx >= 0) return { idx: nameIdx, name: TIER_NAMES[nameIdx], seal: TIER_SEALS[nameIdx] };
    }
    const idx = Math.max(0, Math.min(5, Number(itemOrTier || 0) || 0));
    return { idx, name: TIER_NAMES[idx], seal: TIER_SEALS[idx] };
  }

  function fmtSocketScore(n) {
    const num = Math.round(Number(n) || 0);
    if (num <= 0) return '0';
    if (num >= 10000) return fmtNum(num);
    return num.toLocaleString('en-US');
  }

  function fallbackCultivatorFigureSvg(stage = 0) {
    const st = Math.max(0, Math.min(6, Number(stage) || 0));
    const haloOp = st >= 3 ? '0.32' : '0.16';
    const accent = st >= 4 ? '#8a611c' : st >= 2 ? '#255d4f' : '#4a4843';
    return `<svg class="eq-figure-svg" viewBox="0 0 120 176" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="60" cy="68" r="44" stroke="${accent}" stroke-width="1" stroke-dasharray="4 4" opacity="${haloOp}"/>
      <ellipse cx="60" cy="160" rx="34" ry="7" fill="rgba(28,28,26,0.10)"/>
      <path d="M78 24 L84 36 L81 96 L75 96 L72 36 Z" fill="#e6e0d4" stroke="#1c1c1a" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M78 28 V93" stroke="#f5f2ea" stroke-width="1"/>
      <path d="M70 96 H86 M78 96 V106" stroke="#1c1c1a" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M44 74 C36 92 31 122 28 152 C44 159 76 159 92 152 C89 122 84 92 76 74 Z" fill="#f5f2ea" stroke="#1c1c1a" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M35 128 C48 124 72 124 85 128 L91 151 C76 158 44 158 29 151 Z" fill="#1c1c1a" fill-opacity="0.10"/>
      <path d="M44 74 L30 98 L40 105 L48 90" fill="#f5f2ea" stroke="#1c1c1a" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M76 74 L90 98 L80 105 L72 90" fill="#f5f2ea" stroke="#1c1c1a" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M48 73 L63 96 L72 73" stroke="#1c1c1a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M44 102 C54 106 66 106 76 102" stroke="#1c1c1a" stroke-width="3.2" stroke-linecap="round"/>
      <rect x="57" y="100.5" width="6" height="5" rx="1" fill="${accent}"/>
      <path d="M58.5 106 C56 122 54 134 51 146" stroke="${accent}" stroke-width="1.5" stroke-linecap="round" opacity="0.82"/>
      <circle cx="60" cy="52" r="13.5" fill="#f5f2ea" stroke="#1c1c1a" stroke-width="1.8"/>
      <path d="M46.5 51 C47.5 38 56 35 62 36 C71 37 73.5 44 73.5 51 C67 45 53 45 46.5 51 Z" fill="#1c1c1a"/>
      <circle cx="60" cy="34" r="5" fill="#1c1c1a"/>
      <path d="M50 34 L71 32.5" stroke="${accent}" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M51 44 C38 43 30 50 25 58" stroke="#9e3026" stroke-width="2.2" stroke-linecap="round" opacity="0.78"/>
      <circle cx="56" cy="54" r="1.2" fill="#1c1c1a"/>
      <circle cx="64.5" cy="54" r="1.2" fill="#1c1c1a"/>
    </svg>`;
  }

  function fallbackArtifactSvg(slot, tierName) {
    const s = String(slot || '');
    const tInfo = resolveItemTier(tierName);
    const seal = TIER_DOT_COLORS[tInfo.idx] || '#7c786e';
    let inner = '<path d="M24 7L29 14V34H19V14Z" fill="#e6e0d4" stroke="#1c1c1a" stroke-width="2" stroke-linejoin="round"/><path d="M16 34H32M24 34V41" stroke="#1c1c1a" stroke-width="2.1" stroke-linecap="round"/>';
    if (/道袍|衣服|甲|袍/.test(s)) {
      inner = '<path d="M16 11L24 16L32 11L39 18L35 24L32 22V39H16V22L13 24L9 18Z" fill="#e6e0d4" stroke="#1c1c1a" stroke-width="2" stroke-linejoin="round"/><path d="M18 25H30" stroke="#1c1c1a" stroke-width="1.8"/>';
    } else if (/头盔|剑冠|冠|帽/.test(s)) {
      inner = '<path d="M13 33C13 21 18 14 24 11C30 14 35 21 35 33Z" fill="#e6e0d4" stroke="#1c1c1a" stroke-width="2" stroke-linejoin="round"/><path d="M10 33H38M15 21L33 19" stroke="#1c1c1a" stroke-width="1.8" stroke-linecap="round"/>';
    } else if (/项链|玉佩|链|佩/.test(s)) {
      inner = '<path d="M14 11Q24 23 34 11" fill="none" stroke="#1c1c1a" stroke-width="1.8" stroke-linecap="round"/><circle cx="24" cy="27" r="9" fill="#e6e0d4" stroke="#1c1c1a" stroke-width="2"/><circle cx="24" cy="27" r="3" fill="#f5f2ea" stroke="#1c1c1a" stroke-width="1.5"/>';
    } else if (/护腕|手镯|镯|腕/.test(s)) {
      inner = '<ellipse cx="24" cy="25" rx="13" ry="9" fill="#e6e0d4" stroke="#1c1c1a" stroke-width="2"/><ellipse cx="24" cy="25" rx="7" ry="4.2" fill="#f5f2ea" stroke="#1c1c1a" stroke-width="1.5"/>';
    } else if (/玉戒|戒指|戒/.test(s)) {
      inner = '<circle cx="24" cy="27" r="10" fill="none" stroke="#1c1c1a" stroke-width="2.4"/><polygon points="24,11 29,16 24,20 19,16" fill="#e6e0d4" stroke="#1c1c1a" stroke-width="1.8" stroke-linejoin="round"/>';
    } else if (/腰带|剑带|带/.test(s)) {
      inner = '<rect x="8" y="19" width="32" height="10" rx="4" fill="#e6e0d4" stroke="#1c1c1a" stroke-width="2"/><rect x="19" y="17" width="10" height="14" rx="2" fill="#f5f2ea" stroke="#1c1c1a" stroke-width="1.8"/>';
    } else if (/剑履|靴子|履|靴/.test(s)) {
      inner = '<path d="M16 12H26V27L36 30V36H14V26Z" fill="#e6e0d4" stroke="#1c1c1a" stroke-width="2" stroke-linejoin="round"/><path d="M14 33H36" stroke="#1c1c1a" stroke-width="1.6"/>';
    }
    return `<svg class="ink-art-svg" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}<circle cx="38" cy="10" r="3.4" fill="${seal}" stroke="#f5f2ea" stroke-width="1.2"/></svg>`;
  }

  function artifactSvgHtml(slot, tierOrItem, name, opts) {
    const tInfo = resolveItemTier(tierOrItem);
    const slotKey = String(slot || (tierOrItem && typeof tierOrItem === 'object' ? (tierOrItem.slot || tierOrItem.slot_name) : '') || '武器');
    const itemName = String(name || (tierOrItem && typeof tierOrItem === 'object' ? (tierOrItem.name || tierOrItem.item_name) : '') || '');
    if (root.SongUiV2 && typeof root.SongUiV2.equipArtHtml === 'function') {
      try {
        const html = root.SongUiV2.equipArtHtml(slotKey, tierOrItem, itemName, Boolean(opts?.isEmpty));
        if (html) return html;
      } catch {}
    }
    if (root.InkIcons && typeof root.InkIcons.artifactSvg === 'function') {
      try {
        const out = root.InkIcons.artifactSvg(slotKey, tInfo.name, itemName);
        if (out) return out;
      } catch {}
    }
    return fallbackArtifactSvg(slotKey, tInfo.name);
  }

  function itemIconUrl(slot, name, tier) {
    if (root.SongUiV2 && typeof root.SongUiV2.resolveEquipArtUrl === 'function') {
      try {
        const url = root.SongUiV2.resolveEquipArtUrl(slot || '武器', tier, name);
        if (url) return url;
      } catch {}
    }
    const tInfo = resolveItemTier(tier);
    if (root.InkIcons && typeof root.InkIcons.artifactDataUri === 'function') {
      try {
        const uri = root.InkIcons.artifactDataUri(slot || '武器', tInfo.name);
        if (uri) return uri;
      } catch {}
    }
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(fallbackArtifactSvg(slot || '武器', tInfo.name));
  }

  const uiIcon = (kind, tone = 'ink') => root.InkIcons?.uiSvg?.(kind, tone) || '';
  const uiIco = (kind, tone = 'ink', cls = '') => {
    const svg = uiIcon(kind, tone);
    return svg ? `<span class="v-ico${cls ? ' ' + cls : ''}" aria-hidden="true">${svg}</span>` : '';
  };
  function arrayIconKind(arrId) {
    const id = String(arrId || '');
    if (id === 'juling') return { kind: 'array_juling', tone: 'jade' };
    if (id === 'shengjin') return { kind: 'array_shengjin', tone: 'gold' };
    if (id === 'jianyi') return { kind: 'array_jianyi', tone: 'red' };
    if (id === 'lingtian' || id === 'cailing') return { kind: 'array_cailing', tone: 'jade' };
    if (id === 'danhuo' || id === 'hufa') return { kind: 'array_hufa', tone: 'gold' };
    return { kind: 'array_juling', tone: 'ink' };
  }

  function readBagItems(w = state.world, v = state.view) {
    if (Array.isArray(w?.bag?.items)) return w.bag.items;
    if (Array.isArray(v?.bag?.items)) return v.bag.items;
    if (Array.isArray(v?.bag)) return v.bag;
    if (Array.isArray(w?.bag)) return w.bag;
    return [];
  }

  function readJunkSummary(w = state.world, v = state.view) {
    const raw = w?.bag?.junk_summary || w?.junk_summary || v?.bag?.junk_summary || v?.junk_summary || null;
    if (!raw || typeof raw !== 'object') {
      return { count: 0, gold_value: 0, spirit_value: 0, by_tier: {}, auto_sort: true };
    }
    return {
      count: Math.max(0, Number(raw.count || 0)),
      gold_value: Math.max(0, Number(raw.gold_value || 0)),
      spirit_value: Math.max(0, Number(raw.spirit_value || 0)),
      by_tier: (raw.by_tier && typeof raw.by_tier === 'object') ? raw.by_tier : {},
      auto_sort: raw.auto_sort !== false,
    };
  }

  function extractItemAffixes(item) {
    if (!item || typeof item !== 'object') return [];
    if (Array.isArray(item.affix_list) && item.affix_list.length) {
      return item.affix_list
        .filter((a) => a && a.label && a.value !== undefined)
        .map((a) => ({
          key: String(a.key || a.label),
          label: String(a.label),
          value: String(a.value),
          tone: String(a.tone || 'ink'),
        }));
    }
    const list = [];
    const af = (item.affixes && typeof item.affixes === 'object') ? item.affixes : {};
    const atk = Number(af.atk ?? item.dc ?? item.atk ?? 0);
    const hp = Number(af.hp ?? item.hp ?? 0);
    const critRate = Number(af.crit_rate ?? item.crit_rate ?? 0);
    const critDmg = Number(af.crit_dmg ?? item.crit_dmg ?? 0);
    const atkSpeed = Number(af.atk_speed ?? item.atk_speed ?? 0);
    const lifesteal = Number(af.lifesteal ?? item.lifesteal ?? 0);
    const expBonus = Number(af.exp_bonus ?? item.exp_bonus ?? 0);
    if (atk > 0) list.push({ key: 'atk', label: '攻击', value: `+${fmtNum(atk)}`, tone: 'gold' });
    if (hp > 0) list.push({ key: 'hp', label: '气血', value: `+${fmtNum(hp)}`, tone: 'jade' });
    if (critRate > 0) list.push({ key: 'crit_rate', label: '暴击率', value: `+${critRate.toFixed(1).replace(/\.0$/, '')}%`, tone: 'red' });
    if (critDmg > 0) list.push({ key: 'crit_dmg', label: '爆伤', value: `+${Math.round(critDmg)}%`, tone: 'red' });
    if (atkSpeed > 0) list.push({ key: 'atk_speed', label: '攻速', value: `+${Math.round(atkSpeed)}%`, tone: 'jade' });
    if (lifesteal > 0) list.push({ key: 'lifesteal', label: '吸血', value: `+${lifesteal.toFixed(1).replace(/\.0$/, '')}%`, tone: 'red' });
    if (expBonus > 0) list.push({ key: 'exp_bonus', label: '悟道', value: `+${expBonus.toFixed(1).replace(/\.0$/, '')}%`, tone: 'gold' });
    if (!list.length && item.aff_summary) {
      list.push({ key: 'summary', label: '词条', value: loreText(item.aff_summary), tone: 'gold' });
    }
    return list;
  }

  function readHeroAffixTotals(w = state.world, v = state.view, wornMap = {}) {
    const ab = readAbility();
    const ps = w?.player?.stats || w?.hero || w?.self || {};
    const sa = v?.saved_ability || {};
    let eqCritRate = 0, eqCritDmg = 0, eqAtkSpeed = 0;
    for (const s of EQUIP_SLOTS_8) {
      const it = findWornBySlot(wornMap, s);
      if (!it?.affixes) continue;
      eqCritRate += Number(it.affixes.crit_rate || 0);
      eqCritDmg += Number(it.affixes.crit_dmg || 0);
      eqAtkSpeed += Number(it.affixes.atk_speed || 0);
    }
    const critRate = Number(ps.crit_rate ?? sa.crit_rate ?? (5 + eqCritRate));
    const critDmg = Number(ps.crit_dmg ?? sa.crit_dmg ?? (150 + eqCritDmg));
    const atkSpeed = Number(ps.atk_speed ?? sa.atk_speed ?? (Number(w?.flying_sword?.speed_bonus || 0) + eqAtkSpeed));
    return {
      atk: Math.max(ab.dcMax, Number(ps.atk ?? ab.dcMax)),
      maxHp: Math.max(ab.maxHp, Number(ps.max_hp ?? ab.maxHp)),
      critRate: Number.isFinite(critRate) ? critRate : 5,
      critDmg: Number.isFinite(critDmg) ? critDmg : 150,
      atkSpeed: Number.isFinite(atkSpeed) ? atkSpeed : 0,
    };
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
    { key: '武器', label: '武器', aliases: ['武器', '飞剑'] },
    { key: '道袍', label: '道袍', aliases: ['道袍', '衣服'] },
    { key: '剑冠', label: '剑冠', aliases: ['剑冠', '头盔'] },
    { key: '项链', label: '项链', aliases: ['项链', '玉佩'] },
    { key: '护腕', label: '护腕', aliases: ['护腕', '手镯'] },
    { key: '玉戒', label: '玉戒', aliases: ['玉戒', '戒指'] },
    { key: '腰带', label: '腰带', aliases: ['腰带', '剑带'] },
    { key: '剑履', label: '剑履', aliases: ['剑履', '靴子'] },
  ];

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

  /* ==========================================================================
     2. 剑灵五阶进化体系 + 伴身语录 + 剑形五色
     ========================================================================== */
  const SPIRIT_STAGES = [
    { tier: 1, sigil: '胚', name: '蒙尘剑胚', desc: '古剑初醒，灵识尚在沉眠，待主人以斩妖剑气唤醒。', quotes: ['剑胚初鸣，请主人挥剑蕴灵！', '每一剑都在积蓄剑意，切莫停歇。', '以凡铁养灵识，终有一日剑气纵横。'] },
    { tier: 2, sigil: '莲', name: '青莲剑灵', desc: '竹青灵韵凝聚成形，化作青莲微光伴随主人吐纳斩妖。', quotes: ['主人这一剑，已有几分青莲意境！', '前方妖气微动，待我助主人一剑斩之。', '废旧法宝可化为剑灵养分，莫要浪费。'] },
    { tier: 3, sigil: '霄', name: '赤霄剑魂', desc: '朱砂剑火贯通剑脊，剑魂通灵，挥剑自带焚妖破甲之势。', quotes: ['剑意沸腾！区区山林妖邪安敢挡道！', '剑意将满，随时可唤出「万剑归宗」！', '主人修为精进，我的剑锋也愈发凌厉了。'] },
    { tier: 4, sigil: '虚', name: '太虚剑仙', desc: '灵智大开，一念化万剑，可随主人心意御剑千里之外。', quotes: ['一念起，万剑鸣，苍穹皆在剑下。', '此间灵脉清澈，正是破境好时机。', '与主人心意相通，天下何处不可去？'] },
    { tier: 5, sigil: '祖', name: '鸿蒙剑祖', desc: '水墨大道凝于一锋，剑即是道，道即是剑。', quotes: ['一剑开天门，万古独尊。', '山河为纸，剑气为墨，共书大道！', '凡尘妖孽，一剑足矣。'] },
  ];

  const SWORD_INTENTS = [
    { id: 'slay', name: '斩妖剑意', desc: '强化暴击与破甲' },
    { id: 'guard', name: '护主剑意', desc: '强化气血与回灵' },
    { id: 'fortune', name: '寻宝剑意', desc: '提升极品法宝掉率' },
    { id: 'dao', name: '悟道剑意', desc: '加速修为与破境' },
  ];

  const MORPH_PALETTES = {
    qing:  { name: '青霜', blade: '#dce8e4', edge: '#2b6b5c', guard: '#9b6a1e', vfx: '#2b6b5c', vfx2: '#63b59d' },
    flame: { name: '赤霄', blade: '#f5ded8', edge: '#a93629', guard: '#b36b1e', vfx: '#a93629', vfx2: '#e27d42' },
    frost: { name: '玄冰', blade: '#dceaf5', edge: '#2f5b82', guard: '#5a7f9c', vfx: '#2f5b82', vfx2: '#6faad8' },
    gold:  { name: '流金', blade: '#f6ecd4', edge: '#9b6a1e', guard: '#7c4f10', vfx: '#a8741e', vfx2: '#e2b552' },
    void:  { name: '太虚', blade: '#e7dff2', edge: '#6b3b94', guard: '#492569', vfx: '#6b3b94', vfx2: '#a472d4' },
  };

  /* sw50 · 炼气择派 · 剑道六流与凡胎默认流派表 */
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
        basic: { name: '淬锋剑斩', tag: '稳健挥斩', effect: 'steady', mult: 1.0, desc: '凝练古剑锋芒，稳健劈斩近前妖物' },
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
    const starterRing1Biome = (rawBiome === 'brook' || rawBiome === 'grove' || rawBiome === 'foothill');
    let cat = (rawSet && GEAR_ERA_BY_SET[rawSet])
      || (rawBiome && GEAR_ERA_BY_SET[rawBiome])
      || (starterRing1Biome ? GEAR_ERA_CATALOG[1] : null)
      || (rawTier >= 1 && rawTier <= 7 ? GEAR_ERA_CATALOG[rawTier] : null);
    if (!cat) {
      const hay = `${areaObj?.map || ''} ${areaObj?.name || ''} ${areaObj?.id || ''}`;
      if (/青莲|秘境/.test(hay)) cat = GEAR_ERA_CATALOG[7];
      else if (/玄霜|雪峰|冰/.test(hay)) cat = GEAR_ERA_CATALOG[6];
      else if (/落霞|赤谷|赤霄|熔/.test(hay)) cat = GEAR_ERA_CATALOG[5];
      else if (/太虚|石阵/.test(hay)) cat = GEAR_ERA_CATALOG[4];
      else if (/剑冢|古冢|荒冢/.test(hay)) cat = GEAR_ERA_CATALOG[3];
      else if (/寒潭|墨溪|碧水|毒/.test(hay)) cat = GEAR_ERA_CATALOG[2];
      else if (/竹|山径|青竹|稻草|蛤蟆|碧溪|浅滩|百草|灵坡|青石|古道/.test(hay)) cat = GEAR_ERA_CATALOG[1];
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

  /* 战法牧六大转职专属飞剑 SVG 造型（不同转职彻底改变飞剑外形轮廓） */
  function buildSwordSvgInner(shape, pal) {
    const p = pal || MORPH_PALETTES.qing;
    if (shape === 'heavy') {
      // 剑战·破军重剑：巨阙重锋（宽厚玄铁巨剑 + 双血槽 + 重齿剑格）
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
      // 剑战·玄盾镇岳：镇岳盾剑（双翼玄铁护盾剑格 + 镇岳金盾徽）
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
      // 剑法·天雷御剑：紫霄灵剑（双开锋雷纹法剑 + 悬浮电弧光环）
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
      // 剑法·太虚阵剑：八卦星剑（镂空星纹古剑 + 太极八卦剑格星轮）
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
      // 剑牧·诛邪符剑：朱砂道符剑（桃木玉脊古剑 + 飘荡朱砂镇魔符箓）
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
      // 剑牧·青莲济世：青莲玉剑（白玉长刃 + 绽放三瓣青莲玉护手 + 灵丝）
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
    // 默认引仙剑
    return `
      <polygon id="svg-blade-fill" points="80,10 91,34 88,112 72,112 69,34" fill="${p.blade}"/>
      <polygon id="svg-blade-edge" points="80,10 91,34 88,112 72,112 69,34" fill="none" stroke="${p.edge}" stroke-width="2.2" stroke-linejoin="round"/>
      <line x1="80" y1="16" x2="80" y2="110" stroke="#201c17" stroke-width="1.4" opacity="0.45"/>
      <path id="svg-guard-fill" d="M 54 111 Q 80 103 106 111 L 100 120 Q 80 115 60 120 Z" fill="${p.guard}" stroke="#201c17" stroke-width="1.5"/>
      <rect x="75.5" y="118" width="9" height="24" rx="2" fill="#3a3026"/>
      <circle cx="80" cy="145" r="5" fill="#a93629" stroke="#201c17" stroke-width="1.3"/>
      <path d="M 80 150 Q 86 156 82 159" fill="none" stroke="#a93629" stroke-width="2" stroke-linecap="round"/>
    `;
  }

  /* ==========================================================================
     3. 60fps 水墨妖潮割草与特效引擎（优先启用 WebGL 三渲二引擎，自动降级国风水墨 2D Canvas）
     ========================================================================== */
  const InkVfx2D = (() => {
    let canvas = null, ctx = null, w = 360, h = 280, dpr = 1;
    const motes = [];
    const slashes = [];
    const streaks = [];
    const drops = [];
    const rings = [];
    const rainSwords = [];
    const assistSwords = [];
    const horde = [];
    const orbs = [];
    const petals = [];
    const skyCleaves = [];
    const allyStrikes = [];

    let cfgSpriteUrl = './assets/pixel-atlas/mobs/scarecrow.png';
    let cfgEliteWave = false;
    let cfgBossMode = false;
    let cfgTrialMode = false;
    let cfgBaseHp = 40;
    let cfgArcUnlocked = false;
    let cfgWheelEnabled = false;
    let cfgBladeColor = '#2b6b5c';
    let cfgPartyAllies = [];
    let cfgIsIncarnate = false;
    let cfgSwordShape = 'classic';
    let cfgRealmStage = 0;
    let cfgSwordStage = 0;
    let hasExplicitSwordStage = false;
    let cfgPalette = { ...MORPH_PALETTES.qing };
    let cfgOnSpecialSpawn = null;

    let partyFreezeFrames = 0;
    let mobSlowFrames = 0;
    let stageFlash = { alpha: 0, c: '#f0d084' };
    let wheelAngle = 0;
    let clockTime = 0;
    let lastFrameMs = 0;
    let dangerLerp = 0;
    let arrayPulse = 0;
    let slashSwing = 0;
    let slashTargetAngle = -0.35;
    let comboForm = 0;
    let castTimer = 0;
    let castMaxTime = 0.92;
    let castColor = '#2b6b5c';
    let shakeAmt = 0;
    let embryoStrikeT = 0;
    let embryoTx = 0;
    let embryoTy = 0;
    let rafId = 0;
    let spawnCooldown = 0;
    let nextMobUid = 1;
    let lockedMobId = null;
    let cfgAreaName = '';
    let lastSpecialAt = 0;
    const EL_2D_COLORS = {
      metal: '#d8a938',
      wood:  '#3aa868',
      water: '#3685c7',
      fire:  '#e04c2c',
      earth: '#b58746',
    };

    // 2D 色彩插值工具（用于宣纸晴空 <-> 妖劫朱砂天幕平滑过渡）
    function lerpRgb(a, b, t) {
      const k = Math.max(0, Math.min(1, t));
      const r = Math.round(a[0] + (b[0] - a[0]) * k);
      const g = Math.round(a[1] + (b[1] - a[1]) * k);
      const bl = Math.round(a[2] + (b[2] - a[2]) * k);
      return `rgb(${r},${g},${bl})`;
    }
    function lerpRgba(a, b, t, alpha) {
      const k = Math.max(0, Math.min(1, t));
      const r = Math.round(a[0] + (b[0] - a[0]) * k);
      const g = Math.round(a[1] + (b[1] - a[1]) * k);
      const bl = Math.round(a[2] + (b[2] - a[2]) * k);
      return `rgba(${r},${g},${bl},${alpha})`;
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

    const swordArts = root.InkSwordArts?.create(null);
    function canvasArt(id,mob,opts={}) {
      const hc=heroCenter(),u=Math.max(15,Math.min(w,h)/17);
      swordArts?.emit(id,{x:0,y:0,z:0},
        {x:((mob?.x ?? hc.x)-hc.x)/u,y:0,z:((mob?.y ?? hc.y)-hc.y)/u},
        {school:opts?.vfxStyle,combo:comboForm,crit:opts?.crit,reaction:opts?.reaction});
    }
    function heroCenter() {
      return { x: w * 0.5, y: h * 0.57 };
    }

    function spawnHordeMob(initial = false, forcedSpecial = null, forcedPos = null) {
      const hc = heroCenter();
      let x, y;
      if (forcedPos) {
        x = forcedPos.x;
        y = forcedPos.y;
      } else {
        const side = Math.floor(Math.random() * 3);
        if (initial) {
          const ang = (Math.random() * Math.PI * 1.25) - Math.PI * 1.12;
          const dist = 76 + Math.random() * Math.min(w * 0.34, 126);
          x = Math.max(26, Math.min(w - 26, hc.x + Math.cos(ang) * dist));
          y = Math.max(h * 0.28, Math.min(h * 0.70, hc.y + Math.sin(ang) * dist * 0.68));
        } else if (side === 0) {
          x = -16;
          y = h * (0.30 + Math.random() * 0.38);
        } else if (side === 1) {
          x = w + 16;
          y = h * (0.30 + Math.random() * 0.38);
        } else {
          x = w * (0.16 + Math.random() * 0.68);
          y = h * 0.24;
        }
      }

      let special = forcedSpecial || null;
      const now = Date.now();
      if (!initial && !special && !cfgBossMode && now - lastSpecialAt > 11000) {
        const roll = Math.random();
        const hasTreasure = horde.some((m) => m.special === 'treasure');
        const hasShield = horde.some((m) => m.special === 'shield');
        const hasSplit = horde.some((m) => m.special === 'split');
        if (roll < 0.045 && !hasTreasure) {
          special = 'treasure';
          lastSpecialAt = now;
          if (cfgOnSpecialSpawn) cfgOnSpecialSpawn('treasure', '聚宝灵蟾');
        } else if (roll < 0.085 && !hasShield) {
          special = 'shield';
          lastSpecialAt = now;
          if (cfgOnSpecialSpawn) cfgOnSpecialSpawn('shield', '玄甲魔将');
        } else if (roll < 0.12 && !hasSplit) {
          special = 'split';
          lastSpecialAt = now;
          if (cfgOnSpecialSpawn) cfgOnSpecialSpawn('split', '裂魂墨影');
        }
      }

      const isMini = special === 'mini';
      const isElite = !cfgBossMode && !isMini && (special === 'shield' || (cfgEliteWave ? Math.random() < 0.26 : Math.random() < 0.10));
      const hpMult = special === 'treasure' ? 1.15 : special === 'shield' ? 1.65 : special === 'split' ? 1.1 : isMini ? 0.45 : (isElite ? 1.8 : 0.65 + Math.random() * 0.38);
      const maxHp = Math.max(10, Math.round(cfgBaseHp * hpMult));
      const uid = nextMobUid++;
      horde.push({
        uid,
        id: 'mob_' + uid,
        name: special === 'treasure' ? '聚宝灵蟾' : special === 'shield' ? '玄甲魔将' : special === 'split' ? '裂魂墨影' : (cfgAreaName || '妖兽'),
        x, y,
        hp: maxHp,
        maxHp,
        elite: isElite,
        special: special || 'normal',
        shieldHp: special === 'shield' ? 2 : 0,
        shieldFlash: 0,
        size: isMini ? 18 : special === 'shield' ? 35 : isElite ? 33 : 25 + Math.round(Math.random() * 4),
        speed: special === 'treasure' ? 0.92 : isMini ? 0.72 : (isElite ? 0.36 : 0.48 + Math.random() * 0.26),
        scurryDir: Math.random() < 0.5 ? 1 : -1,
        bob: Math.random() * Math.PI * 2,
        hitFlash: 0,
        knockVx: 0,
        knockVy: 0,
      });
    }

    function isHeroYujian() {
      if (cfgIsIncarnate) return true;
      if (hasExplicitSwordStage) return cfgSwordStage >= 2;
      return cfgRealmStage >= 3;
    }

    function syncHeroVisual(opts = {}) {
      if (opts.isIncarnate !== undefined) cfgIsIncarnate = Boolean(opts.isIncarnate);
      if (opts.swordShape) cfgSwordShape = String(opts.swordShape);
      if (opts.realmStage !== undefined) cfgRealmStage = Math.max(0, Math.min(6, Number(opts.realmStage) || 0));
      if (opts.swordStage !== undefined || opts.sword_stage !== undefined) {
        cfgSwordStage = Math.max(0, Number(opts.swordStage ?? opts.sword_stage) || 0);
        hasExplicitSwordStage = true;
      }
      if (opts.palette) cfgPalette = { ...cfgPalette, ...opts.palette };
    }

    function syncHordeConfig(opts = {}) {
      const {
        spriteUrl, areaName, eliteWave, bossMode, bossRealmStage, bossRealmName, trialMode, baseHp,
        arcUnlocked, wheelEnabled, bladeColor, partyAllies,
        isIncarnate, swordShape, realmStage, swordStage, sword_stage,
        palette, onSpecialSpawn,
      } = opts || {};
      if (spriteUrl) cfgSpriteUrl = spriteUrl;
      if (areaName !== undefined) cfgAreaName = String(areaName || '');
      if (eliteWave !== undefined) cfgEliteWave = !!eliteWave;
      if (bossMode !== undefined) cfgBossMode = !!bossMode;
      void bossRealmStage;
      void bossRealmName;
      if (trialMode !== undefined) cfgTrialMode = !!trialMode && !cfgBossMode;
      if (baseHp) cfgBaseHp = Math.max(20, Number(baseHp || 40));
      if (arcUnlocked !== undefined) cfgArcUnlocked = !!arcUnlocked;
      if (wheelEnabled !== undefined) cfgWheelEnabled = !!wheelEnabled;
      if (bladeColor) cfgBladeColor = bladeColor;
      if (Array.isArray(partyAllies)) cfgPartyAllies = partyAllies.slice(0, 4);
      if (isIncarnate !== undefined) cfgIsIncarnate = Boolean(isIncarnate);
      if (swordShape) cfgSwordShape = String(swordShape);
      if (realmStage !== undefined) cfgRealmStage = Math.max(0, Math.min(6, Number(realmStage) || 0));
      if (swordStage !== undefined || sword_stage !== undefined) {
        cfgSwordStage = Math.max(0, Number(swordStage ?? sword_stage) || 0);
        hasExplicitSwordStage = true;
      }
      if (palette) cfgPalette = { ...cfgPalette, ...palette };
      if (onSpecialSpawn !== undefined) {
        cfgOnSpecialSpawn = typeof onSpecialSpawn === 'function' ? onSpecialSpawn : null;
      }
      const targetCnt = cfgBossMode ? 4 : cfgTrialMode ? 14 : 9;
      while (horde.length < targetCnt) spawnHordeMob(true);
    }

    // 道友助战瞬影：触发时掠过妖物的书法墨剑流光（取代常驻左右悬浮剑阵）
    function spawnAllyStrike(targetX, targetY, color, specId = 'dps') {
      const hc = heroCenter();
      const tx = typeof targetX === 'number' ? targetX : hc.x + (Math.random() - 0.5) * 90;
      const ty = typeof targetY === 'number' ? targetY : hc.y - 24;
      const side = tx >= hc.x ? 1 : -1;
      const sx = tx - side * (62 + Math.random() * 34);
      const sy = ty - (46 + Math.random() * 32);
      const ex = tx + side * (56 + Math.random() * 28);
      const ey = ty + (24 + Math.random() * 22);
      const cx = tx + side * 8;
      const cy = ty - 28 - Math.random() * 14;
      allyStrikes.push({
        sx, sy, cx, cy, ex, ey,
        tx, ty,
        progress: 0,
        life: 1.0,
        c: color || '#2b6b5c',
        specId: specId || 'dps',
        width: specId === 'war_tank' ? 6.2 : specId === 'mage_ctrl' ? 5.2 : 4.6,
      });
    }

    // 五人剑阵小队协同出招（战坦护盾 / 法控定身 / 牧师灵泉 / 输出瞬影剑光）
    function triggerPartyCoop(dmgBase) {
      if (!cfgPartyAllies.length) return { slain: 0, label: '' };
      const hc = heroCenter();
      const idx = Math.floor(Math.random() * cfgPartyAllies.length);
      const ally = cfgPartyAllies[idx];
      let slain = 0;
      const col = ally.color || '#2b6b5c';

      if (ally.spec_id === 'war_tank') {
        rings.push({ x: hc.x, y: hc.y - 4, r: 22, maxR: 112, life: 1.1, c: '#c99535' });
        spawnAllyStrike(hc.x - 42, hc.y - 8, '#c99535', 'war_tank');
        spawnAllyStrike(hc.x + 42, hc.y - 8, '#c99535', 'war_tank');
        for (const m of horde) {
          const ang = Math.atan2(m.y - hc.y, m.x - hc.x);
          m.knockVx += Math.cos(ang) * 5;
          m.knockVy += Math.sin(ang) * 5;
        }
        return { slain: 0, label: `${ally.name} · 玄盾嘲讽!` };
      }
      if (ally.spec_id === 'mage_ctrl') {
        partyFreezeFrames = 95;
        rings.push({ x: hc.x, y: hc.y - 6, r: 16, maxR: 138, life: 1.2, c: '#2f5b82' });
        for (let k = 0; k < Math.min(2, horde.length); k++) {
          spawnAllyStrike(horde[k].x, horde[k].y, '#2f5b82', 'mage_ctrl');
        }
        for (const m of horde) {
          m.hp -= dmgBase * 0.45;
          m.hitFlash = 0.9;
        }
        return { slain: 0, label: `${ally.name} · 太虚定身阵!` };
      }
      if (ally.spec_id === 'priest_heal') {
        rings.push({ x: hc.x, y: hc.y - 4, r: 14, maxR: 98, life: 1.15, c: '#2b6b5c' });
        spawnAllyStrike(hc.x, hc.y - 26, '#49a087', 'priest_heal');
        for (let k = 0; k < 10; k++) {
          const a = (Math.PI * 2 * k) / 10;
          drops.push({ x: hc.x + Math.cos(a) * 32, y: hc.y + Math.sin(a) * 24, vx: 0, vy: -1.6, r: 2.6, life: 1, c: '#49a087' });
        }
        return { slain: 0, label: `${ally.name} · 青莲灵泉护盾!` };
      }
      const victims = horde
        .map((m) => ({ m, d: Math.hypot(m.x - hc.x, m.y - hc.y) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, ally.spec_id === 'mage_dps' ? 3 : 2)
        .map((x) => x.m);
      for (const m of victims) {
        spawnAllyStrike(m.x, m.y, col, ally.spec_id || 'dps');
        rings.push({ x: m.x, y: m.y, r: 5, maxR: 34, life: 1, c: col });
        m.hp -= dmgBase * 1.15;
        m.hitFlash = 1;
        if (m.hp <= 0) {
          slain += 1;
          spawnDeathBurst(m, col);
          const mi = horde.indexOf(m);
          if (mi >= 0) horde.splice(mi, 1);
        }
      }
      return { slain, label: `${ally.name} · ${ally.skill_name}!` };
    }

    // 凡胎境核心：剑胚自动离身飞出穿刺助战
    function triggerEmbryoAssist(dmg, color1) {
      if (!horde.length) return { slain: 0, hit: false };
      const hc = heroCenter();
      const sorted = horde
        .map((m) => ({ m, d: Math.hypot(m.x - hc.x, m.y - hc.y) }))
        .sort((a, b) => a.d - b.d);
      const tgt = sorted[0]?.m;
      if (!tgt) return { slain: 0, hit: false };
      embryoStrikeT = 1.0;
      embryoTx = tgt.x;
      embryoTy = tgt.y;
      assistSwords.push({
        sx: hc.x - 28, sy: hc.y - 22,
        tx: tgt.x, ty: tgt.y,
        progress: 0,
        c: color1 || '#7b684b',
      });
      tgt.hp -= dmg;
      tgt.hitFlash = 1;
      const ang = Math.atan2(tgt.y - hc.y, tgt.x - hc.x);
      tgt.knockVx = Math.cos(ang) * 4.5;
      tgt.knockVy = Math.sin(ang) * 4.5;
      rings.push({ x: tgt.x, y: tgt.y, r: 4, maxR: 28, life: 1, c: color1 || '#9b6a1e' });
      let slain = 0;
      if (tgt.hp <= 0) {
        slain = 1;
        spawnDeathBurst(tgt, color1 || '#9b6a1e');
        const idx = horde.indexOf(tgt);
        if (idx >= 0) horde.splice(idx, 1);
      }
      return { slain, hit: true };
    }

    // 炼体境剑技二：游龙穿刺（灵剑化作青龙剑影连刺 3 只妖物）
    function triggerDragonPierce(dmg, color1) {
      if (!horde.length) {
        return { slain: 0, hitCount: 0, specialSlain: { treasure: 0, shield: 0, split: 0 }, shieldBroken: false };
      }
      const hc = heroCenter();
      const victims = horde
        .map((m) => ({ m, d: Math.hypot(m.x - hc.x, m.y - hc.y) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, 3)
        .map((x) => x.m);
      let prevX = hc.x, prevY = hc.y - 10;
      let slain = 0;
      const specialSlain = { treasure: 0, shield: 0, split: 0 };
      let shieldBroken = false;
      for (const m of victims) {
        streaks.push({ x1: prevX, y1: prevY, x2: m.x, y2: m.y, life: 1.15, c: color1 || '#2b6b5c' });
        rings.push({ x: m.x, y: m.y, r: 5, maxR: 34, life: 1, c: color1 || '#2b6b5c' });
        if (m.shieldHp > 0) {
          m.shieldHp -= 1;
          m.shieldFlash = 1;
          if (m.shieldHp <= 0) shieldBroken = true;
        } else {
          m.hp -= dmg;
        }
        m.hitFlash = 1;
        prevX = m.x;
        prevY = m.y;
        if (m.hp <= 0) {
          slain += 1;
          if (m.special === 'treasure') specialSlain.treasure += 1;
          else if (m.special === 'shield') specialSlain.shield += 1;
          else if (m.special === 'split') specialSlain.split += 1;
          spawnDeathBurst(m, color1 || '#2b6b5c');
          const idx = horde.indexOf(m);
          if (idx >= 0) horde.splice(idx, 1);
        }
      }
      return { slain, hitCount: victims.length, specialSlain, shieldBroken };
    }

    // 炼体境剑技三：回旋剑轮（环绕旋转绞杀近身妖潮）
    function tickSwordWheel(dmg, color1) {
      if (!cfgWheelEnabled || !horde.length) return { slain: 0 };
      const hc = heroCenter();
      let slain = 0;
      for (let i = horde.length - 1; i >= 0; i--) {
        const m = horde[i];
        const dist = Math.hypot(m.x - hc.x, m.y - hc.y);
        if (dist <= 96) {
          m.hp -= dmg;
          m.hitFlash = 0.8;
          drops.push({ x: m.x, y: m.y, vx: (Math.random() - 0.5) * 3, vy: -1.4, r: 1.8, life: 0.8, c: color1 || '#2b6b5c' });
          if (m.hp <= 0) {
            slain += 1;
            spawnDeathBurst(m, color1 || '#2b6b5c');
            horde.splice(i, 1);
          }
        }
      }
      return { slain };
    }

    function spawnDeathBurst(mob, color1) {
      const burstCol = mob.special === 'treasure'
        ? '#e2b552'
        : mob.special === 'split'
          ? '#8b52c8'
          : (mob.elite ? '#a93629' : (color1 || '#2b6b5c'));
      rings.push({ x: mob.x, y: mob.y, r: 5, maxR: mob.elite ? 48 : 32, life: 1, c: burstCol });
      const dCnt = mob.elite || mob.special === 'treasure' ? 12 : 7;
      for (let i = 0; i < dCnt; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 1.6 + Math.random() * 2.8;
        drops.push({
          x: mob.x, y: mob.y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 0.6,
          r: 1.6 + Math.random() * 2.3,
          life: 1,
          c: i % 3 === 0 ? '#1b1814' : burstCol,
        });
      }
      const orbCnt = mob.special === 'treasure' ? 6 : mob.elite ? 4 : 2;
      for (let k = 0; k < orbCnt; k++) {
        const a = Math.random() * Math.PI * 2;
        orbs.push({
          x: mob.x, y: mob.y,
          vx: Math.cos(a) * (1.8 + Math.random() * 1.8),
          vy: Math.sin(a) * (1.8 + Math.random() * 1.8) - 1.2,
          delay: 10 + Math.floor(Math.random() * 8),
          c: mob.special === 'treasure' || k === 0 ? '#e0ab3c' : '#2b6b5c',
          r: mob.elite || mob.special === 'treasure' ? 3.8 : 3.0,
        });
      }
    }

    function cleaveHorde(dmg, crit, isIncarnate, color1, color2, swipeAngle, opts) {
      const specialSlain = { treasure: 0, shield: 0, split: 0 };
      let shieldBroken = false;
      const hc = heroCenter();
      const targetCnt = cfgBossMode ? 4 : cfgTrialMode ? 14 : 9;
      while (horde.length < Math.min(cfgTrialMode ? 8 : 5, targetCnt)) spawnHordeMob(true);

      // 触发三段武侠连招与八卦剑阵脉动
      comboForm = (comboForm + 1) % 3;
      slashSwing = 1.0;
      arrayPulse = Math.max(arrayPulse, crit ? 1.0 : 0.62);
      shakeAmt = Math.max(shakeAmt, crit ? 4.2 : 1.5);

      const sorted = horde
        .map((m) => ({ m, d: Math.hypot(m.x - hc.x, m.y - hc.y) }))
        .sort((a, b) => a.d - b.d);
      canvasArt('attack',sorted[0]?.m,{...opts,crit});
      const arcBonus = cfgArcUnlocked ? 2 : 0;
      const maxTargets = isIncarnate ? (crit ? 8 : 6) : (crit ? 4 + arcBonus : 3 + arcBonus);
      const victims = sorted.slice(0, maxTargets).map((x) => x.m);

      const sweepAngle = (typeof swipeAngle === 'number' && Number.isFinite(swipeAngle))
        ? swipeAngle
        : (victims.length ? Math.atan2(victims[0].y - hc.y, victims[0].x - hc.x) : -0.7);
      slashTargetAngle = sweepAngle;
      slashes.push({
        cx: hc.x, cy: hc.y - 10,
        angle: sweepAngle,
        r: isIncarnate ? (crit ? 120 : 98) : (cfgArcUnlocked ? (crit ? 106 : 90) : (crit ? 86 : 68)),
        life: 1,
        decay: crit ? 0.048 : 0.062,
        c1: crit ? '#b83628' : (color1 || cfgPalette.vfx || '#2b6b5c'),
        c2: crit ? '#f0c05a' : (color2 || '#1b1814'),
        width: crit ? 9.2 : (cfgArcUnlocked ? 6.8 : 5.2),
      });

      let slain = 0;
      for (const m of victims) {
        const ang = Math.atan2(m.y - hc.y, m.x - hc.x);
        const kb = crit ? 6.4 : 4.2;
        m.knockVx = Math.cos(ang) * kb;
        m.knockVy = Math.sin(ang) * kb;
        m.hitFlash = 1;

        if (m.shieldHp > 0) {
          m.shieldHp -= crit ? 2 : 1;
          m.shieldFlash = 1;
          rings.push({ x: m.x, y: m.y, r: 8, maxR: 42, life: 1, c: '#d84534' });
          if (m.shieldHp <= 0) {
            shieldBroken = true;
            m.hp -= dmg * 0.65;
          }
        } else {
          m.hp -= dmg * (isIncarnate ? 1.25 : 1.0);
        }

        if (isIncarnate) {
          streaks.push({
            x1: hc.x, y1: hc.y - 10,
            x2: m.x + Math.cos(ang) * 26, y2: m.y + Math.sin(ang) * 26,
            life: 1,
            c: crit ? '#b83628' : (color1 || cfgPalette.vfx || '#2b6b5c'),
          });
        }

        if (m.hp <= 0) {
          slain += 1;
          if (m.special === 'treasure') specialSlain.treasure += 1;
          else if (m.special === 'shield') specialSlain.shield += 1;
          else if (m.special === 'split') {
            specialSlain.split += 1;
            // 裂魂墨影一分为二，化作两道迷你墨影继续割草收割
            spawnHordeMob(false, 'mini', { x: m.x - 16, y: m.y - 8 });
            spawnHordeMob(false, 'mini', { x: m.x + 16, y: m.y + 8 });
          }
          spawnDeathBurst(m, color1);
          const idx = horde.indexOf(m);
          if (idx >= 0) horde.splice(idx, 1);
        } else {
          for (let i = 0; i < 4; i++) {
            const a = Math.random() * Math.PI * 2;
            drops.push({ x: m.x, y: m.y, vx: Math.cos(a) * 2, vy: Math.sin(a) * 2, r: 1.8, life: 0.9, c: '#1b1814' });
          }
        }
      }
      return {
        slain,
        hitCount: victims.length,
        specialSlain,
        shieldBroken,
      };
    }

    function clearHordeWithWanJian(color1, opts) {
      canvasArt('ultimate',horde[0],opts);
      const victims = horde.slice();
      const total = Math.max(10, victims.length);
      stageFlash = { alpha: 0.28, c: '#f2cf72' };
      arrayPulse = 1.0;
      castMaxTime = 1.08;
      castTimer = Math.max(castTimer, castMaxTime);
      castColor = color1 || '#b83628';
      shakeAmt = Math.max(shakeAmt, 5.0);
      for (let i = 0; i < total; i++) {
        const mob = victims[i % Math.max(1, victims.length)];
        const startX = w * (0.12 + Math.random() * 0.76);
        const targetX = mob ? mob.x : w * 0.5 + (Math.random() - 0.5) * 110;
        const targetY = mob ? mob.y : h * 0.36 + (Math.random() - 0.5) * 60;
        rainSwords.push({
          x: startX, y: -30 - i * 14,
          tx: targetX, ty: targetY,
          progress: -i * 0.06,
          c: i % 2 === 0 ? '#a93629' : (color1 || '#2b6b5c'),
          hit: false,
        });
      }
      const slain = victims.length;
      victims.forEach((m) => spawnDeathBurst(m, color1));
      horde.length = 0;
      return slain;
    }

    function init() {
      canvas = $('#ink-vfx-canvas');
      if (!canvas) return false;
      ctx = canvas.getContext('2d');
      // 若先前异常 WebGL 初始化锁定了旧 canvas，自动替换为全新同位 canvas 保证 2D 画卷必然成功
      if (!ctx && canvas.parentNode) {
        const fresh = document.createElement('canvas');
        fresh.id = 'ink-vfx-canvas';
        fresh.setAttribute('aria-hidden', 'true');
        canvas.parentNode.replaceChild(fresh, canvas);
        canvas = fresh;
        ctx = canvas.getContext('2d');
      }
      if (!ctx) return false;
      resize();
      root.addEventListener('resize', resize);
      motes.length = 0;
      for (let i = 0; i < 20; i++) {
        motes.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 1.2 + Math.random() * 2.2,
          vy: -(0.16 + Math.random() * 0.34),
          vx: (Math.random() - 0.5) * 0.28,
          a: 0.20 + Math.random() * 0.28,
          gold: Math.random() < 0.42,
        });
      }
      horde.length = 0;
      for (let i = 0; i < 8; i++) spawnHordeMob(true);
      lastFrameMs = performance.now();
      loop(lastFrameMs);
      return true;
    }

    function spawnSlash(crit, color1, color2) {
      const hc = heroCenter();
      comboForm = (comboForm + 1) % 3;
      slashSwing = 1.0;
      slashTargetAngle = -0.7 + (Math.random() - 0.5) * 0.9;
      arrayPulse = Math.max(arrayPulse, crit ? 0.9 : 0.5);
      slashes.push({
        cx: hc.x, cy: hc.y - 12,
        angle: slashTargetAngle,
        r: crit ? 88 : 68,
        life: 1,
        decay: crit ? 0.048 : 0.062,
        c1: crit ? '#a93629' : (color1 || '#2b6b5c'),
        c2: crit ? '#e29e42' : (color2 || '#201c17'),
        width: crit ? 7.5 : 4.8,
      });
    }

    function spawnWanJian(color1) {
      return clearHordeWithWanJian(color1);
    }

    function spawnSpiritBurst() {
      const hc = heroCenter();
      arrayPulse = 1.0;
      castMaxTime = 0.88;
      castTimer = Math.max(castTimer, castMaxTime);
      castColor = cfgPalette.vfx || '#2b6b5c';
      rings.push({ x: hc.x, y: hc.y, r: 16, maxR: 96, life: 1, c: '#2b6b5c' });
      for (let i = 0; i < 16; i++) {
        const a = (Math.PI * 2 * i) / 16;
        drops.push({
          x: hc.x, y: hc.y,
          vx: Math.cos(a) * (1.8 + Math.random() * 2),
          vy: Math.sin(a) * (1.8 + Math.random() * 2),
          r: 2.2 + Math.random() * 1.8,
          life: 1,
          c: i % 2 === 0 ? '#2b6b5c' : '#c89b3c',
        });
      }
    }

    // 五阶剑灵主动助战绝技专属水墨 Canvas 特效
    function triggerSpiritUltimate(form, color1, freezeSec = 0, opts) {
      canvasArt('skill',horde[0],opts);
      const hc = heroCenter();
      let slain = 0;
      const f = String(form || 'embryo');
      arrayPulse = 1.0;
      castMaxTime = 1.02;
      castTimer = Math.max(castTimer, castMaxTime);
      castColor = color1 || cfgPalette.vfx || '#2b6b5c';
      shakeAmt = Math.max(shakeAmt, 4.5);

      if (f === 'lotus') {
        mobSlowFrames = Math.max(mobSlowFrames, 120);
        stageFlash = { alpha: 0.24, c: '#63b59d' };
        rings.push({ x: hc.x, y: hc.y - 4, r: 16, maxR: Math.max(w, h) * 0.48, life: 1.25, c: '#2b6b5c' });
        rings.push({ x: hc.x, y: hc.y - 4, r: 8, maxR: Math.max(w, h) * 0.34, life: 1.15, c: '#63b59d' });
        for (let i = 0; i < 28; i++) {
          const a = (Math.PI * 2 * i) / 28 + (Math.random() - 0.5) * 0.16;
          const sp = 1.6 + Math.random() * 3.2;
          petals.push({
            x: hc.x + Math.cos(a) * 14,
            y: hc.y - 4 + Math.sin(a) * 14,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 0.25,
            rot: a,
            vrot: (Math.random() - 0.5) * 0.14,
            rx: 9 + Math.random() * 6,
            ry: 4.5 + Math.random() * 2.5,
            life: 1.15,
            c: i % 3 === 0 ? '#e3f4ec' : i % 2 === 0 ? '#4da189' : '#2b6b5c',
          });
        }
        for (let i = horde.length - 1; i >= 0; i--) {
          const m = horde[i];
          m.hp -= m.maxHp * 0.72;
          m.hitFlash = 1;
          const ang = Math.atan2(m.y - hc.y, m.x - hc.x);
          m.knockVx += Math.cos(ang) * 4.5;
          m.knockVy += Math.sin(ang) * 4.5;
          if (m.hp <= 0) {
            slain += 1;
            spawnDeathBurst(m, '#2b6b5c');
            horde.splice(i, 1);
          }
        }
      } else if (f === 'crimson') {
        stageFlash = { alpha: 0.28, c: '#d85a36' };
        rings.push({ x: hc.x, y: hc.y - 6, r: 14, maxR: 132, life: 1.2, c: '#a93629' });
        const targets = horde.slice();
        const total = Math.max(12, targets.length * 2);
        for (let i = 0; i < total; i++) {
          const mob = targets.length ? targets[i % targets.length] : null;
          const tx = mob ? mob.x + (Math.random() - 0.5) * 18 : w * (0.14 + Math.random() * 0.72);
          const ty = mob ? mob.y + (Math.random() - 0.5) * 14 : h * (0.24 + Math.random() * 0.48);
          rainSwords.push({
            x: tx - 46 + (Math.random() - 0.5) * 32,
            y: -28 - i * 11,
            tx,
            ty,
            progress: -i * 0.045,
            c: i % 2 === 0 ? '#c84839' : '#e69838',
            hit: false,
            meteor: true,
          });
        }
        for (let i = 0; i < 24; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 2.0 + Math.random() * 3.8;
          drops.push({
            x: hc.x, y: hc.y - 6,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 1.2,
            r: 2.2 + Math.random() * 2.4,
            life: 1.05,
            c: i % 3 === 0 ? '#f2c15a' : '#c84839',
          });
        }
        for (let i = horde.length - 1; i >= 0; i--) {
          const m = horde[i];
          m.hp -= m.maxHp * 0.92;
          m.hitFlash = 1;
          if (m.hp <= 0) {
            slain += 1;
            spawnDeathBurst(m, '#c84839');
            horde.splice(i, 1);
          }
        }
      } else if (f === 'void') {
        partyFreezeFrames = Math.max(partyFreezeFrames, freezeSec > 0 ? Math.round(freezeSec * 60) : 140);
        stageFlash = { alpha: 0.28, c: '#8c56c8' };
        rings.push({ x: hc.x, y: hc.y - 6, r: 12, maxR: Math.max(w, h) * 0.55, life: 1.3, c: '#6b3b94' });
        rings.push({ x: hc.x, y: hc.y - 6, r: 26, maxR: Math.max(w, h) * 0.40, life: 1.15, c: '#a472d4' });
        skyCleaves.push({ x1: w * 0.08, y1: h * 0.22, x2: w * 0.92, y2: h * 0.72, life: 1.15, c1: '#6b3b94', c2: '#e1c7ff', width: 11 });
        skyCleaves.push({ x1: w * 0.90, y1: h * 0.20, x2: w * 0.10, y2: h * 0.74, life: 1.10, c1: '#8b4ec2', c2: '#f3e7ff', width: 9 });
        for (let i = horde.length - 1; i >= 0; i--) {
          const m = horde[i];
          rings.push({ x: m.x, y: m.y, r: 4, maxR: 34, life: 1.05, c: '#8b4ec2' });
          streaks.push({ x1: hc.x, y1: hc.y - 6, x2: m.x, y2: m.y, life: 1.15, c: '#8b4ec2' });
          m.hp -= m.maxHp * 0.78;
          m.hitFlash = 1;
          if (m.hp <= 0) {
            slain += 1;
            spawnDeathBurst(m, '#6b3b94');
            horde.splice(i, 1);
          }
        }
      } else if (f === 'primordial') {
        stageFlash = { alpha: 0.42, c: '#f2cf72' };
        skyCleaves.push({ x1: -16, y1: h * 0.92, x2: w + 16, y2: h * 0.06, life: 1.35, c1: '#c99535', c2: '#fffdf8', width: 24, inkEdge: true });
        skyCleaves.push({ x1: w * 0.06, y1: h * 0.96, x2: w * 0.96, y2: h * 0.14, life: 1.15, c1: '#201c17', c2: '#f2cf72', width: 9 });
        skyCleaves.push({ x1: -6, y1: h * 0.78, x2: w * 0.88, y2: -6, life: 1.15, c1: '#a93629', c2: '#fff2cc', width: 9 });
        rings.push({ x: hc.x, y: hc.y - 6, r: 18, maxR: Math.max(w, h) * 0.65, life: 1.35, c: '#c99535' });
        rings.push({ x: hc.x, y: hc.y - 6, r: 8, maxR: Math.max(w, h) * 0.46, life: 1.2, c: '#201c17' });
        const victims = horde.slice();
        slain = victims.length;
        victims.forEach((m) => spawnDeathBurst(m, '#c99535'));
        horde.length = 0;
        for (let k = 0; k < 20; k++) {
          orbs.push({
            x: w * (0.10 + Math.random() * 0.80),
            y: h * (0.12 + Math.random() * 0.48),
            vx: (Math.random() - 0.5) * 3.2,
            vy: -1.8 - Math.random() * 2.2,
            delay: 14 + Math.floor(Math.random() * 14),
            c: k % 3 === 0 ? '#2b6b5c' : '#e2b552',
            r: 3.4 + Math.random() * 1.4,
          });
        }
        for (let k = 0; k < 30; k++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 2.4 + Math.random() * 4.6;
          drops.push({
            x: hc.x, y: hc.y - 6,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 0.8,
            r: 2.2 + Math.random() * 2.5,
            life: 1.15,
            c: k % 3 === 0 ? '#201c17' : k % 2 === 0 ? '#e2b552' : '#c99535',
          });
        }
      } else {
        stageFlash = { alpha: 0.24, c: '#e2b552' };
        rings.push({ x: hc.x, y: hc.y - 4, r: 16, maxR: Math.max(w, h) * 0.52, life: 1.25, c: '#c99535' });
        rings.push({ x: hc.x, y: hc.y - 4, r: 10, maxR: Math.max(w, h) * 0.36, life: 1.15, c: color1 || '#8a6f47' });
        for (let i = 0; i < 26; i++) {
          const a = (Math.PI * 2 * i) / 26;
          const sp = 2.6 + Math.random() * 2.8;
          drops.push({
            x: hc.x, y: hc.y - 4,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            r: 2.0 + Math.random() * 2.2,
            life: 1.05,
            c: i % 2 === 0 ? '#c99535' : '#5e4b32',
          });
        }
        for (let i = horde.length - 1; i >= 0; i--) {
          const m = horde[i];
          const ang = Math.atan2(m.y - hc.y, m.x - hc.x);
          m.knockVx += Math.cos(ang) * 11.5;
          m.knockVy += Math.sin(ang) * 11.5;
          m.hp -= m.maxHp * 0.65;
          m.hitFlash = 1;
          if (m.hp <= 0) {
            slain += 1;
            spawnDeathBurst(m, '#c99535');
            horde.splice(i, 1);
          }
        }
      }

      if (freezeSec > 0) {
        partyFreezeFrames = Math.max(partyFreezeFrames, Math.round(freezeSec * 60));
      }
      return { slain };
    }

    /* ------------------------------------------------------------------------
       国风水墨 2D 舞台分层绘制函数（生宣泼墨云岚 / 张大千青绿山水 / 云端泼墨仙崖破墨环 / S弯书法修竹 / 孤鹤掠云）
       ------------------------------------------------------------------------ */
    function drawInkSky(d, t) {
      // 1. 古绢素宣纸本天幕（沉静淡雅暖绢渐变 + 茶渍微晕）
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
      skyGrad.addColorStop(0, lerpRgb([206, 200, 186], [54, 32, 31], d));
      skyGrad.addColorStop(0.48, lerpRgb([218, 212, 198], [90, 48, 40], d));
      skyGrad.addColorStop(1, lerpRgb([204, 198, 184], [134, 90, 74], d));
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // 古绢茶渍斑驳微晕（柔和陈绢肌理）
      ctx.save();
      const teaSpots = [
        { x: w * 0.22, y: h * 0.18, r: w * 0.44, a: 0.14 },
        { x: w * 0.82, y: h * 0.36, r: w * 0.38, a: 0.11 },
        { x: w * 0.48, y: h * 0.72, r: w * 0.50, a: 0.09 },
      ];
      for (let i = 0; i < teaSpots.length; i++) {
        const sp = teaSpots[i];
        const tg = ctx.createRadialGradient(sp.x, sp.y, 4, sp.x, sp.y, sp.r);
        tg.addColorStop(0, lerpRgba([186, 176, 156], [68, 36, 34], d, sp.a));
        tg.addColorStop(1, lerpRgba([186, 176, 156], [68, 36, 34], d, 0));
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 2. 宋画淡墨云岚：轻盈湿墨青灰云气在天际缓慢流淌晕散
      ctx.save();
      const washes = [
        { x: w * 0.24 + Math.sin(t * 0.18) * 20, y: h * 0.16, rx: w * 0.42, ry: h * 0.15, rot: -0.14, rgb: [148, 158, 152], dRgb: [42, 22, 24], a: 0.22 },
        { x: w * 0.14 + Math.cos(t * 0.14) * 16, y: h * 0.26, rx: w * 0.34, ry: h * 0.11, rot: 0.09,  rgb: [108, 124, 118], dRgb: [28, 14, 16], a: 0.16 },
        { x: w * 0.60 - Math.sin(t * 0.16) * 18, y: h * 0.14, rx: w * 0.36, ry: h * 0.12, rot: -0.08, rgb: [162, 170, 164], dRgb: [56, 26, 26], a: 0.15 },
      ];
      for (let i = 0; i < washes.length; i++) {
        const ws = washes[i];
        ctx.save();
        ctx.translate(ws.x, ws.y);
        ctx.rotate(ws.rot);
        ctx.scale(1, ws.ry / Math.max(1, ws.rx));
        const wg = ctx.createRadialGradient(0, 0, ws.rx * 0.08, 0, 0, ws.rx);
        wg.addColorStop(0, lerpRgba(ws.rgb, ws.dRgb, d, ws.a * (1 + d * 0.55)));
        wg.addColorStop(0.58, lerpRgba(ws.rgb, ws.dRgb, d, ws.a * 0.46));
        wg.addColorStop(1, lerpRgba(ws.rgb, ws.dRgb, d, 0));
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.arc(0, 0, ws.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // 3. 手绘古绢朱砂印日 / 剑冢赤月（温润矿物朱砂印泥，非刺眼高饱和圆）
      const sunX = w * 0.74;
      const sunY = h * 0.21;
      const sunR = Math.min(w, h) * 0.080;
      const haloGrad = ctx.createRadialGradient(sunX, sunY, sunR * 0.25, sunX, sunY, sunR * 3.4);
      haloGrad.addColorStop(0, lerpRgba([206, 152, 122], [208, 68, 48], d, 0.28));
      haloGrad.addColorStop(0.48, lerpRgba([212, 186, 154], [168, 60, 42], d, 0.11));
      haloGrad.addColorStop(1, 'rgba(212, 186, 154, 0)');
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 3.4, 0, Math.PI * 2);
      ctx.fill();

      // 湿印朱砂柔边晕染（多层微偏手绘朱印）
      ctx.save();
      const bleedGrad = ctx.createRadialGradient(sunX, sunY, sunR * 0.68, sunX, sunY, sunR * 1.24);
      bleedGrad.addColorStop(0, lerpRgba([186, 82, 64], [218, 58, 42], d, 0.52));
      bleedGrad.addColorStop(0.65, lerpRgba([190, 94, 74], [198, 48, 36], d, 0.20));
      bleedGrad.addColorStop(1, 'rgba(190, 94, 74, 0)');
      ctx.fillStyle = bleedGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 1.24, 0, Math.PI * 2);
      ctx.fill();

      const discGrad = ctx.createRadialGradient(sunX - sunR * 0.22, sunY - sunR * 0.18, 2, sunX, sunY, sunR * 1.04);
      discGrad.addColorStop(0, lerpRgb([196, 88, 68], [224, 66, 48], d));
      discGrad.addColorStop(0.78, lerpRgb([172, 68, 52], [182, 40, 28], d));
      discGrad.addColorStop(1, lerpRgba([172, 68, 52], [182, 40, 28], d, 0.18));
      ctx.globalAlpha = 0.74;
      ctx.fillStyle = discGrad;
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const a = (Math.PI * 2 * i) / 24;
        const wob = 1.0 + Math.sin(a * 5 + 0.7) * 0.032 + Math.cos(a * 8 - 1.2) * 0.022;
        const px = sunX + Math.cos(a) * sunR * wob;
        const py = sunY + Math.sin(a) * sunR * wob;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 4. 远空水墨孤鹤掠云（2 只淡雅写意仙鹤缓掠天际）
      ctx.save();
      for (let ci = 0; ci < 2; ci++) {
        const span = w + 80;
        const cx = ((t * (10 - ci * 2.4) + ci * w * 0.45) % span) - 40;
        const cy = h * (0.14 + ci * 0.06) + Math.sin(t * 0.85 + ci * 2.1) * 5;
        const flap = Math.sin(t * 3.6 + ci * 1.9) * (4.2 - ci * 0.8);
        const s = 1 - ci * 0.26;
        ctx.strokeStyle = lerpRgba([46, 52, 52], [210, 178, 160], d, 0.52 - ci * 0.14);
        ctx.lineWidth = 1.4 * s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 10 * s, cy - flap);
        ctx.quadraticCurveTo(cx - 4 * s, cy - 3.2 * s - flap * 0.35, cx, cy);
        ctx.quadraticCurveTo(cx + 4 * s, cy - 3.2 * s - flap * 0.35, cx + 10 * s, cy - flap);
        ctx.stroke();
      }
      ctx.restore();

      // 5. 轻柔流淌的古绢云岚带 + 古卷四角温润暗晕
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const drift = ((t * (4.5 + i * 2.2) + i * 125) % (w + 200)) - 100;
        const cy = h * (0.19 + i * 0.09);
        const cw = 96 + i * 28;
        const cg = ctx.createRadialGradient(drift, cy, 4, drift, cy, cw);
        cg.addColorStop(0, lerpRgba([222, 216, 202], [58, 30, 30], d, 0.22));
        cg.addColorStop(1, lerpRgba([222, 216, 202], [58, 30, 30], d, 0));
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(drift, cy, cw, 17 + i * 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      const vigR = Math.max(w, h) * 0.78;
      const vigG = ctx.createRadialGradient(w * 0.5, h * 0.46, vigR * 0.38, w * 0.5, h * 0.5, vigR);
      vigG.addColorStop(0, 'rgba(64, 54, 40, 0)');
      vigG.addColorStop(1, lerpRgba([88, 76, 58], [26, 12, 12], d, 0.22));
      ctx.fillStyle = vigG;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    function drawMountainLayer(baseY, amp, freq1, freq2, phase, crestRgb, mineralRgb, mistRgb, d, dangerCrest, dangerMist, layerAlpha) {
      const topY = baseY - amp * 1.65;
      const botY = baseY + amp * 1.75;
      const step = Math.max(9, w / 34);
      const pts = [];
      for (let x = -8; x <= w + step + 8; x += step) {
        const nx = x / Math.max(1, w);
        // 陡峭国画主峰 + 中心留白透气
        const warp = nx + Math.sin(nx * Math.PI * 2.4 + phase) * 0.055;
        const peak1 = Math.pow(Math.max(0, 1 - Math.abs(Math.sin(warp * Math.PI * freq1 * 0.55 + phase))), 1.45) * amp;
        const peak2 = Math.pow(Math.max(0, 1 - Math.abs(Math.cos(warp * Math.PI * freq2 * 0.42 - phase * 0.7))), 1.6) * amp * 0.54;
        const crag = Math.sin(nx * Math.PI * (freq1 * 2.2) + phase * 1.5) * amp * 0.14;
        const centerDip = Math.exp(-Math.pow((nx - 0.5) * 3.1, 2)) * amp * 0.58;
        const y = baseY - (peak1 + peak2 + crag) * 0.72 + centerDip;
        pts.push({ x, y });
      }

      function traceSmoothRidge(yOffset) {
        ctx.beginPath();
        ctx.moveTo(-10, h);
        ctx.lineTo(pts[0].x, pts[0].y + yOffset);
        for (let i = 0; i < pts.length - 1; i++) {
          const mx = (pts[i].x + pts[i + 1].x) * 0.5;
          const my = (pts[i].y + pts[i + 1].y) * 0.5 + yOffset;
          ctx.quadraticCurveTo(pts[i].x, pts[i].y + yOffset, mx, my);
        }
        const last = pts[pts.length - 1];
        ctx.lineTo(last.x, last.y + yOffset);
        ctx.lineTo(w + 10, h);
        ctx.closePath();
      }

      ctx.save();
      // 1. 毛笔湿墨羽化外晕（柔和晕散进宣纸，彻底摒弃硬黑轮廓线）
      traceSmoothRidge(-3.5);
      const bleedGrad = ctx.createLinearGradient(0, topY, 0, botY);
      bleedGrad.addColorStop(0, lerpRgba(mineralRgb, dangerCrest, d, 0.22 * layerAlpha));
      bleedGrad.addColorStop(0.55, lerpRgba(crestRgb, dangerCrest, d, 0.08 * layerAlpha));
      bleedGrad.addColorStop(1, lerpRgba(mistRgb, dangerMist, d, 0));
      ctx.fillStyle = bleedGrad;
      ctx.fill();

      // 2. 泼墨青绿山体主染（山脊浓墨 -> 山腹石青石绿 -> 山腰断云留白）
      traceSmoothRidge(0);
      const bodyGrad = ctx.createLinearGradient(0, topY, 0, botY);
      bodyGrad.addColorStop(0, lerpRgba(crestRgb, dangerCrest, d, 0.86 * layerAlpha));
      bodyGrad.addColorStop(0.36, lerpRgba(mineralRgb, dangerCrest, d, 0.64 * layerAlpha));
      bodyGrad.addColorStop(0.72, lerpRgba(crestRgb, dangerCrest, d, 0.24 * layerAlpha));
      bodyGrad.addColorStop(1, lerpRgba(mistRgb, dangerMist, d, 0));
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      // 3. 张大千泼墨青绿矿物彩晕（裁剪在山体内，于峰峦间自然渗化）
      ctx.clip();
      for (let k = 0; k < 3; k++) {
        const px = w * (0.16 + k * 0.34) + Math.sin(phase + k * 1.9) * 18;
        const py = baseY - amp * (0.28 + (k % 2) * 0.22);
        const pr = amp * (1.25 + (k % 2) * 0.35);
        const sg = ctx.createRadialGradient(px, py, 2, px, py, pr);
        const splashRgb = k === 1 ? mineralRgb : crestRgb;
        sg.addColorStop(0, lerpRgba(splashRgb, dangerCrest, d, 0.42 * layerAlpha));
        sg.addColorStop(0.62, lerpRgba(mineralRgb, dangerCrest, d, 0.16 * layerAlpha));
        sg.addColorStop(1, lerpRgba(mistRgb, dangerMist, d, 0));
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.ellipse(px, py, pr * 1.3, pr * 0.72, -0.18 + k * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawCloudSea(yCenter, d, t, opacity) {
      ctx.save();
      // 翻涌古绢云海团簇（淡雅绢雾，非刺眼高亮白）
      const cloudRgb = [217, 211, 197];
      const dangerCloud = [142, 94, 82];
      const grad = ctx.createLinearGradient(0, yCenter - 28, 0, yCenter + 34);
      grad.addColorStop(0, lerpRgba(cloudRgb, dangerCloud, d, 0));
      grad.addColorStop(0.46, lerpRgba(cloudRgb, dangerCloud, d, opacity * 0.74));
      grad.addColorStop(1, lerpRgba(cloudRgb, dangerCloud, d, 0));
      ctx.fillStyle = grad;
      ctx.fillRect(0, yCenter - 28, w, 62);

      for (let i = 0; i < 6; i++) {
        const px = ((i * (w / 4.8) + t * (9 + (i % 3) * 3.5)) % (w + 130)) - 65;
        const py = yCenter + Math.sin(t * 0.65 + i * 1.4) * 5;
        const rx = 56 + (i % 3) * 22;
        const ry = 15 + (i % 2) * 6;
        const cg = ctx.createRadialGradient(px, py, 4, px, py, rx);
        cg.addColorStop(0, lerpRgba([222, 216, 203], [156, 106, 92], d, opacity * 0.56));
        cg.addColorStop(0.65, lerpRgba(cloudRgb, dangerCloud, d, opacity * 0.22));
        cg.addColorStop(1, lerpRgba(cloudRgb, dangerCloud, d, 0));
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawInkMountains(d, t) {
      // 第 0 层：极远缥缈淡岚峰峦（古绢远景留白感）
      drawMountainLayer(
        h * 0.39, h * 0.11, 2.0, 4.1, 3.4,
        [152, 162, 156], [140, 156, 152], [216, 210, 196], d,
        [114, 70, 64], [140, 92, 80], 0.50
      );

      // 第一层：远山淡墨青灰
      drawMountainLayer(
        h * 0.45, h * 0.12, 2.5, 5.1, 0.7,
        [112, 128, 124], [94, 122, 117], [215, 209, 195], d,
        [100, 60, 56], [132, 88, 76], 0.70
      );
      drawCloudSea(h * 0.50, d, t, 0.50);

      // 第二层：中景宋画淡墨青岚剑峰
      drawMountainLayer(
        h * 0.54, h * 0.14, 3.2, 6.0, 2.1,
        [66, 84, 80], [64, 102, 94], [213, 207, 193], d,
        [66, 38, 38], [116, 72, 62], 0.82
      );
      drawCloudSea(h * 0.60, d, t * 1.15 + 1.4, 0.58);

      // 第三层：近山淡墨两侧轻抱，山脚斜收融入云海
      ctx.save();
      const nearGrad = ctx.createLinearGradient(0, h * 0.54, 0, h * 0.84);
      nearGrad.addColorStop(0, lerpRgba([46, 58, 56], [42, 22, 24], d, 0.74));
      nearGrad.addColorStop(0.50, lerpRgba([58, 82, 76], [56, 28, 28], d, 0.38));
      nearGrad.addColorStop(1, lerpRgba([214, 208, 194], [94, 52, 46], d, 0));
      ctx.fillStyle = nearGrad;
      // 左侧泼墨近峰（斜收入云，无垂直切线）
      ctx.beginPath();
      ctx.moveTo(-6, h * 0.86);
      ctx.lineTo(-6, h * 0.57);
      ctx.bezierCurveTo(w * 0.11, h * 0.49, w * 0.22, h * 0.58, w * 0.34, h * 0.70);
      ctx.bezierCurveTo(w * 0.26, h * 0.78, w * 0.12, h * 0.84, -6, h * 0.86);
      ctx.closePath();
      ctx.fill();
      // 右侧泼墨近峰（斜收入云，无垂直切线）
      ctx.beginPath();
      ctx.moveTo(w + 6, h * 0.86);
      ctx.lineTo(w + 6, h * 0.56);
      ctx.bezierCurveTo(w * 0.89, h * 0.48, w * 0.78, h * 0.58, w * 0.66, h * 0.70);
      ctx.bezierCurveTo(w * 0.74, h * 0.78, w * 0.88, h * 0.84, w + 6, h * 0.86);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 低处翻涌云海，令云端仙崖凌空浮现
      drawCloudSea(h * 0.71, d, t * 0.85 + 2.6, 0.76);
    }

    function drawSwordCliffAndArray(hc, d, t) {
      const peakCx = hc.x;
      const peakY = hc.y + 24;
      const peakRx = Math.min(w * 0.44, 168);
      const peakRy = 32;

      ctx.save();
      // 1. 云端泼墨仙崖（柔和消融于古绢云海的宋画淡墨青岚浮峰）
      const inkWashG = ctx.createRadialGradient(peakCx, peakY + 12, peakRx * 0.12, peakCx, peakY + 20, peakRx * 1.12);
      inkWashG.addColorStop(0, lerpRgba([54, 70, 66], [56, 30, 29], d, 0.74));
      inkWashG.addColorStop(0.42, lerpRgba([74, 98, 92], [72, 38, 35], d, 0.52));
      inkWashG.addColorStop(0.76, lerpRgba([144, 156, 148], [112, 68, 58], d, 0.22));
      inkWashG.addColorStop(1, lerpRgba([217, 211, 197], [136, 90, 76], d, 0));
      ctx.fillStyle = inkWashG;
      ctx.beginPath();
      ctx.moveTo(peakCx - peakRx * 1.05, peakY + 42);
      ctx.bezierCurveTo(peakCx - peakRx * 0.86, peakY - 4, peakCx - peakRx * 0.34, peakY - 12, peakCx, peakY - 6);
      ctx.bezierCurveTo(peakCx + peakRx * 0.38, peakY - 14, peakCx + peakRx * 0.88, peakY - 2, peakCx + peakRx * 1.06, peakY + 42);
      ctx.bezierCurveTo(peakCx + peakRx * 0.65, peakY + 86, peakCx - peakRx * 0.65, peakY + 86, peakCx - peakRx * 1.05, peakY + 42);
      ctx.closePath();
      ctx.fill();

      // 崖脊淡墨青岚与飞白古绢韵
      const crestSpots = [
        { ox: -peakRx * 0.34, oy: 8, rx: peakRx * 0.42, ry: 18, rgb: [46, 62, 58], a: 0.42 },
        { ox: peakRx * 0.28,  oy: 10, rx: peakRx * 0.40, ry: 17, rgb: [64, 92, 85], a: 0.38 },
        { ox: 0,              oy: 4,  rx: peakRx * 0.56, ry: 16, rgb: [216, 210, 196], a: 0.32 },
      ];
      for (let i = 0; i < crestSpots.length; i++) {
        const cs = crestSpots[i];
        const sg = ctx.createRadialGradient(peakCx + cs.ox, peakY + cs.oy, 2, peakCx + cs.ox, peakY + cs.oy, cs.rx);
        sg.addColorStop(0, lerpRgba(cs.rgb, [76, 40, 36], d, cs.a));
        sg.addColorStop(1, lerpRgba(cs.rgb, [76, 40, 36], d, 0));
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.ellipse(peakCx + cs.ox, peakY + cs.oy, cs.rx, cs.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. 手绘书法「破墨太极环」（飞白枯笔墨环 + 柔墨外晕 + 流云太极气韵）
      const arrayCx = peakCx;
      const arrayCy = peakY + 12;
      const arrayR = Math.min(peakRx * 0.68, 102);
      const pulse = arrayPulse;
      const inkCol = d > 0.45 ? '#c94c38' : (cfgPalette.edge || '#2b6b5c');
      const goldCol = d > 0.45 ? '#f0a66e' : '#cfa042';

      ctx.save();
      ctx.translate(arrayCx, arrayCy);
      ctx.scale(1, 0.33);

      // 阵心宣墨柔光
      const glowG = ctx.createRadialGradient(0, 0, arrayR * 0.08, 0, 0, arrayR * 1.18);
      glowG.addColorStop(0, d > 0.45 ? `rgba(220,76,56,${0.22 + pulse * 0.28})` : `rgba(88,186,154,${0.20 + pulse * 0.26})`);
      glowG.addColorStop(0.62, `rgba(210,164,68,${0.10 + pulse * 0.18})`);
      glowG.addColorStop(1, 'rgba(210,164,68,0)');
      ctx.fillStyle = glowG;
      ctx.beginPath();
      ctx.arc(0, 0, arrayR * 1.18, 0, Math.PI * 2);
      ctx.fill();

      // 外圈手绘破墨书法圆相（分段变宽笔触 + 留白缺口 + 飞白细丝）
      ctx.save();
      ctx.rotate(t * 0.28);
      const segCount = 26;
      ctx.lineCap = 'round';
      for (let i = 0; i < segCount; i++) {
        const f0 = i / segCount;
        const f1 = (i + 1.08) / segCount;
        // 留出写意破墨收笔缺口
        const a0 = f0 * Math.PI * 1.84;
        const a1 = f1 * Math.PI * 1.84;
        const pressure = Math.sin(f0 * Math.PI);
        const rJit = arrayR * (0.96 + 0.04 * Math.sin(f0 * 9.0));
        // 湿墨外晕
        ctx.strokeStyle = inkCol;
        ctx.globalAlpha = (0.14 + 0.16 * pressure + pulse * 0.18);
        ctx.lineWidth = 4.6 + 6.8 * pressure;
        ctx.beginPath();
        ctx.arc(0, 0, rJit, a0, a1);
        ctx.stroke();
        // 主笔锋
        ctx.globalAlpha = (0.34 + 0.42 * pressure + pulse * 0.22);
        ctx.lineWidth = 1.4 + 3.8 * pressure;
        ctx.beginPath();
        ctx.arc(0, 0, rJit, a0, a1);
        ctx.stroke();
        // 飞白游丝伴笔
        if (i % 2 === 0) {
          ctx.strokeStyle = goldCol;
          ctx.globalAlpha = 0.28 + 0.24 * pressure + pulse * 0.22;
          ctx.lineWidth = 1.1 + 1.4 * pressure;
          ctx.beginPath();
          ctx.arc(0, 0, rJit * 0.93, a0, a1);
          ctx.stroke();
        }
      }
      ctx.restore();

      // 内圈逆转太极流云游丝（两股柔和旋舞气带）
      ctx.save();
      ctx.rotate(-t * 0.52);
      for (let s = 0; s < 2; s++) {
        ctx.save();
        ctx.rotate(s * Math.PI);
        ctx.strokeStyle = s === 0 ? goldCol : inkCol;
        ctx.globalAlpha = 0.40 + pulse * 0.32;
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, arrayR * 0.56, 0.2, Math.PI * 0.92);
        ctx.stroke();
        ctx.globalAlpha = 0.24 + pulse * 0.24;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, arrayR * 0.34, 0.6, Math.PI * 1.18);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      ctx.restore();

      // 3. 前景轻盈流云漫过崖脚，将崖峰完全托浮于云海之间
      drawCloudSea(peakY + peakRy + 16, d, t * 0.95 + 4.2, 0.66);
      ctx.restore();
    }

    function drawBambooLeaf(x, y, ang, len, col, alpha = 0.88) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = col;
      // 柔和弯垂的书法撇捺竹叶（无硬直边）
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.38, -len * 0.19, len, len * 0.08);
      ctx.quadraticCurveTo(len * 0.42, len * 0.14, 0, 0);
      ctx.fill();
      ctx.restore();
    }

    function drawInkBambooEdge(d, t) {
      const stalks = [
        // 远景淡雾幽篁（虚实相生，优雅弯弧）
        { x: 22,     dir: 1,  hFrac: 0.56, thick: 2.6, phase: 0.9, alpha: 0.32, bend: 40, col: lerpRgb([118, 146, 136], [96, 56, 54], d), leafCol: lerpRgb([106, 136, 126], [88, 50, 48], d) },
        { x: w - 22, dir: -1, hFrac: 0.54, thick: 2.6, phase: 2.8, alpha: 0.32, bend: 40, col: lerpRgb([118, 146, 136], [96, 56, 54], d), leafCol: lerpRgb([106, 136, 126], [88, 50, 48], d) },
        // 前景苍翠 S 弯书法修竹
        { x: 8,      dir: 1,  hFrac: 0.64, thick: 4.2, phase: 0.2, alpha: 0.86, bend: 52, col: lerpRgb([36, 62, 54], [38, 22, 22], d),   leafCol: lerpRgb([28, 50, 44], [34, 18, 19], d) },
        { x: w - 8,  dir: -1, hFrac: 0.62, thick: 4.2, phase: 2.1, alpha: 0.86, bend: 52, col: lerpRgb([36, 62, 54], [38, 22, 22], d),   leafCol: lerpRgb([28, 50, 44], [34, 18, 19], d) },
      ];
      const leafMid = lerpRgb([58, 96, 82], [68, 34, 34], d);

      function cubicPt(p0, p1, p2, p3, u) {
        const inv = 1 - u;
        return inv * inv * inv * p0 + 3 * inv * inv * u * p1 + 3 * inv * u * u * p2 + u * u * u * p3;
      }

      ctx.save();
      for (let si = 0; si < stalks.length; si++) {
        const s = stalks[si];
        const sway = Math.sin(t * 1.35 + s.phase) * 9 * s.dir;
        const x0 = s.x;
        const y0 = h + 8;
        const topY = h * (1 - s.hFrac);
        // 优雅 S 形书法竹竿贝塞尔控制点
        const x1 = s.x - s.dir * (s.bend * 0.22);
        const y1 = y0 + (topY - y0) * 0.34;
        const x2 = s.x + s.dir * (s.bend * 0.85) + sway * 0.45;
        const y2 = y0 + (topY - y0) * 0.72;
        const x3 = s.x + s.dir * (s.bend * 1.18) + sway;
        const y3 = topY;

        // 分段收细绘制柔润弧弯竹竿（无死板直线）
        const steps = 10;
        let px = x0, py = y0;
        ctx.lineCap = 'round';
        for (let k = 1; k <= steps; k++) {
          const u = k / steps;
          const nx = cubicPt(x0, x1, x2, x3, u);
          const ny = cubicPt(y0, y1, y2, y3, u);
          ctx.globalAlpha = s.alpha * (1 - u * 0.18);
          ctx.strokeStyle = s.col;
          ctx.lineWidth = s.thick * (1 - u * 0.56);
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(nx, ny);
          ctx.stroke();

          // 柔和月牙形淡墨竹节
          if (k === 3 || k === 5 || k === 7 || k === 9) {
            ctx.globalAlpha = s.alpha * 0.55;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.arc(nx, ny + 1, 2.8 * (1 - u * 0.35), Math.PI * 1.1, Math.PI * 1.9);
            ctx.stroke();
          }

          // 「个/介」字垂落水墨竹叶簇
          if (k === 4 || k === 6 || k === 8 || k === 10) {
            const baseAng = s.dir > 0 ? -0.18 : Math.PI + 0.18;
            const leafSway = Math.sin(t * 2.1 + s.phase + k * 0.7) * 0.14;
            const sz = (26 - k * 0.9) * (s.alpha < 0.5 ? 0.9 : 1.0);
            drawBambooLeaf(nx, ny, baseAng - 0.38 + leafSway, sz * 0.88, s.leafCol, s.alpha * 0.92);
            drawBambooLeaf(nx, ny, baseAng + 0.12 + leafSway, sz * 1.08, s.alpha < 0.5 ? s.leafCol : leafMid, s.alpha * 0.78);
            drawBambooLeaf(nx, ny, baseAng + 0.58 + leafSway, sz * 0.80, s.leafCol, s.alpha * 0.85);
          }
          px = nx;
          py = ny;
        }
      }
      ctx.restore();
    }

    function hexRgba(hex, alpha) {
      if (typeof hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(hex)) {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
      }
      if (typeof hex === 'string' && /^#[0-9a-fA-F]{3}$/.test(hex)) {
        const r = parseInt(hex[1] + hex[1], 16);
        const g = parseInt(hex[2] + hex[2], 16);
        const b = parseInt(hex[3] + hex[3], 16);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
      }
      return `rgba(43, 107, 92, ${alpha})`;
    }

    function drawBossSilhouette(hc, t) {
      if (!cfgBossMode) return;
      const bx = hc.x;
      const by = h * 0.31 + Math.sin(t * 2.0) * 5;
      ctx.save();
      ctx.translate(bx, by);

      // 1. 泼墨朱砂妖气晕染与流动黑雾外环（零生硬虚线圆）
      const bg = ctx.createRadialGradient(0, 6, 8, 0, 6, 68);
      bg.addColorStop(0, 'rgba(32, 10, 14, 0.86)');
      bg.addColorStop(0.50, 'rgba(98, 26, 24, 0.36)');
      bg.addColorStop(0.82, 'rgba(176, 48, 36, 0.14)');
      bg.addColorStop(1, 'rgba(66, 20, 22, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(0, 6, 68, 0, Math.PI * 2);
      ctx.fill();

      // 背后流转破墨朱砂妖印笔意弧
      ctx.save();
      ctx.rotate(t * 0.62);
      ctx.lineCap = 'round';
      for (let i = 0; i < 18; i++) {
        const f0 = i / 18;
        const f1 = (i + 1.08) / 18;
        const a0 = f0 * Math.PI * 1.72;
        const a1 = f1 * Math.PI * 1.72;
        const pr = Math.sin(f0 * Math.PI);
        ctx.strokeStyle = `rgba(226, 74, 52, ${0.14 + pr * 0.40})`;
        ctx.lineWidth = 1.6 + pr * 3.8;
        ctx.beginPath();
        ctx.arc(0, 0, 48 + Math.sin(f0 * 8) * 1.8, a0, a1);
        ctx.stroke();
      }
      ctx.restore();

      // 升腾水墨煞气烟缕（多层柔和泼墨）
      for (let k = -1; k <= 1; k++) {
        const sw = Math.sin(t * 2.4 + k * 1.9) * 8;
        const plumeG = ctx.createLinearGradient(k * 16, 12, k * 24 + sw, -54);
        plumeG.addColorStop(0, 'rgba(26, 12, 15, 0.65)');
        plumeG.addColorStop(0.55, 'rgba(84, 24, 22, 0.28)');
        plumeG.addColorStop(1, 'rgba(84, 24, 22, 0)');
        ctx.fillStyle = plumeG;
        ctx.beginPath();
        ctx.moveTo(k * 16 - 12, 10);
        ctx.bezierCurveTo(k * 22 - 14 + sw * 0.4, -18, k * 26 - 6 + sw, -38, k * 24 + sw, -56);
        ctx.bezierCurveTo(k * 26 + 10 + sw * 0.8, -36, k * 20 + 14, -12, k * 16 + 12, 10);
        ctx.closePath();
        ctx.fill();
      }

      // 2. 外层宽大泼墨斗篷残雾（底部自然消融于墨雾）
      const outerFlow = Math.sin(t * 2.8) * 5;
      const capeG = ctx.createLinearGradient(-36, -30, 34, 42);
      capeG.addColorStop(0, 'rgba(92, 32, 28, 0.88)');
      capeG.addColorStop(0.32, 'rgba(30, 14, 18, 0.94)');
      capeG.addColorStop(0.76, 'rgba(18, 10, 13, 0.72)');
      capeG.addColorStop(1, 'rgba(18, 10, 13, 0)');
      ctx.fillStyle = capeG;
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.bezierCurveTo(26, -24, 42 + outerFlow * 0.4, -2, 38 + outerFlow, 34);
      ctx.quadraticCurveTo(18, 22, 10, 40);
      ctx.quadraticCurveTo(0, 26, -10, 40);
      ctx.quadraticCurveTo(-18, 22, -38 + outerFlow, 34);
      ctx.bezierCurveTo(-42 + outerFlow * 0.4, -2, -26, -24, 0, -34);
      ctx.closePath();
      ctx.fill();

      // 3. 三阶体积受光妖王主躯与兜帽（左上朱砂微光受光面 + 深墨暗面）
      const bodyG = ctx.createLinearGradient(-26, -32, 24, 24);
      bodyG.addColorStop(0, '#6c2924');
      bodyG.addColorStop(0.34, '#291418');
      bodyG.addColorStop(0.72, '#140b0e');
      bodyG.addColorStop(1, '#261114');
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.bezierCurveTo(22, -18, 28, 2, 24, 24);
      ctx.quadraticCurveTo(0, 34, -24, 24);
      ctx.bezierCurveTo(-28, 2, -22, -18, 0, -30);
      ctx.closePath();
      ctx.fill();

      // 左侧受光肩脊柔和朱砂逆光带
      const rimG = ctx.createLinearGradient(-26, -24, -4, 8);
      rimG.addColorStop(0, 'rgba(232, 86, 58, 0.52)');
      rimG.addColorStop(0.6, 'rgba(176, 48, 36, 0.18)');
      rimG.addColorStop(1, 'rgba(176, 48, 36, 0)');
      ctx.fillStyle = rimG;
      ctx.beginPath();
      ctx.moveTo(-2, -29);
      ctx.bezierCurveTo(-18, -22, -27, -4, -23, 18);
      ctx.bezierCurveTo(-18, 0, -12, -16, -2, -29);
      ctx.closePath();
      ctx.fill();

      // 4. 立体雕塑朱墨弯角（渐变填色收尖，零卡通线描）
      for (const side of [-1, 1]) {
        const hornG = ctx.createLinearGradient(side * 10, -24, side * 24, -52);
        hornG.addColorStop(0, '#1e0d10');
        hornG.addColorStop(0.55, '#a82c22');
        hornG.addColorStop(1, '#ff784c');
        ctx.fillStyle = hornG;
        ctx.beginPath();
        ctx.moveTo(side * 8, -24);
        ctx.quadraticCurveTo(side * 28, -32, side * 24, -52);
        ctx.quadraticCurveTo(side * 20, -35, side * 15, -22);
        ctx.closePath();
        ctx.fill();
      }

      // 5. 炽红朱砂妖瞳（体积柔光 + 炽白瞳核）
      const eyeGlowL = ctx.createRadialGradient(-8, -11, 0.5, -8, -11, 11);
      eyeGlowL.addColorStop(0, 'rgba(255, 112, 68, 0.85)');
      eyeGlowL.addColorStop(0.5, 'rgba(220, 44, 28, 0.32)');
      eyeGlowL.addColorStop(1, 'rgba(220, 44, 28, 0)');
      ctx.fillStyle = eyeGlowL;
      ctx.beginPath(); ctx.arc(-8, -11, 11, 0, Math.PI * 2); ctx.fill();

      const eyeGlowR = ctx.createRadialGradient(8, -11, 0.5, 8, -11, 11);
      eyeGlowR.addColorStop(0, 'rgba(255, 112, 68, 0.85)');
      eyeGlowR.addColorStop(0.5, 'rgba(220, 44, 28, 0.32)');
      eyeGlowR.addColorStop(1, 'rgba(220, 44, 28, 0)');
      ctx.fillStyle = eyeGlowR;
      ctx.beginPath(); ctx.arc(8, -11, 11, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#ff6842';
      ctx.beginPath();
      ctx.ellipse(-8, -11, 4.6, 2.1, 0.24, 0, Math.PI * 2);
      ctx.ellipse(8, -11, 4.6, 2.1, -0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3d4';
      ctx.beginPath();
      ctx.ellipse(-7.8, -11.2, 2.1, 0.9, 0.24, 0, Math.PI * 2);
      ctx.ellipse(7.8, -11.2, 2.1, 0.9, -0.24, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // 缠绕飞剑的立体书法墨绸灵气带（分后景/前景两遍绘制，与 3D 舞台双气带高度统一）
    function drawCalligraphyQiRibbon(rx, ry, tilt, phase, col, goldCol, scale, pass) {
      const steps = 28;
      const startAng = pass === 'back' ? Math.PI : 0;
      const endAng = pass === 'back' ? Math.PI * 2 : Math.PI;
      ctx.save();
      ctx.rotate(tilt);
      ctx.lineCap = 'round';

      for (let i = 0; i < steps; i++) {
        const u0 = i / steps;
        const u1 = (i + 1.15) / steps;
        const a0 = startAng + u0 * (endAng - startAng);
        const a1 = startAng + u1 * (endAng - startAng);
        const wave0 = Math.sin(a0 * 2.0 + phase) * 5.2 * scale;
        const wave1 = Math.sin(a1 * 2.0 + phase) * 5.2 * scale;
        const x0 = Math.cos(a0) * rx;
        const y0 = Math.sin(a0) * ry + wave0;
        const x1 = Math.cos(a1) * rx;
        const y1 = Math.sin(a1) * ry + wave1;

        const arch = Math.sin(u0 * Math.PI);
        const flowPulse = 0.55 + 0.45 * Math.sin(u0 * Math.PI * 2.2 - phase * 1.4);
        const depthAlpha = pass === 'front' ? 1.0 : 0.46;

        // 外层半透明水墨青绸柔晕
        ctx.strokeStyle = hexRgba(col, (0.09 + 0.20 * arch * flowPulse) * depthAlpha);
        ctx.lineWidth = (4.8 + 8.6 * arch) * scale;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();

        // 中层书法游丝主笔锋
        ctx.strokeStyle = hexRgba(col, (0.20 + 0.44 * arch * flowPulse) * depthAlpha);
        ctx.lineWidth = (1.6 + 3.4 * arch) * scale;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();

        // 内芯流金宣光细丝
        if (arch > 0.14) {
          ctx.strokeStyle = hexRgba(goldCol, (0.16 + 0.46 * arch * flowPulse) * depthAlpha);
          ctx.lineWidth = (0.7 + 1.35 * arch) * scale;
          ctx.beginPath();
          ctx.moveTo(x0, y0 - 0.8 * scale);
          ctx.lineTo(x1, y1 - 0.8 * scale);
          ctx.stroke();
        }
      }

      // 丝带游走的灵珠微光
      const orbAng = (phase * 1.15) % (Math.PI * 2);
      const isFront = Math.sin(orbAng) >= 0;
      if ((pass === 'front' && isFront) || (pass === 'back' && !isFront)) {
        const ox = Math.cos(orbAng) * rx;
        const oy = Math.sin(orbAng) * ry + Math.sin(orbAng * 2.0 + phase) * 5.2 * scale;
        const og = ctx.createRadialGradient(ox, oy, 0.5, ox, oy, 7.5 * scale);
        og.addColorStop(0, '#fffef6');
        og.addColorStop(0.45, hexRgba(goldCol, 0.72));
        og.addColorStop(1, hexRgba(col, 0));
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.arc(ox, oy, 7.5 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 通用三渲二水墨飞剑精细绘制器（3D 菱脊四面体受光折面 + 精雕立体剑格 + 流动朱砂墨绸剑穗 + 双书法灵气丝带）
    function drawStyledFlyingSword(x, y, scale, rot, shape, pal, t, showRings = false) {
      const p = pal || cfgPalette || MORPH_PALETTES.qing;
      const edgeCol = p.edge || '#2b6b5c';
      const bladeCol = p.blade || '#f3f6f0';
      const guardCol = p.guard || '#b3822c';
      const vfxCol = p.vfx || edgeCol;
      const vfx2Col = p.vfx2 || '#72c8ae';

      const isHeavy = shape === 'heavy';
      const isShield = shape === 'shield';
      const isThunder = shape === 'thunder';
      const isBagua = shape === 'bagua';
      const isTalisman = shape === 'talisman';
      const isLotus = shape === 'lotus';

      const ribbonCol1 = isThunder ? '#9a64db' : isBagua ? '#457aa8' : isTalisman ? '#c94a34' : isLotus ? '#4da88c' : vfxCol;
      const ribbonCol2 = isThunder ? '#f2cf70' : isTalisman ? '#f5cf74' : '#e6c268';

      ctx.save();
      ctx.translate(x, y);

      // 1. 缠绕本命神剑的 2 条半透明书法墨绸灵气带（后景段）
      if (showRings) {
        drawCalligraphyQiRibbon(58 * scale, 22 * scale, 0.44, t * 1.55, ribbonCol1, ribbonCol2, scale, 'back');
        drawCalligraphyQiRibbon(50 * scale, 19 * scale, -0.56, -t * 1.28 + 2.1, vfx2Col, '#fff5d8', scale, 'back');
      }

      ctx.save();
      ctx.rotate(rot);
      ctx.scale(scale, scale);

      // 2. 剑身周身柔和体积灵气光晕
      const aura = ctx.createRadialGradient(0, -14, 3, 0, -14, 66);
      aura.addColorStop(0, 'rgba(255, 251, 240, 0.42)');
      aura.addColorStop(0.42, hexRgba(vfx2Col, 0.22));
      aura.addColorStop(0.75, hexRgba(vfxCol, 0.08));
      aura.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.ellipse(0, -14, 48, 68, 0, 0, Math.PI * 2);
      ctx.fill();

      // 剑身比例参数（按 7 大专精区分）
      const tipY = isHeavy ? -70 : isThunder ? -74 : -68;
      const shoulderY = isHeavy ? -43 : -46;
      const baseY = 22;
      const halfTop = isHeavy ? 14.5 : isShield ? 11.5 : isThunder ? 7.8 : 9.0;
      const halfBot = isHeavy ? 12.5 : isShield ? 9.8 : isThunder ? 5.8 : 7.2;

      // 矿物水墨色阶（温润古银素宣受光 + 低饱和矿物玉青/淡靛暗面，避免刺眼 3D 强反光）
      const litTopCol = isTalisman ? '#e6dbc4' : isLotus ? '#dde5dd' : '#e4e0d5';
      const litMidCol = isTalisman ? '#dbcaa8' : isThunder ? '#d4cde0' : isLotus ? '#c8d9cf' : bladeCol;
      const shdTopCol = isHeavy ? '#777e80' : isThunder ? '#8776a6' : isBagua ? '#6d8a9e' : isTalisman ? '#a8725b' : isLotus ? '#759e90' : '#76948a';
      const shdBotCol = isHeavy ? '#383f42' : isThunder ? '#483461' : isBagua ? '#334b60' : isTalisman ? '#5c2c24' : isLotus ? '#2c4f44' : '#2d4740';

      // 3. 3D 菱脊剑刃四折面体积着色
      // 左上受光尖面（极亮宣白银辉）
      const leftTipG = ctx.createLinearGradient(-halfTop, shoulderY, 0, tipY);
      leftTipG.addColorStop(0, litMidCol);
      leftTipG.addColorStop(1, litTopCol);
      ctx.fillStyle = leftTipG;
      ctx.beginPath();
      ctx.moveTo(0, tipY);
      ctx.lineTo(-halfTop, shoulderY);
      ctx.lineTo(0, shoulderY + 4);
      ctx.closePath();
      ctx.fill();

      // 左下受光长刃面（温润宣白 -> 淡青玉反光）
      const leftBladeG = ctx.createLinearGradient(-halfTop, shoulderY, 0, baseY);
      leftBladeG.addColorStop(0, litTopCol);
      leftBladeG.addColorStop(0.55, litMidCol);
      leftBladeG.addColorStop(1, hexRgba(vfx2Col, 0.42));
      ctx.fillStyle = leftBladeG;
      ctx.beginPath();
      ctx.moveTo(0, shoulderY + 4);
      ctx.lineTo(-halfTop, shoulderY);
      ctx.lineTo(-halfBot, baseY);
      ctx.lineTo(0, baseY);
      ctx.closePath();
      ctx.fill();

      // 右上暗部尖面（冷矿青/紫金折面）
      const rightTipG = ctx.createLinearGradient(0, tipY, halfTop, shoulderY);
      rightTipG.addColorStop(0, litMidCol);
      rightTipG.addColorStop(0.48, shdTopCol);
      rightTipG.addColorStop(1, shdBotCol);
      ctx.fillStyle = rightTipG;
      ctx.beginPath();
      ctx.moveTo(0, tipY);
      ctx.lineTo(halfTop, shoulderY);
      ctx.lineTo(0, shoulderY + 4);
      ctx.closePath();
      ctx.fill();

      // 右下矿物暗面（深邃青绿/玄墨立体阴影 + 边缘微弱环境反光）
      const rightBladeG = ctx.createLinearGradient(0, shoulderY, halfBot + 2, baseY);
      rightBladeG.addColorStop(0, shdTopCol);
      rightBladeG.addColorStop(0.65, shdBotCol);
      rightBladeG.addColorStop(1, hexRgba(edgeCol, 0.92));
      ctx.fillStyle = rightBladeG;
      ctx.beginPath();
      ctx.moveTo(0, shoulderY + 4);
      ctx.lineTo(halfTop, shoulderY);
      ctx.lineTo(halfBot, baseY);
      ctx.lineTo(0, baseY);
      ctx.closePath();
      ctx.fill();

      // 左侧受光刃口微芒高光（代替硬黑轮廓线）
      ctx.strokeStyle = 'rgba(255, 253, 245, 0.85)';
      ctx.lineWidth = 1.15;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, tipY);
      ctx.lineTo(-halfTop, shoulderY);
      ctx.lineTo(-halfBot, baseY - 1);
      ctx.stroke();

      // 右侧暗部柔和矿物收边
      ctx.strokeStyle = hexRgba(shdBotCol, 0.65);
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(0, tipY);
      ctx.lineTo(halfTop, shoulderY);
      ctx.lineTo(halfBot, baseY - 1);
      ctx.stroke();

      // 4. 发光剑脊 / 血槽（各专精专属灵纹）
      const ridgePulse = 0.72 + 0.28 * Math.sin(t * 4.2);
      if (isHeavy) {
        ctx.strokeStyle = hexRgba('#f2cf72', 0.65 * ridgePulse);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-4.4, -42); ctx.lineTo(-4.4, 16);
        ctx.moveTo(4.4, -42); ctx.lineTo(4.4, 16);
        ctx.stroke();
      } else if (isThunder) {
        ctx.save();
        ctx.strokeStyle = hexRgba('#f7d25e', 0.92);
        ctx.shadowColor = '#c58cff';
        ctx.shadowBlur = 7;
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.moveTo(0, -60); ctx.lineTo(-3.8, -40); ctx.lineTo(3.8, -25);
        ctx.lineTo(-3.6, -8); ctx.lineTo(3.0, 9); ctx.lineTo(0, 19);
        ctx.stroke();
        ctx.restore();
      } else if (isBagua) {
        for (const sy of [-40, -21, -2]) {
          const pg = ctx.createRadialGradient(-0.8, sy - 0.8, 0.4, 0, sy, 3.4);
          pg.addColorStop(0, '#ffffff');
          pg.addColorStop(0.55, '#89c2e8');
          pg.addColorStop(1, '#274d70');
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.arc(0, sy, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (isTalisman) {
        ctx.save();
        ctx.strokeStyle = `rgba(220, 62, 42, ${0.75 * ridgePulse})`;
        ctx.lineWidth = 2.0;
        ctx.lineCap = 'round';
        for (let ty = -52; ty <= 10; ty += 11) {
          ctx.beginPath();
          ctx.moveTo(-1.4, ty);
          ctx.lineTo(1.4, ty + 5.5);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 中央发光立体剑脊线（软辉光 + 宣白高光脊）
      ctx.save();
      ctx.strokeStyle = hexRgba(vfx2Col, 0.46 * ridgePulse);
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, tipY + 6);
      ctx.lineTo(0, baseY - 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 253, 244, ${0.88 * ridgePulse})`;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(0, tipY + 4);
      ctx.lineTo(0, baseY - 3);
      ctx.stroke();
      ctx.restore();

      // 5. 3D 立体精雕剑格（顶部受光鎏金/青玉高光面 + 底部古铜暗影面 + 灵珠嵌宝）
      const guardGrad = ctx.createLinearGradient(-22, 13, 18, 34);
      if (isLotus) {
        guardGrad.addColorStop(0, '#b9f0dc');
        guardGrad.addColorStop(0.48, '#4ba88a');
        guardGrad.addColorStop(1, '#1d4d3e');
      } else if (isThunder) {
        guardGrad.addColorStop(0, '#d7b4ff');
        guardGrad.addColorStop(0.45, '#7242a6');
        guardGrad.addColorStop(1, '#2f164a');
      } else if (isBagua) {
        guardGrad.addColorStop(0, '#d8e8f5');
        guardGrad.addColorStop(0.5, '#46749c');
        guardGrad.addColorStop(1, '#1b354d');
      } else {
        guardGrad.addColorStop(0, '#fae5a2');
        guardGrad.addColorStop(0.46, guardCol);
        guardGrad.addColorStop(1, '#4a3112');
      }

      if (isHeavy) {
        ctx.fillStyle = guardGrad;
        ctx.beginPath();
        ctx.moveTo(-27, 20); ctx.lineTo(-15, 14); ctx.lineTo(15, 14);
        ctx.lineTo(27, 20); ctx.lineTo(19, 31); ctx.lineTo(-19, 31);
        ctx.closePath();
        ctx.fill();
      } else if (isShield) {
        ctx.fillStyle = guardGrad;
        ctx.beginPath();
        ctx.moveTo(-28, 12); ctx.quadraticCurveTo(0, 2, 28, 12);
        ctx.lineTo(22, 32); ctx.quadraticCurveTo(0, 42, -22, 32);
        ctx.closePath();
        ctx.fill();
      } else if (isBagua) {
        ctx.save();
        ctx.translate(0, 24);
        ctx.rotate(t * 1.25);
        const haloG = ctx.createRadialGradient(0, 0, 7, 0, 0, 19);
        haloG.addColorStop(0, 'rgba(130, 196, 242, 0.35)');
        haloG.addColorStop(1, 'rgba(47, 91, 130, 0)');
        ctx.fillStyle = haloG;
        ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fcf8ef';
        ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2d587d';
        ctx.beginPath();
        ctx.arc(0, 0, 10.5, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.arc(0, 5.25, 5.25, Math.PI * 0.5, -Math.PI * 0.5, true);
        ctx.arc(0, -5.25, 5.25, Math.PI * 0.5, -Math.PI * 0.5);
        ctx.fill();
        ctx.restore();
      } else if (isLotus) {
        ctx.fillStyle = guardGrad;
        ctx.beginPath();
        ctx.moveTo(0, 13);
        ctx.quadraticCurveTo(-20, 11, -26, 26);
        ctx.quadraticCurveTo(-9, 31, 0, 27);
        ctx.quadraticCurveTo(9, 31, 26, 26);
        ctx.quadraticCurveTo(20, 11, 0, 13);
        ctx.fill();
        const petalG = ctx.createLinearGradient(-6, 10, 6, 29);
        petalG.addColorStop(0, '#ffffff');
        petalG.addColorStop(1, '#bce8d7');
        ctx.fillStyle = petalG;
        ctx.beginPath();
        ctx.moveTo(0, 10);
        ctx.quadraticCurveTo(-7.5, 20, 0, 30);
        ctx.quadraticCurveTo(7.5, 20, 0, 10);
        ctx.fill();
      } else if (isThunder) {
        ctx.fillStyle = guardGrad;
        ctx.beginPath();
        ctx.moveTo(-25, 24); ctx.lineTo(0, 13); ctx.lineTo(25, 24);
        ctx.lineTo(14, 31); ctx.lineTo(0, 24); ctx.lineTo(-14, 31);
        ctx.closePath();
        ctx.fill();
      } else {
        // 经典仙侠双翼吞口剑格
        ctx.fillStyle = guardGrad;
        ctx.beginPath();
        ctx.moveTo(-24, 21);
        ctx.quadraticCurveTo(0, 13, 24, 21);
        ctx.lineTo(17, 30);
        ctx.quadraticCurveTo(0, 24, -17, 30);
        ctx.closePath();
        ctx.fill();
      }

      // 剑格顶部受光鎏金高光线（塑造 3D 倒角厚重感）
      if (!isBagua) {
        ctx.strokeStyle = 'rgba(255, 249, 224, 0.72)';
        ctx.lineWidth = 1.25;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-18, 20);
        ctx.quadraticCurveTo(0, 14, 18, 20);
        ctx.stroke();

        // 剑格中央发光灵玉宝珠
        const gemCol = isThunder ? '#ffe078' : isLotus ? '#76f2c8' : isTalisman ? '#ff6240' : vfx2Col;
        const gemHalo = ctx.createRadialGradient(0, 22.5, 1, 0, 22.5, 9.5);
        gemHalo.addColorStop(0, hexRgba(gemCol, 0.72));
        gemHalo.addColorStop(1, hexRgba(gemCol, 0));
        ctx.fillStyle = gemHalo;
        ctx.beginPath(); ctx.arc(0, 22.5, 9.5, 0, Math.PI * 2); ctx.fill();

        const gemG = ctx.createRadialGradient(-1.4, 21.2, 0.5, 0, 22.5, 4.4);
        gemG.addColorStop(0, '#ffffff');
        gemG.addColorStop(0.45, gemCol);
        gemG.addColorStop(1, '#261812');
        ctx.fillStyle = gemG;
        ctx.beginPath();
        ctx.arc(0, 22.5, 4.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // 诛邪符剑飘荡镇魔黄符（柔和体积折叠阴影）
      if (isTalisman) {
        const fl = Math.sin(t * 4.5) * 4;
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(side * 16, 26);
          ctx.rotate(side * -0.15 + fl * 0.025);
          const talG = ctx.createLinearGradient(-4.5, 0, 4.5, 22);
          talG.addColorStop(0, '#fae598');
          talG.addColorStop(0.65, '#e2b54d');
          talG.addColorStop(1, '#a97b28');
          ctx.fillStyle = talG;
          ctx.fillRect(-4.5, 0, 9, 22);
          ctx.strokeStyle = 'rgba(182, 46, 32, 0.85)';
          ctx.lineWidth = 1.25;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-1.5, 4); ctx.lineTo(2, 9); ctx.lineTo(-2, 14); ctx.lineTo(2, 18);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 6. 圆柱体体积着色缠绳剑柄 + 立体剑首宝珠
      const hiltG = ctx.createLinearGradient(-4.2, 28, 4.2, 28);
      hiltG.addColorStop(0, '#1a1410');
      hiltG.addColorStop(0.32, '#5c4938');
      hiltG.addColorStop(0.62, '#2d231c');
      hiltG.addColorStop(1, '#120e0b');
      ctx.fillStyle = hiltG;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(-4.0, 28, 8.0, 21, 2.2) : ctx.rect(-4.0, 28, 8.0, 21);
      ctx.fill();

      // 剑柄丝缠斜纹高光
      ctx.strokeStyle = 'rgba(232, 196, 124, 0.34)';
      ctx.lineWidth = 1.05;
      for (let hy = 31; hy <= 46; hy += 4.2) {
        ctx.beginPath();
        ctx.moveTo(-3.4, hy);
        ctx.lineTo(3.4, hy + 2.0);
        ctx.stroke();
      }

      // 立体球面剑首珠
      const pomBase = isThunder ? '#e8be52' : isLotus ? '#4da88c' : '#c83e2e';
      const pomG = ctx.createRadialGradient(-1.6, 50.2, 0.6, 0, 52, 5.2);
      pomG.addColorStop(0, '#fff4dc');
      pomG.addColorStop(0.38, pomBase);
      pomG.addColorStop(1, '#321210');
      ctx.fillStyle = pomG;
      ctx.beginPath();
      ctx.arc(0, 52, 4.8, 0, Math.PI * 2);
      ctx.fill();

      // 7. 飘逸多股朱砂/青玉墨绸剑穗（柔光丝绸质感）
      const tasselMain = isLotus ? '#3a8c74' : '#c4392b';
      const tasselLit = isLotus ? '#8ae0c2' : '#f2785c';
      const sw = Math.sin(t * 4.0) * 8.5;
      const sw2 = Math.cos(t * 3.4) * 6.5;
      ctx.lineCap = 'round';
      // 柔和暗影伴带
      ctx.strokeStyle = hexRgba(tasselMain, 0.28);
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.moveTo(0, 56);
      ctx.bezierCurveTo(sw * 0.5, 65, sw * 1.1 - 3, 73, sw * 1.5 - 5, 84);
      ctx.stroke();
      // 主丝带
      ctx.strokeStyle = tasselMain;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, 56);
      ctx.bezierCurveTo(sw * 0.55, 65, sw * 1.05 - 2, 73, sw * 1.48 - 4, 83);
      ctx.stroke();
      // 受光亮丝
      ctx.strokeStyle = tasselLit;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(0.8, 56);
      ctx.bezierCurveTo(sw2 * 0.5 + 2.5, 64, sw2 * 0.95 + 4, 72, sw2 * 1.25 + 6, 78);
      ctx.stroke();

      ctx.restore();

      // 8. 缠绕本命神剑的 2 条半透明书法墨绸灵气带（前景扫掠段）
      if (showRings) {
        drawCalligraphyQiRibbon(58 * scale, 22 * scale, 0.44, t * 1.55, ribbonCol1, ribbonCol2, scale, 'front');
        drawCalligraphyQiRibbon(50 * scale, 19 * scale, -0.56, -t * 1.28 + 2.1, vfx2Col, '#fff5d8', scale, 'front');
      }

      ctx.restore();
    }

    // 施法掐诀足下水墨符阵（castTimer > 0 时于云崖表面徐徐展开旋转）
    function drawCastingCircle(x, y, scale, castCurve, t, accentCol) {
      if (castCurve <= 0.01) return;
      const col = accentCol || cfgPalette.vfx || '#2b6b5c';
      const gold = '#e4bc62';
      const rOuter = (36 + castCurve * 26) * scale;
      const rInner = (21 + castCurve * 15) * scale;

      ctx.save();
      ctx.translate(x, y);

      // 地面柔和灵晕
      ctx.save();
      ctx.scale(1, 0.36);
      const auraG = ctx.createRadialGradient(0, 0, rInner * 0.2, 0, 0, rOuter * 1.32);
      auraG.addColorStop(0, hexRgba('#fff7df', 0.42 * castCurve));
      auraG.addColorStop(0.45, hexRgba(col, 0.30 * castCurve));
      auraG.addColorStop(0.78, hexRgba(gold, 0.16 * castCurve));
      auraG.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = auraG;
      ctx.beginPath();
      ctx.arc(0, 0, rOuter * 1.32, 0, Math.PI * 2);
      ctx.fill();

      // 外圈旋转书法断笔灵环
      ctx.save();
      ctx.rotate(t * 1.45);
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a0 = (Math.PI * 2 * i) / 6 + 0.08;
        const a1 = a0 + 0.68;
        ctx.strokeStyle = hexRgba(col, 0.68 * castCurve);
        ctx.lineWidth = (3.4 + (i % 2) * 1.2) * scale;
        ctx.beginPath();
        ctx.arc(0, 0, rOuter, a0, a1);
        ctx.stroke();

        ctx.strokeStyle = hexRgba('#fff6dc', 0.62 * castCurve);
        ctx.lineWidth = 1.15 * scale;
        ctx.beginPath();
        ctx.arc(0, 0, rOuter - 2.2 * scale, a0 + 0.08, a1 - 0.1);
        ctx.stroke();
      }
      ctx.restore();

      // 内圈逆向八方符文星纹
      ctx.save();
      ctx.rotate(-t * 1.9);
      ctx.strokeStyle = hexRgba(gold, 0.72 * castCurve);
      ctx.lineWidth = 1.65 * scale;
      ctx.beginPath();
      ctx.arc(0, 0, rInner, 0, Math.PI * 2);
      ctx.stroke();

      for (let k = 0; k < 2; k++) {
        ctx.rotate(Math.PI / 4);
        ctx.strokeStyle = hexRgba(k === 0 ? col : gold, 0.52 * castCurve);
        ctx.lineWidth = 1.35 * scale;
        const sq = rInner * 0.76;
        ctx.strokeRect(-sq, -sq, sq * 2, sq * 2);
      }
      ctx.restore();
      ctx.restore();

      // 升腾水墨青金灵气丝缕（烘托掐诀施法气场）
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const phase = (t * 2.1 + i * 1.04) % 1;
        const ang = i * 1.05 + t * 0.9;
        const wx = Math.cos(ang) * (22 + (i % 2) * 12) * scale;
        const wy = -phase * 74 * scale - 4 * scale;
        const wAlpha = Math.sin(phase * Math.PI) * castCurve * 0.68;
        ctx.strokeStyle = hexRgba(i % 2 === 0 ? col : gold, wAlpha);
        ctx.lineWidth = (1.8 + (1 - phase) * 1.4) * scale;
        ctx.beginPath();
        ctx.moveTo(wx, wy + 12 * scale);
        ctx.quadraticCurveTo(wx + Math.sin(t * 4 + i) * 5 * scale, wy + 4 * scale, wx, wy - 6 * scale);
        ctx.stroke();
      }
      ctx.restore();

      ctx.restore();
    }

    // 御剑状态专属：脚踏水平 3D 菱脊灵剑（含剑底青玉水墨流光气浪 + 挥斩时离足御剑弧斩）
    function drawYujianSpiritSword(x, y, scale, rot, t, pal, slipstreamStrength, slashArcT) {
      const bladeCol = pal.blade || '#ebf4f0';
      const edgeCol = pal.edge || '#2b6b5c';
      const guardCol = pal.guard || '#b3822c';
      const vfxGlow = pal.vfx2 || '#6ad8ba';

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(scale, scale);

      // 1. 飞剑底部青玉水墨气流滑尾（脚踏御空滑行光韵）
      if (slipstreamStrength > 0.05) {
        const slipG = ctx.createRadialGradient(-4, 6, 3, -4, 6, 48);
        slipG.addColorStop(0, hexRgba('#fff7e2', 0.34 * slipstreamStrength));
        slipG.addColorStop(0.45, hexRgba(vfxGlow, 0.30 * slipstreamStrength));
        slipG.addColorStop(0.8, hexRgba(edgeCol, 0.14 * slipstreamStrength));
        slipG.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = slipG;
        ctx.beginPath();
        ctx.ellipse(-4, 6, 52, 13, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.lineCap = 'round';
        for (let s = 0; s < 3; s++) {
          const sy = 5 + s * 3.8;
          const wave = Math.sin(t * 5.2 + s * 1.9) * 3.2;
          const len = 42 + s * 14;
          const stG = ctx.createLinearGradient(28, sy, -len - 18, sy + wave);
          stG.addColorStop(0, hexRgba('#fcf8ee', 0.52 * slipstreamStrength));
          stG.addColorStop(0.45, hexRgba(vfxGlow, 0.38 * slipstreamStrength));
          stG.addColorStop(1, 'rgba(43, 107, 92, 0)');
          ctx.strokeStyle = stG;
          ctx.lineWidth = (2.4 - s * 0.55) * slipstreamStrength;
          ctx.beginPath();
          ctx.moveTo(24 - s * 7, sy);
          ctx.quadraticCurveTo(-8, sy + wave * 0.65, -len - 16, sy + wave);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. 离足斩击时的书法拖尾剑虹
      if (slashArcT > 0.05) {
        const tailG = ctx.createLinearGradient(44, 0, -58, 0);
        tailG.addColorStop(0, hexRgba('#fff9ea', 0.78 * slashArcT));
        tailG.addColorStop(0.45, hexRgba(vfxGlow, 0.52 * slashArcT));
        tailG.addColorStop(1, hexRgba(edgeCol, 0));
        ctx.fillStyle = tailG;
        ctx.beginPath();
        ctx.moveTo(46, 0);
        ctx.quadraticCurveTo(4, -10 * slashArcT, -56, -3 * slashArcT);
        ctx.quadraticCurveTo(4, 10 * slashArcT, 46, 0);
        ctx.closePath();
        ctx.fill();
      }

      // 3. 水平 3D 菱脊灵剑（剑尖朝右 +48，剑格于左 -22，剑柄剑穗在左后方）
      // 上受光银宣刃面
      const topG = ctx.createLinearGradient(-22, -6, 48, 0);
      topG.addColorStop(0, '#d8e6df');
      topG.addColorStop(0.55, bladeCol);
      topG.addColorStop(1, '#ffffff');
      ctx.fillStyle = topG;
      ctx.beginPath();
      ctx.moveTo(49, 0);
      ctx.lineTo(35, -5.6);
      ctx.lineTo(-22, -4.6);
      ctx.lineTo(-22, 0);
      ctx.closePath();
      ctx.fill();

      // 下暗部矿物青玉刃面
      const botG = ctx.createLinearGradient(-22, 0, 48, 6);
      botG.addColorStop(0, '#1f3b35');
      botG.addColorStop(0.55, edgeCol);
      botG.addColorStop(1, '#9fc4b8');
      ctx.fillStyle = botG;
      ctx.beginPath();
      ctx.moveTo(49, 0);
      ctx.lineTo(35, 5.6);
      ctx.lineTo(-22, 4.6);
      ctx.lineTo(-22, 0);
      ctx.closePath();
      ctx.fill();

      // 发光剑脊寒芒
      ctx.strokeStyle = `rgba(255, 253, 244, ${0.72 + slashArcT * 0.28})`;
      ctx.lineWidth = 1.35 + slashArcT * 0.9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-20, 0);
      ctx.lineTo(46, 0);
      ctx.stroke();

      // 立体鎏金双翼吞口剑格
      const gG = ctx.createLinearGradient(-25, -11, -19, 11);
      gG.addColorStop(0, '#fae7a6');
      gG.addColorStop(0.5, guardCol);
      gG.addColorStop(1, '#4b3112');
      ctx.fillStyle = gG;
      ctx.beginPath();
      ctx.moveTo(-22, -11.5);
      ctx.quadraticCurveTo(-17, 0, -22, 11.5);
      ctx.lineTo(-26, 8.2);
      ctx.quadraticCurveTo(-23, 0, -26, -8.2);
      ctx.closePath();
      ctx.fill();

      // 剑格中央青金灵珠
      const gemG = ctx.createRadialGradient(-22.8, -0.8, 0.3, -22.5, 0, 3.0);
      gemG.addColorStop(0, '#ffffff');
      gemG.addColorStop(0.5, vfxGlow);
      gemG.addColorStop(1, '#1d322e');
      ctx.fillStyle = gemG;
      ctx.beginPath();
      ctx.arc(-22.5, 0, 2.6, 0, Math.PI * 2);
      ctx.fill();

      // 缠绳剑柄 + 朱砂剑首 + 尾随飘动剑穗
      const hiltG = ctx.createLinearGradient(-26, -3, -26, 3);
      hiltG.addColorStop(0, '#1c1612');
      hiltG.addColorStop(0.45, '#5c4938');
      hiltG.addColorStop(1, '#15100d');
      ctx.fillStyle = hiltG;
      ctx.fillRect(-38, -2.5, 12.5, 5.0);

      const pomG = ctx.createRadialGradient(-40.2, -0.8, 0.4, -39.5, 0, 3.4);
      pomG.addColorStop(0, '#ffdfbd');
      pomG.addColorStop(0.45, '#c83e2e');
      pomG.addColorStop(1, '#3d1310');
      ctx.fillStyle = pomG;
      ctx.beginPath();
      ctx.arc(-39.5, 0, 3.1, 0, Math.PI * 2);
      ctx.fill();

      const tWave = Math.sin(t * 4.8) * 5.2;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(196, 57, 43, 0.88)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-42.5, 0);
      ctx.quadraticCurveTo(-51, tWave * 0.55, -60, tWave * 1.15);
      ctx.stroke();

      ctx.restore();
    }

    // 道友瞬影书法剑光渲染（仅出招瞬间掠过妖物并淡出，绝不常驻悬浮主角两侧）
    function drawAllyStrikes(dtNorm) {
      for (let i = allyStrikes.length - 1; i >= 0; i--) {
        const st = allyStrikes[i];
        st.progress = Math.min(1, st.progress + 0.105 * dtNorm);
        st.life -= 0.044 * dtNorm;
        if (st.life <= 0) {
          allyStrikes.splice(i, 1);
          continue;
        }
        const alpha = Math.min(1, st.life * 1.25);
        const segs = 12;
        const headT = st.progress;
        const tailT = Math.max(0, headT - 0.68);
        if (headT <= tailT + 0.01) continue;

        ctx.save();
        ctx.lineCap = 'round';
        for (let s = 0; s < segs; s++) {
          const u0 = tailT + ((headT - tailT) * s) / segs;
          const u1 = tailT + ((headT - tailT) * (s + 1.06)) / segs;
          const p0x = (1 - u0) * (1 - u0) * st.sx + 2 * (1 - u0) * u0 * st.cx + u0 * u0 * st.ex;
          const p0y = (1 - u0) * (1 - u0) * st.sy + 2 * (1 - u0) * u0 * st.cy + u0 * u0 * st.ey;
          const p1x = (1 - u1) * (1 - u1) * st.sx + 2 * (1 - u1) * u1 * st.cx + u1 * u1 * st.ex;
          const p1y = (1 - u1) * (1 - u1) * st.sy + 2 * (1 - u1) * u1 * st.cy + u1 * u1 * st.ey;
          const frac = s / segs;
          const taper = Math.sin(frac * Math.PI);

          // 柔和湿墨底晕
          ctx.globalAlpha = alpha * 0.34 * taper;
          ctx.strokeStyle = 'rgba(26, 36, 36, 0.55)';
          ctx.lineWidth = (st.width * 1.9 + 2.4) * taper * alpha;
          ctx.beginPath();
          ctx.moveTo(p0x, p0y);
          ctx.lineTo(p1x, p1y);
          ctx.stroke();

          // 矿物色主书法剑光
          ctx.globalAlpha = alpha * 0.88 * (0.28 + 0.72 * taper);
          ctx.strokeStyle = st.c;
          ctx.lineWidth = Math.max(1.0, st.width * 1.25 * taper * alpha);
          ctx.beginPath();
          ctx.moveTo(p0x, p0y);
          ctx.lineTo(p1x, p1y);
          ctx.stroke();

          // 宣白剑脊锋芒
          ctx.globalAlpha = alpha * 0.82 * taper;
          ctx.strokeStyle = '#faf5e8';
          ctx.lineWidth = Math.max(0.8, st.width * 0.36 * taper * alpha);
          ctx.beginPath();
          ctx.moveTo(p0x, p0y);
          ctx.lineTo(p1x, p1y);
          ctx.stroke();
        }

        // 飞掠锋尖流光（即将消散前隐去）
        if (st.progress < 0.88) {
          const u = headT;
          const hx = (1 - u) * (1 - u) * st.sx + 2 * (1 - u) * u * st.cx + u * u * st.ex;
          const hy = (1 - u) * (1 - u) * st.sy + 2 * (1 - u) * u * st.cy + u * u * st.ey;
          const dx = 2 * (1 - u) * (st.cx - st.sx) + 2 * u * (st.ex - st.cx);
          const dy = 2 * (1 - u) * (st.cy - st.sy) + 2 * u * (st.ey - st.cy);
          const ang = Math.atan2(dy, dx);
          ctx.save();
          ctx.translate(hx, hy);
          ctx.rotate(ang);
          ctx.globalAlpha = alpha * 0.92;
          ctx.fillStyle = '#fff9eb';
          ctx.beginPath();
          ctx.moveTo(11, 0);
          ctx.lineTo(-4, -2.6);
          ctx.lineTo(-8, 0);
          ctx.lineTo(-4, 2.6);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }
    }

    // 主角三渲二水墨仙侠剑客 · 仙风道骨背影「背影临渊 · 执剑迎敌」
    // 修长鹤氅长袍（宣白入墨青山水渐染）+ 广袖仙气披帛 + 青丝垂腰 + 青竹斗笠/白玉莲冠玉簪 + 持剑/踏剑御剑双态
    function drawInkSwordsman(hc, t) {
      const isYujian = isHeroYujian();
      const castNorm = castMaxTime > 0 ? Math.max(0, Math.min(1, castTimer / castMaxTime)) : 0;
      const castCurve = castNorm > 0
        ? Math.sin(Math.min(1, (1 - castNorm) * 3.8) * Math.PI * 0.5) * Math.min(1, castNorm * 2.6)
        : 0;
      const swingCurve = slashSwing > 0 ? Math.sin(slashSwing * Math.PI) : 0;
      const swingEase = slashSwing > 0 ? (1 - slashSwing) : 0;
      const breath = Math.sin(t * 2.15);
      const scale = Math.max(0.76, Math.min(0.98, (h / 318) * 0.87));
      const baseX = hc.x;
      const lungeUp = swingCurve * (isYujian ? 4.2 : 7.0) * scale;
      const baseY = hc.y + 33 - lungeUp;

      const jadeEdge = cfgPalette.edge || '#2b6b5c';
      const vfxGlow = cfgPalette.vfx2 || '#7dd4bc';

      // 仙姿浮空与姿态倾角：初期稳立青崖，后期踏剑凌虚，施法轻升
      const hoverY = isYujian
        ? (-20 + Math.sin(t * 2.05) * 4.2 - castCurve * 11)
        : (-castCurve * 11 - swingCurve * 1.8);

      let bodyLean = Math.sin(t * 1.25) * 0.018;
      if (slashSwing > 0) {
        if (isYujian) {
          bodyLean = swingCurve * (comboForm === 2 ? -0.085 : 0.075);
        } else if (comboForm === 0) {
          bodyLean = 0.105 * swingCurve;
        } else if (comboForm === 1) {
          bodyLean = -0.09 * swingCurve;
        } else {
          bodyLean = Math.sin(swingEase * Math.PI * 2) * 0.14;
        }
      }
      bodyLean *= (1 - castCurve * 0.82);

      // 0. 云崖清影 + 施法八卦符阵
      ctx.save();
      const shadowScale = Math.max(0.58, 1 + hoverY * 0.011);
      const footShd = ctx.createRadialGradient(baseX, baseY + 3, 2, baseX, baseY + 3, 29 * scale * shadowScale);
      footShd.addColorStop(0, `rgba(22, 28, 28, ${isYujian ? 0.24 : 0.36})`);
      footShd.addColorStop(0.65, `rgba(38, 56, 52, ${isYujian ? 0.10 : 0.16})`);
      footShd.addColorStop(1, 'rgba(38, 56, 52, 0)');
      ctx.fillStyle = footShd;
      ctx.beginPath();
      ctx.ellipse(baseX, baseY + 3, 29 * scale * shadowScale, 7.0 * scale * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (castCurve > 0.01) {
        drawCastingCircle(baseX, baseY + 2, scale, castCurve, t, castColor || jadeEdge);
      }

      // 1. 后期「御剑状态」：足下前指本命飞剑（背影脚踏其上；挥斩时剑影掠空）
      let yujianSwordInFront = false;
      let yujianSwX = baseX;
      let yujianSwY = baseY + (hoverY + 5) * scale;
      let yujianSwRot = -0.15 + Math.sin(t * 1.8) * 0.026;
      let yujianSlip = 1.0;
      let yujianSlashTrail = 0;

      if (isYujian) {
        if (slashSwing > 0.04) {
          yujianSwordInFront = true;
          const arcCenter = Math.max(-1.0, Math.min(1.0, slashTargetAngle * 0.42)) - Math.PI * 0.5;
          const arcPhase = arcCenter - 1.05 + swingEase * 2.10;
          const radiusX = (comboForm === 2 ? 64 : 58) * scale;
          const radiusY = (comboForm === 1 ? 46 : 34) * scale;
          const arcX = baseX + Math.cos(arcPhase) * radiusX * swingCurve;
          const arcY = baseY + (hoverY - 58) * scale + Math.sin(arcPhase) * radiusY * swingCurve;
          yujianSwX = yujianSwX + (arcX - yujianSwX) * swingCurve;
          yujianSwY = yujianSwY + (arcY - yujianSwY) * swingCurve;
          yujianSwRot = arcPhase + Math.PI * 0.5;
          yujianSlip = 0.28;
          yujianSlashTrail = swingCurve;
        } else if (castCurve > 0.05) {
          yujianSwY += 3 * castCurve * scale;
          yujianSwRot = -0.13 + Math.sin(t * 4.0) * 0.025;
          yujianSlip = 1.15;
        }

        if (!yujianSwordInFront) {
          drawYujianSpiritSword(yujianSwX, yujianSwY, scale * 1.06, yujianSwRot, t, cfgPalette, yujianSlip, 0);
        } else {
          ctx.save();
          const sealG = ctx.createRadialGradient(baseX, baseY + (hoverY + 4) * scale, 2, baseX, baseY + (hoverY + 4) * scale, 25 * scale);
          sealG.addColorStop(0, hexRgba('#fff9e6', 0.42 * swingCurve));
          sealG.addColorStop(0.55, hexRgba(vfxGlow, 0.28 * swingCurve));
          sealG.addColorStop(1, 'rgba(43, 107, 92, 0)');
          ctx.fillStyle = sealG;
          ctx.beginPath();
          ctx.ellipse(baseX, baseY + (hoverY + 4) * scale, 25 * scale, 6.2 * scale, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 2. 修长仙风道骨剑客背影主体
      ctx.save();
      ctx.translate(baseX, baseY + hoverY * scale);
      ctx.scale(scale, scale);
      ctx.rotate(bodyLean);

      const torsoBob = breath * 1.1 - castCurve * 1.8;
      const wind = Math.sin(t * 2.65) * 6.8 + swingCurve * 14 + (isYujian ? 6.2 : 0);
      const wind2 = Math.cos(t * 2.15) * 4.8 + swingCurve * 9.5 + (isYujian ? 4.0 : 0);
      const liftUp = castCurve * 14;

      // 2.0 仙气披帛后弧光（绕肩而起的宣白淡青霓裳长帛，先绘肩后拱弧，后绘双垂仙带）
      ctx.save();
      ctx.lineCap = 'round';
      const arcLift = Math.sin(t * 2.0) * 2.4 + castCurve * 7.5 + (isYujian ? 2.5 : 0);
      ctx.strokeStyle = 'rgba(210, 234, 226, 0.34)';
      ctx.lineWidth = 8.4;
      ctx.beginPath();
      ctx.moveTo(-16 - wind * 0.14, -77 + torsoBob);
      ctx.bezierCurveTo(-24 - wind * 0.22, -104 - arcLift + torsoBob, 24 - wind * 0.08, -104 - arcLift + torsoBob, 16 + wind2 * 0.12, -77 + torsoBob);
      ctx.stroke();

      const haloSilkG = ctx.createLinearGradient(-22, -102 + torsoBob, 22, -76 + torsoBob);
      haloSilkG.addColorStop(0, 'rgba(220, 238, 232, 0.86)');
      haloSilkG.addColorStop(0.5, 'rgba(254, 252, 246, 0.96)');
      haloSilkG.addColorStop(1, 'rgba(212, 234, 226, 0.84)');
      ctx.strokeStyle = haloSilkG;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(-16 - wind * 0.14, -77 + torsoBob);
      ctx.bezierCurveTo(-24 - wind * 0.22, -104 - arcLift + torsoBob, 24 - wind * 0.08, -104 - arcLift + torsoBob, 16 + wind2 * 0.12, -77 + torsoBob);
      ctx.stroke();
      ctx.restore();

      // 2.1 右广袖（远侧向右前方探出）：初期「持剑斜指妖潮」vs 后期「高举右剑指御剑」
      ctx.save();
      ctx.translate(11.8, -76 + torsoBob);
      let armRot;
      if (castCurve > 0.05) {
        armRot = -1.30 * castCurve + Math.sin(t * 4.8) * 0.045;
      } else if (isYujian) {
        armRot = -0.74 + Math.sin(t * 1.9) * 0.045;
        if (slashSwing > 0) {
          if (comboForm === 0) armRot = -1.32 + swingCurve * 1.82;
          else if (comboForm === 1) armRot = 0.22 - swingCurve * 1.62;
          else armRot = -1.45 + swingCurve * 2.15;
        }
      } else {
        armRot = -0.16 + Math.sin(t * 1.8) * 0.045;
        if (slashSwing > 0) {
          if (comboForm === 0) armRot = -1.42 + swingCurve * 2.40;
          else if (comboForm === 1) armRot = 0.70 - swingCurve * 2.35;
          else armRot = -1.68 + swingEase * 3.05;
        }
      }
      ctx.rotate(armRot);

      // 宣白水墨广袖（上亮下淡青墨晕）
      const sleeveRG = ctx.createLinearGradient(-2, -6, 18, 22);
      sleeveRG.addColorStop(0, '#fdfbf4');
      sleeveRG.addColorStop(0.45, '#e8f0eb');
      sleeveRG.addColorStop(0.82, '#86aba0');
      sleeveRG.addColorStop(1, '#36524d');
      ctx.fillStyle = sleeveRG;
      ctx.beginPath();
      ctx.moveTo(-2, -5);
      ctx.bezierCurveTo(9, -4, 18, 0, 22, 4.5);
      ctx.bezierCurveTo(18, 20 + wind * 0.14, 7, 25, -2, 14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(42, 66, 60, 0.22)';
      ctx.lineWidth = 0.85;
      ctx.stroke();

      if (isYujian) {
        // 御剑态：右剑指朝前方妖潮凌空指点，指尖生青玉清光
        ctx.fillStyle = '#f5e5cf';
        ctx.beginPath();
        ctx.ellipse(22.2, 4.4, 2.8, 2.0, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#f6e7d2';
        ctx.lineWidth = 2.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(24.0, 4.2);
        ctx.lineTo(31.8, 1.4);
        ctx.stroke();

        const tipR = 4.4 + Math.sin(t * 5.8) * 1.0 + swingCurve * 3.4 + castCurve * 5.0;
        const tipG = ctx.createRadialGradient(32.5, 1.2, 0.5, 32.5, 1.2, tipR * 2.3);
        tipG.addColorStop(0, '#ffffff');
        tipG.addColorStop(0.36, castCurve > 0.2 ? '#f5d278' : vfxGlow);
        tipG.addColorStop(0.72, hexRgba(jadeEdge, 0.34));
        tipG.addColorStop(1, 'rgba(125, 212, 188, 0)');
        ctx.fillStyle = tipG;
        ctx.beginPath();
        ctx.arc(32.5, 1.2, tipR * 2.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 持剑态：右手执纤长三尺灵剑，剑锋斜指右前方妖群
        ctx.fillStyle = '#f4e2ca';
        ctx.beginPath();
        ctx.arc(21.5, 4.5, 2.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(21.5, 4.5);
        ctx.rotate(castCurve > 0.1 ? 0.10 : 0.36);

        const swGlowBoost = swingCurve * 0.38 + castCurve * 0.42;
        const swAura = ctx.createRadialGradient(0, -36, 2, 0, -36, 28);
        swAura.addColorStop(0, `rgba(255, 253, 244, ${0.24 + swGlowBoost})`);
        swAura.addColorStop(0.6, hexRgba(castCurve > 0.2 ? '#f2cf72' : vfxGlow, 0.14 + swGlowBoost * 0.62));
        swAura.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = swAura;
        ctx.beginPath();
        ctx.ellipse(0, -36, 13, 36, 0, 0, Math.PI * 2);
        ctx.fill();

        const hLeftG = ctx.createLinearGradient(-4.2, -70, 0, -5);
        hLeftG.addColorStop(0, '#ffffff');
        hLeftG.addColorStop(0.65, cfgPalette.blade || '#eef5f1');
        hLeftG.addColorStop(1, '#cde0d8');
        ctx.fillStyle = hLeftG;
        ctx.beginPath();
        ctx.moveTo(0, -72); ctx.lineTo(-4.2, -54); ctx.lineTo(-3.1, -5); ctx.lineTo(0, -5);
        ctx.closePath();
        ctx.fill();

        const hRightG = ctx.createLinearGradient(0, -70, 4.2, -5);
        hRightG.addColorStop(0, '#9fc2b7');
        hRightG.addColorStop(0.6, jadeEdge);
        hRightG.addColorStop(1, '#1d3b35');
        ctx.fillStyle = hRightG;
        ctx.beginPath();
        ctx.moveTo(0, -72); ctx.lineTo(4.2, -54); ctx.lineTo(3.1, -5); ctx.lineTo(0, -5);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = `rgba(255, 253, 245, ${0.72 + swingCurve * 0.28})`;
        ctx.lineWidth = 1.15 + swingCurve * 1.3 + castCurve * 0.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -70); ctx.lineTo(0, -6);
        ctx.stroke();

        const hGuardG = ctx.createLinearGradient(-10, -7, 10, -1);
        hGuardG.addColorStop(0, '#f8e6a8');
        hGuardG.addColorStop(0.5, cfgPalette.guard || '#a87d32');
        hGuardG.addColorStop(1, '#4b3316');
        ctx.fillStyle = hGuardG;
        ctx.beginPath();
        ctx.moveTo(-10, -5); ctx.quadraticCurveTo(0, -9, 10, -5);
        ctx.lineTo(7, -1.6); ctx.quadraticCurveTo(0, -3.5, -7, -1.6);
        ctx.closePath();
        ctx.fill();

        const hHiltG = ctx.createLinearGradient(-2.4, -1.6, 2.4, -1.6);
        hHiltG.addColorStop(0, '#1e1915');
        hHiltG.addColorStop(0.5, '#594a3c');
        hHiltG.addColorStop(1, '#181411');
        ctx.fillStyle = hHiltG;
        ctx.fillRect(-2.3, -1.6, 4.6, 12.2);

        const hPomG = ctx.createRadialGradient(-0.6, 12, 0.3, 0, 12.6, 3.0);
        hPomG.addColorStop(0, '#eef7f3');
        hPomG.addColorStop(0.55, '#5fa38f');
        hPomG.addColorStop(1, '#204239');
        ctx.fillStyle = hPomG;
        ctx.beginPath(); ctx.arc(0, 12.6, 2.8, 0, Math.PI * 2); ctx.fill();

        const hs = Math.sin(t * 4.2) * 5.0 + swingCurve * 6.5;
        ctx.strokeStyle = '#6db5a0';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, 15);
        ctx.quadraticCurveTo(hs * 0.6, 22, hs * 1.2 - 2, 29);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // 2.2 左广袖（持剑态舒展蓄势 / 施法高举掐诀；御剑态绘于背腰负手）
      const leftHandBehindBack = isYujian && castCurve < 0.25;
      if (!leftHandBehindBack) {
        ctx.save();
        ctx.translate(-11.8, -76 + torsoBob);
        const leftArmRot = castCurve > 0.05
          ? (0.94 * castCurve + Math.sin(t * 5.0) * 0.045)
          : (-0.24 - swingCurve * 0.32 + breath * 0.025);
        ctx.rotate(leftArmRot);
        const sleeveLG = ctx.createLinearGradient(-18, -4, 4, 26);
        sleeveLG.addColorStop(0, '#fdfbf4');
        sleeveLG.addColorStop(0.45, '#e6efe9');
        sleeveLG.addColorStop(0.82, '#83a89d');
        sleeveLG.addColorStop(1, 'rgba(46, 72, 66, 0.82)');
        ctx.fillStyle = sleeveLG;
        ctx.beginPath();
        ctx.moveTo(2, -5);
        ctx.bezierCurveTo(-9, -2, -17, 4, -21, 9.5);
        ctx.bezierCurveTo(-17, 25 - wind * 0.18, -7, 30 - wind * 0.22, 2, 18);
        ctx.lineTo(4, 4);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(42, 66, 60, 0.22)';
        ctx.lineWidth = 0.85;
        ctx.stroke();

        ctx.fillStyle = '#f5e5cf';
        ctx.beginPath();
        ctx.ellipse(-20.8, 10.2, 3.3, 1.7, -0.32, 0, Math.PI * 2);
        ctx.fill();
        if (castCurve > 0.05 || swingCurve > 0.1) {
          const spR = 3.6 + Math.sin(t * 5.5) * 0.9 + swingCurve * 1.9 + castCurve * 4.0;
          const sg = ctx.createRadialGradient(-22.2, 9.4, 0.5, -22.2, 9.4, spR * 2.1);
          sg.addColorStop(0, '#ffffff');
          sg.addColorStop(0.4, castCurve > 0.2 ? '#f2cf72' : vfxGlow);
          sg.addColorStop(1, 'rgba(125, 212, 188, 0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(-22.2, 9.4, spR * 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 2.3 双足青墨云履（隐于修长鹤氅下摆）
      const stepL = isYujian ? -2.0 : (slashSwing > 0 ? -3.0 * swingCurve : breath * 0.35);
      const stepR = isYujian ? 2.4 : (slashSwing > 0 ? 4.4 * swingCurve : -breath * 0.35);
      const liftFootL = castCurve * 3.5;
      const liftFootR = castCurve * 4.0;
      ctx.fillStyle = '#1f2829';
      ctx.beginPath();
      ctx.ellipse(-6.5 + stepL, 0.2 - liftFootL, 4.2, 2.2, 0, 0, Math.PI * 2);
      ctx.ellipse(7.2 + stepR, 0.4 - liftFootR, 4.4, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2.4 宣白鹤氅长袍（修长仙姿：肩素宣白 -> 腰淡青竹烟 -> 下摆水墨远山渐染）
      const hemFlare = swingCurve * 5.0 + castCurve * 7.5;
      const hemL = -24 - hemFlare - wind * 0.26;
      const hemR = 24 + hemFlare - wind * 0.10;
      const hemLift = castCurve * 4.5;
      const robeGrad = ctx.createLinearGradient(0, -86 + torsoBob, 0, -2);
      robeGrad.addColorStop(0, '#fdfbf5');
      robeGrad.addColorStop(0.32, '#f2f3ec');
      robeGrad.addColorStop(0.62, '#c8ddd5');
      robeGrad.addColorStop(0.84, '#678d83');
      robeGrad.addColorStop(1, '#263a38');
      ctx.fillStyle = robeGrad;
      ctx.beginPath();
      ctx.moveTo(-11.4, -85 + torsoBob);
      ctx.lineTo(11.4, -85 + torsoBob);
      ctx.bezierCurveTo(13.6, -70 + torsoBob, 13.0, -56 + torsoBob, 12.2, -50 + torsoBob * 0.65);
      ctx.bezierCurveTo(19 + castCurve * 3, -32, 24 + castCurve * 5, -15 - hemLift * 0.5, hemR, -5 - hemLift);
      ctx.quadraticCurveTo(2, 2.2 - hemLift * 0.4, hemL, -6 - hemLift);
      ctx.bezierCurveTo(-20 - castCurve * 3, -22, -16, -36, -12.2, -50 + torsoBob * 0.65);
      ctx.bezierCurveTo(-13.0, -60 + torsoBob, -13.2, -72 + torsoBob, -11.4, -85 + torsoBob);
      ctx.closePath();
      ctx.fill();

      // 袍摆水墨远山渐染剪影（限定于鹤氅下摆）
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(26, 44, 42, 0.34)';
      ctx.beginPath();
      ctx.moveTo(hemL - 4, 4);
      ctx.lineTo(hemL - 4, -18);
      ctx.quadraticCurveTo(-14 - wind * 0.15, -28, -4 - wind * 0.12, -20);
      ctx.quadraticCurveTo(6 - wind * 0.08, -32, 16 - wind * 0.06, -19);
      ctx.lineTo(hemR + 6, -24);
      ctx.lineTo(hemR + 6, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 鹤氅外摆轻纱分片（随山风舒展的透明宣白仙氅）
      const gauzeG = ctx.createLinearGradient(-22 - wind * 0.4, -68 + torsoBob, 22, -4);
      gauzeG.addColorStop(0, 'rgba(254, 252, 246, 0.72)');
      gauzeG.addColorStop(0.55, 'rgba(210, 230, 224, 0.42)');
      gauzeG.addColorStop(1, 'rgba(72, 108, 98, 0.54)');
      ctx.fillStyle = gauzeG;
      ctx.beginPath();
      ctx.moveTo(-12.5, -83 + torsoBob);
      ctx.bezierCurveTo(-21 - wind * 0.45 - castCurve * 6, -56 - liftUp * 0.4, -30 - wind * 0.85 - castCurve * 10, -26 - liftUp * 0.7, -33 - wind * 1.0 - castCurve * 12, -6 - liftUp);
      ctx.quadraticCurveTo(-14 - wind * 0.4, 1 - liftUp * 0.4, -2 - wind * 0.14, -7 - liftUp * 0.25);
      ctx.quadraticCurveTo(10 + castCurve * 5, -1 - liftUp * 0.4, 22 + castCurve * 9 - wind * 0.15, -8 - liftUp * 0.65);
      ctx.bezierCurveTo(19 + castCurve * 5, -34 - liftUp * 0.4, 15.5, -60 + torsoBob, 12.5, -83 + torsoBob);
      ctx.quadraticCurveTo(0, -79 + torsoBob, -12.5, -83 + torsoBob);
      ctx.closePath();
      ctx.fill();

      // 鹤氅浅墨脊缝与下摆细边
      ctx.strokeStyle = 'rgba(34, 54, 50, 0.20)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(0, -50 + torsoBob * 0.6);
      ctx.quadraticCurveTo(-1.2 - wind * 0.08, -26, -2.5 - wind * 0.18, -4 - hemLift * 0.35);
      ctx.stroke();

      // 2.5 背后斜负古朴长剑鞘（先于长发与披帛绘制，层次清朗）
      ctx.save();
      ctx.translate(0.5, -63 + torsoBob * 0.8);
      ctx.rotate(-0.64);
      const sheathG = ctx.createLinearGradient(-2.6, -34, 2.6, 28);
      sheathG.addColorStop(0, '#464e4d');
      sheathG.addColorStop(0.5, '#252b2c');
      sheathG.addColorStop(1, '#161a1b');
      ctx.fillStyle = sheathG;
      ctx.beginPath();
      ctx.roundRect(-2.4, -34, 4.8, 60, 2);
      ctx.fill();
      ctx.fillStyle = '#c8a662';
      ctx.fillRect(-2.7, -28, 5.4, 2.2);
      ctx.fillRect(-2.7, -5, 5.4, 2.2);
      ctx.fillRect(-2.7, 17, 5.4, 2.2);
      ctx.restore();

      // 2.6 束腰墨青绸带 + 垂落双绦 + 温润青玉佩与细朱穗
      const sashY = torsoBob * 0.65;
      const sashG = ctx.createLinearGradient(-13, -55 + sashY, 13, -49 + sashY);
      sashG.addColorStop(0, '#3e625b');
      sashG.addColorStop(0.5, '#213633');
      sashG.addColorStop(1, '#365650');
      ctx.fillStyle = sashG;
      ctx.beginPath();
      ctx.moveTo(-12.6, -55.2 + sashY);
      ctx.quadraticCurveTo(0, -53.6 + sashY, 12.6, -55.2 + sashY);
      ctx.lineTo(13.0, -49.2 + sashY);
      ctx.quadraticCurveTo(0, -47.6 + sashY, -13.0, -49.2 + sashY);
      ctx.closePath();
      ctx.fill();

      const tailSway = Math.sin(t * 2.9 + 0.6) * 4.6 + swingCurve * 7.0 + castCurve * 6;
      const tailG = ctx.createLinearGradient(0, -49 + sashY, -9 - tailSway, -10);
      tailG.addColorStop(0, '#2e594f');
      tailG.addColorStop(0.65, '#4c7c6f');
      tailG.addColorStop(1, 'rgba(76, 124, 111, 0.14)');
      ctx.fillStyle = tailG;
      ctx.beginPath();
      ctx.moveTo(-4, -49 + sashY);
      ctx.lineTo(1.5, -49 + sashY);
      ctx.quadraticCurveTo(-3 - tailSway * 0.55, -29 - castCurve * 5, -8 - tailSway, -11 - castCurve * 11);
      ctx.quadraticCurveTo(-11 - tailSway * 0.65, -28 - castCurve * 4, -4, -49 + sashY);
      ctx.closePath();
      ctx.fill();

      // 玉佩 + 轻朱络子点缀
      ctx.strokeStyle = '#7cd2b8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(-9.8, -48.2 + sashY, 2.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#a83c30';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-9.8, -45.4 + sashY);
      ctx.quadraticCurveTo(-11.2 - tailSway * 0.3, -37 + sashY, -12.6 - tailSway * 0.5, -30 + sashY);
      ctx.stroke();

      // 素雅青岚云肩（浅竹青描银，轻盈不压肩）
      const mantleG = ctx.createLinearGradient(-16, -86 + torsoBob, 16, -71 + torsoBob);
      mantleG.addColorStop(0, '#e9f2ee');
      mantleG.addColorStop(0.55, '#bdd4cb');
      mantleG.addColorStop(1, '#799d92');
      ctx.fillStyle = mantleG;
      ctx.beginPath();
      ctx.moveTo(-9.5, -86 + torsoBob);
      ctx.quadraticCurveTo(0, -83.5 + torsoBob, 9.5, -86 + torsoBob);
      ctx.bezierCurveTo(17.5, -83 + torsoBob, 19.5, -76 + torsoBob, 16.5, -71 + torsoBob);
      ctx.quadraticCurveTo(8, -68 + torsoBob, 0, -66.5 + torsoBob);
      ctx.quadraticCurveTo(-8, -68 + torsoBob, -16.5, -71 + torsoBob);
      ctx.bezierCurveTo(-19.5, -76 + torsoBob, -17.5, -83 + torsoBob, -9.5, -86 + torsoBob);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(54, 86, 78, 0.34)';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // 御剑态左手负于后腰（广袖优雅折于腰际）
      if (leftHandBehindBack) {
        ctx.save();
        ctx.translate(-10.5, -57 + torsoBob * 0.7);
        const backSlG = ctx.createLinearGradient(-6, -12, 12, 8);
        backSlG.addColorStop(0, '#fcfaf2');
        backSlG.addColorStop(0.55, '#c6dcd4');
        backSlG.addColorStop(1, '#5d8378');
        ctx.fillStyle = backSlG;
        ctx.beginPath();
        ctx.moveTo(-4, -15);
        ctx.quadraticCurveTo(-8, -2, -2, 6);
        ctx.quadraticCurveTo(5.5, 9, 12.2, 3.2);
        ctx.quadraticCurveTo(7.5, -4, 1.5, -4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f5e4cd';
        ctx.beginPath();
        ctx.ellipse(12.8, 3.4, 3.0, 1.8, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 2.7 飘逸仙气披帛双垂仙带（左/右两股素白淡青仙帛迎风舒卷）
      ctx.save();
      ctx.lineCap = 'round';
      const silkLY = -36 + Math.sin(t * 3.4) * 7 - castCurve * 26;
      const silkRY = -42 + Math.cos(t * 3.1) * 6 - castCurve * 22;
      // 左侧长披帛柔晕 + 素白主带
      ctx.strokeStyle = 'rgba(206, 232, 224, 0.32)';
      ctx.lineWidth = 7.4;
      ctx.beginPath();
      ctx.moveTo(-15.5, -77 + torsoBob);
      ctx.bezierCurveTo(-30 - wind * 0.55, -70 - castCurve * 12, -44 - wind * 0.95, -52 - castCurve * 18, -56 - wind * 1.15 + castCurve * 8, silkLY);
      ctx.stroke();

      const silkLG = ctx.createLinearGradient(-15, -77, -56 - wind, silkLY);
      silkLG.addColorStop(0, 'rgba(254, 252, 246, 0.96)');
      silkLG.addColorStop(0.55, 'rgba(218, 238, 231, 0.86)');
      silkLG.addColorStop(1, 'rgba(146, 198, 184, 0.22)');
      ctx.strokeStyle = silkLG;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-15.5, -77 + torsoBob);
      ctx.bezierCurveTo(-30 - wind * 0.55, -70 - castCurve * 12, -44 - wind * 0.95, -52 - castCurve * 18, -56 - wind * 1.15 + castCurve * 8, silkLY);
      ctx.stroke();

      // 右侧长披帛柔晕 + 素白淡青主带
      ctx.strokeStyle = 'rgba(206, 232, 224, 0.28)';
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.moveTo(15.5, -77 + torsoBob);
      ctx.bezierCurveTo(28 + wind2 * 0.35, -72 - castCurve * 10, 38 + wind2 * 0.65, -56 - castCurve * 16, 48 + wind2 * 0.85, silkRY);
      ctx.stroke();

      const silkRG = ctx.createLinearGradient(15, -77, 48 + wind2, silkRY);
      silkRG.addColorStop(0, 'rgba(254, 252, 246, 0.94)');
      silkRG.addColorStop(0.55, 'rgba(206, 232, 224, 0.82)');
      silkRG.addColorStop(1, 'rgba(136, 192, 178, 0.18)');
      ctx.strokeStyle = silkRG;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(15.5, -77 + torsoBob);
      ctx.bezierCurveTo(28 + wind2 * 0.35, -72 - castCurve * 10, 38 + wind2 * 0.65, -56 - castCurve * 16, 48 + wind2 * 0.85, silkRY);
      ctx.stroke();
      ctx.restore();

      // 2.8 背影头部与青丝垂腰（绝不绘制正面五官，修长颈领 + 倾泻过腰的浓墨长发）
      ctx.fillStyle = '#e7efe9';
      ctx.beginPath();
      ctx.roundRect(-4.6, -90.5 + torsoBob, 9.2, 6.2, 2.2);
      ctx.fill();

      // 后脑浓墨秀发基座
      const backHeadG = ctx.createRadialGradient(-1.8, -97.5 + torsoBob, 1.4, 0, -95.5 + torsoBob, 10.6);
      backHeadG.addColorStop(0, '#3a4046');
      backHeadG.addColorStop(0.52, '#1a1d22');
      backHeadG.addColorStop(1, '#0e1014');
      ctx.fillStyle = backHeadG;
      ctx.beginPath();
      ctx.ellipse(0, -95.5 + torsoBob, 8.2, 8.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // 青丝垂腰：多层如瀑墨发从后脑倾泻至腰际随风飘拂
      const hairBackG = ctx.createLinearGradient(0, -93 + torsoBob, -8 - wind * 0.4, -40 + torsoBob);
      hairBackG.addColorStop(0, '#23282e');
      hairBackG.addColorStop(0.52, '#14171c');
      hairBackG.addColorStop(1, 'rgba(16, 19, 24, 0.84)');
      ctx.fillStyle = hairBackG;
      ctx.beginPath();
      ctx.moveTo(-7.2, -92 + torsoBob);
      ctx.bezierCurveTo(-12.5 - wind * 0.32, -76 + torsoBob, -14.5 - wind * 0.56, -58 + torsoBob, -11.5 - wind * 0.72, -41 + torsoBob - castCurve * 12);
      ctx.quadraticCurveTo(-4.5 - wind * 0.35, -49 + torsoBob, -1.2 - wind * 0.42, -37 + torsoBob - castCurve * 11);
      ctx.quadraticCurveTo(4.2 - wind * 0.22, -48 + torsoBob, 9.2 - wind * 0.32, -43 + torsoBob - castCurve * 9);
      ctx.bezierCurveTo(10.2 - wind * 0.14, -62 + torsoBob, 8.4, -78 + torsoBob, 7.2, -92 + torsoBob);
      ctx.closePath();
      ctx.fill();

      // 发丝清冷高光缕
      ctx.strokeStyle = 'rgba(194, 214, 210, 0.22)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-3.2, -90 + torsoBob);
      ctx.bezierCurveTo(-6.5 - wind * 0.26, -72 + torsoBob, -7.5 - wind * 0.45, -56 + torsoBob, -5.0 - wind * 0.52, -44 + torsoBob);
      ctx.moveTo(2.4, -90 + torsoBob);
      ctx.bezierCurveTo(4.2 - wind * 0.14, -73 + torsoBob, 4.6 - wind * 0.26, -58 + torsoBob, 3.0 - wind * 0.30, -47 + torsoBob);
      ctx.stroke();

      if (cfgRealmStage <= 1 && !isYujian) {
        // 阶段 0-1：宽檐青竹斗笠 + 素白轻纱系带垂落背肩
        ctx.save();
        ctx.translate(0, -101 + torsoBob);
        ctx.rotate(-0.055);

        const veilSway = Math.sin(t * 2.8) * 4.5 + wind * 0.30;
        // 斗笠轻纱系带
        ctx.strokeStyle = 'rgba(248, 246, 238, 0.78)';
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-7, 5);
        ctx.quadraticCurveTo(-13 - veilSway * 0.5, 19, -18 - veilSway * 0.9, 34 - castCurve * 8);
        ctx.moveTo(7, 5);
        ctx.quadraticCurveTo(10 - veilSway * 0.3, 18, 6 - veilSway * 0.55, 31 - castCurve * 7);
        ctx.stroke();

        // 斗笠微霭薄纱
        const veilG = ctx.createLinearGradient(0, 2, -veilSway * 0.4, 22 - castCurve * 8);
        veilG.addColorStop(0, 'rgba(248, 245, 236, 0.32)');
        veilG.addColorStop(0.65, 'rgba(206, 224, 218, 0.14)');
        veilG.addColorStop(1, 'rgba(206, 224, 218, 0)');
        ctx.fillStyle = veilG;
        ctx.beginPath();
        ctx.moveTo(-25, 3);
        ctx.quadraticCurveTo(-22 - veilSway * 0.55, 15 - castCurve * 5, -16 - veilSway, 22 - castCurve * 9);
        ctx.quadraticCurveTo(0 - veilSway * 0.35, 25 - castCurve * 8, 16 - veilSway * 0.55, 20 - castCurve * 7);
        ctx.quadraticCurveTo(22 - veilSway * 0.25, 13 - castCurve * 4, 25, 3);
        ctx.closePath();
        ctx.fill();

        // 笠底暗影
        const underG = ctx.createRadialGradient(0, 4.2, 3, 0, 4.2, 33);
        underG.addColorStop(0, '#181a18');
        underG.addColorStop(0.68, '#2d332c');
        underG.addColorStop(1, '#4d584b');
        ctx.fillStyle = underG;
        ctx.beginPath();
        ctx.ellipse(0, 4.2, 33.0, 6.4, 0, 0, Math.PI * 2);
        ctx.fill();

        // 青竹斗笠主面（淡竹青与温润竹编色）
        const hatGrad = ctx.createLinearGradient(-34, -8, 32, 5);
        hatGrad.addColorStop(0, '#e5e3cf');
        hatGrad.addColorStop(0.32, '#b8bfa0');
        hatGrad.addColorStop(0.66, '#718069');
        hatGrad.addColorStop(0.92, '#3d4a3f');
        hatGrad.addColorStop(1, '#242e28');
        ctx.fillStyle = hatGrad;
        ctx.beginPath();
        ctx.moveTo(-35.5, 3.0);
        ctx.quadraticCurveTo(-15, -10.4, 0, -14.8);
        ctx.quadraticCurveTo(15, -10.4, 35.5, 3.0);
        ctx.quadraticCurveTo(0, 8.8, -35.5, 3.0);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(42, 54, 44, 0.26)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(-23, -1.6); ctx.quadraticCurveTo(0, 3.2, 23, -1.6);
        ctx.moveTo(-12.5, -7.0); ctx.quadraticCurveTo(0, -3.6, 12.5, -7.0);
        ctx.stroke();

        ctx.fillStyle = '#334036';
        ctx.beginPath();
        ctx.arc(0, -14.4, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        // 阶段 2+ / 御剑：白玉莲冠 + 温润青玉横簪 + 高束墨发顶髻
        // 高发髻
        ctx.fillStyle = '#14171c';
        ctx.beginPath();
        ctx.ellipse(0, -106.5 + torsoBob, 4.2, 4.8, 0, 0, Math.PI * 2);
        ctx.fill();

        // 白玉莲冠（三瓣温润羊脂白玉莲瓣托髻）
        const lotusG = ctx.createLinearGradient(-6, -110 + torsoBob, 6, -101 + torsoBob);
        lotusG.addColorStop(0, '#ffffff');
        lotusG.addColorStop(0.55, '#eef5f0');
        lotusG.addColorStop(1, '#bdd6cb');
        ctx.fillStyle = lotusG;
        ctx.strokeStyle = 'rgba(45, 76, 68, 0.42)';
        ctx.lineWidth = 0.85;
        // 左莲瓣
        ctx.beginPath();
        ctx.moveTo(-1.2, -101.5 + torsoBob);
        ctx.quadraticCurveTo(-8.2, -105.0 + torsoBob, -5.6, -110.2 + torsoBob);
        ctx.quadraticCurveTo(-1.8, -107.8 + torsoBob, -1.2, -101.5 + torsoBob);
        ctx.fill(); ctx.stroke();
        // 右莲瓣
        ctx.beginPath();
        ctx.moveTo(1.2, -101.5 + torsoBob);
        ctx.quadraticCurveTo(8.2, -105.0 + torsoBob, 5.6, -110.2 + torsoBob);
        ctx.quadraticCurveTo(1.8, -107.8 + torsoBob, 1.2, -101.5 + torsoBob);
        ctx.fill(); ctx.stroke();
        // 中央主玉莲瓣
        ctx.beginPath();
        ctx.moveTo(-3.4, -101.5 + torsoBob);
        ctx.quadraticCurveTo(0, -112.4 + torsoBob, 3.4, -101.5 + torsoBob);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // 横贯白玉莲冠的纤长青玉簪 + 玉珠簪首
        ctx.strokeStyle = '#7cd2b8';
        ctx.lineWidth = 1.9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-13.5, -105.0 + torsoBob);
        ctx.lineTo(13.5, -106.8 + torsoBob);
        ctx.stroke();
        ctx.fillStyle = '#fdfbf4';
        ctx.strokeStyle = '#2b6b5c';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(13.8, -106.8 + torsoBob, 2.2, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }

      ctx.restore();

      // 3. 若御剑态正处于挥斩离足期，在主角前方绘出掠空斩妖本命灵剑
      if (isYujian && yujianSwordInFront) {
        drawYujianSpiritSword(yujianSwX, yujianSwY, scale * 1.06, yujianSwRot, t, cfgPalette, yujianSlip, yujianSlashTrail);
      }
    }

    // 保留函数名兼容：人剑合一 / 御剑阶段同样常驻渲染剑客本体踏剑御空，绝不隐藏主角
    function drawIncarnateHeroSword(hc, t) {
      drawInkSwordsman(hc, t);
    }

    // 风格化多层泼墨妖魅剪影（烟雾墨韵 + 体积明暗 + 朱砂炽瞳，彻底消除扁平卡通描边）
    function drawInkDemon(mob, hc, t) {
      const hop = Math.abs(Math.sin(mob.bob)) * (mob.special === 'treasure' ? 6.5 : 3.6);
      const drawY = mob.y - hop;
      const r = mob.size * 0.50;
      const facing = mob.x > hc.x ? -1 : 1;
      const isTreasure = mob.special === 'treasure';
      const isShield = mob.special === 'shield' && mob.shieldHp > 0;
      const isSplit = mob.special === 'split';

      ctx.save();

      // 1. 脚下泼墨柔散影
      const shdG = ctx.createRadialGradient(mob.x, mob.y + r * 0.82, 1, mob.x, mob.y + r * 0.82, r * 1.05);
      shdG.addColorStop(0, mob.elite ? 'rgba(136, 36, 28, 0.38)' : 'rgba(18, 16, 15, 0.36)');
      shdG.addColorStop(1, 'rgba(18, 16, 15, 0)');
      ctx.fillStyle = shdG;
      ctx.beginPath();
      ctx.ellipse(mob.x, mob.y + r * 0.82, r * 1.05, r * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. 周身泼墨煞气雾团与特殊异兽写意灵晕
      const auraCol = isTreasure ? '#e8b948' : isSplit ? '#9456d8' : (mob.elite || isShield) ? '#c83e2e' : '#3a4242';
      const auraG = ctx.createRadialGradient(mob.x, drawY, r * 0.25, mob.x, drawY, r * 1.68);
      auraG.addColorStop(0, hexRgba(auraCol, isTreasure || isSplit || mob.elite ? 0.34 : 0.20));
      auraG.addColorStop(0.6, hexRgba(auraCol, 0.11));
      auraG.addColorStop(1, hexRgba(auraCol, 0));
      ctx.fillStyle = auraG;
      ctx.beginPath();
      ctx.arc(mob.x, drawY, r * 1.68, 0, Math.PI * 2);
      ctx.fill();

      if (isTreasure) {
        // 头顶 3D 鎏金旋转古铜钱（受光金属质感）
        ctx.save();
        ctx.translate(mob.x, drawY - r * 1.42);
        const spinX = Math.cos(t * 3.8 + mob.bob);
        ctx.scale(Math.abs(spinX) * 0.65 + 0.35, 1);
        const coinG = ctx.createRadialGradient(-2, -2, 0.6, 0, 0, 6.8);
        coinG.addColorStop(0, '#fff7cc');
        coinG.addColorStop(0.55, '#e2b242');
        coinG.addColorStop(1, '#7a5214');
        ctx.fillStyle = coinG;
        ctx.beginPath();
        ctx.arc(0, 0, 6.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3b2408';
        ctx.fillRect(-1.8, -1.8, 3.6, 3.6);
        ctx.restore();
      } else if (isSplit) {
        // 裂魂紫雾双旋游丝
        ctx.save();
        ctx.translate(mob.x, drawY);
        ctx.rotate(t * 1.8);
        ctx.lineCap = 'round';
        for (let s = 0; s < 2; s++) {
          ctx.rotate(Math.PI);
          ctx.strokeStyle = 'rgba(182, 126, 245, 0.52)';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.24, 0.15, Math.PI * 0.85);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. 妖物多层泼墨烟躯本体（体积三阶明暗 + 袅袅上升黑烟 + 底部消散残雾）
      ctx.save();
      ctx.translate(mob.x, drawY);
      ctx.scale(facing, 1);

      const flash = mob.hitFlash > 0.25;
      const wispSway = Math.sin(t * 3.6 + mob.bob) * r * 0.22;

      // 升腾墨雾触须（背后 2 缕柔和泼墨烟）
      for (let wIdx = 0; wIdx < 2; wIdx++) {
        const ox = (wIdx === 0 ? -0.45 : 0.22) * r;
        const wG = ctx.createLinearGradient(ox, 0, ox - wispSway, -r * 1.48);
        wG.addColorStop(0, flash ? 'rgba(255, 242, 214, 0.65)' : hexRgba(auraCol, 0.48));
        wG.addColorStop(0.55, flash ? 'rgba(255, 242, 214, 0.22)' : 'rgba(22, 16, 20, 0.28)');
        wG.addColorStop(1, 'rgba(22, 16, 20, 0)');
        ctx.fillStyle = wG;
        ctx.beginPath();
        ctx.moveTo(ox - r * 0.26, r * 0.1);
        ctx.bezierCurveTo(ox - r * 0.35, -r * 0.65, ox - wispSway, -r * 1.05, ox - wispSway * 1.2, -r * 1.48);
        ctx.bezierCurveTo(ox + r * 0.25 - wispSway * 0.5, -r * 0.95, ox + r * 0.32, -r * 0.45, ox + r * 0.22, r * 0.1);
        ctx.closePath();
        ctx.fill();
      }

      // 外层飘散残破墨雾下摆（向下柔和消融，无生硬线条）
      const veilG = ctx.createLinearGradient(0, -r * 0.85, 0, r * 0.98);
      if (flash) {
        veilG.addColorStop(0, '#fff4dc');
        veilG.addColorStop(0.7, 'rgba(248, 224, 184, 0.55)');
        veilG.addColorStop(1, 'rgba(248, 224, 184, 0)');
      } else {
        const topTint = isTreasure ? '#694a1c' : isSplit ? '#3e235c' : mob.elite ? '#4c1b1c' : '#2f2d2c';
        const midTint = isTreasure ? '#3b2810' : isSplit ? '#211333' : mob.elite ? '#210e10' : '#191819';
        veilG.addColorStop(0, topTint);
        veilG.addColorStop(0.62, midTint);
        veilG.addColorStop(1, 'rgba(20, 16, 18, 0)');
      }
      ctx.fillStyle = veilG;
      ctx.beginPath();
      ctx.moveTo(-r * 0.08, -r * 1.02);
      ctx.bezierCurveTo(r * 0.88, -r * 0.72, r * 1.04, r * 0.12, r * 0.86 + wispSway * 0.3, r * 0.92);
      ctx.quadraticCurveTo(r * 0.40, r * 0.52, r * 0.08, r * 0.98);
      ctx.quadraticCurveTo(-r * 0.30, r * 0.56, -r * 0.88 + wispSway * 0.3, r * 0.88);
      ctx.bezierCurveTo(-r * 1.02, r * 0.06, -r * 0.86, -r * 0.68, -r * 0.08, -r * 1.02);
      ctx.closePath();
      ctx.fill();

      // 内层体积受光浓墨核心躯干（左上微光边缘 + 深墨中心）
      const coreG = ctx.createRadialGradient(-r * 0.24, -r * 0.36, r * 0.08, 0, 0, r * 0.95);
      if (flash) {
        coreG.addColorStop(0, '#ffffff');
        coreG.addColorStop(1, '#f0d2a0');
      } else if (isTreasure) {
        coreG.addColorStop(0, '#b88832');
        coreG.addColorStop(0.45, '#523814');
        coreG.addColorStop(1, '#241708');
      } else if (isSplit) {
        coreG.addColorStop(0, '#7848b0');
        coreG.addColorStop(0.48, '#2d1a45');
        coreG.addColorStop(1, '#140b21');
      } else if (mob.elite) {
        coreG.addColorStop(0, '#852a24');
        coreG.addColorStop(0.45, '#2b1214');
        coreG.addColorStop(1, '#12080a');
      } else {
        coreG.addColorStop(0, '#4f4d4a');
        coreG.addColorStop(0.46, '#222021');
        coreG.addColorStop(1, '#121113');
      }
      ctx.fillStyle = coreG;
      ctx.beginPath();
      ctx.moveTo(-r * 0.05, -r * 0.92);
      ctx.bezierCurveTo(r * 0.72, -r * 0.62, r * 0.78, r * 0.14, r * 0.52, r * 0.56);
      ctx.quadraticCurveTo(0, r * 0.74, -r * 0.56, r * 0.52);
      ctx.bezierCurveTo(-r * 0.78, r * 0.08, -r * 0.72, -r * 0.58, -r * 0.05, -r * 0.92);
      ctx.closePath();
      ctx.fill();

      // 4. 立体雕塑渐变弯角（受光尖端 + 深暗角根）
      const hornTipCol = isTreasure ? '#ffe078' : isSplit ? '#cf9cff' : '#eb523c';
      for (const side of [-1, 1]) {
        const hg = ctx.createLinearGradient(side * r * 0.26, -r * 0.75, side * r * 0.62, -r * 1.48);
        hg.addColorStop(0, '#1a0e10');
        hg.addColorStop(0.55, isTreasure ? '#b88224' : isSplit ? '#763eb0' : '#9c2820');
        hg.addColorStop(1, hornTipCol);
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.moveTo(side * r * 0.22, -r * 0.76);
        ctx.quadraticCurveTo(side * r * 0.76, -r * 1.06, side * r * 0.54, -r * 1.48);
        ctx.quadraticCurveTo(side * r * 0.52, -r * 1.05, side * r * 0.42, -r * 0.68);
        ctx.closePath();
        ctx.fill();
      }

      // 5. 猩红 / 琥珀 / 紫电发光妖瞳（体积辉光 + 炽白瞳芯）
      const eyeCol = isTreasure ? '#ffe26a' : isSplit ? '#d69eff' : (mob.elite ? '#ff4a34' : '#ff8c38');
      for (const ex of [r * 0.14, r * 0.48]) {
        const ey = ex === r * 0.14 ? -r * 0.28 : -r * 0.24;
        const eg = ctx.createRadialGradient(ex, ey, 0.4, ex, ey, r * 0.34);
        eg.addColorStop(0, hexRgba(eyeCol, 0.85));
        eg.addColorStop(0.55, hexRgba(eyeCol, 0.28));
        eg.addColorStop(1, hexRgba(eyeCol, 0));
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(ex, ey, r * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = eyeCol;
      ctx.beginPath();
      ctx.ellipse(r * 0.14, -r * 0.28, r * 0.17, r * 0.10, -0.22, 0, Math.PI * 2);
      ctx.ellipse(r * 0.48, -r * 0.24, r * 0.15, r * 0.09, 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff9e6';
      ctx.beginPath();
      ctx.ellipse(r * 0.14, -r * 0.29, r * 0.07, r * 0.04, -0.22, 0, Math.PI * 2);
      ctx.ellipse(r * 0.48, -r * 0.25, r * 0.06, r * 0.035, 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 玄甲朱盾半透明水墨护罩（前景柔光屏障，无生硬线条）
      if (isShield) {
        ctx.save();
        ctx.translate(mob.x, drawY);
        ctx.rotate(t * 1.15);
        const sScale = 1 + mob.shieldFlash * 0.15;
        ctx.scale(sScale, sScale);
        const shFill = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, r * 1.48);
        shFill.addColorStop(0, 'rgba(218, 68, 52, 0.04)');
        shFill.addColorStop(0.75, mob.shieldFlash > 0.2 ? 'rgba(255, 244, 210, 0.45)' : 'rgba(218, 68, 52, 0.26)');
        shFill.addColorStop(1, 'rgba(218, 68, 52, 0)');
        ctx.fillStyle = shFill;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI * 2 * k) / 6;
          const sx = Math.cos(a) * r * 1.45;
          const sy = Math.sin(a) * r * 1.45;
          if (k === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = mob.shieldFlash > 0.2 ? 'rgba(255, 248, 224, 0.92)' : 'rgba(232, 86, 62, 0.68)';
        ctx.lineWidth = 1.9;
        ctx.stroke();
        ctx.restore();
      }

      // 迷你血条（受损、精英或特殊妖物显示）
      if (mob.hp < mob.maxHp || mob.elite || mob.special !== 'normal') {
        const bw = mob.size * 0.96;
        const bx = mob.x - bw * 0.5;
        const by = drawY - r * 1.66;
        const pct = Math.max(0, Math.min(1, mob.hp / mob.maxHp));
        ctx.fillStyle = 'rgba(20, 18, 15, 0.42)';
        ctx.fillRect(bx, by, bw, 3.0);
        ctx.fillStyle = isTreasure ? '#e2b552' : (mob.elite || mob.special === 'shield') ? '#c84839' : '#2b6b5c';
        ctx.fillRect(bx, by, bw * pct, 3.0);
      }

      ctx.restore();
    }

    function loop(nowMs) {
      rafId = root.requestAnimationFrame(loop);
      if (!ctx || document.hidden || (typeof state !== 'undefined' && state.tab !== 'dao')) {
        lastFrameMs = 0;
        return;
      }
      const now = typeof nowMs === 'number' ? nowMs : performance.now();
      const dt = lastFrameMs ? Math.min(0.05, Math.max(0.008, (now - lastFrameMs) / 1000)) : 0.0167;
      lastFrameMs = now;
      clockTime += dt;
      const dtNorm = dt * 60;

      // 危机氛围与受击/挥剑状态衰减
      const dangerTarget = (cfgBossMode || cfgTrialMode) ? 1 : 0;
      dangerLerp += (dangerTarget - dangerLerp) * Math.min(1, dt * 3.5);
      if (arrayPulse > 0) arrayPulse = Math.max(0, arrayPulse - 0.032 * dtNorm);
      if (slashSwing > 0) slashSwing = Math.max(0, slashSwing - 0.092 * dtNorm);
      if (castTimer > 0) castTimer = Math.max(0, castTimer - dt);
      if (embryoStrikeT > 0) embryoStrikeT = Math.max(0, embryoStrikeT - 0.07 * dtNorm);
      if (shakeAmt > 0.05) shakeAmt *= Math.pow(0.82, dtNorm);
      else shakeAmt = 0;

      ctx.save();
      if(swordArts)ctx.translate(swordArts.kick.x*3.8,swordArts.kick.y*3.8);
      if (shakeAmt > 0.05) {
        ctx.translate((Math.random() - 0.5) * shakeAmt, (Math.random() - 0.5) * shakeAmt);
      }

      const hc = heroCenter();

      // 0. 宣纸旭日天幕 + 三层水墨青绿剑峰云海 + 试剑断崖八卦阵 + 两侧修竹 + 妖王剪影
      drawInkSky(dangerLerp, clockTime);
      drawInkMountains(dangerLerp, clockTime);
      drawBossSilhouette(hc, clockTime);
      drawSwordCliffAndArray(hc, dangerLerp, clockTime);
      drawInkBambooEdge(dangerLerp, clockTime);

      // 持续补充妖潮（无尽试炼模式下同屏上限 14 只且刷新速度翻倍）
      const desired = cfgBossMode ? 4 : cfgTrialMode ? 14 : 9;
      const spawnThresh = cfgTrialMode ? 6 : 12;
      if (horde.length < desired) {
        spawnCooldown += dtNorm;
        if (spawnCooldown >= spawnThresh) {
          spawnCooldown = 0;
          spawnHordeMob(false);
        }
      }

      // 1. 宣纸灵气微粒（上升）
      for (const m of motes) {
        m.x += m.vx * dtNorm;
        m.y += m.vy * dtNorm;
        if (m.y < -6) { m.y = h + 6; m.x = Math.random() * w; }
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = dangerLerp > 0.45
          ? `rgba(242, 134, 78, ${m.a + 0.14})`
          : (m.gold ? `rgba(186, 138, 46, ${m.a})` : `rgba(43, 107, 92, ${m.a})`);
        ctx.fill();
      }

      // 2. 中央主角始终可见（初期「持剑状态」/ 后期「御剑踏剑」，绝不在高阶隐藏剑客本体，亦无常驻左右悬浮道友剑）
      drawInkSwordsman(hc, clockTime);

      // 4. 同屏风格化水墨妖潮实体（奔涌包抄 + 太虚定身/青莲减速 + 血条 + 受击闪白击退）
      if (partyFreezeFrames > 0) partyFreezeFrames = Math.max(0, partyFreezeFrames - dtNorm);
      if (mobSlowFrames > 0) mobSlowFrames = Math.max(0, mobSlowFrames - dtNorm);
      const moveMult = partyFreezeFrames > 0 ? 0.12 : mobSlowFrames > 0 ? 0.45 : 1.0;
      for (const mob of horde) {
        mob.bob += 0.14 * moveMult * dtNorm;
        if (mob.special === 'treasure') {
          mob.x += (mob.scurryDir || 1) * mob.speed * moveMult * dtNorm;
          mob.y += Math.sin(clockTime * 3.0 + mob.bob) * 0.45 * moveMult * dtNorm;
          if (mob.x > w - 26) mob.scurryDir = -1;
          else if (mob.x < 26) mob.scurryDir = 1;
          mob.y = Math.max(h * 0.28, Math.min(h * 0.66, mob.y));
        } else {
          const dx = hc.x - mob.x;
          const dy = hc.y - mob.y;
          const dist = Math.max(1, Math.hypot(dx, dy));
          const minRing = mob.elite ? 68 : 56;
          if (dist > minRing) {
            mob.x += (dx / dist) * mob.speed * moveMult * dtNorm;
            mob.y += (dy / dist) * mob.speed * moveMult * dtNorm;
          } else {
            mob.x += (-dy / dist) * 0.34 * moveMult * dtNorm;
            mob.y += (dx / dist) * 0.26 * moveMult * dtNorm;
          }
        }
        mob.x += mob.knockVx * dtNorm;
        mob.y += mob.knockVy * dtNorm;
        const damp = Math.pow(0.80, dtNorm);
        mob.knockVx *= damp;
        mob.knockVy *= damp;
        if (mob.hitFlash > 0) mob.hitFlash = Math.max(0, mob.hitFlash - 0.12 * dtNorm);
        if (mob.shieldFlash > 0) mob.shieldFlash = Math.max(0, mob.shieldFlash - 0.12 * dtNorm);

        if (lockedMobId && mob.id === lockedMobId) {
          const lr = (mob.size || 26) * 0.78;
          const pulse = 1 + Math.sin(clockTime * 5.2) * 0.08;
          ctx.save();
          ctx.translate(mob.x, mob.y + 4);
          ctx.scale(pulse, pulse * 0.62);
          ctx.rotate(clockTime * 1.4);
          ctx.strokeStyle = 'rgba(216, 67, 46, 0.90)';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(0, 0, lr * 1.12, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(242, 194, 75, 0.94)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.arc(0, 0, lr * 0.80, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          for (let tk = 0; tk < 4; tk++) {
            const ta = (Math.PI * 0.5) * tk;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ta) * lr * 0.95, Math.sin(ta) * lr * 0.95);
            ctx.lineTo(Math.cos(ta) * lr * 1.32, Math.sin(ta) * lr * 1.32);
            ctx.stroke();
          }
          ctx.restore();
        }
        drawInkDemon(mob, hc, clockTime);
      }

      // 5. 灵珠/灵金自动磁吸飞入主角
      for (let i = orbs.length - 1; i >= 0; i--) {
        const o = orbs[i];
        if (o.delay > 0) {
          o.delay -= dtNorm;
          o.x += o.vx * dtNorm;
          o.y += o.vy * dtNorm;
          const od = Math.pow(0.90, dtNorm);
          o.vx *= od;
          o.vy *= od;
        } else {
          const dx = hc.x - o.x;
          const dy = hc.y - o.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 14) {
            orbs.splice(i, 1);
            continue;
          }
          const sp = Math.min(11, 4.5 + (140 / Math.max(20, dist))) * dtNorm;
          o.x += (dx / dist) * sp;
          o.y += (dy / dist) * sp;
        }
        ctx.save();
        ctx.fillStyle = o.c;
        ctx.shadowColor = o.c;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fffdf8';
        ctx.beginPath();
        ctx.arc(o.x - 0.8, o.y - 0.8, o.r * 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 6. 以身化剑 · 穿刺剑虹流光 + 道友瞬影书法剑光
      drawAllyStrikes(dtNorm);
      for (let i = streaks.length - 1; i >= 0; i--) {
        const st = streaks[i];
        st.life -= 0.085 * dtNorm;
        if (st.life <= 0) { streaks.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = st.life;
        ctx.lineCap = 'round';
        ctx.strokeStyle = st.c;
        ctx.lineWidth = 4.2 * st.life;
        ctx.beginPath();
        const dx=st.x2-st.x1,dy=st.y2-st.y1;
        const head=1-Math.min(1,st.life)**2;
        const tail=Math.max(0,head-Math.min(.24,38/Math.max(1,Math.hypot(dx,dy))));
        ctx.moveTo(st.x1+tail*dx,st.y1+tail*dy);
        ctx.lineTo(st.x1+head*dx,st.y1+head*dy);
        ctx.stroke();
        ctx.strokeStyle = '#fff9ee';
        ctx.lineWidth = 1.5 * st.life;
        ctx.stroke();
        ctx.restore();
      }

      // 6.5 炼体剑技三：回旋剑轮（3 把小灵剑环绕主角高速旋转）
      if (cfgWheelEnabled) {
        wheelAngle += 0.065 * dtNorm;
        const wr = 70;
        ctx.save();
        ctx.strokeStyle = 'rgba(43, 107, 92, 0.26)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(hc.x, hc.y - 6, wr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let k = 0; k < 3; k++) {
          const a = wheelAngle + (Math.PI * 2 * k) / 3;
          const sx = hc.x + Math.cos(a) * wr;
          const sy = (hc.y - 6) + Math.sin(a) * wr;
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(a + Math.PI * 0.5);
          ctx.strokeStyle = cfgBladeColor || '#2b6b5c';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-10, 0);
          ctx.lineTo(10, 0);
          ctx.stroke();
          ctx.strokeStyle = '#fff9ee';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-4, 0);
          ctx.lineTo(10, 0);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }

      // 6.6 凡胎剑胚自动飞出助战残影
      for (let i = assistSwords.length - 1; i >= 0; i--) {
        const as = assistSwords[i];
        as.progress += 0.095 * dtNorm;
        if (as.progress >= 1.45) { assistSwords.splice(i, 1); continue; }
        const tProg = as.progress <= 0.72 ? (as.progress / 0.72) : Math.max(0, 1 - (as.progress - 0.72) / 0.73);
        const x = as.sx + (as.tx - as.sx) * tProg;
        const y = as.sy + (as.ty - as.sy) * tProg;
        const ang = Math.atan2(as.ty - as.sy, as.tx - as.sx) + (as.progress > 0.72 ? Math.PI : 0);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.strokeStyle = as.c;
        ctx.lineWidth = 3.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(12, 0);
        ctx.stroke();
        ctx.strokeStyle = '#f6ebd4';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-8, 0);
        ctx.lineTo(12, 0);
        ctx.stroke();
        ctx.restore();
      }

      // 7. 水墨冲击波纹
      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.r += (rg.maxR - rg.r) * (1 - Math.pow(0.84, dtNorm));
        rg.life -= 0.048 * dtNorm;
        if (rg.life <= 0) { rings.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = rg.life * 0.58;
        ctx.strokeStyle = rg.c;
        ctx.lineWidth = 2.2 * rg.life;
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 8. 狂草泼墨书法挥斩弧（变宽笔锋起收 + 干笔飞白拉丝 + 尾随飞墨散点）
      for (let i = slashes.length - 1; i >= 0; i--) {
        const sl = slashes[i];
        sl.life -= sl.decay * dtNorm;
        if (sl.life <= 0) { slashes.splice(i, 1); continue; }
        ctx.save();
        ctx.translate(sl.cx, sl.cy);
        ctx.rotate(sl.angle);
        const rad = sl.r * (1.16 - sl.life * 0.20);
        const aStart = -1.38;
        const aEnd = 1.18;
        const segs = 14;
        ctx.lineCap = 'round';
        // 1. 泼墨湿晕底笔 + 变宽主笔锋
        for (let s = 0; s < segs; s++) {
          const f0 = s / segs;
          const f1 = (s + 1.08) / segs;
          const t0 = aStart + (aEnd - aStart) * f0;
          const t1 = aStart + (aEnd - aStart) * f1;
          const taper = Math.pow(Math.sin(f0 * Math.PI), 0.78);
          // 湿墨浓晕边
          ctx.globalAlpha = Math.min(0.42, sl.life * 0.48 * taper);
          ctx.strokeStyle = 'rgba(26, 36, 36, 0.55)';
          ctx.lineWidth = (sl.width * 1.85 + 3.0) * taper * sl.life;
          ctx.beginPath();
          ctx.arc(0, 0, rad + 1.8, t0, t1);
          ctx.stroke();
          // 主狂草泼墨剑弧
          ctx.globalAlpha = Math.min(0.92, sl.life * 1.12 * (0.28 + 0.72 * taper));
          ctx.strokeStyle = sl.c1;
          ctx.lineWidth = Math.max(1.0, sl.width * 1.35 * taper * sl.life);
          ctx.beginPath();
          ctx.arc(0, 0, rad, t0, t1);
          ctx.stroke();
          // 干笔飞白拉丝（分叉游丝）
          if (s % 2 === 1) {
            ctx.globalAlpha = Math.min(0.75, sl.life * 0.82 * taper);
            ctx.strokeStyle = sl.c2;
            ctx.lineWidth = Math.max(0.8, sl.width * 0.40 * taper * sl.life);
            ctx.beginPath();
            ctx.arc(0, 0, rad - 3.6, t0, t1);
            ctx.stroke();
          }
        }
        // 2. 宣白高光寒芒细芯
        ctx.globalAlpha = Math.min(0.85, sl.life * 0.95);
        ctx.strokeStyle = '#faf5e8';
        ctx.lineWidth = Math.max(1.0, sl.width * 0.34 * sl.life);
        ctx.beginPath();
        ctx.arc(0, 0, rad * 0.96, -0.95, 0.85);
        ctx.stroke();
        // 3. 尾随飞墨溅点（甩出数滴泼墨珠）
        ctx.fillStyle = sl.c1;
        for (let di = 0; di < 5; di++) {
          const da = aStart + 0.35 + di * 0.44;
          const dr = rad + 6 + (di % 3) * 5 + (1 - sl.life) * 9;
          const dotR = (1.6 + (di % 2) * 1.1) * sl.life;
          ctx.globalAlpha = Math.min(0.78, sl.life * 0.85);
          ctx.beginPath();
          ctx.arc(Math.cos(da) * dr, Math.sin(da) * dr, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 9. 万剑归宗剑雨
      for (let i = rainSwords.length - 1; i >= 0; i--) {
        const rs = rainSwords[i];
        rs.progress += 0.088 * dtNorm;
        if (rs.progress < 0) continue;
        if (rs.progress >= 1) {
          if (!rs.hit) {
            rs.hit = true;
            rings.push({ x: rs.tx, y: rs.ty, r: 6, maxR: 52, life: 1, c: rs.c });
            for (let k = 0; k < 6; k++) {
              const a = Math.random() * Math.PI * 2;
              drops.push({ x: rs.tx, y: rs.ty, vx: Math.cos(a) * 2.8, vy: Math.sin(a) * 2.8, r: 2, life: 1, c: rs.c });
            }
          }
          rainSwords.splice(i, 1);
          continue;
        }
        const x = rs.x + (rs.tx - rs.x) * rs.progress;
        const y = rs.y + (rs.ty - rs.y) * rs.progress;
        const ang = Math.atan2(rs.ty - rs.y, rs.tx - rs.x);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.strokeStyle = rs.c;
        ctx.lineWidth = rs.meteor ? 5.2 : 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(rs.meteor ? -32 : -26, 0);
        ctx.lineTo(12, 0);
        ctx.stroke();
        ctx.strokeStyle = '#fff9ee';
        ctx.lineWidth = rs.meteor ? 2.2 : 1.2;
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.lineTo(12, 0);
        ctx.stroke();
        if (rs.meteor) {
          ctx.fillStyle = '#ffe59c';
          ctx.beginPath();
          ctx.arc(11, 0, 3.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 9.5 剑灵绝技 · 青莲花瓣漫舞
      for (let i = petals.length - 1; i >= 0; i--) {
        const p = petals[i];
        p.x += p.vx * dtNorm;
        p.y += p.vy * dtNorm;
        const pd = Math.pow(0.975, dtNorm);
        p.vx *= pd;
        p.vy *= pd;
        p.rot += p.vrot * dtNorm;
        p.life -= 0.022 * dtNorm;
        if (p.life <= 0) { petals.splice(i, 1); continue; }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.min(1, p.life) * 0.9;
        ctx.fillStyle = p.c;
        ctx.strokeStyle = '#1e5044';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(-p.rx, 0);
        ctx.quadraticCurveTo(0, -p.ry, p.rx, 0);
        ctx.quadraticCurveTo(0, p.ry, -p.rx, 0);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      const artScale=Math.max(15,Math.min(w,h)/17);
      swordArts?.update(dt);
      swordArts?.render2D(ctx,(x,y,z)=>({x:hc.x+x*artScale,y:hc.y+(z-y*.69)*artScale}));

      // 9.6 剑灵绝技 · 太虚空间斩 / 鸿蒙开天剑光
      for (let i = skyCleaves.length - 1; i >= 0; i--) {
        const sc = skyCleaves[i];
        sc.life -= 0.045 * dtNorm;
        if (sc.life <= 0) { skyCleaves.splice(i, 1); continue; }
        const a = Math.min(1, sc.life);
        ctx.save();
        ctx.lineCap = 'round';
        if (sc.inkEdge) {
          ctx.globalAlpha = a * 0.42;
          ctx.strokeStyle = '#201c17';
          ctx.lineWidth = sc.width * 1.45 * a;
          ctx.beginPath();
          ctx.moveTo(sc.x1, sc.y1);
          ctx.lineTo(sc.x2, sc.y2);
          ctx.stroke();
        }
        ctx.globalAlpha = a * 0.88;
        ctx.strokeStyle = sc.c1;
        ctx.shadowColor = sc.c1;
        ctx.shadowBlur = 14;
        ctx.lineWidth = sc.width * a;
        ctx.beginPath();
        ctx.moveTo(sc.x1, sc.y1);
        ctx.lineTo(sc.x2, sc.y2);
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = a;
        ctx.strokeStyle = sc.c2;
        ctx.lineWidth = Math.max(1.8, sc.width * 0.36 * a);
        ctx.beginPath();
        ctx.moveTo(sc.x1, sc.y1);
        ctx.lineTo(sc.x2, sc.y2);
        ctx.stroke();
        ctx.restore();
      }

      // 9.7 绝技瞬闪灵光
      if (stageFlash.alpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = stageFlash.alpha;
        ctx.fillStyle = stageFlash.c;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
        stageFlash.alpha *= Math.pow(0.86, dtNorm);
      }

      // 10. 飞墨溅点
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.x += d.vx * dtNorm;
        d.y += d.vy * dtNorm;
        d.vy += 0.08 * dtNorm;
        d.life -= 0.036 * dtNorm;
        if (d.life <= 0) { drops.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = d.life * 0.85;
        ctx.fillStyle = d.c;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r * d.life, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 古画四角微晕暗角
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.32, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
      vig.addColorStop(0, 'rgba(20, 16, 12, 0)');
      vig.addColorStop(1, `rgba(20, 16, 12, ${0.14 + dangerLerp * 0.14})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      ctx.restore();
      root.InkWeather?.paint(ctx,w,h,clockTime,hc);
    }

    function format2DMob(mob) {
      if (!mob) return null;
      return {
        id: mob.id,
        name: mob.name || cfgAreaName || '妖兽',
        hp: Math.max(0, Math.round(mob.hp)),
        maxHp: Math.max(1, Math.round(mob.maxHp)),
        elite: Boolean(mob.elite),
        isBoss: Boolean(cfgBossMode),
        species: mob.special || 'normal',
        screenX: mob.x,
        screenY: mob.y,
      };
    }

    function pickMobAtClientPoint(clientX, clientY) {
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      const lx = clientX - rect.left;
      const ly = clientY - rect.top;
      let best = null;
      let bestDist = Infinity;
      for (let i = 0; i < horde.length; i++) {
        const m = horde[i];
        const d = Math.hypot(lx - m.x, ly - m.y);
        const hitR = Math.max(46, (m.size || 26) * 1.85);
        if (d <= hitR && d < bestDist) {
          best = m;
          bestDist = d;
        }
      }
      if (!best) return null;
      lockedMobId = best.id;
      rings.push({ x: best.x, y: best.y, r: 8, maxR: 48, life: 1, c: '#f2c24b' });
      return format2DMob(best);
    }

    function setLockedMob(id) {
      if (!id) {
        lockedMobId = null;
        return null;
      }
      if (id === 'next' || id === 'auto') {
        if (horde.length === 0) spawnHordeMob(true);
        if (horde.length === 0) return null;
        let idx = 0;
        if (lockedMobId) {
          const cur = horde.findIndex((m) => m.id === lockedMobId);
          if (cur >= 0) idx = (cur + 1) % horde.length;
        }
        const m = horde[idx];
        lockedMobId = m.id;
        rings.push({ x: m.x, y: m.y, r: 8, maxR: 46, life: 1, c: '#f2c24b' });
        return format2DMob(m);
      }
      const found = horde.find((m) => m.id === id);
      if (found) {
        lockedMobId = found.id;
        rings.push({ x: found.x, y: found.y, r: 8, maxR: 46, life: 1, c: '#f2c24b' });
        return format2DMob(found);
      }
      return null;
    }

    function getLockedMobInfo() {
      if (!lockedMobId) return null;
      const m = horde.find((x) => x.id === lockedMobId);
      if (!m) {
        lockedMobId = null;
        return null;
      }
      return format2DMob(m);
    }

    function clearLockedMob() {
      lockedMobId = null;
    }

    function castElementalSpellAtLocked(opts = {}) {
      let target = lockedMobId ? horde.find((m) => m.id === lockedMobId) : null;
      if (!target && opts.autoChain !== false) {
        if (horde.length === 0) spawnHordeMob(true);
        target = horde[0] || null;
        if (target) lockedMobId = target.id;
      }
      if (!target) return { hit: false, killed: false, mobInfo: null };
      const hc = heroCenter();
      canvasArt(opts.spellId || (opts.element || 'metal')+'_basic',target,opts);
      const col = opts.color || EL_2D_COLORS[opts.element || 'metal'] || '#d8a938';
      const crit = Boolean(opts.crit);
      slashSwing = Math.max(slashSwing, 0.85);
      castTimer = Math.max(castTimer, 0.35);
      castColor = col;
      arrayPulse = Math.max(arrayPulse, crit ? 0.9 : 0.55);
      if (crit) shakeAmt = Math.max(shakeAmt, 4.5);
      if (!swordArts) {
        streaks.push({ x1: hc.x, y1: hc.y - 12, x2: target.x, y2: target.y, c: col, life: 1.0 });
        rings.push({ x: target.x, y: target.y, r: 6, maxR: crit ? 54 : 38, life: 1.0, c: col });
      }
      for (let k = 0; k < (crit ? 10 : 6); k++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 1.6 + Math.random() * 2.8;
        drops.push({ x: target.x, y: target.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 2.2, life: 1, c: col });
      }
      target.hitFlash = 1.0;
      const dx = target.x - hc.x;
      const dy = target.y - hc.y;
      const d = Math.hypot(dx, dy) || 1;
      target.knockVx += (dx / d) * 3.5;
      target.knockVy += (dy / d) * 3.5;
      const sx = target.x;
      const sy = target.y;
      let killed = false;
      if (opts.killed) {
        killed = true;
        const idx = horde.indexOf(target);
        if (idx >= 0) horde.splice(idx, 1);
        lockedMobId = null;
        if (horde.length < 4) spawnHordeMob(false);
      } else if (Number.isFinite(opts.mobHp) && Number.isFinite(opts.mobMaxHp) && opts.mobMaxHp > 0) {
        target.maxHp = Math.max(1, Number(opts.mobMaxHp));
        target.hp = Math.max(1, Number(opts.mobHp));
      } else {
        target.hp = Math.max(1, target.hp - Math.ceil(target.maxHp * 0.25));
      }
      return {
        hit: true,
        targetId: target.id,
        killed,
        screenX: sx,
        screenY: sy,
        mobInfo: killed ? null : format2DMob(target),
      };
    }

    return {
      init, resize, spawnSlash, spawnWanJian, spawnSpiritBurst, spawnAllyStrike,
      syncHeroVisual, syncHordeConfig, cleaveHorde, clearHordeWithWanJian,
      triggerEmbryoAssist, triggerDragonPierce, tickSwordWheel, triggerPartyCoop,
      triggerSpiritUltimate,
      pickMobAtClientPoint, setLockedMob, getLockedMobInfo, clearLockedMob, castElementalSpellAtLocked,
    };
  })();

  const InkVfx = (() => {
    let useWebGL = false;
    function impl() {
      return useWebGL && root.WebGLInkStage ? root.WebGLInkStage : InkVfx2D;
    }
    function applyInkStageClasses() {
      const stg = $('#sword-stage');
      if (stg) stg.classList.add('is-webgl');
      const daoPane = $('#pane-dao');
      if (daoPane) daoPane.classList.add('is-webgl-stage');
    }
    return {
      init() {
        applyInkStageClasses();
        if (root.WebGLInkStage && root.WebGLInkStage.init()) {
          useWebGL = true;
          requestAnimationFrame(() => root.WebGLInkStage.resize());
          return true;
        }
        useWebGL = false;
        const ok = InkVfx2D.init();
        requestAnimationFrame(() => InkVfx2D.resize());
        return ok;
      },
      resize() { return impl().resize(); },
      spawnSlash(...a) { return impl().spawnSlash ? impl().spawnSlash(...a) : undefined; },
      spawnWanJian(...a) { return impl().spawnWanJian ? impl().spawnWanJian(...a) : impl().clearHordeWithWanJian(...a); },
      spawnSpiritBurst(...a) { return impl().spawnSpiritBurst(...a); },
      syncHeroVisual(...a) { return impl().syncHeroVisual ? impl().syncHeroVisual(...a) : undefined; },
      syncConfig(...a) {
        const target = impl();
        if (typeof target.syncConfig === 'function') return target.syncConfig(...a);
        if (typeof target.syncHordeConfig === 'function') return target.syncHordeConfig(...a);
        return undefined;
      },
      syncHordeConfig(...a) {
        const target = impl();
        if (typeof target.syncConfig === 'function') target.syncConfig(...a);
        return target.syncHordeConfig ? target.syncHordeConfig(...a) : undefined;
      },
      cleaveHorde(...a) { return impl().cleaveHorde(...a); },
      castUlt(...a) {
        const target = impl();
        if (typeof target.castUlt === 'function') return target.castUlt(...a);
        return target.clearHordeWithWanJian(...a);
      },
      clearHordeWithWanJian(...a) { return impl().clearHordeWithWanJian(...a); },
      triggerEmbryoAssist(...a) { return impl().triggerEmbryoAssist(...a); },
      triggerDragonPierce(...a) { return impl().triggerDragonPierce(...a); },
      tickSwordWheel(...a) { return impl().tickSwordWheel(...a); },
      triggerPartyCoop(...a) { return impl().triggerPartyCoop ? impl().triggerPartyCoop(...a) : undefined; },
      castSpiritSkill(...a) {
        const target = impl();
        if (typeof target.castSpiritSkill === 'function') return target.castSpiritSkill(...a);
        return target.triggerSpiritUltimate(...a);
      },
      triggerSpiritUltimate(...a) { return impl().triggerSpiritUltimate(...a); },
      setHideJunkDrops(...a) { return impl().setHideJunkDrops ? impl().setHideJunkDrops(...a) : undefined; },
      spawnGroundDrop(...a) { return impl().spawnGroundDrop ? impl().spawnGroundDrop(...a) : undefined; },
      spawnBossChest(...a) { return impl().spawnBossChest ? impl().spawnBossChest(...a) : undefined; },
      openNearestBossChest(...a) { return impl().openNearestBossChest ? impl().openNearestBossChest(...a) : undefined; },
      openBossChest(...a) {
        const target = impl();
        if (target.openBossChest) return target.openBossChest(...a);
        if (target.openNearestBossChest) return target.openNearestBossChest(...a);
        return undefined;
      },
      pickMobAtClientPoint(...a) {
        const target = impl();
        return target.pickMobAtClientPoint ? target.pickMobAtClientPoint(...a) : null;
      },
      setLockedMob(...a) {
        const target = impl();
        return target.setLockedMob ? target.setLockedMob(...a) : null;
      },
      getLockedMobInfo(...a) {
        const target = impl();
        return target.getLockedMobInfo ? target.getLockedMobInfo(...a) : null;
      },
      clearLockedMob(...a) {
        const target = impl();
        return target.clearLockedMob ? target.clearLockedMob(...a) : undefined;
      },
      castElementalSpellAtLocked(...a) {
        const target = impl();
        return target.castElementalSpellAtLocked ? target.castElementalSpellAtLocked(...a) : { hit: false, killed: false, mobInfo: null };
      },
    };
  })();

  const SwipeTrail = (() => {
    const STAGE_INTERACTIVE_SEL = 'button, a, input, select, textarea, .spirit-companion, .spirit-skill-btn, .intent-ult-btn, .stage-ult-btn, .adventure-float-btn, .boss-retreat-btn, .loot-compare-card, .rec-gear-pill, .mob-boss-chest-btn';
    let canvas = null;
    let ctx = null;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let rafId = 0;
    let lastTs = 0;
    let dragging = false;
    let activePointerId = null;
    let startX = 0;
    let startY = 0;
    let lastSlashX = 0;
    let lastSlashY = 0;
    let maxMoveDist = 0;
    let didSwipeSlash = false;
    let lastSwipeSlashAt = 0;
    const points = [];
    const ripples = [];
    const sparks = [];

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

    function clear() {
      dragging = false;
      activePointerId = null;
      points.length = 0;
      ripples.length = 0;
      sparks.length = 0;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (ctx && w > 0 && h > 0) ctx.clearRect(0, 0, w, h);
    }

    function ensureLoop() {
      if (rafId || !ctx) return;
      lastTs = performance.now();
      rafId = requestAnimationFrame(tick);
    }

    function spawnRipple(x, y) {
      if (!ctx) return;
      if (!w || !h) resize();
      ripples.push({ x, y, r: 7, maxR: 46, life: 1 });
      if (ripples.length > 6) ripples.shift();
      ensureLoop();
    }

    function spawnSlashFlecks(x, y, angle) {
      const perp = angle + Math.PI * 0.5;
      for (let i = 0; i < 4; i++) {
        const dir = (i % 2 === 0 ? 1 : -1) * (0.45 + Math.random() * 0.6);
        const sp = 1.1 + Math.random() * 1.9;
        sparks.push({
          x: x + (Math.random() - 0.5) * 6,
          y: y + (Math.random() - 0.5) * 6,
          vx: Math.cos(angle) * sp * 0.65 + Math.cos(perp) * dir * sp,
          vy: Math.sin(angle) * sp * 0.65 + Math.sin(perp) * dir * sp,
          r: 1.4 + Math.random() * 1.8,
          life: 1,
          cinnabar: i % 2 === 0,
        });
      }
      if (sparks.length > 24) sparks.splice(0, sparks.length - 24);
    }

    function tick(ts) {
      const dt = Math.min(0.05, Math.max(0.008, (ts - lastTs) / 1000));
      lastTs = ts;
      ctx.clearRect(0, 0, w, h);

      // 更新并绘制渐细水墨 + 朱砂书法划剑笔锋
      for (let i = points.length - 1; i >= 0; i--) {
        points[i].life -= dt * 3.8;
        if (points[i].life <= 0) points.splice(i, 1);
      }

      const n = points.length;
      if (n >= 2) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < n; i++) {
          const p0 = points[i - 1];
          const p1 = points[i];
          const t = i / (n - 1);
          const a = Math.max(0, Math.min(1, p1.life));
          const taper = Math.sin(Math.min(1, t) * Math.PI * 0.88 + 0.12);
          const outerW = Math.max(1.2, taper * 10.5 * a);

          // 外层徽墨笔迹
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.strokeStyle = `rgba(26, 21, 16, ${(a * 0.56).toFixed(3)})`;
          ctx.lineWidth = outerW;
          ctx.stroke();

          // 内层朱砂剑气核心
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.strokeStyle = `rgba(182, 46, 34, ${(a * 0.80).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.8, outerW * 0.44);
          ctx.stroke();

          // 锋芒金红高光（笔锋前段）
          if (t > 0.64) {
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.strokeStyle = `rgba(244, 202, 118, ${(a * 0.55).toFixed(3)})`;
            ctx.lineWidth = Math.max(0.7, outerW * 0.20);
            ctx.stroke();
          }
        }
      }

      // 划剑飞白墨星
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * dt * 60;
        s.y += s.vy * dt * 60;
        s.vx *= 0.92;
        s.vy *= 0.92;
        s.life -= dt * 3.4;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * s.life, 0, Math.PI * 2);
        ctx.fillStyle = s.cinnabar
          ? `rgba(182, 46, 34, ${(s.life * 0.72).toFixed(3)})`
          : `rgba(28, 22, 17, ${(s.life * 0.55).toFixed(3)})`;
        ctx.fill();
      }

      // 轻点单环水墨涟漪
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.life -= dt * 2.8;
        if (rp.life <= 0) {
          ripples.splice(i, 1);
          continue;
        }
        const prog = 1 - rp.life;
        const ease = 1 - Math.pow(1 - prog, 3);
        const curR = rp.r + (rp.maxR - rp.r) * ease;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, curR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(30, 24, 19, ${(rp.life * 0.50).toFixed(3)})`;
        ctx.lineWidth = 1.4 + rp.life * 1.4;
        ctx.stroke();

        if (rp.life > 0.52) {
          const coreA = (rp.life - 0.52) * 1.4;
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, 2.4 * rp.life, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(176, 46, 34, ${Math.min(0.75, coreA).toFixed(3)})`;
          ctx.fill();
        }
      }

      // 闲置时彻底停帧，0% CPU 占用
      if (!dragging && points.length === 0 && ripples.length === 0 && sparks.length === 0) {
        ctx.clearRect(0, 0, w, h);
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(tick);
    }

    function localPos(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function bindStage(onSlash, onTapPoint) {
      const stage = $('#sword-stage');
      if (!stage) return;

      stage.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (e.target && e.target.closest(STAGE_INTERACTIVE_SEL)) return;
        if (isAnyModalOpen()) return;
        if (!canvas) init();
        if (!canvas) return;
        if (!w || !h) resize();

        const pos = localPos(e);
        dragging = true;
        activePointerId = e.pointerId;
        startX = pos.x;
        startY = pos.y;
        lastSlashX = pos.x;
        lastSlashY = pos.y;
        maxMoveDist = 0;
        didSwipeSlash = false;
        points.length = 0;
        points.push({ x: pos.x, y: pos.y, life: 1 });
        ensureLoop();
        try { stage.setPointerCapture?.(e.pointerId); } catch {}
      });

      stage.addEventListener('pointermove', (e) => {
        if (!dragging || e.pointerId !== activePointerId || !canvas) return;
        const pos = localPos(e);
        const prev = points[points.length - 1];
        if (!prev || Math.hypot(pos.x - prev.x, pos.y - prev.y) >= 3) {
          points.push({ x: pos.x, y: pos.y, life: 1 });
          if (points.length > 36) points.shift();
        }
        maxMoveDist = Math.max(maxMoveDist, Math.hypot(pos.x - startX, pos.y - startY));

        const dx = pos.x - lastSlashX;
        const dy = pos.y - lastSlashY;
        const dist = Math.hypot(dx, dy);
        const now = performance.now();
        if (dist >= 42 && now - lastSwipeSlashAt >= 180) {
          const swipeAngle = Math.atan2(dy, dx);
          lastSwipeSlashAt = now;
          lastSlashX = pos.x;
          lastSlashY = pos.y;
          didSwipeSlash = true;
          spawnSlashFlecks(pos.x, pos.y, swipeAngle);
          onSlash(swipeAngle);
        }
        ensureLoop();
      });

      const endPointer = (e) => {
        if (!dragging || e.pointerId !== activePointerId) return;
        try { stage.releasePointerCapture?.(e.pointerId); } catch {}
        const wasTap = e.type === 'pointerup' && !didSwipeSlash && maxMoveDist < 22;
        dragging = false;
        activePointerId = null;
        if (wasTap && canvas) {
          const pos = localPos(e);
          points.length = 0;
          spawnRipple(pos.x, pos.y);
          if (typeof onTapPoint === 'function') {
            const handled = onTapPoint({ clientX: e.clientX, clientY: e.clientY, x: pos.x, y: pos.y });
            if (handled) return;
          }
          onSlash(null);
        }
      };

      stage.addEventListener('pointerup', endPointer);
      stage.addEventListener('pointercancel', endPointer);
    }

    function init() {
      canvas = $('#swipe-trail-canvas');
      if (!canvas) return;
      ctx = canvas.getContext('2d');
      resize();
      root.addEventListener('resize', resize);
    }

    return { init, resize, clear, bindStage, spawnRipple };
  })();

  /* ==========================================================================
     3.5 破境渡劫 · 水墨升仙台 + 黑云压境 + 多分叉天雷全屏 Canvas 特效引擎
     ========================================================================== */
  const TribulationFx = (() => {
    let canvas = null, ctx = null, w = 360, h = 640, dpr = 1;
    let rafId = 0, running = false;
    let flashAlpha = 0, clock = 0, runePulse = 0;
    const bolts = [];
    const sparks = [];
    const rings = [];
    const clouds = [];

    function initClouds() {
      clouds.length = 0;
      const count = 12;
      for (let i = 0; i < count; i++) {
        const layer = i < 6 ? 0 : 1;
        clouds.push({
          x: (w / 6) * (i % 6) + (Math.random() - 0.5) * 48,
          y: layer === 0 ? (h * 0.04 + Math.random() * h * 0.11) : (h * 0.12 + Math.random() * h * 0.13),
          rx: (layer === 0 ? 96 : 74) + Math.random() * 68,
          ry: (layer === 0 ? 38 : 30) + Math.random() * 24,
          vx: (layer === 0 ? 0.22 : -0.32) * (0.7 + Math.random() * 0.6),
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
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function getTerraceGeom() {
      const cx = w * 0.5;
      const baseY = h * 0.87;
      const s = Math.min(w * 0.44, 210);
      const topDeckY = baseY - 52;
      const pillars = [
        { x: cx - s * 0.84, y: baseY - 20, h: 68, w: 11 },
        { x: cx - s * 0.48, y: baseY - 36, h: 78, w: 12 },
        { x: cx + s * 0.48, y: baseY - 36, h: 78, w: 12 },
        { x: cx + s * 0.84, y: baseY - 20, h: 68, w: 11 },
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
      const endX = hitPillar ? hitPillar.x : (g.cx + (Math.random() - 0.5) * 24);
      const endY = hitPillar ? (hitPillar.y - hitPillar.h) : (g.topDeckY - 6);
      const pts = buildJaggedPath(startX, startY, endX, endY, 12, 54);

      const branches = [];
      for (let b = 0; b < 3; b++) {
        const idx = 2 + Math.floor(Math.random() * (pts.length - 5));
        const src = pts[idx];
        const dir = (b % 2 === 0 ? -1 : 1) * (36 + Math.random() * 62);
        const drop = 50 + Math.random() * 90;
        branches.push(buildJaggedPath(src.x, src.y, src.x + dir, Math.min(g.baseY, src.y + drop), 5, 22));
      }
      if (hitPillar) {
        branches.push(buildJaggedPath(endX, endY, g.cx, g.topDeckY - 6, 6, 16));
      }

      bolts.push({
        pts,
        branches,
        life: 1,
        color: isGolden ? '#f7d882' : '#c6a2ff',
        core: '#ffffff',
      });
      rings.push({ x: g.cx, y: g.topDeckY, rx: 20, ry: 7, maxRx: g.s * 0.96, life: 1, color: isGolden ? '#f7d882' : '#c6a2ff' });
      rings.push({ x: endX, y: endY, rx: 9, ry: 3.5, maxRx: 72, life: 0.9, color: '#ffffff' });

      for (let i = 0; i < 26; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 2.2 + Math.random() * 4.6;
        sparks.push({
          x: endX, y: endY,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 1.4,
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
      rings.push({ x: g.cx, y: g.topDeckY, rx: 16, ry: 6, maxRx: g.s * 1.25, life: 1.2, color: '#f3cf74' });
      rings.push({ x: g.cx, y: g.topDeckY, rx: 10, ry: 4, maxRx: g.s * 0.92, life: 1.0, color: '#58c9aa' });
      for (let i = 0; i < 42; i++) {
        const a = (Math.PI * 2 * i) / 42;
        const sp = 2.6 + Math.random() * 4.8;
        sparks.push({
          x: g.cx, y: g.topDeckY - 22,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 1.1,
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
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.beginPath();
      ptsTop.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = topCol;
      ctx.fill();
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    function drawAscensionTerrace() {
      const g = getTerraceGeom();
      const { cx, baseY, s, topDeckY, pillars } = g;

      ctx.save();
      const mist = ctx.createRadialGradient(cx, baseY + 12, s * 0.15, cx, baseY + 12, s * 1.25);
      mist.addColorStop(0, 'rgba(18, 18, 22, 0.72)');
      mist.addColorStop(0.65, 'rgba(28, 26, 30, 0.32)');
      mist.addColorStop(1, 'rgba(18, 18, 22, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(cx - s * 1.35, baseY - 34, s * 2.7, 88);

      drawOctagonTier(cx, baseY - 10, s * 1.00, 24, 20, '#2d2b29', '#191817', 'rgba(225, 218, 202, 0.34)');
      drawOctagonTier(cx, baseY - 31, s * 0.78, 19, 18, '#383532', '#201e1d', 'rgba(232, 225, 210, 0.42)');
      drawOctagonTier(cx, topDeckY,   s * 0.56, 15, 14, '#46423c', '#262422', 'rgba(242, 236, 220, 0.52)');

      ctx.fillStyle = '#3c3935';
      ctx.strokeStyle = 'rgba(232, 225, 210, 0.42)';
      ctx.lineWidth = 1.1;
      for (let st = 0; st < 4; st++) {
        const sw = 24 + st * 6;
        const sy = topDeckY + 13 + st * 10;
        ctx.fillRect(cx - sw * 0.5, sy, sw, 7);
        ctx.strokeRect(cx - sw * 0.5, sy, sw, 7);
      }

      const glowA = 0.24 + runePulse * 0.55 + Math.sin(clock * 0.08) * 0.06;
      ctx.save();
      ctx.translate(cx, topDeckY);
      ctx.scale(1, 0.30);
      ctx.strokeStyle = `rgba(240, 210, 132, ${Math.min(0.95, glowA)})`;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.40, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.28, clock * 0.015, clock * 0.015 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      for (const pl of pillars) {
        const topY = pl.y - pl.h;
        ctx.fillStyle = '#252321';
        ctx.strokeStyle = 'rgba(236, 228, 210, 0.48)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(pl.x - pl.w * 0.62, pl.y);
        ctx.lineTo(pl.x - pl.w * 0.44, topY + 7);
        ctx.lineTo(pl.x + pl.w * 0.44, topY + 7);
        ctx.lineTo(pl.x + pl.w * 0.62, pl.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#3a3631';
        ctx.fillRect(pl.x - pl.w * 0.66, topY + 4, pl.w * 1.32, 5);
        ctx.strokeRect(pl.x - pl.w * 0.66, topY + 4, pl.w * 1.32, 5);
        ctx.fillStyle = runePulse > 0.15 ? '#f5d784' : 'rgba(202, 176, 255, 0.65)';
        ctx.beginPath();
        ctx.arc(pl.x, topY, 3.0 + runePulse * 1.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(218, 194, 255, ${0.22 + runePulse * 0.55})`;
        ctx.lineWidth = 1.1;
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

      // 2. 翻涌水墨劫云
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
        ctx.fillStyle = `rgba(246, 238, 255, ${flashAlpha * 0.42})`;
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

      // 7. 雷火飞溅火星
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vy += 0.08;
        sp.life -= 0.026;
        if (sp.life <= 0) { sparks.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.min(1, sp.life);
        ctx.fillStyle = sp.c;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r * Math.min(1, sp.life), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    return { start, stop, strike, burstSuccess, resize };
  })();

  /* ==========================================================================
     4. 核心状态机与后端对接
     ========================================================================== */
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

  const state = {
    session: null,
    view: null,
    world: null,
    accounts: [],
    tab: 'dao',
    busy: false,
    pollTimer: null,
    localKills: 0,
    lastExp: 0,
    expSamples: [],
    logs: ['欢迎踏入一剑修仙之路，点击「挥剑」或开启御剑自动历练。'],
    soundOn: readPrefBool('swordidle_sound', false),
    showFloatText: readPrefBool('swordidle_float', true),
    cardLiteMode: readPrefBool('swordidle_card_lite', false),
    cardLiteFoes: [],
    cardLiteAreaKey: '',
    cardLiteHitSeq: 0,
    cardLiteRowKey: '',
    cardLiteRewExp: 0,
    cardLiteRewGold: 0,
    cardLiteRewChips: [],
    floatLane: 0,
    audioCtx: null,
    toastTimer: null,
    slashCooldown: 0,
    autoSlashTimer: null,
    bossTickTimer: null,
    intentCharge: 0,
    spiritSpeakAt: 0,
    previewForm: null,
    lastOrbForm: '',
    seenBossOutcomeId: null,
    bossOutcomeBootstrapped: false,
    bossLocalDeadline: 0,
    bossTotalSec: 90,
    seenTrialOutcomeId: null,
    trialOutcomeBootstrapped: false,
    trialLocalDeadline: 0,
    trialTotalSec: 30,
    trialAutoFinishing: false,
    codexTab: 'mobs',
    tribulating: false,
    tribPillEffTarget: 1,
    tribGuardianId: '',
    showGuardianReports: false,
    lastUltAt: 0,
    combo: 0,
    comboTimer: null,
    pendingSweepSlain: 0,
    pendingSpecialKills: { treasure: 0, shield: 0, split: 0 },
    lastSpecialSpawnNoticeAt: 0,
    sweepTimer: null,
    lastAssistAt: 0,
    lastDragonAt: 0,
    lastWheelAt: 0,
    lastPartyCoopAt: 0,
    lastSwordShapeKey: '',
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
    skillTickTimer: null,
    confirmReincarnate: false,
    spiritSkillReadyAt: 0,
    lastSpiritCastAt: 0,
    swordStudioDraft: null,
    swordStudioBusy: false,
    lastGiftQuote: '',
    openStoryId: null,
    selectedBagItemId: null,
    hudCache: {},
    lastTabHtml: {},
    guideLocalDismissed: null,
    guideClaimStepId: null,
    prevUnlocks: null,
    activeTipKey: null,
    activeTipPinned: false,
    recPillSrc: '',
    openAccordions: new Set(),
    adventureSubTab: 'tomb',
    adventureMode: null, // 'solo' | 'squad'
    squadTargetArea: '',
    cultivateSeg: 'realm', // 'realm' | 'elements' | 'sword'
    baguaDetailOpen: false,
    coopRaidReportOpen: true,
    advHubView: 'hub',
    meridianDraftPrimary: 'metal',
    meridianDraftSecondary: 'water',
    meridianEditing: false,
    selectedSpellSlot: 0,
    selectedBreakPillQuality: '',
    dongfuSeg: 'schedule', // 'schedule' | 'gather' | 'craft' | 'furnace' (legacy: 'alchemy'|'forge'|'cook'|'talisman'|'soul_quest')
    dongfuCraftSub: 'alchemy', // 'alchemy' | 'forge' | 'cook' | 'talisman'
    furnaceCatFilter: 'all',
    furnaceRecipeId: '',
    furnaceCatalystId: '',
    furnaceUseUni: false,
    mobInboxTab: 'guide',
    gatherFilter: 'herb', // 'herb' | 'wood' | 'mine' | 'fish'
    forgeFilter: 'smelt', // 'smelt' | 'tool' | 'gear' | 'sand'
    bagSeg: 'equip', // 'equip' | 'inv' | 'wh' | 'market' | 'mall'
    whFilter: 'all', // 'all' | 'pill' | 'mat' | 'tool'
    advSeg: 'hunt', // 'hunt' | 'commission' | 'codex'
    mobileLockCasting: false,
    mobileLockedMob: null,
    mobileCastInFlight: false,
    mobileCastTimer: null,
    mobileLastSeal: { element: null, expiresAt: 0 },
    mobileSpellCooldowns: {},
    selectedWornSlot: null,
    useProtectOnEnhance: false,
    useLuckyOnEnhance: false,
    dongfuSelectedHerb: 'lingcao',
    dongfuScoutReadyAt: 0,
    lastNonSettingsTab: 'dao',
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
  };

  function setPaneHtmlIfChanged(key, pane, html) {
    if (!pane) return false;
    if (state.lastTabHtml[key] === html) return false;
    state.lastTabHtml[key] = html;
    pane.innerHTML = html;
    return true;
  }

  function normalizeTab(tab) {
    if (tab === 'sword' || tab === 'realm') return 'cultivate';
    if (tab === 'zones') return 'adventure';
    if (tab === 'dao' || tab === 'cultivate' || tab === 'dongfu' || tab === 'bag' || tab === 'adventure' || tab === 'settings') {
      return tab;
    }
    return 'dao';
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

  function isIncarnateMode() {
    return state.world?.combat_form?.mode === 'incarnate';
  }

  function syncCardComboPill() {
    const pill = $('#cc-combo-pill');
    const numEl = $('#cc-combo-num');
    const lblEl = $('#cc-combo-lbl');
    if (!pill || !numEl || !lblEl) return;
    if (state.combo < 2) {
      pill.hidden = true;
      return;
    }
    pill.hidden = false;
    pill.classList.toggle('is-high', state.combo >= 20);
    numEl.textContent = String(state.combo);
    lblEl.textContent = state.combo >= 50 ? '剑意无双!' : state.combo >= 20 ? '连斩如虹' : '连斩';
    pill.classList.remove('is-pop');
    void pill.offsetWidth;
    pill.classList.add('is-pop');
  }

  function renderCardRewardBar() {
    const chipsEl = $('#cc-reward-chips');
    const tallyEl = $('#cc-session-tally');
    if (chipsEl) {
      const list = Array.isArray(state.cardLiteRewChips) ? state.cardLiteRewChips : [];
      if (!list.length) {
        chipsEl.innerHTML = '<span class="cc-rew-chip is-muted">斩妖获取修为、灵金与稀世掉落…</span>';
      } else {
        chipsEl.innerHTML = list.map((c) => `<span class="cc-rew-chip ${esc(c.cls || 'is-exp')}">${esc(c.text)}</span>`).join('');
      }
    }
    if (tallyEl) {
      tallyEl.textContent = `本场 +${fmtNum(state.cardLiteRewExp || 0)}修 · +${fmtNum(state.cardLiteRewGold || 0)}金`;
    }
  }

  function pushCardRewardChips(chips, addExp = 0, addGold = 0) {
    const dExp = Math.max(0, Math.round(Number(addExp || 0)));
    const dGold = Math.max(0, Math.round(Number(addGold || 0)));
    state.cardLiteRewExp = (state.cardLiteRewExp || 0) + dExp;
    state.cardLiteRewGold = (state.cardLiteRewGold || 0) + dGold;
    const valid = (Array.isArray(chips) ? chips : []).filter((c) => c && c.text);
    if (valid.length) {
      state.cardLiteRewChips = [...valid, ...(state.cardLiteRewChips || [])].slice(0, 3);
    }
    if (state.cardLiteMode) renderCardRewardBar();
  }

  function addCombo(delta) {
    if (!delta || delta <= 0) return;
    state.combo += delta;
    const badge = $('#combo-badge');
    const numEl = $('#combo-num');
    const lblEl = $('#combo-lbl');
    if (badge && numEl && lblEl) {
      badge.hidden = state.combo < 2;
      numEl.textContent = String(state.combo);
      lblEl.textContent = state.combo >= 50 ? '割草无双!' : state.combo >= 20 ? '剑气纵横' : '连斩';
      badge.classList.remove('is-pop');
      void badge.offsetWidth;
      badge.classList.add('is-pop');
    }
    syncCardComboPill();
    clearTimeout(state.comboTimer);
    state.comboTimer = setTimeout(() => {
      state.combo = 0;
      const b = $('#combo-badge');
      if (b) b.hidden = true;
      const cp = $('#cc-combo-pill');
      if (cp) cp.hidden = true;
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
      const sr = res?.sweep_result || null;
      if (sr) {
        const chips = [];
        const eg = Math.max(0, Math.round(Number(sr.exp_gain || 0)));
        const gg = Math.max(0, Math.round(Number(sr.gold_gain || 0)));
        if (sr.wave_cleared) {
          chips.push({ text: `清波·第${Math.max(1, (sr.wave_no || 2) - 1)}波`, cls: 'is-drop' });
        }
        if (eg > 0) chips.push({ text: `+${fmtNum(eg)}修`, cls: 'is-exp' });
        if (gg > 0) chips.push({ text: `+${fmtNum(gg)}金`, cls: 'is-gold' });
        if (sr.special_bonus_text) {
          chips.push({ text: loreText(String(sr.special_bonus_text)).slice(0, 14), cls: 'is-drop' });
        }
        if (chips.length || eg > 0 || gg > 0) {
          pushCardRewardChips(chips, eg, gg);
        }
      }
      if (sr?.wave_cleared) {
        spawnFloat(`第 ${Math.max(1, (sr.wave_no || 2) - 1)} 波妖潮清扫!`, 'is-loot', 0);
        playSwordChime('crit');
      }
      if (sr?.special_bonus_text) {
        spawnSpecialFloat(sr.special_bonus_text, 'is-special-gold');
      }
    }, 320);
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

  function getSwordDisplayName() {
    const w = state.world || {};
    const fs = w.flying_sword || {};
    const eqWeapon = w.equipment?.['武器'] || null;
    if (fs.custom_sword?.custom_name) return String(fs.custom_sword.custom_name);
    if (fs.name) return String(fs.name);
    if (eqWeapon?.name) return String(eqWeapon.name);
    const rStage = Number(w.sword_evolution?.realm_stage ?? w.ascension?.stage ?? 0);
    return ['引仙古剑', '青锋灵剑', '寒霜灵剑', '玄霜古剑', '太虚灵剑', '青莲仙剑', '金芒神剑', '赤霄古剑', '鸿蒙道剑', '合道玄剑'][Math.max(0, Math.min(9, rStage))] || '引仙古剑';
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

  function spiritSay(customText) {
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
        const inTown = !w.zone?.hunting;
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
    bubble.classList.remove('is-pop');
    void bubble.offsetWidth;
    bubble.classList.add('is-pop');
    clearTimeout(state.spiritSayTimer);
    state.spiritSayTimer = setTimeout(() => bubble.classList.remove('is-pop'), 3600);
  }

  function toast(msg, isErr = false) {
    if (!msg) return;
    const el = $('#ink-toast');
    if (!el) return;
    el.textContent = loreText(msg);
    el.classList.toggle('is-err', !!isErr);
    el.classList.add('show');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function pushLog(text, cls = '') {
    if (!text) return;
    const clean = loreText(text);
    state.logs.unshift({ text: clean, cls });
    if (state.logs.length > 6) state.logs.length = 6;
    renderMiniLog();
  }

  function playSwordChime(mode = 'normal') {
    if (!state.soundOn) return;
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
      if (mode === 'coin') {
        // 玉金清鸣双音（聚宝灵蟾现身/击破）
        const pairs = [
          { t: 0, f1: 1175, f2: 2350 },
          { t: 0.068, f1: 1568, f2: 3136 },
        ];
        pairs.forEach(({ t, f1, f2 }) => {
          const t0 = now + t;
          const o1 = ctx.createOscillator();
          const g1 = ctx.createGain();
          o1.type = 'sine';
          o1.frequency.setValueAtTime(f1, t0);
          o1.frequency.exponentialRampToValueAtTime(f1 * 1.03, t0 + 0.22);
          g1.gain.setValueAtTime(0.001, t0);
          g1.gain.linearRampToValueAtTime(0.058, t0 + 0.008);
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
          g2.gain.linearRampToValueAtTime(0.024, t0 + 0.006);
          g2.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
          o2.connect(g2);
          g2.connect(ctx.destination);
          o2.start(t0);
          o2.stop(t0 + 0.17);
        });
        return;
      }
      if (mode === 'shatter') {
        // 玄甲破盾：清脆带通碎裂噪声 + 金石共鸣余音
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
        ng.gain.setValueAtTime(0.11, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(ctx.destination);
        src.start(now);

        [880, 1340].forEach((f, i) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = i === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(f, now);
          osc.frequency.exponentialRampToValueAtTime(f * 0.62, now + 0.18);
          g.gain.setValueAtTime(i === 0 ? 0.048 : 0.026, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.21);
        });
        return;
      }
      if (mode === 'rare') {
        // 稀世珍宝降世：古琴泛音 + 编钟五声三和弦清越长鸣
        const notes = [
          { t: 0.00, f: 587.33, dur: 0.56, vol: 0.052 },
          { t: 0.065, f: 880.00, dur: 0.58, vol: 0.048 },
          { t: 0.130, f: 987.77, dur: 0.60, vol: 0.044 },
          { t: 0.195, f: 1174.66, dur: 0.72, vol: 0.056 },
          { t: 0.270, f: 1479.98, dur: 0.78, vol: 0.042 },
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
        // 首领宝箱开启：古铜开箱锣声 + 拾级鎏金编钟瀑布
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
        gain.gain.setValueAtTime(0.08, now);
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
        gain.gain.setValueAtTime(mode === 'victory' ? 0.06 : mode === 'ult' ? 0.05 : 0.055, now + idx * 0.055);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.055);
        osc.stop(now + idx * 0.055 + 0.23);
      });
    } catch {}
  }

  function readHideJunkDrops(w = state.world) {
    const v = w?.loot_pacing?.hide_junk_drops;
    if (typeof v === 'boolean') return v;
    return state.hideJunkDrops !== false;
  }

  async function toggleHideJunkDrops() {
    const next = !readHideJunkDrops();
    state.hideJunkDrops = next;
    if (state.world?.loot_pacing) state.world.loot_pacing.hide_junk_drops = next;
    InkVfx.setHideJunkDrops?.(next);
    playSwordChime('normal');
    toast(next ? '已开启「隐杂物」：地面仅展示稀世珍品与首领宝箱' : '已切换「显杂物」：地面展示全部掉落');
    state.lastTabHtml.bag = '';
    if (state.tab === 'bag') renderBagTab();
    await doAction('loot_filter_set', { hide_junk_drops: next }, true);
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
    if (!drop || typeof drop !== 'object') return '稀世机缘 · 已收纳入囊';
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
    const el = $('#mob-rare-drop-banner');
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
    el.className = `rare-drop-banner is-mobile ${tierCls}`;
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
    if (!drop || typeof drop !== 'object') return;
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

  function updateMobileBossChestButton() {
    const btn = $('#btn-mob-open-chest');
    if (!btn) return;
    const list = Array.isArray(state.world?.pending_boss_chests)
      ? state.world.pending_boss_chests.filter((c) => {
          const cid = String(c?.id || c?.chest_id || '');
          return cid && !c.opened && !state.openingChestIds.has(cid);
        })
      : [];
    if (!list.length) {
      btn.hidden = true;
      delete btn.dataset.chestId;
      return;
    }
    const first = list[0];
    const cid = String(first.id || first.chest_id || '');
    btn.dataset.chestId = cid;
    const subEl = $('#mob-chest-sub');
    if (subEl) {
      const bName = first.boss_name ? loreText(first.boss_name) : '首领';
      subEl.textContent = `${bName}秘宝 · 点击启箱`;
    }
    const cntEl = $('#mob-chest-cnt');
    if (cntEl) {
      cntEl.hidden = list.length <= 1;
      cntEl.textContent = String(list.length);
    }
    btn.hidden = false;
  }

  async function openMobileBossChest(chestId) {
    const cid = String(chestId || $('#btn-mob-open-chest')?.dataset.chestId || '');
    if (!cid || state.openingChestIds.has(cid)) return;
    state.openingChestIds.add(cid);
    updateMobileBossChestButton();
    playSwordChime('chest');
    InkVfx.openBossChest?.(cid);
    InkVfx.spawnSpiritBurst?.();
    try {
      const res = await doAction('boss_chest_open', { chest_id: cid }, true);
      if (!res) return;
      const opened = res.chest_opened || res.opened_chest || res.chest || res.boss_chest || {};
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
      const spiritVal = Number(opened?.bonus_spirit ?? opened?.spirit ?? res.spirit ?? 0);
      const xianyuVal = Number(opened?.xianyu ?? res.xianyu ?? 0);
      if (goldVal > 0) parts.push(`灵金+${fmtNum(goldVal)}`);
      if (spiritVal > 0) parts.push(`剑灵+${fmtNum(spiritVal)}`);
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
      const summaryTxt = parts.length ? parts.join(' · ') : '高阶秘宝已入囊';
      toast(`首领宝箱已启 · 获 ${summaryTxt}`);
      spiritSay(`首领宝箱大开！斩获 ${summaryTxt}`);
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
      state.openingChestIds.delete(cid);
      updateMobileBossChestButton();
    }
  }

  function syncMobileDropsAndChests(w, res) {
    if (!w) return;
    if (typeof w.loot_pacing?.hide_junk_drops === 'boolean') {
      state.hideJunkDrops = w.loot_pacing.hide_junk_drops;
    }
    InkVfx.setHideJunkDrops?.(state.hideJunkDrops);

    // 1. 地面掉落去重与播报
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
        InkVfx.spawnGroundDrop?.(d);
        const dropNm = loreText(d?.name || d?.item_name || d?.title || '').trim();
        if (dropNm) {
          pushCardRewardChips([{ text: `${isDropRare(d) ? '珍·' : '得·'}${dropNm.slice(0, 10)}`, cls: 'is-drop' }], 0, 0);
        }
        if (isDropRare(d)) {
          showRareDropBanner(d);
          playSwordChime('rare');
        }
      }
      if (state.seenDropIds.size > 400) {
        state.seenDropIds = new Set(Array.from(state.seenDropIds).slice(-200));
      }
    }

    // 2. 首领地面宝箱去重与舞台浮钮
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
      InkVfx.spawnBossChest?.(ch);
      if (state.chestsBootstrapped) newlySpawned = true;
    }
    if (!state.chestsBootstrapped) {
      state.chestsBootstrapped = true;
    } else if (newlySpawned) {
      playSwordChime('victory');
      toast('首领伏诛！地面已降落「首领宝箱」，点击开启！');
    }
    updateMobileBossChestButton();
  }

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

  function showBossResultModal(outcome) {
    const modal = $('#boss-result-modal');
    const body = $('#boss-result-body');
    if (!modal || !body || !outcome) return;
    if (outcome.victory) {
      playSwordChime('victory');
      InkVfx.spawnSpiritBurst();
      spiritSay(outcome.first_clear ? `恭喜主人首通剑冢第 ${outcome.layer} 重！` : `妖王「${outcome.boss_name}」已伏诛！`);
      body.innerHTML = `
        <span class="modal-seal">${outcome.first_clear ? '首通封碑 · 妖王伏诛' : '镇压成功 · 妖王伏诛'}</span>
        <h3>${esc(outcome.boss_name)}</h3>
        <p>${outcome.first_clear
          ? `剑冢第 ${outcome.layer} 重封印已破，永久激活「剑道攻击 +8%」战威加持！`
          : `再次斩灭剑冢第 ${outcome.layer} 重妖王，收获海量灵材与高阶法宝！`}</p>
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
        <button type="button" class="btn-ink is-red" style="width:100%;" id="btn-close-boss-modal">收剑查看战利品</button>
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
    InkVfx.spawnSpiritBurst();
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

  async function startEndlessTrial() {
    if (state.world?.endless_trial?.active) {
      switchTab('dao');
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
      InkVfx.spawnSpiritBurst();
      spiritSay('无尽妖潮狂涌而来！30秒内与五人剑阵全力割草刷纪录！');
      switchTab('dao');
    }
  }

  async function finishEndlessTrial(isAuto = false) {
    if (state.trialAutoFinishing) return;
    state.trialAutoFinishing = true;
    const res = await doAction('endless_trial_finish', {}, isAuto);
    const out = res?.trial_outcome || state.world?.endless_trial?.last_outcome || null;
    if (out && (out.id ? out.id !== state.seenTrialOutcomeId : !!res?.trial_outcome)) {
      state.seenTrialOutcomeId = out.id || ('trial_' + Date.now());
      showTrialOutcomeModal(out);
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
            <div class="codex-thumb">
              <img src="${esc(mobSpriteUrl(nm, m.species || m.id))}" alt="${esc(nm)}">
            </div>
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
          <div class="codex-adv-top">
            <strong>📜 ${esc(a.name || '山海奇遇')}</strong>
          </div>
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

      <div class="codex-scroll">
        <div class="codex-grid">${gridHtml}</div>
      </div>

      <button type="button" class="btn-ink is-primary" style="width:100%;flex-shrink:0;" id="btn-close-codex">合上图鉴</button>
    `;
    modal.hidden = false;
  }

  function showOfflineReportModal(rep) {
    const modal = $('#boss-result-modal');
    const body = $('#boss-result-body');
    if (!modal || !body || !rep) return;
    playSwordChime('victory');
    InkVfx.spawnSpiritBurst();
    const allies = Array.isArray(rep.allies) ? rep.allies : [];
    const maxBonus = Number(rep.max_offline_bonus_pct ?? state.world?.party?.max_offline_bonus_pct ?? 78);
    body.innerHTML = `
      <span class="modal-seal">${rep.trinity ? '三才剑阵 · 离线大丰收' : `${rep.party_count || 1}人剑阵 · 离线战报`}</span>
      <h3>离线历练 ${rep.minutes || 15} 分钟归来</h3>
      <p>${rep.trinity
        ? `战法牧铁三角默契配合，离线效率额外 +${rep.offline_bonus_pct || 0}%！全队同步精进！`
        : allies.length
          ? `${rep.party_count} 人剑阵协同挂机（离线加成 +${rep.offline_bonus_pct || 0}%），攻守疗齐备可激活三才剑阵 +30%！`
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
      <button type="button" class="btn-ink is-primary" style="width:100%;" id="btn-close-boss-modal">收入行囊</button>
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

  /* sw39: 初临青云 · 问道序章三幕水墨叙事弹卷 */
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

  // sw211: 重开新号 / 新建账号统一开局体验（清旧弹层 -> 回问道台 -> 先播全屏水墨序幕 -> 序幕毕无缝衔拔剑仪式）
  function launchFreshOpeningSequence({ forceIntro = true } = {}) {
    try { switchTab('dao'); } catch {}
    try { root.InkWiki?.close?.(); } catch {}
    ['#tomb-draw-overlay', '#boss-outcome-modal', '#trial-outcome-modal', '#auth-overlay'].forEach((sel) => {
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
          <p class="intro-story-p">「你如今尚在<strong>炼体初境</strong>，连引气都未入门。欲重铸剑骨、登临合道，须先吐纳修心、采药炼丹与出城试锋！」</p>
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
              <div class="intro-stamp-desc">启「历练」赴<strong>青竹山径</strong>，双击或划剑斩妖积修为。</div>
            </div>
          </div>
          <div class="intro-stamp-card">
            <span class="intro-stamp-num is-jade">贰</span>
            <div class="intro-stamp-body">
              <div class="intro-stamp-title">锻体塑剑</div>
              <div class="intro-stamp-desc">历经<strong>炼体至炼气</strong>，觉醒五行剑脉，亲手锻打本命飞剑。</div>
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
    // sw212: 全屏纯黑极致电影序幕 -> 自动渐变无缝拔剑 -> 直接消融入山海（零对话框、零「下一步」）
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

  // sw213: 手机轻量版「初入山海 · 操作与问道指引」直出弹层（序幕拔剑后自动呈现，也可在设置重开）
  function openMobileNewbieGuideOverlay() {
    if (!document.getElementById('m-newbie-guide-style')) {
      const st = document.createElement('style');
      st.id = 'm-newbie-guide-style';
      st.textContent = `
        #m-newbie-guide-ov{position:fixed;inset:0;z-index:9980;background:rgba(12,11,9,.78);display:flex;align-items:center;justify-content:center;padding:16px}
        #m-newbie-guide-ov[hidden]{display:none!important}
        .mng-card{width:min(94vw,430px);max-height:86vh;overflow-y:auto;background:#fbf7ee;border:1.5px solid #c7b48b;border-radius:10px;padding:16px 15px 14px;box-shadow:0 16px 42px rgba(0,0,0,.42);color:#231f1a}
        .mng-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
        .mng-chop{display:inline-flex;align-items:center;padding:2px 8px;border-radius:4px;background:#a82d20;color:#fff9ee;font-size:11px;font-weight:800;letter-spacing:1.5px}
        .mng-tag{font-size:11px;color:#7a6c56;font-weight:700}
        .mng-title{margin:0 0 6px;font-size:18px;font-weight:800;color:#1d1a16}
        .mng-lore{margin:0 0 10px;font-size:12.5px;line-height:1.55;color:#5a4f40}
        .mng-grid{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-bottom:10px}
        .mng-cell{background:#f3ecdc;border:1px solid #dfd3b8;border-radius:6px;padding:8px 9px;display:flex;flex-direction:column;gap:3px}
        .mng-cell strong{font-size:12px;color:#1f5e4b}
        .mng-cell span{font-size:11px;line-height:1.42;color:#52493d}
        .mng-route{background:#efe7d4;border-left:3px solid #2b6f5b;border-radius:4px;padding:7px 9px;font-size:11.5px;line-height:1.5;color:#2f2922;margin-bottom:12px}
        .mng-acts{display:flex;align-items:center;justify-content:space-between;gap:8px}
        .mng-sub{border:0;background:transparent;color:#7a6d59;font-size:12px;padding:6px 4px;cursor:pointer}
        .mng-cta{border:1px solid #8c2318;background:#a82d20;color:#fffaf0;border-radius:6px;padding:8px 16px;font-size:13px;font-weight:800;cursor:pointer}
      `;
      document.head.appendChild(st);
    }
    let ov = $('#m-newbie-guide-ov');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'm-newbie-guide-ov';
      ov.setAttribute('role', 'dialog');
      ov.setAttribute('aria-modal', 'true');
      ov.innerHTML = `
        <div class="mng-card">
          <div class="mng-head">
            <span class="mng-chop">初入山海</span>
            <span class="mng-tag">新手操作与修行指引</span>
          </div>
          <h3 class="mng-title">引仙剑已醒 · 极速上手指南</h3>
          <p class="mng-lore">杂根凡胎执引仙剑入道，先熟悉四大核心界面，随后沿顶部八步指引轻松起手：</p>
          <div class="mng-grid">
            <div class="mng-cell"><strong>① 问道台 · 挥剑挂机</strong><span>点底部挥剑斩妖，右上角可随时切「极简卡牌 / 3D画卷 / 大世界」。</span></div>
            <div class="mng-cell"><strong>② 修行 · 八卦与功法</strong><span>点亮引仙剑八卦宝盘、升级吐纳功法、突破境界与加入宗门。</span></div>
            <div class="mng-cell"><strong>③ 洞府 · 智能排日程</strong><span>采药、伐木、炼丹、锻器与天材地宝开炉，支持一键智能排期。</span></div>
            <div class="mng-cell"><strong>④ 行囊与历练 · 典籍</strong><span>方格行囊选中即用；历练打妖王爬塔；设置页可查「山海典籍」。</span></div>
          </div>
          <div class="mng-route"><strong>推荐起步：</strong>先去【洞府】采药伐木 → 炼成聚气丹 → 【行囊】服丹破层 → 点亮引仙剑八卦！</div>
          <div class="mng-acts">
            <button type="button" class="mng-sub" data-mng-act="later">稍后再看</button>
            <button type="button" class="mng-cta" data-mng-act="start">踏入剑途 · 开启指引</button>
          </div>
        </div>
      `;
      ov.addEventListener('click', async (e) => {
        if (e.target === ov) { ov.hidden = true; return; }
        const btn = e.target.closest('[data-mng-act]');
        if (!btn) return;
        const a = btn.dataset.mngAct;
        ov.hidden = true;
        if (a === 'start') {
          const cur = state.world?.xx?.guide8?.current_step;
          if (cur && cur.id === 'g1_intro' && !cur.done) {
            await doAction('xx_guide8_ack', {}, true);
          }
          switchTab('dao');
          playSwordChime('victory');
          toast('新手问道指引已开启，可点击顶部指引条一键前往！');
        }
      });
      document.body.appendChild(ov);
    }
    ov.hidden = false;
    state.g1IntroAutoPrompted = true;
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
    if (state.world?.sword_drawn === false && !state.drawDone) {
      const ov = $('#tomb-draw-overlay');
      if (ov && ov.hidden) openTombDraw();
    } else if (state.world?.xx?.guide8?.active && !state.world?.xx?.guide8?.dismissed) {
      const g8Cur = state.world.xx.guide8.current_step;
      if (!g8Cur || (g8Cur.id === 'g1_intro' && !g8Cur.done)) {
        openMobileNewbieGuideOverlay();
      }
    } else if (isFreshAccount(state.world)) {
      spiritSay('引仙剑已出鞘，先天八卦初转。');
    }
  }

  /* P3-1: 古剑冢开篇拔剑仪式 */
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
    } catch (_err) {
      use3D = false;
    }
    ov.classList.toggle('is-webgl-draw', use3D);
    if (use3D) {
      root.WebGLCeremonies.updateTombDraw?.(0);
    }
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
    if (txt) txt.textContent = '✨ 嗡——古剑胚破石出鞘，引仙之道由此开启！';
    if (btn) { btn.disabled = true; btn.textContent = '⚔️ 古剑已出鞘！'; }
    await doAction('sword_draw_complete', {});
    setTimeout(() => {
      root.WebGLCeremonies?.stopTombDraw?.();
      const ov = $('#tomb-draw-overlay');
      if (ov) {
        ov.classList.remove('is-webgl-draw');
        ov.hidden = true;
      }
      InkVfx.spawnSpiritBurst();
      spiritSay('嗡……感谢主人唤醒沉睡千年的剑胚！');
    }, 650);
  }

  /* P3-2: 铸剑炉 · 60fps 趣味淬火打铁节奏小游戏 */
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
        <button type="button" class="btn-ink is-primary" id="btn-forge-strike" ${canAfford ? '' : 'disabled'}>${canAfford ? '落锤淬火' : '灵金不足'}</button>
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
      InkVfx.spawnSpiritBurst();
      renderForgeModal();
      setTimeout(() => {
        const modal = $('#forge-modal');
        if (modal && !modal.hidden) startForgeLoop();
      }, 480);
    } else {
      startForgeLoop();
    }
  }

  /* P3-3: 山海奇遇 · 水墨卷轴随机事件弹卷 */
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
          ${charges > 0 ? `<button type="button" class="btn-ink is-primary" id="btn-adv-next">再寻一桩 (余${charges}令)</button>` : ''}
          <button type="button" class="btn-ink" id="btn-close-adv">收卷启程</button>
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

  async function triggerAscension({ useElixir = false, useJindan = false, siteId = null } = {}) {
    if (state.tribulating || !state.world) return false;
    const w = state.world, asc = w.ascension || {};
    if (w.sword_tomb?.active_battle || w.endless_trial?.active) {
      toast('请先结束当前挑战再登台');
      return false;
    }
    const site = root.InkAscension.resolve(siteId ?? asc.stage ?? getCurrentRealmStage());
    if (site.stage > Number(asc.stage ?? 0)) return false;
    const basePal = MORPH_PALETTES[w.flying_sword?.morph || 'qing'] || MORPH_PALETTES.qing;
    const talent = w.class_talent?.current;
    root.WebGLInkStage?.setPaused?.(true);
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
      root.WebGLInkStage?.setPaused?.(shouldPauseWebGL());
      renderAll();
      root.ScheduleModal?.refresh?.();
    }
    if (result?.success) {
      spiritSay(result.is_sword_incarnation ? '人剑合一，剑灵化形出世！' : `恭贺主人渡过「${result.trib_name}」，晋入${result.to_realm}！`);
      if ((result.unlock_talent_choice || state.world?.class_talent?.pending_choice) && !state.world?.class_talent?.current?.id)
        setTimeout(() => openTalentModal(true), 120);
    }
    return true;
  }

  function playTribulationSequence(trib) {
    const overlay = $('#tribulation-overlay');
    if (!overlay || !trib) return;
    state.tribulating = true;
    root.InkWeather?.trial(true);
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
        : trib.used_elixir ? '升仙台 · 护体金丹护法' : '升仙台 · 渡劫破境';
    }
    if (titleEl) titleEl.textContent = trib.trib_name || '升仙台 · 渡劫破境';
    if (subEl) subEl.textContent = `${trib.from_realm} → ${trib.to_realm} · 渡劫成率 ${trib.rate}%`;
    if (sealEl) { sealEl.hidden = true; sealEl.classList.remove('is-fail'); }
    if (resCard) resCard.hidden = true;
    if (progBox) progBox.hidden = false;
    if (mortalSvg && swordSvg) {
      mortalSvg.classList.remove('is-dissolving');
      swordSvg.classList.remove('is-reborn');
      if (isIncarnateTrib) {
        mortalSvg.hidden = false;
        swordSvg.hidden = true;
      } else {
        mortalSvg.hidden = true;
        swordSvg.hidden = false;
      }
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
    const palette = {
      ...basePal,
      edge: state.world?.class_talent?.current?.color || basePal.edge,
    };
    let use3D = false;
    try {
      use3D = Boolean(
        root.WebGLCeremonies
        && typeof root.WebGLCeremonies.startTribulation === 'function'
        && root.WebGLCeremonies.startTribulation($('#trib-canvas'), { swordShape, palette })
      );
    } catch (_err) {
      use3D = false;
    }
    overlay.classList.toggle('is-webgl-trib', use3D);
    if (!use3D) {
      TribulationFx.start();
    }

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
        if (use3D) {
          root.WebGLCeremonies?.strikeTribulation?.(step, totalBolts, isLast);
        } else {
          TribulationFx.strike(isLast && trib.success);
        }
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
        // 最后一道天雷劈落时，小剑修肉身化作剑光重铸为本命飞剑！
        if (isIncarnateTrib && isLast && trib.success && mortalSvg && swordSvg) {
          mortalSvg.classList.add('is-dissolving');
          setTimeout(() => {
            mortalSvg.hidden = true;
            swordSvg.hidden = false;
            swordSvg.classList.add('is-reborn');
            if (!use3D) TribulationFx.burstSuccess();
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

      // 渡劫结算阶段
      if (use3D) {
        root.WebGLCeremonies?.finishTribulation?.(Boolean(trib.success));
      }
      if (trib.success) {
        if (!use3D) TribulationFx.burstSuccess();
        playSwordChime('victory');
        if (sealEl) {
          sealEl.textContent = isIncarnateTrib ? '以身化剑' : '破境成功';
          sealEl.classList.remove('is-fail');
          sealEl.hidden = false;
        }
        if (statusEl) {
          statusEl.textContent = isIncarnateTrib
            ? '人剑合一！从此以本命飞剑之躯凌空割草、剑挑万物！'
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
            <button type="button" class="btn-ink is-primary" style="width:100%;" id="btn-close-trib">${allowSchoolChoice ? '引气入剑 · 炼气择派' : '收剑出关'}</button>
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
            <button type="button" class="btn-ink is-primary" style="width:100%;" id="btn-close-trib">稳固心境，择机再渡</button>
          `;
          resCard.hidden = false;
        }
      }
    };

    setTimeout(nextBolt, 350);
  }

  function resetLocalRunState() {
    state.drawDone = false;
    state.drawProgress = 0;
    state.g1IntroAutoPrompted = false;
    state.lastExp = 0;
    state.expSamples = [];
    state.localKills = 0;
    state.lastOrbForm = '';
    state.lastSwordShapeKey = '';
    state.combo = 0;
    state.pendingSweepSlain = 0;
    state.pendingSpecialKills = { treasure: 0, shield: 0, split: 0 };
    state.lastSpecialSpawnNoticeAt = 0;
    state.intentCharge = 0;
    state.spiritSkillReadyAt = 0;
    state.lastGiftQuote = '';
    state.hudCache = {};
    state.lastTabHtml = {};
    state.guideLocalDismissed = null;
    state.guideClaimStepId = null;
    state.prevUnlocks = null;
    state.adventureMode = null;
    state.squadTargetArea = '';
    state.activeTipKey = null;
    state.activeTipPinned = false;
    const tipEl = $('#artifact-tooltip');
    if (tipEl) tipEl.hidden = true;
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
    const rdb = $('#mob-rare-drop-banner');
    if (rdb) {
      rdb.classList.remove('is-showing');
      rdb.hidden = true;
    }
    const chBtn = $('#btn-mob-open-chest');
    if (chBtn) chBtn.hidden = true;
    state.introStoryScene = 0;
    state.introStoryDismissed = false;
    state.introFreshBubbleShown = false;
    state.g1IntroAutoPrompted = false;
    const im = $('#intro-dialogue-modal');
    if (im) im.hidden = true;
    state.logs = [];
    state.mobileLockCasting = false;
    state.mobileLockedMob = null;
    state.mobileCastInFlight = false;
    state.mobileLastSeal = { element: null, expiresAt: 0 };
    state.cardLiteRewExp = 0;
    state.cardLiteRewGold = 0;
    state.cardLiteRewChips = [];
    state.cardLiteRowKey = '';
    state.mobileSpellCooldowns = {};
    InkVfx.clearLockedMob?.();
    const fl = $('#float-layer');
    if (fl) fl.innerHTML = '';
    const cb = $('#combo-badge');
    if (cb) cb.hidden = true;
  }

  const UNLOCK_FALLBACK_HINTS = {
    cultivate: '踏入剑途即开【修行】',
    dongfu: '踏入剑途即开【洞府】',
    dongfu_farm: '踏入剑途即开【洞府采集】',
    dongfu_alchemy: '踏入剑途即开【洞府炼丹】',
    dongfu_craft: '踏入剑途即开【洞府锻造】',
    dongfu_library: '突破至炼气境开启【洞府藏经阁】',
    sword_tomb: '突破至炼气境开启【剑冢妖王】',
    spirit_realms: '突破至筑基境开启【山海灵境】',
    sword_school: '突破至炼气境开启【剑道六流】',
    squad: '突破至炼气境开启【组队挂机】',
    spirit_bond: '突破至筑基境开启【剑灵伴身】',
    advanced: '突破至炼气境开启【剑冢妖王 · 无尽试炼】',
  };
  const UNLOCK_FALLBACK_TAGS = {
    cultivate: '已启',
    dongfu: '已启',
    dongfu_farm: '已启',
    dongfu_alchemy: '已启',
    dongfu_craft: '已启',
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
      InkVfx.spawnSpiritBurst();
      const first = newly[0];
      const msg = UNLOCK_CELEBRATE_TEXT[first] || '✨ 新玩法已开启！';
      toast(msg);
      spiritSay(msg.replace(/^✨\s*/, ''));
    }
  }

  function syncFeatureUnlockNav() {
    const u = readUnlocks();
    for (const feat of ['cultivate', 'dongfu']) {
      const btn = $(`.nav-item[data-tab="${feat}"]`);
      if (!btn) continue;
      const locked = !u.all_unlocked && !u[feat];
      btn.classList.toggle('is-feat-locked', locked);
      btn.setAttribute('aria-disabled', locked ? 'true' : 'false');
      if (locked) {
        btn.dataset.lockTag = getUnlockShortTag(feat);
        btn.title = getUnlockHint(feat);
      } else {
        delete btn.dataset.lockTag;
        btn.removeAttribute('title');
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
        if (state.activeTab === 'bag') renderBagTab();
      });
    }
    if (data.world) root.HeroWardrobe?.syncFromWorld?.(data.world);
    if (Array.isArray(data.accounts)) state.accounts = data.accounts;
    if (data.authenticated === false) {
      state.session = data;
      state.view = null;
      state.world = null;
      resetLocalRunState();
      const tombOv = $('#tomb-draw-overlay');
      if (tombOv && !tombOv.hidden) {
        root.WebGLCeremonies?.stopTombDraw?.();
        tombOv.classList.remove('is-webgl-draw');
        tombOv.hidden = true;
      }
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
    state.world = data.world || null;
    root.ItemInspector?.syncWorld?.(state.world);

    if (state.world) {
      const authOv = $('#auth-overlay');
      if (authOv) authOv.hidden = true;
      const self = state.world.self || {};
      const expNow = Number(self.exp ?? state.view?.saved_ability?.exp ?? 0);

      if (prevExp > 0 && expNow > prevExp) {
        const gain = expNow - prevExp;
        state.localKills += 1;
        state.expSamples.push({ t: Date.now(), g: gain });
        const cutoff = Date.now() - 60000;
        state.expSamples = state.expSamples.filter((x) => x.t >= cutoff);
        spawnFloat('+' + fmtNum(gain) + ' 修为', 'is-exp', 28);
        chargeIntent(14);
      }
      state.lastExp = expNow;

      // 同步剑灵主动助战绝技冷却时间
      const ask = state.world.spirit_bond?.active_skill || null;
      if (ask) {
        const readyIn = Number(ask.ready_in || 0);
        if (readyIn > 0) {
          state.spiritSkillReadyAt = Date.now() + readyIn * 1000;
        } else if (Date.now() - state.lastSpiritCastAt > 1200) {
          state.spiritSkillReadyAt = 0;
        }
      }

      // 同步剑冢妖王战倒计时与新结算弹卷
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
        showBossResultModal(out);
      }

      // 同步 30 秒无尽五人割草试炼倒计时与新战报弹卷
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
        showTrialOutcomeModal(tOut);
      }

      const evs = state.world.events || [];
      if (evs.length) {
        const latest = evs[evs.length - 1];
        const rawMsg = typeof latest === 'string' ? latest : (latest?.text || latest?.message || '');
        const msg = loreText(rawMsg);
        if (msg && (!state.logs[0] || state.logs[0].text !== msg)) {
          const isLoot = /掉落|获得|极品|绝世|稀有|精良|法宝|灵|首通|渡劫|奇遇|神匠/.test(msg);
          pushLog(msg, isLoot ? 'is-loot' : '');
        }
      }

      // sw211: 新账号自动弹出全屏纯黑水墨序幕（服务端未读且本地未读，且当前未在播放）
      if (
        state.world.intro_story?.seen === false
        && !state.introStoryDismissed
        && !readIntroSeenLocal()
      ) {
        if (!isIntroStoryOpen()) openIntroStory(0);
      }

      // sw211: 新入世或重修轮回时，自动触发碎剑谷拔剑仪式（严格等待全屏水墨序幕播毕/跳过后才弹出）
      if (!isIntroStoryOpen() && state.world.sword_drawn === false && !state.drawDone) {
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
        && g8Entry?.active
        && !g8Entry?.dismissed
        && g8EntryCur?.id === 'g1_intro'
        && !g8EntryCur?.done
      ) {
        const tombOv = $('#tomb-draw-overlay');
        const authOv = $('#auth-overlay');
        if ((!tombOv || tombOv.hidden) && (!authOv || authOv.hidden)) {
          state.g1IntroAutoPrompted = true;
          openMobileNewbieGuideOverlay();
        }
      }

      // 新号剑灵首句呼应初临青云剧情
      if (isFreshAccount(state.world) && !state.introFreshBubbleShown) {
        state.introFreshBubbleShown = true;
        const initBubble = $('#spirit-bubble');
        if (initBubble) initBubble.textContent = '初临青云，拔剑问道。';
      }

      // 实时检测渐进功能解锁并播报水墨欢庆提示
      detectNewUnlocks();

      // 同步地面掉落、隐杂物过滤与首领宝箱
      syncMobileDropsAndChests(state.world, data);
    }
    renderAll();
    root.ScheduleModal?.refresh?.();
    if (!state._moyuLoaderFinished) {
      state._moyuLoaderFinished = true;
      root.MoyuLoader?.finish?.();
    }
  }

  const REALM_STAGE_NAMES_FALLBACK = [
    '炼体境', '炼气境', '筑基境', '金丹境', '元婴境',
    '化神境', '炼虚境', '合体境', '大乘境', '渡劫境',
  ];

  function getCurrentRealmStage() {
    const w = state.world || {};
    return Math.max(0, Number(w.sword_evolution?.realm_stage ?? w.ascension?.stage ?? w.self?.realm_stage ?? 0));
  }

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
    if (!isCrush) return false;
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
      const rawName = alive.name || alive.label || '稻草人';
      const dispName = loreText(rawName);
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

  function isAnyModalOpen() {
    const ids = [
      'auth-overlay', 'intro-dialogue-modal', 'sword-studio-modal', 'boss-result-modal', 'talent-modal', 'forge-modal',
      'adventure-modal', 'story-modal', 'codex-modal', 'tomb-draw-overlay', 'tribulation-overlay',
    ];
    return ids.some((id) => {
      const el = $('#' + id);
      return el && !el.hidden;
    });
  }

  function spawnFloat(text, cls = '', offsetX = 0) {
    if (!state.showFloatText) return;
    const layer = $('#float-layer');
    if (!layer) return;
    const nums = $$('.float-num', layer);
    while (nums.length >= 2) {
      nums.shift().remove();
    }
    const div = document.createElement('div');
    div.className = 'float-num ' + cls;
    div.textContent = text;
    const lane = state.floatLane % 2;
    state.floatLane = (state.floatLane + 1) % 2;
    div.style.top = lane === 0 ? '26%' : '34%';
    const clampedOffset = Math.max(-28, Math.min(28, Number(offsetX || 0)));
    const jitter = Math.round((Math.random() - 0.5) * 30) + clampedOffset;
    div.style.left = `calc(50% + ${jitter}px)`;
    layer.appendChild(div);
    setTimeout(() => div.remove(), 980);
  }

  function spawnSpecialFloat(text, cls = 'is-special-gold') {
    if (!text) return;
    const layer = $('#float-layer');
    if (!layer) return;
    $$('.float-special', layer).forEach((el) => el.remove());
    const div = document.createElement('div');
    div.className = 'float-special ' + cls;
    div.textContent = text;
    layer.appendChild(div);
    setTimeout(() => div.remove(), 1520);
  }

  function handleSpecialSpawnNotice(kind, label) {
    if (document.hidden || state.tab !== 'dao') return;
    const now = Date.now();
    if (now - state.lastSpecialSpawnNoticeAt < 1800) return;
    state.lastSpecialSpawnNoticeAt = now;
    const k = String(kind || '');
    if (k === 'treasure') {
      spawnSpecialFloat('🪙 聚宝灵蟾现身！划剑追斩！', 'is-special-gold');
      playSwordChime('coin');
    } else if (k === 'shield') {
      spawnSpecialFloat('🛡️ 玄甲魔将降临！连斩破盾！', 'is-special-shield');
    } else if (k === 'split') {
      spawnSpecialFloat('🌀 裂魂墨影来袭！', 'is-special-split');
    } else if (label) {
      spawnSpecialFloat(`${label}现身！`, 'is-special-gold');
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
        spirit_skill_q: '突破至【炼体六层】即可领悟剑气绝技！',
        ult_wanjian_e: '渡劫晋入【炼气境】即可领悟终极奥义【万剑归宗】！',
      },
    };
  }

  function triggerUlt() {
    const su = readSkillUnlocks();
    if (!su.ult_wanjian_e) {
      toast(su.hints?.ult_wanjian_e || '渡劫晋入【炼气境】即可领悟终极奥义【万剑归宗】！');
      return;
    }
    const sch = getActiveSchool(state.world);
    const ultName = sch.skills.ult?.name || '万剑归宗';
    if (state.intentCharge >= 100) void triggerWanJianUlt();
    else toast(`继续挥剑积蓄剑意，满 100% 即可释放「${ultName}」！`);
  }

  async function toggleAutoHunt() {
    const hunting = !!state.world?.zone?.hunting;
    if (hunting) {
      await doAction('zone_stop', {});
      toast('已收剑静修');
    } else {
      await doAction('zone_hunt', { skill_id: primarySkillId() });
      toast('已开启自动御敌挂机');
    }
  }

  function chargeIntent(amount) {
    if (!readSkillUnlocks().ult_wanjian_e) return;
    state.intentCharge = Math.min(100, state.intentCharge + amount);
    renderIntentBar();
    if (state.intentCharge >= 100 && state.tab === 'dao' && Date.now() - state.lastUltAt >= 1400) {
      void triggerWanJianUlt();
    }
  }

  function renderIntentBar() {
    const sch = getActiveSchool(state.world);
    const ultName = sch.skills.ult?.name || '万剑归宗';
    const fill = $('#intent-fill');
    const btn = $('#btn-ult');
    const lbl = $('#ult-lbl');
    const su = readSkillUnlocks();
    if (btn) {
      btn.hidden = !su.ult_wanjian_e;
      if (!su.ult_wanjian_e) {
        syncMobileSkillNextHint(su);
        return;
      }
    }
    if (fill) fill.style.width = state.intentCharge + '%';
    syncMobileSkillNextHint(su);
    if (btn) {
      const pct = Math.max(0, Math.min(100, Math.round(Number(state.intentCharge || 0))));
      const ready = pct >= 100;
      btn.classList.toggle('is-ready', ready);
      btn.style.setProperty('--ult-pct', `${pct}%`);
      const shortUlt = ultName.length > 4 ? ultName.slice(0, 4) : ultName;
      const pctEl = $('#ult-pct');
      if (pctEl) {
        pctEl.textContent = ready ? '满蓄' : `${pct}%`;
        if (lbl) lbl.textContent = shortUlt;
      } else {
        const txt = ready ? `${shortUlt}!` : `${shortUlt} ${pct}%`;
        if (lbl) lbl.textContent = txt;
        else btn.textContent = txt;
      }
    }
  }

  async function triggerWanJianUlt() {
    if (!readSkillUnlocks().ult_wanjian_e) return;
    if (state.intentCharge < 100) return;
    if (Date.now() - state.lastUltAt < 1400) return;
    state.lastUltAt = Date.now();
    state.intentCharge = 0;
    renderIntentBar();
    const sch = getActiveSchool(state.world);
    const ultNameInit = sch.skills.ult?.name || '万剑归宗';
    const pal = MORPH_PALETTES[state.world?.flying_sword?.morph || 'qing'] || MORPH_PALETTES.qing;
    const vfxColor = sch.color || pal.vfx;
    const ultOpt = { schoolId: sch.id, vfxStyle: sch.vfx_style, skillName: ultNameInit };
    const clearedRaw = state.cardLiteMode
      ? cardLiteHit(Math.round((readAbility().dcMax || 20) * 4.5), true, ultNameInit, true, 'ult', vfxColor)
      : InkVfx.castUlt(vfxColor, ultOpt);
    const clearedCnt = typeof clearedRaw === 'number' ? clearedRaw : Number(clearedRaw?.slain || clearedRaw?.cleared || 0);
    if (clearedCnt > 0) {
      addCombo(clearedCnt);
      if (!state.world?.sword_tomb?.active_battle) {
        queueWaveSweep(clearedCnt);
      }
    }
    playSwordChime('ult');
    const stg = $('#sword-stage');
    if (stg) {
      stg.classList.remove('is-ult-shake');
      void stg.offsetWidth;
      stg.classList.add('is-ult-shake');
      setTimeout(() => stg.classList.remove('is-ult-shake'), 400);
    }
    const targetName = currentTarget().name;
    const activeBossBefore = state.world?.sword_tomb?.active_battle || null;
    const res = await doAction('sword_ult', {}, true);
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
    if (state.cardLiteMode) {
      pushCardRewardChips(
        [{ text: ur.is_boss ? `${ultName}·重创妖王` : `${ultName}·清场×${Math.max(1, clearedCnt)}`, cls: 'is-drop' }],
        Number(ur.exp_gain || 0),
        Number(ur.gold_gain || 0)
      );
    }
    spawnFloat(`${ultName} · -${fmtNum(realDmg)}!`, 'is-crit', 0);
    const healAmt = Number(ur.heal_amt || 0);
    const shieldPct = Number(ur.shield_pct || 0);
    const freezeSec = Number(ur.freeze_sec || 0);
    setTimeout(() => {
      if (shieldPct > 0) spawnFloat(`${ultName} · 护盾+${shieldPct}%`, 'is-loot', -20);
      else if (healAmt > 0) spawnFloat(`${ultName} · 气血+${fmtNum(healAmt)}`, 'is-exp', -20);
      else if (freezeSec > 0) spawnFloat(`${ultName} · 定身${freezeSec}s`, 'is-exp', -20);
      else if (ur.effect_note) spawnFloat(String(ur.effect_note), 'is-loot', -20);
      else spawnFloat(
        isBossCrush ? '境界碾压!' : ur.is_boss ? '重创妖王!' : clearedCnt > 1 ? `清屏割草 ×${clearedCnt}!` : '剑意共鸣!',
        'is-loot',
        -20
      );
    }, 180);
    spiritSay(ur.is_boss ? `「${ultName}」齐发，重创剑冢妖王！` : `「${ultName}」倾泻，妖潮灰飞烟灭！`);
    pushLog(
      ur.is_boss
        ? `剑意圆满，「${ultName}」重创 ${targetName}（-${fmtNum(realDmg)}）！`
        : `「${ultName}」清屏！一举横扫 ${Math.max(1, clearedCnt)} 只妖物（-${fmtNum(realDmg)}）！`,
      'is-crit'
    );
  }

  function shouldPauseWebGL(tabOverride) {
    const activeTab = tabOverride || state.tab;
    return Boolean(state.cardLiteMode || document.hidden || activeTab !== 'dao');
  }

  function syncCardLiteModeUI() {
    const on = Boolean(state.cardLiteMode);
    document.body.classList.toggle('is-card-lite', on);
    const stage = $('#sword-stage');
    if (stage) stage.classList.toggle('is-card-lite', on);
    const btn = $('#btn-card-lite-toggle');
    if (btn) {
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    const lbl = $('#card-lite-toggle-lbl');
    if (lbl) lbl.textContent = on ? '切3D画卷' : '卡牌省电';
    root.WebGLInkStage?.setPaused?.(shouldPauseWebGL());
    const arena = $('#card-clash-arena');
    const actScene = $('#activity-stage-scene');
    if (arena) {
      const inNonCombat = Boolean(actScene && !actScene.hidden);
      arena.hidden = !on || inNonCombat;
    }
  }

  function buildCardLiteFoes(w, tgt, ab) {
    const activeBoss = w.sword_tomb?.active_battle || null;
    const activeTrial = !activeBoss ? (w.endless_trial?.active || null) : null;
    const tgtSpecies = w.target?.species || tgt.species || '';
    const mobSprite = mobSpriteUrl(tgt.name, tgtSpecies);
    const areaLabel = loreText(String(w.zone?.area_name || w.zone?.area || '青竹山径').replace(/^\d+:/, ''));
    const foeRealm = String(w.target?.realm_name || tgt.realmName || areaLabel);

    if (activeBoss) {
      const bMax = Math.max(1, Number(activeBoss.max_hp ?? tgt.maxHp ?? 1000));
      const bHp = Math.max(0, Number(activeBoss.hp ?? tgt.hp ?? bMax));
      const waveIdx = Number(activeBoss.wave_idx ?? 0);
      const waveTotal = Number(activeBoss.wave_total ?? 4);
      const isFinalBoss = waveIdx >= Math.max(1, waveTotal - 1);
      const isP2 = bMax > 0 && (bHp / bMax) <= 0.5;
      const bossSp = (isP2 && activeBoss.species_p2) ? activeBoss.species_p2 : (activeBoss.species_p1 || activeBoss.boss_id || tgtSpecies);
      const bossName = (isP2 && activeBoss.true_form_name) ? String(activeBoss.true_form_name) : String(tgt.name || activeBoss.name || '剑冢妖王');
      const bossSprite = mobSpriteUrl(bossName, bossSp);
      const guardSprite = mobSpriteUrl('妖王护卫', 'shield_guard');
      const foes = [{
        id: 'boss_main',
        name: bossName,
        badge: '王',
        sub: foeRealm,
        img: bossSprite,
        hp: bHp,
        maxHp: bMax,
        isBoss: true,
      }];
      if (!isFinalBoss) {
        const gMax = Math.max(120, Math.round(bMax * 0.25));
        foes.unshift({ id: 'guard_l', name: '妖王护卫', badge: '卫', sub: '护法', img: guardSprite, hp: gMax, maxHp: gMax, isBoss: false });
        foes.push({ id: 'guard_r', name: '妖王护卫', badge: '卫', sub: '护法', img: guardSprite, hp: gMax, maxHp: gMax, isBoss: false });
      }
      return foes;
    }

    const baseMax = Math.max(60, Number(tgt.maxHp || 100), Math.round((ab.dcMax || 18) * 3.6));
    const count = activeTrial ? 4 : 3;
    const baseName = String(tgt.name || '山海妖兽');
    return Array.from({ length: count }, (_, idx) => {
      const isMid = idx === Math.floor(count / 2);
      const scale = isMid ? 1.15 : 0.85;
      const mHp = Math.max(40, Math.round(baseMax * scale));
      return {
        id: `mob_${idx}`,
        name: baseName,
        badge: activeTrial ? '潮' : (isMid && tgt.elite ? '精' : '妖'),
        sub: isMid ? foeRealm : `${areaLabel}·${idx + 1}`,
        img: mobSprite,
        hp: mHp,
        maxHp: mHp,
        isBoss: false,
      };
    });
  }

  function renderCardClashArena(w) {
    if (!state.cardLiteMode || !w) return;
    const arena = $('#card-clash-arena');
    if (!arena) return;
    const actScene = $('#activity-stage-scene');
    const inNonCombat = Boolean(actScene && !actScene.hidden);
    arena.hidden = inNonCombat;
    if (inNonCombat) return;

    const self = w.self || {};
    const zone = w.zone || {};
    const fs = w.flying_sword || {};
    const ab = readAbility();
    const tgt = currentTarget();
    const activeBoss = w.sword_tomb?.active_battle || null;
    const activeTrial = !activeBoss ? (w.endless_trial?.active || null) : null;
    const areaLabel = loreText(String(zone.area_name || zone.area || '青竹山径').replace(/^\d+:/, ''));

    // 1. 维护上阵敌方列表（1~4 张敌方卡）
    const areaKey = `${zone.area || ''}:${tgt.name || ''}:${activeBoss ? `${activeBoss.boss_id}:${activeBoss.wave_idx || 0}` : (activeTrial ? 'trial' : 'hunt')}`;
    if (state.cardLiteAreaKey !== areaKey || !Array.isArray(state.cardLiteFoes) || !state.cardLiteFoes.length) {
      state.cardLiteAreaKey = areaKey;
      state.cardLiteFoes = buildCardLiteFoes(w, tgt, ab);
      state.cardLiteRowKey = '';
    } else if (activeBoss) {
      const bNode = state.cardLiteFoes.find((f) => f.isBoss);
      if (bNode) {
        bNode.maxHp = Math.max(1, Number(activeBoss.max_hp ?? tgt.maxHp ?? bNode.maxHp));
        bNode.hp = Math.max(0, Number(activeBoss.hp ?? tgt.hp ?? 0));
      }
    }

    // 2. 维护下阵我方列表（单刷 1 人 / 玩家组队最多 5 人，主角卡内置气血 + 灵力双条）
    const sq = w.squad_idle || {};
    const cb = (w.xx && w.xx.combat) ? w.xx.combat : {};
    const heroHp = Math.max(0, Math.round(Number(cb.hp ?? self.hp ?? ab.hp ?? ab.maxHp ?? 100)));
    const heroMaxHp = Math.max(1, Math.round(Number(cb.max_hp ?? self.max_hp ?? ab.maxHp ?? 100)));
    const heroMp = Math.max(0, Math.round(Number(cb.mp ?? self.mp ?? 50)));
    const heroMaxMp = Math.max(1, Math.round(Number(cb.max_mp ?? self.max_mp ?? 50)));
    const heroAvatar = selfAvatarUrl(w);
    const selfRealmShort = String(w.ascension?.realm_name || realmByLevel(ab.lv)).replace(/境·/, '·');
    const squadMems = (sq.mode === 'squad' && Array.isArray(sq.members) && sq.members.length > 0)
      ? sq.members.slice(0, 5)
      : [{
          account_id: 'self',
          name: String(self.name || '无名剑修'),
          realm: selfRealmShort,
          power: ab.power,
          is_leader: true,
          is_self: true,
        }];
    const allyCards = squadMems.map((m, idx) => ({
      id: String(m.account_id || `ally_${idx}`),
      name: String(m.name || '道友').slice(0, 6),
      sub: String(m.realm || selfRealmShort).replace(/境·/, '·'),
      isSelf: Boolean(m.is_self),
      isLeader: Boolean(m.is_leader),
      badge: m.is_self ? `+${Number(fs.forge_lv || 0)}` : (m.is_leader ? '队' : '友'),
      avatar: m.is_self ? heroAvatar : '',
      glyph: String(m.name || '剑').slice(0, 1),
      hp: m.is_self ? heroHp : 100,
      maxHp: m.is_self ? heroMaxHp : 100,
      mp: m.is_self ? heroMp : 100,
      maxMp: m.is_self ? heroMaxMp : 100,
    }));

    const foeRowEl = $('#cc-foe-row');
    const heroRowEl = $('#cc-hero-row');
    const structKey = `${areaKey}|f:${state.cardLiteFoes.map((f) => f.id).join(',')}|a:${allyCards.map((a) => `${a.id}:${a.name}:${a.badge}:${a.avatar}`).join(',')}`;
    if (state.cardLiteRowKey !== structKey) {
      state.cardLiteRowKey = structKey;
      if (foeRowEl) {
        foeRowEl.className = `cc-row is-foe-row ${state.cardLiteFoes.length === 1 ? 'is-solo' : (state.cardLiteFoes.length >= 4 ? 'is-compact' : '')}`;
        foeRowEl.innerHTML = state.cardLiteFoes.map((f) => {
          const pct = Math.max(0, Math.min(100, Math.round((f.hp / Math.max(1, f.maxHp)) * 100)));
          return `
            <div class="cc-card is-foe ${f.isBoss ? 'is-boss' : ''}" data-cc-foe="${esc(f.id)}">
              <div class="cc-avatar-ring is-foe">
                <img src="${esc(f.img)}" alt="${esc(f.name)}">
                <span class="cc-foe-badge">${esc(f.badge)}</span>
              </div>
              <div class="cc-card-meta">
                <strong class="cc-name">${esc(f.name)}</strong>
                <span class="cc-sub">${esc(f.sub)}</span>
                <div class="cc-hp-track"><div class="cc-hp-fill is-foe" data-cc-foe-fill="${esc(f.id)}" style="width:${pct}%"></div></div>
                <span class="cc-hp-txt" data-cc-foe-txt="${esc(f.id)}">${fmtNum(Math.round(f.hp))}/${fmtNum(Math.round(f.maxHp))}</span>
              </div>
            </div>
          `;
        }).join('');
      }
      if (heroRowEl) {
        heroRowEl.className = `cc-row is-hero-row ${allyCards.length === 1 ? 'is-solo' : (allyCards.length >= 4 ? 'is-compact' : '')}`;
        heroRowEl.innerHTML = allyCards.map((a) => {
          const pct = Math.max(0, Math.min(100, Math.round((a.hp / Math.max(1, a.maxHp)) * 100)));
          const mpPct = Math.max(0, Math.min(100, Math.round((a.mp / Math.max(1, a.maxMp)) * 100)));
          return `
            <div class="cc-card is-hero ${a.isSelf ? 'is-self' : ''}" data-cc-ally="${esc(a.id)}">
              <div class="cc-avatar-ring is-hero">
                ${a.avatar
                  ? `<img src="${esc(a.avatar)}" alt="${esc(a.name)}">`
                  : `<span class="cc-avatar-glyph">${esc(a.glyph)}</span>`}
                <span class="cc-lv-chip">${esc(a.badge)}</span>
              </div>
              <div class="cc-card-meta">
                <strong class="cc-name">${esc(a.name)}</strong>
                <span class="cc-sub">${esc(a.sub)}</span>
                <div class="cc-vitals-stack">
                  <div class="cc-hp-track"><div class="cc-hp-fill is-hero" data-cc-ally-fill="${esc(a.id)}" style="width:${pct}%"></div></div>
                  <span class="cc-hp-txt" data-cc-ally-txt="${esc(a.id)}">${a.isSelf ? `血 ${fmtNum(a.hp)}/${fmtNum(a.maxHp)}` : '协同中'}</span>
                  ${a.isSelf ? `
                  <div class="cc-mp-track"><div class="cc-mp-fill" data-cc-ally-mp-fill="${esc(a.id)}" style="width:${mpPct}%"></div></div>
                  <span class="cc-mp-txt" data-cc-ally-mp-txt="${esc(a.id)}">灵 ${fmtNum(a.mp)}/${fmtNum(a.maxMp)}</span>
                  ` : ''}
                </div>
              </div>
            </div>
          `;
        }).join('');
      }
    } else {
      // Lightweight live HP & MP bar update without rebuilding DOM
      for (const f of state.cardLiteFoes) {
        const pct = Math.max(0, Math.min(100, Math.round((f.hp / Math.max(1, f.maxHp)) * 100)));
        const fill = foeRowEl?.querySelector(`[data-cc-foe-fill="${CSS.escape(f.id)}"]`);
        const txt = foeRowEl?.querySelector(`[data-cc-foe-txt="${CSS.escape(f.id)}"]`);
        if (fill) fill.style.width = `${pct}%`;
        if (txt) txt.textContent = `${fmtNum(Math.round(f.hp))}/${fmtNum(Math.round(f.maxHp))}`;
      }
      for (const a of allyCards) {
        if (!a.isSelf) continue;
        const pct = Math.max(0, Math.min(100, Math.round((a.hp / Math.max(1, a.maxHp)) * 100)));
        const mpPct = Math.max(0, Math.min(100, Math.round((a.mp / Math.max(1, a.maxMp)) * 100)));
        const fill = heroRowEl?.querySelector(`[data-cc-ally-fill="${CSS.escape(a.id)}"]`);
        const txt = heroRowEl?.querySelector(`[data-cc-ally-txt="${CSS.escape(a.id)}"]`);
        const mpFill = heroRowEl?.querySelector(`[data-cc-ally-mp-fill="${CSS.escape(a.id)}"]`);
        const mpTxt = heroRowEl?.querySelector(`[data-cc-ally-mp-txt="${CSS.escape(a.id)}"]`);
        if (fill) fill.style.width = `${pct}%`;
        if (txt) txt.textContent = `血 ${fmtNum(a.hp)}/${fmtNum(a.maxHp)}`;
        if (mpFill) mpFill.style.width = `${mpPct}%`;
        if (mpTxt) mpTxt.textContent = `灵 ${fmtNum(a.mp)}/${fmtNum(a.maxMp)}`;
      }
    }

    const sqCnt = allyCards.length;
    const modeLbl = activeBoss
      ? `剑冢第${activeBoss.layer}重 · 妖王战`
      : activeTrial
        ? '无尽试炼 · 30秒割草'
        : `${areaLabel} · ${sq.mode === 'squad' ? `组队 ${sqCnt}/5` : '单刷'}`;
    setTextIfChanged('cc-arena-area', modeLbl);
    setTextIfChanged('cc-foe-side-lbl', activeBoss ? `敌阵 · 剑冢妖王 (${state.cardLiteFoes.length}敌)` : `敌阵 · ${tgt.name || '妖潮'} (${state.cardLiteFoes.length}敌)`);
    setTextIfChanged('cc-hero-side-lbl', sqCnt > 1 ? `我方 · ${sqCnt}人玩家剑队` : '我方 · 独行剑修');
    const waveSlain = Number(zone.wave_slain || 0);
    const waveTarget = Math.max(1, Number(zone.wave_target || 10));
    setTextIfChanged('cc-wave-txt', activeBoss ? '妖王攻坚中' : `波次 ${waveSlain}/${waveTarget}`);
    setTextIfChanged('cc-kills-txt', `已斩 ${fmtNum(zone.kills || zone.session_kills || state.localKills || 0)}`);
    syncCardComboPill();
    renderCardRewardBar();
  }

  function resolveCardFxKind(hint, isUlt = false, crit = false) {
    if (root.InkPixelFx && typeof root.InkPixelFx.resolveArt === 'function') {
      return root.InkPixelFx.resolveArt(hint, isUlt, crit);
    }
    if (isUlt) return 'arcane';
    const raw = String(hint || '').toLowerCase();
    if (/fire|flame|crimson|chiyan|burn|灼|火|赤/.test(raw)) return 'fire';
    if (/thunder|lightning|metal|gold|leiting|金|雷|锋/.test(raw)) return 'lightning';
    if (/water|wood|ice|frost|lotus|jade|bing|shui|水|木|霜|莲/.test(raw)) return 'frost';
    if (crit) return 'arcane';
    return 'slash';
  }

  function triggerCardClashAnim(dmg, crit, skillLabel, hitFoeIds, koFoeIds, doCounter, fxKind = 'slash', _fxColor = '', isUlt = false) {
    const arenaEl = $('#card-clash-arena');
    const heroCards = [...$$('#cc-hero-row .cc-card')];
    const foeRowEl = $('#cc-foe-row');
    const dmgEl = $('#cc-clash-dmg');
    const skEl = $('#cc-clash-skill');
    const vsEl = $('#cc-vs-emblem');
    const hintEl = $('#cc-tap-hint');
    const pfx = root.InkPixelFx;

    const koSet = new Set(koFoeIds || []);
    const targetEls = (hitFoeIds || [])
      .map((fid) => foeRowEl?.querySelector(`[data-cc-foe="${CSS.escape(fid)}"]`))
      .filter(Boolean);
    const primaryHero = heroCards.find((hc) => hc.classList.contains('is-self')) || heroCards[0] || null;
    const isSpellCast = Boolean(isUlt || (fxKind && fxKind !== 'slash'));

    // 1. 像素特效引擎（patch-gg/pixelfx 21帧图集 + 卡牌边缘物理撞击 + 顿帧反震）
    if (pfx && typeof pfx.choreographStrike === 'function') {
      pfx.choreographStrike({
        arenaEl,
        attackerEl: primaryHero,
        targetEls,
        art: fxKind || 'slash',
        isCast: isSpellCast,
        isCrit: Boolean(crit),
        isUlt: Boolean(isUlt),
        koSet,
      });
      // 若组队有其他同门道友，同步轻抬施法呼应
      heroCards.forEach((hc, idx) => {
        if (hc !== primaryHero && (isUlt || idx % 2 === 0)) {
          pfx.playOnCard(hc, 'charge', { scale: 0.84, delayMs: idx * 35 });
        }
      });
    } else {
      heroCards.forEach((hc) => {
        hc.classList.remove('is-bump-up', 'is-hit-down');
        void hc.offsetWidth;
        hc.classList.add('is-bump-up');
      });
    }

    // 2. 精准卡点飘血（在撞击接触帧 145ms 后弹出，与 PixelFX 爆发完全同步）
    const popDelay = isSpellCast ? 150 : 140;
    targetEls.forEach((fc, idx) => {
      const fid = fc.dataset?.ccFoe || '';
      setTimeout(() => {
        if (!fc.isConnected) return;
        const oldPops = fc.querySelectorAll('.cc-card-pop');
        if (oldPops.length >= 2) oldPops[0].remove();
        const pop = document.createElement('span');
        pop.className = `cc-card-pop ${crit || koSet.has(fid) ? 'is-crit' : ''}`;
        pop.textContent = koSet.has(fid) ? `斩 -${fmtNum(dmg)}` : (crit ? `暴 -${fmtNum(dmg)}` : `-${fmtNum(dmg)}`);
        fc.appendChild(pop);
        setTimeout(() => pop.remove(), 580);
      }, popDelay + idx * 45);
    });

    if (dmgEl) {
      const multiTag = (hitFoeIds && hitFoeIds.length > 1) ? `×${hitFoeIds.length} ` : '';
      dmgEl.textContent = crit ? `暴击 ${multiTag}-${fmtNum(dmg)}!` : `${multiTag}-${fmtNum(dmg)}`;
      dmgEl.classList.toggle('is-crit', Boolean(crit));
      dmgEl.classList.remove('is-pop');
      void dmgEl.offsetWidth;
      dmgEl.classList.add('is-pop');
    }
    if (skEl) skEl.textContent = koSet.size > 0 ? `斩杀 ×${koSet.size}` : String(skillLabel || '御剑撞击');
    if (hintEl && skillLabel) {
      hintEl.textContent = `施放「${skillLabel}」 · 点击战场或剑诀可连招`;
    }
    if (vsEl) {
      vsEl.classList.remove('is-pop');
      void vsEl.offsetWidth;
      vsEl.classList.add('is-pop');
    }

    // 3. 敌方受击后反扑撞击（敌卡高速下扑触碰主角卡边缘 + 暗影/斩击像素特效）
    if (doCounter && koSet.size === 0 && foeRowEl && primaryHero) {
      const attackerEl = targetEls[0] || foeRowEl.querySelector('.cc-card');
      if (attackerEl) {
        setTimeout(() => {
          if (!state.cardLiteMode || !attackerEl.isConnected || !primaryHero.isConnected) return;
          if (pfx && typeof pfx.choreographStrike === 'function') {
            const enemyArt = attackerEl.classList.contains('is-boss') ? 'shadow' : 'slash';
            pfx.choreographStrike({
              arenaEl: null,
              attackerEl,
              targetEls: [primaryHero],
              art: enemyArt,
              isCast: attackerEl.classList.contains('is-boss'),
              isCrit: false,
              isUlt: false,
            });
          } else {
            attackerEl.classList.remove('is-hit-up', 'is-bump-down');
            primaryHero.classList.remove('is-bump-up', 'is-hit-down');
            void attackerEl.offsetWidth;
            attackerEl.classList.add('is-bump-down');
            primaryHero.classList.add('is-hit-down');
          }
        }, 280);
      }
    }
  }

  function cardLiteHit(dmg, crit, skillLabel, isUlt = false, fxHint = '', fxColor = '') {
    const w = state.world;
    if (!w) return { slain: 0, hitCount: 0, specialSlain: null, shieldBroken: false };
    const isBoss = Boolean(w.sword_tomb?.active_battle);
    if (!Array.isArray(state.cardLiteFoes) || !state.cardLiteFoes.length) {
      renderCardClashArena(w);
    }
    const foes = state.cardLiteFoes || [];
    state.cardLiteHitSeq = (state.cardLiteHitSeq || 0) + 1;
    // AoE/Ult hits all enemies in top row; regular slash hits primary foe
    const targets = isUlt
      ? foes
      : [foes[(state.cardLiteHitSeq - 1) % Math.max(1, foes.length)]].filter(Boolean);
    const hitIds = [];
    const koIds = [];
    let slain = 0;
    const foeRowEl = $('#cc-foe-row');

    for (const f of targets) {
      hitIds.push(f.id);
      if (!f.isBoss || !isBoss) {
        f.hp = Math.max(0, f.hp - dmg);
        if (f.hp <= 0) {
          slain += 1;
          koIds.push(f.id);
          f.hp = f.maxHp;
        }
        const pct = Math.max(0, Math.min(100, Math.round((f.hp / Math.max(1, f.maxHp)) * 100)));
        const fill = foeRowEl?.querySelector(`[data-cc-foe-fill="${CSS.escape(f.id)}"]`);
        const txt = foeRowEl?.querySelector(`[data-cc-foe-txt="${CSS.escape(f.id)}"]`);
        if (fill) fill.style.width = `${pct}%`;
        if (txt) txt.textContent = `${fmtNum(Math.round(f.hp))}/${fmtNum(Math.round(f.maxHp))}`;
      }
    }
    const fxKind = resolveCardFxKind(fxHint || skillLabel, isUlt, crit);
    triggerCardClashAnim(dmg, crit, skillLabel, hitIds, koIds, (state.cardLiteHitSeq % 2) === 0, fxKind, fxColor, isUlt);
    return { slain, hitCount: hitIds.length, specialSlain: null, shieldBroken: false };
  }

  function triggerSlashVisual(manual = true, swipeAngle = null) {
    const center = $('#sword-center');
    const arc = $('#slash-arc');
    const foe = $('#foe-panel');
    const pal = MORPH_PALETTES[state.world?.flying_sword?.morph || 'qing'] || MORPH_PALETTES.qing;
    if (!state.cardLiteMode) {
      if (center) {
        center.classList.remove('is-slashing');
        void center.offsetWidth;
        center.classList.add('is-slashing');
        setTimeout(() => center.classList.remove('is-slashing'), 160);
      }
      if (arc) {
        arc.classList.remove('play');
        void arc.offsetWidth;
        arc.classList.add('play');
      }
      if (foe) {
        foe.classList.remove('is-hit');
        void foe.offsetWidth;
        foe.classList.add('is-hit');
        setTimeout(() => foe.classList.remove('is-hit'), 130);
      }
    }
    const crit = manual ? Math.random() < 0.32 : Math.random() < 0.22;
    const ab = readAbility();
    const sch = getActiveSchool(state.world);
    const basicMult = Math.max(0.85, Number(sch.skills.basic?.mult || 1.0));
    const dmg = Math.round(ab.dcMax * basicMult * (crit ? 1.9 : 1.0) * (0.85 + Math.random() * 0.3));
    const angleArg = (typeof swipeAngle === 'number' && Number.isFinite(swipeAngle)) ? swipeAngle : undefined;
    const vfxColor = sch.color || pal.vfx;
    const schoolOpt = { schoolId: sch.id, vfxStyle: sch.vfx_style, skillName: sch.skills.basic?.name || '淬锋剑斩' };
    const cleave = state.cardLiteMode
      ? cardLiteHit(dmg, crit, schoolOpt.skillName, false, sch.vfx_style || sch.id, vfxColor)
      : (InkVfx.cleaveHorde(dmg, crit, isIncarnateMode(), vfxColor, pal.vfx2, angleArg, schoolOpt) || { slain: 0, hitCount: 0 });
    const spSlain = cleave.specialSlain || null;
    const hasSpecialSlain = Boolean(
      spSlain && ((spSlain.treasure || 0) > 0 || (spSlain.shield || 0) > 0 || (spSlain.split || 0) > 0)
    );

    if (cleave.shieldBroken) {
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

    if (cleave.slain > 0 || hasSpecialSlain) {
      if (cleave.slain > 0) addCombo(cleave.slain);
      if (!state.world?.sword_tomb?.active_battle) {
        queueWaveSweep(cleave.slain, spSlain);
      }
    }

    if (manual) {
      if (cleave.slain >= 2) {
        spawnFloat(`横扫 ×${cleave.slain} · -${fmtNum(dmg)}!`, 'is-crit');
      } else {
        spawnFloat(crit ? '剑意暴击 ' + fmtNum(dmg) + '!' : '-' + fmtNum(dmg), crit ? 'is-crit' : '');
      }
      playSwordChime(cleave.slain >= 1 ? 'kill' : (crit ? 'crit' : 'hit'));
      chargeIntent((crit ? 20 : 12) + Math.min(12, cleave.slain * 3));
      if (Date.now() - state.spiritSpeakAt > 6500 && Math.random() < 0.35) {
        state.spiritSpeakAt = Date.now();
        spiritSay();
      }
    }
    return cleave;
  }

  async function handleManualSlash(swipeAngle = null) {
    const angle = (typeof swipeAngle === 'number' && Number.isFinite(swipeAngle)) ? swipeAngle : null;
    const now = Date.now();
    if (now - state.slashCooldown < 420) return;
    state.slashCooldown = now;
    if (!state.world) return;
    const schedModeNow = String(state.world.xx?.schedule?.mode || 'meditate');
    const inSpecialFight = Boolean(state.world.sword_tomb?.active_battle || state.world.endless_trial?.active);
    if (schedModeNow !== 'hunt' && !inSpecialFight) {
      root.WebGLInkStage?.pulseActivityAction?.();
      toast(schedModeNow === 'meditate' ? '静室修心中不可同时打怪，点左下「切境」可切回御敌斩妖' : '洞府采炼中不可同时打怪，点左下「切境」可切回御敌斩妖');
      return;
    }
    const cleave = triggerSlashVisual(true, angle);

    if (state.world.sword_tomb?.active_battle) {
      maybeSpawnRealmCrushFloat(null, false);
    }
    const zone = state.world.zone || {};
    const sid = primarySkillId();
    if (!zone.hunting) {
      const area = zone.area && String(zone.area).includes(':') ? zone.area : '0:稻草人';
      if (!zone.area || !String(zone.area).includes(':')) {
        await doAction('zone_area', { area }, true);
      }
      await doAction('zone_hunt', { skill_id: sid }, true);
      pushLog(isIncarnateMode() ? '以身化剑出鞘，凌空横扫八方妖潮！' : '小剑修拔剑冲阵，开启割草历练！', 'is-crit');
    } else if (state.world.sword_tomb?.active_battle || cleave.slain === 0) {
      const tgt = currentTarget();
      if (tgt?.id) {
        void doAction('zone_target', { mob: String(tgt.id) }, true);
      }
    }
  }

  /* ==========================================================================
     4.5 移动端点击锁敌 + 持续御剑施法 + 五行剑印 + 飞剑法术快捷槽 (sw63)
     ========================================================================== */
  const MOB_EL_LABEL = { metal: '金', wood: '木', water: '水', fire: '火', earth: '土' };
  const MOB_EL_COLOR = {
    metal: '#c99a2e',
    wood:  '#2f7d4f',
    water: '#2d689c',
    fire:  '#c4452b',
    earth: '#8b693c',
  };

  function syncMobileSpellStateFromWorld(w) {
    const xx = w?.xx;
    if (!xx) return;
    const nowMs = Date.now();
    const seal = xx.sword_elements?.last_seal;
    if (seal && seal.element && Number(seal.ttl || 0) > 0) {
      const srvExp = nowMs + Number(seal.ttl) * 1000;
      if (!state.mobileLastSeal.element || state.mobileLastSeal.element !== seal.element || srvExp > state.mobileLastSeal.expiresAt) {
        state.mobileLastSeal = { element: seal.element, expiresAt: srvExp };
      }
    }
    const bar = Array.isArray(xx.spell_bar) ? xx.spell_bar : [];
    for (let i = 0; i < bar.length; i++) {
      const s = bar[i];
      if (!s || !s.spell_id) continue;
      if (Number(s.cd_rem || 0) > 0) {
        const exp = nowMs + Number(s.cd_rem) * 1000;
        if (exp > Number(state.mobileSpellCooldowns[s.spell_id] || 0)) {
          state.mobileSpellCooldowns[s.spell_id] = exp;
        }
      }
    }
  }

  function renderMobileLockCombatBar() {
    const w = state.world;
    if (!w) return;
    const xx = w.xx || {};
    const cb = xx.combat || {};
    const ab = readAbility();
    const nowMs = Date.now();

    // 1. 玩家气血 (HP) & 剑意 (MP) 紧凑双迷你条
    const hpCur = Math.max(0, Number(cb.hp ?? ab.hp ?? 100));
    const hpMax = Math.max(1, Number(cb.max_hp ?? ab.maxHp ?? 100));
    const mpCur = Math.max(0, Number(cb.mp ?? 50));
    const mpMax = Math.max(1, Number(cb.max_mp ?? 50));
    const hpPct = Math.max(0, Math.min(100, Math.round((hpCur / hpMax) * 100)));
    const mpPct = Math.max(0, Math.min(100, Math.round((mpCur / mpMax) * 100)));
    const hpFill = $('#mob-vital-hp-fill');
    const mpFill = $('#mob-vital-mp-fill');
    if (hpFill) hpFill.style.width = hpPct + '%';
    if (mpFill) mpFill.style.width = mpPct + '%';
    setTextIfChanged('mob-vital-hp-txt', `${fmtNum(hpCur)}/${fmtNum(hpMax)}`);
    setTextIfChanged('mob-vital-mp-txt', `${fmtNum(mpCur)}/${fmtNum(mpMax)}`);

    // 2. 锁定妖兽目标行 + 实时五行剑印倒计时
    const lockRow = $('#mobile-lock-target-row');
    if (lockRow) {
      const activeLock = state.mobileLockCasting || Boolean(state.mobileLockedMob);
      lockRow.hidden = !activeLock;
      lockRow.classList.toggle('is-casting', Boolean(state.mobileLockCasting));
      if (activeLock) {
        const stageInfo = InkVfx.getLockedMobInfo?.() || state.mobileLockedMob || null;
        const tgt = currentTarget();
        const areaId = String(w.zone?.area || '0:稻草人');
        const pv = cb.area_previews?.[areaId] || null;
        const beastElKey = pv?.beast_element || 'wood';
        const beastElName = pv?.beast_element_name || MOB_EL_LABEL[beastElKey] || '木';
        const lockName = stageInfo?.name || tgt?.name || '妖兽';
        const mHp = Math.max(0, Number(stageInfo?.hp ?? tgt?.hp ?? 100));
        const mMax = Math.max(1, Number(stageInfo?.maxHp ?? tgt?.maxHp ?? 100));
        const mPct = Math.max(0, Math.min(100, Math.round((mHp / mMax) * 100)));

        setTextIfChanged('mob-lock-name', lockName);
        const elPill = $('#mob-lock-el');
        if (elPill) {
          if (elPill.textContent !== beastElName) elPill.textContent = beastElName;
          elPill.style.setProperty('--el-color', MOB_EL_COLOR[beastElKey] || '#2f7d4f');
        }
        const mFill = $('#mob-lock-hp-fill');
        if (mFill) mFill.style.width = mPct + '%';
        setTextIfChanged('mob-lock-hp-txt', `${fmtNum(mHp)}/${fmtNum(mMax)}`);

        // 五行剑印倒计时（优先本地流畅倒计时）
        const sealEl = $('#mob-lock-seal');
        if (sealEl) {
          const remSec = state.mobileLastSeal.element
            ? Math.max(0, (state.mobileLastSeal.expiresAt - nowMs) / 1000)
            : 0;
          if (remSec > 0.05 && state.mobileLastSeal.element) {
            const sKey = state.mobileLastSeal.element;
            const sLbl = `${MOB_EL_LABEL[sKey] || sKey}印 ${remSec.toFixed(1)}s`;
            sealEl.hidden = false;
            if (sealEl.textContent !== sLbl) sealEl.textContent = sLbl;
            sealEl.style.setProperty('--el-color', MOB_EL_COLOR[sKey] || '#c99a2e');
          } else {
            sealEl.hidden = true;
          }
        }
      }
    }

    // 3. 水平水墨方印飞剑法术快捷槽 (#mobile-xx-spell-strip)
    const strip = $('#mobile-xx-spell-strip');
    if (strip) {
      const rawBar = Array.isArray(xx.spell_bar) ? xx.spell_bar : [];
      const activeSlots = readSkillUnlocks().element_spells ? rawBar.filter((s) => s && s.spell_id) : [];
      if (activeSlots.length === 0) {
        strip.hidden = true;
      } else {
        strip.hidden = false;
        const EL_CHAR = { metal: '金', wood: '木', water: '水', fire: '火', earth: '土' };
        const elSvg = (el) => {
          switch (String(el || '')) {
            case 'metal': return '<svg viewBox="0 0 24 24" fill="none"><path d="M5 19L19 5M14 5H19V10" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.5 11.5L12.5 16.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
            case 'wood': return '<svg viewBox="0 0 24 24" fill="none"><path d="M12 20V5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/><path d="M12 14C7.6 13.4 5.8 9.8 6.8 6.4C10.2 6.8 12.2 9.4 12 14Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 16.5C15.8 15.8 18 12.8 17.5 9.6C14.5 10 12.5 12.4 12 16.5Z" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"/></svg>';
            case 'water': return '<svg viewBox="0 0 24 24" fill="none"><path d="M12 4.2C9.2 8.4 6.6 11.2 6.6 14.3A5.4 5.4 0 0 0 17.4 14.3C17.4 11.2 14.8 8.4 12 4.2Z" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/><path d="M9.6 15.2C10.2 16.6 11.6 17.3 13 17" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';
            case 'fire': return '<svg viewBox="0 0 24 24" fill="none"><path d="M12.4 3.8C13.8 7.4 17.6 9.5 17.6 14A5.6 5.6 0 0 1 6.4 14C6.4 11.1 8.1 8.8 9.8 7.2C9.7 9.1 10.6 10.3 11.6 10.6C11.1 8.1 11.4 5.9 12.4 3.8Z" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/></svg>';
            case 'earth': return '<svg viewBox="0 0 24 24" fill="none"><path d="M3.8 18.2L9.4 8.2L13.5 14.4L16.2 10.6L20.4 18.2H3.8Z" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/><path d="M6.4 20.6H17.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
            default: return '<svg viewBox="0 0 24 24" fill="none"><path d="M12 4V20M8 9L12 4L16 9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
          }
        };
        const html = activeSlots.map((s) => {
          const localExp = Number(state.mobileSpellCooldowns[s.spell_id] || 0);
          const localCd = Math.max(0, (localExp - nowMs) / 1000);
          const cdRem = Math.max(localCd, Number(s.cd_rem || 0));
          const needMp = Number(s.mp || 0);
          const lackMp = mpCur < needMp;
          const onCd = cdRem > 0.08;
          const isReady = !onCd && !lackMp;
          const shortNm = String(s.name || '剑诀').slice(0, 2);
          const elChar = EL_CHAR[s.element] || '剑';
          return `
            <button type="button" class="mob-xx-spell-btn is-ink-seal ${isReady ? 'is-ready' : ''} ${onCd ? 'is-cd' : ''} ${lackMp ? 'is-nomp' : ''}" data-xx-cast-slot="${s.slot_idx}" style="--el-color:${esc(s.color || '#c99a2e')};" title="${esc(s.name || '')}">
              <span class="mxs-seal" aria-hidden="true">${elChar}</span>
              <span class="mxs-mp" aria-hidden="true">${needMp}</span>
              <span class="mxs-ico" aria-hidden="true">${elSvg(s.element)}</span>
              <span class="mxs-name">${esc(shortNm)}</span>
              ${onCd ? `<span class="mxs-cd-veil" aria-hidden="true"><b>${cdRem.toFixed(1)}s</b></span>` : ''}
            </button>
          `;
        }).join('');
        if (state.hudCache.mobSpellStripHtml !== html) {
          state.hudCache.mobSpellStripHtml = html;
          strip.innerHTML = html;
        }
      }
    }
  }

  function lockMobAndStartCasting(mobInfo) {
    if (!state.world) return false;
    const locked = mobInfo || InkVfx.setLockedMob('auto');
    if (!locked) return false;
    state.mobileLockedMob = { ...locked };
    state.mobileLockCasting = true;
    playSwordChime('normal');
    renderMobileLockCombatBar();
    setTextIfChanged('mob-slash-sub', '锁敌连施中');
    void executeLockedSpellCast(null);
    return true;
  }

  function stopMobileLockCasting(silent = false) {
    state.mobileLockCasting = false;
    state.mobileLockedMob = null;
    InkVfx.clearLockedMob?.();
    renderMobileLockCombatBar();
    setTextIfChanged('mob-slash-sub', '点击出剑');
    if (!silent) toast('已停止连续御剑施法');
  }

  function cycleMobileLockedMob() {
    if (!state.world) return;
    const nextMob = InkVfx.setLockedMob('next');
    if (nextMob) {
      state.mobileLockedMob = { ...nextMob };
      state.mobileLockCasting = true;
      playSwordChime('normal');
      renderMobileLockCombatBar();
      void executeLockedSpellCast(null);
    }
  }

  async function executeLockedSpellCast(slotIdx = null) {
    if (state.mobileCastInFlight || !state.world) return;
    if (state.tribulating || isAnyModalOpen()) return;
    let locked = InkVfx.getLockedMobInfo?.();
    if (!locked) {
      locked = InkVfx.setLockedMob('auto');
    }
    if (locked) {
      state.mobileLockedMob = { ...locked };
    }
    const targetName = locked?.name || currentTarget()?.name || '';
    const payload = { target_name: targetName };
    if (slotIdx !== null && slotIdx !== undefined && Number.isFinite(Number(slotIdx))) {
      payload.slot_idx = Number(slotIdx);
    }

    state.mobileCastInFlight = true;
    try {
      const res = await doAction('xx_cast_spell', payload, true);
      const cr = res?.cast_result;
      if (!cr) return;

      const nowMs = Date.now();
      if (cr.seal_element && Number(cr.seal_ttl || 0) > 0) {
        state.mobileLastSeal = {
          element: cr.seal_element,
          expiresAt: nowMs + Number(cr.seal_ttl) * 1000,
        };
      }
      if (cr.spell_id && Number(cr.cd_sec || 0) > 0) {
        state.mobileSpellCooldowns[cr.spell_id] = nowMs + Number(cr.cd_sec) * 1000;
      }

      const elColor = MOB_EL_COLOR[cr.element] || '#c99a2e';
      let vfxRes = null;
      if (state.cardLiteMode) {
        cardLiteHit(
          Number(cr.dmg || 0),
          Boolean(cr.crit),
          cr.spell_name || '五行剑诀',
          Boolean(cr.is_aoe || cr.reaction),
          cr.element || cr.spell_id || 'slash',
          elColor
        );
        const chips = [];
        const eg = Math.max(0, Math.round(Number(cr.exp_gain || 0)));
        const gg = Math.max(0, Math.round(Number(cr.gold_gain || 0)));
        if (cr.reaction) chips.push({ text: String(cr.reaction).slice(0, 12), cls: 'is-drop' });
        if (eg > 0) chips.push({ text: `+${fmtNum(eg)}修`, cls: 'is-exp' });
        if (gg > 0) chips.push({ text: `+${fmtNum(gg)}金`, cls: 'is-gold' });
        if (cr.killed && !chips.length) chips.push({ text: `斩杀·${cr.spell_name || '剑诀'}`, cls: 'is-exp' });
        if (chips.length || eg > 0 || gg > 0) pushCardRewardChips(chips, eg, gg);
      } else {
        vfxRes = InkVfx.castElementalSpellAtLocked({
          spellId: cr.spell_id,
          reaction: cr.reaction,
          element: cr.element,
          color: elColor,
          dmg: cr.dmg,
          crit: Boolean(cr.crit),
          killed: Boolean(cr.killed),
          mobHp: cr.mob_hp,
          mobMaxHp: cr.mob_max_hp,
          autoChain: Boolean(state.mobileLockCasting),
        });
      }

      const dmgPrefix = cr.crit ? '暴击 ' : '';
      spawnFloat(
        `${dmgPrefix}「${cr.spell_name || '飞剑'}」-${fmtNum(cr.dmg || 0)}`,
        cr.crit ? 'is-crit' : 'is-dmg',
        Math.round((Math.random() - 0.5) * 44)
      );
      if (cr.reaction) {
        spawnFloat(String(cr.reaction), 'is-exp', Math.round((Math.random() - 0.5) * 32));
      }
      playSwordChime(cr.killed ? 'kill' : (cr.reaction ? 'ult' : (cr.crit ? 'crit' : (cr.is_basic ? 'hit' : 'skill'))));
      chargeIntent(cr.crit ? 14 : 9);

      if (cr.killed) {
        spawnFloat('⚔ 斩杀！', 'is-crit', 0);
        addCombo(1);
        if (state.mobileLockCasting) {
          const nextMob = InkVfx.setLockedMob('auto');
          state.mobileLockedMob = nextMob ? { ...nextMob } : null;
        } else {
          state.mobileLockedMob = null;
        }
      } else if (vfxRes?.mobInfo) {
        state.mobileLockedMob = {
          ...vfxRes.mobInfo,
          hp: Number(cr.mob_hp ?? vfxRes.mobInfo.hp),
          maxHp: Number(cr.mob_max_hp ?? vfxRes.mobInfo.maxHp),
        };
      }
      renderMobileLockCombatBar();
    } finally {
      state.mobileCastInFlight = false;
    }
  }

  /* ==========================================================================
     5. 各分页渲染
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
    if (resumeBtn) {
      resumeBtn.hidden = isLoggedOut;
    }

    const body = $('#auth-body');
    if (!body) return;
    if (sess?.state === 'selection') {
      const chars = Array.isArray(sess.characters) ? sess.characters : [];
      body.innerHTML =
        '<p style="font-size:12px;color:var(--ink-2);margin:10px 0 8px;">选择角色续修</p>' +
        chars.map((c) => {
          const name = typeof c === 'string' ? c : (c.name || c.character);
          const lv = typeof c === 'object' ? ('Lv.' + (c.level || 1)) : '';
          return `<button class="btn-ink is-primary" style="width:100%;margin-bottom:6px;" data-enter-char="${esc(name)}">踏入仙途 · ${esc(name)} ${esc(lv)}</button>`;
        }).join('');
    } else {
      body.innerHTML = '';
    }
  }

  function setTextIfChanged(id, val) {
    const str = String(val ?? '');
    if (state.hudCache[id] === str) return;
    state.hudCache[id] = str;
    const el = $('#' + id);
    if (el) el.textContent = str;
  }

  function renderTopHud() {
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

    setTextIfChanged('hud-name', name);
    setTextIfChanged('hud-seal', (name || '剑').slice(0, 1));
    setTextIfChanged('hud-realm', realm);
    setTextIfChanged('hud-power', fmtNum(ab.power));
    setTextIfChanged('hud-gold', fmtNum(gold));
    setTextIfChanged('hud-jade', fmtNum(xianyu));

    // 顶部直显修为进度 + 实时效率与下层倒计时条
    const caApi = root.CultivationAnalytics;
    if (caApi && typeof caApi.compute === 'function') {
      const m = caApi.compute(w);
      const pct = m.isAscensionReady || m.isMaxedRealm ? 100 : Math.max(0, Math.min(100, m.expPct));
      const expTxt = m.isAscensionReady
        ? `修为 10/10层 · 已圆满`
        : (m.isMaxedRealm ? `修为 已登鸿蒙巅峰` : `修为 ${fmtNum(m.exp)}/${fmtNum(m.expNeed)} (${pct.toFixed(0)}%)`);
      setTextIfChanged('mobile-prog-exp', expTxt);
      const fill = $('#mobile-prog-fill');
      if (fill) {
        fill.style.width = pct.toFixed(1) + '%';
        fill.classList.toggle('is-ready', Boolean(m.isAscensionReady));
      }
      const etaHtml = m.isAscensionReady
        ? `<b class="ca-cinnabar">可渡劫破境 ›</b>`
        : (m.isMaxedRealm
          ? `<b class="ca-jade">+${fmtNum(m.expPerMin)}/分</b> · 分析 ›`
          : `<b class="ca-jade">+${fmtNum(m.expPerMin)}/分</b> · 下层 <b>${esc(m.nextLayerEtaText)}</b> ›`);
      if (state.hudCache.mobileProgEta !== etaHtml) {
        state.hudCache.mobileProgEta = etaHtml;
        const etaEl = $('#mobile-prog-eta');
        if (etaEl) etaEl.innerHTML = etaHtml;
      }
    }

    const st = w.stage_task || w.progression?.stage_task || null;
    const strip = $('#quest-strip');
    if (strip) {
      const ready = Boolean(st && (st.title || st.name) && (st.ready || st.can_claim));
      strip.hidden = !ready;
      if (ready) {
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
    renderMobileGuideStrip();
    renderMobileScheduleStrip();
  }

  function renderMobileScheduleStrip() {
    const strip = $('#mobile-schedule-strip');
    const w = state.world;
    if (!strip || !w) return;
    const sch = w.xx?.schedule;
    if (!sch || typeof sch !== 'object') {
      strip.hidden = true;
      return;
    }
    strip.hidden = false;
    const mode = String(sch.mode || 'meditate');
    const MODE_GLYPH = { meditate: '吐', hunt: '猎', gather: '采', craft: '工' };
    const glyph = MODE_GLYPH[mode] || '吐';
    const icoEl = $('#sched-mode-ico');
    if (icoEl && state.hudCache.schedMode !== mode) {
      state.hudCache.schedMode = mode;
      icoEl.textContent = glyph;
      icoEl.className = 'sched-mode-ico is-mode-' + mode;
    }
    const rem = Number(sch.remaining_count || 0);
    const lblTxt = String(sch.label || '静室吐纳') + (rem > 0 ? ` ×${rem}` : '');
    setTextIfChanged('sched-label', lblTxt);

    const fillEl = $('#sched-mini-fill');
    if (fillEl) {
      const pct = mode === 'meditate'
        ? Math.max(8, Number(w.xx?.breakthrough?.cult_art_pct || 25))
        : Math.max(0, Math.min(100, Number(sch.progress_pct || 0)));
      fillEl.style.width = pct + '%';
      fillEl.className = 'sched-mini-fill is-mode-' + mode;
    }

    const expHr = Number(sch.exp_per_hr || 0);
    const rateTxt = `+${expHr >= 100 ? fmtNum(expHr) : expHr.toFixed(1).replace(/\.0$/, '')}修/时`;
    setTextIfChanged('sched-rate', rateTxt);

    const quickBtn = $('#btn-sched-quick');
    if (quickBtn) {
      const isMed = mode === 'meditate';
      quickBtn.classList.toggle('is-active', isMed);
      quickBtn.dataset.schedMode = mode;
      const qLbl = isMed ? '吐纳中' : '吐纳';
      if (state.hudCache.schedQuickLbl !== qLbl) {
        state.hudCache.schedQuickLbl = qLbl;
        quickBtn.textContent = qLbl;
      }
      quickBtn.disabled = isMed;
    }

    const resumeBtn = $('#btn-sched-resume');
    if (resumeBtn) {
      const hasShelved = Boolean(sch.shelved && sch.shelved.mode);
      resumeBtn.hidden = !hasShelved;
      if (hasShelved) {
        resumeBtn.title = `恢复搁置：${sch.shelved.label || sch.shelved.mode}`;
      }
    }
    renderDaoActivityStage(w);
    syncMobileInboxBadge(w);
  }

  function resolveActivitySceneSpec(w) {
    if (!w) return { mode: 'hunt', key: 'hunt', loc: '青石古道 · 斩妖', action: '挥剑斩妖' };
    const activeBoss = w.sword_tomb?.active_battle || null;
    if (activeBoss) {
      return { mode: 'hunt', key: 'hunt', loc: `剑冢第${activeBoss.layer || 1}重 · ${activeBoss.name || '妖王'}`, action: '四轮攻坚' };
    }
    if (w.endless_trial?.active) {
      return { mode: 'hunt', key: 'hunt', loc: '无尽试炼 · 30秒妖潮', action: '全力清场' };
    }
    const sch = w.xx?.schedule || {};
    const mode = String(sch.mode || 'meditate');
    if (mode === 'hunt') {
      return { mode: 'hunt', key: 'hunt', loc: `${String(w.area || '青石古道').replace(/^\d+:/, '')} · 斩妖`, action: '挥剑斩妖' };
    }
    if (mode === 'meditate') {
      const artName = w.xx?.breakthrough?.cult_art_name || '凡胎淬剑诀';
      return { mode: 'meditate', key: 'meditate', loc: '青云仙镇 · 闲游待命', action: `运转《${artName}》` };
    }
    const tid = String(sch.target_id || '');
    const lbl = String(sch.label || '');
    if (mode === 'gather') {
      const node = (w.xx?.gather_nodes || []).find((n) => n.id === tid);
      let sk = String(node?.skill || '');
      if (!sk) {
        if (/木|松|竹/.test(lbl)) sk = 'wood';
        else if (/矿|铜|铁|晶|石/.test(lbl)) sk = 'mine';
        else if (/鱼|钓|溪/.test(lbl)) sk = 'fish';
        else if (/宝|堪舆|遗迹|罗盘/.test(lbl)) sk = 'treasure';
        else sk = 'herb';
      }
      const MAP = {
        herb: { loc: '百草灵坡 · 俯身采药', action: lbl || '采撷灵草' },
        wood: { loc: '幽篁林海 · 挥斧伐木', action: lbl || '采伐灵木' },
        mine: { loc: '青石矿脉 · 执镐采矿', action: lbl || '开采灵矿' },
        fish: { loc: '墨溪寒潭 · 临水垂钓', action: lbl || '寒潭垂钓' },
        treasure: { loc: '山海秘脉 · 堪舆寻宝', action: lbl || '堪舆寻宝' },
      };
      const m = MAP[sk] || MAP.herb;
      return { mode: 'gather', key: `gather-${sk}`, loc: m.loc, action: m.action };
    }
    // mode === 'craft'
    const rec = (w.xx?.craft_recipes || []).find((r) => r.id === tid);
    let stn = String(rec?.station || '');
    if (!stn) {
      if (/剑|甲|戒|靴|锭|斧|镐|镰|竿|锻/.test(lbl)) stn = 'forge';
      else if (/汤|羹|膳|肉|鱼|烹/.test(lbl)) stn = 'cook';
      else if (/符/.test(lbl)) stn = 'talisman';
      else stn = 'alchemy';
    }
    const CMAP = {
      alchemy: { loc: '青云丹房 · 控火炼丹', action: lbl || '开炉炼丹' },
      forge: { loc: '青云炼剑坊 · 淬火锻器', action: lbl || '锻造灵器' },
      cook: { loc: '青云灵膳堂 · 烹制灵膳', action: lbl || '烹制灵膳' },
      talisman: { loc: '青云炼金台 · 符饰炼金', action: lbl || '灵饰炼金' },
    };
    const cm = CMAP[stn] || CMAP.alchemy;
    return { mode: 'craft', key: `craft-${stn}`, loc: cm.loc, action: cm.action };
  }

  function buildActivitySceneSvg(key) {
    // 统一宋画水墨渐变定义 + 青绿远山墨雾背景 + 高精度主角「水墨小剑修」局部组件（严格对齐 #mortal-hero-svg 风格，绝非简笔画）
    const defs = `
      <defs>
        <linearGradient id="siSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f7f1e3"/><stop offset="100%" stop-color="#e8dec9"/>
        </linearGradient>
        <linearGradient id="siMtnFar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#8fa399" stop-opacity="0.48"/><stop offset="100%" stop-color="#d7d0be" stop-opacity="0.18"/>
        </linearGradient>
        <linearGradient id="siMtnNear" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#536b61" stop-opacity="0.58"/><stop offset="100%" stop-color="#c4baa4" stop-opacity="0.25"/>
        </linearGradient>
        <linearGradient id="siRobe" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fbf8ef"/><stop offset="65%" stop-color="#e8efe9"/><stop offset="100%" stop-color="#cfdcd5"/>
        </linearGradient>
        <linearGradient id="siBronze" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#9e7f4e"/><stop offset="55%" stop-color="#695232"/><stop offset="100%" stop-color="#3f311d"/>
        </linearGradient>
        <linearGradient id="siWater" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#88aba2" stop-opacity="0.72"/><stop offset="100%" stop-color="#456e65" stop-opacity="0.86"/>
        </linearGradient>
        <radialGradient id="siGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#e8b85a" stop-opacity="0.45"/><stop offset="100%" stop-color="#e8b85a" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="siFireGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#e66b2e" stop-opacity="0.62"/><stop offset="100%" stop-color="#e66b2e" stop-opacity="0"/>
        </radialGradient>
      </defs>
    `;
    const bgLandscape = `
      <rect x="0" y="0" width="320" height="230" rx="12" fill="url(#siSky)"/>
      <circle cx="256" cy="46" r="24" fill="#efe4c9" opacity="0.75"/>
      <path d="M0,168 Q56,104 122,138 T242,118 Q284,126 320,158 L320,230 L0,230 Z" fill="url(#siMtnFar)"/>
      <path d="M0,186 Q74,140 148,166 T278,150 L320,170 L320,230 L0,230 Z" fill="url(#siMtnNear)"/>
      <path d="M18,196 Q160,188 302,196" fill="none" stroke="#6f6554" stroke-width="1.2" opacity="0.45"/>
    `;
    // 精致宋画主角头像组件（高束墨发 + 玉簪 + 朱砂飘带 + 眉眼）
    const heroHead = (cx, cy, eyesClosed = false, flip = false) => `
      <g transform="translate(${cx},${cy})${flip ? ' scale(-1,1)' : ''}">
        <path class="act-ribbon" d="M-10,-8 Q-32,-12 -46,2 Q-34,1 -22,6" fill="none" stroke="#a93629" stroke-width="3.2" stroke-linecap="round"/>
        <path class="act-ribbon" d="M-12,-4 Q-30,-2 -40,12" fill="none" stroke="#c84839" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="0" cy="0" r="15.5" fill="#fdf6e9" stroke="#201c17" stroke-width="1.8"/>
        <path d="M-15.5,-2 Q-14,-19 1,-18 Q16,-17 15.5,-2 Q8,-10 -1,-9 Q-10,-9 -15.5,-2 Z" fill="#201c17"/>
        <circle cx="-1" cy="-21" r="6.5" fill="#201c17"/>
        <line x1="-13" y1="-21" x2="12" y2="-23" stroke="#d4a140" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="12" cy="-23" r="2.2" fill="#2b6b5c" stroke="#201c17" stroke-width="0.8"/>
        ${eyesClosed
          ? `<path d="M-5,0 Q-2.5,2.5 0,0 M5,0 Q7.5,2.5 10,0" fill="none" stroke="#201c17" stroke-width="1.6" stroke-linecap="round"/>`
          : `<path d="M-4,-2 L0,-3 M5,-3 L10,-2" stroke="#201c17" stroke-width="1.5" stroke-linecap="round"/><circle cx="-1.5" cy="1.8" r="1.6" fill="#201c17"/><circle cx="7.5" cy="1.8" r="1.6" fill="#201c17"/>`}
      </g>
    `;
    // 精致站姿/微倾道袍身躯组件（供采药/伐木/采矿/炼丹/锻器/烹膳/制符共用）
    const heroStanding = (x, y, leanDeg = 0) => `
      <g transform="translate(${x},${y}) rotate(${leanDeg})">
        <ellipse cx="0" cy="64" rx="28" ry="6.5" fill="rgba(32,28,23,0.16)"/>
        <path d="M-16,4 L-26,60 Q0,67 24,58 L14,4 Z" fill="url(#siRobe)" stroke="#201c17" stroke-width="1.9" stroke-linejoin="round"/>
        <path d="M-12,6 L-18,60 Q-6,64 2,63 L3,6 Z" fill="#d8e5df" opacity="0.72"/>
        <path d="M-10,3 L2,22 L12,3" fill="none" stroke="#2b6b5c" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="-15" y="22" width="30" height="6.5" rx="3" fill="#2b6b5c" stroke="#201c17" stroke-width="1.3"/>
        <circle cx="0" cy="25.2" r="2.8" fill="#e2b552" stroke="#201c17" stroke-width="0.9"/>
        ${heroHead(0, -14, false, false)}
      </g>
    `;

    // 1. 青云静室 · 蒲团吐纳（月洞门 + 墨竹窗影 + 双环八卦灵阵 + 盘膝结印 + 悬空引仙剑）
    if (key === 'meditate') {
      return `
        <svg class="act-scene-svg" viewBox="0 0 320 230" aria-hidden="true">
          ${defs}${bgLandscape}
          <!-- 静室月洞门与窗外墨竹 -->
          <circle cx="160" cy="98" r="74" fill="#f5efe0" stroke="#7d6e58" stroke-width="2.4" opacity="0.88"/>
          <circle cx="160" cy="98" r="69" fill="none" stroke="#a69880" stroke-width="1" stroke-dasharray="4 3"/>
          <path d="M112,158 Q116,112 108,58 M116,114 L96,104 M114,92 L130,82 M206,158 Q202,118 210,64 M204,108 L222,96" fill="none" stroke="#3b6354" stroke-width="2" stroke-linecap="round" opacity="0.52"/>
          <!-- 地面八卦灵阵 -->
          <g class="act-anim-spin" style="transform-origin:160px 180px;" opacity="0.46">
            <ellipse cx="160" cy="180" rx="88" ry="20" fill="none" stroke="#255d4f" stroke-width="1.4" stroke-dasharray="8 4"/>
            <ellipse cx="160" cy="180" rx="68" ry="15" fill="none" stroke="#9b6a1e" stroke-width="1.1" stroke-dasharray="3 4"/>
          </g>
          <circle cx="160" cy="128" r="56" fill="url(#siGlow)"/>
          <!-- 蒲团 -->
          <ellipse cx="160" cy="182" rx="52" ry="13" fill="#c7b694" stroke="#5c4d38" stroke-width="1.6"/>
          <ellipse cx="160" cy="179" rx="46" ry="9" fill="#d9cba8" stroke="#857358" stroke-width="1"/>
          <!-- 盘膝打坐小剑修 -->
          <g transform="translate(160,126)">
            <path d="M-38,48 Q0,60 38,48 Q30,24 14,16 L-14,16 Q-30,24 -38,48 Z" fill="url(#siRobe)" stroke="#201c17" stroke-width="1.9" stroke-linejoin="round"/>
            <path d="M-16,16 L-22,48 Q0,54 22,48 L16,16 Z" fill="#f7f3e8" stroke="#201c17" stroke-width="1.7"/>
            <path d="M-12,16 L0,34 L12,16" fill="none" stroke="#2b6b5c" stroke-width="2.8" stroke-linejoin="round"/>
            <rect x="-16" y="34" width="32" height="6" rx="3" fill="#2b6b5c" stroke="#201c17" stroke-width="1.2"/>
            <circle cx="0" cy="37" r="2.8" fill="#e2b552" stroke="#201c17" stroke-width="0.9"/>
            <!-- 结印双手 -->
            <path d="M-20,30 Q-10,44 0,43 Q10,44 20,30" fill="none" stroke="#201c17" stroke-width="1.7" stroke-linecap="round"/>
            <circle cx="0" cy="43" r="4" fill="#fdf6e9" stroke="#201c17" stroke-width="1.3"/>
            ${heroHead(0, -2, true, false)}
          </g>
          <!-- 悬空温养本命飞剑 -->
          <g class="act-sword-hover">
            <polygon points="104,160 218,160 228,164 218,168 104,168" fill="#dce8e4" stroke="#2b6b5c" stroke-width="1.7" stroke-linejoin="round"/>
            <line x1="110" y1="164" x2="218" y2="164" stroke="#201c17" stroke-width="1" opacity="0.45"/>
            <path d="M100,154 Q106,164 100,174 L107,171 Q110,164 107,157 Z" fill="#b3822c" stroke="#201c17" stroke-width="1.2"/>
            <rect x="85" y="161" width="16" height="6" rx="1.5" fill="#3a3026"/>
            <circle cx="83" cy="164" r="3.4" fill="#a93629" stroke="#201c17" stroke-width="1"/>
          </g>
          <circle class="act-anim-steam" cx="104" cy="108" r="3" fill="#2b6b5c"/>
          <circle class="act-anim-steam" cx="218" cy="96" r="2.6" fill="#c9922b"/>
          <circle class="act-anim-steam" cx="160" cy="56" r="2.4" fill="#2b6b5c"/>
        </svg>`;
    }

    // 2. 百草灵坡 · 俯身采药
    if (key === 'gather-herb') {
      return `
        <svg class="act-scene-svg" viewBox="0 0 320 230" aria-hidden="true">
          ${defs}${bgLandscape}
          <path d="M18,200 Q120,174 214,186 T304,198 L304,224 L18,224 Z" fill="#89a68b" opacity="0.42"/>
          <!-- 竹编药篓 -->
          <g transform="translate(56,158)">
            <path d="M4,8 L34,8 L30,38 L8,38 Z" fill="#c4a26d" stroke="#523d22" stroke-width="1.6"/>
            <path d="M6,16 L32,16 M7,25 L31,25 M14,8 L14,38 M24,8 L24,38" stroke="#7d5c32" stroke-width="1" opacity="0.7"/>
            <path d="M8,8 Q14,-4 19,6 Q24,-6 30,8" fill="#4f9460" stroke="#234d30" stroke-width="1.3"/>
          </g>
          <!-- 灵草丛与赤炎花 -->
          <g transform="translate(216,144)">
            <circle cx="14" cy="24" r="34" fill="url(#siGlow)"/>
            <path d="M14,50 Q2,24 -12,12 M14,50 Q18,22 32,8 M14,50 Q12,26 10,4 M14,50 Q26,34 38,26" fill="none" stroke="#2b6b45" stroke-width="2.8" stroke-linecap="round"/>
            <ellipse cx="-12" cy="12" rx="6" ry="3.5" transform="rotate(-30 -12 12)" fill="#58a66b" stroke="#234d30" stroke-width="1"/>
            <ellipse cx="32" cy="8" rx="6" ry="3.5" transform="rotate(24 32 8)" fill="#58a66b" stroke="#234d30" stroke-width="1"/>
            <circle cx="10" cy="4" r="5" fill="#c84839" stroke="#782016" stroke-width="1.1"/>
            <circle cx="10" cy="4" r="2" fill="#f0c75e"/>
          </g>
          ${heroStanding(134, 134, 10)}
          <g class="act-arm-work" style="transform-origin:146px 146px;">
            <path d="M144,142 Q174,148 202,164" fill="none" stroke="#f7f3e8" stroke-width="9" stroke-linecap="round"/>
            <path d="M144,142 Q174,148 202,164" fill="none" stroke="#201c17" stroke-width="1.8" stroke-linecap="round"/>
            <circle cx="204" cy="165" r="4.2" fill="#fdf6e9" stroke="#201c17" stroke-width="1.3"/>
          </g>
        </svg>`;
    }

    // 3. 幽篁林海 · 挥斧伐木
    if (key === 'gather-wood') {
      return `
        <svg class="act-scene-svg" viewBox="0 0 320 230" aria-hidden="true">
          ${defs}${bgLandscape}
          <!-- 墨松与翠竹 -->
          <g opacity="0.55">
            <line x1="56" y1="200" x2="58" y2="48" stroke="#3c6b58" stroke-width="5" stroke-linecap="round"/>
            <line x1="74" y1="200" x2="72" y2="66" stroke="#4f806b" stroke-width="3.5" stroke-linecap="round"/>
          </g>
          <g transform="translate(210,32)">
            <rect x="14" y="54" width="18" height="114" rx="3" fill="#6b4e34" stroke="#2b1e12" stroke-width="1.8"/>
            <path d="M14,132 L26,138 L14,144 Z" fill="#f0d9b5"/>
            <path d="M23,2 L-22,74 L68,74 Z" fill="#2f5e4b" stroke="#1b382c" stroke-width="1.6" stroke-linejoin="round"/>
            <path d="M23,34 L-16,104 L62,104 Z" fill="#3a705a" stroke="#1b382c" stroke-width="1.6" stroke-linejoin="round"/>
          </g>
          ${heroStanding(122, 134, 4)}
          <g class="act-arm-work" style="transform-origin:132px 144px;">
            <path d="M132,144 Q152,142 166,136" fill="none" stroke="#f7f3e8" stroke-width="8.5" stroke-linecap="round"/>
            <path d="M132,144 Q152,142 166,136" fill="none" stroke="#201c17" stroke-width="1.7" stroke-linecap="round"/>
            <line x1="158" y1="142" x2="210" y2="124" stroke="#63452a" stroke-width="3.5" stroke-linecap="round"/>
            <path d="M202,114 L222,122 L208,138 Q202,126 202,114 Z" fill="#cdd6d2" stroke="#201c17" stroke-width="1.6"/>
          </g>
          <path class="act-anim-steam" d="M206,154 L214,146 M218,162 L226,156" stroke="#b89362" stroke-width="2.2" stroke-linecap="round"/>
        </svg>`;
    }

    // 4. 青石矿脉 · 执镐采矿
    if (key === 'gather-mine') {
      return `
        <svg class="act-scene-svg" viewBox="0 0 320 230" aria-hidden="true">
          ${defs}${bgLandscape}
          <g transform="translate(184,84)">
            <polygon points="8,116 28,28 84,18 114,116" fill="#635e56" stroke="#292520" stroke-width="2" stroke-linejoin="round"/>
            <polygon points="28,28 56,58 46,116 8,116" fill="#7c766c" opacity="0.72"/>
            <polygon points="44,58 58,40 68,62 52,70" fill="#e0ad42" stroke="#755212" stroke-width="1.3"/>
            <polygon points="68,84 86,68 92,90 74,94" fill="#64b8a6" stroke="#255d4f" stroke-width="1.3"/>
          </g>
          ${heroStanding(116, 134, 6)}
          <g class="act-arm-work" style="transform-origin:128px 142px;">
            <path d="M126,142 Q148,136 164,132" fill="none" stroke="#f7f3e8" stroke-width="8.5" stroke-linecap="round"/>
            <path d="M126,142 Q148,136 164,132" fill="none" stroke="#201c17" stroke-width="1.7" stroke-linecap="round"/>
            <line x1="156" y1="138" x2="212" y2="128" stroke="#5e4126" stroke-width="3.4" stroke-linecap="round"/>
            <path d="M204,112 Q220,128 206,146" fill="none" stroke="#34383b" stroke-width="4.5" stroke-linecap="round"/>
          </g>
          <circle class="act-anim-steam" cx="218" cy="134" r="3" fill="#f0c252"/>
          <circle class="act-anim-steam" cx="228" cy="122" r="2.4" fill="#e67e35"/>
        </svg>`;
    }

    // 5. 墨溪寒潭 · 临水垂钓
    if (key === 'gather-fish') {
      return `
        <svg class="act-scene-svg" viewBox="0 0 320 230" aria-hidden="true">
          ${defs}${bgLandscape}
          <!-- 垂柳丝 -->
          <path d="M24,18 Q52,44 46,96 M40,14 Q68,46 60,104 M58,12 Q84,38 78,86" fill="none" stroke="#46735c" stroke-width="1.8" stroke-linecap="round" opacity="0.62"/>
          <!-- 寒潭碧水 -->
          <path d="M148,176 Q230,168 320,178 L320,230 L132,230 Z" fill="url(#siWater)"/>
          <ellipse class="act-anim-ripple" style="transform-origin:244px 190px;" cx="244" cy="190" rx="22" ry="6" fill="none" stroke="#e9f3ee" stroke-width="1.5"/>
          <ellipse cx="244" cy="190" rx="10" ry="3" fill="none" stroke="#255d4f" stroke-width="1.2"/>
          <!-- 岸边青石 -->
          <path d="M36,210 Q56,158 134,166 L152,212 Z" fill="#7c7568" stroke="#36312a" stroke-width="1.8"/>
          <path d="M46,204 Q76,174 128,176" fill="none" stroke="#9e9687" stroke-width="2" opacity="0.6"/>
          <!-- 坐姿垂钓剑修 -->
          <g transform="translate(96,124)">
            <path d="M-16,6 L-24,48 Q0,54 22,46 L14,6 Z" fill="url(#siRobe)" stroke="#201c17" stroke-width="1.8"/>
            <path d="M-10,6 L2,22 L12,6" fill="none" stroke="#2b6b5c" stroke-width="2.6"/>
            <rect x="-14" y="22" width="28" height="5.5" rx="2.5" fill="#2b6b5c" stroke="#201c17" stroke-width="1.2"/>
            ${heroHead(0, -12, false, false)}
            <path d="M10,20 Q24,22 32,16" fill="none" stroke="#201c17" stroke-width="1.8" stroke-linecap="round"/>
          </g>
          <!-- 竹钓竿与丝线 -->
          <path d="M126,142 Q186,88 248,104" fill="none" stroke="#7d5e36" stroke-width="2.4" stroke-linecap="round"/>
          <line x1="246" y1="104" x2="244" y2="188" stroke="#3a352e" stroke-width="1" stroke-dasharray="3 2"/>
          <circle cx="244" cy="186" r="2.8" fill="#c84839"/>
        </svg>`;
    }

    // 6. 青云炼剑坊 · 淬火锻器
    if (key === 'craft-forge') {
      return `
        <svg class="act-scene-svg" viewBox="0 0 320 230" aria-hidden="true">
          ${defs}${bgLandscape}
          <circle cx="222" cy="162" r="54" fill="url(#siFireGlow)"/>
          <!-- 铁砧与赤红剑胚 -->
          <path d="M178,200 L188,162 L254,162 L264,200 Z" fill="#47433e" stroke="#1e1b17" stroke-width="2" stroke-linejoin="round"/>
          <rect x="190" y="153" width="58" height="8" rx="2" fill="#e67335" stroke="#8a2614" stroke-width="1.4"/>
          ${heroStanding(112, 134, 5)}
          <g class="act-arm-work" style="transform-origin:124px 142px;">
            <path d="M122,142 Q144,138 160,132" fill="none" stroke="#f7f3e8" stroke-width="8.5" stroke-linecap="round"/>
            <path d="M122,142 Q144,138 160,132" fill="none" stroke="#201c17" stroke-width="1.7" stroke-linecap="round"/>
            <line x1="154" y1="138" x2="212" y2="136" stroke="#5a3f28" stroke-width="3.6" stroke-linecap="round"/>
            <rect x="206" y="124" width="18" height="22" rx="3" fill="#3a3836" stroke="#1c1a17" stroke-width="1.6"/>
          </g>
          <circle class="act-anim-steam" cx="218" cy="144" r="3" fill="#f5c351"/>
          <circle class="act-anim-steam" cx="234" cy="136" r="2.6" fill="#d9532b"/>
          <circle class="act-anim-steam" cx="206" cy="134" r="2.2" fill="#f5c351"/>
        </svg>`;
    }

    // 7. 青云灵膳堂 · 烹制灵膳
    if (key === 'craft-cook') {
      return `
        <svg class="act-scene-svg" viewBox="0 0 320 230" aria-hidden="true">
          ${defs}${bgLandscape}
          <circle cx="220" cy="176" r="44" fill="url(#siFireGlow)"/>
          <ellipse cx="220" cy="168" rx="36" ry="22" fill="url(#siBronze)" stroke="#261e16" stroke-width="1.9"/>
          <ellipse cx="220" cy="150" rx="28" ry="7" fill="#c7b28b" stroke="#261e16" stroke-width="1.4"/>
          <path d="M202,192 Q220,174 238,192 Z" fill="#e06526" opacity="0.88"/>
          <path class="act-anim-steam" d="M208,140 Q200,118 212,102 M224,138 Q232,116 220,98 M236,142 Q242,124 234,110" fill="none" stroke="#6f877d" stroke-width="2.2" stroke-linecap="round"/>
          ${heroStanding(116, 134, 4)}
          <g class="act-arm-work" style="transform-origin:128px 144px;">
            <path d="M126,144 Q152,148 172,146" fill="none" stroke="#f7f3e8" stroke-width="8" stroke-linecap="round"/>
            <path d="M126,144 Q152,148 172,146" fill="none" stroke="#201c17" stroke-width="1.7" stroke-linecap="round"/>
            <line x1="168" y1="146" x2="220" y2="152" stroke="#7a5832" stroke-width="3" stroke-linecap="round"/>
          </g>
        </svg>`;
    }

    // 8. 青云画符案 · 挥毫制符
    if (key === 'craft-talisman') {
      return `
        <svg class="act-scene-svg" viewBox="0 0 320 230" aria-hidden="true">
          ${defs}${bgLandscape}
          <!-- 红木画符案与灵符 -->
          <rect x="172" y="150" width="98" height="12" rx="2" fill="#7c5a36" stroke="#2b1e12" stroke-width="1.8"/>
          <line x1="184" y1="162" x2="184" y2="202" stroke="#593f24" stroke-width="5"/>
          <line x1="258" y1="162" x2="258" y2="202" stroke="#593f24" stroke-width="5"/>
          <rect x="196" y="140" width="34" height="10" rx="1.5" fill="#f5d87e" stroke="#9e3026" stroke-width="1.3"/>
          <ellipse cx="248" cy="146" rx="8" ry="4" fill="#2c2824"/>
          <circle cx="213" cy="144" r="24" fill="url(#siGlow)"/>
          ${heroStanding(116, 134, 7)}
          <g class="act-arm-work" style="transform-origin:128px 142px;">
            <path d="M128,142 Q154,142 178,142" fill="none" stroke="#f7f3e8" stroke-width="8" stroke-linecap="round"/>
            <path d="M128,142 Q154,142 178,142" fill="none" stroke="#201c17" stroke-width="1.7" stroke-linecap="round"/>
            <line x1="176" y1="142" x2="210" y2="144" stroke="#2b241c" stroke-width="2.6" stroke-linecap="round"/>
            <circle cx="212" cy="144" r="3" fill="#b83326"/>
          </g>
        </svg>`;
    }

    // 9. 青云丹房 · 控火炼丹（三足八卦青铜丹炉 + 剑指控火 + 青翠丹雾）
    return `
      <svg class="act-scene-svg" viewBox="0 0 320 230" aria-hidden="true">
        ${defs}${bgLandscape}
        <circle cx="218" cy="166" r="56" fill="url(#siFireGlow)"/>
        <!-- 三足八卦青铜丹炉 -->
        <g transform="translate(182,118)">
          <line x1="16" y1="58" x2="10" y2="82" stroke="#3b2f20" stroke-width="5.5" stroke-linecap="round"/>
          <line x1="56" y1="58" x2="62" y2="82" stroke="#3b2f20" stroke-width="5.5" stroke-linecap="round"/>
          <line x1="36" y1="62" x2="36" y2="80" stroke="#2b2216" stroke-width="4.5" stroke-linecap="round"/>
          <path d="M18,78 Q36,56 54,78 Z" fill="#e66726" opacity="0.9"/>
          <ellipse cx="36" cy="40" rx="34" ry="26" fill="url(#siBronze)" stroke="#261f16" stroke-width="2"/>
          <ellipse cx="36" cy="18" rx="22" ry="7" fill="#b89862" stroke="#261f16" stroke-width="1.6"/>
          <circle cx="36" cy="40" r="10" fill="none" stroke="#e2b552" stroke-width="1.3" stroke-dasharray="3 2"/>
          <path class="act-anim-steam" d="M28,8 Q20,-14 34,-28 Q48,-14 42,8" fill="none" stroke="#2b6b5c" stroke-width="2.6" stroke-linecap="round"/>
        </g>
        ${heroStanding(110, 134, 3)}
        <!-- 剑指控火手势 + 灵火团 -->
        <path d="M122,146 Q146,144 166,154" fill="none" stroke="#f7f3e8" stroke-width="8.5" stroke-linecap="round"/>
        <path d="M122,146 Q146,144 166,154" fill="none" stroke="#201c17" stroke-width="1.7" stroke-linecap="round"/>
        <circle cx="168" cy="155" r="4" fill="#fdf6e9" stroke="#201c17" stroke-width="1.3"/>
        <circle class="act-sword-hover" cx="176" cy="154" r="5.5" fill="#e66b2e" opacity="0.88"/>
      </svg>`;
  }

  const ACTIVITY_CENTER_BTN_META = {
    hunt: { name: '挥剑', sub: '斩妖', toast: '' },
    meditate: { name: '吐纳', sub: '聚气', toast: '吐纳聚气，灵韵流转' },
    'gather-herb': { name: '采撷', sub: '灵草', toast: '' },
    'gather-wood': { name: '挥斧', sub: '伐木', toast: '' },
    'gather-mine': { name: '执镐', sub: '采矿', toast: '' },
    'gather-fish': { name: '起竿', sub: '垂钓', toast: '' },
    'gather-treasure': { name: '堪舆', sub: '寻宝', toast: '' },
    'craft-alchemy': { name: '控火', sub: '炼丹', toast: '' },
    'craft-forge': { name: '锻锤', sub: '淬火', toast: '' },
    'craft-cook': { name: '掌勺', sub: '烹膳', toast: '' },
    'craft-talisman': { name: '炼金', sub: '符饰', toast: '' },
  };

  const ACTIVITY_LEFT_BTN_LABELS = {
    meditate: '吐纳中 ▾',
    'gather-herb': '采药中 ▾',
    'gather-wood': '伐木中 ▾',
    'gather-mine': '采矿中 ▾',
    'gather-fish': '垂钓中 ▾',
    'gather-treasure': '寻宝中 ▾',
    'craft-alchemy': '炼丹中 ▾',
    'craft-forge': '锻器中 ▾',
    'craft-cook': '烹膳中 ▾',
    'craft-talisman': '炼金中 ▾',
  };

  let lastActivityPulseToastAt = 0;
  let slashPulseTimer = null;

  function triggerActivityPulse(spec) {
    const s = spec || resolveActivitySceneSpec(state.world);
    root.WebGLInkStage?.pulseActivityAction?.();
    playSwordChime('normal');
    const btn = $('#btn-slash-main');
    if (btn) {
      btn.classList.remove('is-pulsing');
      void btn.offsetWidth;
      btn.classList.add('is-pulsing');
      clearTimeout(slashPulseTimer);
      slashPulseTimer = setTimeout(() => btn.classList.remove('is-pulsing'), 180);
    }
    const meta = ACTIVITY_CENTER_BTN_META[s.key] || null;
    if (meta && meta.toast && Date.now() - lastActivityPulseToastAt >= 2200) {
      lastActivityPulseToastAt = Date.now();
      toast(meta.toast);
    }
  }

  function findFirstUnlockedGatherNode(w, skill) {
    const list = Array.isArray(w?.xx?.gather_nodes) ? w.xx.gather_nodes : [];
    const unlocked = list.find((n) => n && n.skill === skill && n.unlocked !== false);
    if (unlocked) return unlocked;
    return list.find((n) => n && n.skill === skill) || null;
  }

  function syncDaoActionDeckButtons(w, spec) {
    const s = spec || resolveActivitySceneSpec(w);
    const hunting = !!w?.zone?.hunting;
    const btnMeta = ACTIVITY_CENTER_BTN_META[s.key] || ACTIVITY_CENTER_BTN_META.hunt;
    if (s.mode === 'hunt') {
      setTextIfChanged('mob-slash-name', btnMeta.name);
      setTextIfChanged('mob-slash-sub', state.mobileLockCasting ? '连斩中' : btnMeta.sub);
    } else {
      setTextIfChanged('mob-slash-name', btnMeta.name);
      setTextIfChanged('mob-slash-sub', btnMeta.sub);
    }
    const autoBtn = $('#btn-auto-hunt');
    if (autoBtn) {
      const popOpen = !$('#mob-state-switcher')?.hidden;
      autoBtn.classList.toggle('is-on', popOpen || (s.mode === 'hunt' && hunting));
      autoBtn.setAttribute('aria-expanded', popOpen ? 'true' : 'false');
      const mainLbl = s.mode === 'hunt'
        ? (hunting ? '御敌中 ▾' : '野外斩妖 ▾')
        : (ACTIVITY_LEFT_BTN_LABELS[s.key] || '切境中 ▾');
      const subLbl = s.mode === 'hunt'
        ? (hunting ? '切境 · 挂机' : '切境 · 待命')
        : '切境换事';
      const nextAutoHtml = `${mainLbl}<small>${subLbl}</small>`;
      if (state.hudCache.autoBtnHtml !== nextAutoHtml) {
        state.hudCache.autoBtnHtml = nextAutoHtml;
        autoBtn.innerHTML = nextAutoHtml;
      }
    }
  }

  function renderMobileStateSwitcher(w) {
    const pop = $('#mob-state-switcher');
    if (!pop) return;
    const world = w || state.world || {};
    const spec = resolveActivitySceneSpec(world);
    const hunting = !!world.zone?.hunting;
    const herbNode = findFirstUnlockedGatherNode(world, 'herb');
    const woodNode = findFirstUnlockedGatherNode(world, 'wood');
    const mineNode = findFirstUnlockedGatherNode(world, 'mine');
    const fishNode = findFirstUnlockedGatherNode(world, 'fish');
    const treasureNode = findFirstUnlockedGatherNode(world, 'treasure');
    const shelved = world.xx?.schedule?.shelved || null;
    const hasShelvedCraft = !!(shelved && shelved.mode === 'craft');
    const craftSub = hasShelvedCraft
      ? `续炼 · ${shelved.label || '搁置工单'}`
      : '丹房炼丹 / 锻器';
    const areaName = String(world.area || '青石古道').replace(/^\d+:/, '');

    pop.innerHTML = `
      <div class="mob-sw-head">
        <div class="mob-sw-title"><span class="mob-sw-seal">境</span>切境换事</div>
        <button type="button" class="mob-sw-close" data-sw-close="1" aria-label="关闭切境浮窗">×</button>
      </div>
      <div class="mob-sw-grid">
        <div class="mob-sw-item is-wide ${spec.mode === 'hunt' ? 'is-active' : ''}" role="button" tabindex="0" data-sw-act="hunt">
          <div class="mob-sw-item-main">
            <span class="mob-sw-item-name">野外斩妖</span>
            <span class="mob-sw-item-sub">${esc(areaName)} · 历练斩妖</span>
          </div>
          <button type="button" class="mob-sw-autochip ${hunting ? 'is-on' : ''}" data-sw-toggle-auto="1">自动御敌: ${hunting ? '开' : '关'}</button>
        </div>
        <button type="button" class="mob-sw-item ${spec.key === 'gather-herb' ? 'is-active' : ''}" data-sw-act="gather-herb">
          <div class="mob-sw-item-main">
            <span class="mob-sw-item-name">百草采药</span>
            <span class="mob-sw-item-sub">${esc(herbNode?.name || '采撷灵草')}</span>
          </div>
          <span class="mob-sw-tag">${spec.key === 'gather-herb' ? '当前' : '采集'}</span>
        </button>
        <button type="button" class="mob-sw-item ${spec.key === 'gather-wood' ? 'is-active' : ''}" data-sw-act="gather-wood">
          <div class="mob-sw-item-main">
            <span class="mob-sw-item-name">林海伐木</span>
            <span class="mob-sw-item-sub">${esc(woodNode?.name || '采伐灵木')}</span>
          </div>
          <span class="mob-sw-tag">${spec.key === 'gather-wood' ? '当前' : '采集'}</span>
        </button>
        <button type="button" class="mob-sw-item ${spec.key === 'gather-mine' ? 'is-active' : ''}" data-sw-act="gather-mine">
          <div class="mob-sw-item-main">
            <span class="mob-sw-item-name">青石采矿</span>
            <span class="mob-sw-item-sub">${esc(mineNode?.name || '开采灵矿')}</span>
          </div>
          <span class="mob-sw-tag">${spec.key === 'gather-mine' ? '当前' : '采集'}</span>
        </button>
        <button type="button" class="mob-sw-item ${spec.key === 'gather-fish' ? 'is-active' : ''}" data-sw-act="gather-fish">
          <div class="mob-sw-item-main">
            <span class="mob-sw-item-name">寒潭垂钓</span>
            <span class="mob-sw-item-sub">${esc(fishNode?.name || '寒潭垂钓')}</span>
          </div>
          <span class="mob-sw-tag">${spec.key === 'gather-fish' ? '当前' : '采集'}</span>
        </button>
        <button type="button" class="mob-sw-item ${spec.key === 'gather-treasure' ? 'is-active' : ''}" data-sw-act="gather-treasure">
          <div class="mob-sw-item-main">
            <span class="mob-sw-item-name">山海寻宝</span>
            <span class="mob-sw-item-sub">${esc(treasureNode?.name || '堪舆寻宝')}</span>
          </div>
          <span class="mob-sw-tag">${spec.key === 'gather-treasure' ? '当前' : '寻宝'}</span>
        </button>
        <button type="button" class="mob-sw-item ${spec.mode === 'craft' ? 'is-active' : ''}" data-sw-act="craft">
          <div class="mob-sw-item-main">
            <span class="mob-sw-item-name">洞府炼制</span>
            <span class="mob-sw-item-sub">${esc(craftSub)}</span>
          </div>
          <span class="mob-sw-tag">${hasShelvedCraft ? '续炼' : (spec.mode === 'craft' ? '当前' : '前往')}</span>
        </button>
      </div>
    `;
  }

  function closeMobileStateSwitcher() {
    const pop = $('#mob-state-switcher');
    if (pop && !pop.hidden) {
      pop.hidden = true;
      syncDaoActionDeckButtons(state.world);
    }
  }

  function toggleMobileStateSwitcher(forceOpen) {
    const pop = $('#mob-state-switcher');
    if (!pop) return;
    const nextOpen = typeof forceOpen === 'boolean' ? forceOpen : pop.hidden;
    pop.hidden = !nextOpen;
    if (nextOpen) {
      renderMobileStateSwitcher(state.world);
    }
    syncDaoActionDeckButtons(state.world);
  }

  async function handleMobileStateSwitch(act) {
    const world = state.world || {};
    closeMobileStateSwitcher();
    playSwordChime('normal');
    if (act === 'hunt') {
      state.hudCache.webglActivityKey = 'hunt';
      root.WebGLInkStage?.setActivityMode?.('hunt');
      await doAction('xx_schedule_set', {
        mode: 'hunt',
        target_id: world.area || '0:稻草人',
        count: 0,
        loop: true,
      });
      return;
    }
    if (act === 'meditate') {
      state.hudCache.webglActivityKey = 'meditate';
      root.WebGLInkStage?.setActivityMode?.('meditate');
      await doAction('xx_schedule_set', { mode: 'meditate' });
      return;
    }
    if (act.startsWith('gather-')) {
      const skill = act.slice('gather-'.length);
      const node = findFirstUnlockedGatherNode(world, skill);
      if (!node) {
        toast('尚未解锁该采集灵脉，前往洞府查看');
        state.dongfuSeg = 'gather';
        state.gatherFilter = skill;
        switchTab('dongfu');
        renderDongfuTab();
        return;
      }
      state.hudCache.webglActivityKey = act;
      root.WebGLInkStage?.setActivityMode?.(act);
      await doAction('xx_schedule_set', {
        mode: 'gather',
        target_id: node.id,
        count: 0,
        loop: true,
      });
      return;
    }
    if (act === 'craft') {
      const shelved = world.xx?.schedule?.shelved || null;
      if (shelved && shelved.mode === 'craft') {
        await doAction('xx_schedule_resume', {});
      } else {
        state.dongfuSeg = 'alchemy';
        switchTab('dongfu');
        renderDongfuTab();
      }
    }
  }

  function renderDaoActivityStage(w) {
    const paneDao = $('#pane-dao');
    const stage = $('#sword-stage');
    const sceneEl = $('#activity-stage-scene');
    if (!paneDao || !stage || !sceneEl) return;
    const spec = resolveActivitySceneSpec(w);
    paneDao.dataset.activityMode = spec.mode;
    stage.dataset.activity = spec.key;

    // 始终同步 3D WebGL 活动景别（包含 'hunt'）
    if (state.hudCache.webglActivityKey !== spec.key) {
      state.hudCache.webglActivityKey = spec.key;
      root.WebGLInkStage?.setActivityMode?.(spec.key);
    }

    syncDaoActionDeckButtons(w, spec);

    const switcherPop = $('#mob-state-switcher');
    if (switcherPop && !switcherPop.hidden) {
      renderMobileStateSwitcher(w);
    }

    if (spec.mode === 'hunt') {
      sceneEl.hidden = true;
      syncCardLiteModeUI();
      if (state.cardLiteMode) renderCardClashArena(w);
      return;
    }
    const ccArenaHide = $('#card-clash-arena');
    if (ccArenaHide) ccArenaHide.hidden = true;
    sceneEl.hidden = false;
    const sch = w.xx?.schedule || {};
    const expHr = Number(sch.exp_per_hr || 0);
    const rateTxt = `+${expHr >= 100 ? fmtNum(expHr) : expHr.toFixed(1).replace(/\.0$/, '')}修/时`;
    const pct = spec.mode === 'meditate'
      ? Math.max(8, Number(w.xx?.breakthrough?.cult_art_pct || 25))
      : Math.max(4, Math.min(100, Number(sch.progress_pct || 0)));
    const rem = Number(sch.remaining_count || 0);
    const actTxt = spec.action + (rem > 0 ? ` · 余${rem}` : '');

    // 仅保留顶部浮匾与底部修为微条，中央全透明透显 2.5D/3D WebGL 宋画水墨舞台
    if (state.hudCache.activitySceneKey !== spec.key) {
      state.hudCache.activitySceneKey = spec.key;
      sceneEl.innerHTML = `
        <div class="act-loc-plaque is-${esc(spec.mode)}">
          <span class="act-loc-dot"></span>
          <strong id="act-loc-txt">${esc(spec.loc)}</strong>
        </div>
        <div class="act-status-foot">
          <div class="act-status-row">
            <strong id="act-action-txt">${esc(actTxt)}</strong>
            <span class="act-status-rate" id="act-rate-txt">${esc(rateTxt)}</span>
          </div>
          <div class="act-prog-track"><div class="act-prog-fill is-${esc(spec.mode)}" id="act-prog-fill" style="width:${pct}%"></div></div>
        </div>
      `;
    } else {
      setTextIfChanged('act-loc-txt', spec.loc);
      setTextIfChanged('act-action-txt', actTxt);
      setTextIfChanged('act-rate-txt', rateTxt);
      const pf = $('#act-prog-fill');
      if (pf) pf.style.width = pct + '%';
    }
  }

  function syncMobileInboxBadge(w) {
    const badge = $('#mobile-inbox-badge');
    if (!badge || !w) return;
    let cnt = 0;
    const st = w.stage_task || w.progression?.stage_task || null;
    if (st && (st.ready || st.can_claim)) cnt += 1;
    const g8 = w.xx?.guide8 || null;
    const curStep = g8?.current_step || null;
    if (g8 && g8.active && !g8.dismissed && curStep && (curStep.can_claim || (curStep.id === 'g1_intro' && !curStep.done))) {
      cnt += 1;
    }
    const bt = w.xx?.breakthrough || {};
    if (bt.can_break_layer || bt.can_tribulation) cnt += 1;
    if (Number(w.xx?.bagua?.points_avail || 0) > 0) cnt += 1;
    badge.hidden = cnt <= 0;
    if (cnt > 0) badge.textContent = cnt > 9 ? '9+' : String(cnt);

    // Sync restructured 4-tab Inbox modal when open (引导 / 动态 / 全服 / 传音)
    const modal = $('#mobile-inbox-modal');
    if (modal && !modal.hidden) {
      const todoBox = $('#mob-msg-todos');
      if (todoBox) {
        const btNow = w.xx?.breakthrough || {};
        const bgPts = Number(w.xx?.bagua?.points_avail || 0);
        const schedNow = w.xx?.schedule || {};
        const todos = [
          {
            label: btNow.can_tribulation ? '渡劫破境就绪' : (btNow.can_break_layer ? '服丹晋阶就绪' : '境界修为'),
            val: btNow.can_tribulation || btNow.can_break_layer ? '可破境 ›' : `${btNow.realm_name || '炼体'} ›`,
            hot: Boolean(btNow.can_break_layer || btNow.can_tribulation),
            jump: 'cultivate:realm',
          },
          {
            label: '太极八卦',
            val: bgPts > 0 ? `余 ${bgPts} 卦点 ›` : '查看剑盘 ›',
            hot: bgPts > 0 || !w.xx?.bagua?.polarity,
            jump: 'cultivate:elements',
          },
          {
            label: '功法心法',
            val: btNow.cult_art_can_up ? '可参悟升级 ›' : '查看功法 ›',
            hot: Boolean(btNow.cult_art_can_up),
            jump: 'cultivate:gongfa',
          },
          {
            label: '洞府日程',
            val: `${String(schedNow.label || '静室吐纳').slice(0, 6)} ›`,
            hot: false,
            jump: 'dongfu:schedule',
          },
        ];
        const todoFp = todos.map((t) => `${t.label}:${t.val}:${t.hot}`).join('|');
        if (state.hudCache.mobTodoFp !== todoFp) {
          state.hudCache.mobTodoFp = todoFp;
          todoBox.innerHTML = todos.map((t) => `
            <button type="button" class="msg-todo-card ${t.hot ? 'is-hot' : ''}" data-msg-todo-jump="${esc(t.jump)}">
              <strong>${esc(t.label)}</strong>
              <span style="color:${t.hot ? '#a83226' : '#255d4f'};font-weight:800;">${esc(t.val)}</span>
            </button>
          `).join('');
        }
      }

      const logBox = $('#mobile-inbox-logs');
      if (logBox) {
        const logs = Array.isArray(w.logs) ? w.logs.slice(-16).reverse() : [];
        const fp = logs.join('|');
        if (state.hudCache.inboxLogFp !== fp) {
          state.hudCache.inboxLogFp = fp;
          const classifyLog = (txt) => {
            if (/渡劫|破境|晋升|突破|吐纳诀/.test(txt)) return ['突破', 'is-red'];
            if (/掉落|神兵|天地级|仙品|内丹|宝箱|奇珍/.test(txt)) return ['奇珍', 'is-gold'];
            if (/铸剑|熔炉|归炉|淬炼|本命/.test(txt)) return ['铸剑', 'is-gold'];
            if (/宗门|俸禄|捐献|研习|护道/.test(txt)) return ['宗门', ''];
            return ['动态', 'is-ink'];
          };
          logBox.innerHTML = logs.length
            ? logs.map((line) => {
                const s = String(line || '');
                const [tag, cls] = classifyLog(s);
                return `<div class="msg-log-item"><span class="msg-log-tag ${cls}">${tag}</span><span>${esc(s)}</span></div>`;
              }).join('')
            : '<div class="mob-inbox-log-row">初临青云，静候剑缘。</div>';
        }
      }

      const srvBox = $('#mob-inbox-server-hall');
      if (srvBox) {
        const hall = Array.isArray(w.xx?.divine_hall) ? w.xx.divine_hall : [];
        const myHeavenly = [
          ...(Array.isArray(w.bag) ? w.bag : []),
          ...Object.values(w.worn || {}),
        ].filter((it) => it && it.quality === 'heavenly');
        const srvFp = `${hall.map((h) => `${h.unique_name}:${h.score}`).join(',')}|${myHeavenly.map((i) => `${i.id}:${i.name}`).join(',')}`;
        if (state.hudCache.mobSrvFp !== srvFp) {
          state.hudCache.mobSrvFp = srvFp;
          srvBox.innerHTML = `
            ${myHeavenly.length ? `
              <div style="margin-bottom:7px;padding:7px 8px;border-radius:6px;background:rgba(168,32,26,0.08);border:1px solid rgba(168,32,26,0.24);font-size:11px;">
                <strong style="color:#8f2419;">我的天地级神兵（可镌刻全服唯一名号）</strong>
                ${myHeavenly.map((it) => `
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:4px;">
                    <span>【天地级】<b>${esc(it.name)}</b></span>
                    <button type="button" class="btn-ink btn-xs is-primary" data-rename-divine="${esc(it.id)}" data-cur-name="${esc(it.name)}">铭名</button>
                  </div>
                `).join('')}
              </div>
            ` : ''}
            <div class="divine-hall-list">
              ${hall.length ? hall.map((h, i) => `
                <div class="divine-hall-row ${h.quality === 'heavenly' ? 'is-heavenly' : ''}">
                  <div class="divine-hall-meta">
                    <strong>#${i + 1} 【${esc(h.tier)}】${esc(h.unique_name)}</strong>
                    <small>铸造者法号：<b>${esc(h.crafted_by)}</b> · ${esc(h.slot)}</small>
                  </div>
                  <span class="v-pill ${h.quality === 'heavenly' ? 'is-red' : 'is-gold'}">${fmtNum(h.score)}</span>
                </div>
              `).join('') : '<div class="mob-inbox-log-row">全服尚无仙品/天地级神兵入榜，可前往【洞府 → 开炉】投入灵引冲刺天地级！</div>'}
            </div>
          `;
        }
      }

      // Sync mobile town chat inside inbox modal
      const onlineEl = $('#mob-chat-online');
      const chatBox = $('#mob-chat-msgs');
      if (onlineEl) {
        const oc = Math.max(1, Number(w.online_count || 1));
        onlineEl.textContent = `同城传音 · 在线 ${oc} 人`;
      }
      if (chatBox) {
        const list = Array.isArray(w.world_chat) ? w.world_chat.slice(-16) : [];
        const cfp = list.map((m) => m.id || `${m.ts}|${m.text}`).join(',');
        if (state.hudCache.mobChatFp !== cfp) {
          state.hudCache.mobChatFp = cfp;
          chatBox.innerHTML = list.length
            ? list.map((m) => `<div class="mob-chat-row"><b>${esc(m.name || '道友')}</b>：${esc(m.text || '')}</div>`).join('')
            : '<div class="mob-inbox-log-row">暂无人传音，可发言或拱手互动</div>';
          chatBox.scrollTop = chatBox.scrollHeight;
        }
      }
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

  function readGuideState() {
    const w = state.world || {};
    const g = w.guide;
    if (g && typeof g === 'object' && Array.isArray(g.steps) && g.steps.length) {
      const dismissed = state.guideLocalDismissed !== null ? state.guideLocalDismissed : Boolean(g.dismissed);
      const total = Number(g.total_steps || g.steps.length || 6);
      const completed = Number(g.completed_count ?? g.steps.filter((s) => s && s.done).length);
      const claimableIdx = g.steps.findIndex((s) => s && s.can_claim);
      const firstUndoneIdx = g.steps.findIndex((s) => s && !s.done);
      let activeIdx = claimableIdx >= 0 ? claimableIdx : firstUndoneIdx;
      if (activeIdx < 0) {
        const rawActive = Number(g.active_step);
        activeIdx = (Number.isFinite(rawActive) && rawActive >= 0 && rawActive < g.steps.length) ? rawActive : -1;
      }
      return { dismissed, completed, total, activeIdx, claimableIdx, steps: g.steps };
    }
    // 客户端兜底六步渐进引导
    const wornMap = normalizeWornMap(w.equipment || state.view?.equipment || w.worn || {});
    const wornCnt = Object.keys(wornMap).length;
    const kills = Number(w.zone?.kills || w.zone?.session_kills || state.localKills || 0);
    const forgeLv = Number(w.flying_sword?.forge_lv || 0);
    const rStage = Number(w.ascension?.stage || 0);
    const dfArrays = (w.dongfu?.arrays?.slots || []).filter((s) => s && s.array_id).length;
    const dfSouls = Number(w.dongfu?.souls?.count || 0);
    const sqRallied = Boolean(w.squad_idle?.rallied_once) || Number(w.party?.count || 1) >= 2;
    const steps = [
      { id: 'g1_solo', title: '① 出城斩妖 3 只', route: '历练', desc: '', done: kills >= 3, target: 'adventure_solo', reward_gold: 180, can_claim: false },
      { id: 'g2_bag', title: '② 行囊穿戴法器', route: '法器', desc: '', done: wornCnt >= 3, target: 'bag', reward_gold: 240, can_claim: false },
      { id: 'g3_forge', title: '③ 修行淬炼剑锋', route: '境界', desc: '', done: forgeLv >= 1, target: 'cultivate', reward_gold: 320, can_claim: false },
      { id: 'g4_dongfu', title: '④ 洞府灵田炼丹', route: '洞府', desc: '', done: dfArrays >= 3 || dfSouls >= 3, target: 'dongfu', reward_gold: 460, can_claim: false },
      { id: 'g5_squad', title: '⑤ 历练结阵组队', route: '组队', desc: '', done: sqRallied, target: 'adventure_squad', reward_gold: 680, can_claim: false },
      { id: 'g6_ascend', title: '⑥ 登升仙台破境', route: '境界', desc: '', done: rStage >= 1, target: 'ascend', reward_gold: 1000, can_claim: false },
    ];
    const completed = steps.filter((s) => s.done).length;
    const activeIdx = steps.findIndex((s) => !s.done);
    return {
      dismissed: state.guideLocalDismissed === true,
      completed,
      total: steps.length,
      activeIdx,
      claimableIdx: -1,
      steps,
    };
  }

  const GUIDE_CONCISE_OBJECTIVES = {
    g1_solo: '① 出城斩妖 3 只',
    g2_bag: '② 行囊穿戴法器',
    g3_forge: '③ 修行淬炼剑锋',
    g4_dongfu: '④ 洞府灵田炼丹',
    g5_squad: '⑤ 历练结阵组队',
    g6_ascend: '⑥ 登升仙台破境',
  };

  function handleMobileCharterAction(actionRaw) {
    const act = String(actionRaw || '').trim();
    if (!act) return false;
    if (act.startsWith('travel:')) {
      const biomeId = act.slice('travel:'.length).trim().toLowerCase();
      const areas = Array.isArray(state.world?.zone?.areas) ? state.world.zone.areas : [];
      const match = areas.find((a) => {
        if (a.unlocked === false) return false;
        const drop = resolveAreaGearDrop(a);
        return String(a.biome_id || '').toLowerCase() === biomeId || drop.biome_id === biomeId || drop.set_id === biomeId;
      });
      if (match) {
        void doAction('zone_area', { area: match.id }).then(() => {
          switchTab('dao');
          playSwordChime('normal');
          toast(`已前往 ${loreText(match.map || match.name)}`);
        });
      } else {
        state.adventureMode = 'solo';
        switchTab('adventure');
        renderAdventureTab();
      }
      return true;
    }
    if (act === 'ascend' || act === 'terrace') {
      if (switchTab('cultivate')) playSwordChime('normal');
      return true;
    }
    if (act === 'school' || act === 'talent') {
      if (!isSchoolUnlocked(state.world)) {
        playSwordChime('normal');
        toast(getUnlockHint('sword_school'));
        return true;
      }
      openTalentModal(false);
      return true;
    }
    if (act === 'squad' || act === 'adventure_squad') {
      if (!isFeatureUnlocked('squad')) {
        playSwordChime('normal');
        toast(getUnlockHint('squad'));
        return true;
      }
      state.adventureMode = 'squad';
      switchTab('adventure');
      renderAdventureTab();
      return true;
    }
    if (act === 'tomb' || act === 'boss' || act === 'adventure_solo' || act === 'adventure') {
      state.adventureMode = 'solo';
      switchTab('adventure');
      renderAdventureTab();
      return true;
    }
    if (act === 'forge' || act === 'sword' || act === 'cultivate') {
      if (switchTab('cultivate')) playSwordChime('normal');
      return true;
    }
    if (act.startsWith('drawer:')) {
      const parts = act.split(':');
      const dId = parts[1] || 'cultivate';
      const sub = parts[2] || '';
      if (dId === 'adventure' && sub === 'squad') {
        if (!isFeatureUnlocked('squad')) {
          playSwordChime('normal');
          toast(getUnlockHint('squad'));
          return true;
        }
        state.adventureMode = 'squad';
      } else if (dId === 'adventure') {
        state.adventureMode = 'solo';
      } else if (dId === 'dongfu' && sub && ['herbs', 'alchemy', 'craft', 'scripture'].includes(sub)) {
        state.dongfuSeg = sub;
      }
      const nextTab = normalizeTab(dId);
      if (switchTab(nextTab)) playSwordChime('normal');
      return true;
    }
    const nextTab = normalizeTab(act);
    if (switchTab(nextTab)) playSwordChime('normal');
    return true;
  }

  function renderMobileGuideStrip() {
    const strip = $('#mobile-guide-strip');
    if (!strip || !state.world) return;
    const w = state.world;

    // 1. 最高优先级：《新手问道 · 八步入门》（w.xx.guide8）
    const g8 = w.xx?.guide8 || null;
    if (g8 && g8.active && !g8.dismissed && state.guideLocalDismissed !== true) {
      strip.hidden = false;
      strip.classList.remove('is-charter');
      strip.classList.add('is-guide8');
      const steps = Array.isArray(g8.steps) ? g8.steps : [];
      const step = g8.current_step || steps.find((s) => !s.claimed) || steps[0];
      if (step) {
        const total = Number(g8.total || steps.length || 8);
        const stepNo = Number(step.no || 1);
        const routeTxt = `入门 ${stepNo}/${total}`;
        const routeEl = $('#guide-route-pill');
        if (routeEl && state.hudCache.guideRoute !== routeTxt) {
          state.hudCache.guideRoute = routeTxt;
          routeEl.textContent = routeTxt;
          routeEl.classList.add('is-dual');
          routeEl.classList.remove('is-realm');
        }
        setTextIfChanged('guide-step-title', String(step.title || '新手入门'));
        setTextIfChanged('guide-step-prog', String(step.progress_text || `${stepNo}/${total}`));

        const rewGold = Math.max(0, Number(step.reward_gold || 0));
        const rewardEl = $('#guide-reward-pill');
        if (rewardEl) {
          if (rewGold > 0) {
            rewardEl.hidden = false;
            setTextIfChanged('guide-reward-pill', `+${fmtNum(rewGold)}金`);
          } else {
            rewardEl.hidden = true;
          }
        }

        const descEl = $('#guide-step-desc');
        if (descEl) {
          if (step.desc) {
            descEl.hidden = false;
            setTextIfChanged('guide-step-desc', String(step.desc));
          } else {
            descEl.hidden = true;
          }
        }

        const goBtn = $('#btn-guide-go');
        if (goBtn) {
          delete goBtn.dataset.charterAction;
          goBtn.dataset.guideTarget = 'guide8';
          const isAck = step.id === 'g1_intro' && !step.done;
          const canClaim = Boolean(step.can_claim);
          goBtn.dataset.guide8Mode = isAck ? 'ack' : (canClaim ? 'claim' : 'go');
          goBtn.dataset.guide8StepId = String(step.id || '');
          goBtn.dataset.guide8Target = String(step.target || '');
          goBtn.classList.toggle('is-claimable', isAck || canClaim);
          const goLbl = isAck ? '开始入门' : (canClaim ? '领赏' : '前往');
          if (state.hudCache.guideGoLbl !== goLbl) {
            state.hudCache.guideGoLbl = goLbl;
            goBtn.textContent = goLbl;
          }
        }
        return;
      }
    }

    strip.classList.remove('is-guide8');
    const g = readGuideState();
    if (g.dismissed) {
      strip.hidden = true;
      return;
    }

    // 2. 八步入门完成后，展示紧凑单行「问道章程」目标条（w.chapter_charter）
    const cc = w.chapter_charter || null;
    if (cc && typeof cc === 'object' && Array.isArray(cc.goals) && cc.goals.length) {
      strip.hidden = false;
      strip.classList.add('is-charter');
      const CHAP_CN = ['', '一篇', '二篇', '三篇', '四篇'];
      const chapTag = CHAP_CN[Math.max(1, Math.min(4, Number(cc.chapter_no || 1)))] || '章程';
      const primaryGoal = cc.goals.find((it) => !it.done) || cc.goals[0];
      const cur = Math.max(0, Number(primaryGoal?.current || 0));
      const tgt = Math.max(1, Number(primaryGoal?.target || 1));
      const done = Boolean(primaryGoal?.done || cur >= tgt);
      const titleTxt = String(primaryGoal?.title || primaryGoal?.label || cc.chapter_name || '问道章程');
      const progTxt = done ? '✓' : `${fmtNum(cur)}/${fmtNum(tgt)}`;
      const ctaLbl = String(primaryGoal?.cta_label || '前往');
      const nu = cc.next_unlock || null;

      const routeEl = $('#guide-route-pill');
      if (routeEl && state.hudCache.guideRoute !== chapTag) {
        state.hudCache.guideRoute = chapTag;
        routeEl.textContent = chapTag;
      }
      const rewardEl = $('#guide-reward-pill');
      if (rewardEl) rewardEl.hidden = true;
      setTextIfChanged('guide-step-title', titleTxt);
      setTextIfChanged('guide-step-prog', progTxt);

      const descEl = $('#guide-step-desc');
      if (descEl) {
        if (nu && (nu.realm_name || nu.title)) {
          descEl.hidden = false;
          setTextIfChanged('guide-step-desc', `下境解锁：${nu.realm_name || '下境'} → ${nu.title || nu.desc || ''}`);
        } else {
          descEl.hidden = true;
        }
      }

      const goBtn = $('#btn-guide-go');
      if (goBtn) {
        goBtn.dataset.charterAction = String(primaryGoal?.action || 'adventure');
        goBtn.dataset.guideTarget = 'charter';
        goBtn.classList.toggle('is-claimable', primaryGoal?.kind === 'milestone');
        if (state.hudCache.guideGoLbl !== ctaLbl) {
          state.hudCache.guideGoLbl = ctaLbl;
          goBtn.textContent = ctaLbl;
        }
      }
      return;
    }

    // 兜底旧六步引导
    strip.classList.remove('is-charter');
    strip.hidden = false;
    const hasClaimable = g.claimableIdx >= 0;
    const allDone = !hasClaimable && (g.completed >= g.total || g.activeIdx < 0);
    const step = allDone ? g.steps[g.steps.length - 1] : (g.steps[g.activeIdx] || g.steps[0]);
    const canClaim = Boolean(!allDone && step?.can_claim);
    const rewardGold = Math.max(0, Number(step?.reward_gold || 0));
    const stepNo = allDone ? g.total : Math.min(g.total, Math.max(0, g.activeIdx) + 1);
    const rawRoute = String(step?.route || '历练').replace(/路线$/, '');
    const routeTxt = allDone ? '已成' : rawRoute;
    const titleTxt = allDone
      ? '✦ 六步初成 · 剑指山海'
      : (GUIDE_CONCISE_OBJECTIVES[step?.id] || String(step?.title || '① 出城斩妖 3 只').split('·')[0].trim());
    const progTxt = `${stepNo}/${g.total}`;

    const routeEl = $('#guide-route-pill');
    if (routeEl) {
      if (state.hudCache.guideRoute !== routeTxt) {
        state.hudCache.guideRoute = routeTxt;
        routeEl.textContent = routeTxt;
        routeEl.classList.toggle('is-realm', /境界|历练|组队/.test(routeTxt));
        routeEl.classList.toggle('is-dual', /洞府|双线|已成/.test(routeTxt));
      }
    }
    const rewardEl = $('#guide-reward-pill');
    if (rewardEl) {
      if (!allDone && rewardGold > 0) {
        rewardEl.hidden = false;
        setTextIfChanged('guide-reward-pill', `+${fmtNum(rewardGold)}金`);
      } else {
        rewardEl.hidden = true;
      }
    }
    setTextIfChanged('guide-step-title', titleTxt);
    setTextIfChanged('guide-step-prog', progTxt);
    const descEl = $('#guide-step-desc');
    if (descEl) descEl.hidden = true;

    const goBtn = $('#btn-guide-go');
    if (goBtn) {
      delete goBtn.dataset.charterAction;
      if (allDone) {
        goBtn.dataset.guideTarget = 'dismiss';
        goBtn.dataset.guideStepId = '';
        state.guideClaimStepId = null;
      } else if (canClaim) {
        goBtn.dataset.guideTarget = 'claim';
        goBtn.dataset.guideStepId = String(step?.id || '');
        state.guideClaimStepId = String(step?.id || '');
      } else {
        goBtn.dataset.guideTarget = String(step?.target || 'adventure_solo');
        goBtn.dataset.guideStepId = '';
        state.guideClaimStepId = null;
      }
      goBtn.classList.toggle('is-claimable', canClaim);
      const goLbl = allDone ? '收起' : canClaim ? '领赏' : '前往';
      if (state.hudCache.guideGoLbl !== goLbl) {
        state.hudCache.guideGoLbl = goLbl;
        goBtn.textContent = goLbl;
      }
    }
  }

  function renderMiniLog() {
    const box = $('#mini-log');
    if (!box) return;
    const rows = state.logs.slice(0, 2);
    const html = rows.map((item) => {
      const obj = typeof item === 'string' ? { text: item, cls: '' } : item;
      return `<div class="${esc(obj.cls)}">${esc(obj.text)}</div>`;
    }).join('');
    if (state.hudCache.miniLogHtml !== html) {
      state.hudCache.miniLogHtml = html;
      box.innerHTML = html;
    }
  }

  function syncMobileSkillNextHint(su) {
    const cluster = $('#stage-skill-cluster');
    if (!cluster) return;
    let hintEl = $('#mob-skill-next-hint');
    const parts = [];
    if (!su.spirit_skill_q) parts.push('6层悟绝技');
    if (!su.ult_wanjian_e) parts.push('炼气悟万剑');
    if (!parts.length) {
      if (hintEl) hintEl.hidden = true;
      return;
    }
    if (!hintEl) {
      hintEl = document.createElement('span');
      hintEl.id = 'mob-skill-next-hint';
      hintEl.className = 'mob-skill-next-hint';
      cluster.appendChild(hintEl);
    }
    hintEl.hidden = false;
    const txt = parts.join(' · ');
    if (hintEl.textContent !== txt) hintEl.textContent = txt;
  }

  function updateSpiritSkillButton() {
    const sch = getActiveSchool(state.world);
    const skDef = sch.skills.skill;
    const btn = $('#btn-spirit-skill');
    const nameEl = $('#spirit-skill-name');
    const cdEl = $('#spirit-skill-cd');
    if (!btn) return;
    const su = readSkillUnlocks();
    if (!su.spirit_skill_q) {
      btn.hidden = true;
      syncMobileSkillNextHint(su);
      return;
    }
    const ask = state.world?.spirit_bond?.active_skill || null;
    btn.hidden = false;
    syncMobileSkillNextHint(su);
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
    btn.title = skDef?.desc || ask?.desc || displayName;
    btn.classList.remove('is-ready', 'is-cd', 'is-form-embryo', 'is-form-lotus', 'is-form-crimson', 'is-form-void', 'is-form-primordial');
    btn.classList.add(isReady ? 'is-ready' : 'is-cd', 'is-form-' + form);
  }

  async function triggerSpiritAssistCast() {
    const su = readSkillUnlocks();
    if (!su.spirit_skill_q) {
      toast(su.hints?.spirit_skill_q || '突破至【炼体六层】即可领悟剑气绝技！');
      return;
    }
    const ask = state.world?.spirit_bond?.active_skill || null;
    if (!ask) return;
    if (state.spiritSkillReadyAt > Date.now() + 80) return;

    state.lastSpiritCastAt = Date.now();
    const cdFallback = Math.max(2, Number(ask.cooldown_sec || 10));
    state.spiritSkillReadyAt = Date.now() + cdFallback * 1000;
    updateSpiritSkillButton();

    const res = await doAction('spirit_assist_cast', {}, true);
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
    const vfx = state.cardLiteMode
      ? cardLiteHit(Number(sr.dmg || 0), true, skillName, true, sr.vfx_style || sch.vfx_style || form, vfxColor)
      : (InkVfx.castSpiritSkill(form, vfxColor, Number(sr.freeze_sec || 0), skillOpt) || { slain: 0 });
    if (state.cardLiteMode) {
      pushCardRewardChips(
        [{ text: sr.is_boss ? `${skillName}·重创妖王` : `${skillName}·绝技斩妖`, cls: 'is-drop' }],
        Number(sr.exp_gain || 0),
        Number(sr.gold_gain || 0)
      );
    }

    playSwordChime(form === 'primordial' || sr.killed ? 'victory' : 'ult');
    const stg = $('#sword-stage');
    if (stg) {
      stg.classList.remove('is-ult-shake');
      void stg.offsetWidth;
      stg.classList.add('is-ult-shake');
      setTimeout(() => stg.classList.remove('is-ult-shake'), 400);
    }

    const dmg = Number(sr.dmg || 0);
    spawnFloat(`${skillName} · -${fmtNum(dmg)}!`, 'is-crit', 0);
    const shieldPct = Number(sr.shield_pct || 0);
    const healAmt = Number(sr.heal_amt || 0);
    const freezeSec = Number(sr.freeze_sec || 0);
    if (sr.is_boss) {
      setTimeout(() => spawnFloat(sr.killed ? '妖王伏诛!' : '重创妖王!', 'is-loot', -18), 180);
    } else if (shieldPct > 0) {
      setTimeout(() => spawnFloat(`${skillName} · 护盾+${shieldPct}%`, 'is-loot', -18), 180);
    } else if (healAmt > 0) {
      setTimeout(() => spawnFloat(`${skillName} · 气血+${fmtNum(healAmt)}`, 'is-exp', -18), 180);
    } else if (freezeSec > 0) {
      setTimeout(() => spawnFloat(`${skillName} · 定身${freezeSec}s`, 'is-exp', 20), 180);
    } else if (sr.effect_note) {
      setTimeout(() => spawnFloat(String(sr.effect_note), 'is-loot', -18), 180);
    } else if (Math.max(Number(sr.cleared || 0), Number(vfx.slain || 0)) > 1) {
      setTimeout(() => spawnFloat(`绝技清场 ×${Math.max(Number(sr.cleared || 0), Number(vfx.slain || 0))}!`, 'is-loot', -18), 180);
    }

    const comboAdd = Math.max(1, Number(sr.cleared || 0), Number(vfx.slain || 0));
    addCombo(comboAdd);

    spiritSay(`${sch.school_name}绝技「${skillName}」已发！`);
    pushLog(
      sr.is_boss
        ? `施展「${skillName}」重创妖王（-${fmtNum(dmg)}）！`
        : `施展「${skillName}」横扫妖潮（-${fmtNum(dmg)}）！`,
      'is-crit'
    );
    updateSpiritSkillButton();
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
          ? `<button type="button" class="btn-ink" disabled>✓ 已领赏赐</button>`
          : `<button type="button" class="btn-ink is-primary" data-claim-story="${esc(ch.id)}">领取赏赐</button>`}
        <button type="button" class="btn-ink" id="btn-close-story">合卷</button>
      </div>
    `;
    modal.hidden = false;
  }

  function updateBossCountdown() {
    const banner = $('#boss-banner');
    const activeBattle = state.world?.sword_tomb?.active_battle || null;
    const trial = state.world?.endless_trial || null;
    const activeTrial = !activeBattle ? (trial?.active || null) : null;
    if (!banner) return;

    const badgeEl = $('#boss-badge');
    const nameEl = $('#boss-banner-name');
    const suppressEl = $('#boss-suppress-tag');
    const timerTxt = $('#boss-timer-txt');
    const timeFill = $('#boss-time-fill');
    const retreatBtn = $('#btn-boss-retreat');
    const healBtn = $('#btn-boss-hp-pill');
    const waveStrip = $('#boss-wave-strip');

    if (activeBattle) {
      banner.hidden = false;
      banner.classList.remove('is-trial');
      const isPhase2 = Number(activeBattle.phase || 1) >= 2 && Boolean(activeBattle.true_form_name);
      const wIdx = Number(activeBattle.wave_idx || 4);
      const wTot = Number(activeBattle.wave_total || 4);
      if (badgeEl) badgeEl.textContent = isPhase2 ? '真身化形' : (wTot > 1 ? `第${wIdx}/${wTot}轮` : '剑冢妖王');
      const dispName = isPhase2 ? activeBattle.true_form_name : (activeBattle.wave_name || activeBattle.name);
      if (nameEl) nameEl.textContent = `${dispName} · 第${activeBattle.layer}重`;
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
        healBtn.textContent = pStock > 0 ? `回血丹(${pStock})` : '无丹';
      }
      if (suppressEl) {
        const bosses = Array.isArray(state.world?.sword_tomb?.bosses) ? state.world.sword_tomb.bosses : [];
        const matched = bosses.find((b) => b.id === activeBattle.boss_id) || null;
        const cmp = getBossRealmCompare({ ...matched, ...activeBattle }, getCurrentRealmStage(), true);
        suppressEl.textContent = cmp.label;
        suppressEl.className = `boss-suppress-tag ${cmp.cls}`;
        suppressEl.hidden = false;
      }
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
      if (suppressEl) suppressEl.hidden = true;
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
    if (suppressEl) suppressEl.hidden = true;
  }

  function renderDaoDetailsSheet() {
    const box = $('#dao-details-content');
    const w = state.world;
    if (!box || !w) return;
    const ab = readAbility();
    const fs = w.flying_sword || {};
    const sp = currentSpiritStage();
    const tombPct = Number(w.sword_tomb?.atk_bonus_pct || 0);
    const trialPct = Number(w.endless_trial?.bonus_pct || 0);
    const partyCnt = Number(w.party?.count || 1);
    const logs = state.logs.slice(0, 6).map((item) => {
      const obj = typeof item === 'string' ? { text: item, cls: '' } : item;
      return `<div class="dao-sheet-log-row ${esc(obj.cls)}">${esc(obj.text)}</div>`;
    }).join('');

      const sb = w.ability?.stat_breakdown || w.self?.stat_breakdown || null;
      const sbHtml = sb
        ? `<div class="xx-muted-txt" style="font-size:10.5px;margin:2px 0 8px;line-height:1.5;">
            根基拆解：气血(基${fmtNum(sb.base_hp)}+装${fmtNum(sb.gear_hp)}${sb.hp_pct > 0 ? ` · +${sb.hp_pct}%` : ''}) ｜ 攻击(基${fmtNum(sb.base_atk)}+剑${fmtNum(sb.sword_atk)}+装${fmtNum(sb.gear_atk)}${sb.atk_pct > 0 ? ` · +${sb.atk_pct}%` : ''}) ｜ 防御(基${fmtNum(sb.base_def)}+装${fmtNum(sb.gear_def)})
          </div>`
        : '';
      const html = `
      <div class="dao-sheet-head">
        <span>战况总览 · ${esc(w.ascension?.realm_name || realmByLevel(ab.lv))}</span>
        <button type="button" class="btn-ink" style="padding:2px 8px;font-size:10.5px;" data-acc-toggle="dao-details">收起</button>
      </div>
      <div class="dao-sheet-grid">
        <div class="dao-sheet-stat"><small>当前战力</small><b>${fmtNum(ab.power)}</b></div>
        <div class="dao-sheet-stat"><small>剑道攻击</small><b>${fmtNum(ab.dcMin)}-${fmtNum(ab.dcMax)}</b></div>
        <div class="dao-sheet-stat"><small>护体防御</small><b>${fmtNum(ab.acMin)}-${fmtNum(ab.acMax)}</b></div>
        <div class="dao-sheet-stat"><small>气血上限</small><b>${fmtNum(ab.maxHp)}</b></div>
        <div class="dao-sheet-stat"><small>战威加持</small><b>+${tombPct + trialPct}% (${partyCnt}人)</b></div>
        <div class="dao-sheet-stat"><small>本命剑灵</small><b>${esc(sp.name)} · +${fs.forge_lv || 0}</b></div>
      </div>
      ${sbHtml}
      <div style="font-size:11px;font-weight:700;color:var(--ink-2);margin-bottom:4px;">近期战报</div>
      <div class="dao-sheet-logs">${logs}</div>
    `;
    if (state.hudCache.daoDetailsHtml !== html) {
      state.hudCache.daoDetailsHtml = html;
      box.innerHTML = html;
    }
  }

  function renderDaoTab() {
    const w = state.world;
    if (!w) return;
    const daoToggle = $('[data-acc-toggle="dao-details"]');
    const daoBody = $('[data-acc-body="dao-details"]');
    const daoOpen = isAccOpen('dao-details');
    if (daoToggle) daoToggle.setAttribute('aria-expanded', daoOpen ? 'true' : 'false');
    if (daoBody) daoBody.hidden = !daoOpen;
    if (daoOpen) renderDaoDetailsSheet();
    const self = w.self || {};
    const zone = w.zone || {};
    const fs = w.flying_sword || {};
    const hunting = !!zone.hunting;
    const activeBoss = w.sword_tomb?.active_battle || null;
    const activeTrial = !activeBoss ? (w.endless_trial?.active || null) : null;

    const areaLabel = loreText(String(zone.area_name || zone.area || '青竹山径').replace(/^\d+:/, ''));
    const areaPill = $('#area-pill');
    if (areaPill) {
      areaPill.classList.toggle('is-hunting', hunting || !!activeTrial);
      $('#area-pill-txt').textContent = activeBoss
        ? `剑冢第${activeBoss.layer}重 · 死战中`
        : activeTrial
          ? '30秒无尽割草试炼 · 狂潮中'
          : areaLabel + (hunting ? ' · 御敌中' : ' · 静候');
    }

    updateBossCountdown();
    updateSpiritSkillButton();

    // 奇遇浮动卷轴入口（炼体期隐藏，避免 390px 早期遮挡与拥挤）
    const rStageEarly = Number(w.sword_evolution?.realm_stage ?? w.ascension?.stage ?? 0);
    const advInfo = w.adventures || {};
    const advBtn = $('#btn-adventure-pill');
    const advCnt = $('#adv-pill-cnt');
    if (advBtn && advCnt) {
      const hasAdv = (Number(advInfo.charges || 0) > 0) || !!advInfo.active;
      advBtn.hidden = (rStageEarly < 1) || !hasAdv || !!activeBoss || !!activeTrial;
      advCnt.textContent = advInfo.active ? '!' : String(advInfo.charges || 0);
      advBtn.title = `山海奇遇 · 今日奇遇 ${Number(advInfo.daily_done ?? advInfo.today_done ?? 0)}/${Number(advInfo.daily_max ?? advInfo.today_max ?? 12)}`;
    }

    const party = w.party || { count: 1, max: 5, trinity: false, allies: [] };
    const totalGain = state.expSamples.reduce((a, b) => a + b.g, 0);
    const spanSec = state.expSamples.length >= 2
      ? Math.max(5, (state.expSamples[state.expSamples.length - 1].t - state.expSamples[0].t) / 1000)
      : 10;
    const expPerHr = totalGain > 0 ? Math.round((totalGain / spanSec) * 3600) : Number(zone.exp_per_hour || 0);
    const caInline = (root.CultivationAnalytics && typeof root.CultivationAnalytics.compute === 'function')
      ? root.CultivationAnalytics.compute(w)
      : null;
    const rateHtml = activeBoss
      ? '⚔️ <b>首领限时战</b>'
      : activeTrial
        ? `🔥 <b>无尽割草 · ${party.count || 1}人阵</b>`
        : party.count > 1
          ? `🤝 <b>${party.count}人${party.trinity ? '三才阵' : '剑阵'}</b>`
          : (caInline && caInline.expPerMin > 0)
            ? `<b>+${fmtNum(caInline.expPerMin)}/分</b> · ${caInline.isAscensionReady ? '可破境' : esc(caInline.nextLayerEtaText)}`
            : (expPerHr > 0
              ? `修为 <b>${fmtNum(expPerHr)}/时</b>`
              : '点击挥剑开启历练');
    if (state.hudCache.ratePillHtml !== rateHtml) {
      state.hudCache.ratePillHtml = rateHtml;
      const rp = $('#rate-pill');
      if (rp) rp.innerHTML = rateHtml;
    }

    const tgt = currentTarget();
    const foePanel = $('#foe-panel');
    if (foePanel) foePanel.classList.toggle('is-boss', !!tgt.boss);
    const mobSprite = mobSpriteUrl(tgt.name, w.target?.species || tgt.species);
    if (state.hudCache.foeImgSrc !== mobSprite) {
      state.hudCache.foeImgSrc = mobSprite;
      const fi = $('#foe-img');
      if (fi) fi.src = mobSprite;
    }

    const evo = w.sword_evolution || {};
    const rStage = Number(evo.realm_stage ?? w.ascension?.stage ?? 0);
    const unlockedSkills = Array.isArray(evo.unlocked_skill_ids) ? evo.unlocked_skill_ids : [];
    const morphKey = fs.morph || 'qing';
    const pal = MORPH_PALETTES[morphKey] || MORPH_PALETTES.qing;
    const incarnateFor3D = isIncarnateMode();
    const curSpecFor3D = w.class_talent?.current || null;
    const sch = getActiveSchool(w);
    const swordShapeFor3D = curSpecFor3D?.sword_shape || sch.sword_shape || 'classic';
    const stgEl = $('#sword-stage');
    if (stgEl) stgEl.classList.toggle('is-boss-mode', !!tgt.boss || !!activeTrial);

    const zoneAreas = Array.isArray(zone.areas) ? zone.areas : [];
    const curAreaObj = zoneAreas.find((a) => String(a.id) === String(zone.area || '')) || null;
    const tombBosses = Array.isArray(w.sword_tomb?.bosses) ? w.sword_tomb.bosses : [];
    const matchedActiveBoss = activeBoss ? (tombBosses.find((b) => b.id === activeBoss.boss_id) || null) : null;
    const bossRealmStage = activeBoss
      ? Number(activeBoss.realm_stage ?? matchedActiveBoss?.realm_stage ?? inferBossRealmStage(activeBoss))
      : 2;
    const bossFormStage = activeBoss
      ? Number(activeBoss.boss_form_stage ?? matchedActiveBoss?.boss_form_stage ?? (bossRealmStage + 1))
      : 0;
    const bossRealmName = activeBoss
      ? String(activeBoss.realm_name || matchedActiveBoss?.realm_name || getBossRealmName(activeBoss))
      : '';

    syncCardLiteModeUI();
    if (state.cardLiteMode) {
      renderCardClashArena(w);
    } else {
      // 同步 60fps WebGL 三渲二水墨主舞台配置（三段式演化 + 六大专精 3D 飞剑 + 5 人剑阵 + 妖王/无尽狂潮 + 异兽事件）
      InkVfx.syncHordeConfig({
        spriteUrl: mobSprite,
        areaId: zone.area,
        areaName: tgt.name,
        areaSpecies: w.target?.species || curAreaObj?.species || '',
        realmStage: rStage,
        onSpecialSpawn: handleSpecialSpawnNotice,
        eliteWave: !!zone.elite_wave || tgt.elite || !!activeTrial,
        bossMode: !!activeBoss || !!tgt.boss,
        bossLife: Number(activeBoss?.hp ?? tgt.hp) / Math.max(1, Number(activeBoss?.max_hp ?? tgt.maxHp)),
        bossRealmStage,
        bossFormStage,
        bossSpecies: activeBoss?.species || '',
        bossRealmName,
        trialMode: !!activeTrial,
        baseHp: tgt.boss ? Math.max(40, Math.round(tgt.maxHp * 0.16)) : Math.max(tgt.maxHp, Math.round((readAbility()?.dcMax || 18) * 4.8)),
        arcUnlocked: unlockedSkills.includes('arc'),
        wheelEnabled: unlockedSkills.includes('wheel'),
        bladeColor: curSpecFor3D?.color || sch.color || pal.vfx,
        schoolId: sch.id,
        vfxStyle: sch.vfx_style,
        schoolColor: sch.color,
        partyAllies: isSquadActive(w) ? (party.allies || []) : [],
        isIncarnate: incarnateFor3D,
        swordShape: swordShapeFor3D,
        customSword: fs.custom_sword || null,
        palette: { ...pal, edge: curSpecFor3D?.color || pal.edge, vfx: curSpecFor3D?.color || pal.vfx },
        hideJunkDrops: readHideJunkDrops(w),
      });
    }
    updateMobileBossChestButton();

    const tagEl = $('#foe-tag');
    const foeRealmEl = $('#foe-realm');
    const targetRealmTxt = String(
      w.target?.realm_name
      || (tgt.boss ? bossRealmName : '')
      || tgt.realmName
      || ''
    ).trim();
    if (foeRealmEl) {
      if (targetRealmTxt && !activeTrial) {
        foeRealmEl.textContent = targetRealmTxt;
        foeRealmEl.classList.toggle('is-boss', !!tgt.boss);
        foeRealmEl.hidden = false;
      } else {
        foeRealmEl.hidden = true;
      }
    }
    if (tgt.boss) {
      $('#foe-name').textContent = tgt.name;
      tagEl.textContent = '剑冢妖王';
      tagEl.className = 'foe-tag is-boss';
      const hpPct = Math.max(0, Math.min(100, Math.round((tgt.hp / Math.max(1, tgt.maxHp)) * 100)));
      $('#foe-hp-fill').style.width = hpPct + '%';
      $('#foe-hp-fill').classList.add('is-red');
      $('#foe-hp-val').textContent = `${fmtNum(tgt.hp)} / ${fmtNum(tgt.maxHp)}`;
      $('#foe-kills').textContent = '限时斩首';
    } else {
      const waveSlain = Number(zone.wave_slain || 0);
      const waveTarget = Math.max(1, Number(zone.wave_target || 10));
      const wavePct = Math.max(0, Math.min(100, Math.round((waveSlain / waveTarget) * 100)));
      $('#foe-name').textContent = `${tgt.name}潮 · ${waveSlain}/${waveTarget}`;
      const squadLabel = (isSquadActive(w) && party.count > 1) ? ` · ${party.count}人阵` : '';
      tagEl.textContent = activeTrial ? `无尽试炼${squadLabel}` : `${areaLabel}${squadLabel}`;
      tagEl.className = 'foe-tag' + ((zone.elite_wave || tgt.elite) ? ' is-elite' : '');
      $('#foe-hp-fill').style.width = wavePct + '%';
      $('#foe-hp-fill').classList.toggle('is-red', !!zone.elite_wave);
      $('#foe-hp-val').textContent = `${waveSlain} / ${waveTarget}`;
      $('#foe-kills').textContent = '已斩 ' + fmtNum(zone.kills || zone.session_kills || state.localKills || 0);
    }

    // 左下本命飞剑水墨徽章（全境界展示玩家自铸水墨飞剑 SVG + 淬剑强化角标，替代旧文字“胚/剑/识”）
    const forgeLv = Number(fs.forge_lv || 0);
    const swordName = getSwordDisplayName();
    const customSword = fs.custom_sword || null;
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
      if (!state.swordBubbleInit) {
        state.swordBubbleInit = true;
        spiritSay();
      }
    }

    // 寻道大千式：掉落法宝二选一对比卡（自动防遮挡）
    renderLootCompare();

    // 三段式舞台切换：「人+剑胚」→「人+灵剑」→「人剑合一」
    const incarnate = isIncarnateMode();
    const swordCenter = $('#sword-center');
    if (swordCenter) {
      swordCenter.classList.toggle('is-mortal', !incarnate);
      swordCenter.classList.toggle('is-incarnate', incarnate);
      swordCenter.classList.toggle('evo-embryo', rStage === 0);
      swordCenter.classList.toggle('evo-blade', rStage === 1);
      swordCenter.classList.toggle('evo-sense', rStage === 2);
    }

    // 战法牧转职专属飞剑外形实时重塑（6 套独立 SVG 轮廓） + 小剑修武器配色同步
    const curSpec = w.class_talent?.current || null;
    const swordShape = curSpec?.sword_shape || 'classic';
    const shapeKey = `${swordShape}:${morphKey}`;
    const flySvg = $('#flying-sword-svg');
    if (flySvg && state.lastSwordShapeKey !== shapeKey) {
      state.lastSwordShapeKey = shapeKey;
      flySvg.innerHTML = buildSwordSvgInner(swordShape, pal);
    }
    const mBlade = $('#mortal-blade-fill');
    const mEdge = $('#mortal-blade-edge');
    const mGuard = $('#mortal-guard-fill');
    const mAux = $('#mortal-aux-blade');
    const mbFill = rStage === 0 ? '#cbc3b4' : pal.blade;
    const mbEdge = rStage === 0 ? '#5c5040' : (curSpec?.color || pal.edge);
    const mbGuard = rStage === 0 ? '#6e583b' : pal.guard;
    if (mBlade) mBlade.setAttribute('fill', mbFill);
    if (mEdge) mEdge.setAttribute('stroke', mbEdge);
    if (mGuard) mGuard.setAttribute('fill', mbGuard);
    if (mAux) {
      mAux.setAttribute('fill', mbFill);
      mAux.setAttribute('stroke', mbEdge);
    }

    let captionHtml = '';
    const specSuffix = curSpec ? `${curSpec.sword_title}` : `${fs.name || '引仙剑'}`;
    if (rStage === 0) {
      const iv = ((evo.embryo_assist?.interval_ms || 3800) / 1000).toFixed(1);
      captionHtml = `人+剑胚 <em>助战Lv.${evo.sub_layer || 1} · ${iv}s</em>`;
    } else if (rStage === 1) {
      captionHtml = `人+灵剑 <em>${esc(specSuffix)} · ${unlockedSkills.length}/3剑技</em>`;
    } else if (rStage === 2) {
      const sn = evo.spirit_sense || {};
      captionHtml = `人+灵剑 <em>${esc(specSuffix)} · 灵识 ${sn.current || 0}/${sn.target || 300}</em>`;
    } else {
      captionHtml = `${incarnate ? '人剑合一' : '人剑幻影'} <em>${esc(specSuffix)} · 铸+${fs.forge_lv || 0}</em>`;
    }
    if (state.hudCache.swordCaptionHtml !== captionHtml) {
      state.hudCache.swordCaptionHtml = captionHtml;
      const capEl = $('#sword-caption');
      if (capEl) capEl.innerHTML = captionHtml;
    }

    // 修为条（显眼毛笔修为条 + 手动服丹破小层 / 渡劫破大境直显）
    const ab = readAbility();
    const asc = w.ascension || {};
    const bt = w.xx?.breakthrough || null;
    const prev = w.next_realm_preview || null;
    const nxt = asc.next || null;
    const exp = Number(bt?.exp ?? self.exp ?? state.view?.saved_ability?.exp ?? 0);
    const maxExp = Math.max(1, Number(bt?.max_exp ?? self.max_exp ?? state.view?.saved_ability?.max_exp ?? 100));
    const isMaxed = Boolean(prev?.is_max_realm ?? asc.maxed ?? (!nxt && !prev?.next_name));
    const canBreakLayer = Boolean(bt && !bt.is_major_bottleneck && bt.can_break_layer);
    const expReadyManual = Boolean(bt && !bt.is_major_bottleneck && bt.exp_ready);
    const canAscend = !isMaxed && Boolean((bt ? bt.can_tribulation : false) || prev?.can_breakthrough || prev?.can_attempt || asc.can_attempt);
    const rawPct = Math.max(0, Math.min(100, (exp / maxExp) * 100));
    const pct = (isMaxed || canAscend || expReadyManual) ? 100 : rawPct;
    const subLayer = Number(bt?.sub_layer ?? evo.sub_layer ?? asc.sub_layer ?? 1);
    const maxLayer = Number(bt?.max_layer ?? 9);
    const xxExpHr = Number(w.xx?.schedule?.exp_per_hr || expPerHr || 0);
    const expPerMin = Math.max(0, Math.round(xxExpHr / 60));
    const nextName = isMaxed ? '合道圆满' : String(prev?.next_name || nxt?.name || '下境');

    setTextIfChanged('cult-realm-lbl', `${bt?.realm_name || asc.realm_name || realmByLevel(ab.lv)}`);
    const barTxt = isMaxed
      ? '合道圆满 · 问鼎山海'
      : canAscend
        ? '修为已圆满 · 可登台渡劫'
        : expReadyManual
          ? (canBreakLayer ? '修为已满 · 可服丹晋阶' : `修为已满 · 需${bt.need_pill_name}`)
          : `修为 ${fmtNum(exp)}/${fmtNum(maxExp)} (${pct.toFixed(1)}%)${xxExpHr > 0 ? ` · +${xxExpHr >= 100 ? fmtNum(xxExpHr) : xxExpHr.toFixed(1).replace(/\.0$/, '')}/时` : ''}`;
    setTextIfChanged('cult-pct', barTxt);

    const fillEl = $('#cult-fill');
    if (fillEl) {
      fillEl.style.width = pct.toFixed(1) + '%';
      fillEl.classList.toggle('is-ready', canAscend || canBreakLayer);
      fillEl.classList.toggle('is-near', !canAscend && !canBreakLayer && (expReadyManual || pct >= 85));
    }
    const mobBarBox = $('#mob-bottom-cult-bar');
    if (mobBarBox) {
      mobBarBox.classList.toggle('is-ascend-ready', canAscend || canBreakLayer);
      const trackEl = mobBarBox.querySelector('.cult-track');
      if (trackEl) trackEl.classList.toggle('is-high-fill', canAscend || expReadyManual || pct >= 55);
    }
    const mobAscBtn = $('#btn-mob-cult-ascend');
    if (mobAscBtn) {
      mobAscBtn.classList.toggle('is-ready', canAscend || canBreakLayer);
      mobAscBtn.dataset.canAscend = canAscend ? '1' : '0';
      mobAscBtn.dataset.canBreakLayer = canBreakLayer ? '1' : '0';
      const btnLbl = isMaxed
        ? '合道圆满'
        : canAscend
          ? '登台渡劫 ›'
          : canBreakLayer
            ? '服丹晋阶 ›'
            : expReadyManual
              ? '前往破境 ›'
              : `下境·${nextName}`;
      setTextIfChanged('btn-mob-cult-ascend', btnLbl);
    }
    if (subLayer >= maxLayer) {
      setTextIfChanged('cult-eta', canAscend ? '圆满可破' : `${maxLayer}层圆满`);
    } else if (expReadyManual) {
      setTextIfChanged('cult-eta', '待服丹');
    } else if (xxExpHr > 0 && exp < maxExp) {
      const mins = Math.max(1, Math.ceil(((maxExp - exp) / xxExpHr) * 60));
      setTextIfChanged('cult-eta', mins >= 60 ? `约${(mins / 60).toFixed(1)}时` : `约${mins}分`);
    } else {
      setTextIfChanged('cult-eta', `${subLayer}/${maxLayer}层`);
    }
    renderMobileScheduleStrip();

    const skillCluster = $('#stage-skill-cluster');
    if (skillCluster) {
      if (skillCluster.dataset.vfxStyle !== sch.vfx_style) {
        skillCluster.dataset.vfxStyle = sch.vfx_style;
      }
      skillCluster.style.setProperty('--school-accent', sch.color);
    }
    const basicName = sch.skills.basic?.name || '淬锋剑斩';
    const basicTagRaw = String(sch.skills.basic?.tag || '挥斩').trim();
    const basicTag = basicTagRaw.length > 2 ? basicTagRaw.slice(0, 2) : basicTagRaw;
    setTextIfChanged('mob-basic-name', basicName);
    setTextIfChanged('mob-basic-tag', basicTag);
    syncDaoActionDeckButtons(w);

    syncMobileSpellStateFromWorld(w);
    renderMobileLockCombatBar();
    updateSpiritSkillButton();
    renderIntentBar();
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
    // 客户端兜底计算（若后端暂未下发 equip_recommend）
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

  function updateRecommendGearIndicators() {
    const w = state.world;
    if (!w) return;
    const rec = readEquipRecommend();
    const inCombat = Boolean(w.sword_tomb?.active_battle || w.endless_trial?.active);

    // 1. 主舞台轻量推荐新装浮标（非首领战/试炼且有推荐新装时浮现）
    const pill = $('#btn-recommend-gear');
    if (pill) {
      const show = rec.count > 0 && !inCombat;
      pill.hidden = !show;
      if (show) {
        const bestSlot = rec.best_item?.slot || '武器';
        const bestTier = resolveItemTier(rec.best_item).name;
        const svgKey = `${bestSlot}:${bestTier}`;
        if (state.recPillSrc !== svgKey) {
          state.recPillSrc = svgKey;
          const svgBox = $('#rec-gear-svg');
          if (svgBox) svgBox.innerHTML = artifactSvgHtml(bestSlot, bestTier, rec.best_item?.name || '');
        }
        setTextIfChanged('rec-gear-txt', `推荐新装 ×${rec.count} (+${fmtNum(rec.total_delta)})`);
      }
    }

    // 2. 底部「剑匣」导航角标 + 「洞府」待收角标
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

    const dfBadge = $('#dongfu-nav-badge');
    if (dfBadge) {
      const df = w.dongfu || null;
      const pendingRaw = df ? Number(df.total_pending_items || 0) : 0;
      const fallbackPending = df
        ? [df.pending_herbs, df.pending_gold, df.pending_exp, df.pending_spirit, df.pending_pills].filter((x) => Number(x || 0) > 0).length
        : 0;
      const dfPending = pendingRaw > 0 ? pendingRaw : fallbackPending;
      const dfUnlocked = isFeatureUnlocked('dongfu');
      dfBadge.hidden = !dfUnlocked || dfPending <= 0;
      if (dfUnlocked && dfPending > 0) {
        const txt = dfPending > 99 ? '99+' : String(dfPending);
        if (state.hudCache.dfNavBadge !== txt) {
          state.hudCache.dfNavBadge = txt;
          dfBadge.textContent = txt;
        }
      }
    }

    syncFeatureUnlockNav();

    // 3. 底部拇指栏右侧按钮（有推荐新装一键换装；无新装快捷直达剑匣）
    const eqBtn = $('#btn-quick-equip');
    if (eqBtn) {
      const hasUp = rec.count > 0;
      eqBtn.classList.toggle('has-upgrade', hasUp);
      const nextHtml = hasUp
        ? `推荐新装<small class="num-jade">+${fmtNum(rec.total_delta)} 战力</small>`
        : `行囊<small>${rec.bag_count || 0} 件</small>`;
      if (state.hudCache.eqBtnHtml !== nextHtml) {
        state.hudCache.eqBtnHtml = nextHtml;
        eqBtn.innerHTML = nextHtml;
      }
    }
  }

  function renderLootCompare() {
    const card = $('#loot-compare-card');
    const stage = $('#sword-stage');
    if (card) card.hidden = true;
    if (stage) stage.classList.remove('has-loot');
  }

  function renderCultivateTab() {
    const pane = $('#pane-cultivate');
    const w = state.world;
    if (!pane || !w) return;
    const cultFocusId = document.activeElement?.id || '';
    if (cultFocusId === 'm-sect-create-name' || cultFocusId === 'm-sect-create-motto' || cultFocusId.startsWith('m-sect-cfg-')) return;
    const v = state.view || {};
    const self = w.self || {};
    const growth = w.growth || {};
    const ab = readAbility();
    const asc = w.ascension || {};
    const nxt = asc.next || null;
    const fs = w.flying_sword || {};
    const xx = w.xx || {};
    const bt = xx.breakthrough || null;
    const sched = xx.schedule || {};
    const se = xx.sword_elements || {};
    const sf = xx.sword_forge || null;

    const rStage = Number(bt?.stage ?? w.sword_evolution?.realm_stage ?? asc.stage ?? 0);
    const subNow = Number(bt?.sub_layer ?? asc.sub_layer ?? 1);
    const maxLayer = Number(bt?.max_layer ?? 9);
    const curRealmName = bt?.realm_name || asc.realm_name || realmByLevel(ab.lv);
    const nextRealmName = nxt ? String(nxt.name || '下境') : '合道圆满';
    const curStage = Number(asc.stage ?? rStage);
    const baseRate = Math.max(0, Math.min(100, Number(asc.base_rate || 75)));
    const lingfu = Number(growth.lingfu ?? v.currencies?.lingfu ?? self.lingfu ?? 0);
    const elixirCost = Number(asc.elixir_cost || 15);
    const gold = Number(v.currencies?.gold ?? growth.gold ?? self.gold ?? 0);

    const validSegs = ['realm', 'gongfa', 'elements', 'sword', 'sect'];
    const seg = validSegs.includes(state.cultivateSeg) ? state.cultivateSeg : 'realm';
    state.cultivateSeg = seg;
    const sectTechs = Array.isArray(w.sect?.techs) ? w.sect.techs : [];
    const gfHasAlert = Boolean(bt?.cult_art_can_up) || sectTechs.some((t) => Boolean(t.can_learn));

    // 快捷查找行囊/灵仓中的修为丹（方便新手第6步直接服用）
    const allStorageItems = [
      ...(Array.isArray(xx.inventory?.items) ? xx.inventory.items : []),
      ...(Array.isArray(xx.warehouse?.items) ? xx.warehouse.items : []),
    ];
    const ownedCultPill = allStorageItems.find((it) => it && it.cat === 'pill_cult' && Number(it.qty || 0) > 0) || null;

    let bodyHtml = '';

    if (seg === 'realm') {
      const expNow = Math.max(0, Number(bt?.exp ?? self.exp ?? 0));
      const expMax = Math.max(1, Number(bt?.max_exp ?? self.max_exp ?? 100));
      const expReady = Boolean(bt?.exp_ready ?? (expNow >= expMax));
      const isMajor = Boolean(bt?.is_major_bottleneck ?? (subNow >= maxLayer));
      const expPct = expReady ? 100 : Math.max(0, Math.min(100, Math.round((expNow / expMax) * 100)));
      const needPillName = String(bt?.need_pill_name || '炼体晋阶丹');
      const needEff = Number(bt?.need_efficacy ?? 1);
      const ownedEff = Number(bt?.owned_efficacy ?? 0);
      const pillBreakdown = Array.isArray(bt?.pill_breakdown) ? bt.pill_breakdown : [];
      const canBreakLayer = Boolean(bt?.can_break_layer);
      const canTrib = Boolean(bt?.can_tribulation && asc.can_attempt);
      const isMeditating = String(sched.mode || 'meditate') === 'meditate';
      const expHr = Number(sched.exp_per_hr || 0);
      const realmNames = Array.isArray(w.realms) && w.realms.length === 10
        ? w.realms.map((r) => String(r.name || '').replace(/境$/, ''))
        : ['炼体', '炼气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫'];
      const idle = w.idle_combat || w.zone?.idle_reward || null;
      const idleExp = Number(idle?.exp || 0);
      const idleMins = Number(idle?.minutes || 0);
      const cf = w.combat_form || { mode: 'mortal', incarnate_unlocked: false };
      const incarnate = isIncarnateMode();

      const realmLadderHtml = `
        <div class="v2-realm-ladder" aria-label="仙途十境">
          ${realmNames.map((nm, idx) => `
            <div class="v2-ladder-bead ${idx < curStage ? 'is-done' : idx === curStage ? 'is-cur' : ''}">
              <span class="v2-ladder-dot" aria-hidden="true"></span>
              <span class="v2-ladder-lbl">${esc(nm)}</span>
            </div>
          `).join('')}
        </div>
      `;

      const realmExtraHtml = `
        ${root.CultivationAnalytics ? `<div class="cult-extra-block">${root.CultivationAnalytics.renderCardHtml({ world: w, view: v })}</div>` : ''}
        <div class="util-link-row" style="margin-top:6px;">
          ${cf.incarnate_unlocked ? `<button type="button" class="util-link-btn" data-form-mode="${cf.mode === 'incarnate' ? 'mortal' : 'incarnate'}">${incarnate ? '持剑态' : '御剑态'}</button>` : ''}
          <button type="button" class="util-link-btn" data-rl-act="claim_idle_combat">离线${idleExp > 0 ? ` +${fmtNum(idleExp)}` : (idleMins > 0 ? ` ${idleMins}分` : '')}</button>
          <button type="button" class="util-link-btn" data-replay-draw="1">拔剑</button>
          <button type="button" class="util-link-btn is-danger" data-reincarnate="1">${state.confirmReincarnate ? '确认重修?' : '重修'}</button>
        </div>
      `;

      const tribPlanM = asc.plan || null;
      const gSelfM = asc.guardian_self || { listed: false, success_count: 0, fail_count: 0, title: '', unread_count: 0, reports: [], next_title: '护法新锐（1次）' };
      const gCandsM = Array.isArray(asc.guardian_candidates) ? asc.guardian_candidates : [];
      const selGuardM = gCandsM.find((c) => String(c.account_id) === String(state.tribGuardianId || '')) || null;
      if (state.tribGuardianId && !selGuardM) state.tribGuardianId = '';
      const maxAffordPillM = Math.max(1, Math.min(3, Math.floor(ownedEff + 1e-6)));
      const selPillEffM = Math.max(1, Math.min(maxAffordPillM, Number(state.tribPillEffTarget || 1)));
      const extraPillBM = Math.min(24, Math.round(Math.max(0, selPillEffM - 1) * 12));
      const guardBM = selGuardM ? Number(selGuardM.bonus_rate || 0) : 0;
      const estTribRateM = Math.min(98, Number(baseRate || 60) + extraPillBM + guardBM);
      const tribPrepHtmlM = (isMajor && tribPlanM) ? `
        <div class="xx-break-box" style="margin-top:8px;border-top:1px dashed rgba(34,30,24,0.16);padding-top:8px;">
          <div class="xx-break-row" style="margin-bottom:6px;">
            <span class="xx-break-k">渡劫丹投入</span>
            <span class="v-pill is-jade" style="font-size:11px;">1效起渡 · 3效封顶(自渡${tribPlanM.max_self_rate}%)</span>
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px;">
            ${[1, 2, 3].map((eff) => {
              const afford = ownedEff + 1e-6 >= eff;
              const active = selPillEffM === eff;
              return `<button type="button" class="btn-ink ${active ? 'is-primary' : ''}" style="flex:1;min-width:74px;padding:5px 4px;font-size:11.5px;" data-trib-pill-eff="${eff}" ${afford ? '' : 'disabled'}>${eff}效(${eff === 1 ? '基础' : `+${(eff - 1) * 12}%`})</button>`;
            }).join('')}
          </div>
          <select data-trib-guardian="1" style="width:100%;max-width:100%;padding:6px 8px;border:1px solid var(--line-strong);border-radius:4px;background:var(--paper-solid,#f7f3ea);color:var(--ink);font-size:12px;margin-bottom:7px;">
            <option value="">不邀护道（多备丹药自渡 · +0%）</option>
            ${gCandsM.map((c) => `<option value="${esc(c.account_id)}" ${selGuardM && selGuardM.account_id === c.account_id ? 'selected' : ''}>${esc(c.name)} · ${esc(c.realm_name)} · ${esc(c.status_label)} (+${c.bonus_rate}%)</option>`).join('')}
          </select>
          <details style="font-size:11.5px;color:var(--ink-2);background:rgba(36,90,78,0.05);border:1px solid rgba(36,90,78,0.16);border-radius:4px;padding:5px 7px;">
            <summary style="cursor:pointer;font-weight:700;color:var(--ink);">成率明细与失败原因（预计 ${estTribRateM}%）</summary>
            <div style="margin-top:5px;display:flex;flex-direction:column;gap:3px;">
              ${(tribPlanM.factors || []).map((f) => `<div style="display:flex;justify-content:space-between;gap:6px;${f.warn ? 'color:#a83226;' : ''}"><span>${esc(f.label)}</span><strong>${esc(f.value)}</strong></div>`).join('')}
            </div>
            <div style="margin-top:5px;padding-top:5px;border-top:1px dashed rgba(34,30,24,0.14);color:#8a2c22;line-height:1.45;">
              ${(tribPlanM.fail_risks || []).map((r) => `<div>${esc(r)}</div>`).join('')}
            </div>
          </details>
        </div>
      ` : '';
      const guardianBarHtmlM = `
        <div class="xx-break-box" style="margin-top:8px;border-top:1px dashed rgba(34,30,24,0.16);padding-top:8px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
            <div style="font-size:12px;color:var(--ink-2);">
              <strong>道友护道挂牌</strong>
              ${gSelfM.title ? `<span class="v-pill is-gold" style="margin-left:4px;font-size:10.5px;">${esc(gSelfM.title)}</span>` : ''}
              <small style="display:block;color:var(--ink-3);margin-top:2px;">成${gSelfM.success_count} · 败${gSelfM.fail_count} · ${esc(gSelfM.next_title || '')}</small>
            </div>
            <div style="display:flex;gap:5px;align-items:center;">
              <button type="button" class="btn-ink ${gSelfM.listed ? 'is-primary' : ''}" style="padding:5px 8px;font-size:11.5px;" data-guardian-toggle="1">${gSelfM.listed ? '已挂牌护道 ✓' : '开启挂牌护道'}</button>
              ${(gSelfM.reports && gSelfM.reports.length) ? `<button type="button" class="btn-ink" style="padding:5px 8px;font-size:11.5px;" data-guardian-reports-toggle="1">战报(${gSelfM.reports.length})${gSelfM.unread_count > 0 ? `·新${gSelfM.unread_count}` : ''}</button>` : ''}
            </div>
          </div>
          ${state.showGuardianReports && gSelfM.reports && gSelfM.reports.length ? `
            <div style="margin-top:6px;display:flex;flex-direction:column;gap:4px;max-height:140px;overflow-y:auto;">
              ${gSelfM.reports.map((rep) => `<div style="font-size:11px;padding:4px 6px;border-radius:4px;border:1px solid ${rep.success ? 'rgba(36,98,78,0.24)' : 'rgba(168,50,38,0.26)'};background:${rep.success ? 'rgba(36,98,78,0.06)' : 'rgba(168,50,38,0.06)'};"><strong>${rep.success ? '✓ 护道成功' : '✕ 护道惜败（无赏）'}</strong> <span style="color:var(--ink-3);">${esc(rep.time_str || '')}</span><div>${esc(rep.message || '')}</div></div>`).join('')}
            </div>
          ` : ''}
        </div>
      `;

      const ringHtml = root.SongUiV2?.realmRingSvg
        ? root.SongUiV2.realmRingSvg(expPct, expReady, `${expPct}%`, expReady ? (isMajor ? '圆满破境' : '修为已满') : `${subNow}/${maxLayer}层`)
        : `<div class="cult-zen-ink-bar" aria-label="修为进度"><div class="cult-zen-ink-fill ${expReady ? 'is-ready' : ''}" style="width:${expPct}%"></div><span class="cult-zen-ink-pct">${expPct}%</span></div>`;

      bodyHtml = `
        <!-- 卡 1：境界圆环仪轨与手动服丹破境 (V2 纯 SVG) -->
        <div class="ink-card xx-card">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('bolt', 'jade', 'is-sm')}<span>${esc(curRealmName)}</span>${isMajor ? '<span class="v2-seal">瓶颈</span>' : ''}</span>
            <span class="v-pill ${expReady ? 'is-red' : 'is-jade'}">${isMajor ? `渡劫 → ${esc(nextRealmName)}` : `${subNow}/${maxLayer}层`}</span>
          </div>

          <div class="v2-realm-hero">
            ${ringHtml}
            <div class="v2-realm-exp-caption">
              ${expReady
                ? (isMajor ? `<b>修为圆满</b> · 渡劫成率 ${baseRate}%` : '<b>修为已满</b> · 请服丹晋阶')
                : `修为 <b>${fmtNum(expNow)}</b> / ${fmtNum(expMax)}`}
            </div>
          </div>

          <div class="xx-break-box">
            <div class="xx-break-row">
              <span class="xx-break-k">${isMajor ? '渡劫破境丹' : '小层晋阶丹'}</span>
              <strong class="xx-break-v">${esc(needPillName)}</strong>
              <span class="v-pill ${ownedEff + 1e-6 >= needEff ? 'is-jade' : 'is-red'}">效力 ${ownedEff.toFixed(1).replace(/\.0$/, '')}/${needEff.toFixed(1).replace(/\.0$/, '')}</span>
            </div>

            ${pillBreakdown.length ? `
              <div class="xx-pill-chips" role="group" aria-label="优先消耗丹品">
                ${pillBreakdown.map((p) => {
                  const sel = state.selectedBreakPillQuality === p.quality;
                  return `<button type="button" class="xx-q-chip is-q-${esc(p.quality)} ${sel ? 'is-selected' : ''}" data-xx-break-qual="${esc(p.quality)}">${esc(p.quality_name)}×${p.qty} <small>(${p.unit_efficacy}效)</small></button>`;
                }).join('')}
              </div>
            ` : `<div class="xx-muted-tip">缺「${esc(needPillName)}」，前往炼丹炉炼制。</div>`}

            <div class="xx-btn-pair">
              ${isMajor ? `
                <button type="button" class="btn-ink is-primary ${canTrib ? 'is-ascend-ready' : ''}" data-rl-act="ascension_start" ${canTrib ? '' : 'disabled'}>
                  ${canTrib ? `渡劫破境 → ${esc(nextRealmName)} (${estTribRateM}%)` : (!expReady ? '本层修为未满' : (!(ownedEff + 1e-6 >= needEff) ? `缺「${esc(needPillName)}」` : '渡劫条件未齐'))}
                </button>
                ${canTrib && gold >= elixirCost ? `<button type="button" class="btn-ink" data-rl-act="ascension_elixir">灵金稳破 (${elixirCost}金)</button>` : `<button type="button" class="btn-ink" data-go-dongfu="alchemy">洞府炼丹</button>`}
              ` : `
                <button type="button" class="btn-ink is-primary ${canBreakLayer ? 'is-ascend-ready' : ''}" data-xx-break-layer="1" ${canBreakLayer ? '' : 'disabled'}>
                  ${canBreakLayer ? `服丹晋阶 → ${subNow + 1}层` : (!expReady ? '修为未满' : '晋阶丹不足')}
                </button>
                <button type="button" class="btn-ink" data-go-dongfu="alchemy">前往炼丹</button>
              `}
            </div>
          </div>
          <button type="button" class="btn-ink" data-rl-act="terrace">登升仙台 · ${root.InkAscension.resolve(asc.stage).name}</button>
          ${tribPrepHtmlM}
          ${guardianBarHtmlM}
          ${realmLadderHtml}
          <div class="gf-sect-hint">
            <span>吐纳诀、宗门心法与晋升悟技已整合至【功法】</span>
            <button type="button" class="btn-ink btn-xs is-primary" data-cult-seg="gongfa">前往功法 ›</button>
          </div>
        </div>

        ${renderAccordion('acc-cult-realm-more', '十境阶梯 · 效率分析 · 离线', '', realmExtraHtml)}
      `;
    } else if (seg === 'gongfa') {
      const expHr = Number(sched.exp_per_hr || 0);
      const artLv = Number(bt?.cult_art_lv || 1);
      const artMaxLv = Number(bt?.cult_art_max_lv || (20 + rStage * 10));
      const artPct = Math.min(100, Number(bt?.cult_art_pct || 0));
      const artBonusPct = Number(bt?.cult_art_bonus_pct ?? Math.min(80, Math.max(0, artLv - 1) * 4));
      const artUpGold = Number(bt?.cult_art_up_gold || Math.round(120 * Math.pow(1.35, Math.max(0, artLv - 1))));
      const artManuals = Number(bt?.cult_art_manuals || 0);
      const artMaxed = artLv >= artMaxLv;
      const canUpGold = !artMaxed && gold >= artUpGold;
      const canUpManual = !artMaxed && artManuals > 0;
      const sc = w.sect || {};
      const contrib = Number(sc.contrib || 0);
      const milestones = Array.isArray(bt?.skill_milestones) ? bt.skill_milestones : [];

      bodyHtml = `
        <div class="ink-card xx-card gf-section">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('soul', 'jade', 'is-sm')}<span>本命修心主功法</span></span>
            <span class="v-pill is-jade">+${expHr >= 100 ? fmtNum(expHr) : expHr.toFixed(1).replace(/\.0$/, '')}修/时</span>
          </div>
          <div class="gf-card is-hero">
            <div class="gf-icon-col">
              <div class="gf-seal-box is-jade" aria-hidden="true">
                吐
                <span class="gf-lv-badge">Lv.${artLv}</span>
              </div>
              <span class="v-pill is-gold" style="font-size:9px;padding:1px 4px;">${esc(bt?.cult_art_tier || '黄阶')}</span>
            </div>
            <div class="gf-body-col">
              <div class="gf-head">
                <strong class="gf-title">${esc(bt?.cult_art_name || '青云吐纳诀')}</strong>
                <span class="v-pill is-jade">效率 +${artBonusPct}%</span>
              </div>
              <div class="gf-desc">斩妖、采炼、挂机与参悟皆可精进，每级永久提升全玩法修为速率 +4%（上限 Lv.${artMaxLv}）。</div>
              <div class="gf-prog-row">
                <div class="v-prog-bar"><div class="v-prog-fill is-jade" style="width:${artPct}%"></div></div>
                <span class="gf-prog-txt">熟练 ${artPct}%</span>
              </div>
              <div class="gf-foot">
                <span class="gf-meta-txt">丹额余 ${Number(bt?.daily_cult_pill_quota ?? 50).toFixed(1).replace(/\.0$/, '')}/${Number(bt?.daily_cult_pill_max ?? 150).toFixed(0)}</span>
                <div class="gf-acts">
                  ${ownedCultPill ? `<button type="button" class="btn-ink btn-xs" data-xx-quick-cult-pill="${esc(ownedCultPill.item_id)}" data-xx-pill-qual="${esc(ownedCultPill.quality || 'common')}">服${esc(ownedCultPill.name)}(${ownedCultPill.qty})</button>` : ''}
                  ${canUpManual ? `<button type="button" class="btn-ink btn-xs is-primary" data-xx-cult-art-up="manual">残卷顿悟(${artManuals})</button>` : ''}
                  <button type="button" class="btn-ink btn-xs ${canUpGold ? 'is-primary' : ''}" data-xx-cult-art-up="gold" ${canUpGold ? '' : 'disabled'}>
                    ${artMaxed ? '已达上限' : `参悟升级(${fmtNum(artUpGold)}金)`}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="ink-card xx-card gf-section">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('rune', 'gold', 'is-sm')}<span>宗门镇宗主修 & 基础心法</span></span>
            <div style="display:inline-flex;align-items:center;gap:4px;">
              <span class="v-pill is-gold">本宗贡献 ${fmtNum(contrib)}</span>
              <button type="button" class="btn-ink btn-xs" data-cult-seg="sect">宗门 ›</button>
            </div>
          </div>
          <div class="gf-list">
            ${(() => {
              const mySc = w.sect?.my_sect?.school || null;
              if (!mySc) {
                return `
                  <div class="gf-sect-hint" style="margin:0 0 6px;">
                    <span>拜入或自创宗门后可研习独门【镇宗主修功法】</span>
                    <button type="button" class="btn-ink btn-xs is-primary" data-cult-seg="sect">择宗 ›</button>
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
                      <strong class="gf-title">${esc(mySc.name)} <small style="color:#2b6f5b;">[主修]</small></strong>
                      <span class="v-pill is-jade">${esc(mySc.tag || '镇宗')}</span>
                    </div>
                    <div class="gf-desc">${esc(mySc.active_bonus_text || mySc.summary || '')}</div>
                    <div class="gf-prog-row">
                      <div class="v-prog-bar"><div class="v-prog-fill is-jade" style="width:${pct}%"></div></div>
                      <span class="gf-prog-txt">${lv}/${maxLv}级</span>
                    </div>
                    <div class="gf-foot">
                      <span class="gf-meta-txt">${maxed ? '本宗圆满生效' : `每级 ${esc(mySc.summary || '')}`}</span>
                      <button type="button" class="btn-ink btn-xs ${canLearn ? 'is-primary' : ''}" data-sect-learn-school="1" ${canLearn ? '' : 'disabled'}>
                        ${maxed ? '已圆满' : `研习(${fmtNum(mySc.cost_contrib || 0)}贡)`}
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
                      <span class="v-pill is-jade">+${Number(t.bonus_pct || 0)}%</span>
                    </div>
                    <div class="gf-desc">${esc(t.desc || '')}</div>
                    <div class="gf-prog-row">
                      <div class="v-prog-bar"><div class="v-prog-fill is-gold" style="width:${pct}%"></div></div>
                      <span class="gf-prog-txt">${lv}/${maxLv}级</span>
                    </div>
                    <div class="gf-foot">
                      <span class="gf-meta-txt">${maxed ? '圆满加持' : `下级 +${Number(t.per_lv_pct || 2)}%`}</span>
                      <button type="button" class="btn-ink btn-xs ${canLearn ? 'is-primary' : ''}" data-sect-learn-tech="${esc(t.id)}" ${canLearn ? '' : 'disabled'}>
                        ${maxed ? '已圆满' : `研习(${fmtNum(t.cost_contrib || 0)}贡)`}
                      </button>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="ink-card xx-card gf-section">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('sword', 'jade', 'is-sm')}<span>晋升悟技（随境渐悟）</span></span>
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
                    <span class="v-pill ${m.unlocked ? 'is-jade' : ''}">${m.unlocked ? '✓ 已悟' : esc(m.req)}</span>
                  </div>
                  <div class="gf-desc">${esc(m.desc || `达到「${m.req}」即可领悟此剑道神通。`)}</div>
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
        </div>
      `;
    } else if (seg === 'elements') {
      const elMetaMap = se.elements_meta || XX_ELEMENTS_META;
      const bg = xx.bagua || { points_avail: 0, points_total: 1, points_spent: 0, polarity: null, polarity_label: '未定两仪', xiang: null, xiang_label: '未定四象流派', cross_unlocked: false, bonuses: {}, nodes: [] };
      const bgNodes = Array.isArray(bg.nodes) ? bg.nodes : [];
      const nodeMap = Object.create(null);
      for (const n of bgNodes) nodeMap[n.id] = n;

      let selId = state.baguaSelectedNode;
      if (!selId || !nodeMap[selId]) {
        const firstCan = bgNodes.find((n) => n.can_unlock && n.ring > 0);
        selId = firstCan ? firstCan.id : (!bg.polarity && nodeMap.yang_white ? 'yang_white' : 'taiji_core');
        state.baguaSelectedNode = selId;
      }
      const selNode = nodeMap[selId] || bgNodes[0] || null;

      const baguaSvg = window.InkBagua.render(bgNodes, selId);
      const RING_NAMES = ['太极本胚', '一环·两仪', '二环·四象', '三环·八脉', '四环·重卦', '脉窍·基础点', '地支·基础点'];
      const STAT_LABELS = { atk_pct: '攻', hp_pct: '血', def_pct: '防', crit_pct: '暴', crit_dmg_pct: '爆伤', spell_pct: '剑威', cult_pct: '吐纳', drop_pct: '掉率' };
      const fmtStats = (stObj, mult = 1) => {
        const parts = [];
        for (const [k, v] of Object.entries(stObj || {})) {
          const val = +(Number(v || 0) * mult).toFixed(1);
          if (val > 0 && STAT_LABELS[k]) parts.push(`${STAT_LABELS[k]}+${val}%`);
        }
        return parts;
      };
      const totalBonusChips = fmtStats(bg.bonuses, 1);
      const stepDefs = [
        { ring: 1, label: '两仪', done: Boolean(bg.polarity) },
        { ring: 2, label: '四象', done: Boolean(bg.xiang) },
        { ring: 3, label: '八脉', done: bgNodes.some((n) => n.ring === 3 && n.unlocked) },
        { ring: 4, label: '重卦', done: bgNodes.some((n) => n.ring === 4 && n.unlocked) },
        { ring: 5, label: '脉窍', done: bgNodes.some((n) => n.ring === 5 && n.unlocked) },
        { ring: 6, label: '地支', done: bgNodes.some((n) => n.ring === 6 && n.unlocked) },
      ];
      const activeStepRing = !bg.polarity ? 1 : (!bg.xiang ? 2 : (!stepDefs[2].done ? 3 : (!stepDefs[4].done ? 5 : 4)));
      const shortNodeSummary = (n) => {
        if (!n) return '';
        if (!n.can_unlock && n.lock_reason) return String(n.lock_reason);
        const raw = String(n.desc || '').replace(/【[^】]+】\s*/g, '').split('。')[0];
        return raw.length > 22 ? `${raw.slice(0, 21)}…` : raw;
      };
      const shortSpellTag = (sp) => {
        if (sp.passive) return '被动 · 点击看详';
        return `威×${Number(sp.mult || 1).toFixed(1)} · ${sp.mp_actual}灵 · ${sp.cd}s`;
      };

      const slots = Array.isArray(se.active_slots) ? se.active_slots : [];
      const maxSlots = Math.max(6, Number(se.max_slots || slots.length || 6));
      const catalog = Array.isArray(se.spells_catalog) ? se.spells_catalog : [];
      const spellById = Object.fromEntries(catalog.map((sp) => [sp.id, sp]));
      const selSlot = Math.max(0, Math.min(maxSlots - 1, Number(state.selectedSpellSlot || 0)));
      state.selectedSpellSlot = selSlot;
      const detailOpen = Boolean(state.baguaDetailOpen);
      const selYaoBars = window.InkBagua.byId[selNode?.id]?.bits;
      const summaryMeta = [
        bg.polarity_label && bg.polarity ? bg.polarity_label : '',
        bg.xiang_label && bg.xiang ? bg.xiang_label : '',
        bg.cross_unlocked ? '合体·阴阳已合' : '合体启阴阳合并',
      ].filter(Boolean).join(' · ');

      bodyHtml = `
        <div class="ink-card xx-card bagua-card">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('rune', 'gold', 'is-sm')}<span>太极八卦剑盘</span></span>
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
            const hoverDesc = [selNode.name, selNode.desc, selNode.coop_desc ? `团队职能(${selNode.role_tag || ''})：${selNode.coop_desc}` : '', !selNode.can_unlock && selNode.lock_reason ? `条件：${selNode.lock_reason}` : ''].filter(Boolean).join('\n');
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
                    ${selNode.lv > 0 ? '升层 · 1点' : '点亮 · 1点'}
                  </button>
                ` : `<span class="bagua-dock-status">${selNode.unlocked && selNode.maxed ? '已圆满' : '未解锁'}</span>`}
              </div>
              ${detailOpen ? `
                <div class="bagua-dock-drawer">
                  ${!selNode.can_unlock && selNode.lock_reason ? `<div class="bagua-insp-desc" style="color:#9e3026;font-weight:700;">解锁条件：${esc(selNode.lock_reason)}</div>` : ''}
                  <div class="bagua-insp-desc">${esc(selNode.desc || '')}</div>
                  ${renderBaguaNodeCoopHtml(selNode)}
                  ${selNode.soul_hint ? `<span class="bagua-soul-chip">剑魂：${esc(selNode.soul_hint)}</span>` : ''}
                </div>
              ` : ''}
            </div>
          `;
          })() : ''}
        </div>

        ${se.chosen ? `
          <div class="ink-card xx-card xx-spell-card">
            <div class="v-card-head">
              <span class="v-card-title">${uiIco('bolt', 'gold', 'is-sm')}<span>飞剑法术栏 (${slots.filter(Boolean).length}/${maxSlots})</span></span>
              <button type="button" class="btn-ink btn-xs is-primary" data-xx-spell-auto="1">一键推荐</button>
            </div>
            <div class="xx-spell-bar">
              ${Array.from({ length: maxSlots }, (_, idx) => {
                const sid = slots[idx] || null;
                const sp = sid ? spellById[sid] : null;
                const elM = sp ? (elMetaMap[sp.element] || XX_ELEMENTS_META[sp.element]) : null;
                const isSel = selSlot === idx;
                return `
                  <div class="xx-spell-slot ${isSel ? 'is-selected' : ''} ${sp ? 'is-filled' : ''}" style="${elM ? `--el-color:${esc(elM.color)};` : ''}" data-xx-select-slot="${idx}" role="button" tabindex="0">
                    <span class="xx-slot-idx">${idx + 1}</span>
                    ${sp ? `
                      <strong class="xx-slot-name">${esc(sp.name)}</strong>
                      <small class="xx-slot-meta">${esc(elM?.name || '')}·${sp.cd}s</small>
                      <button type="button" class="xx-slot-clear" data-xx-clear-slot="${idx}" title="卸下">×</button>
                    ` : `<span class="xx-slot-empty">空槽</span>`}
                  </div>
                `;
              }).join('')}
            </div>
            ${catalog.length ? `
              <div class="xx-spell-list is-compact" style="margin-top:8px;">
                ${catalog.map((sp) => {
                  const m = elMetaMap[sp.element] || XX_ELEMENTS_META[sp.element] || { name: '剑', color: '#2b6b5c' };
                  const layerTag = sp.layer === 0 ? '基础' : sp.layer === 6 ? '神通' : `${sp.layer}层`;
                  const needPts = sp.rank === 0 ? (sp.cost_pts || 1) : 1;
                  return `
                    <div class="xx-spell-row is-one-line ${sp.equipped ? 'is-equipped' : ''}" title="${esc(sp.desc || sp.name)}">
                      <div class="xx-spell-inline">
                        <span class="xx-el-dot" style="background:${esc(m.color)};">${esc(m.name)}</span>
                        <strong>${esc(sp.name)}</strong>
                        <span class="xx-layer-tag">${layerTag}</span>
                        <span class="xx-spell-tag-brief">${esc(shortSpellTag(sp))}</span>
                      </div>
                      <div class="xx-spell-acts">
                        ${sp.layer > 0 && sp.rank < 5 ? `<button type="button" class="btn-ink btn-xs ${sp.can_learn ? 'is-primary' : ''}" data-xx-spell-unlock="${esc(sp.id)}" ${sp.can_learn ? '' : 'disabled'}>${sp.rank === 0 ? `习得·${needPts}` : '升阶'}</button>` : ''}
                        ${!sp.passive && sp.unlocked ? `<button type="button" class="btn-ink btn-xs ${sp.equipped ? '' : 'is-primary'}" data-xx-spell-equip="${esc(sp.id)}">${sp.equipped ? '✓ 已装' : `装槽${selSlot + 1}`}</button>` : ''}
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : ''}
          </div>
        ` : ''}
      `;
    } else if (seg === 'sword') {
      // seg === 'sword' (本命锻剑)
      const forgeLv = Number(sf?.lv ?? fs.forge_lv ?? 0);
      const curSpec = w.class_talent?.current || null;
      const customSword = fs.custom_sword || null;
      const swordDisplayName = customSword?.custom_name || fs.name || (curSpec ? curSpec.sword_title : '引仙剑');
      const curIntent = fs.intent || 'slay';
      const curMorph = fs.morph || 'qing';
      const INTENT_COMPACT = [
        { id: 'slay', label: '斩妖' },
        { id: 'guard', label: '护体' },
        { id: 'fortune', label: '寻宝' },
        { id: 'dao', label: '悟道+15%' },
      ];
      const needIngotName = sf?.need_ingot_name || '青铜锭';
      const ownedIngot = Number(sf?.owned_ingot_qty || 0);
      const needIngot = Number(sf?.need_ingot_qty || 1);
      const needGold = Number(sf?.need_gold || 60);
      const canForgeXx = Boolean(sf?.can_forge);

      // 剑灵羁绊：严格仅在筑基境解锁 spirit_bond 后才展示！
      const showBond = isFeatureUnlocked('spirit_bond');
      const bond = showBond ? (w.spirit_bond || null) : null;
      let bondCardHtml = '';
      if (showBond && bond) {
        const sp = currentSpiritStage();
        const activeForm = activeSpiritFormId();
        const unlockedForms = Array.isArray(fs.unlocked_forms) ? fs.unlocked_forms : [activeForm];
        const viewFormId = state.previewForm || activeForm;
        const artList = root.SwordSpiritArt?.list?.() || [];
        const viewArt = root.SwordSpiritArt?.get?.(viewFormId) || { id: activeForm, name: sp.name, title: '剑灵化形', needSpirit: 0, svg: '' };
        const isUnlocked = unlockedForms.includes(viewArt.id);
        const isActive = activeForm === viewArt.id;
        const bondAff = Number(bond.affinity || 0);
        const bondNext = Math.max(1, Number(bond.next_affinity || 40));
        const bondPct = bondAff >= bondNext ? 100 : Math.min(100, Math.round((bondAff / bondNext) * 100));
        const bondGifts = Array.isArray(bond.gifts) ? bond.gifts : [];
        const bondStories = Array.isArray(bond.stories) ? bond.stories : [];
        const spiritNow = Number(fs.spirit || 0);
        const nextNeed = Math.max(1, Number(fs.next_spirit_need || 180));

        bondCardHtml = `
          <div class="ink-card xx-card">
            <div class="v-card-head">
              <span class="v-card-title">${uiIco('soul', 'jade', 'is-sm')}<span>剑灵羁绊</span></span>
              <span class="v-pill is-jade">Lv.${bond.affinity_lv || 1} 攻+${bond.atk_bonus_pct || 0}%</span>
            </div>
            <div class="sp-stage-row" style="margin-bottom:7px;">
              <div class="sp-portrait-frame ${isUnlocked ? '' : 'is-locked'}">${viewArt.svg || ''}</div>
              <div class="sp-info">
                <h4 style="margin:0 0 2px;font-size:13px;">${esc(viewArt.name)}</h4>
                <div class="sp-sub">${esc(viewArt.title)} · <b class="num-jade">${fmtNum(spiritNow)}/${fmtNum(nextNeed)}</b></div>
                <div style="margin-top:5px;">
                  ${isActive
                    ? `<button class="btn-ink btn-xs is-primary" style="width:100%;" disabled>伴身中</button>`
                    : isUnlocked
                      ? `<button class="btn-ink btn-xs is-primary" style="width:100%;" data-sp-morph="${esc(viewArt.id)}">切换化形</button>`
                      : `<button class="btn-ink btn-xs" style="width:100%;" disabled>需${fmtNum(viewArt.needSpirit)}灵</button>`}
                </div>
              </div>
            </div>
            <div class="sp-gallery" style="margin-bottom:7px;">
              ${artList.map((f) => {
                const unl = unlockedForms.includes(f.id);
                const sel = viewArt.id === f.id;
                return `<button type="button" class="sp-form-btn ${sel ? 'is-active' : ''} ${unl ? '' : 'is-locked'}" data-sp-preview="${esc(f.id)}">
                  <span class="sp-form-thumb">${f.svg}</span>
                  <span>${esc(f.name.slice(0, 4))}</span>
                </button>`;
              }).join('')}
            </div>
            <div class="v-prog-wrap">
              <div class="v-prog-meta"><span>好感 Lv.${bond.affinity_lv || 1}</span><b class="num-jade">${fmtNum(bondAff)}/${fmtNum(bondNext)}</b></div>
              <div class="v-prog-bar"><div class="v-prog-fill is-jade" style="width:${bondPct}%"></div></div>
            </div>
            <div class="v-tile-grid">
              ${bondGifts.map((g) => {
                const cnt = Number(g.count || 0);
                const costUnit = (g.cost_type === 'lingfu' || g.cost_type === 'jade') ? '灵' : '金';
                return `<button type="button" class="v-tile ${cnt > 0 ? 'is-active' : ''}" data-gift-id="${esc(g.id)}" style="text-align:left;cursor:pointer;">
                  <div class="v-tile-top">
                    <span class="v-tile-name"><img src="${esc(giftIconUrl(g.id))}" alt="" style="width:15px;height:15px;image-rendering:pixelated;flex-shrink:0;"><span>${esc(g.name)}</span></span>
                    <span class="v-pill ${cnt > 0 ? 'is-jade' : 'is-gold'}">${cnt > 0 ? `×${cnt}` : `${fmtNum(g.cost || 0)}${costUnit}`}</span>
                  </div>
                  <span class="v-tile-sub">+${g.aff || 0}好感 · +${g.spirit || 0}灵</span>
                </button>`;
              }).join('')}
            </div>
            ${bondStories.length ? `
              <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin-top:7px;">
                ${bondStories.map((ch, idx) => `<button type="button" class="btn-ink ${ch.unlocked && !ch.claimed ? 'is-primary' : ''}" style="padding:4px 2px;font-size:10px;" ${ch.unlocked ? `data-read-story="${esc(ch.id)}"` : 'disabled'}>${idx + 1}章${ch.unlocked && !ch.claimed ? '·领' : ''}</button>`).join('')}
              </div>
            ` : ''}
          </div>
        `;
      }

      const swRankTitle = sf?.rank_title || '凡阶剑胚';
      const swTemperExp = Number(sf?.temper_exp || 0);
      const swTemperNeed = Math.max(1, Number(sf?.temper_need || 100));
      const swTemperPct = Math.min(100, Number(sf?.temper_pct || 0));
      const swBaguaAmp = Number(sf?.bagua_amp_pct ?? (forgeLv * 5));
      const swSoulEff = Number(sf?.soul_eff_pct ?? Math.min(150, 75 + forgeLv * 3));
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
          `<span class="v-pill ${m.have >= m.need ? 'is-jade' : 'is-red'}" style="font-size:10px;">${esc(m.name)} ${m.have}/${m.need}</span>`
        ).join('');
        const lvOk = Number(cq.cur_forge_lv || 0) >= Number(cq.req_forge_lv || 0);
        const goldOk = Number(gold || 0) >= Number(cq.cost_gold || 0);
        return `
          <div class="v2-soul-forge-card" id="m-sword-soul-quest-card">
            <div class="v2-soul-forge-head">
              <div class="v2-soul-forge-title">
                <span class="v2-soul-forge-chop" aria-hidden="true">魂</span>
                <span>引仙剑已可铸魂 · 筑基启灵</span>
              </div>
              <span class="v-pill is-red">${qStage}/${qTotal}阶</span>
            </div>
            <div class="v2-soul-forge-steps">
              ${stepsLbl.map((lbl, idx) => `<span class="v2-soul-forge-step ${idx < qStage ? 'is-done' : idx === qStage ? 'is-cur' : ''}">${idx < qStage ? '✓ ' : ''}${lbl}</span>`).join('')}
            </div>
            <div class="v2-soul-forge-desc">
              <strong>${esc(cq.title)}</strong>：${esc(cq.desc)}（赏灵韵+${cq.reward_temper_xp}，三阶完成永久唤醒剑魂，任务页自动隐藏）
            </div>
            <div class="v2-soul-forge-mats">
              <span class="v-pill ${lvOk ? 'is-jade' : 'is-red'}" style="font-size:10px;">引仙剑 +${cq.cur_forge_lv}/${cq.req_forge_lv}</span>
              <span class="v-pill ${goldOk ? 'is-gold' : 'is-red'}" style="font-size:10px;">灵金 ${fmtNum(cq.cost_gold)}</span>
              ${matChips}
            </div>
            <div class="v2-soul-forge-acts">
              <button type="button" class="btn-ink btn-xs is-primary" style="flex:1;" data-xx-soul-quest-submit="1" ${cq.can_submit ? '' : 'disabled'}>
                ${cq.can_submit ? `立即提交铸魂（第 ${qStage + 1}/${qTotal} 阶）` : '材料或剑阶未齐'}
              </button>
              <button type="button" class="btn-ink btn-xs" data-jump-soul-quest="1">洞府铸魂 ›</button>
            </div>
          </div>
        `;
      })();

      bodyHtml = `
        ${soulQuestBannerHtml}
        <div class="ink-card cult-zen-altar">
          <div class="cult-zen-sword-stage v2-sword-stage-wrap">
            <div class="cult-zen-sword-head">
              <strong class="cult-zen-sword-name">${esc(swordDisplayName)} <em>+${forgeLv}</em> <span class="v-pill is-gold">${esc(swRankTitle)}</span></strong>
              <button type="button" class="cult-zen-mini-btn" data-open-sword-studio="1">塑形</button>
            </div>
            <div class="cult-zen-sword-svg" title="${esc(swordDisplayName)} +${forgeLv}">
              ${customSwordSvgHtml(customSword, 'card', swordDisplayName)}
            </div>
            ${root.SongUiV2?.swordPedestalSvg ? root.SongUiV2.swordPedestalSvg() : ''}
          </div>

          <!-- 统一「以剑载道」双核增益（彻底取代旧剑意4切与旧剑灵双轨加成） -->
          <div class="bagua-bonus-strip" style="margin:6px 0;">
            <span class="bagua-bon-chip">八卦盘全属性 <b>×${(1 + swBaguaAmp / 100).toFixed(2)}</b> (+5%/级)</span>
            <span class="bagua-soul-chip">剑魂代劳效率 <b>${swSoulEff}%</b> (+3%/级)</span>
          </div>

          <!-- 统一「引仙剑 · 万材熔炉淬炼」（合并矿锭浇筑与万材归炉，支持投入全部基础材） -->
          ${(() => {
            const feedMats = Array.isArray(sf?.feedable_mats) ? sf.feedable_mats : [];
            const mr = xx.mat_recycle_preview || {};
            const t1 = Number(mr.t1_count || 0);
            const t2 = Number(mr.t2_count || 0);
            const allIdle = Number(mr.all_count ?? (t1 + t2));
            return `
              <div class="sf-furnace-box" id="m-sword-furnace">
                <div class="sf-furnace-head">
                  <span>万材熔炉淬炼（可投全部基础材）</span>
                  <b class="num-gold">${fmtNum(swTemperExp)} / ${fmtNum(swTemperNeed)} (${swTemperPct}%)</b>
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
                        <div class="sf-mat-sub">每份灵韵 +${m.unit_temper} · 剑魂 +${m.unit_spirit}</div>
                      </div>
                      <div class="sf-mat-acts">
                        <button type="button" class="btn-ink btn-xs" data-xx-sword-feed="${esc(m.item_id)}" data-feed-qty="1">+1</button>
                        ${m.qty >= 10 ? `<button type="button" class="btn-ink btn-xs" data-xx-sword-feed="${esc(m.item_id)}" data-feed-qty="10">+10</button>` : ''}
                        <button type="button" class="btn-ink btn-xs is-primary" data-xx-sword-feed="${esc(m.item_id)}" data-feed-qty="all">全投</button>
                      </div>
                    </div>
                  `).join('') : `
                    <div style="font-size:10.5px;color:#787064;text-align:center;padding:6px 0;">
                      当前暂无可入炉基础材（矿锭/原矿/灵木/灵草/灵鱼/妖材/丹渣皆可投炉）
                      <button type="button" class="btn-ink btn-xs" style="margin-left:4px;" data-go-dongfu="gather">洞府采集</button>
                    </div>
                  `}
                </div>
                <div class="sf-batch-bar">
                  <div class="sf-batch-head">
                    <span>一键归炉闲材升剑阶（赠丹髓）</span>
                    <span>保护矿锭/朱砂/符纸/妖皇材</span>
                  </div>
                  <div class="sf-batch-btns">
                    <button type="button" class="btn-ink btn-xs ${t1 > 0 ? 'is-primary' : ''}" data-recycle-mats="1" ${t1 > 0 ? '' : 'disabled'}>
                      一阶(${t1}) +${fmtNum(mr.t1_temper || 0)}韵
                    </button>
                    <button type="button" class="btn-ink btn-xs" data-recycle-mats="2" ${(t1 + t2) > 0 ? '' : 'disabled'}>
                      一二阶(${t1 + t2}) +${fmtNum((mr.t1_temper || 0) + (mr.t2_temper || 0))}韵
                    </button>
                    <button type="button" class="btn-ink btn-xs" data-recycle-mats="5" ${allIdle > 0 ? '' : 'disabled'}>
                      全闲材(${allIdle}) +${fmtNum(mr.all_temper || 0)}韵
                    </button>
                  </div>
                </div>
              </div>
            `;
          })()}

          <div class="morph-strip" style="margin-top:6px;">
            ${Object.entries(MORPH_PALETTES).map(([id, pal]) => `
              <button type="button" class="btn-ink btn-xs ${curMorph === id ? 'is-primary' : ''}" data-sw-morph="${id}">${esc(pal.name)}</button>
            `).join('')}
          </div>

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
              <div class="sword-guard-card" id="m-sword-guard-card">
                <div class="sword-guard-head">
                  <div class="sword-guard-title">
                    <span class="sword-guard-chop" aria-hidden="true">格</span>
                    <span>引仙剑 · 剑格（内丹核心）</span>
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
                      <div class="sword-guard-stats">斩妖与四轮妖王均会掉落内丹，妖王/特殊内丹附带专属玩法特效。</div>
                    `}
                  </div>
                </div>
                ${gc ? `
                  <div class="sword-guard-acts">
                    ${upCost && !upCost.maxed ? `
                      <button type="button" class="btn-ink btn-xs ${canUp ? 'is-primary' : ''}" style="flex:1;" data-core-upgrade="1" ${canUp ? '' : 'disabled'}>
                        淬炼 +${upCost.next_star}★（${upCost.essence}髓·${fmtNum(upCost.gold)}金${upCost.rare_mat_required ? '·1极稀材' : ''}）
                      </button>
                    ` : `<span class="v-pill is-gold" style="flex:1;text-align:center;">+5★ 圆满</span>`}
                    <button type="button" class="btn-ink btn-xs" data-core-unequip="1">卸下</button>
                  </div>
                ` : ''}
                <div class="sword-rare-mats-row">
                  <span class="v-pill ${Number(rmats.core_taichu_marrow || 0) > 0 ? 'is-red' : ''}" style="font-size:9.5px;">太初剑髓 ×${Number(rmats.core_taichu_marrow || 0)}</span>
                  <span class="v-pill ${Number(rmats.core_chaos_star || 0) > 0 ? 'is-red' : ''}" style="font-size:9.5px;">混沌星核 ×${Number(rmats.core_chaos_star || 0)}</span>
                  <span class="v-pill ${Number(rmats.core_thunder_crystal || 0) > 0 ? 'is-red' : ''}" style="font-size:9.5px;">天劫雷晶 ×${Number(rmats.core_thunder_crystal || 0)}</span>
                </div>
                <div class="sword-core-bag-head">
                  <span>内丹匣（${coreBag.length}/36）</span>
                  ${lowCnt > 0 ? `<button type="button" class="btn-ink btn-xs" data-core-salvage-low="2">一键融凡/灵(${lowCnt})</button>` : ''}
                </div>
                <div class="sword-core-list">
                  ${coreBag.length ? coreBag.slice(0, 16).map((c) => `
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
                  `).join('') : `<div style="font-size:10.5px;color:#7c7468;text-align:center;padding:6px 0;">斩杀妖兽或挑战四轮妖王即可掉落内丹。</div>`}
                </div>
              </div>
            `;
          })()}
        </div>
      `;
    } else if (seg === 'sect') {
      const sc = w.sect || {};
      const mySect = sc.my_sect || null;
      const joined = Boolean(sc.joined && mySect);
      const contrib = Number(sc.contrib || 0);
      const totalContrib = Number(sc.total_contrib || 0);
      const bonuses = sc.bonuses || {};
      const catalog = Array.isArray(sc.sects_catalog) ? sc.sects_catalog : [];
      const schoolsCatalog = Array.isArray(sc.schools_catalog) ? sc.schools_catalog : [];
      const realmOptions = Array.isArray(sc.realm_options) ? sc.realm_options : [{ stage: 0, name: '不限境界' }];
      const createCost = Number(sc.create_gold_cost || 5000);
      const viewMode = (joined && state.sectView === 'catalog') ? 'catalog' : (joined ? 'mine' : 'catalog');
      state.sectView = viewMode;
      if (!state.sectCreateSchool && schoolsCatalog.length) state.sectCreateSchool = schoolsCatalog[0].id;

      const gongfaHintHtmlM = `
        <div class="gf-sect-hint">
          <span>镇宗主修与基础心法（本宗贡献 ${fmtNum(contrib)}）在【功法】研习</span>
          <button type="button" class="btn-ink btn-xs is-primary" data-cult-seg="gongfa">前往功法 ›</button>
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
          ? (soleMaster ? '确认解散' : '确认退宗')
          : (soleMaster ? '解散归隐' : '退宗');
        bodyHtml = `
          <div class="ink-card">
            <div class="v-card-head">
              <span class="v-card-title"><span>${esc(mySect.name)} · Lv.${Number(mySect.level || 1)}</span></span>
              <div style="display:flex;gap:4px;">
                <button type="button" class="btn-ink btn-xs" data-sect-view="catalog">诸宗</button>
                <button type="button" class="btn-ink btn-xs is-danger" data-sect-leave="1">${leaveLbl}</button>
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
                  <span class="v-pill is-gold">底蕴 ${fmtNum(mySect.exp || 0)}</span>
                  <span class="v-pill">本宗贡 ${fmtNum(contrib)}</span>
                  <span class="v-pill">${esc(mySect.min_realm_name || '不限')} · ${mySect.require_approval ? '需审批' : '自由'}</span>
                </div>
              </div>
            </div>
            ${mySchool ? `
              <div class="sect-school-banner">
                <div class="sect-school-left">
                  <span class="sect-chop is-sm is-${esc(mySchool.tone || 'jade')}">${esc(mySchool.glyph || '诀')}</span>
                  <div class="sect-school-meta">
                    <strong>主修·${esc(mySchool.name)} Lv.${Number(mySchool.lv || 0)}</strong>
                    <small>${esc(mySchool.active_bonus_text || mySchool.summary || '')}</small>
                  </div>
                </div>
                <button type="button" class="btn-ink btn-xs is-primary" data-cult-seg="gongfa">研习 ›</button>
              </div>
            ` : ''}
            <div class="sect-bonus-strip">
              <span>修炼 +${Number(bonuses.cult_exp_pct || 0)}%</span>
              <span>· 攻 +${Number(bonuses.atk_pct || 0)}%</span>
              <span>· 血 +${Number(bonuses.hp_pct || 0)}%</span>
              <span>· 防 +${Number(bonuses.def_pct || 0)}%</span>
              <span>· 百艺 +${Number(bonuses.life_speed_pct || 0)}%</span>
            </div>
            ${canManage ? `
              <div class="sect-gov-box">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                  <strong style="font-size:11.5px;color:#241e16;">宗门治理${apps.length ? `（${apps.length}份申请）` : ''}</strong>
                  ${isMaster ? `<button type="button" class="btn-ink btn-xs" data-sect-toggle-gov="1">${state.sectGovOpen ? '收起 ▴' : '门槛/主修 ▾'}</button>` : ''}
                </div>
                ${apps.length ? apps.map((a) => `
                  <div class="sect-app-row">
                    <div><strong>${esc(a.name || '散修')}</strong> <small style="color:#6d6355;">${esc(a.realm_name || '')}·战${fmtNum(a.power || 0)}</small></div>
                    <div style="display:flex;gap:4px;">
                      <button type="button" class="btn-ink btn-xs is-primary" data-sect-app-ok="${esc(a.account_id)}">准入</button>
                      <button type="button" class="btn-ink btn-xs" data-sect-app-no="${esc(a.account_id)}">婉拒</button>
                    </div>
                  </div>
                `).join('') : ''}
                ${isMaster && state.sectGovOpen ? `
                  <div class="sect-gov-grid">
                    <label class="sect-gov-field"><span>最低境界</span>
                      <select id="m-sect-cfg-realm">${realmOptions.map((r) => `<option value="${r.stage}" ${Number(mySect.min_realm_stage || 0) === Number(r.stage) ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select>
                    </label>
                    <label class="sect-gov-field"><span>最低战力</span>
                      <select id="m-sect-cfg-power">${[0, 3000, 10000, 30000, 80000, 200000].map((pw) => `<option value="${pw}" ${Number(mySect.min_power || 0) === pw ? 'selected' : ''}>${pw === 0 ? '不限' : `≥${fmtNum(pw)}`}</option>`).join('')}</select>
                    </label>
                    <label class="sect-gov-field"><span>招收方式</span>
                      <select id="m-sect-cfg-approval">
                        <option value="0" ${!mySect.require_approval ? 'selected' : ''}>自由加入</option>
                        <option value="1" ${mySect.require_approval ? 'selected' : ''}>需宗主审批</option>
                      </select>
                    </label>
                    <label class="sect-gov-field"><span>镇宗主修(换耗${Number(mySect.school_switch_exp || 500)}蕴)</span>
                      <select id="m-sect-cfg-school">${schoolsCatalog.map((scItem) => `<option value="${esc(scItem.id)}" ${mySchool?.id === scItem.id ? 'selected' : ''}>${esc(scItem.name)}</option>`).join('')}</select>
                    </label>
                  </div>
                  <div style="display:flex;gap:6px;align-items:center;">
                    <input type="text" id="m-sect-cfg-motto" maxlength="32" value="${esc(mySect.motto || '')}" placeholder="宗门宗旨" style="flex:1;padding:5px 7px;border-radius:5px;border:1px solid rgba(160,140,108,0.48);background:#fffdf8;font-size:11.5px;">
                    <button type="button" class="btn-ink btn-xs is-primary" data-sect-save-gov="1">保存</button>
                  </div>
                ` : ''}
              </div>
            ` : ''}
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0;padding:7px 9px;border-radius:6px;background:rgba(250,245,233,0.92);border:1px solid rgba(155,108,30,0.32);">
              <div style="font-size:11px;min-width:0;">
                <strong>每日俸禄</strong>
                <div style="font-size:10px;color:#665c4f;">灵金 +${fmtNum(mySect.salary_gold || 0)} · 贡献 +${fmtNum(mySect.salary_contrib || 0)}</div>
              </div>
              <button type="button" class="btn-ink btn-xs ${mySect.salary_claimed ? '' : 'is-primary'}" data-sect-salary="1" ${mySect.salary_claimed ? 'disabled' : ''}>
                ${mySect.salary_claimed ? '今日已领' : '领俸禄'}
              </button>
            </div>
            <div class="v2-zen-sec-title" style="margin-top:0;">灵金捐献（每档每日限 1 次）</div>
            <div class="sect-donate-row is-2col">
              <button type="button" class="sect-donate-btn ${sc.donate_gold_sm_done ? 'is-done' : ''}" data-sect-donate="gold_sm" ${sc.donate_gold_sm_done ? 'disabled' : ''}><strong>500 灵金</strong><small>${sc.donate_gold_sm_done ? '今日已捐' : '+50底蕴/贡'}</small></button>
              <button type="button" class="sect-donate-btn ${sc.donate_gold_lg_done ? 'is-done' : ''}" data-sect-donate="gold_lg" ${sc.donate_gold_lg_done ? 'disabled' : ''}><strong>2,000 灵金</strong><small>${sc.donate_gold_lg_done ? '今日已捐' : '+220底蕴/贡'}</small></button>
            </div>
            ${sc.collect_order ? (() => {
              const co = sc.collect_order;
              const qList = Array.isArray(co.qualities) ? co.qualities.filter((q) => Number(q.owned || 0) > 0 || q.quality === 'common') : [];
              const sectItemArt = root.SongUiV2?.itemArtHtml
                ? root.SongUiV2.itemArtHtml(co.item_id, co.item_name, { size: 'sm', station: co.cat })
                : (root.SongUiV2?.craftEmblemSvg ? root.SongUiV2.craftEmblemSvg(co.cat, co.item_name, co.item_id) : '');
              return `
                <div class="v2-zen-sec-title" style="margin-top:2px;">宗门征集令（不限次 · 交一次刷新）</div>
                <div class="sect-collect-box">
                  <div class="sect-collect-head">
                    <div class="sect-collect-item">
                      ${sectItemArt}
                      <div class="sect-collect-meta">
                        <strong>征集「${esc(co.item_name)}」×${co.qty}</strong>
                        <small>${co.tier}阶·${esc(co.cat_label)} · 未锁 ${fmtNum(co.total_owned || 0)}</small>
                      </div>
                    </div>
                    <div style="display:flex;gap:4px;flex-shrink:0;">
                      <button type="button" class="btn-ink btn-xs ${co.can_submit_any ? 'is-primary' : ''}" data-sect-collect-submit="auto" ${co.can_submit_any ? '' : 'disabled'}>交低品</button>
                      <button type="button" class="btn-ink btn-xs" data-sect-collect-reroll="1" ${Number(co.reroll_left || 0) > 0 ? '' : 'disabled'}>换(${Number(co.reroll_left || 0)})</button>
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
            <div class="v2-zen-sec-title">宗门灵殿（全宗共享）</div>
            <div class="sect-grid-2">
              ${halls.map((h) => {
                const maxed = Number(h.lv || 1) >= Number(h.max_lv || 10);
                const canUp = Boolean(h.can_upgrade);
                return `
                  <div class="sect-hall-card">
                    <div class="sect-item-head">
                      <span class="sect-chop is-sm is-${esc(h.tone || 'jade')}">${esc(h.glyph || '殿')}</span>
                      <div class="sect-item-meta">
                        <strong>${esc(h.name)} Lv.${Number(h.lv || 1)}</strong>
                        <small>+${Number(h.bonus_pct || 0)}%</small>
                      </div>
                    </div>
                    <div class="sect-item-desc">${esc(h.desc || '')}</div>
                    <button type="button" class="btn-ink btn-xs ${canUp ? 'is-primary' : ''}" data-sect-up-hall="${esc(h.id)}" ${canUp ? '' : 'disabled'}>
                      ${maxed ? '已满级' : `升级(${fmtNum(h.upgrade_exp || 0)}蕴)`}
                    </button>
                  </div>
                `;
              }).join('')}
            </div>
            <div class="v2-zen-sec-title">同门录（${members.length}人）</div>
            <div class="sect-member-list">
              ${members.slice(0, 20).map((m) => {
                const mId = String(m.account_id || '');
                const mRole = String(m.role || 'member');
                const roleTone = mRole === 'master' ? 'is-red' : (mRole === 'vice' ? 'is-gold' : (mRole === 'elder' ? 'is-jade' : ''));
                const canKick = !m.is_self && (isMaster || (mySect.my_role === 'vice' && (mRole === 'elder' || mRole === 'member')));
                const confirmKick = state.confirmSectKickId === mId;
                const confirmTrans = state.confirmSectTransferId === mId;
                return `
                  <div class="sect-member-row-v2">
                    <div class="sect-member-main">
                      <div class="sect-member-left">
                        <span class="v-pill ${roleTone}" style="font-size:9.5px;padding:1px 4px;">${esc(m.rank || '外门')}</span>
                        <strong>${esc(m.name || '道友')}${m.is_self ? '(我)' : ''}</strong>
                      </div>
                      <div class="sect-member-right">
                        <span>战 ${fmtNum(m.power || 0)}</span>
                        <span>贡 ${fmtNum(m.total_contrib || 0)}</span>
                      </div>
                    </div>
                    ${(isMaster && !m.is_self) || canKick ? `
                      <div class="sect-mem-ops">
                        ${isMaster && !m.is_self ? `
                          ${mRole !== 'vice' ? `<button type="button" class="btn-ink btn-xs" data-sect-role="vice" data-sect-target="${esc(mId)}">副宗</button>` : ''}
                          ${mRole !== 'elder' ? `<button type="button" class="btn-ink btn-xs" data-sect-role="elder" data-sect-target="${esc(mId)}">长老</button>` : ''}
                          ${mRole !== 'member' ? `<button type="button" class="btn-ink btn-xs" data-sect-role="member" data-sect-target="${esc(mId)}">弟子</button>` : ''}
                          <button type="button" class="btn-ink btn-xs ${confirmTrans ? 'is-danger' : ''}" data-sect-transfer="${esc(mId)}">${confirmTrans ? '确认禅让' : '禅让'}</button>
                        ` : ''}
                        ${canKick ? `<button type="button" class="btn-ink btn-xs is-danger" data-sect-kick="${esc(mId)}">${confirmKick ? '确认逐出' : '逐出'}</button>` : ''}
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join('') || '<div class="lb-empty">暂无同门记录</div>'}
            </div>
            ${gongfaHintHtmlM}
          </div>
        `;
      } else {
        bodyHtml = `
          <div class="ink-card">
            <div class="v-card-head">
              <span class="v-card-title"><span>山海仙门（点宗名看功法）</span></span>
              ${joined ? `<button type="button" class="btn-ink btn-xs is-primary" data-sect-view="mine">返回本宗</button>` : `<span class="v-pill">散修</span>`}
            </div>
            <div class="sect-catalog-grid">
              ${catalog.map((s) => {
                const expanded = state.sectPreviewId === s.id;
                const scInfo = s.school || {};
                const hallsSum = Array.isArray(s.halls_summary) ? s.halls_summary : [];
                let btnHtml = '';
                if (s.is_mine) {
                  btnHtml = `<button type="button" class="btn-ink btn-xs" disabled>本宗</button>`;
                } else if (s.my_applied) {
                  btnHtml = `<button type="button" class="btn-ink btn-xs is-danger" data-sect-cancel-apply="${esc(s.id)}">撤回</button>`;
                } else if (!s.meets_req) {
                  btnHtml = `<button type="button" class="btn-ink btn-xs" disabled>未达标</button>`;
                } else {
                  btnHtml = `<button type="button" class="btn-ink btn-xs is-primary" data-sect-join="${esc(s.id)}">${s.require_approval ? '申请' : '拜入'}</button>`;
                }
                return `
                  <div class="sect-cat-wrap ${s.is_mine ? 'is-mine' : ''}">
                    <div class="sect-cat-card">
                      <span class="sect-chop is-sm is-${esc(s.tone || 'jade')}">${esc(s.glyph || '宗')}</span>
                      <div class="sect-cat-info sect-cat-clickable" data-sect-preview="${esc(s.id)}">
                        <div class="sect-cat-top">
                          <strong>${esc(s.name)} ${expanded ? '▴' : '▾'}</strong>
                          <span class="v-pill">Lv.${Number(s.level || 1)}</span>
                          ${s.require_approval ? `<span class="v-pill is-gold">审批</span>` : ''}
                        </div>
                        <div class="sect-cat-sub">${esc(scInfo.name || '')} · ${esc(scInfo.summary || '')}</div>
                        <div class="sect-cat-sub">${Number(s.member_count || 0)}人 · ${esc(s.min_realm_name || '不限')}</div>
                      </div>
                      ${btnHtml}
                    </div>
                    ${expanded ? `
                      <div class="sect-cat-detail">
                        <div class="sect-cat-detail-school">
                          <span class="sect-chop is-sm is-${esc(scInfo.tone || 'jade')}">${esc(scInfo.glyph || '诀')}</span>
                          <div>
                            <strong>镇宗主修：${esc(scInfo.name || '')}（${esc(scInfo.tag || '')}）</strong>
                            <div>${esc(scInfo.summary || '')} · ${esc(scInfo.desc || '')}</div>
                          </div>
                        </div>
                        <div class="sect-cat-detail-halls">
                          ${hallsSum.map((h) => `<span class="v-pill">${esc(h.name)} Lv.${h.lv}</span>`).join('')}
                        </div>
                        <div class="sect-cat-detail-meta">
                          <span>宗主：${esc(s.founder_name || '祖师')}</span>
                          <span>· 门槛：${esc(s.min_realm_name || '不限')}${s.min_power > 0 ? `/战≥${fmtNum(s.min_power)}` : ''}</span>
                          <span>· ${s.require_approval ? '需宗主审批' : '自由加入'}</span>
                        </div>
                        ${!s.meets_req && s.req_fail_reason ? `<div style="color:#a82d20;font-weight:700;">${esc(s.req_fail_reason)}</div>` : ''}
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join('')}
            </div>
            <div class="sect-create-box">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <strong style="font-size:12px;color:#1e1a15;">开宗立派（选镇宗主修）</strong>
                <span class="v-pill ${gold >= createCost ? 'is-gold' : 'is-red'}">${fmtNum(createCost)} 灵金</span>
              </div>
              <div class="sect-school-picker">
                ${schoolsCatalog.map((scItem) => `
                  <button type="button" class="sect-school-pick-btn ${state.sectCreateSchool === scItem.id ? 'is-active' : ''}" data-sect-pick-school="${esc(scItem.id)}">
                    <strong>${esc(scItem.name)}</strong>
                    <small>${esc(scItem.summary)}</small>
                  </button>
                `).join('')}
              </div>
              <div class="sect-create-row">
                <input type="text" id="m-sect-create-name" maxlength="8" placeholder="宗门名号（2~8字）">
              </div>
              <div class="sect-create-row">
                <input type="text" id="m-sect-create-motto" maxlength="32" placeholder="宗门宗旨（可选）">
                <button type="button" class="btn-ink btn-xs is-primary" data-sect-create="1" ${gold >= createCost ? '' : 'disabled'}>建宗</button>
              </div>
            </div>
            ${gongfaHintHtmlM}
          </div>
        `;
      }
    }

    const html = `
      <div class="seg-switch cols-5 xx-top-seg" role="tablist" aria-label="修行分页">
        <button type="button" class="seg-btn ${seg === 'realm' ? 'is-active' : ''}" role="tab" aria-selected="${seg === 'realm' ? 'true' : 'false'}" data-cult-seg="realm">境界</button>
        <button type="button" class="seg-btn ${seg === 'gongfa' ? 'is-active' : ''}" role="tab" aria-selected="${seg === 'gongfa' ? 'true' : 'false'}" data-cult-seg="gongfa">功法${gfHasAlert ? '·!' : ''}</button>
        <button type="button" class="seg-btn ${seg === 'elements' ? 'is-active' : ''}" role="tab" aria-selected="${seg === 'elements' ? 'true' : 'false'}" data-cult-seg="elements">八卦${!(xx.bagua?.polarity) || Number(xx.bagua?.points_avail || 0) > 0 ? '·!' : ''}</button>
        <button type="button" class="seg-btn ${seg === 'sword' ? 'is-active' : ''}" role="tab" aria-selected="${seg === 'sword' ? 'true' : 'false'}" data-cult-seg="sword">锻剑</button>
        <button type="button" class="seg-btn ${seg === 'sect' ? 'is-active' : ''}" role="tab" aria-selected="${seg === 'sect' ? 'true' : 'false'}" data-cult-seg="sect">宗门</button>
      </div>
      ${bodyHtml}
    `;
    setPaneHtmlIfChanged('cultivate', pane, html);
  }

  function nextDongfuRole(cur) {
    if (cur === 'farm') return 'alchemy';
    if (cur === 'alchemy') return 'array';
    return 'farm';
  }

  function dongfuRoleName(role) {
    if (role === 'alchemy') return '炼丹';
    if (role === 'array') return '守阵';
    return '仙田';
  }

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
    { id: 'hp_small',  name: '止血散', type: 'hp',   desc: '回血 35%',      herbs: { lingcao: 2 },              craft_sec: 45 },
    { id: 'hp_mid',    name: '回春丹', type: 'hp',   desc: '回血 65%',      herbs: { qinglian: 2, lingzhi: 1 }, craft_sec: 75 },
    { id: 'mp_spirit', name: '聚气散', type: 'mp',   desc: '剑意 +50%',     herbs: { ninglu: 2 },               craft_sec: 55 },
    { id: 'buff_atk',  name: '破甲丹', type: 'buff', desc: '攻+15% · 15分', herbs: { chiyan: 2, lingcao: 2 },   craft_sec: 90 },
    { id: 'buff_def',  name: '金刚丹', type: 'buff', desc: '血+18% · 15分', herbs: { lingzhi: 2, xuanbing: 1 }, craft_sec: 90 },
    { id: 'buff_exp',  name: '聚灵丹', type: 'buff', desc: '修+20% · 20分', herbs: { qinglian: 2, ninglu: 2 },  craft_sec: 105 },
  ];

  const COMBAT_PILL_SHORT_DESC = {
    hp_small: '回血 35%',
    hp_mid: '回血 65%',
    mp_spirit: '剑意 +50%',
    buff_atk: '攻+15% · 15分',
    buff_def: '血+18% · 15分',
    buff_exp: '修+20% · 20分',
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

  const SPIRIT_REALMS_DEFAULT = [
    {
      id: 'bamboo_realm',
      name: '青竹灵境',
      rec_realm: '炼气境',
      boss_name: '青竹剑灵傀',
      boss_realm_name: '炼气境·圆满',
      rec_power: 8000,
      min_power: 2000,
      drop_preview: '两仪微尘阵图 / 三才剑阵图 / 碧叶青莲种',
    },
    {
      id: 'frost_realm',
      name: '寒渊灵境',
      rec_realm: '筑基境',
      boss_name: '玄霜阵魔',
      boss_realm_name: '筑基境·圆满',
      rec_power: 65000,
      min_power: 18000,
      drop_preview: '四象护天阵图 / 五行聚灵阵图 / 寒髓冰花种',
    },
    {
      id: 'taixu_realm',
      name: '太虚灵境',
      rec_realm: '凝丹境',
      boss_name: '太虚阵尊',
      boss_realm_name: '金丹境·圆满',
      rec_power: 220000,
      min_power: 75000,
      drop_preview: '北斗七星阵图 / 极品重铸石 / 稀缺传世装',
    },
  ];

  const LOOT_PACING_HINT = '常规装 3–6分/件 · 稀缺珍品 30–60分/件';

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

  const DONGFU_DEFAULT_WINGS = [
    { id: 'library', name: '藏经阁', status: '探索中',   progress_pct: 38, short_benefit: '剑诀悟道 · 绝技增威' },
    { id: 'spring',  name: '灵泉池', status: '迷雾封锁', progress_pct: 16, short_benefit: '净体淬元 · 渡劫抗性' },
    { id: 'forge',   name: '炼器坊', status: '待寻踪迹', progress_pct: 5,  short_benefit: '天火重铸 · 法宝升品' },
    { id: 'beast',   name: '灵兽园', status: '待寻踪迹', progress_pct: 0,  short_benefit: '驯养灵兽 · 随行护道' },
  ];

  const DONGFU_WING_BENEFITS = {
    library: '剑诀悟道 · 绝技增威',
    spring: '净体淬元 · 渡劫抗性',
    forge: '天火重铸 · 法宝升品',
    beast: '驯养灵兽 · 随行护道',
    beasts: '驯养灵兽 · 随行护道',
  };

  function renderDongfuTab() {
    const pane = $('#pane-dongfu');
    const w = state.world;
    if (!pane || !w) return;
    if (document.activeElement?.matches?.('[data-xx-ing-qual]')) return;
    const xx = w.xx || {};
    const sched = xx.schedule || { mode: 'meditate', label: '静室吐纳', progress_pct: 0, remaining_count: 0, exp_per_hr: 12, shelved: null, queue: [] };
    const lifeSkills = xx.life_skills || {};
    const gatherNodes = Array.isArray(xx.gather_nodes) ? xx.gather_nodes : [];
    const craftRecipes = Array.isArray(xx.craft_recipes) ? xx.craft_recipes : [];
    const foodBuffs = xx.food_buffs || {};
    const swInfo = xx.soul_worker || { unlocked: false, realm_unlocked: false, mode: 'idle', label: '归鞘静候', progress_pct: 0 };
    const soulQuestActive = Boolean(swInfo.realm_unlocked && !swInfo.unlocked && swInfo.current_quest);

    // 兼容所有旧入口跳转（alchemy/forge/cook/talisman -> 四司；soul_quest -> 日程；herbs/farm -> 五艺）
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

    const mode = String(sched.mode || 'meditate');
    const isMed = mode === 'meditate';
    const remCnt = Number(sched.remaining_count || 0);
    const remSec = Number(sched.remaining_sec || 0);
    const remTag = remSec > 0 ? `剩${root.ScheduleModal?.fmtDur ? root.ScheduleModal.fmtDur(remSec) : `${Math.ceil(remSec / 60)}分`}` : (remCnt > 0 ? `剩${remCnt}次` : '持续');
    const expHr = Number(sched.exp_per_hr || 0);
    const shelved = sched.shelved && sched.shelved.mode ? sched.shelved : null;
    const queue = Array.isArray(sched.queue) ? sched.queue : [];
    const qMax = Number(sched.queue_max || 12);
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
            <strong>${esc(sk.name)} · Lv.${sk.lv}</strong>
            <div class="xx-skill-pills">
              ${sk.speed_bonus_pct > 0 ? `<span class="v-pill is-jade">提速+${sk.speed_bonus_pct}%</span>` : ''}
              ${Number(sk.tool_qual_bonus_pct || 0) > 0 ? `<span class="v-pill is-gold">高品+${sk.tool_qual_bonus_pct}%</span>` : ''}
              ${sk.tool_name !== undefined ? `<span class="v-pill ${sk.tool_name ? 'is-gold' : ''}">${esc(sk.tool_name ? `${sk.tool_tier_label ? `${sk.tool_tier_label}·` : ''}${sk.tool_name}` : '徒手')}</span>` : ''}
            </div>
          </div>
          <div class="v-prog-bar"><div class="v-prog-fill is-jade" style="width:${xpPct}%"></div></div>
          <div class="xx-skill-sub"><span>技艺经验 ${fmtNum(sk.xp)}/${fmtNum(sk.next_xp)}</span><span>${xpPct}%</span></div>
        </div>
      `;
    };

    const renderRecipeCard = (r, modeLabel1 = '炼1炉', modeLabel5 = '×5') => {
      const isActive = mode === 'craft' && sched.target_id === r.id;
      const unlocked = r.unlocked !== false;
      const canCraft = unlocked && r.can_craft !== false;
      const ings = Array.isArray(r.ingredients) ? r.ingredients : [];
      const sw = swInfo;
      const isSoulHere = sw.unlocked && sw.mode === 'craft' && sw.target_id === r.id;
      const secStr = `${Number(r.eff_cycle_sec || 3.5).toFixed(1).replace(/\.0$/, '')}s`;
      const gp = r.gear_preview && typeof r.gear_preview === 'object' ? r.gear_preview : null;
      const gpLo = gp?.tiers?.[0];
      const gpHi = gp?.tiers?.[gp.tiers.length - 2] || gp?.tiers?.[gp.tiers.length - 1];
      return `
        <div class="df-item-card ${isActive ? 'is-running' : ''} ${unlocked ? '' : 'is-locked'}" data-xx-recipe-id="${esc(r.id)}" title="${esc(r.desc || '')}">
          <div class="df-item-left" data-inspect-recipe="${esc(r.id)}" title="点击查看成器属性详情">
            ${renderItemArt(r.output_id || r.output_item_id || r.id, r.name, r.station, 'lg')}
            <span class="df-item-tier">${unlocked ? secStr : `Lv.${r.req_lv}`}</span>
          </div>
          <div class="df-item-right">
            <div class="df-item-head">
              <strong class="df-item-title">${esc(r.name)}${r.output_qty > 1 ? ` ×${r.output_qty}` : ''}</strong>
              <div class="df-item-badges">
                ${gp ? `<button type="button" class="v-pill is-gold" style="font-size:9.5px;cursor:pointer;border:none;" data-inspect-recipe="${esc(r.id)}">${esc(gp.slot)}·查属性</button>` : ''}
                ${!unlocked
                  ? `<span class="v-pill is-red" style="font-size:9.5px;">需Lv.${r.req_lv}</span>`
                  : (r.station === 'alchemy'
                    ? `<span class="v-pill is-jade" style="font-size:9.5px;">成丹 ${r.success_rate_pct || 90}%</span>`
                    : `<span class="v-pill is-gold" style="font-size:9.5px;">+${r.xp || 4}艺</span>`)}
                ${isActive ? '<span class="v-pill is-jade" style="font-size:9.5px;">进行中</span>' : ''}
              </div>
            </div>
            ${gp && gpLo && gpHi ? `<div style="font-size:10px;color:#554a3d;line-height:1.3;">${esc(gp.tier_code)} ${esc(gp.set_name || '')} · 攻+${gpLo.atk}~${gpHi.atk} 防+${gpLo.def}~${gpHi.def} 血+${gpLo.hp}~${gpHi.hp}</div>` : ''}
            <div class="df-ing-row">
              ${ings.map((ing) => {
                const ok = Number(ing.owned || 0) >= Number(ing.need || 1);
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
                return `<span class="xx-ing-chip ${ok ? 'is-ok' : 'is-short'}">${renderItemArt(ing.item_id, ing.name, r.station, 'xs')}<span>${esc(ing.name)} ${ing.owned}/${ing.need}</span><select class="xx-ing-qual-sel ${ing.has_override ? 'is-custom' : ''}" data-xx-ing-qual="${esc(ing.item_id)}" data-xx-ing-need="${Number(ing.need || 1)}" title="单独指定投料品质">${qOpts.map((o) => `<option value="${o.id}" ${curSel === o.id ? 'selected' : ''} ${(!o.ok && curSel !== o.id) ? 'disabled' : ''}>${o.id === 'auto' ? '全局' : `${o.lbl}(${o.cnt})`}</option>`).join('')}</select></span>`;
              }).join('')}
            </div>
            <div class="df-item-acts">
              <button type="button" class="btn-ink is-main ${canCraft ? 'is-primary' : ''}" data-xx-sched-craft="${esc(r.id)}" data-xx-count="1" ${canCraft ? '' : 'disabled'}>${isActive ? '炼制中…' : esc(modeLabel1)}</button>
              ${modeLabel5 ? `<button type="button" class="btn-ink btn-xs" data-xx-sched-craft="${esc(r.id)}" data-xx-count="5" ${canCraft ? '' : 'disabled'}>×5</button>` : ''}
              <button type="button" class="btn-ink btn-xs" data-xx-sched-craft="${esc(r.id)}" data-xx-count="0" data-xx-loop="1" ${canCraft ? '' : 'disabled'}>${isActive ? '持续中' : '持续'}</button>
              ${sw.unlocked ? `<button type="button" class="btn-ink btn-xs xx-soul-btn ${isSoulHere ? 'is-active' : ''}" data-xx-soul-craft="${esc(r.id)}" ${canCraft || isSoulHere ? '' : 'disabled'}>${isSoulHere ? '魂代中' : '遣魂'}</button>` : ''}
              <button type="button" class="btn-ink btn-xs" data-xx-sched-craft="${esc(r.id)}" data-xx-count="1" data-xx-queue="1" ${unlocked ? '' : 'disabled'}>+队</button>
            </div>
          </div>
        </div>
      `;
    };

    const craftQualPref = String(xx.craft_quality_pref || 'low');
    const CRAFT_QUAL_HINTS = {
      low: '优先消耗低品材料，节省高品珍材',
      high: '优先消耗高品材料，冲刺宝品/仙品',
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

    let pageBodyHtml = '';

    // ==================== PAGE 1: 日程（主身排程 · 剑魂代劳 · 铸魂） ====================
    if (page === 'schedule') {
      const soulQuestHtml = soulQuestActive ? (() => {
        const cq = swInfo.current_quest;
        const qStage = Number(swInfo.quest_stage || 0);
        const qTotal = Number(swInfo.quest_total || 3);
        const stepsLbl = ['一阶·凝胚', '二阶·聚脉', '三阶·化魂'];
        const matChips = (cq.materials || []).map((m) =>
          `<span class="v-pill ${m.have >= m.need ? 'is-jade' : 'is-red'}" style="font-size:10.5px;">${esc(m.name)} ${m.have}/${m.need}</span>`
        ).join('');
        const lvOk = Number(cq.cur_forge_lv || 0) >= Number(cq.req_forge_lv || 0);
        const goldOk = Number(w.gold ?? w.self?.gold ?? 0) >= Number(cq.cost_gold || 0);
        return `
          <div class="v2-soul-forge-card" style="margin-top:8px;">
            <div class="v2-soul-forge-head">
              <div class="v2-soul-forge-title">
                <span class="v2-soul-forge-chop" aria-hidden="true">魂</span>
                <span>引仙剑铸魂 · 筑基启灵任务</span>
              </div>
              <span class="v-pill is-red">${qStage}/${qTotal}阶</span>
            </div>
            <div class="v2-soul-forge-steps">
              ${stepsLbl.map((lbl, idx) => `<span class="v2-soul-forge-step ${idx < qStage ? 'is-done' : idx === qStage ? 'is-cur' : ''}">${idx < qStage ? '✓ ' : ''}${lbl}</span>`).join('')}
            </div>
            <div class="v2-soul-forge-desc">
              <strong>${esc(cq.title)}</strong>：${esc(cq.desc)}（三阶完成永久唤醒剑魂后台代劳百艺）
            </div>
            <div class="v2-soul-forge-mats">
              <span class="v-pill ${lvOk ? 'is-jade' : 'is-red'}" style="font-size:10.5px;">引仙剑 +${cq.cur_forge_lv}/${cq.req_forge_lv}</span>
              <span class="v-pill ${goldOk ? 'is-gold' : 'is-red'}" style="font-size:10.5px;">灵金 ${fmtNum(cq.cost_gold)}</span>
              ${matChips}
            </div>
            <div class="v2-soul-forge-acts">
              <button type="button" class="btn-ink is-primary" style="width:100%;" data-xx-soul-quest-submit="1" ${cq.can_submit ? '' : 'disabled'}>
                ${cq.can_submit ? `提交祭剑铸魂（第 ${qStage + 1}/${qTotal} 阶）` : '所需材料或引仙剑阶位不足'}
              </button>
            </div>
          </div>
        `;
      })() : '';

      pageBodyHtml = `
        <div class="ink-card xx-card xx-sched-card v2-sched-ribbon is-clickable-sched" id="dongfu-schedule-card" data-open-schedule-modal="1">
          <div class="v2-sched-main-bar">
            <div class="v2-sched-main-l">
              <strong>${esc(sched.label || '静室吐纳')}</strong>
              <span>${isMed && remSec <= 0 ? '1.0×吐纳' : `${sched.progress_pct || 0}% · ${esc(remTag)}`}</span>
            </div>
            <div class="v2-sched-main-r">
              <span class="v2-sched-rate">+${expHr >= 100 ? fmtNum(expHr) : expHr.toFixed(1).replace(/\.0$/, '')}修/时</span>
              <button type="button" class="v2-sched-open-btn" data-open-schedule-modal="1">完整排程${queue.length ? ` ${queue.length}/${qMax}` : ''}</button>
            </div>
          </div>
          <div class="xx-sched-meta">
            <div class="v-prog-bar" style="flex:1;margin:0;"><div class="v-prog-fill ${isMed ? 'is-jade' : 'is-gold'}" style="width:${isMed ? Math.max(12, Number(xx.breakthrough?.cult_art_pct || 25)) : Math.min(100, Number(sched.progress_pct || 0))}%"></div></div>
            <div class="xx-sched-acts">
              ${!isMed ? `<button type="button" class="btn-ink btn-xs" data-xx-sched-stop="1">停止切吐纳</button>` : ''}
              ${shelved ? `<button type="button" class="btn-ink btn-xs is-primary" data-xx-sched-resume="1">恢复·${esc(String(shelved.label || '').slice(0, 6))}</button>` : ''}
            </div>
          </div>
          ${(() => {
            const sw = swInfo;
            if (!sw.unlocked) {
              return `<div class="xx-soul-strip is-locked"><div class="xx-soul-strip-l"><span class="xx-soul-tag">唯一剑魂</span><span>${soulQuestActive ? '已达筑基境，完成下方「引仙剑铸魂」即可唤醒剑魂代劳百艺' : '筑基境开启「引仙剑铸魂」任务，完成后唤醒代劳百艺'}</span></div></div>`;
            }
            const busy = sw.mode && sw.mode !== 'idle';
            const swPct = Math.max(0, Math.min(100, Number(sw.progress_pct || 0)));
            const swToolTxt = (busy && sw.mode === 'gather' && sw.tool_name)
              ? ` · 享${sw.tool_tier_label ? `${sw.tool_tier_label}` : ''}工具(+${Number(sw.tool_speed_pct || 0)}%速/+${Number(sw.tool_qual_bonus_pct || 0)}%品)`
              : '';
            return `<div class="xx-soul-strip">
              <div class="xx-soul-strip-top">
                <div class="xx-soul-strip-l"><span class="xx-soul-tag">剑魂代劳</span><span>${busy ? `<b>${esc(sw.label)}</b> · ${swPct}%${esc(swToolTxt)}` : '待命 · 可于「五艺 / 四司」点遣魂后台采炼'}</span></div>
                ${busy ? `<button type="button" class="btn-ink btn-xs" data-xx-soul-stop="1">召回</button>` : ''}
              </div>
              ${busy ? `<div class="xx-soul-prog-track"><div class="xx-soul-prog-fill" style="width:${swPct}%"></div></div>` : ''}
            </div>`;
          })()}
          ${queue.length ? `
            <div class="xx-queue-list">
              ${queue.map((q, idx) => {
                const qDur = Number(q.duration_sec || 0);
                const qTag = qDur > 0 ? ` ${root.ScheduleModal?.fmtDur ? root.ScheduleModal.fmtDur(qDur) : `${Math.ceil(qDur / 60)}分`}` : (q.count > 0 ? ` ×${q.count}` : ' (持续)');
                return `
                  <div class="xx-queue-item">
                    <span>#${idx + 1} ${esc(q.label || q.target_id || q.mode)}${esc(qTag)}</span>
                    <button type="button" class="xx-queue-del" data-xx-queue-del="${idx}" aria-label="移出队列">×</button>
                  </div>
                `;
              }).join('')}
            </div>
          ` : '<div style="font-size:11px;color:#786f62;padding:4px 2px 0;">排程队列为空，前往「五艺」或「四司」点 <b>+队</b> 即可自动排队轮作。</div>'}
        </div>
        ${(() => {
          const hint = sched.auto_hint || {};
          const headline = hint.headline || '按当前境界、灵仓库存与百艺短板，一键生成「采集→炼制→斩妖」全自动作息。';
          return `
            <div class="ink-card xx-card v2-auto-quick-card" style="margin-top:8px;">
              <div class="v-card-head">
                <span class="v-card-title"><span>智能作息排期</span></span>
                <button type="button" class="btn-ink btn-xs is-primary" data-open-schedule-smart="1">推演与自定义 ›</button>
              </div>
              <div class="v2-auto-quick-diag">${esc(headline)}</div>
              <div class="v2-auto-quick-grid">
                <button type="button" class="v2-auto-quick-btn" data-xx-auto-quick="2" data-xx-auto-tail="0">
                  <strong>2小时 · 午休</strong>
                  <small>一键启程</small>
                </button>
                <button type="button" class="v2-auto-quick-btn is-hot" data-xx-auto-quick="8" data-xx-auto-tail="1">
                  <strong>8小时 · 上班/安睡</strong>
                  <small>尾项持续挂机</small>
                </button>
                <button type="button" class="v2-auto-quick-btn" data-xx-auto-quick="12" data-xx-auto-tail="1">
                  <strong>12小时 · 全天</strong>
                  <small>采炼斩妖闭环</small>
                </button>
              </div>
            </div>
          `;
        })()}
        ${soulQuestHtml}
        <div class="ink-card xx-card" style="margin-top:8px;">
          <div class="v-card-head">
            <span class="v-card-title"><span>洞府快捷前往</span></span>
            <span class="v-pill">双轨采炼</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
            <button type="button" class="btn-ink btn-xs is-primary" data-df-page="gather">五艺采集</button>
            <button type="button" class="btn-ink btn-xs" data-df-page="craft">四司炼制</button>
            <button type="button" class="btn-ink btn-xs" data-df-page="furnace">天材开炉</button>
          </div>
        </div>
      `;
    }

    // ==================== PAGE 2: 五艺（采药 / 伐木 / 采矿 / 垂钓 / 寻宝） ====================
    else if (page === 'gather') {
      const gf = ['herb', 'wood', 'mine', 'fish', 'treasure'].includes(state.gatherFilter) ? state.gatherFilter : 'herb';
      state.gatherFilter = gf;
      const nodes = gatherNodes.filter((n) => n.skill === gf);
      pageBodyHtml = `
        <div class="ink-card xx-card" id="dongfu-main-card">
          <div class="xx-filter-row" role="tablist" aria-label="五艺采集分类">
            ${[
              { id: 'herb', label: '采药' },
              { id: 'wood', label: '伐木' },
              { id: 'mine', label: '采矿' },
              { id: 'fish', label: '垂钓' },
              { id: 'treasure', label: '寻宝' },
            ].map((f) => {
              const sk = lifeSkills[f.id] || { lv: 1 };
              return `<button type="button" class="xx-filter-chip ${gf === f.id ? 'is-active' : ''}" data-xx-gather-filter="${f.id}">${f.label} Lv.${sk.lv || 1}</button>`;
            }).join('')}
          </div>
          ${renderSkillHeader(gf)}
          <div class="df-item-list">
            ${nodes.length ? nodes.map((n) => {
              const isActive = mode === 'gather' && sched.target_id === n.id;
              const unlocked = n.unlocked !== false;
              const isSoulHere = swInfo.mode === 'gather' && swInfo.target_id === n.id;
              const rawSec = Number(n.eff_cycle_sec || n.cycle_sec || 3);
              const secStr = rawSec >= 60 ? (Math.floor(rawSec / 60) + '分' + (Math.round(rawSec % 60) > 0 ? `${Math.round(rawSec % 60)}秒` : '')) : `${rawSec.toFixed(1).replace(/\.0$/, '')}s`;
              return `
                <div class="df-item-card ${isActive ? 'is-running' : ''} ${unlocked ? '' : 'is-locked'}">
                  <div class="df-item-left">
                    ${renderItemArt(n.item_id || n.id, n.item_name || n.name, n.skill, 'lg')}
                    <span class="df-item-tier">${unlocked ? secStr : `Lv.${n.req_lv}`}</span>
                  </div>
                  <div class="df-item-right">
                    <div class="df-item-head">
                      <strong class="df-item-title">${esc(n.name)}</strong>
                      <div class="df-item-badges">
                        ${!unlocked ? `<span class="v-pill is-red" style="font-size:9.5px;">需Lv.${n.req_lv}</span>` : `<span class="v-pill is-jade" style="font-size:9.5px;">+${n.xp || 2}艺</span>`}
                        ${isActive ? '<span class="v-pill is-jade" style="font-size:9.5px;">采集中</span>' : ''}
                      </div>
                    </div>
                    <div class="df-item-sub">
                      <span>产出：<b>${esc(n.item_name || n.item_id)}</b></span>
                      ${n.skill === 'mine' ? '<span class="v-pill is-gold" style="font-size:9.5px;">伴生朱砂</span>' : ''}
                      ${n.desc ? `<span>· ${esc(String(n.desc).slice(0, 18))}</span>` : ''}
                    </div>
                    <div class="df-item-acts">
                      <button type="button" class="btn-ink is-main ${unlocked && !isActive ? 'is-primary' : ''}" data-xx-sched-gather="${esc(n.id)}" data-xx-count="0" data-xx-loop="1" ${unlocked ? '' : 'disabled'}>${isActive ? '采集中…' : '持续采集'}</button>
                      <button type="button" class="btn-ink btn-xs" data-xx-sched-gather="${esc(n.id)}" data-xx-count="5" ${unlocked ? '' : 'disabled'}>×5</button>
                      ${swInfo.unlocked ? `<button type="button" class="btn-ink btn-xs xx-soul-btn ${isSoulHere ? 'is-active' : ''}" data-xx-soul-gather="${esc(n.id)}" ${unlocked ? '' : 'disabled'}>${isSoulHere ? '魂代中' : '遣魂'}</button>` : ''}
                      <button type="button" class="btn-ink btn-xs" data-xx-sched-gather="${esc(n.id)}" data-xx-count="5" data-xx-queue="1" ${unlocked ? '' : 'disabled'}>+队</button>
                    </div>
                  </div>
                </div>
              `;
            }).join('') : '<p class="xx-muted-tip">当前境界暂无可采集节点。</p>'}
          </div>
        </div>
      `;
    }

    // ==================== PAGE 3: 四司（炼丹 / 锻器 / 灵膳 / 炼金） ====================
    else if (page === 'craft') {
      let stationBodyHtml = '';
      if (craftSub === 'alchemy') {
        const recipes = craftRecipes.filter((r) => r.station === 'alchemy');
        stationBodyHtml = `
          ${renderSkillHeader('alchemy')}
          ${renderWorkshopCard('alchemy')}
          ${renderCraftQualBar()}
          <div class="df-item-list">
            ${recipes.length ? recipes.map((r) => renderRecipeCard(r, '炼1炉', '×5')).join('') : '<p class="xx-muted-tip">暂无丹方。</p>'}
          </div>
        `;
      } else if (craftSub === 'forge') {
        const ff = ['smelt', 'tool', 'gear', 'sand'].includes(state.forgeFilter) ? state.forgeFilter : 'smelt';
        state.forgeFilter = ff;
        const forgeAll = craftRecipes.filter((r) => r.station === 'smelt' || r.station === 'forge');
        const filtered = forgeAll.filter((r) => {
          if (ff === 'smelt') return r.station === 'smelt';
          if (ff === 'tool') return r.station === 'forge' && (/^(pick|axe|sickle|rod|compass)_/.test(String(r.output_id || '')) || /^(forge_(pick|axe|sickle|rod)|tal_compass)_/.test(String(r.id || '')));
          if (ff === 'gear') return r.station === 'forge' && Boolean(r.is_gear);
          return r.station === 'forge' && /^forge_(sand|repair)_/.test(r.id);
        });
        stationBodyHtml = `
          <div class="xx-filter-row" role="tablist" aria-label="锻器分类">
            ${[
              { id: 'smelt', label: '熔炉' },
              { id: 'tool', label: '工具' },
              { id: 'gear', label: '剑器防具' },
              { id: 'sand', label: '砂膏' },
            ].map((f) => `<button type="button" class="xx-filter-chip ${ff === f.id ? 'is-active' : ''}" data-xx-forge-filter="${f.id}">${f.label}</button>`).join('')}
          </div>
          ${renderSkillHeader('forge')}
          ${renderWorkshopCard('forge')}
          ${renderCraftQualBar()}
          <div class="df-item-list">
            ${filtered.length ? filtered.map((r) => renderRecipeCard(r, '锻1次', '')).join('') : '<p class="xx-muted-tip">当前分类暂无配方。</p>'}
          </div>
        `;
      } else if (craftSub === 'cook') {
        const recipes = craftRecipes.filter((r) => r.station === 'cook');
        const hasCombatBuff = Number(foodBuffs.combat_xp_pct || 0) > 0 && Number(foodBuffs.combat_xp_rem_sec || 0) > 0;
        const hasCultBuff = Number(foodBuffs.cult_exp_pct || 0) > 0 && Number(foodBuffs.cult_exp_rem_sec || 0) > 0;
        stationBodyHtml = `
          ${renderSkillHeader('cook')}
          ${renderWorkshopCard('cook')}
          ${renderCraftQualBar()}
          ${(hasCombatBuff || hasCultBuff) ? `
            <div class="xx-food-buff-bar">
              ${hasCombatBuff ? `<span class="v-pill is-gold">⚔ 剑艺+${foodBuffs.combat_xp_pct}% (${foodBuffs.combat_xp_rem_min}分)</span>` : ''}
              ${hasCultBuff ? `<span class="v-pill is-jade">✦ 吐纳+${foodBuffs.cult_exp_pct}% (${foodBuffs.cult_exp_rem_min}分)</span>` : ''}
            </div>
          ` : ''}
          <div class="df-item-list">
            ${recipes.length ? recipes.map((r) => renderRecipeCard(r, '烹1份', '×5')).join('') : '<p class="xx-muted-tip">暂无灵膳食谱。</p>'}
          </div>
        `;
      } else {
        const tf = ['jewelry', 'talisman'].includes(state.talismanFilter) ? state.talismanFilter : 'jewelry';
        state.talismanFilter = tf;
        const allTal = craftRecipes.filter((r) => r.station === 'talisman');
        const recipes = allTal.filter((r) => (tf === 'jewelry' ? Boolean(r.is_gear) : !r.is_gear));
        stationBodyHtml = `
          <div class="xx-filter-row" role="tablist" aria-label="炼金分类">
            <button type="button" class="xx-filter-chip ${tf === 'jewelry' ? 'is-active' : ''}" data-xx-talisman-filter="jewelry">灵饰首饰</button>
            <button type="button" class="xx-filter-chip ${tf === 'talisman' ? 'is-active' : ''}" data-xx-talisman-filter="talisman">灵符</button>
          </div>
          ${renderSkillHeader('talisman')}
          ${renderWorkshopCard('talisman')}
          ${renderCraftQualBar()}
          <div class="df-item-list">
            ${recipes.length ? recipes.map((r) => renderRecipeCard(r, tf === 'jewelry' ? '炼1件' : '制1张', tf === 'jewelry' ? '' : '×5')).join('') : '<p class="xx-muted-tip">当前分类暂无配方。</p>'}
          </div>
        `;
      }

      pageBodyHtml = `
        <div class="ink-card xx-card" id="dongfu-main-card">
          <div class="v2-df-nav is-4" style="grid-template-columns:repeat(4,minmax(0,1fr));" role="tablist" aria-label="四司工坊">
            ${[
              { id: 'alchemy', label: '炼丹司' },
              { id: 'forge', label: '锻器司' },
              { id: 'cook', label: '灵膳司' },
              { id: 'talisman', label: '炼金司' },
            ].map((t) => `
              <button type="button" class="v2-df-tab ${craftSub === t.id ? 'is-active' : ''}" role="tab" aria-selected="${craftSub === t.id ? 'true' : 'false'}" data-df-craft-sub="${t.id}">
                ${root.SongUiV2?.dongfuTabSvg ? root.SongUiV2.dongfuTabSvg(t.id) : ''}
                <span class="v2-df-tab-lbl">${t.label}</span>
              </button>
            `).join('')}
          </div>
          ${stationBodyHtml}
        </div>
      `;
    }

    // ==================== PAGE 4: 开炉（天材地宝灵引精铸专页 · 无超长下拉 · 无全服榜） ====================
    else if (page === 'furnace') {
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

      pageBodyHtml = `
        <div class="ink-card xx-card" id="m-catalyst-furnace">
          <div class="v-card-head">
            <span class="v-card-title"><span class="divine-furnace-chop" aria-hidden="true">炉</span><span>天材地宝 · 开炉精铸成品</span></span>
            <span class="v-pill is-gold">太虚混元晶 ×${uniQty}</span>
          </div>

          <div class="df-furnace-compare">
            <div class="df-cmp-col">
              <strong>四司制作（日常批量）</strong>
              挂机持续量产装备/丹药，只用基础底料，最高成【仙品】。
            </div>
            <div class="df-cmp-col is-highlight">
              <strong>开炉精铸（冲顶成品 · 非升材料）</strong>
              单炉秒出<b>一件成品</b>，额外塞入 1 件<b>灵引</b>可让成品强制升阶：珍品概率+1阶、宝品必+1阶且可冲【天地级】、<b>仙品灵引+珍品以上精材 100% 必出【天地级】铭刻法号</b>！
            </div>
          </div>

          <div class="df-step-head">
            <span>一、选择要打造的成品图谱</span>
            ${selRec ? `<button type="button" class="btn-ink btn-xs" data-inspect-recipe="${esc(selRec.id)}">查看「${esc(selRec.name)}」属性</button>` : '<span style="font-size:10px;color:#74695a;">请选配方</span>'}
          </div>
          <div class="xx-filter-row" style="margin-bottom:6px;">
            ${[
              { id: 'all', lbl: '全部' },
              { id: 'forge', lbl: '锻器' },
              { id: 'talisman', lbl: '炼金' },
              { id: 'alchemy', lbl: '炼丹' },
              { id: 'cook', lbl: '灵膳' },
            ].map((c) => `<button type="button" class="xx-filter-chip ${fCat === c.id ? 'is-active' : ''}" data-furnace-cat="${c.id}">${c.lbl}</button>`).join('')}
          </div>
          <div class="df-pick-grid">
            ${filteredRecs.length ? filteredRecs.slice(0, 24).map((r) => `
              <button type="button" class="df-pick-card ${state.furnaceRecipeId === r.id ? 'is-selected' : ''}" data-furnace-rec="${esc(r.id)}">
                ${renderItemArt(r.output_id || r.output_item_id || r.id, r.name, r.station, 'sm')}
                <div class="df-pick-meta">
                  <strong>${esc(r.name)}</strong>
                  <small>Lv.${r.req_lv || 1} · ${r.can_craft ? '底料齐备 ✓' : '缺部分底料'}</small>
                </div>
              </button>
            `).join('') : '<div style="font-size:11px;color:#787064;padding:8px;">当前分类暂无已解锁图谱</div>'}
          </div>

          <div class="df-step-head">
            <span>二、选择灵引（提升本炉成品的品阶）</span>
            <span style="font-size:10px;color:#74695a;">${selCat ? `已放：[${esc(selCat.tier_label)}] ${esc(selCat.name)}` : '未放灵引（无升阶）'}</span>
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
          ${!catsOwned.length ? '<div style="font-size:10.5px;color:#787064;margin-top:4px;">暂未持有天材地宝灵引（可通过寻宝、剑冢妖王与奇遇获取珍/宝/仙品灵引）。</div>' : ''}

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

          <div style="margin-top:9px;padding-top:8px;border-top:1px dashed rgba(36,31,24,0.16);display:flex;flex-direction:column;gap:7px;">
            <label class="divine-furnace-check">
              <input type="checkbox" id="m-cat-use-uni" ${state.furnaceUseUni && uniQty > 0 ? 'checked' : ''} ${uniQty > 0 ? '' : 'disabled'}>
              <span>缺底料时用「太虚混元晶」直接顶替缺料（余 ${uniQty} · 自动按最高仙级精材计算，非升级材料）</span>
            </label>
            <button type="button" class="btn-ink is-primary" style="width:100%;padding:8px;" data-catalyst-craft="1" ${selRec ? '' : 'disabled'}>
              🔥 立即开炉精铸${selRec ? `「${esc(selRec.name)}」` : ''}
            </button>
            <div style="font-size:10.5px;color:#6c6050;text-align:center;">全服仙品/天地级神兵榜与天地铭名已移至顶部【消息 → 全服】查看</div>
          </div>
        </div>
      `;
    }

    const html = `
      <div class="seg-switch cols-4 xx-top-seg" role="tablist" aria-label="洞府分页">
        <button type="button" class="seg-btn ${page === 'schedule' ? 'is-active' : ''}" role="tab" aria-selected="${page === 'schedule' ? 'true' : 'false'}" data-df-page="schedule">日程${soulQuestActive ? '·!' : ''}</button>
        <button type="button" class="seg-btn ${page === 'gather' ? 'is-active' : ''}" role="tab" aria-selected="${page === 'gather' ? 'true' : 'false'}" data-df-page="gather">五艺</button>
        <button type="button" class="seg-btn ${page === 'craft' ? 'is-active' : ''}" role="tab" aria-selected="${page === 'craft' ? 'true' : 'false'}" data-df-page="craft">四司</button>
        <button type="button" class="seg-btn ${page === 'furnace' ? 'is-active' : ''}" role="tab" aria-selected="${page === 'furnace' ? 'true' : 'false'}" data-df-page="furnace">开炉${catsOwned.length ? '·!' : ''}</button>
      </div>
      ${pageBodyHtml}
    `;
    setPaneHtmlIfChanged('dongfu', pane, html);
  }

  function hideArtifactTooltip(force = false) {
    if (!force && state.activeTipPinned) return;
    const tip = $('#artifact-tooltip');
    if (tip) {
      tip.hidden = true;
      tip.classList.remove('is-hover-only');
    }
    state.activeTipKey = null;
    state.activeTipPinned = false;
    $$('.equip-slot-px.is-active-tip, .eq-socket.is-active-tip').forEach((el) => el.classList.remove('is-active-tip'));
  }

  function positionArtifactTooltip(tip, anchorEl, clientX, clientY) {
    const shell = $('#app-shell');
    if (!tip || !shell) return;
    const sRect = shell.getBoundingClientRect();
    const tRect = tip.getBoundingClientRect();
    const pad = 8;
    let left = pad;
    let top = pad;
    if (typeof clientX === 'number' && typeof clientY === 'number') {
      left = (clientX - sRect.left) + 12;
      top = (clientY - sRect.top) + 14;
      if (left + tRect.width > sRect.width - pad) {
        left = (clientX - sRect.left) - tRect.width - 12;
      }
      if (top + tRect.height > sRect.height - pad) {
        top = (clientY - sRect.top) - tRect.height - 12;
      }
    } else if (anchorEl) {
      const aRect = anchorEl.getBoundingClientRect();
      left = (aRect.left - sRect.left) + (aRect.width - tRect.width) * 0.5;
      top = (aRect.bottom - sRect.top) + 6;
      if (top + tRect.height > sRect.height - pad) {
        top = (aRect.top - sRect.top) - tRect.height - 6;
      }
    }
    left = Math.max(pad, Math.min(sRect.width - tRect.width - pad, left));
    top = Math.max(pad, Math.min(sRect.height - tRect.height - pad, top));
    tip.style.left = Math.round(left) + 'px';
    tip.style.top = Math.round(top) + 'px';
  }

  function showArtifactTooltip(item, wornCur, anchorEl, opts = {}) {
    const tip = $('#artifact-tooltip');
    if (!tip || !item) return;
    const tInfo = resolveItemTier(item);
    const nm = loreText(item.name || item.item_name || '法器');
    const slotLbl = loreText(item.slot || item.slot_name || '法器');
    const score = Number(item.score || 0);
    const isWorn = Boolean(opts.isWorn);
    const delta = isWorn
      ? 0
      : (item.score_delta !== undefined ? Number(item.score_delta) : (score - Number(wornCur?.score || 0)));
    const affixes = extractItemAffixes(item);
    const pinned = Boolean(opts.pinned);
    const wornMapTip = normalizeWornMap(state.world?.equipment || state.view?.equipment || state.world?.worn || {});
    const setsTip = readEquipSets(state.world, wornMapTip);

    tip.innerHTML = `
      <div class="at-head">
        <div class="at-ico">${artifactSvgHtml(item.slot || slotLbl, item, nm)}</div>
        <div class="at-title-box">
          <div class="at-title-row">
            <strong class="at-name tier-txt-${tInfo.idx}">${esc(nm)}</strong>
            ${pinned ? `<button type="button" class="at-close-btn" id="btn-close-artifact-tip" aria-label="关闭详情">×</button>` : ''}
          </div>
          <div class="at-sub">
            <span class="lc-badge t${tInfo.idx}">${esc(tInfo.name)}</span>
            <span>${esc(slotLbl)}</span>
            <span>评<b class="num-gold">${fmtNum(score)}</b></span>
            ${!isWorn && delta !== 0
              ? `<span class="at-delta ${delta > 0 ? 'up' : 'down'}">${delta > 0 ? `+${fmtNum(delta)}战力` : fmtNum(delta)}</span>`
              : isWorn ? `<span class="num-jade">已佩戴</span>` : ''}
          </div>
        </div>
      </div>
      ${renderItemEraAndSetBoxHtml(item, setsTip)}
      <div class="at-affix-grid" style="margin-top:5px;">
        ${affixes.length
          ? affixes.map((a) => `<div class="at-affix-row tone-${esc(a.tone)}"><span>${esc(a.label)}</span><b>${esc(a.value)}</b></div>`).join('')
          : '<div class="at-affix-row" style="grid-column:1/-1;"><span>灵韵法器</span><b>基础加持</b></div>'}
      </div>
    `;
    tip.classList.toggle('is-hover-only', !pinned);
    tip.hidden = false;
    state.activeTipKey = opts.tipKey || String(item.id || slotLbl);
    state.activeTipPinned = pinned;
    positionArtifactTooltip(tip, anchorEl, opts.clientX, opts.clientY);
  }

  function renderBagTab() {
    const pane = $('#pane-bag');
    const w = state.world;
    if (!pane || !w) return;
    const focusId = document.activeElement?.id || '';
    if (focusId === 'm-mall-redeem-input') return;

    const v = state.view || {};
    const xx = w.xx || {};
    const inv = xx.inventory || { used: 0, max: 28, items: [] };
    const wh = xx.warehouse || { used: 0, max: 100, items: [] };
    const lifeSkills = xx.life_skills || {};
    const invItems = Array.isArray(inv.items) ? inv.items : [];
    const whItems = Array.isArray(wh.items) ? wh.items : [];
    const allStorageItems = [...invItems, ...whItems];
    const countStorageQty = (itemId) => allStorageItems
      .filter((it) => it && it.item_id === itemId)
      .reduce((acc, it) => acc + Number(it.qty || 0), 0);
    const appraiseTalQty = countStorageQty('tal_appraise');
    const protectTalQty = countStorageQty('tal_protect');
    const luckyTalQty = countStorageQty('tal_lucky');
    const curGold = Number(w.currencies?.gold ?? w.gold ?? state.view?.currencies?.gold ?? state.view?.growth?.gold ?? 0);

    const wornMap = normalizeWornMap(w.equipment || v.equipment || w.worn || {});
    const bag = readBagItems(w, v);
    const junk = readJunkSummary(w, v);
    const autoEqOn = w.mir_skills?.idle_config?.auto_equip !== 'off';
    const recycleOn = Boolean(w.flying_sword?.recycle_to_sword);
    const rec = readEquipRecommend();
    const totals = readHeroAffixTotals(w, v, wornMap);
    const ab = readAbility();
    const asc = w.ascension || {};
    const fs = w.flying_sword || {};
    const curSpec = w.class_talent?.current || null;
    const rStage = Number(w.sword_evolution?.realm_stage ?? asc.stage ?? 0);
    const swordDisplayName = curSpec ? curSpec.sword_title : (fs.name || '引仙剑');
    const realmDisplay = asc.realm_name || realmByLevel(ab.lv);

    const validSegs = ['equip', 'inv', 'wh', 'market', 'mall'];
    const seg = validSegs.includes(state.bagSeg) ? state.bagSeg : 'equip';
    state.bagSeg = seg;

    // 保持选中项状态
    if (state.selectedBagItemId !== null) {
      const stillInBag = bag.some((it) => String(it?.id) === String(state.selectedBagItemId));
      if (!stillInBag) state.selectedBagItemId = null;
    }
    const selectedItem = state.selectedBagItemId !== null
      ? bag.find((it) => String(it?.id) === String(state.selectedBagItemId)) || null
      : null;

    let gearSheetHtml = '';
    const wornCount = EQUIP_SLOTS_8.reduce((acc, s) => acc + (findWornBySlot(wornMap, s) ? 1 : 0), 0);
    const wornScore = EQUIP_SLOTS_8.reduce((acc, s) => acc + Number(findWornBySlot(wornMap, s)?.score || 0), 0);
    const equipSets = readEquipSets(w, wornMap);

    // 汇总全部可参与强化传承的装备（已穿戴 + 行囊法器袋）
    const allGearRefs = [];
    EQUIP_SLOTS_8.forEach((s) => {
      const it = findWornBySlot(wornMap, s);
      if (it) {
        allGearRefs.push({
          refId: String(it.slot || s.key),
          itemId: it.id !== undefined ? String(it.id) : '',
          name: loreText(it.name || it.item_name || s.label),
          lv: Math.max(0, Number(it.enhance_lv || 0)),
        });
      }
    });
    bag.forEach((it) => {
      if (it && it.id !== undefined) {
        allGearRefs.push({
          refId: String(it.id),
          itemId: String(it.id),
          name: loreText(it.name || it.item_name || '法器'),
          lv: Math.max(0, Number(it.enhance_lv || 0)),
        });
      }
    });

    const renderEnhancePanelHtml = (targetItem, targetRefId) => {
      if (!targetItem || !targetRefId) return '';
      const lv = Math.max(0, Number(targetItem.enhance_lv || 0));
      const gt = Math.max(1, Number(targetItem.gear_tier || 1));
      const blessing = Math.max(0, Math.min(100, Number(targetItem.enhance_blessing || 0)));
      const isMax = lv >= 15;
      const goldNeed = Math.round(120 * Math.pow(1.58, lv) * (1 + (gt - 1) * 0.65));
      const sandNeed = 1 + Math.floor(lv / 3);
      const sandId = gt <= 1 ? 'sand_t1' : (gt === 2 ? 'sand_t2' : 'sand_t3');
      const sandName = gt <= 1 ? '淬火砂' : (gt === 2 ? '精钢砂' : '玄晶砂');
      const sandOwned = countStorageQty(sandId);
      const baseRate = blessing >= 100
        ? 100
        : (lv < 3 ? 100 : lv === 3 ? 90 : lv === 4 ? 75 : lv === 5 ? 65 : lv === 6 ? 55 : lv === 7 ? 50 : Math.max(30, 45 - (lv - 8) * 3));
      const useLucky = Boolean(state.useLuckyOnEnhance);
      const useProtect = Boolean(state.useProtectOnEnhance);
      const rate = Math.min(100, baseRate + (useLucky && blessing < 100 ? 12 : 0));
      const canAfford = !isMax && curGold >= goldNeed && sandOwned >= sandNeed;

      const targetIdStr = targetItem.id !== undefined ? String(targetItem.id) : '';
      const bestDonor = allGearRefs
        .filter((g) => g.refId !== String(targetRefId) && (!targetIdStr || g.itemId !== targetIdStr) && g.lv > lv)
        .sort((a, b) => b.lv - a.lv)[0] || null;

      return `
        <div class="m-gs-section m-gs-enh-card">
          <div class="m-gs-sec-head">
            <span>${isMax ? '淬火强化 · 已达巅峰 +15' : `淬火强化 · +${lv} → +${lv + 1}`}</span>
            ${isMax ? '<span class="v-pill is-gold">满阶</span>' : `<span class="v-pill ${rate >= 80 ? 'is-jade' : rate >= 55 ? 'is-gold' : 'is-red'}">成率 ${rate}%${blessing >= 100 ? '·必成' : ''}</span>`}
          </div>
          ${!isMax ? `
            <div class="m-gs-cost-grid">
              <div class="m-gs-cost-cell ${curGold >= goldNeed ? 'is-ok' : 'is-lack'}">
                <small>消耗灵金</small>
                <strong>${fmtNum(goldNeed)} <span class="m-gs-have">/ ${fmtNum(curGold)}</span></strong>
              </div>
              <div class="m-gs-cost-cell ${sandOwned >= sandNeed ? 'is-ok' : 'is-lack'}">
                <small>${root.SongUiV2?.itemArtHtml ? root.SongUiV2.itemArtHtml(sandId, sandName, { size: 'xs' }) : ''}<span>消耗${esc(sandName)}</span></small>
                <strong>${sandNeed} <span class="m-gs-have">/ ${fmtNum(sandOwned)}</span></strong>
              </div>
            </div>
            <div class="m-gs-blessing">
              <div class="m-gs-blessing-head">
                <span>祝福保底（满百必成）</span>
                <b>${blessing}/100</b>
              </div>
              <div class="m-gs-blessing-track">
                <div class="m-gs-blessing-fill" style="width:${blessing}%;"></div>
              </div>
            </div>
            <div class="m-gs-charm-row">
              <button type="button" class="m-gs-charm-btn ${useProtect ? 'is-active' : ''}" data-toggle-enh-protect="1">${root.SongUiV2?.itemArtHtml ? root.SongUiV2.itemArtHtml('tal_protect', '护器符', { size: 'xs' }) : ''}<span>护器符(${protectTalQty}) ${useProtect ? '✓' : ''}</span></button>
              <button type="button" class="m-gs-charm-btn ${useLucky ? 'is-active' : ''}" data-toggle-enh-lucky="1">${root.SongUiV2?.itemArtHtml ? root.SongUiV2.itemArtHtml('tal_lucky', '天工幸运符', { size: 'xs' }) : ''}<span>幸运符+12%(${luckyTalQty}) ${useLucky ? '✓' : ''}</span></button>
            </div>
          ` : ''}
          <div class="m-gs-enh-acts">
            <button type="button" class="btn-ink ${canAfford ? 'is-primary' : ''} m-gs-enh-cta" data-xx-gear-enhance="${esc(targetRefId)}" ${isMax ? 'disabled' : ''}>${isMax ? '已达最高 +15' : `立即强化 (+${lv + 1})`}</button>
            ${bestDonor ? `<button type="button" class="btn-ink btn-xs" data-xx-gear-transfer="1" data-from-id="${esc(bestDonor.refId)}" data-to-id="${esc(targetRefId)}" title="将「${esc(bestDonor.name)}」+${bestDonor.lv} 传承至此装备">传承 +${bestDonor.lv}</button>` : ''}
          </div>
        </div>
      `;
    };

    const buildMobileGearSheetContent = (item, refId, opts = {}) => {
      if (!item) return '';
      const isWorn = Boolean(opts.isWorn);
      const wornCur = opts.wornCur || null;
      const tInfo = resolveItemTier(item);
      const nm = loreText(item.name || item.item_name || '灵器');
      const slotLbl = loreText(item.slot || opts.slotLabel || '法器');
      const enhLv = Number(item.enhance_lv || 0);
      const score = Number(item.score || 0);
      const dur = Number(item.durability ?? 100);
      const maxDur = Math.max(1, Number(item.max_durability ?? 100));
      const meta = resolveItemGearMeta(item);
      const setLabel = item.set_name || (meta.set_name || '');

      const atkVal = Number(item.atk ?? item.dc ?? 0);
      const defVal = Number(item.def ?? item.ac ?? 0);
      const hpVal = Number(item.hp ?? 0);

      const dScore = !isWorn ? (item.score_delta !== undefined ? Number(item.score_delta) : (score - Number(wornCur?.score || 0))) : 0;
      const dAtk = !isWorn && wornCur ? (atkVal - Number(wornCur.atk ?? wornCur.dc ?? 0)) : 0;
      const dDef = !isWorn && wornCur ? (defVal - Number(wornCur.def ?? wornCur.ac ?? 0)) : 0;
      const dHp = !isWorn && wornCur ? (hpVal - Number(wornCur.hp ?? 0)) : 0;
      const fmtDelta = (d) => (d > 0 ? `<em class="is-up">+${fmtNum(d)}</em>` : d < 0 ? `<em class="is-down">${fmtNum(d)}</em>` : '');

      const allAffs = extractItemAffixes(item);
      const extraAffs = allAffs.filter((a) => !['atk', 'def', 'hp', 'dc', 'ac'].includes(String(a.key || '')) && !['攻击', '防御', '气血'].includes(String(a.label || '')));

      const footActsHtml = isWorn
        ? `
          <div class="m-gs-foot-acts">
            <button type="button" class="btn-ink" data-xx-gear-repair="${esc(refId)}">维修耐久</button>
            ${!item.appraised ? `<button type="button" class="btn-ink ${appraiseTalQty > 0 ? 'is-primary' : ''}" data-xx-item-appraise="${esc(refId)}" ${appraiseTalQty > 0 ? '' : 'disabled'}>鉴宝(符×${appraiseTalQty})</button>` : ''}
            <button type="button" class="btn-ink" data-close-gear-sheet="1">收起</button>
          </div>
        `
        : `
          <div class="m-gs-foot-acts">
            <button type="button" class="btn-ink is-primary" style="flex:1.4;" data-equip-bag-item="${esc(item.id)}">${dScore > 0 ? '穿戴提升' : '穿戴此装'}</button>
            ${!item.appraised ? `<button type="button" class="btn-ink" data-xx-item-appraise="${esc(item.id)}" ${appraiseTalQty > 0 ? '' : 'disabled'}>鉴宝(${appraiseTalQty})</button>` : ''}
            <button type="button" class="btn-ink" data-xx-gear-repair="${esc(item.id)}">维修</button>
            <button type="button" class="btn-ink" data-xx-gear-decompose="${esc(item.id)}">分解</button>
          </div>
        `;

      return `
        <div class="m-gear-sheet-top">
          <div class="m-gear-sheet-handle" aria-hidden="true"></div>
          <div class="m-gs-hero">
            <div class="m-gs-ico tier-${tInfo.idx}">
              ${artifactSvgHtml(item.slot || slotLbl, item, nm)}
              ${enhLv > 0 ? `<span class="m-gs-enh-tag">+${enhLv}</span>` : ''}
            </div>
            <div class="m-gs-hero-info">
              <div class="m-gs-name-row">
                <strong class="tier-txt-${tInfo.idx}">${esc(nm)}</strong>
                <button type="button" class="m-gear-sheet-close" data-close-gear-sheet="1" aria-label="关闭">×</button>
              </div>
              <div class="m-gs-sub-row">
                <span class="lc-badge t${tInfo.idx}">${esc(tInfo.name)}</span>
                <span class="m-gs-sub-txt">${esc(meta.code || '')}${meta.code ? ' · ' : ''}${esc(slotLbl)}${setLabel ? ` · ${esc(setLabel)}` : ''}</span>
              </div>
            </div>
          </div>
        </div>
        <div class="m-gear-sheet-body">
          <div class="m-gs-ribbon">
            <div class="m-gs-score">
              <span>战力评分</span>
              <b>${fmtNum(score)}</b>
              ${!isWorn ? `<span class="m-gs-delta ${dScore > 0 ? 'is-up' : dScore < 0 ? 'is-down' : ''}">${dScore > 0 ? `+${fmtNum(dScore)} ▲` : dScore === 0 ? '持平' : `${fmtNum(dScore)} ▼`}</span>` : '<span class="v-pill is-jade" style="font-size:10px;">穿戴中</span>'}
            </div>
            <div class="m-gs-dur">耐久 <b>${dur}/${maxDur}</b></div>
          </div>

          <div class="m-gs-core-grid">
            <div class="m-gs-core-cell">
              <small>攻击</small>
              <strong class="num-gold">${fmtNum(atkVal)}${fmtDelta(dAtk)}</strong>
            </div>
            <div class="m-gs-core-cell">
              <small>防御</small>
              <strong class="num-blue">${fmtNum(defVal)}${fmtDelta(dDef)}</strong>
            </div>
            <div class="m-gs-core-cell">
              <small>气血</small>
              <strong class="num-jade">${fmtNum(hpVal)}${fmtDelta(dHp)}</strong>
            </div>
          </div>

          <div class="m-gs-section m-gs-affix-card">
            <div class="m-gs-sec-head">
              <span>灵器词条</span>
              ${item.appraised ? '<span class="v-pill is-gold">✨ 已鉴宝</span>' : '<span class="m-gs-sec-sub">可鉴宝激灵纹</span>'}
            </div>
            <div class="m-gs-affix-list">
              ${extraAffs.length ? extraAffs.map((a) => `
                <div class="m-gs-affix-row">
                  <span class="m-gs-affix-l"><i class="m-gs-dot is-${esc(a.tone || 'jade')}"></i>${esc(a.label)}</span>
                  <strong class="m-gs-affix-v is-${esc(a.tone || 'jade')}">${esc(a.value)}</strong>
                </div>
              `).join('') : '<div class="m-gs-affix-empty">基础凡胚无附加词条</div>'}
              ${item.appraised && item.appraise_affix?.label ? `
                <div class="m-gs-affix-row is-appraise">
                  <span class="m-gs-affix-l"><i class="m-gs-dot is-gold"></i>鉴宝灵纹</span>
                  <strong class="m-gs-affix-v is-gold">${esc(item.appraise_affix.label)}</strong>
                </div>
              ` : ''}
            </div>
          </div>

          ${renderEnhancePanelHtml(item, refId)}
          ${footActsHtml}
        </div>
      `;
    };

    let bodyHtml = '';

    const renderStorageGridAndDock = (itemsList, bucket) => {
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
      ` : `<p class="xx-muted-tip">${bucket === 'inventory' ? '行囊空余 · 采集/斩妖所得暂存于此' : '该分类下暂无存货'}</p>`;

      if (!selItem) {
        return `
          ${gridHtml}
          <div class="xx-slot-dock is-empty">
            <span class="xx-dock-hint">点击格子选中操作 · 再点可用物品快捷使用</span>
            ${bucket === 'inventory'
              ? `<button type="button" class="btn-ink btn-xs is-primary" data-xx-deposit-all="1" ${itemsList.length > 0 ? '' : 'disabled'}>全部存仓</button>`
              : `<button type="button" class="btn-ink btn-xs" data-xx-sell-batch-low="1">售劣丹</button>`}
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
                  <span class="xx-q-badge is-q-${esc(selItem.quality)}">${esc(selItem.quality_name)}</span>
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
              ? `<button type="button" class="btn-ink is-primary" data-xx-bag-use="${esc(selItem.item_id)}" data-xx-qual="${esc(selItem.quality)}" data-xx-use-talisman="1">鉴宝开×${Number(selItem.appraise_need || 2)}</button><button type="button" class="btn-ink" data-xx-bag-use="${esc(selItem.item_id)}" data-xx-qual="${esc(selItem.quality)}">徒手开</button>`
              : `<button type="button" class="btn-ink is-primary" data-xx-bag-use="${esc(selItem.item_id)}" data-xx-qual="${esc(selItem.quality)}" data-xx-use-qty="1">${useLbl}</button>${selItem.cat === 'pill_cult' && Number(selItem.qty || 0) >= 5 ? `<button type="button" class="btn-ink" data-xx-bag-use="${esc(selItem.item_id)}" data-xx-qual="${esc(selItem.quality)}" data-xx-use-qty="5">连服×5</button>` : ''}`) : ''}
            ${selItem.is_tool ? `<button type="button" class="btn-ink is-primary" data-xx-equip-tool="${esc(selItem.item_id)}" data-xx-tool-slot="${esc(selItem.tool_slot || '')}" data-xx-qual="${esc(selItem.quality || 'common')}">装备工具</button>` : ''}
            ${bucket === 'warehouse' ? `<button type="button" class="btn-ink" data-xx-withdraw="${esc(selItem.item_id)}" data-xx-qual="${esc(selItem.quality)}" data-xx-qty="1">取1</button>${Number(selItem.qty || 0) >= 5 ? `<button type="button" class="btn-ink" data-xx-withdraw="${esc(selItem.item_id)}" data-xx-qual="${esc(selItem.quality)}" data-xx-qty="5">取5</button>` : ''}<button type="button" class="btn-ink" data-xx-bag-lock="${esc(selItem.key)}">${selItem.locked ? '解锁' : '锁定'}</button>` : ''}
            <button type="button" class="btn-ink" data-xx-bag-sell="${bucket}" data-xx-item="${esc(selItem.item_id)}" data-xx-qual="${esc(selItem.quality)}" data-xx-qty="1" ${selItem.locked ? 'disabled' : ''}>售1(${fmtNum(selItem.sell_price)}金)</button>
            ${Number(selItem.qty || 1) > 1 ? `<button type="button" class="btn-ink" data-xx-bag-sell="${bucket}" data-xx-item="${esc(selItem.item_id)}" data-xx-qual="${esc(selItem.quality)}" data-xx-qty="${Number(selItem.qty)}" ${selItem.locked ? 'disabled' : ''}>全售(${fmtNum(totalGold)}金)</button>` : ''}
          </div>
        </div>
      `;
    };

    if (seg === 'equip') {
      const SLOT_BY_KEY = Object.fromEntries(EQUIP_SLOTS_8.map((s) => [s.key, s]));
      const SLOT_GLYPH = { '武器': '剑', '道袍': '袍', '护腕': '腕', '剑履': '履', '剑冠': '冠', '项链': '佩', '腰带': '带', '玉戒': '戒' };
      const LEFT_KEYS = ['武器', '道袍', '护腕', '剑履'];
      const RIGHT_KEYS = ['剑冠', '项链', '腰带', '玉戒'];

      const renderEqSocket = (slotKey) => {
        const s = SLOT_BY_KEY[slotKey] || { key: slotKey, label: slotKey, aliases: [slotKey] };
        const item = findWornBySlot(wornMap, s);
        const tInfo = item ? resolveItemTier(item) : { idx: 0, name: '凡品', seal: '凡' };
        const nm = item ? loreText(item.name || item.item_name) : s.label;
        const slotSvg = artifactSvgHtml(item?.slot || s.key, item || tInfo.name, nm, { isEmpty: !item });
        const glyph = SLOT_GLYPH[slotKey] || s.label.slice(0, 1);
        const scoreTxt = item ? fmtSocketScore(item.score || 0) : '空';
        const meta = item ? resolveItemGearMeta(item) : null;
        const isSelWorn = state.selectedWornSlot === s.key;
        const enhLv = Number(item?.enhance_lv || 0);
        return `
          <div class="eq-socket ${item ? 'tier-' + tInfo.idx : 'is-empty'} ${isSelWorn ? 'is-selected' : ''}" ${meta ? `data-gear-tier="${meta.gear_tier}"` : ''} ${item ? `data-artifact-kind="worn" data-artifact-slot="${esc(s.key)}"` : ''} role="${item ? 'button' : 'presentation'}" ${item ? 'tabindex="0"' : ''} title="${esc(item ? `${nm}${enhLv > 0 ? ` +${enhLv}` : ''} (评分${scoreTxt})` : `${s.label} · 空缺`)}">
            ${item ? `<span class="eq-tier-seal t${tInfo.idx}">${esc(tInfo.seal)}</span>` : ''}
            ${meta ? `<span class="eq-era-badge">${enhLv > 0 ? `+${enhLv}` : esc(meta.gear_tier_code)}</span>` : ''}
            ${meta ? `<span class="eq-set-chop" style="--set-color:${esc(meta.set_color)};" title="${esc(meta.set_name)}">${esc(meta.set_seal)}</span>` : ''}
            <span class="eq-slot-glyph">${esc(glyph)}</span>
            <span class="eq-socket-ico">${slotSvg}</span>
            <span class="eq-socket-score">${esc(scoreTxt)}</span>
          </div>
        `;
      };

      const figureSvg = root.SongUiV2?.heroPortraitHtml
        ? root.SongUiV2.heroPortraitHtml(w, state.armoryPreviewSkinId)
        : (root.InkIcons?.cultivatorFigureSvg?.(rStage, swordDisplayName) || fallbackCultivatorFigureSvg(rStage));
      const selWornDef = state.selectedWornSlot ? SLOT_BY_KEY[state.selectedWornSlot] : null;
      const selWornItem = selWornDef ? findWornBySlot(wornMap, selWornDef) : null;
      const selWornKey = selWornItem ? (selWornItem.slot || selWornDef.key) : '';

      const TOOL_SLOTS = [
        { key: 'mine', label: '矿镐' },
        { key: 'wood', label: '灵斧' },
        { key: 'herb', label: '药镰' },
        { key: 'fish', label: '灵竿' },
        { key: 'treasure', label: '罗盘' },
      ];

      const enhRes = xx.enhance_resonance || { min_lv: 0, worn_count: wornCount, active_tier: 0, next_tier: 3, all_stat_pct: 0, boss_dmg_pct: 0, label: '' };
      const resActiveTier = Number(enhRes.active_tier || 0);
      const resMinLv = Number(enhRes.min_lv || 0);
      const resAllPct = Number(enhRes.all_stat_pct || 0);
      const resBossPct = Number(enhRes.boss_dmg_pct || 0);
      const resBonusTxt = (resAllPct > 0 || resBossPct > 0)
        ? `全属性+${resAllPct}%${resBossPct > 0 ? ` · 首领伤+${resBossPct}%` : ''}`
        : (enhRes.label || (enhRes.next_tier ? `全身+${enhRes.next_tier}激活` : '待激活'));

      bodyHtml = `
        <div class="ink-card equip-stage-card">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('forge', 'ink')}<span>法器装备</span></span>
            <span class="v-pill is-gold">已穿 ${wornCount}/8 · 评 ${fmtNum(wornScore)}</span>
          </div>

          <div class="v2-enh-resonance-bar" style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
            <span><strong>全身共鸣 +${resActiveTier}</strong> · 最低 +${resMinLv}${enhRes.next_tier ? ` <small>(下阶 +${enhRes.next_tier})</small>` : ''}</span>
            <span class="v-pill ${resActiveTier > 0 ? 'is-gold' : ''}">${esc(resBonusTxt)}</span>
          </div>

          ${renderEquippedSetsStripHtml(equipSets)}

          <div class="eq-paperdoll" id="bag-equip-grid">
            <div class="eq-col eq-col-left">${LEFT_KEYS.map(renderEqSocket).join('')}</div>
            <div class="eq-figure-stage">
              <div class="eq-figure-halo" aria-hidden="true"></div>
              <div class="eq-figure-art">${figureSvg}</div>
              <div class="eq-figure-pedestal">
                <span class="eq-realm-badge">${esc(realmDisplay)}</span>
                <div class="eq-power-readout">战力 <b>${fmtNum(ab.power)}</b></div>
              </div>
            </div>
            <div class="eq-col eq-col-right">${RIGHT_KEYS.map(renderEqSocket).join('')}</div>
          </div>

          ${(() => {
            if (selWornItem) {
              gearSheetHtml = buildMobileGearSheetContent(selWornItem, selWornKey, {
                isWorn: true,
                slotLabel: selWornDef?.label || '法器',
              });
            }
            return '';
          })()}

          <div class="eq-stat-strip" id="bag-affix-summary" aria-label="法器综合战斗词条">
            <div class="eq-stat-cell"><span>攻</span><b class="num-gold">${fmtNum(totals.atk)}</b></div>
            <div class="eq-stat-cell"><span>血</span><b class="num-jade">${fmtNum(totals.maxHp)}</b></div>
            <div class="eq-stat-cell"><span>暴</span><b class="num-red">${totals.critRate.toFixed(0)}%</b></div>
            <div class="eq-stat-cell"><span>伤</span><b class="num-red">${Math.round(totals.critDmg)}%</b></div>
            <div class="eq-stat-cell"><span>速</span><b class="num-jade">+${Math.round(totals.atkSpeed)}%</b></div>
          </div>
        </div>

        <!-- 5 采集工具槽 (V2 纯 SVG 五艺徽章) -->
        <div class="ink-card xx-card">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('craft', 'jade', 'is-sm')}<span>五艺采集工具</span></span>
            <button type="button" class="btn-ink btn-xs" data-go-dongfu="forge">去锻造</button>
          </div>
          <div class="v2-tool-grid">
            ${TOOL_SLOTS.map((ts) => {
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
        </div>
      `;
    } else if (seg === 'inv') {
      if (selectedItem) {
        const wornCur = findWornForItemSlot(wornMap, selectedItem.slot);
        gearSheetHtml = buildMobileGearSheetContent(selectedItem, String(selectedItem.id), {
          isWorn: false,
          wornCur,
          slotLabel: loreText(selectedItem.slot || '法器'),
        });
      }

      bodyHtml = `
        <!-- 28格行囊主卡（sw209 格子视图 + 底部快捷操作栏） -->
        <div class="ink-card xx-card">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('bolt', 'jade', 'is-sm')}<span>随身行囊 (${inv.used}/${inv.max} 格)</span></span>
            <button type="button" class="btn-ink btn-xs is-primary" data-xx-deposit-all="1" ${invItems.length > 0 ? '' : 'disabled'}>全部存仓</button>
          </div>
          ${renderStorageGridAndDock(invItems, 'inventory')}
        </div>

        <!-- 随身法器装备袋 -->
        <div class="ink-card bag-inv-card">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('forge', 'ink', 'is-sm')}<span>法器袋 (${bag.length}件)</span></span>
            <div class="bag-head-right">
              <button type="button" class="btn-ink btn-xs is-primary" data-bag-act="bag_equip_recommended">一键换强装${rec.count > 0 ? `×${rec.count}` : ''}</button>
              <button type="button" class="btn-ink btn-xs" data-bag-act="bag_sort">整理</button>
            </div>
          </div>
          <div class="bag-tool-toggles" style="margin-bottom:6px;">
            <button type="button" class="bag-opt-pill ${recycleOn ? 'is-active' : ''}" data-bag-act="toggle_auto_melt">自动熔炼:${recycleOn ? '开' : '关'}</button>
            <button type="button" class="bag-opt-pill ${autoEqOn ? 'is-active' : ''}" data-bag-act="toggle_auto_eq">自动换装:${autoEqOn ? '开' : '关'}</button>
            ${junk.count > 0 ? `<button type="button" class="btn-ink btn-xs is-primary" data-bag-act="bag_reclaim_junk">清废宝(${junk.count})</button>` : ''}
          </div>
          <div class="bag-socket-grid">
            ${bag.length ? bag.map((item) => {
              const nm = loreText(item.name || item.item_name || '灵物');
              const tInfo = resolveItemTier(item);
              const score = Number(item.score || 0);
              const wornCur = findWornForItemSlot(wornMap, item.slot);
              const delta = item.score_delta !== undefined ? Number(item.score_delta) : (score - Number(wornCur?.score || 0));
              const isUp = item.is_upgrade !== undefined ? !!item.is_upgrade : delta > 0;
              const sel = String(item.id) === String(state.selectedBagItemId);
              const scoreTxt = score > 0 ? fmtSocketScore(score) : tInfo.name;
              const meta = resolveItemGearMeta(item);
              return `
                <button type="button" class="bag-socket tier-${tInfo.idx} ${sel ? 'is-selected' : ''} ${isUp ? 'is-upgrade' : ''}" data-gear-tier="${meta.gear_tier}" data-select-bag-item="${esc(item.id)}" data-artifact-kind="bag">
                  <span class="eq-tier-seal t${tInfo.idx}">${esc(tInfo.seal)}</span>
                  <span class="eq-era-badge">${esc(meta.gear_tier_code)}</span>
                  <span class="eq-set-chop" style="--set-color:${esc(meta.set_color)};">${esc(meta.set_seal)}</span>
                  ${isUp ? '<span class="bag-up-arrow" aria-label="可提升">▲</span>' : ''}
                  <span class="bag-socket-ico">${artifactSvgHtml(item.slot, item, nm)}</span>
                  <span class="bag-socket-score">${esc(scoreTxt)}</span>
                </button>
              `;
            }).join('') : '<p class="bag-empty-hint">暂无闲置法器</p>'}
          </div>
        </div>
      `;
    } else if (seg === 'mall') {
      // seg === 'mall' (仙玉阁 · 仙玉月卡 / 充玉礼包 / 珍稀奇物)
      const xianyu = Number(xx.xianyu || 0);
      const mCard = xx.monthly_card || { active: false, days_left: 0, daily_claimed: false };
      const mallData = xx.mall || { items: [], recharge_packs: [] };
      const mallItems = Array.isArray(mallData.items) ? mallData.items : [];
      const rechargePacks = Array.isArray(mallData.recharge_packs) ? mallData.recharge_packs : [];

      bodyHtml = `
        <div class="ink-card xx-card">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('array_shengjin', 'gold', 'is-sm')}<span>仙玉阁</span></span>
            <span class="v-pill is-gold">仙玉 ${fmtNum(xianyu)}</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 8px;border:1px solid rgba(169,138,87,0.3);border-radius:6px;background:rgba(247,242,231,0.55);margin-bottom:8px;">
            <div style="font-size:12px;">
              <strong>仙玉月卡</strong>
              ${mCard.active
                ? `<span class="v-pill is-gold" style="margin-left:6px;">已开通 剩${Number(mCard.days_left || 0)}天</span>`
                : '<span class="xx-muted-tip" style="margin:0 0 0 6px;display:inline;">未开通</span>'}
            </div>
            <div>
              ${mCard.active
                ? (!mCard.daily_claimed
                  ? '<button type="button" class="btn-ink btn-xs is-primary" data-xx-monthly-claim="1">领今日30玉</button>'
                  : '<span class="v-pill">今日已领</span>')
                : '<span class="v-pill">每日可领30玉</span>'}
            </div>
          </div>

          <div style="display:flex;align-items:center;gap:6px;margin-bottom:8px;">
            <input type="text" id="m-mall-redeem-input" class="ink-input" placeholder="输入仙玉兑换码..." autocomplete="off" style="flex:1;min-width:0;height:30px;padding:0 8px;font-size:12px;">
            <button type="button" class="btn-ink btn-xs is-primary" data-xx-redeem-code="1">兑换</button>
          </div>

          <div class="v2-mall-grid">
            ${rechargePacks.length ? rechargePacks.map((p) => {
              const bonus = Number(p.bonus_xianyu || 0);
              return `
                <div class="v2-mall-card">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                    <strong>${fmtNum(p.xianyu)} 仙玉</strong>
                    ${p.first_double ? '<span class="v-pill is-gold">首充×2</span>' : (bonus > 0 ? `<span class="v-pill is-jade">+${fmtNum(bonus)}</span>` : '')}
                  </div>
                  <button type="button" class="btn-ink btn-xs is-primary" style="width:100%;margin-top:6px;" data-xx-recharge-sim="${esc(p.id)}">¥${esc(p.rmb)}</button>
                </div>
              `;
            }).join('') : '<p class="xx-muted-tip">仙玉匣筹备中...</p>'}
          </div>
        </div>

        <div class="ink-card xx-card">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('forge', 'ink', 'is-sm')}<span>珍稀奇物</span></span>
            <span class="v-pill">余额 ${fmtNum(xianyu)} 玉</span>
          </div>
          <div class="v2-mall-grid">
            ${mallItems.length ? mallItems.map((it) => {
              const cost = Number(it.cost_xianyu || 0);
              const lim = Number(it.limit || 0);
              const bought = Number(it.bought || 0);
              const soldOut = lim > 0 && bought >= lim;
              const canBuy = Boolean(it.can_buy) && !soldOut && xianyu >= cost;
              const limTxt = lim > 0 ? `${it.limit_type === 'daily' ? '日限' : it.limit_type === 'weekly' ? '周限' : '限购'} ${bought}/${lim}` : '';
              return `
                <div class="v2-mall-card">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap;">
                    <span class="v2-mall-head-ico">${root.SongUiV2?.itemArtHtml ? root.SongUiV2.itemArtHtml(it.id, it.name, { size: 'sm' }) : ''}<strong>${esc(it.name)}</strong></span>
                    ${it.tag ? `<span class="v-pill is-gold">${esc(it.tag)}</span>` : ''}
                  </div>
                  ${limTxt ? `<div style="font-size:10px;opacity:0.78;margin-top:2px;">${esc(limTxt)}</div>` : ''}
                  <div class="xx-item-desc" style="margin:4px 0;">${esc(it.desc || '')}</div>
                  <button type="button" class="btn-ink btn-xs ${canBuy ? 'is-primary' : ''}" style="width:100%;" data-xx-mall-buy="${esc(it.id)}" ${canBuy ? '' : 'disabled'}>${soldOut ? '已售罄' : `${fmtNum(cost)} 仙玉`}</button>
                </div>
              `;
            }).join('') : '<p class="xx-muted-tip">仙玉阁珍品上架中...</p>'}
          </div>
        </div>
      `;
    } else if (seg === 'market') {
      // seg === 'market' (青云交易行 · 格子货架购入 / 卖单寄售)
      const mSub = state.marketSubTab === 'sell' ? 'sell' : 'buy';
      state.marketSubTab = mSub;
      const mCat = ['all', 'mat', 'talisman', 'upgrade'].includes(state.marketCatFilter) ? state.marketCatFilter : 'all';
      state.marketCatFilter = mCat;
      const goods = Array.isArray(xx.market_goods) ? xx.market_goods : [];
      const filteredGoods = mCat === 'all' ? goods : goods.filter((g) => (g.group || 'mat') === mCat);
      const sellable = [
        ...invItems.map((it) => ({ ...it, _bucket: 'inventory' })),
        ...whItems.filter((it) => !it.locked).map((it) => ({ ...it, _bucket: 'warehouse' })),
      ];
      bodyHtml = `
        <div class="ink-card xx-card">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('array_shengjin', 'gold', 'is-sm')}<span>青云交易行 · 灵金坊市</span></span>
            <span class="v-pill is-gold">灵金 ${fmtNum(curGold)}</span>
          </div>
          <div class="xx-filter-row" role="tablist" aria-label="交易行买卖单">
            <button type="button" class="xx-filter-chip ${mSub === 'buy' ? 'is-active' : ''}" data-xx-market-sub="buy">坊市购入</button>
            <button type="button" class="xx-filter-chip ${mSub === 'sell' ? 'is-active' : ''}" data-xx-market-sub="sell">行囊寄售</button>
          </div>
          ${mSub === 'buy' ? `
            <div class="xx-filter-row" role="tablist" aria-label="货品分类" style="margin-top:4px;">
              <button type="button" class="xx-filter-chip ${mCat === 'all' ? 'is-active' : ''}" data-xx-market-cat="all">全部</button>
              <button type="button" class="xx-filter-chip ${mCat === 'mat' ? 'is-active' : ''}" data-xx-market-cat="mat">灵材</button>
              <button type="button" class="xx-filter-chip ${mCat === 'talisman' ? 'is-active' : ''}" data-xx-market-cat="talisman">丹符</button>
              <button type="button" class="xx-filter-chip ${mCat === 'upgrade' ? 'is-active' : ''}" data-xx-market-cat="upgrade">强化扩容</button>
            </div>
            <div class="xx-market-grid">
              ${filteredGoods.length ? filteredGoods.map((g) => {
                const p1 = Number(g.price || 10);
                const p5 = p1 * 5;
                const grp = g.group || 'mat';
                const isExpand = Boolean(g.wh_expand);
                const isSingle = Boolean(g.single_buy || isExpand);
                const maxEx = Number(g.max_extra || 100);
                const curEx = Number(g.owned || 0);
                const maxed = isExpand && curEx >= maxEx;
                const dispName = g.display_name || g.name;
                const ownLabel = isExpand ? `+${curEx}/${maxEx}` : `有${fmtNum(curEx)}`;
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
                      <span class="xx-shop-price">${fmtNum(p1)}金</span>
                      <div class="xx-shop-acts">
                        ${isSingle ? `
                          <button type="button" class="btn-ink btn-xs ${(!maxed && curGold >= p1) ? 'is-primary' : ''}" data-xx-market-buy="${esc(g.id)}" data-xx-qty="1" ${(!maxed && curGold >= p1) ? '' : 'disabled'}>${maxed ? '已满' : '购'}</button>
                        ` : `
                          <button type="button" class="btn-ink btn-xs ${curGold >= p1 ? 'is-primary' : ''}" data-xx-market-buy="${esc(g.id)}" data-xx-qty="1" ${curGold >= p1 ? '' : 'disabled'}>买1</button>
                          <button type="button" class="btn-ink btn-xs" data-xx-market-buy="${esc(g.id)}" data-xx-qty="5" ${curGold >= p5 ? '' : 'disabled'}>×5</button>
                        `}
                      </div>
                    </div>
                  </div>
                `;
              }).join('') : '<p class="xx-muted-tip" style="grid-column:1/-1;">该分类暂无货品</p>'}
            </div>
          ` : `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px;">
              <span class="xx-muted-tip" style="margin:0;">回收未锁定物品</span>
              <button type="button" class="btn-ink btn-xs" data-xx-sell-batch-low="1">清劣丹</button>
            </div>
            <div class="xx-sell-grid">
              ${sellable.length ? sellable.map((it) => `
                <div class="xx-sell-cell is-q-${esc(it.quality)}">
                  <div class="xx-sell-cell-top">
                    ${root.SongUiV2?.itemArtHtml ? root.SongUiV2.itemArtHtml(it.item_id, it.name, { size: 'sm', quality: it.quality }) : ''}
                    <span class="xx-q-badge is-q-${esc(it.quality)}">${esc(it.quality_name)}</span>
                    <strong>${esc(it.name)}</strong>
                    <span class="xx-market-qty">×${fmtNum(it.qty)}</span>
                  </div>
                  <div class="xx-sell-cell-foot">
                    <span class="xx-shop-price">${fmtNum(it.sell_price)}金</span>
                    <div class="xx-shop-acts">
                      <button type="button" class="btn-ink btn-xs" data-xx-bag-sell="${esc(it._bucket)}" data-xx-item="${esc(it.item_id)}" data-xx-qual="${esc(it.quality)}" data-xx-qty="1">售1</button>
                      ${Number(it.qty || 1) > 1 ? `<button type="button" class="btn-ink btn-xs is-primary" data-xx-bag-sell="${esc(it._bucket)}" data-xx-item="${esc(it.item_id)}" data-xx-qual="${esc(it.quality)}" data-xx-qty="${Number(it.qty)}">全售</button>` : ''}
                    </div>
                  </div>
                </div>
              `).join('') : '<p class="xx-muted-tip" style="grid-column:1/-1;">暂无可售物品。</p>'}
            </div>
          `}
        </div>
      `;
    } else {
      // seg === 'wh' (100格灵仓)
      const wf = ['all', 'pill', 'mat', 'tool'].includes(state.whFilter) ? state.whFilter : 'all';
      state.whFilter = wf;
      const filteredWh = whItems.filter((it) => {
        if (wf === 'all') return true;
        if (wf === 'pill') return String(it.cat || '').startsWith('pill_') || it.cat === 'food' || it.cat === 'talisman';
        if (wf === 'tool') return it.cat === 'tool';
        return !String(it.cat || '').startsWith('pill_') && it.cat !== 'food' && it.cat !== 'talisman' && it.cat !== 'tool';
      });

      bodyHtml = `
        <div class="ink-card xx-card">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('array_shengjin', 'gold', 'is-sm')}<span>洞府灵仓 (${wh.used}/${wh.max} 格)</span></span>
            <div style="display:inline-flex;align-items:center;gap:5px;">
              <button type="button" class="btn-ink btn-xs" data-xx-sell-batch-low="1">售劣丹</button>
              <button type="button" class="ink-help-btn" data-help-topic="bag" title="查看行囊与灵仓说明">?</button>
            </div>
          </div>
          <div class="xx-filter-row" role="tablist" aria-label="灵仓筛选">
            ${[
              { id: 'all', label: '全部' },
              { id: 'pill', label: '丹膳符' },
              { id: 'mat', label: '材料' },
              { id: 'tool', label: '工具' },
            ].map((f) => `<button type="button" class="xx-filter-chip ${wf === f.id ? 'is-active' : ''}" data-xx-wh-filter="${f.id}">${f.label}</button>`).join('')}
          </div>
          ${renderStorageGridAndDock(filteredWh, 'warehouse')}
        </div>
      `;
    }

    const html = `
      <div class="seg-switch cols-5 xx-top-seg" style="grid-template-columns:repeat(5,minmax(0,1fr));" role="tablist" aria-label="行囊分页">
        <button type="button" class="seg-btn ${seg === 'equip' ? 'is-active' : ''}" role="tab" aria-selected="${seg === 'equip' ? 'true' : 'false'}" data-bag-seg="equip">装备</button>
        <button type="button" class="seg-btn ${seg === 'inv' ? 'is-active' : ''}" role="tab" aria-selected="${seg === 'inv' ? 'true' : 'false'}" data-bag-seg="inv">行囊</button>
        <button type="button" class="seg-btn ${seg === 'wh' ? 'is-active' : ''}" role="tab" aria-selected="${seg === 'wh' ? 'true' : 'false'}" data-bag-seg="wh">灵仓</button>
        <button type="button" class="seg-btn ${seg === 'market' ? 'is-active' : ''}" role="tab" aria-selected="${seg === 'market' ? 'true' : 'false'}" data-bag-seg="market">交易</button>
        <button type="button" class="seg-btn ${seg === 'mall' ? 'is-active' : ''}" role="tab" aria-selected="${seg === 'mall' ? 'true' : 'false'}" data-bag-seg="mall">仙玉阁</button>
      </div>
      ${bodyHtml}
    `;
    setPaneHtmlIfChanged('bag', pane, html);
    syncMobileGearSheetPortal(state.tab === 'bag' ? gearSheetHtml : '');
  }

  let gearSheetClickHandler = null;
  function syncMobileGearSheetPortal(innerHtml) {
    let backdrop = document.getElementById('m-gear-sheet-root');
    if (!innerHtml) {
      if (backdrop) {
        backdrop.hidden = true;
        backdrop.dataset.open = '0';
        backdrop.innerHTML = '';
      }
      return;
    }
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'm-gear-sheet-root';
      backdrop.className = 'm-gear-sheet-backdrop';
      backdrop.dataset.closeGearSheet = '1';
      backdrop.addEventListener('click', (e) => {
        if (typeof gearSheetClickHandler === 'function') gearSheetClickHandler(e);
      });
      // 原生手势下拉关闭（仅作用于顶部把手/标题栏，绝不干扰正文滚动）
      let dragStartY = 0;
      let dragDy = 0;
      let dragging = false;
      backdrop.addEventListener('touchstart', (e) => {
        if (!e.target.closest('.m-gear-sheet-top') || e.target.closest('button')) return;
        const t = e.touches?.[0];
        if (!t) return;
        dragging = true;
        dragStartY = t.clientY;
        dragDy = 0;
        const sh = backdrop.querySelector('.m-gear-sheet');
        if (sh) sh.style.transition = 'none';
      }, { passive: true });
      backdrop.addEventListener('touchmove', (e) => {
        if (!dragging) return;
        const t = e.touches?.[0];
        if (!t) return;
        dragDy = Math.max(0, t.clientY - dragStartY);
        const sh = backdrop.querySelector('.m-gear-sheet');
        if (sh) sh.style.transform = `translateY(${dragDy}px)`;
      }, { passive: true });
      const endDrag = () => {
        if (!dragging) return;
        dragging = false;
        const sh = backdrop.querySelector('.m-gear-sheet');
        if (dragDy > 68) {
          state.selectedWornSlot = null;
          state.selectedBagItemId = null;
          syncMobileGearSheetPortal('');
          renderBagTab();
        } else if (sh) {
          sh.style.transition = 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)';
          sh.style.transform = 'translateY(0)';
        }
        dragDy = 0;
      };
      backdrop.addEventListener('touchend', endDrag, { passive: true });
      backdrop.addEventListener('touchcancel', endDrag, { passive: true });
      document.body.appendChild(backdrop);
    }
    const wasOpen = backdrop.dataset.open === '1' && !backdrop.hidden;
    const prevBody = backdrop.querySelector('.m-gear-sheet-body');
    const prevScroll = prevBody ? prevBody.scrollTop : 0;
    const prevKey = backdrop.dataset.renderKey || '';
    if (prevKey !== innerHtml || !wasOpen) {
      backdrop.innerHTML = `<div class="m-gear-sheet ${wasOpen ? '' : 'is-entering'}" role="dialog" aria-modal="true" aria-label="装备详情与强化">${innerHtml}</div>`;
      backdrop.dataset.renderKey = innerHtml;
      const nextBody = backdrop.querySelector('.m-gear-sheet-body');
      if (nextBody && prevScroll > 0) nextBody.scrollTop = prevScroll;
    }
    backdrop.hidden = false;
    backdrop.dataset.open = '1';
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
      <div class="ink-card v2-raid-card" id="coop-raid-card">
        <div class="v-card-head">
          <span class="v-card-title">${uiIco('soul', 'gold', 'is-sm')}<span>山海协作秘境 · 五职配合本</span></span>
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
      </div>
    `;
  }

  function ensureMobileDualMapStyles() {
    if (document.getElementById('mobile-dual-map-styles')) return;
    const style = document.createElement('style');
    style.id = 'mobile-dual-map-styles';
    style.textContent = `
      .m-dual-map-card{margin:0 0 8px;padding:7px 9px;background:#f5efe3;border:1px solid rgba(43,107,92,.24);border-radius:8px;}
      .m-dual-map-head{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;font-size:11px;color:#4a443b;}
      .m-dual-map-head strong{font-size:12px;color:#23211e;}
      .m-dual-map-row{display:grid;grid-template-columns:1fr auto 1fr;align-items:stretch;gap:5px;}
      .m-dual-map-swap{display:flex;align-items:center;justify-content:center;font-size:12px;color:#2b6b5c;font-weight:800;padding:0 2px;}
      .m-dual-map-btn{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:6px 8px;border-radius:6px;border:1px solid rgba(38,36,33,.16);background:#fbf7ee;color:#2c2a26;cursor:pointer;text-align:left;}
      .m-dual-map-btn.is-active{border-color:#2b6b5c;background:#2b6b5c;color:#fbf7ee;}
      .m-dual-map-btn.is-locked{opacity:.72;}
      .m-dual-map-title{font-size:11.5px;font-weight:800;line-height:1.25;}
      .m-dual-map-tag{font-size:10px;opacity:.88;font-weight:600;}
      .m-dual-map-res{margin-top:5px;font-size:10.5px;color:#5a5449;line-height:1.35;}
    `;
    document.head.appendChild(style);
  }

  function getMobileWorldMapsMeta(w = state.world) {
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

  function resolveMobileAreaWorldMap(z, idx = 0) {
    if (z?.world_map === 'fishing_village' || z?.world_map === 'qingyun_world') {
      return z.world_map;
    }
    const reqStage = Number(z?.req_stage ?? z?.reqStage);
    if (Number.isFinite(reqStage)) {
      return reqStage >= 2 ? 'qingyun_world' : 'fishing_village';
    }
    const ring = Number(z?.ring || 0);
    if (ring === 1) return 'fishing_village';
    if (ring >= 3) return 'qingyun_world';
    return idx < 5 ? 'fishing_village' : 'qingyun_world';
  }

  async function switchMobileWorldMap(mapId) {
    const targetId = mapId === 'qingyun_world' ? 'qingyun_world' : 'fishing_village';
    const maps = getMobileWorldMapsMeta();
    const target = maps.find((m) => m.id === targetId);
    if (target && !target.unlocked) {
      playSwordChime('normal');
      toast(`需突破至筑基境方可渡往【${target.name || '青云仙镇'}】`, true);
      return;
    }
    const res = await doAction('world_map_switch', { map_id: targetId });
    if (res && res.ok === false) {
      if (res.error) toast(String(res.error), true);
      return;
    }
    playSwordChime('dash');
    toast(`已切换至【${target?.name || (targetId === 'qingyun_world' ? '青云仙镇' : '墨溪渔村')}】`);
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
      <div class="ink-card xx-card v2-cai-card" id="combat-ai-card">
        <div class="v-card-head">
          <span class="v-card-title">${uiIco('bolt', 'jade', 'is-sm')}<span>挂机策略 · 吃药与施法</span></span>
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
      </div>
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
      <div class="ink-card xx-card v2-maiden-card" id="maiden-event-card">
        <div class="v-card-head">
          <span class="v-card-title">${uiIco('tomb', 'red', 'is-sm')}<span>护城天女 · 兽潮</span></span>
          <span class="v-pill ${active ? 'is-red' : 'is-gold'}">${esc(phaseLabel)}${active ? ` · ${remMm}:${remSs}` : ''}</span>
        </div>

        <div class="v2-maiden-banner">
          <span>${esc(scheduleLabel)}</span>
          ${doubleExp ? '<span class="v2-maiden-double">双倍修为生效中 ×2</span>' : (active ? `<span class="v2-maiden-timer">余 ${remMm}:${remSs}</span>` : '')}
        </div>

        ${!active && phase === 'idle' ? `
          <button type="button" class="btn-ink btn-xs is-primary" style="width:100%;" data-maiden-drill="1">开启10分钟演武兽潮</button>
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
            <button type="button" class="btn-ink btn-xs is-primary" data-maiden-strike="1" ${active ? '' : 'disabled'}>御剑击退兽潮</button>
            ${(!boss || (!boss.defeated && phase === 'wave')) ? `
              <button type="button" class="btn-ink btn-xs" data-maiden-summon-boss="1" ${active ? '' : 'disabled'}>提前引出世界Boss</button>
            ` : `
              <button type="button" class="btn-ink btn-xs ${baseClaimed ? '' : 'is-primary'}" data-maiden-claim-base="1" ${baseClaimed ? 'disabled' : ''}>${baseClaimed ? '已领基础守城赏' : '领取基础守城赏'}</button>
            `}
            ${(!boss || (!boss.defeated && phase === 'wave')) ? `
              <button type="button" class="btn-ink btn-xs ${baseClaimed ? '' : 'is-primary'}" data-maiden-claim-base="1" ${baseClaimed ? 'disabled' : ''}>${baseClaimed ? '已领基础守城赏' : '领取基础守城赏'}</button>
            ` : ''}
            <button type="button" class="btn-ink btn-xs ${(chestsAvail > 0 && chestsPicked < chestsMax) ? 'is-primary' : ''}" data-maiden-chest="1" ${(chestsAvail > 0 && chestsPicked < chestsMax) ? '' : 'disabled'}>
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
      </div>
    `;
  }

  function renderAdventureTab() {
    ensureMobileDualMapStyles();
    const pane = $('#pane-adventure');
    const w = state.world;
    if (!pane || !w) return;
    if (document.activeElement?.classList?.contains('v2-raid-mate-sel')) return;
    if (document.activeElement?.id === 'm-squad-join-code') return;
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
      setPaneHtmlIfChanged('adventure', pane, root.SongUiV2.renderAdventureHubHtml(w, false));
      return;
    }
    if (hubView === 'maiden') {
      setPaneHtmlIfChanged('adventure', pane, `${advBackBarHtml}
        <div class="ink-card xx-card" style="text-align:center;padding:24px 14px;">
          <strong style="display:block;font-size:14px;margin-bottom:8px;">守护天女 · 暂未开放</strong>
          <div class="xx-muted-tip" style="line-height:1.6;">
            青云仙镇四门实景兽潮御敌与护城天女玩法正在精修打磨中，敬请期待后续版本开启！
          </div>
        </div>`);
      return;
    }
    if (hubView === 'coop_raid') {
      setPaneHtmlIfChanged('adventure', pane, `${advBackBarHtml}${renderCoopRaidCardHtml(w)}`);
      return;
    }
    const curArea = String(w.zone?.area || '');
    const ab = readAbility();
    const tomb = w.sword_tomb || {};
    const bosses = Array.isArray(tomb.bosses) ? tomb.bosses : [];
    const activeBattle = tomb.active_battle || null;
    const tierNames = ['凡品', '良品', '珍品', '宝品', '仙品'];
    const party = w.party || { count: 1, max: 5, allies: [], roster: [], tags: [], squad_power: 0, offline_bonus_pct: 0 };
    const allies = Array.isArray(party.allies) ? party.allies : [];
    const roster = Array.isArray(party.roster) ? party.roster : [];
    const selfSpec = w.class_talent?.current || null;
    const emptySlots = Math.max(0, 4 - allies.length);
    const partyPower = Number(party.squad_power || ab.power);
    const areaList = (Array.isArray(w.zone?.areas) && w.zone.areas.length) ? w.zone.areas : XIANXIA_AREAS;

    const mobileMaps = getMobileWorldMapsMeta(w);
    const activeWorldMapId = String(w.zone?.world_map || 'fishing_village') === 'qingyun_world'
      ? 'qingyun_world'
      : 'fishing_village';
    const activeWorldMapObj = mobileMaps.find((m) => m.id === activeWorldMapId) || mobileMaps[0];
    const mapFilteredAreas = areaList.filter((z, idx) => resolveMobileAreaWorldMap(z, idx) === activeWorldMapId);
    const activeMapAreaPool = mapFilteredAreas.length ? mapFilteredAreas : areaList;

    const unlockedAreas = activeMapAreaPool.filter((z) => z.unlocked !== false);
    const nextLockedArea = activeMapAreaPool.find((z) => z.unlocked === false) || null;
    const visibleAreas = nextLockedArea ? [...unlockedAreas, nextLockedArea] : unlockedAreas;

    const mFish = mobileMaps.find((m) => m.id === 'fishing_village') || mobileMaps[0];
    const mQing = mobileMaps.find((m) => m.id === 'qingyun_world') || mobileMaps[1];
    const mobileDualMapHtml = `
      <div class="m-dual-map-card" role="group" aria-label="双界地图切换">
        <div class="m-dual-map-head">
          <strong>双界地图</strong>
          <span>当前：${esc(activeWorldMapObj?.name || '墨溪渔村')}</span>
        </div>
        <div class="m-dual-map-row">
          <button type="button"
            class="m-dual-map-btn ${activeWorldMapId === mFish.id ? 'is-active' : ''} ${mFish.unlocked ? '' : 'is-locked'}"
            data-mobile-world-map-switch="${esc(mFish.id)}">
            <span class="m-dual-map-title">${esc(mFish.name)}</span>
            <span class="m-dual-map-tag">[${esc(mFish.subtitle)}]</span>
          </button>
          <span class="m-dual-map-swap" aria-hidden="true">⇄</span>
          <button type="button"
            class="m-dual-map-btn ${activeWorldMapId === mQing.id ? 'is-active' : ''} ${mQing.unlocked ? '' : 'is-locked'}"
            data-mobile-world-map-switch="${esc(mQing.id)}">
            <span class="m-dual-map-title">${esc(mQing.name)}</span>
            <span class="m-dual-map-tag">${mQing.unlocked ? `[${esc(mQing.subtitle)}]` : '[筑基解锁]'}</span>
          </button>
        </div>
        <div class="m-dual-map-res">特产资源：${esc(activeWorldMapObj?.resource_summary || activeWorldMapObj?.desc || '')}</div>
      </div>
    `;

    const codex = w.codex || null;
    const cxUnlocked = Number(codex?.unlocked_count || 0);
    const cxTotal = Math.max(1, Number(codex?.total_count || 32));
    const cxPct = Math.min(100, Math.round((cxUnlocked / cxTotal) * 100));
    const cxBonus = Number(codex?.bonus_pct || 0);
    const cxClaimable = (Array.isArray(codex?.milestones) ? codex.milestones : []).filter((m) => m.unlocked && !m.claimed).length;

    const advCharges = Number(w.adventures?.charges || 0);
    const advMax = Number(w.adventures?.max_charges || 5);
    const advDone = Number(w.adventures?.done || 0);
    const idle = w.idle_combat || w.zone?.idle_reward || null;
    const idleExp = Number(idle?.exp || 0);
    const idleMins = Number(idle?.minutes || 0);
    const tombCleared = Number(tomb.cleared || 0);
    const tombTotal = Math.max(5, Number(tomb.total || 5));

    const extraAdventureHtml = `
      ${codex ? `
        <div class="cult-extra-block">
          <div class="v-prog-wrap" style="margin-bottom:6px;">
            <div class="v-prog-meta">
              <span>${uiIco('adventure', 'gold', 'is-sm')}山海图鉴 · 攻血+${cxBonus}%</span>
              <b class="num-gold">${cxUnlocked}/${cxTotal}</b>
            </div>
            <div class="v-prog-bar"><div class="v-prog-fill is-gold" style="width:${cxPct}%"></div></div>
          </div>
          <button type="button" class="btn-ink btn-xs ${cxClaimable > 0 ? 'is-primary' : ''}" style="width:100%;" data-open-codex="1">
            打开图鉴${cxClaimable > 0 ? ` (${cxClaimable}可领)` : ''}
          </button>
        </div>
      ` : ''}

      <div class="cult-extra-block">
        <div class="v-card-head" style="margin-bottom:7px;padding-bottom:5px;">
          <span class="v-card-title">${uiIco('soul', 'jade', 'is-sm')}<span>五人剑阵 (${party.count || 1}/${party.max || 5})</span></span>
          <span class="v-pill is-gold">总战 ${fmtNum(partyPower)}</span>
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
        <div class="btn-row" style="margin-top:0;margin-bottom:7px;">
          <button type="button" class="btn-ink btn-xs is-primary" data-party-trinity="1">一键三才阵</button>
          <button type="button" class="btn-ink btn-xs" data-party-offline="1">离线${idleExp > 0 ? ` +${fmtNum(idleExp)}` : (idleMins > 0 ? ` ${idleMins}分` : ` +${party.offline_bonus_pct || 0}%`)}</button>
        </div>
        ${roster.length ? `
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
                  ? `<button type="button" class="btn-ink btn-xs" data-party-kick="${esc(r.id)}">离队</button>`
                  : `<button type="button" class="btn-ink btn-xs is-primary" data-party-recruit="${esc(r.id)}" ${allies.length >= 4 ? 'disabled' : ''}>入队</button>`}
              </div>
            `;
            }).join('')}
          </div>
        ` : ''}
      </div>
    `;

    const unlocks = readUnlocks();
    const squadUnlocked = unlocks.all_unlocked || unlocks.squad;
    const advUnlocked = unlocks.all_unlocked || unlocks.advanced;
    const tombUnlocked = unlocks.all_unlocked || unlocks.sword_tomb;
    const spiritRealmsUnlocked = unlocks.all_unlocked || unlocks.spirit_realms;
    const squadIdle = w.squad_idle || {};
    const squadActive = isSquadActive(w);
    const advMode = state.adventureMode || (squadActive ? 'squad' : 'solo');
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
          <strong class="sq-form-title">${uiIco('array_juling', 'jade', 'is-sm')}<span>团队阵法</span></strong>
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
                aria-pressed="${isSel ? 'true' : 'false'}">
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
    const spiritRealmIco = root.InkIcons?.uiSvg?.('spirit_realm', 'jade') || uiIco('adventure', 'jade');

    const spiritRealmsCardHtml = `
      <!-- 卡：山海灵境 · 秘境寻图（Scheme A） -->
      <div class="ink-card spirit-realms-card" id="spirit-realms-card">
        <div class="v-card-head">
          <span class="v-card-title"><span class="v-ico" aria-hidden="true">${spiritRealmIco}</span><span>山海灵境</span></span>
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
                  <button type="button" class="btn-ink btn-xs ${disabled ? '' : 'is-primary'} sr-go-btn" data-spirit-realm-id="${esc(sr.id)}" data-spirit-realm-name="${esc(sr.name)}" ${disabled ? 'disabled' : ''}>
                    ${sr.cooldown_sec > 0 ? `调息 ${sr.cooldown_sec}s` : !sr.can_challenge ? `需战 ${fmtNum(sr.min_power)}` : '挑战'}
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    const resolveAreaRingMeta = (z) => {
      const r = Number(z?.ring || 0);
      if (r === 1) return { label: '近城内环', cls: 'is-ring-1' };
      if (r === 2) return { label: '中环历练', cls: 'is-ring-2' };
      if (r === 3) return { label: '外环绝域', cls: 'is-ring-3' };
      return null;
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
            <span>⚔️ 野外组队仅限玩家自行结队，无系统助战</span>
            <button type="button" class="btn-ink btn-xs" data-adv-hub-enter="coop_raid">协作秘境助战 ›</button>
          </div>

          <div class="squad-room-bar">
            <div class="squad-room-left">
              <span class="squad-room-code">口令 #${esc(roomCode)}</span>
              <button type="button" class="squad-copy-btn" data-copy-room="${esc(roomCode)}">复制</button>
              <button type="button" class="squad-copy-btn" data-squad-create="1">新建</button>
              ${squadActive ? `<button type="button" class="squad-copy-btn" data-squad-leave="1">离队</button>` : ''}
            </div>
            <span class="v-pill ${squadBonusPct > 0 ? 'is-jade' : ''}">${squadBonusPct > 0 ? `+${squadBonusPct}%修` : '2人+10%'}</span>
          </div>

          <div class="real-squad-join-bar">
            <input type="text" id="m-squad-join-code" maxlength="12" placeholder="输入同道剑队口令（如：青云-XXXX）">
            <button type="button" class="btn-ink btn-xs is-primary" data-squad-join-input="1">加入</button>
          </div>

          <div class="real-squad-slots" aria-label="真实玩家五人剑队席位">
            ${realSquadDisplayMembers.map((m) => `
              <div class="real-squad-slot ${m.is_self ? 'is-self' : ''}">
                <strong>${m.is_leader ? '👑' : ''}${esc(String(m.name || '道友').slice(0, 4))}</strong>
                <small>${esc(String(m.realm || '').replace(/境·/, ''))}</small>
                <small>${m.is_self ? '本尊' : `战${fmtNum(m.power || 0)}`}</small>
              </div>
            `).join('')}
            ${Array.from({ length: realSquadEmptyCnt }, () => `
              <div class="real-squad-slot is-empty">
                <strong>+ 虚位</strong>
                <small>待玩家</small>
                <small>无助战</small>
              </div>
            `).join('')}
          </div>

          ${squadOpenRooms.filter((rm) => !rm.is_mine).length ? `
            <div class="real-squad-rooms" aria-label="全服公开玩家剑队">
              ${squadOpenRooms.filter((rm) => !rm.is_mine).slice(0, 4).map((rm) => `
                <div class="real-squad-room-row">
                  <div class="real-squad-room-meta">
                    <strong>#${esc(rm.room_code)} · ${esc(rm.leader_name)} (${rm.member_count}/${rm.max_members})</strong>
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
            ${unlockedAreas.map((z, idx) => {
              const dispName = loreText(z.name || String(z.id || '').replace(/^\d+:/, ''));
              const dispMap = loreText(z.map || dispName);
              const mobRealm = resolveAreaMobRealm(z, idx);
              const ringMeta = resolveAreaRingMeta(z);
              const expRate = Number(z.exp || 0);
              const isSel = String(z.id) === String(defaultSquadArea);
              const drop = resolveAreaGearDrop(z, idx);
              return `
                <button type="button" class="squad-area-chip ${isSel ? 'is-selected' : ''}" data-squad-area="${esc(z.id)}" data-squad-name="${esc(dispName)}" aria-pressed="${isSel ? 'true' : 'false'}">
                  <div class="squad-area-chip-top">
                    <span class="squad-area-chip-name">${esc(dispMap)}</span>
                    <span class="squad-area-chip-exp">${expRate > 0 ? `+${fmtNum(Math.round(expRate * (1 + squadBonusPct / 100)))}修` : `阶${idx + 1}`}</span>
                  </div>
                  <div class="squad-area-chip-mob">${ringMeta ? `<span class="area-ring-tag ${ringMeta.cls}">${esc(ringMeta.label)}</span> ` : ''}${esc(dispName)}${mobRealm ? ` · ${esc(mobRealm)}` : ''}</div>
                  <div class="area-set-drop" style="--set-color:${esc(drop.color)};">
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
            const dispMap = loreText(z.map || '秘境');
            const mobRealm = resolveAreaMobRealm(z, idx);
            const lvNum = typeof z.lv === 'number' ? z.lv : 0;
            const recPower = Number(z.rec_power || (lvNum > 0 ? lvNum * 120 : 0));
            const expRate = Number(z.exp || 0);
            const unlocked = z.unlocked !== false;
            const schedHunt = w.xx?.schedule?.mode === 'hunt' && w.xx?.schedule?.target_id === z.id;
            const active = !activeBattle && (schedHunt || (curArea === z.id && w.zone?.hunting)) && !squadActive;
            const pv = (w.xx?.combat?.area_previews && w.xx.combat.area_previews[z.id]) || null;
            const riskLbl = pv ? String(pv.risk_level || '稳妥') : (unlocked ? '稳妥' : '未解');
            const riskCls = riskLbl === '凶险' ? 'is-red' : riskLbl === '可控' ? 'is-gold' : 'is-jade';
            const artSvg = root.SongUiV2?.regionLandscapeSvg ? root.SongUiV2.regionLandscapeSvg(idx) : '';
            const rateTxt = pv ? `+${fmtNum(pv.exp_per_hr)}修/时` : (expRate > 0 ? `+${fmtNum(expRate)}修` : (recPower > 0 ? `战${fmtNum(recPower)}` : ''));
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
                  <span class="v2-region-rate">${esc(rateTxt)}</span>
                  <button type="button" class="btn-ink btn-xs ${!unlocked ? '' : active ? '' : 'is-primary'}" data-go-area="${esc(z.id)}" data-go-name="${esc(dispName)}" ${unlocked ? '' : 'disabled'}>${!unlocked ? '未解' : active ? '狩猎中' : '前往'}</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;

    // 战斗心法与丹毒控制卡（V2：默认折叠为单行宋刻条，点击「调心 ▾」展开全部阈值）
    const cb = w.xx?.combat || {};
    const mind = cb.mind || { preset: 'balanced', strategy: 'combo', hp_pill_pct: 35, mp_pill_pct: 30, rest_hp_pct: 65, retreat_hp_pct: 20 };
    const hpCur = Number(cb.hp ?? ab.hp ?? 100);
    const hpMax = Math.max(1, Number(cb.max_hp ?? ab.maxHp ?? 100));
    const mpCur = Number(cb.mp ?? 50);
    const mpMax = Math.max(1, Number(cb.max_mp ?? 50));
    const poisonVal = Number(cb.dan_poison ?? 0);
    const poisonState = String(cb.dan_poison_state || '清澄');
    const poisonCls = poisonVal >= 100 ? 'is-red' : poisonVal >= 60 ? 'is-gold' : 'is-jade';
    const presetLabelMap = { steady: '稳剑守元', balanced: '衡道均衡', frugal: '省丹苦修' };
    const mindOpen = Boolean(state.advMindOpen);

    const mindCardHtml = `
      <div class="ink-card xx-card xx-mind-card" id="adv-mind-card" style="padding:8px 10px;">
        <button type="button" class="v2-mind-bar" data-v2-mind-toggle="1" aria-expanded="${mindOpen ? 'true' : 'false'}">
          <span class="v2-mind-bar-l">
            ${uiIco('shield', 'jade', 'is-sm')}
            <strong>御剑心法 · ${esc(presetLabelMap[mind.preset] || '衡道均衡')}</strong>
          </span>
          <span class="v2-mind-bar-chev">${mindOpen ? '收起 ▴' : '调心 ▾'}</span>
        </button>
        ${mindOpen ? `
          <div class="v2-mind-drawer">
            <div class="xx-vitals-row">
              <div class="xx-vital-item">
                <span>气血 <b>${fmtNum(hpCur)}/${fmtNum(hpMax)}</b></span>
                <div class="v-prog-bar"><div class="v-prog-fill is-red" style="width:${Math.min(100, Math.round((hpCur / hpMax) * 100))}%"></div></div>
              </div>
              <div class="xx-vital-item">
                <span>灵力 <b>${fmtNum(mpCur)}/${fmtNum(mpMax)}</b></span>
                <div class="v-prog-bar"><div class="v-prog-fill is-jade" style="width:${Math.min(100, Math.round((mpCur / mpMax) * 100))}%"></div></div>
              </div>
            </div>
            <div class="xx-mind-pills-row">
              <span class="xx-mind-lbl">心法</span>
              <div class="xx-mind-pills" role="group" aria-label="御剑心法预设">
                ${[
                  { id: 'steady', label: '稳剑守元' },
                  { id: 'balanced', label: '衡道均衡' },
                  { id: 'frugal', label: '省丹苦修' },
                ].map((p) => `<button type="button" class="xx-filter-chip ${mind.preset === p.id ? 'is-active' : ''}" data-xx-mind-preset="${p.id}">${p.label}</button>`).join('')}
              </div>
            </div>
            <div class="xx-mind-pills-row">
              <span class="xx-mind-lbl">剑策</span>
              <div class="xx-mind-pills" role="group" aria-label="飞剑出招策略">
                ${[
                  { id: 'combo', label: '相生连斩' },
                  { id: 'primary', label: '主脉专精' },
                  { id: 'sustain', label: '护体续航' },
                ].map((s) => `<button type="button" class="xx-filter-chip ${mind.strategy === s.id ? 'is-active' : ''}" data-xx-mind-strategy="${s.id}">${s.label}</button>`).join('')}
              </div>
            </div>
            <div class="xx-mind-thresh-grid">
              <label class="xx-thresh-cell">
                <span>血药&lt;</span>
                <select data-xx-mind-field="hp_pill_pct" aria-label="气血吃药阈值">
                  ${[15, 22, 30, 35, 45, 50, 60].map((n) => `<option value="${n}" ${Number(mind.hp_pill_pct) === n ? 'selected' : ''}>${n}%</option>`).join('')}
                </select>
              </label>
              <label class="xx-thresh-cell">
                <span>意药&lt;</span>
                <select data-xx-mind-field="mp_pill_pct" aria-label="灵力吃药阈值">
                  ${[10, 15, 20, 30, 40, 50].map((n) => `<option value="${n}" ${Number(mind.mp_pill_pct) === n ? 'selected' : ''}>${n}%</option>`).join('')}
                </select>
              </label>
              <label class="xx-thresh-cell">
                <span>休整&lt;</span>
                <select data-xx-mind-field="rest_hp_pct" aria-label="休整气血阈值">
                  ${[45, 55, 65, 75, 85].map((n) => `<option value="${n}" ${Number(mind.rest_hp_pct) === n ? 'selected' : ''}>${n}%</option>`).join('')}
                </select>
              </label>
              <label class="xx-thresh-cell">
                <span>撤退&lt;</span>
                <select data-xx-mind-field="retreat_hp_pct" aria-label="撤退气血阈值">
                  ${[10, 15, 20, 25, 30, 40].map((n) => `<option value="${n}" ${Number(mind.retreat_hp_pct) === n ? 'selected' : ''}>${n}%</option>`).join('')}
                </select>
              </label>
            </div>
          </div>
        ` : ''}
      </div>
    `;

    // 将未解锁的后期玩法折叠为单行预告（零锁墙轰炸）
    const lockedNames = [];
    if (!spiritRealmsUnlocked) lockedNames.push('山海灵境');
    if (!tombUnlocked) lockedNames.push('剑冢妖王');
    if (!advUnlocked) lockedNames.push('无尽试炼');
    const lockedTeaserHtml = lockedNames.length ? `
      <div class="feat-locked-strip xx-locked-teaser" role="button" tabindex="0" data-locked-feat="${!tombUnlocked ? 'sword_tomb' : (!spiritRealmsUnlocked ? 'spirit_realms' : 'advanced')}">
        <span class="feat-lock-tag">高阶</span>
        <span class="feat-locked-txt"><strong>${esc(lockedNames.join(' · '))}</strong> — 随境界突破渐次开启</span>
      </div>
    ` : '';

    // 顶层子页与九宫格严格一一对应
    const advSeg = (hubView === 'commission' || hubView === 'codex') ? hubView : 'hunt';
    state.advSeg = advSeg;

    const comm = w.xx?.commissions || { activity: 0, max_activity: 90, wh_extra_slots: 0, items: [], chests: [] };
    const commItems = Array.isArray(comm.items) ? comm.items : [];
    const commChests = Array.isArray(comm.chests) ? comm.chests : [];
    const commClaimableCnt = commItems.filter((c) => c.can_claim).length + commChests.filter((ch) => ch.can_claim).length;

    const xxCodex = w.xx?.codex || {
      items: [], mobs: [], spells: [],
      counts: { items: 0, items_total: 1, mobs: 0, mobs_total: 15, spells: 0, spells_total: 55 },
      gather_speed_pct: 0, alchemy_bonus_pct: 0, mob_dmg_pct: 0,
    };

    let advBodyHtml = '';
    if (advSeg === 'commission') {
      const actVal = Number(comm.activity || 0);
      const actMax = Math.max(90, Number(comm.max_activity || 90));
      const actPct = Math.max(0, Math.min(100, Math.round((actVal / actMax) * 100)));
      advBodyHtml = `
        <!-- 青云剑令 · 今日活跃与剑匣 -->
        <div class="ink-card xx-card" id="adv-comm-chests-card">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('adventure', 'gold', 'is-sm')}<span>青云剑令 · 活跃 ${actVal}/${actMax}</span></span>
            <button type="button" class="btn-ink btn-xs is-primary" data-go-market-tab="upgrade">去交易行 ›</button>
          </div>
          <div class="v-prog-bar" style="margin-bottom:8px;">
            <div class="v-prog-fill is-gold" style="width:${actPct}%"></div>
          </div>
          <div class="xx-chest-grid">
            ${commChests.map((ch) => {
              const st = ch.claimed ? 'claimed' : (ch.can_claim ? 'ready' : 'locked');
              const chestSvg = root.SongUiV2?.chestSvg ? root.SongUiV2.chestSvg(st) : '';
              return `
                <button type="button" class="xx-chest-btn ${ch.claimed ? 'is-claimed' : ch.can_claim ? 'is-ready' : ''}" data-xx-chest-at="${ch.at}" ${ch.can_claim ? '' : 'disabled'}>
                  ${chestSvg}
                  <span class="xx-chest-at">${ch.at} 活跃</span>
                  <strong class="xx-chest-state">${ch.claimed ? '已启匣' : ch.can_claim ? '点击开启' : '未达成'}</strong>
                  <small class="xx-chest-rew">${esc(ch.reward_text || '')}</small>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <!-- 今日 4 项剑令委托 -->
        <div class="ink-card xx-card" id="adv-comm-list-card">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('check', 'jade', 'is-sm')}<span>每日青云委托</span></span>
            <span class="v-pill">${commItems.filter((c) => c.claimed).length}/${commItems.length || 4} 已领</span>
          </div>
          <div class="xx-comm-list">
            ${commItems.map((c) => {
              const pPct = Math.max(0, Math.min(100, Math.round((Number(c.current || 0) / Math.max(1, Number(c.target || 1))) * 100)));
              return `
                <div class="xx-comm-row ${c.claimed ? 'is-claimed' : c.can_claim ? 'is-ready' : ''}">
                  <div class="xx-comm-info">
                    <div class="xx-comm-top">
                      <strong>${esc(c.title)}</strong>
                      <span class="xx-comm-prog">${c.current}/${c.target}</span>
                    </div>
                    <div class="xx-comm-desc">${esc(c.desc)} · 活跃+${c.activity} · 金+${fmtNum(c.gold)}</div>
                    <div class="v-prog-bar" style="margin-top:4px;"><div class="v-prog-fill ${c.done ? 'is-jade' : 'is-gold'}" style="width:${pPct}%"></div></div>
                  </div>
                  <button type="button" class="btn-ink btn-xs ${c.can_claim ? 'is-primary' : ''}" data-xx-comm-id="${esc(c.id)}" ${c.can_claim ? '' : 'disabled'}>
                    ${c.claimed ? '已领' : c.can_claim ? '领赏' : '待成'}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    } else if (advSeg === 'codex') {
      const cnts = xxCodex.counts || {};
      const itemCnt = Number(cnts.items || 0);
      const itemTot = Math.max(1, Number(cnts.items_total || 1));
      const mobCnt = Number(cnts.mobs || 0);
      const mobTot = Math.max(1, Number(cnts.mobs_total || 15));
      const spCnt = Number(cnts.spells || 0);
      const spTot = Math.max(1, Number(cnts.spells_total || 55));
      const mobBadges = Array.isArray(xxCodex.mobs) ? xxCodex.mobs : [];
      const mobNameById = Object.assign({}, xxCodex.mob_names || {});
      const spellCatalog = Array.isArray(w.xx?.sword_elements?.spells_catalog) ? w.xx.sword_elements.spells_catalog : [];
      const spellNameById = Object.assign(
        Object.fromEntries(spellCatalog.map((s) => [s.id, s.name])),
        xxCodex.spell_names || {},
      );
      const spellBadges = Array.isArray(xxCodex.spells) ? xxCodex.spells : [];
      const itemNameById = Object.assign({}, xxCodex.item_names || {});
      for (const it of [...(w.xx?.inventory?.items || []), ...(w.xx?.warehouse?.items || [])]) {
        if (it?.item_id && !itemNameById[it.item_id]) itemNameById[it.item_id] = it.name;
      }
      for (const n of (w.xx?.gather_nodes || [])) {
        if (n?.item_id && !itemNameById[n.item_id]) itemNameById[n.item_id] = n.item_name || n.name;
      }
      for (const r of (w.xx?.craft_recipes || [])) {
        if (r?.output_id && !itemNameById[r.output_id]) itemNameById[r.output_id] = String(r.name || '').replace(/^(炼制|熔炼|锻造|烹制|绘制)/, '');
      }
      const itemBadges = Array.isArray(xxCodex.items) ? xxCodex.items : [];

      advBodyHtml = `
        <!-- 山海剑藏录 · 永久精通加成 -->
        <div class="ink-card xx-card" id="adv-codex-mastery-card">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('adventure', 'jade', 'is-sm')}<span>山海剑藏录 · 永久精通</span></span>
            ${codex ? `<button type="button" class="btn-ink btn-xs ${cxClaimable > 0 ? 'is-primary' : ''}" data-open-codex="1">详录${cxClaimable > 0 ? `(${cxClaimable})` : ''}</button>` : ''}
          </div>
          <div class="xx-codex-bonus-grid">
            <div class="xx-codex-kpi">
              <small>采掘速度</small>
              <b class="num-jade">+${Number(xxCodex.gather_speed_pct || 0).toFixed(1).replace(/\.0$/, '')}%</b>
            </div>
            <div class="xx-codex-kpi">
              <small>炼丹成率</small>
              <b class="num-gold">+${Number(xxCodex.alchemy_bonus_pct || 0).toFixed(1).replace(/\.0$/, '')}%</b>
            </div>
            <div class="xx-codex-kpi">
              <small>对妖伤害</small>
              <b class="num-red">+${Number(xxCodex.mob_dmg_pct || 0).toFixed(1).replace(/\.0$/, '')}%</b>
            </div>
          </div>
          <div class="xx-codex-bars">
            <div class="xx-codex-bar-row">
              <span>灵材丹膳 <b>${itemCnt}/${itemTot}</b></span>
              <div class="v-prog-bar"><div class="v-prog-fill is-jade" style="width:${Math.min(100, Math.round((itemCnt / itemTot) * 100))}%"></div></div>
            </div>
            <div class="xx-codex-bar-row">
              <span>山海异兽 <b>${mobCnt}/${mobTot}</b></span>
              <div class="v-prog-bar"><div class="v-prog-fill is-red" style="width:${Math.min(100, Math.round((mobCnt / mobTot) * 100))}%"></div></div>
            </div>
            <div class="xx-codex-bar-row">
              <span>飞剑剑诀 <b>${spCnt}/${spTot}</b></span>
              <div class="v-prog-bar"><div class="v-prog-fill is-gold" style="width:${Math.min(100, Math.round((spCnt / spTot) * 100))}%"></div></div>
            </div>
          </div>
        </div>

        <!-- 已收录剑藏徽章 -->
        <div class="ink-card xx-card" id="adv-codex-badges-card">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('map', 'gold', 'is-sm')}<span>异兽录 (${mobBadges.length}/${mobTot})</span></span>
            <span class="v-pill is-red">每类 +1% 对妖伤</span>
          </div>
          <div class="xx-badge-grid">
            ${mobBadges.length
              ? mobBadges.map((mid) => `<span class="xx-codex-chip is-mob">${esc(mobNameById[mid] || loreText(String(mid).replace(/^\d+:/, '')))}</span>`).join('')
              : '<span class="xx-muted-tip">出城斩妖后自动拓印异兽名录。</span>'}
          </div>
        </div>

        <div class="ink-card xx-card">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('bolt', 'jade', 'is-sm')}<span>剑诀藏 (${spellBadges.length}/${spTot})</span></span>
            <span class="v-pill is-gold">五行飞剑</span>
          </div>
          <div class="xx-badge-grid">
            ${spellBadges.length
              ? spellBadges.slice(0, 24).map((sid) => `<span class="xx-codex-chip is-spell">${esc(spellNameById[sid] || sid)}</span>`).join('')
              : '<span class="xx-muted-tip">觉醒本命剑脉并研习剑诀后自动收录。</span>'}
          </div>
        </div>

        <div class="ink-card xx-card">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('craft', 'ink', 'is-sm')}<span>灵材丹膳藏 (${itemBadges.length}/${itemTot})</span></span>
            <span class="v-pill is-jade">采掘/炼丹加成</span>
          </div>
          <div class="xx-badge-grid">
            ${itemBadges.length
              ? itemBadges.slice(0, 30).map((iid) => `<span class="xx-codex-chip">${esc(itemNameById[iid] || iid)}</span>`).join('')
              : '<span class="xx-muted-tip">洞府采掘、炼丹与烹膳所得自动收录。</span>'}
          </div>
        </div>
      `;
    } else if (hubView === 'tomb') {
      const tPoolM = tomb.tomb_tokens || null;
      const tombRewMax = Number(tPoolM?.max_tokens ?? tomb.daily_reward_max ?? 9);
      const tombRewLeft = tPoolM ? Number(tPoolM.tokens ?? 0) : Math.max(0, tombRewMax - Number(tomb.daily_reward_used ?? 0));
      const trialActiveM = Boolean(w.endless_trial?.active);
      advBodyHtml = `
        <div class="ink-card adv-dungeon-card">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('tomb', 'red')}<span>剑冢妖王</span></span>
            <span class="v-pill ${tombRewLeft > 0 ? 'is-jade' : 'is-gold'}">战令 ${tombRewLeft}/${tombRewMax}</span>
          </div>
          ${trialActiveM ? `
            <div class="boss-king-core-box" style="margin:0 0 8px;display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;border-color:rgba(168,50,38,0.45);background:rgba(168,50,38,0.08);color:#7c1f17;">
              <span>⚔️ 正处于「无尽试炼」独立战线，不可同时挑战妖王</span>
              <span style="display:inline-flex;gap:5px;">
                <button type="button" class="btn-ink btn-xs is-primary" data-return-battle="1">切回试炼</button>
                <button type="button" class="btn-ink btn-xs" data-finish-trial="1">结束试炼</button>
              </span>
            </div>
          ` : ''}
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--ink-2);margin-bottom:6px;">
            <span>封印 ${tombCleared}/${tombTotal}重 · 8h回1令(3日囤9)</span>
            <span class="v-pill is-red">剑攻 +${tomb.atk_bonus_pct || 0}%</span>
          </div>
          ${tombRewLeft <= 0 ? `<div class="xx-muted-tip" style="color:#7a4b16;margin-bottom:6px;">战令暂空（每8h自动回1令，最多囤${tombRewMax}枚），当前挑战仅作试剑历练与破重。</div>` : ''}
          <div class="v-stepper steps-5">
            ${Array.from({ length: 5 }, (_, idx) => {
              const layer = idx + 1;
              const done = layer <= tombCleared;
              const cur = layer === tombCleared + 1;
              return `<div class="v-step ${done ? 'is-done' : cur ? 'is-cur' : ''}"><strong>${layer}重</strong><small>${done ? '已破' : cur ? '封印' : '未启'}</small></div>`;
            }).join('')}
          </div>
          <div class="tomb-list">
            ${bosses.map((b) => {
              const isFighting = Boolean(activeBattle && activeBattle.boss_id === b.id);
              const otherBossBusy = Boolean(activeBattle && activeBattle.boss_id !== b.id);
              const blockedByOther = trialActiveM || otherBossBusy;
              const isNext = b.unlocked && !b.cleared;
              const canFight = isFighting || (b.unlocked && b.lv_ok && !blockedByOther);
              const stateCls = b.cleared ? 'is-cleared' : isNext ? 'is-next' : 'is-locked';
              const lootTierTxt = tierNames[Math.min(4, Number(b.guaranteed_tier || 2))] || '珍品';
              const reqP = Math.max(1, Number(b.rec_power || 1));
              const ratioPct = Math.min(100, Math.round((ab.power / reqP) * 100));
              const bossRealmTxt = getBossRealmName(b);
              const bossCmp = getBossRealmCompare(b, getCurrentRealmStage(), false);
              const btnLabel = isFighting
                ? '切回战场'
                : trialActiveM
                  ? '试炼中'
                  : otherBossBusy
                    ? `第${activeBattle.layer}重激战`
                    : !b.unlocked
                      ? '未解'
                      : !b.lv_ok
                        ? `Lv.${b.req_lv}`
                        : '挑战妖王';
              return `
                <div class="v-boss-card ${stateCls}">
                  <div class="v-boss-top">
                    <div class="v-boss-ava is-sumie-svg">${bossPortraitSvg(b.name)}</div>
                    <div class="v-boss-info">
                      <div class="v-boss-head">
                        <strong>${b.layer}重 · ${esc(b.name)}</strong>
                        ${b.cleared ? `<span class="v-pill is-jade">×${b.kills || 1}</span>` : isNext ? `<span class="v-pill is-red">首通</span>` : ''}
                      </div>
                      <div class="v-boss-realm-row">
                        ${bossRealmTxt ? `<span class="boss-realm-chip">${esc(bossRealmTxt)}</span>` : ''}
                        <span class="boss-cmp-pill ${bossCmp.cls}">${esc(bossCmp.label)}</span>
                        ${b.true_form_name ? `<span class="boss-true-form-pill">半血真身·${esc(b.true_form_name)}</span>` : ''}
                      </div>
                      <div class="v-boss-chips">
                        <span class="tomb-chip">血 ${fmtNum(b.hp)}</span>
                        <span class="tomb-chip">${b.time_limit || 90}s</span>
                        <span class="tomb-chip is-red">${lootTierTxt}+</span>
                        <span class="tomb-chip is-gold">战 ${fmtNum(ab.power)}/${fmtNum(reqP)}</span>
                      </div>
                    </div>
                    <button type="button" class="btn-ink btn-xs ${isFighting || canFight ? 'is-primary' : ''}" data-boss-id="${esc(b.id)}" ${canFight ? '' : 'disabled'}>${btnLabel}</button>
                  </div>
                  <div class="v-prog-bar"><div class="v-prog-fill ${ratioPct >= 100 ? 'is-jade' : 'is-gold'}" style="width:${ratioPct}%"></div></div>
                  ${b.king_core_preview?.name ? `<div class="boss-king-core-box"><b>四轮攻坚</b>（小怪→精英→领主→妖王护法 · 掉T4/T5材）· 王丹：<b>${esc(b.king_core_preview.name)}</b>【${esc(b.king_core_preview.effect_name)}】</div>` : ''}
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    } else if (hubView === 'qi_yu') {
      advBodyHtml = `
        <div class="ink-card xx-card">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('adventure', 'gold', 'is-sm')}<span>山海奇遇 · 机缘事件</span></span>
            <span class="v-pill ${advCharges > 0 ? 'is-gold' : ''}">${advCharges}/${advMax}令</span>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:6px;">
            <span>今日已探奇遇</span>
            <strong class="num-gold">${fmtNum(w.adventures?.daily_done ?? w.adventures?.today_done ?? 0)} / ${fmtNum(w.adventures?.daily_max ?? w.adventures?.today_max ?? 10)}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:8px;">
            <span>累计历练奇遇</span>
            <strong>${fmtNum(advDone)} 桩</strong>
          </div>
          <div class="xx-muted-tip" style="margin-bottom:8px;">每小时随机触发 1~2 次水墨奇遇（每日上限 10 次），抉择机缘赢取灵金、丹药与珍稀锻材。</div>
          <button type="button" class="btn-ink ${(advCharges > 0 || w.adventures?.active) ? 'is-primary' : ''}" style="width:100%;" data-open-adventure="1" ${(advCharges > 0 || w.adventures?.active) ? '' : 'disabled'}>
            ${w.adventures?.active ? '继续当前奇遇' : advCharges > 0 ? '开启山海奇遇' : '奇遇令回复中'}
          </button>
        </div>
      `;
    } else if (hubView === 'endless') {
      const blockedByBoss = Boolean(activeBattle);
      advBodyHtml = `
        <div class="ink-card xx-card">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('trial', 'red', 'is-sm')}<span>无尽试炼 · 30秒爬塔</span></span>
            <span class="v-pill is-jade">永久剑攻 +${w.endless_trial?.bonus_pct || 0}%</span>
          </div>
          ${blockedByBoss ? `
            <div class="boss-king-core-box" style="margin:0 0 8px;display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;border-color:rgba(168,50,38,0.45);background:rgba(168,50,38,0.08);color:#7c1f17;">
              <span>⚔️ 正处于剑冢第 ${activeBattle.layer} 重「${esc(activeBattle.name)}」独立战线，不可同时开试炼</span>
              <span style="display:inline-flex;gap:5px;">
                <button type="button" class="btn-ink btn-xs is-primary" data-return-battle="1">切回剑冢</button>
                <button type="button" class="btn-ink btn-xs" data-retreat-boss="1">撤出妖王</button>
              </span>
            </div>
          ` : ''}
          <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:6px;">
            <span>历史最高斩杀</span>
            <strong class="num-gold">${fmtNum(w.endless_trial?.best_kills || 0)} 斩</strong>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:8px;">
            <span>累计试炼场次</span>
            <strong>${fmtNum(w.endless_trial?.runs || 0)} 次</strong>
          </div>
          <div class="xx-muted-tip" style="margin-bottom:8px;">30 秒无尽妖潮限时割草试炼，检验群攻清场极限，永久叠加试炼剑攻增幅。</div>
          <button type="button" class="btn-ink ${blockedByBoss ? '' : 'is-primary'}" style="width:100%;" data-start-trial="1" ${blockedByBoss ? 'disabled' : ''}>
            ${blockedByBoss ? '剑冢妖王激战中 · 不可同开' : (w.endless_trial?.active ? '切回无尽试炼战场' : '开启 30秒 无尽试炼')}
          </button>
        </div>
      `;
    } else {
      // hubView === 'hunt'：山海猎妖（顶部 单刷/组队 + 双界地图 + 挂机策略 + 御剑心法）
      advBodyHtml = `
        <div class="ink-card adv-zones-card">
          <div class="v-card-head">
            <span class="v-card-title">${uiIco('map', 'jade')}<span>山海猎妖 · ${advMode === 'squad' ? '玩家组队' : '单刷历练'}</span></span>
            <span class="v-pill is-jade">${squadActive ? `组队 ${squadMemberCount}/5` : `${unlockedAreas.length}/${areaList.length} 域`}</span>
          </div>
          ${huntTopModeBarHtml}
          ${mobileDualMapHtml}
          ${huntModeBodyHtml}
        </div>
        ${renderCombatAiCardHtml(w)}
        ${mindCardHtml}
      `;
    }

    const html = `
      ${advBackBarHtml}
      ${advBodyHtml}
    `;
    setPaneHtmlIfChanged('adventure', pane, html);
  }

  function renderSettingsTab() {
    const pane = $('#pane-settings');
    const w = state.world;
    if (!pane || !w) return;
    const focusId = document.activeElement?.id || '';
    if (focusId === 'settings-rename-input' || focusId === 'settings-bind-email' || focusId === 'settings-bind-pw') return;

    const v = state.view || {};
    const self = w.self || {};
    const ab = readAbility();
    const name = self.name || v.character || v.name || '无名剑修';
    const realm = w.ascension?.realm_name || realmByLevel(ab.lv);
    const accId = state.session?.account_id || state.session?.account || '';
    const boundEmail = String(state.session?.email || '');
    const isBound = Boolean(state.session?.bound && boundEmail);
    const offMode = String(w.xx?.offline_mode || 'wander');
    const offModes = [
      { id: 'wander', name: '离线游历采掘', desc: '按当前日程推进，空闲时自动采掘灵草与灵金' },
      { id: 'rest', name: '静候休整', desc: '离线静候休整，自动回满气血与剑意' },
    ];

    const activeOffObj = offModes.find((m) => m.id === offMode) || offModes[0];
    const shortOffLabel = { wander: '游历采掘', meditate: '闭关吐纳', rest: '静候养神' };

    const html = `
      <div class="ink-card settings-card">
        <div class="v-card-head">
          <span class="v-card-title">${uiIco('settings', 'ink')}<span>设置与道履</span></span>
          <span class="v-pill">${accId ? esc(String(accId).slice(0, 8)) : esc(realm)}</span>
        </div>

        <div class="v2-zen-profile">
          <div class="v2-zen-seal-circle">${esc(String(name).slice(0, 1))}</div>
          <div class="v2-zen-id-meta">
            <div class="v2-zen-id-top">
              <strong>${esc(name)}</strong>
              <span class="realm-pill">${esc(realm)}</span>
            </div>
            <div class="v2-zen-id-sub">战力 <b class="num-gold">${fmtNum(ab.power)}</b></div>
          </div>
          <span class="v2-seal">一剑</span>
        </div>

        <div class="settings-rename-row" style="margin-bottom:8px;">
          <input type="text" id="settings-rename-input" class="settings-input" value="${esc(name)}" placeholder="输入道号" maxlength="12">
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

        <div class="v2-zen-sec-title">离线策略（最高 24h 等效结算）</div>
        <div class="v2-zen-seg-3" role="radiogroup" aria-label="选择离线挂机策略">
          ${offModes.map((m) => `
            <button type="button" class="v2-zen-seg-opt ${offMode === m.id ? 'is-active' : ''}" data-xx-offline-mode="${m.id}" role="radio" aria-checked="${offMode === m.id ? 'true' : 'false'}">
              ${esc(shortOffLabel[m.id] || m.name)}
            </button>
          `).join('')}
        </div>
        <div class="v2-zen-seg-desc">${esc(activeOffObj.desc)}</div>

        ${root.InkWeather?.settings()||''}
        <div class="v2-zen-sec-title">视图模式（轻量版 / 电脑大世界）</div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 11px;margin-bottom:10px;border-radius:6px;background:rgba(236,244,240,0.92);border:1px solid rgba(37,93,79,0.34);">
          <div style="min-width:0;">
            <div style="font-size:12.5px;font-weight:800;color:#1a3f35;">山海大世界 · 电脑版</div>
            <div style="font-size:11px;color:#465a53;line-height:1.35;">支持自适应平板与小窗，全屏御剑探索，存档完全互通</div>
          </div>
          <button type="button" class="btn-ink is-primary" style="flex-shrink:0;white-space:nowrap;" data-set-act="switch_web">切大世界</button>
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
          <div class="v2-zen-row">
            <span>极简卡牌撞击（省电防卡顿）</span>
            <button type="button" class="settings-switch ${state.cardLiteMode ? 'is-on' : ''}" data-set-act="toggle_card_lite" aria-pressed="${state.cardLiteMode ? 'true' : 'false'}">
              <span>${state.cardLiteMode ? '开' : '关'}</span>
            </button>
          </div>
        </div>

        <div class="v2-zen-sec-title">存档与重温</div>
        <div class="v2-zen-pills">
          <button type="button" class="v2-zen-pill-btn" data-set-act="logout">切换账号</button>
          <button type="button" class="v2-zen-pill-btn" id="btn-replay-intro" data-set-act="replay_intro">重温序章</button>
          <button type="button" class="v2-zen-pill-btn" id="btn-replay-guide" data-set-act="replay_guide">新手引导</button>
          <button type="button" class="v2-zen-pill-btn" data-set-act="replay_draw">重温拔剑</button>
          <button type="button" class="v2-zen-pill-btn" data-set-act="switch_web">电脑大世界</button>
          <button type="button" class="v2-zen-pill-btn is-danger" data-set-act="fresh_reset">${state.confirmFreshReset ? '确认重开(清进度)' : '重开新号'}</button>
        </div>

        <button type="button" class="btn-ink is-primary v2-zen-back-cta" data-set-act="back_dao">重返道台</button>
      </div>

      ${(() => {
        const lb = w.leaderboards || {};
        const lbTabs = [
          { id: 'realm',  label: '境界' },
          { id: 'power',  label: '战力' },
          { id: 'divine', label: '神兵' },
          { id: 'life',   label: '百艺' },
          { id: 'sect',   label: '宗门' },
        ];
        const curLb = lbTabs.some((t) => t.id === state.lbTab) ? state.lbTab : 'realm';
        state.lbTab = curLb;
        const board = lb[curLb] || { rows: [], my_rank: 0, total: 0 };
        const rows = Array.isArray(board.rows) ? board.rows.slice(0, 15) : [];
        return `
          <div class="ink-card settings-card" style="margin-top:8px;">
            <div class="v-card-head">
              <span class="v-card-title"><span class="sect-chop is-sm is-gold" style="width:22px;height:22px;font-size:11px;">榜</span><span>全服 · 山海排行榜</span></span>
              <button type="button" class="btn-ink btn-xs" data-lb-refresh="1">刷新</button>
            </div>
            <div class="lb-tab-row" role="tablist" aria-label="排行榜切换">
              ${lbTabs.map((t) => `<button type="button" class="lb-tab-btn ${curLb === t.id ? 'is-active' : ''}" data-lb-tab="${t.id}" role="tab" aria-selected="${curLb === t.id ? 'true' : 'false'}">${t.label}</button>`).join('')}
            </div>
            <div class="lb-meta-bar">
              <span>${curLb === 'divine' ? `仙品/天地神兵 <b>${Number(board.total || 0)}</b> 件` : `我的排名：<b>${Number(board.my_rank || 0) > 0 ? `第 ${board.my_rank} 名` : '未上榜'}</b> / ${Number(board.total || 0)}`}</span>
              <span>${esc(lb.updated_at || '--:--:--')}</span>
            </div>
            <div class="lb-list">
              ${rows.length ? rows.map((r) => {
                const rank = Number(r.rank || 0);
                const mCls = rank === 1 ? 'is-top1' : rank === 2 ? 'is-top2' : rank === 3 ? 'is-top3' : '';
                if (curLb === 'divine') {
                  return `
                    <div class="lb-row">
                      <span class="lb-rank-medal ${mCls}">${rank}</span>
                      <div class="lb-row-main">
                        <div class="lb-row-top"><strong>${esc(r.item_name || '神兵')}</strong><span class="v-pill ${r.tier === 'tiandi' ? 'is-red' : 'is-gold'}" style="font-size:9.5px;">${esc(r.tier_cn || '仙品')}</span></div>
                        <div class="lb-row-sub">铭刻：${esc(r.maker_name || '佚名')}</div>
                      </div>
                      <div class="lb-row-val"><strong>${fmtNum(r.score || 0)}</strong><small>器韵</small></div>
                    </div>
                  `;
                }
                if (curLb === 'sect') {
                  return `
                    <div class="lb-row ${r.is_self ? 'is-self' : ''}">
                      <span class="lb-rank-medal ${mCls}">${rank}</span>
                      <div class="lb-row-main">
                        <div class="lb-row-top"><strong>${esc(r.name || '宗门')}</strong><span class="v-pill" style="font-size:9.5px;">Lv.${Number(r.level || 1)}</span></div>
                        <div class="lb-row-sub">弟子 ${Number(r.member_count || 0)}人 · 底蕴 ${fmtNum(r.exp || 0)}</div>
                      </div>
                      <div class="lb-row-val"><strong>${fmtNum(r.total_power || 0)}</strong><small>总战</small></div>
                    </div>
                  `;
                }
                const pVal = curLb === 'realm' ? esc(r.realm_name || '炼体') : curLb === 'life' ? `总${Number(r.life_total || 9)}` : fmtNum(r.power || 0);
                const sVal = curLb === 'realm' ? `战 ${fmtNum(r.power || 0)}` : curLb === 'life' ? esc(r.best_skill || '百艺') : esc(r.realm_name || '');
                return `
                  <div class="lb-row ${r.is_self ? 'is-self' : ''}">
                    <span class="lb-rank-medal ${mCls}">${rank}</span>
                    <div class="lb-row-main">
                      <div class="lb-row-top"><strong>${esc(r.name || '剑修')}</strong>${r.is_self ? '<span class="v-pill is-jade" style="font-size:9.5px;">我</span>' : ''}</div>
                      <div class="lb-row-sub">${esc(r.sect_name || '散修')} · 飞剑+${Number(r.forge_lv || 0)}</div>
                    </div>
                    <div class="lb-row-val"><strong>${pVal}</strong><small>${sVal}</small></div>
                  </div>
                `;
              }).join('') : `<div class="lb-empty">${curLb === 'divine' ? '尚无仙品/天地级神兵入榜' : '暂无榜单数据'}</div>`}
            </div>
          </div>
        `;
      })()}
    `;
    setPaneHtmlIfChanged('settings', pane, html);
  }

  function renderAll() {
    renderAuth();
    if (!state.world) return;
    renderTopHud();
    updateRecommendGearIndicators();
    const cur = normalizeTab(state.tab);
    if (cur === 'dao') {
      renderMiniLog();
      renderDaoTab();
    } else if (cur === 'cultivate') {
      renderCultivateTab();
    } else if (cur === 'dongfu') {
      renderDongfuTab();
    } else if (cur === 'bag') {
      renderBagTab();
    } else if (cur === 'adventure') {
      renderAdventureTab();
    } else if (cur === 'settings') {
      renderSettingsTab();
    }
  }

  function switchTab(tab) {
    const next = normalizeTab(tab);
    if (next !== 'bag') {
      state.selectedWornSlot = null;
      state.selectedBagItemId = null;
      syncMobileGearSheetPortal('');
    }
    if ((next === 'cultivate' || next === 'dongfu') && !isFeatureUnlocked(next)) {
      playSwordChime('normal');
      toast(getUnlockHint(next));
      return false;
    }
    if (next !== 'settings') {
      state.lastNonSettingsTab = next;
    }
    state.tab = next;
    $$('.tab-pane').forEach((p) => p.classList.toggle('is-active', p.id === 'pane-' + next));
    $$('.nav-item').forEach((b) => b.classList.toggle('is-active', b.dataset.tab === next));
    const settingsBtn = $('#btn-open-settings');
    if (settingsBtn) {
      settingsBtn.classList.toggle('is-active', next === 'settings');
      settingsBtn.setAttribute('aria-pressed', next === 'settings' ? 'true' : 'false');
    }
    root.WebGLInkStage?.setPaused?.(shouldPauseWebGL(next));
    if (next !== 'dao') {
      SwipeTrail.clear();
      closeMobileStateSwitcher();
    }
    hideArtifactTooltip(true);
    renderAll();
    root.ScheduleModal?.refresh?.();
    if (next === 'dao') {
      setTimeout(() => {
        InkVfx.resize();
        SwipeTrail.resize();
      }, 50);
    }
    return true;
  }

  function bindEvents() {
    $('#app-shell')?.addEventListener('click', (e) => {
      const goDfBtn = e.target.closest('[data-go-dongfu]');
      if (goDfBtn) {
        const seg = goDfBtn.dataset.goDongfu;
        if (seg && ['gather', 'alchemy', 'forge', 'cook', 'talisman'].includes(seg)) {
          state.dongfuSeg = seg;
        } else if (seg && ['herb', 'wood', 'mine', 'fish', 'treasure'].includes(seg)) {
          state.dongfuSeg = 'gather';
          state.gatherFilter = seg;
        } else if (seg === 'farm' || seg === 'herbs') {
          state.dongfuSeg = 'gather';
        } else if (seg === 'craft') {
          state.dongfuSeg = 'forge';
        }
        playSwordChime('normal');
        switchTab('dongfu');
        return;
      }
      const accBtn = e.target.closest('[data-acc-toggle]');
      if (!accBtn) return;
      const id = accBtn.dataset.accToggle;
      if (!id) return;
      const nextOpen = !state.openAccordions.has(id);
      if (nextOpen) state.openAccordions.add(id);
      else state.openAccordions.delete(id);
      const wrap = accBtn.closest('[data-accordion]') || document;
      const toggleEl = wrap.querySelector(`[data-acc-toggle="${id}"]`) || $(`[data-acc-toggle="${id}"]`);
      const bodyEl = wrap.querySelector(`[data-acc-body="${id}"]`) || $(`[data-acc-body="${id}"]`);
      if (toggleEl) toggleEl.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
      if (bodyEl) bodyEl.hidden = !nextOpen;
      if (id === 'dao-details' && nextOpen) renderDaoDetailsSheet();
    });

    $$('.nav-item').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
    $('#hud-jade-chip')?.addEventListener('click', () => {
      state.bagSeg = 'mall';
      switchTab('bag');
      playSwordChime('normal');
    });
    $('#btn-open-settings')?.addEventListener('click', () => {
      if (state.tab === 'settings') {
        switchTab(state.lastNonSettingsTab || 'dao');
      } else {
        switchTab('settings');
      }
    });
    document.addEventListener('visibilitychange', () => {
      root.WebGLInkStage?.setPaused?.(shouldPauseWebGL());
    });

    // 极简头像卡牌撞击模式一键切换 + 卡牌舞台轻点出剑
    $('#btn-card-lite-toggle')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.cardLiteMode = !state.cardLiteMode;
      writePrefBool('swordidle_card_lite', state.cardLiteMode);
      syncCardLiteModeUI();
      if (state.cardLiteMode && state.world) renderCardClashArena(state.world);
      else setTimeout(() => { InkVfx.resize(); SwipeTrail.resize(); }, 50);
      playSwordChime('normal');
      toast(state.cardLiteMode ? '已切至「极简卡牌撞击」模式（0 GPU 极致省电）' : '已切回「3D 水墨画卷」模式');
    });
    $('#card-clash-arena')?.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      void handleManualSlash();
    });
    $('#card-clash-arena')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        void handleManualSlash();
      }
    });

    // 指尖划剑 + 舞台轻点锁敌连续御剑施法 (sw63)
    SwipeTrail.bindStage(
      (swipeAngle) => {
        void handleManualSlash(swipeAngle);
      },
      (tapPt) => {
        const picked = InkVfx.pickMobAtClientPoint?.(tapPt.clientX, tapPt.clientY);
        if (picked) {
          lockMobAndStartCasting(picked);
          return true;
        }
        return false;
      }
    );

    // 锁定妖兽控制按钮（换怪 / 停施）与飞剑法术快捷槽点击即施放
    $('#btn-mob-cycle-target')?.addEventListener('click', (e) => {
      e.stopPropagation();
      cycleMobileLockedMob();
    });
    $('#btn-mob-stop-cast')?.addEventListener('click', (e) => {
      e.stopPropagation();
      stopMobileLockCasting();
    });
    $('#mobile-xx-spell-strip')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-xx-cast-slot]');
      if (!btn) return;
      e.stopPropagation();
      const slotIdx = Number(btn.dataset.xxCastSlot);
      if (!state.mobileLockCasting) {
        const locked = InkVfx.getLockedMobInfo?.() || InkVfx.setLockedMob('auto');
        if (locked) state.mobileLockedMob = { ...locked };
        state.mobileLockCasting = true;
        setTextIfChanged('mob-slash-sub', '锁敌连施中');
      }
      renderMobileLockCombatBar();
      void executeLockedSpellCast(slotIdx);
    });
    $('#sword-center')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        void handleManualSlash();
      }
    });

    // 手机端地面首领宝箱开启浮钮
    $('#btn-mob-open-chest')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const cid = e.currentTarget?.dataset?.chestId || '';
      void openMobileBossChest(cid);
    });

    // 长按「挥剑」连斩（260ms 起连斩，每 240ms 一剑，松手即止）
    const slashBtn = $('#btn-slash-main');
    let slashHoldActive = false;
    let slashHoldPointerId = null;
    let slashHoldDelayTimer = null;
    let slashHoldRepeatTimer = null;
    let suppressSlashClickAt = 0;

    function stopSlashHold() {
      slashHoldActive = false;
      slashHoldPointerId = null;
      clearTimeout(slashHoldDelayTimer);
      clearInterval(slashHoldRepeatTimer);
      slashHoldDelayTimer = null;
      slashHoldRepeatTimer = null;
      slashBtn?.classList.remove('is-holding');
    }

    if (slashBtn) {
      slashBtn.addEventListener('contextmenu', (e) => e.preventDefault());
      slashBtn.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const curSpec = resolveActivitySceneSpec(state.world);
        if (curSpec.mode !== 'hunt') {
          suppressSlashClickAt = Date.now();
          triggerActivityPulse(curSpec);
          return;
        }
        stopSlashHold();
        slashHoldActive = true;
        slashHoldPointerId = e.pointerId;
        suppressSlashClickAt = Date.now();
        slashBtn.classList.add('is-holding');
        if (!state.mobileLockCasting) {
          lockMobAndStartCasting(null);
        } else {
          void executeLockedSpellCast(null);
        }
        void handleManualSlash();
        slashHoldDelayTimer = setTimeout(() => {
          if (!slashHoldActive || document.hidden || state.tab !== 'dao' || isAnyModalOpen()) {
            stopSlashHold();
            return;
          }
          void handleManualSlash();
          slashHoldRepeatTimer = setInterval(() => {
            if (!slashHoldActive || document.hidden || state.tab !== 'dao' || isAnyModalOpen()) {
              stopSlashHold();
              return;
            }
            void handleManualSlash();
          }, 460);
        }, 340);
      });
      const endSlashHold = (e) => {
        if (!slashHoldActive) return;
        if (e && e.pointerId !== undefined && slashHoldPointerId !== null && e.pointerId !== slashHoldPointerId) return;
        suppressSlashClickAt = Date.now();
        stopSlashHold();
      };
      slashBtn.addEventListener('pointerup', endSlashHold);
      slashBtn.addEventListener('pointercancel', endSlashHold);
      slashBtn.addEventListener('pointerleave', endSlashHold);
      slashBtn.addEventListener('click', (e) => {
        if (Date.now() - suppressSlashClickAt < 450) {
          e.preventDefault();
          return;
        }
        const curSpec = resolveActivitySceneSpec(state.world);
        if (curSpec.mode !== 'hunt') {
          triggerActivityPulse(curSpec);
          return;
        }
        if (!state.mobileLockCasting) {
          lockMobAndStartCasting(null);
        } else {
          void executeLockedSpellCast(null);
        }
        void handleManualSlash();
      });
      root.addEventListener('blur', stopSlashHold);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) stopSlashHold();
      });
    }

    // 桌面端快捷键（Space 普攻 / Q 流派绝技 / E 万剑绝学 / A 自动御敌 / 1-6 切页签）
    const KEY_TAB_MAP = {
      Digit1: 'dao',
      Digit2: 'cultivate',
      Digit3: 'dongfu',
      Digit4: 'bag',
      Digit5: 'adventure',
      Digit6: 'settings',
    };
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tgt = e.target;
      if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.tagName === 'SELECT' || tgt.isContentEditable)) {
        return;
      }
      if (isAnyModalOpen()) return;

      const tabTarget = KEY_TAB_MAP[e.code];
      if (tabTarget) {
        if (e.repeat) return;
        e.preventDefault();
        switchTab(tabTarget);
        return;
      }
      if (e.code === 'Space') {
        if (state.tab !== 'dao') return;
        e.preventDefault();
        void handleManualSlash();
        return;
      }
      if (e.repeat) return;
      if (e.code === 'KeyQ') {
        if (state.tab !== 'dao') return;
        e.preventDefault();
        void triggerSpiritAssistCast();
        return;
      }
      if (e.code === 'KeyE') {
        if (state.tab !== 'dao') return;
        e.preventDefault();
        triggerUlt();
        return;
      }
      if (e.code === 'KeyA') {
        e.preventDefault();
        void toggleAutoHunt();
      }
    });

    $('#btn-ult')?.addEventListener('click', triggerUlt);

    // 顶部直显效率条 -> 直达「修行」页签查看完整修炼进度与效率分析
    $('#mobile-prog-strip')?.addEventListener('click', () => {
      switchTab('cultivate');
    });

    // 点击本命飞剑徽章 -> 播报飞剑剑意状态 & 剑气共鸣
    $('#spirit-companion')?.addEventListener('click', () => {
      InkVfx.spawnSpiritBurst();
      playSwordChime('crit');
      spiritSay();
    });

    // 点击流派普攻芯片 / 流派绝技
    $('#btn-mob-basic-tag')?.addEventListener('click', () => {
      void handleManualSlash();
    });
    $('#btn-spirit-skill')?.addEventListener('click', () => {
      void triggerSpiritAssistCast();
    });

    $('#btn-auto-hunt')?.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMobileStateSwitcher();
    });

    $('#mob-state-switcher')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const closeBtn = e.target.closest('[data-sw-close]');
      if (closeBtn) {
        closeMobileStateSwitcher();
        return;
      }
      const autoChip = e.target.closest('[data-sw-toggle-auto]');
      if (autoChip) {
        playSwordChime('normal');
        void toggleAutoHunt().then(() => {
          renderMobileStateSwitcher(state.world);
          syncDaoActionDeckButtons(state.world);
        });
        return;
      }
      const actEl = e.target.closest('[data-sw-act]');
      if (actEl) {
        const act = String(actEl.dataset.swAct || '');
        if (act) void handleMobileStateSwitch(act);
      }
    });

    document.addEventListener('click', (e) => {
      const pop = $('#mob-state-switcher');
      if (!pop || pop.hidden) return;
      if (pop.contains(e.target) || e.target.closest('#btn-auto-hunt')) return;
      closeMobileStateSwitcher();
    });

    $('#btn-recommend-gear')?.addEventListener('click', async () => {
      const res = await doAction('bag_equip_recommended', {});
      if (res) {
        InkVfx.spawnSpiritBurst();
        playSwordChime('victory');
        spiritSay('推荐新装已穿戴妥当，战力大增！');
      }
    });

    $('#btn-quick-equip')?.addEventListener('click', async () => {
      const rec = readEquipRecommend();
      if (rec.count > 0) {
        const res = await doAction('bag_equip_recommended', {});
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
          spiritSay('推荐新装已穿戴妥当，战力大增！');
        }
      } else {
        switchTab('bag');
      }
    });

    $('#area-pill')?.addEventListener('click', () => switchTab('adventure'));
    $('#rate-pill')?.addEventListener('click', () => switchTab('adventure'));
    $('#btn-adventure-pill')?.addEventListener('click', () => triggerAndOpenAdventure());
    $('#btn-pull-sword')?.addEventListener('click', () => handleTombPull());
    $('#draw-stele-wrap')?.addEventListener('click', () => handleTombPull());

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
        InkVfx.spawnSpiritBurst();
        playSwordChime('victory');
        renderAdventureModal(null, res.adventure_outcome);
      } else if (res?.issue) {
        toast(res.issue);
      }
    });

    // 剑灵身世录 · 水墨卷轴剧情弹卷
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
        InkVfx.spawnSpiritBurst();
        playSwordChime('victory');
        toast(`领取「${sr.title}」赏赐：${sr.reward_text}`);
        spiritSay(`与主人共忆「${sr.title}」，剑心愈明！`);
        openStoryModal(chapterId);
      } else if (res?.issue) {
        toast(res.issue, true);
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

    // 本命铸剑台 · 自由塑形水墨工坊弹卷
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
          renderAll();
    root.ScheduleModal?.refresh?.();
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
            InkVfx.spawnSpiritBurst();
            renderAll();
    root.ScheduleModal?.refresh?.();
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

    // 《山海图鉴》收集成就弹卷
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
        const cr = res.codex_reward;
        InkVfx.spawnSpiritBurst();
        playSwordChime('victory');
        toast(`领取图鉴里程碑赏赐：${cr.reward_text || '灵材已入袋'}`);
        spiritSay('《山海图鉴》再添墨痕，主人剑道底蕴更深一层！');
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
      const specId = card.dataset.pickSpec;
      const res = await doAction('select_class_spec', { spec_id: specId });
      if (res) {
        $('#talent-modal').hidden = true;
        state.lastSwordShapeKey = '';
        InkVfx.spawnSpiritBurst();
        playSwordChime('victory');
        renderAll();
    root.ScheduleModal?.refresh?.();
      }
    });

    $('#tribulation-overlay')?.addEventListener('click', (e) => {
      if (e.target.closest('#btn-close-trib')) {
        const shouldOpenTalent = state.openTalentAfterTrib;
        state.openTalentAfterTrib = false;
        state.tribulating = false;
        root.InkWeather?.trial(false);
        root.WebGLCeremonies?.stopTribulation?.();
        TribulationFx.stop();
        const ov = $('#tribulation-overlay');
        if (ov) {
          ov.classList.remove('is-webgl-trib');
          ov.hidden = true;
        }
        renderAll();
    root.ScheduleModal?.refresh?.();
        if (shouldOpenTalent) {
          setTimeout(() => openTalentModal(true), 120);
        }
      }
    });

    $('#quest-strip')?.addEventListener('click', async () => {
      const st = state.world?.stage_task || state.world?.progression?.stage_task;
      if (st && (st.ready || st.can_claim) && st.id) {
        const res = await doAction('stage_task_claim', { task_id: st.id });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
        }
      } else if (st?.id === 'task_2' || st?.id === 'task_3') {
        switchTab('cultivate');
      } else if (st?.id === 'task_4' || st?.id === 'task_7' || st?.id === 'task_9') {
        switchTab('adventure');
      } else if (st?.id === 'task_1' || st?.id === 'task_6') {
        switchTab('dao');
      } else {
        switchTab('cultivate');
      }
    });

    // 移动端底部修为渡劫条按钮交互
    $('#btn-mob-cult-ascend')?.addEventListener('click', async () => {
      const btn = $('#btn-mob-cult-ascend');
      if (btn?.dataset.canBreakLayer === '1' && state.world?.xx?.breakthrough?.can_break_layer) {
        const res = await doAction('xx_break_layer', { pill_quality: state.selectedBreakPillQuality || '' });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
          renderAll();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }
      if (btn?.dataset.canAscend === '1' || state.world?.ascension?.can_attempt) {
        const launched = await triggerAscension({ useElixir: false });
        if (!launched) {
          switchTab('cultivate');
        }
        return;
      }
      state.cultivateSeg = 'realm';
      if (switchTab('cultivate')) playSwordChime('normal');
    });

    // 单线程日程条快捷交互（点击主区域跳往对应页签 / 吐纳 / 恢复搁置）
    $('#sched-strip-main')?.addEventListener('click', () => {
      const mode = state.world?.xx?.schedule?.mode || 'meditate';
      playSwordChime('normal');
      if (mode === 'gather' || mode === 'craft') {
        switchTab('dongfu');
      } else if (mode === 'hunt') {
        switchTab('adventure');
      } else {
        state.cultivateSeg = 'realm';
        switchTab('cultivate');
      }
    });
    $('#btn-sched-quick')?.addEventListener('click', async (e) => {
      e.stopPropagation();
      const res = await doAction('xx_schedule_set', { mode: 'meditate' });
      if (res) {
        playSwordChime('normal');
        renderMobileScheduleStrip();
      }
    });
    $('#btn-sched-resume')?.addEventListener('click', async (e) => {
      e.stopPropagation();
      const res = await doAction('xx_schedule_resume', {});
      if (res) {
        playSwordChime('crit');
        renderMobileScheduleStrip();
      }
    });

    // 八步入门 / 问道章程 / 旧引导条：开始入门 / 领赏 / 一键直达对应系统与分页
    $('#btn-guide-go')?.addEventListener('click', async () => {
      const btn = $('#btn-guide-go');
      if (btn?.dataset.guideTarget === 'guide8') {
        const gMode = btn.dataset.guide8Mode || 'go';
        const stepId = btn.dataset.guide8StepId || '';
        const gTarget = btn.dataset.guide8Target || '';
        if (gMode === 'ack') {
          const res = await doAction('xx_guide8_ack', {});
          if (res) {
            InkVfx.spawnSpiritBurst();
            playSwordChime('victory');
            state.hudCache.guideRoute = '';
            state.hudCache.guideGoLbl = '';
            renderMobileGuideStrip();
          }
          return;
        }
        if (gMode === 'claim' && stepId) {
          const res = await doAction('xx_guide8_claim', { step_id: stepId });
          if (res) {
            InkVfx.spawnSpiritBurst();
            playSwordChime('victory');
            state.hudCache.guideRoute = '';
            state.hudCache.guideGoLbl = '';
            renderMobileGuideStrip();
          }
          return;
        }
        playSwordChime('normal');
        if (stepId === 'g2_herb' || gTarget === 'dongfu_gather_herb') {
          state.dongfuSeg = 'gather';
          state.gatherFilter = 'herb';
          switchTab('dongfu');
          renderDongfuTab();
        } else if (stepId === 'g3_wood' || gTarget === 'dongfu_gather_wood') {
          state.dongfuSeg = 'gather';
          state.gatherFilter = 'wood';
          switchTab('dongfu');
          renderDongfuTab();
        } else if (stepId === 'g4_deposit' || gTarget === 'bag_deposit' || gTarget === 'bag_wh') {
          state.bagSeg = 'wh';
          switchTab('bag');
          renderBagTab();
        } else if (stepId === 'g5_alchemy' || gTarget === 'dongfu_craft_cult_pill') {
          state.dongfuSeg = 'alchemy';
          switchTab('dongfu');
          renderDongfuTab();
        } else if (stepId === 'g6_meditate' || gTarget === 'meditate_pill') {
          state.cultivateSeg = 'realm';
          switchTab('cultivate');
          renderCultivateTab();
        } else if (stepId === 'g7_meridian' || gTarget === 'meridian_set') {
          state.cultivateSeg = 'elements';
          switchTab('cultivate');
          renderCultivateTab();
        } else if (stepId === 'g8_forge_hunt' || gTarget === 'forge_or_hunt') {
          state.adventureMode = 'solo';
          switchTab('adventure');
          renderAdventureTab();
        } else {
          state.dongfuSeg = 'forge';
          switchTab('dongfu');
          renderDongfuTab();
        }
        return;
      }

      const charterAct = btn?.dataset.charterAction || '';
      if (charterAct) {
        handleMobileCharterAction(charterAct);
        return;
      }
      const GUIDE_STEP_TARGET_MAP = {
        g1_solo: 'adventure_solo',
        g2_bag: 'bag',
        g3_forge: 'cultivate',
        g4_dongfu: 'dongfu',
        g5_squad: 'adventure_squad',
        g6_ascend: 'ascend',
      };
      const rawTarget = btn?.dataset.guideTarget || 'adventure_solo';
      const target = GUIDE_STEP_TARGET_MAP[rawTarget] || rawTarget;
      const stepId = btn?.dataset.guideStepId || state.guideClaimStepId || '';
      if (target === 'claim' && stepId) {
        const res = await doAction('guide_claim_step', { step_id: stepId });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
          state.hudCache.guideRoute = '';
          state.hudCache.guideGoLbl = '';
          renderMobileGuideStrip();
          if (!res.issue && res.message) toast(res.message);
        }
        return;
      }
      if (target === 'dismiss') {
        playSwordChime('normal');
        state.guideLocalDismissed = true;
        renderMobileGuideStrip();
        await doAction('guide_dismiss', { dismissed: true }, true);
        return;
      }
      if (target === 'adventure_solo') {
        playSwordChime('normal');
        state.adventureMode = 'solo';
        switchTab('adventure');
        renderAdventureTab();
        return;
      }
      if (target === 'adventure_squad') {
        if (!isFeatureUnlocked('squad')) {
          playSwordChime('normal');
          toast(getUnlockHint('squad'));
          return;
        }
        playSwordChime('normal');
        state.adventureMode = 'squad';
        switchTab('adventure');
        renderAdventureTab();
        return;
      }
      if (target === 'ascend') {
        if (!switchTab('cultivate')) return;
        playSwordChime('normal');
        return;
      }
      const nextTab = normalizeTab(target);
      if (!switchTab(nextTab)) return;
      playSwordChime('normal');
      if (nextTab === 'dao') {
        void handleManualSlash();
      }
    });

    $('#btn-guide-intro')?.addEventListener('click', () => {
      openIntroStory(0);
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

    $('#btn-guide-dismiss')?.addEventListener('click', async () => {
      state.guideLocalDismissed = true;
      renderMobileGuideStrip();
      if (state.world?.xx?.guide8?.active) {
        await doAction('xx_guide8_skip', { dismissed: true }, true);
      } else {
        await doAction('guide_dismiss', { dismissed: true }, true);
      }
      toast('已收起新手引导，可在「设置」中随时重看');
    });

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
          state.tab = 'dao';
          state.lastNonSettingsTab = 'dao';
          $$('.tab-pane').forEach((p) => p.classList.toggle('is-active', p.id === 'pane-dao'));
          $$('.nav-item').forEach((b) => b.classList.toggle('is-active', b.dataset.tab === 'dao'));
          $('#btn-open-settings')?.classList.remove('is-active');
          root.WebGLInkStage?.setPaused?.(shouldPauseWebGL('dao'));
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
          switchTab('dao');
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
        if (!email || !password) {
          toast('请输入邮箱与密码', true);
          return;
        }
        const btn = $('#btn-auth-email-login');
        if (btn) btn.disabled = true;
        try {
          resetLocalRunState();
          const res = await api('email_login', { email, password });
          if (pwEl) pwEl.value = '';
          const ov = $('#auth-overlay');
          if (ov) ov.hidden = true;
          applySession(res);
          switchTab('dao');
          toast('邮箱登录成功，续写仙途！');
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
        if (!email || password.length < 6) {
          toast('请输入有效邮箱及至少 6 位密码', true);
          return;
        }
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
          switchTab('dao');
          if (res?.world?.intro_story?.seen === false || res?.world?.sword_drawn === false) {
            launchFreshOpeningSequence({ forceIntro: res?.world?.intro_story?.seen === false });
          }
          toast('注册成功（免验证码直通），欢迎踏入仙途！');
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
        switchTab('dao');
        if (res?.world?.intro_story?.seen === false || res?.world?.sword_drawn === false) {
          launchFreshOpeningSequence({ forceIntro: res?.world?.intro_story?.seen === false });
        }
        toast(`欢迎「${username}」踏入仙途！`);
      } catch (err) {
        toast(err.message, true);
      } finally {
        if (loginBtn) loginBtn.disabled = false;
      }
    });

    $('#pane-settings')?.addEventListener('click', async (e) => {
      const lbTabBtn = e.target.closest('[data-lb-tab]');
      if (lbTabBtn) {
        state.lbTab = lbTabBtn.dataset.lbTab || 'realm';
        playSwordChime('normal');
        renderSettingsTab();
        return;
      }
      if (e.target.closest('[data-lb-refresh]')) {
        const res = await doAction('leaderboard_refresh', {});
        if (res) {
          playSwordChime('normal');
          renderSettingsTab();
        }
        return;
      }
      const offBtn = e.target.closest('[data-xx-offline-mode]');
      if (offBtn) {
        const mode = offBtn.dataset.xxOfflineMode || 'wander';
        const res = await doAction('xx_offline_mode_set', { mode });
        if (res) {
          playSwordChime('normal');
          renderSettingsTab();
        }
        return;
      }
      const actBtn = e.target.closest('[data-set-act]');
      if (!actBtn) return;
      const act = actBtn.dataset.setAct;

      if (act === 'rename') {
        const input = $('#settings-rename-input');
        const newName = (input?.value || '').trim();
        if (!newName) {
          toast('请输入有效道号', true);
          input?.focus();
          return;
        }
        const res = await doAction('rename_hero', { name: newName });
        if (res) {
          playSwordChime('crit');
          renderSettingsTab();
        }
        return;
      }

      if (act === 'bind_guest') {
        const emailEl = $('#settings-bind-email');
        const pwEl = $('#settings-bind-pw');
        const email = (emailEl?.value || '').trim();
        const password = pwEl?.value || '';
        if (!email) {
          toast('请输入要绑定的邮箱', true);
          emailEl?.focus();
          return;
        }
        if (password.length < 6) {
          toast('请设置至少 6 位登录密码', true);
          pwEl?.focus();
          return;
        }
        actBtn.disabled = true;
        try {
          const res = await api('bind_guest', { email, password });
          applySession(res);
          playSwordChime('crit');
          renderSettingsTab();
          toast('游客存档绑定成功！已升级为正式邮箱账号');
        } catch (err) {
          toast(err.message, true);
        } finally {
          actBtn.disabled = false;
        }
        return;
      }

      if (act === 'fresh_reset') {
        if (!state.confirmFreshReset) {
          state.confirmFreshReset = true;
          clearTimeout(state.confirmFreshResetTimer);
          state.confirmFreshResetTimer = setTimeout(() => {
            state.confirmFreshReset = false;
            if (state.tab === 'settings') renderSettingsTab();
          }, 6000);
          renderSettingsTab();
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
        return;
      }

      if (act === 'logout') {
        actBtn.disabled = true;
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
          actBtn.disabled = false;
        }
        return;
      }

      if (act === 'toggle_sound') {
        state.soundOn = !state.soundOn;
        writePrefBool('swordidle_sound', state.soundOn);
        renderSettingsTab();
        if (state.soundOn) playSwordChime('normal');
        toast(state.soundOn ? '已开启剑鸣音效' : '已静音');
        return;
      }

      if (act === 'toggle_float') {
        state.showFloatText = !state.showFloatText;
        writePrefBool('swordidle_float', state.showFloatText);
        if (!state.showFloatText) {
          const fl = $('#float-layer');
          if (fl) fl.innerHTML = '';
        }
        renderSettingsTab();
        toast(state.showFloatText ? '已开启战斗飘字' : '已关闭战斗飘字（纯粹水墨）');
        return;
      }

      if (act === 'toggle_card_lite') {
        state.cardLiteMode = !state.cardLiteMode;
        writePrefBool('swordidle_card_lite', state.cardLiteMode);
        syncCardLiteModeUI();
        renderSettingsTab();
        toast(state.cardLiteMode ? '已开启极简头像卡牌撞击（省电防卡顿）' : '已切回 3D 水墨画卷舞台');
        return;
      }

      if (act === 'replay_intro') {
        switchTab('dao');
        openIntroStory(0);
        return;
      }

      if (act === 'replay_guide') {
        state.guideLocalDismissed = false;
        await doAction('xx_guide8_skip', { dismissed: false }, true);
        const res = await doAction('guide_dismiss', { dismissed: false }, true);
        if (res && state.world?.guide) state.world.guide.dismissed = false;
        state.hudCache.guideRoute = '';
        state.hudCache.guideGoLbl = '';
        switchTab('dao');
        openMobileNewbieGuideOverlay();
        toast('已重新展开新手操作与问道指引');
        renderMobileGuideStrip();
        playSwordChime('normal');
        switchTab('dao');
        toast('已重新开启八步新手入门引导');
        return;
      }

      if (act === 'replay_draw') {
        switchTab('dao');
        openTombDraw();
        return;
      }

      if (act === 'switch_web') {
        try { localStorage.setItem('swordidle_ui_mode', 'web'); } catch (_) {}
        location.href = './web.html?mode=web';
        return;
      }

      if (act === 'back_dao') {
        switchTab('dao');
      }
    });

    // 掉落法宝二选一（换上此宝 / 融剑化灵）
    $('#loot-compare-card')?.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-loot-act]');
      if (!btn) return;
      const act = btn.dataset.lootAct;
      const itemId = btn.dataset.lootId || '';
      const res = await doAction(act, { item_id: itemId });
      if (res) {
        InkVfx.spawnSpiritBurst();
        playSwordChime(act === 'loot_equip' ? 'crit' : 'normal');
        spiritSay(act === 'loot_equip' ? '新法宝灵气充沛，主人战力大增！' : '融剑化灵，我的剑意更精纯了！');
      }
    });

    $('#pane-cultivate')?.addEventListener('click', async (e) => {
      const cultSegBtn = e.target.closest('[data-cult-seg]');
      if (cultSegBtn) {
        const nextSeg = cultSegBtn.dataset.cultSeg;
        if (nextSeg && ['realm', 'gongfa', 'elements', 'sword', 'sect'].includes(nextSeg) && state.cultivateSeg !== nextSeg) {
          state.cultivateSeg = nextSeg;
          playSwordChime('normal');
          renderCultivateTab();
        }
        return;
      }
      const cultArtUpBtn = e.target.closest('[data-xx-cult-art-up]');
      if (cultArtUpBtn && !cultArtUpBtn.disabled) {
        const mode = String(cultArtUpBtn.dataset.xxCultArtUp || 'gold');
        const res = await doAction('xx_cult_art_upgrade', { use_manual: mode === 'manual' });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
          renderCultivateTab();
        }
        return;
      }
      const xxSwordFeedBtn = e.target.closest('[data-xx-sword-feed]');
      if (xxSwordFeedBtn && !xxSwordFeedBtn.disabled) {
        const iid = String(xxSwordFeedBtn.dataset.xxSwordFeed || '');
        const qty = String(xxSwordFeedBtn.dataset.feedQty || '1');
        if (iid) {
          const res = await doAction('xx_sword_feed_mat', { item_id: iid, qty: qty === 'all' ? 'all' : Number(qty) || 1 });
          if (res) {
            InkVfx.spawnSpiritBurst();
            playSwordChime('victory');
            renderCultivateTab();
          }
        }
        return;
      }
      const sectViewBtn = e.target.closest('[data-sect-view]');
      if (sectViewBtn) {
        state.sectView = sectViewBtn.dataset.sectView || 'mine';
        renderCultivateTab();
        return;
      }
      const sectPreviewEl = e.target.closest('[data-sect-preview]');
      if (sectPreviewEl) {
        const pid = sectPreviewEl.dataset.sectPreview || '';
        state.sectPreviewId = (state.sectPreviewId === pid) ? '' : pid;
        renderCultivateTab();
        return;
      }
      const sectPickSchoolBtn = e.target.closest('[data-sect-pick-school]');
      if (sectPickSchoolBtn) {
        state.sectCreateSchool = sectPickSchoolBtn.dataset.sectPickSchool || 'qingyun_sword';
        renderCultivateTab();
        return;
      }
      if (e.target.closest('[data-sect-toggle-gov]')) {
        state.sectGovOpen = !state.sectGovOpen;
        renderCultivateTab();
        return;
      }
      if (e.target.closest('[data-sect-save-gov]')) {
        const min_realm_stage = Number($('#m-sect-cfg-realm')?.value || 0);
        const min_power = Number($('#m-sect-cfg-power')?.value || 0);
        const require_approval = String($('#m-sect-cfg-approval')?.value || '0') === '1';
        const school_id = String($('#m-sect-cfg-school')?.value || '');
        const motto = String($('#m-sect-cfg-motto')?.value || '').trim();
        const res = await doAction('sect_update_settings', { min_realm_stage, min_power, require_approval, school_id, motto });
        if (res) { state.sectGovOpen = false; playSwordChime('victory'); renderCultivateTab(); }
        return;
      }
      const sectAppOkBtn = e.target.closest('[data-sect-app-ok]');
      if (sectAppOkBtn) {
        const res = await doAction('sect_review_app', { target_id: sectAppOkBtn.dataset.sectAppOk, approve: true });
        if (res) { playSwordChime('victory'); renderCultivateTab(); }
        return;
      }
      const sectAppNoBtn = e.target.closest('[data-sect-app-no]');
      if (sectAppNoBtn) {
        const res = await doAction('sect_review_app', { target_id: sectAppNoBtn.dataset.sectAppNo, approve: false });
        if (res) { playSwordChime('normal'); renderCultivateTab(); }
        return;
      }
      const sectCancelAppBtn = e.target.closest('[data-sect-cancel-apply]');
      if (sectCancelAppBtn) {
        const res = await doAction('sect_cancel_apply', { sect_id: sectCancelAppBtn.dataset.sectCancelApply });
        if (res) { playSwordChime('normal'); renderCultivateTab(); }
        return;
      }
      const sectRoleBtn = e.target.closest('[data-sect-role]');
      if (sectRoleBtn) {
        const res = await doAction('sect_set_role', { target_id: sectRoleBtn.dataset.sectTarget, role: sectRoleBtn.dataset.sectRole });
        if (res) { playSwordChime('crit'); renderCultivateTab(); }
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
            renderCultivateTab();
          }, 6000);
          renderCultivateTab();
          toast('再次点击确认禅让宗主：禅让后你将转为护法长老！');
          return;
        }
        state.confirmSectTransferId = '';
        clearTimeout(state.confirmSectTransferTimer);
        const res = await doAction('sect_transfer_master', { target_id: tid });
        if (res) { playSwordChime('victory'); renderCultivateTab(); }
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
            renderCultivateTab();
          }, 6000);
          renderCultivateTab();
          toast('再次点击确认将该同门逐出宗门');
          return;
        }
        state.confirmSectKickId = '';
        clearTimeout(state.confirmSectKickTimer);
        const res = await doAction('sect_kick', { target_id: tid });
        if (res) { playSwordChime('normal'); renderCultivateTab(); }
        return;
      }
      if (e.target.closest('[data-sect-learn-school]')) {
        const res = await doAction('sect_learn_school', {});
        if (res) { playSwordChime('victory'); renderCultivateTab(); }
        return;
      }
      const sectJoinBtn = e.target.closest('[data-sect-join]');
      if (sectJoinBtn) {
        const res = await doAction('sect_join', { sect_id: sectJoinBtn.dataset.sectJoin });
        if (res) {
          if (state.world?.sect?.joined) state.sectView = 'mine';
          playSwordChime('victory');
          renderCultivateTab();
        }
        return;
      }
      if (e.target.closest('[data-sect-create]')) {
        const nameEl = $('#m-sect-create-name');
        const mottoEl = $('#m-sect-create-motto');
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
          renderCultivateTab();
        }
        return;
      }
      if (e.target.closest('[data-sect-leave]')) {
        if (!state.confirmSectLeave) {
          state.confirmSectLeave = true;
          clearTimeout(state.confirmSectLeaveTimer);
          state.confirmSectLeaveTimer = setTimeout(() => {
            state.confirmSectLeave = false;
            renderCultivateTab();
          }, 6000);
          renderCultivateTab();
          toast('再次点击确认退宗归隐：本宗贡献与职务将清零（宗主有同门时须先禅让）');
          return;
        }
        state.confirmSectLeave = false;
        clearTimeout(state.confirmSectLeaveTimer);
        const res = await doAction('sect_leave', {});
        if (res) {
          state.sectView = 'catalog';
          playSwordChime('normal');
          renderCultivateTab();
        }
        return;
      }
      const sectDonateBtn = e.target.closest('[data-sect-donate]');
      if (sectDonateBtn) {
        const res = await doAction('sect_donate', { kind: sectDonateBtn.dataset.sectDonate || 'gold_sm' });
        if (res) {
          playSwordChime('crit');
          renderCultivateTab();
        }
        return;
      }
      if (e.target.closest('[data-sect-salary]')) {
        const res = await doAction('sect_salary_claim', {});
        if (res) {
          playSwordChime('victory');
          renderCultivateTab();
        }
        return;
      }
      const sectHallBtn = e.target.closest('[data-sect-up-hall]');
      if (sectHallBtn) {
        const res = await doAction('sect_upgrade_hall', { hall_id: sectHallBtn.dataset.sectUpHall });
        if (res) {
          playSwordChime('victory');
          renderCultivateTab();
        }
        return;
      }
      const sectTechBtn = e.target.closest('[data-sect-learn-tech]');
      if (sectTechBtn) {
        const res = await doAction('sect_learn_tech', { tech_id: sectTechBtn.dataset.sectLearnTech });
        if (res) {
          playSwordChime('crit');
          renderCultivateTab();
        }
        return;
      }
      const breakQualBtn = e.target.closest('[data-xx-break-qual]');
      if (breakQualBtn) {
        const q = breakQualBtn.dataset.xxBreakQual || '';
        state.selectedBreakPillQuality = state.selectedBreakPillQuality === q ? '' : q;
        playSwordChime('normal');
        renderCultivateTab();
        return;
      }
      if (e.target.closest('[data-xx-break-layer]')) {
        const res = await doAction('xx_break_layer', { pill_quality: state.selectedBreakPillQuality || '' });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
          renderAll();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }
      const schedModeBtn = e.target.closest('[data-xx-sched-mode]');
      if (schedModeBtn) {
        const mode = schedModeBtn.dataset.xxSchedMode || 'meditate';
        const res = await doAction('xx_schedule_set', { mode });
        if (res) {
          playSwordChime('normal');
          renderAll();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }
      const quickCultPillBtn = e.target.closest('[data-xx-quick-cult-pill]');
      if (quickCultPillBtn) {
        const item_id = quickCultPillBtn.dataset.xxQuickCultPill || '';
        const quality = quickCultPillBtn.dataset.xxPillQual || 'common';
        const res = await doAction('xx_bag_use', { item_id, quality, qty: 1 });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
          renderAll();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }
      const pickPrim = e.target.closest('[data-xx-pick-primary]')?.dataset.xxPickPrimary;
      if (pickPrim) {
        state.meridianDraftPrimary = pickPrim;
        if (state.meridianDraftSecondary === pickPrim) {
          state.meridianDraftSecondary = XX_ELEMENT_ORDER.find((x) => x !== pickPrim) || 'water';
        }
        playSwordChime('normal');
        renderCultivateTab();
        return;
      }
      const pickSec = e.target.closest('[data-xx-pick-secondary]')?.dataset.xxPickSecondary;
      if (pickSec && pickSec !== state.meridianDraftPrimary) {
        state.meridianDraftSecondary = pickSec;
        playSwordChime('normal');
        renderCultivateTab();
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
          renderCultivateTab();
        }
        return;
      }
      if (e.target.closest('[data-bagua-detail-toggle]')) {
        state.baguaDetailOpen = !state.baguaDetailOpen;
        renderCultivateTab();
        return;
      }
      const cqCultBtn = e.target.closest('[data-xx-craft-qual]');
      if (cqCultBtn) {
        const pref = cqCultBtn.dataset.xxCraftQual || 'low';
        const res = await doAction('xx_craft_quality_set', { pref });
        if (res) { playSwordChime('normal'); renderCultivateTab(); }
        return;
      }
      const bgSel = e.target.closest('[data-bagua-select], [data-bagua-jump]');
      if (bgSel) {
        const nid = bgSel.dataset.baguaSelect || bgSel.dataset.baguaJump;
        if (nid) {
          state.baguaSelectedNode = nid;
          playSwordChime('normal');
          renderCultivateTab();
        }
        return;
      }
      const bgUnlock = e.target.closest('[data-bagua-unlock]');
      if (bgUnlock && !bgUnlock.disabled) {
        const nid = bgUnlock.getAttribute('data-bagua-unlock');
        const res = await doAction('xx_bagua_unlock', { node_id: nid });
        if (res) {
          state.baguaSelectedNode = nid;
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
          renderAll();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }
      if (e.target.closest('[data-xx-meridian-submit]')) {
        const primary = state.meridianDraftPrimary || 'metal';
        const secondary = state.meridianDraftSecondary || 'water';
        const res = await doAction('xx_meridian_set', { primary, secondary });
        if (res) {
          state.meridianEditing = false;
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
          renderAll();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }
      if (e.target.closest('[data-xx-meridian-edit]')) {
        const seCur = state.world?.xx?.sword_elements || {};
        state.meridianDraftPrimary = seCur.primary || 'metal';
        state.meridianDraftSecondary = seCur.secondary || 'water';
        state.meridianEditing = true;
        playSwordChime('normal');
        renderCultivateTab();
        return;
      }
      if (e.target.closest('[data-xx-meridian-cancel]')) {
        state.meridianEditing = false;
        playSwordChime('normal');
        renderCultivateTab();
        return;
      }
      if (e.target.closest('[data-xx-spell-auto]')) {
        const res = await doAction('xx_spell_auto_setup', {});
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
          renderCultivateTab();
        }
        return;
      }
      const clearSlotBtn = e.target.closest('[data-xx-clear-slot]');
      if (clearSlotBtn) {
        e.stopPropagation();
        const slot_idx = Number(clearSlotBtn.dataset.xxClearSlot || 0);
        const res = await doAction('xx_spell_equip', { slot_idx, spell_id: null });
        if (res) {
          playSwordChime('normal');
          renderCultivateTab();
        }
        return;
      }
      const selSlotEl = e.target.closest('[data-xx-select-slot]');
      if (selSlotEl) {
        state.selectedSpellSlot = Number(selSlotEl.dataset.xxSelectSlot || 0);
        playSwordChime('normal');
        renderCultivateTab();
        return;
      }
      const unlockSpellBtn = e.target.closest('[data-xx-spell-unlock]');
      if (unlockSpellBtn && !unlockSpellBtn.disabled) {
        const spell_id = unlockSpellBtn.dataset.xxSpellUnlock || '';
        const res = await doAction('xx_spell_unlock', { spell_id });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('crit');
          renderCultivateTab();
        }
        return;
      }
      const equipSpellBtn = e.target.closest('[data-xx-spell-equip]');
      if (equipSpellBtn) {
        const spell_id = equipSpellBtn.dataset.xxSpellEquip || '';
        const slot_idx = Number(state.selectedSpellSlot || 0);
        const res = await doAction('xx_spell_equip', { slot_idx, spell_id });
        if (res) {
          playSwordChime('normal');
          renderCultivateTab();
        }
        return;
      }
      const refBtn = e.target.closest('[data-xx-refine-el]');
      if (refBtn && !refBtn.disabled) {
        const element = refBtn.dataset.xxRefineEl || '';
        const stat = refBtn.dataset.xxRefineStat || 'power';
        const res = await doAction('xx_spell_refine', { element, stat });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('crit');
          renderCultivateTab();
        }
        return;
      }
      const swQuestBtn = e.target.closest('[data-xx-soul-quest-submit]');
      if (swQuestBtn && !swQuestBtn.disabled) {
        const res = await doAction('xx_soul_quest_submit', {});
        if (res) { InkVfx.spawnSpiritBurst(); playSwordChime('victory'); renderAll(); }
        return;
      }
      if (e.target.closest('[data-jump-soul-quest]')) {
        state.dongfuSeg = 'soul_quest';
        switchTab('dongfu');
        playSwordChime('normal');
        return;
      }
      if (e.target.closest('[data-xx-sword-forge]')) {
        const res = await doAction('xx_sword_forge_xx', {});
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
          renderAll();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }

      const lockedFeatEl = e.target.closest('[data-locked-feat]');
      if (lockedFeatEl) {
        const fk = lockedFeatEl.dataset.lockedFeat || 'cultivate';
        playSwordChime('normal');
        toast(getUnlockHint(fk));
        return;
      }
      const quickPill = e.target.closest('[data-df-quick-use]')?.dataset.dfQuickUse;
      if (quickPill) {
        const res = await doAction('dongfu_use_pill', { pill_id: quickPill });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
          if (res.message) toast(res.message);
        }
        return;
      }
      const tribEffBtnM = e.target.closest('[data-trib-pill-eff]');
      if (tribEffBtnM) {
        state.tribPillEffTarget = Math.max(1, Math.min(3, Number(tribEffBtnM.dataset.tribPillEff || 1)));
        playSwordChime('normal');
        renderCultivateTab();
        return;
      }
      if (e.target.closest('[data-guardian-toggle]')) {
        const curListed = Boolean(state.world?.ascension?.guardian_self?.listed);
        const res = await doAction('guardian_toggle', { listed: !curListed }, true);
        if (res?.issue) toast(res.issue);
        renderCultivateTab();
        return;
      }
      if (e.target.closest('[data-guardian-reports-toggle]')) {
        state.showGuardianReports = !state.showGuardianReports;
        if (state.showGuardianReports && Number(state.world?.ascension?.guardian_self?.unread_count || 0) > 0) {
          await doAction('guardian_reports_read', {}, false);
        }
        renderCultivateTab();
        return;
      }
      const rlAct = e.target.closest('[data-rl-act]')?.dataset.rlAct;
      if (rlAct) {
        if (rlAct === 'terrace' || rlAct === 'ascension_start' || rlAct === 'ascension_elixir') {
          await triggerAscension({ useElixir: rlAct === 'ascension_elixir' });
        } else if (rlAct === 'stage_task_claim') {
          const st = state.world?.stage_task || state.world?.progression?.stage_task;
          if (st?.id) {
            const res = await doAction('stage_task_claim', { task_id: st.id });
            if (res) {
              InkVfx.spawnSpiritBurst();
              playSwordChime('victory');
            }
          }
        } else if (rlAct === 'claim_idle_combat') {
          const res = await doAction('claim_idle_combat', {}, true);
          if (res?.offline_report) {
            showOfflineReportModal(res.offline_report);
          } else if (res?.issue) {
            toast(res.issue);
          }
        } else {
          await doAction(rlAct, {});
        }
        return;
      }

      const giftId = e.target.closest('[data-gift-id]')?.dataset.giftId;
      if (giftId) {
        const res = await doAction('spirit_gift', { gift_id: giftId }, true);
        if (res?.gift_result) {
          const gr = res.gift_result;
          if (gr.quote) {
            state.lastGiftQuote = gr.quote;
            spiritSay(gr.quote);
          }
          InkVfx.spawnSpiritBurst();
          playSwordChime('crit');
          toast(`赠予「${gr.gift_name}」：好感 +${gr.aff_gain} · 剑灵 +${gr.spirit_gain}`);
          renderCultivateTab();
        } else if (res?.issue) {
          toast(res.issue, true);
        }
        return;
      }
      const storyId = e.target.closest('[data-read-story]')?.dataset.readStory;
      if (storyId) {
        playSwordChime('normal');
        openStoryModal(storyId);
        return;
      }
      if (e.target.closest('[data-open-talent]')) {
        openTalentModal(false);
        return;
      }
      if (e.target.closest('[data-open-forge]')) {
        openForgeModal();
        return;
      }
      if (e.target.closest('[data-open-sword-studio]')) {
        openSwordStudio();
        return;
      }
      const coreEquipId = e.target.closest('[data-core-equip]')?.dataset.coreEquip;
      if (coreEquipId) {
        const res = await doAction('sword_core_equip', { core_id: coreEquipId });
        if (res) { playSwordChime('crit'); renderCultivateTab(); }
        return;
      }
      if (e.target.closest('[data-core-unequip]')) {
        const res = await doAction('sword_core_unequip', {});
        if (res) { playSwordChime('normal'); renderCultivateTab(); }
        return;
      }
      if (e.target.closest('[data-core-upgrade]')) {
        const res = await doAction('sword_core_upgrade', {});
        if (res) { playSwordChime('victory'); InkVfx.spawnSpiritBurst(); renderCultivateTab(); }
        return;
      }
      const coreSalvageId = e.target.closest('[data-core-salvage]')?.dataset.coreSalvage;
      if (coreSalvageId) {
        const res = await doAction('sword_core_salvage', { core_id: coreSalvageId });
        if (res) { playSwordChime('normal'); renderCultivateTab(); }
        return;
      }
      const coreSalvageLow = e.target.closest('[data-core-salvage-low]')?.dataset.coreSalvageLow;
      if (coreSalvageLow) {
        const res = await doAction('sword_core_salvage', { max_rarity: Number(coreSalvageLow) || 2 });
        if (res) { playSwordChime('normal'); renderCultivateTab(); }
        return;
      }
      const recycleTier = e.target.closest('[data-recycle-mats]')?.dataset.recycleMats;
      if (recycleTier) {
        const res = await doAction('sword_recycle_mats', { max_tier: Number(recycleTier) || 1 });
        if (res) { playSwordChime('crit'); renderCultivateTab(); }
        return;
      }
      if (e.target.closest('[data-replay-draw]')) {
        openTombDraw();
        return;
      }
      if (e.target.closest('[data-reincarnate]')) {
        if (!state.confirmReincarnate) {
          state.confirmReincarnate = true;
          renderCultivateTab();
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
        if (ok) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('ult');
        }
        return;
      }
      const preview = e.target.closest('[data-sp-preview]')?.dataset.spPreview;
      if (preview) {
        state.previewForm = preview;
        renderCultivateTab();
        return;
      }
      const spMorph = e.target.closest('[data-sp-morph]')?.dataset.spMorph;
      if (spMorph) {
        const ok = await doAction('spirit_morph', { form: spMorph });
        if (ok) {
          state.previewForm = null;
          InkVfx.spawnSpiritBurst();
          playSwordChime('ult');
        }
        return;
      }
      const act = e.target.closest('[data-sw-act]')?.dataset.swAct;
      if (act) {
        const args = act === 'sword_feed' ? { mode: 'gold' }
          : act === 'sword_refine' ? { locks: [], target_id: 0 }
          : {};
        const ok = await doAction(act, args);
        if (ok) { InkVfx.spawnSpiritBurst(); playSwordChime('crit'); }
        return;
      }
      const morph = e.target.closest('[data-sw-morph]')?.dataset.swMorph;
      if (morph) {
        await doAction('sword_morph', { morph });
        return;
      }
      const intent = e.target.closest('[data-sw-intent]')?.dataset.swIntent;
      if (intent) {
        await doAction('sword_intent', { intent });
      }
    });

    $('#pane-cultivate')?.addEventListener('change', (e) => {
      const tribGuardSel = e.target.closest('[data-trib-guardian]');
      if (tribGuardSel) {
        state.tribGuardianId = String(tribGuardSel.value || '');
        renderCultivateTab();
      }
    });

    $('#pane-dongfu')?.addEventListener('change', async (e) => {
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
      if (res) playSwordChime('normal');
    });

    $('#pane-dongfu')?.addEventListener('click', async (e) => {
      const dfPageBtn = e.target.closest('[data-df-page]');
      if (dfPageBtn) {
        const nextP = dfPageBtn.dataset.dfPage;
        if (nextP && ['schedule', 'gather', 'craft', 'furnace'].includes(nextP) && state.dongfuSeg !== nextP) {
          state.dongfuSeg = nextP;
          playSwordChime('normal');
          renderDongfuTab();
        }
        return;
      }
      const craftSubBtn = e.target.closest('[data-df-craft-sub]');
      if (craftSubBtn) {
        const nextS = craftSubBtn.dataset.dfCraftSub;
        if (nextS && ['alchemy', 'forge', 'cook', 'talisman'].includes(nextS) && state.dongfuCraftSub !== nextS) {
          state.dongfuCraftSub = nextS;
          state.dongfuSeg = 'craft';
          playSwordChime('normal');
          renderDongfuTab();
        }
        return;
      }
      const fCatBtn = e.target.closest('[data-furnace-cat]');
      if (fCatBtn) {
        state.furnaceCatFilter = fCatBtn.dataset.furnaceCat || 'all';
        playSwordChime('normal');
        renderDongfuTab();
        return;
      }
      const fRecBtn = e.target.closest('[data-furnace-rec]');
      if (fRecBtn) {
        state.furnaceRecipeId = fRecBtn.dataset.furnaceRec || '';
        playSwordChime('normal');
        renderDongfuTab();
        return;
      }
      const fCatalystBtn = e.target.closest('[data-furnace-catalyst]');
      if (fCatalystBtn) {
        state.furnaceCatalystId = fCatalystBtn.dataset.furnaceCatalyst || '';
        playSwordChime('normal');
        renderDongfuTab();
        return;
      }
      if (e.target.closest('[data-catalyst-craft]')) {
        const recId = state.furnaceRecipeId || '';
        const catId = state.furnaceCatalystId || '';
        const useUni = Boolean($('#m-cat-use-uni')?.checked);
        state.furnaceUseUni = useUni;
        if (!recId) { toast('请先择定一件炼制图谱', true); return; }
        const res = await doAction('xx_catalyst_craft', { recipe_id: recId, catalyst_id: catId, use_universal: useUni });
        if (res) { playSwordChime('victory'); InkVfx.spawnSpiritBurst(); renderDongfuTab(); }
        return;
      }
      const segBtn = e.target.closest('[data-df-seg]');
      if (segBtn) {
        const nextSeg = segBtn.dataset.dfSeg;
        if (nextSeg) {
          state.dongfuSeg = nextSeg;
          playSwordChime('normal');
          renderDongfuTab();
        }
        return;
      }

      const gFilterBtn = e.target.closest('[data-xx-gather-filter]');
      if (gFilterBtn) {
        const nextF = gFilterBtn.dataset.xxGatherFilter;
        if (nextF && ['herb', 'wood', 'mine', 'fish', 'treasure'].includes(nextF) && state.gatherFilter !== nextF) {
          state.gatherFilter = nextF;
          playSwordChime('normal');
          renderDongfuTab();
        }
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
        renderDongfuTab();
        const res = await doAction('xx_craft_quality_set', { pref });
        if (res) renderDongfuTab();
        return;
      }
      if (e.target.closest('[data-xx-toggle-locked-craft]')) {
        const allow = !Boolean(state.world?.xx?.allow_consume_locked);
        const res = await doAction('xx_craft_locked_pref_set', { allow });
        if (res) {
          playSwordChime('normal');
          renderDongfuTab();
        }
        return;
      }

      const wsUpBtn = e.target.closest('[data-xx-workshop-up]');
      if (wsUpBtn && !wsUpBtn.disabled) {
        const res = await doAction('xx_workshop_upgrade', { workshop_id: wsUpBtn.dataset.xxWorkshopUp });
        if (res) { playSwordChime('victory'); renderDongfuTab(); }
        return;
      }

      const swGatherBtn = e.target.closest('[data-xx-soul-gather]');
      if (swGatherBtn && !swGatherBtn.disabled) {
        const res = await doAction('xx_soul_worker_set', { mode: 'gather', target_id: swGatherBtn.dataset.xxSoulGather });
        if (res) { playSwordChime('victory'); renderDongfuTab(); }
        return;
      }
      const swCraftBtn = e.target.closest('[data-xx-soul-craft]');
      if (swCraftBtn && !swCraftBtn.disabled) {
        const res = await doAction('xx_soul_worker_set', { mode: 'craft', target_id: swCraftBtn.dataset.xxSoulCraft });
        if (res) { playSwordChime('victory'); renderDongfuTab(); }
        return;
      }
      if (e.target.closest('[data-xx-soul-stop]')) {
        const res = await doAction('xx_soul_worker_set', { mode: 'idle', target_id: '' });
        if (res) { playSwordChime('normal'); renderDongfuTab(); }
        return;
      }
      const swQuestBtn = e.target.closest('[data-xx-soul-quest-submit]');
      if (swQuestBtn && !swQuestBtn.disabled) {
        const res = await doAction('xx_soul_quest_submit', {});
        if (res) { InkVfx.spawnSpiritBurst(); playSwordChime('victory'); renderDongfuTab(); }
        return;
      }

      const tFilterBtn = e.target.closest('[data-xx-talisman-filter]');
      if (tFilterBtn) {
        const nextT = tFilterBtn.dataset.xxTalismanFilter;
        if (nextT && ['jewelry', 'talisman'].includes(nextT) && state.talismanFilter !== nextT) {
          state.talismanFilter = nextT;
          playSwordChime('normal');
          renderDongfuTab();
        }
        return;
      }

      const fFilterBtn = e.target.closest('[data-xx-forge-filter]');
      if (fFilterBtn) {
        const nextF = fFilterBtn.dataset.xxForgeFilter;
        if (nextF && ['smelt', 'tool', 'gear', 'sand'].includes(nextF) && state.forgeFilter !== nextF) {
          state.forgeFilter = nextF;
          playSwordChime('normal');
          renderDongfuTab();
        }
        return;
      }

      const gatherBtn = e.target.closest('[data-xx-sched-gather]');
      if (gatherBtn && !gatherBtn.disabled) {
        const target_id = gatherBtn.dataset.xxSchedGather || '';
        const count = Number(gatherBtn.dataset.xxCount || 0);
        const loop = gatherBtn.dataset.xxLoop === '1';
        const queue = gatherBtn.dataset.xxQueue === '1';
        const res = await doAction('xx_schedule_set', { mode: 'gather', target_id, count, loop, queue });
        if (res) {
          playSwordChime('normal');
          renderAll();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }

      const craftBtn = e.target.closest('[data-xx-sched-craft]');
      if (craftBtn && !craftBtn.disabled) {
        const target_id = craftBtn.dataset.xxSchedCraft || '';
        const count = Number(craftBtn.dataset.xxCount || 0);
        const loop = craftBtn.dataset.xxLoop === '1';
        const queue = craftBtn.dataset.xxQueue === '1';
        const res = await doAction('xx_schedule_set', { mode: 'craft', target_id, count, loop, queue });
        if (res) {
          playSwordChime('crit');
          renderAll();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }

      if (e.target.closest('[data-xx-sched-stop]')) {
        const res = await doAction('xx_schedule_stop', {});
        if (res) {
          playSwordChime('normal');
          renderAll();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }

      if (e.target.closest('[data-xx-sched-resume]')) {
        const res = await doAction('xx_schedule_resume', {});
        if (res) {
          playSwordChime('crit');
          renderAll();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }

      const qDelBtn = e.target.closest('[data-xx-queue-del]');
      if (qDelBtn) {
        const index = Number(qDelBtn.dataset.xxQueueDel ?? -1);
        const res = await doAction('xx_schedule_queue_del', { index });
        if (res) {
          playSwordChime('normal');
          renderDongfuTab();
        }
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
          renderDongfuTab();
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

      const selectHerbBtn = e.target.closest('[data-df-select-herb]');
      if (selectHerbBtn) {
        const herbId = selectHerbBtn.dataset.dfSelectHerb || 'lingcao';
        if (state.dongfuSelectedHerb !== herbId) {
          state.dongfuSelectedHerb = herbId;
          playSwordChime('normal');
          renderDongfuTab();
        }
        return;
      }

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

      const lifeStopBtn = e.target.closest('[data-life-queue-stop]');
      if (lifeStopBtn) {
        const skill = lifeStopBtn.dataset.lifeQueueStop || state.dongfuSeg || 'herbs';
        const res = await doAction('life_queue_stop', { skill });
        if (res) playSwordChime('normal');
        return;
      }

      const pillConsumeBtn = e.target.closest('[data-pill-consume]');
      if (pillConsumeBtn && !pillConsumeBtn.disabled) {
        const pillId = pillConsumeBtn.dataset.pillConsume || '';
        const res = await doAction('pill_consume', { pill_id: pillId });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
        }
        return;
      }

      const craftUseBtn = e.target.closest('[data-craft-use]');
      if (craftUseBtn && !craftUseBtn.disabled) {
        const itemId = craftUseBtn.dataset.craftUse || '';
        const res = await doAction('craft_use_item', { item_id: itemId });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
        }
        return;
      }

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
            InkVfx.spawnSpiritBurst();
            playSwordChime('normal');
            toast(res.message || `已改种【${selName}】`);
          }
        } else if (isReady) {
          const res = await doAction('dongfu_plot_harvest', { plot_idx: plotIdx });
          if (res) {
            InkVfx.spawnSpiritBurst();
            playSwordChime('victory');
            const gained = Number(res.herbs_gained ?? res.harvest_result?.herbs_gained ?? res.harvest_result?.herbs ?? 0);
            toast(res.message || (gained > 0 ? `收获灵草 +${fmtNum(gained)}` : `已收获【${curCropName}】！`));
          }
        } else {
          playSwordChime('normal');
          toast(`【${curCropName}】生长中 (${pct}%)，点上方种子可随时换种！`);
        }
        return;
      }

      const unlockPlotBtn = e.target.closest('[data-df-unlock-plot]');
      if (unlockPlotBtn) {
        const plotIdx = Number(unlockPlotBtn.dataset.dfUnlockPlot || 0);
        const res = await doAction('dongfu_plot_unlock', { plot_idx: plotIdx });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('crit');
          toast(res.message || `已开垦第 ${plotIdx + 1} 号灵田！`);
        }
        return;
      }

      const soulBtn = e.target.closest('[data-df-soul]');
      if (soulBtn) {
        const soulId = soulBtn.dataset.dfSoul;
        const role = soulBtn.dataset.dfNextRole || 'farm';
        const res = await doAction('dongfu_assign_soul', { soul_id: soulId, role });
        if (res) {
          playSwordChime('normal');
          toast(res.message || `分魂已调任「${dongfuRoleName(role)}」`);
        }
        return;
      }

      const deployBtn = e.target.closest('[data-df-deploy-slot]');
      if (deployBtn) {
        const slot = Number(deployBtn.dataset.dfDeploySlot);
        const arrayId = deployBtn.dataset.dfDeployId;
        const res = await doAction('dongfu_deploy_array', { slot, array_id: arrayId });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('crit');
          if (res.message) toast(res.message);
        }
        return;
      }

      const upSlotBtn = e.target.closest('[data-df-upgrade-slot]');
      if (upSlotBtn) {
        const slot = Number(upSlotBtn.dataset.dfUpgradeSlot);
        const res = await doAction('dongfu_upgrade_array', { slot });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('crit');
          if (res.message) toast(res.message);
        }
        return;
      }

      const rmSlotBtn = e.target.closest('[data-df-remove-slot]');
      if (rmSlotBtn) {
        const slot = Number(rmSlotBtn.dataset.dfRemoveSlot);
        const res = await doAction('dongfu_remove_array', { slot });
        if (res) {
          playSwordChime('normal');
          if (res.message) toast(res.message);
        }
        return;
      }

      const recipeBtn = e.target.closest('[data-df-recipe]');
      if (recipeBtn) {
        const pillId = recipeBtn.dataset.dfRecipe;
        const res = await doAction('dongfu_set_recipe', { pill_id: pillId });
        if (res) {
          playSwordChime('normal');
          if (res.message) toast(res.message);
        }
        return;
      }

      const brewBtn = e.target.closest('[data-df-brew]');
      if (brewBtn) {
        const pillId = brewBtn.dataset.dfBrew;
        const res = await doAction('dongfu_brew_pill', { pill_id: pillId });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('crit');
          if (res.message) toast(res.message);
        }
        return;
      }

      const useBtn = e.target.closest('[data-df-use]');
      if (useBtn && !useBtn.disabled) {
        const pillId = useBtn.dataset.dfUse;
        const res = await doAction('dongfu_use_pill', { pill_id: pillId });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
          if (res.message) toast(res.message);
        }
        return;
      }

      const actBtn = e.target.closest('[data-df-act]');
      if (!actBtn || actBtn.disabled) return;
      const act = actBtn.dataset.dfAct;
      if (act === 'harvest_all') {
        const res = await doAction('dongfu_harvest_all', {});
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
          toast(res.message || '剑灵已总收洞府灵脉产出！');
        }
      } else if (act === 'split_soul') {
        const res = await doAction('dongfu_split_soul', {});
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('ult');
          if (res.message) toast(res.message);
        }
      } else if (act === 'plot_harvest_all') {
        const res = await doAction('dongfu_plot_harvest', { plot_idx: -1 });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
          const gained = Number(res.herbs_gained ?? res.harvest_result?.herbs_gained ?? res.harvest_result?.herbs ?? 0);
          toast(res.message || (gained > 0 ? `收获灵草 +${fmtNum(gained)}` : '灵田成熟灵草已尽数收获！'));
        }
      } else if (act === 'upgrade_farm') {
        const res = await doAction('dongfu_upgrade_farm', {});
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('crit');
          if (res.message) toast(res.message);
        }
      } else if (act === 'upgrade_alchemy') {
        const res = await doAction('dongfu_upgrade_alchemy', {});
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('crit');
          if (res.message) toast(res.message);
        }
      } else if (act === 'scout') {
        const res = await doAction('dongfu_scout', {});
        if (res) {
          const cd = Number(res.world?.dongfu?.exploration?.scout_cooldown_sec || 15);
          state.dongfuScoutReadyAt = Date.now() + cd * 1000;
          InkVfx.spawnSpiritBurst();
          playSwordChime('crit');
          toast(res.message || '剑灵已探查洞府深处，带回些许灵韵！');
        }
      }
    });

    // 多词条法器详情浮窗：点击关闭或外部点击收起
    $('#artifact-tooltip')?.addEventListener('click', (e) => {
      if (e.target.closest('#btn-close-artifact-tip')) {
        hideArtifactTooltip(true);
      }
    });
    document.addEventListener('click', (e) => {
      if (!state.activeTipPinned) return;
      if (e.target.closest('#artifact-tooltip') || e.target.closest('[data-artifact-kind]')) return;
      hideArtifactTooltip(true);
    });

    function lookupArtifactFromEl(el) {
      if (!el || !state.world) return null;
      const w = state.world;
      const v = state.view || {};
      const wornMap = normalizeWornMap(w.equipment || v.equipment || w.worn || {});
      const kind = el.dataset.artifactKind;
      if (kind === 'worn') {
        const slotKey = el.dataset.artifactSlot || '';
        const slotDef = EQUIP_SLOTS_8.find((s) => s.key === slotKey);
        const item = slotDef ? findWornBySlot(wornMap, slotDef) : wornMap[slotKey];
        if (!item) return null;
        return { item, wornCur: item, isWorn: true, tipKey: 'worn:' + slotKey };
      }
      if (kind === 'bag') {
        const id = el.dataset.selectBagItem;
        const bag = readBagItems(w, v);
        const item = bag.find((it) => String(it?.id) === String(id));
        if (!item) return null;
        const wornCur = findWornForItemSlot(wornMap, item.slot);
        return { item, wornCur, isWorn: false, tipKey: 'bag:' + String(id) };
      }
      return null;
    }

    $('#pane-bag')?.addEventListener('pointerover', (e) => {
      if (e.pointerType !== 'mouse' || state.activeTipPinned) return;
      const el = e.target.closest('[data-artifact-kind]');
      if (!el) return;
      const found = lookupArtifactFromEl(el);
      if (!found) return;
      showArtifactTooltip(found.item, found.wornCur, el, {
        isWorn: found.isWorn,
        tipKey: found.tipKey,
        pinned: false,
        clientX: e.clientX,
        clientY: e.clientY,
      });
    });

    $('#pane-bag')?.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || state.activeTipPinned) return;
      const tip = $('#artifact-tooltip');
      if (!tip || tip.hidden) return;
      const el = e.target.closest('[data-artifact-kind]');
      if (!el) {
        hideArtifactTooltip(false);
        return;
      }
      positionArtifactTooltip(tip, el, e.clientX, e.clientY);
    });

    $('#pane-bag')?.addEventListener('pointerout', (e) => {
      if (e.pointerType !== 'mouse' || state.activeTipPinned) return;
      const fromEl = e.target.closest('[data-artifact-kind]');
      const toEl = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('[data-artifact-kind]') : null;
      if (fromEl && fromEl !== toEl) {
        hideArtifactTooltip(false);
      }
    });

    $('#pane-bag')?.addEventListener('change', (e) => {
      const protChk = e.target.closest('[data-xx-toggle-protect]');
      if (protChk) {
        state.useProtectOnEnhance = Boolean(protChk.checked);
      }
    });

    $('#pane-bag')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target && e.target.id === 'm-mall-redeem-input') {
        e.preventDefault();
        $('#pane-bag [data-xx-redeem-code]')?.click();
      }
    });

    const handleBagPaneClick = async (e) => {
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
            renderBagTab();
            const res = await doAction('xx_wardrobe_equip', { skin_id: sid });
            if (res?.world) root.HeroWardrobe?.syncFromWorld?.(res.world);
            renderBagTab();
          } else {
            state.armoryPreviewSkinId = sid;
            playSwordChime('normal');
            renderBagTab();
            toast('预览该款水墨立绘 · 前往「设置 → 剑修衣橱」可购置穿戴');
          }
        }
        return;
      }

      if (e.target.matches('[data-close-gear-sheet]') || e.target.closest('button[data-close-gear-sheet]')) {
        state.selectedWornSlot = null;
        state.selectedBagItemId = null;
        renderBagTab();
        return;
      }

      const bagSegBtn = e.target.closest('[data-bag-seg]');
      if (bagSegBtn) {
        const nextSeg = bagSegBtn.dataset.bagSeg;
        if (nextSeg && ['equip', 'inv', 'wh', 'market', 'mall'].includes(nextSeg) && state.bagSeg !== nextSeg) {
          state.bagSeg = nextSeg;
          hideArtifactTooltip(true);
          playSwordChime('normal');
          renderBagTab();
        }
        return;
      }

      if (e.target.closest('[data-xx-monthly-claim]')) {
        const res = await doAction('xx_monthly_claim', {});
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('coin');
          renderAll();
        }
        return;
      }

      const rechBtn = e.target.closest('[data-xx-recharge-sim]');
      if (rechBtn && !rechBtn.disabled) {
        const pack_id = rechBtn.dataset.xxRechargeSim || '';
        const res = await doAction('xx_recharge_sim', { pack_id });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
          renderAll();
        }
        return;
      }

      if (e.target.closest('[data-xx-redeem-code]')) {
        const inp = $('#m-mall-redeem-input');
        const code = String(inp?.value || '').trim();
        if (!code) {
          toast('请输入兑换码', true);
          return;
        }
        if (inp) {
          inp.value = '';
          inp.blur();
        }
        const res = await doAction('xx_redeem_code', { code });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
          renderAll();
        }
        return;
      }

      const mallBuyBtn = e.target.closest('[data-xx-mall-buy]');
      if (mallBuyBtn && !mallBuyBtn.disabled) {
        const item_id = mallBuyBtn.dataset.xxMallBuy || '';
        const res = await doAction('xx_mall_buy', { item_id });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('coin');
          renderAll();
        }
        return;
      }

      if (e.target.closest('[data-toggle-enh-protect]')) {
        state.useProtectOnEnhance = !state.useProtectOnEnhance;
        playSwordChime('normal');
        renderBagTab();
        return;
      }

      if (e.target.closest('[data-toggle-enh-lucky]')) {
        state.useLuckyOnEnhance = !state.useLuckyOnEnhance;
        playSwordChime('normal');
        renderBagTab();
        return;
      }

      const mSubBtn = e.target.closest('[data-xx-market-sub]');
      if (mSubBtn) {
        state.marketSubTab = mSubBtn.dataset.xxMarketSub === 'sell' ? 'sell' : 'buy';
        playSwordChime('normal');
        renderBagTab();
        return;
      }
      const mCatBtn = e.target.closest('[data-xx-market-cat]');
      if (mCatBtn) {
        state.marketCatFilter = mCatBtn.dataset.xxMarketCat || 'all';
        playSwordChime('normal');
        renderBagTab();
        return;
      }

      const mBuyBtn = e.target.closest('[data-xx-market-buy]');
      if (mBuyBtn && !mBuyBtn.disabled) {
        const good_id = mBuyBtn.dataset.xxMarketBuy;
        const qty = Number(mBuyBtn.dataset.xxQty || 1);
        const res = await doAction('xx_market_buy', { good_id, qty });
        if (res) {
          playSwordChime('coin');
          renderBagTab();
        }
        return;
      }
      const whFilterBtn = e.target.closest('[data-xx-wh-filter]');
      if (whFilterBtn) {
        const nextF = whFilterBtn.dataset.xxWhFilter;
        if (nextF && ['all', 'pill', 'mat', 'tool'].includes(nextF) && state.whFilter !== nextF) {
          state.whFilter = nextF;
          playSwordChime('normal');
          renderBagTab();
        }
        return;
      }
      const slotClearBtn = e.target.closest('[data-xx-slot-clear]');
      if (slotClearBtn) {
        const b = slotClearBtn.dataset.xxSlotClear;
        if (b === 'inventory') state.selectedInvKey = '';
        else state.selectedWhKey = '';
        renderBagTab();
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
            if (res) {
              InkVfx.spawnSpiritBurst();
              playSwordChime('victory');
              renderAll();
              root.ScheduleModal?.refresh?.();
            }
            return;
          }
          if (slotPickBtn.dataset.xxSlotTool === '1') {
            const tool_slot = slotPickBtn.dataset.xxSlotToolSlot || '';
            const res = await doAction('xx_equip_tool', { tool_slot, item_id, quality });
            if (res) {
              InkVfx.spawnSpiritBurst();
              playSwordChime('crit');
              renderAll();
              root.ScheduleModal?.refresh?.();
            }
            return;
          }
          state[selProp] = '';
          renderBagTab();
          return;
        }
        state[selProp] = key;
        playSwordChime('normal');
        renderBagTab();
        return;
      }
      if (e.target.closest('[data-xx-deposit-all]')) {
        const res = await doAction('xx_bag_deposit_all', {});
        if (res) {
          state.selectedInvKey = '';
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
          renderAll();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }
      const useBtn = e.target.closest('[data-xx-bag-use]');
      if (useBtn) {
        const item_id = useBtn.dataset.xxBagUse || '';
        const quality = useBtn.dataset.xxQual || 'common';
        const use_talisman = useBtn.dataset.xxUseTalisman === '1';
        const res = await doAction('xx_bag_use', { item_id, quality, qty: 1, use_talisman });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
          renderAll();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }
      const toolBtn = e.target.closest('[data-xx-equip-tool]');
      if (toolBtn) {
        const item_id = toolBtn.dataset.xxEquipTool || '';
        const tool_slot = toolBtn.dataset.xxToolSlot || '';
        const quality = toolBtn.dataset.xxQual || '';
        const res = await doAction('xx_equip_tool', { tool_slot, item_id, quality });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('crit');
          renderAll();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }
      const sellBtn = e.target.closest('[data-xx-bag-sell]');
      if (sellBtn && !sellBtn.disabled) {
        const source = sellBtn.dataset.xxBagSell || 'warehouse';
        const item_id = sellBtn.dataset.xxItem || '';
        const quality = sellBtn.dataset.xxQual || 'common';
        const qty = Number(sellBtn.dataset.xxQty || 1);
        const res = await doAction('xx_bag_sell', { source, item_id, quality, qty });
        if (res) {
          playSwordChime('normal');
          renderAll();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }
      if (e.target.closest('[data-xx-sell-batch-low]')) {
        const res = await doAction('xx_bag_sell', { source: 'warehouse', batch_low: true });
        if (res) {
          playSwordChime('victory');
          renderAll();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }
      const wdBtn = e.target.closest('[data-xx-withdraw]');
      if (wdBtn) {
        const item_id = wdBtn.dataset.xxWithdraw || '';
        const quality = wdBtn.dataset.xxQual || 'common';
        const qty = Number(wdBtn.dataset.xxQty || 1);
        const res = await doAction('xx_bag_withdraw', { item_id, quality, qty });
        if (res) {
          playSwordChime('normal');
          renderBagTab();
        }
        return;
      }
      const lockBtn = e.target.closest('[data-xx-bag-lock]');
      if (lockBtn) {
        const key = lockBtn.dataset.xxBagLock || '';
        const res = await doAction('xx_bag_lock', { source: 'warehouse', key });
        if (res) {
          playSwordChime('normal');
          renderBagTab();
        }
        return;
      }
      const appBtn = e.target.closest('[data-xx-item-appraise]');
      if (appBtn && !appBtn.disabled) {
        const slot_or_id = appBtn.dataset.xxItemAppraise || '';
        const res = await doAction('xx_item_appraise', { slot_or_id });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
          renderAll();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }
      const enhBtn = e.target.closest('[data-xx-gear-enhance]');
      if (enhBtn && !enhBtn.disabled) {
        const slot_or_id = enhBtn.dataset.xxGearEnhance || '';
        const res = await doAction('xx_gear_enhance', {
          slot_or_id,
          use_protect: Boolean(state.useProtectOnEnhance),
          use_lucky: Boolean(state.useLuckyOnEnhance),
        });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('crit');
          renderAll();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }
      const xferBtn = e.target.closest('[data-xx-gear-transfer]');
      if (xferBtn && !xferBtn.disabled) {
        const from_id = xferBtn.dataset.fromId || '';
        const to_id = xferBtn.dataset.toId || '';
        if (from_id && to_id) {
          const res = await doAction('xx_gear_transfer', { from_id, to_id });
          if (res) {
            InkVfx.spawnSpiritBurst();
            playSwordChime('victory');
            renderAll();
            root.ScheduleModal?.refresh?.();
          }
        }
        return;
      }
      const repBtn = e.target.closest('[data-xx-gear-repair]');
      if (repBtn) {
        const slot_or_id = repBtn.dataset.xxGearRepair || '';
        const res = await doAction('xx_gear_repair', { slot_or_id });
        if (res) {
          playSwordChime('normal');
          renderAll();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }
      const decBtn = e.target.closest('[data-xx-gear-decompose]');
      if (decBtn) {
        const item_id = decBtn.dataset.xxGearDecompose || '';
        const res = await doAction('xx_gear_decompose', { item_id });
        if (res) {
          state.selectedBagItemId = null;
          playSwordChime('normal');
          renderAll();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }

      if (e.target.closest('[data-open-codex]')) {
        playSwordChime('normal');
        openCodexModal(state.codexTab || 'mobs');
        return;
      }
      const wornSlotEl = e.target.closest('[data-artifact-kind="worn"]');
      if (wornSlotEl) {
        const slotKey = wornSlotEl.dataset.artifactSlot || '';
        state.selectedWornSlot = state.selectedWornSlot === slotKey ? null : slotKey;
        hideArtifactTooltip(true);
        playSwordChime('normal');
        renderBagTab();
        return;
      }
      const selItem = e.target.closest('[data-select-bag-item]')?.dataset.selectBagItem;
      if (selItem !== undefined) {
        hideArtifactTooltip(true);
        state.selectedBagItemId = String(state.selectedBagItemId) === String(selItem) ? null : selItem;
        playSwordChime('normal');
        renderBagTab();
        return;
      }
      const equipId = e.target.closest('[data-equip-bag-item]')?.dataset.equipBagItem;
      if (equipId) {
        hideArtifactTooltip(true);
        const res = await doAction('bag_equip_item', { item_id: equipId });
        if (res) {
          state.selectedBagItemId = null;
          InkVfx.spawnSpiritBurst();
          playSwordChime('crit');
          spiritSay('新法宝灵气充沛，主人战力大增！');
        }
        return;
      }
      const meltId = e.target.closest('[data-melt-bag-item]')?.dataset.meltBagItem;
      if (meltId) {
        hideArtifactTooltip(true);
        const res = await doAction('bag_melt_item', { item_id: meltId });
        if (res) {
          state.selectedBagItemId = null;
          InkVfx.spawnSpiritBurst();
          playSwordChime('normal');
          spiritSay('融剑化灵，我的剑意更精纯了！');
        }
        return;
      }
      const act = e.target.closest('[data-bag-act]')?.dataset.bagAct;
      if (!act) return;
      hideArtifactTooltip(true);
      if (act === 'toggle_hide_junk_drops') {
        await toggleHideJunkDrops();
      } else if (act === 'bag_toggle_auto_sort') {
        const res = await doAction('bag_toggle_auto_sort', {});
        if (res) {
          playSwordChime('normal');
          if (res.message) toast(res.message);
        }
      } else if (act === 'bag_reclaim_junk') {
        const res = await doAction('bag_reclaim_junk', {});
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
          if (res.message) toast(res.message);
          spiritSay('废宝尽化灵金与剑灵，行囊清朗如新！');
        }
      } else if (act === 'toggle_auto_melt') {
        await doAction('sword_toggle_recycle', {});
      } else if (act === 'toggle_auto_eq') {
        const cfg = state.world?.mir_skills?.idle_config || {};
        const cur = cfg.auto_equip !== 'off';
        await doAction('mir_idle_config', {
          move_mode: cfg.move_mode || 'chase',
          dodge_mode: cfg.dodge_mode || 'smart',
          skill_mode: cfg.skill_mode || 'auto',
          target_mode: cfg.target_mode || 'nearest',
          auto_equip: cur ? 'off' : 'on',
        });
      } else if (act === 'bag_equip_recommended') {
        const res = await doAction('bag_equip_recommended', {});
        if (res) {
          state.selectedBagItemId = null;
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
        }
      } else if (act === 'bag_melt_inferior') {
        const res = await doAction('bag_melt_inferior', {});
        if (res) {
          state.selectedBagItemId = null;
          InkVfx.spawnSpiritBurst();
          playSwordChime('crit');
        }
      } else {
        await doAction(act, {});
      }
    };
    gearSheetClickHandler = handleBagPaneClick;
    $('#pane-bag')?.addEventListener('click', handleBagPaneClick);

    $('#pane-cultivate')?.addEventListener('change', (e) => {
      const tribGuardSel = e.target.closest('[data-trib-guardian]');
      if (tribGuardSel) {
        state.tribGuardianId = String(tribGuardSel.value || '');
        renderCultivateTab();
      }
    });

    $('#pane-dongfu')?.addEventListener('change', async (e) => {
      const ingSel = e.target.closest('[data-xx-ing-qual]');
      if (!ingSel) return;
      const item_id = ingSel.dataset.xxIngQual || '';
      const need = Number(ingSel.dataset.xxIngNeed || 1);
      const pref = ingSel.value || 'auto';
      ingSel.blur?.();
      const res = await doAction('xx_craft_item_qual_set', { item_id, pref, need });
      if (res) playSwordChime('normal');
      renderDongfuTab();
    });

    $('#pane-adventure')?.addEventListener('change', async (e) => {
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
          renderAdventureTab();
        }
        return;
      }
      const sel = e.target.closest('[data-xx-mind-field]');
      if (!sel) return;
      const field = sel.dataset.xxMindField || '';
      const val = Number(sel.value || 30);
      if (field) {
        const res = await doAction('xx_mind_set', { [field]: val });
        if (res) playSwordChime('normal');
      }
    });

    $('#pane-adventure')?.addEventListener('click', async (e) => {
      if (e.target.closest('[data-adv-back-hub]')) {
        state.advHubView = 'hub';
        playSwordChime('normal');
        renderAdventureTab();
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
        renderAdventureTab();
        return;
      }
      if (e.target.closest('[data-raid-autofill]')) {
        const pRole = String(state.world?.xx?.bagua?.coop_profile?.primary_role || 'burst');
        const allRoles = ['tank', 'healer', 'buffer', 'aoe', 'burst'];
        const fill = allRoles.filter((r) => r !== pRole).slice(0, 4);
        while (fill.length < 4) fill.push('burst');
        const res = await doAction('xx_raid_set_squad', { roles: fill });
        if (res) { playSwordChime('normal'); renderAdventureTab(); }
        return;
      }

      if (e.target.closest('[data-raid-report-toggle]')) {
        state.coopRaidReportOpen = !(state.coopRaidReportOpen !== false);
        playSwordChime('normal');
        renderAdventureTab();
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
            InkVfx.spawnSpiritBurst();
            playSwordChime('victory');
          } else {
            playSwordChime('normal');
          }
          renderAdventureTab();
        }
        return;
      }
      const topAdvSegBtn = e.target.closest('[data-adv-top-seg]');
      if (topAdvSegBtn) {
        const nextSeg = topAdvSegBtn.dataset.advTopSeg || 'hunt';
        if (['hunt', 'commission', 'codex'].includes(nextSeg) && state.advSeg !== nextSeg) {
          state.advSeg = nextSeg;
          playSwordChime('normal');
          renderAdventureTab();
        }
        return;
      }
      const commBtn = e.target.closest('[data-xx-comm-id]');
      if (commBtn && !commBtn.disabled) {
        const commission_id = commBtn.dataset.xxCommId || '';
        const res = await doAction('xx_commission_claim', { commission_id });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
          renderAll();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }
      const chestBtn = e.target.closest('[data-xx-chest-at]');
      if (chestBtn && !chestBtn.disabled) {
        const chest_at = Number(chestBtn.dataset.xxChestAt || 0);
        const res = await doAction('xx_commission_claim', { chest_at });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
          renderAll();
    root.ScheduleModal?.refresh?.();
        }
        return;
      }
      const goMarketBtn = e.target.closest('[data-go-market-tab]');
      if (goMarketBtn) {
        state.bagSeg = 'market';
        state.marketSubTab = 'buy';
        state.marketCatFilter = goMarketBtn.dataset.goMarketTab || 'all';
        switchTab('bag');
        playSwordChime('normal');
        return;
      }
      if (e.target.closest('[data-v2-mind-toggle]')) {
        state.advMindOpen = !state.advMindOpen;
        renderAdventureTab();
        return;
      }
      const presetBtn = e.target.closest('[data-xx-mind-preset]');
      if (presetBtn) {
        const preset = presetBtn.dataset.xxMindPreset || 'balanced';
        const res = await doAction('xx_mind_set', { preset });
        if (res) {
          playSwordChime('normal');
          renderAdventureTab();
        }
        return;
      }
      const stratBtn = e.target.closest('[data-xx-mind-strategy]');
      if (stratBtn) {
        const strategy = stratBtn.dataset.xxMindStrategy || 'combo';
        const res = await doAction('xx_mind_set', { strategy });
        if (res) {
          playSwordChime('normal');
          renderAdventureTab();
        }
        return;
      }
      const learnFormBtn = e.target.closest('[data-learn-formation]');
      if (learnFormBtn && !learnFormBtn.disabled) {
        const formationId = learnFormBtn.dataset.learnFormation || '';
        const res = await doAction('formation_learn', { formation_id: formationId });
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
        }
        return;
      }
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
        if (res) playSwordChime('normal');
        return;
      }
      const srBtn = e.target.closest('[data-spirit-realm-id]');
      if (srBtn && !srBtn.disabled) {
        const realmId = srBtn.dataset.spiritRealmId || '';
        const realmName = srBtn.dataset.spiritRealmName || realmId;
        const res = await doAction('spirit_realm_challenge', { realm_id: realmId });
        if (res) {
          const srRes = res.spirit_realm_result || {};
          if (srRes.victory !== false) {
            InkVfx.spawnSpiritBurst();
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
      const lockedFeatEl = e.target.closest('[data-locked-feat]');
      if (lockedFeatEl) {
        const fk = lockedFeatEl.dataset.lockedFeat || 'advanced';
        playSwordChime('normal');
        toast(getUnlockHint(fk));
        return;
      }
      const modeBtn = e.target.closest('[data-adv-mode]');
      if (modeBtn) {
        const nextMode = modeBtn.dataset.advMode === 'squad' ? 'squad' : 'solo';
        state.adventureMode = nextMode;
        playSwordChime('normal');
        await doAction('squad_set_mode', { mode: nextMode }, true);
        renderAdventureTab();
        return;
      }
      if (e.target.closest('[data-squad-create]')) {
        const res = await doAction('squad_create_room', {});
        if (res) {
          state.adventureMode = 'squad';
          playSwordChime('crit');
          renderAdventureTab();
        }
        return;
      }
      if (e.target.closest('[data-squad-leave]')) {
        const res = await doAction('squad_leave_room', {});
        if (res) {
          state.adventureMode = 'solo';
          playSwordChime('normal');
          renderAdventureTab();
        }
        return;
      }
      if (e.target.closest('[data-squad-join-input]')) {
        const inp = $('#m-squad-join-code');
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
          renderAdventureTab();
        }
        return;
      }
      const joinRoomBtnM = e.target.closest('[data-squad-join-code]');
      if (joinRoomBtnM) {
        const code = joinRoomBtnM.dataset.squadJoinCode || '';
        const res = await doAction('squad_join_room', { room_code: code });
        if (res) {
          state.adventureMode = 'squad';
          playSwordChime('victory');
          renderAdventureTab();
        }
        return;
      }
      const copyRoomBtn = e.target.closest('[data-copy-room]');
      if (copyRoomBtn) {
        const code = copyRoomBtn.dataset.copyRoom || '';
        await copyInviteText(`墨鱼修仙·剑队口令 #${code}`);
        playSwordChime('normal');
        toast('已复制组队口令，发到群里约同道挂机！');
        return;
      }
      const squadAreaBtn = e.target.closest('[data-squad-area]');
      if (squadAreaBtn) {
        const nextArea = squadAreaBtn.dataset.squadArea || '';
        if (nextArea && state.squadTargetArea !== nextArea) {
          state.squadTargetArea = nextArea;
          playSwordChime('normal');
          renderAdventureTab();
        }
        return;
      }
      const squadRallyBtn = e.target.closest('[data-squad-rally]');
      if (squadRallyBtn && !squadRallyBtn.disabled) {
        const area = squadRallyBtn.dataset.rallyArea || state.squadTargetArea || state.world?.zone?.area || '0:稻草人';
        const name = squadRallyBtn.dataset.rallyName || loreText(String(area).replace(/^\d+:/, ''));
        state.adventureMode = 'squad';
        state.squadTargetArea = area;
        const res = await doAction('squad_rally', { area, mode: 'squad' });
        if (!res) return;
        await doAction('zone_hunt', { skill_id: primarySkillId() }, true);
        const bonusPct = Number(state.world?.squad_idle?.synergy_exp_pct ?? 20);
        playSwordChime('victory');
        toast(`全队已集结【${name}】· +${bonusPct}% 组队修为挂机中！`);
        spiritSay(`五人剑队已集结「${name}」，护盾与回春就位！`);
        switchTab('dao');
        return;
      }
      const segBtn = e.target.closest('[data-adv-seg]');
      if (segBtn) {
        const nextSeg = segBtn.dataset.advSeg === 'trial' ? 'trial' : 'tomb';
        if (state.adventureSubTab !== nextSeg) {
          state.adventureSubTab = nextSeg;
          playSwordChime('normal');
          renderAdventureTab();
        }
        return;
      }
      const caiPresetBtn = e.target.closest('[data-cai-preset]');
      if (caiPresetBtn) {
        const preset = caiPresetBtn.dataset.caiPreset;
        const res = await doAction('xx_combat_ai_set', { preset });
        if (res) { playSwordChime('normal'); renderAdventureTab(); }
        return;
      }
      const caiFieldBtn = e.target.closest('[data-cai-field]');
      if (caiFieldBtn) {
        const field = caiFieldBtn.dataset.caiField;
        const rawVal = caiFieldBtn.dataset.caiVal;
        const val = (field === 'hp_pct' || field === 'mp_pct') ? Number(rawVal) : rawVal;
        const res = await doAction('xx_combat_ai_set', { [field]: val });
        if (res) { playSwordChime('normal'); renderAdventureTab(); }
        return;
      }
      const caiToggleBtn = e.target.closest('[data-cai-toggle]');
      if (caiToggleBtn) {
        const field = caiToggleBtn.dataset.caiToggle;
        const cur = state.world?.xx?.combat_ai?.[field] !== false;
        const res = await doAction('xx_combat_ai_set', { [field]: !cur });
        if (res) { playSwordChime('normal'); renderAdventureTab(); }
        return;
      }
      if (e.target.closest('[data-maiden-drill]')) {
        const res = await doAction('xx_maiden_start_drill', {});
        if (res) { playSwordChime('ult'); toast('已开启10分钟演武兽潮，双倍修为生效中！'); renderAdventureTab(); }
        return;
      }
      const maidenGateBtn = e.target.closest('[data-maiden-gate]');
      if (maidenGateBtn) {
        const gate = maidenGateBtn.dataset.maidenGate;
        const res = await doAction('xx_maiden_join_gate', { gate });
        if (res) { playSwordChime('crit'); renderAdventureTab(); }
        return;
      }
      if (e.target.closest('[data-maiden-strike]')) {
        const res = await doAction('xx_maiden_strike', {});
        if (res) { playSwordChime('crit'); renderAdventureTab(); }
        return;
      }
      if (e.target.closest('[data-maiden-summon-boss]')) {
        const res = await doAction('xx_maiden_summon_boss', {});
        if (res) { playSwordChime('ult'); toast('世界Boss已降临主城门！'); renderAdventureTab(); }
        return;
      }
      if (e.target.closest('[data-maiden-claim-base]')) {
        const res = await doAction('xx_maiden_claim_base', {});
        if (res) { playSwordChime('victory'); toast('已领取基础守城赏！'); renderAdventureTab(); }
        return;
      }
      if (e.target.closest('[data-maiden-chest]')) {
        const res = await doAction('xx_maiden_pickup_chest', {});
        if (res) { playSwordChime('victory'); toast('已拾取护城天女地面宝箱！'); renderAdventureTab(); }
        return;
      }
      if (e.target.closest('[data-open-codex]')) {
        playSwordChime('normal');
        openCodexModal(state.codexTab || 'mobs');
        return;
      }
      if (e.target.closest('[data-return-battle]')) {
        switchTab('dao');
        playSwordChime('normal');
        return;
      }
      if (e.target.closest('[data-retreat-boss]')) {
        await doAction('boss_retreat', {});
        renderAdventureTab();
        return;
      }
      if (e.target.closest('[data-finish-trial]')) {
        await finishEndlessTrial(false);
        renderAdventureTab();
        return;
      }
      if (e.target.closest('[data-start-trial]')) {
        await startEndlessTrial();
        return;
      }
      if (e.target.closest('[data-open-adventure]')) {
        await triggerAndOpenAdventure();
        return;
      }
      if (e.target.closest('[data-party-trinity]')) {
        const res = await doAction('party_quick_trinity', {});
        if (res) {
          InkVfx.spawnSpiritBurst();
          playSwordChime('victory');
        }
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
      if (kickId) {
        await doAction('party_dismiss', { ally_id: kickId });
        return;
      }
      const bossBtn = e.target.closest('[data-boss-id]');
      if (bossBtn && !bossBtn.disabled) {
        const bossId = bossBtn.dataset.bossId;
        const activeBoss = state.world?.sword_tomb?.active_battle || null;
        if (activeBoss && activeBoss.boss_id === bossId) {
          switchTab('dao');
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
          switchTab('dao');
        }
        return;
      }
      const btn = e.target.closest('[data-go-area]');
      if (!btn || btn.disabled) return;
      const area = btn.dataset.goArea;
      const name = btn.dataset.goName || loreText(area.replace(/^\d+:/, ''));
      if (state.adventureMode === 'solo' || state.world?.squad_idle?.mode === 'squad') {
        await doAction('squad_set_mode', { mode: 'solo', area }, true);
      }
      const resSched = await doAction('xx_schedule_set', { mode: 'hunt', target_id: area, count: 0, loop: true });
      if (!resSched) return;
      toast('已开启狩猎日程 · ' + name);
      spiritSay('前方乃是「' + name + '」，飞剑护道！');
      switchTab('dao');
    });
  }

  async function poll() {
    const authVisible = Boolean($('#auth-overlay') && !$('#auth-overlay').hidden);
    if (!document.hidden && !state.busy && !state.tribulating && !authVisible && state.session?.authenticated !== false) {
      try { applySession(await api('session')); } catch {}
    }
    const fast = Boolean(state.world?.sword_tomb?.active_battle || state.world?.endless_trial?.active);
    state.pollTimer = setTimeout(poll, fast ? 1200 : state.world?.zone?.hunting ? 2800 : 4500);
  }

  function startAmbientSlash() {
    state.autoSlashTimer = setInterval(() => {
      if (!document.hidden && !state.tribulating && state.tab === 'dao' && !state.mobileLockCasting && (state.world?.zone?.hunting || state.world?.endless_trial?.active)) {
        triggerSlashVisual(false);
        chargeIntent(10);
      }
    }, 1050);

    // 移动端锁敌持续御剑施法循环 (~880ms 间隔，带并发防重入保护)
    state.mobileCastTimer = setInterval(() => {
      if (
        !document.hidden
        && !state.tribulating
        && state.tab === 'dao'
        && state.mobileLockCasting
        && !state.mobileCastInFlight
        && !isAnyModalOpen()
        && state.world
      ) {
        void executeLockedSpellCast(null);
      }
    }, 880);

    // 三段式实时自动助战与剑技演武定时器（剑胚助战 / 游龙穿刺 / 回旋剑轮）
    state.skillTickTimer = setInterval(() => {
      if (document.hidden || state.tribulating || state.tab !== 'dao' || !state.world || state.cardLiteMode) return;
      const now = Date.now();
      const evo = state.world.sword_evolution || {};
      const rStage = Number(evo.realm_stage ?? 0);
      const unlocked = Array.isArray(evo.unlocked_skill_ids) ? evo.unlocked_skill_ids : [];
      const pal = MORPH_PALETTES[state.world?.flying_sword?.morph || 'qing'] || MORPH_PALETTES.qing;
      const ab = readAbility();
      const isBoss = !!state.world.sword_tomb?.active_battle;

      // 1. 凡胎境：剑胚自动飞出助战（层数越高间隔越短、伤害越强！）
      if (rStage === 0) {
        const iv = Number(evo.embryo_assist?.interval_ms || 3800);
        if (now - state.lastAssistAt >= iv) {
          state.lastAssistAt = now;
          const pct = Number(evo.embryo_assist?.power_pct || 65) / 100;
          const dmg = Math.max(8, Math.round(ab.dcMax * pct));
          const res = InkVfx.triggerEmbryoAssist(dmg, '#8a6f47');
          if (res.hit) {
            spawnFloat(`剑胚助战 -${fmtNum(dmg)}`, 'is-loot', -26);
            if (res.slain > 0) {
              addCombo(res.slain);
              if (!isBoss) queueWaveSweep(res.slain);
            }
          }
        }
      }

      // 2. 炼体四层/运剑45s+：灵剑剑技「游龙穿刺」每 2.8s 连刺 3 只妖物
      if (unlocked.includes('dragon') && now - state.lastDragonAt >= 2800) {
        state.lastDragonAt = now;
        const dmg = Math.max(14, Math.round(ab.dcMax * 1.15));
        const res = InkVfx.triggerDragonPierce(dmg, pal.vfx);
        if (res.hitCount > 0) {
          spawnFloat(`游龙穿刺 ×${res.hitCount}`, 'is-exp', 24);
          if (res.slain > 0) {
            addCombo(res.slain);
            if (!isBoss) queueWaveSweep(res.slain);
          }
        }
      }

      // 3. 炼体七层/运剑100s+：灵剑剑技「回旋剑轮」持续绞杀近身妖潮
      if (unlocked.includes('wheel') && now - state.lastWheelAt >= 850) {
        state.lastWheelAt = now;
        const dmg = Math.max(10, Math.round(ab.dcMax * 0.72));
        const res = InkVfx.tickSwordWheel(dmg, pal.vfx);
        if (res.slain > 0) {
          addCombo(res.slain);
          if (!isBoss) queueWaveSweep(res.slain);
        }
      }

      // 4. 五人剑阵小队协同出招（盾坦嘲讽 / 法控八卦定身 / 青莲群疗 / 雷剑符剑清场）
      if (isSquadActive(state.world) && (state.world.party?.allies?.length || 0) > 0 && now - state.lastPartyCoopAt >= 2600) {
        state.lastPartyCoopAt = now;
        const coop = InkVfx.triggerPartyCoop(Math.max(12, Math.round(ab.dcMax * 0.95)));
        if (coop.label) {
          spawnFloat(coop.label, 'is-exp', Math.round((Math.random() - 0.5) * 34));
        }
        if (coop.slain > 0) {
          addCombo(coop.slain);
          if (!isBoss) queueWaveSweep(coop.slain);
        }
      }
    }, 450);

    state.bossTickTimer = setInterval(() => {
      if (document.hidden) return;
      if (state.world?.sword_tomb?.active_battle || state.world?.endless_trial?.active) {
        updateBossCountdown();
      }
      if (state.world?.spirit_bond?.active_skill) {
        updateSpiritSkillButton();
      }
      if (state.tab === 'dao' && state.world) {
        renderMobileLockCombatBar();
      }
      if (state.tab === 'dongfu' && state.dongfuSeg === 'explore' && state.dongfuScoutReadyAt > 0) {
        const scoutBtn = $('#btn-dongfu-scout');
        if (scoutBtn) {
          const left = Math.max(0, Math.ceil((state.dongfuScoutReadyAt - Date.now()) / 1000));
          if (left > 0) {
            scoutBtn.disabled = true;
            const lbl = `探查冷却 ${left}s`;
            if (scoutBtn.textContent !== lbl) scoutBtn.textContent = lbl;
          } else {
            state.dongfuScoutReadyAt = 0;
            scoutBtn.disabled = false;
            const total = Number(state.world?.dongfu?.exploration?.total_scouts || 0);
            scoutBtn.textContent = `剑灵探查 · 已探${fmtNum(total)}次`;
          }
        }
      }
    }, 200);
  }

  let gestureShieldInstalled = false;
  function installBrowserGestureShield() {
    if (gestureShieldInstalled) return;
    gestureShieldInstalled = true;
    const isEditable = (el) => {
      if (!el || el.nodeType !== 1) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };

    document.addEventListener('contextmenu', (e) => {
      if (isEditable(e.target)) return;
      e.preventDefault();
    }, { capture: true });

    document.addEventListener('dragstart', (e) => {
      if (isEditable(e.target)) return;
      e.preventDefault();
    }, { capture: true });

    document.addEventListener('mousedown', (e) => {
      if (e.button === 1 || e.button === 3 || e.button === 4) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, { capture: true });

    document.addEventListener('auxclick', (e) => {
      e.preventDefault();
      e.stopPropagation();
    }, { capture: true });

    root.addEventListener('wheel', (e) => {
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        e.preventDefault();
      }
    }, { passive: false, capture: true });

    for (const evtName of ['gesturestart', 'gesturechange', 'gestureend']) {
      document.addEventListener(evtName, (e) => {
        e.preventDefault();
      }, { passive: false, capture: true });
    }

    const blockPinch = (e) => {
      if (e.touches && e.touches.length >= 2) {
        e.preventDefault();
      }
    };
    document.addEventListener('touchstart', blockPinch, { passive: false, capture: true });
    document.addEventListener('touchmove', blockPinch, { passive: false, capture: true });

    root.addEventListener('keydown', (e) => {
      if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        return;
      }
      if (e.key === 'Backspace' && !isEditable(e.target)) {
        e.preventDefault();
        return;
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key === '+' || e.key === '=' || e.key === '-' || e.key === '_' || e.key === '0'
          || e.code === 'NumpadAdd' || e.code === 'NumpadSubtract' || e.code === 'Numpad0')
      ) {
        e.preventDefault();
      }
    }, { capture: true });
  }

  const INK_HELP_TOPICS = {
    realm: {
      title: '境界破境与吐纳说明',
      items: [
        '<b>行中修</b>：静室吐纳获 1.0× 修为（且增长功法熟练，每小时 1% 顿悟），猎妖 0.8×、采集 0.5×、炼制 0.4×。',
        '<b>手动晋阶</b>：小层修为满后需服对应晋阶丹突破（普通=1效，劣丹=0.5效）；大境界满层需渡天劫，溢出修为完整保留。',
        '<b>每日丹额</b>：每日补充 50 剂修为丹额度，最多可累积 150 剂。',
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
    dongfu: {
      title: '洞府日程与百艺',
      items: [
        '<b>日程排程</b>：点击顶部日程条即可打开排程卷，支持拖拽排序，并可按「小时」或「次数」自由编排采炼与斩妖队列。',
        '<b>灵膳与丹毒</b>：灵膳 0 丹毒，提供 30 分钟斩妖/吐纳增益；丹药过量会积攒丹毒（每秒自然衰减 -1）。',
        '<b>剑魂分工预告</b>：筑基后唤醒剑魂，后续可指派剑魂协同分担采药、炼丹与守阵事务。',
      ],
    },
    bag: {
      title: '行囊、灵仓与法器说明',
      items: [
        '<b>自动溢入灵仓</b>：随身行囊 28 格满后自动转入百格洞府灵仓；炼丹、锻器、晋阶均自动联动灵仓取料。',
        '<b>锁定与回收</b>：灵仓物品可锁定防误售，NPC 95% 原价回收。',
        '<b>法器鉴宝与强化</b>：+1~+4 稳升不掉级，使用「鉴宝符」可激发稀有灵纹词条。',
      ],
    },
  };

  function openInkHelpModal(topicKey) {
    const modal = $('#ink-help-modal');
    const body = $('#ink-help-body');
    const spec = INK_HELP_TOPICS[topicKey] || INK_HELP_TOPICS.realm;
    if (!modal || !body || !spec) return;
    body.innerHTML = `
      <div class="ink-help-head">
        <h3>${esc(spec.title)}</h3>
        <button type="button" class="icon-btn-sm" data-help-close="1" aria-label="关闭说明">×</button>
      </div>
      <ul class="ink-help-list">
        ${spec.items.map((it) => `<li>${it}</li>`).join('')}
      </ul>
      <button type="button" class="btn-ink is-primary" style="width:100%;" data-help-close="1">明白了</button>
    `;
    modal.hidden = false;
  }

  function closeInkHelpModal() {
    const modal = $('#ink-help-modal');
    if (modal) modal.hidden = true;
  }

  function installHelpModalEvents() {
    document.addEventListener('click', (e) => {
      if (e.target.closest('#btn-mobile-inbox')) {
        const m = $('#mobile-inbox-modal');
        if (m) {
          m.hidden = false;
          state.hudCache.inboxLogFp = '';
          syncMobileInboxBadge(state.world);
          playSwordChime('normal');
        }
        return;
      }
      if (e.target.closest('#btn-close-mobile-inbox') || e.target?.id === 'mobile-inbox-modal') {
        const m = $('#mobile-inbox-modal');
        if (m) m.hidden = true;
        return;
      }
      const inboxTabBtn = e.target.closest('[data-mob-inbox-tab]');
      if (inboxTabBtn) {
        const rawT = inboxTabBtn.dataset.mobInboxTab || 'guide';
        const nextTab = ['guide', 'logs', 'server', 'chat'].includes(rawT) ? rawT : 'guide';
        state.mobInboxTab = nextTab;
        $$('[data-mob-inbox-tab]').forEach((b) => {
          const on = b.dataset.mobInboxTab === nextTab;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        ['guide', 'logs', 'server', 'chat'].forEach((k) => {
          const p = $(`#mob-inbox-pane-${k}`);
          if (p) p.hidden = k !== nextTab;
        });
        state.hudCache.inboxLogFp = '';
        state.hudCache.mobSrvFp = '';
        state.hudCache.mobChatFp = '';
        state.hudCache.mobTodoFp = '';
        syncMobileInboxBadge(state.world);
        return;
      }
      const todoJumpBtn = e.target.closest('[data-msg-todo-jump]');
      if (todoJumpBtn) {
        const [tabKey, subKey] = String(todoJumpBtn.dataset.msgTodoJump || '').split(':');
        const m = $('#mobile-inbox-modal');
        if (m) m.hidden = true;
        if (tabKey === 'cultivate') {
          if (subKey) state.cultivateSeg = subKey;
          setTab('cultivate');
        } else if (tabKey === 'dongfu') {
          if (subKey) state.dongfuSeg = subKey;
          setTab('dongfu');
        }
        playSwordChime('normal');
        return;
      }
      const renDivMob = e.target.closest('[data-rename-divine]');
      if (renDivMob) {
        const itemId = renDivMob.dataset.renameDivine || '';
        const curNm = renDivMob.dataset.curName || '';
        const nextNm = window.prompt('为天地级神兵镌刻全服唯一名号（2~12字）：', curNm);
        if (nextNm && nextNm.trim() && nextNm.trim() !== curNm) {
          doAction('divine_weapon_rename', { item_id: itemId, name: nextNm.trim() }).then((res) => {
            if (res) {
              playSwordChime('victory');
              state.hudCache.mobSrvFp = '';
              syncMobileInboxBadge(state.world);
            }
          });
        }
        return;
      }
      const mobEmoBtn = e.target.closest('[data-mob-world-emote]');
      if (mobEmoBtn) {
        const emote = mobEmoBtn.dataset.mobWorldEmote || '';
        if (emote) {
          doAction('world_say', { emote }).then((res) => {
            if (res && res.world_chat && state.world) {
              state.world.world_chat = res.world_chat;
              state.hudCache.mobChatFp = '';
              syncMobileInboxBadge(state.world);
            }
          });
        }
        return;
      }
      // Auto-close mobile inbox when user taps a navigation button inside it
      if (e.target.closest('#mobile-inbox-modal #mobile-prog-strip, #mobile-inbox-modal #btn-guide-go, #mobile-inbox-modal #btn-guide-intro, #mobile-inbox-modal #sched-strip-main')) {
        const m = $('#mobile-inbox-modal');
        if (m) setTimeout(() => { m.hidden = true; }, 60);
      }
      const mapBtn = e.target.closest('[data-mobile-world-map-switch]');
      if (mapBtn) {
        e.stopPropagation();
        const mid = mapBtn.getAttribute('data-mobile-world-map-switch');
        if (mid) void switchMobileWorldMap(mid);
        return;
      }
      const btn = e.target.closest('[data-help-topic]');
      if (btn) {
        e.stopPropagation();
        playSwordChime('normal');
        openInkHelpModal(btn.getAttribute('data-help-topic'));
        return;
      }
      if (e.target.closest('[data-help-close]') || e.target?.id === 'ink-help-modal') {
        closeInkHelpModal();
      }
    });

    document.addEventListener('submit', (e) => {
      if (e.target?.id !== 'mob-chat-form') return;
      e.preventDefault();
      const inp = $('#mob-chat-input');
      const text = String(inp?.value || '').trim();
      if (!text) return;
      if (inp) inp.value = '';
      doAction('world_say', { text }).then((res) => {
        if (res && res.world_chat && state.world) {
          state.world.world_chat = res.world_chat;
          state.hudCache.mobChatFp = '';
          syncMobileInboxBadge(state.world);
        }
      });
    });
  }

  async function boot() {
    installBrowserGestureShield();
    installHelpModalEvents();
    bindEvents();
    InkVfx.init();
    SwipeTrail.init();
    root.WebGLInkStage?.setPaused?.(document.hidden || state.tab !== 'dao');
    try { applySession(await api('session')); }
    catch { renderAuth(); }
    finally {
      if (!state._moyuLoaderFinished) {
        state._moyuLoaderFinished = true;
        root.MoyuLoader?.finish?.();
      }
    }
    poll();
    startAmbientSlash();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
