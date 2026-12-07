/* ==========================================================================
   SwordIdle · 五阶国风水墨剑灵立绘 (Painterly Guofeng Ink-Wash Spirit Portraits)
   5 种化形：古剑胚灵 / 青莲白衣剑灵 / 赤霄红衣剑魂 / 太虚紫袍剑仙 / 鸿蒙金墨剑祖
   - 每实例动态分配独立 <defs> ID，杜绝隐藏 Tab 导致的 SVG 渐变/滤镜失效
   - 兼顾 44x44 伴身灵玉与 132x152 剑灵殿大立绘双尺度清晰度
   ========================================================================== */
(function (root) {
  'use strict';

  let uidSeq = 0;

  function scopeSvgIds(template) {
    const prefix = 'sp' + (++uidSeq) + '_';
    return template.replace(/__P__/g, prefix);
  }

  function defineForm(spec) {
    const rawSvg = spec.svg;
    const obj = {
      id: spec.id,
      tier: spec.tier,
      name: spec.name,
      title: spec.title,
      needSpirit: spec.needSpirit,
      accent: spec.accent,
      desc: spec.desc,
    };
    Object.defineProperty(obj, 'svg', {
      enumerable: true,
      get() {
        return scopeSvgIds(rawSvg);
      },
    });
    return obj;
  }

  const FORMS = {
    embryo: defineForm({
      id: 'embryo',
      tier: 1,
      name: '蒙尘剑胚',
      title: '一阶 · 古剑胚灵',
      needSpirit: 0,
      accent: '#2b6b5c',
      desc: '古剑初醒，一缕太极青烟绕剑成形，灵眸微睁静待主人喂剑温养。',
      svg: `
        <svg viewBox="0 0 180 210" class="sp-portrait-svg" aria-hidden="true">
          <defs>
            <radialGradient id="__P__aura" cx="50%" cy="46%" r="50%">
              <stop offset="0%" stop-color="#fffdf8" stop-opacity="0.96"/>
              <stop offset="44%" stop-color="#d4e9e1" stop-opacity="0.72"/>
              <stop offset="76%" stop-color="#2b6b5c" stop-opacity="0.16"/>
              <stop offset="100%" stop-color="#2b6b5c" stop-opacity="0"/>
            </radialGradient>
            <linearGradient id="__P__blade" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#f7fbf9"/>
              <stop offset="45%" stop-color="#d2e2dc"/>
              <stop offset="85%" stop-color="#87a69c"/>
              <stop offset="100%" stop-color="#4e6b62"/>
            </linearGradient>
            <linearGradient id="__P__bronze" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#7c5620"/>
              <stop offset="50%" stop-color="#d9ad59"/>
              <stop offset="100%" stop-color="#6c4918"/>
            </linearGradient>
            <linearGradient id="__P__mist" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#2b6b5c" stop-opacity="0.06"/>
              <stop offset="50%" stop-color="#4d9984" stop-opacity="0.48"/>
              <stop offset="100%" stop-color="#d8efe6" stop-opacity="0.12"/>
            </linearGradient>
            <radialGradient id="__P__core" cx="46%" cy="40%" r="54%">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="58%" stop-color="#e5f4ee"/>
              <stop offset="100%" stop-color="#87c2b1" stop-opacity="0.75"/>
            </radialGradient>
            <filter id="__P__blur" x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur stdDeviation="1.8"/>
            </filter>
            <filter id="__P__glow" x="-18%" y="-18%" width="136%" height="136%">
              <feGaussianBlur stdDeviation="0.9" result="g"/>
              <feMerge>
                <feMergeNode in="g"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
          </defs>

          <!-- 宣纸青岚背景晕染 -->
          <circle cx="90" cy="100" r="82" fill="url(#__P__aura)"/>
          <ellipse cx="90" cy="156" rx="58" ry="18" fill="#2b6b5c" opacity="0.14" filter="url(#__P__blur)"/>
          <path d="M 28 136 Q 56 106 90 124 T 154 88 Q 140 128 96 146 T 32 158 Z" fill="url(#__P__mist)" filter="url(#__P__blur)"/>

          <!-- 古篆灵轮（断笔水墨圆环） -->
          <path d="M 42 74 A 56 56 0 1 1 68 152" fill="none" stroke="#2b6b5c" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="14 6 4 6" opacity="0.56"/>
          <path d="M 134 114 A 46 46 0 0 1 56 126" fill="none" stroke="#b88128" stroke-width="1.3" stroke-linecap="round" opacity="0.58"/>

          <!-- 背后旋绕青烟飘带 -->
          <path d="M 46 164 C 24 134, 40 94, 72 90 C 98 86, 128 112, 146 84 C 154 70, 146 52, 134 46" fill="none" stroke="url(#__P__mist)" stroke-width="7.5" stroke-linecap="round"/>
          <path d="M 52 162 C 34 134, 46 102, 74 96 C 102 90, 126 112, 142 84" fill="none" stroke="#2b6b5c" stroke-width="1.65" stroke-linecap="round" opacity="0.58"/>

          <!-- 古剑胚本体（斜角双锋 + 墨脊） -->
          <g>
            <polygon points="90,18 103,44 98,136 82,136 77,44" fill="url(#__P__blade)" stroke="#1e1915" stroke-width="2.0" stroke-linejoin="round"/>
            <polygon points="90,18 103,44 98,136 90,136" fill="#2b6b5c" opacity="0.16"/>
            <line x1="90" y1="24" x2="90" y2="133" stroke="#183f35" stroke-width="1.7" opacity="0.78"/>
            <!-- 古剑微锈金铭文 -->
            <path d="M 86 52 L 94 52 M 87 60 L 93 60 M 88 114 L 92 118" stroke="#b88128" stroke-width="1.3" stroke-linecap="round" opacity="0.78"/>
            <!-- 云纹青铜剑格 -->
            <path d="M 62 135 Q 76 125 90 131 Q 104 125 118 135 Q 112 146 90 142 Q 68 146 62 135 Z" fill="url(#__P__bronze)" stroke="#1e1915" stroke-width="1.8" stroke-linejoin="round"/>
            <circle cx="90" cy="136" r="3.6" fill="#a93629" stroke="#fae4b4" stroke-width="1.1"/>
            <!-- 墨缠剑柄与朱砂剑穗 -->
            <rect x="85" y="142" width="10" height="27" rx="2.5" fill="#2d261e" stroke="#1e1915" stroke-width="1.4"/>
            <path d="M 85 148 L 95 151 M 85 155 L 95 158 M 85 162 L 95 165" stroke="#c8942d" stroke-width="1.2" opacity="0.78"/>
            <circle cx="90" cy="172" r="5" fill="url(#__P__bronze)" stroke="#1e1915" stroke-width="1.4"/>
            <path d="M 90 177 C 96 186, 84 192, 92 200" fill="none" stroke="#a93629" stroke-width="2.6" stroke-linecap="round"/>
            <path d="M 90 177 C 84 185, 79 190, 82 197" fill="none" stroke="#c84839" stroke-width="1.6" stroke-linecap="round" opacity="0.85"/>
          </g>

          <!-- 剑身化出的一缕初生剑灵（水墨灵体剪影与明眸） -->
          <g filter="url(#__P__glow)">
            <path d="M 90 54 C 106 58, 114 74, 108 92 C 103 106, 94 114, 90 120 C 86 114, 77 106, 72 92 C 66 74, 74 58, 90 54 Z" fill="url(#__P__core)" stroke="#1e5447" stroke-width="1.85"/>
            <path d="M 74 86 C 64 96, 62 112, 72 122 C 68 110, 74 100, 81 96" fill="#d9efe7" stroke="#2b6b5c" stroke-width="0.9" opacity="0.82"/>
            <path d="M 106 86 C 116 96, 118 112, 108 122 C 112 110, 106 100, 99 96" fill="#d9efe7" stroke="#2b6b5c" stroke-width="0.9" opacity="0.82"/>
          </g>
          <!-- 灵识双眸与眉间朱印 -->
          <path d="M 78.5 75.5 Q 83 72.5 87.5 75.5" fill="none" stroke="#184237" stroke-width="1.45" stroke-linecap="round"/>
          <path d="M 92.5 75.5 Q 97 72.5 101.5 75.5" fill="none" stroke="#184237" stroke-width="1.45" stroke-linecap="round"/>
          <ellipse cx="83.5" cy="82" rx="2.5" ry="3.7" fill="#14382f"/>
          <ellipse cx="96.5" cy="82" rx="2.5" ry="3.7" fill="#14382f"/>
          <circle cx="82.6" cy="80.3" r="1.2" fill="#ffffff"/>
          <circle cx="95.6" cy="80.3" r="1.2" fill="#ffffff"/>
          <circle cx="84.4" cy="83.7" r="0.65" fill="#82ecd0"/>
          <circle cx="97.4" cy="83.7" r="0.65" fill="#82ecd0"/>
          <path d="M 90 66.5 L 92.1 70.5 L 90 73.2 L 87.9 70.5 Z" fill="#b83a2d"/>

          <!-- 飘散灵尘与金箔星点 -->
          <circle cx="48" cy="60" r="2.6" fill="#2b6b5c" opacity="0.55"/>
          <circle cx="136" cy="66" r="2.1" fill="#c8942d" opacity="0.72"/>
          <circle cx="128" cy="138" r="2.8" fill="#46907d" opacity="0.48"/>
          <circle cx="56" cy="128" r="1.8" fill="#c8942d" opacity="0.6"/>
        </svg>`,
    }),

    lotus: defineForm({
      id: 'lotus',
      tier: 2,
      name: '青莲剑灵',
      title: '二阶 · 青莲白衣剑灵',
      needSpirit: 180,
      accent: '#2b6b5c',
      desc: '竹青灵韵凝作白衣剑灵，脚踏水墨青莲，衣袂翻飞间剑气生莲。',
      svg: `
        <svg viewBox="0 0 180 210" class="sp-portrait-svg" aria-hidden="true">
          <defs>
            <radialGradient id="__P__aura" cx="50%" cy="44%" r="52%">
              <stop offset="0%" stop-color="#fffdf9" stop-opacity="0.98"/>
              <stop offset="48%" stop-color="#d8efe7" stop-opacity="0.72"/>
              <stop offset="80%" stop-color="#2b6b5c" stop-opacity="0.16"/>
              <stop offset="100%" stop-color="#2b6b5c" stop-opacity="0"/>
            </radialGradient>
            <linearGradient id="__P__hair" x1="30%" y1="0%" x2="70%" y2="100%">
              <stop offset="0%" stop-color="#35312c"/>
              <stop offset="45%" stop-color="#1d1a17"/>
              <stop offset="100%" stop-color="#2b3d38"/>
            </linearGradient>
            <linearGradient id="__P__robe" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stop-color="#fcfaf3"/>
              <stop offset="56%" stop-color="#edf4f0"/>
              <stop offset="100%" stop-color="#cfe2db"/>
            </linearGradient>
            <linearGradient id="__P__ribbon" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#87c5b4" stop-opacity="0.88"/>
              <stop offset="55%" stop-color="#2b6b5c" stop-opacity="0.76"/>
              <stop offset="100%" stop-color="#d7ede6" stop-opacity="0.32"/>
            </linearGradient>
            <linearGradient id="__P__skin" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stop-color="#fff7ec"/>
              <stop offset="100%" stop-color="#f3dfc9"/>
            </linearGradient>
            <linearGradient id="__P__lotus" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stop-color="#fbf9f2"/>
              <stop offset="65%" stop-color="#b8dcd0"/>
              <stop offset="100%" stop-color="#4e8f7e"/>
            </linearGradient>
            <filter id="__P__blur" x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur stdDeviation="1.6"/>
            </filter>
          </defs>

          <!-- 月白青岚晕染与水墨雾云 -->
          <circle cx="90" cy="98" r="84" fill="url(#__P__aura)"/>
          <ellipse cx="90" cy="176" rx="64" ry="18" fill="#2b6b5c" opacity="0.16" filter="url(#__P__blur)"/>

          <!-- 背后月轮与远竹墨叶 -->
          <circle cx="90" cy="74" r="46" fill="rgba(255,253,247,0.45)" stroke="#2b6b5c" stroke-width="1.5" stroke-dasharray="18 5 4 5" opacity="0.52"/>
          <circle cx="90" cy="74" r="39" fill="none" stroke="#d49c2f" stroke-width="1.05" opacity="0.55"/>
          <path d="M 24 62 Q 39 50 53 60 Q 38 66 24 62 Z" fill="#2b6b5c" opacity="0.52"/>
          <path d="M 34 73 Q 45 67 55 74 Q 44 77 34 73 Z" fill="#468b79" opacity="0.42"/>
          <path d="M 154 52 Q 140 42 128 54 Q 142 58 154 52 Z" fill="#2b6b5c" opacity="0.48"/>

          <!-- 背后悬空青莲细剑虚影 -->
          <g opacity="0.48" transform="rotate(24 90 96)">
            <polygon points="90,14 94,30 92.5,146 87.5,146 86,30" fill="#e5f2ed" stroke="#2b6b5c" stroke-width="1.2"/>
            <path d="M 78 145 Q 90 140 102 145 L 98 150 Q 90 147 82 150 Z" fill="#9b6a1e"/>
          </g>

          <!-- 飘逸竹青仙绫飘带（后层） -->
          <path d="M 52 118 C 22 106, 18 76, 40 62 C 26 84, 34 102, 58 110" fill="url(#__P__ribbon)"/>
          <path d="M 128 118 C 158 104, 162 74, 140 60 C 154 82, 146 100, 122 110" fill="url(#__P__ribbon)"/>

          <!-- 泼墨长发（分层笔触） -->
          <path d="M 65 66 C 54 94, 52 130, 58 160 C 76 168, 104 168, 122 160 C 128 130, 126 94, 115 66 Z" fill="url(#__P__hair)"/>
          <path d="M 58 124 C 50 140, 48 152, 54 164" fill="none" stroke="#231f1a" stroke-width="3" stroke-linecap="round" opacity="0.72"/>
          <path d="M 122 124 C 130 140, 132 152, 126 164" fill="none" stroke="#231f1a" stroke-width="3" stroke-linecap="round" opacity="0.72"/>

          <!-- 素衣广袖汉服道袍 -->
          <path d="M 66 106 Q 90 98 114 106 L 142 164 C 122 178, 58 178, 38 164 Z" fill="url(#__P__robe)" stroke="#1f1a15" stroke-width="1.8" stroke-linejoin="round"/>
          <!-- 广袖水墨折痕 -->
          <path d="M 64 110 C 46 124, 38 142, 42 160 C 54 156, 62 146, 68 134" fill="#e6f1ec" stroke="#235b4e" stroke-width="1.35" opacity="0.92"/>
          <path d="M 116 110 C 134 124, 142 142, 138 160 C 126 156, 118 146, 112 134" fill="#e6f1ec" stroke="#235b4e" stroke-width="1.35" opacity="0.92"/>
          <!-- 交领竹青滚边与玉佩腰封 -->
          <path d="M 74 105 L 91 132 L 106 105" fill="none" stroke="#235b4e" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M 78 107 L 91 127 L 102 107" fill="none" stroke="#d49c2f" stroke-width="1.3" opacity="0.88"/>
          <path d="M 68 134 Q 90 141 112 134 L 110 141 Q 90 147 70 141 Z" fill="#2b6b5c" stroke="#183f35" stroke-width="1.2"/>
          <circle cx="90" cy="141" r="3.8" fill="#f7da8e" stroke="#235b4e" stroke-width="1.2"/>
          <path d="M 90 145 L 87 166 M 90 145 L 93 164" stroke="#2b6b5c" stroke-width="1.7" stroke-linecap="round" opacity="0.78"/>

          <!-- 颈部与精致国风面庞 -->
          <path d="M 85 95 L 85 106 Q 90 110 95 106 L 95 95 Z" fill="url(#__P__skin)"/>
          <path d="M 68 72 C 68 54, 112 54, 112 72 C 112 87, 102 99, 90 100 C 78 99, 68 87, 68 72 Z" fill="url(#__P__skin)" stroke="#2b2119" stroke-width="1.65"/>
          <!-- 额前碎发与鬓角流丝 -->
          <path d="M 66 74 C 66 47, 114 47, 114 74 C 107 62, 100 58, 95 65 C 91 58, 86 58, 82 65 C 76 59, 71 63, 66 74 Z" fill="url(#__P__hair)"/>
          <path d="M 67 74 C 63 90, 64 104, 68 114" fill="none" stroke="#1e1a16" stroke-width="2.6" stroke-linecap="round"/>
          <path d="M 113 74 C 117 90, 116 104, 112 114" fill="none" stroke="#1e1a16" stroke-width="2.6" stroke-linecap="round"/>
          <!-- 青玉莲冠与银簪 -->
          <ellipse cx="90" cy="44" rx="10" ry="7" fill="#1e1b17"/>
          <path d="M 80 47 Q 84 35 90 31 Q 96 35 100 47 Q 90 43 80 47 Z" fill="#2b6b5c" stroke="#e4c16a" stroke-width="1.35"/>
          <line x1="72" y1="43" x2="108" y2="39" stroke="#e4c16a" stroke-width="1.8" stroke-linecap="round"/>
          <circle cx="109" cy="39" r="2.4" fill="#e6f5ef" stroke="#235b4e" stroke-width="1.1"/>

          <!-- 柳叶墨眉、竹青明眸、眉心莲钿 -->
          <path d="M 74.5 72 Q 80 69.2 85.5 71.5" fill="none" stroke="#201b17" stroke-width="1.5" stroke-linecap="round"/>
          <path d="M 94.5 71.5 Q 100 69.2 105.5 72" fill="none" stroke="#201b17" stroke-width="1.5" stroke-linecap="round"/>
          <ellipse cx="80.5" cy="78" rx="2.8" ry="3.5" fill="#14382f"/>
          <ellipse cx="99.5" cy="78" rx="2.8" ry="3.5" fill="#14382f"/>
          <circle cx="79.5" cy="76.6" r="1.2" fill="#ffffff"/>
          <circle cx="98.5" cy="76.6" r="1.2" fill="#ffffff"/>
          <circle cx="81.3" cy="79.5" r="0.68" fill="#8ae5cb"/>
          <circle cx="100.3" cy="79.5" r="0.68" fill="#8ae5cb"/>
          <!-- 眉间青莲朱砂花钿与温润浅笑 -->
          <path d="M 90 66 L 92 69.5 L 90 71.8 L 88 69.5 Z" fill="#b4392c"/>
          <ellipse cx="74" cy="83.5" rx="3.2" ry="1.5" fill="#dc9589" opacity="0.28"/>
          <ellipse cx="106" cy="83.5" rx="3.2" ry="1.5" fill="#dc9589" opacity="0.28"/>
          <path d="M 86.5 89.5 Q 90 92.2 93.5 89.5" fill="none" stroke="#9e5348" stroke-width="1.5" stroke-linecap="round"/>

          <!-- 足下多层水墨青莲座 -->
          <g>
            <path d="M 42 174 Q 62 156 90 171 Q 118 156 138 174 Q 90 194 42 174 Z" fill="url(#__P__lotus)" stroke="#2b6b5c" stroke-width="1.35"/>
            <path d="M 56 177 Q 74 160 90 174 Q 106 160 124 177 Q 90 191 56 177 Z" fill="#eef6f2" stroke="#2b6b5c" stroke-width="1.15"/>
            <path d="M 74 179 Q 90 165 106 179 Q 90 189 74 179 Z" fill="#fcfaf3" stroke="#2b6b5c" stroke-width="1"/>
            <circle cx="90" cy="176" r="2.2" fill="#d4a23d"/>
          </g>
        </svg>`,
    }),

    crimson: defineForm({
      id: 'crimson',
      tier: 3,
      name: '赤霄剑魂',
      title: '三阶 · 赤霄红衣剑魂',
      needSpirit: 650,
      accent: '#a93629',
      desc: '朱砂剑火贯通剑魄，化形红衣剑魂，烈焰墨影随行，斩妖破甲无双。',
      svg: `
        <svg viewBox="0 0 180 210" class="sp-portrait-svg" aria-hidden="true">
          <defs>
            <radialGradient id="__P__aura" cx="50%" cy="46%" r="52%">
              <stop offset="0%" stop-color="#fff8ee" stop-opacity="0.96"/>
              <stop offset="46%" stop-color="#f8d4c8" stop-opacity="0.72"/>
              <stop offset="78%" stop-color="#a93629" stop-opacity="0.24"/>
              <stop offset="100%" stop-color="#a93629" stop-opacity="0"/>
            </radialGradient>
            <linearGradient id="__P__robe" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stop-color="#c63e2e"/>
              <stop offset="58%" stop-color="#98251a"/>
              <stop offset="100%" stop-color="#5d1610"/>
            </linearGradient>
            <linearGradient id="__P__flame" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#8b1e14" stop-opacity="0.75"/>
              <stop offset="50%" stop-color="#d65432" stop-opacity="0.88"/>
              <stop offset="100%" stop-color="#f2c464" stop-opacity="0.85"/>
            </linearGradient>
            <linearGradient id="__P__gold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#f7df99"/>
              <stop offset="50%" stop-color="#cf922e"/>
              <stop offset="100%" stop-color="#8b5912"/>
            </linearGradient>
            <linearGradient id="__P__skin" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stop-color="#fff6ea"/>
              <stop offset="100%" stop-color="#f1dac3"/>
            </linearGradient>
            <filter id="__P__blur" x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur stdDeviation="1.6"/>
            </filter>
          </defs>

          <!-- 赤霞烈焰晕染 -->
          <circle cx="90" cy="98" r="84" fill="url(#__P__aura)"/>
          <circle cx="90" cy="76" r="46" fill="rgba(184, 52, 38, 0.14)" filter="url(#__P__blur)"/>

          <!-- 朱砂烈焰墨环 -->
          <path d="M 30 124 C 18 74, 48 34, 90 26 C 132 34, 162 74, 150 124" fill="none" stroke="url(#__P__flame)" stroke-width="4.2" stroke-linecap="round" opacity="0.78"/>
          <path d="M 40 126 C 32 82, 56 48, 90 40 C 124 48, 148 82, 140 126" fill="none" stroke="#e4a947" stroke-width="1.4" stroke-dasharray="16 6" opacity="0.72"/>

          <!-- 双侧赤霄悬剑虚影 -->
          <g opacity="0.86">
            <g transform="translate(33,108) rotate(-14)">
              <polygon points="0,-46 4,-32 3,26 -3,26 -4,-32" fill="#fce8dc" stroke="#a93629" stroke-width="1.4"/>
              <line x1="0" y1="-40" x2="0" y2="24" stroke="#d99a32" stroke-width="1"/>
              <path d="M -9,26 Q 0,22 9,26 L 6,30 Q 0,28 -6,30 Z" fill="url(#__P__gold)"/>
              <rect x="-2" y="30" width="4" height="10" fill="#2b1e1a"/>
            </g>
            <g transform="translate(147,108) rotate(14)">
              <polygon points="0,-46 4,-32 3,26 -3,26 -4,-32" fill="#fce8dc" stroke="#a93629" stroke-width="1.4"/>
              <line x1="0" y1="-40" x2="0" y2="24" stroke="#d99a32" stroke-width="1"/>
              <path d="M -9,26 Q 0,22 9,26 L 6,30 Q 0,28 -6,30 Z" fill="url(#__P__gold)"/>
              <rect x="-2" y="30" width="4" height="10" fill="#2b1e1a"/>
            </g>
          </g>

          <!-- 狂卷墨发（疾风泼墨笔势） -->
          <path d="M 63 64 C 46 96, 44 134, 52 164 C 74 174, 106 174, 128 164 C 136 134, 134 96, 117 64 Z" fill="#1b1614"/>
          <path d="M 52 84 C 36 92, 30 112, 38 128" fill="none" stroke="#1b1614" stroke-width="3.6" stroke-linecap="round"/>
          <path d="M 128 84 C 144 92, 150 112, 142 128" fill="none" stroke="#1b1614" stroke-width="3.6" stroke-linecap="round"/>

          <!-- 飘飞赤金仙带 -->
          <path d="M 52 128 C 26 142, 22 168, 44 182 C 34 166, 38 148, 60 138" fill="url(#__P__flame)" opacity="0.82"/>
          <path d="M 128 128 C 154 142, 158 168, 136 182 C 146 166, 142 148, 120 138" fill="url(#__P__flame)" opacity="0.82"/>

          <!-- 赤霄红衣战袍与金纹护肩 -->
          <path d="M 60 106 Q 90 96 120 106 L 146 176 C 116 192, 64 192, 34 176 Z" fill="url(#__P__robe)" stroke="#1f1512" stroke-width="1.85" stroke-linejoin="round"/>
          <path d="M 72 106 L 90 144 L 108 106 Z" fill="#fcf7ec" stroke="url(#__P__gold)" stroke-width="2.0"/>
          <path d="M 76 106 L 90 136 L 104 106" fill="none" stroke="#a93629" stroke-width="1.8"/>
          <!-- 金云纹护肩与玄金腰封 -->
          <path d="M 58 108 Q 70 100 78 112 Q 68 120 56 116 Z" fill="url(#__P__gold)" stroke="#2e1b0c" stroke-width="1.25"/>
          <path d="M 122 108 Q 110 100 102 112 Q 112 120 124 116 Z" fill="url(#__P__gold)" stroke="#2e1b0c" stroke-width="1.25"/>
          <path d="M 63 140 Q 90 148 117 140 L 115 148 Q 90 155 65 148 Z" fill="#1e1512" stroke="url(#__P__gold)" stroke-width="1.5"/>
          <polygon points="90,141 95,146 90,151 85,146" fill="url(#__P__gold)"/>

          <!-- 颈部与凌厉英气面庞 -->
          <path d="M 85 95 L 85 106 Q 90 110 95 106 L 95 95 Z" fill="url(#__P__skin)"/>
          <path d="M 68 72 C 68 54, 112 54, 112 72 C 112 87, 102 99, 90 100 C 78 99, 68 87, 68 72 Z" fill="url(#__P__skin)" stroke="#241713" stroke-width="1.65"/>
          <path d="M 66 74 C 66 46, 114 46, 114 74 C 105 60, 98 58, 92 64 C 87 57, 81 59, 76 66 C 72 62, 69 66, 66 74 Z" fill="#1b1614"/>
          <!-- 高束马尾与赤金焰冠 -->
          <path d="M 80 46 C 82 28, 98 28, 100 46 Z" fill="#1b1614"/>
          <polygon points="75,47 83,31 90,22 97,31 105,47 90,41" fill="url(#__P__gold)" stroke="#24140e" stroke-width="1.45" stroke-linejoin="round"/>
          <circle cx="90" cy="36" r="2.7" fill="#c83828" stroke="#fff4d6" stroke-width="0.95"/>

          <!-- 剑眉入鬓、赤金烈瞳、朱砂剑印 -->
          <path d="M 73 71 L 86 73.5 M 107 71 L 94 73.5" stroke="#1a1310" stroke-width="1.9" stroke-linecap="round"/>
          <ellipse cx="80.5" cy="78.5" rx="2.8" ry="3.3" fill="#7d160e"/>
          <ellipse cx="99.5" cy="78.5" rx="2.8" ry="3.3" fill="#7d160e"/>
          <circle cx="80.5" cy="79" r="1.5" fill="#f5c050" opacity="0.92"/>
          <circle cx="99.5" cy="79" r="1.5" fill="#f5c050" opacity="0.92"/>
          <circle cx="79.5" cy="77.1" r="1.15" fill="#ffffff"/>
          <circle cx="98.5" cy="77.1" r="1.15" fill="#ffffff"/>
          <path d="M 90 63 L 92.6 69 L 90 73.5 L 87.4 69 Z" fill="#c83526"/>
          <path d="M 85.5 89.5 Q 90 91.5 94.5 89.5" fill="none" stroke="#85261d" stroke-width="1.55" stroke-linecap="round"/>

          <!-- 跃动火星金点 -->
          <circle cx="44" cy="54" r="2.4" fill="#e69e38" opacity="0.82"/>
          <circle cx="140" cy="58" r="2.2" fill="#d44a34" opacity="0.78"/>
          <circle cx="52" cy="170" r="2" fill="#f0c260" opacity="0.72"/>
          <circle cx="132" cy="166" r="2.5" fill="#d44a34" opacity="0.68"/>
        </svg>`,
    }),

    void: defineForm({
      id: 'void',
      tier: 4,
      name: '太虚剑仙',
      title: '四阶 · 太虚紫袍剑仙',
      needSpirit: 1800,
      accent: '#6b3b94',
      desc: '灵智通玄，化形紫霄星冠剑仙，身后五剑凌空列阵，一念斩破虚空。',
      svg: `
        <svg viewBox="0 0 180 210" class="sp-portrait-svg" aria-hidden="true">
          <defs>
            <radialGradient id="__P__aura" cx="50%" cy="46%" r="52%">
              <stop offset="0%" stop-color="#fdfaff" stop-opacity="0.98"/>
              <stop offset="46%" stop-color="#e5d7f5" stop-opacity="0.72"/>
              <stop offset="78%" stop-color="#6b3b94" stop-opacity="0.22"/>
              <stop offset="100%" stop-color="#492569" stop-opacity="0"/>
            </radialGradient>
            <linearGradient id="__P__hair" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stop-color="#f7f5fc"/>
              <stop offset="55%" stop-color="#d5cde6"/>
              <stop offset="100%" stop-color="#8b77ad"/>
            </linearGradient>
            <linearGradient id="__P__robe" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stop-color="#f9f6fe"/>
              <stop offset="48%" stop-color="#dfd2f0"/>
              <stop offset="100%" stop-color="#5d3284"/>
            </linearGradient>
            <linearGradient id="__P__sash" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#7c47ab" stop-opacity="0.88"/>
              <stop offset="50%" stop-color="#48246b" stop-opacity="0.94"/>
              <stop offset="100%" stop-color="#c99a42" stop-opacity="0.72"/>
            </linearGradient>
            <linearGradient id="__P__gold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#f8e5ad"/>
              <stop offset="55%" stop-color="#c99535"/>
              <stop offset="100%" stop-color="#825615"/>
            </linearGradient>
            <linearGradient id="__P__skin" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stop-color="#fff8f0"/>
              <stop offset="100%" stop-color="#f1dfd2"/>
            </linearGradient>
            <filter id="__P__blur" x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur stdDeviation="1.6"/>
            </filter>
          </defs>

          <!-- 太虚星雾背景 -->
          <circle cx="90" cy="98" r="85" fill="url(#__P__aura)"/>
          <ellipse cx="90" cy="176" rx="64" ry="18" fill="#5b2f82" opacity="0.18" filter="url(#__P__blur)"/>
          <circle cx="90" cy="78" r="54" fill="none" stroke="#7c47ab" stroke-width="1.4" stroke-dasharray="6 5" opacity="0.54"/>
          <circle cx="90" cy="78" r="44" fill="none" stroke="#dfb04d" stroke-width="1.15" opacity="0.58"/>

          <!-- 背后五剑凌空星阵（具剑刃与金格） -->
          <g opacity="0.88">
            <g transform="translate(90,26)">
              <polygon points="0,-18 3.2,-7 2.2,18 -2.2,18 -3.2,-7" fill="#f7f2ff" stroke="#5b2f82" stroke-width="1.2"/>
              <rect x="-5" y="18" width="10" height="2.4" rx="1" fill="url(#__P__gold)"/>
            </g>
            <g transform="translate(48,38) rotate(-32)">
              <polygon points="0,-16 3,-6 2,17 -2,17 -3,-6" fill="#f7f2ff" stroke="#5b2f82" stroke-width="1.2"/>
              <rect x="-5" y="17" width="10" height="2.4" rx="1" fill="url(#__P__gold)"/>
            </g>
            <g transform="translate(132,38) rotate(32)">
              <polygon points="0,-16 3,-6 2,17 -2,17 -3,-6" fill="#f7f2ff" stroke="#5b2f82" stroke-width="1.2"/>
              <rect x="-5" y="17" width="10" height="2.4" rx="1" fill="url(#__P__gold)"/>
            </g>
            <g transform="translate(24,78) rotate(-62)">
              <polygon points="0,-15 2.8,-5 2,16 -2,16 -2.8,-5" fill="#f7f2ff" stroke="#5b2f82" stroke-width="1.1"/>
              <rect x="-4.5" y="16" width="9" height="2.2" rx="1" fill="url(#__P__gold)"/>
            </g>
            <g transform="translate(156,78) rotate(62)">
              <polygon points="0,-15 2.8,-5 2,16 -2,16 -2.8,-5" fill="#f7f2ff" stroke="#5b2f82" stroke-width="1.1"/>
              <rect x="-4.5" y="16" width="9" height="2.2" rx="1" fill="url(#__P__gold)"/>
            </g>
          </g>

          <!-- 星纱紫雾飘带 -->
          <path d="M 46 116 C 16 106, 16 144, 38 164 C 24 146, 30 124, 54 126" fill="url(#__P__sash)" opacity="0.65"/>
          <path d="M 134 116 C 164 106, 164 144, 142 164 C 156 146, 150 124, 126 126" fill="url(#__P__sash)" opacity="0.65"/>

          <!-- 如瀑月银长发 -->
          <path d="M 62 64 C 48 100, 48 138, 56 168 C 76 178, 104 178, 124 168 C 132 138, 132 100, 118 64 Z" fill="url(#__P__hair)" stroke="#5b357d" stroke-width="1.1"/>

          <!-- 紫霄鹤氅仙袍 -->
          <path d="M 58 106 Q 90 95 122 106 L 148 180 C 116 196, 64 196, 32 180 Z" fill="url(#__P__robe)" stroke="#3d1d57" stroke-width="1.8" stroke-linejoin="round"/>
          <path d="M 70 106 L 90 148 L 110 106 Z" fill="url(#__P__sash)"/>
          <path d="M 74 106 L 90 140 L 106 106" fill="none" stroke="url(#__P__gold)" stroke-width="1.65"/>
          <!-- 广袖紫云纹与星金腰带 -->
          <path d="M 56 142 Q 90 152 124 142 L 122 149 Q 90 159 58 149 Z" fill="url(#__P__gold)" stroke="#3d1d57" stroke-width="1.25"/>
          <circle cx="90" cy="148" r="4.2" fill="#6b3b94" stroke="#fae7b2" stroke-width="1.4"/>
          <path d="M 46 168 Q 90 182 134 168" fill="none" stroke="#f2d68d" stroke-width="1.35" stroke-dasharray="6 4" opacity="0.78"/>

          <!-- 颈部与超凡仙姿面庞 -->
          <path d="M 85 95 L 85 106 Q 90 110 95 106 L 95 95 Z" fill="url(#__P__skin)"/>
          <path d="M 68 72 C 68 54, 112 54, 112 72 C 112 87, 102 99, 90 100 C 78 99, 68 87, 68 72 Z" fill="url(#__P__skin)" stroke="#442461" stroke-width="1.65"/>
          <path d="M 66 74 C 66 47, 114 47, 114 74 C 106 60, 99 58, 93 64 C 89 58, 84 58, 80 64 C 75 59, 70 63, 66 74 Z" fill="url(#__P__hair)" stroke="#5b3a7d" stroke-width="1.0"/>
          <!-- 太虚星冠 -->
          <path d="M 77 48 Q 90 30 103 48 Q 90 43 77 48 Z" fill="url(#__P__gold)" stroke="#3d1d57" stroke-width="1.35"/>
          <circle cx="90" cy="39" r="4.8" fill="#6b3b94" stroke="#fae4a6" stroke-width="1.4"/>
          <circle cx="90" cy="39" r="1.7" fill="#fff6de"/>

          <!-- 细挑仙眉、星紫明眸、月牙星印 -->
          <path d="M 74 71.5 Q 80 69 85 71.5" fill="none" stroke="#4d2e6b" stroke-width="1.45" stroke-linecap="round"/>
          <path d="M 95 71.5 Q 100 69 106 71.5" fill="none" stroke="#4d2e6b" stroke-width="1.45" stroke-linecap="round"/>
          <ellipse cx="80.5" cy="78" rx="2.8" ry="3.5" fill="#461e6b"/>
          <ellipse cx="99.5" cy="78" rx="2.8" ry="3.5" fill="#461e6b"/>
          <circle cx="79.5" cy="76.6" r="1.2" fill="#ffffff"/>
          <circle cx="98.5" cy="76.6" r="1.2" fill="#ffffff"/>
          <circle cx="81.3" cy="79.6" r="0.72" fill="#e1b3ff"/>
          <circle cx="100.3" cy="79.6" r="0.72" fill="#e1b3ff"/>
          <path d="M 88 67 A 3.2 3.2 0 1 0 92 67 A 2.4 2.4 0 1 1 88 67 Z" fill="#d49e38"/>
          <path d="M 86.5 89.5 Q 90 91.8 93.5 89.5" fill="none" stroke="#6f3e91" stroke-width="1.45" stroke-linecap="round"/>

          <!-- 星芒点缀 -->
          <path d="M 38 110 L 40 105 L 42 110 L 47 112 L 42 114 L 40 119 L 38 114 L 33 112 Z" fill="#e5ba5c" opacity="0.82"/>
          <path d="M 140 104 L 141.5 100 L 143 104 L 147 105.5 L 143 107 L 141.5 111 L 140 107 L 136 105.5 Z" fill="#e5ba5c" opacity="0.78"/>
        </svg>`,
    }),

    primordial: defineForm({
      id: 'primordial',
      tier: 5,
      name: '鸿蒙剑祖',
      title: '五阶 · 鸿蒙金墨剑祖',
      needSpirit: 5000,
      accent: '#9b6a1e',
      desc: '水墨大道凝于一身，头顶金轮太极，山河为纸，剑气为墨，万古独尊。',
      svg: `
        <svg viewBox="0 0 180 210" class="sp-portrait-svg" aria-hidden="true">
          <defs>
            <radialGradient id="__P__aura" cx="50%" cy="44%" r="54%">
              <stop offset="0%" stop-color="#fffcf2" stop-opacity="0.98"/>
              <stop offset="44%" stop-color="#f7e3b2" stop-opacity="0.74"/>
              <stop offset="76%" stop-color="#a87420" stop-opacity="0.24"/>
              <stop offset="100%" stop-color="#201a14" stop-opacity="0"/>
            </radialGradient>
            <linearGradient id="__P__robe" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stop-color="#2e2820"/>
              <stop offset="56%" stop-color="#191612"/>
              <stop offset="100%" stop-color="#0e0c0a"/>
            </linearGradient>
            <linearGradient id="__P__gold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#fff0bc"/>
              <stop offset="45%" stop-color="#dba43c"/>
              <stop offset="100%" stop-color="#875912"/>
            </linearGradient>
            <linearGradient id="__P__inkRibbon" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#211c16" stop-opacity="0.88"/>
              <stop offset="52%" stop-color="#a87420" stop-opacity="0.72"/>
              <stop offset="100%" stop-color="#f7df99" stop-opacity="0.86"/>
            </linearGradient>
            <linearGradient id="__P__skin" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stop-color="#fff8ec"/>
              <stop offset="100%" stop-color="#f2ddc4"/>
            </linearGradient>
            <filter id="__P__blur" x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur stdDeviation="1.8"/>
            </filter>
          </defs>

          <!-- 鸿蒙玄金背景与水墨云山底晕 -->
          <circle cx="90" cy="96" r="86" fill="url(#__P__aura)"/>
          <path d="M 14 188 Q 52 162 90 176 T 166 184 L 166 206 L 14 206 Z" fill="#231d16" opacity="0.22" filter="url(#__P__blur)"/>

          <!-- 大道金轮与太极光环 -->
          <circle cx="90" cy="76" r="60" fill="none" stroke="url(#__P__gold)" stroke-width="2.4" stroke-dasharray="16 5 4 5"/>
          <circle cx="90" cy="76" r="51" fill="none" stroke="#231d16" stroke-width="1.2" opacity="0.42"/>
          <circle cx="90" cy="76" r="44" fill="rgba(255, 248, 224, 0.28)" stroke="#c8942d" stroke-width="0.8" opacity="0.65"/>
          <!-- 八方金芒 -->
          <g stroke="url(#__P__gold)" stroke-width="1.6" stroke-linecap="round" opacity="0.78">
            <line x1="90" y1="8" x2="90" y2="16"/>
            <line x1="36" y1="30" x2="43" y2="36"/>
            <line x1="144" y1="30" x2="137" y2="36"/>
            <line x1="20" y1="76" x2="29" y2="76"/>
            <line x1="160" y1="76" x2="151" y2="76"/>
          </g>

          <!-- 金墨狂草飘带（龙蛇飞动） -->
          <path d="M 46 112 C 12 96, 12 138, 36 162 C 18 142, 24 114, 54 122" fill="url(#__P__inkRibbon)"/>
          <path d="M 134 112 C 168 96, 168 138, 144 162 C 162 142, 156 114, 126 122" fill="url(#__P__inkRibbon)"/>
          <path d="M 28 158 C 52 146, 128 146, 152 158" fill="none" stroke="url(#__P__gold)" stroke-width="1.8" stroke-linecap="round" opacity="0.72"/>

          <!-- 墨金帝发 -->
          <path d="M 59 62 C 44 102, 44 142, 52 172 C 74 182, 106 182, 128 172 C 136 142, 136 102, 121 62 Z" fill="#181410"/>
          <path d="M 56 106 C 50 132, 52 152, 58 170" fill="none" stroke="#c8942d" stroke-width="1" opacity="0.52"/>
          <path d="M 124 106 C 130 132, 128 152, 122 170" fill="none" stroke="#c8942d" stroke-width="1" opacity="0.52"/>

          <!-- 鸿蒙玄墨金纹帝袍 -->
          <path d="M 54 104 Q 90 92 126 104 L 152 182 C 118 198, 62 198, 28 182 Z" fill="url(#__P__robe)" stroke="url(#__P__gold)" stroke-width="2.1" stroke-linejoin="round"/>
          <!-- 玉白中衣与金箔交领 -->
          <path d="M 70 104 L 90 148 L 110 104 Z" fill="#fbf5e6" stroke="url(#__P__gold)" stroke-width="2.0"/>
          <path d="M 75 104 L 90 138 L 105 104" fill="none" stroke="#231d16" stroke-width="1.7"/>
          <!-- 帝袍鎏金云肩与玉带 -->
          <path d="M 52 108 Q 68 96 78 112 Q 66 122 49 117 Z" fill="url(#__P__gold)" stroke="#231d16" stroke-width="1.3"/>
          <path d="M 128 108 Q 112 96 102 112 Q 114 122 131 117 Z" fill="url(#__P__gold)" stroke="#231d16" stroke-width="1.3"/>
          <path d="M 54 142 Q 90 153 126 142 L 124 150 Q 90 161 56 150 Z" fill="url(#__P__gold)" stroke="#231d16" stroke-width="1.3"/>
          <!-- 胸前太极玄珠 -->
          <circle cx="90" cy="149" r="6.2" fill="#fbf5e6" stroke="#231d16" stroke-width="1.35"/>
          <path d="M 90 143 A 6 6 0 0 1 90 155 A 3 3 0 0 1 90 149 A 3 3 0 0 0 90 143 Z" fill="#1c1814"/>
          <circle cx="90" cy="146" r="1.15" fill="#fbf5e6"/>
          <circle cx="90" cy="152" r="1.15" fill="#1c1814"/>
          <!-- 下摆金墨山河纹 -->
          <path d="M 42 174 Q 66 164 90 174 T 138 174" fill="none" stroke="url(#__P__gold)" stroke-width="1.5" opacity="0.78"/>

          <!-- 颈部与威严剑祖面庞 -->
          <path d="M 85 95 L 85 105 Q 90 109 95 105 L 95 95 Z" fill="url(#__P__skin)"/>
          <path d="M 68 72 C 68 54, 112 54, 112 72 C 112 87, 102 99, 90 100 C 78 99, 68 87, 68 72 Z" fill="url(#__P__skin)" stroke="#684510" stroke-width="1.65"/>
          <path d="M 66 74 C 66 46, 114 46, 114 74 C 105 59, 98 58, 92 64 C 87 57, 81 58, 76 64 C 71 60, 68 65, 66 74 Z" fill="#181410"/>
          <!-- 鸿蒙帝冠 -->
          <path d="M 73 47 L 79 27 L 86 38 L 90 21 L 94 38 L 101 27 L 107 47 Q 90 42 73 47 Z" fill="url(#__P__gold)" stroke="#231d16" stroke-width="1.4" stroke-linejoin="round"/>
          <circle cx="90" cy="36" r="3.1" fill="#a93629" stroke="#fff4cf" stroke-width="1.0"/>

          <!-- 威仪剑眉、鸿蒙金瞳、大道道纹 -->
          <path d="M 73 71.5 Q 80 69.5 86 72.5" fill="none" stroke="#18130e" stroke-width="1.85" stroke-linecap="round"/>
          <path d="M 107 71.5 Q 100 69.5 94 72.5" fill="none" stroke="#18130e" stroke-width="1.85" stroke-linecap="round"/>
          <ellipse cx="80.5" cy="78.2" rx="2.8" ry="3.4" fill="#7d4e0a"/>
          <ellipse cx="99.5" cy="78.2" rx="2.8" ry="3.4" fill="#7d4e0a"/>
          <circle cx="80.5" cy="78.5" r="1.55" fill="#ffd978"/>
          <circle cx="99.5" cy="78.5" r="1.55" fill="#ffd978"/>
          <circle cx="79.5" cy="76.7" r="1.15" fill="#ffffff"/>
          <circle cx="98.5" cy="76.7" r="1.15" fill="#ffffff"/>
          <path d="M 90 63 L 92.8 68 L 90 73 L 87.2 68 Z" fill="url(#__P__gold)" stroke="#7c5212" stroke-width="0.9"/>
          <path d="M 85.5 89.5 Q 90 91.5 94.5 89.5" fill="none" stroke="#85551a" stroke-width="1.55" stroke-linecap="round"/>

          <!-- 悬浮金箔灵尘 -->
          <circle cx="38" cy="54" r="2.4" fill="#e5b44a" opacity="0.88"/>
          <circle cx="142" cy="54" r="2.4" fill="#e5b44a" opacity="0.88"/>
          <circle cx="32" cy="134" r="2" fill="#231d16" opacity="0.45"/>
          <circle cx="148" cy="134" r="2" fill="#231d16" opacity="0.45"/>
        </svg>`,
    }),
  };

  root.SwordSpiritArt = {
    FORMS,
    list() {
      return [FORMS.embryo, FORMS.lotus, FORMS.crimson, FORMS.void, FORMS.primordial];
    },
    get(id) {
      return FORMS[id] || FORMS.embryo;
    },
  };
})(window);
