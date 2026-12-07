/* ==========================================================================
   SwordIdle · 五阶国风水墨剑灵立绘 (Pure Vector Ink-Wash Spirit Portraits)
   5 种化形：蒙尘剑胚 / 青莲剑灵 / 赤霄剑魂 / 太虚剑仙 / 鸿蒙剑祖
   ========================================================================== */
(function (root) {
  'use strict';

  const FORMS = {
    embryo: {
      id: 'embryo',
      tier: 1,
      name: '蒙尘剑胚',
      title: '一阶 · 灵识初萌',
      needSpirit: 0,
      accent: '#2b6b5c',
      desc: '古剑初醒，一缕太极青烟绕剑成形，灵眸微睁静待主人喂剑温养。',
      svg: `
        <svg viewBox="0 0 180 210" class="sp-portrait-svg" aria-hidden="true">
          <defs>
            <radialGradient id="spEmAura" cx="50%" cy="48%" r="48%">
              <stop offset="0%" stop-color="#d8ece5" stop-opacity="0.9"/>
              <stop offset="68%" stop-color="#2b6b5c" stop-opacity="0.16"/>
              <stop offset="100%" stop-color="#2b6b5c" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <circle cx="90" cy="100" r="76" fill="url(#spEmAura)"/>
          <circle cx="90" cy="100" r="56" fill="none" stroke="#2b6b5c" stroke-width="1" stroke-dasharray="5 4" opacity="0.45"/>
          <!-- 水墨灵雾飘带 -->
          <path d="M 38 148 Q 62 118 90 132 T 144 102" fill="none" stroke="#2b6b5c" stroke-width="6" stroke-linecap="round" opacity="0.22"/>
          <path d="M 48 164 Q 88 142 132 158" fill="none" stroke="#201c17" stroke-width="2" opacity="0.25"/>
          <!-- 古剑胚本体 -->
          <polygon points="90,24 101,48 97,138 83,138 79,48" fill="#e6eee9" stroke="#201c17" stroke-width="2"/>
          <line x1="90" y1="32" x2="90" y2="134" stroke="#2b6b5c" stroke-width="1.6"/>
          <path d="M 64 136 Q 90 128 116 136 L 110 146 Q 90 141 70 146 Z" fill="#9b6a1e" stroke="#201c17" stroke-width="1.6"/>
          <rect x="85" y="144" width="10" height="26" rx="2" fill="#3a3026"/>
          <!-- 剑灵初生灵眸光团 -->
          <circle cx="90" cy="84" r="15" fill="#fffdf8" stroke="#2b6b5c" stroke-width="1.8"/>
          <ellipse cx="85" cy="84" rx="2.2" ry="3.4" fill="#1d4c41"/>
          <ellipse cx="95" cy="84" rx="2.2" ry="3.4" fill="#1d4c41"/>
          <circle cx="84.3" cy="82.6" r="0.9" fill="#ffffff"/>
          <circle cx="94.3" cy="82.6" r="0.9" fill="#ffffff"/>
          <!-- 灵气微点 -->
          <circle cx="52" cy="64" r="3" fill="#2b6b5c" opacity="0.55"/>
          <circle cx="132" cy="74" r="2.4" fill="#9b6a1e" opacity="0.6"/>
          <circle cx="122" cy="144" r="2.8" fill="#2b6b5c" opacity="0.45"/>
        </svg>`,
    },
    lotus: {
      id: 'lotus',
      tier: 2,
      name: '青莲剑灵',
      title: '二阶 · 素衣化形',
      needSpirit: 180,
      accent: '#2b6b5c',
      desc: '竹青灵韵凝作素衣少年剑灵，脚踏水墨青莲，衣袂翻飞间剑气生莲。',
      svg: `
        <svg viewBox="0 0 180 210" class="sp-portrait-svg" aria-hidden="true">
          <defs>
            <radialGradient id="spLoAura" cx="50%" cy="46%" r="50%">
              <stop offset="0%" stop-color="#e3f3ec" stop-opacity="0.95"/>
              <stop offset="65%" stop-color="#2b6b5c" stop-opacity="0.18"/>
              <stop offset="100%" stop-color="#2b6b5c" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <circle cx="90" cy="100" r="80" fill="url(#spLoAura)"/>
          <!-- 背后水墨青莲光轮 -->
          <circle cx="90" cy="76" r="44" fill="none" stroke="#2b6b5c" stroke-width="1.4" opacity="0.45"/>
          <!-- 漂浮竹叶 -->
          <path d="M 32 62 Q 44 52 54 62 Q 42 66 32 62 Z" fill="#2b6b5c" opacity="0.5"/>
          <path d="M 134 52 Q 146 44 154 56 Q 142 58 134 52 Z" fill="#2b6b5c" opacity="0.45"/>
          <!-- 长发（墨黑发丝） -->
          <path d="M 65 68 Q 56 104 60 144 Q 90 154 120 144 Q 124 104 115 68 Z" fill="#231f1a"/>
          <!-- 素衣青带道袍 -->
          <path d="M 64 112 Q 90 100 116 112 L 136 172 Q 90 184 44 172 Z" fill="#f7f4ec" stroke="#201c17" stroke-width="1.8"/>
          <path d="M 74 112 L 90 138 L 106 112" fill="none" stroke="#2b6b5c" stroke-width="3.2"/>
          <path d="M 66 138 Q 90 146 114 138" fill="none" stroke="#2b6b5c" stroke-width="4.5" stroke-linecap="round"/>
          <!-- 飘逸青色仙带 -->
          <path d="M 48 132 Q 26 118 32 96" fill="none" stroke="#3c8a77" stroke-width="4" stroke-linecap="round" opacity="0.72"/>
          <path d="M 132 132 Q 154 116 148 92" fill="none" stroke="#3c8a77" stroke-width="4" stroke-linecap="round" opacity="0.72"/>
          <!-- 头部与发冠 -->
          <circle cx="90" cy="76" r="24" fill="#fcf3e6" stroke="#201c17" stroke-width="1.6"/>
          <path d="M 66 74 Q 70 46 90 46 Q 110 46 114 74 Q 102 60 90 62 Q 78 60 66 74 Z" fill="#231f1a"/>
          <path d="M 80 46 L 90 34 L 100 46 Z" fill="#2b6b5c" stroke="#201c17" stroke-width="1.2"/>
          <!-- 眉眼与朱砂点 -->
          <ellipse cx="81" cy="78" rx="2.4" ry="3.2" fill="#1e3c34"/>
          <ellipse cx="99" cy="78" rx="2.4" ry="3.2" fill="#1e3c34"/>
          <circle cx="80.3" cy="76.8" r="0.9" fill="#ffffff"/>
          <circle cx="98.3" cy="76.8" r="0.9" fill="#ffffff"/>
          <circle cx="90" cy="69" r="1.6" fill="#a93629"/>
          <path d="M 86 88 Q 90 91 94 88" fill="none" stroke="#8c5448" stroke-width="1.3" stroke-linecap="round"/>
          <!-- 足下水墨青莲座 -->
          <path d="M 52 178 Q 70 164 90 176 Q 110 164 128 178 Q 90 194 52 178 Z" fill="#cde5dc" stroke="#2b6b5c" stroke-width="1.6"/>
          <path d="M 68 180 Q 90 168 112 180 Q 90 190 68 180 Z" fill="#f6f2e8" stroke="#2b6b5c" stroke-width="1.2"/>
        </svg>`,
    },
    crimson: {
      id: 'crimson',
      tier: 3,
      name: '赤霄剑魂',
      title: '三阶 · 朱砂烈焰',
      needSpirit: 650,
      accent: '#a93629',
      desc: '朱砂剑火贯通剑魄，化形红衣剑魂，烈焰墨影随行，斩妖破甲无双。',
      svg: `
        <svg viewBox="0 0 180 210" class="sp-portrait-svg" aria-hidden="true">
          <defs>
            <radialGradient id="spCrAura" cx="50%" cy="46%" r="50%">
              <stop offset="0%" stop-color="#fbe6df" stop-opacity="0.95"/>
              <stop offset="65%" stop-color="#a93629" stop-opacity="0.22"/>
              <stop offset="100%" stop-color="#a93629" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <circle cx="90" cy="100" r="82" fill="url(#spCrAura)"/>
          <!-- 烈焰火环 -->
          <path d="M 38 112 Q 28 62 72 36 Q 90 22 108 36 Q 152 62 142 112" fill="none" stroke="#a93629" stroke-width="3.5" stroke-linecap="round" opacity="0.5"/>
          <path d="M 46 116 Q 40 72 90 42 Q 140 72 134 116" fill="none" stroke="#d4842a" stroke-width="1.8" opacity="0.65"/>
          <!-- 墨发高束 -->
          <path d="M 64 66 Q 52 110 56 150 Q 90 160 124 150 Q 128 110 116 66 Z" fill="#1e1916"/>
          <!-- 朱砂赤霄战袍 -->
          <path d="M 60 110 Q 90 98 120 110 L 140 176 Q 90 190 40 176 Z" fill="#a93629" stroke="#201c17" stroke-width="1.8"/>
          <path d="M 74 110 L 90 144 L 106 110" fill="#fcf8ef" stroke="#9b6a1e" stroke-width="2"/>
          <path d="M 62 142 Q 90 150 118 142" fill="none" stroke="#e4b354" stroke-width="4.5"/>
          <!-- 头部与金焰冠 -->
          <circle cx="90" cy="76" r="24" fill="#fcf1e2" stroke="#201c17" stroke-width="1.6"/>
          <path d="M 66 74 Q 70 46 90 46 Q 110 46 114 74 Q 100 58 90 61 Q 80 58 66 74 Z" fill="#1e1916"/>
          <polygon points="78,48 90,26 102,48 90,42" fill="#d99a32" stroke="#201c17" stroke-width="1.2"/>
          <!-- 凌厉剑眉与金瞳 -->
          <path d="M 74 72 L 85 74 M 106 72 L 95 74" stroke="#201c17" stroke-width="1.6" stroke-linecap="round"/>
          <ellipse cx="81" cy="79" rx="2.5" ry="3" fill="#8f2218"/>
          <ellipse cx="99" cy="79" rx="2.5" ry="3" fill="#8f2218"/>
          <path d="M 90 65 L 92 70 L 90 73 L 88 70 Z" fill="#c93828"/>
          <path d="M 85 89 Q 90 91 95 89" fill="none" stroke="#85261b" stroke-width="1.4" stroke-linecap="round"/>
          <!-- 身侧悬浮赤霄双剑气 -->
          <line x1="34" y1="74" x2="34" y2="144" stroke="#a93629" stroke-width="3" stroke-linecap="round"/>
          <line x1="146" y1="74" x2="146" y2="144" stroke="#a93629" stroke-width="3" stroke-linecap="round"/>
        </svg>`,
    },
    void: {
      id: 'void',
      tier: 4,
      name: '太虚剑仙',
      title: '四阶 · 星穹御剑',
      needSpirit: 1800,
      accent: '#6b3b94',
      desc: '灵智通玄，化形紫霄星冠剑仙，身后五剑凌空列阵，一念斩破虚空。',
      svg: `
        <svg viewBox="0 0 180 210" class="sp-portrait-svg" aria-hidden="true">
          <defs>
            <radialGradient id="spVoAura" cx="50%" cy="46%" r="50%">
              <stop offset="0%" stop-color="#f0e8f8" stop-opacity="0.95"/>
              <stop offset="65%" stop-color="#6b3b94" stop-opacity="0.22"/>
              <stop offset="100%" stop-color="#6b3b94" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <circle cx="90" cy="100" r="84" fill="url(#spVoAura)"/>
          <!-- 背后五剑剑阵 -->
          <g stroke="#6b3b94" stroke-width="2.4" stroke-linecap="round" opacity="0.72">
            <line x1="90" y1="12" x2="90" y2="42"/>
            <line x1="48" y1="28" x2="62" y2="54"/>
            <line x1="132" y1="28" x2="118" y2="54"/>
            <line x1="24" y1="68" x2="48" y2="82"/>
            <line x1="156" y1="68" x2="132" y2="82"/>
          </g>
          <!-- 银白长发 -->
          <path d="M 62 66 Q 50 112 56 154 Q 90 166 124 154 Q 130 112 118 66 Z" fill="#dedae6" stroke="#492569" stroke-width="1.2"/>
          <!-- 紫霄仙袍 -->
          <path d="M 60 110 Q 90 98 120 110 L 142 178 Q 90 192 38 178 Z" fill="#f7f4fc" stroke="#492569" stroke-width="1.8"/>
          <path d="M 70 110 L 90 148 L 110 110" fill="#6b3b94" opacity="0.88"/>
          <path d="M 56 144 Q 90 154 124 144" fill="none" stroke="#9b6a1e" stroke-width="4"/>
          <!-- 头部与星冠 -->
          <circle cx="90" cy="76" r="24" fill="#fdf6ec" stroke="#492569" stroke-width="1.5"/>
          <path d="M 66 74 Q 70 46 90 46 Q 110 46 114 74 Q 100 58 90 61 Q 80 58 66 74 Z" fill="#e6e2f0"/>
          <circle cx="90" cy="40" r="6" fill="#6b3b94" stroke="#e4b354" stroke-width="1.5"/>
          <ellipse cx="81" cy="78" rx="2.4" ry="3.2" fill="#592d82"/>
          <ellipse cx="99" cy="78" rx="2.4" ry="3.2" fill="#592d82"/>
          <circle cx="80.3" cy="76.8" r="0.9" fill="#ffffff"/>
          <circle cx="98.3" cy="76.8" r="0.9" fill="#ffffff"/>
          <path d="M 86 89 Q 90 91 94 89" fill="none" stroke="#6b3b94" stroke-width="1.3" stroke-linecap="round"/>
        </svg>`,
    },
    primordial: {
      id: 'primordial',
      tier: 5,
      name: '鸿蒙剑祖',
      title: '五阶 · 一剑开天',
      needSpirit: 5000,
      accent: '#9b6a1e',
      desc: '水墨大道凝于一身，头顶金轮太极，山河为纸，剑气为墨，万古独尊。',
      svg: `
        <svg viewBox="0 0 180 210" class="sp-portrait-svg" aria-hidden="true">
          <defs>
            <radialGradient id="spPrAura" cx="50%" cy="46%" r="52%">
              <stop offset="0%" stop-color="#fdf4df" stop-opacity="0.98"/>
              <stop offset="65%" stop-color="#9b6a1e" stop-opacity="0.25"/>
              <stop offset="100%" stop-color="#9b6a1e" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <circle cx="90" cy="100" r="86" fill="url(#spPrAura)"/>
          <!-- 大道金轮 -->
          <circle cx="90" cy="78" r="56" fill="none" stroke="#c8942d" stroke-width="2.2" stroke-dasharray="10 4"/>
          <circle cx="90" cy="78" r="46" fill="none" stroke="#201c17" stroke-width="1" opacity="0.35"/>
          <!-- 墨金长发 -->
          <path d="M 60 64 Q 48 114 54 158 Q 90 170 126 158 Q 132 114 120 64 Z" fill="#1d1914"/>
          <!-- 鸿蒙金墨帝袍 -->
          <path d="M 56 108 Q 90 94 124 108 L 148 180 Q 90 196 32 180 Z" fill="#231f1a" stroke="#c8942d" stroke-width="2"/>
          <path d="M 72 108 L 90 152 L 108 108" fill="#f7f1e3" stroke="#c8942d" stroke-width="2"/>
          <path d="M 54 146 Q 90 156 126 146" fill="none" stroke="#e4b354" stroke-width="5"/>
          <!-- 头部与帝冠 -->
          <circle cx="90" cy="76" r="24" fill="#fdf4e6" stroke="#9b6a1e" stroke-width="1.6"/>
          <path d="M 66 74 Q 70 46 90 46 Q 110 46 114 74 Q 100 58 90 61 Q 80 58 66 74 Z" fill="#1d1914"/>
          <path d="M 74 46 L 82 28 L 90 38 L 98 28 L 106 46 Z" fill="#e4b354" stroke="#201c17" stroke-width="1.3"/>
          <ellipse cx="81" cy="78" rx="2.5" ry="3.2" fill="#9b6a1e"/>
          <ellipse cx="99" cy="78" rx="2.5" ry="3.2" fill="#9b6a1e"/>
          <circle cx="90" cy="68" r="2.2" fill="#c8942d"/>
          <path d="M 85 89 Q 90 91 95 89" fill="none" stroke="#9b6a1e" stroke-width="1.4" stroke-linecap="round"/>
        </svg>`,
    },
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
