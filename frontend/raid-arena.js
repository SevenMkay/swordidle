/* 山海协作秘境 · 独立水墨 5v1 副本战斗空间（PC / 移动端共用） */
(function (root) {
  'use strict';

  const ROLE_CN = {
    burst: { short: '爆', name: '破军爆发', col: '#b83b28' },
    aoe: { short: '群', name: '疾风群攻', col: '#c48324' },
    buff: { short: '拐', name: '灵韵增益', col: '#2d689c' },
    heal: { short: '奶', name: '寒渊治疗', col: '#2f7d4f' },
    tank: { short: '坦', name: '玄岳护盾', col: '#5c4b37' },
    balanced: { short: '均', name: '太极均衡', col: '#4a453f' },
  };

  const STYLE_ID = 'raid-arena-v2-style';
  const OVERLAY_ID = 'raid-arena-overlay';
  let animTimer = null;
  let speedMult = 1;

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function fmt(n) {
    const v = Math.round(Number(n || 0));
    if (v >= 100000000) return `${(v / 100000000).toFixed(2)}亿`;
    if (v >= 10000) return `${(v / 10000).toFixed(1)}万`;
    return v.toLocaleString('zh-CN');
  }

  function fmtRewardItem(it) {
    if (it && typeof it === 'object') {
      return `${it.name || it.item_id || '奇珍'}×${it.qty || 1}`;
    }
    return String(it || '');
  }

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = `
      .ra-overlay {
        position: fixed; inset: 0; z-index: 120;
        background: rgba(16, 14, 11, 0.78);
        display: flex; align-items: center; justify-content: center;
        padding: 12px;
      }
      .ra-overlay[hidden] { display: none !important; }
      .ra-card {
        width: min(760px, 96vw); max-height: 92vh;
        background: linear-gradient(180deg, #f6f1e4 0%, #ebe2ce 100%);
        border: 2px solid #8a6d3b; border-radius: 10px;
        box-shadow: 0 18px 46px rgba(0, 0, 0, 0.45);
        display: flex; flex-direction: column; overflow: hidden;
        color: #231f1a; font-family: "Noto Serif SC", "Songti SC", serif;
      }
      .ra-head {
        display: flex; align-items: center; justify-content: space-between;
        padding: 10px 14px; background: #26211c; color: #f4e6c4;
        border-bottom: 1px solid #8a6d3b; gap: 8px;
      }
      .ra-head-l { display: flex; align-items: center; gap: 8px; min-width: 0; }
      .ra-seal {
        background: #9e2a22; color: #fffdf7; font-weight: 800; font-size: 11px;
        padding: 2px 6px; border-radius: 3px; flex-shrink: 0;
      }
      .ra-title { font-size: 14px; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .ra-round-pill {
        font-size: 11px; background: rgba(244, 230, 196, 0.14);
        border: 1px solid rgba(244, 230, 196, 0.35); border-radius: 99px;
        padding: 2px 9px; color: #ffe6a8; flex-shrink: 0;
      }
      .ra-head-r { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
      .ra-btn {
        border: 1px solid rgba(244, 230, 196, 0.4); background: rgba(255, 253, 247, 0.12);
        color: #f4e6c4; border-radius: 4px; padding: 3px 9px; font-size: 11px; cursor: pointer;
      }
      .ra-btn:hover { background: rgba(244, 230, 196, 0.25); }
      .ra-btn.is-primary { background: #9e2a22; border-color: #c84b31; color: #fffdf7; font-weight: 700; }
      .ra-boss-bar-wrap { padding: 8px 14px 6px; background: rgba(38, 33, 28, 0.06); border-bottom: 1px solid rgba(46, 40, 34, 0.12); }
      .ra-boss-bar-top { display: flex; justify-content: space-between; font-size: 12px; font-weight: 700; margin-bottom: 4px; }
      .ra-boss-track { height: 12px; background: rgba(35, 31, 26, 0.16); border-radius: 99px; overflow: hidden; }
      .ra-boss-fill { height: 100%; background: linear-gradient(90deg, #8f2218, #c93f2b); transition: width 0.42s ease; }
      .ra-boss-fill.is-low { background: linear-gradient(90deg, #b51f16, #e86b2a); }
      .ra-stage {
        position: relative; height: 226px; overflow: hidden;
        background:
          radial-gradient(ellipse at 74% 52%, rgba(158, 42, 34, 0.14), transparent 52%),
          radial-gradient(ellipse at 26% 54%, rgba(45, 107, 91, 0.14), transparent 54%),
          linear-gradient(180deg, #efe8d8 0%, #e4d9c2 100%);
        border-bottom: 1px solid rgba(46, 40, 34, 0.14);
      }
      .ra-stage-svg { width: 100%; height: 100%; display: block; }
      .ra-squad-col {
        position: absolute; left: 14px; top: 14px; bottom: 14px; width: 42%;
        display: flex; flex-direction: column; justify-content: space-between; pointer-events: none;
      }
      .ra-actor {
        display: flex; align-items: center; gap: 6px;
        background: rgba(255, 253, 247, 0.88); border: 1px solid rgba(46, 40, 34, 0.22);
        border-radius: 6px; padding: 3px 7px; transition: transform 0.22s ease, opacity 0.25s ease;
      }
      .ra-actor.is-lunge { transform: translateX(14px); border-color: #9e2a22; }
      .ra-actor.is-fallen { opacity: 0.42; filter: grayscale(0.8); }
      .ra-actor-role {
        width: 20px; height: 20px; border-radius: 50%; color: #fffdf7;
        font-size: 10px; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
      }
      .ra-actor-info { flex: 1; min-width: 0; }
      .ra-actor-nm { font-size: 11px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .ra-actor-stat { font-size: 9.5px; color: #5b5247; }
      .ra-boss-col {
        position: absolute; right: 18px; top: 16px; bottom: 16px; width: 42%;
        display: flex; flex-direction: column; align-items: center; justify-content: center; pointer-events: none;
      }
      .ra-boss-body {
        width: 128px; height: 128px; display: flex; align-items: center; justify-content: center;
        transition: transform 0.18s ease, filter 0.18s ease;
      }
      .ra-boss-body.is-hit { transform: translateX(8px) scale(0.95); filter: drop-shadow(0 0 12px #d43828); }
      .ra-boss-body.is-strike { transform: translateX(-16px) scale(1.06); }
      .ra-boss-label {
        margin-top: 4px; font-size: 12px; font-weight: 800; color: #7c1f16;
        background: rgba(255, 250, 240, 0.9); border: 1px solid rgba(158, 42, 34, 0.35);
        padding: 2px 10px; border-radius: 99px;
      }
      .ra-vfx-layer { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
      .ra-float {
        position: absolute; font-weight: 900; font-size: 15px;
        text-shadow: 0 1px 3px rgba(255, 250, 240, 0.95);
        animation: raFloatUp 0.85s ease-out forwards;
      }
      @keyframes raFloatUp {
        0% { transform: translate(-50%, 0) scale(1.15); opacity: 1; }
        100% { transform: translate(-50%, -36px) scale(0.9); opacity: 0; }
      }
      .ra-banner {
        position: absolute; left: 50%; bottom: 8px; transform: translateX(-50%);
        background: rgba(34, 28, 22, 0.88); color: #ffe7b0; border: 1px solid #b58d47;
        border-radius: 99px; padding: 3px 14px; font-size: 11.5px; font-weight: 700;
        white-space: nowrap; max-width: 92%; overflow: hidden; text-overflow: ellipsis;
      }
      .ra-foot {
        padding: 10px 14px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px;
      }
      .ra-result-box {
        padding: 8px 10px; border-radius: 6px; border: 1px solid rgba(138, 109, 59, 0.45);
        background: rgba(255, 253, 247, 0.85); font-size: 12px;
      }
      .ra-result-box.is-win { border-color: #2f7d4f; background: rgba(47, 125, 79, 0.09); }
      .ra-result-box.is-lose { border-color: #9e2a22; background: rgba(158, 42, 34, 0.08); }
      .ra-log-strip {
        font-size: 11px; color: #4d453b; line-height: 1.5; max-height: 76px; overflow-y: auto;
      }
      @media (max-width: 560px) {
        .ra-stage { height: 210px; }
        .ra-squad-col { width: 48%; left: 8px; }
        .ra-boss-col { width: 42%; right: 8px; }
        .ra-boss-body { width: 96px; height: 96px; }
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
      if (e.target.closest('[data-ra-close]') || e.target === el) {
        close();
      } else if (e.target.closest('[data-ra-speed]')) {
        speedMult = speedMult === 1 ? 2 : 1;
        const b = el.querySelector('[data-ra-speed]');
        if (b) b.textContent = `${speedMult}× 速`;
      } else if (e.target.closest('[data-ra-skip]')) {
        if (typeof el._finishNow === 'function') el._finishNow();
      }
    });
    return el;
  }

  function close() {
    if (animTimer) {
      clearTimeout(animTimer);
      animTimer = null;
    }
    const el = document.getElementById(OVERLAY_ID);
    if (el) el.hidden = true;
  }

  function spawnFloat(vfxEl, text, leftPct, topPct, color) {
    if (!vfxEl) return;
    const d = document.createElement('div');
    d.className = 'ra-float';
    d.style.left = `${leftPct}%`;
    d.style.top = `${topPct}%`;
    d.style.color = color;
    d.textContent = text;
    vfxEl.appendChild(d);
    setTimeout(() => d.remove(), 880);
  }

  function open(report) {
    if (!report || typeof report !== 'object') return;
    if (animTimer) {
      clearTimeout(animTimer);
      animTimer = null;
    }
    const el = ensureOverlay();
    const totalRounds = Math.max(1, Number(report.rounds || 1));
    const bossMax = Math.max(1, Number(report.boss_hp_max || 100000));
    const bossLeft = Math.max(0, Number(report.boss_hp_left || 0));
    const isWin = Boolean(report.victory);
    const members = Array.isArray(report.members) ? report.members : [];
    const highlights = Array.isArray(report.highlights) ? report.highlights : [];
    const missingCn = (Array.isArray(report.missing_roles) ? report.missing_roles : [])
      .map((r) => ROLE_CN[r]?.short || ROLE_CN[r]?.name || r);
    const rw = report.rewards || {};
    const rwParts = [];
    if (Number(rw.gold || 0) > 0) rwParts.push(`灵金 +${fmt(rw.gold)}`);
    if (Array.isArray(rw.items)) rwParts.push(...rw.items.map(fmtRewardItem).filter(Boolean));

    el.innerHTML = `
      <div class="ra-card" role="dialog" aria-modal="true" aria-label="山海共斗副本空间">
        <div class="ra-head">
          <div class="ra-head-l">
            <span class="ra-seal">秘境</span>
            <span class="ra-title">${esc(report.raid_name || '山海协作秘境')}</span>
            <span class="ra-round-pill" id="ra-round-pill">第 1 / ${totalRounds} 回合</span>
          </div>
          <div class="ra-head-r">
            <button type="button" class="ra-btn" data-ra-speed="1">${speedMult}× 速</button>
            <button type="button" class="ra-btn" data-ra-skip="1">跳过结算</button>
            <button type="button" class="ra-btn is-primary" data-ra-close="1">退出秘境</button>
          </div>
        </div>
        <div class="ra-boss-bar-wrap">
          <div class="ra-boss-bar-top">
            <span>妖王：${esc(report.boss_name || '秘境妖王')}${missingCn.length ? ` · 缺职：${esc(missingCn.join('、'))}` : ' · 五职齐备'}</span>
            <span id="ra-boss-hp-txt">${fmt(bossMax)} / ${fmt(bossMax)} (100%)</span>
          </div>
          <div class="ra-boss-track"><div class="ra-boss-fill" id="ra-boss-fill" style="width:100%"></div></div>
        </div>
        <div class="ra-stage">
          <svg class="ra-stage-svg" viewBox="0 0 760 226" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 185 Q140 132 290 168 T590 148 T760 176 L760 226 L0 226 Z" fill="rgba(45,62,56,0.14)"/>
            <path d="M0 202 Q200 165 410 190 T760 188 L760 226 L0 226 Z" fill="rgba(34,29,24,0.12)"/>
            <circle cx="565" cy="112" r="72" fill="none" stroke="rgba(158,42,34,0.22)" stroke-width="2" stroke-dasharray="8 6"/>
          </svg>
          <div class="ra-squad-col" id="ra-squad-col">
            ${members.map((m, idx) => {
              const rm = ROLE_CN[m.role] || ROLE_CN.balanced;
              return `
                <div class="ra-actor" data-ra-actor="${idx}">
                  <span class="ra-actor-role" style="background:${rm.col}">${esc(rm.short)}</span>
                  <div class="ra-actor-info">
                    <div class="ra-actor-nm">${esc(m.name || '同道')}</div>
                    <div class="ra-actor-stat" data-ra-stat="${idx}">蓄势待发...</div>
                  </div>
                </div>`;
            }).join('')}
          </div>
          <div class="ra-boss-col">
            <div class="ra-boss-body" id="ra-boss-body">
              <svg viewBox="0 0 140 140" width="124" height="124" aria-hidden="true">
                <circle cx="70" cy="74" r="46" fill="rgba(36,28,24,0.9)" stroke="#9e2a22" stroke-width="3"/>
                <path d="M36 48 L22 18 L52 38 M104 48 L118 18 L88 38" fill="#c89a42" stroke="#26201a" stroke-width="2.5"/>
                <circle cx="54" cy="68" r="6" fill="#ffcf70"/>
                <circle cx="86" cy="68" r="6" fill="#ffcf70"/>
                <path d="M48 94 Q70 108 92 94" fill="none" stroke="#d84a32" stroke-width="4" stroke-linecap="round"/>
                <circle cx="70" cy="74" r="56" fill="none" stroke="rgba(200,75,49,0.45)" stroke-width="2" stroke-dasharray="10 6"/>
              </svg>
            </div>
            <div class="ra-boss-label">${esc(report.boss_name || '秘境妖王')}</div>
          </div>
          <div class="ra-vfx-layer" id="ra-vfx-layer"></div>
          <div class="ra-banner" id="ra-banner">五人八卦剑阵已启，正与「${esc(report.boss_name || '妖王')}」激战！</div>
        </div>
        <div class="ra-foot">
          <div class="ra-result-box" id="ra-result-box" hidden></div>
          <div class="ra-log-strip" id="ra-log-strip"></div>
        </div>
      </div>
    `;
    el.hidden = false;

    const hpFill = el.querySelector('#ra-boss-fill');
    const hpTxt = el.querySelector('#ra-boss-hp-txt');
    const roundPill = el.querySelector('#ra-round-pill');
    const bossBody = el.querySelector('#ra-boss-body');
    const vfx = el.querySelector('#ra-vfx-layer');
    const banner = el.querySelector('#ra-banner');
    const resBox = el.querySelector('#ra-result-box');
    const logStrip = el.querySelector('#ra-log-strip');

    let curRound = 0;
    const totalDealt = Math.max(0, bossMax - bossLeft);

    function renderStep(rIdx, finished) {
      const ratio = finished ? 1.0 : Math.min(1.0, rIdx / totalRounds);
      const hpNow = finished ? bossLeft : Math.max(bossLeft, Math.round(bossMax - totalDealt * ratio));
      const pct = Math.max(0, Math.min(100, Math.round((hpNow / bossMax) * 100)));
      if (roundPill) roundPill.textContent = `第 ${Math.min(totalRounds, Math.max(1, rIdx))} / ${totalRounds} 回合`;
      if (hpFill) {
        hpFill.style.width = `${pct}%`;
        hpFill.classList.toggle('is-low', pct <= 45);
      }
      if (hpTxt) hpTxt.textContent = `${fmt(hpNow)} / ${fmt(bossMax)} (${pct}%)`;

      members.forEach((m, idx) => {
        const stEl = el.querySelector(`[data-ra-stat="${idx}"]`);
        const acEl = el.querySelector(`[data-ra-actor="${idx}"]`);
        if (stEl) {
          const d = Math.round(Number(m.dmg || 0) * ratio);
          const h = Math.round(Number(m.heal || 0) * ratio);
          const sh = Math.round(Number(m.shield || 0) * ratio);
          const bf = Math.round(Number(m.buff_contrib || 0) * ratio);
          const parts = [`输出 ${fmt(d)}`];
          if (h > 0) parts.push(`疗 ${fmt(h)}`);
          if (sh > 0) parts.push(`盾 ${fmt(sh)}`);
          if (bf > 0) parts.push(`拐 ${fmt(bf)}`);
          stEl.textContent = parts.join(' · ');
        }
        if (acEl) {
          if (finished && m.alive === false) acEl.classList.add('is-fallen');
          if (!finished) {
            acEl.classList.add('is-lunge');
            setTimeout(() => acEl.classList.remove('is-lunge'), 220);
          }
        }
      });

      if (!finished) {
        const roundDmg = Math.max(1, Math.round(totalDealt / totalRounds));
        if (bossBody) {
          bossBody.classList.add('is-hit');
          setTimeout(() => bossBody.classList.remove('is-hit'), 200);
        }
        spawnFloat(vfx, `-${fmt(roundDmg)}`, 68 + (Math.random() * 14 - 7), 34 + (Math.random() * 18 - 9), '#b82518');
        const hiLine = highlights[(rIdx - 1) % Math.max(1, highlights.length)];
        if (banner && hiLine) banner.textContent = hiLine;
        if (logStrip && hiLine) {
          const row = document.createElement('div');
          row.textContent = `【第${rIdx}回合】${hiLine}`;
          logStrip.prepend(row);
        }
      } else {
        if (banner) {
          banner.textContent = isWin
            ? `🏆 破阵告捷！历经 ${totalRounds} 回合焦灼激战，斩杀「${report.boss_name}」！`
            : `⚔ 历经 ${totalRounds} 回合苦战暂未破阵（余血 ${fmt(bossLeft)}），不扣今日次数`;
        }
        if (resBox) {
          resBox.hidden = false;
          resBox.className = `ra-result-box ${isWin ? 'is-win' : 'is-lose'}`;
          resBox.innerHTML = isWin
            ? `<b>破阵告捷（共 ${totalRounds} 回合）</b>${rwParts.length ? `<div style="margin-top:4px;">战利：<b>${esc(rwParts.join(' · '))}</b></div>` : ''}`
            : `<b>暂未破阵（不消耗胜场次数）</b><div style="margin-top:4px;">妖王尚余气血 ${fmt(bossLeft)} / ${fmt(bossMax)}${missingCn.length ? `，建议补齐【${esc(missingCn.join('、'))}】再战！` : '，建议提升战力或强化引仙剑后再战！'}</div>`;
        }
      }
    }

    el._finishNow = () => {
      if (animTimer) { clearTimeout(animTimer); animTimer = null; }
      renderStep(totalRounds, true);
    };

    function stepLoop() {
      curRound += 1;
      if (curRound <= totalRounds) {
        renderStep(curRound, false);
        animTimer = setTimeout(stepLoop, Math.round(980 / speedMult));
      } else {
        renderStep(totalRounds, true);
        animTimer = null;
      }
    }

    animTimer = setTimeout(stepLoop, 280);
  }

  root.RaidArena = { open, close };
})(window);
