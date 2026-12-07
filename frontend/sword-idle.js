(function (root) {
  'use strict';

  const $ = (sel, p = document) => p.querySelector(sel);
  const $$ = (sel, p = document) => Array.from(p.querySelectorAll(sel));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtNum = (n) => {
    const v = Number(n || 0);
    if (!Number.isFinite(v)) return '0';
    if (v >= 1e8) return (v / 1e8).toFixed(2) + '亿';
    if (v >= 1e4) return (v / 1e4).toFixed(1) + '万';
    return Math.floor(v).toLocaleString('zh-CN');
  };

  function makeUuid() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID().replaceAll('-', '');
    }
    return (Date.now().toString(16) + Math.random().toString(16).slice(2) + Math.random().toString(16).slice(2)).slice(0, 32);
  }

  /* ==========================================================================
     1. 《山海剑录》原创修仙妖兽与法宝雅称重塑（彻底去除所有传奇命名）
     ========================================================================== */
  const LORE_REPLACEMENTS = [
    ['稻草人(精英)', '百年槐灵(精英)'],
    ['神秘稻草人', '千年枯槐妖王'],
    ['稻草人', '枯木剑傀'],
    ['钉耙猫(精英)', '赤爪山魈(精英)'],
    ['钉耙猫', '赤爪山魈'],
    ['多钩猫(精英)', '幽影灵狸(精英)'],
    ['多钩猫', '幽影灵狸'],
    ['蛤蟆(精英)', '玄冰墨蟾(精英)'],
    ['蛤蟆', '碧潭吞雾蟾'],
    ['毒蜘蛛(精英)', '千丝毒母(精英)'],
    ['毒蜘蛛', '蚀骨玄蛛'],
    ['食人花', '噬灵妖莲'],
    ['食人树叶', '噬灵莲瓣'],
    ['食人果实', '妖莲灵果'],
    ['森林雪人', '霜甲雪猿'],
    ['半兽勇士', '黑风妖将'],
    ['半兽战士', '黑风妖卒'],
    ['半兽人', '黑风小妖'],
    ['骷髅精灵', '幽冥剑骨王'],
    ['骷髅', '古冢剑骨'],
    ['僵尸', '阴煞尸傀'],
    ['野猪', '赤鬃妖彘'],
    ['沃玛', '赤炎古魔'],
    ['祖玛', '玄金古刹'],
    ['山间小路', '青竹山径'],
    ['临仙郊野', '青竹山径'],
    ['清溪村', '青溪剑庐'],
    ['金创药(小量)', '回春灵露'],
    ['金创药(中量)', '玉髓回春丹'],
    ['魔法药(小量)', '聚灵清露'],
    ['乌木剑', '玄铁灵剑'],
    ['青铜剑', '青霜古剑'],
    ['布衣(男)', '素麻道袍'],
    ['布衣(女)', '素纱道衣'],
    ['轻型盔甲', '云纹道袍'],
    ['大手镯', '青玉护腕'],
    ['铁手镯', '玄铁剑腕'],
    ['古铜戒指', '灵纹玉戒'],
    ['传统项链', '静心玉佩'],
    ['比奇', '青云'],
    ['盟重', '赤霄'],
  ];

  function loreText(raw) {
    let s = String(raw || '').replace(/(稻草人|蛤蟆|多钩猫|钉耙猫|毒蜘蛛|食人花)\d+/g, '$1');
    for (const [oldW, newW] of LORE_REPLACEMENTS) {
      if (s.includes(oldW)) s = s.split(oldW).join(newW);
    }
    if (s === '木剑') s = '青竹剑';
    else s = s.replace(/(^|[「\s])木剑($|[」\s])/g, '$1青竹剑$2');
    return s;
  }

  const XIANXIA_AREAS = [
    { id: '0:稻草人', name: '枯木剑傀', map: '青竹山径', lv: '炼体初阶', desc: '竹林灵气凝成的试剑木傀，适合初试剑锋' },
    { id: '0:稻草人(精英)', name: '百年槐灵(精英)', map: '青竹山径', lv: '炼体中阶', desc: '吞吐百年晨露的古槐精怪，掉落灵韵法宝' },
    { id: '0:蛤蟆', name: '碧潭吞雾蟾', map: '墨溪浅滩', lv: '炼体高阶', desc: '潜伏水墨碧潭的寒雾灵蟾，修为与灵金均衡' },
    { id: '0:多钩猫', name: '幽影灵狸', map: '幽篁竹海', lv: '炼气初阶', desc: '穿梭竹海的迅捷妖狸，淬炼剑意效率极高' },
    { id: '0:钉耙猫(精英)', name: '赤爪山魈(精英)', map: '幽篁深处', lv: '炼气中阶', desc: '盘踞古竹洞府的山林大妖，掉落稀有法宝' },
    { id: '0:毒蜘蛛', name: '蚀骨玄蛛', map: '寒烟古谷', lv: '筑基前夕', desc: '织就墨丝寒网的幽谷妖蛛，丰厚修为助破境' },
  ];

  const MOB_SPRITES = [
    [/枯木|槐|稻草|傀/, './assets/pixel-atlas/mobs/scarecrow.png'],
    [/蟾|蛤蟆|蛙/, './assets/pixel-atlas/mobs/lizard.png'],
    [/狸|山魈|猫|狐/, './assets/pixel-atlas/mobs/fox.png'],
    [/玄蛛|毒母|蜘蛛/, './assets/pixel-atlas/mobs/spider.png'],
    [/莲|花|藤/, './assets/pixel-atlas/mobs/plant.png'],
    [/雪猿|石|巨像/, './assets/pixel-atlas/mobs/golem.png'],
    [/妖卒|妖将|黑风/, './assets/pixel-atlas/mobs/orc.png'],
    [/剑骨|骷髅/, './assets/pixel-atlas/mobs/skeleton.png'],
    [/尸傀|僵尸/, './assets/pixel-atlas/mobs/zombie.png'],
    [/妖彘|野猪/, './assets/pixel-atlas/mobs/boar.png'],
    [/古魔|龙|蛟/, './assets/pixel-atlas/mobs/demon.png'],
  ];
  function mobSpriteUrl(name) {
    const s = String(name || '');
    for (const [re, url] of MOB_SPRITES) if (re.test(s)) return url;
    return './assets/pixel-atlas/mobs/scarecrow.png';
  }

  /* ==========================================================================
     2. 剑灵五阶进化体系 + 伴身语录 + 剑形五色
     ========================================================================== */
  const SPIRIT_STAGES = [
    { tier: 1, sigil: '胚', name: '蒙尘剑胚', desc: '古剑初醒，灵识尚在沉眠，待主人以斩妖剑气唤醒。', quotes: ['剑胚初鸣，请主人挥剑蕴灵！', '每一剑都在积蓄剑意，切莫停歇。', '以凡铁养灵识，终有一日剑气纵横。'] },
    { tier: 2, sigil: '莲', name: '青莲剑灵', desc: '竹青灵韵凝聚成形，化作青莲微光伴随主人吐纳斩妖。', quotes: ['主人这一剑，已有几分青莲意境！', '前方妖气微动，待我助主人一剑斩之。', '废旧法宝可化为剑灵养分，莫要浪费。'] },
    { tier: 3, sigil: '霄', name: '赤霄剑魂', desc: '朱砂剑火贯通剑脊，剑魂通灵，挥剑自带焚妖破甲之势。', quotes: ['剑意沸腾！区区山林妖邪安敢挡道！', '剑意将满，随时可唤出「万剑归宗」！', '主人修为精进，我的剑锋也愈发凌厉了。'] },
    { tier: 4, sigil: '虚', name: '太虚剑仙', desc: '灵智大开，一念化万剑，可随主人心意御剑千里之外。', quotes: ['一念起，万剑鸣，苍穹皆在剑下。', '此间灵脉清澈，正是破境好时机。', '与主人心意相通，天下何处不可去？'] },
    { tier: 5, sigil: '祖', name: '鸿蒙剑祖', desc: '水墨大道凝于一锋，剑即是道，道即是剑。', quotes: ['一剑开天门，万古独尊。', '山河为纸，剑气为墨，共书大道！', '凡尘妖孽，一剑足矣。'] },
  ];

  const SWORD_INTENTS = [
    { id: 'slay', name: '斩妖剑意', desc: '强化暴击与破甲' },
    { id: 'guard', name: '护主剑意', desc: '强化气血与回灵' },
    { id: 'fortune', name: '寻宝剑意', desc: '提升极品法宝掉率' },
    { id: 'dao', name: '悟道剑意', desc: '加速修为与破境' },
  ];

  const MORPH_PALETTES = {
    qing:  { name: '青霜', blade: '#dce8e4', edge: '#2b6b5c', guard: '#9b6a1e', vfx: '#2b6b5c', vfx2: '#63b59d' },
    flame: { name: '赤霄', blade: '#f5ded8', edge: '#a93629', guard: '#b36b1e', vfx: '#a93629', vfx2: '#e27d42' },
    frost: { name: '玄冰', blade: '#dceaf5', edge: '#2f5b82', guard: '#5a7f9c', vfx: '#2f5b82', vfx2: '#6faad8' },
    gold:  { name: '流金', blade: '#f6ecd4', edge: '#9b6a1e', guard: '#7c4f10', vfx: '#a8741e', vfx2: '#e2b552' },
    void:  { name: '太虚', blade: '#e7dff2', edge: '#6b3b94', guard: '#492569', vfx: '#6b3b94', vfx2: '#a472d4' },
  };

  /* ==========================================================================
     3. 60fps 轻量级水墨 Canvas 特效引擎 (水墨剑气 / 飞墨溅点 / 万剑归宗 / 灵气微粒)
     ========================================================================== */
  const InkVfx = (() => {
    let canvas = null, ctx = null, w = 360, h = 280, dpr = 1;
    const motes = [];
    const slashes = [];
    const drops = [];
    const rings = [];
    const rainSwords = [];
    let rafId = 0;

    function resize() {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      dpr = Math.min(2, root.devicePixelRatio || 1);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function init() {
      canvas = $('#ink-vfx-canvas');
      if (!canvas) return;
      ctx = canvas.getContext('2d');
      resize();
      root.addEventListener('resize', resize);
      for (let i = 0; i < 16; i++) {
        motes.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 1.2 + Math.random() * 2.2,
          vy: -(0.18 + Math.random() * 0.35),
          vx: (Math.random() - 0.5) * 0.25,
          a: 0.15 + Math.random() * 0.25,
          gold: Math.random() < 0.35,
        });
      }
      loop();
    }

    function spawnSlash(crit, color1, color2) {
      const cx = w * 0.5 + (Math.random() - 0.5) * 34;
      const cy = h * 0.28 + (Math.random() - 0.5) * 20;
      const angle = -0.6 + (Math.random() - 0.5) * 0.9;
      slashes.push({
        cx, cy, angle,
        r: crit ? 76 : 56,
        life: 1,
        decay: crit ? 0.048 : 0.062,
        c1: crit ? '#a93629' : (color1 || '#2b6b5c'),
        c2: crit ? '#e29e42' : (color2 || '#201c17'),
        width: crit ? 7 : 4.5,
      });
      rings.push({ x: cx, y: cy, r: 10, maxR: crit ? 66 : 42, life: 1, c: crit ? '#a93629' : (color1 || '#2b6b5c') });
      const count = crit ? 18 : 10;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (crit ? 2.8 : 1.8) + Math.random() * 3.4;
        drops.push({
          x: cx, y: cy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 0.8,
          r: 1.5 + Math.random() * (crit ? 3.2 : 2.2),
          life: 1,
          c: i % 3 === 0 ? '#201c17' : (crit ? '#a93629' : (color1 || '#2b6b5c')),
        });
      }
    }

    function spawnWanJian(color1) {
      for (let i = 0; i < 9; i++) {
        const startX = w * (0.14 + Math.random() * 0.72);
        const targetX = w * 0.5 + (Math.random() - 0.5) * 76;
        const targetY = h * 0.24 + (Math.random() - 0.5) * 26;
        rainSwords.push({
          x: startX, y: -30 - i * 18,
          tx: targetX, ty: targetY,
          progress: -i * 0.09,
          c: i % 2 === 0 ? '#a93629' : (color1 || '#2b6b5c'),
          hit: false,
        });
      }
    }

    function spawnSpiritBurst() {
      const cx = w * 0.5, cy = h * 0.54;
      rings.push({ x: cx, y: cy, r: 16, maxR: 92, life: 1, c: '#2b6b5c' });
      for (let i = 0; i < 16; i++) {
        const a = (Math.PI * 2 * i) / 16;
        drops.push({
          x: cx, y: cy,
          vx: Math.cos(a) * (1.8 + Math.random() * 2),
          vy: Math.sin(a) * (1.8 + Math.random() * 2),
          r: 2.2 + Math.random() * 1.8,
          life: 1,
          c: i % 2 === 0 ? '#2b6b5c' : '#c89b3c',
        });
      }
    }

    function loop() {
      rafId = root.requestAnimationFrame(loop);
      if (!ctx || document.hidden) return;
      ctx.clearRect(0, 0, w, h);

      // 1. 宣纸灵气微粒
      for (const m of motes) {
        m.x += m.vx;
        m.y += m.vy;
        if (m.y < -6) { m.y = h + 6; m.x = Math.random() * w; }
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = m.gold ? `rgba(175, 128, 42, ${m.a})` : `rgba(43, 107, 92, ${m.a})`;
        ctx.fill();
      }

      // 2. 水墨冲击波纹
      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.r += (rg.maxR - rg.r) * 0.16;
        rg.life -= 0.048;
        if (rg.life <= 0) { rings.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = rg.life * 0.55;
        ctx.strokeStyle = rg.c;
        ctx.lineWidth = 2 * rg.life;
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 3. 书法笔触水墨剑气
      for (let i = slashes.length - 1; i >= 0; i--) {
        const sl = slashes[i];
        sl.life -= sl.decay;
        if (sl.life <= 0) { slashes.splice(i, 1); continue; }
        ctx.save();
        ctx.translate(sl.cx, sl.cy);
        ctx.rotate(sl.angle);
        ctx.globalAlpha = Math.min(1, sl.life * 1.25);
        ctx.lineCap = 'round';
        // 外墨弧
        ctx.strokeStyle = sl.c1;
        ctx.lineWidth = sl.width * sl.life;
        ctx.beginPath();
        ctx.arc(0, 0, sl.r * (1.15 - sl.life * 0.2), -1.15, 0.95);
        ctx.stroke();
        // 内剑锋白/金光
        ctx.strokeStyle = sl.c2;
        ctx.lineWidth = Math.max(1.2, sl.width * 0.4 * sl.life);
        ctx.beginPath();
        ctx.arc(0, 0, sl.r * (1.08 - sl.life * 0.18), -0.95, 0.78);
        ctx.stroke();
        ctx.restore();
      }

      // 4. 万剑归宗剑雨
      for (let i = rainSwords.length - 1; i >= 0; i--) {
        const rs = rainSwords[i];
        rs.progress += 0.085;
        if (rs.progress < 0) continue;
        if (rs.progress >= 1) {
          if (!rs.hit) {
            rs.hit = true;
            rings.push({ x: rs.tx, y: rs.ty, r: 6, maxR: 48, life: 1, c: rs.c });
            for (let k = 0; k < 6; k++) {
              const a = Math.random() * Math.PI * 2;
              drops.push({ x: rs.tx, y: rs.ty, vx: Math.cos(a) * 2.6, vy: Math.sin(a) * 2.6, r: 2, life: 1, c: rs.c });
            }
          }
          rainSwords.splice(i, 1);
          continue;
        }
        const x = rs.x + (rs.tx - rs.x) * rs.progress;
        const y = rs.y + (rs.ty - rs.y) * rs.progress;
        const ang = Math.atan2(rs.ty - rs.y, rs.tx - rs.x);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.strokeStyle = rs.c;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-26, 0);
        ctx.lineTo(12, 0);
        ctx.stroke();
        ctx.strokeStyle = '#fff9ee';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.lineTo(12, 0);
        ctx.stroke();
        ctx.restore();
      }

      // 5. 飞墨溅点
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.x += d.vx;
        d.y += d.vy;
        d.vy += 0.08;
        d.life -= 0.036;
        if (d.life <= 0) { drops.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = d.life * 0.85;
        ctx.fillStyle = d.c;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r * d.life, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    return { init, resize, spawnSlash, spawnWanJian, spawnSpiritBurst };
  })();

  /* ==========================================================================
     4. 核心状态机与后端对接
     ========================================================================== */
  const state = {
    session: null,
    view: null,
    world: null,
    tab: 'dao',
    busy: false,
    pollTimer: null,
    localKills: 0,
    lastExp: 0,
    expSamples: [],
    logs: ['欢迎踏入一剑修仙之路，点击「挥剑」或开启御剑自动历练。'],
    soundOn: true,
    audioCtx: null,
    toastTimer: null,
    slashCooldown: 0,
    autoSlashTimer: null,
    intentCharge: 0,
    spiritSpeakAt: 0,
    previewForm: null,
    lastOrbForm: '',
  };

  function activeSpiritFormId() {
    const fs = state.world?.flying_sword || {};
    if (fs.spirit_form && root.SwordSpiritArt?.FORMS?.[fs.spirit_form]) return fs.spirit_form;
    const t = Math.max(1, Math.min(5, Number(fs.tier || 1)));
    return ['embryo', 'lotus', 'crimson', 'void', 'primordial'][t - 1];
  }

  function realmByLevel(lv) {
    const n = Math.max(1, Number(lv) || 1);
    const cn = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
    if (n <= 10) return '凡胎' + cn[n - 1] + '层';
    if (n <= 20) return '炼体' + cn[n - 11] + '层';
    if (n <= 30) return '炼气' + cn[n - 21] + '层';
    if (n <= 40) return '筑基' + cn[n - 31] + '层';
    return '金丹' + cn[Math.min(9, n - 41)] + '层';
  }

  function primarySkillId() {
    const w = state.world || {};
    if (Array.isArray(w.skills) && w.skills.length) {
      const s = w.skills.find((x) => x && x.id) || w.skills[0];
      if (s?.id !== undefined) return s.id;
    }
    const ms = w.mir_skills;
    if (Array.isArray(ms?.slots) && ms.slots[0]?.id) return ms.slots[0].id;
    return 'basic';
  }

  function readAbility() {
    const w = state.world || {};
    const v = state.view || {};
    const self = w.self || {};
    const ab = v.saved_ability || {};
    const lv = Number(self.level ?? v.level ?? 1);
    const dcMin = Number(ab.dc_min ?? ab.dc?.[0] ?? self.dc_min ?? self.dc?.[0] ?? Math.max(4, Math.floor(lv * 1.2)));
    const dcMax = Number(ab.dc_max ?? ab.dc?.[1] ?? self.dc_max ?? self.dc?.[1] ?? Math.max(8, Math.floor(lv * 2.1)));
    const acMin = Number(ab.ac_min ?? ab.ac?.[0] ?? self.ac_min ?? self.ac?.[0] ?? Math.max(2, Math.floor(lv * 0.7)));
    const acMax = Number(ab.ac_max ?? ab.ac?.[1] ?? self.ac_max ?? self.ac?.[1] ?? Math.max(5, Math.floor(lv * 1.3)));
    const maxHp = Number(self.max_hp || ab.max_hp || 100);
    const power = Number(self.power ?? ab.power ?? Math.round(dcMax * 12 + acMax * 6 + maxHp * 0.6));
    return { dcMin, dcMax, acMin, acMax, maxHp, power, lv };
  }

  function currentSpiritStage() {
    const fs = state.world?.flying_sword || {};
    const lv = Number(state.world?.self?.level ?? state.view?.level ?? 1);
    const tier = Math.max(1, Number(fs.tier || 0) || (lv >= 40 ? 5 : lv >= 30 ? 4 : lv >= 20 ? 3 : lv >= 10 ? 2 : 1));
    return SPIRIT_STAGES[Math.min(SPIRIT_STAGES.length - 1, tier - 1)];
  }

  function spiritSay(customText) {
    const st = currentSpiritStage();
    const bubble = $('#spirit-bubble');
    if (!bubble) return;
    const text = customText || st.quotes[Math.floor(Math.random() * st.quotes.length)];
    bubble.textContent = text;
    bubble.classList.remove('is-pop');
    void bubble.offsetWidth;
    bubble.classList.add('is-pop');
    setTimeout(() => bubble.classList.remove('is-pop'), 550);
  }

  function toast(msg, isErr = false) {
    if (!msg) return;
    const el = $('#ink-toast');
    if (!el) return;
    el.textContent = loreText(msg);
    el.classList.toggle('is-err', !!isErr);
    el.classList.add('show');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function pushLog(text, cls = '') {
    if (!text) return;
    const clean = loreText(text);
    state.logs.unshift({ text: clean, cls });
    if (state.logs.length > 6) state.logs.length = 6;
    renderMiniLog();
  }

  function playSwordChime(mode = 'normal') {
    if (!state.soundOn) return;
    try {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      if (!state.audioCtx) state.audioCtx = new AC();
      if (state.audioCtx.state === 'suspended') state.audioCtx.resume();
      const ctx = state.audioCtx;
      const now = ctx.currentTime;
      const freqs = mode === 'ult' ? [523, 659, 784, 1046] : mode === 'crit' ? [680, 1020] : [520];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = mode === 'ult' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.045);
        osc.frequency.exponentialRampToValueAtTime(f * (mode === 'normal' ? 0.55 : 1.35), now + idx * 0.045 + 0.16);
        gain.gain.setValueAtTime(mode === 'ult' ? 0.05 : 0.055, now + idx * 0.045);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.19);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.045);
        osc.stop(now + idx * 0.045 + 0.2);
      });
    } catch {}
  }

  async function api(path, body) {
    const opts = { cache: 'no-store', credentials: 'same-origin' };
    if (body !== undefined) {
      opts.method = 'POST';
      opts.headers = { 'Content-Type': 'application/json', 'X-MirIdle-Request': '1' };
      opts.body = JSON.stringify(body);
    }
    const res = await fetch('/api/independent/' + path, opts);
    const data = await res.json().catch(() => ({ ok: false, error: '服务响应异常' }));
    if (!res.ok || !data.ok) {
      throw new Error(data.error || '操作暂未成功，请稍后再试');
    }
    return data;
  }

  async function doAction(action, args = {}, silent = false) {
    if (!state.world?.epoch) return null;
    if (state.busy && !silent) return null;
    state.busy = true;
    try {
      const payload = { ...args, action, epoch: state.world.epoch, operation_id: makeUuid() };
      const res = await api('world/action', payload);
      applySession(res);
      if (!silent && res.issue) toast(res.issue);
      return res;
    } catch (err) {
      if (!silent) toast(err.message || '操作失败', true);
      return null;
    } finally {
      state.busy = false;
    }
  }

  function applySession(data) {
    if (!data) return;
    state.session = data;
    if (data.view) state.view = data.view;
    const prevExp = state.lastExp;
    state.world = data.world || null;

    if (state.world) {
      const self = state.world.self || {};
      const expNow = Number(self.exp ?? state.view?.saved_ability?.exp ?? 0);

      if (prevExp > 0 && expNow > prevExp) {
        const gain = expNow - prevExp;
        state.localKills += 1;
        state.expSamples.push({ t: Date.now(), g: gain });
        const cutoff = Date.now() - 60000;
        state.expSamples = state.expSamples.filter((x) => x.t >= cutoff);
        spawnFloat('+' + fmtNum(gain) + ' 修为', 'is-exp', 28);
        chargeIntent(14);
      }
      state.lastExp = expNow;

      const evs = state.world.events || [];
      if (evs.length) {
        const latest = evs[evs.length - 1];
        const rawMsg = typeof latest === 'string' ? latest : (latest?.text || latest?.message || '');
        const msg = loreText(rawMsg);
        if (msg && (!state.logs[0] || state.logs[0].text !== msg)) {
          const isLoot = /掉落|获得|极品|绝世|稀有|精良|法宝|灵/.test(msg);
          pushLog(msg, isLoot ? 'is-loot' : '');
        }
      }
    }
    renderAll();
  }

  function currentTarget() {
    const zone = state.world?.zone || {};
    const field = Array.isArray(zone.field) ? zone.field : [];
    const alive = field.find((m) => Number(m.hp ?? 1) > 0) || field[0];
    if (alive) {
      const rawName = alive.name || alive.label || '稻草人';
      const dispName = loreText(rawName);
      return {
        name: dispName,
        hp: Number(alive.hp ?? alive.max_hp ?? 100),
        maxHp: Number(alive.max_hp ?? alive.hp ?? 100),
        boss: !!alive.boss,
        elite: !!alive.elite || /精英/.test(dispName),
        id: alive.id,
      };
    }
    const rawArea = String(zone.area_name || zone.area || '稻草人').replace(/^\d+:/, '');
    const dispName = loreText(rawArea || '稻草人');
    return { name: dispName, hp: 100, maxHp: 100, boss: false, elite: /精英/.test(dispName), id: null };
  }

  function spawnFloat(text, cls = '', offsetX = 0) {
    const layer = $('#float-layer');
    if (!layer) return;
    const div = document.createElement('div');
    div.className = 'float-num ' + cls;
    div.textContent = text;
    const jitter = Math.round((Math.random() - 0.5) * 48) + offsetX;
    div.style.left = `calc(50% + ${jitter}px)`;
    layer.appendChild(div);
    setTimeout(() => div.remove(), 900);
  }

  function chargeIntent(amount) {
    state.intentCharge = Math.min(100, state.intentCharge + amount);
    renderIntentBar();
    if (state.intentCharge >= 100 && state.tab === 'dao') {
      // 自动或在点击时触发万剑归宗
      triggerWanJianUlt();
    }
  }

  function renderIntentBar() {
    const fill = $('#intent-fill');
    const btn = $('#btn-ult');
    if (fill) fill.style.width = state.intentCharge + '%';
    if (btn) {
      const ready = state.intentCharge >= 100;
      btn.classList.toggle('is-ready', ready);
      btn.textContent = ready ? '释放万剑归宗!' : `万剑归宗 ${state.intentCharge}%`;
    }
  }

  function triggerWanJianUlt() {
    if (state.intentCharge < 100) return;
    state.intentCharge = 0;
    renderIntentBar();
    const pal = MORPH_PALETTES[state.world?.flying_sword?.morph || 'qing'] || MORPH_PALETTES.qing;
    InkVfx.spawnWanJian(pal.vfx);
    playSwordChime('ult');
    const stg = $('#sword-stage');
    if (stg) {
      stg.classList.remove('is-ult-shake');
      void stg.offsetWidth;
      stg.classList.add('is-ult-shake');
      setTimeout(() => stg.classList.remove('is-ult-shake'), 400);
    }
    const ab = readAbility();
    const ultDmg = Math.round(ab.dcMax * (3.6 + Math.random() * 0.8));
    spawnFloat('万剑归宗 · ' + ultDmg + '!', 'is-crit', 0);
    setTimeout(() => spawnFloat('剑意共鸣 +' + Math.round(ultDmg * 0.6), 'is-loot', -24), 180);
    spiritSay('万剑归宗，诛邪退散！');
    pushLog('剑意圆满，引动「万剑归宗」重创 ' + currentTarget().name + '！', 'is-crit');
  }

  function triggerSlashVisual(manual = true) {
    const center = $('#sword-center');
    const arc = $('#slash-arc');
    const foe = $('#foe-panel');
    const pal = MORPH_PALETTES[state.world?.flying_sword?.morph || 'qing'] || MORPH_PALETTES.qing;
    if (center) {
      center.classList.remove('is-slashing');
      void center.offsetWidth;
      center.classList.add('is-slashing');
      setTimeout(() => center.classList.remove('is-slashing'), 160);
    }
    if (arc) {
      arc.classList.remove('play');
      void arc.offsetWidth;
      arc.classList.add('play');
    }
    if (foe) {
      foe.classList.remove('is-hit');
      void foe.offsetWidth;
      foe.classList.add('is-hit');
      setTimeout(() => foe.classList.remove('is-hit'), 130);
    }
    const crit = manual ? Math.random() < 0.30 : Math.random() < 0.20;
    InkVfx.spawnSlash(crit, pal.vfx, pal.vfx2);

    if (manual) {
      const ab = readAbility();
      const dmg = Math.round(ab.dcMax * (crit ? 1.9 : 1.0) * (0.85 + Math.random() * 0.3));
      spawnFloat(crit ? '剑意暴击 ' + dmg + '!' : '-' + dmg, crit ? 'is-crit' : '');
      playSwordChime(crit ? 'crit' : 'normal');
      chargeIntent(crit ? 22 : 14);
      if (Date.now() - state.spiritSpeakAt > 6500 && Math.random() < 0.35) {
        state.spiritSpeakAt = Date.now();
        spiritSay();
      }
    }
  }

  async function handleManualSlash() {
    const now = Date.now();
    if (now - state.slashCooldown < 160) return;
    state.slashCooldown = now;
    triggerSlashVisual(true);

    if (!state.world) return;
    const zone = state.world.zone || {};
    const sid = primarySkillId();
    if (!zone.hunting) {
      const area = zone.area && String(zone.area).includes(':') ? zone.area : '0:稻草人';
      if (!zone.area || !String(zone.area).includes(':')) {
        await doAction('zone_area', { area }, true);
      }
      await doAction('zone_hunt', { skill_id: sid }, true);
      pushLog('本命剑出鞘，开始自动御剑斩妖！', 'is-crit');
    } else {
      const tgt = currentTarget();
      if (tgt?.id) {
        void doAction('zone_target', { mob: String(tgt.id) }, true);
      }
    }
  }

  /* ==========================================================================
     5. 各分页渲染
     ========================================================================== */
  function renderAuth() {
    const overlay = $('#auth-overlay');
    if (!overlay) return;
    const sess = state.session;
    if (sess?.state === 'active' && state.world) {
      overlay.hidden = true;
      return;
    }
    overlay.hidden = false;

    const body = $('#auth-body');
    if (!body) return;
    if (sess?.state === 'selection') {
      const chars = Array.isArray(sess.characters) ? sess.characters : [];
      body.innerHTML =
        '<p style="font-size:12.5px;color:var(--ink-2);margin:0 0 12px;">选择道号，续写一剑修仙之路</p>' +
        (chars.length
          ? chars.map((c) => {
              const name = typeof c === 'string' ? c : (c.name || c.character);
              const lv = typeof c === 'object' ? ('Lv.' + (c.level || 1)) : '';
              return `<button class="btn-ink is-red" style="width:100%;margin-bottom:8px;" data-enter-char="${esc(name)}">踏入仙途 · ${esc(name)} ${esc(lv)}</button>`;
            }).join('')
          : '<p style="font-size:12px;color:var(--ink-3);">暂无角色，点击下方快速入世</p>') +
        '<button class="btn-ink" style="width:100%;margin-top:4px;" id="btn-logout-sel">切换账号</button>';
      return;
    }

    body.innerHTML = `
      <button class="btn-ink is-red" id="btn-guest-go" style="width:100%;padding:11px;font-size:14px;">御剑入世 · 游客速玩</button>
      <div style="margin:12px 0 6px;font-size:11px;color:var(--ink-3);">— 或使用已有道号登录 —</div>
      <form class="auth-form" id="ink-login-form">
        <input name="account" placeholder="账号" required autocomplete="username">
        <input name="password" type="password" placeholder="密码" required autocomplete="current-password">
        <button class="btn-ink is-jade" type="submit" style="width:100%;">账号登录</button>
      </form>
      <div style="margin-top:12px;font-size:11px;">
        <a href="./classic.html" style="color:var(--ink-3);text-decoration:underline;">切换传统大世界端</a>
      </div>
    `;
  }

  function renderTopHud() {
    const w = state.world;
    if (!w) return;
    const v = state.view || {};
    const self = w.self || {};
    const growth = w.growth || {};
    const ab = readAbility();
    const name = self.name || v.character || v.name || '无名剑修';
    const realm = w.ascension?.realm_name || realmByLevel(ab.lv);
    const gold = v.currencies?.gold ?? growth.gold ?? self.gold ?? 0;
    const lingfu = growth.lingfu ?? v.currencies?.lingfu ?? self.lingfu ?? 0;

    $('#hud-name').textContent = name;
    $('#hud-seal').textContent = (name || '剑').slice(0, 1);
    $('#hud-realm').textContent = realm;
    $('#hud-power').textContent = fmtNum(ab.power);
    $('#hud-gold').textContent = fmtNum(gold);
    $('#hud-jade').textContent = fmtNum(lingfu);

    const st = w.stage_task || w.progression?.stage_task || null;
    const strip = $('#quest-strip');
    if (strip) {
      if (st && (st.title || st.name)) {
        const ready = !!(st.ready || st.can_claim);
        strip.classList.toggle('is-ready', ready);
        $('#quest-tag').textContent = ready ? '可领奖' : '大道目标';
        $('#quest-txt').textContent = loreText((st.title || st.name) + (st.progress_text ? ' · ' + st.progress_text : ''));
        $('#quest-cta').textContent = ready ? '领取 ›' : '查看 ›';
      } else {
        strip.classList.remove('is-ready');
        $('#quest-tag').textContent = '剑道修行';
        $('#quest-txt').textContent = '挥剑斩妖积攒修为，温养本命剑灵';
        $('#quest-cta').textContent = '破境 ›';
      }
    }
  }

  function renderMiniLog() {
    const box = $('#mini-log');
    if (!box) return;
    const rows = state.logs.slice(0, 2);
    box.innerHTML = rows.map((item) => {
      const obj = typeof item === 'string' ? { text: item, cls: '' } : item;
      return `<div class="${esc(obj.cls)}">${esc(obj.text)}</div>`;
    }).join('');
  }

  function renderDaoTab() {
    const w = state.world;
    if (!w) return;
    const self = w.self || {};
    const zone = w.zone || {};
    const fs = w.flying_sword || {};
    const hunting = !!zone.hunting;

    const areaLabel = loreText(String(zone.area_name || zone.area || '青竹山径').replace(/^\d+:/, ''));
    const areaPill = $('#area-pill');
    if (areaPill) {
      areaPill.classList.toggle('is-hunting', hunting);
      $('#area-pill-txt').textContent = areaLabel + (hunting ? ' · 御剑中' : ' · 静候');
    }

    const totalGain = state.expSamples.reduce((a, b) => a + b.g, 0);
    const spanSec = state.expSamples.length >= 2
      ? Math.max(5, (state.expSamples[state.expSamples.length - 1].t - state.expSamples[0].t) / 1000)
      : 10;
    const expPerHr = totalGain > 0 ? Math.round((totalGain / spanSec) * 3600) : Number(zone.exp_per_hour || 0);
    $('#rate-pill').innerHTML = expPerHr > 0 ? `修为 <b>${fmtNum(expPerHr)}/时</b>` : '点击挥剑开启历练';

    const tgt = currentTarget();
    $('#foe-img').src = mobSpriteUrl(tgt.name);
    $('#foe-name').textContent = tgt.name;
    const tagEl = $('#foe-tag');
    tagEl.textContent = tgt.boss ? '妖王' : tgt.elite ? '精英大妖' : '山海妖物';
    tagEl.className = 'foe-tag' + (tgt.boss ? ' is-boss' : tgt.elite ? ' is-elite' : '');
    const hpPct = Math.max(0, Math.min(100, Math.round((tgt.hp / Math.max(1, tgt.maxHp)) * 100)));
    $('#foe-hp-fill').style.width = hpPct + '%';
    $('#foe-hp-fill').classList.toggle('is-red', tgt.boss || tgt.elite);
    $('#foe-hp-val').textContent = `${fmtNum(tgt.hp)} / ${fmtNum(tgt.maxHp)}`;
    $('#foe-kills').textContent = '已斩 ' + fmtNum(zone.kills || zone.session_kills || state.localKills || 0);

    // 伴身剑灵立绘（主舞台微缩水墨化形）
    const sp = currentSpiritStage();
    const formId = activeSpiritFormId();
    const orb = $('#spirit-orb');
    if (orb && state.lastOrbForm !== formId) {
      state.lastOrbForm = formId;
      const art = root.SwordSpiritArt?.get?.(formId);
      if (art?.svg) orb.innerHTML = art.svg;
      else orb.textContent = sp.sigil;
    }

    // 寻道大千式：掉落法宝二选一对比卡
    renderLootCompare();

    // 飞剑配色
    const morphKey = fs.morph || 'qing';
    const pal = MORPH_PALETTES[morphKey] || MORPH_PALETTES.qing;
    const blade = $('#svg-blade-fill');
    const edge = $('#svg-blade-edge');
    const guard = $('#svg-guard-fill');
    if (blade) blade.setAttribute('fill', pal.blade);
    if (edge) edge.setAttribute('stroke', pal.edge);
    if (guard) guard.setAttribute('fill', pal.guard);
    $('#sword-caption').innerHTML = `${esc(fs.name || '引仙剑')} <em>${esc(sp.name)} · 铸+${fs.forge_lv || 0}</em>`;

    // 修为条
    const ab = readAbility();
    const exp = Number(self.exp ?? state.view?.saved_ability?.exp ?? 0);
    const maxExp = Math.max(1, Number(self.max_exp ?? state.view?.saved_ability?.max_exp ?? 100));
    const pct = Math.max(0, Math.min(100, (exp / maxExp) * 100));
    $('#cult-realm-lbl').textContent = `${w.ascension?.realm_name || realmByLevel(ab.lv)} · Lv.${ab.lv}`;
    $('#cult-pct').textContent = pct.toFixed(1) + '%';
    $('#cult-fill').style.width = pct + '%';
    if (expPerHr > 0 && exp < maxExp) {
      const mins = Math.max(1, Math.ceil(((maxExp - exp) / expPerHr) * 60));
      $('#cult-eta').textContent = mins >= 60 ? `约 ${(mins / 60).toFixed(1)}时破境` : `约 ${mins}分破境`;
    } else if (exp >= maxExp) {
      $('#cult-eta').textContent = '修为已满 · 可破境';
    } else {
      $('#cult-eta').textContent = '';
    }

    const autoBtn = $('#btn-auto-hunt');
    if (autoBtn) {
      autoBtn.classList.toggle('is-on', hunting);
      autoBtn.innerHTML = hunting ? '御剑中<small>点击暂停</small>' : '自动御剑<small>轻松挂机</small>';
    }
    const bagItems = state.view?.bag || w.bag || [];
    const bagCount = Array.isArray(bagItems) ? bagItems.length : 0;
    const eqBtn = $('#btn-quick-equip');
    if (eqBtn) eqBtn.innerHTML = `一键换装<small>剑匣 ${bagCount} 件</small>`;
    renderIntentBar();
  }

  function renderLootCompare() {
    const card = $('#loot-compare-card');
    if (!card) return;
    const pending = Array.isArray(state.world?.pending_loot) ? state.world.pending_loot : [];
    if (!pending.length) {
      card.hidden = true;
      return;
    }
    const item = pending[0];
    const worn = state.view?.equipment || state.world?.worn || {};
    const cur = !Array.isArray(worn) ? worn[item.slot] : null;
    const newScore = Number(item.score || 0);
    const curScore = Number(cur?.score || 0);
    const delta = newScore - curScore;
    const tier = Math.max(0, Math.min(4, Number(item.aff_tier || 0)));
    const ms = Number(item.melt_spirit || 24);
    const mg = Number(item.melt_gold || 28);

    card.hidden = false;
    card.innerHTML = `
      <div class="lc-head">
        <span><span class="lc-badge t${tier}">${esc(item.aff_tier_name || '普通')}</span> 新获【${esc(item.slot || '法宝')}】</span>
        <span>待抉择 ${pending.length} 件</span>
      </div>
      <div class="lc-grid">
        <div class="lc-col is-new">
          <small>新获法宝 · 评分 ${newScore}</small>
          <strong>${esc(loreText(item.name))}</strong>
          <span class="lc-delta ${delta >= 0 ? 'up' : 'down'}">${delta >= 0 ? '▲ +' + delta : '▼ ' + delta} 评分</span>
          <span class="lc-aff">${esc(loreText(item.aff_summary || '灵韵法宝'))}</span>
        </div>
        <div class="lc-col">
          <small>当前佩戴 · 评分 ${curScore}</small>
          <strong>${cur ? esc(loreText(cur.name)) : '空缺'}</strong>
          <span class="lc-aff">${cur ? esc(loreText(cur.aff_summary || '基础属性')) : '尚未佩戴此部位'}</span>
        </div>
      </div>
      <div class="lc-actions">
        <button type="button" class="btn-ink ${delta >= 0 ? 'is-jade' : ''}" data-loot-act="loot_equip" data-loot-id="${esc(item.id)}">✨ 换上此宝</button>
        <button type="button" class="btn-ink is-red" data-loot-act="loot_melt" data-loot-id="${esc(item.id)}">🔥 融剑 (+${ms}灵)</button>
      </div>
    `;
  }

  function renderSwordTab() {
    const pane = $('#pane-sword');
    const w = state.world;
    if (!pane || !w) return;
    const fs = w.flying_sword || {};
    const sp = currentSpiritStage();
    const runes = Array.isArray(fs.runes) ? fs.runes : [];
    const curIntent = fs.intent || 'slay';
    const curMorph = fs.morph || 'qing';
    const activeForm = activeSpiritFormId();
    const unlockedForms = Array.isArray(fs.unlocked_forms) ? fs.unlocked_forms : [activeForm];
    const viewFormId = state.previewForm || activeForm;
    const artList = root.SwordSpiritArt?.list?.() || [];
    const viewArt = root.SwordSpiritArt?.get?.(viewFormId) || { id: activeForm, name: sp.name, title: '剑灵化形', desc: sp.desc, needSpirit: 0, svg: '' };
    const isUnlocked = unlockedForms.includes(viewArt.id);
    const isActive = activeForm === viewArt.id;
    const spiritNow = Number(fs.spirit || 0);
    const nextNeed = Math.max(1, Number(fs.next_spirit_need || 180));
    const spiritPct = Math.min(100, Math.round((spiritNow / nextNeed) * 100));

    pane.innerHTML = `
      <!-- 剑灵立绘化形殿 -->
      <div class="spirit-sanctuary">
        <div class="sp-stage-row">
          <div class="sp-portrait-frame ${isUnlocked ? '' : 'is-locked'}">${viewArt.svg || ''}</div>
          <div class="sp-info">
            <h3>${esc(viewArt.name)}</h3>
            <div class="sp-sub">${esc(viewArt.title)} · 剑灵修为 ${fmtNum(spiritNow)}</div>
            <p>${esc(viewArt.desc)}</p>
            <div class="cult-track" style="margin-bottom:8px;"><div class="cult-fill" style="width:${spiritPct}%"></div></div>
            ${isActive
              ? `<button class="btn-ink is-jade" style="width:100%;padding:5px 8px;font-size:11.5px;" disabled>✦ 当前伴身化形</button>`
              : isUnlocked
                ? `<button class="btn-ink is-red" style="width:100%;padding:5px 8px;font-size:11.5px;" data-sp-morph="${esc(viewArt.id)}">✨ 切换为此化形</button>`
                : `<button class="btn-ink" style="width:100%;padding:5px 8px;font-size:11.5px;" disabled>🔒 需剑灵修为 ${fmtNum(viewArt.needSpirit)}</button>`
            }
          </div>
        </div>
        <div class="sp-gallery">
          ${artList.map((f) => {
            const unl = unlockedForms.includes(f.id);
            const sel = viewArt.id === f.id;
            return `<button type="button" class="sp-form-btn ${sel ? 'is-active' : ''} ${unl ? '' : 'is-locked'}" data-sp-preview="${esc(f.id)}">
              <span class="sp-form-thumb">${f.svg}</span>
              <span>${esc(f.name.slice(0, 4))}</span>
            </button>`;
          }).join('')}
        </div>
      </div>

      ${fs.unlocked === false ? `
        <div class="ink-card" style="text-align:center;">
          <p style="font-size:12px;color:var(--ink-2);margin:0 0 10px;">古剑尚未滴血认主，完成认主后即可正式开启铸剑与洗炼。</p>
          <button class="btn-ink is-red" style="width:100%;" data-sw-act="sword_intro_ack">🩸 滴血认主 · 唤醒引仙剑</button>
        </div>
      ` : ''}

      <div class="ink-card">
        <div class="ink-card-head">
          <h3>🗡️ 剑灵养成</h3>
          <span>铸剑 +${fs.forge_lv || 0}</span>
        </div>
        <div class="stat-grid-2">
          <div class="stat-cell"><small>剑灵修为</small><b>${fmtNum(fs.spirit || 0)}</b></div>
          <div class="stat-cell"><small>人剑羁绊</small><b>${esc(fs.bond_name || '初识')}</b></div>
          <div class="stat-cell"><small>剑灵灵智</small><b>${esc(fs.wisdom_name || '初开')}</b></div>
          <div class="stat-cell"><small>御剑攻速</small><b>+${fs.speed_bonus || 0}%</b></div>
        </div>
        <div class="btn-row">
          <button class="btn-ink is-red" data-sw-act="sword_forge">🔥 铸剑升阶</button>
          <button class="btn-ink is-jade" data-sw-act="sword_commune">🧘 温养剑心</button>
          <button class="btn-ink is-gold" data-sw-act="sword_feed">✨ 灵金喂剑</button>
          <button class="btn-ink" data-sw-act="sword_toggle_recycle">${fs.recycle_to_sword ? '♻️ 废装融剑:开' : '♻️ 废装融剑:关'}</button>
        </div>
      </div>

      <div class="ink-card">
        <div class="ink-card-head">
          <h3>剑意流派</h3>
          <span>决定剑灵战斗倾向</span>
        </div>
        <div class="worn-grid">
          ${SWORD_INTENTS.map((it) => `
            <button type="button" class="equip-pill ${curIntent === it.id ? 'tier-1' : ''}" style="text-align:left;cursor:pointer;${curIntent === it.id ? 'background:var(--jade-soft);' : ''}" data-sw-intent="${it.id}">
              <strong>${esc(it.name)} ${curIntent === it.id ? '✓' : ''}</strong>
              <small>${esc(it.desc)}</small>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="ink-card">
        <div class="ink-card-head">
          <h3>剑韵铭文</h3>
          <button class="btn-ink is-jade" style="padding:4px 10px;font-size:11.5px;" data-sw-act="sword_refine">蕴养洗炼</button>
        </div>
        ${runes.length ? runes.map((r) => `
          <div class="equip-pill" style="margin-bottom:6px;">
            <small>${esc(r.slot_name || '剑韵')} ${r.unlocked ? '' : '· 未解锁'}</small>
            <strong>${esc(r.name || '尚未蕴养')}</strong>
            <span class="aff">${esc(loreText(r.desc || r.unlock_hint || ''))}</span>
          </div>
        `).join('') : '<p style="font-size:12px;color:var(--ink-3);margin:0;">剑灵进阶后可刻入专属本命剑韵。</p>'}
      </div>

      <div class="ink-card">
        <div class="ink-card-head">
          <h3>五色剑形幻化</h3>
          <span>实时改变剑气特效</span>
        </div>
        <div class="btn-row">
          ${Object.entries(MORPH_PALETTES).map(([id, pal]) => `
            <button class="btn-ink ${curMorph === id ? 'is-jade' : ''}" style="flex:1 1 28%;" data-sw-morph="${id}">${esc(pal.name)}</button>
          `).join('')}
        </div>
      </div>
    `;
  }

  function renderBagTab() {
    const pane = $('#pane-bag');
    const w = state.world;
    if (!pane || !w) return;
    const v = state.view || {};
    const rawWorn = v.equipment || w.worn || {};
    const wornEntries = Array.isArray(rawWorn)
      ? rawWorn.filter((x) => x && (x.name || x.item_name)).map((x) => [x.slot_name || x.slot || '法宝', x])
      : Object.entries(rawWorn).filter(([, val]) => val && (val.name || val.item_name));
    const bag = Array.isArray(v.bag) ? v.bag : (Array.isArray(w.bag) ? w.bag : []);
    const autoEqOn = w.mir_skills?.idle_config?.auto_equip !== 'off';

    pane.innerHTML = `
      <div class="ink-card">
        <div class="ink-card-head">
          <h3>已佩戴法宝</h3>
          <span>${wornEntries.length} 件</span>
        </div>
        <div class="btn-row" style="margin-top:0;margin-bottom:9px;">
          <button class="btn-ink is-red" data-bag-act="auto_equip_best">⚡ 一键最强</button>
          <button class="btn-ink ${autoEqOn ? 'is-jade' : ''}" data-bag-act="toggle_auto_eq">${autoEqOn ? '自动穿戴:开' : '自动穿戴:关'}</button>
          <button class="btn-ink" data-bag-act="bag_sort">一键整理</button>
        </div>
        <div class="worn-grid">
          ${wornEntries.length ? wornEntries.map(([slot, item]) => {
            const tier = Number(item.aff_tier || item.quality || 0);
            const aff = loreText(item.aff_summary || item.affix_label || (tier >= 2 ? '稀有灵韵' : ''));
            return `<div class="equip-pill tier-${Math.min(4, tier)}">
              <small>${esc(loreText(slot))}</small>
              <strong>${esc(loreText(item.name || item.item_name))}</strong>
              ${aff ? `<span class="aff">${esc(aff)}</span>` : ''}
            </div>`;
          }).join('') : '<p style="font-size:12px;color:var(--ink-3);grid-column:1/-1;margin:0;">尚未佩戴法宝，斩妖掉落后点击「一键最强」。</p>'}
        </div>
      </div>

      <div class="ink-card">
        <div class="ink-card-head">
          <h3>随身剑匣</h3>
          <span>${bag.length} / 28</span>
        </div>
        <div class="bag-list">
          ${bag.length ? bag.slice(0, 28).map((item) => {
            const nm = loreText(item.name || item.item_name || '灵物');
            const cnt = Number(item.count || item.qty || 1);
            const tier = Number(item.aff_tier || 0);
            return `<div class="bag-item tier-${Math.min(4, tier)}">
              <strong>${esc(nm)}</strong>
              <small>${cnt > 1 ? '×' + cnt : (item.aff_tier_name || '灵材')}</small>
            </div>`;
          }).join('') : '<p style="font-size:12px;color:var(--ink-3);grid-column:1/-1;text-align:center;margin:8px 0;">剑匣空空，快去挥剑斩妖吧。</p>'}
        </div>
      </div>
    `;
  }

  function renderRealmTab() {
    const pane = $('#pane-realm');
    const w = state.world;
    if (!w) return;
    const ab = readAbility();
    const st = w.stage_task || w.progression?.stage_task || null;
    const idle = w.idle_combat || w.zone?.idle_reward || null;

    pane.innerHTML = `
      <div class="ink-card">
        <div class="ink-card-head">
          <h3>⛰️ 当前境界 · ${esc(w.ascension?.realm_name || realmByLevel(ab.lv))}</h3>
          <span>Lv.${ab.lv}</span>
        </div>
        <div class="stat-grid-2">
          <div class="stat-cell"><small>战力</small><b>${fmtNum(ab.power)}</b></div>
          <div class="stat-cell"><small>气血上限</small><b>${fmtNum(ab.maxHp)}</b></div>
          <div class="stat-cell"><small>剑道攻击</small><b>${fmtNum(ab.dcMin)} - ${fmtNum(ab.dcMax)}</b></div>
          <div class="stat-cell"><small>护体防御</small><b>${fmtNum(ab.acMin)} - ${fmtNum(ab.acMax)}</b></div>
        </div>
        <div class="btn-row">
          <button class="btn-ink is-red" data-rl-act="ascension_start">⚡ 登升仙台渡劫</button>
          <button class="btn-ink is-jade" data-rl-act="claim_idle_combat">🎁 领取离线修为</button>
        </div>
      </div>

      ${st ? `
        <div class="ink-card">
          <div class="ink-card-head">
            <h3>阶段大道任务</h3>
            <span>${st.ready || st.can_claim ? '已完成' : '修行中'}</span>
          </div>
          <p style="margin:0 0 8px;font-size:13px;color:var(--ink);font-weight:600;">${esc(loreText(st.title || st.name || '历练任务'))}</p>
          <p style="margin:0 0 10px;font-size:12px;color:var(--ink-2);">${esc(loreText(st.desc || st.progress_text || ''))}</p>
          <button class="btn-ink ${st.ready || st.can_claim ? 'is-red' : ''}" style="width:100%;" data-rl-act="stage_task_claim" ${st.ready || st.can_claim ? '' : 'disabled'}>${st.ready || st.can_claim ? '领取大道赏赐' : '继续挥剑完成目标'}</button>
        </div>
      ` : ''}

      ${idle && idle.exp ? `
        <div class="ink-card">
          <div class="ink-card-head"><h3>离线挂机收益</h3><span>待领取</span></div>
          <p style="margin:0 0 8px;font-size:12.5px;color:var(--ink-2);">累计修为 +${fmtNum(idle.exp)}，灵金 +${fmtNum(idle.gold || 0)}</p>
          <button class="btn-ink is-jade" style="width:100%;" data-rl-act="claim_idle_combat">一键收取</button>
        </div>
      ` : ''}
    `;
  }

  function renderZonesTab() {
    const pane = $('#pane-zones');
    const w = state.world;
    if (!pane || !w) return;
    const curArea = String(w.zone?.area || '');

    pane.innerHTML = `
      <div class="ink-card">
        <div class="ink-card-head">
          <h3>🗺️ 《山海剑录》历练秘境</h3>
          <span>点击御剑前往</span>
        </div>
        <div class="zone-list">
          ${XIANXIA_AREAS.map((z) => {
            const active = curArea === z.id;
            return `<div class="zone-row ${active ? 'is-current' : ''}">
              <div class="zone-row-info">
                <strong>${esc(z.name)} <small style="color:var(--jade);font-weight:600;">${esc(z.lv)}</small></strong>
                <small>${esc(z.map)} · ${esc(z.desc)}</small>
              </div>
              <button class="btn-ink ${active ? 'is-jade' : 'is-red'}" data-go-area="${esc(z.id)}" data-go-name="${esc(z.name)}">${active ? '历练中' : '御剑前往'}</button>
            </div>`;
          }).join('')}
        </div>
      </div>
      <div class="ink-card" style="text-align:center;">
        <p style="font-size:12px;color:var(--ink-3);margin:0 0 8px;">需要完整桌面端大世界地图、坊市或行会功能？</p>
        <a class="btn-ink" href="./classic.html" style="text-decoration:none;">进入传统桌面端视图</a>
      </div>
    `;
  }

  function renderAll() {
    renderAuth();
    if (!state.world) return;
    renderTopHud();
    renderMiniLog();
    renderDaoTab();
    if (state.tab === 'sword') renderSwordTab();
    if (state.tab === 'bag') renderBagTab();
    if (state.tab === 'realm') renderRealmTab();
    if (state.tab === 'zones') renderZonesTab();
  }

  function switchTab(tab) {
    state.tab = tab;
    $$('.tab-pane').forEach((p) => p.classList.toggle('is-active', p.id === 'pane-' + tab));
    $$('.nav-item').forEach((b) => b.classList.toggle('is-active', b.dataset.tab === tab));
    renderAll();
    if (tab === 'dao') setTimeout(InkVfx.resize, 50);
  }

  function bindEvents() {
    $$('.nav-item').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));

    $('#btn-slash-main')?.addEventListener('click', handleManualSlash);
    $('#sword-center')?.addEventListener('click', handleManualSlash);
    $('#btn-ult')?.addEventListener('click', () => {
      if (state.intentCharge >= 100) triggerWanJianUlt();
      else toast('继续挥剑积蓄剑意，满 100% 即可释放万剑归宗！');
    });

    // 点击伴身剑灵对话 & 灵韵共鸣
    $('#spirit-companion')?.addEventListener('click', () => {
      InkVfx.spawnSpiritBurst();
      playSwordChime('crit');
      spiritSay();
    });

    $('#btn-auto-hunt')?.addEventListener('click', async () => {
      const hunting = !!state.world?.zone?.hunting;
      if (hunting) {
        await doAction('zone_stop', {});
        toast('已收剑静修');
      } else {
        await doAction('zone_hunt', { skill_id: primarySkillId() });
        toast('已开启自动御剑历练');
      }
    });

    $('#btn-quick-equip')?.addEventListener('click', async () => {
      const res = await doAction('auto_equip_best', {});
      if (res) {
        InkVfx.spawnSpiritBurst();
        toast('已为你换上当前最强法宝');
      }
    });

    $('#area-pill')?.addEventListener('click', () => switchTab('zones'));
    $('#quest-strip')?.addEventListener('click', async () => {
      const st = state.world?.stage_task || state.world?.progression?.stage_task;
      if (st && (st.ready || st.can_claim) && st.id) {
        await doAction('stage_task_claim', { task_id: st.id });
      } else {
        switchTab('realm');
      }
    });

    $('#btn-sound')?.addEventListener('click', () => {
      state.soundOn = !state.soundOn;
      $('#btn-sound').textContent = state.soundOn ? '🔊' : '🔇';
      toast(state.soundOn ? '已开启剑鸣音效' : '已静音');
    });

    $('#auth-overlay')?.addEventListener('click', async (e) => {
      const guestBtn = e.target.closest('#btn-guest-go');
      if (guestBtn) {
        guestBtn.disabled = true;
        guestBtn.textContent = '正在引气入体…';
        try {
          const res = await api('guest', {});
          applySession(res);
          toast('欢迎踏入仙途！');
        } catch (err) {
          toast(err.message, true);
          guestBtn.disabled = false;
          guestBtn.textContent = '御剑入世 · 游客速玩';
        }
        return;
      }
      const enterBtn = e.target.closest('[data-enter-char]');
      if (enterBtn) {
        try { applySession(await api('enter', { character: enterBtn.dataset.enterChar })); }
        catch (err) { toast(err.message, true); }
        return;
      }
      if (e.target.closest('#btn-logout-sel')) {
        try { applySession(await api('logout', {})); }
        catch (err) { toast(err.message, true); }
      }
    });

    $('#auth-overlay')?.addEventListener('submit', async (e) => {
      const form = e.target.closest('#ink-login-form');
      if (!form) return;
      e.preventDefault();
      const fd = new FormData(form);
      try {
        applySession(await api('login', { account: fd.get('account'), password: fd.get('password') }));
        toast('登录成功');
      } catch (err) { toast(err.message, true); }
    });

    // 掉落法宝二选一（换上此宝 / 融剑化灵）
    $('#loot-compare-card')?.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-loot-act]');
      if (!btn) return;
      const act = btn.dataset.lootAct;
      const itemId = btn.dataset.lootId || '';
      const res = await doAction(act, { item_id: itemId });
      if (res) {
        InkVfx.spawnSpiritBurst();
        playSwordChime(act === 'loot_equip' ? 'crit' : 'normal');
        spiritSay(act === 'loot_equip' ? '新法宝灵气充沛，主人战力大增！' : '融剑化灵，我的剑意更精纯了！');
      }
    });

    $('#pane-sword')?.addEventListener('click', async (e) => {
      const preview = e.target.closest('[data-sp-preview]')?.dataset.spPreview;
      if (preview) {
        state.previewForm = preview;
        renderSwordTab();
        return;
      }
      const spMorph = e.target.closest('[data-sp-morph]')?.dataset.spMorph;
      if (spMorph) {
        const ok = await doAction('spirit_morph', { form: spMorph });
        if (ok) {
          state.previewForm = null;
          InkVfx.spawnSpiritBurst();
          playSwordChime('ult');
        }
        return;
      }
      const act = e.target.closest('[data-sw-act]')?.dataset.swAct;
      if (act) {
        const args = act === 'sword_feed' ? { mode: 'gold' }
          : act === 'sword_refine' ? { locks: [], target_id: 0 }
          : {};
        const ok = await doAction(act, args);
        if (ok) { InkVfx.spawnSpiritBurst(); playSwordChime('crit'); }
        return;
      }
      const morph = e.target.closest('[data-sw-morph]')?.dataset.swMorph;
      if (morph) {
        await doAction('sword_morph', { morph });
        return;
      }
      const intent = e.target.closest('[data-sw-intent]')?.dataset.swIntent;
      if (intent) {
        await doAction('sword_intent', { intent });
      }
    });

    $('#pane-bag')?.addEventListener('click', async (e) => {
      const act = e.target.closest('[data-bag-act]')?.dataset.bagAct;
      if (!act) return;
      if (act === 'toggle_auto_eq') {
        const cfg = state.world?.mir_skills?.idle_config || {};
        const cur = cfg.auto_equip !== 'off';
        await doAction('mir_idle_config', {
          move_mode: cfg.move_mode || 'chase',
          dodge_mode: cfg.dodge_mode || 'smart',
          skill_mode: cfg.skill_mode || 'auto',
          target_mode: cfg.target_mode || 'nearest',
          auto_equip: cur ? 'off' : 'on',
        });
      } else {
        await doAction(act, {});
      }
    });

    $('#pane-realm')?.addEventListener('click', async (e) => {
      const act = e.target.closest('[data-rl-act]')?.dataset.rlAct;
      if (!act) return;
      if (act === 'ascension_start') {
        await doAction('ascension_start', { use_body_elixir: false });
      } else if (act === 'stage_task_claim') {
        const st = state.world?.stage_task || state.world?.progression?.stage_task;
        if (st?.id) await doAction('stage_task_claim', { task_id: st.id });
      } else {
        await doAction(act, {});
      }
    });

    $('#pane-zones')?.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-go-area]');
      if (!btn) return;
      const area = btn.dataset.goArea;
      const name = btn.dataset.goName || loreText(area.replace(/^\d+:/, ''));
      await doAction('zone_area', { area });
      await doAction('zone_hunt', { skill_id: primarySkillId() }, true);
      toast('已御剑抵达 · ' + name);
      spiritSay('前方乃是「' + name + '」，主人小心！');
      switchTab('dao');
    });
  }

  async function poll() {
    if (!document.hidden && !state.busy) {
      try { applySession(await api('session')); } catch {}
    }
    state.pollTimer = setTimeout(poll, state.world?.zone?.hunting ? 1600 : 3500);
  }

  function startAmbientSlash() {
    state.autoSlashTimer = setInterval(() => {
      if (!document.hidden && state.tab === 'dao' && state.world?.zone?.hunting) {
        triggerSlashVisual(false);
        chargeIntent(10);
      }
    }, 1300);
  }

  async function boot() {
    bindEvents();
    InkVfx.init();
    try { applySession(await api('session')); }
    catch { renderAuth(); }
    poll();
    startAmbientSlash();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
