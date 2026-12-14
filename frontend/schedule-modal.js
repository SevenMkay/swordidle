/*
 * ScheduleModal — 《一剑问道》水墨「日程排程卷」双端共用弹卷
 * 支持：拖拽排序 / 上下微调 / 按小时（0.5h~24h）与按次数双模式 / 一键编排队列
 */
(function (root) {
  'use strict';

  const modalState = {
    open: false,
    tab: 'smart',       // 'smart' | 'manual'
    autoGoal: 'smart',
    autoHours: 8,
    autoTailContinue: true,
    autoPlan: null,
    autoLoading: false,
    cat: 'herb',
    targetId: '',
    unit: 'hours',      // 'hours' | 'count'
    hoursVal: 2,
    countVal: 10,
    dragIdx: -1,
    editingIdx: -1,
    cfg: {
      getWorld: () => null,
      doAction: async () => null,
      toast: () => {},
    },
  };

  async function fetchAutoPreview() {
    modalState.autoLoading = true;
    render();
    try {
      const res = await modalState.cfg.doAction('xx_schedule_auto_preview', {
        goal: modalState.autoGoal,
        hours: modalState.autoHours,
        tail_continue: modalState.autoTailContinue,
      }, true);
      const plan = res?.auto_schedule_plan || res?.extra?.auto_schedule_plan || null;
      if (plan) modalState.autoPlan = plan;
    } catch {}
    modalState.autoLoading = false;
    render();
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtDur(sec) {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    if (s <= 0) return '';
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (h > 0 && m > 0) return `${h}时${m}分`;
    if (h > 0) return `${h}小时`;
    return `${Math.max(1, m)}分钟`;
  }

  function fmtShortTag(item) {
    const dur = Number(item?.duration_sec || item?.remaining_sec || 0);
    if (dur > 0) return fmtDur(dur);
    const cnt = Number(item?.count ?? item?.remaining_count ?? 0);
    if (cnt > 0) return `${cnt}次`;
    return '持续';
  }

  function ensureModalEl() {
    let el = document.getElementById('schedule-planner-modal');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'schedule-planner-modal';
    el.className = 'ink-modal-backdrop v2-sched-modal-backdrop';
    el.hidden = true;
    el.innerHTML = `<div class="ink-modal-card v2-sched-modal-card" id="schedule-planner-body" role="dialog" aria-modal="true" aria-label="日程排程卷"></div>`;
    document.body.appendChild(el);
    bindModalEvents(el);
    return el;
  }

  function getCategoryTargets(w, cat) {
    const xx = w?.xx || {};
    const gatherNodes = Array.isArray(xx.gather_nodes) ? xx.gather_nodes : [];
    const craftRecipes = Array.isArray(xx.craft_recipes) ? xx.craft_recipes : [];
    const areas = Array.isArray(w?.zone?.areas) ? w.zone.areas : [];

    if (['herb', 'wood', 'mine', 'fish', 'treasure'].includes(cat)) {
      return gatherNodes
        .filter((n) => n.skill === cat && n.unlocked !== false)
        .map((n) => {
          const sec = Number(n.eff_cycle_sec || n.cycle_sec || 3);
          const secTxt = sec >= 60 ? `${fmtDur(sec)}/次` : `${sec.toFixed(1).replace(/\.0$/, '')}秒/次`;
          return {
            mode: 'gather',
            id: n.id,
            name: cat === 'treasure' ? `${n.name}（堪舆奇珍）` : `${n.name}（产${n.item_name || ''}）`,
            sub: secTxt,
          };
        });
    }
    if (['alchemy', 'forge', 'cook', 'talisman'].includes(cat)) {
      return craftRecipes
        .filter((r) => r.station === cat && r.unlocked !== false)
        .map((r) => ({
          mode: 'craft',
          id: r.id,
          name: r.name,
          sub: `${Number(r.eff_cycle_sec || 3.5).toFixed(1).replace(/\.0$/, '')}秒/次`,
        }));
    }
    if (cat === 'hunt') {
      return areas
        .filter((a) => a.unlocked !== false)
        .map((a) => ({
          mode: 'hunt',
          id: a.id,
          name: a.map || a.name || a.id,
          sub: a.mob_name ? `妖兽：${a.mob_name}` : '',
        }));
    }
    return [{ mode: 'meditate', id: '', name: '静室吐纳', sub: '1.0×修为 · 涨功法熟练' }];
  }

  function render() {
    const el = ensureModalEl();
    if (!modalState.open) return;
    const activeEl = document.activeElement;
    if (activeEl && el.contains(activeEl) && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'SELECT')) {
      return;
    }
    const w = modalState.cfg.getWorld();
    const body = document.getElementById('schedule-planner-body');
    if (!w || !body) return;

    const xx = w.xx || {};
    const sched = xx.schedule || {};
    const mode = String(sched.mode || 'meditate');
    const isMed = mode === 'meditate';
    const remSec = Number(sched.remaining_sec || 0);
    const origDurSec = Number(sched.orig_duration_sec || 0);
    const remCnt = Number(sched.remaining_count || 0);
    const shelved = sched.shelved && sched.shelved.mode ? sched.shelved : null;
    const queue = Array.isArray(sched.queue) ? sched.queue : [];
    const qMax = Number(sched.queue_max || 12);

    const totalQueueSec = queue.reduce((acc, q) => acc + Math.max(0, Number(q.duration_sec || 0)), 0);
    const curTag = remSec > 0 ? `剩余 ${fmtDur(remSec)}` : (remCnt > 0 ? `剩 ${remCnt} 次` : '持续进行');
    const curPct = remSec > 0 && origDurSec > 0
      ? Math.max(0, Math.min(100, Math.round(((origDurSec - remSec) / origDurSec) * 100)))
      : Math.max(0, Math.min(100, Number(sched.progress_pct || 0)));

    const cats = [
      { id: 'herb', label: '采药' },
      { id: 'wood', label: '伐木' },
      { id: 'mine', label: '采矿' },
      { id: 'fish', label: '垂钓' },
      { id: 'treasure', label: '寻宝' },
      { id: 'alchemy', label: '炼丹' },
      { id: 'forge', label: '锻器' },
      { id: 'cook', label: '灵膳' },
      { id: 'talisman', label: '炼金' },
      { id: 'hunt', label: '斩妖' },
    ];
    const targets = getCategoryTargets(w, modalState.cat);
    if (!targets.some((t) => t.id === modalState.targetId)) {
      modalState.targetId = targets[0]?.id ?? '';
    }

    const autoGoals = [
      { id: 'smart', name: '智能诊断', badge: '推荐' },
      { id: 'breakthrough', name: '破境冲关', badge: '修为' },
      { id: 'gear', name: '铸器提战', badge: '装备' },
      { id: 'alchemy', name: '丹膳自给', badge: '续航' },
      { id: 'balanced', name: '百艺均衡', badge: '成长' },
    ];
    const autoWindows = [
      { h: 2, lbl: '2小时', sub: '午休' },
      { h: 4, lbl: '4小时', sub: '半日' },
      { h: 8, lbl: '8小时', sub: '上班/安睡' },
      { h: 12, lbl: '12小时', sub: '全天' },
      { h: 24, lbl: '24小时', sub: '闭关' },
    ];
    const plan = modalState.autoPlan;
    const hintLine = plan?.diagnosis || sched.auto_hint?.headline || '系统将综合境界、灵仓库存与百艺等级，自动串起「采集→制造→斩妖」闭环。';

    const smartTabHtml = `
      <section class="v2-sched-sec v2-auto-sched-sec">
        <div class="v2-auto-diag-banner">
          <span class="v2-auto-diag-tag">灵识诊断</span>
          <span>${esc(hintLine)}</span>
        </div>

        <div class="v2-sched-sec-head" style="margin-top:8px;">
          <span class="v2-sched-sec-title">1. 选择修行方略</span>
          <span class="v-pill is-jade">${esc(autoGoals.find((g) => g.id === modalState.autoGoal)?.name || '智能诊断')}</span>
        </div>
        <div class="v2-auto-goal-grid">
          ${autoGoals.map((g) => `
            <button type="button" class="v2-auto-goal-btn ${modalState.autoGoal === g.id ? 'is-active' : ''}" data-sm-auto-goal="${g.id}">
              <strong>${esc(g.name)}</strong>
              <span>${esc(g.badge)}</span>
            </button>
          `).join('')}
        </div>

        <div class="v2-sched-sec-head" style="margin-top:9px;">
          <span class="v2-sched-sec-title">2. 选择作息时长</span>
          <label class="v2-auto-tail-chk">
            <input type="checkbox" id="v2-sm-tail-continue" ${modalState.autoTailContinue ? 'checked' : ''}>
            <span>尾项持续挂机不中断</span>
          </label>
        </div>
        <div class="v2-auto-win-grid">
          ${autoWindows.map((win) => `
            <button type="button" class="v2-auto-win-btn ${Number(modalState.autoHours) === win.h ? 'is-active' : ''}" data-sm-auto-hours="${win.h}">
              <strong>${esc(win.lbl)}</strong>
              <small>${esc(win.sub)}</small>
            </button>
          `).join('')}
        </div>

        <div class="v2-sched-sec-head" style="margin-top:10px;">
          <span class="v2-sched-sec-title">3. 智能排程预演</span>
          ${plan ? `<span class="v-pill is-gold">约 +${Number(plan.total_exp_est || 0).toLocaleString()} 修为</span>` : ''}
        </div>

        ${modalState.autoLoading ? `
          <div class="v2-sched-empty">正在推演灵仓库存与最优作息链路…</div>
        ` : (plan && Array.isArray(plan.steps) && plan.steps.length ? `
          <div class="v2-auto-timeline">
            ${plan.steps.map((s, i) => `
              <div class="v2-auto-step">
                <div class="v2-auto-step-time">
                  <span class="v2-auto-step-idx">${i + 1}</span>
                  <div class="v2-auto-step-clock">${esc(s.start_time || '')}–${esc(s.end_time || '')}</div>
                </div>
                <div class="v2-auto-step-body">
                  <div class="v2-auto-step-top">
                    <strong>${esc(s.label || '')}</strong>
                    <div class="v2-auto-step-badges">
                      <span class="v2-auto-tag ${s.is_stock_ready ? 'is-ready' : ''}">${esc(s.tag || s.skill_label || '')}</span>
                      <span class="v2-sched-q-tag is-hour">${esc(s.dur_text || '')}</span>
                    </div>
                  </div>
                  <div class="v2-auto-step-reason">${esc(s.reason || '')}</div>
                </div>
              </div>
            `).join('')}
          </div>
          <div class="v2-auto-apply-bar">
            <button type="button" class="btn-ink is-primary" data-sm-auto-apply="replace_start">立即启程并排好全套</button>
            <button type="button" class="btn-ink btn-xs" data-sm-auto-apply="replace_queue">不打断当前·写入队列</button>
            <button type="button" class="btn-ink btn-xs" data-sm-auto-apply="append_queue">追加到队尾</button>
          </div>
        ` : `
          <div class="v2-sched-empty">
            <button type="button" class="btn-ink is-primary btn-xs" data-sm-auto-refresh="1">立即推演智能作息</button>
          </div>
        `)}
      </section>
    `;

    body.innerHTML = `
      <div class="v2-sched-head">
        <div class="v2-sched-title-wrap">
          <span class="v2-seal">程</span>
          <h3>洞府日程排程</h3>
        </div>
        <button type="button" class="v2-sched-close" data-sm-close="1" aria-label="关闭">×</button>
      </div>

      <div class="v2-sched-tabbar" role="tablist">
        <button type="button" class="v2-sched-tab ${modalState.tab === 'smart' ? 'is-active' : ''}" data-sm-tab="smart">智能自动排期</button>
        <button type="button" class="v2-sched-tab ${modalState.tab === 'manual' ? 'is-active' : ''}" data-sm-tab="manual">队列管理与手动编排 (${queue.length}/${qMax})</button>
      </div>

      <div class="v2-sched-scroll">
        ${modalState.tab === 'smart' ? smartTabHtml : `
        <!-- 1. 当前执行中 -->
        <section class="v2-sched-sec">
          <div class="v2-sched-sec-head">
            <span class="v2-sched-sec-title">当前进行中</span>
            <span class="v-pill is-jade">${esc(curTag)}</span>
          </div>
          <div class="v2-sched-now-box">
            <div class="v2-sched-now-top">
              <strong>${esc(sched.label || '闲游待命')}</strong>
              <span class="v2-sched-now-rate">+${Number(sched.exp_per_hr || 0).toFixed(1).replace(/\.0$/, '')} 修/时</span>
            </div>
            <div class="v-prog-bar" style="margin:6px 0;"><div class="v-prog-fill ${isMed ? 'is-jade' : 'is-gold'}" style="width:${isMed && remSec <= 0 ? 100 : curPct}%"></div></div>
            <div class="v2-sched-now-acts">
              ${!isMed ? `<button type="button" class="btn-ink btn-xs" data-sm-stop="1">停止当前日程</button>` : '<span class="v2-sched-hint">当前闲游待命中</span>'}
              ${shelved ? `<button type="button" class="btn-ink btn-xs is-primary" data-sm-resume="1">恢复搁置 · ${esc(shelved.label || '任务')}</button>` : ''}
            </div>
          </div>
        </section>

        <!-- 2. 拖拽排序队列 -->
        <section class="v2-sched-sec">
          <div class="v2-sched-sec-head">
            <span class="v2-sched-sec-title">待办排程队列（${queue.length}/${qMax}）${totalQueueSec > 0 ? ` · 共 ${fmtDur(totalQueueSec)}` : ''}</span>
            ${queue.length ? `<button type="button" class="btn-ink btn-xs" data-sm-clear="1">清空队列</button>` : ''}
          </div>
          <div class="v2-sched-drag-tip">按住左侧 <b>⋮⋮</b> 拖拽即可排序，也可点 <b>↑/↓</b> 微调或切换时长/次数</div>
          ${queue.length ? `
            <div class="v2-sched-q-list" id="v2-sched-q-list">
              ${queue.map((q, idx) => {
                const isDur = Number(q.duration_sec || 0) > 0;
                const isEdit = modalState.editingIdx === idx;
                return `
                  <div class="v2-sched-q-row" draggable="true" data-sm-idx="${idx}">
                    <div class="v2-sched-q-main">
                      <span class="v2-sched-grip" title="拖拽排序" aria-hidden="true">⋮⋮</span>
                      <span class="v2-sched-order">${idx + 1}</span>
                      <div class="v2-sched-q-info">
                        <strong>${esc(q.label || q.target_id || q.mode)}</strong>
                        <span class="v2-sched-q-tag ${isDur ? 'is-hour' : ''}">${esc(fmtShortTag(q))}</span>
                      </div>
                      <div class="v2-sched-q-btns">
                        <button type="button" class="v2-sm-mini-btn" data-sm-edit="${idx}" title="调整时长或次数">${isEdit ? '收起' : '改时/次'}</button>
                        <button type="button" class="v2-sm-mini-btn" data-sm-move="${idx}" data-sm-dir="-1" ${idx === 0 ? 'disabled' : ''} title="上移">↑</button>
                        <button type="button" class="v2-sm-mini-btn" data-sm-move="${idx}" data-sm-dir="1" ${idx === queue.length - 1 ? 'disabled' : ''} title="下移">↓</button>
                        <button type="button" class="v2-sm-mini-btn is-del" data-sm-del="${idx}" title="移出">×</button>
                      </div>
                    </div>
                    ${isEdit ? `
                      <div class="v2-sched-q-edit">
                        <span class="v2-sched-edit-lbl">改按小时：</span>
                        ${[0.5, 1, 2, 4, 8].map((h) => `<button type="button" class="v2-sm-chip" data-sm-upd-idx="${idx}" data-sm-upd-h="${h}">${h}时</button>`).join('')}
                        <span class="v2-sched-edit-lbl" style="margin-left:4px;">按次：</span>
                        ${[5, 10, 20, 0].map((c) => `<button type="button" class="v2-sm-chip" data-sm-upd-idx="${idx}" data-sm-upd-c="${c}">${c > 0 ? `×${c}` : '持续'}</button>`).join('')}
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          ` : `<div class="v2-sched-empty">队列暂无排程，可切至「智能自动排期」一键生成，或在下方自由编排。</div>`}
        </section>

        <!-- 3. 快速添加新排程 -->
        <section class="v2-sched-sec">
          <div class="v2-sched-sec-head">
            <span class="v2-sched-sec-title">添加排程</span>
          </div>
          <div class="v2-sched-cat-bar">
            ${cats.map((c) => `<button type="button" class="v2-sm-cat-btn ${modalState.cat === c.id ? 'is-active' : ''}" data-sm-cat="${c.id}">${c.label}</button>`).join('')}
          </div>
          <div class="v2-sched-add-row">
            <select id="v2-sm-target-select" class="settings-input v2-sm-select">
              ${targets.length
                ? targets.map((t) => `<option value="${esc(t.id)}" data-mode="${esc(t.mode)}" ${t.id === modalState.targetId ? 'selected' : ''}>${esc(t.name)}${t.sub ? ` · ${esc(t.sub)}` : ''}</option>`).join('')
                : '<option value="">当前分类暂无已解锁事务</option>'}
            </select>
          </div>
          <div class="v2-sched-unit-row">
            <div class="v2-sm-unit-seg" role="tablist">
              <button type="button" class="v2-sm-unit-btn ${modalState.unit === 'hours' ? 'is-active' : ''}" data-sm-unit="hours">按小时</button>
              <button type="button" class="v2-sm-unit-btn ${modalState.unit === 'count' ? 'is-active' : ''}" data-sm-unit="count">按次数</button>
            </div>
            ${modalState.unit === 'hours' ? `
              <div class="v2-sm-presets">
                ${[0.5, 1, 2, 4, 8].map((h) => `<button type="button" class="v2-sm-chip ${Number(modalState.hoursVal) === h ? 'is-active' : ''}" data-sm-preset-h="${h}">${h}小时</button>`).join('')}
                <label class="v2-sm-custom">
                  <input type="number" id="v2-sm-hours-input" min="0.1" max="24" step="0.5" value="${esc(modalState.hoursVal)}">
                  <span>小时</span>
                </label>
              </div>
            ` : `
              <div class="v2-sm-presets">
                ${[5, 10, 20, 50, 0].map((c) => `<button type="button" class="v2-sm-chip ${Number(modalState.countVal) === c ? 'is-active' : ''}" data-sm-preset-c="${c}">${c > 0 ? `${c}次` : '持续'}</button>`).join('')}
                <label class="v2-sm-custom">
                  <input type="number" id="v2-sm-count-input" min="0" max="999" step="1" value="${esc(modalState.countVal)}">
                  <span>次</span>
                </label>
              </div>
            `}
          </div>
          <div class="v2-sched-add-acts">
            <button type="button" class="btn-ink is-primary" data-sm-submit="queue" ${targets.length ? '' : 'disabled'}>加入排程队列</button>
            <button type="button" class="btn-ink" data-sm-submit="now" ${targets.length ? '' : 'disabled'}>立即执行此项</button>
          </div>
        </section>
        `}
      </div>
    `;
  }

  function bindModalEvents(el) {
    el.addEventListener('click', async (e) => {
      if (e.target === el || e.target.closest('[data-sm-close]')) {
        close();
        return;
      }

      const tabBtn = e.target.closest('[data-sm-tab]');
      if (tabBtn) {
        modalState.tab = tabBtn.dataset.smTab === 'manual' ? 'manual' : 'smart';
        render();
        if (modalState.tab === 'smart' && !modalState.autoPlan) {
          void fetchAutoPreview();
        }
        return;
      }

      const goalBtn = e.target.closest('[data-sm-auto-goal]');
      if (goalBtn) {
        modalState.autoGoal = goalBtn.dataset.smAutoGoal || 'smart';
        void fetchAutoPreview();
        return;
      }

      const winBtn = e.target.closest('[data-sm-auto-hours]');
      if (winBtn) {
        modalState.autoHours = Number(winBtn.dataset.smAutoHours || 8);
        void fetchAutoPreview();
        return;
      }

      if (e.target.closest('[data-sm-auto-refresh]')) {
        void fetchAutoPreview();
        return;
      }

      const applyBtn = e.target.closest('[data-sm-auto-apply]');
      if (applyBtn) {
        const applyMode = applyBtn.dataset.smAutoApply || 'replace_start';
        const res = await modalState.cfg.doAction('xx_schedule_auto_apply', {
          goal: modalState.autoGoal,
          hours: modalState.autoHours,
          tail_continue: modalState.autoTailContinue,
          apply_mode: applyMode,
        });
        if (res && res.ok !== false) {
          modalState.tab = 'manual';
          render();
        }
        return;
      }

      const catBtn = e.target.closest('[data-sm-cat]');
      if (catBtn) {
        modalState.cat = catBtn.dataset.smCat || 'herb';
        modalState.targetId = '';
        render();
        return;
      }

      const unitBtn = e.target.closest('[data-sm-unit]');
      if (unitBtn) {
        modalState.unit = unitBtn.dataset.smUnit === 'count' ? 'count' : 'hours';
        render();
        return;
      }

      const preH = e.target.closest('[data-sm-preset-h]');
      if (preH) {
        modalState.hoursVal = Number(preH.dataset.smPresetH || 2);
        render();
        return;
      }

      const preC = e.target.closest('[data-sm-preset-c]');
      if (preC) {
        modalState.countVal = Number(preC.dataset.smPresetC || 0);
        render();
        return;
      }

      const editBtn = e.target.closest('[data-sm-edit]');
      if (editBtn) {
        const idx = Number(editBtn.dataset.smEdit);
        modalState.editingIdx = modalState.editingIdx === idx ? -1 : idx;
        render();
        return;
      }

      const updBtn = e.target.closest('[data-sm-upd-idx]');
      if (updBtn) {
        const idx = Number(updBtn.dataset.smUpdIdx);
        const payload = { index: idx };
        if (updBtn.dataset.smUpdH !== undefined) {
          payload.duration_hours = Number(updBtn.dataset.smUpdH);
        } else if (updBtn.dataset.smUpdC !== undefined) {
          payload.count = Number(updBtn.dataset.smUpdC);
        }
        await modalState.cfg.doAction('xx_schedule_queue_update', payload);
        modalState.editingIdx = -1;
        render();
        return;
      }

      const moveBtn = e.target.closest('[data-sm-move]');
      if (moveBtn && !moveBtn.disabled) {
        const fromIdx = Number(moveBtn.dataset.smMove);
        const dir = Number(moveBtn.dataset.smDir || 0);
        const toIdx = fromIdx + dir;
        await modalState.cfg.doAction('xx_schedule_queue_reorder', { from_index: fromIdx, to_index: toIdx });
        modalState.editingIdx = -1;
        render();
        return;
      }

      const delBtn = e.target.closest('[data-sm-del]');
      if (delBtn) {
        await modalState.cfg.doAction('xx_schedule_queue_del', { index: Number(delBtn.dataset.smDel) });
        modalState.editingIdx = -1;
        render();
        return;
      }

      if (e.target.closest('[data-sm-clear]')) {
        await modalState.cfg.doAction('xx_schedule_queue_clear', {});
        modalState.editingIdx = -1;
        render();
        return;
      }

      if (e.target.closest('[data-sm-stop]')) {
        await modalState.cfg.doAction('xx_schedule_stop', {});
        render();
        return;
      }

      if (e.target.closest('[data-sm-resume]')) {
        await modalState.cfg.doAction('xx_schedule_resume', {});
        render();
        return;
      }

      const subBtn = e.target.closest('[data-sm-submit]');
      if (subBtn) {
        const sel = document.getElementById('v2-sm-target-select');
        const opt = sel?.options?.[sel.selectedIndex];
        const mode = opt?.dataset?.mode || (modalState.cat === 'meditate' ? 'meditate' : 'gather');
        const targetId = sel?.value || '';
        const asQueue = subBtn.dataset.smSubmit === 'queue';
        const payload = { mode, target_id: targetId, queue: asQueue };
        if (modalState.unit === 'hours') {
          const inp = document.getElementById('v2-sm-hours-input');
          const hrs = Math.max(0.1, Math.min(24, Number(inp?.value || modalState.hoursVal || 1)));
          modalState.hoursVal = hrs;
          payload.duration_hours = hrs;
        } else {
          const inp = document.getElementById('v2-sm-count-input');
          const cnt = Math.max(0, Math.min(999, Math.floor(Number(inp?.value ?? modalState.countVal ?? 0))));
          modalState.countVal = cnt;
          payload.count = cnt;
        }
        await modalState.cfg.doAction('xx_schedule_set', payload);
        render();
      }
    });

    el.addEventListener('change', (e) => {
      if (e.target?.id === 'v2-sm-tail-continue') {
        modalState.autoTailContinue = Boolean(e.target.checked);
        void fetchAutoPreview();
      } else if (e.target?.id === 'v2-sm-target-select') {
        modalState.targetId = e.target.value;
      } else if (e.target?.id === 'v2-sm-hours-input') {
        modalState.hoursVal = Math.max(0.1, Math.min(24, Number(e.target.value || 1)));
      } else if (e.target?.id === 'v2-sm-count-input') {
        modalState.countVal = Math.max(0, Math.min(999, Math.floor(Number(e.target.value || 0))));
      }
    });

    // HTML5 拖拽排序
    el.addEventListener('dragstart', (e) => {
      const row = e.target.closest('.v2-sched-q-row');
      if (!row) return;
      modalState.dragIdx = Number(row.dataset.smIdx);
      row.classList.add('is-dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(modalState.dragIdx));
      }
    });

    el.addEventListener('dragover', (e) => {
      const row = e.target.closest('.v2-sched-q-row');
      if (!row || modalState.dragIdx < 0) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      el.querySelectorAll('.v2-sched-q-row.is-drop-over').forEach((r) => {
        if (r !== row) r.classList.remove('is-drop-over');
      });
      row.classList.add('is-drop-over');
    });

    el.addEventListener('dragleave', (e) => {
      const row = e.target.closest('.v2-sched-q-row');
      if (row) row.classList.remove('is-drop-over');
    });

    el.addEventListener('drop', async (e) => {
      const row = e.target.closest('.v2-sched-q-row');
      el.querySelectorAll('.v2-sched-q-row.is-drop-over, .v2-sched-q-row.is-dragging').forEach((r) => {
        r.classList.remove('is-drop-over', 'is-dragging');
      });
      if (!row || modalState.dragIdx < 0) return;
      e.preventDefault();
      const fromIdx = modalState.dragIdx;
      const toIdx = Number(row.dataset.smIdx);
      modalState.dragIdx = -1;
      if (fromIdx !== toIdx && fromIdx >= 0 && toIdx >= 0) {
        await modalState.cfg.doAction('xx_schedule_queue_reorder', { from_index: fromIdx, to_index: toIdx });
        modalState.editingIdx = -1;
        render();
      }
    });

    el.addEventListener('dragend', () => {
      modalState.dragIdx = -1;
      el.querySelectorAll('.v2-sched-q-row.is-drop-over, .v2-sched-q-row.is-dragging').forEach((r) => {
        r.classList.remove('is-drop-over', 'is-dragging');
      });
    });
  }

  function open(initialTab) {
    const el = ensureModalEl();
    modalState.open = true;
    modalState.editingIdx = -1;
    if (initialTab === 'smart' || initialTab === 'manual') {
      modalState.tab = initialTab;
    }
    el.hidden = false;
    render();
    if (modalState.tab === 'smart') {
      void fetchAutoPreview();
    }
  }

  function close() {
    const el = document.getElementById('schedule-planner-modal');
    modalState.open = false;
    modalState.editingIdx = -1;
    if (el) el.hidden = true;
  }

  function refresh() {
    if (modalState.open && modalState.dragIdx < 0) render();
  }

  function configure(cfg) {
    modalState.cfg = { ...modalState.cfg, ...(cfg || {}) };
  }

  root.ScheduleModal = { configure, open, close, refresh, fmtDur };
})(window);
