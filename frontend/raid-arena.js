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
        position: relative; flex: 1; min-height: 220px; overflow: hidden;
        background: #ece5d5; border-bottom: 1px solid rgba(46, 40, 34, 0.16);
        display: flex; flex-direction: column;
      }
      .ra-canvas { width: 100%; height: 100%; display: block; cursor: pointer; }
      .ra-canvas[hidden] { display: none !important; }
      .ra-card-stage {
        position: relative; flex: 1; min-height: 0; padding: 8px 8px 28px;
        display: flex; flex-direction: column; justify-content: space-between; gap: 6px;
        background: radial-gradient(ellipse at 50% 45%, #fbf7ee 0%, #ebe1cd 100%);
        overflow: hidden;
      }
      .ra-card-stage[hidden] { display: none !important; }
      .ra-cc-boss-wrap { display: flex; justify-content: center; flex-shrink: 0; }
      .ra-cc-boss {
        position: relative; display: flex; align-items: center; gap: 10px;
        width: min(340px, 100%); padding: 7px 10px; border-radius: 9px; cursor: pointer;
        background: linear-gradient(180deg, #fdf3ef 0%, #f3ddd4 100%);
        border: 1.5px solid #a83226; box-shadow: 0 3px 10px rgba(138, 30, 22, 0.15);
        transition: transform 0.1s ease;
      }
      .ra-cc-boss:active { transform: scale(0.97); }
      .ra-cc-boss.is-hit { transform: translateY(-2px) scale(0.985); border-color: #d43828; }
      .ra-cc-boss-ava {
        width: 50px; height: 50px; border-radius: 50%; flex-shrink: 0;
        border: 2px solid #9c3326; background: #f5ebe0; overflow: hidden;
      }
      .ra-cc-boss-ava img { width: 100%; height: 100%; object-fit: cover; display: block; }
      .ra-cc-boss-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
      .ra-cc-boss-nm { font-size: 13px; font-weight: 800; color: #2b1814; display: flex; justify-content: space-between; align-items: center; gap: 6px; }
      .ra-cc-boss-sub { font-size: 10px; color: #7a4236; font-weight: 700; }
      .ra-cc-hp { position: relative; height: 8px; border-radius: 99px; background: rgba(35,31,26,0.16); overflow: hidden; }
      .ra-cc-hp > i { display: block; height: 100%; background: linear-gradient(90deg, #9e2a22, #d4523b); transition: width 0.14s ease-out; }
      .ra-cc-mid {
        flex: 1 1 28px; min-height: 28px; display: flex; flex-direction: column;
        align-items: center; justify-content: center; gap: 2px; text-align: center;
      }
      .ra-cc-clash {
        font-size: 13px; font-weight: 900; color: #8f2218;
        padding: 2px 10px; border-radius: 99px; background: rgba(255, 250, 240, 0.86);
        border: 1px solid rgba(158, 42, 34, 0.25); max-width: 96%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      }
      .ra-cc-tip { font-size: 9.5px; color: #756857; }
      .ra-cc-squad {
        display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 4px; flex-shrink: 0;
      }
      .ra-cc-mem {
        position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px;
        padding: 5px 3px 4px; border-radius: 7px;
        background: linear-gradient(180deg, #fbf8f0 0%, #eee5d2 100%);
        border: 1.5px solid rgba(37, 93, 79, 0.36); transition: transform 0.12s ease, border-color 0.14s ease;
      }
      .ra-cc-mem.is-self { border-color: #255d4f; background: linear-gradient(180deg, #f2faf6 0%, #e1efe8 100%); }
      .ra-cc-mem.is-lunge { transform: translateY(-5px); border-color: #b87c1e; }
      .ra-cc-mem-ava {
        position: relative; width: 32px; height: 32px; border-radius: 50%;
        border: 1.5px solid #255d4f; background: #f5eedf; overflow: hidden; flex-shrink: 0;
      }
      .ra-cc-mem-ava img { width: 100%; height: 100%; object-fit: cover; object-position: top; display: block; }
      .ra-cc-mem-role {
        position: absolute; right: 2px; top: 2px; width: 14px; height: 14px; border-radius: 50%;
        color: #fff; font-size: 8.5px; font-weight: 800; display: flex; align-items: center; justify-content: center;
      }
      .ra-cc-mem-nm { font-size: 9.5px; font-weight: 800; color: #1e1a15; width: 100%; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .ra-cc-mem-hp { width: 100%; height: 5px; border-radius: 99px; background: rgba(35,31,26,0.14); overflow: hidden; }
      .ra-cc-mem-hp > i { display: block; height: 100%; background: #2b7a64; transition: width 0.14s ease-out; }
      .ra-cc-mem-tag {
        font-size: 8.5px; font-weight: 800; color: #255d4f; min-height: 12px; line-height: 1.15;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%;
      }
      .ra-cc-pop {
        position: absolute; top: -8px; right: 8px; z-index: 6;
        padding: 1px 7px; border-radius: 99px; background: #a8281c; color: #fff8e8;
        font-size: 11px; font-weight: 900; pointer-events: none;
        animation: ra-pop-up 0.55s ease-out forwards;
      }
      @keyframes ra-pop-up {
        0% { opacity: 0; transform: translateY(6px) scale(0.85); }
        25% { opacity: 1; transform: translateY(-4px) scale(1.06); }
        100% { opacity: 0; transform: translateY(-20px) scale(0.95); }
      }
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
      } else if (e.target.closest('[data-ra-auto]')) {
        if (activeSession && typeof activeSession.toggleAuto === 'function') {
          activeSession.toggleAuto();
        }
      } else if (e.target.closest('[data-ra-view]')) {
        if (activeSession && typeof activeSession.toggleView === 'function') {
          activeSession.toggleView();
        }
      } else if (e.target.closest('[data-ra-strike]')) {
        if (activeSession && typeof activeSession.manualStrike === 'function') {
          activeSession.manualStrike();
        }
      } else {
        const cmdBtn = e.target.closest('[data-ra-cmd]');
        if (cmdBtn && activeSession) {
          activeSession.triggerCmd(cmdBtn.getAttribute('data-ra-cmd'), false);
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
    // sw168: Crisp, responsive ~42s raid pacing (down from 195s drag!), and manual skills genuinely accelerate boss kills (~15-22s)!
    const rawDurationSec = Math.max(40, Number(report.duration_sec || 195));
    const durationSec = 42;
    const timeScale = durationSec / rawDurationSec;
    const themeKey = String(report.boss_theme || (report.raid_id === 'raid_blood_abyss' ? 'abyss' : (report.raid_id === 'raid_taixu_titan' ? 'taixu' : 'bamboo')));
    const pal = THEME_PALETTE[themeKey] || THEME_PALETTE.bamboo;
    const bossImgSrc = String(report.boss_img || BOSS_IMG_BY_ID[report.raid_id] || BOSS_IMG_BY_ID.raid_bamboo_demon);
    const bossImg = loadImg(bossImgSrc);
    let cardMode = (() => {
      try {
        if (localStorage.getItem('swordidle_card_lite') === '1') return true;
      } catch (_) {}
      return document.body.classList.contains('is-card-lite') || window.innerWidth <= 560;
    })();
    let autoCast = true;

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
        imgSrc: rm.hero,
        img: loadImg(rm.hero),
        maxHp: Math.max(1000, Number(m.max_hp || 4500)),
        hp: Math.max(1000, Number(m.max_hp || 4500)),
        hpEnd: m.alive === false ? 0 : Math.max(200, Number(m.hp_left || 1800)),
        shield: 0,
        poison: 0,
        lunge: 0,
        skillTag: '',
        skillTagTimer: 0,
        autoSkillCd: 2.2 + idx * 1.1,
        finalDmg: Math.max(0, Number(m.dmg || 0)),
        finalHeal: Math.max(0, Number(m.heal || 0)),
        finalShield: Math.max(0, Number(m.shield || 0)),
        finalBuff: Math.max(0, Number(m.buff_contrib || 0)),
        aliveEnd: m.alive !== false,
      };
    });

    const timeline = Array.isArray(report.timeline) && report.timeline.length
      ? report.timeline.map((ev) => ({ ...ev, t: Math.max(1.5, Number(ev.t || 0) * timeScale), fired: false, warnFired: false }))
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
            <button type="button" class="ra-btn" data-ra-auto="1" id="ra-btn-auto">自动施法:开</button>
            <button type="button" class="ra-btn" data-ra-view="1" id="ra-btn-view">${cardMode ? '切画卷' : '切卡牌'}</button>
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
          <canvas class="ra-canvas" id="ra-canvas" data-ra-strike="1" ${cardMode ? 'hidden' : ''}></canvas>
          <div class="ra-card-stage" id="ra-card-stage" ${cardMode ? '' : 'hidden'}>
            <div class="ra-cc-boss-wrap">
              <div class="ra-cc-boss" id="ra-cc-boss" data-ra-strike="1">
                <div class="ra-cc-boss-ava"><img src="${esc(bossImgSrc)}" alt="${esc(report.boss_name || '秘境妖王')}"></div>
                <div class="ra-cc-boss-info">
                  <div class="ra-cc-boss-nm">
                    <span>${esc(report.boss_name || '秘境妖王')}</span>
                    <span class="ra-cc-boss-sub" id="ra-cc-phase">一阶段</span>
                  </div>
                  <div class="ra-cc-hp"><i id="ra-cc-boss-fill" style="width:100%"></i></div>
                  <div class="ra-cc-boss-sub" id="ra-cc-boss-hp">${fmt(bossMax)} / ${fmt(bossMax)} (100%)</div>
                </div>
              </div>
            </div>
            <div class="ra-cc-mid">
              <div class="ra-cc-clash" id="ra-cc-clash">⚔ 五人剑阵就绪 · 点击妖王或技能可瞬发加速斩杀</div>
              <div class="ra-cc-tip" id="ra-cc-tip">队员自动释放专属技能 · 手动补刀伤害大幅翻倍</div>
            </div>
            <div class="ra-cc-squad" id="ra-cc-squad">
              ${members.map((m) => `
                <div class="ra-cc-mem ${m.isPlayer ? 'is-self' : ''}" id="ra-ccm-${m.idx}">
                  <span class="ra-cc-mem-role" style="background:${m.col}">${esc(m.roleShort)}</span>
                  <div class="ra-cc-mem-ava"><img src="${esc(m.imgSrc)}" alt="${esc(m.name)}"></div>
                  <span class="ra-cc-mem-nm">${esc(m.name)}</span>
                  <div class="ra-cc-mem-hp"><i id="ra-ccm-hp-${m.idx}" style="width:100%"></i></div>
                  <span class="ra-cc-mem-tag" id="ra-ccm-tag-${m.idx}">${esc(m.roleName)}</span>
                </div>
              `).join('')}
            </div>
          </div>
          <div class="ra-banner" id="ra-banner">五人八卦剑阵已启！全队自动施法，手动释放技能可大幅加速斩杀「${esc(report.boss_name || '妖王')}」！</div>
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
    const cardStage = el.querySelector('#ra-card-stage');
    const ccBossEl = el.querySelector('#ra-cc-boss');
    const ccBossFill = el.querySelector('#ra-cc-boss-fill');
    const ccBossHpEl = el.querySelector('#ra-cc-boss-hp');
    const ccPhaseEl = el.querySelector('#ra-cc-phase');
    const ccClashEl = el.querySelector('#ra-cc-clash');
    const btnAutoEl = el.querySelector('#ra-btn-auto');
    const btnViewEl = el.querySelector('#ra-btn-view');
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

    // Real-time HP-driven simulation state (manual skills genuinely accelerate Boss kill!)
    let simTime = 0;
    let finished = false;
    let bossHpNow = bossMax;
    let manualStrikeCd = 0;
    let ultAutoDelay = 0;
    let cohesion = Number(report.cohesion_score || 75);
    let synergyGauge = 35; // 0..100 for 五人八卦合击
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
    let nextBossSwing = 2.0;
    let lastTs = performance.now();
    let uiAcc = 0;

    function popBossCard(text) {
      if (!cardMode || !ccBossEl) return;
      const pop = document.createElement('span');
      pop.className = 'ra-cc-pop';
      pop.textContent = text;
      ccBossEl.appendChild(pop);
      ccBossEl.classList.add('is-hit');
      setTimeout(() => ccBossEl.classList.remove('is-hit'), 120);
      setTimeout(() => pop.remove(), 560);
    }

    function applyBossDamage(dmg, label, isBig = false) {
      if (finished || dmg <= 0) return 0;
      const eff = Math.max(1, Math.round(dmg * (bossShield > 0 ? 0.72 : 1.0)));
      bossHpNow = Math.max(bossLeftTarget, bossHpNow - eff);
      bossHitFlash = Math.max(bossHitFlash, isBig ? 0.38 : 0.16);
      if (cardMode && ccClashEl && label) {
        ccClashEl.textContent = `${label} -${fmt(eff)}`;
      }
      if (isBig) popBossCard(`-${fmt(eff)}`);
      return eff;
    }

    function flashMemberSkill(m, tag, fxArt = '') {
      if (!m) return;
      m.lunge = 0.28;
      m.skillTag = tag;
      m.skillTagTimer = 2.4;
      if (cardMode) {
        const cardEl = el.querySelector(`#ra-ccm-${m.idx}`);
        const tagEl = el.querySelector(`#ra-ccm-tag-${m.idx}`);
        if (tagEl) tagEl.textContent = tag;
        if (cardEl && root.InkPixelFx && fxArt) {
          root.InkPixelFx.playOnCard(cardEl, fxArt, { scale: 1.05 });
        } else if (cardEl) {
          cardEl.classList.add('is-lunge');
          setTimeout(() => cardEl.classList.remove('is-lunge'), 220);
        }
      }
    }

    function playRaidCardStrike(caster, art, isCast = true, isCrit = false, isUlt = false) {
      if (!cardMode || !root.InkPixelFx || !ccBossEl) return;
      const srcEl = caster ? el.querySelector(`#ra-ccm-${caster.idx}`) : null;
      root.InkPixelFx.choreographStrike({
        arenaEl: cardStage,
        attackerEl: srcEl,
        targetEls: [ccBossEl],
        art: art || 'slash',
        isCast,
        isCrit,
        isUlt,
      });
    }

    function playRaidCardSupport(art) {
      if (!cardMode || !root.InkPixelFx) return;
      const cards = members.map((m) => el.querySelector(`#ra-ccm-${m.idx}`)).filter(Boolean);
      root.InkPixelFx.choreographSupport({ targetEls: cards, art });
    }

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

    function triggerCmd(cmd, isAuto = false) {
      if (finished) return;
      const w = canvas.clientWidth || 640;
      const h = canvas.clientHeight || 320;
      const bp = getBossPos(w, h);
      const manualMult = isAuto ? 1.0 : 1.48; // 手动释放享 +48% 爆发伤害加成，显著缩短击杀时间
      const prefix = isAuto ? '自动' : '手动';

      if (cmd === 'shield' && cds.shield <= 0) {
        cds.shield = 9.5;
        const tk = members.find((m) => m.role === 'tank') || members[1] || members[0];
        flashMemberSkill(tk, '🛡玄岳盾');
        playRaidCardSupport('ward');
        playRaidCardStrike(tk, 'slash', false, !isAuto, false);
        members.forEach((m, i) => {
          m.shield = m.maxHp * 0.38;
          const p = getMemberPos(i, w, h);
          spawnRipple(p.x, p.y, 44, '#d4a238');
          spawnFloat(p.x, p.y - 24, '+玄岳盾', '#9e6b14');
        });
        const burst = applyBossDamage(totalDealt * 0.048 * manualMult, `🛡 ${prefix}玄岳震击`, !isAuto);
        spawnFloat(bp.x, bp.y - 24, `玄岳震击 -${fmt(burst)}`, '#9e6b14', !isAuto);
        synergyGauge = Math.min(100, synergyGauge + (isAuto ? 14 : 22));
        if (castState && castState.kind === 'snipe') {
          castState = null;
          addCohesion(8, `${prefix}天衣无缝 · 玄岳拦截`);
        } else {
          pushLog(`🛡 ${prefix}【玄岳举盾】：全队护盾并反震妖王 -${fmt(burst)}！`);
        }
      } else if (cmd === 'cleanse' && cds.cleanse <= 0) {
        cds.cleanse = 9.5;
        const hl = members.find((m) => m.role === 'healer') || members[2] || members[0];
        flashMemberSkill(hl, '💚净灵回春');
        playRaidCardSupport('heal');
        playRaidCardStrike(hl, 'frost', true, !isAuto, false);
        const hadPoison = members.some((m) => m.poison > 0);
        members.forEach((m, i) => {
          m.poison = 0;
          m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.30);
          const p = getMemberPos(i, w, h);
          spawnRipple(p.x, p.y, 48, '#2f9e66');
          spawnFloat(p.x, p.y - 24, `+${fmt(m.maxHp * 0.30)}`, '#1f8a4c');
        });
        const burst = applyBossDamage(totalDealt * 0.044 * manualMult, `💚 ${prefix}寒渊净灵`, !isAuto);
        spawnFloat(bp.x, bp.y - 24, `净灵剑波 -${fmt(burst)}`, '#1f8a4c', !isAuto);
        synergyGauge = Math.min(100, synergyGauge + (isAuto ? 14 : 22));
        if (hadPoison || (castState && castState.kind === 'poison')) {
          castState = null;
          addCohesion(8, `${prefix}妙手回春 · 寒渊净灵`);
        } else {
          pushLog(`💚 ${prefix}【寒渊净灵】：全队回春并涤荡妖王 -${fmt(burst)}！`);
        }
      } else if (cmd === 'aoe' && cds.aoe <= 0) {
        cds.aoe = 8.0;
        const aoeM = members.find((m) => m.role === 'aoe' || m.role === 'burst') || members[4] || members[0];
        flashMemberSkill(aoeM, '🌪疾风剑雨');
        playRaidCardStrike(aoeM, 'lightning', true, true, false);
        const hadAdds = adds.length > 0;
        adds.forEach((ad) => {
          spawnRipple(ad.x * w, ad.y * h, 46, '#d98a22');
          spawnFloat(ad.x * w, ad.y * h - 14, '清剿!', '#c47214', true);
        });
        adds = [];
        const burst = applyBossDamage(totalDealt * 0.072 * manualMult, `🌪 ${prefix}疾风剑雨`, true);
        spawnRipple(bp.x, bp.y, 70, '#c48324');
        spawnFloat(bp.x, bp.y - 28, `疾风剑雨 -${fmt(burst)}`, '#b85a14', true);
        synergyGauge = Math.min(100, synergyGauge + (isAuto ? 16 : 24));
        if (hadAdds) {
          addCohesion(8, `${prefix}风卷残云 · 瞬清妖潮`);
        } else {
          pushLog(`🌪 ${prefix}【疾风清潮】：青霜剑雨轰击妖王 -${fmt(burst)}！`);
        }
      } else if (cmd === 'ult' && synergyGauge >= 100) {
        synergyGauge = 0;
        ultAutoDelay = 0;
        comboFlash = 1.2;
        screenShake = 12;
        bossShield = 0;
        const ultDmg = applyBossDamage(totalDealt * 0.145 * manualMult, `🔥 ${prefix}五人八卦合击`, true);
        const selfM = members.find((m) => m.isPlayer) || members[0];
        playRaidCardStrike(selfM, 'arcane', true, true, true);
        members.forEach((m, i) => {
          flashMemberSkill(m, '⚡八卦合击', m !== selfM ? 'charge' : '');
          const p = getMemberPos(i, w, h);
          projectiles.push({ x: p.x, y: p.y - 12, tx: bp.x, ty: bp.y, p: 0, col: m.col, size: 12, isUlt: true });
        });
        spawnRipple(bp.x, bp.y, 130, '#d43828');
        spawnFloat(bp.x, bp.y - 44, `八卦合击 -${fmt(ultDmg)}`, '#b81d13', true);
        addCohesion(10, `${prefix}五人八卦合击 · 太极破穹斩`);
      }
    }

    function manualStrike() {
      if (finished || manualStrikeCd > 0) return;
      manualStrikeCd = 0.42;
      const selfM = members.find((m) => m.isPlayer) || members[0];
      flashMemberSkill(selfM, '⚔御剑破锋');
      playRaidCardStrike(selfM, 'slash', false, true, false);
      const w = canvas.clientWidth || 640;
      const h = canvas.clientHeight || 320;
      const bp = getBossPos(w, h);
      const dmg = applyBossDamage(totalDealt * 0.024, '⚔ 主角御剑破锋', true);
      synergyGauge = Math.min(100, synergyGauge + 8);
      if (selfM) {
        const sp = getMemberPos(selfM.idx, w, h);
        projectiles.push({ x: sp.x + 18, y: sp.y - 10, tx: bp.x, ty: bp.y, p: 0, col: '#255d4f', size: 8, isUlt: false });
      }
      spawnFloat(bp.x, bp.y - 22, `破锋 -${fmt(dmg)}`, '#a8281c', true);
    }

    function toggleAuto() {
      autoCast = !autoCast;
      if (btnAutoEl) btnAutoEl.textContent = `自动施法:${autoCast ? '开' : '关'}`;
      pushLog(autoCast ? '✨ 已开启【全队自动施法】：队员将按冷却与机制自动释技' : '⏸ 已切换为【手动指挥施法】');
    }

    function toggleView() {
      cardMode = !cardMode;
      if (canvas) canvas.hidden = cardMode;
      if (cardStage) cardStage.hidden = !cardMode;
      if (btnViewEl) btnViewEl.textContent = cardMode ? '切画卷' : '切卡牌';
    }

    activeSession = { triggerCmd, toggleAuto, toggleView, manualStrike };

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
      manualStrikeCd = Math.max(0, manualStrikeCd - dt);
      synergyGauge = Math.min(100, synergyGauge + sDt * 7.8);

      // sw168: 队友全自动施法（坦/奶/群攻/增伤与合击按机制与冷却自动释放）
      if (autoCast) {
        const lowHp = members.some((m) => (m.hp / m.maxHp) < 0.65);
        const poisoned = members.some((m) => m.poison > 0);
        if (cds.shield <= 0 && ((castState && castState.kind === 'snipe') || lowHp || simTime > 3.0)) {
          triggerCmd('shield', true);
        }
        if (cds.cleanse <= 0 && ((castState && castState.kind === 'poison') || poisoned || lowHp || simTime > 5.0)) {
          triggerCmd('cleanse', true);
        }
        if (cds.aoe <= 0 && (adds.length > 0 || simTime > 2.2)) {
          triggerCmd('aoe', true);
        }
        if (synergyGauge >= 100) {
          ultAutoDelay += sDt;
          if (ultAutoDelay >= 1.1) {
            triggerCmd('ult', true);
          }
        } else {
          ultAutoDelay = 0;
        }
      }

      // 每位非玩家队员各自按独立冷却自动释放本命绝技，并造成真实削血
      members.forEach((m) => {
        if (m.skillTagTimer > 0) {
          m.skillTagTimer -= dt;
          if (m.skillTagTimer <= 0 && cardMode) {
            const tagEl = el.querySelector(`#ra-ccm-tag-${m.idx}`);
            if (tagEl) tagEl.textContent = m.roleName;
          }
        }
        if (!autoCast || m.isPlayer) return;
        m.autoSkillCd -= sDt;
        if (m.autoSkillCd <= 0) {
          m.autoSkillCd = 4.6 + Math.random() * 2.4;
          const skMap = {
            tank: ['🛡玄岳裂地', 0.014, 'slash'],
            healer: ['💚青莲剑诀', 0.012, 'frost'],
            buff: ['✨离火增伤阵', 0.016, 'fire'],
            aoe: ['🌪万剑归宗', 0.022, 'lightning'],
            burst: ['🔥天火斩', 0.025, 'fire'],
            balanced: ['⚔太虚剑气', 0.018, 'arcane'],
          };
          const [skName, skRatio, skArt] = skMap[m.role] || skMap.balanced;
          flashMemberSkill(m, skName);
          playRaidCardStrike(m, skArt, skArt !== 'slash', false, false);
          if (m.role === 'buff') buffLinkGlow = 0.85;
          const dmg = applyBossDamage(totalDealt * skRatio, `${m.name}·${skName}`, false);
          const sp = getMemberPos(m.idx, w, h);
          projectiles.push({ x: sp.x + 18, y: sp.y - 10, tx: bp.x, ty: bp.y, p: 0, col: m.col, size: 8, isUlt: false });
          spawnFloat(bp.x, bp.y - 18, `${skName} -${fmt(dmg)}`, m.col, false);
        }
      });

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

      // Continuous 5-cultivator flying sword volleys (real Boss HP deduction!)
      nextAutoShot -= sDt;
      if (nextAutoShot <= 0 && members.length) {
        nextAutoShot = 0.38 + Math.random() * 0.22;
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
          adds[0].hp -= 35;
          if (adds[0].hp <= 0) adds.shift();
        } else {
          const baseShotDmg = (totalDealt / (durationSec * 2.55)) * (0.8 + Math.random() * 0.45);
          applyBossDamage(baseShotDmg, `${shooter.name} 飞剑斩击`, false);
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
        if (cardMode && root.InkPixelFx && ccBossEl) {
          const tgtCard = el.querySelector(`#ra-ccm-${m.idx}`);
          if (tgtCard) {
            root.InkPixelFx.choreographStrike({
              arenaEl: null,
              attackerEl: ccBossEl,
              targetEls: [tgtCard],
              art: m.shield > 0 ? 'ward' : 'shadow',
              isCast: false,
              isCrit: false,
            });
          }
        }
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

      // Throttled HUD updates (6Hz) — driven by REAL bossHpNow!
      uiAcc += dt;
      const hpProg = Math.min(1, (bossMax - bossHpNow) / Math.max(1, totalDealt));
      const doneNow = (bossHpNow <= bossLeftTarget) || (prog >= 1);
      if (uiAcc >= 0.14 || doneNow) {
        uiAcc = 0;
        const hpNow = doneNow ? bossLeftTarget : Math.max(bossLeftTarget, Math.round(bossHpNow));
        const pct = Math.max(0, Math.min(100, Math.round((hpNow / bossMax) * 100)));
        const phaseTxt = pct <= 30 ? '三阶段 · 决死狂暴' : (pct <= 65 ? '二阶段 · 真身觉醒' : '一阶段 · 试探');
        if (clockEl) clockEl.textContent = `${fmtClock(simTime)} / ${fmtClock(durationSec)}`;
        if (hpFill) {
          hpFill.style.width = `${pct}%`;
          hpFill.classList.toggle('is-p2', pct <= 65 && pct > 30);
          hpFill.classList.toggle('is-p3', pct <= 30);
        }
        if (hpTxt) hpTxt.textContent = `${fmt(hpNow)} / ${fmt(bossMax)} (${pct}%)`;
        if (shieldBar) shieldBar.style.width = `${Math.round(bossShield * 28)}%`;
        if (phasePill) phasePill.textContent = phaseTxt;
        if (cardMode) {
          if (ccBossFill) ccBossFill.style.width = `${pct}%`;
          if (ccBossHpEl) ccBossHpEl.textContent = `${fmt(hpNow)} / ${fmt(bossMax)} (${pct}%)`;
          if (ccPhaseEl) ccPhaseEl.textContent = phaseTxt.split(' · ')[0];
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
          const hpPctM = Math.max(0, Math.min(100, Math.round((m.hp / m.maxHp) * 100)));
          const hpEl = el.querySelector(`#ra-mhp-${m.idx}`);
          const stEl = el.querySelector(`#ra-mstat-${m.idx}`);
          if (hpEl) hpEl.style.width = `${hpPctM}%`;
          if (cardMode) {
            const cHpEl = el.querySelector(`#ra-ccm-hp-${m.idx}`);
            if (cHpEl) cHpEl.style.width = `${hpPctM}%`;
          }
          if (stEl) {
            const parts = [`伤 ${fmt(m.finalDmg * hpProg)}`];
            if (m.finalShield > 0) parts.push(`盾 ${fmt(m.finalShield * hpProg)}`);
            if (m.finalHeal > 0) parts.push(`疗 ${fmt(m.finalHeal * hpProg)}`);
            if (m.finalBuff > 0) parts.push(`拐 ${fmt(m.finalBuff * hpProg)}`);
            stEl.textContent = parts.join(' · ');
          }
        });
      }

      if (doneNow && !finished) {
        finished = true;
        const actualDur = Math.max(1, Math.round(simTime));
        if (bannerEl) {
          bannerEl.textContent = isWin
            ? `🏆 破阵告捷！历时 ${fmtClock(actualDur)} 斩杀「${report.boss_name}」！`
            : `⚔ 历时 ${fmtClock(actualDur)} 暂未破阵（余血 ${fmt(bossLeftTarget)}），不扣今日次数`;
        }
        if (cardMode && ccClashEl) {
          ccClashEl.textContent = isWin ? `🏆 斩杀「${report.boss_name}」· 耗时 ${fmtClock(actualDur)}` : `⚔ 暂未破阵（余血 ${fmt(bossLeftTarget)}）`;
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
      if (!finished) {
        const w = cardMode ? 480 : resizeCanvas().w;
        const h = cardMode ? 280 : resizeCanvas().h;
        stepSimulation(dt, w, h);
        if (!cardMode) drawFrame(now, w, h);
      } else if (!cardMode) {
        const { w, h } = resizeCanvas();
        drawFrame(now, w, h);
      }
      rafId = requestAnimationFrame(loop);
    }

    pushLog(`⚔ 五人八卦剑阵展开！全队自动施法，手动释放技能可快速斩杀「${report.boss_name || '秘境妖王'}」`);
    rafId = requestAnimationFrame(loop);
  }

  root.RaidArena = { open, close };
})(window);
