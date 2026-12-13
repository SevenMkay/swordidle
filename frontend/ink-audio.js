/**
 * SwordIdle · 宋韵水墨江湖声景引擎 (InkAudio, sw84)
 * 100% 原创 WebAudio 物理建模合成（零外部依赖、CC0 级别无版权隐患、0ms 瞬时响应）
 * 音色特征：中低音域宫商角徵羽五声音阶（D3~A4）+ 宣纸柔化低通滤波 + 远山竹堂微混响
 * 彻底消除尖亮刺耳的高频电子音，营造淡雅沉稳的江湖水墨意境。
 */
(function (root) {
  'use strict';

  let _ctx = null;
  let _masterIn = null;
  let _noiseBuf = null;
  let _lastAt = 0;

  function ensureContext() {
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    if (!_ctx) {
      _ctx = new AC();
      // 主总线：温润低通滤波（1180Hz）+ 轻微竹堂延迟回响
      const lpf = _ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(1180, _ctx.currentTime);
      lpf.Q.setValueAtTime(0.65, _ctx.currentTime);

      const masterGain = _ctx.createGain();
      masterGain.gain.setValueAtTime(0.72, _ctx.currentTime);

      // 淡雅空间余韵（135ms 柔化微延迟）
      const delay = _ctx.createDelay(0.4);
      delay.delayTime.setValueAtTime(0.135, _ctx.currentTime);
      const fb = _ctx.createGain();
      fb.gain.setValueAtTime(0.20, _ctx.currentTime);
      const wet = _ctx.createGain();
      wet.gain.setValueAtTime(0.18, _ctx.currentTime);
      const wetLpf = _ctx.createBiquadFilter();
      wetLpf.type = 'lowpass';
      wetLpf.frequency.setValueAtTime(760, _ctx.currentTime);

      lpf.connect(masterGain);
      masterGain.connect(_ctx.destination);

      lpf.connect(delay);
      delay.connect(wetLpf);
      wetLpf.connect(fb);
      fb.connect(delay);
      wetLpf.connect(wet);
      wet.connect(_ctx.destination);

      _masterIn = lpf;
    }
    if (_ctx.state === 'suspended') {
      _ctx.resume().catch(() => {});
    }
    return _ctx;
  }

  function getNoiseBuffer(ctx) {
    if (_noiseBuf && _noiseBuf.sampleRate === ctx.sampleRate) return _noiseBuf;
    const len = Math.floor(ctx.sampleRate * 0.35);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    // 柔化粉红/宣纸风声质感噪声
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99 * b0 + w * 0.055;
      b1 = 0.95 * b1 + w * 0.11;
      b2 = 0.80 * b2 + w * 0.22;
      ch[i] = (b0 + b1 + b2) * 0.55;
    }
    _noiseBuf = buf;
    return buf;
  }

  // 古琴丝弦拨奏（温暖中低频 + 微音高滑落 + 自然衰减）
  function pluckGuqin(ctx, freq, t0, dur, vol) {
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const g = ctx.createGain();
    const flt = ctx.createBiquadFilter();

    o1.type = 'triangle';
    o2.type = 'sine';
    o1.frequency.setValueAtTime(freq * 1.012, t0);
    o1.frequency.exponentialRampToValueAtTime(freq, t0 + 0.032);
    o2.frequency.setValueAtTime(freq * 2.0, t0);

    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(Math.min(1300, freq * 4.2), t0);
    flt.frequency.exponentialRampToValueAtTime(Math.max(260, freq * 1.5), t0 + dur);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.24, t0);

    g.gain.setValueAtTime(0.0008, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);

    o1.connect(flt);
    o2.connect(g2);
    g2.connect(flt);
    flt.connect(g);
    g.connect(_masterIn);

    o1.start(t0);
    o2.start(t0);
    o1.stop(t0 + dur + 0.02);
    o2.stop(t0 + dur + 0.02);
  }

  // 檀木鱼 / 竹板轻叩（用于按钮点击、翻卷、切换）
  function playWoodTap(ctx, now, pitch = 215, vol = 0.085) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.62, now + 0.048);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.068);

    osc.connect(g);
    g.connect(_masterIn);
    osc.start(now);
    osc.stop(now + 0.075);

    // 极轻宣纸翻页沙沙声
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(640, now);
    bp.Q.setValueAtTime(1.1, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.022, now);
    ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.038);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(_masterIn);
    src.start(now, 0, 0.042);
  }

  // 传奇/暗黑厚重钝击体（紧实低频冲击 + 刃锋切肉爆裂声，绝不尖锐刺耳）
  function playImpactThud(ctx, now, weight = 1.0) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const startFreq = 122 - Math.min(28, weight * 14);
    const endFreq = Math.max(28, 46 - weight * 8);
    const dur = 0.085 + weight * 0.045;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(Math.min(0.24, 0.125 * weight), now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g);
    g.connect(_masterIn);
    osc.start(now);
    osc.stop(now + dur + 0.015);

    // 剑刃咬入甲壳的短促脆裂噪音
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(920 + weight * 240, now);
    bp.frequency.exponentialRampToValueAtTime(340, now + 0.055);
    bp.Q.setValueAtTime(1.4, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(Math.min(0.16, 0.075 * weight), now);
    ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.06);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(_masterIn);
    src.start(now, 0, 0.065);
  }

  // 古剑破风（低沉竹风扫掠 + 温润剑身低鸣）
  function playWindBlade(ctx, now, strong = false) {
    const dur = strong ? 0.19 : 0.13;
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(strong ? 620 : 480, now);
    bp.frequency.exponentialRampToValueAtTime(175, now + dur);
    bp.Q.setValueAtTime(1.5, now);

    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(strong ? 0.13 : 0.085, now + 0.018);
    ng.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    src.connect(bp);
    bp.connect(ng);
    ng.connect(_masterIn);
    src.start(now, 0, dur + 0.02);

    // 低沉古剑余韵
    pluckGuqin(ctx, strong ? 220.0 : 196.0, now + 0.008, strong ? 0.28 : 0.16, strong ? 0.052 : 0.032);
  }

  function play(mode = 'normal') {
    const ctx = ensureContext();
    if (!ctx || !_masterIn) return;
    const now = ctx.currentTime;
    // 防连点过密产生音频毛刺
    if (now - _lastAt < 0.024 && mode === 'normal') return;
    _lastAt = now;

    if (mode === 'normal' || mode === 'click' || mode === 'tab') {
      playWoodTap(ctx, now, 208 + Math.random() * 18, 0.08);
      return;
    }

    if (mode === 'dash') {
      const src = ctx.createBufferSource();
      src.buffer = getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(360, now);
      bp.frequency.exponentialRampToValueAtTime(760, now + 0.06);
      bp.frequency.exponentialRampToValueAtTime(280, now + 0.15);
      bp.Q.setValueAtTime(1.3, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.095, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
      src.connect(bp);
      bp.connect(g);
      g.connect(_masterIn);
      src.start(now, 0, 0.17);
      return;
    }

    if (mode === 'coin' || mode === 'loot') {
      // 温润青玉双鸣（D4 -> A4，柔化低通，绝不尖亮）
      pluckGuqin(ctx, 293.66, now, 0.28, 0.055);
      pluckGuqin(ctx, 440.0, now + 0.075, 0.34, 0.048);
      return;
    }

    if (mode === 'shatter' || mode === 'forge') {
      // 青铜古磬 / 沉稳锻锤共鸣
      playWoodTap(ctx, now, 165, 0.11);
      pluckGuqin(ctx, 196.0, now + 0.01, 0.36, 0.068);
      pluckGuqin(ctx, 293.66, now + 0.02, 0.32, 0.042);
      return;
    }

    if (mode === 'hit' || mode === 'slash') {
      // 传奇/暗黑式刀剑入肉：破风 + 沉实钝击 + 清脆钢锋余颤
      playWindBlade(ctx, now, false);
      playImpactThud(ctx, now + 0.006, 0.88);
      pluckGuqin(ctx, 261.63 + Math.random() * 14, now + 0.012, 0.14, 0.036);
      return;
    }

    if (mode === 'hurt' || mode === 'block') {
      // 护体格挡/受创金铁闷响
      playImpactThud(ctx, now, 0.95);
      playWoodTap(ctx, now + 0.008, 178, 0.09);
      return;
    }

    if (mode === 'kill') {
      // 斩杀终结重击：深沉战鼓低震 + 烈锋收剑清吟
      playImpactThud(ctx, now, 1.55);
      playWindBlade(ctx, now + 0.01, true);
      pluckGuqin(ctx, 196.0, now + 0.015, 0.42, 0.068);
      pluckGuqin(ctx, 392.0, now + 0.065, 0.36, 0.048);
      return;
    }

    if (mode === 'crit' || mode === 'skill' || mode === 'ult') {
      // 烈火重击感：厚重低频冲击 + 劲风剑啸 + 金石双鸣
      playImpactThud(ctx, now, mode === 'ult' ? 1.50 : 1.28);
      playWindBlade(ctx, now + 0.005, true);
      pluckGuqin(ctx, 293.66, now + 0.018, 0.38, 0.068);
      pluckGuqin(ctx, 440.0, now + 0.065, 0.40, 0.052);
      return;
    }

    if (mode === 'victory' || mode === 'breakthrough' || mode === 'ascend') {
      // 宋韵古琴五声缓奏（D3 -> A3 -> D4 -> E4）+ 远山低磬
      const notes = [
        { t: 0.00, f: 146.83, d: 0.58, v: 0.068 },
        { t: 0.09, f: 220.00, d: 0.52, v: 0.060 },
        { t: 0.18, f: 293.66, d: 0.56, v: 0.058 },
        { t: 0.28, f: 329.63, d: 0.68, v: 0.050 },
      ];
      for (const n of notes) {
        pluckGuqin(ctx, n.f, now + n.t, n.d, n.v);
      }
      return;
    }

    // 默认：古剑轻风挥斩（slash / hit 等）
    playWindBlade(ctx, now, false);
  }

  root.InkAudio = { play };
})(window);
