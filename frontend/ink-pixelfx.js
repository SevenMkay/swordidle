/**
 * InkPixelFx (sw171) — Procedural Pixel-Art Card VFX & Collision Choreography Engine
 * Powered by MIT-licensed 21-frame sprite sheets rendered from https://github.com/patch-gg/pixelfx
 * Zero WebGL / 0 GPU shader cost: crisp `image-rendering: pixelated` + `steps(21, jump-none)` + card collision physics.
 */
(function (root) {
  'use strict';

  const BASE_URL = './assets/pixelfx/';
  const SHEETS = {
    slash:     { file: 'slash.png',     frames: 21, duration: 280, size: 136, glow: '#ffe29c', luminous: false },
    charge:    { file: 'charge.png',    frames: 21, duration: 310, size: 112, glow: '#d49cff', luminous: true },
    fire:      { file: 'fire.png',      frames: 21, duration: 430, size: 146, glow: '#ff7b3b', luminous: true },
    frost:     { file: 'frost.png',     frames: 21, duration: 440, size: 152, glow: '#7ee6ff', luminous: true },
    lightning: { file: 'lightning.png', frames: 21, duration: 320, size: 146, glow: '#ffe866', luminous: true },
    arcane:    { file: 'arcane.png',    frames: 21, duration: 370, size: 144, glow: '#f5b856', luminous: true },
    heal:      { file: 'heal.png',      frames: 21, duration: 520, size: 148, glow: '#69e8a0', luminous: true },
    ward:      { file: 'ward.png',      frames: 21, duration: 400, size: 134, glow: '#ffd86b', luminous: true },
    shadow:    { file: 'shadow.png',    frames: 21, duration: 460, size: 126, glow: '#b078ff', luminous: false },
  };

  let warmed = false;
  function warm() {
    if (warmed) return;
    if (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    warmed = true;
    Object.values(SHEETS).forEach((s) => {
      const img = new Image();
      img.src = BASE_URL + s.file;
    });
  }

  function resolveArt(hint, isUlt = false, crit = false) {
    const raw = String(hint || '').toLowerCase();
    if (/heal|cure|cleanse|净灵|回春|疗|甘霖|回血/.test(raw)) return 'heal';
    if (/ward|shield|guard|盾|玄岳|护体|格挡/.test(raw)) return 'ward';
    if (/shadow|curse|poison|dark|毒|煞|魔|暗|诅咒/.test(raw)) return 'shadow';
    if (/fire|flame|crimson|chiyan|burn|灼|火|赤|焚|离火/.test(raw)) return 'fire';
    if (/frost|ice|water|wood|lotus|jade|bing|shui|霜|冰|水|木|莲|寒渊/.test(raw)) return 'frost';
    if (/thunder|lightning|metal|gold|leiting|雷|电|锋|金|奔雷|疾风/.test(raw)) return 'lightning';
    if (isUlt || /ult|arcane|taiji|bagua|万剑|合击|太虚|星轨|八卦/.test(raw)) return 'arcane';
    if (crit) return 'arcane';
    return 'slash';
  }

  /** Compute exact vector from source card center to touching edge of target card. */
  function calcCollisionOffset(srcEl, tgtEl) {
    if (!srcEl || !tgtEl) return { x: 0, y: -22 };
    const sr = srcEl.getBoundingClientRect();
    const tr = tgtEl.getBoundingClientRect();
    if (!sr.width || !tr.width) return { x: 0, y: -22 };
    const dx = (tr.left + tr.width * 0.5) - (sr.left + sr.width * 0.5);
    const dy = (tr.top + tr.height * 0.5) - (sr.top + sr.height * 0.5);
    const ax = Math.max(1, Math.abs(dx));
    const ay = Math.max(1, Math.abs(dy));
    const contact = 1 - Math.min((sr.width + tr.width) / (2 * ax), (sr.height + tr.height) / (2 * ay));
    const prog = Math.max(0.18, Math.min(0.88, contact));
    const clamp = (v, lim) => Math.max(-lim, Math.min(lim, v));
    return {
      x: Math.round(clamp(dx * prog, 108)),
      y: Math.round(clamp(dy * prog, 118)),
    };
  }

  /** Play a single 21-frame PixelFX sprite centered over target card element. */
  function playOnCard(cardEl, artKey = 'slash', opts = {}) {
    if (!cardEl) return;
    warm();
    const spec = SHEETS[artKey] || SHEETS.slash;
    const rate = Math.max(0.5, Number(opts.rate || 1));
    const delayMs = Math.max(0, Math.round(Number(opts.delayMs || 0) / rate));
    const durMs = Math.max(140, Math.round(spec.duration / rate));
    const scaleMult = Number(opts.scale || (opts.isCrit ? 1.24 : (opts.isUlt ? 1.32 : 1.06)));
    const spanPct = Math.round(spec.size * scaleMult);

    // Prevent DOM pileup during rapid clicks
    const existing = cardEl.querySelectorAll(':scope > .pfx-sprite');
    if (existing.length >= 3) existing[0].remove();

    const el = document.createElement('i');
    el.className = `pfx-sprite${spec.luminous ? ' is-luminous' : ''}${opts.isCrit ? ' is-crit' : ''}${opts.isUlt ? ' is-ult' : ''}`;
    el.setAttribute('aria-hidden', 'true');
    el.dataset.pixelFx = spec.file;
    el.style.setProperty('--pfx-image', `url("${BASE_URL}${spec.file}")`);
    el.style.setProperty('--pfx-frames', String(spec.frames));
    el.style.setProperty('--pfx-duration', `${durMs}ms`);
    el.style.setProperty('--pfx-delay', `${delayMs}ms`);
    el.style.setProperty('--pfx-span', `${spanPct}%`);
    el.style.setProperty('--pfx-glow', String(opts.glow || spec.glow));
    if (opts.offsetX) el.style.left = `calc(50% + ${Math.round(opts.offsetX)}px)`;
    if (opts.offsetY) el.style.top = `calc(48% + ${Math.round(opts.offsetY)}px)`;

    cardEl.appendChild(el);
    setTimeout(() => el.remove(), delayMs + durMs + 80);
  }

  function pulseClass(el, cls, durationMs = 460) {
    if (!el || !cls) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    const key = `_pfxT_${cls}`;
    clearTimeout(el[key]);
    el[key] = setTimeout(() => el.classList.remove(cls), durationMs);
  }

  /**
   * Full IFX-style card action choreography:
   * - Attack: anticipation -> directional lunge to target edge -> contact hit-stop -> PixelFX burst + target recoil
   * - Cast: caster charge aura (`charge.png`) -> delayed elemental PixelFX burst(s) on target(s) + crit/ult shake
   */
  function choreographStrike(cfg = {}) {
    warm();
    const {
      arenaEl = null,
      attackerEl = null,
      targetEls = [],
      art = 'slash',
      isCast = false,
      isCrit = false,
      isUlt = false,
      koSet = null,
    } = cfg;
    const targets = Array.isArray(targetEls) ? targetEls.filter(Boolean) : (targetEls ? [targetEls] : []);
    const primaryTarget = targets[0] || null;
    const effArt = (isCrit && art === 'slash') ? 'arcane' : (SHEETS[art] ? art : 'slash');
    const contactMs = isCast ? 150 : 145;

    // 1. Attacker motion (lunge toward target edge OR spell cast lift + charge sprite)
    if (attackerEl) {
      if (isCast || isUlt) {
        pulseClass(attackerEl, 'is-pfx-cast', 420);
        playOnCard(attackerEl, 'charge', { scale: isUlt ? 1.18 : 0.96, delayMs: 0 });
      } else if (primaryTarget) {
        const off = calcCollisionOffset(attackerEl, primaryTarget);
        attackerEl.style.setProperty('--pfx-dx', `${off.x}px`);
        attackerEl.style.setProperty('--pfx-dy', `${off.y}px`);
        pulseClass(attackerEl, 'is-pfx-lunge', 430);
      } else {
        pulseClass(attackerEl, 'is-pfx-cast', 360);
      }
    }

    // 2. Target impacts at exact contact frame
    targets.forEach((tgt, idx) => {
      const stagger = idx * 45;
      const hitDelay = contactMs + stagger;
      const isKo = Boolean(koSet && tgt.dataset && koSet.has(tgt.dataset.ccFoe));

      // Main PixelFX impact sprite
      playOnCard(tgt, effArt, {
        delayMs: hitDelay,
        isCrit,
        isUlt,
        scale: isUlt ? 1.34 : (isCrit ? 1.24 : 1.08),
      });

      // Ultimate layers a secondary arcane/elemental burst for epic impact
      if (isUlt) {
        const secondary = effArt === 'arcane' ? 'lightning' : 'arcane';
        playOnCard(tgt, secondary, {
          delayMs: hitDelay + 75,
          isCrit: true,
          isUlt: true,
          scale: 1.18,
        });
      }

      setTimeout(() => {
        if (!tgt.isConnected) return;
        pulseClass(tgt, isKo ? 'is-pfx-ko' : 'is-pfx-recoil', isKo ? 420 : 300);
      }, hitDelay);
    });

    // 3. Arena micro-shake on crits & ultimates
    if (arenaEl && (isCrit || isUlt)) {
      setTimeout(() => {
        if (arenaEl.isConnected) pulseClass(arenaEl, isUlt ? 'is-pfx-shake-big' : 'is-pfx-shake', isUlt ? 340 : 240);
      }, contactMs);
    }
  }

  /** Support / Heal / Shield card PixelFX choreography */
  function choreographSupport(cfg = {}) {
    warm();
    const { targetEls = [], art = 'heal', delayStep = 40 } = cfg;
    const targets = Array.isArray(targetEls) ? targetEls.filter(Boolean) : (targetEls ? [targetEls] : []);
    const effArt = art === 'ward' ? 'ward' : 'heal';
    targets.forEach((tgt, idx) => {
      const d = idx * delayStep;
      playOnCard(tgt, effArt, { delayMs: d, scale: 1.14 });
      setTimeout(() => {
        if (tgt.isConnected) pulseClass(tgt, 'is-pfx-buff', 360);
      }, d);
    });
  }

  root.InkPixelFx = {
    SHEETS,
    warm,
    resolveArt,
    calcCollisionOffset,
    playOnCard,
    choreographStrike,
    choreographSupport,
  };
})(window);
