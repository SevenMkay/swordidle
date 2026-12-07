/* ==========================================================================
   SwordIdle · WebGL 3D-to-2D 国风水墨开放大世界动作引擎 (webgl-big-world.js)
   全屏 (100vw x 100vh) 3/4 视角水墨山海开放世界：
   - 120x120 宣纸起伏地貌 + 山峦等高墨韵 + 蜿蜒流淌墨溪 + 五大标志性地标
   - 360° 环绕远山水墨群峰 + 体积云雾带 + 随行飘落墨瓣
   - 自由御剑漫游 (WASD / 点击地面水纹寻路 / Shift 御风瞬步 / 自动巡山御剑)
   - 剑客 / 人剑合一主形态 + 4 把独立弹簧追踪 V 字护翼飞剑阵列
   - 18 只漫游妖群（含金墨聚宝蟾 / 玄甲魔将 / 裂魂墨影）+ 鼠标定向三段书法挥斩 / 万剑归宗 / 5阶剑灵绝技
   - 三档摸鱼节能模式 (0=60fps全彩水墨, 1=24fps淡雅低对比摸鱼模式, 2=老板键零GPU暂停)
   ========================================================================== */
(function (root) {
  'use strict';

  const THREE = root.THREE;
  if (!THREE) {
    root.WebGLBigWorld = {
      init: () => false,
      resize: () => {},
      isReady: () => false,
      syncConfig: () => {},
      setMoveInput: () => {},
      moveToScreenPoint: () => null,
      aimAngleFromScreen: () => 0,
      dash: () => false,
      setAutoRoam: () => {},
      zoomBy: () => {},
      cleaveAtScreenPoint: () => ({ slain: 0, hitCount: 0, specialSlain: { treasure: 0, shield: 0, split: 0 }, shieldBroken: false }),
      cleaveDirection: () => ({ slain: 0, hitCount: 0, specialSlain: { treasure: 0, shield: 0, split: 0 }, shieldBroken: false }),
      autoSlashNearest: () => ({ slain: 0, hitCount: 0, specialSlain: { treasure: 0, shield: 0, split: 0 }, shieldBroken: false }),
      spawnSpiritBurst: () => {},
      triggerEmbryoAssist: () => ({ slain: 0, specialSlain: { treasure: 0, shield: 0, split: 0 } }),
      triggerDragonPierce: () => ({ slain: 0, specialSlain: { treasure: 0, shield: 0, split: 0 } }),
      tickSwordWheel: () => ({ slain: 0, specialSlain: { treasure: 0, shield: 0, split: 0 } }),
      triggerPartyCoop: () => ({ slain: 0, label: '', specialSlain: { treasure: 0, shield: 0, split: 0 } }),
      castUlt: () => ({ slain: 0, specialSlain: { treasure: 0, shield: 0, split: 0 } }),
      castSpiritSkill: () => ({ slain: 0, specialSlain: { treasure: 0, shield: 0, split: 0 } }),
      getNearestLandmark: () => ({ id: 'sanctum', name: '试剑台', x: 0, z: 0, color: '#2b6b5c', dist: 0 }),
      getMinimapData: () => ({ hero: { x: 0, z: 0, rot: 0 }, worldRadius: 48, landmark: { id: 'sanctum', name: '试剑台' }, mobs: [], landmarks: [] }),
      setStealthMode: () => {},
    };
    return;
  }

  /* --------------------------------------------------------------------------
     1. 开放世界常量、五大标志性地标与共享地形高度函数
     -------------------------------------------------------------------------- */
  const WORLD_RADIUS = 48;
  const GROUND_SIZE = 120;
  const MAX_MOBS = 18;

  const LANDMARKS = [
    { id: 'sanctum', name: '试剑台',   x: 0,   z: 0,   color: '#2b6b5c' },
    { id: 'tomb',    name: '古剑冢',   x: 0,   z: -28, color: '#a83226' },
    { id: 'bamboo',  name: '幽篁竹海', x: 26,  z: -6,  color: '#2d6e58' },
    { id: 'stream',  name: '墨溪寒潭', x: -26, z: 4,   color: '#2f6587' },
    { id: 'pillars', name: '太虚石阵', x: 4,   z: 26,  color: '#6b3b94' },
  ];

  const SPECIAL_KINDS = ['treasure', 'shield', 'split'];
  const SPECIAL_LABELS = {
    treasure: '金墨聚宝蟾',
    shield: '玄甲魔将',
    split: '裂魂墨影',
  };
  const ORDINARY_SPECIES = ['wraith', 'beast', 'golem', 'sword_ghost'];

  function smoothstepJS(e0, e1, x) {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }

  /* 与 GLSL 完全一致的蜿蜒墨溪中心线（自北向南穿过西谷并汇入 (-26, 4) 寒潭） */
  function streamCenterX(z) {
    return -25.6 + Math.sin((z - 4.0) * 0.082) * 5.6 + Math.sin(z * 0.038) * 1.4;
  }

  /* 共享世界地形高度函数：主角、妖物、地标、剑阵与水纹严密贴合地面 */
  function terrainHeight(x, z) {
    const r = Math.hypot(x, z);
    let h = Math.sin(x * 0.075) * Math.cos(z * 0.075) * 1.05
          + Math.sin(x * 0.14 + z * 0.11) * 0.42;

    // 外圈山谷缓升，烘托山海盆地感
    if (r > 34) {
      const rim = (r - 34) / 22;
      h += rim * rim * 2.1;
    }

    // 1. 试剑台 (0, 0) 保持宽敞平坦
    const sanctumFlat = smoothstepJS(6.8, 13.5, r);
    h *= sanctumFlat;

    // 2. 古剑冢 (0, -28) 微隆古丘平台
    const dTomb = Math.hypot(x - 0, z + 28);
    if (dTomb < 13.0) {
      const blend = 1.0 - smoothstepJS(6.0, 13.0, dTomb);
      h = h * (1.0 - blend) + 0.85 * blend;
    }

    // 3. 幽篁竹海 (26, -6) 温润竹岭
    const dBamboo = Math.hypot(x - 26, z + 6);
    if (dBamboo < 14.0) {
      const blend = 1.0 - smoothstepJS(5.0, 14.0, dBamboo);
      h = h * (1.0 - blend) + (0.68 + Math.sin(x * 0.22) * 0.14) * blend;
    }

    // 4. 太虚石阵 (4, 26) 古朴石台
    const dPillars = Math.hypot(x - 4, z - 26);
    if (dPillars < 13.0) {
      const blend = 1.0 - smoothstepJS(6.2, 13.0, dPillars);
      h = h * (1.0 - blend) + 0.62 * blend;
    }

    // 5. 蜿蜒墨溪河床与 (-26, 4) 墨溪寒潭凹陷
    const dStream = Math.abs(x - streamCenterX(z));
    const dPond = Math.hypot(x + 26, z - 4);
    const streamDip = -0.58 * (1.0 - smoothstepJS(1.8, 5.4, dStream));
    const pondDip = -0.72 * (1.0 - smoothstepJS(4.4, 9.8, dPond));
    const waterDip = Math.min(streamDip, pondDip);
    h += waterDip * sanctumFlat;

    return h;
  }

  /* --------------------------------------------------------------------------
     2. 自定义 GLSL 着色器（全部使用 precision highp float，杜绝精度冲突）
     -------------------------------------------------------------------------- */
  const WORLD_GROUND_VERT = `
    varying vec3 vWorldPos;
    varying vec3 vNormalW;
    varying float vElev;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vElev = wp.y;
      vNormalW = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const WORLD_GROUND_FRAG = `
    precision highp float;
    varying vec3 vWorldPos;
    varying vec3 vNormalW;
    varying float vElev;

    uniform float uTime;
    uniform float uDanger;
    uniform float uStealth;
    uniform vec3 uFogColor;
    uniform vec3 uHeroPos;

    float hash21(vec2 p) {
      p = fract(p * vec2(127.1, 311.7));
      p += dot(p, p + 34.53);
      return fract(p.x * p.y);
    }

    float noise2(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 3; i++) {
        v += a * noise2(p);
        p = p * 2.06 + vec2(9.1, 5.7);
        a *= 0.5;
      }
      return v * 1.14;
    }

    float streamCenter(float z) {
      return -25.6 + sin((z - 4.0) * 0.082) * 5.6 + sin(z * 0.038) * 1.4;
    }

    void main() {
      vec2 xz = vWorldPos.xz;
      float rOrigin = length(xz);

      // 1. 温润宣纸大地基底 + 柔和坡度明暗 + 山峦等高墨韵
      vec3 paperBase = mix(vec3(0.925, 0.894, 0.831), vec3(0.76, 0.67, 0.61), uDanger * 0.45);
      vec3 jadeHill  = mix(vec3(0.745, 0.808, 0.762), vec3(0.45, 0.34, 0.32), uDanger * 0.55);
      vec3 deepMoss  = mix(vec3(0.552, 0.655, 0.608), vec3(0.32, 0.21, 0.20), uDanger * 0.55);
      vec3 inkDark   = vec3(0.145, 0.135, 0.120);

      float nMacro = fbm(xz * 0.065);
      float nMicro = noise2(xz * 0.55);
      vec3 N = normalize(vNormalW);
      float slope = clamp(1.0 - N.y, 0.0, 1.0);
      float ndl = dot(N, normalize(vec3(0.48, 0.86, 0.42))) * 0.5 + 0.5;

      // 阶梯状青绿水墨高度晕染 + 细微等高墨线
      float elevBand = smoothstep(0.15, 1.55, vElev + (nMacro - 0.5) * 0.55);
      vec3 col = mix(paperBase, jadeHill, elevBand * 0.62);
      col = mix(col, deepMoss, smoothstep(0.18, 0.65, slope) * 0.48);

      float contourWave = abs(fract((vElev + (nMacro - 0.5) * 0.25) * 1.45) - 0.5);
      float contourLine = smoothstep(0.055, 0.012, contourWave) * smoothstep(0.12, 0.45, vElev + 0.35);
      col = mix(col, inkDark, contourLine * 0.14);

      // 干笔皴法山石笔触
      float cunfa = noise2(vec2(xz.x * 1.35 + xz.y * 0.45, xz.y * 0.32 + nMacro * 2.2));
      float dryStroke = smoothstep(0.46, 0.86, cunfa) * (0.16 + slope * 0.55);
      col = mix(col, inkDark, dryStroke * 0.16);

      // 2. 五大地标专属地表气韵
      // (a) 试剑台 (0, 0) 古石铺装圆坛
      if (rOrigin < 9.2) {
        float sanctumMask = smoothstep(8.8, 7.6, rOrigin);
        float ringA = smoothstep(0.14, 0.02, abs(rOrigin - 7.8));
        float ringB = smoothstep(0.10, 0.02, abs(rOrigin - 4.8));
        float ang = atan(xz.y, xz.x);
        float radialJoint = smoothstep(0.045, 0.008, abs(sin(ang * 8.0))) * smoothstep(2.4, 3.0, rOrigin) * sanctumMask;
        vec3 stoneCol = mix(vec3(0.865, 0.835, 0.775), vec3(0.79, 0.77, 0.72), nMicro * 0.55);
        col = mix(col, stoneCol, sanctumMask * 0.72);
        col = mix(col, vec3(0.24, 0.33, 0.30), clamp(ringA * 0.55 + ringB * 0.36 + radialJoint * 0.22, 0.0, 0.75));
      }

      // (b) 古剑冢 (0, -28) 焦墨暗赤古土
      float dTomb = length(xz - vec2(0.0, -28.0));
      if (dTomb < 13.5) {
        float tombMask = smoothstep(13.0, 4.5, dTomb);
        vec3 tombCol = mix(vec3(0.32, 0.24, 0.22), vec3(0.54, 0.22, 0.18), nMacro * 0.65);
        col = mix(col, tombCol, tombMask * 0.46);
      }

      // (c) 幽篁竹海 (26, -6) 苍翠竹苔
      float dBamboo = length(xz - vec2(26.0, -6.0));
      if (dBamboo < 15.0) {
        float bmMask = smoothstep(14.5, 4.0, dBamboo);
        vec3 bmCol = mix(vec3(0.62, 0.75, 0.67), vec3(0.38, 0.56, 0.48), nMacro);
        col = mix(col, bmCol, bmMask * 0.45);
      }

      // (d) 太虚石阵 (4, 26) 玄紫古石纹
      float dPillars = length(xz - vec2(4.0, 26.0));
      if (dPillars < 12.5) {
        float pMask = smoothstep(12.0, 5.5, dPillars);
        float pRing = smoothstep(0.18, 0.02, abs(dPillars - 6.8));
        col = mix(col, vec3(0.76, 0.73, 0.79), pMask * 0.34);
        col = mix(col, vec3(0.42, 0.28, 0.56), pRing * 0.42);
      }

      // 3. 蜿蜒流淌墨溪 + 墨溪寒潭 (-26, 4) 灵水波光
      float dStream = abs(xz.x - streamCenter(xz.y));
      float dPond = length(xz - vec2(-26.0, 4.0));
      float streamWidth = 2.35 + sin(xz.y * 0.17) * 0.42;
      float streamField = smoothstep(streamWidth + 0.95, streamWidth - 0.55, dStream);
      float pondField = smoothstep(6.8, 4.3, dPond);
      float waterMask = clamp(max(streamField, pondField), 0.0, 1.0);

      if (waterMask > 0.005) {
        vec2 flowUv = vec2(xz.x * 0.55, xz.y * 0.42 - uTime * 0.58);
        float rip1 = noise2(flowUv * 2.2);
        float rip2 = noise2(vec2(xz.x * 0.9 + uTime * 0.22, xz.y * 0.85 - uTime * 0.40));
        float ripple = smoothstep(0.52, 0.86, rip1 * 0.58 + rip2 * 0.42);
        // 寒潭同心墨波
        float pondWave = sin(dPond * 3.1 - uTime * 2.2) * 0.5 + 0.5;
        float pondSheen = smoothstep(0.68, 0.96, pondWave) * pondField * 0.45;

        vec3 waterDeep = mix(vec3(0.18, 0.40, 0.49), vec3(0.26, 0.29, 0.34), uDanger * 0.5);
        vec3 waterLite = mix(vec3(0.44, 0.70, 0.73), vec3(0.55, 0.58, 0.60), uDanger * 0.4);
        vec3 foamCol   = vec3(0.93, 0.95, 0.92);

        vec3 wCol = mix(waterDeep, waterLite, clamp(ripple * 0.72 + pondSheen, 0.0, 1.0));
        // 溪岸留白水沫细边
        float shoreEdge = smoothstep(0.02, 0.28, waterMask) * smoothstep(0.65, 0.22, waterMask);
        wCol = mix(wCol, foamCol, clamp(shoreEdge * 0.75 + ripple * 0.24, 0.0, 0.82));
        col = mix(col, wCol, waterMask * 0.92);
      }

      // 柔和日光微调 + 宣纸细微纸纤维肌理
      col *= (0.91 + 0.14 * ndl);
      float paperGrain = (noise2(gl_FragCoord.xy * 0.34) - 0.5) * 0.036;
      col += paperGrain;

      // 摸鱼低对比护眼滤镜 (uStealth = 1 时柔化为淡雅宣纸素墨)
      if (uStealth > 0.01) {
        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        vec3 muted = mix(vec3(luma), vec3(0.89, 0.87, 0.82), 0.38);
        col = mix(col, muted, uStealth * 0.68);
      }

      // 远景径向云雾平滑消融至天际线
      float distFromHero = length(vWorldPos.xz - uHeroPos.xz);
      float radialFog = smoothstep(26.0, 56.0, distFromHero);
      float worldEdgeFog = smoothstep(38.0, 58.0, rOrigin);
      float fogAmt = clamp(max(radialFog, worldEdgeFog), 0.0, 1.0);
      col = mix(col, uFogColor, fogAmt);

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  /* 360° 宣纸天穹着色器（淡墨云天 + 东北天际朱砂印日） */
  const WORLD_SKY_VERT = `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const WORLD_SKY_FRAG = `
    precision highp float;
    varying vec3 vDir;
    uniform float uTime;
    uniform float uDanger;
    uniform float uStealth;
    uniform float uFlash;
    uniform vec3 uFlashColor;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    void main() {
      vec3 d = normalize(vDir);
      float elev = clamp(d.y, -0.1, 1.0);

      vec3 horPeace = vec3(0.925, 0.896, 0.835);
      vec3 topPeace = vec3(0.835, 0.855, 0.815);
      vec3 horDanger = vec3(0.68, 0.48, 0.40);
      vec3 topDanger = vec3(0.24, 0.14, 0.15);

      vec3 horC = mix(horPeace, horDanger, uDanger);
      vec3 topC = mix(topPeace, topDanger, uDanger);
      vec3 col = mix(horC, topC, smoothstep(0.02, 0.55, elev));

      // 天际朱砂旭日 / 血月印记
      vec3 sunDir = normalize(vec3(0.45, 0.24, -0.86));
      float sunDot = max(dot(d, sunDir), 0.0);
      float sunHalo = pow(sunDot, 10.0) * 0.34;
      float sunDisc = smoothstep(0.992, 0.9965, sunDot);
      vec3 sunCol = mix(vec3(0.84, 0.29, 0.21), vec3(0.92, 0.20, 0.15), uDanger);
      col = mix(col, mix(col, vec3(0.94, 0.72, 0.55), 0.5), sunHalo * (1.0 - uStealth * 0.7));
      col = mix(col, sunCol, sunDisc * (0.76 - uStealth * 0.45));

      // 淡墨流云
      float az = atan(d.z, d.x);
      float cl = noise(vec2(az * 3.2 + uTime * 0.015, elev * 8.0));
      float clMask = smoothstep(0.45, 0.82, cl) * smoothstep(0.04, 0.26, elev) * smoothstep(0.65, 0.22, elev);
      col = mix(col, mix(vec3(0.72, 0.75, 0.71), vec3(0.18, 0.11, 0.12), uDanger), clMask * 0.22);

      if (uStealth > 0.01) {
        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(col, mix(vec3(luma), vec3(0.90, 0.88, 0.84), 0.45), uStealth * 0.7);
      }

      col = mix(col, uFlashColor, clamp(uFlash, 0.0, 0.52));
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  /* 360° 远山水墨剪影着色器（山脊浓墨 + 皴法笔触 + 山脚云海留白） */
  const HORIZON_MTN_VERT = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const HORIZON_MTN_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uSeed;
    uniform float uDanger;
    uniform float uStealth;
    uniform vec3 uCrestColor;
    uniform vec3 uMistColor;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    void main() {
      float x = vUv.x * 5.2 + uSeed;
      float arch = sin(clamp(vUv.x, 0.0, 1.0) * 3.14159);
      float ridge = (0.28 + 0.48 * pow(arch, 0.72))
        + 0.14 * sin(x * 1.9 + uSeed)
        + 0.07 * cos(x * 4.2 - uSeed * 1.3);
      ridge = clamp(ridge, 0.10, 0.92);

      float edgeNoise = (noise(vec2(vUv.x * 22.0 + uSeed, vUv.y * 14.0)) - 0.5) * 0.028;
      float sil = smoothstep(ridge + 0.018, ridge - 0.014, vUv.y + edgeNoise);
      if (sil < 0.01) discard;

      float depth = clamp((ridge - vUv.y) / max(0.15, ridge), 0.0, 1.0);
      float cunfa = noise(vec2(vUv.x * 16.0 + vUv.y * 5.0 + uSeed, vUv.y * 11.0));

      vec3 crest = mix(uCrestColor, vec3(0.32, 0.17, 0.16), uDanger * 0.55);
      vec3 body  = mix(crest * 1.45, uMistColor, 0.42);
      vec3 col = mix(crest, body, smoothstep(0.06, 0.52, depth));
      col = mix(col, crest * 0.74, smoothstep(0.38, 0.78, cunfa) * (1.0 - depth * 0.75) * 0.34);

      float mistDrift = noise(vec2(vUv.x * 4.0 + uTime * 0.025 + uSeed, vUv.y * 3.0));
      float waistMist = smoothstep(0.52, 0.08, vUv.y + (mistDrift - 0.5) * 0.18);
      col = mix(col, uMistColor, waistMist * 0.90);

      if (uStealth > 0.01) {
        col = mix(col, uMistColor, uStealth * 0.38);
      }

      float sideFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
      float alpha = sil * sideFade * smoothstep(0.0, 0.15, vUv.y) * 0.92;
      gl_FragColor = vec4(col, alpha);
    }
  `;

  /* 流动水墨云雾带着色器 */
  const WORLD_MIST_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uSeed;
    uniform vec3 uColor;
    uniform float uAlpha;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    void main() {
      vec2 p = vec2(vUv.x * 3.6 + uTime * 0.028 + uSeed, vUv.y * 2.2);
      float n = noise(p) * 0.62 + noise(p * 2.1 - vec2(uTime * 0.018, 0.0)) * 0.38;
      float edgeY = smoothstep(0.0, 0.36, vUv.y) * smoothstep(1.0, 0.28, vUv.y);
      float edgeX = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
      float a = smoothstep(0.32, 0.78, n) * edgeY * edgeX * uAlpha;
      if (a < 0.01) discard;
      gl_FragColor = vec4(uColor, a);
    }
  `;

  /* 墨溪寒潭灵波光环着色器 */
  const POND_RIPPLE_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform vec3 uColor;
    uniform float uStealth;

    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if (r > 1.0) discard;
      float wave1 = sin(r * 18.0 - uTime * 2.4) * 0.5 + 0.5;
      float wave2 = sin(r * 10.0 - uTime * 1.4 + atan(p.y, p.x) * 2.0) * 0.5 + 0.5;
      float ring = smoothstep(0.62, 0.94, wave1) * 0.6 + smoothstep(0.68, 0.96, wave2) * 0.4;
      float edge = smoothstep(1.0, 0.55, r) * smoothstep(0.05, 0.22, r);
      float alpha = ring * edge * (0.48 - uStealth * 0.22);
      if (alpha < 0.02) discard;
      gl_FragColor = vec4(mix(uColor, vec3(0.92, 0.98, 0.96), ring * 0.45), alpha);
    }
  `;

  /* 古剑冢淡赤剑气雾环着色器 */
  const TOMB_MIST_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uStealth;

    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if (r > 1.0) discard;
      float ang = atan(p.y, p.x);
      float swirl = sin(ang * 3.0 - r * 5.0 + uTime * 0.85) * 0.5 + 0.5;
      float band = smoothstep(1.0, 0.35, r) * smoothstep(0.15, 0.55, r);
      float alpha = band * (0.16 + 0.22 * swirl) * (1.0 - uStealth * 0.65);
      if (alpha < 0.01) discard;
      gl_FragColor = vec4(vec3(0.68, 0.20, 0.16), alpha);
    }
  `;

  /* 内置优雅降级着色器（全部 precision highp float，以防 WebGLInkStage 部分键缺失） */
  const FALLBACK_SIMPLE_VERT = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const FALLBACK_SLASH_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uProgress;
    uniform vec3 uColor1;
    uniform vec3 uColor2;
    void main() {
      float head = clamp(uProgress * 1.55, 0.0, 1.15);
      float tail = clamp((uProgress - 0.18) * 1.38, 0.0, 1.05);
      float along = smoothstep(tail, tail + 0.22, vUv.x) * smoothstep(head + 0.04, head - 0.10, vUv.x);
      float uClamped = clamp(vUv.x, 0.0, 1.0);
      float taper = pow(sin(uClamped * 3.14159), 0.82);
      float centerDist = abs(vUv.y - 0.5) * 2.0;
      float mask = smoothstep(taper * 0.92, taper * 0.15, centerDist);
      float core = smoothstep(0.32, 0.02, centerDist) * taper;
      vec3 col = mix(uColor2, uColor1, smoothstep(0.18, 0.68, centerDist));
      col = mix(col, vec3(0.99, 0.97, 0.92), core * 0.74);
      float fadeOut = 1.0 - smoothstep(0.58, 1.0, uProgress);
      float alpha = along * mask * fadeOut;
      if (alpha < 0.03) discard;
      gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
    }
  `;

  const FALLBACK_ARRAY_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform vec3 uColor;
    uniform vec3 uAccent;
    uniform float uPulse;
    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if (r > 1.0) discard;
      float ang = atan(p.y, p.x);
      float outerRing = smoothstep(0.025, 0.0, abs(r - 0.90)) + smoothstep(0.016, 0.0, abs(r - 0.82)) * 0.7;
      float midRing   = smoothstep(0.018, 0.0, abs(r - 0.56)) * 0.85;
      float innerRing = smoothstep(0.015, 0.0, abs(r - 0.28)) * 0.7;
      float seg = smoothstep(0.25, 0.45, sin(ang * 8.0 + uTime * 0.45));
      float bagua = smoothstep(0.075, 0.0, abs(r - 0.70)) * seg * 0.78;
      float mask = clamp(outerRing + midRing + innerRing + bagua, 0.0, 1.0);
      vec3 col = mix(uColor, uAccent, clamp(uPulse * 0.65 + bagua * 0.4, 0.0, 1.0));
      float alpha = clamp(mask * (0.58 + uPulse * 0.35) + smoothstep(0.95, 0.15, r) * 0.08, 0.0, 0.90);
      gl_FragColor = vec4(col, alpha);
    }
  `;

  /* --------------------------------------------------------------------------
     3. 主引擎闭包：window.WebGLBigWorld
     -------------------------------------------------------------------------- */
  const WebGLBigWorld = (() => {
    let canvas = null;
    let renderer = null;
    let scene = null;
    let camera = null;
    let width = 1280;
    let height = 720;
    let ready = false;
    let rafId = 0;

    // 时间与摸鱼节能状态 (0=60fps全彩, 1=24fps淡雅低对比, 2=老板键零GPU暂停)
    let stealthMode = 0;
    let stealthLerp = 0;
    let dangerLerp = 0;
    let clockTime = 0;
    let lastFrameMs = 0;
    let lastRenderMs = 0;
    let hitstopSec = 0;
    let flashVal = 0;
    let arrayPulse = 0;
    let shakeAmt = 0;

    // 预分配复用对象（彻底消除 loop() 内 GC 分配）
    const _v1 = new THREE.Vector3();
    const _v2 = new THREE.Vector3();
    const _v3 = new THREE.Vector3();
    const _v4 = new THREE.Vector3();
    const _upAxis = new THREE.Vector3(0, 1, 0);
    const _ndc = new THREE.Vector2();
    const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const _rayHit = new THREE.Vector3();
    const _raycaster = THREE ? new THREE.Raycaster() : null;
    const _fogPeace = new THREE.Color('#ece4d4');
    const _fogDanger = new THREE.Color('#734d42');
    const _fogStealth = new THREE.Color('#e6e2d8');
    const _fogCol = new THREE.Color('#ece4d4');
    const _flashColor = new THREE.Color('#f2d084');
    const _petalPeaceCols = THREE ? [
      new THREE.Color('#e8b2ac'),
      new THREE.Color('#f4dcd6'),
      new THREE.Color('#8ac4ad'),
    ] : [];
    const _petalDangerCols = THREE ? [
      new THREE.Color('#ff5530'),
      new THREE.Color('#f5a638'),
      new THREE.Color('#d42f1e'),
    ] : [];
    const _tmpColor = THREE ? new THREE.Color() : null;

    // 玩家状态与相机状态
    const heroPos = new THREE.Vector3(0, 0, 0);
    const heroVel = new THREE.Vector3(0, 0, 0);
    const camPos = new THREE.Vector3(0, 12, 14.5);
    const camLook = new THREE.Vector3(0, 1.0, 0);
    let heroFacing = -Math.PI * 0.5; // 标准 XZ 极角 atan2(dz, dx)，默认朝北(-Z)
    let heroYaw = Math.PI;           // Three.js rotation.y = atan2(dx, dz)
    let camDist = 16.5;
    let inputVx = 0;
    let inputVz = 0;
    let moveTarget = null;           // { x, z } 点击寻路目标
    let autoRoam = false;
    let dashTimer = 0;
    let dashCooldown = 0;
    let dashDirX = 0;
    let dashDirZ = -1;
    let dashTrailAcc = 0;
    let slashSwing = 0;
    let comboIdx = 0;
    let activeComboForm = 0;
    let mobFreezeTimer = 0;
    let mobSlowTimer = 0;
    let respawnTimer = 0;

    // 同步配置
    let cfgIsIncarnate = false;
    let cfgSwordShape = 'classic';
    let cfgPalette = { blade: '#eef5f1', edge: '#2b6b5c', guard: '#b58732', vfx: '#2b6b5c' };
    let cfgRealmStage = 0;
    let cfgBaseHp = 60;
    let cfgBossMode = false;
    let cfgTrialMode = false;
    let cfgEliteWave = false;
    let cfgBladeColor = '#2b6b5c';
    let cfgPartyAllies = [];
    let cfgOnSpecialSpawn = null;
    let cfgHeroSig = '';
    let cfgPartySig = '';

    // 场景关键节点与扁平化动画列表（零 scene.traverse）
    let heroRoot = null;
    let heroModel = null;
    let heroShadowRing = null;
    let groundMat = null;
    let skyMat = null;
    let baguaMesh = null;
    let baguaMat = null;
    let pondRippleMat = null;
    let tombMistMat = null;
    const horizonMats = [];
    const mistMats = [];
    const worldShaderMats = [];  // 扁平化追踪所有需同步 uTime 的 ShaderMaterial
    const bambooStalks = [];     // 18 根摇曳翠竹引用
    const willowFronds = [];     // 溪边垂柳引用
    const pillarRings = [];      // 太虚石阵悬浮金印环引用
    const petalMotes = [];       // 随行飘落墨瓣
    const allySwords = [];       // 最多 4 把独立追踪飞剑

    // 战斗与特效对象池
    const mobs = [];
    const demonPool = Object.create(null);
    const slashFX = [];
    const slashMatPool = [];
    const rings = [];
    const ringMatPool = [];
    const rainSwords = [];
    const rainSwordPool = Object.create(null);
    const particles = [];
    const orbs = [];
    const sharedBasicMats = Object.create(null);

    // 共享几何体
    let sharedSlashGeo = null;
    let sharedSpinSlashGeo = null;
    let sharedRingGeo = null;
    let sharedDropGeo = null;
    let sharedPetalGeo = null;
    let sharedOrbGeo = null;

    /* ----------------------------------------------------------------------
       辅助工具：安全复用 WebGLInkStage 建模器与着色器（附内置降级回退）
       ---------------------------------------------------------------------- */
    function getInkStage() {
      return root.WebGLInkStage || null;
    }

    function getShader(key, fallback) {
      const ink = getInkStage();
      if (ink && ink.shaders && typeof ink.shaders[key] === 'string' && ink.shaders[key].length > 20) {
        return ink.shaders[key];
      }
      return fallback;
    }

    function markSharedGeo(geo) {
      if (geo) {
        geo.userData = geo.userData || {};
        geo.userData._sharedGeo = true;
      }
      return geo;
    }

    function makeInkMatSafe(opts = {}) {
      const ink = getInkStage();
      if (ink && typeof ink.makeInkMat === 'function') {
        const m = ink.makeInkMat(opts);
        trackWorldShaderMat(m);
        return m;
      }
      return new THREE.MeshBasicMaterial({
        color: opts.mid || opts.lit || '#d6dfd9',
        transparent: opts.opacity !== undefined && opts.opacity < 1,
        opacity: opts.opacity !== undefined ? opts.opacity : 1,
        side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      });
    }

    function makeOutlineMatSafe(widthVal = 0.028, color = '#191613', windAmp = 0, opacity = 1.0) {
      const ink = getInkStage();
      if (ink && typeof ink.makeOutlineMat === 'function') {
        const m = ink.makeOutlineMat(widthVal, color, windAmp, opacity);
        trackWorldShaderMat(m);
        return m;
      }
      return new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, transparent: opacity < 1, opacity });
    }

    function makeOutlinedMeshSafe(geo, inkOpts = {}, outlineWidth = 0.028, outlineColor = '#191613') {
      const ink = getInkStage();
      if (ink && typeof ink.makeOutlinedMesh === 'function') {
        const g = ink.makeOutlinedMesh(geo, inkOpts, outlineWidth, outlineColor);
        if (g.userData.inkMat) trackWorldShaderMat(g.userData.inkMat);
        if (g.userData.outlineMat) trackWorldShaderMat(g.userData.outlineMat);
        return g;
      }
      const g = new THREE.Group();
      const mat = makeInkMatSafe(inkOpts);
      g.add(new THREE.Mesh(geo, mat));
      g.userData.inkMat = mat;
      return g;
    }

    function buildSwordSafe(shape, pal, opts) {
      const ink = getInkStage();
      if (ink && typeof ink.build3DSword === 'function') {
        const sw = ink.build3DSword(shape, pal, opts);
        registerGroupShaderMats(sw);
        return sw;
      }
      const g = new THREE.Group();
      const blade = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 2.2, 4),
        new THREE.MeshBasicMaterial({ color: (pal && pal.edge) || '#2b6b5c' })
      );
      blade.position.y = 1.1;
      g.add(blade);
      return g;
    }

    function buildSwordsmanSafe(pal, realmStage) {
      const ink = getInkStage();
      if (ink && typeof ink.build3DSwordsman === 'function') {
        const man = ink.build3DSwordsman(pal, realmStage);
        man.rotation.y = 0; // 对齐 +Z 朝向以适配大世界自由转向
        registerGroupShaderMats(man);
        return man;
      }
      const g = new THREE.Group();
      const body = makeOutlinedMeshSafe(
        new THREE.CylinderGeometry(0.24, 0.36, 1.55, 10),
        { lit: '#f5f0e6', mid: '#c9dbd3', shadow: '#3d554e', rim: '#7ad4b8' },
        0.028
      );
      body.position.y = 0.85;
      g.add(body);
      const hat = makeOutlinedMeshSafe(
        new THREE.ConeGeometry(0.62, 0.28, 12),
        { lit: '#e4d5b7', mid: '#8c7654', shadow: '#382e20', rim: '#f5e8c8' },
        0.022
      );
      hat.position.y = 1.92;
      g.add(hat);
      return g;
    }

    function buildDemonSafe(species, elite) {
      const ink = getInkStage();
      if (ink && typeof ink.build3DInkDemon === 'function') {
        const d = ink.build3DInkDemon(species, elite);
        registerGroupShaderMats(d);
        return d;
      }
      const g = new THREE.Group();
      const col = species === 'treasure' ? '#e8b842' : species === 'shield' ? '#8c3a2b' : '#2a272a';
      const body = makeOutlinedMeshSafe(
        new THREE.DodecahedronGeometry(elite ? 0.62 : 0.48, 0),
        { lit: col, mid: '#1b181c', shadow: '#0b0a0c', rim: '#e05a3a' },
        0.028
      );
      body.position.y = 0.6;
      g.add(body);
      g.userData.inkMats = body.userData.inkMat ? [body.userData.inkMat] : [];
      return g;
    }

    function createSlashGeoSafe(radius, widthVal, arcAngle, segs) {
      const ink = getInkStage();
      if (ink && typeof ink.createSlashRibbonGeo === 'function') {
        return ink.createSlashRibbonGeo(radius, widthVal, arcAngle, segs);
      }
      const positions = [];
      const uvs = [];
      const indices = [];
      const halfArc = arcAngle * 0.5;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const a = -halfArc + t * arcAngle;
        const rIn = radius - widthVal * 0.5;
        const rOut = radius + widthVal * 0.5;
        const c = Math.cos(a), s = Math.sin(a);
        positions.push(c * rIn, 0, s * rIn, c * rOut, 0.08 * Math.sin(t * Math.PI), s * rOut);
        uvs.push(t, 0, t, 1);
        if (i < segs) {
          const b = i * 2;
          indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    }

    function createBladeGeoSafe(len, wid, thk, tipRatio) {
      const ink = getInkStage();
      if (ink && typeof ink.createBeveledBladeGeo === 'function') {
        return ink.createBeveledBladeGeo(len, wid, thk, tipRatio);
      }
      return new THREE.BoxGeometry(wid, len, thk);
    }

    function trackWorldShaderMat(mat) {
      if (!mat || !mat.uniforms || mat._bwTracked) return;
      mat._bwTracked = true;
      mat._bwDisposed = false;
      if (typeof mat.addEventListener === 'function') {
        mat.addEventListener('dispose', () => { mat._bwDisposed = true; });
      }
      worldShaderMats.push(mat);
    }

    /* 仅在创建模型时一次性收集着色器材质，主循环零 scene.traverse */
    function registerGroupShaderMats(group) {
      if (!group) return;
      group.traverse((child) => {
        if (!child.material) return;
        const list = Array.isArray(child.material) ? child.material : [child.material];
        for (let i = 0; i < list.length; i++) {
          const m = list[i];
          if (m && m.uniforms && (m.uniforms.uTime || m.uniforms.uFogColor)) {
            trackWorldShaderMat(m);
          }
        }
      });
    }

    function disposeGroupSafe(obj) {
      if (!obj) return;
      obj.traverse((child) => {
        if (child.geometry && typeof child.geometry.dispose === 'function') {
          if (!child.geometry.userData || !child.geometry.userData._sharedGeo) {
            child.geometry.dispose();
          }
        }
        if (child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          for (let i = 0; i < mats.length; i++) {
            const m = mats[i];
            if (m && typeof m.dispose === 'function' && (!m.userData || !m.userData._sharedMat)) {
              m.dispose();
            }
          }
        }
      });
    }

    function getSharedBasicMat(color, doubleSide = false, opacity = 0.9) {
      const key = `${color}|${doubleSide ? 1 : 0}|${opacity.toFixed(2)}`;
      if (!sharedBasicMats[key]) {
        const m = new THREE.MeshBasicMaterial({
          color,
          transparent: opacity < 0.99,
          opacity,
          depthWrite: false,
          side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
        });
        m.userData = { _sharedMat: true };
        sharedBasicMats[key] = m;
      }
      return sharedBasicMats[key];
    }

    function initSharedGeos() {
      sharedSlashGeo = markSharedGeo(createSlashGeoSafe(3.15, 1.05, Math.PI * 0.90, 28));
      sharedSpinSlashGeo = markSharedGeo(createSlashGeoSafe(3.45, 1.12, Math.PI * 1.92, 42));
      sharedRingGeo = markSharedGeo(new THREE.RingGeometry(0.76, 1.0, 32));
      sharedDropGeo = markSharedGeo(new THREE.OctahedronGeometry(0.14, 0));
      sharedOrbGeo = markSharedGeo(new THREE.SphereGeometry(0.14, 7, 7));

      const pGeo = new THREE.PlaneGeometry(0.24, 0.12);
      const pos = pGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        pos.setZ(i, Math.abs(pos.getX(i)) * 0.14);
      }
      pGeo.computeVertexNormals();
      sharedPetalGeo = markSharedGeo(pGeo);
    }

    /* ----------------------------------------------------------------------
       4. 开放世界场景构建：天穹 + 120x120地形 + 360°群峰云雾 + 五大地标 + 飘瓣
       ---------------------------------------------------------------------- */
    function buildOpenWorld() {
      // 4.1 360° 宣纸天穹
      skyMat = new THREE.ShaderMaterial({
        vertexShader: WORLD_SKY_VERT,
        fragmentShader: WORLD_SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uDanger: { value: 0 },
          uStealth: { value: 0 },
          uFlash: { value: 0 },
          uFlashColor: { value: _flashColor },
        },
      });
      const skyDome = new THREE.Mesh(new THREE.SphereGeometry(108, 24, 14), skyMat);
      scene.add(skyDome);

      // 4.2 120x120 起伏宣纸水墨大地（顶点与 terrainHeight 完全同步）
      const groundGeo = new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE, 76, 76);
      groundGeo.rotateX(-Math.PI * 0.5);
      const gPos = groundGeo.attributes.position;
      for (let i = 0; i < gPos.count; i++) {
        const vx = gPos.getX(i);
        const vz = gPos.getZ(i);
        gPos.setY(i, terrainHeight(vx, vz));
      }
      groundGeo.computeVertexNormals();

      groundMat = new THREE.ShaderMaterial({
        vertexShader: WORLD_GROUND_VERT,
        fragmentShader: WORLD_GROUND_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uDanger: { value: 0 },
          uStealth: { value: 0 },
          uFogColor: { value: _fogCol },
          uHeroPos: { value: heroPos },
        },
      });
      const groundMesh = new THREE.Mesh(groundGeo, groundMat);
      scene.add(groundMesh);

      // 4.3 360° 远山水墨群峰环 (12 座连绵水墨山幕，半径 ~68)
      const mtnGeo = markSharedGeo(new THREE.PlaneGeometry(44, 24, 1, 1));
      const crestPalette = ['#39534d', '#49635c', '#5a726b', '#3e5753'];
      for (let i = 0; i < 12; i++) {
        const ang = (Math.PI * 2 * i) / 12 + (i % 2) * 0.08;
        const rad = i % 2 === 0 ? 67 : 74;
        const mat = new THREE.ShaderMaterial({
          vertexShader: HORIZON_MTN_VERT,
          fragmentShader: HORIZON_MTN_FRAG,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: {
            uTime: { value: 0 },
            uSeed: { value: 1.7 + i * 2.31 },
            uDanger: { value: 0 },
            uStealth: { value: 0 },
            uCrestColor: { value: new THREE.Color(crestPalette[i % crestPalette.length]) },
            uMistColor: { value: _fogCol },
          },
        });
        horizonMats.push(mat);
        const mMesh = new THREE.Mesh(mtnGeo, mat);
        mMesh.position.set(Math.cos(ang) * rad, 7.6 + (i % 3) * 1.6, Math.sin(ang) * rad);
        mMesh.lookAt(0, mMesh.position.y, 0);
        scene.add(mMesh);
      }

      // 4.4 外围飘动水墨云雾带 (8 道)
      const mistGeo = markSharedGeo(new THREE.PlaneGeometry(36, 9.5));
      for (let i = 0; i < 8; i++) {
        const ang = (Math.PI * 2 * i) / 8 + 0.25;
        const rad = 55 + (i % 2) * 5;
        const mMat = new THREE.ShaderMaterial({
          vertexShader: getShader('SKY_VERT', FALLBACK_SIMPLE_VERT),
          fragmentShader: WORLD_MIST_FRAG,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: {
            uTime: { value: 0 },
            uSeed: { value: i * 1.93 },
            uColor: { value: _fogCol },
            uAlpha: { value: 0.42 },
          },
        });
        mistMats.push(mMat);
        const mist = new THREE.Mesh(mistGeo, mMat);
        mist.position.set(Math.cos(ang) * rad, 3.6 + (i % 2) * 1.4, Math.sin(ang) * rad);
        mist.lookAt(0, mist.position.y, 0);
        scene.add(mist);
      }

      // 4.5 五大标志性开放世界地标
      buildLandmarkSanctum();
      buildLandmarkTomb();
      buildLandmarkBamboo();
      buildLandmarkStream();
      buildLandmarkPillars();

      // 4.6 随行飘落水墨落瓣 (36 片，围绕主角视野循环飘荡)
      for (let i = 0; i < 36; i++) {
        const pMat = new THREE.MeshBasicMaterial({
          color: _petalPeaceCols[i % _petalPeaceCols.length].clone(),
          transparent: true,
          opacity: 0.65,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(sharedPetalGeo, pMat);
        const ox = (Math.random() - 0.5) * 28;
        const oz = (Math.random() - 0.5) * 28;
        const py = 1.5 + Math.random() * 8.5;
        mesh.position.set(ox, py, oz);
        const baseScale = 0.72 + Math.random() * 0.7;
        mesh.scale.setScalar(baseScale);
        scene.add(mesh);
        petalMotes.push({
          mesh,
          mat: pMat,
          baseScale,
          colorIdx: i % _petalPeaceCols.length,
          vx: 0.55 + Math.random() * 0.55,
          vy: -(0.38 + Math.random() * 0.42),
          vz: (Math.random() - 0.5) * 0.45,
          phase: Math.random() * Math.PI * 2,
          spinX: 0.9 + Math.random() * 1.3,
          spinY: 0.7 + Math.random() * 1.1,
          spinZ: 0.8 + Math.random() * 1.2,
        });
      }

      // 4.7 主角挂载根节点与脚底淡墨灵环
      heroRoot = new THREE.Group();
      heroPos.set(0, terrainHeight(0, 0), 0);
      heroRoot.position.copy(heroPos);
      scene.add(heroRoot);

      heroShadowRing = new THREE.Mesh(
        sharedRingGeo,
        getSharedBasicMat('#2b6b5c', true, 0.34)
      );
      heroShadowRing.rotation.x = -Math.PI * 0.5;
      heroShadowRing.position.set(0, 0.06, 0);
      heroShadowRing.scale.setScalar(1.05);
      heroRoot.add(heroShadowRing);

      rebuildHeroModel();
      rebuildPartySwords();
    }

    /* 地标 1：试剑台 (0, 0) —— 旋转发光太虚八卦剑阵 + 4 座古石灯笼 */
    function buildLandmarkSanctum() {
      const baseY = terrainHeight(0, 0);
      baguaMat = new THREE.ShaderMaterial({
        vertexShader: getShader('SKY_VERT', FALLBACK_SIMPLE_VERT),
        fragmentShader: getShader('ARRAY_FRAG', FALLBACK_ARRAY_FRAG),
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color(cfgPalette.vfx || '#2b6b5c') },
          uAccent: { value: new THREE.Color('#e6b85c') },
          uPulse: { value: 0 },
        },
      });
      baguaMesh = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 11.6), baguaMat);
      baguaMesh.rotation.x = -Math.PI * 0.5;
      baguaMesh.position.set(0, baseY + 0.05, 0);
      scene.add(baguaMesh);

      // 4 座四角古石灯笼
      const postGeo = markSharedGeo(new THREE.CylinderGeometry(0.16, 0.24, 1.55, 6));
      const boxGeo = markSharedGeo(new THREE.BoxGeometry(0.54, 0.54, 0.54));
      const roofGeo = markSharedGeo(new THREE.ConeGeometry(0.68, 0.42, 4));
      const coreGeo = markSharedGeo(new THREE.OctahedronGeometry(0.18, 0));
      const coreMat = getSharedBasicMat('#ffdf94', false, 0.92);

      const corners = [
        [-5.8, -5.8], [5.8, -5.8], [-5.8, 5.8], [5.8, 5.8],
      ];
      for (let i = 0; i < corners.length; i++) {
        const lx = corners[i][0];
        const lz = corners[i][1];
        const ly = terrainHeight(lx, lz);
        const lantern = new THREE.Group();
        lantern.position.set(lx, ly, lz);

        const post = makeOutlinedMeshSafe(
          postGeo,
          { lit: '#c9c1b2', mid: '#7d7870', shadow: '#3a3834', rim: '#f2e8d4', cunfa: 0.35 },
          0.025
        );
        post.position.y = 0.78;
        lantern.add(post);

        const chamber = makeOutlinedMeshSafe(
          boxGeo,
          { lit: '#b5afa2', mid: '#635f59', shadow: '#2d2b28', rim: '#f5d48a', cunfa: 0.3 },
          0.022
        );
        chamber.position.y = 1.72;
        lantern.add(chamber);

        const roof = makeOutlinedMeshSafe(
          roofGeo,
          { lit: '#56645e', mid: '#2f3a36', shadow: '#161b19', rim: '#c7dbd4', cunfa: 0.3 },
          0.024
        );
        roof.rotation.y = Math.PI * 0.25;
        roof.position.y = 2.18;
        lantern.add(roof);

        const core = new THREE.Mesh(coreGeo, coreMat);
        core.position.y = 1.72;
        lantern.add(core);
        scene.add(lantern);
      }
    }

    /* 地标 2：古剑冢 (0, -28) —— 裂纹玄墨石碑 + 5 柄倾插巨剑 + 淡赤剑气雾 */
    function buildLandmarkTomb() {
      const cx = 0, cz = -28;
      const baseY = terrainHeight(cx, cz);

      // 淡赤剑气雾环
      tombMistMat = new THREE.ShaderMaterial({
        vertexShader: getShader('SKY_VERT', FALLBACK_SIMPLE_VERT),
        fragmentShader: TOMB_MIST_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uStealth: { value: 0 },
        },
      });
      const mistDisc = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), tombMistMat);
      mistDisc.rotation.x = -Math.PI * 0.5;
      mistDisc.position.set(cx, baseY + 0.14, cz);
      scene.add(mistDisc);

      // 6 块残破玄墨古碑
      const monoGeo = markSharedGeo(new THREE.CylinderGeometry(0.45, 0.78, 3.6, 5));
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * 2 * i) / 6 + 0.35;
        const rad = 6.2 + (i % 2) * 1.4;
        const mx = cx + Math.cos(ang) * rad;
        const mz = cz + Math.sin(ang) * rad;
        const mono = makeOutlinedMeshSafe(
          monoGeo,
          { lit: '#58514d', mid: '#2d2827', shadow: '#141212', rim: '#b84232', rimStrength: 0.45, cunfa: 0.55 },
          0.035
        );
        mono.position.set(mx, terrainHeight(mx, mz) + 1.35, mz);
        mono.scale.set(0.85 + (i % 3) * 0.22, 0.8 + (i % 2) * 0.45, 0.65);
        mono.rotation.set((i % 2 === 0 ? 0.14 : -0.11), ang, (i % 3 - 1) * 0.16);
        scene.add(mono);
      }

      // 5 柄倾插大地的太古石巨剑
      const giantBladeGeo = markSharedGeo(createBladeGeoSafe(5.6, 0.92, 0.28, 0.22));
      const guardGeo = markSharedGeo(new THREE.BoxGeometry(2.1, 0.34, 0.52));
      const hiltGeo = markSharedGeo(new THREE.CylinderGeometry(0.18, 0.20, 1.35, 6));
      const swordSpecs = [
        { dx: 0.0,  dz: -0.4, sc: 1.35, rx: 0.14,  rz: 0.10,  ry: 0.25 },
        { dx: -3.2, dz: 1.6,  sc: 1.02, rx: -0.22, rz: 0.32,  ry: 0.85 },
        { dx: 3.4,  dz: 1.2,  sc: 1.08, rx: 0.18,  rz: -0.34, ry: -0.60 },
        { dx: -2.4, dz: -3.2, sc: 0.92, rx: 0.28,  rz: 0.22,  ry: 1.45 },
        { dx: 2.8,  dz: -2.9, sc: 0.96, rx: -0.24, rz: -0.26, ry: -1.15 },
      ];

      for (let i = 0; i < swordSpecs.length; i++) {
        const sp = swordSpecs[i];
        const sx = cx + sp.dx;
        const sz = cz + sp.dz;
        const sy = terrainHeight(sx, sz);
        const sg = new THREE.Group();
        sg.position.set(sx, sy - 0.55, sz);
        sg.rotation.set(sp.rx, sp.ry, sp.rz);
        sg.scale.setScalar(sp.sc);

        // 剑身倒插大地（剑柄在上、剑锋深埋古冢）
        const blade = makeOutlinedMeshSafe(
          giantBladeGeo,
          { lit: '#78716b', mid: '#3a3533', shadow: '#171515', rim: '#d44532', rimStrength: 0.55, cunfa: 0.5 },
          0.036
        );
        blade.rotation.z = Math.PI;
        blade.position.y = 4.6;
        sg.add(blade);

        const guard = makeOutlinedMeshSafe(
          guardGeo,
          { lit: '#a6824c', mid: '#594225', shadow: '#21180e', rim: '#e0a958', cunfa: 0.35 },
          0.030
        );
        guard.position.y = 4.62;
        sg.add(guard);

        const hilt = makeOutlinedMeshSafe(
          hiltGeo,
          { lit: '#59473a', mid: '#2b221c', shadow: '#120e0c', rim: '#c48f45' },
          0.024
        );
        hilt.position.y = 5.35;
        sg.add(hilt);

        scene.add(sg);
      }
    }

    /* 地标 3：幽篁竹海 (26, -6) —— 18 根摇曳水墨修竹 + 披针形翠竹叶簇 */
    function buildLandmarkBamboo() {
      const cx = 26, cz = -6;
      const stalkGeo = markSharedGeo(new THREE.CylinderGeometry(0.11, 0.16, 1.0, 7));
      const nodeGeo = markSharedGeo(new THREE.TorusGeometry(0.145, 0.028, 5, 8));
      const leafGeo = markSharedGeo(new THREE.ConeGeometry(0.18, 1.15, 4));
      leafGeo.scale(1.0, 1.0, 0.18);

      for (let i = 0; i < 18; i++) {
        const ang = (Math.PI * 2 * i) / 18 + (i % 3) * 0.22;
        const rad = i < 6 ? (2.2 + (i % 3) * 1.4) : (5.4 + (i % 4) * 1.55);
        const bx = cx + Math.cos(ang) * rad;
        const bz = cz + Math.sin(ang) * rad;
        const by = terrainHeight(bx, bz);
        const h = 5.4 + (i % 5) * 0.95;

        const pivot = new THREE.Group();
        pivot.position.set(bx, by - 0.15, bz);
        const baseLeanX = ((i % 3) - 1) * 0.045;
        const baseLeanZ = (((i + 1) % 3) - 1) * 0.045;
        pivot.rotation.set(baseLeanX, ang, baseLeanZ);

        const stalk = makeOutlinedMeshSafe(
          stalkGeo,
          { lit: '#6fb08f', mid: '#2d6e58', shadow: '#143329', rim: '#b4ebd2', rimStrength: 0.45, cunfa: 0.2 },
          0.018
        );
        stalk.scale.set(1.0, h, 1.0);
        stalk.position.y = h * 0.5;
        pivot.add(stalk);

        // 竹节环
        for (let n = 1; n <= 3; n++) {
          const ring = makeOutlinedMeshSafe(
            nodeGeo,
            { lit: '#8ec7a8', mid: '#265c4a', shadow: '#102921', rim: '#c4f2db' },
            0.008
          );
          ring.rotation.x = Math.PI * 0.5;
          ring.position.y = (h * n) / 4.0;
          pivot.add(ring);
        }

        // 上段披针形竹叶簇（每株 4 片舒展竹叶）
        for (let k = 0; k < 4; k++) {
          const leaf = makeOutlinedMeshSafe(
            leafGeo,
            { lit: '#84c9a4', mid: '#2e755c', shadow: '#13362a', rim: '#cbf5df', doubleSide: true },
            0.012
          );
          const lAng = k * 1.58 + i * 0.7;
          const ly = h * (0.64 + (k % 2) * 0.18);
          leaf.position.set(Math.cos(lAng) * 0.45, ly, Math.sin(lAng) * 0.45);
          leaf.rotation.set(0.82, lAng, 0.35);
          pivot.add(leaf);
        }

        scene.add(pivot);
        bambooStalks.push({
          pivot,
          baseLeanX,
          baseLeanZ,
          phase: i * 0.73,
          amp: 0.045 + (i % 3) * 0.015,
        });
      }
    }

    /* 地标 4：墨溪寒潭 (-26, 4) —— 灵潭波纹 + 国风拱桥 + 溪石 + 摇曳垂柳 */
    function buildLandmarkStream() {
      const cx = -26, cz = 4;
      const waterY = terrainHeight(cx, cz) + 0.18;

      // 寒潭灵波光环
      pondRippleMat = new THREE.ShaderMaterial({
        vertexShader: getShader('SKY_VERT', FALLBACK_SIMPLE_VERT),
        fragmentShader: POND_RIPPLE_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color('#4ca8b0') },
          uStealth: { value: 0 },
        },
      });
      const pondDisc = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 11.4), pondRippleMat);
      pondDisc.rotation.x = -Math.PI * 0.5;
      pondDisc.position.set(cx, waterY, cz);
      scene.add(pondDisc);

      // 跨溪古风石拱桥（横跨墨溪于 z = 9.5 处，连接试剑台与寒潭）
      const bridgeZ = 9.6;
      const bridgeX = streamCenterX(bridgeZ);
      const bridgeBaseY = terrainHeight(bridgeX, bridgeZ) + 0.32;
      const bridgeGroup = new THREE.Group();
      bridgeGroup.position.set(bridgeX, bridgeBaseY, bridgeZ);
      bridgeGroup.rotation.y = 0.16;

      const plankGeo = markSharedGeo(new THREE.BoxGeometry(1.15, 0.24, 2.55));
      const railPostGeo = markSharedGeo(new THREE.CylinderGeometry(0.08, 0.10, 0.92, 6));
      const segs = 7;
      for (let i = 0; i < segs; i++) {
        const t = (i / (segs - 1)) - 0.5; // -0.5 .. 0.5
        const px = t * 6.8;
        const archY = Math.cos(t * Math.PI) * 1.18;
        const slopeRot = -Math.sin(t * Math.PI) * 0.34;
        const plank = makeOutlinedMeshSafe(
          plankGeo,
          { lit: '#dcd4c6', mid: '#999286', shadow: '#484540', rim: '#f5efe2', cunfa: 0.32 },
          0.022
        );
        plank.position.set(px, archY, 0);
        plank.rotation.z = slopeRot;
        bridgeGroup.add(plank);

        if (i % 2 === 0) {
          for (const side of [-1, 1]) {
            const rp = makeOutlinedMeshSafe(
              railPostGeo,
              { lit: '#cfc6b8', mid: '#807a70', shadow: '#3a3733', rim: '#ede6d8' },
              0.016
            );
            rp.position.set(px, archY + 0.50, side * 1.14);
            bridgeGroup.add(rp);
          }
        }
      }
      scene.add(bridgeGroup);

      // 潭边青墨奇石
      const rockGeo = markSharedGeo(new THREE.DodecahedronGeometry(1.0, 0));
      const rocks = [
        { x: -31.5, z: 2.2, sx: 1.6, sy: 1.1, sz: 1.3 },
        { x: -29.8, z: -1.4, sx: 1.1, sy: 0.85, sz: 1.2 },
        { x: -20.8, z: 1.2, sx: 1.4, sy: 1.0, sz: 1.1 },
        { x: -21.2, z: 6.4, sx: 0.95, sy: 0.72, sz: 1.05 },
      ];
      for (let i = 0; i < rocks.length; i++) {
        const rk = rocks[i];
        const m = makeOutlinedMeshSafe(
          rockGeo,
          { lit: '#85918c', mid: '#475450', shadow: '#1c2422', rim: '#b8d6ce', cunfa: 0.48 },
          0.032
        );
        m.position.set(rk.x, terrainHeight(rk.x, rk.z) + rk.sy * 0.42, rk.z);
        m.scale.set(rk.sx, rk.sy, rk.sz);
        m.rotation.set(0.2 * i, 0.9 * i, 0.15 * i);
        scene.add(m);
      }

      // 2 株溪畔水墨垂柳
      const trunkGeo = markSharedGeo(new THREE.CylinderGeometry(0.18, 0.34, 3.8, 7));
      const frondGeo = markSharedGeo(new THREE.ConeGeometry(0.22, 2.5, 4));
      const willows = [
        { x: -31.2, z: 6.5, lean: 0.24 },
        { x: -20.5, z: -1.6, lean: -0.22 },
      ];
      for (let i = 0; i < willows.length; i++) {
        const w = willows[i];
        const wg = new THREE.Group();
        wg.position.set(w.x, terrainHeight(w.x, w.z) - 0.1, w.z);

        const trunk = makeOutlinedMeshSafe(
          trunkGeo,
          { lit: '#7a6d5e', mid: '#453c33', shadow: '#1d1915', rim: '#c4b8a6', cunfa: 0.45 },
          0.026
        );
        trunk.position.y = 1.8;
        trunk.rotation.z = w.lean;
        wg.add(trunk);

        for (let f = 0; f < 5; f++) {
          const fa = (Math.PI * 2 * f) / 5;
          const pivot = new THREE.Group();
          pivot.position.set(Math.cos(fa) * 0.95 - w.lean * 1.4, 3.45, Math.sin(fa) * 0.95);
          const frond = makeOutlinedMeshSafe(
            frondGeo,
            { lit: '#8ec9a4', mid: '#3a7a5f', shadow: '#17382b', rim: '#d0f5de', doubleSide: true },
            0.014
          );
          frond.rotation.x = Math.PI;
          frond.position.y = -1.15;
          pivot.add(frond);
          wg.add(pivot);
          willowFronds.push({ pivot, phase: i * 2.1 + f * 1.1 });
        }
        scene.add(wg);
      }
    }

    /* 地标 5：太虚石阵 (4, 26) —— 6 根符文古石柱 + 顶部悬浮旋转金印环 */
    function buildLandmarkPillars() {
      const cx = 4, cz = 26;
      const colGeo = markSharedGeo(new THREE.CylinderGeometry(0.54, 0.68, 4.8, 6));
      const bandGeo = markSharedGeo(new THREE.TorusGeometry(0.64, 0.055, 6, 12));
      const sealGeo = markSharedGeo(new THREE.TorusGeometry(0.95, 0.06, 6, 20));

      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * 2 * i) / 6;
        const px = cx + Math.cos(ang) * 6.8;
        const pz = cz + Math.sin(ang) * 6.8;
        const py = terrainHeight(px, pz);

        const pg = new THREE.Group();
        pg.position.set(px, py, pz);

        const pillar = makeOutlinedMeshSafe(
          colGeo,
          { lit: '#9f98a6', mid: '#564e61', shadow: '#221d29', rim: '#c496ff', rimStrength: 0.55, cunfa: 0.45 },
          0.032
        );
        pillar.position.y = 2.35;
        pg.add(pillar);

        const band = makeOutlinedMeshSafe(
          bandGeo,
          { lit: '#ffe6a3', mid: '#c49034', shadow: '#4a3310', rim: '#fff5cf' },
          0.012
        );
        band.rotation.x = Math.PI * 0.5;
        band.position.y = 3.55;
        pg.add(band);

        // 悬浮金印光环
        const seal = makeOutlinedMeshSafe(
          sealGeo,
          { lit: '#fff0b8', mid: '#d49d38', shadow: '#523810', rim: '#ffffff', rimStrength: 0.9 },
          0.014
        );
        seal.position.y = 5.45;
        pg.add(seal);

        scene.add(pg);
        pillarRings.push({ mesh: seal, baseY: 5.45, phase: i * 1.05 });
      }
    }

    /* ----------------------------------------------------------------------
       5. 主角模型重建与 4 把独立弹簧护翼飞剑构建
       ---------------------------------------------------------------------- */
    function rebuildHeroModel() {
      if (!heroRoot) return;
      const stageTag = cfgIsIncarnate ? 'fly' : `man_${Math.min(2, Math.max(0, cfgRealmStage | 0))}`;
      const sig = `${stageTag}|${cfgSwordShape}|${cfgPalette.edge || ''}|${cfgPalette.blade || ''}|${cfgPalette.vfx || ''}`;
      if (sig === cfgHeroSig && heroModel) return;
      cfgHeroSig = sig;

      if (heroModel) {
        heroRoot.remove(heroModel);
        disposeGroupSafe(heroModel);
        heroModel = null;
      }

      if (cfgIsIncarnate) {
        heroModel = buildSwordSafe(cfgSwordShape, cfgPalette, { withAura: true });
        heroModel.scale.setScalar(1.15);
        heroModel.position.set(0, 1.85, 0);
        heroModel.rotation.set(0.18, 0, 0);
      } else {
        heroModel = buildSwordsmanSafe(cfgPalette, cfgRealmStage);
        heroModel.scale.setScalar(1.06);
        heroModel.position.set(0, 0, 0);
      }
      heroRoot.add(heroModel);

      if (baguaMat && cfgPalette.vfx) {
        baguaMat.uniforms.uColor.value.set(cfgPalette.vfx);
      }
      if (heroShadowRing && cfgPalette.vfx) {
        heroShadowRing.material = getSharedBasicMat(cfgPalette.vfx, true, 0.34);
      }
    }

    function rebuildPartySwords() {
      if (!scene) return;
      const list = Array.isArray(cfgPartyAllies) ? cfgPartyAllies.slice(0, 4) : [];
      const sig = list.map((a) => `${a.id || ''}:${a.sword_shape || a.spec_id || 'classic'}:${a.color || ''}`).join('|');
      if (sig === cfgPartySig) return;
      cfgPartySig = sig;

      for (let i = 0; i < allySwords.length; i++) {
        scene.remove(allySwords[i].mesh);
        disposeGroupSafe(allySwords[i].mesh);
      }
      allySwords.length = 0;

      // V 字护翼槽位（以主角局部坐标：侧向 x、后方 z < 0、悬空高度 y）
      const slots = [
        { side: -1.75, back: -1.35, h: 1.95 },
        { side:  1.75, back: -1.35, h: 1.95 },
        { side: -2.85, back: -2.45, h: 1.55 },
        { side:  2.85, back: -2.45, h: 1.55 },
      ];

      for (let i = 0; i < list.length; i++) {
        const ally = list[i];
        const col = ally.color || '#2b6b5c';
        const sw = buildSwordSafe(ally.sword_shape || 'classic', {
          blade: '#f2f7f4',
          edge: col,
          guard: '#b58732',
          vfx: col,
        }, { withAura: false });
        sw.scale.setScalar(0.56);
        sw.position.set(heroPos.x + slots[i].side, heroPos.y + slots[i].h, heroPos.z + slots[i].back);
        scene.add(sw);
        allySwords.push({
          mesh: sw,
          slot: slots[i],
          phase: i * 1.55,
          swoopTimer: 0,
          swoopCooldown: 1.4 + i * 0.65,
          swoopTargetX: 0,
          swoopTargetY: 0,
          swoopTargetZ: 0,
          color: col,
        });
      }
    }

    /* ----------------------------------------------------------------------
       6. 漫游妖群系统（18 只活怪，覆盖全部 7 大妖种，含对象池零 GC）
       ---------------------------------------------------------------------- */
    function acquireDemonMesh(species, elite) {
      const key = `${species}_${elite ? 1 : 0}`;
      const bucket = demonPool[key];
      let mesh;
      if (bucket && bucket.length > 0) {
        mesh = bucket.pop();
        mesh.visible = true;
      } else {
        mesh = buildDemonSafe(species, elite);
        mesh.userData._poolKey = key;
      }
      const ud = mesh.userData;
      if (ud.shieldGroup) ud.shieldGroup.visible = (species === 'shield');
      if (ud.shieldLayer2) ud.shieldLayer2.visible = (species === 'shield');
      if (ud.inkMats) {
        for (let i = 0; i < ud.inkMats.length; i++) {
          ud.inkMats[i].uniforms.uHitFlash.value = 0;
        }
      }
      return mesh;
    }

    function releaseDemonMesh(mesh) {
      if (!mesh) return;
      const key = mesh.userData && mesh.userData._poolKey;
      if (!key) {
        disposeGroupSafe(mesh);
        return;
      }
      mesh.visible = false;
      if (!demonPool[key]) demonPool[key] = [];
      if (demonPool[key].length < 14) {
        demonPool[key].push(mesh);
      } else {
        disposeGroupSafe(mesh);
      }
    }

    function countActiveSpecials() {
      let c = 0;
      for (let i = 0; i < mobs.length; i++) {
        if (mobs[i].specialKind) c++;
      }
      return c;
    }

    function pickSpeciesForLandmark(lmId) {
      const r = Math.random();
      if (lmId === 'tomb') return r < 0.48 ? 'sword_ghost' : r < 0.80 ? 'golem' : 'wraith';
      if (lmId === 'bamboo') return r < 0.52 ? 'beast' : r < 0.82 ? 'wraith' : 'sword_ghost';
      if (lmId === 'stream') return r < 0.50 ? 'wraith' : r < 0.85 ? 'beast' : 'golem';
      if (lmId === 'pillars') return r < 0.50 ? 'golem' : r < 0.80 ? 'sword_ghost' : 'wraith';
      return ORDINARY_SPECIES[Math.floor(Math.random() * ORDINARY_SPECIES.length)];
    }

    function spawnWorldMob(landmarkIdx, forcedSpecial = null, initial = false) {
      if (!scene) return;
      const lm = LANDMARKS[landmarkIdx % LANDMARKS.length];
      let species = pickSpeciesForLandmark(lm.id);
      let specialKind = null;
      let elite = cfgEliteWave || Math.random() < 0.16;

      if (forcedSpecial) {
        specialKind = forcedSpecial;
        species = forcedSpecial;
        elite = (forcedSpecial === 'shield');
      } else if (!cfgBossMode && countActiveSpecials() < 3 && Math.random() < 0.18) {
        specialKind = SPECIAL_KINDS[Math.floor(Math.random() * SPECIAL_KINDS.length)];
        species = specialKind;
        elite = (specialKind === 'shield');
        if (!initial && typeof cfgOnSpecialSpawn === 'function') {
          try { cfgOnSpecialSpawn(specialKind, SPECIAL_LABELS[specialKind] || specialKind); } catch (_) {}
        }
      }

      // 在地标周边合理环形区刷出（试剑台外环 9~15，其余地标 3~12）
      const minR = lm.id === 'sanctum' ? 9.5 : 3.2;
      const maxR = lm.id === 'sanctum' ? 16.0 : 12.2;
      const ang = Math.random() * Math.PI * 2;
      const rad = minR + Math.random() * (maxR - minR);
      let x = lm.x + Math.cos(ang) * rad;
      let z = lm.z + Math.sin(ang) * rad;
      const distOrigin = Math.hypot(x, z);
      if (distOrigin > WORLD_RADIUS - 3.0) {
        const scale = (WORLD_RADIUS - 3.0) / distOrigin;
        x *= scale;
        z *= scale;
      }

      const y = terrainHeight(x, z);
      const mesh = acquireDemonMesh(species, elite);
      mesh.position.set(x, y, z);
      scene.add(mesh);

      let hpMult = elite ? 1.55 : (0.82 + Math.random() * 0.34);
      let speed = (elite ? 2.6 : 3.2) + Math.random() * 0.9;
      if (species === 'golem') { hpMult *= 1.28; speed *= 0.80; }
      else if (species === 'beast') { hpMult *= 0.88; speed *= 1.24; }
      else if (species === 'treasure') { hpMult = 0.95; speed = 4.65; }
      else if (species === 'shield') { hpMult = 1.65; speed = 2.45; }
      else if (species === 'split') { hpMult = 1.15; speed = 3.35; }

      const hp = Math.max(24, Math.round(cfgBaseHp * hpMult));
      mobs.push({
        mesh,
        species,
        specialKind,
        isMiniSplit: false,
        shieldHits: species === 'shield' ? 2 : 0,
        shieldFlash: 0,
        x, y, z,
        vx: 0, vz: 0,
        homeX: lm.x,
        homeZ: lm.z,
        patrolAng: Math.random() * Math.PI * 2,
        patrolRad: 3.5 + Math.random() * 6.5,
        patrolDir: Math.random() < 0.5 ? 1 : -1,
        hp, maxHp: hp,
        elite,
        hitFlash: 0,
        phase: Math.random() * Math.PI * 2,
        speed,
      });
    }

    function spawnMiniSplitMob(ox, oz, dirSign) {
      if (!scene || mobs.length >= MAX_MOBS + 6) return;
      const x = ox + dirSign * 0.95;
      const z = oz + (Math.random() - 0.5) * 0.7;
      const y = terrainHeight(x, z);
      const mesh = acquireDemonMesh('mini', false);
      mesh.position.set(x, y, z);
      scene.add(mesh);
      const hp = Math.max(14, Math.round(cfgBaseHp * 0.38));
      mobs.push({
        mesh,
        species: 'mini',
        specialKind: null,
        isMiniSplit: true,
        shieldHits: 0,
        shieldFlash: 0,
        x, y, z,
        vx: dirSign * 5.2,
        vz: (Math.random() - 0.5) * 3.0,
        homeX: ox,
        homeZ: oz,
        patrolAng: Math.random() * Math.PI * 2,
        patrolRad: 4.0,
        patrolDir: dirSign,
        hp, maxHp: hp,
        elite: false,
        hitFlash: 0.5,
        phase: Math.random() * Math.PI * 2,
        speed: 4.1,
      });
    }

    function populateInitialMobs() {
      // 确保开局 5 大地标各分布 3~4 只漫游妖物，并必含 3 大特殊妖物各 1 只
      const initialPlan = [
        [0, null], [0, null], [0, null],
        [1, null], [1, null], [1, 'shield'], [1, null],
        [2, null], [2, null], [2, 'split'],  [2, null],
        [3, null], [3, null], [3, 'treasure'], [3, null],
        [4, null], [4, null], [4, null],
      ];
      for (let i = 0; i < initialPlan.length; i++) {
        spawnWorldMob(initialPlan[i][0], initialPlan[i][1], true);
      }
    }

    function removeMobAt(idx) {
      const m = mobs[idx];
      if (!m) return;
      if (scene && m.mesh) {
        scene.remove(m.mesh);
        releaseDemonMesh(m.mesh);
      }
      mobs.splice(idx, 1);
    }

    /* ----------------------------------------------------------------------
       7. 战斗特效池：3D 书法剑气弧、地面扩散墨环、万剑天降、灵珠吸附
       ---------------------------------------------------------------------- */
    function acquireSlashMat(c1, c2) {
      let mat = slashMatPool.pop();
      if (mat) {
        mat.uniforms.uProgress.value = 0;
        mat.uniforms.uColor1.value.set(c1);
        mat.uniforms.uColor2.value.set(c2);
        return mat;
      }
      return new THREE.ShaderMaterial({
        vertexShader: getShader('SKY_VERT', FALLBACK_SIMPLE_VERT),
        fragmentShader: getShader('SLASH_FRAG', FALLBACK_SLASH_FRAG),
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uProgress: { value: 0 },
          uColor1: { value: new THREE.Color(c1) },
          uColor2: { value: new THREE.Color(c2) },
        },
      });
    }

    function releaseSlashMat(mat) {
      if (!mat) return;
      if (slashMatPool.length < 18) slashMatPool.push(mat);
      else mat.dispose();
    }

    function spawn3DSlash(x, y, z, angleRad, c1, c2, scale = 1.0, tiltZ = 0, isSpin360 = false) {
      if (!scene) return;
      const mat = acquireSlashMat(c1 || '#2b6b5c', c2 || '#1a1815');
      const mesh = new THREE.Mesh(isSpin360 ? sharedSpinSlashGeo : sharedSlashGeo, mat);
      mesh.position.set(x, y + 1.18, z);
      // 弧带几何默认朝 +X，rotation.y = -angleRad 将正中对齐 (cos(angleRad), sin(angleRad))
      mesh.rotation.set(0.14 + (Math.random() - 0.5) * 0.16, -angleRad, tiltZ);
      mesh.scale.setScalar(scale);
      scene.add(mesh);
      slashFX.push({ mesh, mat, t: 0, speed: isSpin360 ? 3.8 : 4.4 });
    }

    function acquireRingMat(color) {
      let mat = ringMatPool.pop();
      if (mat) {
        mat.color.set(color);
        mat.opacity = 0.78;
        return mat;
      }
      return new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
    }

    function releaseRingMat(mat) {
      if (!mat) return;
      if (ringMatPool.length < 24) ringMatPool.push(mat);
      else mat.dispose();
    }

    function spawn3DRing(x, y, z, maxScale, color = '#2b6b5c', decaySpeed = 2.4) {
      if (!scene) return;
      const mat = acquireRingMat(color);
      const mesh = new THREE.Mesh(sharedRingGeo, mat);
      mesh.rotation.x = -Math.PI * 0.5;
      mesh.position.set(x, y + 0.08, z);
      mesh.scale.setScalar(0.25);
      scene.add(mesh);
      rings.push({ mesh, mat, life: 1.0, maxScale, decaySpeed });
    }

    function spawnDestinationMarker(x, z) {
      const y = terrainHeight(x, z);
      const col = cfgPalette.vfx || '#2b6b5c';
      spawn3DRing(x, y, z, 2.35, col, 2.2);
      spawn3DRing(x, y + 0.02, z, 1.35, '#1b1815', 2.9);
    }

    function acquireRainSword(color) {
      const key = color || '#a93629';
      const bucket = rainSwordPool[key];
      if (bucket && bucket.length > 0) {
        const sw = bucket.pop();
        sw.visible = true;
        return sw;
      }
      const sw = buildSwordSafe(cfgSwordShape || 'classic', {
        blade: '#fbf7ee',
        edge: key,
        guard: '#d49d38',
        vfx: key,
      }, { withAura: false });
      sw.userData._rainKey = key;
      return sw;
    }

    function releaseRainSword(sw) {
      if (!sw) return;
      const key = sw.userData && sw.userData._rainKey;
      sw.visible = false;
      if (!key) {
        disposeGroupSafe(sw);
        return;
      }
      if (!rainSwordPool[key]) rainSwordPool[key] = [];
      if (rainSwordPool[key].length < 22) rainSwordPool[key].push(sw);
      else disposeGroupSafe(sw);
    }

    function spawnRainSword(tx, ty, tz, color, delay, scale = 0.82) {
      if (!scene) return;
      const col = color || '#b83c2b';
      const sw = acquireRainSword(col);
      sw.scale.setScalar(scale);
      if (!sw.userData._rStart) sw.userData._rStart = new THREE.Vector3();
      if (!sw.userData._rTarget) sw.userData._rTarget = new THREE.Vector3();
      const start = sw.userData._rStart;
      const target = sw.userData._rTarget;
      target.set(tx, ty, tz);
      start.set(tx - 2.4 + (Math.random() - 0.5) * 2.2, ty + 14.5 + Math.random() * 4.5, tz - 2.2);
      sw.position.copy(start);
      _v1.subVectors(target, start).normalize();
      sw.quaternion.setFromUnitVectors(_upAxis, _v1);
      sw.visible = false;
      scene.add(sw);
      rainSwords.push({ mesh: sw, start, target, progress: -delay, color: col, hit: false });
    }

    function spawnParticles(x, y, z, count, colorA, colorB, speedScale = 1.0, isPetal = false) {
      if (!scene || particles.length > 140) return;
      const matA = getSharedBasicMat(colorA, isPetal, 0.92);
      const matB = getSharedBasicMat(colorB || colorA, isPetal, 0.90);
      const geo = isPetal ? sharedPetalGeo : sharedDropGeo;
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(geo, i % 2 === 0 ? matA : matB);
        m.position.set(x, y, z);
        const bs = (isPetal ? 0.95 : 0.72) + Math.random() * 0.58;
        m.scale.setScalar(bs);
        scene.add(m);
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.45;
        const spd = (3.4 + Math.random() * 3.8) * speedScale;
        particles.push({
          mesh: m,
          baseScale: bs,
          vx: Math.cos(a) * spd,
          vy: (2.8 + Math.random() * 4.2) * speedScale,
          vz: Math.sin(a) * spd,
          g: isPetal ? -3.2 : -11.5,
          life: isPetal ? 1.25 : 0.85,
          spin: 6.5 + Math.random() * 5.0,
        });
      }
    }

    function spawnDeathBurst(m, color1) {
      if (!scene || !m) return;
      const isTreasure = m.species === 'treasure';
      const isShield = m.species === 'shield';
      const isMini = m.species === 'mini';
      const ringCol = isTreasure ? '#f5c84c' : (color1 || '#2b6b5c');
      spawn3DRing(m.x, m.y, m.z, isTreasure ? 3.2 : m.elite ? 2.6 : 1.9, ringCol, 2.5);
      spawnParticles(
        m.x, m.y + 0.75, m.z,
        isTreasure ? 12 : isMini ? 4 : 7,
        isTreasure ? '#ffe47a' : '#1b1815',
        ringCol,
        isTreasure ? 1.25 : 0.95
      );

      // 爆出 3D 灵珠并弧线飞回移动中的主角
      const orbCnt = isTreasure ? 8 : isShield ? 4 : isMini ? 1 : (m.elite ? 3 : 2);
      const goldBright = getSharedBasicMat('#ffe47a', false, 0.96);
      const goldMat = getSharedBasicMat('#e3b046', false, 0.95);
      const jadeMat = getSharedBasicMat('#4ab596', false, 0.95);
      for (let k = 0; k < orbCnt; k++) {
        if (orbs.length > 70) break;
        const oMat = isTreasure
          ? (k % 2 === 0 ? goldBright : goldMat)
          : (k === 0 ? goldMat : jadeMat);
        const orb = new THREE.Mesh(sharedOrbGeo, oMat);
        orb.position.set(m.x, m.y + 0.65, m.z);
        scene.add(orb);
        const a = (Math.PI * 2 * k) / orbCnt + Math.random() * 0.4;
        const spd = isTreasure ? (4.8 + Math.random() * 2.2) : (3.4 + Math.random() * 1.8);
        orbs.push({
          mesh: orb,
          vx: Math.cos(a) * spd,
          vy: (4.2 + Math.random() * 2.8),
          vz: Math.sin(a) * spd,
          delay: 0.16 + Math.random() * 0.16,
        });
      }
    }

    function applyDamageToMob(m, rawDmg, color1, specialSlain, flags, ignoreShield = false) {
      if (!m) return false;
      if (!ignoreShield && m.shieldHits > 0) {
        m.hp -= rawDmg * 0.25;
        m.shieldHits -= 1;
        m.shieldFlash = 1.0;
        m.hitFlash = 0.85;
        const ud = m.mesh && m.mesh.userData;
        if (m.shieldHits > 0) {
          if (ud && ud.shieldLayer2) ud.shieldLayer2.visible = false;
          spawn3DRing(m.x, m.y + 0.35, m.z, 2.0, '#f2c258', 3.0);
        } else {
          if (ud && ud.shieldGroup) ud.shieldGroup.visible = false;
          spawn3DRing(m.x, m.y + 0.15, m.z, 3.4, '#d63222', 2.4);
          spawn3DRing(m.x, m.y + 0.22, m.z, 2.5, '#f2c258', 2.8);
          spawnParticles(m.x, m.y + 0.9, m.z, 10, '#f2c258', '#d63222', 1.15);
          shakeAmt = Math.max(shakeAmt, 0.34);
          hitstopSec = Math.max(hitstopSec, 0.032);
          if (flags) flags.shieldBroken = true;
        }
      } else {
        m.hp -= rawDmg;
        m.hitFlash = 1.0;
      }

      if (m.hp <= 0) {
        const deathX = m.x;
        const deathZ = m.z;
        const shouldSplit = (m.species === 'split' && !m.isMiniSplit);
        if (m.specialKind && specialSlain && Object.prototype.hasOwnProperty.call(specialSlain, m.specialKind)) {
          specialSlain[m.specialKind] += 1;
        }
        spawnDeathBurst(m, color1);
        const idx = mobs.indexOf(m);
        if (idx >= 0) removeMobAt(idx);
        if (shouldSplit) {
          spawnMiniSplitMob(deathX, deathZ, -1);
          spawnMiniSplitMob(deathX, deathZ, 1);
        }
        return true;
      }
      return false;
    }

    /* ----------------------------------------------------------------------
       8. 屏幕射线投射（地面点击寻路 + 鼠标指向挥斩）
       ---------------------------------------------------------------------- */
    function raycastScreenToGround(clientX, clientY) {
      if (!ready || !canvas || !camera || !_raycaster) return null;
      if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;

      _ndc.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      _raycaster.setFromCamera(_ndc, camera);
      _groundPlane.constant = -heroPos.y;
      if (!_raycaster.ray.intersectPlane(_groundPlane, _rayHit)) return null;

      // 二次高程细化，令点击落点与坡地高度高度吻合
      const h1 = terrainHeight(_rayHit.x, _rayHit.z);
      _groundPlane.constant = -h1;
      _raycaster.ray.intersectPlane(_groundPlane, _rayHit);
      return _rayHit;
    }

    /* ----------------------------------------------------------------------
       9. 公共交互与战斗接口
       ---------------------------------------------------------------------- */
    function setMoveInput(vx, vz) {
      const nx = Number(vx) || 0;
      const nz = Number(vz) || 0;
      const len = Math.hypot(nx, nz);
      if (len > 1.0) {
        inputVx = nx / len;
        inputVz = nz / len;
      } else {
        inputVx = nx;
        inputVz = nz;
      }
      if (len > 0.05) {
        moveTarget = null;
      }
    }

    function moveToScreenPoint(clientX, clientY) {
      const hit = raycastScreenToGround(clientX, clientY);
      if (!hit) return null;
      let tx = hit.x;
      let tz = hit.z;
      const d = Math.hypot(tx, tz);
      if (d > WORLD_RADIUS - 1.5) {
        const s = (WORLD_RADIUS - 1.5) / d;
        tx *= s;
        tz *= s;
      }
      moveTarget = { x: tx, z: tz };
      spawnDestinationMarker(tx, tz);
      return { x: tx, z: tz };
    }

    function aimAngleFromScreen(clientX, clientY) {
      const hit = raycastScreenToGround(clientX, clientY);
      if (!hit) return heroFacing;
      const dx = hit.x - heroPos.x;
      const dz = hit.z - heroPos.z;
      if (dx * dx + dz * dz < 0.001) return heroFacing;
      return Math.atan2(dz, dx);
    }

    function dash() {
      if (!ready || dashCooldown > 0) return false;
      dashTimer = 0.18;
      dashCooldown = 0.55;
      dashTrailAcc = 0;

      const inLen = Math.hypot(inputVx, inputVz);
      if (inLen > 0.05) {
        dashDirX = inputVx / inLen;
        dashDirZ = inputVz / inLen;
      } else {
        dashDirX = Math.cos(heroFacing);
        dashDirZ = Math.sin(heroFacing);
      }
      heroFacing = Math.atan2(dashDirZ, dashDirX);
      heroYaw = Math.atan2(dashDirX, dashDirZ);
      moveTarget = null;

      const col = cfgPalette.vfx || '#3ea88e';
      spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 3.1, col, 3.0);
      spawnParticles(heroPos.x, heroPos.y + 0.9, heroPos.z, 8, col, '#ece4d4', 1.1);
      shakeAmt = Math.max(shakeAmt, 0.14);
      return true;
    }

    function setAutoRoam(enabled) {
      autoRoam = Boolean(enabled);
      if (autoRoam) moveTarget = null;
    }

    function zoomBy(delta) {
      const d = Number(delta) || 0;
      const step = Math.abs(d) > 10 ? Math.sign(d) * 1.15 : d;
      camDist = Math.max(11, Math.min(24, camDist + step));
    }

    function cleaveDirection(angleRad, dmg, crit, color1, color2) {
      const specialSlain = { treasure: 0, shield: 0, split: 0 };
      if (!ready) return { slain: 0, hitCount: 0, specialSlain, shieldBroken: false };

      let aim = Number.isFinite(angleRad) ? angleRad : heroFacing;
      // 若自动巡山且未显式给方向，优先面向最近妖物
      if (!Number.isFinite(angleRad) && mobs.length) {
        let bestD2 = 144;
        for (let i = 0; i < mobs.length; i++) {
          const dx = mobs[i].x - heroPos.x;
          const dz = mobs[i].z - heroPos.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < bestD2) {
            bestD2 = d2;
            aim = Math.atan2(dz, dx);
          }
        }
      }

      heroFacing = aim;
      heroYaw = Math.atan2(Math.cos(aim), Math.sin(aim));

      activeComboForm = comboIdx;
      comboIdx = (comboIdx + 1) % 3;
      const isSpin360 = activeComboForm === 2;

      slashSwing = 1.0;
      arrayPulse = Math.max(arrayPulse, crit ? 1.0 : 0.55);
      if (crit) {
        shakeAmt = Math.max(shakeAmt, 0.28);
        hitstopSec = Math.max(hitstopSec, 0.032);
      } else {
        shakeAmt = Math.max(shakeAmt, 0.10);
      }

      const c1 = crit ? '#c83b2b' : (color1 || cfgPalette.vfx || cfgBladeColor || '#2b6b5c');
      const c2 = crit ? '#f2c258' : (color2 || '#1a1815');
      const sc = (cfgIsIncarnate ? 1.28 : 1.08) * (crit ? 1.16 : 1.0);
      const tiltZ = activeComboForm === 0 ? 0.10 : activeComboForm === 1 ? -0.42 : 0.06;

      spawn3DSlash(heroPos.x, heroPos.y, heroPos.z, aim, c1, c2, sc, tiltZ, isSpin360);
      if (crit || cfgIsIncarnate) {
        spawn3DSlash(heroPos.x, heroPos.y + 0.12, heroPos.z, aim + 0.18, c2, c1, sc * 0.86, -tiltZ, isSpin360);
      }
      if (isSpin360) {
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 4.4, c1, 2.8);
      }

      const reach = 6.2 + (cfgIsIncarnate ? 1.2 : 0) + (crit ? 0.9 : 0);
      const reach2 = reach * reach;
      const halfCone = isSpin360 ? Math.PI : (Math.PI * 0.375); // 135° 前向宽扇区或 360° 旋斩
      const aimX = Math.cos(aim);
      const aimZ = Math.sin(aim);
      const cosHalf = Math.cos(halfCone);

      const candidates = [];
      for (let i = 0; i < mobs.length; i++) {
        const m = mobs[i];
        const dx = m.x - heroPos.x;
        const dz = m.z - heroPos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > reach2) continue;
        if (!isSpin360 && d2 > 0.35) {
          const invD = 1 / Math.sqrt(d2);
          const dot = (dx * invD) * aimX + (dz * invD) * aimZ;
          if (dot < cosHalf) continue;
        }
        candidates.push(m);
      }

      let slain = 0;
      const flags = { shieldBroken: false };
      const damageVal = Math.max(1, Number(dmg) || 20);
      for (let i = 0; i < candidates.length; i++) {
        const m = candidates[i];
        const dx = m.x - heroPos.x;
        const dz = m.z - heroPos.z;
        const dist = Math.hypot(dx, dz) || 1;
        const kb = crit ? 9.5 : 6.2;
        m.vx += (dx / dist) * kb;
        m.vz += (dz / dist) * kb;
        if (applyDamageToMob(m, damageVal, c1, specialSlain, flags, false)) {
          slain++;
        }
      }

      return { slain, hitCount: candidates.length, specialSlain, shieldBroken: flags.shieldBroken };
    }

    function cleaveAtScreenPoint(clientX, clientY, dmg, crit, color1, color2) {
      const aim = aimAngleFromScreen(clientX, clientY);
      return cleaveDirection(aim, dmg, crit, color1, color2);
    }

    function autoSlashNearest(dmg, crit) {
      let aim = heroFacing;
      let bestD2 = 121; // 11 单位内自动锁定最近妖物
      for (let i = 0; i < mobs.length; i++) {
        const dx = mobs[i].x - heroPos.x;
        const dz = mobs[i].z - heroPos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          aim = Math.atan2(dz, dx);
        }
      }
      return cleaveDirection(aim, dmg, crit);
    }

    function spawnSpiritBurst(color) {
      if (!ready) return;
      const col = color || cfgPalette.vfx || '#3ea88e';
      spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 4.2, col, 2.2);
      spawnParticles(heroPos.x, heroPos.y + 1.1, heroPos.z, 14, col, '#f5d784', 1.15, true);
    }

    function triggerEmbryoAssist(dmg, color) {
      const specialSlain = { treasure: 0, shield: 0, split: 0 };
      if (!ready || !mobs.length) return { slain: 0, specialSlain };
      let target = null;
      let bestD2 = 100;
      for (let i = 0; i < mobs.length; i++) {
        const dx = mobs[i].x - heroPos.x;
        const dz = mobs[i].z - heroPos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) { bestD2 = d2; target = mobs[i]; }
      }
      if (!target) return { slain: 0, specialSlain };
      const col = color || '#9b7b44';
      spawn3DRing(target.x, target.y, target.z, 2.1, col, 3.0);
      const aim = Math.atan2(target.z - heroPos.z, target.x - heroPos.x);
      spawn3DSlash(target.x, target.y, target.z, aim, col, '#262018', 0.85, 0.25, false);
      const slain = applyDamageToMob(target, Math.max(6, Number(dmg) || 12), col, specialSlain, null, false) ? 1 : 0;
      return { slain, specialSlain };
    }

    function triggerDragonPierce(dmg, color) {
      const specialSlain = { treasure: 0, shield: 0, split: 0 };
      if (!ready || !mobs.length) return { slain: 0, specialSlain };
      let nearest = null;
      let bestD2 = 196;
      for (let i = 0; i < mobs.length; i++) {
        const dx = mobs[i].x - heroPos.x;
        const dz = mobs[i].z - heroPos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) { bestD2 = d2; nearest = mobs[i]; }
      }
      if (!nearest) return { slain: 0, specialSlain };
      const col = color || cfgPalette.vfx || '#2b6b5c';
      const aim = Math.atan2(nearest.z - heroPos.z, nearest.x - heroPos.x);
      spawn3DSlash(heroPos.x, heroPos.y + 0.1, heroPos.z, aim, col, '#f2c258', 1.45, 0.08, false);
      const victims = [];
      for (let i = 0; i < mobs.length && victims.length < 3; i++) {
        const m = mobs[i];
        if (Math.hypot(m.x - heroPos.x, m.z - heroPos.z) <= 13.5) victims.push(m);
      }
      let slain = 0;
      for (let i = 0; i < victims.length; i++) {
        spawn3DRing(victims[i].x, victims[i].y, victims[i].z, 2.2, col, 2.8);
        if (applyDamageToMob(victims[i], Math.max(10, Number(dmg) || 20), col, specialSlain, null, false)) slain++;
      }
      return { slain, specialSlain };
    }

    function tickSwordWheel(dmg, color) {
      const specialSlain = { treasure: 0, shield: 0, split: 0 };
      if (!ready) return { slain: 0, specialSlain };
      const col = color || cfgPalette.vfx || '#2b6b5c';
      spawn3DRing(heroPos.x, heroPos.y + 0.15, heroPos.z, 5.2, col, 3.2);
      const hitList = [];
      for (let i = 0; i < mobs.length; i++) {
        if (Math.hypot(mobs[i].x - heroPos.x, mobs[i].z - heroPos.z) <= 5.6) hitList.push(mobs[i]);
      }
      let slain = 0;
      for (let i = 0; i < hitList.length; i++) {
        if (applyDamageToMob(hitList[i], Math.max(8, Number(dmg) || 14), col, specialSlain, null, false)) slain++;
      }
      return { slain, specialSlain };
    }

    function triggerPartyCoop(dmg) {
      const specialSlain = { treasure: 0, shield: 0, split: 0 };
      if (!ready || !allySwords.length || !mobs.length) return { slain: 0, label: '', specialSlain };
      let target = null;
      let bestD2 = 169;
      for (let i = 0; i < mobs.length; i++) {
        const dx = mobs[i].x - heroPos.x;
        const dz = mobs[i].z - heroPos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) { bestD2 = d2; target = mobs[i]; }
      }
      if (!target) return { slain: 0, label: '', specialSlain };
      const idx = Math.floor(Math.random() * allySwords.length);
      const a = allySwords[idx];
      const allyMeta = cfgPartyAllies[idx] || {};
      a.swoopTargetX = target.x;
      a.swoopTargetY = target.y + 0.9;
      a.swoopTargetZ = target.z;
      a.swoopTimer = 0.34;
      a.swoopCooldown = 2.2;
      spawn3DRing(target.x, target.y, target.z, 2.4, a.color || '#2b6b5c', 2.8);
      const slain = applyDamageToMob(target, Math.max(10, Number(dmg) || 18), a.color, specialSlain, null, false) ? 1 : 0;
      const name = allyMeta.name || allyMeta.title || '剑友';
      return { slain, label: `${name}协斩`, specialSlain };
    }

    function castUlt(color1) {
      const specialSlain = { treasure: 0, shield: 0, split: 0 };
      if (!ready) return { slain: 0, specialSlain };
      const col = color1 || cfgPalette.vfx || '#c84230';
      _flashColor.set(col);
      flashVal = 0.36;
      shakeAmt = Math.max(shakeAmt, 0.45);
      arrayPulse = 1.4;
      spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 9.5, col, 1.8);
      spawn3DRing(heroPos.x, heroPos.y + 0.05, heroPos.z, 6.2, '#f2c258', 2.2);

      const inRange = [];
      for (let i = 0; i < mobs.length; i++) {
        const m = mobs[i];
        if (Math.hypot(m.x - heroPos.x, m.z - heroPos.z) <= 15.0) {
          inRange.push(m);
        }
      }

      // 18 柄真 3D 飞剑自苍穹轰然坠落
      for (let i = 0; i < 18; i++) {
        const target = inRange.length ? inRange[i % inRange.length] : null;
        let tx, tz;
        if (target) {
          tx = target.x + (Math.random() - 0.5) * 1.4;
          tz = target.z + (Math.random() - 0.5) * 1.4;
        } else {
          const a = (Math.PI * 2 * i) / 18;
          const r = 3.2 + Math.random() * 9.5;
          tx = heroPos.x + Math.cos(a) * r;
          tz = heroPos.z + Math.sin(a) * r;
        }
        spawnRainSword(tx, terrainHeight(tx, tz), tz, i % 3 === 0 ? '#f2c258' : col, i * 0.045, 0.88);
      }

      let slain = 0;
      for (let i = 0; i < inRange.length; i++) {
        const m = inRange[i];
        if (applyDamageToMob(m, m.maxHp * 1.35, col, specialSlain, null, true)) {
          slain++;
        }
      }
      return { slain, specialSlain };
    }

    function castSpiritSkill(form, color1, freezeSec = 0) {
      const specialSlain = { treasure: 0, shield: 0, split: 0 };
      if (!ready) return { slain: 0, specialSlain };
      const f = String(form || 'embryo');
      let slain = 0;
      shakeAmt = Math.max(shakeAmt, 0.38);
      arrayPulse = 1.35;

      const radius = f === 'primordial' ? 20.0 : 16.0;
      const targets = [];
      for (let i = 0; i < mobs.length; i++) {
        const m = mobs[i];
        if (Math.hypot(m.x - heroPos.x, m.z - heroPos.z) <= radius) {
          targets.push(m);
        }
      }

      if (f === 'lotus') {
        mobSlowTimer = Math.max(mobSlowTimer, 2.6);
        _flashColor.set('#7cd4b8');
        flashVal = 0.30;
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 9.2, '#2b6b5c', 1.8);
        spawn3DRing(heroPos.x, heroPos.y + 0.04, heroPos.z, 6.4, '#7cd4b8', 2.2);
        spawnParticles(heroPos.x, heroPos.y + 1.1, heroPos.z, 24, '#74cca8', '#e6f7f0', 1.35, true);
        for (let i = 0; i < targets.length; i++) {
          if (applyDamageToMob(targets[i], targets[i].maxHp * 0.80, '#2b6b5c', specialSlain, null, true)) slain++;
        }
      } else if (f === 'crimson') {
        _flashColor.set('#e86c42');
        flashVal = 0.35;
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 8.8, '#c84230', 1.9);
        const cnt = Math.max(14, targets.length * 2);
        for (let i = 0; i < cnt; i++) {
          const t = targets.length ? targets[i % targets.length] : null;
          const tx = t ? t.x : heroPos.x + (Math.random() - 0.5) * 14.0;
          const tz = t ? t.z : heroPos.z + (Math.random() - 0.5) * 14.0;
          spawnRainSword(tx, terrainHeight(tx, tz), tz, i % 2 === 0 ? '#d84632' : '#f0a642', i * 0.04, 0.90);
        }
        for (let i = 0; i < targets.length; i++) {
          if (applyDamageToMob(targets[i], targets[i].maxHp * 0.96, '#d84632', specialSlain, null, true)) slain++;
        }
      } else if (f === 'void') {
        mobFreezeTimer = Math.max(mobFreezeTimer, freezeSec > 0 ? freezeSec : 2.4);
        _flashColor.set('#9662d4');
        flashVal = 0.34;
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 10.5, '#7240a8', 1.7);
        spawn3DSlash(heroPos.x, heroPos.y, heroPos.z, heroFacing, '#7e49b8', '#e8d0ff', 2.05, 0.45, true);
        spawn3DSlash(heroPos.x, heroPos.y + 0.2, heroPos.z, heroFacing + 1.2, '#b27ee8', '#1a1426', 1.85, -0.45, true);
        for (let i = 0; i < targets.length; i++) {
          if (applyDamageToMob(targets[i], targets[i].maxHp * 0.85, '#7e49b8', specialSlain, null, true)) slain++;
        }
      } else if (f === 'primordial') {
        _flashColor.set('#f5d784');
        flashVal = 0.46;
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 12.0, '#d49e38', 1.5);
        spawn3DRing(heroPos.x, heroPos.y + 0.05, heroPos.z, 8.2, '#1a1815', 1.9);
        spawn3DSlash(heroPos.x, heroPos.y, heroPos.z, heroFacing, '#d8a238', '#fff8e2', 2.4, 0.35, true);
        spawn3DSlash(heroPos.x, heroPos.y + 0.18, heroPos.z, heroFacing + 0.8, '#a93629', '#f5d784', 2.1, -0.35, true);
        for (let i = 0; i < targets.length; i++) {
          if (applyDamageToMob(targets[i], targets[i].maxHp * 2.0, '#d49e38', specialSlain, null, true)) slain++;
        }
      } else {
        // embryo: 古胚震岳
        const col = color1 || '#9b7b44';
        _flashColor.set('#dfc28c');
        flashVal = 0.28;
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 7.8, col, 2.0);
        spawn3DSlash(heroPos.x, heroPos.y, heroPos.z, heroFacing, '#a88344', '#262018', 1.65, 0.12, true);
        for (let i = 0; i < targets.length; i++) {
          if (applyDamageToMob(targets[i], targets[i].maxHp * 0.68, col, specialSlain, null, true)) slain++;
        }
      }
      return { slain, specialSlain };
    }

    function getNearestLandmark() {
      let best = LANDMARKS[0];
      let bestDist = Infinity;
      for (let i = 0; i < LANDMARKS.length; i++) {
        const lm = LANDMARKS[i];
        const d = Math.hypot(heroPos.x - lm.x, heroPos.z - lm.z);
        if (d < bestDist) {
          bestDist = d;
          best = lm;
        }
      }
      return { id: best.id, name: best.name, x: best.x, z: best.z, color: best.color, dist: bestDist };
    }

    function getMinimapData() {
      const mobList = [];
      for (let i = 0; i < mobs.length; i++) {
        const m = mobs[i];
        mobList.push({
          x: m.x,
          z: m.z,
          species: m.species,
          specialKind: m.specialKind,
          elite: m.elite,
          hpRatio: m.maxHp > 0 ? Math.max(0, Math.min(1, m.hp / m.maxHp)) : 1,
        });
      }
      return {
        hero: { x: heroPos.x, z: heroPos.z, rot: heroFacing },
        worldRadius: WORLD_RADIUS,
        landmark: getNearestLandmark(),
        mobs: mobList,
        landmarks: LANDMARKS,
      };
    }

    function syncConfig(opts = {}) {
      if (opts.isIncarnate !== undefined) cfgIsIncarnate = Boolean(opts.isIncarnate);
      if (opts.swordShape) cfgSwordShape = String(opts.swordShape);
      if (opts.realmStage !== undefined) cfgRealmStage = Math.max(0, Math.min(6, Number(opts.realmStage) || 0));
      if (opts.baseHp) cfgBaseHp = Math.max(20, Number(opts.baseHp));
      if (opts.bossMode !== undefined) cfgBossMode = Boolean(opts.bossMode);
      if (opts.trialMode !== undefined) cfgTrialMode = Boolean(opts.trialMode);
      if (opts.eliteWave !== undefined) cfgEliteWave = Boolean(opts.eliteWave);
      if (opts.bladeColor) cfgBladeColor = String(opts.bladeColor);
      if (Array.isArray(opts.partyAllies)) cfgPartyAllies = opts.partyAllies.slice(0, 4);
      if (opts.onSpecialSpawn !== undefined) {
        cfgOnSpecialSpawn = typeof opts.onSpecialSpawn === 'function' ? opts.onSpecialSpawn : null;
      }
      if (opts.palette) {
        cfgPalette = { ...cfgPalette, ...opts.palette };
      }

      if (ready) {
        rebuildHeroModel();
        rebuildPartySwords();
      }
    }

    function setStealthMode(level) {
      const next = Math.max(0, Math.min(2, Number(level) | 0));
      if (stealthMode === next) return;
      stealthMode = next;
      if (stealthMode === 2) {
        lastFrameMs = 0;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (ready && !document.hidden && !rafId) {
        lastFrameMs = 0;
        lastRenderMs = 0;
        rafId = requestAnimationFrame(loop);
      }
    }

    function resize() {
      if (!canvas || !renderer || !camera) return;
      const rect = canvas.getBoundingClientRect();
      const w = rect.width || root.innerWidth || 1280;
      const h = rect.height || root.innerHeight || 720;
      if (!w || !h) return;
      width = w;
      height = h;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }

    function handleVisibilityChange() {
      if (!ready) return;
      if (document.hidden) {
        lastFrameMs = 0;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (stealthMode < 2 && !rafId) {
        lastFrameMs = 0;
        lastRenderMs = 0;
        rafId = requestAnimationFrame(loop);
      }
    }

    function init(canvasOrId) {
      if (ready) {
        resize();
        return true;
      }
      if (!THREE) return false;
      if (typeof canvasOrId === 'string') {
        canvas = document.getElementById(canvasOrId);
      } else if (canvasOrId && canvasOrId.nodeType === 1) {
        canvas = canvasOrId;
      } else {
        canvas = document.getElementById('big-world-canvas');
      }
      if (!canvas) return false;

      try {
        renderer = new THREE.WebGLRenderer({
          canvas,
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
        });
        renderer.setPixelRatio(Math.min(1.35, root.devicePixelRatio || 1));
        if (THREE.sRGBEncoding !== undefined) {
          renderer.outputEncoding = THREE.sRGBEncoding;
        }

        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.25, 180);
        camPos.set(0, camDist * 0.72, camDist * 0.88);
        camLook.set(0, 1.0, 0);
        camera.position.copy(camPos);
        camera.lookAt(camLook);

        initSharedGeos();
        buildOpenWorld();
        populateInitialMobs();
        resize();

        root.addEventListener('resize', resize);
        document.addEventListener('visibilitychange', handleVisibilityChange);

        ready = true;
        if (stealthMode < 2 && !document.hidden) {
          lastFrameMs = 0;
          lastRenderMs = 0;
          rafId = requestAnimationFrame(loop);
        }
        return true;
      } catch (err) {
        console.warn('[WebGLBigWorld] WebGL init failed:', err);
        ready = false;
        return false;
      }
    }

    /* ----------------------------------------------------------------------
       10. 主渲染与物理循环（零 scene.traverse、零每帧分配、支持 3 档摸鱼节能）
       ---------------------------------------------------------------------- */
    function loop() {
      rafId = 0;
      if (!ready || !renderer || !scene || !camera) return;
      if (stealthMode >= 2 || document.hidden) {
        lastFrameMs = 0;
        return;
      }
      rafId = requestAnimationFrame(loop);

      const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      // 摸鱼档 (level=1)：限帧 ~24fps 省电降噪
      if (stealthMode === 1 && lastRenderMs && (now - lastRenderMs) < 41.6) {
        return;
      }
      lastRenderMs = now;

      if (!lastFrameMs) lastFrameMs = now;
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastFrameMs) / 1000));
      lastFrameMs = now;

      let dt = rawDt;
      if (hitstopSec > 0) {
        hitstopSec = Math.max(0, hitstopSec - rawDt);
        dt = rawDt * 0.08;
      }
      clockTime += dt;

      // 10.1 氛围、摸鱼滤镜与全局 Uniform 更新
      const targetDanger = (cfgBossMode || cfgTrialMode) ? 1.0 : 0.0;
      const targetStealth = stealthMode === 1 ? 1.0 : 0.0;
      const envLerp = 1 - Math.exp(-4.5 * dt);
      dangerLerp += (targetDanger - dangerLerp) * envLerp;
      stealthLerp += (targetStealth - stealthLerp) * envLerp;
      flashVal = Math.max(0, flashVal - 1.35 * dt);
      arrayPulse = Math.max(0, arrayPulse - 1.45 * dt);
      shakeAmt = Math.max(0, shakeAmt - 2.4 * dt);

      _fogCol.copy(_fogPeace).lerp(_fogDanger, dangerLerp).lerp(_fogStealth, stealthLerp * 0.72);

      if (skyMat) {
        skyMat.uniforms.uTime.value = clockTime;
        skyMat.uniforms.uDanger.value = dangerLerp;
        skyMat.uniforms.uStealth.value = stealthLerp;
        skyMat.uniforms.uFlash.value = flashVal;
      }
      if (groundMat) {
        groundMat.uniforms.uTime.value = clockTime;
        groundMat.uniforms.uDanger.value = dangerLerp;
        groundMat.uniforms.uStealth.value = stealthLerp;
      }
      if (baguaMat) {
        baguaMat.uniforms.uTime.value = clockTime;
        baguaMat.uniforms.uPulse.value = arrayPulse;
        if (baguaMesh) baguaMesh.rotation.z = clockTime * 0.28;
      }
      if (pondRippleMat) {
        pondRippleMat.uniforms.uTime.value = clockTime;
        pondRippleMat.uniforms.uStealth.value = stealthLerp;
      }
      if (tombMistMat) {
        tombMistMat.uniforms.uTime.value = clockTime;
        tombMistMat.uniforms.uStealth.value = stealthLerp;
      }
      for (let i = 0; i < horizonMats.length; i++) {
        horizonMats[i].uniforms.uTime.value = clockTime;
        horizonMats[i].uniforms.uDanger.value = dangerLerp;
        horizonMats[i].uniforms.uStealth.value = stealthLerp;
      }
      for (let i = 0; i < mistMats.length; i++) {
        mistMats[i].uniforms.uTime.value = clockTime;
      }

      // 扁平化同步所有水墨/飞剑 ShaderMaterial 的 uTime，同时清理已销毁项
      for (let i = worldShaderMats.length - 1; i >= 0; i--) {
        const sm = worldShaderMats[i];
        if (sm._bwDisposed) {
          worldShaderMats.splice(i, 1);
          continue;
        }
        if (sm.uniforms.uTime) sm.uniforms.uTime.value = clockTime;
        if (sm.uniforms.uFogColor) sm.uniforms.uFogColor.value.copy(_fogCol);
      }

      // 10.2 玩家自由移动物理（WASD / 点击寻路 / 御风瞬步 / 自动巡山御剑）
      const baseMoveSpeed = cfgIsIncarnate ? 10.2 : 8.6;
      if (dashCooldown > 0) dashCooldown = Math.max(0, dashCooldown - dt);

      let wishX = 0;
      let wishZ = 0;
      let moveFactor = 0;

      if (dashTimer > 0) {
        dashTimer = Math.max(0, dashTimer - dt);
        wishX = dashDirX;
        wishZ = dashDirZ;
        moveFactor = 3.4;
        dashTrailAcc += dt;
        if (dashTrailAcc >= 0.045) {
          dashTrailAcc = 0;
          spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 1.85, cfgPalette.vfx || '#3ea88e', 3.6);
        }
      } else {
        const manualLen = Math.hypot(inputVx, inputVz);
        if (manualLen > 0.04) {
          wishX = inputVx / Math.max(1, manualLen);
          wishZ = inputVz / Math.max(1, manualLen);
          moveFactor = Math.min(1.0, manualLen);
        } else if (moveTarget) {
          const dx = moveTarget.x - heroPos.x;
          const dz = moveTarget.z - heroPos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.48) {
            moveTarget = null;
          } else {
            wishX = dx / dist;
            wishZ = dz / dist;
            moveFactor = Math.min(1.0, dist * 0.65);
          }
        } else if (autoRoam && mobs.length > 0) {
          // 自动巡山御剑：优先追击 34 单位内金墨聚宝蟾，否则锁定最近妖群
          let targetMob = null;
          let bestScore = Infinity;
          for (let i = 0; i < mobs.length; i++) {
            const m = mobs[i];
            const d = Math.hypot(m.x - heroPos.x, m.z - heroPos.z);
            const score = (m.species === 'treasure' && d < 34) ? d * 0.42 : d;
            if (score < bestScore) {
              bestScore = score;
              targetMob = m;
            }
          }
          if (targetMob) {
            const dx = targetMob.x - heroPos.x;
            const dz = targetMob.z - heroPos.z;
            const dist = Math.hypot(dx, dz) || 1;
            if (dist > 3.6) {
              wishX = dx / dist;
              wishZ = dz / dist;
              moveFactor = 0.92;
            } else {
              // 围绕妖物优雅御剑游走
              const tang = Math.atan2(dz, dx) + Math.PI * 0.46;
              wishX = Math.cos(tang);
              wishZ = Math.sin(tang);
              moveFactor = 0.56;
              heroFacing = Math.atan2(dz, dx);
            }
          }
        }
      }

      const targetVx = wishX * baseMoveSpeed * moveFactor;
      const targetVz = wishZ * baseMoveSpeed * moveFactor;
      const velBlend = 1 - Math.exp(-(dashTimer > 0 ? 28 : 12) * dt);
      heroVel.x += (targetVx - heroVel.x) * velBlend;
      heroVel.z += (targetVz - heroVel.z) * velBlend;

      heroPos.x += heroVel.x * dt;
      heroPos.z += heroVel.z * dt;

      // 限制在开放世界环形山谷内 (WORLD_RADIUS = 48)
      const hRad = Math.hypot(heroPos.x, heroPos.z);
      if (hRad > WORLD_RADIUS) {
        const clampS = WORLD_RADIUS / hRad;
        heroPos.x *= clampS;
        heroPos.z *= clampS;
      }
      heroPos.y = terrainHeight(heroPos.x, heroPos.z);

      const moveSpeedNow = Math.hypot(heroVel.x, heroVel.z);
      if (moveSpeedNow > 0.35 && slashSwing < 0.35) {
        const desiredFacing = Math.atan2(heroVel.z, heroVel.x);
        let diff = desiredFacing - heroFacing;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        heroFacing += diff * (1 - Math.exp(-13 * dt));
      }
      heroYaw = Math.atan2(Math.cos(heroFacing), Math.sin(heroFacing));

      // 10.3 主角姿态动画（奔行微倾 / 飞剑悬浮呼吸 / 挥斩振剑）
      if (slashSwing > 0) slashSwing = Math.max(0, slashSwing - 4.2 * dt);
      const swingSin = Math.sin(slashSwing * Math.PI);

      if (heroRoot) {
        const runBob = cfgIsIncarnate
          ? Math.sin(clockTime * 3.1) * 0.16
          : Math.abs(Math.sin(clockTime * 9.2)) * Math.min(1.0, moveSpeedNow / 7.5) * 0.11;
        heroRoot.position.set(heroPos.x, heroPos.y + runBob, heroPos.z);
        heroRoot.rotation.y = heroYaw;

        if (heroModel) {
          const leanFwd = Math.min(0.28, (moveSpeedNow / 14.0) * 0.24) + (dashTimer > 0 ? 0.22 : 0);
          if (cfgIsIncarnate) {
            heroModel.position.y = 1.85 + Math.sin(clockTime * 3.2) * 0.14;
            heroModel.rotation.set(0.24 + leanFwd + swingSin * 0.85, swingSin * 1.4, -swingSin * 0.45);
            if (heroModel.userData.bladeAuraMat) {
              heroModel.userData.bladeAuraMat.uniforms.uPulse.value = Math.max(slashSwing, dashTimer > 0 ? 0.7 : 0);
            }
            if (heroModel.userData.bladeMat) {
              heroModel.userData.bladeMat.uniforms.uSlashFlare.value = slashSwing;
            }
          } else {
            heroModel.rotation.x = leanFwd + swingSin * 0.22;
            heroModel.rotation.y = activeComboForm === 2 ? (swingSin * Math.PI * 1.6) : (swingSin * 0.65);
            const ud = heroModel.userData;
            if (ud && ud.embryo) {
              ud.embryo.position.y = 1.85 + Math.sin(clockTime * 3.0) * 0.14;
              ud.embryo.rotation.y = clockTime * 0.9;
            }
            if (ud && ud.qiHaloRing) {
              ud.qiHaloRing.rotation.z = clockTime * 2.1;
            }
          }
          const anims = heroModel.userData && heroModel.userData.animated;
          if (anims) {
            for (let i = 0; i < anims.length; i++) anims[i](clockTime);
          }
        }
      }

      // 10.4 4 把护翼副剑独立弹簧追踪 V 字阵列 + 自动俯冲助战
      const fwdX = Math.cos(heroFacing);
      const fwdZ = Math.sin(heroFacing);
      const rightX = -fwdZ;
      const rightZ = fwdX;
      const allyLerp = 1 - Math.exp(-7.0 * dt);

      for (let i = 0; i < allySwords.length; i++) {
        const a = allySwords[i];
        a.swoopCooldown -= dt;
        if (a.swoopTimer > 0) {
          a.swoopTimer = Math.max(0, a.swoopTimer - dt);
        } else if (a.swoopCooldown <= 0 && mobs.length > 0) {
          // 寻觅 8.2 单位内的临近妖物，俯冲突刺！
          let nearMob = null;
          let bestD2 = 67.24;
          for (let j = 0; j < mobs.length; j++) {
            const dx = mobs[j].x - heroPos.x;
            const dz = mobs[j].z - heroPos.z;
            const d2 = dx * dx + dz * dz;
            if (d2 < bestD2) {
              bestD2 = d2;
              nearMob = mobs[j];
            }
          }
          if (nearMob) {
            a.swoopTargetX = nearMob.x;
            a.swoopTargetY = nearMob.y + 0.95;
            a.swoopTargetZ = nearMob.z;
            a.swoopTimer = 0.28;
            a.swoopCooldown = 2.0 + Math.random() * 1.4;
          } else {
            a.swoopCooldown = 0.6;
          }
        }

        if (a.swoopTimer > 0) {
          _v1.set(a.swoopTargetX, a.swoopTargetY, a.swoopTargetZ);
          a.mesh.position.lerp(_v1, 1 - Math.exp(-16.0 * dt));
          _v2.subVectors(_v1, a.mesh.position);
          if (_v2.lengthSq() > 0.01) {
            _v2.normalize();
            a.mesh.quaternion.setFromUnitVectors(_upAxis, _v2);
          }
        } else {
          const sx = heroPos.x + rightX * a.slot.side + fwdX * a.slot.back;
          const sz = heroPos.z + rightZ * a.slot.side + fwdZ * a.slot.back;
          const sy = terrainHeight(sx, sz) + a.slot.h + Math.sin(clockTime * 2.8 + a.phase) * 0.16;
          _v1.set(sx, sy, sz);
          a.mesh.position.lerp(_v1, allyLerp);

          // 剑尖微前倾跟随主角航向
          _v2.set(fwdX * 0.45 + heroVel.x * 0.05, 1.0, fwdZ * 0.45 + heroVel.z * 0.05).normalize();
          a.mesh.quaternion.setFromUnitVectors(_upAxis, _v2);
        }

        const swAnims = a.mesh.userData && a.mesh.userData.animated;
        if (swAnims) {
          for (let j = 0; j < swAnims.length; j++) swAnims[j](clockTime);
        }
      }

      // 10.5 地标微动画（摇曳翠竹 / 垂柳 / 太虚石阵悬浮金印）
      for (let i = 0; i < bambooStalks.length; i++) {
        const b = bambooStalks[i];
        const sway = Math.sin(clockTime * 1.55 + b.phase) * b.amp;
        b.pivot.rotation.x = b.baseLeanX + sway;
        b.pivot.rotation.z = b.baseLeanZ + sway * 0.65;
      }
      for (let i = 0; i < willowFronds.length; i++) {
        const w = willowFronds[i];
        w.pivot.rotation.z = Math.sin(clockTime * 1.9 + w.phase) * 0.14;
      }
      for (let i = 0; i < pillarRings.length; i++) {
        const pr = pillarRings[i];
        pr.mesh.rotation.y = clockTime * 1.3 + pr.phase;
        pr.mesh.rotation.x = 0.45 + Math.sin(clockTime * 1.7 + pr.phase) * 0.25;
        pr.mesh.position.y = pr.baseY + Math.sin(clockTime * 2.1 + pr.phase) * 0.16;
      }

      // 10.6 漫游妖群 AI、补怪与律动更新
      if (mobFreezeTimer > 0) mobFreezeTimer = Math.max(0, mobFreezeTimer - dt);
      if (mobSlowTimer > 0) mobSlowTimer = Math.max(0, mobSlowTimer - dt);
      const frozen = mobFreezeTimer > 0;
      const slowMult = mobSlowTimer > 0 ? 0.35 : 1.0;

      respawnTimer += dt;
      if (mobs.length < MAX_MOBS && respawnTimer >= 1.15) {
        respawnTimer = 0;
        // 选择距离主角较远的地标补刷漫游妖群
        let pickIdx = Math.floor(Math.random() * LANDMARKS.length);
        for (let tries = 0; tries < 5; tries++) {
          const cand = (pickIdx + tries) % LANDMARKS.length;
          if (Math.hypot(LANDMARKS[cand].x - heroPos.x, LANDMARKS[cand].z - heroPos.z) > 16.0) {
            pickIdx = cand;
            break;
          }
        }
        spawnWorldMob(pickIdx, null, false);
      }

      const kbDamp = Math.exp(-7.5 * dt);
      for (let i = 0; i < mobs.length; i++) {
        const m = mobs[i];
        const sp = m.species || 'wraith';
        const dxH = heroPos.x - m.x;
        const dzH = heroPos.z - m.z;
        const distH = Math.hypot(dxH, dzH) || 1;
        let lookX = m.x + dxH;
        let lookZ = m.z + dzH;

        if (!frozen) {
          if (sp === 'treasure' && distH < 14.5) {
            // 金墨聚宝蟾：靠近时斜向疾窜逃离，增加追击乐趣！
            const fleeAng = Math.atan2(-dzH, -dxH) + Math.sin(clockTime * 2.4 + m.phase) * 0.65;
            const fx = Math.cos(fleeAng);
            const fz = Math.sin(fleeAng);
            m.x += fx * m.speed * slowMult * dt;
            m.z += fz * m.speed * slowMult * dt;
            lookX = m.x + fx * 2.0;
            lookZ = m.z + fz * 2.0;
          } else if (distH < 16.0 && sp !== 'treasure') {
            // 16 单位内进入仇恨追击，逼近后环绕游斗
            if (distH > 2.2) {
              m.x += (dxH / distH) * m.speed * slowMult * dt;
              m.z += (dzH / distH) * m.speed * slowMult * dt;
            } else {
              const tang = Math.atan2(dzH, dxH) + Math.PI * 0.5 * m.patrolDir;
              m.x += Math.cos(tang) * m.speed * 0.52 * slowMult * dt;
              m.z += Math.sin(tang) * m.speed * 0.52 * slowMult * dt;
            }
          } else {
            // 地标周边悠闲巡逻
            m.patrolAng += m.patrolDir * 0.28 * dt;
            const px = m.homeX + Math.cos(m.patrolAng) * m.patrolRad;
            const pz = m.homeZ + Math.sin(m.patrolAng) * m.patrolRad;
            const pdx = px - m.x;
            const pdz = pz - m.z;
            const pd = Math.hypot(pdx, pdz) || 1;
            if (pd > 0.3) {
              const step = Math.min(pd, m.speed * 0.45 * slowMult * dt);
              m.x += (pdx / pd) * step;
              m.z += (pdz / pd) * step;
              lookX = px;
              lookZ = pz;
            }
          }
        }

        // 击退惯性衰减 + 开放世界边界限制
        m.x += m.vx * dt;
        m.z += m.vz * dt;
        m.vx *= kbDamp;
        m.vz *= kbDamp;

        const mr = Math.hypot(m.x, m.z);
        if (mr > WORLD_RADIUS - 2.0) {
          const cs = (WORLD_RADIUS - 2.0) / mr;
          m.x *= cs;
          m.z *= cs;
        }
        m.y = terrainHeight(m.x, m.z);

        let bob = 0;
        if (!frozen) {
          if (sp === 'treasure') bob = Math.abs(Math.sin(clockTime * 7.8 + m.phase)) * 0.34;
          else if (sp === 'beast') bob = Math.abs(Math.sin(clockTime * 6.2 + m.phase)) * 0.20;
          else if (sp === 'golem') bob = Math.sin(clockTime * 2.2 + m.phase) * 0.06;
          else if (sp === 'mini') bob = Math.abs(Math.sin(clockTime * 7.0 + m.phase)) * 0.16;
          else bob = Math.sin(clockTime * 3.6 + m.phase) * 0.09;
        }

        m.mesh.position.set(m.x, m.y + bob, m.z);
        m.mesh.lookAt(lookX, m.y + bob, lookZ);

        const ud = m.mesh.userData;
        if (ud.tailPivot && !frozen) ud.tailPivot.rotation.y = Math.sin(clockTime * 8.2 + m.phase) * 0.52;
        if (ud.hoverFists && !frozen) {
          for (let fi = 0; fi < ud.hoverFists.length; fi++) {
            const hf = ud.hoverFists[fi];
            hf.mesh.position.y = hf.baseY + Math.sin(clockTime * 3.2 + m.phase + fi * 2.2) * 0.11;
            hf.mesh.position.z = hf.baseZ + Math.cos(clockTime * 2.6 + m.phase + fi * 1.8) * 0.07;
          }
        }
        if (ud.runeCore) {
          ud.runeCore.rotation.y = clockTime * 2.4 + m.phase;
        }
        if (ud.phantomBlade && !frozen) {
          ud.phantomBlade.position.y = 0.78 + Math.sin(clockTime * 4.2 + m.phase) * 0.10;
          ud.phantomBlade.rotation.z = -0.35 + Math.sin(clockTime * 3.4 + m.phase) * 0.18;
        }
        if (ud.coinRing) {
          ud.coinRing.rotation.y = clockTime * 3.6 + m.phase;
        }
        if (ud.shieldGroup && ud.shieldGroup.visible) {
          if (ud.shieldLayer1) ud.shieldLayer1.rotation.y = clockTime * 1.9 + m.phase;
          if (ud.shieldLayer2 && ud.shieldLayer2.visible) ud.shieldLayer2.rotation.z = -clockTime * 2.5 + m.phase;
          if (m.shieldFlash > 0) {
            m.shieldFlash = Math.max(0, m.shieldFlash - 5.5 * dt);
            ud.shieldGroup.scale.setScalar(1.0 + m.shieldFlash * 0.18);
          } else {
            ud.shieldGroup.scale.setScalar(1.0);
          }
        }
        if (ud.talismanOrbit) {
          ud.talismanOrbit.rotation.y = clockTime * 3.4 + m.phase;
        }

        if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - 5.5 * dt);
        if (ud.inkMats) {
          for (let j = 0; j < ud.inkMats.length; j++) {
            ud.inkMats[j].uniforms.uHitFlash.value = m.hitFlash;
          }
        }
      }

      // 10.7 随行飘落水墨落瓣
      const isHot = dangerLerp > 0.45;
      for (let i = 0; i < petalMotes.length; i++) {
        const pm = petalMotes[i];
        pm.mesh.position.x += (pm.vx + Math.sin(clockTime * 1.6 + pm.phase) * 0.4) * dt;
        pm.mesh.position.y += (isHot ? -pm.vy : pm.vy) * dt;
        pm.mesh.position.z += pm.vz * dt;
        pm.mesh.rotation.x += pm.spinX * dt;
        pm.mesh.rotation.y += pm.spinY * dt;
        pm.mesh.rotation.z += pm.spinZ * dt;

        // 保持在主角 28x28 视野盒内自然循环
        const dx = pm.mesh.position.x - heroPos.x;
        const dz = pm.mesh.position.z - heroPos.z;
        if (dx > 14) pm.mesh.position.x -= 28;
        else if (dx < -14) pm.mesh.position.x += 28;
        if (dz > 14) pm.mesh.position.z -= 28;
        else if (dz < -14) pm.mesh.position.z += 28;

        const minY = heroPos.y - 0.5;
        const maxY = heroPos.y + 9.5;
        if (!isHot && pm.mesh.position.y < minY) pm.mesh.position.y = maxY;
        else if (isHot && pm.mesh.position.y > maxY) pm.mesh.position.y = minY + 0.4;

        _tmpColor.copy(_petalPeaceCols[pm.colorIdx]).lerp(_petalDangerCols[pm.colorIdx], dangerLerp);
        pm.mat.color.copy(_tmpColor);
        pm.mat.opacity = (0.58 - stealthLerp * 0.28) + 0.16 * Math.sin(clockTime * 2.2 + pm.phase);
      }

      // 10.8 战斗特效更新（剑气弧 / 扩散墨环 / 天降万剑 / 粒子 / 灵珠）
      for (let i = slashFX.length - 1; i >= 0; i--) {
        const s = slashFX[i];
        s.t += s.speed * dt;
        s.mat.uniforms.uProgress.value = s.t;
        if (s.t >= 1.0) {
          scene.remove(s.mesh);
          releaseSlashMat(s.mat);
          slashFX.splice(i, 1);
        }
      }

      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.life -= r.decaySpeed * dt;
        if (r.life <= 0) {
          scene.remove(r.mesh);
          releaseRingMat(r.mat);
          rings.splice(i, 1);
        } else {
          r.mesh.scale.setScalar(0.25 + (1.0 - r.life) * r.maxScale);
          r.mat.opacity = Math.max(0, r.life * 0.72);
        }
      }

      for (let i = rainSwords.length - 1; i >= 0; i--) {
        const rs = rainSwords[i];
        rs.progress += 4.2 * dt;
        if (rs.progress < 0) continue;
        rs.mesh.visible = true;
        const p = Math.min(1.0, rs.progress);
        rs.mesh.position.lerpVectors(rs.start, rs.target, p * p);
        if (p >= 1.0 && !rs.hit) {
          rs.hit = true;
          spawn3DRing(rs.target.x, rs.target.y, rs.target.z, 2.2, rs.color, 2.8);
        }
        if (rs.progress >= 1.45) {
          scene.remove(rs.mesh);
          releaseRainSword(rs.mesh);
          rainSwords.splice(i, 1);
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.vy += p.g * dt;
        p.mesh.rotation.x += p.spin * dt;
        p.mesh.rotation.y += p.spin * dt;
        p.life -= 1.55 * dt;
        if (p.life <= 0) {
          scene.remove(p.mesh);
          particles.splice(i, 1);
        } else {
          p.mesh.scale.setScalar(p.baseScale * Math.min(1.0, p.life));
        }
      }

      // 3D 灵珠平滑吸附至移动中的主角身周
      _v3.set(heroPos.x, heroPos.y + 1.25, heroPos.z);
      const orbLerp = 1 - Math.exp(-10.5 * dt);
      const orbDamp = Math.exp(-5.0 * dt);
      for (let i = orbs.length - 1; i >= 0; i--) {
        const o = orbs[i];
        if (o.delay > 0) {
          o.delay -= dt;
          o.mesh.position.x += o.vx * dt;
          o.mesh.position.y += o.vy * dt;
          o.mesh.position.z += o.vz * dt;
          o.vx *= orbDamp;
          o.vy *= orbDamp;
          o.vz *= orbDamp;
        } else {
          o.mesh.position.lerp(_v3, orbLerp);
          if (o.mesh.position.distanceToSquared(_v3) < 0.25) {
            scene.remove(o.mesh);
            orbs.splice(i, 1);
          }
        }
      }

      // 10.9 平滑 3/4 武侠跟随相机（带缩放与受击/暴击微震反馈）
      const camLerp = 1 - Math.exp(-7.5 * dt);
      const shakeX = shakeAmt > 0.005 ? (Math.random() - 0.5) * shakeAmt * 0.9 : 0;
      const shakeY = shakeAmt > 0.005 ? (Math.random() - 0.5) * shakeAmt * 0.6 : 0;

      _v4.set(
        heroPos.x + heroVel.x * 0.14 + shakeX,
        heroPos.y + camDist * 0.72 + shakeY,
        heroPos.z + camDist * 0.88 + heroVel.z * 0.14
      );
      camPos.lerp(_v4, camLerp);
      camera.position.copy(camPos);

      _v4.set(heroPos.x + heroVel.x * 0.12, heroPos.y + 1.15, heroPos.z + heroVel.z * 0.12);
      camLook.lerp(_v4, 1 - Math.exp(-10.0 * dt));
      camera.lookAt(camLook);

      renderer.render(scene, camera);
    }

    return {
      WORLD_RADIUS,
      LANDMARKS,
      terrainHeight,
      init,
      resize,
      isReady: () => ready,
      syncConfig,
      setMoveInput,
      moveToScreenPoint,
      aimAngleFromScreen,
      dash,
      setAutoRoam,
      zoomBy,
      cleaveAtScreenPoint,
      cleaveDirection,
      autoSlashNearest,
      spawnSpiritBurst,
      triggerEmbryoAssist,
      triggerDragonPierce,
      tickSwordWheel,
      triggerPartyCoop,
      castUlt,
      castSpiritSkill,
      getNearestLandmark,
      getMinimapData,
      setStealthMode,
    };
  })();

  root.WebGLBigWorld = WebGLBigWorld;
})(window);
