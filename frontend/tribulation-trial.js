/* ==========================================================================
   SwordIdle · 升仙台三阶交互渡劫引擎 (tribulation-trial.js)
   三阶 18-24 秒交互式渡劫试炼：
     第一阶 · 聚灵引阵（3 波递进缩圈时机格挡）
     第二阶 · 九霄雷劫（天雷格挡 + 心魔劫印点击/Q剑意斩魔双线试炼）
     第三阶 · 混沌终雷（天威 vs 剑意对波角力，连击与剑意爆发劈开劫云）
   导出：window.TribulationTrial = { runInteractive(opts), isActive(), abort() }
   ========================================================================== */
(function (root) {
  'use strict';

  const DEMON_CHARS = ['贪', '嗔', '痴', '妄', '惧', '煞'];
  const DEMON_SLOTS = [
    { x: 16, y: 26 },
    { x: 84, y: 26 },
    { x: 13, y: 52 },
    { x: 87, y: 52 },
    { x: 18, y: 76 },
    { x: 82, y: 76 },
  ];

  const Q_COOLDOWN_SEC = 5.0;
  const E_COOLDOWN_SEC = 6.0;
  const RING_R_START = 116;
  const RING_R_END = 34;
  const DEMON_FUSE_SEC = 3.8;
  const DEMON_CIRCUMFERENCE = 2 * Math.PI * 28; // r=28 in 62x62 svg

  let modalEl = null;
  let dom = null;
  let activeSession = null;

  function escHtml(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function computeGrade(score, survived) {
    if (!survived) return 'F';
    if (score >= 88) return 'S';
    if (score >= 72) return 'A';
    if (score >= 52) return 'B';
    return 'C';
  }

  function gradeBonusRate(grade) {
    if (grade === 'S') return 25;
    if (grade === 'A') return 16;
    if (grade === 'B') return 8;
    return 0;
  }

  /* ------------------------------------------------------------------------
     2D 暗墨雷云兜底画布（当 WebGL 不可用时自动启用的高对比水墨风暴背景）
     ------------------------------------------------------------------------ */
  function createFallback2D(canvasEl) {
    const ctx2d = canvasEl ? canvasEl.getContext('2d') : null;
    let rafId = 0;
    let running = false;
    let t = 0;
    let flash = 0;
    let parryGlow = 0;
    let clashRatio = 0;
    let clashVis = 0;
    let outcome = null; // null | 'success' | 'fail'
    const bolts = [];

    function resize() {
      if (!canvasEl) return;
      const dpr = Math.min(1.5, root.devicePixelRatio || 1);
      const w = Math.max(320, canvasEl.clientWidth || root.innerWidth || 460);
      const h = Math.max(480, canvasEl.clientHeight || root.innerHeight || 800);
      if (canvasEl.width !== Math.round(w * dpr) || canvasEl.height !== Math.round(h * dpr)) {
        canvasEl.width = Math.round(w * dpr);
        canvasEl.height = Math.round(h * dpr);
      }
      if (ctx2d) ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function spawnBolt(color) {
      if (!canvasEl) return;
      const w = canvasEl.clientWidth || 460;
      const h = canvasEl.clientHeight || 800;
      const sx = w * (0.28 + Math.random() * 0.44);
      const ex = w * (0.42 + Math.random() * 0.16);
      const ey = h * (0.46 + Math.random() * 0.16);
      const pts = [];
      const segs = 9;
      for (let i = 0; i <= segs; i++) {
        const f = i / segs;
        pts.push({
          x: sx + (ex - sx) * f + (i > 0 && i < segs ? (Math.random() - 0.5) * 68 : 0),
          y: f * ey,
        });
      }
      bolts.push({ pts, life: 1.0, color: color || '#d6b4ff' });
    }

    function tick() {
      if (!running || !ctx2d || !canvasEl) return;
      rafId = requestAnimationFrame(tick);
      t += 0.016;
      flash = Math.max(0, flash - 0.045);
      parryGlow = Math.max(0, parryGlow - 0.04);
      clashVis = Math.max(0, clashVis - 0.03);

      const w = canvasEl.clientWidth || 460;
      const h = canvasEl.clientHeight || 800;

      const grad = ctx2d.createLinearGradient(0, 0, 0, h);
      if (outcome === 'success') {
        grad.addColorStop(0, '#3e3722');
        grad.addColorStop(0.5, '#1d2d29');
        grad.addColorStop(1, '#101618');
      } else if (outcome === 'fail') {
        grad.addColorStop(0, '#1e0e12');
        grad.addColorStop(0.6, '#130b0e');
        grad.addColorStop(1, '#09070a');
      } else {
        grad.addColorStop(0, '#090b14');
        grad.addColorStop(0.5, '#141929');
        grad.addColorStop(1, '#0c0f17');
      }
      ctx2d.fillStyle = grad;
      ctx2d.fillRect(0, 0, w, h);

      // 翻涌暗云层
      ctx2d.save();
      for (let i = 0; i < 6; i++) {
        const cx = ((i * 0.22 + t * (0.015 + i * 0.004)) % 1.3 - 0.15) * w;
        const cy = h * (0.10 + (i % 3) * 0.08);
        const rx = w * (0.28 + (i % 2) * 0.12);
        const rg = ctx2d.createRadialGradient(cx, cy, 10, cx, cy, rx);
        rg.addColorStop(0, flash > 0.1 ? 'rgba(130, 104, 190, 0.28)' : 'rgba(26, 32, 52, 0.42)');
        rg.addColorStop(1, 'rgba(8, 10, 16, 0)');
        ctx2d.fillStyle = rg;
        ctx2d.fillRect(cx - rx, cy - rx * 0.5, rx * 2, rx);
      }
      ctx2d.restore();

      if (parryGlow > 0.02) {
        const pr = ctx2d.createRadialGradient(w * 0.5, h * 0.48, 24, w * 0.5, h * 0.48, Math.min(w, h) * 0.42);
        pr.addColorStop(0, `rgba(130, 244, 206, ${parryGlow * 0.34})`);
        pr.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx2d.fillStyle = pr;
        ctx2d.fillRect(0, 0, w, h);
      }

      if (clashVis > 0.02) {
        const cy = h * (0.76 - clashRatio * 0.52);
        ctx2d.fillStyle = `rgba(176, 114, 255, ${clashVis * 0.38})`;
        ctx2d.fillRect(w * 0.5 - 18, 0, 36, cy);
        ctx2d.fillStyle = `rgba(114, 238, 196, ${clashVis * 0.42})`;
        ctx2d.fillRect(w * 0.5 - 16, cy, 32, h - cy);
      }

      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i];
        b.life -= 0.06;
        if (b.life <= 0) {
          bolts.splice(i, 1);
          continue;
        }
        ctx2d.save();
        ctx2d.globalAlpha = b.life;
        ctx2d.strokeStyle = b.color;
        ctx2d.lineWidth = 6;
        ctx2d.beginPath();
        b.pts.forEach((p, idx) => (idx === 0 ? ctx2d.moveTo(p.x, p.y) : ctx2d.lineTo(p.x, p.y)));
        ctx2d.stroke();
        ctx2d.strokeStyle = '#fffdf2';
        ctx2d.lineWidth = 2.2;
        ctx2d.stroke();
        ctx2d.restore();
      }

      if (flash > 0.02) {
        ctx2d.fillStyle = `rgba(232, 218, 255, ${flash * 0.24})`;
        ctx2d.fillRect(0, 0, w, h);
      }
    }

    return {
      start() {
        if (!ctx2d) return;
        outcome = null;
        flash = 0;
        parryGlow = 0;
        clashVis = 0;
        bolts.length = 0;
        resize();
        running = true;
        if (!rafId) rafId = requestAnimationFrame(tick);
      },
      resize,
      strike(isFinal) {
        flash = isFinal ? 1.0 : 0.72;
        spawnBolt(isFinal ? '#ffd666' : '#c48cff');
        if (isFinal) spawnBolt('#7ee8c4');
      },
      parry(perfect) {
        parryGlow = perfect ? 1.0 : 0.65;
      },
      clash(r) {
        clashRatio = r;
        clashVis = 1.0;
        if (Math.random() < 0.22) spawnBolt('#c892ff');
      },
      finish(ok) {
        outcome = ok ? 'success' : 'fail';
        flash = ok ? 0.8 : 0.45;
      },
      stop() {
        running = false;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        bolts.length = 0;
      },
    };
  }

  /* ------------------------------------------------------------------------
     动态挂载单实例全屏演武覆层 (#trib-trial-modal)
     ------------------------------------------------------------------------ */
  function ensureMounted() {
    if (modalEl && dom) return dom;

    modalEl = document.getElementById('trib-trial-modal');
    if (!modalEl) {
      modalEl = document.createElement('div');
      modalEl.id = 'trib-trial-modal';
      modalEl.hidden = true;
      modalEl.setAttribute('role', 'dialog');
      modalEl.setAttribute('aria-modal', 'true');
      modalEl.setAttribute('aria-label', '升仙台渡劫试炼');
      modalEl.innerHTML = `
        <canvas id="trib-trial-fallback-canvas"></canvas>
        <canvas id="trib-trial-canvas"></canvas>
        <div class="tt-scrim"></div>
        <div class="tt-stage" id="tt-stage">
          <header class="tt-header">
            <div class="tt-header-main">
              <div class="tt-pill-row">
                <span class="tt-phase-pill" id="tt-phase-pill">第一阶 · 聚灵引阵</span>
                <span class="tt-rate-chip" id="tt-rate-chip">基础成率 75%</span>
                <button type="button" class="tt-exit" hidden>退出试演</button>
                <span class="tt-pill-buff" id="tt-pill-buff" hidden>护体金丹加持 · 减伤 30%</span>
              </div>
              <div class="tt-title-row">
                <h2 class="tt-title" id="tt-title">九霄雷劫</h2>
                <p class="tt-sub" id="tt-sub">筑基境 → 凝丹境</p>
              </div>
            </div>
            <div class="tt-grade-box">
              <div class="tt-grade-stamp grade-C" id="tt-grade-stamp">
                <span class="tt-grade-char" id="tt-grade-char">C</span>
              </div>
              <div class="tt-meta-col">
                <span class="tt-score-txt" id="tt-score-txt">0 分</span>
                <span class="tt-time-txt" id="tt-time-txt">0.0s</span>
              </div>
            </div>
          </header>

          <div class="tt-phase-track">
            <div class="tt-phase-seg is-p1"><div class="tt-phase-seg-fill" id="tt-seg-1"></div></div>
            <div class="tt-phase-seg is-p2"><div class="tt-phase-seg-fill" id="tt-seg-2"></div></div>
            <div class="tt-phase-seg is-p3"><div class="tt-phase-seg-fill" id="tt-seg-3"></div></div>
          </div>

          <section class="tt-qi-wrap" id="tt-qi-wrap">
            <div class="tt-qi-head">
              <span class="tt-qi-label">护体真元 <span class="tt-qi-val" id="tt-qi-val">100 / 100</span></span>
              <span class="tt-qi-stats" id="tt-qi-stats">完美格挡 ×0 · 斩魔 ×0</span>
            </div>
            <div class="tt-qi-bar">
              <div class="tt-qi-fill" id="tt-qi-fill"></div>
            </div>
          </section>

          <main class="tt-arena" id="tt-arena">
            <div class="tt-hint" id="tt-hint">待金环缩入朱砂判定带，按 [Space] 或点「凝罡格挡」</div>

            <div class="tt-ring-stage" id="tt-ring-stage">
              <svg class="tt-ring-svg" viewBox="0 0 248 248" aria-hidden="true">
                <!-- 外圈引导轨道 -->
                <circle cx="124" cy="124" r="116" fill="none" stroke="rgba(216, 186, 126, 0.22)" stroke-width="2" stroke-dasharray="6 6"></circle>
                <!-- 稳妥判定带 (0.64..0.94 -> r: 63.5..38.9) -->
                <circle cx="124" cy="124" r="51.2" fill="none" stroke="rgba(198, 72, 54, 0.26)" stroke-width="24.6"></circle>
                <circle cx="124" cy="124" r="63.5" fill="none" stroke="rgba(224, 102, 82, 0.65)" stroke-width="1.6" stroke-dasharray="4 4"></circle>
                <!-- 完美黄金判定带 (0.75..0.89 -> r: 54.5..43.0) -->
                <circle cx="124" cy="124" r="48.8" fill="none" stroke="rgba(246, 208, 104, 0.34)" stroke-width="11.5"></circle>
                <circle cx="124" cy="124" r="54.5" fill="none" stroke="#f5d272" stroke-width="1.8"></circle>
                <circle cx="124" cy="124" r="43.0" fill="none" stroke="#82f4ce" stroke-width="1.6"></circle>
                <!-- 动态收缩天雷时机环 -->
                <circle id="tt-timing-ring-glow" cx="124" cy="124" r="116" fill="none" stroke="rgba(242, 194, 88, 0.42)" stroke-width="9" opacity="0"></circle>
                <circle id="tt-timing-ring" cx="124" cy="124" r="116" fill="none" stroke="#ffe188" stroke-width="4" opacity="0"></circle>
              </svg>
              <div class="tt-parry-wave" id="tt-parry-wave"></div>
              <div class="tt-medallion" id="tt-medallion">
                <svg class="tt-medallion-icon" viewBox="0 0 64 64" aria-hidden="true">
                  <path d="M32 5 L38 22 L35 44 L32 48 L29 44 L26 22 Z" fill="#f2f6ee" stroke="#2a6858" stroke-width="2"></path>
                  <path d="M32 8 L32 45" stroke="#d4aa4c" stroke-width="1.6"></path>
                  <path d="M18 44 Q32 39 46 44 L44 48 Q32 44 20 48 Z" fill="#d8ad4e" stroke="#3c280c" stroke-width="1.5"></path>
                  <rect x="29.5" y="47" width="5" height="9" rx="1" fill="#7c281f"></rect>
                  <circle cx="32" cy="58" r="3" fill="#f0ca68"></circle>
                </svg>
                <span class="tt-medallion-tag" id="tt-medallion-tag">凝罡</span>
              </div>
            </div>

            <div class="tt-wave-counter" id="tt-wave-counter">第 1 / 3 波引雷</div>
            <div class="tt-demons-layer" id="tt-demons-layer"></div>
            <div class="tt-sweep-flash" id="tt-sweep-flash"></div>

            <div class="tt-clash-stage" id="tt-clash-stage" hidden>
              <div class="tt-clash-top-row">
                <span class="tt-clash-heaven-lbl">混沌天威</span>
                <span class="tt-clash-timer" id="tt-clash-timer">剩余 7.5s</span>
                <span class="tt-clash-sword-lbl">本命剑意</span>
              </div>
              <div class="tt-clash-beam-box" id="tt-clash-beam-box">
                <div class="tt-beam-heaven" id="tt-beam-heaven" style="height: 54%;"></div>
                <div class="tt-beam-sword" id="tt-beam-sword" style="height: 46%;"></div>
                <div class="tt-beam-core" id="tt-beam-core" style="top: 54%;"></div>
                <span class="tt-clash-tap-tip">疾点屏幕 / [Space] 推升剑意 · [Q] 剑意爆发</span>
              </div>
              <div class="tt-clash-meter-wrap">
                <div class="tt-clash-meter-bar">
                  <div class="tt-clash-meter-fill" id="tt-clash-fill"></div>
                  <div class="tt-clash-threshold" title="65% 抗雷生死线"></div>
                  <div class="tt-clash-meter-txt">
                    <span id="tt-clash-pct-txt">剑意 46%</span>
                    <span>65% 稳守 · 100% 破云</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="tt-floats" id="tt-floats"></div>

            <div class="tt-phase-banner" id="tt-phase-banner">
              <span class="tt-banner-kicker" id="tt-banner-kicker">升仙台 · 第一阶</span>
              <div class="tt-banner-title" id="tt-banner-title">聚灵引阵</div>
              <div class="tt-banner-desc" id="tt-banner-desc">待金环缩入黄金朱砂判定带时凝罡格挡</div>
            </div>
          </main>

          <footer class="tt-deck" id="tt-deck">
            <button type="button" class="tt-btn tt-btn-primary" id="tt-btn-parry">
              <span class="tt-btn-top"><span class="tt-kbd">Space</span><span id="tt-btn-parry-lbl">凝罡格挡</span></span>
              <span class="tt-btn-sub" id="tt-btn-parry-sub">黄金带完美格挡 +6真元</span>
            </button>
            <button type="button" class="tt-btn tt-btn-sweep" id="tt-btn-sweep">
              <div class="tt-btn-cd" id="tt-cd-q"></div>
              <span class="tt-btn-top"><span class="tt-kbd">Q</span><span id="tt-btn-q-lbl">剑意斩魔</span></span>
              <span class="tt-btn-sub" id="tt-btn-q-sub">清扫全屏心魔 · 5s</span>
            </button>
            <button type="button" class="tt-btn tt-btn-heal" id="tt-btn-heal">
              <div class="tt-btn-cd" id="tt-cd-e"></div>
              <span class="tt-btn-top"><span class="tt-kbd">E</span><span>调息回元</span></span>
              <span class="tt-btn-sub" id="tt-btn-e-sub">恢复 +20 真元 · 6s</span>
            </button>
          </footer>
        </div>

        <div class="tt-settlement-wrap" id="tt-settlement-wrap" hidden>
          <div class="tt-settlement-card" id="tt-settlement-card"></div>
        </div>
      `;
      document.body.appendChild(modalEl);
    }

    const q = (sel) => modalEl.querySelector(sel);
    dom = {
      modal: modalEl,
      webglCanvas: q('#trib-trial-canvas'),
      fallbackCanvas: q('#trib-trial-fallback-canvas'),
      stage: q('#tt-stage'),
      phasePill: q('#tt-phase-pill'),
      rateChip: q('#tt-rate-chip'),
      pillBuff: q('#tt-pill-buff'),
      title: q('#tt-title'),
      sub: q('#tt-sub'),
      gradeStamp: q('#tt-grade-stamp'),
      gradeChar: q('#tt-grade-char'),
      scoreTxt: q('#tt-score-txt'),
      timeTxt: q('#tt-time-txt'),
      seg1: q('#tt-seg-1'),
      seg2: q('#tt-seg-2'),
      seg3: q('#tt-seg-3'),
      qiWrap: q('#tt-qi-wrap'),
      qiVal: q('#tt-qi-val'),
      qiStats: q('#tt-qi-stats'),
      qiFill: q('#tt-qi-fill'),
      arena: q('#tt-arena'),
      hint: q('#tt-hint'),
      ringStage: q('#tt-ring-stage'),
      timingRing: q('#tt-timing-ring'),
      timingRingGlow: q('#tt-timing-ring-glow'),
      parryWave: q('#tt-parry-wave'),
      medallion: q('#tt-medallion'),
      medallionTag: q('#tt-medallion-tag'),
      waveCounter: q('#tt-wave-counter'),
      demonsLayer: q('#tt-demons-layer'),
      sweepFlash: q('#tt-sweep-flash'),
      clashStage: q('#tt-clash-stage'),
      clashTimer: q('#tt-clash-timer'),
      beamHeaven: q('#tt-beam-heaven'),
      beamSword: q('#tt-beam-sword'),
      beamCore: q('#tt-beam-core'),
      clashFill: q('#tt-clash-fill'),
      clashPctTxt: q('#tt-clash-pct-txt'),
      floats: q('#tt-floats'),
      phaseBanner: q('#tt-phase-banner'),
      bannerKicker: q('#tt-banner-kicker'),
      bannerTitle: q('#tt-banner-title'),
      bannerDesc: q('#tt-banner-desc'),
      deck: q('#tt-deck'),
      btnParry: q('#tt-btn-parry'),
      btnParryLbl: q('#tt-btn-parry-lbl'),
      btnParrySub: q('#tt-btn-parry-sub'),
      btnSweep: q('#tt-btn-sweep'),
      btnQLbl: q('#tt-btn-q-lbl'),
      btnQSub: q('#tt-btn-q-sub'),
      cdQ: q('#tt-cd-q'),
      btnHeal: q('#tt-btn-heal'),
      btnESub: q('#tt-btn-e-sub'),
      cdE: q('#tt-cd-e'),
      settlementWrap: q('#tt-settlement-wrap'),
      settlementCard: q('#tt-settlement-card'),
      fallback2d: createFallback2D(q('#trib-trial-fallback-canvas')),
    };

    // 绑定固定 DOM 交互事件（派发给当前 activeSession）
    dom.btnParry.addEventListener('click', (e) => {
      e.preventDefault();
      if (activeSession) activeSession.onPrimaryAction();
    });
    dom.ringStage.addEventListener('click', (e) => {
      e.preventDefault();
      if (activeSession && (activeSession.phase === 1 || activeSession.phase === 2)) {
        activeSession.onPrimaryAction();
      }
    });
    dom.clashStage.addEventListener('click', (e) => {
      e.preventDefault();
      if (activeSession && activeSession.phase === 3) {
        activeSession.onPrimaryAction();
      }
    });
    dom.btnSweep.addEventListener('click', (e) => {
      e.preventDefault();
      if (activeSession) activeSession.onQAction();
    });
    dom.btnHeal.addEventListener('click', (e) => {
      e.preventDefault();
      if (activeSession) activeSession.onEAction();
    });

    return dom;
  }

  /* ------------------------------------------------------------------------
     单次三阶交互试炼控制器
     ------------------------------------------------------------------------ */
  function createSession(opts, resolvePromise) {
    const d = ensureMounted();
    const bolts = Math.max(3, Math.min(9, Number(opts.bolts || 4)));
    const p1Waves = [1.80, 1.64, 1.50];
    const p2WaveCount = opts.field ? bolts : (bolts >= 6 ? 5 : 4);
    const p2Waves = [];
    for (let i = 0; i < p2WaveCount; i++) {
      p2Waves.push(Math.max(1.48, 1.78 - i * 0.06));
    }
    const p2DemonTotal = bolts >= 6 ? 6 : 5;
    const hasProtection = Boolean(opts.useJindan || opts.useElixir);
    const dmgReduction = hasProtection ? 0.30 : 0.0;

    let useWebGL = false;
    let rafId = 0;
    let lastTs = 0;
    let ended = false;
    let settling = false;
    let aborted = false;
    let closed = false;
    let keyHandler = null;
    let resizeHandler = null;
    const timers = new Set();

    const s = {
      phase: 0, // 0: intro, 1: p1, 2: p2, 3: p3, 4: settled
      inTransition: true,
      transitionLeft: 0.78,
      nextPhaseAfterTrans: 1,
      elapsed: 0,
      qi: 100,
      score: 0,
      perfects: 0,
      goods: 0,
      misses: 0,
      demonsCleared: 0,
      qCd: 0,
      eCd: 0,
      lastSpaceMs: 0,
      // Timing ring wave state
      waveIdx: 0,
      waveList: p1Waves,
      waveActive: false,
      waveElapsed: 0,
      waveDur: 1.80,
      waveResolved: false,
      interWaveWait: 0,
      strikeSeq: 0,
      // Heart-demon state (Phase 2)
      demonsSpawned: 0,
      demonSpawnCd: 0.65,
      demons: [],
      demonIdSeq: 1,
      // Phase 3 clash state
      clashPct: 46,
      clashTimeLeft: 7.5,
      clashMaxTime: 7.5,
      clashPulseCd: 0,
      // Final result
      tribResult: null,
    };

    function addTimer(fn, ms) {
      const id = setTimeout(() => {
        timers.delete(id);
        if (!aborted && !closed) fn();
      }, ms);
      timers.add(id);
      return id;
    }

    function clearAllTimers() {
      timers.forEach((id) => clearTimeout(id));
      timers.clear();
    }

    function triggerShake() {
      d.stage.classList.remove('is-shake');
      void d.stage.offsetWidth;
      d.stage.classList.add('is-shake');
    }

    function triggerParryKick() {
      d.stage.classList.remove('is-parry-pulse');
      void d.stage.offsetWidth;
      d.stage.classList.add('is-parry-pulse');
    }

    function flashQiWrap(cls) {
      d.qiWrap.classList.remove('is-hit', 'is-heal');
      void d.qiWrap.offsetWidth;
      d.qiWrap.classList.add(cls);
      addTimer(() => d.qiWrap.classList.remove(cls), 260);
    }

    function flashMedallion(cls, ms = 220) {
      d.medallion.classList.remove('is-perfect', 'is-hurt');
      void d.medallion.offsetWidth;
      d.medallion.classList.add(cls);
      addTimer(() => d.medallion.classList.remove(cls), ms);
    }

    function triggerParryWave(isPerfect) {
      d.parryWave.classList.remove('is-burst', 'is-perfect-burst');
      void d.parryWave.offsetWidth;
      d.parryWave.classList.add(isPerfect ? 'is-perfect-burst' : 'is-burst');
    }

    function triggerSweepFlash() {
      d.sweepFlash.classList.remove('is-active');
      void d.sweepFlash.offsetWidth;
      d.sweepFlash.classList.add('is-active');
    }

    function spawnFloat(text, toneClass, leftPct = 50, topPct = 42) {
      const el = document.createElement('div');
      el.className = `tt-float-msg ${toneClass || ''}`;
      el.textContent = text;
      el.style.left = `${leftPct}%`;
      el.style.top = `${topPct}%`;
      d.floats.appendChild(el);
      addTimer(() => {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 860);
    }

    function spawnShatterBurst(leftPct, topPct) {
      const b = document.createElement('div');
      b.className = 'tt-shatter-burst';
      b.style.left = `${leftPct}%`;
      b.style.top = `${topPct}%`;
      d.demonsLayer.appendChild(b);
      addTimer(() => {
        if (b.parentNode) b.parentNode.removeChild(b);
      }, 420);
    }

    function showBanner(kicker, title, desc, durationSec, nextPhase) {
      s.inTransition = true;
      s.transitionLeft = durationSec;
      s.nextPhaseAfterTrans = nextPhase;
      d.bannerKicker.textContent = kicker;
      d.bannerTitle.textContent = title;
      d.bannerDesc.textContent = desc;
      d.phaseBanner.classList.add('is-show');
    }

    function hideBanner() {
      d.phaseBanner.classList.remove('is-show');
    }

    function updateTelemetryUI() {
      const qiRound = Math.max(0, Math.min(100, Math.round(s.qi)));
      d.qiVal.textContent = `${qiRound} / 100`;
      d.qiFill.style.width = `${qiRound}%`;
      d.qiFill.classList.toggle('is-warn', qiRound <= 50 && qiRound > 25);
      d.qiFill.classList.toggle('is-danger', qiRound <= 25);
      d.qiStats.textContent = `完美格挡 ×${s.perfects} · 斩魔 ×${s.demonsCleared}`;

      const sc = Math.max(0, Math.min(100, Math.round(s.score)));
      const gr = computeGrade(sc, s.qi > 0);
      d.gradeChar.textContent = gr;
      d.gradeStamp.className = `tt-grade-stamp grade-${gr}`;
      d.scoreTxt.textContent = `${sc} 分`;
      d.timeTxt.textContent = `${s.elapsed.toFixed(1)}s`;

      // Cooldown overlays
      const qPct = Math.max(0, Math.min(100, (s.qCd / Q_COOLDOWN_SEC) * 100));
      d.cdQ.style.width = `${qPct}%`;
      d.btnSweep.disabled = s.qCd > 0.05 || s.phase === 1 || s.inTransition || ended;
      if (s.qCd > 0.05) {
        d.btnQSub.textContent = `冷却 ${s.qCd.toFixed(1)}s`;
      } else if (s.phase === 3) {
        d.btnQSub.textContent = '爆发推升 +18% · 5s';
      } else if (s.phase === 2) {
        d.btnQSub.textContent = `斩灭全屏心魔 (${s.demons.length})`;
      } else {
        d.btnQSub.textContent = '第二阶开启斩魔';
      }

      const ePct = Math.max(0, Math.min(100, (s.eCd / E_COOLDOWN_SEC) * 100));
      d.cdE.style.width = `${ePct}%`;
      d.btnHeal.disabled = s.eCd > 0.05 || s.inTransition || ended;
      d.btnESub.textContent = s.eCd > 0.05 ? `冷却 ${s.eCd.toFixed(1)}s` : '恢复 +20 真元 · 6s';

      d.btnParry.disabled = s.inTransition || ended;

      // Phase progress segments
      if (s.phase === 1) {
        const wProg = s.waveActive ? Math.min(1, s.waveElapsed / s.waveDur) : 0;
        const pct1 = Math.min(100, ((s.waveIdx + wProg) / p1Waves.length) * 100);
        d.seg1.style.width = `${pct1}%`;
        d.seg2.style.width = '0%';
        d.seg3.style.width = '0%';
      } else if (s.phase === 2) {
        d.seg1.style.width = '100%';
        const wProg = s.waveActive ? Math.min(1, s.waveElapsed / s.waveDur) : 0;
        const pct2 = Math.min(100, ((s.waveIdx + wProg) / p2Waves.length) * 100);
        d.seg2.style.width = `${pct2}%`;
        d.seg3.style.width = '0%';
      } else if (s.phase === 3) {
        d.seg1.style.width = '100%';
        d.seg2.style.width = '100%';
        const pct3 = Math.min(100, Math.max(0, ((s.clashMaxTime - s.clashTimeLeft) / s.clashMaxTime) * 100));
        d.seg3.style.width = `${pct3}%`;
      }
    }

    function applyScore(delta) {
      s.score = Math.max(0, Math.min(100, s.score + delta));
    }

    function applyQiDamage(rawAmt, reasonText) {
      const dmg = Math.max(1, Math.round(rawAmt * (1 - dmgReduction)));
      s.qi = Math.max(0, s.qi - dmg);
      flashQiWrap('is-hit');
      triggerShake();
      if (reasonText) {
        spawnFloat(`${reasonText} -${dmg}`, 'is-hurt', 50, 36);
      }
      updateTelemetryUI();
      if (s.qi <= 0 && !ended) {
        finishTrial(false, '护体真元溃散，未能抗过天劫！');
      }
      return dmg;
    }

    function fireVisualThunder(isFinal) {
      s.strikeSeq += 1;
      if (opts.field) {
        opts.field.strike(false);
      } else if (useWebGL) {
        root.WebGLCeremonies?.strikeTribulation?.(s.strikeSeq - 1, bolts + 3, Boolean(isFinal));
      } else {
        d.fallback2d.strike(Boolean(isFinal));
      }
      try { opts.onThunderSound?.(); } catch (_e) {}
    }

    function fireVisualParry(isPerfect) {
      if (useWebGL) {
        root.WebGLCeremonies?.pulseTribulationParry?.(Boolean(isPerfect));
      } else if (!opts.field) {
        d.fallback2d.parry(Boolean(isPerfect));
      }
      try { opts.onParrySound?.(Boolean(isPerfect)); } catch (_e) {}
    }

    function clearAllDemons() {
      while (s.demons.length) {
        const dm = s.demons.pop();
        if (dm.el && dm.el.parentNode) dm.el.parentNode.removeChild(dm.el);
      }
    }

    function spawnDemonSeal() {
      const occupied = new Set(s.demons.map((dm) => dm.slotIdx));
      const freeIndices = [];
      for (let i = 0; i < DEMON_SLOTS.length; i++) {
        if (!occupied.has(i)) freeIndices.push(i);
      }
      if (!freeIndices.length) return false;
      const slotIdx = freeIndices[Math.floor(Math.random() * freeIndices.length)];
      const anchor = DEMON_SLOTS[slotIdx];
      const jitterX = (Math.random() - 0.5) * 4;
      const jitterY = (Math.random() - 0.5) * 4;
      const xPct = Math.max(11, Math.min(89, anchor.x + jitterX));
      const yPct = Math.max(20, Math.min(80, anchor.y + jitterY));
      const char = DEMON_CHARS[(s.demonsSpawned + Math.floor(Math.random() * 2)) % DEMON_CHARS.length];
      const id = s.demonIdSeq++;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tt-demon-seal';
      btn.style.left = `${xPct}%`;
      btn.style.top = `${yPct}%`;
      btn.setAttribute('aria-label', `斩灭心魔 ${char}`);
      btn.innerHTML = `
        <span class="tt-demon-bg"></span>
        <svg class="tt-demon-ring" viewBox="0 0 62 62" aria-hidden="true">
          <circle cx="31" cy="31" r="28" fill="none" stroke="rgba(255, 198, 178, 0.24)" stroke-width="3"></circle>
          <circle class="tt-demon-ring-fg" cx="31" cy="31" r="28" fill="none" stroke="#ff7a5c" stroke-width="3.2"
            stroke-dasharray="${DEMON_CIRCUMFERENCE.toFixed(1)}" stroke-dashoffset="0"></circle>
        </svg>
        <span class="tt-demon-char">${char}</span>
        <span class="tt-demon-sub">心魔</span>
      `;

      const demonObj = {
        id,
        slotIdx,
        char,
        xPct,
        yPct,
        fuseLeft: DEMON_FUSE_SEC,
        el: btn,
        ringFg: btn.querySelector('.tt-demon-ring-fg'),
      };

      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        shatterDemon(demonObj.id, false);
      });

      d.demonsLayer.appendChild(btn);
      s.demons.push(demonObj);
      s.demonsSpawned += 1;
      return true;
    }

    function shatterDemon(demonId, fromSweep) {
      if (ended || aborted) return false;
      const idx = s.demons.findIndex((dm) => dm.id === demonId);
      if (idx === -1) return false;
      const dm = s.demons.splice(idx, 1)[0];
      if (dm.el && dm.el.parentNode) dm.el.parentNode.removeChild(dm.el);

      s.demonsCleared += 1;
      applyScore(8);
      spawnShatterBurst(dm.xPct, dm.yPct);
      spawnFloat(fromSweep ? `剑意斩「${dm.char}」 +8` : `斩魔「${dm.char}」 +8`, 'is-demon', dm.xPct, Math.max(20, dm.yPct - 6));

      if (useWebGL) {
        const nx = (dm.xPct - 50) / 50;
        const ny = (50 - dm.yPct) / 50;
        root.WebGLCeremonies?.pulseTribulationShatter?.(nx, ny);
      }
      if (!fromSweep) {
        try { opts.onShatterSound?.(); } catch (_e) {}
      }
      updateTelemetryUI();
      return true;
    }

    /* ----------------------------------------------------------------------
       阶段进入与状态切换
       ---------------------------------------------------------------------- */
    function enterPhase(phaseNum) {
      s.phase = phaseNum;
      s.inTransition = false;
      hideBanner();

      if (phaseNum === 1) {
        d.phasePill.textContent = '第一阶 · 聚灵引阵';
        d.phasePill.className = 'tt-phase-pill';
        d.hint.textContent = '待金环缩入黄金/朱砂判定带，按 [Space] 或点击「凝罡格挡」';
        d.ringStage.hidden = false;
        d.waveCounter.hidden = false;
        d.clashStage.hidden = true;
        d.btnParry.classList.remove('is-clash-mode');
        d.btnParryLbl.textContent = '凝罡格挡';
        d.btnParrySub.textContent = '黄金带完美格挡 +6真元';
        d.btnQLbl.textContent = '剑意斩魔';
        s.waveList = p1Waves;
        s.waveIdx = 0;
        startNextWave();
      } else if (phaseNum === 2) {
        d.phasePill.textContent = '第二阶 · 九霄雷劫';
        d.phasePill.className = 'tt-phase-pill is-p2';
        d.hint.textContent = '雷心双劫！[Space] 格挡天雷 · 点击心魔印或 [Q] 剑意斩魔';
        d.ringStage.hidden = false;
        d.waveCounter.hidden = false;
        d.clashStage.hidden = true;
        d.btnParry.classList.remove('is-clash-mode');
        d.btnParryLbl.textContent = '凝罡格挡';
        d.btnParrySub.textContent = '抵御九霄天雷劈落';
        d.btnQLbl.textContent = '剑意斩魔';
        s.waveList = p2Waves;
        s.waveIdx = 0;
        s.demonsSpawned = 0;
        s.demonSpawnCd = 0.45;
        s.qCd = 0;
        startNextWave();
      } else if (phaseNum === 3) {
        clearAllDemons();
        d.phasePill.textContent = '第三阶 · 混沌终雷';
        d.phasePill.className = 'tt-phase-pill is-p3';
        d.hint.textContent = '混沌终雷压顶！疾按 [Space]「万剑抗雷」+ [Q] 剑意爆发冲破天威！';
        d.ringStage.hidden = true;
        d.waveCounter.hidden = true;
        d.clashStage.hidden = false;
        d.timingRing.setAttribute('opacity', '0');
        d.timingRingGlow.setAttribute('opacity', '0');
        d.btnParry.classList.add('is-clash-mode');
        d.btnParryLbl.textContent = '万剑抗雷 · 连击!';
        d.btnParrySub.textContent = '每次推升 +6.5% · 达100%破云';
        d.btnQLbl.textContent = '剑意爆发';
        s.clashPct = 46;
        s.clashTimeLeft = 7.5;
        s.clashPulseCd = 0;
        s.qCd = Math.min(s.qCd, 1.2);
        fireVisualThunder(true);
        syncClashUI();
      }
      updateTelemetryUI();
    }

    function startNextWave() {
      if (s.waveIdx >= s.waveList.length) {
        s.waveActive = false;
        d.timingRing.setAttribute('opacity', '0');
        d.timingRingGlow.setAttribute('opacity', '0');
        d.medallion.classList.remove('is-sweet');

        if (s.phase === 1) {
          showBanner(
            '升仙台 · 第二阶',
            '九霄雷劫 · 雷心双劫',
            '天雷持续劈落，同时心魔劫印现世——点击心魔或按 [Q] 剑意斩魔！',
            0.90,
            2
          );
        } else if (s.phase === 2) {
          clearAllDemons();
          showBanner(
            '升仙台 · 第三阶',
            '混沌终雷 · 万剑抗雷',
            '终极劫雷倾泻而下！疾点 [Space] 推升剑意并择机 [Q] 爆发，冲破 100% 劫云！',
            0.90,
            3
          );
        }
        return;
      }

      s.waveActive = true;
      s.waveResolved = false;
      s.waveElapsed = 0;
      s.waveDur = s.waveList[s.waveIdx];
      s.interWaveWait = 0;
      const phaseLabel = s.phase === 1 ? '引阵淬罡' : '九霄天雷';
      d.waveCounter.textContent = `${phaseLabel} · 第 ${s.waveIdx + 1} / ${s.waveList.length} 波`;
      d.timingRing.setAttribute('opacity', '1');
      d.timingRingGlow.setAttribute('opacity', '1');
    }

    function syncClashUI() {
      const pct = Math.max(0, Math.min(100, s.clashPct));
      const heavenH = Math.max(4, Math.min(96, 100 - pct));
      const swordH = Math.max(4, Math.min(96, pct));
      d.beamHeaven.style.height = `${heavenH}%`;
      d.beamSword.style.height = `${swordH}%`;
      d.beamCore.style.top = `${heavenH}%`;
      d.clashFill.style.width = `${pct}%`;
      d.clashPctTxt.textContent = `剑意 ${Math.round(pct)}%`;
      d.clashTimer.textContent = `剩余 ${Math.max(0, s.clashTimeLeft).toFixed(1)}s`;
    }

    /* ----------------------------------------------------------------------
       玩家交互动作处理 (Space / Q / E)
       ---------------------------------------------------------------------- */
    function onPrimaryAction() {
      if (ended || aborted || s.inTransition) return;

      if (s.phase === 1 || s.phase === 2) {
        if (!s.waveActive || s.waveResolved) return;
        const p = s.waveElapsed / s.waveDur;
        s.waveResolved = true;
        s.waveActive = false;
        s.interWaveWait = 0.36;
        d.timingRing.setAttribute('opacity', '0');
        d.timingRingGlow.setAttribute('opacity', '0');
        d.medallion.classList.remove('is-sweet');

        if (p >= 0.75 && p <= 0.89) {
          // 完美格挡
          opts.field?.strike(true);
          s.perfects += 1;
          s.qi = Math.min(100, s.qi + 6);
          applyScore(14);
          flashMedallion('is-perfect', 260);
          triggerParryWave(true);
          triggerParryKick();
          flashQiWrap('is-heal');
          fireVisualParry(true);
          spawnFloat('完美格挡! +14', 'is-perfect', 50, 38);
        } else if (p >= 0.64 && p <= 0.94) {
          // 稳妥格挡
          opts.field?.strike(true);
          s.goods += 1;
          applyScore(7);
          const dmg = Math.max(1, Math.round(5 * (1 - dmgReduction)));
          s.qi = Math.max(0, s.qi - dmg);
          triggerParryWave(false);
          triggerParryKick();
          fireVisualParry(false);
          spawnFloat(`格挡成功 +7 (-${dmg}真元)`, 'is-good', 50, 40);
          if (s.qi <= 0) {
            finishTrial(false, '护体真元耗尽，未能抗过天雷！');
            return;
          }
        } else if (p >= 0.55 && p < 0.64) {
          // 略早格挡
          applyScore(3);
          flashMedallion('is-hurt', 220);
          fireVisualThunder(false);
          applyQiDamage(9, '略早格挡');
        } else {
          // 过早乱按 (<0.55)
          s.misses += 1;
          applyScore(-4);
          flashMedallion('is-hurt', 260);
          fireVisualThunder(false);
          applyQiDamage(16, '过早乱按 · 真元震荡!');
        }
        s.waveIdx += 1;
        updateTelemetryUI();
        return;
      }

      if (s.phase === 3) {
        s.clashPct = Math.min(100, s.clashPct + 6.5);
        triggerParryKick();
        if (useWebGL) {
          root.WebGLCeremonies?.pulseTribulationClash?.(s.clashPct / 100);
        } else if (!opts.field) {
          d.fallback2d.clash(s.clashPct / 100);
        }
        try { opts.onParrySound?.(false); } catch (_e) {}
        syncClashUI();
        if (s.clashPct >= 100) {
          applyScore(12);
          spawnFloat('劈开劫云 · 渡劫功成!', 'is-perfect', 50, 38);
          finishTrial(true, '万剑破云，劈开混沌终雷！');
        }
      }
    }

    function onQAction() {
      if (ended || aborted || s.inTransition || s.qCd > 0.05) return;

      if (s.phase === 2) {
        if (!s.demons.length) {
          spawnFloat('当前无心魔劫印', 'is-good', 50, 34);
          return;
        }
        s.qCd = Q_COOLDOWN_SEC;
        triggerSweepFlash();
        triggerParryKick();
        const ids = s.demons.map((dm) => dm.id);
        ids.forEach((id) => shatterDemon(id, true));
        fireVisualParry(true);
        try { opts.onShatterSound?.(); } catch (_e) {}
        spawnFloat(`剑意斩魔! 清扫 ×${ids.length}`, 'is-perfect', 50, 32);
        updateTelemetryUI();
        return;
      }

      if (s.phase === 3) {
        s.qCd = Q_COOLDOWN_SEC;
        s.clashPct = Math.min(100, s.clashPct + 18);
        triggerSweepFlash();
        triggerParryKick();
        fireVisualParry(true);
        if (useWebGL) {
          root.WebGLCeremonies?.pulseTribulationClash?.(s.clashPct / 100);
        } else if (!opts.field) {
          d.fallback2d.clash(s.clashPct / 100);
        }
        spawnFloat('剑意爆发 +18%!', 'is-perfect', 50, 34);
        syncClashUI();
        if (s.clashPct >= 100) {
          applyScore(12);
          spawnFloat('劈开劫云 · 渡劫功成!', 'is-perfect', 50, 42);
          finishTrial(true, '剑意冲霄，一举劈开混沌终雷！');
        }
        updateTelemetryUI();
      }
    }

    function onEAction() {
      if (ended || aborted || s.inTransition || s.eCd > 0.05) return;
      if (s.qi >= 100) {
        spawnFloat('护体真元已满', 'is-heal', 50, 34);
        return;
      }
      s.eCd = E_COOLDOWN_SEC;
      const before = s.qi;
      s.qi = Math.min(100, s.qi + 20);
      const gain = Math.round(s.qi - before);
      flashQiWrap('is-heal');
      fireVisualParry(false);
      spawnFloat(`调息回元 +${gain} 真元`, 'is-heal', 50, 38);
      updateTelemetryUI();
    }

    /* ----------------------------------------------------------------------
       主帧循环 (requestAnimationFrame)
       ---------------------------------------------------------------------- */
    function step(ts) {
      if (ended || aborted || closed) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(step);
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      s.elapsed += dt;
      opts.field?.update(s);
      s.qCd = Math.max(0, s.qCd - dt);
      s.eCd = Math.max(0, s.eCd - dt);

      if (s.inTransition) {
        s.transitionLeft -= dt;
        updateTelemetryUI();
        if (s.transitionLeft <= 0) {
          enterPhase(s.nextPhaseAfterTrans);
        }
        return;
      }

      // 第一阶 & 第二阶：天雷时机环推进
      if (s.phase === 1 || s.phase === 2) {
        if (s.waveActive && !s.waveResolved) {
          s.waveElapsed += dt;
          const p = s.waveElapsed / s.waveDur;
          const clampedP = Math.min(1, p);
          const r = RING_R_START - clampedP * (RING_R_START - RING_R_END);
          d.timingRing.setAttribute('r', r.toFixed(2));
          d.timingRingGlow.setAttribute('r', r.toFixed(2));

          const inPerfect = p >= 0.75 && p <= 0.89;
          const inGood = p >= 0.64 && p <= 0.94;
          d.medallion.classList.toggle('is-sweet', inPerfect);
          if (inPerfect) {
            d.timingRing.setAttribute('stroke', '#82f4ce');
            d.timingRingGlow.setAttribute('stroke', 'rgba(130, 244, 206, 0.58)');
            d.medallionTag.textContent = '格挡!';
          } else if (inGood) {
            d.timingRing.setAttribute('stroke', '#ffe278');
            d.timingRingGlow.setAttribute('stroke', 'rgba(255, 226, 120, 0.48)');
            d.medallionTag.textContent = '就绪';
          } else {
            d.timingRing.setAttribute('stroke', '#f0a668');
            d.timingRingGlow.setAttribute('stroke', 'rgba(220, 122, 76, 0.34)');
            d.medallionTag.textContent = '凝罡';
          }

          if (p > 0.94) {
            // 错过时机环 -> 天雷贯体！
            s.waveResolved = true;
            s.waveActive = false;
            s.interWaveWait = 0.42;
            s.misses += 1;
            applyScore(-5);
            d.timingRing.setAttribute('opacity', '0');
            d.timingRingGlow.setAttribute('opacity', '0');
            d.medallion.classList.remove('is-sweet');
            flashMedallion('is-hurt', 280);
            fireVisualThunder(s.waveIdx === s.waveList.length - 1);
            s.waveIdx += 1;
            applyQiDamage(16, '未能格挡 · 天雷贯体!');
            if (ended) return;
          }
        } else if (s.interWaveWait > 0) {
          s.interWaveWait -= dt;
          if (s.interWaveWait <= 0) {
            startNextWave();
          }
        }

        // 第二阶额外同步更新：心魔劫印生成与倒计时
        if (s.phase === 2 && !s.inTransition && !ended) {
          if (s.demonsSpawned < p2DemonTotal) {
            s.demonSpawnCd -= dt;
            if (s.demonSpawnCd <= 0) {
              spawnDemonSeal();
              // 中段触发一次双心魔齐现，凸显 [Q] 剑意斩魔爽感
              if (s.demonsSpawned === 2 && s.demonsSpawned < p2DemonTotal) {
                spawnDemonSeal();
              }
              s.demonSpawnCd = 1.65;
            }
          }

          for (let i = s.demons.length - 1; i >= 0; i--) {
            const dm = s.demons[i];
            dm.fuseLeft -= dt;
            const frac = Math.max(0, dm.fuseLeft / DEMON_FUSE_SEC);
            if (dm.ringFg) {
              dm.ringFg.setAttribute('stroke-dashoffset', ((1 - frac) * DEMON_CIRCUMFERENCE).toFixed(1));
            }
            if (dm.fuseLeft <= 1.25) {
              dm.el.classList.add('is-urgent');
            }
            if (dm.fuseLeft <= 0) {
              s.demons.splice(i, 1);
              if (dm.el && dm.el.parentNode) dm.el.parentNode.removeChild(dm.el);
              applyScore(-5);
              fireVisualThunder(false);
              spawnShatterBurst(dm.xPct, dm.yPct);
              applyQiDamage(16, `心魔「${dm.char}」噬心!`);
              if (ended) return;
            }
          }
        }
      }

      // 第三阶：混沌终雷对波角力
      if (s.phase === 3 && !s.inTransition && !ended) {
        s.clashTimeLeft = Math.max(0, s.clashTimeLeft - dt);
        s.clashPct = Math.max(0, s.clashPct - 13.0 * dt);
        s.clashPulseCd -= dt;
        if (s.clashPulseCd <= 0) {
          s.clashPulseCd = 0.14;
          if (useWebGL) {
            root.WebGLCeremonies?.pulseTribulationClash?.(s.clashPct / 100);
          } else if (!opts.field) {
            d.fallback2d.clash(s.clashPct / 100);
          }
        }
        syncClashUI();

        if (s.clashPct <= 0) {
          s.qi = 0;
          fireVisualThunder(true);
          spawnFloat('天威镇压 · 真元溃散!', 'is-hurt', 50, 38);
          finishTrial(false, '混沌终雷彻底压垮剑意，护体真元溃散！');
          return;
        }
        if (s.clashTimeLeft <= 0) {
          if (s.clashPct >= 65) {
            applyScore(6);
            spawnFloat('硬抗终雷 · 险渡天劫!', 'is-good', 50, 38);
            finishTrial(true, '以坚韧剑心硬抗混沌终雷，渡劫试炼过关！');
            return;
          }
          fireVisualThunder(true);
          const recoil = Math.max(1, Math.round(35 * (1 - dmgReduction)));
          s.qi = Math.max(0, s.qi - recoil);
          spawnFloat(`终雷反噬 -${recoil} 真元!`, 'is-hurt', 50, 38);
          finishTrial(false, '未能守住 65% 剑意底线，终雷反噬导致渡劫失败！');
          return;
        }
      }

      updateTelemetryUI();
    }

    /* ----------------------------------------------------------------------
       试炼结束 -> 提交后端 -> 渲染宣纸结算卷轴
       ---------------------------------------------------------------------- */
    async function finishTrial(survived, summaryNote) {
      if (ended || aborted) return;
      ended = true;
      settling = true;
      s.phase = 4;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      clearAllDemons();
      hideBanner();
      d.timingRing.setAttribute('opacity', '0');
      d.timingRingGlow.setAttribute('opacity', '0');
      updateTelemetryUI();

      const finalScore = Math.max(0, Math.min(100, Math.round(s.score)));
      const finalGrade = computeGrade(finalScore, survived);
      const remainingQi = Math.max(0, Math.min(100, Math.round(s.qi)));

      d.settlementWrap.hidden = false;
      d.settlementCard.innerHTML = `<div class="tt-loading-note">天道感应中，正在定夺渡劫仙果……</div>`;

      let tribResult = null;
      try {
        if (typeof opts.onSubmitResult === 'function') {
          tribResult = await opts.onSubmitResult({
            trial_played: true,
            trial_survived: Boolean(survived),
            trial_score: finalScore,
            trial_grade: finalGrade,
            perfects: s.perfects,
            demonsCleared: s.demonsCleared,
            remainingQi,
          });
        }
      } catch (err) {
        tribResult = {
          success: false,
          error: (err && err.message) ? String(err.message) : '渡劫结算异常',
          from_realm: opts.fromRealm || '',
          to_realm: opts.toRealm || '',
          trib_name: opts.tribName || '天劫',
          trial_grade: finalGrade,
          trial_score: finalScore,
          trial_bonus_rate: survived ? gradeBonusRate(finalGrade) : 0,
        };
      }

      if (aborted || closed) return;

      const res = tribResult || {
        success: Boolean(survived),
        from_realm: opts.fromRealm || '',
        to_realm: opts.toRealm || '',
        trib_name: opts.tribName || '天劫',
        rate: Math.min(100, Number(opts.baseRate || 65) + (survived ? gradeBonusRate(finalGrade) : 0)),
        trial_grade: finalGrade,
        trial_score: finalScore,
        trial_bonus_rate: survived ? gradeBonusRate(finalGrade) : 0,
        trial_bonus_spirit: 0,
        trial_bonus_lingfu: 0,
      };
      s.tribResult = res;

      const isSuccess = Boolean(res.success);
      if (opts.field) {
        opts.field.finish(isSuccess);
        d.settlementWrap.hidden = true;
        d.ringStage.hidden = d.clashStage.hidden = d.waveCounter.hidden = true;
        await new Promise(done => setTimeout(done, isSuccess ? 1350 : 420));
        if (closed || aborted) return;
        d.settlementWrap.hidden = false;
      } else if (useWebGL) {
        root.WebGLCeremonies?.finishTribulation?.(isSuccess);
      } else {
        d.fallback2d.finish(isSuccess);
      }
      try {
        if (isSuccess) {
          opts.onVictorySound?.();
        } else {
          opts.onThunderSound?.();
        }
      } catch (_e) {}

      renderSettlementCard(res, survived, finalGrade, finalScore, remainingQi, summaryNote);
    }

    function renderSettlementCard(res, survived, localGrade, localScore, remainingQi, summaryNote) {
      const isSuccess = Boolean(res.success);
      const isIncarnate = Boolean(res.is_sword_incarnation || opts.isIncarnate);
      const grade = res.trial_grade || localGrade;
      const score = Number.isFinite(Number(res.trial_score)) ? Number(res.trial_score) : localScore;
      const bonusRate = Number.isFinite(Number(res.trial_bonus_rate)) ? Number(res.trial_bonus_rate) : (survived ? gradeBonusRate(grade) : 0);
      const finalRate = Number.isFinite(Number(res.rate)) ? Number(res.rate) : Math.min(100, Number(opts.baseRate || 60) + bonusRate);
      const sealText = isSuccess
        ? (isIncarnate ? '以身化剑' : '渡劫飞升')
        : (!survived ? '真元溃散' : '渡劫失败');

      const fromR = escHtml(res.from_realm || opts.fromRealm || '');
      const toR = escHtml(res.to_realm || opts.toRealm || '');
      const tribN = escHtml(res.trib_name || opts.tribName || '天劫');

      if (opts.practice || res.error) {
        const title = res.error ? '未能确认结算' : isSuccess ? '试演通过' : '试演未过';
        const desc = res.error || '本次试演不消耗材料，不改变境界、奖励或保底。';
        d.settlementCard.innerHTML = `
          <div class="tt-settle-realm">${tribN} · ${title}</div>
          <div class="tt-settle-grade"><span class="tt-settle-grade-badge">${escHtml(grade)}</span>
          ${score} 分　·　完美格挡 ${s.perfects}　·　真元 ${remainingQi}%</div>
          <p class="tt-settle-desc">${escHtml(desc)}</p>
          <button type="button" class="tt-close-btn" id="tt-btn-close-settle">收剑入世</button>`;
        d.settlementCard.querySelector('button').onclick = () => closeSession(false);
        return;
      }
      let rewardsHtml = '';
      if (isSuccess) {
        const pBefore = Number(res.power_before || 0);
        const pAfter = Number(res.power_after || 0);
        const pDelta = Math.max(0, pAfter - pBefore);
        const bonusAtk = Number(res.bonus_atk || 0);
        const bonusHp = Number(res.bonus_hp || 0);
        const rewSpirit = Number(res.reward_spirit || 0);
        const rewLingfu = Number(res.reward_lingfu || 0);
        const tBonusSpirit = Number(res.trial_bonus_spirit || 0);
        const tBonusLingfu = Number(res.trial_bonus_lingfu || 0);
        const gRew = res.guardian_reward || null;
        const extraPillB = Number(res.extra_pill_bonus || 0);
        rewardsHtml = `
          <div class="tt-rewards-box">
            ${pAfter > 0 ? `<div class="tt-reward-line"><span>战力飞跃</span><strong>${pBefore.toLocaleString()} → ${pAfter.toLocaleString()} (+${pDelta.toLocaleString()})</strong></div>` : ''}
            ${(bonusAtk > 0 || bonusHp > 0) ? `<div class="tt-reward-line"><span>永久攻血</span><strong>攻击 +${bonusAtk} · 气血 +${bonusHp}</strong></div>` : ''}
            <div class="tt-reward-line"><span>渡劫赏赐</span><strong>剑灵 +${rewSpirit} · 灵元 +${rewLingfu}</strong></div>
            ${extraPillB > 0 ? `<div class="tt-reward-line"><span>多备破境丹助力</span><strong class="is-bonus">+${extraPillB}% 成率</strong></div>` : ''}
            ${res.guardian_name && gRew ? `<div class="tt-reward-line"><span>道友护道 · ${escHtml(res.guardian_name)}</span><strong class="is-bonus">已赠灵金+${gRew.gold} · 灵元+${gRew.lingfu}${gRew.title ? ` · 【${escHtml(gRew.title)}】` : ''}</strong></div>` : ''}
            ${(tBonusSpirit > 0 || tBonusLingfu > 0) ? `<div class="tt-reward-line"><span>试炼评级 ${escHtml(grade)} 额外赏赐</span><strong class="is-bonus">剑灵 +${tBonusSpirit} · 灵元 +${tBonusLingfu}</strong></div>` : ''}
          </div>
        `;
      } else {
        const pityBonus = Number(res.pity_bonus || 0);
        const consSpirit = Number(res.reward_spirit || 0);
        const failReasons = Array.isArray(res.failure_reasons) ? res.failure_reasons.filter(Boolean) : [];
        rewardsHtml = `
          <div class="tt-rewards-box">
            <div class="tt-reward-line"><span>天道保底</span><strong class="is-bonus">${!survived ? '真元溃散 · 保底 +10%' : '心境磨砺 · 保底 +15%'}${pityBonus > 0 ? `（累计 +${pityBonus}%）` : ''}</strong></div>
            ${consSpirit > 0 ? `<div class="tt-reward-line"><span>雷劫余韵</span><strong>慰藉剑灵 +${consSpirit} · 修为无损</strong></div>` : ''}
            ${failReasons.length ? `<div class="tt-reward-line"><span>惜败原因</span><strong>${escHtml(failReasons.join('；'))}</strong></div>` : ''}
            ${res.guardian_name ? `<div class="tt-reward-line"><span>护道战报</span><strong>已通知护道道友「${escHtml(res.guardian_name)}」失败原因（无赏赐）</strong></div>` : ''}
            ${res.error ? `<div class="tt-reward-line"><span>提示</span><strong class="is-bonus">${escHtml(res.error)}</strong></div>` : ''}
          </div>
        `;
      }

      const descText = res.desc || summaryNote || (isSuccess ? '剑心通明，破劫飞升！' : '重整剑意，再登升仙台！');

      d.settlementCard.innerHTML = `
        <div class="tt-settle-head">
          <div class="tt-seal-stamp ${isSuccess ? '' : 'is-fail'}">${sealText}</div>
          <div class="tt-settle-grade">
            <span class="tt-settle-grade-lbl">试炼评级</span>
            <span class="tt-settle-grade-badge ${isSuccess ? '' : 'is-fail'}">${escHtml(grade)}</span>
          </div>
        </div>
        <div class="tt-settle-realm">${tribN} · ${fromR} → ${toR}</div>
        <div class="tt-settle-grid">
          <div class="tt-stat-cell">
            <span class="tt-stat-k">完美格挡 / 斩灭心魔</span>
            <span class="tt-stat-v is-jade">完美 ×${s.perfects} · 斩魔 ×${s.demonsCleared}</span>
          </div>
          <div class="tt-stat-cell">
            <span class="tt-stat-k">剩余护体真元 / 试炼分</span>
            <span class="tt-stat-v ${remainingQi > 35 ? 'is-jade' : 'is-red'}">${remainingQi}% · ${score} 分</span>
          </div>
          <div class="tt-stat-cell">
            <span class="tt-stat-k">试炼成率加成</span>
            <span class="tt-stat-v is-gold">+${bonusRate}%</span>
          </div>
          <div class="tt-stat-cell">
            <span class="tt-stat-k">最终渡劫成率</span>
            <span class="tt-stat-v">${finalRate}%</span>
          </div>
        </div>
        ${rewardsHtml}
        <p class="tt-settle-desc">${escHtml(descText)}</p>
        <button type="button" class="tt-close-btn" id="tt-btn-close-settle">收剑入世</button>
      `;

      const closeBtn = d.settlementCard.querySelector('#tt-btn-close-settle');
      if (closeBtn) {
        closeBtn.addEventListener('click', (e) => {
          e.preventDefault();
          closeSession(false);
        });
      }
    }

    function cleanupResources() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      clearAllTimers();
      clearAllDemons();
      if (keyHandler) {
        root.removeEventListener('keydown', keyHandler, true);
        keyHandler = null;
      }
      if (resizeHandler) {
        root.removeEventListener('resize', resizeHandler);
        resizeHandler = null;
      }
      if (useWebGL) {
        try { root.WebGLCeremonies?.stopTribulation?.(); } catch (_e) {}
        useWebGL = false;
      }
      d.fallback2d.stop();
      d.modal.querySelector('.tt-exit').onclick = null;
      d.floats.innerHTML = '';
      d.settlementWrap.hidden = true;
      d.modal.hidden = true;
      if (activeSession === api) {
        activeSession = null;
      }
    }

    function closeSession(wasAborted) {
      if (closed) return;
      closed = true;
      aborted = Boolean(wasAborted);
      const res = s.tribResult;
      cleanupResources();
      if (!wasAborted) {
        try { opts.onClosed?.(res); } catch (_e) {}
      }
      resolvePromise(wasAborted ? null : res);
    }

    /* ----------------------------------------------------------------------
       启动会话
       ---------------------------------------------------------------------- */
    function start() {
      d.title.textContent = String(opts.tribName || '九霄雷劫');
      d.sub.textContent = `${opts.fromRealm || '当前境界'} → ${opts.toRealm || '下一境界'}`;
      d.rateChip.textContent = `基础成率 ${Math.round(Number(opts.baseRate || 65))}%`;
      d.pillBuff.hidden = !hasProtection;
      d.modal.classList.toggle('tt-in-field', !!opts.field);
      const quit = d.modal.querySelector('.tt-exit');
      quit.hidden = !opts.practice;
      quit.onclick = opts.practice ? () => closeSession(true) : null;
      if (opts.practice) d.rateChip.textContent = '试演';
      d.settlementWrap.hidden = true;
      d.ringStage.hidden = false;
      d.waveCounter.hidden = false;
      d.clashStage.hidden = true;
      d.floats.innerHTML = '';
      d.seg1.style.width = '0%';
      d.seg2.style.width = '0%';
      d.seg3.style.width = '0%';
      d.modal.hidden = false;

      // 在升仙台内只挂载交互层，场景与雷光由升仙台驱动。
      if (opts.field) {
        d.webglCanvas.style.display = d.fallbackCanvas.style.display = 'none';
      } else {
        try {
          useWebGL = Boolean(
            root.WebGLCeremonies
            && typeof root.WebGLCeremonies.startTribulation === 'function'
            && root.WebGLCeremonies.startTribulation(d.webglCanvas, {
              swordShape: opts.swordShape || 'classic',
              palette: opts.palette || {},
            })
          );
        } catch (_err) {
          useWebGL = false;
        }

        if (useWebGL) {
          d.webglCanvas.style.display = 'block';
          d.fallbackCanvas.style.display = 'none';
        } else {
          d.webglCanvas.style.display = 'none';
          d.fallbackCanvas.style.display = 'block';
          d.fallback2d.start();
        }
      }

      resizeHandler = () => {
        if (!opts.field && !useWebGL) d.fallback2d.resize();
      };
      root.addEventListener('resize', resizeHandler);

      keyHandler = (e) => {
        if (closed || aborted) return;
        const code = e.code || '';
        const key = (e.key || '').toLowerCase();
        if (settling) {
          if (code === 'Enter' || code === 'Space') {
            const btn = d.settlementCard.querySelector('#tt-btn-close-settle');
            if (btn) {
              e.preventDefault();
              e.stopPropagation();
              btn.click();
            }
          }
          return;
        }
        if (code === 'Space' || key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          if (e.repeat) return;
          const now = Date.now();
          if (s.phase === 3 && now - s.lastSpaceMs < 55) return;
          s.lastSpaceMs = now;
          onPrimaryAction();
        } else if (code === 'KeyQ' || key === 'q') {
          e.preventDefault();
          e.stopPropagation();
          if (!e.repeat) onQAction();
        } else if (code === 'KeyE' || key === 'e') {
          e.preventDefault();
          e.stopPropagation();
          if (!e.repeat) onEAction();
        }
      };
      root.addEventListener('keydown', keyHandler, true);

      updateTelemetryUI();
      showBanner(
        '升仙台 · 第一阶',
        '聚灵引阵',
        '待天雷金环缩入黄金/朱砂判定带，按 [Space] 或点击「凝罡格挡」',
        0.80,
        1
      );
      lastTs = 0;
      rafId = requestAnimationFrame(step);
    }

    const api = {
      get phase() { return s.phase; },
      onPrimaryAction,
      onQAction,
      onEAction,
      abort: () => closeSession(true),
      start,
    };

    return api;
  }

  function runInteractive(opts = {}) {
    if (activeSession) {
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      const session = createSession(opts || {}, resolve);
      activeSession = session;
      session.start();
    });
  }

  function isActive() {
    return Boolean(activeSession);
  }

  function abort() {
    if (activeSession) {
      activeSession.abort();
    }
  }

  root.TribulationTrial = {
    runInteractive,
    isActive,
    abort,
  };
})(window);
