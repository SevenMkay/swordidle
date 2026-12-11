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
  function craftEmblemSvg(station, itemHint) {
    const key = String(station || 'herb').toLowerCase();
    const hint = String(itemHint || '');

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
   * 行囊 · 四艺采集工具纯矢量徽章
   */
  function toolEmblemSvg(slotKey) {
    if (slotKey === 'mine') {
      return `<svg class="v2-tool-svg" viewBox="0 0 36 36" width="30" height="30" aria-hidden="true">
        <path d="M10 28 L24 14" stroke="#6d4f28" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M13 10 Q22 9 28 18 L24 20 Q20 14 14 14 Z" fill="#6f7c78" stroke="#26302d" stroke-width="1.2" stroke-linejoin="round"/>
      </svg>`;
    }
    if (slotKey === 'wood') {
      return `<svg class="v2-tool-svg" viewBox="0 0 36 36" width="30" height="30" aria-hidden="true">
        <path d="M11 28 L23 12" stroke="#6d4f28" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M19 10 L28 13 C29 18 26 22 21 22 L17 16 Z" fill="#89a89d" stroke="#22443b" stroke-width="1.2" stroke-linejoin="round"/>
      </svg>`;
    }
    if (slotKey === 'herb') {
      return `<svg class="v2-tool-svg" viewBox="0 0 36 36" width="30" height="30" aria-hidden="true">
        <path d="M12 28 L19 19" stroke="#6d4f28" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M18 19 C16 11 22 7 29 10 C25 12 22 15 22 20 Z" fill="#9fb8ae" stroke="#22443b" stroke-width="1.2" stroke-linejoin="round"/>
      </svg>`;
    }
    return `<svg class="v2-tool-svg" viewBox="0 0 36 36" width="30" height="30" aria-hidden="true">
      <path d="M10 28 Q16 14 27 9" fill="none" stroke="#7c5d32" stroke-width="2.1" stroke-linecap="round"/>
      <path d="M27 9 V23 Q27 26 24 26 Q22 26 22 24" fill="none" stroke="#255d4f" stroke-width="1.3" stroke-linecap="round"/>
      <circle cx="27" cy="18" r="2" fill="#a83226"/>
    </svg>`;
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
   * 历练九宫格总览：9 大玩法专属水墨纯矢量 SVG 插画
   */
  function adventureTileSvg(id) {
    const k = String(id || 'hunt');
    const frame = '<circle cx="32" cy="32" r="28" fill="#f7f2e5" stroke="#c3ab7e" stroke-width="1.3"/><circle cx="32" cy="32" r="24" fill="none" stroke="#d9c8a5" stroke-width="0.7" stroke-dasharray="2.5 2"/>';
    if (k === 'hunt') {
      return `<svg class="v2-adv-tile-svg" viewBox="0 0 64 64" width="54" height="54" aria-hidden="true">${frame}
        <path d="M12 44 L23 26 L31 35 L40 21 L52 44 Z" fill="#5e9180" stroke="#224b40" stroke-width="1.3" stroke-linejoin="round"/>
        <path d="M22 42 L44 16 L47 19 L25 45 Z" fill="#23483e" stroke="#18322b" stroke-width="1.1"/>
        <path d="M20 40 L27 46" stroke="#b5914b" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="46" cy="17" r="2.2" fill="#d9a441"/>
      </svg>`;
    }
    if (k === 'commission') {
      return `<svg class="v2-adv-tile-svg" viewBox="0 0 64 64" width="54" height="54" aria-hidden="true">${frame}
        <rect x="19" y="14" width="26" height="36" rx="3" fill="#efe6d2" stroke="#7d6236" stroke-width="1.4"/>
        <line x1="25" y1="22" x2="39" y2="22" stroke="#3c3328" stroke-width="1.5" stroke-linecap="round"/>
        <line x1="25" y1="29" x2="39" y2="29" stroke="#3c3328" stroke-width="1.5" stroke-linecap="round"/>
        <line x1="25" y1="36" x2="34" y2="36" stroke="#3c3328" stroke-width="1.5" stroke-linecap="round"/>
        <rect x="35" y="34" width="9" height="9" rx="1.5" fill="#a83226" stroke="#6f1c14" stroke-width="1"/>
      </svg>`;
    }
    if (k === 'qi_yu') {
      return `<svg class="v2-adv-tile-svg" viewBox="0 0 64 64" width="54" height="54" aria-hidden="true">${frame}
        <path d="M14 38 Q22 24 32 32 T50 28" fill="none" stroke="#255d4f" stroke-width="2" stroke-linecap="round"/>
        <path d="M16 44 Q26 36 36 42 T50 38" fill="none" stroke="#85b5a8" stroke-width="1.6" stroke-linecap="round"/>
        <polygon points="32,12 35.5,21 45,22 37.5,28 39.5,37 32,32 24.5,37 26.5,28 19,22 28.5,21" fill="#dfb053" stroke="#7d5516" stroke-width="1.15" stroke-linejoin="round"/>
      </svg>`;
    }
    if (k === 'maiden') {
      return `<svg class="v2-adv-tile-svg" viewBox="0 0 64 64" width="54" height="54" aria-hidden="true">${frame}
        <circle cx="32" cy="21" r="11" fill="none" stroke="#d49e3a" stroke-width="1.6" stroke-dasharray="3 2"/>
        <circle cx="32" cy="21" r="5" fill="#f3e6d3" stroke="#2a4f46" stroke-width="1.3"/>
        <path d="M21 48 C23 35 26 29 32 29 C38 29 41 35 43 48 Z" fill="#63a18f" stroke="#214d41" stroke-width="1.3" stroke-linejoin="round"/>
        <path d="M16 36 Q24 27 32 33 Q40 27 48 36" fill="none" stroke="#b5914b" stroke-width="1.6" stroke-linecap="round"/>
        <ellipse cx="32" cy="49" rx="14" ry="3.5" fill="#d9cbb0" stroke="#7c6540" stroke-width="1.1"/>
      </svg>`;
    }
    if (k === 'coop_raid') {
      return `<svg class="v2-adv-tile-svg" viewBox="0 0 64 64" width="54" height="54" aria-hidden="true">${frame}
        <polygon points="32,11 49,21 49,43 32,53 15,43 15,21" fill="none" stroke="#9e7a3c" stroke-width="1.4"/>
        <circle cx="32" cy="17" r="3.2" fill="#a83226"/>
        <circle cx="45" cy="26" r="3.2" fill="#c47d1e"/>
        <circle cx="41" cy="43" r="3.2" fill="#2d7a64"/>
        <circle cx="23" cy="43" r="3.2" fill="#2c6d8e"/>
        <circle cx="19" cy="26" r="3.2" fill="#4b5563"/>
        <circle cx="32" cy="32" r="6" fill="#231f1a" stroke="#d4a64a" stroke-width="1.3"/>
      </svg>`;
    }
    if (k === 'squad') {
      return `<svg class="v2-adv-tile-svg" viewBox="0 0 64 64" width="54" height="54" aria-hidden="true">${frame}
        <circle cx="32" cy="22" r="4.5" fill="#255d4f"/>
        <path d="M23 44 C24 33 27 29 32 29 C37 29 40 33 41 44 Z" fill="#3a7c69" stroke="#1e493d" stroke-width="1.2"/>
        <circle cx="19" cy="27" r="3.5" fill="#6b8f82"/>
        <path d="M13 44 C14 36 16 33 19 33 C22 33 24 36 24 44 Z" fill="#7aa899"/>
        <circle cx="45" cy="27" r="3.5" fill="#6b8f82"/>
        <path d="M40 44 C40 36 42 33 45 33 C48 33 50 36 51 44 Z" fill="#7aa899"/>
      </svg>`;
    }
    if (k === 'tomb') {
      return `<svg class="v2-adv-tile-svg" viewBox="0 0 64 64" width="54" height="54" aria-hidden="true">${frame}
        <path d="M14 48 L22 30 L32 38 L42 26 L50 48 Z" fill="#665d52" stroke="#2d2721" stroke-width="1.3" stroke-linejoin="round"/>
        <path d="M32 10 L35 19 L34 45 L30 45 L29 19 Z" fill="#b83b2d" stroke="#5e1912" stroke-width="1.2"/>
        <line x1="25" y1="22" x2="39" y2="22" stroke="#d49e3a" stroke-width="2.4" stroke-linecap="round"/>
      </svg>`;
    }
    if (k === 'endless') {
      return `<svg class="v2-adv-tile-svg" viewBox="0 0 64 64" width="54" height="54" aria-hidden="true">${frame}
        <path d="M18 32 C18 24 27 24 32 32 C37 40 46 40 46 32 C46 24 37 24 32 32 C27 40 18 40 18 32 Z" fill="none" stroke="#255d4f" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M32 14 L32 50" stroke="#b5914b" stroke-width="1.3" stroke-dasharray="3 2"/>
        <circle cx="32" cy="32" r="3.4" fill="#a83226"/>
      </svg>`;
    }
    // codex
    return `<svg class="v2-adv-tile-svg" viewBox="0 0 64 64" width="54" height="54" aria-hidden="true">${frame}
      <path d="M17 16 H44 C46 16 47 17 47 19 V46 C47 48 46 49 44 49 H17 Z" fill="#efe4cc" stroke="#6c5328" stroke-width="1.4"/>
      <line x1="23" y1="16" x2="23" y2="49" stroke="#8f6c35" stroke-width="1.4"/>
      <rect x="28" y="22" width="13" height="16" rx="1.5" fill="#faf6ec" stroke="#9e7a3c" stroke-width="1.1"/>
      <line x1="34.5" y1="25" x2="34.5" y2="35" stroke="#a83226" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`;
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
    const bestEndless = Number(w?.endless_trial?.best_kills || 0);
    const codexMobs = Object.keys(xx.codex?.mobs || {}).length;
    const codexItems = Object.keys(xx.codex?.items || {}).length;

    const tiles = [
      {
        id: 'hunt',
        name: '山海猎妖',
        reqStage: 0, reqSub: 1, reqLabel: '炼体境',
        badge: w?.zone?.hunting ? '御敌中' : '双界地图',
        hot: Boolean(w?.zone?.hunting),
        desc: '含墨溪渔村（炼体·炼气）与青云仙镇（筑基+）双界猎妖地图，并可配置自动吃药与施法策略。',
      },
      {
        id: 'commission',
        name: '青云剑令',
        reqStage: 0, reqSub: 1, reqLabel: '炼体境',
        badge: commClaim > 0 ? `可领 ${commClaim}` : `活跃 ${xx.commissions?.activity || 0}`,
        hot: commClaim > 0,
        desc: '每日悬赏委托、30/60/90 活跃青铜宝箱与剑功兑换坊，稳定获取灵金与灵仓扩容。',
      },
      {
        id: 'qi_yu',
        name: '山海奇遇',
        reqStage: 0, reqSub: 3, reqLabel: '炼体三层',
        badge: advCharges > 0 ? `${advCharges} 令可探` : `今日 ${advDailyDone}/${advDailyMax}`,
        hot: advCharges > 0,
        desc: '每小时随机触发 1~2 次水墨奇遇（每日上限 10 次），抉择机缘赢取灵金、丹药与珍稀材料。',
      },
      {
        id: 'maiden',
        name: '守护天女',
        reqStage: 1, reqSub: 1, reqLabel: '炼气境',
        badge: maidenEv.active ? '兽潮进行中!' : '午/戌时×2修',
        hot: Boolean(maidenEv.active),
        desc: '每日 12:00 / 20:00（及随时演武）守护青云仙镇护城天女 10 分钟，享双倍修为、四门御敌、世界Boss Top10 Roll点与地面宝箱！',
      },
      {
        id: 'coop_raid',
        name: '协作秘境',
        reqStage: 1, reqSub: 1, reqLabel: '炼气境',
        badge: `余 ${raidLeft}/${raidMax}`,
        hot: raidLeft > 0,
        desc: '五职高难配合本（坦/奶/拐/群/爆），依八卦剑盘组队破解 Boss 点名重击、毒雾瘴气与妖潮召唤。',
      },
      {
        id: 'squad',
        name: '五人剑阵',
        reqStage: 1, reqSub: 1, reqLabel: '炼气境',
        badge: `${w?.party?.count || 1}/5 人`,
        hot: false,
        desc: '结成五人剑修小队，享同屏协同修为与战力共鸣加成，轻松推进高阶区域。',
      },
      {
        id: 'tomb',
        name: '剑冢妖王',
        reqStage: 2, reqSub: 1, reqLabel: '筑基境',
        badge: `${tombCleared}/${tombTotal} 重`,
        hot: false,
        desc: '限时挑战五重剑冢镇守妖王，每破一重永久提升全属性剑攻 +8%，并掉落妖王宝箱。',
      },
      {
        id: 'endless',
        name: '无尽试炼',
        reqStage: 2, reqSub: 1, reqLabel: '筑基境',
        badge: bestEndless > 0 ? `最高 ${bestEndless} 斩` : '30s冲层',
        hot: Boolean(w?.endless_trial?.active),
        desc: '30 秒无尽妖潮限时割草试炼，检验群攻清场极限，永久叠加试炼剑攻增幅。',
      },
      {
        id: 'codex',
        name: '山海剑藏',
        reqStage: 0, reqSub: 1, reqLabel: '炼体境',
        badge: `${codexMobs + codexItems} 藏`,
        hot: false,
        desc: '收录山海妖物、灵材奇珍与剑道法术，解锁永久攻防、暴击与炼丹精通加成。',
      },
    ];

    return `
      <div class="${isDesktop ? 'web-core-card' : 'ink-card'} xx-card v2-adv-hub-card">
        <div class="v2-adv-hub-head">
          <div class="v-card-title"><strong>山海历练 · 九宫总览</strong></div>
          <span class="v-pill is-jade">${esc(w?.ascension?.realm_name || '炼体境')}</span>
        </div>
        <div class="v2-adv-hub-sub">${isDesktop ? '悬浮卡片可览玩法详情，点击进入对应历练；高阶玩法随修炼境界逐步开通。' : '点击卡片进入对应历练，高阶玩法随境界逐步开通。'}</div>
        <div class="v2-adv-hub-grid" role="list" aria-label="历练九宫格">
          ${tiles.map((t) => {
            const unlocked = rStage > t.reqStage || (rStage === t.reqStage && subL >= t.reqSub);
            return `
              <button type="button"
                class="v2-adv-tile ${unlocked ? '' : 'is-locked'}"
                data-adv-hub-enter="${esc(t.id)}"
                data-adv-hub-unlocked="${unlocked ? '1' : '0'}"
                data-adv-hub-req="${esc(t.reqLabel)}"
                title="${esc(t.name)}：${esc(t.desc)}">
                <span class="v2-adv-tile-badge ${!unlocked ? 'is-lock' : (t.hot ? 'is-hot' : '')}">${esc(unlocked ? t.badge : `${t.reqLabel}开`)}</span>
                ${adventureTileSvg(t.id)}
                <span class="v2-adv-tile-name">${esc(t.name)}</span>
                ${isDesktop ? `
                  <span class="v2-adv-hover-tip" role="tooltip">
                    <strong>${esc(t.name)} · ${unlocked ? '已开通' : `${esc(t.reqLabel)}开通`}</strong>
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

  root.SongUiV2 = {
    currencyIcoSvg,
    realmRingSvg,
    swordPedestalSvg,
    craftEmblemSvg,
    toolEmblemSvg,
    regionLandscapeSvg,
    chestSvg,
    adventureTileSvg,
    renderAdventureHubHtml,
  };
})(window);
