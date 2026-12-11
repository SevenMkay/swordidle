/* ==========================================================================
   墨鱼修仙 · Lightweight Song-Ink Loading Controller
   Exposes window.MoyuLoader = { setProgress(pct, hint), finish() }
   ========================================================================== */
(function (global) {
  'use strict';

  var TIPS = [
    '研墨铺纸 · 初入山海…',
    '凝聚东海灵脉…',
    '唤醒本命剑胚…'
  ];
  var FINISH_HINT = '剑胚初鸣 · 踏入仙途';
  var MAX_AUTO_PCT = 82;
  var FAILSAFE_MS = 7500;

  var currentPct = 8;
  var tipIndex = 0;
  var hasCustomHint = false;
  var finished = false;
  var simTimer = null;
  var tipTimer = null;
  var failsafeTimer = null;

  function getEl(id) {
    return document.getElementById(id);
  }

  function render(pct, hint) {
    var fill = getEl('moyu-loader-fill');
    var pctEl = getEl('moyu-loader-pct');
    var hintEl = getEl('moyu-loader-hint');

    if (fill) {
      fill.style.width = pct.toFixed(1) + '%';
    }
    if (pctEl) {
      pctEl.textContent = Math.round(pct) + '%';
    }
    if (typeof hint === 'string' && hint.length > 0 && hintEl) {
      hintEl.textContent = hint;
    }
  }

  function clampPct(val) {
    var n = Number(val);
    if (!isFinite(n)) return currentPct;
    if (n < 0) return 0;
    if (n > 100) return 100;
    return n;
  }

  function clearTimers() {
    if (simTimer !== null) {
      clearInterval(simTimer);
      simTimer = null;
    }
    if (tipTimer !== null) {
      clearInterval(tipTimer);
      tipTimer = null;
    }
    if (failsafeTimer !== null) {
      clearTimeout(failsafeTimer);
      failsafeTimer = null;
    }
  }

  function setProgress(pct, hint) {
    if (finished) return;
    var next = clampPct(pct);
    if (next > currentPct) {
      currentPct = next;
    }
    if (typeof hint === 'string' && hint.length > 0) {
      hasCustomHint = true;
      render(currentPct, hint);
    } else {
      render(currentPct);
    }
  }

  function finish() {
    if (finished) return;
    finished = true;
    clearTimers();

    currentPct = 100;
    render(100, FINISH_HINT);

    var overlay = getEl('moyu-loader');
    if (!overlay) return;

    setTimeout(function () {
      overlay.classList.add('is-done');
      setTimeout(function () {
        overlay.hidden = true;
        overlay.style.pointerEvents = 'none';
      }, 440);
    }, 220);
  }

  function startSimulation() {
    render(currentPct, TIPS[0]);

    simTimer = setInterval(function () {
      if (finished) {
        clearTimers();
        return;
      }
      if (currentPct < MAX_AUTO_PCT) {
        var remaining = MAX_AUTO_PCT - currentPct;
        var step = Math.max(0.6, remaining * 0.085);
        currentPct = Math.min(MAX_AUTO_PCT, currentPct + step);
        render(currentPct);
      }
    }, 120);

    tipTimer = setInterval(function () {
      if (finished || hasCustomHint) return;
      tipIndex = (tipIndex + 1) % TIPS.length;
      render(currentPct, TIPS[tipIndex]);
    }, 1650);

    failsafeTimer = setTimeout(function () {
      finish();
    }, FAILSAFE_MS);
  }

  global.MoyuLoader = {
    setProgress: setProgress,
    finish: finish
  };

  startSimulation();
})(window);
