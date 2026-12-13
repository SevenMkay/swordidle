/*
 * SongUiV2 — 《一剑问道》宋刻宣纸鎏金 V2 纯 SVG 矢量组件库
 * 供移动端 (index.html / sword-idle.js) 与桌面端 (web.html / web-world.js) 共同调用
 * 100% 纯程序化矢量 SVG，零位图依赖，保证全站统一视觉框架。
 */
(function (root) {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * 顶部货币纯矢量图标（对应简约顶栏：灵金元宝 / 灵符玉露）
   */
  function currencyIcoSvg(kind) {
    if (kind === 'gold') {
      return `<svg class="v2-cur-svg" viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
        <defs><linearGradient id="v2gGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f6dd90"/><stop offset="55%" stop-color="#d49e3a"/><stop offset="100%" stop-color="#9e6d1c"/></linearGradient></defs>
        <path d="M2.5 11.2 C3.2 14.5 6 16.2 10 16.2 C14 16.2 16.8 14.5 17.5 11.2 L16.2 8.2 C14.5 9.6 12.6 10.2 10 10.2 C7.4 10.2 5.5 9.6 3.8 8.2 Z" fill="url(#v2gGold)" stroke="#6d4912" stroke-width="1.15" stroke-linejoin="round"/>
        <ellipse cx="10" cy="8.2" rx="4.2" ry="2.2" fill="#f9e6a8" stroke="#7d5516" stroke-width="1"/>
        <path d="M7.6 8.2 Q10 6.8 12.4 8.2" fill="none" stroke="#b68026" stroke-width="0.9"/>
      </svg>`;
    }
    return `<svg class="v2-cur-svg" viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
      <defs><linearGradient id="v2gJade" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#9be0cb"/><stop offset="55%" stop-color="#3c8e78"/><stop offset="100%" stop-color="#1e5749"/></linearGradient></defs>
      <circle cx="10" cy="10" r="7.4" fill="url(#v2gJade)" stroke="#1a4a3d" stroke-width="1.2"/>
      <circle cx="10" cy="10" r="5" fill="none" stroke="#d9f4eb" stroke-width="0.8" opacity="0.72"/>
      <rect x="7.8" y="7.8" width="4.4" height="4.4" rx="0.6" transform="rotate(45 10 10)" fill="#f5f0e4" stroke="#1e5749" stroke-width="1"/>
    </svg>`;
  }

  /**
   * 修行 · 境界破境：青铜八卦圆环进度（纯 SVG，彻底解决细长条文字拥挤/溢出）
   */
  function realmRingSvg(pct, isReady, centerTop, centerSub) {
    const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
    const r = 46;
    const circ = +(2 * Math.PI * r).toFixed(2);
    const dash = +(circ * (1 - clamped / 100)).toFixed(2);
    const gid = isReady ? 'v2RingReady' : 'v2RingProg';
    const trigramAngles = [0, 45, 90, 135, 180, 225, 270, 315];
    const trigramMarks = trigramAngles.map((deg, idx) => {
      const broken = idx % 2 === 1;
      return `<g transform="rotate(${deg} 70 70)">
        <line x1="63" y1="9" x2="77" y2="9" stroke="#b39662" stroke-width="1.4" stroke-linecap="round" opacity="0.72"/>
        ${broken
          ? `<line x1="63" y1="12.5" x2="68.5" y2="12.5" stroke="#b39662" stroke-width="1.3" stroke-linecap="round" opacity="0.68"/><line x1="71.5" y1="12.5" x2="77" y2="12.5" stroke="#b39662" stroke-width="1.3" stroke-linecap="round" opacity="0.68"/>`
          : `<line x1="63" y1="12.5" x2="77" y2="12.5" stroke="#b39662" stroke-width="1.3" stroke-linecap="round" opacity="0.68"/>`}
      </g>`;
    }).join('');

    return `<div class="v2-realm-ring-wrap ${isReady ? 'is-ready' : ''}">
      <svg class="v2-realm-ring-svg" viewBox="0 0 140 140" width="136" height="136" role="img" aria-label="修为进度 ${clamped}%">
        <defs>
          <linearGradient id="v2RingProg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#3c8a74"/>
            <stop offset="55%" stop-color="#255d4f"/>
            <stop offset="100%" stop-color="#b89146"/>
          </linearGradient>
          <linearGradient id="v2RingReady" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#e5be6a"/>
            <stop offset="55%" stop-color="#c48a2c"/>
            <stop offset="100%" stop-color="#a83226"/>
          </linearGradient>
          <radialGradient id="v2RingBg" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stop-color="#fffdf8"/>
            <stop offset="100%" stop-color="#efe6d2"/>
          </radialGradient>
        </defs>
        ${trigramMarks}
        <circle cx="70" cy="70" r="53" fill="none" stroke="#c8b083" stroke-width="1" stroke-dasharray="3 3" opacity="0.72"/>
        <circle cx="70" cy="70" r="46" fill="url(#v2RingBg)" stroke="rgba(166,138,88,0.28)" stroke-width="8"/>
        <circle cx="70" cy="70" r="46" fill="none" stroke="url(#${gid})" stroke-width="7.5" stroke-linecap="round"
          stroke-dasharray="${circ}" stroke-dashoffset="${dash}" transform="rotate(-90 70 70)"/>
        <circle cx="70" cy="70" r="38" fill="none" stroke="#b8985c" stroke-width="0.9" opacity="0.55"/>
        <text x="70" y="67" text-anchor="middle" font-size="22" font-weight="800" fill="${isReady ? '#8f291e' : '#1f1b16'}" font-family="serif">${esc(centerTop)}</text>
        <text x="70" y="86" text-anchor="middle" font-size="11.5" font-weight="700" fill="${isReady ? '#255d4f' : '#6c604d'}" letter-spacing="1.2">${esc(centerSub)}</text>
      </svg>
    </div>`;
  }

  /**
   * 修行 · 本命锻剑：青铜八卦剑座底座（叠加在本命飞剑 SVG 下方）
   */
  function swordPedestalSvg() {
    return `<svg class="v2-sword-pedestal-svg" viewBox="0 0 220 68" aria-hidden="true">
      <defs>
        <linearGradient id="v2PedTop" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#8b7042"/>
          <stop offset="50%" stop-color="#d6ba80"/>
          <stop offset="100%" stop-color="#8b7042"/>
        </linearGradient>
        <radialGradient id="v2PedGlow" cx="50%" cy="35%" r="55%">
          <stop offset="0%" stop-color="rgba(54,132,108,0.28)"/>
          <stop offset="100%" stop-color="rgba(54,132,108,0)"/>
        </radialGradient>
      </defs>
      <ellipse cx="110" cy="30" rx="88" ry="26" fill="url(#v2PedGlow)"/>
      <path d="M36 42 L36 50 C36 60 184 60 184 50 L184 42 Z" fill="#6b5633" stroke="#47371d" stroke-width="1.2"/>
      <ellipse cx="110" cy="42" rx="74" ry="16" fill="url(#v2PedTop)" stroke="#5c4724" stroke-width="1.3"/>
      <ellipse cx="110" cy="42" rx="58" ry="11.5" fill="#f3ebd8" stroke="#9b7d49" stroke-width="1" opacity="0.88"/>
      <ellipse cx="110" cy="42" rx="34" ry="6.5" fill="none" stroke="#255d4f" stroke-width="1.1" stroke-dasharray="4 3" opacity="0.72"/>
      <circle cx="110" cy="42" r="4.5" fill="#255d4f" opacity="0.75"/>
    </svg>`;
  }

  /**
   * 洞府 · 二列图谱工坊：纯矢量宋刻百艺徽章（采集 / 炼丹 / 锻器 / 灵膳 / 制符）
   */
  /* ==================== 全量 76 件装备 / 灵饰 / 五艺工具水墨图谱解析 ==================== */
  const EQUIP_ART_VER = 'inkA1';
  const SET_TIER_MAP = {
    bamboo_body: 1,
    creek_edge: 2,
    tomb_intent: 3,
    void_array: 4,
    crimson_burn: 5,
    frost_sovereign: 6,
    lotus_dao: 7,
  };

  const TOOL_ID_SET = new Set([
    'pick_bronze', 'pick_iron', 'pick_dark', 'pick_star', 'pick_immortal',
    'axe_bronze', 'axe_iron', 'axe_dark', 'axe_thunder', 'axe_immortal',
    'sickle_bronze', 'sickle_iron', 'sickle_dark', 'sickle_jade', 'sickle_immortal',
    'rod_bronze', 'rod_iron', 'rod_dark', 'rod_abyss', 'rod_immortal',
    'compass_bronze', 'compass_iron', 'compass_dark', 'compass_taixu', 'compass_immortal',
  ]);

  const TOOL_NAME_TO_ID = [
    ['开天玄金镐', 'pick_immortal'], ['星陨灵镐', 'pick_star'], ['玄铁矿镐', 'pick_dark'], ['精铁矿镐', 'pick_iron'], ['青铜矿镐', 'pick_bronze'],
    ['斩仙扶桑斧', 'axe_immortal'], ['紫霄雷斧', 'axe_thunder'], ['玄铁灵斧', 'axe_dark'], ['精铁灵斧', 'axe_iron'], ['青铜灵斧', 'axe_bronze'],
    ['神农百草镰', 'sickle_immortal'], ['青莲玉镰', 'sickle_jade'], ['玄铁药镰', 'sickle_dark'], ['精铁药镰', 'sickle_iron'], ['青铜药镰', 'sickle_bronze'],
    ['太公垂星竿', 'rod_immortal'], ['寒渊龙竿', 'rod_abyss'], ['玄铁灵竿', 'rod_dark'], ['精铁灵竿', 'rod_iron'], ['青铜灵竿', 'rod_bronze'],
    ['混元周天罗盘', 'compass_immortal'], ['太虚定龙盘', 'compass_taixu'], ['玄铁寻龙罗盘', 'compass_dark'], ['精铁寻龙罗盘', 'compass_iron'], ['青铜寻龙罗盘', 'compass_bronze'],
  ];

  const TOOL_SLOT_DEFAULT_ID = {
    mine: 'pick_bronze',
    wood: 'axe_bronze',
    herb: 'sickle_bronze',
    fish: 'rod_bronze',
    treasure: 'compass_bronze',
  };

  function resolveToolId(slotKey, toolIdOrName) {
    const raw = String(toolIdOrName || '').trim();
    if (raw && TOOL_ID_SET.has(raw)) return raw;
    if (raw) {
      for (const [cn, id] of TOOL_NAME_TO_ID) {
        if (raw.includes(cn)) return id;
      }
      const isPick = /镐/.test(raw);
      const isAxe = /斧/.test(raw);
      const isSickle = /镰/.test(raw);
      const isRod = /竿|钓/.test(raw);
      const isCompass = /罗盘|定龙盘/.test(raw);
      if (isPick || isAxe || isSickle || isRod || isCompass) {
        const prefix = isPick ? 'pick' : isAxe ? 'axe' : isSickle ? 'sickle' : isRod ? 'rod' : 'compass';
        if (/开天|斩仙|神农|太公|混元|仙/.test(raw)) return `${prefix}_immortal`;
        if (/星陨|紫霄|青莲|寒渊|太虚/.test(raw)) {
          return prefix === 'pick' ? 'pick_star' : prefix === 'axe' ? 'axe_thunder' : prefix === 'sickle' ? 'sickle_jade' : prefix === 'rod' ? 'rod_abyss' : 'compass_taixu';
        }
        if (/玄铁/.test(raw)) return `${prefix}_dark`;
        if (/精铁/.test(raw)) return `${prefix}_iron`;
        return `${prefix}_bronze`;
      }
    }
    return TOOL_SLOT_DEFAULT_ID[String(slotKey || '').toLowerCase()] || '';
  }

  function resolveToolArtUrl(slotKey, toolIdOrName) {
    const id = resolveToolId(slotKey, toolIdOrName);
    return id ? `./assets/equip-ink/${id}.png?v=${EQUIP_ART_VER}` : '';
  }

  function resolveEquipSlotKey(slot, name) {
    const s = String(slot || '').trim();
    const n = String(name || '').trim();
    const combined = `${s} ${n}`;
    if (/玉佩/.test(s) || (/佩/.test(n) && !/项链|链/.test(s))) return 'jade';
    if (/项链|链/.test(s) || (/链/.test(n) && !/剑|袍|冠|腕|带|履|佩|戒/.test(s))) return 'neck';
    if (/玉戒|戒指|戒|扳指/.test(s) || /戒|扳指/.test(n)) return 'ring';
    if (/武器|飞剑|剑/.test(s) && !/剑冠|剑带|剑履/.test(s)) return 'weapon';
    if (/道袍|衣服|袍|甲|鹤氅/.test(s)) return 'robe';
    if (/剑冠|头盔|冠|帽/.test(s)) return 'crown';
    if (/护腕|手镯|腕|镯/.test(s)) return 'bracer';
    if (/腰带|剑带|带/.test(s)) return 'belt';
    if (/剑履|靴子|履|靴/.test(s)) return 'boots';
    // Fallback by name when slot is generic/omitted
    if (/佩/.test(combined)) return 'jade';
    if (/链/.test(combined)) return 'neck';
    if (/戒|扳指/.test(combined)) return 'ring';
    if (/袍|氅|衣|甲/.test(combined)) return 'robe';
    if (/冠|盔/.test(combined)) return 'crown';
    if (/腕|镯/.test(combined)) return 'bracer';
    if (/带/.test(combined)) return 'belt';
    if (/履|靴/.test(combined)) return 'boots';
    if (/剑|刃|刀/.test(combined)) return 'weapon';
    return 'weapon';
  }

  function resolveEquipTier(tierOrItem, name, isJewelry) {
    const item = (tierOrItem && typeof tierOrItem === 'object') ? tierOrItem : null;
    const nm = String(name || item?.name || item?.item_name || '');
    if (item) {
      const gt = Number(item.gear_tier || 0);
      if (Number.isFinite(gt) && gt >= 1) return Math.max(1, Math.min(isJewelry ? 3 : 7, Math.round(gt)));
      const sid = String(item.set_id || '');
      if (sid && SET_TIER_MAP[sid]) return Math.min(isJewelry ? 3 : 7, SET_TIER_MAP[sid]);
    }
    if (isJewelry) {
      if (/古冢|太虚|镇灵佩|赤纹戒|墨玉|玄铁/.test(nm)) return 3;
      if (/寒潭|精铁|冰心|玄锋|淬灵/.test(nm)) return 2;
      if (/青云|青竹|青铜/.test(nm)) return 1;
    } else {
      if (/青莲|大道|造化|玉清|承露|混元|步仙/.test(nm)) return 7;
      if (/玄霜|御极|鹤氅|冰魄|寒玉|玉衡|踏雪/.test(nm)) return 6;
      if (/赤霄|焚天|流火|凤翎|炽焰|烈阳|踏火/.test(nm)) return 5;
      if (/太虚|紫极|星纹|阵纹|星枢|步虚/.test(nm)) return 4;
      if (/古冢|玄铁|断虹|镇魂|踏尘/.test(nm)) return 3;
      if (/寒潭|精铁|碧鳞|听泉|踏波|玄鳞/.test(nm)) return 2;
      if (/青竹|青铜|凡铁/.test(nm)) return 1;
    }
    const q = String((typeof tierOrItem === 'string' ? tierOrItem : (item?.tier || item?.aff_tier_name)) || '');
    if (/神|圣|传/.test(q)) return isJewelry ? 3 : 5;
    if (/仙|绝|宝/.test(q)) return isJewelry ? 3 : 4;
    if (/灵|稀|珍/.test(q)) return 3;
    if (/良|精/.test(q)) return 2;
    return 1;
  }

  function resolveEquipArtUrl(slot, tierOrItem, name) {
    const item = (tierOrItem && typeof tierOrItem === 'object') ? tierOrItem : null;
    const nm = String(name || item?.name || item?.item_name || '');
    // First check if this is a gathering tool
    if (item?.is_tool || item?.tool_slot || (item?.item_id && TOOL_ID_SET.has(String(item.item_id)))) {
      const tUrl = resolveToolArtUrl(item?.tool_slot || '', item?.item_id || nm);
      if (tUrl) return tUrl;
    }
    const slotKey = resolveEquipSlotKey(slot || item?.slot || item?.slot_name, nm);
    const isJewelry = slotKey === 'jade' || slotKey === 'ring' || slotKey === 'neck';
    const tier = resolveEquipTier(tierOrItem, nm, isJewelry);
    if (isJewelry) {
      return `./assets/equip-ink/jewelry_t${tier}_${slotKey}.png?v=${EQUIP_ART_VER}`;
    }
    return `./assets/equip-ink/equip_t${tier}_${slotKey}.png?v=${EQUIP_ART_VER}`;
  }

  function equipArtHtml(slot, tierOrItem, name, isEmpty) {
    const url = resolveEquipArtUrl(slot, tierOrItem, name);
    const alt = esc(name || slot || '法器');
    return `<img class="v2-equip-ink-img${isEmpty ? ' is-empty-ghost' : ''}" src="${url}" alt="${alt}" loading="eager" decoding="async">`;
  }

  function craftEmblemSvg(station, itemHint, itemId) {
    const key = String(station || 'herb').toLowerCase();
    const hint = String(itemHint || '');
    const rawId = String(itemId || '');

    // 优先解析为全量水墨实图（五艺工具 / 装备灵饰 / 120 种物品材料）
    const artUrl = resolveItemArtUrl(rawId, hint, key);
    if (artUrl) {
      return `<span class="v2-craft-art-wrap"><img class="v2-craft-ink-img" src="${artUrl}" alt="${esc(hint)}" loading="lazy" decoding="async"></span>`;
    }

    if (key === 'herb') {
      return `<svg class="v2-craft-emblem" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
        <circle cx="24" cy="24" r="21" fill="#f7f2e5" stroke="#c4ad80" stroke-width="1.2"/>
        <circle cx="24" cy="24" r="18" fill="none" stroke="#d8c6a2" stroke-width="0.7" stroke-dasharray="2 2"/>
        <path d="M24 36 C24 27 24 20 24 12" stroke="#255d4f" stroke-width="2" stroke-linecap="round"/>
        <path d="M24 28 C16 27 13 21 15 16 C20 17 23 22 24 28 Z" fill="#63a891" stroke="#1f4d41" stroke-width="1.2" stroke-linejoin="round"/>
        <path d="M24 23 C32 22 35 16 33 11 C28 12 25 17 24 23 Z" fill="#89c4ae" stroke="#1f4d41" stroke-width="1.2" stroke-linejoin="round"/>
        <circle cx="24" cy="11" r="2.6" fill="#d9a441" stroke="#7d5516" stroke-width="1"/>
      </svg>`;
    }
    if (key === 'wood') {
      return `<svg class="v2-craft-emblem" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
        <circle cx="24" cy="24" r="21" fill="#f7f2e5" stroke="#c4ad80" stroke-width="1.2"/>
        <path d="M24 9 L14 23 L19 23 L13 33 L35 33 L29 23 L34 23 Z" fill="#518c78" stroke="#1e493d" stroke-width="1.25" stroke-linejoin="round"/>
        <rect x="21.5" y="33" width="5" height="6.5" rx="1" fill="#8c6239" stroke="#4a331c" stroke-width="1.1"/>
      </svg>`;
    }
    if (key === 'mine') {
      return `<svg class="v2-craft-emblem" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
        <circle cx="24" cy="24" r="21" fill="#f7f2e5" stroke="#c4ad80" stroke-width="1.2"/>
        <polygon points="12,33 17,19 25,14 34,21 36,33" fill="#7c7568" stroke="#302b24" stroke-width="1.3" stroke-linejoin="round"/>
        <polygon points="17,19 25,14 26,25 18,28" fill="#a89f8d" opacity="0.8"/>
        <polygon points="27,21 31,17 33,23 28,25" fill="#d49c3d" stroke="#7a5314" stroke-width="0.9"/>
        <circle cx="21" cy="29" r="2" fill="#b43c2f"/>
      </svg>`;
    }
    if (key === 'fish') {
      return `<svg class="v2-craft-emblem" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
        <circle cx="24" cy="24" r="21" fill="#f7f2e5" stroke="#c4ad80" stroke-width="1.2"/>
        <path d="M12 24 C17 16 27 16 32 24 C27 32 17 32 12 24 Z" fill="#6da69a" stroke="#1e4d43" stroke-width="1.3"/>
        <polygon points="31,24 38,18 37,30" fill="#4f8b7d" stroke="#1e4d43" stroke-width="1.2" stroke-linejoin="round"/>
        <circle cx="17.5" cy="22.5" r="1.4" fill="#1e2a27"/>
        <path d="M11 34 Q17 31.5 24 34 T37 34" fill="none" stroke="#85b5a8" stroke-width="1.3" stroke-linecap="round"/>
      </svg>`;
    }
    if (key === 'treasure') {
      return `<svg class="v2-craft-emblem" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
        <circle cx="24" cy="24" r="21" fill="#f7f2e5" stroke="#b5914b" stroke-width="1.3"/>
        <circle cx="24" cy="24" r="16" fill="none" stroke="#9e7a3c" stroke-width="1" stroke-dasharray="2.5 2"/>
        <circle cx="24" cy="24" r="10.5" fill="#efe6d2" stroke="#6c5328" stroke-width="1.1"/>
        <polygon points="24,9 27,24 24,20 21,24" fill="#a83226" stroke="#6d1c14" stroke-width="0.9"/>
        <polygon points="24,39 27,24 24,28 21,24" fill="#255d4f" stroke="#183f35" stroke-width="0.9"/>
        <circle cx="24" cy="24" r="2.4" fill="#d9a441" stroke="#5e4110" stroke-width="0.9"/>
      </svg>`;
    }
    if (key === 'alchemy') {
      const isBottle = /散|露|液/.test(hint);
      if (isBottle) {
        return `<svg class="v2-craft-emblem" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
          <circle cx="24" cy="24" r="21" fill="#f7f2e5" stroke="#c4ad80" stroke-width="1.2"/>
          <path d="M20 11 H28 L27 17 C33 19 35 25 34 31 C33 36 29 38 24 38 C19 38 15 36 14 31 C13 25 15 19 21 17 Z" fill="#d8ece4" stroke="#245c4e" stroke-width="1.35" stroke-linejoin="round"/>
          <path d="M16.5 29 C19 27 29 27 31.5 29 C31 34.5 28 36 24 36 C20 36 17 34.5 16.5 29 Z" fill="#5da68f" opacity="0.82"/>
          <rect x="20.5" y="9" width="7" height="3" rx="1" fill="#b88837" stroke="#664714" stroke-width="1"/>
          <path d="M23 14 Q26 10 29 12" fill="none" stroke="#88bda8" stroke-width="1.2" stroke-linecap="round"/>
        </svg>`;
      }
      return `<svg class="v2-craft-emblem" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
        <circle cx="24" cy="24" r="21" fill="#f7f2e5" stroke="#c4ad80" stroke-width="1.2"/>
        <path d="M15 21 H33 C34 29 31 34 24 34 C17 34 14 29 15 21 Z" fill="#c9ae78" stroke="#5b451f" stroke-width="1.3"/>
        <ellipse cx="24" cy="21" rx="9" ry="3" fill="#e8d6ac" stroke="#5b451f" stroke-width="1.2"/>
        <path d="M18 34 L16 39 M30 34 L32 39 M24 34 L24 39.5" stroke="#5b451f" stroke-width="1.7" stroke-linecap="round"/>
        <path d="M12 22 C10 22 10 26 14 26 M36 22 C38 22 38 26 34 26" fill="none" stroke="#5b451f" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M21 16 Q20 12 23 10 M27 16 Q29 12 26 10" fill="none" stroke="#3c8a74" stroke-width="1.3" stroke-linecap="round"/>
      </svg>`;
    }
    if (key === 'smelt' || key === 'forge') {
      const isSword = /剑|刃|刀|器/.test(hint);
      if (isSword) {
        return `<svg class="v2-craft-emblem" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
          <circle cx="24" cy="24" r="21" fill="#f7f2e5" stroke="#c4ad80" stroke-width="1.2"/>
          <g transform="rotate(35 24 24)">
            <polygon points="24,8 27,15 26,31 22,31 21,15" fill="#d7e7e1" stroke="#255d4f" stroke-width="1.25"/>
            <path d="M17 31 Q24 28 31 31 L29 34 Q24 32 19 34 Z" fill="#c49038" stroke="#5e4112" stroke-width="1.1"/>
            <rect x="22.5" y="34" width="3" height="6" rx="1" fill="#3a3026"/>
          </g>
        </svg>`;
      }
      return `<svg class="v2-craft-emblem" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
        <circle cx="24" cy="24" r="21" fill="#f7f2e5" stroke="#c4ad80" stroke-width="1.2"/>
        <polygon points="12,30 17,20 31,20 36,30" fill="#c89e52" stroke="#5e4318" stroke-width="1.3" stroke-linejoin="round"/>
        <polygon points="17,20 31,20 28,25 20,25" fill="#f0d99c" opacity="0.88"/>
        <path d="M16 34 H32" stroke="#9e3026" stroke-width="1.8" stroke-linecap="round" opacity="0.68"/>
      </svg>`;
    }
    if (key === 'cook') {
      return `<svg class="v2-craft-emblem" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
        <circle cx="24" cy="24" r="21" fill="#f7f2e5" stroke="#c4ad80" stroke-width="1.2"/>
        <path d="M12 24 H36 C35 32 30 36 24 36 C18 36 13 32 12 24 Z" fill="#e6f0ec" stroke="#255d4f" stroke-width="1.35"/>
        <path d="M18 36 H30" stroke="#255d4f" stroke-width="2" stroke-linecap="round"/>
        <path d="M19 19 Q18 14 21 12 M24 19 Q23 13 26 11 M29 19 Q28 14 31 12" fill="none" stroke="#c48a2c" stroke-width="1.3" stroke-linecap="round"/>
      </svg>`;
    }
    // talisman
    return `<svg class="v2-craft-emblem" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
      <circle cx="24" cy="24" r="21" fill="#f7f2e5" stroke="#c4ad80" stroke-width="1.2"/>
      <rect x="16" y="10" width="16" height="28" rx="2" fill="#f7e4ad" stroke="#9c7328" stroke-width="1.3"/>
      <path d="M21 15 H27 M24 15 V24 M20 20 H28 M21 27 Q24 24 27 27 Q24 31 21 33 H27" fill="none" stroke="#a83226" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  }

  /**
   * 行囊 · 五艺采集工具水墨实图徽章（支持按已装备工具阶数精确显示）
   */
  function toolEmblemSvg(slotKey, toolIdOrName) {
    const hasEquipped = Boolean(toolIdOrName && String(toolIdOrName).trim());
    const url = resolveToolArtUrl(slotKey, toolIdOrName);
    if (url) {
      return `<span class="v2-tool-art-wrap"><img class="v2-tool-ink-img${hasEquipped ? '' : ' is-empty-ghost'}" src="${url}" alt="" loading="eager" decoding="async"></span>`;
    }
    return '';
  }

  /**
   * 历练 · 2 列区域卡宋画水墨山水底纹 SVG
   */
  function regionLandscapeSvg(idx) {
    const mode = Math.abs(Number(idx) || 0) % 4;
    if (mode === 0) {
      return `<svg class="v2-reg-art" viewBox="0 0 180 62" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
        <path d="M40 62 L85 26 L122 46 L154 16 L180 42 L180 62 Z" fill="rgba(54,104,88,0.14)"/>
        <path d="M72 62 L116 32 L148 50 L180 28 L180 62 Z" fill="rgba(37,93,79,0.22)"/>
        <path d="M20 44 Q62 34 108 42 T176 36" fill="none" stroke="rgba(166,138,88,0.34)" stroke-width="1.1"/>
      </svg>`;
    }
    if (mode === 1) {
      return `<svg class="v2-reg-art" viewBox="0 0 180 62" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
        <path d="M138 62 L138 8 M152 62 L152 14 M165 62 L165 6" stroke="rgba(37,93,79,0.28)" stroke-width="2.2"/>
        <path d="M138 22 L125 16 M138 34 L126 30 M152 24 L166 18 M165 18 L178 13 M152 38 L139 34" stroke="rgba(37,93,79,0.36)" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M60 62 Q115 44 180 52 L180 62 Z" fill="rgba(54,104,88,0.14)"/>
      </svg>`;
    }
    if (mode === 2) {
      return `<svg class="v2-reg-art" viewBox="0 0 180 62" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
        <path d="M55 62 L92 24 L132 42 L166 20 L180 34 L180 62 Z" fill="rgba(72,96,112,0.16)"/>
        <path d="M44 50 Q84 44 124 50 T180 48" fill="none" stroke="rgba(48,112,102,0.32)" stroke-width="1.4"/>
        <path d="M66 56 Q104 51 144 56 T180 55" fill="none" stroke="rgba(48,112,102,0.24)" stroke-width="1.1"/>
      </svg>`;
    }
    return `<svg class="v2-reg-art" viewBox="0 0 180 62" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
      <path d="M58 62 L98 22 L128 38 L156 12 L180 38 L180 62 Z" fill="rgba(168,78,52,0.16)"/>
      <path d="M90 62 L126 30 L158 46 L180 26 L180 62 Z" fill="rgba(154,62,42,0.20)"/>
    </svg>`;
  }

  /**
   * 历练 · 青云剑令：宋刻青铜活跃宝箱 SVG
   */
  function chestSvg(stateKey) {
    const isClaimed = stateKey === 'claimed';
    const isReady = stateKey === 'ready';
    const bodyFill = isReady ? '#d9ab52' : (isClaimed ? '#cfc4ac' : '#c6ae82');
    const strokeCol = isReady ? '#784c12' : '#6c5a3c';
    return `<svg class="v2-chest-svg" viewBox="0 0 36 32" width="28" height="24" aria-hidden="true">
      <rect x="4" y="13" width="28" height="15" rx="2.5" fill="${bodyFill}" stroke="${strokeCol}" stroke-width="1.4"/>
      <path d="M4 14 C4 8 8 6 18 6 C28 6 32 8 32 14 Z" fill="${isClaimed ? '#ded5c2' : '#e6c57a'}" stroke="${strokeCol}" stroke-width="1.4"/>
      <line x1="4" y1="15" x2="32" y2="15" stroke="${strokeCol}" stroke-width="1.3"/>
      <rect x="15" y="13" width="6" height="6.5" rx="1.2" fill="${isReady ? '#a83226' : '#7d6844'}" stroke="#f5efe0" stroke-width="0.9"/>
    </svg>`;
  }

  /**
   * 历练九宫格总览：9 大玩法专属水墨画作品（真实国风写意水墨缩图）
   */
  const ADV_INK_ART_MAP = {
    hunt: './assets/ink-icons/adv_hunt.png?v=sw99',
    commission: './assets/ink-icons/adv_commission.png?v=sw99',
    qi_yu: './assets/ink-icons/adv_qi_yu.png?v=sw99',
    maiden: './assets/ink-icons/adv_maiden.png?v=sw99',
    coop_raid: './assets/ink-icons/adv_coop_raid.png?v=sw99',
    squad: './assets/ink-icons/adv_squad.png?v=sw99',
    tomb: './assets/ink-icons/adv_tomb.png?v=sw99',
    endless: './assets/ink-icons/adv_endless.png?v=sw99',
    codex: './assets/ink-icons/adv_codex.png?v=sw99',
  };

  function adventureTileSvg(id, altName) {
    const k = String(id || 'hunt');
    const src = ADV_INK_ART_MAP[k] || ADV_INK_ART_MAP.hunt;
    const alt = esc(altName || k);
    return `<span class="v2-adv-art-stage"><img class="v2-adv-tile-art" src="${src}" alt="${alt}" loading="eager" decoding="async"></span>`;
  }

  /**
   * 历练九宫格总览共享 HTML（PC 大世界带悬浮详情卡 + 手机端精简触控卡）
   */
  function renderAdventureHubHtml(w, isDesktop) {
    const xx = w?.xx || {};
    const rStage = Math.max(0, Number(w?.ascension?.stage ?? xx?.breakthrough?.stage ?? 0));
    const subL = Math.max(1, Number(w?.ascension?.sub_layer ?? xx?.breakthrough?.sub_layer ?? 1));
    const commClaim = ((xx.commissions?.items || []).filter((c) => c.can_claim).length)
      + ((xx.commissions?.chests || []).filter((c) => c.can_claim).length);
    const advCharges = Number(w?.adventures?.charges || 0);
    const advDailyDone = Number(w?.adventures?.daily_done || 0);
    const advDailyMax = Number(w?.adventures?.daily_max || 10);
    const maidenEv = xx.maiden_event || {};
    const raidLeft = Number(xx.coop_raids?.daily_left ?? 3);
    const raidMax = Number(xx.coop_raids?.daily_max ?? 3);
    const tombCleared = Number(w?.sword_tomb?.cleared || 0);
    const tombTotal = Number(w?.sword_tomb?.total || 5);
    const tombRewUsed = Number(w?.sword_tomb?.daily_reward_used ?? 0);
    const tombRewMax = Number(w?.sword_tomb?.daily_reward_max ?? 3);
    const tombRewLeft = Math.max(0, tombRewMax - tombRewUsed);
    const bestEndless = Number(w?.endless_trial?.best_kills || 0);
    const codexMobs = Object.keys(xx.codex?.mobs || {}).length;
    const codexItems = Object.keys(xx.codex?.items || {}).length;

    const tiles = [
      {
        id: 'hunt',
        name: '山海猎妖',
        shortDesc: '单刷·组队',
        reqStage: 0, reqSub: 1, reqLabel: '炼体境',
        badge: w?.squad_idle?.mode === 'squad'
          ? `组队 ${Number(w?.squad_idle?.member_count || 1)}/5`
          : (w?.zone?.hunting ? '单刷中' : '单刷·组队'),
        hot: Boolean(w?.zone?.hunting),
        desc: '含墨溪渔村与青云仙镇双界猎场，顶部可切换「单刷 / 组队」（玩家自主组队与结阵，无系统助战），并配置自动吃药心法。',
      },
      {
        id: 'commission',
        name: '青云剑令',
        shortDesc: '日常任务',
        reqStage: 0, reqSub: 1, reqLabel: '炼体境',
        badge: commClaim > 0 ? `可领 ${commClaim}` : `活跃 ${xx.commissions?.activity || 0}`,
        hot: commClaim > 0,
        desc: '每日悬赏委托、30/60/90 活跃青铜宝箱与剑功兑换坊，稳定获取灵金与灵仓扩容。',
      },
      {
        id: 'qi_yu',
        name: '山海奇遇',
        shortDesc: '机缘事件',
        reqStage: 1, reqSub: 1, reqLabel: '炼气一层',
        badge: advCharges > 0 ? `${advCharges} 令可探` : `今日 ${advDailyDone}/${advDailyMax}`,
        hot: advCharges > 0,
        desc: '每小时随机触发 1~2 次水墨奇遇（每日上限 10 次），抉择机缘赢取灵金、丹药与珍稀材料。',
      },
      {
        id: 'maiden',
        name: '守护天女',
        shortDesc: '待开放',
        comingSoon: true,
        reqStage: 99, reqSub: 1, reqLabel: '待开放',
        badge: '待开放',
        hot: false,
        desc: '【暂未开放 · 敬请期待】青云仙镇护城天女与四门大世界实景兽潮御敌正在打磨中，后续版本重磅开启！',
      },
      {
        id: 'coop_raid',
        name: '协作秘境',
        shortDesc: '五职副本',
        reqStage: 1, reqSub: 5, reqLabel: '炼气五层',
        badge: `余 ${raidLeft}/${raidMax}`,
        hot: raidLeft > 0,
        desc: '五职高难配合本（仅此玩法支持系统助战补齐五职），依八卦剑盘破除 Boss 点名重击、毒雾瘴气与妖潮召唤。',
      },
      {
        id: 'tomb',
        name: '剑冢妖王',
        shortDesc: '单挑首领',
        reqStage: 3, reqSub: 1, reqLabel: '金丹境',
        badge: `赏 ${tombRewLeft}/${tombRewMax}`,
        hot: tombRewLeft > 0 && tombCleared < tombTotal,
        desc: '金丹境开启 · 限时挑战五重剑冢镇守妖王，每破一重永久提升全属性剑攻 +8%，每日可领 3 次妖王赏赐与锻造珍材。',
      },
      {
        id: 'endless',
        name: '无尽试炼',
        shortDesc: '30秒爬塔',
        reqStage: 2, reqSub: 3, reqLabel: '筑基三层',
        badge: bestEndless > 0 ? `最高 ${bestEndless} 斩` : '30s冲层',
        hot: Boolean(w?.endless_trial?.active),
        desc: '筑基三层开启 · 30 秒无尽妖潮限时割草试炼，每日可领 3 次丰厚赏赐，永久叠加试炼剑攻增幅。',
      },
      {
        id: 'codex',
        name: '山海剑藏',
        shortDesc: '图鉴加成',
        reqStage: 0, reqSub: 1, reqLabel: '炼体境',
        badge: `${codexMobs + codexItems} 藏`,
        hot: false,
        desc: '收录山海妖物、灵材奇珍与剑道法术，解锁永久攻防、暴击与炼丹精通加成。',
      },
    ];

    return `
      <div class="${isDesktop ? 'web-core-card' : 'ink-card'} xx-card v2-adv-hub-card">
        <div class="v2-adv-hub-head">
          <div class="v-card-title v2-adv-hub-title">
            <span class="v2-adv-hub-chop" aria-hidden="true">历</span>
            <strong>山海历练 · 水墨画卷</strong>
          </div>
          <span class="v-pill is-jade">${esc(w?.ascension?.realm_name || '炼体境')}</span>
        </div>
        <div class="v2-adv-hub-sub">${isDesktop ? '悬浮水墨画卡可览玩法详情，点击入局；高阶历练随修为境界开启。' : '点击水墨画卡即刻入局，高阶历练随境界开启。'}</div>
        <div class="v2-adv-hub-grid" role="list" aria-label="历练九宫格">
          ${tiles.map((t) => {
            const unlocked = !t.comingSoon && (rStage > t.reqStage || (rStage === t.reqStage && subL >= t.reqSub));
            return `
              <button type="button"
                class="v2-adv-tile is-ink-art ${unlocked ? '' : 'is-locked'}"
                data-adv-hub-enter="${esc(t.id)}"
                data-adv-hub-unlocked="${unlocked ? '1' : '0'}"
                data-adv-hub-req="${esc(t.reqLabel)}"
                data-adv-hub-soon="${t.comingSoon ? '1' : '0'}">
                <span class="v2-adv-tile-badge ${!unlocked ? 'is-lock' : (t.hot ? 'is-hot' : '')}">${esc(t.comingSoon ? '待开放' : (unlocked ? t.badge : `${t.reqLabel}开`))}</span>
                ${adventureTileSvg(t.id, t.name)}
                <span class="v2-adv-tile-name">${esc(t.name)}</span>
                <span class="v2-adv-tile-sub">${esc(t.shortDesc)}</span>
                ${isDesktop ? `
                  <span class="v2-adv-hover-tip" role="tooltip">
                    <strong>${esc(t.name)} · ${t.comingSoon ? '待开放' : (unlocked ? '已开通' : `${esc(t.reqLabel)}开通`)}</strong>
                    ${esc(t.desc)}
                  </span>
                ` : ''}
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  /* ==================== 5 款剑修衣橱水墨全身立绘 ==================== */
  const HERO_INK_VER = 'hero2';
  const HERO_SKINS_INK = [
    { id: 'bamboo', name: '青篁客', dye: '#39645b', aura: 'rgba(57, 100, 91, 0.14)' },
    { id: 'mist',   name: '鹤归云', dye: '#74b5c9', aura: 'rgba(116, 181, 201, 0.16)' },
    { id: 'lotus',  name: '月下芙蕖', dye: '#b57399', aura: 'rgba(181, 115, 153, 0.16)' },
    { id: 'sun',    name: '曜金君', dye: '#cc8c29', aura: 'rgba(204, 140, 41, 0.15)' },
    { id: 'ember',  name: '丹枫影', dye: '#b23831', aura: 'rgba(178, 56, 49, 0.15)' },
  ];

  function resolveHeroSkinId(w, previewId) {
    const valid = (id) => HERO_SKINS_INK.some((s) => s.id === id);
    if (previewId && valid(previewId)) return previewId;
    const eq = String(w?.xx?.wardrobe?.equipped || root.HeroWardrobe?.current?.id || 'bamboo');
    return valid(eq) ? eq : 'bamboo';
  }

  function heroPortraitHtml(w, previewId) {
    const activeId = resolveHeroSkinId(w, previewId);
    const equippedId = resolveHeroSkinId(w, '');
    const ownedArr = Array.isArray(w?.xx?.wardrobe?.owned) && w.xx.wardrobe.owned.length
      ? w.xx.wardrobe.owned
      : (Array.isArray(root.HeroWardrobe?.owned) && root.HeroWardrobe.owned.length ? root.HeroWardrobe.owned : ['bamboo']);
    const ownedSet = new Set(['bamboo', ...ownedArr]);
    const meta = HERO_SKINS_INK.find((s) => s.id === activeId) || HERO_SKINS_INK[0];
    const isPreviewingLocked = !ownedSet.has(activeId);
    return `
      <div class="v2-hero-portrait-wrap" data-hero-skin="${esc(activeId)}" style="--hero-aura:${meta.aura};--hero-dye:${meta.dye};">
        <span class="v2-hero-skin-tag">${esc(meta.name)}${isPreviewingLocked ? ' · 预览' : ''}</span>
        <img class="v2-hero-portrait-img" src="./assets/hero-ink/hero_${esc(activeId)}.png?v=${HERO_INK_VER}" alt="${esc(meta.name)}" loading="eager" decoding="async">
        <div class="v2-hero-swatches" role="group" aria-label="切换或预览五款剑修衣橱水墨立绘">
          ${HERO_SKINS_INK.map((s) => {
            const isAct = s.id === activeId;
            const isOwned = ownedSet.has(s.id);
            const isEq = s.id === equippedId;
            return `<button type="button" class="v2-hero-swatch ${isAct ? 'is-active' : ''} ${isOwned ? 'is-owned' : 'is-locked'}" data-armory-skin="${esc(s.id)}" style="--sw-dye:${s.dye};" title="${esc(s.name)}${isEq ? '（穿戴中）' : (isOwned ? '（点击换装）' : '（点击预览）')}" aria-pressed="${isAct ? 'true' : 'false'}"></button>`;
          }).join('')}
        </div>
      </div>
    `;
  }

  function dongfuTabSvg(id) {
    const k = String(id || 'gather');
    const wrap = (body) => `<svg class="v2-df-tab-svg" viewBox="0 0 36 36" fill="none" aria-hidden="true">${body}</svg>`;
    if (k === 'gather') {
      return wrap(`
        <circle cx="18" cy="18" r="15" fill="rgba(43,107,92,0.10)"/>
        <path d="M10 25C10 16 17 10 26 9C25 18 19 25 10 25Z" fill="#d9efe6" stroke="#225a4c" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M10 25L21 14" stroke="#225a4c" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M16 19L16 14.5M19 16.5L22.5 16.5" stroke="#3c8270" stroke-width="1.2" stroke-linecap="round"/>
        <circle cx="25.5" cy="23.5" r="2.2" fill="#d49c3d" opacity="0.88"/>
      `);
    }
    if (k === 'alchemy') {
      return wrap(`
        <circle cx="18" cy="18" r="15" fill="rgba(168,50,38,0.09)"/>
        <path d="M15 9.5C15 7.5 17 7 17 5.5M20.5 9.5C20.5 7.5 22.5 7 22.5 5.5" stroke="#c88d36" stroke-width="1.5" stroke-linecap="round"/>
        <path d="M11.5 14H24.5L26 21.5C26 25.5 22.5 27.5 18 27.5C13.5 27.5 10 25.5 10 21.5L11.5 14Z" fill="#f3dfc0" stroke="#7d4f22" stroke-width="1.8" stroke-linejoin="round"/>
        <ellipse cx="18" cy="14" rx="6.5" ry="2.2" fill="#d9b274" stroke="#7d4f22" stroke-width="1.5"/>
        <circle cx="18" cy="21" r="2.6" fill="#c23c2c" opacity="0.86"/>
        <path d="M13 27L11.5 30.5M23 27L24.5 30.5M18 27.5V30.5" stroke="#7d4f22" stroke-width="1.7" stroke-linecap="round"/>
      `);
    }
    if (k === 'forge') {
      return wrap(`
        <circle cx="18" cy="18" r="15" fill="rgba(194,141,50,0.10)"/>
        <path d="M9.5 22.5H26.5L24.5 26.5H11.5L9.5 22.5Z" fill="#cfc7b8" stroke="#3a332b" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M13 26.5L11.5 30H24.5L23 26.5" stroke="#3a332b" stroke-width="1.7" stroke-linejoin="round"/>
        <path d="M14.5 19.5L24.5 9.5L27 12L17 22" fill="#e9e2d2" stroke="#2d2721" stroke-width="1.7" stroke-linejoin="round"/>
        <path d="M12 12.5L16.5 17" stroke="#8a5a24" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M10.5 14L13.5 11" stroke="#3a332b" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M26 17.5L28 16.5M27.5 20L29.5 20" stroke="#d46828" stroke-width="1.5" stroke-linecap="round"/>
      `);
    }
    if (k === 'cook') {
      return wrap(`
        <circle cx="18" cy="18" r="15" fill="rgba(43,107,92,0.10)"/>
        <path d="M14 11.5C13 9.5 15 8.5 14.5 6.5M18.5 11C17.5 9 19.5 8 19 6M22.5 11.5C21.5 9.5 23.5 8.5 23 6.5" stroke="#3c8270" stroke-width="1.5" stroke-linecap="round"/>
        <path d="M9.5 16.5H26.5C26.5 22.5 23 26.5 18 26.5C13 26.5 9.5 22.5 9.5 16.5Z" fill="#e1f0ea" stroke="#255d4f" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M14 26.5H22L23 29.5H13L14 26.5Z" fill="#c6dfd5" stroke="#255d4f" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M12.5 19.5H23.5" stroke="#5fa08c" stroke-width="1.2" stroke-linecap="round" stroke-dasharray="2.5 2.5"/>
      `);
    }
    if (k === 'talisman') {
      return wrap(`
        <circle cx="18" cy="18" r="15" fill="rgba(107,59,148,0.09)"/>
        <rect x="11.5" y="7.5" width="13" height="21" rx="2.2" fill="#f9ecc8" stroke="#8a6024" stroke-width="1.7"/>
        <path d="M15 12.5H21M18 11V23M15.5 16.5L20.5 19.5M20.5 16.5L15.5 19.5" stroke="#b03326" stroke-width="1.5" stroke-linecap="round"/>
        <circle cx="25.5" cy="11.5" r="2.6" fill="#e5d7f5" stroke="#6b3b94" stroke-width="1.3"/>
      `);
    }
    return wrap(`
      <circle cx="18" cy="18" r="15" fill="rgba(168,42,30,0.12)"/>
      <path d="M18 7L20.5 18.5L18 22L15.5 18.5L18 7Z" fill="#fde9d8" stroke="#9f291e" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M13 21.5H23M18 22V28.5" stroke="#9f291e" stroke-width="2" stroke-linecap="round"/>
      <circle cx="18" cy="14" r="2" fill="#d9942a"/>
    `);
  }

  const ALLY_BAGUA_META = {
    war_tank:    { gua: 'gen',  glyph: '☶', guaName: '艮', role: '护盾', label: '☶ 艮 · 护盾', short: '艮·护盾' },
    war_dps:     { gua: 'qian', glyph: '☰', guaName: '乾', role: '输出', label: '☰ 乾 · 输出', short: '乾·输出' },
    mage_dps:    { gua: 'zhen', glyph: '☳', guaName: '震', role: '输出', label: '☳ 震 · 输出', short: '震·输出' },
    mage_ctrl:   { gua: 'xun',  glyph: '☴', guaName: '巽', role: '增益', label: '☴ 巽 · 增益', short: '巽·增益' },
    priest_dps:  { gua: 'li',   glyph: '☲', guaName: '离', role: '输出', label: '☲ 离 · 输出', short: '离·输出' },
    priest_heal: { gua: 'kan',  glyph: '☵', guaName: '坎', role: '治疗', label: '☵ 坎 · 治疗', short: '坎·治疗' },
  };

  const SELF_BAGUA_SHORT = {
    gua_qian: '乾·输出',
    gua_li:   '离·输出',
    gua_zhen: '震·输出',
    gua_dui:  '兑·输出',
    gua_xun:  '巽·增益',
    gua_kan:  '坎·治疗',
    gua_gen:  '艮·护盾',
    gua_kun:  '坤·护盾',
    xiang_taiyang:  '太阳·输出',
    xiang_shaoyang: '少阳·输出',
    xiang_shaoyin:  '少阴·增益',
    xiang_taiyin:   '太阴·护盾',
    yang_white:     '乾阳·输出',
    yin_black:      '坤阴·护盾',
  };

  function allyBaguaMeta(specId) {
    return ALLY_BAGUA_META[String(specId || '')] || ALLY_BAGUA_META.war_dps;
  }

  function selfBaguaShort(w) {
    const nodes = Array.isArray(w?.xx?.bagua?.nodes) ? w.xx.bagua.nodes : [];
    const active = nodes.filter((n) => Number(n?.lv || n?.level || 0) > 0);
    for (const ring of [3, 2, 1]) {
      const picked = active
        .filter((n) => Number(n?.ring || 0) === ring && SELF_BAGUA_SHORT[n?.id])
        .sort((a, b) => Number(b?.lv || b?.level || 0) - Number(a?.lv || a?.level || 0))[0];
      if (picked) return SELF_BAGUA_SHORT[picked.id];
    }
    return '太极·主角';
  }

  const MOB_INK_VER = 'mob1';
  const MOB_INK_SPECIES = new Set([
    'moss_stag', 'jade_mantis', 'brocade_koi', 'reed_heron', 'tea_badger', 'flame_fox',
    'spider_demon', 'river_crab', 'serpent_demon', 'grave_raven', 'soul_lamp', 'cave_bat',
    'stone_ram', 'bronze_beetle', 'seal_turtle', 'ember_newt', 'ash_scorpion', 'sun_kite',
    'snow_wolf', 'moon_owl', 'ice_hare', 'lotus_moth', 'pod_imp', 'lotus_demon',
    'old_huai', 'bone_regent', 'rime_ape', 'cinder_lord', 'ink_jiao', 'shield_guard',
    'jade_qilin', 'nine_marsh', 'west_tiger', 'dawn_feng', 'storm_long', 'taixu_lord',
    'bamboo_puppet', 'boar_demon', 'ink_toad', 'treasure_toad', 'sword_ghost', 'golem',
    'frost_wraith', 'sun_coil', 'shade_parasol', 'moon_ribs',
  ]);
  const MOB_INK_ALIAS = {
    treasure: 'treasure_toad',
    shield: 'shield_guard',
    split: 'taixu_lord',
    mini: 'taixu_lord',
    boss: 'old_huai',
    tomb_1: 'old_huai',
    tomb_2: 'bone_regent',
    tomb_3: 'rime_ape',
    tomb_4: 'cinder_lord',
    tomb_5: 'ink_jiao',
    bamboo_realm: 'bamboo_puppet',
    frost_realm: 'frost_wraith',
    taixu_realm: 'taixu_lord',
  };
  const MOB_INK_NAME_RULES = [
    [/苍木麒麟|麒麟/, 'jade_qilin'],
    [/千年枯槐|枯槐妖王|枯槐/, 'old_huai'],
    [/九泽三首蛇|三首蛇/, 'nine_marsh'],
    [/幽冥剑骨|剑骨王|古冢剑骨|剑骨|骷髅/, 'bone_regent'],
    [/凛天白虎|白虎|虎/, 'west_tiger'],
    [/霜甲玄猿|玄猿|雪猿|猿/, 'rime_ape'],
    [/焚天丹凰|丹凰|凤凰|凰/, 'dawn_feng'],
    [/赤炎古魔|古魔尊|魔尊|古魔/, 'cinder_lord'],
    [/应天金鳞龙|金鳞龙|鸿蒙妖龙|妖龙/, 'storm_long'],
    [/太虚玄墨蛟龙|玄墨蛟龙|蛟龙|蛟|龙/, 'ink_jiao'],
    [/妖王护卫|玄甲魔将|黑风妖卒|妖卒|妖将|护卫/, 'shield_guard'],
    [/太虚阵尊|裂魂墨影|鸿蒙道影|子影|道影|墨影/, 'taixu_lord'],
    [/玄霜阵魔|霜灵|九霄雷灵/, 'frost_wraith'],
    [/食日环虺|环虺|虺/, 'sun_coil'],
    [/夜游伞灵|伞灵/, 'shade_parasol'],
    [/镂月骨鲲|骨鲲|鲲/, 'moon_ribs'],
    [/苔角灵鹿|灵鹿|鹿/, 'moss_stag'],
    [/翠刃螳|螳螂|螳/, 'jade_mantis'],
    [/洄波锦鲤|锦鲤|鲤/, 'brocade_koi'],
    [/寒芦鹭|芦鹭|鹭/, 'reed_heron'],
    [/茶山獾|獾/, 'tea_badger'],
    [/赤狐|多钩猫|钉耙猫|狐|狸|山魈|猫/, 'flame_fox'],
    [/蚀骨玄蛛|毒母|蜘蛛|玄蛛|蛛/, 'spider_demon'],
    [/青岩河将|河将|蟹/, 'river_crab'],
    [/寒潭玄蛇|潭蛇|玄蛇|蛇/, 'serpent_demon'],
    [/衔骨鸦|乌鸦|鸦/, 'grave_raven'],
    [/引魂灯|魂灯|灯/, 'soul_lamp'],
    [/赤耳夜蝠|夜蝠|蝙蝠|蝠/, 'cave_bat'],
    [/盘角岩羊|岩羊|羊/, 'stone_ram'],
    [/铜甲兜虫|兜虫|甲虫|虫/, 'bronze_beetle'],
    [/负印龟|玄龟|龟/, 'seal_turtle'],
    [/火纹蜥|火蜥|蜥/, 'ember_newt'],
    [/焦尾蝎|毒蝎|蝎/, 'ash_scorpion'],
    [/赤羽鸢|血鸢|鸢|鹰/, 'sun_kite'],
    [/踏雪狼|雪狼|狼/, 'snow_wolf'],
    [/望月枭|夜枭|枭/, 'moon_owl'],
    [/霜耳玉兔|玉兔|兔/, 'ice_hare'],
    [/碧翅莲蝶|莲蝶|蝶|蛾/, 'lotus_moth'],
    [/莲蓬童子|莲童|童子/, 'pod_imp'],
    [/妖莲魔将|妖莲|莲妖|莲|花|藤/, 'lotus_demon'],
    [/聚宝蟾|金蟾/, 'treasure_toad'],
    [/墨蟾|蛤蟆|蟾|蛙/, 'ink_toad'],
    [/妖彘|野猪|猪/, 'boar_demon'],
    [/残剑魂|剑魂|阴煞尸傀|尸傀|僵尸/, 'sword_ghost'],
    [/太虚石傀|太虚石魔|太虚神傀|石傀|石魔|巨像|石/, 'golem'],
    [/青竹剑灵傀|枯木剑傀|竹傀|枯木|稻草|剑傀|傀/, 'bamboo_puppet'],
  ];

  function resolveMobArtUrl(name, species) {
    const sp = String(species || '').trim().toLowerCase();
    if (sp) {
      if (MOB_INK_SPECIES.has(sp)) return `./assets/mob-ink/mob_${sp}.png?v=${MOB_INK_VER}`;
      if (MOB_INK_ALIAS[sp]) return `./assets/mob-ink/mob_${MOB_INK_ALIAS[sp]}.png?v=${MOB_INK_VER}`;
    }
    const s = String(name || '');
    for (const [re, id] of MOB_INK_NAME_RULES) {
      if (re.test(s)) return `./assets/mob-ink/mob_${id}.png?v=${MOB_INK_VER}`;
    }
    return `./assets/mob-ink/mob_bamboo_puppet.png?v=${MOB_INK_VER}`;
  }

  const ITEM_INK_VER = 'item1';
  const ITEM_INK_IDS = new Set([
    'copper_ore', 'tin_ore', 'iron_ore', 'dark_iron_ore', 'spirit_silver_ore', 'star_iron_ore',
    'pine_wood', 'birch_wood', 'green_bamboo', 'ancient_sandalwood', 'thunder_wood', 'cinnabar',
    'spirit_grass', 'cloud_flower', 'red_ganoderma', 'nine_leaf_ginseng', 'heaven_lotus', 'essence_refine_dew',
    'spirit_crucian', 'spirit_carp', 'silver_trout', 'gold_carp', 'taixu_fish', 'jade_shard',
    'bronze_ingot', 'iron_ingot', 'dark_iron_ingot', 'mithril_ingot', 'star_ingot', 'pill_dreg',
    'ess_metal', 'ess_wood', 'ess_water', 'ess_fire', 'ess_earth', 'universal_taixu_crystal',
    'sand_t1', 'sand_t2', 'sand_t3', 'repair_paste_t1', 'repair_paste_t2', 'repair_paste_t3',
    'beast_bone', 'hard_bone', 'spirit_bone', 'beast_hide', 'hard_hide', 'spirit_hide',
    'beast_meat', 'hard_meat', 'spirit_meat', 'yao_bone_t4', 'yao_blood_t4', 'yao_scale_t4',
    'yao_heart_t5', 'yao_horn_t5', 'yao_feather_t5', 'core_taichu_marrow', 'core_chaos_star', 'core_thunder_crystal',
    'gem_qingtian', 'gem_agate', 'gem_pearl', 'gem_star', 'exotic_ice', 'exotic_soil',
    'chest_wood', 'chest_bronze', 'chest_jade', 'manual_sword_scroll', 'recast_stone', 'array_jade',
    'lotus_dew', 'sword_tea', 'crimson_fruit', 'star_jade', 'xuantie', 'jindan',
    'talisman_paper', 'tal_appraise', 'tal_protect', 'tal_lucky', 'tal_metal', 'tal_wood',
    'tal_water', 'tal_fire', 'tal_earth', 'monthly_card', 'wh_expand', 'bag_expand',
    'pill_cult_t1', 'pill_cult_t2', 'pill_cult_t3', 'pill_cult_t4', 'bagua_reset_pill', 'rename_scroll',
    'pill_break_t0', 'pill_break_t1', 'pill_break_t2', 'pill_break_t3', 'pill_trib_t1', 'pill_trib_t2',
    'pill_trib_t3', 'pill_trib_t4', 'pill_hp_t1', 'pill_mp_t1', 'pill_hp_t2', 'pill_mp_t2',
    'pill_hp_t3', 'pill_mp_t3', 'food_hp_t1', 'food_combat_t1', 'food_qi_t1', 'food_hp_t2',
    'food_combat_t2', 'food_hp_t3', 'food_qi_t3', 'food_combat_t4', 'food_hp_t4', 'food_qi_t4',
  ]);
  const ITEM_INK_ALIAS = {
    cinnabar_vein: 'cinnabar',
    treasure_t1: 'chest_wood',
    treasure_t2: 'chest_bronze',
    treasure_t3: 'chest_jade',
    treasure_t4: 'gem_star',
    mk_spirit_grass: 'spirit_grass',
    mk_pine_wood: 'pine_wood',
    mk_copper_ore: 'copper_ore',
    mk_iron_ore: 'iron_ore',
    mk_bronze_ingot: 'bronze_ingot',
    mk_spirit_crucian: 'spirit_crucian',
    mk_cinnabar: 'cinnabar',
    mk_tal_appraise: 'tal_appraise',
    mk_tal_protect: 'tal_protect',
    mk_stage_sand: 'sand_t1',
    mk_wh_expand: 'wh_expand',
    wh_expand_20: 'wh_expand',
    bag_expand_12: 'bag_expand',
    tal_protect_pack: 'tal_protect',
    tal_lucky_pack: 'tal_lucky',
    tal_thunder_lucky: 'tal_lucky',
    tal_thunder_paper: 'talisman_paper',
    tal_paper: 'talisman_paper',
    refine_dew_pack: 'essence_refine_dew',
    alch_yao_blood_hp: 'pill_hp_t3',
    forge_repair_t1: 'repair_paste_t1',
    forge_repair_t2: 'repair_paste_t2',
    forge_repair_t3: 'repair_paste_t3',
    forge_star_sand: 'sand_t3',
    smelt_silver_ingot: 'dark_iron_ingot',
    hp_small: 'pill_hp_t1',
    hp_mid: 'pill_hp_t2',
    mp_spirit: 'pill_mp_t1',
    buff_atk: 'pill_break_t1',
    buff_def: 'pill_break_t2',
    buff_exp: 'pill_cult_t2',
    break_pill: 'pill_break_t0',
    peiyuan: 'pill_cult_t1',
    juling: 'pill_cult_t2',
    ward_talisman: 'tal_protect',
    qingling: 'spirit_grass',
    lingcao: 'spirit_grass',
    qinglian: 'heaven_lotus',
    ninglu: 'cloud_flower',
    zhusha: 'crimson_fruit',
    chiyan: 'crimson_fruit',
    lingzhi: 'red_ganoderma',
    binglian: 'exotic_ice',
    xuanbing: 'exotic_ice',
    jianlan: 'nine_leaf_ginseng',
    hongmeng: 'heaven_lotus',
  };
  const ITEM_INK_NAME_RULES = [
    [/太虚龙鱼宴/, 'food_hp_t4'],
    [/金鳞淬剑炙/, 'food_combat_t4'],
    [/九叶养神汤/, 'food_qi_t4'],
    [/灵兽参王汤/, 'food_qi_t3'],
    [/银鳟玉芝羹/, 'food_hp_t3'],
    [/玄火灵肉炙/, 'food_combat_t2'],
    [/云花灵鲤煲/, 'food_hp_t2'],
    [/青草养气汤/, 'food_qi_t1'],
    [/炙烤妖兽肉/, 'food_combat_t1'],
    [/清炖灵鲫羹/, 'food_hp_t1'],
    [/赤渊妖血回春丹|筑基回春丹/, 'pill_hp_t3'],
    [/筑基回灵丹/, 'pill_mp_t3'],
    [/赤芝回春丹/, 'pill_hp_t2'],
    [/赤芝回灵丹/, 'pill_mp_t2'],
    [/回春丹|止血散/, 'pill_hp_t1'],
    [/回灵丹|聚气散/, 'pill_mp_t1'],
    [/结婴丹/, 'pill_trib_t4'],
    [/金液还丹/, 'pill_trib_t3'],
    [/筑基丹/, 'pill_trib_t2'],
    [/引气破境丹/, 'pill_trib_t1'],
    [/金丹晋阶丹/, 'pill_break_t3'],
    [/筑基晋阶丹/, 'pill_break_t2'],
    [/炼气晋阶丹|破甲丹/, 'pill_break_t1'],
    [/炼体晋阶丹|聚气晋阶丹|金刚丹/, 'pill_break_t0'],
    [/养婴丹/, 'pill_cult_t4'],
    [/凝元丹/, 'pill_cult_t3'],
    [/养元丹|聚灵丹/, 'pill_cult_t2'],
    [/聚气丹|培元丹/, 'pill_cult_t1'],
    [/易脉洗髓丹/, 'bagua_reset_pill'],
    [/护体金丹|金丹/, 'jindan'],
    [/丹渣/, 'pill_dreg'],
    [/青云仙籍月卡|仙玉月卡|月卡/, 'monthly_card'],
    [/灵仓扩充|灵仓扩容|扩容券/, 'wh_expand'],
    [/乾坤行囊袋|行囊袋/, 'bag_expand'],
    [/易名青玉帖|易名/, 'rename_scroll'],
    [/鉴宝符/, 'tal_appraise'],
    [/护器符|护身灵符/, 'tal_protect'],
    [/幸运符/, 'tal_lucky'],
    [/锐金符/, 'tal_metal'],
    [/青木符/, 'tal_wood'],
    [/玄水符/, 'tal_water'],
    [/烈火符/, 'tal_fire'],
    [/厚土符/, 'tal_earth'],
    [/紫霄符纸|符纸/, 'talisman_paper'],
    [/玄灵养器膏/, 'repair_paste_t3'],
    [/精炼养器膏/, 'repair_paste_t2'],
    [/养器膏/, 'repair_paste_t1'],
    [/玄晶砂/, 'sand_t3'],
    [/精钢砂/, 'sand_t2'],
    [/淬火砂|强化砂/, 'sand_t1'],
    [/星辰锭/, 'star_ingot'],
    [/秘银锭/, 'mithril_ingot'],
    [/玄铁锭/, 'dark_iron_ingot'],
    [/铁锭/, 'iron_ingot'],
    [/青铜锭/, 'bronze_ingot'],
    [/星辰铁/, 'star_iron_ore'],
    [/秘银矿/, 'spirit_silver_ore'],
    [/玄铁矿/, 'dark_iron_ore'],
    [/精铁矿/, 'iron_ore'],
    [/白锡矿/, 'tin_ore'],
    [/赤铜矿/, 'copper_ore'],
    [/淬剑玄铁/, 'xuantie'],
    [/装备重铸石|重铸石/, 'recast_stone'],
    [/阵盘灵玉/, 'array_jade'],
    [/太虚混元晶/, 'universal_taixu_crystal'],
    [/金精/, 'ess_metal'],
    [/木灵/, 'ess_wood'],
    [/水魄/, 'ess_water'],
    [/火晶/, 'ess_fire'],
    [/土髓/, 'ess_earth'],
    [/雷击木|雷击枯林/, 'thunder_wood'],
    [/古檀木|古檀/, 'ancient_sandalwood'],
    [/青竹|幽篁青竹/, 'green_bamboo'],
    [/灵桦木|灵桦/, 'birch_wood'],
    [/灵松木|灵松/, 'pine_wood'],
    [/朱砂|丹砂/, 'cinnabar'],
    [/天灵芝|碧叶青莲|鸿蒙仙芽/, 'heaven_lotus'],
    [/九叶参|九叶剑兰/, 'nine_leaf_ginseng'],
    [/赤芝|紫霄灵芝/, 'red_ganoderma'],
    [/云花|凝露草/, 'cloud_flower'],
    [/灵草|青灵草|灵叶草/, 'spirit_grass'],
    [/凝品灵露/, 'essence_refine_dew'],
    [/青莲灵露/, 'lotus_dew'],
    [/剑冢寒茶/, 'sword_tea'],
    [/千年朱果|朱砂灵果|赤炎花/, 'crimson_fruit'],
    [/太虚星玉/, 'star_jade'],
    [/太虚龙鱼|太虚仙瀑/, 'taixu_fish'],
    [/金鳞灵鱼|星渊灵池/, 'gold_carp'],
    [/银鳟|寒渊深水/, 'silver_trout'],
    [/灵鲤|云雾灵潭/, 'spirit_carp'],
    [/灵鲫|墨溪浅滩/, 'spirit_crucian'],
    [/玉简残片/, 'jade_shard'],
    [/太虚妖皇心/, 'yao_heart_t5'],
    [/鸿蒙真龙角/, 'yao_horn_t5'],
    [/焚天凰羽/, 'yao_feather_t5'],
    [/太初剑髓/, 'core_taichu_marrow'],
    [/混沌星核/, 'core_chaos_star'],
    [/天劫雷晶/, 'core_thunder_crystal'],
    [/玄煞妖骨/, 'yao_bone_t4'],
    [/赤渊妖血/, 'yao_blood_t4'],
    [/星渊魔鳞/, 'yao_scale_t4'],
    [/灵兽骨/, 'spirit_bone'],
    [/坚兽骨/, 'hard_bone'],
    [/兽骨/, 'beast_bone'],
    [/灵兽皮/, 'spirit_hide'],
    [/坚兽皮/, 'hard_hide'],
    [/兽皮/, 'beast_hide'],
    [/灵兽肉/, 'spirit_meat'],
    [/坚兽肉/, 'hard_meat'],
    [/兽肉/, 'beast_meat'],
    [/青田玉髓/, 'gem_qingtian'],
    [/赤霞玛瑙/, 'gem_agate'],
    [/沧溟灵珠/, 'gem_pearl'],
    [/星陨晶核|太虚遗迹/, 'gem_star'],
    [/万年玄冰|玄冰玉莲|寒髓冰花/, 'exotic_ice'],
    [/九天息壤/, 'exotic_soil'],
    [/玄玉密匣|剑冢外陵/, 'chest_jade'],
    [/青铜古匣|灵溪沉沙/, 'chest_bronze'],
    [/蒙尘木匣|古道荒冢/, 'chest_wood'],
    [/剑诀残卷|残卷/, 'manual_sword_scroll'],
  ];

  function resolveItemArtUrl(itemId, itemName, stationHint) {
    const rawId = String(itemId || '').trim().toLowerCase();
    const nm = String(itemName || '').trim();
    const st = String(stationHint || '').trim().toLowerCase();

    // 1. 五艺采集工具优先走 equip-ink 实图
    const toolId = resolveToolId('', rawId) || resolveToolId('', nm);
    if (toolId) return `./assets/equip-ink/${toolId}.png?v=${EQUIP_ART_VER}`;

    // 2. 精确 ID / 别名匹配（含去配方前缀）
    const idCandidates = [];
    if (rawId) {
      idCandidates.push(rawId);
      const stripped = rawId.replace(/^(mk_|smelt_|alch_|forge_|cook_|craft_)/, '');
      if (stripped !== rawId) idCandidates.push(stripped);
      if (rawId.startsWith('cook_')) idCandidates.push('food_' + rawId.slice(5));
    }
    for (const cid of idCandidates) {
      if (ITEM_INK_IDS.has(cid)) return `./assets/item-ink/item_${cid}.png?v=${ITEM_INK_VER}`;
      if (ITEM_INK_ALIAS[cid]) return `./assets/item-ink/item_${ITEM_INK_ALIAS[cid]}.png?v=${ITEM_INK_VER}`;
    }

    // 3. 锻造/炼金装备与灵饰配方走 equip-ink 76 件实图
    if (rawId.startsWith('gear_') || (/剑|袍|冠|腕|带|履|佩|戒|链|甲/.test(nm) && !/丹|散|露|膏|符|锭|砂|液|茶|羹|汤|炙|煲|宴|残卷|剑髓|矿|木|草|骨|皮|肉/.test(nm))) {
      return resolveEquipArtUrl('', null, nm || rawId);
    }

    // 4. 中文名精确规则匹配
    for (const [re, id] of ITEM_INK_NAME_RULES) {
      if (re.test(nm)) return `./assets/item-ink/item_${id}.png?v=${ITEM_INK_VER}`;
    }

    // 5. 按工坊兜底，确保永不空图
    const fallbackMap = {
      mine: 'copper_ore', wood: 'pine_wood', herb: 'spirit_grass', fish: 'spirit_crucian',
      treasure: 'chest_bronze', smelt: 'bronze_ingot', forge: 'iron_ingot',
      alchemy: 'pill_cult_t1', cook: 'food_hp_t1', talisman: 'tal_appraise',
    };
    const fb = fallbackMap[st] || 'spirit_grass';
    return `./assets/item-ink/item_${fb}.png?v=${ITEM_INK_VER}`;
  }

  function itemArtHtml(itemId, itemName, opts = {}) {
    const url = resolveItemArtUrl(itemId, itemName, opts.station || '');
    const size = opts.size || 'md';
    const qual = opts.quality ? ` is-q-${esc(opts.quality)}` : '';
    const extra = opts.cls ? ` ${esc(opts.cls)}` : '';
    return `<span class="v2-item-art-box is-${esc(size)}${qual}${extra}" aria-hidden="true"><img class="v2-item-ink-img" src="${url}" alt="${esc(itemName || '')}" loading="lazy" decoding="async"></span>`;
  }

  root.SongUiV2 = {
    currencyIcoSvg,
    realmRingSvg,
    swordPedestalSvg,
    craftEmblemSvg,
    toolEmblemSvg,
    dongfuTabSvg,
    resolveEquipArtUrl,
    equipArtHtml,
    resolveToolArtUrl,
    resolveItemArtUrl,
    itemArtHtml,
    resolveHeroSkinId,
    heroPortraitHtml,
    allyBaguaMeta,
    selfBaguaShort,
    resolveMobArtUrl,
    regionLandscapeSvg,
    chestSvg,
    adventureTileSvg,
    renderAdventureHubHtml,
  };
})(window);
