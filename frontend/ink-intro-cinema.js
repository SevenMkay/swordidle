/* ==========================================================================
   SwordIdle · 极致电影感全屏水墨序幕 + 渐变无缝拔剑 (ink-intro-cinema.js · sw212)
   - 彻底去除对话框、边框、进度条与「下一步」式交互
   - 全屏纯黑影院氛围：诗意短句自动淡入淡出 + 墨雾星尘 + 裂石光缝 + 先天八卦宝盘
   - 尾声自然渐变融进「碎剑谷 · 拔出引仙剑」全屏交互（长按或轻触剑锋共鸣出鞘）
   - 出鞘刹那墨金斩芒散开，电影黑幕直接消融切入真实山海大世界
   ========================================================================== */
(function (root) {
  'use strict';

  if (root.InkIntroCinema && root.InkIntroCinema.__ver === 'sw212') return;

  // 电影节拍脚本（自动流转，每拍极简克制，总计 ~19 秒直入无缝拔剑）
  // mode: 'center' 纯黑中景电影字幕（呼吸微扩） | 'sub' 底部影院字幕 + 光影画面
  const BEATS = [
    {
      id: 'b1_world',
      phase: 'void',
      mode: 'center',
      duration: 2.9,
      text: '大江湖浩渺，仙门高悬九天。',
    },
    {
      id: 'b2_root',
      phase: 'void',
      mode: 'center',
      duration: 3.3,
      text: '世人皆凭灵根问道——唯你天生杂根，凡胎一具。',
    },
    {
      id: 'b3_valley',
      phase: 'crack',
      mode: 'center',
      duration: 3.0,
      text: '那夜避雨，误入荒野碎剑谷。',
      sfx: 'crack',
    },
    {
      id: 'b4_stone',
      phase: 'fissure',
      mode: 'sub',
      duration: 3.4,
      text: '断剑遗骨之下，一块漆黑墨石应声而裂。',
      vTitle: '碎剑墨石',
      seal: '石',
      sealColor: '#8d5b22',
    },
    {
      id: 'b5_sword',
      phase: 'sword',
      mode: 'sub',
      duration: 3.5,
      text: '石中藏古剑胚，不问灵根，唯认剑心。',
      vTitle: '引仙剑',
      seal: '剑',
      sealColor: '#a82d20',
      sfx: 'sword',
    },
    {
      id: 'b6_bagua',
      phase: 'bagua',
      mode: 'sub',
      duration: 3.8,
      text: '剑渊深处，竟自隐一方先天太极八卦宝盘。',
      vTitle: '先天八卦',
      seal: '卦',
      sealColor: '#246b56',
      sfx: 'bagua',
    },
    {
      id: 'b7_vow',
      phase: 'converge',
      mode: 'sub',
      duration: 3.0,
      text: '杂根凡胎，亦可以剑破道，点卦问长生。',
      vTitle: '墨鱼修仙',
      seal: '道',
      sealColor: '#b03022',
    },
  ];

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
/* sw212 · 极致纯黑影院序幕与无缝渐变拔剑 */
#ink-cinema-overlay {
  position: fixed;
  inset: 0;
  z-index: 10500;
  background: #020303;
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
  opacity: 0;
  transition: opacity 0.65s ease;
  font-family: "Songti SC", "STSong", "Noto Serif SC", "Source Han Serif SC", "PingFang SC", "Microsoft YaHei", serif;
}
#ink-cinema-overlay.is-visible {
  opacity: 1;
}
#ink-cinema-overlay.is-dissolving {
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.95s cubic-bezier(0.22, 1, 0.36, 1);
}
#ink-cinema-overlay[hidden] {
  display: none !important;
}

#inc-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}

/* 电影上下宽银幕遮幅（纯黑无边框，拔剑出鞘时自动向两侧滑开） */
.inc-letterbox-top,
.inc-letterbox-bot {
  position: absolute;
  left: 0;
  right: 0;
  z-index: 4;
  background: #020303;
  pointer-events: none;
  transition: transform 0.9s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.7s ease;
}
.inc-letterbox-top {
  top: 0;
  height: clamp(28px, 7.5vh, 66px);
}
.inc-letterbox-bot {
  bottom: 0;
  height: clamp(72px, 13.5vh, 118px);
}
#ink-cinema-overlay.is-unveiling .inc-letterbox-top {
  transform: translateY(-100%);
}
#ink-cinema-overlay.is-unveiling .inc-letterbox-bot {
  transform: translateY(100%);
}

/* 黑暗中央独白（电影开场呼吸渐显） */
.inc-center-line {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -48%);
  z-index: 6;
  width: min(86vw, 760px);
  text-align: center;
  margin: 0;
  font-size: clamp(18px, 2.5vw, 27px);
  font-weight: 500;
  line-height: 1.75;
  letter-spacing: 0.14em;
  color: rgba(246, 240, 226, 0.96);
  text-shadow: 0 2px 24px rgba(0, 0, 0, 0.95), 0 0 28px rgba(132, 206, 168, 0.14);
  opacity: 0;
  filter: blur(5px);
  pointer-events: none;
  transition: opacity 0.85s ease, filter 0.85s ease, letter-spacing 2.8s ease-out, transform 0.9s ease;
}
.inc-center-line.is-show {
  opacity: 1;
  filter: blur(0px);
  letter-spacing: 0.22em;
  transform: translate(-50%, -50%);
}

/* 左侧极简竖排电影题名 + 朱文小印（与参考视频同构） */
.inc-vtitle {
  position: absolute;
  left: clamp(22px, 7vw, 88px);
  top: 50%;
  transform: translateY(-54%) translateX(-10px);
  z-index: 6;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.8s ease, transform 0.85s cubic-bezier(0.22, 1, 0.36, 1);
}
.inc-vtitle.is-show {
  opacity: 1;
  transform: translateY(-54%) translateX(0);
}
.inc-vtitle-chars {
  writing-mode: vertical-rl;
  text-orientation: upright;
  font-size: clamp(26px, 3.6vw, 42px);
  font-weight: 700;
  letter-spacing: 0.26em;
  color: #f6efe0;
  text-shadow: 0 2px 20px rgba(0, 0, 0, 0.95), 0 0 26px rgba(120, 212, 166, 0.22);
}
.inc-vtitle-seal {
  width: 24px;
  height: 24px;
  border-radius: 3px;
  background: #a82d20;
  border: 1px solid rgba(255, 228, 190, 0.5);
  color: #fffaf0;
  font-family: "PingFang SC", "Microsoft YaHei", sans-serif;
  font-size: 12px;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.72);
}

/* 底部纯黑影院字幕（零框零边，极简电影观感） */
.inc-sub-line {
  position: absolute;
  left: 50%;
  bottom: clamp(22px, 4.4vh, 42px);
  transform: translateX(-50%) translateY(6px);
  z-index: 7;
  width: min(86vw, 760px);
  margin: 0;
  text-align: center;
  font-family: "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif;
  font-size: clamp(15px, 1.9vw, 19px);
  font-weight: 500;
  line-height: 1.55;
  letter-spacing: 0.12em;
  color: rgba(248, 243, 232, 0.96);
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.98);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.65s ease, transform 0.65s ease;
}
.inc-sub-line.is-show {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

/* 尾声无缝渐变拔剑交互层（无弹窗、无边框，直接融入纯黑光影之中） */
.inc-draw-hud {
  position: absolute;
  left: 50%;
  bottom: clamp(18px, 6.2vh, 56px);
  transform: translateX(-50%) translateY(10px);
  z-index: 8;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.85s ease, transform 0.85s ease;
}
.inc-draw-hud.is-show {
  opacity: 1;
  pointer-events: auto;
  transform: translateX(-50%) translateY(0);
}
.inc-draw-ring-btn {
  position: relative;
  width: 78px;
  height: 78px;
  border-radius: 50%;
  border: 1px solid rgba(230, 194, 114, 0.52);
  background: radial-gradient(circle at 50% 45%, rgba(114, 212, 162, 0.16) 0%, rgba(10, 16, 13, 0.78) 72%);
  color: #f6eedb;
  font-family: "Songti SC", "STSong", "Noto Serif SC", "PingFang SC", serif;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.18em;
  padding-left: 0.18em;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 0 28px rgba(106, 214, 160, 0.18), inset 0 0 18px rgba(230, 194, 114, 0.12);
  transition: transform 0.16s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}
.inc-draw-ring-btn:hover {
  border-color: rgba(242, 212, 138, 0.88);
  box-shadow: 0 0 36px rgba(122, 232, 174, 0.34), inset 0 0 22px rgba(230, 194, 114, 0.22);
}
.inc-draw-ring-btn.is-holding {
  transform: scale(0.93);
  border-color: #f2d282;
  box-shadow: 0 0 46px rgba(132, 240, 182, 0.52), inset 0 0 28px rgba(242, 210, 130, 0.32);
}
.inc-draw-ring-svg {
  position: absolute;
  inset: -6px;
  width: calc(100% + 12px);
  height: calc(100% + 12px);
  transform: rotate(-90deg);
  pointer-events: none;
}
.inc-draw-ring-track {
  fill: none;
  stroke: rgba(236, 224, 194, 0.14);
  stroke-width: 2;
}
.inc-draw-ring-prog {
  fill: none;
  stroke: #86efb8;
  stroke-width: 2.5;
  stroke-linecap: round;
  stroke-dasharray: 264;
  stroke-dashoffset: 264;
  transition: stroke-dashoffset 0.06s linear;
}
.inc-draw-caption {
  font-family: "PingFang SC", "Microsoft YaHei", sans-serif;
  font-size: 13px;
  letter-spacing: 0.18em;
  color: rgba(238, 228, 206, 0.84);
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.95);
  text-align: center;
}
.inc-draw-pct {
  font-size: 11px;
  letter-spacing: 0.16em;
  color: rgba(154, 236, 188, 0.78);
  min-height: 16px;
}

/* 右下角极简无边框「跳过 ▸▸」（与参考视频一致） */
.inc-skip-btn {
  position: absolute;
  right: clamp(16px, 3.2vw, 34px);
  bottom: clamp(18px, 3.6vh, 34px);
  z-index: 9;
  border: 0;
  background: transparent;
  color: rgba(236, 228, 210, 0.68);
  font-family: "PingFang SC", "Microsoft YaHei", sans-serif;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.14em;
  padding: 6px 10px;
  cursor: pointer;
  transition: color 0.18s ease, opacity 0.25s ease;
}
.inc-skip-btn:hover {
  color: #fffdf6;
}
#ink-cinema-overlay.is-unveiling .inc-skip-btn {
  opacity: 0;
  pointer-events: none;
}

@media (max-width: 720px) {
  .inc-letterbox-top { height: 24px; }
  .inc-letterbox-bot { height: 84px; }
  .inc-center-line { font-size: 17px; letter-spacing: 0.1em; }
  .inc-center-line.is-show { letter-spacing: 0.15em; }
  .inc-vtitle {
    left: 16px;
    top: 38px;
    transform: translateY(0);
    flex-direction: row;
  }
  .inc-vtitle.is-show { transform: translateY(0); }
  .inc-vtitle-chars { writing-mode: horizontal-tb; font-size: 19px; letter-spacing: 0.16em; }
  .inc-sub-line { font-size: 14.5px; bottom: 26px; width: 88vw; }
  .inc-skip-btn { top: 8px; bottom: auto; right: 10px; font-size: 13px; }
}
`;

  let overlay = null;
  let canvas = null;
  let ctx = null;
  let rafId = 0;
  let running = false;
  let stage = 'story'; // 'story' | 'draw' | 'unveil'
  let beatIdx = 0;
  let beatElapsed = 0;
  let totalTime = 0;
  let lastTs = 0;

  // 平滑视觉插值权重（所有视觉元素通过缓动渐变融合，绝无生硬跳切）
  const vis = {
    crack: 0,
    fissure: 0,
    sword: 0,
    bagua: 0,
    beam: 0,
    drawFocus: 0,
    unveil: 0,
  };

  // 无缝拔剑状态
  let wantSwordDraw = true;
  let drawProgress = 0; // 0 .. 1
  let isHoldingDraw = false;
  let drawCompleted = false;
  let drawShake = 0;
  let flashAlpha = 0;
  let slashAlpha = 0;

  let onCompleteCb = null;
  let onSwordDrawnCb = null;
  let particles = [];
  let fogWisps = [];
  let audioCtx = null;

  /* ------------------------------------------------------------------------
     轻量级 Web Audio 电影声景（零外部音频依赖，尊重静音设置）
     ------------------------------------------------------------------------ */
  function soundAllowed() {
    try {
      return root.localStorage?.getItem('swordidle_sound') !== '0';
    } catch {
      return true;
    }
  }

  function ensureAudio() {
    if (!soundAllowed()) return null;
    try {
      if (!audioCtx) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return null;
        audioCtx = new AC();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    } catch {
      return null;
    }
  }

  function playCinemaSfx(kind) {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    try {
      if (kind === 'crack') {
        // 墨石裂响：低沉闷震 + 玉石微裂
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(118, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.55);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.11, now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.65);
        osc.connect(gain).connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.7);
      } else if (kind === 'sword' || kind === 'bagua') {
        // 古剑轻鸣 / 八卦清音（五声音阶泛音）
        const freqs = kind === 'sword' ? [293.66, 440, 587.33] : [329.63, 493.88, 659.25];
        freqs.forEach((f, idx) => {
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now + idx * 0.06);
          gain.gain.setValueAtTime(0.0008, now + idx * 0.06);
          gain.gain.linearRampToValueAtTime(0.045 / (idx + 1), now + idx * 0.06 + 0.05);
          gain.gain.exponentialRampToValueAtTime(0.0006, now + idx * 0.06 + 1.4);
          osc.connect(gain).connect(ac.destination);
          osc.start(now + idx * 0.06);
          osc.stop(now + idx * 0.06 + 1.45);
        });
      } else if (kind === 'pull') {
        // 聚气脉冲剑鸣
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        const base = 260 + drawProgress * 320;
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(base * 1.25, now + 0.22);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.06, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.32);
        osc.connect(gain).connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.35);
      } else if (kind === 'unsheathe') {
        // 引仙剑破石出鞘清越长鸣
        [293.66, 440, 587.33, 880, 1174.66].forEach((f, idx) => {
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = idx < 2 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(f * 0.98, now + idx * 0.035);
          osc.frequency.exponentialRampToValueAtTime(f, now + idx * 0.035 + 0.12);
          gain.gain.setValueAtTime(0.001, now + idx * 0.035);
          gain.gain.linearRampToValueAtTime(0.065 / (1 + idx * 0.45), now + idx * 0.035 + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.0005, now + idx * 0.035 + 1.9);
          osc.connect(gain).connect(ac.destination);
          osc.start(now + idx * 0.035);
          osc.stop(now + idx * 0.035 + 1.95);
        });
      }
    } catch {}
  }

  function injectStyles() {
    const old = document.getElementById('ink-cinema-style');
    if (old) old.remove();
    const s = document.createElement('style');
    s.id = 'ink-cinema-style';
    s.textContent = CINEMA_CSS;
    document.head.appendChild(s);
  }

  function initAtmosphere() {
    particles = [];
    for (let i = 0; i < 72; i++) {
      particles.push({
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.38) * 0.016,
        vy: -0.008 - Math.random() * 0.024,
        r: 0.8 + Math.random() * 2.1,
        a: 0.14 + Math.random() * 0.56,
        phase: Math.random() * Math.PI * 2,
        warm: i % 3 === 0,
      });
    }
    fogWisps = [];
    for (let i = 0; i < 7; i++) {
      fogWisps.push({
        x: Math.random(),
        y: 0.35 + Math.random() * 0.48,
        rx: 0.24 + Math.random() * 0.22,
        ry: 0.08 + Math.random() * 0.09,
        spd: (Math.random() > 0.5 ? 1 : -1) * (0.006 + Math.random() * 0.01),
        a: 0.05 + Math.random() * 0.06,
      });
    }
  }

  function ensureDom() {
    injectStyles();
    if (overlay && document.body.contains(overlay)) {
      overlay.remove();
      overlay = null;
    }
    const el = document.createElement('div');
    el.id = 'ink-cinema-overlay';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', '墨鱼修仙 · 开篇序幕');
    el.innerHTML = `
      <canvas id="inc-canvas"></canvas>
      <div class="inc-letterbox-top"></div>
      <div class="inc-letterbox-bot"></div>
      <p class="inc-center-line" id="inc-center-line"></p>
      <div class="inc-vtitle" id="inc-vtitle">
        <div class="inc-vtitle-chars" id="inc-vtitle-chars"></div>
        <span class="inc-vtitle-seal" id="inc-vtitle-seal"></span>
      </div>
      <p class="inc-sub-line" id="inc-sub-line"></p>
      <div class="inc-draw-hud" id="inc-draw-hud">
        <button type="button" class="inc-draw-ring-btn" id="inc-draw-btn" aria-label="长按或轻触拔出引仙剑">
          <svg class="inc-draw-ring-svg" viewBox="0 0 90 90" aria-hidden="true">
            <circle class="inc-draw-ring-track" cx="45" cy="45" r="42"></circle>
            <circle class="inc-draw-ring-prog" id="inc-draw-ring-prog" cx="45" cy="45" r="42"></circle>
          </svg>
          <span id="inc-draw-btn-txt">拔剑</span>
        </button>
        <div class="inc-draw-caption" id="inc-draw-caption">长按或轻触剑锋 · 拔出引仙剑</div>
        <div class="inc-draw-pct" id="inc-draw-pct"></div>
      </div>
      <button type="button" class="inc-skip-btn" id="inc-skip-btn">跳过 ▸▸</button>
    `;
    document.body.appendChild(el);
    overlay = el;
    canvas = el.querySelector('#inc-canvas');
    ctx = canvas.getContext('2d');

    const skipBtn = el.querySelector('#inc-skip-btn');
    const drawBtn = el.querySelector('#inc-draw-btn');

    skipBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (stage === 'story' && wantSwordDraw) {
        // 跳过叙事直接渐变到拔剑交互
        enterSwordDrawStage(true);
      } else {
        completeDrawAndUnveil(true);
      }
    });

    // 支持在拔剑阶段：长按蓄力 OR 连续轻触（点按钮或点画布中央皆可！）
    const startHold = (e) => {
      if (stage !== 'draw' || drawCompleted) return;
      if (e.target && e.target.closest && e.target.closest('#inc-skip-btn')) return;
      e.preventDefault();
      isHoldingDraw = true;
      drawBtn?.classList.add('is-holding');
      // 每次按下给予一段即时剑意脉冲，兼顾点按与长按手感
      drawProgress = Math.min(1, drawProgress + 0.16);
      drawShake = Math.min(1, drawShake + 0.55);
      playCinemaSfx('pull');
      updateDrawHud();
      if (drawProgress >= 1) completeDrawAndUnveil(false);
    };

    const endHold = () => {
      if (!isHoldingDraw) return;
      isHoldingDraw = false;
      drawBtn?.classList.remove('is-holding');
    };

    el.addEventListener('pointerdown', startHold);
    root.addEventListener('pointerup', endHold);
    root.addEventListener('pointercancel', endHold);
    root.addEventListener('resize', resizeCanvas);

    return el;
  }

  function resizeCanvas() {
    if (!canvas) return;
    const dpr = Math.min(2, root.devicePixelRatio || 1);
    const w = Math.max(320, root.innerWidth || 1280);
    const h = Math.max(320, root.innerHeight || 720);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function showBeatChrome(beat) {
    if (!overlay) return;
    const centerEl = overlay.querySelector('#inc-center-line');
    const subEl = overlay.querySelector('#inc-sub-line');
    const vtEl = overlay.querySelector('#inc-vtitle');
    const vtChars = overlay.querySelector('#inc-vtitle-chars');
    const vtSeal = overlay.querySelector('#inc-vtitle-seal');

    // 先柔和淡出旧文字
    centerEl?.classList.remove('is-show');
    subEl?.classList.remove('is-show');
    vtEl?.classList.remove('is-show');

    if (!beat) return;
    if (beat.sfx) playCinemaSfx(beat.sfx);

    setTimeout(() => {
      if (!running || stage !== 'story' || BEATS[beatIdx] !== beat) return;
      if (beat.mode === 'center') {
        if (centerEl) {
          centerEl.textContent = beat.text;
          void centerEl.offsetWidth;
          centerEl.classList.add('is-show');
        }
      } else {
        if (subEl) {
          subEl.textContent = beat.text;
          void subEl.offsetWidth;
          subEl.classList.add('is-show');
        }
      }
      if (beat.vTitle && vtEl && vtChars && vtSeal) {
        vtChars.textContent = beat.vTitle;
        vtSeal.textContent = beat.seal || '道';
        vtSeal.style.background = beat.sealColor || '#a82d20';
        vtEl.classList.add('is-show');
      }
    }, 240);
  }

  function updateDrawHud() {
    if (!overlay) return;
    const progCircle = overlay.querySelector('#inc-draw-ring-prog');
    const pctEl = overlay.querySelector('#inc-draw-pct');
    const capEl = overlay.querySelector('#inc-draw-caption');
    const btnTxt = overlay.querySelector('#inc-draw-btn-txt');
    const pct = Math.min(100, Math.round(drawProgress * 100));
    if (progCircle) {
      progCircle.style.strokeDashoffset = String(264 * (1 - Math.min(1, drawProgress)));
    }
    if (pctEl) {
      pctEl.textContent = pct > 0 ? `剑心共鸣 ${pct}%` : '墨石裂隙已开 · 静候剑主';
    }
    if (drawCompleted) {
      if (btnTxt) btnTxt.textContent = '出鞘';
      if (capEl) capEl.textContent = '引仙剑鸣，八卦初转——踏入山海';
    } else if (isHoldingDraw) {
      if (btnTxt) btnTxt.textContent = '引剑';
      if (capEl) capEl.textContent = '正在共鸣剑意… 切勿松手';
    } else {
      if (btnTxt) btnTxt.textContent = '拔剑';
      if (capEl) capEl.textContent = '长按或轻触剑锋 · 拔出引仙剑';
    }
  }

  function enterSwordDrawStage(instant = false) {
    if (stage !== 'story') return;
    stage = 'draw';
    drawProgress = 0;
    isHoldingDraw = false;
    drawCompleted = false;
    drawShake = 0;
    if (instant) {
      vis.crack = 1;
      vis.fissure = 1;
      vis.sword = 1;
      vis.bagua = 0.85;
      vis.beam = 1;
    }
    const centerEl = overlay?.querySelector('#inc-center-line');
    const subEl = overlay?.querySelector('#inc-sub-line');
    const vtEl = overlay?.querySelector('#inc-vtitle');
    const vtChars = overlay?.querySelector('#inc-vtitle-chars');
    const vtSeal = overlay?.querySelector('#inc-vtitle-seal');
    const drawHud = overlay?.querySelector('#inc-draw-hud');

    centerEl?.classList.remove('is-show');
    subEl?.classList.remove('is-show');
    if (vtEl && vtChars && vtSeal) {
      vtChars.textContent = '引仙出鞘';
      vtSeal.textContent = '剑';
      vtSeal.style.background = '#a82d20';
      vtEl.classList.add('is-show');
    }
    updateDrawHud();
    setTimeout(() => {
      if (running && stage === 'draw') drawHud?.classList.add('is-show');
    }, instant ? 80 : 350);
  }

  function completeDrawAndUnveil(skipped = false) {
    if (!running || stage === 'unveil') return;
    stage = 'unveil';
    drawCompleted = true;
    isHoldingDraw = false;
    drawProgress = 1;
    flashAlpha = skipped ? 0.35 : 0.92;
    slashAlpha = skipped ? 0.25 : 1.0;
    if (!skipped) playCinemaSfx('unsheathe');
    updateDrawHud();

    const drawHud = overlay?.querySelector('#inc-draw-hud');
    const vtEl = overlay?.querySelector('#inc-vtitle');
    const subEl = overlay?.querySelector('#inc-sub-line');
    const centerEl = overlay?.querySelector('#inc-center-line');
    drawHud?.classList.remove('is-show');
    vtEl?.classList.remove('is-show');
    subEl?.classList.remove('is-show');
    centerEl?.classList.remove('is-show');
    overlay?.classList.add('is-unveiling');

    // 先通知宿主完成拔剑（若为新号，后台直接落盘 sword_drawn=true，绝不再弹旧拔剑框）
    if (onSwordDrawnCb) {
      const sCb = onSwordDrawnCb;
      onSwordDrawnCb = null;
      try { sCb({ skipped }); } catch (_) {}
    }

    const holdMs = skipped ? 220 : 920;
    setTimeout(() => {
      if (!overlay) return;
      overlay.classList.add('is-dissolving');
      setTimeout(() => {
        running = false;
        cancelAnimationFrame(rafId);
        document.removeEventListener('keydown', onKeyDown, true);
        if (overlay) {
          overlay.hidden = true;
          overlay.classList.remove('is-visible', 'is-unveiling', 'is-dissolving');
        }
        const cb = onCompleteCb;
        onCompleteCb = null;
        if (cb) {
          try { cb({ skipped, drewSword: wantSwordDraw }); } catch (_) {}
        }
      }, 950);
    }, holdMs);
  }

  /* ------------------------------------------------------------------------
     高质感电影光影渲染（零廉价几何卡通画：纯墨雾、体积光、精密八卦盘、光影古剑）
     ------------------------------------------------------------------------ */
  function lerp(a, b, k) {
    return a + (b - a) * k;
  }

  function drawVolumetricBeams(W, H, t, alpha) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const rays = [
      { x: 0.72, w: 0.16, ang: 0.34, s: 0.28 },
      { x: 0.56, w: 0.11, ang: 0.28, s: 0.36 },
      { x: 0.85, w: 0.12, ang: 0.39, s: 0.22 },
    ];
    for (let i = 0; i < rays.length; i++) {
      const r = rays[i];
      const sway = Math.sin(t * r.s + i * 2.1) * 0.025;
      const gx = W * (r.x + sway);
      const bw = W * r.w;
      ctx.save();
      ctx.translate(gx, -H * 0.1);
      ctx.rotate(r.ang);
      const a = alpha * (0.045 + 0.028 * Math.sin(t * 0.7 + i * 1.4));
      const grad = ctx.createLinearGradient(0, 0, 0, H * 1.35);
      grad.addColorStop(0, `rgba(182, 232, 198, ${a * 1.35})`);
      grad.addColorStop(0.5, `rgba(218, 196, 134, ${a * 0.58})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(-bw * 0.5, 0, bw, H * 1.35);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawInkFissure(cx, cy, unit, t, crackAlpha, fissureAlpha) {
    if (crackAlpha <= 0.01) return;
    ctx.save();
    ctx.translate(cx, cy + unit * 0.14);

    // 深邃地面墨晕（暗示碎剑谷黑石大地，绝不画丑陋多边形块）
    const groundGlow = ctx.createRadialGradient(0, 0, unit * 0.01, 0, 0, unit * 0.42);
    groundGlow.addColorStop(0, `rgba(128, 238, 178, ${0.26 * fissureAlpha})`);
    groundGlow.addColorStop(0.45, `rgba(220, 184, 102, ${0.12 * fissureAlpha})`);
    groundGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = groundGlow;
    ctx.beginPath();
    ctx.ellipse(0, 0, unit * 0.42, unit * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();

    // 锋利裂石光缝（横贯微震，从黑石中漏出灵芒）
    const pulse = 0.8 + 0.2 * Math.sin(t * 4.5);
    const len = unit * (0.28 + 0.14 * fissureAlpha);
    ctx.strokeStyle = `rgba(162, 246, 196, ${0.88 * crackAlpha * pulse})`;
    ctx.shadowColor = '#7cf0a8';
    ctx.shadowBlur = 16 + fissureAlpha * 20;
    ctx.lineWidth = Math.max(1.4, unit * (0.004 + 0.005 * fissureAlpha));
    ctx.beginPath();
    ctx.moveTo(-len, unit * 0.014);
    ctx.lineTo(-len * 0.48, -unit * 0.012);
    ctx.lineTo(-len * 0.12, unit * 0.016);
    ctx.lineTo(0, -unit * 0.008);
    ctx.lineTo(len * 0.18, unit * 0.015);
    ctx.lineTo(len * 0.56, -unit * 0.011);
    ctx.lineTo(len, unit * 0.009);
    ctx.stroke();

    // 中心灼白缝心
    ctx.strokeStyle = `rgba(255, 252, 240, ${0.9 * fissureAlpha})`;
    ctx.lineWidth = Math.max(1, unit * 0.003);
    ctx.beginPath();
    ctx.moveTo(-len * 0.36, 0);
    ctx.lineTo(len * 0.36, 0);
    ctx.stroke();

    ctx.restore();
  }

  function drawTaijiBagua(cx, cy, R, rot, litCount, alpha, t) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.translate(cx, cy);
    // 轻微仰俯透视，致敬参考视频中的地面阵盘质感
    ctx.scale(1, 0.72);
    ctx.globalAlpha = alpha;

    const halo = ctx.createRadialGradient(0, 0, R * 0.18, 0, 0, R * 1.28);
    halo.addColorStop(0, 'rgba(116, 224, 168, 0.20)');
    halo.addColorStop(0.58, 'rgba(218, 186, 108, 0.08)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, R * 1.28, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(rot);

    // 外双金丝圆环
    ctx.strokeStyle = 'rgba(222, 194, 128, 0.38)';
    ctx.lineWidth = Math.max(1.2, R * 0.012);
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(130, 218, 170, 0.26)';
    ctx.lineWidth = Math.max(1, R * 0.008);
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.68, 0, Math.PI * 2);
    ctx.stroke();

    // 旋转八卦三爻与星位
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const isLit = i < litCount;
      ctx.save();
      ctx.rotate(ang);

      const barW = R * 0.19;
      const barH = Math.max(2.2, R * 0.025);
      const gap = R * 0.056;
      const baseR = R * 0.75;
      const bits = TRIGRAMS[i].bits;

      for (let b = 0; b < 3; b++) {
        const y = -(baseR + b * gap);
        ctx.fillStyle = isLit
          ? `rgba(150, 246, 188, ${0.84 + 0.16 * Math.sin(t * 4.5 + i)})`
          : 'rgba(212, 198, 168, 0.26)';
        if (isLit) {
          ctx.shadowColor = '#7cf0a8';
          ctx.shadowBlur = 12;
        } else {
          ctx.shadowBlur = 0;
        }
        if (bits[b] === 1) {
          ctx.fillRect(-barW / 2, y - barH / 2, barW, barH);
        } else {
          const half = barW * 0.41;
          ctx.fillRect(-barW / 2, y - barH / 2, half, barH);
          ctx.fillRect(barW / 2 - half, y - barH / 2, half, barH);
        }
      }
      ctx.restore();
    }

    // 中央水墨太极鱼
    const tr = R * 0.44;
    ctx.save();
    ctx.rotate(-rot * 0.42);
    ctx.beginPath();
    ctx.arc(0, 0, tr, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10, 15, 13, 0.88)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, tr, -Math.PI / 2, Math.PI / 2);
    ctx.arc(0, tr / 2, tr / 2, Math.PI / 2, -Math.PI / 2, true);
    ctx.arc(0, -tr / 2, tr / 2, Math.PI / 2, -Math.PI / 2, false);
    ctx.closePath();
    ctx.fillStyle = 'rgba(232, 224, 202, 0.84)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, -tr / 2, tr * 0.13, 0, Math.PI * 2);
    ctx.fillStyle = '#0d1512';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, tr / 2, tr * 0.13, 0, Math.PI * 2);
    ctx.fillStyle = '#f2ead6';
    ctx.fill();

    ctx.strokeStyle = 'rgba(222, 194, 128, 0.42)';
    ctx.lineWidth = Math.max(1, R * 0.01);
    ctx.beginPath();
    ctx.arc(0, 0, tr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  function drawLuminousSword(cx, cy, len, alpha, liftRatio, chargeRatio, t) {
    if (alpha <= 0.01) return;
    ctx.save();
    // 拔剑抬升：起初剑锋深插墨石缝中，随共鸣缓缓拔起，出鞘瞬间直冲云霄
    const yOff = len * (0.20 - liftRatio * 0.44 - vis.unveil * 0.85);
    const sx = (Math.random() - 0.5) * len * 0.016 * (drawShake + (isHoldingDraw ? 0.45 : 0));
    const sy = (Math.random() - 0.5) * len * 0.008 * drawShake;
    ctx.translate(cx + sx, cy + yOff + sy);
    ctx.globalAlpha = alpha;

    // 贯穿天地的极简光柱（剑意共鸣越强越炽盛）
    const pillarAlpha = 0.09 + chargeRatio * 0.34 + vis.unveil * 0.45;
    const pillarW = len * (0.08 + chargeRatio * 0.11);
    const pGrad = ctx.createLinearGradient(-pillarW, 0, pillarW, 0);
    pGrad.addColorStop(0, 'rgba(116, 232, 174, 0)');
    pGrad.addColorStop(0.5, `rgba(146, 246, 196, ${pillarAlpha})`);
    pGrad.addColorStop(1, 'rgba(116, 232, 174, 0)');
    ctx.fillStyle = pGrad;
    ctx.fillRect(-pillarW, -len * 1.4, pillarW * 2, len * 2.4);

    // 剑身核心辉光
    const glow = ctx.createRadialGradient(0, -len * 0.05, len * 0.02, 0, -len * 0.05, len * 0.48);
    glow.addColorStop(0, `rgba(166, 248, 206, ${0.28 + chargeRatio * 0.32})`);
    glow.addColorStop(0.55, `rgba(226, 194, 112, ${0.12 + chargeRatio * 0.14})`);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -len * 0.05, len * 0.48, 0, Math.PI * 2);
    ctx.fill();

    // 修长古剑剪影（锐利修长宋韵长剑，绝不粗笨）
    const bw = len * 0.036;
    const topY = -len * 0.46;
    const guardY = len * 0.22;

    // 左半刃（冷月白）
    ctx.beginPath();
    ctx.moveTo(0, topY);
    ctx.lineTo(-bw * 0.85, topY + len * 0.075);
    ctx.lineTo(-bw * 1.12, guardY);
    ctx.lineTo(0, guardY);
    ctx.closePath();
    const lg = ctx.createLinearGradient(0, topY, 0, guardY);
    lg.addColorStop(0, '#ffffff');
    lg.addColorStop(0.5, '#e8f4ec');
    lg.addColorStop(1, '#a9c4b6');
    ctx.fillStyle = lg;
    ctx.fill();

    // 右半刃（玄墨影）
    ctx.beginPath();
    ctx.moveTo(0, topY);
    ctx.lineTo(bw * 0.85, topY + len * 0.075);
    ctx.lineTo(bw * 1.12, guardY);
    ctx.lineTo(0, guardY);
    ctx.closePath();
    const rg = ctx.createLinearGradient(0, topY, 0, guardY);
    rg.addColorStop(0, '#dff2e8');
    rg.addColorStop(0.55, '#86a298');
    rg.addColorStop(1, '#3a4a44');
    ctx.fillStyle = rg;
    ctx.fill();

    // 剑脊灵纹（随拔剑共鸣由剑柄流向剑尖）
    ctx.strokeStyle = `rgba(176, 252, 212, ${0.55 + 0.45 * Math.sin(t * 5.2)})`;
    ctx.shadowColor = '#7cf0a8';
    ctx.shadowBlur = 10 + chargeRatio * 18;
    ctx.lineWidth = Math.max(1.2, len * 0.0055);
    ctx.beginPath();
    ctx.moveTo(0, guardY - len * 0.02);
    ctx.lineTo(0, guardY - (guardY - topY - len * 0.05) * (0.35 + 0.65 * Math.max(chargeRatio, 0.25)));
    ctx.stroke();
    ctx.shadowBlur = 0;

    // 剑格（引仙剑核心内丹槽）
    ctx.beginPath();
    ctx.moveTo(-bw * 3.4, guardY + len * 0.012);
    ctx.quadraticCurveTo(0, guardY - len * 0.042, bw * 3.4, guardY + len * 0.012);
    ctx.lineTo(bw * 2.1, guardY + len * 0.052);
    ctx.quadraticCurveTo(0, guardY + len * 0.02, -bw * 2.1, guardY + len * 0.052);
    ctx.closePath();
    ctx.fillStyle = '#c89e4c';
    ctx.fill();
    ctx.strokeStyle = '#f6dfa4';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 剑格碧玉心珠
    ctx.beginPath();
    ctx.arc(0, guardY + len * 0.012, bw * 0.92, 0, Math.PI * 2);
    ctx.fillStyle = '#7cf0a8';
    ctx.shadowColor = '#7cf0a8';
    ctx.shadowBlur = 12 + chargeRatio * 14;
    ctx.fill();
    ctx.shadowBlur = 0;

    // 剑柄与剑首
    ctx.fillStyle = '#241e18';
    ctx.fillRect(-bw * 0.62, guardY + len * 0.04, bw * 1.24, len * 0.145);
    ctx.beginPath();
    ctx.arc(0, guardY + len * 0.195, bw * 1.0, 0, Math.PI * 2);
    ctx.fillStyle = '#d4ab58';
    ctx.fill();

    // 剑身环绕流转气环（拔剑蓄力时收缩汇聚）
    if (chargeRatio > 0.04) {
      for (let k = 0; k < 2; k++) {
        const rr = len * (0.30 - chargeRatio * 0.14) * (1 + k * 0.32);
        ctx.save();
        ctx.translate(0, guardY * 0.2 - k * len * 0.16);
        ctx.scale(1, 0.28);
        ctx.strokeStyle = `rgba(154, 246, 198, ${(0.28 + chargeRatio * 0.5) * (1 - k * 0.3)})`;
        ctx.lineWidth = Math.max(1.2, len * 0.005);
        ctx.beginPath();
        ctx.arc(0, 0, rr, t * (2.6 + k) + k, t * (2.6 + k) + k + Math.PI * 1.35);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  function renderFrame(dt) {
    if (!ctx || !canvas) return;
    const W = root.innerWidth || 1280;
    const H = root.innerHeight || 720;
    const cx = W * 0.5;
    const cy = H * 0.5;
    const unit = Math.min(W, H);
    const t = totalTime;

    // 计算当前阶段各视觉层目标权重，全部平滑过渡（绝无生硬切图）
    const curBeat = BEATS[Math.min(beatIdx, BEATS.length - 1)];
    const phase = stage === 'story' ? (curBeat?.phase || 'void') : stage;

    const tgt = {
      crack: (phase === 'void') ? 0 : 1,
      fissure: (phase === 'void' || phase === 'crack') ? (phase === 'crack' ? 0.35 : 0) : 1,
      sword: (phase === 'sword' || phase === 'bagua' || phase === 'converge' || phase === 'draw' || phase === 'unveil') ? 1 : (phase === 'fissure' ? 0.22 : 0),
      bagua: (phase === 'bagua' || phase === 'converge' || phase === 'draw' || phase === 'unveil') ? 1 : (phase === 'sword' ? 0.32 : 0),
      beam: (phase === 'void') ? 0.18 : (phase === 'crack' ? 0.45 : 1),
      drawFocus: (phase === 'draw' || phase === 'unveil') ? 1 : 0,
      unveil: (phase === 'unveil') ? 1 : 0,
    };
    const rate = Math.min(1, dt * 1.85);
    vis.crack = lerp(vis.crack, tgt.crack, rate);
    vis.fissure = lerp(vis.fissure, tgt.fissure, rate);
    vis.sword = lerp(vis.sword, tgt.sword, rate);
    vis.bagua = lerp(vis.bagua, tgt.bagua, rate);
    vis.beam = lerp(vis.beam, tgt.beam, rate);
    vis.drawFocus = lerp(vis.drawFocus, tgt.drawFocus, rate);
    vis.unveil = lerp(vis.unveil, tgt.unveil, Math.min(1, dt * 3.2));

    // 1. 纯黑底幕 + 极微幽青呼吸光晕
    ctx.fillStyle = '#020303';
    ctx.fillRect(0, 0, W, H);

    const bgGlow = ctx.createRadialGradient(cx, cy * 0.96, unit * 0.02, cx, cy * 0.96, unit * 0.68);
    const auraStrength = 0.05 + vis.fissure * 0.07 + vis.bagua * 0.09 + drawProgress * 0.14;
    bgGlow.addColorStop(0, `rgba(26, 72, 56, ${auraStrength})`);
    bgGlow.addColorStop(0.55, `rgba(10, 20, 17, ${auraStrength * 0.55})`);
    bgGlow.addColorStop(1, 'rgba(2, 3, 3, 0)');
    ctx.fillStyle = bgGlow;
    ctx.fillRect(0, 0, W, H);

    // 2. 缓慢流淌的水墨云雾
    ctx.save();
    for (let i = 0; i < fogWisps.length; i++) {
      const f = fogWisps[i];
      f.x += f.spd * dt;
      if (f.x > 1.3) f.x = -0.3;
      if (f.x < -0.3) f.x = 1.3;
      const fx = f.x * W;
      const fy = f.y * H;
      const fg = ctx.createRadialGradient(fx, fy, 1, fx, fy, W * f.rx);
      fg.addColorStop(0, `rgba(42, 68, 58, ${f.a * (0.45 + vis.beam * 0.8)})`);
      fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.ellipse(fx, fy, W * f.rx, H * f.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 3. 斜射电影丁达尔体积光
    drawVolumetricBeams(W, H, t, vis.beam);

    // 4. 先天太极八卦宝盘（剑渊浮现，拔剑时逐一点亮八个卦位）
    const litCount = stage === 'draw' || stage === 'unveil'
      ? Math.max(1, Math.min(8, Math.ceil(drawProgress * 8)))
      : (phase === 'bagua' ? Math.min(8, Math.floor(beatElapsed * 2.4) + 1) : (phase === 'converge' ? 8 : 0));
    drawTaijiBagua(
      cx,
      cy + unit * 0.13,
      unit * (0.36 + vis.drawFocus * 0.04),
      t * (0.20 + drawProgress * 0.65),
      litCount,
      vis.bagua * (1 - vis.unveil * 0.45),
      t
    );

    // 5. 碎剑谷裂石光缝
    drawInkFissure(cx, cy, unit, t, vis.crack * (1 - vis.unveil * 0.6), vis.fissure);

    // 6. 光影引仙古剑（叙事时若隐若现，拔剑阶段聚焦中央随共鸣缓缓拔起）
    const swordLen = unit * (0.48 + vis.drawFocus * 0.12);
    const liftRatio = stage === 'story' ? 0.06 + Math.sin(t * 1.6) * 0.015 : drawProgress;
    drawLuminousSword(cx, cy - unit * 0.02, swordLen, vis.sword, liftRatio, drawProgress, t);

    // 7. 漂浮金砂与灵息微尘
    ctx.save();
    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      const speedMul = 1 + drawProgress * 2.6 + vis.unveil * 3.5;
      pt.x += pt.vx * dt * speedMul;
      pt.y += pt.vy * dt * speedMul;
      if (pt.y < -0.04) { pt.y = 1.04; pt.x = Math.random(); }
      if (pt.x < -0.04) pt.x = 1.04;
      if (pt.x > 1.04) pt.x = -0.04;
      ctx.globalAlpha = pt.a * (0.45 + 0.55 * Math.sin(t * 2.2 + pt.phase));
      ctx.fillStyle = pt.warm ? '#ebd08c' : '#9eeec2';
      ctx.beginPath();
      ctx.arc(pt.x * W, pt.y * H, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 8. 影院暗角 Vignette
    const vig = ctx.createRadialGradient(cx, cy, unit * 0.22, cx, cy, Math.max(W, H) * 0.68);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.78)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // 9. 出鞘瞬间的横向水墨斩芒 + 破幕白金闪光
    if (slashAlpha > 0.01) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.18);
      const sg = ctx.createLinearGradient(-W * 0.6, 0, W * 0.6, 0);
      sg.addColorStop(0, 'rgba(130, 245, 188, 0)');
      sg.addColorStop(0.5, `rgba(252, 255, 248, ${slashAlpha})`);
      sg.addColorStop(1, 'rgba(130, 245, 188, 0)');
      ctx.fillStyle = sg;
      ctx.fillRect(-W * 0.6, -unit * 0.018 * slashAlpha, W * 1.2, unit * 0.036 * slashAlpha);
      ctx.restore();
      slashAlpha = Math.max(0, slashAlpha - dt * 1.75);
    }

    if (flashAlpha > 0.005) {
      ctx.fillStyle = `rgba(238, 250, 240, ${flashAlpha})`;
      ctx.fillRect(0, 0, W, H);
      flashAlpha = Math.max(0, flashAlpha - dt * 1.35);
    }
  }

  function tick(ts) {
    if (!running) return;
    const dt = lastTs ? Math.min(0.05, Math.max(0.004, (ts - lastTs) / 1000)) : 0.016;
    lastTs = ts;
    totalTime += dt;

    if (stage === 'story') {
      beatElapsed += dt;
      const cur = BEATS[beatIdx];
      if (cur && beatElapsed >= cur.duration) {
        beatIdx += 1;
        beatElapsed = 0;
        if (beatIdx < BEATS.length) {
          showBeatChrome(BEATS[beatIdx]);
        } else if (wantSwordDraw) {
          // 叙事结束：零停顿、无按钮，自然渐变融进全屏拔剑！
          enterSwordDrawStage(false);
        } else {
          // 仅观看模式：直接丝滑消融回江湖
          completeDrawAndUnveil(false);
        }
      }
    } else if (stage === 'draw' && !drawCompleted) {
      drawShake = Math.max(0, drawShake - dt * 2.2);
      if (isHoldingDraw) {
        // 长按蓄力约 1.8 秒丝滑满格出鞘
        drawProgress = Math.min(1, drawProgress + dt * 0.56);
        drawShake = Math.max(drawShake, 0.3 + drawProgress * 0.7);
        updateDrawHud();
        if (drawProgress >= 1) {
          completeDrawAndUnveil(false);
        }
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
      if (stage === 'story' && wantSwordDraw) {
        enterSwordDrawStage(true);
      } else {
        completeDrawAndUnveil(true);
      }
    } else if (e.key === ' ' && stage === 'draw' && !drawCompleted) {
      e.preventDefault();
      e.stopPropagation();
      drawProgress = Math.min(1, drawProgress + 0.22);
      drawShake = Math.min(1, drawShake + 0.6);
      playCinemaSfx('pull');
      updateDrawHud();
      if (drawProgress >= 1) completeDrawAndUnveil(false);
    }
  }

  function play(opts = {}) {
    const el = ensureDom();
    onCompleteCb = typeof opts.onComplete === 'function' ? opts.onComplete : null;
    onSwordDrawnCb = typeof opts.onSwordDrawn === 'function' ? opts.onSwordDrawn : null;
    wantSwordDraw = opts.withSwordDraw !== false;

    stage = 'story';
    beatIdx = 0;
    beatElapsed = 0;
    totalTime = 0;
    lastTs = 0;
    drawProgress = 0;
    isHoldingDraw = false;
    drawCompleted = false;
    drawShake = 0;
    flashAlpha = 0;
    slashAlpha = 0;
    Object.keys(vis).forEach((k) => { vis[k] = 0; });
    initAtmosphere();

    el.classList.remove('is-visible', 'is-unveiling', 'is-dissolving');
    el.hidden = false;
    resizeCanvas();

    running = true;
    document.addEventListener('keydown', onKeyDown, true);
    requestAnimationFrame(() => {
      el.classList.add('is-visible');
      showBeatChrome(BEATS[0]);
    });
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(tick);
  }

  function finish(skipped = true) {
    if (!running) return;
    completeDrawAndUnveil(skipped);
  }

  root.InkIntroCinema = {
    __ver: 'sw212',
    play,
    finish,
    isPlaying: () => running,
  };
})(window);
