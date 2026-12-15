/* ==========================================================================
   SwordIdle · 全屏电影级水墨开篇序幕 (ink-intro-cinema.js)
   - 全屏纯黑影院宽银幕遮幅 + 60fps 实时水墨/丁达尔光束/八卦宝盘/破石剑胚动画
   - 底部电影级淡入字幕 + 左侧竖排朱印标题 + 右下极简「跳过 ▸▸」
   - 剧情主线：大江湖杂根凡胎 -> 碎剑谷断骨墨石 -> 剑胚引仙剑 -> 剑藏八卦宝盘 -> 执剑入世
   ========================================================================== */
(function (root) {
  'use strict';

  if (root.InkIntroCinema && root.InkIntroCinema.__ver === 'sw211') return;

  const SCENES = [
    {
      id: 'jianghu',
      vTitle: '杂根凡胎',
      seal: '凡',
      sealColor: '#7a6850',
      accent: '#78b89b',
      duration: 6.2,
      lines: [
        '大江湖风雨飘摇，凡尘万千武夫，皆望仙门而兴叹。',
        '你天生五脉混杂——并无通天灵根，唯有一身江湖杂根凡胎。',
      ],
    },
    {
      id: 'stone',
      vTitle: '碎剑墨石',
      seal: '石',
      sealColor: '#9b6c26',
      accent: '#d8ab56',
      duration: 6.4,
      lines: [
        '那一夜，你在荒野碎剑谷的断骨乱石之下，偶得一块沉重如铁的漆黑墨石。',
        '石壳龟裂，寒芒骤现——其中封存的，竟是一截沉睡千载的古剑胚！',
      ],
    },
    {
      id: 'sword',
      vTitle: '引仙古剑',
      seal: '剑',
      sealColor: '#a82d20',
      accent: '#56c29d',
      duration: 6.4,
      lines: [
        '墨石既破，古剑择主——此剑名曰「引仙」，不问灵根高下，唯认剑心。',
        '无核心灵根又何妨？以杂根凡胎执引仙剑，亦可逆天踏入修仙长途！',
      ],
    },
    {
      id: 'bagua',
      vTitle: '太极八卦',
      seal: '卦',
      sealColor: '#256c57',
      accent: '#76e0a8',
      duration: 6.8,
      lines: [
        '更玄奇者，引仙剑灵渊之内，竟自藏一方先天太极八卦宝盘。',
        '点亮卦位、演练两仪四象、融通五行剑诀——杂根之躯，由此窥见大道玄机！',
      ],
    },
    {
      id: 'awaken',
      vTitle: '墨鱼修仙',
      seal: '道',
      sealColor: '#b03022',
      accent: '#e6be64',
      duration: 999,
      isFinal: true,
      lines: [
        '墨石剑胚已醒，八卦宝盘初转——你的山海仙途，自此启程。',
      ],
    },
  ];

  // 八卦三爻（1=阳爻，0=阴爻）
  const TRIGRAMS = [
    { name: '乾', bits: [1, 1, 1] },
    { name: '兑', bits: [0, 1, 1] },
    { name: '离', bits: [1, 0, 1] },
    { name: '震', bits: [0, 0, 1] },
    { name: '巽', bits: [1, 1, 0] },
    { name: '坎', bits: [0, 1, 0] },
    { name: '艮', bits: [1, 0, 0] },
    { name: '坤', bits: [0, 0, 0] },
  ];

  const CINEMA_CSS = `
/* sw210 · 全屏纯黑影院水墨序幕 */
#ink-cinema-overlay {
  position: fixed;
  inset: 0;
  z-index: 10500;
  background: #030403;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  overflow: hidden;
  user-select: none;
  opacity: 0;
  transition: opacity 0.45s ease;
  font-family: "PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, -apple-system, sans-serif;
}
#ink-cinema-overlay.is-visible { opacity: 1; }
#ink-cinema-overlay.is-leaving { opacity: 0; pointer-events: none; transition: opacity 0.55s ease; }
#ink-cinema-overlay[hidden] { display: none !important; }

.inc-bar-top,
.inc-bar-bot {
  position: relative;
  z-index: 5;
  width: 100%;
  background: #030403;
  flex-shrink: 0;
  box-sizing: border-box;
}

.inc-bar-top {
  height: clamp(34px, 8vh, 72px);
  display: flex;
  align-items: center;
  justify-content: center;
  border-bottom: 1px solid rgba(196, 168, 108, 0.14);
}

.inc-epigraph {
  font-size: 11px;
  letter-spacing: 5px;
  color: rgba(214, 198, 162, 0.48);
  text-transform: uppercase;
}

.inc-stage {
  position: relative;
  flex: 1 1 auto;
  width: 100%;
  min-height: 0;
  overflow: hidden;
  cursor: pointer;
  background: radial-gradient(ellipse at 50% 48%, #0d1914 0%, #060a08 62%, #020302 100%);
}

#inc-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}

/* 左侧竖排电影名牌 + 朱印（致敬仙侠电影开场） */
.inc-vtitle {
  position: absolute;
  left: clamp(18px, 6vw, 76px);
  top: 50%;
  transform: translateY(-54%) translateX(-14px);
  z-index: 4;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.65s ease, transform 0.65s cubic-bezier(0.22, 1, 0.36, 1);
}

.inc-vtitle.is-show {
  opacity: 1;
  transform: translateY(-54%) translateX(0);
}

.inc-vtitle-chars {
  writing-mode: vertical-rl;
  text-orientation: upright;
  font-size: clamp(24px, 3.6vw, 40px);
  font-weight: 800;
  letter-spacing: 0.24em;
  color: #f6efe0;
  text-shadow:
    0 2px 18px rgba(0, 0, 0, 0.92),
    0 0 28px rgba(126, 206, 164, 0.26);
  padding: 12px 8px;
  border-left: 1px solid rgba(226, 194, 128, 0.34);
  border-right: 1px solid rgba(226, 194, 128, 0.14);
  background: linear-gradient(180deg, rgba(8, 12, 10, 0) 0%, rgba(8, 12, 10, 0.52) 50%, rgba(8, 12, 10, 0) 100%);
}

.inc-vtitle-seal {
  width: 28px;
  height: 28px;
  border-radius: 4px;
  background: #a82d20;
  border: 1px solid rgba(255, 224, 180, 0.55);
  color: #fffaf0;
  font-size: 13px;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 3px 12px rgba(0, 0, 0, 0.6);
}

/* 终幕中央入世按钮 */
.inc-final-cta-wrap {
  position: absolute;
  left: 50%;
  bottom: 11%;
  transform: translateX(-50%) translateY(10px);
  z-index: 6;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.6s ease, transform 0.6s ease;
}

.inc-final-cta-wrap.is-show {
  opacity: 1;
  pointer-events: auto;
  transform: translateX(-50%) translateY(0);
}

.inc-enter-btn {
  padding: 11px 30px;
  border-radius: 99px;
  border: 1.5px solid #e6be64;
  background: linear-gradient(180deg, #b83626 0%, #831f14 100%);
  color: #fff9ec;
  font-size: 15px;
  font-weight: 800;
  letter-spacing: 2.5px;
  cursor: pointer;
  box-shadow:
    0 8px 28px rgba(176, 48, 34, 0.48),
    0 0 0 3px rgba(230, 190, 100, 0.16),
    inset 0 1px 0 rgba(255, 240, 210, 0.35);
  transition: transform 0.14s ease, box-shadow 0.18s ease, background-color 0.18s ease;
}

.inc-enter-btn:hover {
  transform: translateY(-2px) scale(1.02);
  box-shadow:
    0 12px 34px rgba(196, 56, 38, 0.62),
    0 0 0 4px rgba(230, 190, 100, 0.28);
}

.inc-enter-btn:active {
  transform: scale(0.98);
}

/* 底部纯黑影院字幕遮幅栏 */
.inc-bar-bot {
  min-height: clamp(86px, 16vh, 134px);
  padding: 12px clamp(16px, 4vw, 48px) max(14px, env(safe-area-inset-bottom));
  border-top: 1px solid rgba(196, 168, 108, 0.16);
  display: grid;
  grid-template-columns: 1fr minmax(0, 760px) 1fr;
  align-items: center;
  gap: 12px;
}

.inc-progress {
  display: flex;
  align-items: center;
  gap: 6px;
}

.inc-dot {
  width: 18px;
  height: 3px;
  border-radius: 99px;
  background: rgba(235, 224, 200, 0.18);
  transition: width 0.28s ease, background-color 0.28s ease;
}

.inc-dot.is-done {
  background: rgba(126, 204, 164, 0.58);
}

.inc-dot.is-active {
  width: 30px;
  background: #e6be64;
}

.inc-sub-wrap {
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.inc-subtitle {
  margin: 0;
  font-size: clamp(14px, 2vw, 19px);
  font-weight: 600;
  line-height: 1.6;
  letter-spacing: 1.2px;
  color: #f7f1e3;
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.95);
  opacity: 0;
  transform: translateY(7px);
  transition: opacity 0.55s ease, transform 0.55s ease;
}

.inc-subtitle.is-show {
  opacity: 1;
  transform: translateY(0);
}

.inc-tap-hint {
  font-size: 11px;
  letter-spacing: 1.5px;
  color: rgba(220, 208, 180, 0.44);
}

.inc-controls {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}

.inc-skip-btn {
  border: 1px solid rgba(232, 218, 188, 0.24);
  background: rgba(255, 252, 244, 0.06);
  color: rgba(245, 238, 222, 0.86);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 1.2px;
  padding: 6px 14px;
  border-radius: 99px;
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease, border-color 0.14s ease;
  white-space: nowrap;
}

.inc-skip-btn:hover {
  background: rgba(230, 190, 100, 0.20);
  border-color: rgba(230, 190, 100, 0.65);
  color: #fffdf8;
}

@media (max-width: 720px) {
  .inc-bar-top { height: 32px; }
  .inc-epigraph { font-size: 10px; letter-spacing: 3px; }
  .inc-vtitle { left: 12px; top: 14px; transform: none; flex-direction: row; }
  .inc-vtitle.is-show { transform: none; }
  .inc-vtitle-chars { writing-mode: horizontal-tb; font-size: 17px; padding: 4px 10px; letter-spacing: 0.16em; }
  .inc-vtitle-seal { width: 22px; height: 22px; font-size: 11px; }
  .inc-bar-bot {
    grid-template-columns: 1fr;
    padding: 10px 14px max(14px, env(safe-area-inset-bottom));
    gap: 8px;
  }
  .inc-progress { justify-content: center; order: 2; }
  .inc-sub-wrap { order: 1; }
  .inc-controls {
    position: fixed;
    top: 6px;
    right: 10px;
    z-index: 10;
  }
  .inc-skip-btn { padding: 4px 10px; font-size: 12px; }
  .inc-subtitle { font-size: 14.5px; letter-spacing: 0.6px; }
}
`;

  let overlay = null;
  let canvas = null;
  let ctx = null;
  let rafId = 0;
  let running = false;
  let sceneIdx = 0;
  let sceneElapsed = 0;
  let lineIdx = 0;
  let totalTime = 0;
  let lastTs = 0;
  let onCompleteCb = null;
  let particles = [];
  let shards = [];
  let flashAlpha = 0;

  function injectStyles() {
    if (document.getElementById('ink-cinema-style')) return;
    const s = document.createElement('style');
    s.id = 'ink-cinema-style';
    s.textContent = CINEMA_CSS;
    document.head.appendChild(s);
  }

  function initParticles() {
    particles = [];
    for (let i = 0; i < 64; i++) {
      particles.push({
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.35) * 0.025,
        vy: -0.012 - Math.random() * 0.032,
        r: 1.0 + Math.random() * 2.6,
        a: 0.2 + Math.random() * 0.65,
        phase: Math.random() * Math.PI * 2,
        kind: i % 5 === 0 ? 'leaf' : 'ember',
      });
    }
    shards = [];
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      shards.push({
        ang,
        spd: 0.45 + Math.random() * 0.95,
        size: 6 + Math.random() * 14,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 3.0,
      });
    }
  }

  function ensureDom() {
    if (overlay && document.body.contains(overlay)) return overlay;
    injectStyles();
    const el = document.createElement('div');
    el.id = 'ink-cinema-overlay';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', '墨鱼修仙·开篇序幕');
    el.innerHTML = `
      <div class="inc-bar-top">
        <span class="inc-epigraph">一 剑 引 仙 · 杂 根 问 道</span>
      </div>
      <div class="inc-stage" id="inc-stage">
        <canvas id="inc-canvas"></canvas>
        <div class="inc-vtitle" id="inc-vtitle">
          <div class="inc-vtitle-chars" id="inc-vtitle-chars">杂根凡胎</div>
          <span class="inc-vtitle-seal" id="inc-vtitle-seal">凡</span>
        </div>
        <div class="inc-final-cta-wrap" id="inc-final-cta-wrap">
          <button type="button" class="inc-enter-btn" id="inc-enter-btn">执剑入世 · 踏入山海</button>
        </div>
      </div>
      <div class="inc-bar-bot">
        <div class="inc-progress" id="inc-progress"></div>
        <div class="inc-sub-wrap">
          <p class="inc-subtitle" id="inc-subtitle"></p>
          <span class="inc-tap-hint" id="inc-tap-hint">点击画面或按空格继续</span>
        </div>
        <div class="inc-controls">
          <button type="button" class="inc-skip-btn" id="inc-skip-btn">跳过 ▸▸</button>
        </div>
      </div>
    `;
    document.body.appendChild(el);
    overlay = el;
    canvas = el.querySelector('#inc-canvas');
    ctx = canvas.getContext('2d');

    el.querySelector('#inc-stage').addEventListener('click', (e) => {
      if (e.target.closest('#inc-enter-btn')) return;
      advanceStep();
    });
    el.querySelector('#inc-skip-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      finish(true);
    });
    el.querySelector('#inc-enter-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      finish(false);
    });
    window.addEventListener('resize', resizeCanvas);
    return el;
  }

  function resizeCanvas() {
    if (!canvas || !overlay || overlay.hidden) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(320, Math.floor(rect.width * dpr));
    canvas.height = Math.max(200, Math.floor(rect.height * dpr));
  }

  function updateSubtitleAndChrome(triggerFlash = false) {
    if (!overlay) return;
    const sc = SCENES[sceneIdx] || SCENES[0];
    const vWrap = overlay.querySelector('#inc-vtitle');
    const vChars = overlay.querySelector('#inc-vtitle-chars');
    const vSeal = overlay.querySelector('#inc-vtitle-seal');
    const subEl = overlay.querySelector('#inc-subtitle');
    const hintEl = overlay.querySelector('#inc-tap-hint');
    const finalWrap = overlay.querySelector('#inc-final-cta-wrap');
    const progEl = overlay.querySelector('#inc-progress');

    if (progEl) {
      progEl.innerHTML = SCENES.map((_, i) => `<span class="inc-dot ${i === sceneIdx ? 'is-active' : (i < sceneIdx ? 'is-done' : '')}"></span>`).join('');
    }
    if (vWrap && vChars && vSeal) {
      vWrap.classList.remove('is-show');
      vChars.textContent = sc.vTitle;
      vSeal.textContent = sc.seal;
      vSeal.style.background = sc.sealColor;
      requestAnimationFrame(() => requestAnimationFrame(() => vWrap.classList.add('is-show')));
    }
    if (subEl) {
      subEl.classList.remove('is-show');
      subEl.textContent = sc.lines[Math.min(lineIdx, sc.lines.length - 1)] || '';
      requestAnimationFrame(() => requestAnimationFrame(() => subEl.classList.add('is-show')));
    }
    if (finalWrap) {
      finalWrap.classList.toggle('is-show', Boolean(sc.isFinal));
    }
    if (hintEl) {
      hintEl.textContent = sc.isFinal ? '按空格或点击按钮开启山海仙途' : `第 ${sceneIdx + 1}/${SCENES.length} 幕 · 点击画面或按空格继续`;
    }
    if (triggerFlash) flashAlpha = 0.62;
  }

  function advanceStep() {
    if (!running) return;
    const sc = SCENES[sceneIdx];
    if (!sc) { finish(false); return; }
    if (sc.isFinal) { finish(false); return; }
    if (lineIdx + 1 < sc.lines.length) {
      lineIdx += 1;
      sceneElapsed = Math.max(sceneElapsed, sc.duration * 0.5);
      const subEl = overlay?.querySelector('#inc-subtitle');
      if (subEl) {
        subEl.classList.remove('is-show');
        setTimeout(() => {
          if (!running) return;
          subEl.textContent = sc.lines[lineIdx] || '';
          subEl.classList.add('is-show');
        }, 160);
      }
      return;
    }
    if (sceneIdx + 1 < SCENES.length) {
      sceneIdx += 1;
      sceneElapsed = 0;
      lineIdx = 0;
      updateSubtitleAndChrome(sceneIdx === 2 || sceneIdx === 3);
    } else {
      finish(false);
    }
  }

  function drawSunbeams(W, H, t, colRgba) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 4; i++) {
      const x0 = W * (0.68 + i * 0.09) + Math.sin(t * 0.4 + i) * W * 0.02;
      const bw = W * (0.06 + (i % 2) * 0.04);
      const g = ctx.createLinearGradient(x0, 0, x0 - W * 0.34, H);
      g.addColorStop(0, colRgba.replace('ALPHA', '0.16'));
      g.addColorStop(0.55, colRgba.replace('ALPHA', '0.07'));
      g.addColorStop(1, colRgba.replace('ALPHA', '0'));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x0, 0);
      ctx.lineTo(x0 + bw, 0);
      ctx.lineTo(x0 - W * 0.36 + bw * 1.6, H);
      ctx.lineTo(x0 - W * 0.36, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTaijiBagua(cx, cy, R, rot, igniteCount, alpha, t) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = alpha;

    // 外圈墨绿古木/青玉法阵晕光
    const glow = ctx.createRadialGradient(0, 0, R * 0.15, 0, 0, R * 1.28);
    glow.addColorStop(0, 'rgba(90, 198, 152, 0.24)');
    glow.addColorStop(0.55, 'rgba(34, 96, 72, 0.14)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, R * 1.28, 0, Math.PI * 2);
    ctx.fill();

    // 旋转外环与刻度
    ctx.save();
    ctx.rotate(rot);
    ctx.strokeStyle = 'rgba(218, 188, 122, 0.42)';
    ctx.lineWidth = Math.max(1.5, R * 0.012);
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(116, 214, 166, 0.34)';
    ctx.lineWidth = Math.max(1, R * 0.008);
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    // 八卦卦象（逐一亮起翠金光辉）
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 - Math.PI * 0.5;
      const lit = i < igniteCount;
      ctx.save();
      ctx.rotate(ang);
      ctx.translate(0, -R * 0.86);
      const bw = R * 0.22;
      const bh = Math.max(2.5, R * 0.026);
      const gap = bh * 1.85;
      const bits = TRIGRAMS[i].bits;
      ctx.fillStyle = lit ? '#8ef0b2' : 'rgba(220, 212, 192, 0.26)';
      if (lit) {
        ctx.shadowColor = '#5ce696';
        ctx.shadowBlur = 14;
      }
      for (let b = 0; b < 3; b++) {
        const y = (b - 1) * gap;
        if (bits[b] === 1) {
          ctx.fillRect(-bw * 0.5, y - bh * 0.5, bw, bh);
        } else {
          ctx.fillRect(-bw * 0.5, y - bh * 0.5, bw * 0.41, bh);
          ctx.fillRect(bw * 0.09, y - bh * 0.5, bw * 0.41, bh);
        }
      }
      ctx.restore();
    }
    ctx.restore();

    // 中心太极双鱼
    const tr = R * 0.44;
    ctx.save();
    ctx.rotate(-rot * 1.35);
    ctx.beginPath();
    ctx.arc(0, 0, tr, 0, Math.PI * 2);
    ctx.fillStyle = '#0d1512';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, tr, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.arc(0, tr * 0.5, tr * 0.5, Math.PI * 0.5, -Math.PI * 0.5, true);
    ctx.arc(0, -tr * 0.5, tr * 0.5, Math.PI * 0.5, -Math.PI * 0.5, false);
    ctx.closePath();
    ctx.fillStyle = 'rgba(232, 224, 202, 0.88)';
    ctx.fill();

    // 阴阳眼
    ctx.beginPath();
    ctx.arc(0, -tr * 0.5, tr * 0.13, 0, Math.PI * 2);
    ctx.fillStyle = '#0d1512';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, tr * 0.5, tr * 0.13, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(232, 224, 202, 0.9)';
    ctx.fill();

    ctx.strokeStyle = 'rgba(226, 194, 126, 0.52)';
    ctx.lineWidth = Math.max(1.2, R * 0.01);
    ctx.beginPath();
    ctx.arc(0, 0, tr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 盘外水墨飞环脉络
    ctx.save();
    ctx.rotate(t * 0.25);
    ctx.strokeStyle = 'rgba(116, 214, 166, 0.22)';
    ctx.setLineDash([R * 0.18, R * 0.12]);
    ctx.lineWidth = Math.max(1.2, R * 0.01);
    ctx.beginPath();
    ctx.arc(0, 0, R * 1.12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  function drawHeroSword(cx, cy, len, glowCol, t, alpha = 1) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = alpha;

    // 剑意光柱
    const aura = ctx.createRadialGradient(0, 0, len * 0.04, 0, 0, len * 0.85);
    aura.addColorStop(0, glowCol);
    aura.addColorStop(0.45, 'rgba(92, 206, 158, 0.16)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, len * 0.85, 0, Math.PI * 2);
    ctx.fill();

    // 剑身
    ctx.shadowColor = '#8af0ba';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(0, -len * 0.52);
    ctx.lineTo(len * 0.072, -len * 0.34);
    ctx.lineTo(len * 0.056, len * 0.24);
    ctx.lineTo(-len * 0.056, len * 0.24);
    ctx.lineTo(-len * 0.072, -len * 0.34);
    ctx.closePath();
    const bg = ctx.createLinearGradient(-len * 0.07, 0, len * 0.07, 0);
    bg.addColorStop(0, '#c7dcd0');
    bg.addColorStop(0.5, '#fffdf6');
    bg.addColorStop(1, '#8fb8a6');
    ctx.fillStyle = bg;
    ctx.fill();

    // 脊线
    ctx.strokeStyle = 'rgba(37, 93, 79, 0.55)';
    ctx.lineWidth = Math.max(1.2, len * 0.008);
    ctx.beginPath();
    ctx.moveTo(0, -len * 0.44);
    ctx.lineTo(0, len * 0.22);
    ctx.stroke();

    // 鎏金古剑格
    ctx.shadowBlur = 8;
    ctx.shadowColor = '#e6be64';
    ctx.fillStyle = '#d4a64a';
    ctx.beginPath();
    ctx.moveTo(-len * 0.18, len * 0.23);
    ctx.quadraticCurveTo(0, len * 0.15, len * 0.18, len * 0.23);
    ctx.lineTo(len * 0.14, len * 0.29);
    ctx.quadraticCurveTo(0, len * 0.24, -len * 0.14, len * 0.29);
    ctx.closePath();
    ctx.fill();

    // 剑柄与朱红剑穗
    ctx.fillStyle = '#241e18';
    ctx.fillRect(-len * 0.028, len * 0.27, len * 0.056, len * 0.17);
    ctx.beginPath();
    ctx.arc(0, len * 0.46, len * 0.042, 0, Math.PI * 2);
    ctx.fillStyle = '#c83a28';
    ctx.fill();

    // 环绕剑气丝带
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(230, 198, 120, 0.42)';
    ctx.lineWidth = Math.max(1.2, len * 0.009);
    ctx.beginPath();
    for (let s = -10; s <= 10; s++) {
      const u = s / 10;
      const sx = Math.sin(u * 3.4 + t * 2.8) * len * 0.19 * (1 - Math.abs(u) * 0.35);
      const sy = u * len * 0.46;
      if (s === -10) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    ctx.restore();
  }

  function renderFrame(dt) {
    if (!ctx || !canvas) return;
    const W = canvas.width;
    const H = canvas.height;
    const cx = W * 0.5;
    const cy = H * 0.5;
    const unit = Math.min(W, H);
    const sc = SCENES[sceneIdx] || SCENES[0];
    const t = totalTime;

    // 1. 暗翠古墨底色
    const bg = ctx.createRadialGradient(cx, cy * 0.94, unit * 0.05, cx, cy, Math.max(W, H) * 0.72);
    if (sc.id === 'jianghu') {
      bg.addColorStop(0, '#141d19');
      bg.addColorStop(0.55, '#0a0f0d');
      bg.addColorStop(1, '#030404');
    } else if (sc.id === 'stone') {
      bg.addColorStop(0, '#1c1812');
      bg.addColorStop(0.55, '#0c0b09');
      bg.addColorStop(1, '#030303');
    } else if (sc.id === 'sword') {
      bg.addColorStop(0, '#11251d');
      bg.addColorStop(0.55, '#08120e');
      bg.addColorStop(1, '#020403');
    } else {
      bg.addColorStop(0, '#13281d');
      bg.addColorStop(0.55, '#08140e');
      bg.addColorStop(1, '#020403');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 2. 远景淡墨层峦
    ctx.save();
    for (let layer = 0; layer < 2; layer++) {
      ctx.beginPath();
      const baseY = H * (0.72 + layer * 0.11);
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += Math.max(24, W / 28)) {
        const u = x / W;
        const h = Math.sin(u * 5.2 + layer * 1.9 + t * 0.05) * H * (0.11 - layer * 0.03)
                + Math.cos(u * 11.4 - layer) * H * 0.04;
        ctx.lineTo(x, baseY - Math.abs(h));
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fillStyle = layer === 0 ? 'rgba(18, 28, 24, 0.55)' : 'rgba(8, 12, 10, 0.82)';
      ctx.fill();
    }
    ctx.restore();

    // 3. 丁达尔斜射光束（参考视频光影氛围）
    drawSunbeams(W, H, t, sc.id === 'stone' ? 'rgba(232, 194, 114, ALPHA)' : 'rgba(176, 224, 178, ALPHA)');

    // 4. 分幕核心电影画面
    const p = Math.min(1, sceneElapsed / Math.max(1, sc.duration));
    if (sc.id === 'jianghu') {
      // 大江湖剪影：孤身侠客伫立雾谷 + 五行微弱杂根星火环绕
      const fog = ctx.createRadialGradient(cx, cy * 1.05, unit * 0.02, cx, cy * 1.05, unit * 0.42);
      fog.addColorStop(0, 'rgba(180, 196, 186, 0.14)');
      fog.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = fog;
      ctx.beginPath();
      ctx.arc(cx, cy * 1.05, unit * 0.42, 0, Math.PI * 2);
      ctx.fill();

      // 孤剑凡胎剪影
      ctx.save();
      ctx.translate(cx, cy * 1.04);
      ctx.fillStyle = '#070908';
      ctx.strokeStyle = 'rgba(218, 206, 180, 0.34)';
      ctx.lineWidth = Math.max(1.2, unit * 0.004);
      // 斗笠 + 披风
      ctx.beginPath();
      ctx.moveTo(-unit * 0.09, -unit * 0.12);
      ctx.quadraticCurveTo(0, -unit * 0.18, unit * 0.09, -unit * 0.12);
      ctx.lineTo(unit * 0.03, -unit * 0.10);
      ctx.lineTo(unit * 0.11, unit * 0.18);
      ctx.quadraticCurveTo(0, unit * 0.21, -unit * 0.12, unit * 0.17);
      ctx.lineTo(-unit * 0.03, -unit * 0.10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 五行杂根微弱明灭星点
      const cols = ['#d8a83c', '#3d9970', '#4a98c4', '#c85038', '#a88450'];
      for (let i = 0; i < 5; i++) {
        const a = t * 0.7 + (i / 5) * Math.PI * 2;
        const rx = Math.cos(a) * unit * 0.21;
        const ry = Math.sin(a) * unit * 0.08 - unit * 0.02;
        const pulse = 0.28 + 0.35 * Math.abs(Math.sin(t * 2.1 + i * 1.3));
        ctx.fillStyle = cols[i];
        ctx.globalAlpha = pulse;
        ctx.beginPath();
        ctx.arc(rx, ry, unit * 0.011, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (sc.id === 'stone') {
      // 碎剑谷断骨乱石下：漆黑墨石裂开，透出古剑胚翠金光芒
      const crackProg = Math.min(1, sceneElapsed / 4.2);
      const shake = crackProg > 0.35 && crackProg < 0.92 ? (Math.random() - 0.5) * unit * 0.008 * crackProg : 0;
      ctx.save();
      ctx.translate(cx + shake, cy * 1.04 + shake * 0.5);

      // 背景插地的残断古剑骨剪影
      ctx.strokeStyle = 'rgba(190, 182, 162, 0.22)';
      ctx.lineWidth = Math.max(2, unit * 0.01);
      for (let b = -2; b <= 2; b++) {
        if (b === 0) continue;
        const bx = b * unit * 0.14;
        const tilt = b * 0.18;
        ctx.save();
        ctx.translate(bx, unit * 0.16);
        ctx.rotate(tilt);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -unit * (0.16 + Math.abs(b) * 0.03));
        ctx.stroke();
        ctx.restore();
      }

      // 漆黑墨石本体（多边形棱石）
      const sr = unit * 0.17;
      ctx.beginPath();
      ctx.moveTo(-sr * 0.88, sr * 0.56);
      ctx.lineTo(-sr * 1.02, -sr * 0.12);
      ctx.lineTo(-sr * 0.42, -sr * 0.82);
      ctx.lineTo(sr * 0.52, -sr * 0.72);
      ctx.lineTo(sr * 0.98, -sr * 0.04);
      ctx.lineTo(sr * 0.78, sr * 0.62);
      ctx.closePath();
      const sg = ctx.createLinearGradient(-sr, -sr, sr, sr);
      sg.addColorStop(0, '#2a2b28');
      sg.addColorStop(0.5, '#151614');
      sg.addColorStop(1, '#090a09');
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(210, 182, 126, 0.32)';
      ctx.lineWidth = Math.max(1.5, unit * 0.004);
      ctx.stroke();

      // 墨石裂纹迸发金翠光
      ctx.strokeStyle = `rgba(142, 240, 178, ${0.25 + crackProg * 0.75})`;
      ctx.shadowColor = '#7cf0a8';
      ctx.shadowBlur = 12 + crackProg * 22;
      ctx.lineWidth = Math.max(1.6, unit * 0.006 * (0.5 + crackProg));
      ctx.beginPath();
      ctx.moveTo(0, -sr * 0.76);
      ctx.lineTo(-sr * 0.10, -sr * 0.24);
      ctx.lineTo(sr * 0.12, sr * 0.10);
      ctx.lineTo(-sr * 0.04, sr * 0.54);
      if (crackProg > 0.35) {
        ctx.moveTo(-sr * 0.10, -sr * 0.24);
        ctx.lineTo(-sr * 0.62, -sr * 0.04);
        ctx.moveTo(sr * 0.12, sr * 0.10);
        ctx.lineTo(sr * 0.68, -sr * 0.12);
      }
      ctx.stroke();

      // 裂隙深处隐约可见剑胚轮廓
      if (crackProg > 0.45) {
        drawHeroSword(0, -sr * 0.08, unit * 0.42, 'rgba(230, 190, 100, 0.36)', t, (crackProg - 0.45) / 0.55);
      }
      ctx.restore();
    } else if (sc.id === 'sword') {
      // 墨石崩碎四散，引仙古剑腾空觉醒
      const burst = Math.min(1, sceneElapsed / 2.2);
      const hoverY = Math.sin(t * 2.4) * unit * 0.018;
      // 飞溅墨石碎片
      ctx.save();
      ctx.translate(cx, cy);
      for (let i = 0; i < shards.length; i++) {
        const sh = shards[i];
        const dist = unit * (0.12 + burst * 0.38 * sh.spd);
        const sx = Math.cos(sh.ang) * dist;
        const sy = Math.sin(sh.ang) * dist * 0.72;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(sh.rot + t * sh.vrot * 0.4);
        ctx.globalAlpha = Math.max(0.08, 0.85 - burst * 0.68);
        ctx.fillStyle = '#1b1d1a';
        ctx.strokeStyle = 'rgba(142, 240, 178, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-sh.size, -sh.size * 0.4);
        ctx.lineTo(sh.size * 0.8, -sh.size * 0.7);
        ctx.lineTo(sh.size * 0.5, sh.size * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // 淡现底层太极雏形 + 引仙剑悬浮正中
      drawTaijiBagua(cx, cy * 1.02, unit * 0.34, t * 0.22, 0, Math.min(0.45, sceneElapsed * 0.14), t);
      drawHeroSword(cx, cy * 0.96 + hoverY, unit * 0.64, 'rgba(104, 224, 168, 0.48)', t, 1);
    } else if (sc.id === 'bagua') {
      // 剑藏太极八卦宝盘全开：八个卦位逐一点亮！
      const litCount = Math.min(8, Math.floor(sceneElapsed * 1.9) + 1);
      const R = unit * 0.38;
      drawTaijiBagua(cx, cy, R, t * 0.32, litCount, 1.0, t);
      drawHeroSword(cx, cy + Math.sin(t * 2.2) * unit * 0.012, unit * 0.42, 'rgba(126, 236, 178, 0.42)', t, 0.92);
    } else {
      // 终幕：太极八卦圆满 + 金翠环辉 + 执剑入世
      const R = unit * 0.39;
      drawTaijiBagua(cx, cy * 0.94, R, t * 0.26, 8, 0.96, t);
      drawHeroSword(cx, cy * 0.92 + Math.sin(t * 2.0) * unit * 0.014, unit * 0.48, 'rgba(232, 194, 114, 0.46)', t, 1.0);
    }

    // 5. 飘浮金砂微尘 & 墨绿落叶
    ctx.save();
    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.y < -0.04) { pt.y = 1.04; pt.x = Math.random(); }
      if (pt.x < -0.04) pt.x = 1.04;
      if (pt.x > 1.04) pt.x = -0.04;
      const px = pt.x * W;
      const py = pt.y * H;
      ctx.globalAlpha = pt.a * (0.55 + 0.45 * Math.sin(t * 2.4 + pt.phase));
      if (pt.kind === 'leaf') {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(t * 1.2 + pt.phase);
        ctx.fillStyle = sc.id === 'stone' ? '#b89448' : '#70b886';
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.r * 2.8, pt.r * 0.95, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = sc.id === 'stone' ? '#f2cc78' : '#a8f0c8';
        ctx.beginPath();
        ctx.arc(px, py, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // 6. 四周电影暗角 Vignette + 转场墨白微闪
    const vig = ctx.createRadialGradient(cx, cy, unit * 0.25, cx, cy, Math.max(W, H) * 0.66);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.72)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    if (flashAlpha > 0.005) {
      ctx.fillStyle = `rgba(232, 248, 236, ${flashAlpha})`;
      ctx.fillRect(0, 0, W, H);
      flashAlpha = Math.max(0, flashAlpha - dt * 1.45);
    }
  }

  function tick(ts) {
    if (!running) return;
    const dt = lastTs ? Math.min(0.05, Math.max(0.004, (ts - lastTs) / 1000)) : 0.016;
    lastTs = ts;
    totalTime += dt;
    sceneElapsed += dt;

    const sc = SCENES[sceneIdx];
    if (sc && !sc.isFinal) {
      // 自动切换同一幕第二句字幕
      if (sc.lines.length > 1 && lineIdx === 0 && sceneElapsed >= sc.duration * 0.48) {
        lineIdx = 1;
        const subEl = overlay?.querySelector('#inc-subtitle');
        if (subEl) {
          subEl.classList.remove('is-show');
          setTimeout(() => {
            if (!running || SCENES[sceneIdx] !== sc) return;
            subEl.textContent = sc.lines[1] || '';
            subEl.classList.add('is-show');
          }, 160);
        }
      }
      // 自动步入下一幕
      if (sceneElapsed >= sc.duration) {
        sceneIdx += 1;
        sceneElapsed = 0;
        lineIdx = 0;
        updateSubtitleAndChrome(sceneIdx === 2 || sceneIdx === 3);
      }
    }

    renderFrame(dt);
    rafId = requestAnimationFrame(tick);
  }

  function onKeyDown(e) {
    if (!running) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      finish(true);
    } else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      advanceStep();
    }
  }

  function play(opts = {}) {
    const el = ensureDom();
    onCompleteCb = typeof opts.onComplete === 'function' ? opts.onComplete : null;
    sceneIdx = 0;
    sceneElapsed = 0;
    lineIdx = 0;
    totalTime = 0;
    lastTs = 0;
    flashAlpha = 0.25;
    initParticles();

    el.classList.remove('is-leaving', 'is-visible');
    el.hidden = false;
    resizeCanvas();
    updateSubtitleAndChrome(false);

    running = true;
    document.addEventListener('keydown', onKeyDown, true);
    requestAnimationFrame(() => el.classList.add('is-visible'));
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(tick);
  }

  function finish(skipped = false) {
    if (!running) return;
    running = false;
    cancelAnimationFrame(rafId);
    document.removeEventListener('keydown', onKeyDown, true);
    const cb = onCompleteCb;
    onCompleteCb = null;
    if (overlay) {
      overlay.classList.add('is-leaving');
      setTimeout(() => {
        if (overlay) {
          overlay.hidden = true;
          overlay.classList.remove('is-leaving', 'is-visible');
        }
        if (cb) {
          try { cb({ skipped }); } catch (_) {}
        }
      }, 420);
    } else if (cb) {
      try { cb({ skipped }); } catch (_) {}
    }
  }

  root.InkIntroCinema = {
    __ver: 'sw211',
    play,
    finish,
    isPlaying: () => running,
  };
})(window);
