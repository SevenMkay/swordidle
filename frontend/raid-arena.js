/* 山海协作秘境 · 2.5D 水墨实时 5v1 史诗副本战场（PC / 移动端共用，3分钟+ 三阶段协同激战） */
(function (root) {
  'use strict';

  const ROLE_META = {
    burst:    { short: '爆', name: '破穹爆发', col: '#b83b28', hero: './assets/hero-ink/hero_ember.png' },
    aoe:      { short: '群', name: '疾风群攻', col: '#c48324', hero: './assets/hero-ink/hero_ember.png' },
    buffer:   { short: '拐', name: '灵韵增益', col: '#2d689c', hero: './assets/hero-ink/hero_mist.png' },
    buff:     { short: '拐', name: '灵韵增益', col: '#2d689c', hero: './assets/hero-ink/hero_mist.png' },
    healer:   { short: '奶', name: '寒渊治疗', col: '#2f7d4f', hero: './assets/hero-ink/hero_lotus.png' },
    heal:     { short: '奶', name: '寒渊治疗', col: '#2f7d4f', hero: './assets/hero-ink/hero_lotus.png' },
    tank:     { short: '坦', name: '玄岳护盾', col: '#6d5333', hero: './assets/hero-ink/hero_sun.png' },
    balanced: { short: '均', name: '太极均衡', col: '#3d5c54', hero: './assets/hero-ink/hero_bamboo.png' },
  };

  const BOSS_IMG_BY_ID = {
    raid_bamboo_demon: './assets/boss-ink/boss_bamboo_demon.png',
    raid_blood_abyss:  './assets/boss-ink/boss_blood_abyss.png',
    raid_taixu_titan:  './assets/boss-ink/boss_taixu_titan.png',
  };

  const THEME_PALETTE = {
    bamboo: { skyTop: '#ece7d8', skyBot: '#d9d3c0', mist: 'rgba(42, 92, 74, 0.16)', accent: '#2f7d4f', aura: 'rgba(47, 125, 79, 0.34)' },
    abyss:  { skyTop: '#ebe1d6', skyBot: '#d4c3b6', mist: 'rgba(148, 38, 30, 0.16)', accent: '#a82c22', aura: 'rgba(176, 44, 34, 0.36)' },
    taixu:  { skyTop: '#e7e8ee', skyBot: '#cfd2de', mist: 'rgba(56, 74, 122, 0.16)', accent: '#36568c', aura: 'rgba(62, 96, 158, 0.35)' },
  };

  const STYLE_ID = 'raid-arena-v3-style';
  const OVERLAY_ID = 'raid-arena-overlay';
  const imgCache = Object.create(null);

  let rafId = null;
  let activeSession = null;
  let speedMult = 1;

  function loadImg(src) {
    if (!src) return null;
    if (imgCache[src]) return imgCache[src];
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.src = src + (src.includes('?') ? '' : '?v=sw136');
    imgCache[src] = im;
    return im;
  }

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function fmt(n) {
    const v = Math.round(Number(n || 0));
    if (v >= 100000000) return `${(v / 100000000).toFixed(2)}亿`;
    if (v >= 10000) return `${(v / 10000).toFixed(1)}万`;
    return v.toLocaleString('zh-CN');
  }

  function fmtClock(sec) {
    const s = Math.max(0, Math.floor(Number(sec || 0)));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function fmtRewardItem(it) {
    if (it && typeof it === 'object') return `${it.name || it.item_id || '奇珍'}×${it.qty || 1}`;
    return String(it || '');
  }

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = `
      .ra-overlay {
        position: fixed; inset: 0; z-index: 9990;
        background: rgba(14, 12, 10, 0.84);
        display: flex; align-items: center; justify-content: center;
        padding: 10px;
      }
      .ra-overlay[hidden] { display: none !important; }
      .ra-card {
        width: min(980px, 98vw); height: min(740px, 94vh);
        background: linear-gradient(180deg, #f6f1e4 0%, #eae0cb 100%);
        border: 2px solid #8a6d3b; border-radius: 10px;
        box-shadow: 0 22px 54px rgba(0, 0, 0, 0.55);
        display: flex; flex-direction: column; overflow: hidden;
        color: #231f1a; font-family: "Noto Serif SC", "Songti SC", serif;
      }
      .ra-head {
        display: flex; align-items: center; justify-content: space-between;
        padding: 8px 12px; background: #231e19; color: #f4e6c4;
        border-bottom: 1px solid #8a6d3b; gap: 8px; flex-shrink: 0;
      }
      .ra-head-l { display: flex; align-items: center; gap: 7px; min-width: 0; flex-wrap: wrap; }
      .ra-seal {
        background: #9e2a22; color: #fffdf7; font-weight: 800; font-size: 11px;
        padding: 2px 6px; border-radius: 3px; flex-shrink: 0;
      }
      .ra-title { font-size: 14px; font-weight: 800; white-space: nowrap; }
      .ra-pill {
        font-size: 11px; background: rgba(244, 230, 196, 0.14);
        border: 1px solid rgba(244, 230, 196, 0.34); border-radius: 99px;
        padding: 1px 8px; color: #ffe6a8; white-space: nowrap;
      }
      .ra-pill.is-phase { background: rgba(158, 42, 34, 0.36); border-color: rgba(224, 96, 84, 0.55); color: #ffd4ce; }
      .ra-pill.is-cohesion { background: rgba(47, 125, 79, 0.34); border-color: rgba(114, 198, 150, 0.52); color: #ccf5dc; }
      .ra-head-r { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
      .ra-btn {
        border: 1px solid rgba(244, 230, 196, 0.4); background: rgba(255, 253, 247, 0.12);
        color: #f4e6c4; border-radius: 4px; padding: 3px 9px; font-size: 11px; cursor: pointer;
      }
      .ra-btn:hover { background: rgba(244, 230, 196, 0.25); }
      .ra-btn.is-primary { background: #9e2a22; border-color: #c84b31; color: #fffdf7; font-weight: 700; }

      .ra-boss-hud {
        padding: 7px 12px 6px; background: rgba(35, 30, 25, 0.06);
        border-bottom: 1px solid rgba(46, 40, 34, 0.12); flex-shrink: 0;
      }
      .ra-boss-top { display: flex; justify-content: space-between; align-items: center; font-size: 12px; font-weight: 700; margin-bottom: 4px; gap: 8px; }
      .ra-boss-track { position: relative; height: 13px; background: rgba(35, 31, 26, 0.16); border-radius: 99px; overflow: hidden; }
      .ra-boss-fill { height: 100%; background: linear-gradient(90deg, #8a1f16, #c93f2b); transition: width 0.15s linear; }
      .ra-boss-fill.is-p2 { background: linear-gradient(90deg, #a62a16, #dc6522); }
      .ra-boss-fill.is-p3 { background: linear-gradient(90deg, #7e1330, #d42b44); }
      .ra-boss-shield-bar {
        position: absolute; inset: 0; background: linear-gradient(90deg, rgba(212, 168, 62, 0.85), rgba(255, 224, 128, 0.92));
        transition: width 0.15s linear; pointer-events: none;
      }
      .ra-cast-wrap {
        margin-top: 4px; display: flex; align-items: center; gap: 8px; font-size: 11px; color: #8c2218; font-weight: 700;
      }
      .ra-cast-wrap[hidden] { display: none; }
      .ra-cast-track { flex: 1; height: 6px; background: rgba(140, 34, 24, 0.16); border-radius: 99px; overflow: hidden; }
      .ra-cast-fill { height: 100%; background: linear-gradient(90deg, #c93f2b, #f09c32); }

      .ra-stage-wrap {
        position: relative; flex: 1; min-height: 260px; overflow: hidden;
        background: #ece5d5; border-bottom: 1px solid rgba(46, 40, 34, 0.16);
      }
      .ra-canvas { width: 100%; height: 100%; display: block; }
      .ra-banner {
        position: absolute; left: 50%; bottom: 8px; transform: translateX(-50%);
        background: rgba(30, 24, 19, 0.88); color: #ffe7b0; border: 1px solid #b58d47;
        border-radius: 99px; padding: 4px 14px; font-size: 11.5px; font-weight: 700;
        white-space: nowrap; max-width: 94%; overflow: hidden; text-overflow: ellipsis;
        pointer-events: none;
      }

      .ra-cmd-bar {
        display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px;
        padding: 7px 10px; background: #ede4d1; border-bottom: 1px solid rgba(46, 40, 34, 0.14);
        flex-shrink: 0;
      }
      .ra-cmd-btn {
        position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center;
        gap: 1px; padding: 6px 4px; border-radius: 6px; cursor: pointer;
        background: linear-gradient(180deg, #fffdf8 0%, #f1e8d4 100%);
        border: 1.5px solid rgba(138, 109, 59, 0.55); color: #26201a;
        transition: transform 0.12s ease, border-color 0.15s ease, box-shadow 0.15s ease;
      }
      .ra-cmd-btn:active:not(:disabled) { transform: scale(0.96); }
      .ra-cmd-btn:disabled { opacity: 0.56; cursor: not-allowed; }
      .ra-cmd-btn strong { font-size: 11.5px; line-height: 1.2; }
      .ra-cmd-btn small { font-size: 9.5px; color: #675a48; line-height: 1.15; }
      .ra-cmd-btn.is-urgent {
        border-color: #c83224; box-shadow: 0 0 0 2px rgba(200, 50, 36, 0.24);
        background: linear-gradient(180deg, #fff6f2 0%, #fae2d8 100%);
      }
      .ra-cmd-btn.is-ult-ready {
        border-color: #b87c1e; box-shadow: 0 0 10px rgba(212, 152, 46, 0.45);
        background: linear-gradient(180deg, #fffaf0 0%, #f6e1b2 100%);
      }

      .ra-bottom {
        display: grid; grid-template-columns: 1.15fr 1fr; gap: 8px;
        padding: 7px 10px 9px; max-height: 148px; overflow: hidden; flex-shrink: 0;
        background: rgba(246, 241, 228, 0.92);
      }
      .ra-meters { display: flex; flex-direction: column; gap: 3px; overflow-y: auto; }
      .ra-m-row {
        display: flex; align-items: center; gap: 5px; font-size: 10.5px;
        padding: 2px 5px; border-radius: 4px; background: rgba(255, 253, 247, 0.78);
        border: 1px solid rgba(46, 40, 34, 0.12);
      }
      .ra-m-badge {
        width: 17px; height: 17px; border-radius: 50%; color: #fff; font-size: 9.5px; font-weight: 800;
        display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
      }
      .ra-m-nm { width: 68px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex-shrink: 0; }
      .ra-m-hp { width: 46px; height: 5px; background: rgba(35,31,26,0.14); border-radius: 99px; overflow: hidden; flex-shrink: 0; }
      .ra-m-hp > i { display: block; height: 100%; background: #2f7d4f; }
      .ra-m-stat { flex: 1; text-align: right; color: #564c3f; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 10px; }

      .ra-log-col { display: flex; flex-direction: column; gap: 5px; min-height: 0; }
      .ra-result-box {
        padding: 6px 8px; border-radius: 6px; border: 1px solid rgba(138, 109, 59, 0.45);
        background: rgba(255, 253, 247, 0.9); font-size: 11px; line-height: 1.4;
      }
      .ra-result-box.is-win { border-color: #2f7d4f; background: rgba(47, 125, 79, 0.10); }
      .ra-result-box.is-lose { border-color: #9e2a22; background: rgba(158, 42, 34, 0.08); }
      .ra-log-strip {
        flex: 1; font-size: 10.5px; color: #4d453b; line-height: 1.45; overflow-y: auto;
        padding-right: 4px;
      }

      @media (max-width: 680px) {
        .ra-overlay { padding: 0; }
        .ra-card { width: 100vw; height: 100dvh; max-height: 100dvh; border-radius: 0; border: none; }
        .ra-head { padding: 7px 9px; }
        .ra-title { font-size: 13px; }
        .ra-stage-wrap { min-height: 240px; }
        .ra-cmd-bar { gap: 4px; padding: 6px 6px; }
        .ra-cmd-btn strong { font-size: 10.5px; }
        .ra-cmd-btn small { font-size: 8.5px; }
        .ra-bottom { grid-template-columns: 1fr; max-height: 156px; padding: 5px 8px 8px; gap: 5px; }
        .ra-log-col { max-height: 58px; }
      }
    `;
    document.head.appendChild(st);
  }

  function ensureOverlay() {
    ensureStyles();
    let el = document.getElementById(OVERLAY_ID);
    if (el) return el;
    el = document.createElement('div');
    el.id = OVERLAY_ID;
    el.className = 'ra-overlay';
    el.hidden = true;
    document.body.appendChild(el);
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-ra-close]')) {
        close();
      } else if (e.target.closest('[data-ra-speed]')) {
        speedMult = speedMult === 1 ? 2 : (speedMult === 2 ? 3 : 1);
        const b = el.querySelector('[data-ra-speed]');
        if (b) b.textContent = `${speedMult}× 速`;
      } else {
        const cmdBtn = e.target.closest('[data-ra-cmd]');
        if (cmdBtn && activeSession) {
          activeSession.triggerCmd(cmdBtn.getAttribute('data-ra-cmd'));
        }
      }
    });
    document.addEventListener('keydown', (e) => {
      if (!activeSession || el.hidden) return;
      if (e.key === '1') activeSession.triggerCmd('shield');
      else if (e.key === '2') activeSession.triggerCmd('cleanse');
      else if (e.key === '3') activeSession.triggerCmd('aoe');
      else if (e.key === '4') activeSession.triggerCmd('ult');
    });
    return el;
  }

  function close() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    activeSession = null;
    const el = document.getElementById(OVERLAY_ID);
    if (el) el.hidden = true;
  }

  function open(report) {
    if (!report || typeof report !== 'object') return;
    close();
    const el = ensureOverlay();

    const bossMax = Math.max(1, Number(report.boss_hp_max || 135000));
    const bossLeftTarget = Math.max(0, Number(report.boss_hp_left || 0));
    const totalDealt = Math.max(1, bossMax - bossLeftTarget);
    const isWin = Boolean(report.victory);
    const durationSec = Math.max(185, Number(report.duration_sec || 195));
    const themeKey = String(report.boss_theme || (report.raid_id === 'raid_blood_abyss' ? 'abyss' : (report.raid_id === 'raid_taixu_titan' ? 'taixu' : 'bamboo')));
    const pal = THEME_PALETTE[themeKey] || THEME_PALETTE.bamboo;
    const bossImgSrc = String(report.boss_img || BOSS_IMG_BY_ID[report.raid_id] || BOSS_IMG_BY_ID.raid_bamboo_demon);
    const bossImg = loadImg(bossImgSrc);

    const rawMembers = Array.isArray(report.members) && report.members.length ? report.members : [];
    const members = rawMembers.map((m, idx) => {
      const rm = ROLE_META[m.role] || ROLE_META.balanced;
      return {
        idx,
        isPlayer: Boolean(m.is_player),
        name: String(m.name || '同道'),
        role: String(m.role || 'balanced'),
        roleShort: rm.short,
        roleName: String(m.role_name || rm.name),
        col: rm.col,
        img: loadImg(rm.hero),
        maxHp: Math.max(1000, Number(m.max_hp || 4500)),
        hp: Math.max(1000, Number(m.max_hp || 4500)),
        hpEnd: m.alive === false ? 0 : Math.max(200, Number(m.hp_left || 1800)),
        shield: 0,
        poison: 0,
        lunge: 0,
        finalDmg: Math.max(0, Number(m.dmg || 0)),
        finalHeal: Math.max(0, Number(m.heal || 0)),
        finalShield: Math.max(0, Number(m.shield || 0)),
        finalBuff: Math.max(0, Number(m.buff_contrib || 0)),
        aliveEnd: m.alive !== false,
      };
    });

    const timeline = Array.isArray(report.timeline) && report.timeline.length
      ? report.timeline.map((ev) => ({ ...ev, fired: false, warnFired: false }))
      : [];
    const missingCn = (Array.isArray(report.missing_roles) ? report.missing_roles : [])
      .map((r) => ROLE_META[r]?.short || ROLE_META[r]?.name || r);
    const rw = report.rewards || {};
    const rwParts = [];
    if (Number(rw.gold || 0) > 0) rwParts.push(`灵金 +${fmt(rw.gold)}`);
    if (Array.isArray(rw.items)) rwParts.push(...rw.items.map(fmtRewardItem).filter(Boolean));

    el.innerHTML = `
      <div class="ra-card" role="dialog" aria-modal="true" aria-label="山海协作秘境实时战场">
        <div class="ra-head">
          <div class="ra-head-l">
            <span class="ra-seal">秘境</span>
            <span class="ra-title">${esc(report.raid_name || '山海协作秘境')}</span>
            <span class="ra-pill" id="ra-clock">00:00 / ${fmtClock(durationSec)}</span>
            <span class="ra-pill is-phase" id="ra-phase-pill">一阶段 · 试探</span>
            <span class="ra-pill is-cohesion" id="ra-cohesion-pill">配合 ${Number(report.cohesion_score || 75)} (${esc(report.cohesion_grade || 'A')})</span>
          </div>
          <div class="ra-head-r">
            <button type="button" class="ra-btn" data-ra-speed="1">${speedMult}× 速</button>
            <button type="button" class="ra-btn is-primary" data-ra-close="1">退出秘境</button>
          </div>
        </div>

        <div class="ra-boss-hud">
          <div class="ra-boss-top">
            <span>首领：${esc(report.boss_name || '秘境妖王')}${missingCn.length ? ` · 缺职：${esc(missingCn.join('、'))}` : ' · 五职齐备'}</span>
            <span id="ra-boss-hp-txt">${fmt(bossMax)} / ${fmt(bossMax)} (100%)</span>
          </div>
          <div class="ra-boss-track">
            <div class="ra-boss-fill" id="ra-boss-fill" style="width:100%"></div>
            <div class="ra-boss-shield-bar" id="ra-boss-shield-bar" style="width:0%"></div>
          </div>
          <div class="ra-cast-wrap" id="ra-cast-wrap" hidden>
            <span id="ra-cast-label">【点名重击】蓄力中...</span>
            <div class="ra-cast-track"><div class="ra-cast-fill" id="ra-cast-fill" style="width:0%"></div></div>
          </div>
        </div>

        <div class="ra-stage-wrap">
          <canvas class="ra-canvas" id="ra-canvas"></canvas>
          <div class="ra-banner" id="ra-banner">五人八卦剑阵已启，正与「${esc(report.boss_name || '妖王')}」展开 3 分钟史诗激战！</div>
        </div>

        <div class="ra-cmd-bar">
          <button type="button" class="ra-cmd-btn" data-ra-cmd="shield" id="ra-cmd-shield">
            <strong>[1] 玄岳举盾</strong>
            <small id="ra-cd-shield">拦截点名重击</small>
          </button>
          <button type="button" class="ra-cmd-btn" data-ra-cmd="cleanse" id="ra-cmd-cleanse">
            <strong>[2] 寒渊净灵</strong>
            <small id="ra-cd-cleanse">净化毒雾回春</small>
          </button>
          <button type="button" class="ra-cmd-btn" data-ra-cmd="aoe" id="ra-cmd-aoe">
            <strong>[3] 疾风清潮</strong>
            <small id="ra-cd-aoe">剑雨清剿妖潮</small>
          </button>
          <button type="button" class="ra-cmd-btn" data-ra-cmd="ult" id="ra-cmd-ult" disabled>
            <strong>[4] 八卦合击</strong>
            <small id="ra-cd-ult">灵韵 0%</small>
          </button>
        </div>

        <div class="ra-bottom">
          <div class="ra-meters" id="ra-meters">
            ${members.map((m) => `
              <div class="ra-m-row" data-ra-mrow="${m.idx}">
                <span class="ra-m-badge" style="background:${m.col}">${esc(m.roleShort)}</span>
                <span class="ra-m-nm">${esc(m.name)}</span>
                <span class="ra-m-hp"><i id="ra-mhp-${m.idx}" style="width:100%"></i></span>
                <span class="ra-m-stat" id="ra-mstat-${m.idx}">蓄势待发</span>
              </div>
            `).join('')}
          </div>
          <div class="ra-log-col">
            <div class="ra-result-box" id="ra-result-box" hidden></div>
            <div class="ra-log-strip" id="ra-log-strip"></div>
          </div>
        </div>
      </div>
    `;
    el.hidden = false;

    const canvas = el.querySelector('#ra-canvas');
    const ctx = canvas.getContext('2d');
    const clockEl = el.querySelector('#ra-clock');
    const phasePill = el.querySelector('#ra-phase-pill');
    const cohesionPill = el.querySelector('#ra-cohesion-pill');
    const hpFill = el.querySelector('#ra-boss-fill');
    const hpTxt = el.querySelector('#ra-boss-hp-txt');
    const shieldBar = el.querySelector('#ra-boss-shield-bar');
    const castWrap = el.querySelector('#ra-cast-wrap');
    const castLabel = el.querySelector('#ra-cast-label');
    const castFill = el.querySelector('#ra-cast-fill');
    const bannerEl = el.querySelector('#ra-banner');
    const resBox = el.querySelector('#ra-result-box');
    const logStrip = el.querySelector('#ra-log-strip');

    const cmdEls = {
      shield:  { btn: el.querySelector('#ra-cmd-shield'),  cd: el.querySelector('#ra-cd-shield') },
      cleanse: { btn: el.querySelector('#ra-cmd-cleanse'), cd: el.querySelector('#ra-cd-cleanse') },
      aoe:     { btn: el.querySelector('#ra-cmd-aoe'),     cd: el.querySelector('#ra-cd-aoe') },
      ult:     { btn: el.querySelector('#ra-cmd-ult'),     cd: el.querySelector('#ra-cd-ult') },
    };

    // Real-time simulation state
    let simTime = 0;
    let finished = false;
    let cohesion = Number(report.cohesion_score || 75);
    let synergyGauge = 25; // 0..100 for 五人八卦合击
    let bonusDmgRatio = 0; // small visual burst feedback
    let bossHitFlash = 0;
    let bossLunge = 0;
    let bossShield = 0; // 0..1
    let screenShake = 0;
    let buffLinkGlow = 0;
    let comboFlash = 0;
    let castState = null; // { title, start, dur, kind }
    let adds = []; // { id, x, y, hp, maxHp }
    let projectiles = []; // { x, y, tx, ty, p, col, size, isUlt }
    let floats = []; // { x, y, text, col, life, maxLife, big }
    let ripples = []; // { x, y, r, maxR, col, life, maxLife }
    let cds = { shield: 0, cleanse: 0, aoe: 0 };
    let nextAutoShot = 0.25;
    let nextBossSwing = 2.2;
    let lastTs = performance.now();
    let uiAcc = 0;

    function pushLog(msg) {
      if (bannerEl) bannerEl.textContent = msg;
      if (logStrip) {
        const div = document.createElement('div');
        div.textContent = `[${fmtClock(simTime)}] ${msg}`;
        logStrip.prepend(div);
        while (logStrip.children.length > 36) logStrip.lastChild.remove();
      }
    }

    function addCohesion(delta, tag) {
      cohesion = Math.max(0, Math.min(100, cohesion + delta));
      const gr = cohesion >= 92 ? 'S' : (cohesion >= 78 ? 'A' : (cohesion >= 62 ? 'B' : 'C'));
      if (cohesionPill) cohesionPill.textContent = `配合 ${Math.round(cohesion)} (${gr})`;
      if (tag) pushLog(`✨ 完美协同【${tag}】！配合度 +${delta}`);
    }

    function getMemberPos(idx, w, h) {
      const mobile = w < 520;
      // Staggered Bagua 5-cultivator formation on left side
      const layout = mobile
        ? [
            { x: 0.24, y: 0.44 }, // 0: player
            { x: 0.34, y: 0.56 }, // 1: tank vanguard
            { x: 0.14, y: 0.62 }, // 2: healer
            { x: 0.16, y: 0.36 }, // 3: buffer
            { x: 0.28, y: 0.72 }, // 4: dps/aoe
          ]
        : [
            { x: 0.22, y: 0.44 },
            { x: 0.33, y: 0.55 },
            { x: 0.11, y: 0.64 },
            { x: 0.13, y: 0.34 },
            { x: 0.25, y: 0.74 },
          ];
      const pt = layout[idx % layout.length];
      return { x: w * pt.x, y: h * pt.y };
    }

    function getBossPos(w, h) {
      return { x: w * (w < 520 ? 0.75 : 0.76), y: h * 0.50 };
    }

    function spawnFloat(x, y, text, col, big = false) {
      floats.push({ x, y, text, col, life: 0, maxLife: big ? 1.35 : 0.95, big });
    }

    function spawnRipple(x, y, maxR, col) {
      ripples.push({ x, y, r: 8, maxR, col, life: 0, maxLife: 0.75 });
    }

    function triggerCmd(cmd) {
      if (finished) return;
      const w = canvas.clientWidth || 640;
      const h = canvas.clientHeight || 320;
      const bp = getBossPos(w, h);

      if (cmd === 'shield' && cds.shield <= 0) {
        cds.shield = 14;
        members.forEach((m, i) => {
          m.shield = m.maxHp * 0.35;
          const p = getMemberPos(i, w, h);
          spawnRipple(p.x, p.y, 44, '#d4a238');
          spawnFloat(p.x, p.y - 24, '+玄岳盾', '#9e6b14');
        });
        synergyGauge = Math.min(100, synergyGauge + 14);
        if (castState && castState.kind === 'snipe') {
          castState = null;
          addCohesion(8, '天衣无缝 · 玄岳拦截');
        } else {
          pushLog('🛡 指挥【玄岳举盾】：全队凝聚厚土剑罡护盾！');
        }
      } else if (cmd === 'cleanse' && cds.cleanse <= 0) {
        cds.cleanse = 14;
        const hadPoison = members.some((m) => m.poison > 0);
        members.forEach((m, i) => {
          m.poison = 0;
          m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.26);
          const p = getMemberPos(i, w, h);
          spawnRipple(p.x, p.y, 48, '#2f9e66');
          spawnFloat(p.x, p.y - 24, `+${fmt(m.maxHp * 0.26)}`, '#1f8a4c');
        });
        synergyGauge = Math.min(100, synergyGauge + 14);
        if (hadPoison || (castState && castState.kind === 'poison')) {
          castState = null;
          addCohesion(8, '妙手回春 · 寒渊净灵');
        } else {
          pushLog('💚 指挥【寒渊净灵】：青莲甘霖洒满剑阵，全队回春！');
        }
      } else if (cmd === 'aoe' && cds.aoe <= 0) {
        cds.aoe = 12;
        const hadAdds = adds.length > 0;
        adds.forEach((ad) => {
          spawnRipple(ad.x * w, ad.y * h, 46, '#d98a22');
          spawnFloat(ad.x * w, ad.y * h - 14, '清剿!', '#c47214', true);
        });
        adds = [];
        bossHitFlash = 0.28;
        spawnRipple(bp.x, bp.y, 70, '#c48324');
        synergyGauge = Math.min(100, synergyGauge + 16);
        if (hadAdds) {
          addCohesion(8, '风卷残云 · 瞬清妖潮');
        } else {
          pushLog('🌪 指挥【疾风清潮】：青霜剑雨横扫全场！');
        }
      } else if (cmd === 'ult' && synergyGauge >= 100) {
        synergyGauge = 0;
        comboFlash = 1.2;
        screenShake = 12;
        bossHitFlash = 0.45;
        bossShield = 0;
        bonusDmgRatio = Math.min(0.06, bonusDmgRatio + 0.02);
        members.forEach((m, i) => {
          m.lunge = 0.35;
          const p = getMemberPos(i, w, h);
          projectiles.push({ x: p.x, y: p.y - 12, tx: bp.x, ty: bp.y, p: 0, col: m.col, size: 12, isUlt: true });
        });
        spawnRipple(bp.x, bp.y, 130, '#d43828');
        spawnFloat(bp.x, bp.y - 44, `八卦合击 -${fmt(Math.round(totalDealt * 0.055))}`, '#b81d13', true);
        addCohesion(10, '五人八卦合击 · 太极破穹斩');
      }
    }

    activeSession = { triggerCmd };

    function resizeCanvas() {
      const rect = canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = Math.max(300, Math.floor(rect.width));
      const ch = Math.max(220, Math.floor(rect.height));
      if (canvas.width !== Math.floor(cw * dpr) || canvas.height !== Math.floor(ch * dpr)) {
        canvas.width = Math.floor(cw * dpr);
        canvas.height = Math.floor(ch * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w: cw, h: ch };
    }

    function stepSimulation(dt, w, h) {
      const sDt = dt * speedMult;
      simTime = Math.min(durationSec, simTime + sDt);
      const prog = Math.min(1, simTime / durationSec);
      const bp = getBossPos(w, h);

      // Cooldowns & gauge
      cds.shield = Math.max(0, cds.shield - sDt);
      cds.cleanse = Math.max(0, cds.cleanse - sDt);
      cds.aoe = Math.max(0, cds.aoe - sDt);
      synergyGauge = Math.min(100, synergyGauge + sDt * 4.2);

      bossHitFlash = Math.max(0, bossHitFlash - dt);
      bossLunge = Math.max(0, bossLunge - dt);
      screenShake = Math.max(0, screenShake - dt * 24);
      buffLinkGlow = Math.max(0, buffLinkGlow - dt * 0.35);
      comboFlash = Math.max(0, comboFlash - dt);
      if (bossShield > 0) bossShield = Math.max(0, bossShield - sDt * 0.085);

      // Timeline warnings (3s ahead) & triggers
      for (const ev of timeline) {
        if (!ev.warnFired && (ev.type === 'snipe' || ev.type === 'poison' || ev.type === 'shield') && simTime >= ev.t - 3.2 && simTime < ev.t) {
          ev.warnFired = true;
          castState = { title: `【${ev.title}】蓄力中`, start: simTime, dur: 3.2, kind: ev.type };
        }
        if (!ev.fired && simTime >= ev.t) {
          ev.fired = true;
          castState = null;
          pushLog(ev.text);
          if (ev.type === 'buff_link') {
            buffLinkGlow = 1.0;
            spawnRipple(bp.x * 0.3, h * 0.5, 90, '#2d689c');
          } else if (ev.type === 'snipe') {
            bossLunge = 0.35;
            screenShake = 8;
            const tkIdx = members.findIndex((m) => m.role === 'tank');
            const tgtIdx = tkIdx >= 0 ? tkIdx : Math.min(members.length - 1, 1);
            const p = getMemberPos(tgtIdx, w, h);
            if (ev.ok) {
              members[tgtIdx].shield = members[tgtIdx].maxHp * 0.3;
              spawnRipple(p.x, p.y, 52, '#d4a238');
              spawnFloat(p.x, p.y - 26, '玄岳格挡!', '#a66d1c', true);
            } else {
              members[tgtIdx].hp = Math.max(members[tgtIdx].maxHp * 0.15, members[tgtIdx].hp - members[tgtIdx].maxHp * 0.34);
              spawnFloat(p.x, p.y - 26, `-${fmt(members[tgtIdx].maxHp * 0.34)}`, '#b82218', true);
            }
          } else if (ev.type === 'poison') {
            members.forEach((m, i) => {
              const p = getMemberPos(i, w, h);
              if (ev.ok) {
                m.poison = 0;
                m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.22);
                spawnRipple(p.x, p.y, 40, '#2f9e66');
                spawnFloat(p.x, p.y - 20, '净灵回春', '#1f8a4c');
              } else {
                m.poison = 1;
                m.hp = Math.max(m.maxHp * 0.12, m.hp - m.maxHp * 0.18);
                spawnFloat(p.x, p.y - 20, '中毒!', '#7a2c8a');
              }
            });
          } else if (ev.type === 'adds') {
            adds = [
              { x: 0.55, y: 0.32, hp: 100, maxHp: 100 },
              { x: 0.58, y: 0.52, hp: 100, maxHp: 100 },
              { x: 0.54, y: 0.72, hp: 100, maxHp: 100 },
            ];
            if (ev.ok) {
              setTimeout(() => {
                if (!activeSession || finished) return;
                adds = [];
                spawnRipple(w * 0.56, h * 0.52, 80, '#c48324');
                spawnFloat(w * 0.56, h * 0.44, '疾风清场!', '#b87214', true);
              }, Math.round(2200 / speedMult));
            }
          } else if (ev.type === 'shield') {
            bossShield = 1.0;
            spawnRipple(bp.x, bp.y, 92, '#d4a238');
          } else if (ev.type === 'phase2' || ev.type === 'phase3') {
            screenShake = 11;
            spawnRipple(bp.x, bp.y, 125, '#b82218');
          } else if (ev.type === 'combo_ult') {
            comboFlash = 1.0;
            screenShake = 10;
            bossHitFlash = 0.4;
            members.forEach((m, i) => {
              const p = getMemberPos(i, w, h);
              projectiles.push({ x: p.x, y: p.y - 10, tx: bp.x, ty: bp.y, p: 0, col: m.col, size: 11, isUlt: true });
            });
            spawnFloat(bp.x, bp.y - 40, '五人八卦合击!', '#b81d13', true);
          }
        }
      }

      // Continuous 5-cultivator flying sword volleys
      nextAutoShot -= sDt;
      if (nextAutoShot <= 0 && members.length) {
        nextAutoShot = 0.42 + Math.random() * 0.25;
        const shooter = members[Math.floor(Math.random() * members.length)];
        shooter.lunge = 0.18;
        const sp = getMemberPos(shooter.idx, w, h);
        const tgt = adds.length ? { x: adds[0].x * w, y: adds[0].y * h } : bp;
        projectiles.push({
          x: sp.x + 18, y: sp.y - 10,
          tx: tgt.x + (Math.random() * 26 - 13), ty: tgt.y + (Math.random() * 26 - 13),
          p: 0, col: shooter.col, size: shooter.role === 'burst' ? 7 : 5, isUlt: false,
        });
        if (adds.length) {
          adds[0].hp -= 28;
          if (adds[0].hp <= 0) adds.shift();
        }
      }

      // Boss counter-swings
      nextBossSwing -= sDt;
      if (nextBossSwing <= 0 && members.length) {
        nextBossSwing = 2.6 + Math.random() * 1.2;
        bossLunge = 0.22;
        const tkIdx = members.findIndex((m) => m.role === 'tank');
        const tIdx = tkIdx >= 0 ? tkIdx : Math.floor(Math.random() * members.length);
        const m = members[tIdx];
        const hit = m.maxHp * (m.role === 'tank' ? 0.08 : 0.11);
        if (m.shield > 0) {
          m.shield = Math.max(0, m.shield - hit);
        } else {
          m.hp = Math.max(m.aliveEnd ? m.maxHp * 0.22 : m.maxHp * 0.05, m.hp - hit);
        }
        const p = getMemberPos(tIdx, w, h);
        spawnFloat(p.x, p.y - 18, `-${fmt(hit)}`, '#9e2a22');
      }

      // Update projectiles, floats, ripples, lunges
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const pr = projectiles[i];
        pr.p += dt * (pr.isUlt ? 2.4 : 3.2);
        if (pr.p >= 1) {
          bossHitFlash = Math.max(bossHitFlash, pr.isUlt ? 0.35 : 0.14);
          const tickDmg = Math.max(120, Math.round((totalDealt / (durationSec * 2.1)) * (pr.isUlt ? 4.2 : (0.75 + Math.random() * 0.6))));
          spawnFloat(pr.tx, pr.ty - 14, `-${fmt(tickDmg)}`, pr.isUlt ? '#b81d13' : '#8f2518', pr.isUlt);
          projectiles.splice(i, 1);
        }
      }
      for (let i = floats.length - 1; i >= 0; i--) {
        floats[i].life += dt;
        if (floats[i].life >= floats[i].maxLife) floats.splice(i, 1);
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        ripples[i].life += dt;
        if (ripples[i].life >= ripples[i].maxLife) ripples.splice(i, 1);
      }
      members.forEach((m) => {
        m.lunge = Math.max(0, m.lunge - dt);
        if (m.poison > 0) m.hp = Math.max(m.maxHp * 0.12, m.hp - m.maxHp * 0.015 * sDt);
      });

      // Throttled HUD updates (6Hz)
      uiAcc += dt;
      if (uiAcc >= 0.16 || prog >= 1) {
        uiAcc = 0;
        const effProg = Math.min(1, prog + bonusDmgRatio * (1 - prog));
        const hpNow = prog >= 1 ? bossLeftTarget : Math.max(bossLeftTarget, Math.round(bossMax - totalDealt * effProg));
        const pct = Math.max(0, Math.min(100, Math.round((hpNow / bossMax) * 100)));
        if (clockEl) clockEl.textContent = `${fmtClock(simTime)} / ${fmtClock(durationSec)}`;
        if (hpFill) {
          hpFill.style.width = `${pct}%`;
          hpFill.classList.toggle('is-p2', pct <= 65 && pct > 30);
          hpFill.classList.toggle('is-p3', pct <= 30);
        }
        if (hpTxt) hpTxt.textContent = `${fmt(hpNow)} / ${fmt(bossMax)} (${pct}%)`;
        if (shieldBar) shieldBar.style.width = `${Math.round(bossShield * 28)}%`;
        if (phasePill) {
          phasePill.textContent = pct <= 30 ? '三阶段 · 决死狂暴' : (pct <= 65 ? '二阶段 · 真身觉醒' : '一阶段 · 试探');
        }
        if (castWrap) {
          if (castState) {
            const cp = Math.max(0, Math.min(100, ((simTime - castState.start) / castState.dur) * 100));
            castWrap.hidden = false;
            if (castLabel) castLabel.textContent = `${castState.title} (${Math.max(0, castState.dur - (simTime - castState.start)).toFixed(1)}s)`;
            if (castFill) castFill.style.width = `${cp}%`;
          } else {
            castWrap.hidden = true;
          }
        }
        // Tactical command buttons
        cmdEls.shield.btn.disabled = cds.shield > 0;
        cmdEls.shield.btn.classList.toggle('is-urgent', Boolean(castState && castState.kind === 'snipe' && cds.shield <= 0));
        cmdEls.shield.cd.textContent = cds.shield > 0 ? `冷却 ${Math.ceil(cds.shield)}s` : (castState?.kind === 'snipe' ? '快拦截!' : '拦截点名重击');

        cmdEls.cleanse.btn.disabled = cds.cleanse > 0;
        const poisonedNow = members.some((m) => m.poison > 0) || castState?.kind === 'poison';
        cmdEls.cleanse.btn.classList.toggle('is-urgent', Boolean(poisonedNow && cds.cleanse <= 0));
        cmdEls.cleanse.cd.textContent = cds.cleanse > 0 ? `冷却 ${Math.ceil(cds.cleanse)}s` : (poisonedNow ? '快净化!' : '净化毒雾回春');

        cmdEls.aoe.btn.disabled = cds.aoe > 0;
        cmdEls.aoe.btn.classList.toggle('is-urgent', adds.length > 0 && cds.aoe <= 0);
        cmdEls.aoe.cd.textContent = cds.aoe > 0 ? `冷却 ${Math.ceil(cds.aoe)}s` : (adds.length > 0 ? `清怪(${adds.length})` : '剑雨清剿妖潮');

        const ultReady = synergyGauge >= 100;
        cmdEls.ult.btn.disabled = !ultReady;
        cmdEls.ult.btn.classList.toggle('is-ult-ready', ultReady);
        cmdEls.ult.cd.textContent = ultReady ? '满灵韵·释放!' : `灵韵 ${Math.floor(synergyGauge)}%`;

        members.forEach((m) => {
          const hpEl = el.querySelector(`#ra-mhp-${m.idx}`);
          const stEl = el.querySelector(`#ra-mstat-${m.idx}`);
          if (hpEl) hpEl.style.width = `${Math.max(0, Math.min(100, Math.round((m.hp / m.maxHp) * 100)))}%`;
          if (stEl) {
            const parts = [`伤 ${fmt(m.finalDmg * prog)}`];
            if (m.finalShield > 0) parts.push(`盾 ${fmt(m.finalShield * prog)}`);
            if (m.finalHeal > 0) parts.push(`疗 ${fmt(m.finalHeal * prog)}`);
            if (m.finalBuff > 0) parts.push(`拐 ${fmt(m.finalBuff * prog)}`);
            stEl.textContent = parts.join(' · ');
          }
        });
      }

      if (prog >= 1 && !finished) {
        finished = true;
        if (bannerEl) {
          bannerEl.textContent = isWin
            ? `🏆 破阵告捷！历经 ${fmtClock(durationSec)} 焦灼协作，斩杀「${report.boss_name}」！`
            : `⚔ 历经 ${fmtClock(durationSec)} 苦战暂未破阵（余血 ${fmt(bossLeftTarget)}），不扣今日次数`;
        }
        if (resBox) {
          resBox.hidden = false;
          resBox.className = `ra-result-box ${isWin ? 'is-win' : 'is-lose'}`;
          resBox.innerHTML = isWin
            ? `<b>破阵告捷（配合度 ${Math.round(cohesion)}）</b>${rwParts.length ? `<div>战利：<b>${esc(rwParts.join(' · '))}</b></div>` : ''}`
            : `<b>暂未破阵（不消耗次数）</b><div>余血 ${fmt(bossLeftTarget)} / ${fmt(bossMax)}${missingCn.length ? ` · 建议补齐【${esc(missingCn.join('、'))}】` : ''}</div>`;
        }
      }
    }

    function drawFrame(now, w, h) {
      const t = now * 0.001;
      ctx.save();
      if (screenShake > 0.2) {
        ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
      }

      // 1. Song-ink mountain & rice-paper sky backdrop
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, pal.skyTop);
      grad.addColorStop(1, pal.skyBot);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Distant ink mountain silhouettes
      ctx.fillStyle = 'rgba(46, 54, 49, 0.11)';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.72);
      ctx.quadraticCurveTo(w * 0.18, h * 0.36, w * 0.38, h * 0.62);
      ctx.quadraticCurveTo(w * 0.62, h * 0.28, w * 0.85, h * 0.58);
      ctx.lineTo(w, h * 0.48);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // 2.5D Bagua stone arena floor ellipse
      ctx.save();
      ctx.translate(w * 0.5, h * 0.66);
      ctx.scale(1, 0.36);
      ctx.strokeStyle = 'rgba(138, 109, 59, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(w * 0.44, 340), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(w * 0.30, 230), t * 0.15, t * 0.15 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 2. Buffer Bagua energy links connecting all 5 cultivators
      const hasBuffer = members.some((m) => m.role === 'buffer' || m.role === 'buff');
      if (hasBuffer) {
        const bfIdx = members.findIndex((m) => m.role === 'buffer' || m.role === 'buff');
        const bfp = getMemberPos(bfIdx, w, h);
        ctx.save();
        ctx.strokeStyle = `rgba(45, 118, 168, ${0.22 + buffLinkGlow * 0.42 + Math.sin(t * 3) * 0.06})`;
        ctx.lineWidth = 1.6 + buffLinkGlow * 1.6;
        ctx.setLineDash([6, 5]);
        members.forEach((m, i) => {
          if (i === bfIdx) return;
          const p = getMemberPos(i, w, h);
          ctx.beginPath();
          ctx.moveTo(bfp.x, bfp.y);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        });
        ctx.restore();
      }

      // 3. Draw 5 cultivators with real Song-ink hero art
      const heroSize = w < 520 ? 54 : 74;
      members.forEach((m, i) => {
        const p = getMemberPos(i, w, h);
        const bob = Math.sin(t * 2.8 + i * 1.2) * 3;
        const lx = p.x + m.lunge * 48;
        const ly = p.y + bob;

        // Ground shadow & role halo
        ctx.save();
        ctx.fillStyle = 'rgba(26, 22, 18, 0.20)';
        ctx.beginPath();
        ctx.ellipse(lx, p.y + heroSize * 0.42, heroSize * 0.34, heroSize * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = m.col;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(lx, p.y + heroSize * 0.42, heroSize * 0.40, heroSize * 0.15, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Hero sprite (real hero-ink PNG)
        if (m.img && m.img.complete && m.img.naturalWidth > 0) {
          ctx.drawImage(m.img, lx - heroSize * 0.5, ly - heroSize * 0.52, heroSize, heroSize);
        } else {
          ctx.fillStyle = m.col;
          ctx.beginPath();
          ctx.arc(lx, ly, heroSize * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }

        // Shield dome if shielded
        if (m.shield > 0) {
          ctx.strokeStyle = 'rgba(214, 162, 52, 0.82)';
          ctx.fillStyle = 'rgba(244, 212, 118, 0.14)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(lx, ly, heroSize * 0.52, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        // Poison ring
        if (m.poison > 0) {
          ctx.strokeStyle = 'rgba(136, 52, 158, 0.78)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(lx, ly, heroSize * 0.48, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Nameplate & mini HP bar
        ctx.font = '700 10px "Noto Serif SC", serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#231e19';
        ctx.fillText(`${m.roleShort}·${m.name.slice(0, 5)}`, lx, ly - heroSize * 0.56);
        const bw = 42;
        ctx.fillStyle = 'rgba(30,24,18,0.35)';
        ctx.fillRect(lx - bw / 2, ly - heroSize * 0.52, bw, 4);
        ctx.fillStyle = m.poison > 0 ? '#8c34a2' : '#2f8a54';
        ctx.fillRect(lx - bw / 2, ly - heroSize * 0.52, bw * Math.max(0, Math.min(1, m.hp / m.maxHp)), 4);
        ctx.restore();
      });

      // 4. Draw summoned add minions
      adds.forEach((ad, idx) => {
        const ax = ad.x * w;
        const ay = ad.y * h + Math.sin(t * 4 + idx) * 3;
        ctx.save();
        ctx.fillStyle = 'rgba(38, 28, 24, 0.82)';
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ax, ay, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffcf70';
        ctx.fillRect(ax - 5, ay - 3, 3, 3);
        ctx.fillRect(ax + 2, ay - 3, 3, 3);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(ax - 16, ay - 22, 32, 4);
        ctx.fillStyle = '#c83b28';
        ctx.fillRect(ax - 16, ay - 22, 32 * Math.max(0, ad.hp / ad.maxHp), 4);
        ctx.restore();
      });

      // 5. Draw Boss (real Song-ink Boss PNG!)
      const bp = getBossPos(w, h);
      const bossSize = Math.min(w * 0.36, h * 0.80, 260);
      const bx = bp.x - bossLunge * 54;
      const by = bp.y + Math.sin(t * 2.1) * 5;

      ctx.save();
      // Boss demonic Bagua aura
      const auraGrad = ctx.createRadialGradient(bx, by, bossSize * 0.12, bx, by, bossSize * 0.62);
      auraGrad.addColorStop(0, pal.aura);
      auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(bx, by, bossSize * 0.62, 0, Math.PI * 2);
      ctx.fill();

      // Ground shadow
      ctx.fillStyle = 'rgba(20, 16, 12, 0.28)';
      ctx.beginPath();
      ctx.ellipse(bx, bp.y + bossSize * 0.40, bossSize * 0.34, bossSize * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Boss illustration
      if (bossImg && bossImg.complete && bossImg.naturalWidth > 0) {
        if (bossHitFlash > 0) ctx.filter = 'brightness(1.38) contrast(1.12)';
        ctx.drawImage(bossImg, bx - bossSize * 0.5, by - bossSize * 0.52, bossSize, bossSize);
        ctx.filter = 'none';
      }

      // Boss shield barrier if active
      if (bossShield > 0.02) {
        ctx.strokeStyle = `rgba(224, 174, 58, ${0.55 + Math.sin(t * 7) * 0.25})`;
        ctx.fillStyle = 'rgba(240, 200, 96, 0.14)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(bx, by, bossSize * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Red telegraph circle when Boss casting snipe
      if (castState && castState.kind === 'snipe') {
        ctx.strokeStyle = `rgba(208, 42, 32, ${0.5 + Math.sin(t * 10) * 0.35})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(bx, by, bossSize * 0.54, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();

      // 6. Flying sword projectiles
      projectiles.forEach((pr) => {
        const cx = pr.x + (pr.tx - pr.x) * pr.p;
        const cy = pr.y + (pr.ty - pr.y) * pr.p - Math.sin(pr.p * Math.PI) * (pr.isUlt ? 34 : 16);
        const ang = Math.atan2(pr.ty - pr.y, pr.tx - pr.x);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.strokeStyle = pr.col;
        ctx.lineWidth = pr.isUlt ? 4.5 : 2.5;
        ctx.beginPath();
        ctx.moveTo(-pr.size * 2.2, 0);
        ctx.lineTo(pr.size * 1.4, 0);
        ctx.stroke();
        ctx.fillStyle = '#fff9e6';
        ctx.beginPath();
        ctx.arc(pr.size * 1.2, 0, pr.isUlt ? 4 : 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // 7. Combo ultimate Bagua seal flash
      if (comboFlash > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.65, comboFlash * 0.65);
        ctx.strokeStyle = '#c83424';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, 90 + (1.2 - comboFlash) * 70, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 8. Ripples & floating numbers
      ripples.forEach((rp) => {
        const k = rp.life / rp.maxLife;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - k);
        ctx.strokeStyle = rp.col;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r + (rp.maxR - rp.r) * k, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      floats.forEach((fl) => {
        const k = fl.life / fl.maxLife;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - k * k);
        ctx.font = fl.big ? '900 17px "Noto Serif SC", serif' : '800 13px "Noto Serif SC", serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(255, 250, 240, 0.92)';
        ctx.strokeText(fl.text, fl.x, fl.y - k * 34);
        ctx.fillStyle = fl.col;
        ctx.fillText(fl.text, fl.x, fl.y - k * 34);
        ctx.restore();
      });

      ctx.restore();
    }

    function loop(now) {
      const dt = Math.min(0.08, Math.max(0.004, (now - lastTs) / 1000));
      lastTs = now;
      const { w, h } = resizeCanvas();
      if (!finished) {
        stepSimulation(dt, w, h);
      }
      drawFrame(now, w, h);
      rafId = requestAnimationFrame(loop);
    }

    pushLog(`⚔ 五人八卦剑阵展开！迎战「${report.boss_name || '秘境妖王'}」（预计激战 ${fmtClock(durationSec)}）`);
    rafId = requestAnimationFrame(loop);
  }

  root.RaidArena = { open, close };
})(window);
